# SPEC-PHASE2.md — Chaser (追擊者) Phase 2 Specification

## 1. Roadmap Split & Scope

Phase 2 is strictly split into **Phase 2A** (active scope) and **Phase 2B** (deferred until `v2.0.0-phase2a` is tagged on `main`).

### Phase 2A Goals (Active Scope)
1. **Exact Backward Induction DP Solver** in `src/engine/solver/` reusing `scoreCategory` and `scorecardToBitmask` from `src/engine/scoring.ts` (Single Source of Truth).
2. **Precomputed Static EV Table** (`src/engine/solver/precomputedEvTable.json`) generated offline via a deterministic script for 0 ms browser load, protected by an automated zero-drift unit test against runtime DP computation.
3. **Monte Carlo Convergence Gate** simulating 50,000 full 12-turn games through Phase 1 `gameReducer` to empirically prove the DP transition probabilities and action mapping have zero hidden bugs.
4. **Coach Mode UI (On-Demand Peek + Post-Action Review)**:
   - Collapsed-by-default strategy panel showing Top 3 ranked actions (EV & $\Delta\text{EV}$) on demand.
   - Toggleable Post-Action Review strip showing $\Delta\text{EV}$ regret *after* the player executes a reroll or score commit (zero spoilers prior to acting).
   - Zero breaking changes to Phase 1 `chaser:v1:currentGame` or `chaser:v1:history` schemas.

### Phase 2B Scope (Deferred — DO NOT IMPLEMENT IN PHASE 2A)
- Player vs. AI Opponent mode (`matchReducer`, dual scorecards, AI turn pacing, `chaser:v1:aiMatch` storage).
- Phase 2A solver APIs (`getBestAction`, `evaluateTurnOptions`) MUST remain stateless and UI-agnostic so Phase 2B can consume them directly.

### Phase 2A Non-Goals
- NO backend server or Web Worker unless profiling proves needed (runtime single-turn query is < 0.1 ms).
- NO auto-locking or auto-playing buttons inside Coach Mode (advisory only; player stays in control).
- NO modification to Phase 1 Chaser scoring rules or anti-save-scum Undo invariants.

---

## 2. Mathematical Model (Canonical Multiset & Keep-State Compression)

All solver modules live in `src/engine/solver/` (100% pure TypeScript; zero React/DOM/Node-fs imports inside runtime solver modules).

### State Space & Combinatorial Invariants
- **Scorecard Bitmask**: `mask` in `0..4095` (`12` bits aligned with `CATEGORY_ORDER`, where bit `i === 1` means category `i` is filled). `V[4095] = 0`.
- **Canonical 5-Dice Multisets (`D`)**: Sorted 5-tuples `[d0 <= d1 <= d2 <= d3 <= d4]` with values `1..6`. Exact count: $\binom{10}{5} = \mathbf{252}$.
- **Canonical Keep Multisets (`K`)**: Sorted tuples of length `s` in `0..5` with values `1..6`. Exact count: $\binom{11}{5} = \mathbf{462}$ (comprising `210` proper keep states of size `0..4` and `252` full-hand states of size `5`).
- **Multinomial Transition Graph**:
  - From any keep state `k` of size `s`, rolling `r = 5 - s` dice produces outcome multiset `q` (merged & sorted with `k` to form canonical hand `d`) with exact probability:
    $$P(q) = \frac{r!}{c_1! c_2! c_3! c_4! c_5! c_6!} \cdot \left(\frac{1}{6}\right)^r$$
  - Exact total `(k -> d)` transition edges across `s = 0..5`: $\mathbf{4,368}$ (`4,116` proper reroll edges for `s = 0..4` plus `252` identity edges for `s = 5`).
  - For every `k` in `0..461`, $\sum_d P(d \mid k) = 1.0$.
- **Score Matrix**: `scoreMatrix[252][12]` populated exclusively by calling `scoreCategory(canonicalDice[d], CATEGORY_ORDER[c])`.

### Backward Induction Recurrence
Iterate `mask` from `popcount = 11` down to `0` (`V[4095] = 0`):
1. **0 rolls remaining (`rollsUsed === 3`, must score)**:
   $$E_0[d] = \max_{c \notin \text{mask}} \Big(\text{scoreMatrix}[d][c] + V[\text{mask} \mid (1 \ll c)]\Big)$$
2. **1 roll remaining (`rollsUsed === 2`)**:
   - Keep EV: $K_1[k] = \sum_{(k \to d)} P(d \mid k) \cdot E_0[d]$
   - Hand EV: $E_1[d] = \max_{k \subseteq d} K_1[k]$ (note: $k = d$ equals $E_0[d]$, representing "stop & score now")
3. **2 rolls remaining (`rollsUsed === 1`)**:
   - Keep EV: $K_2[k] = \sum_{(k \to d)} P(d \mid k) \cdot E_1[d]$
   - Hand EV: $E_2[d] = \max_{k \subseteq d} K_2[k]$
4. **Before first roll (`rollsUsed === 0`)**:
   $$V[\text{mask}] = \sum_{d=0}^{251} P(d \mid \varnothing) \cdot E_2[d]$$

### Action Alignment with Phase 1 `gameReducer`
Because `gameReducer` blocks `ROLL_DICE` when all 5 dice are locked:
- Legal candidate actions during `IN_TURN`:
  - **`SCORE`**: `{ type: 'SCORE', category: CategoryId, immediateScore: number, ev: number, evLoss: number }` for every unfilled category (`rollsUsed` in `1..3`).
    - `ev = immediateScore + V[mask | (1 << bitIndex)]`
  - **`REROLL`**: `{ type: 'REROLL', keepValues: readonly DieValue[], suggestedLocks: DiceLocks, ev: number, evLoss: number }` ONLY when `rollsUsed < 3` and strictly for **proper sub-multisets** (`keepValues.length` in `0..4`, i.e., at least 1 die unlocked).
    - `ev = K_{3 - rollsUsed}[keepIndex]`
- Mapping `keepValues` to `suggestedLocks` on concrete unsorted `dice`: greedily lock matching dice from lowest index (`0..4`) so highlighting is deterministic and exact.
- **EV Loss ($\Delta\text{EV}$)**: `evLoss = bestEv - actionEv` (clamped at `>= 0` against floating-point `-0`).

---

## 3. Precomputed Static Table & Zero-Drift Contract

- **Generator Script**: `scripts/generateEvTable.ts` (invoked via `npm run solver:generate`), running outside `src/engine/` to compute `solveValueTable()` and write `src/engine/solver/precomputedEvTable.json`.
- **JSON Schema**:
  ```json
  {
    "version": 1,
    "ruleset": "chaser-v1",
    "length": 4096,
    "initialEv": 0,
    "values": [ /* 4096 exact JS numbers indexed by 12-bit scorecard mask */ ]
  }
  ```
- **Runtime Loader**: `src/engine/solver/evTable.ts` exports `PRECOMPUTED_EV_TABLE: Float64Array` (zero runtime DP computation on browser page load).
- **Mandatory Zero-Drift Gate**: A Vitest test MUST execute `solveValueTable()` in-memory and assert `Math.abs(PRECOMPUTED_EV_TABLE[m] - runtimeTable[m]) <= 1e-9` for all `m` in `0..4095`, plus `length === 4096` and `PRECOMPUTED_EV_TABLE[4095] === 0`.

---

## 4. Monte Carlo Convergence Verification Contract

- Implement `runMonteCarloVerification(options: { games: number; seed: number; evTable: Float64Array })` in `src/engine/solver/monteCarlo.ts`.
- Uses a deterministic seeded PRNG (e.g., Mulberry32) injected directly into Phase 1 `gameReducer`.
- Every decision in every turn queries `getBestAction` and dispatches real `TOGGLE_LOCK`, `ROLL_DICE`, and `COMMIT_SCORE` actions through `gameReducer` (end-to-end verification of both DP math and reducer compatibility).
- **Convergence Test Gate** (`games = 50_000`, fixed seed):
  - Compute `mean`, `stdDev`, `standardError = stdDev / Math.sqrt(games)`, `zScore = (mean - V[0]) / standardError`.
  - Assert `Math.abs(zScore) < 3.0` (99.7% confidence band) AND verify 100% of simulated games terminate cleanly in `GAME_OVER` with valid scores in `[0, 315]`.

---

## 5. Coach Mode UI & UX Specification (2A: On-Demand Peek + Post-Action Review)

### Persistence (`src/storage/coachPrefs.ts`)
- Storage key: `chaser:v1:coachPrefs` (strictly isolated from `chaser:v1:currentGame` and `chaser:v1:history`).
- Schema: `{ version: 1, reviewEnabled: boolean }` (default `{ version: 1, reviewEnabled: true }`).
- **`peekExpanded` is ALWAYS `false` on initial page load** (collapsed by default to prevent accidental spoilers; never auto-opened).

### Component 1: `CoachPanel.tsx` (On-Demand Peek)
- Placed cleanly alongside/below DiceTray without shifting the existing dice/scorecard visual hierarchy.
- **Collapsed State (Default)**: Compact toggle bar `策略教練 / Strategy Coach` + `展開建議 / Peek Optimal` button (shows zero EV hints while collapsed).
- **Expanded State**:
  - During `AWAITING_FIRST_ROLL`: Displays remaining expected value `V[mask]` and projected final score (`currentTotal + V[mask]`).
  - During `IN_TURN`: Displays projected optimal final score (`currentTotal + bestEv`) and **Top 3 Ranked Actions**:
    - Rank `#1` highlighted as `最佳 / Best`; `#2` & `#3` display `ΔEV -X.XX`.
    - `REROLL` action displays exact dice values to keep (e.g., `保留 [1, 2, 4, 5] 重擲 1 顆 / Keep [1,2,4,5], reroll 1`) or `全重擲 / Reroll all 5`.
    - `SCORE` action displays bilingual category name + immediate score + total expected final score.
    - Hovering or clicking a `REROLL` recommendation MAY visually outline the suggested dice in `DiceTray` with a subtle dashed indicator (`建議保留`), without modifying actual lock state.
  - During `GAME_OVER`: Shows `本局已結束 / Game Over` (optional summary if review enabled).

### Component 2: `ReviewBanner.tsx` (Post-Action $\Delta\text{EV}$ Review)
- Controlled by an independent toggle `行動後覆盤 / Post-Action Review` (persisted in `chaser:v1:coachPrefs`, default `ON`).
- **Never reveals advice before the player acts.** Evaluates strictly *after* a decision:
  - **On Reroll (`ROLL_DICE` from `IN_TURN`)**: Captures the pre-roll `(mask, dice, rollsUsed)` and the multiset of dice the player chose to keep; computes `evLoss = bestEv - chosenKeepEv`.
  - **On Score Commit (`COMMIT_SCORE`)**: Captures pre-commit `(mask, dice, rollsUsed)` and chosen `category`; computes `evLoss = bestEv - chosenScoreEv`.
- **Feedback Tiers**:
  - `evLoss <= 0.005`: Crisp neutral/positive badge — `最優決策 / Optimal (ΔEV 0.00)`.
  - `0.005 < evLoss <= 1.5`: Mild amber note — `小幅損耗 / Minor Loss (ΔEV -X.XX) · 最佳：{BestAction}`.
  - `evLoss > 1.5`: Clear alert — `關鍵失誤 / Mistake (ΔEV -X.XX) · 最佳：{BestAction}`.
- **Clear Triggers**: Immediately clears `lastReview` on `UNDO_SCORE`, `NEW_GAME`, or page reload (ephemeral UI state; never persisted into `chaser:v1:currentGame`).