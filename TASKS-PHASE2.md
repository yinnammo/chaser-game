# TASKS-PHASE2.md — Phase 2 Vertical Slices

Execute **one slice per Antigravity session** on a dedicated branch from `main`. Every slice requires empirical evidence (`git diff`, raw `npm.cmd run check` output, and execution proof) before commit/merge.

---

## Phase 2A: Exact DP Solver, Monte Carlo Gate & Coach Mode

### [x] Slice 2-0: Single Check Gate, CI & Slim Rules (Prerequisite Gate)
- **Branch**: `chore/phase2-check-ci`
- **Goal**: Establish single-command verification (`npm run check`), baseline GitHub Actions CI, and updated Phase 2 docs before writing any solver code.
- **Deliverables**:
  - Add `"check": "npm run lint && npm test && npm run build"` to `package.json`.
  - Add `.github/workflows/ci.yml` running `npm ci` and `npm run check` on `push` / `pull_request` to `main` (Node 24).
  - Verify `eslint.config.js` covers `src/engine/solver/**` under pure-engine restrictions and ignores generated JSON cleanly if needed.
  - Place `SPEC-PHASE2.md`, slimmed `RULES.md`, and `TASKS-PHASE2.md` at repo root.
- **Empirical DoD**: Raw output of `npm.cmd run check` (0 errors/warnings, all 124 Phase 1 tests passing) + `git diff`.
- **Suggested Commit**: `chore: add unified check script, GitHub Actions CI, and Phase 2 specs`

---

### [x] Slice 2-1: Canonical Combinatorics & Multinomial Transitions (Test-First)
- **Branch**: `feat/solver-combinatorics`
- **Goal**: Build pure combinatorial foundations (`252` hands, `462` keep states, `4,368` exact multinomial transitions, `252×12` score matrix) in `src/engine/solver/`.
- **Deliverables**:
  - `src/engine/solver/combinatorics.ts` & `src/engine/solver/combinatorics.test.ts` (Test-First).
  - Export canonical tables, `diceToCanonicalIndex(dice)`, `keepValuesToIndex(values)`, transition adjacency arrays (flat typed arrays for speed), and `buildScoreMatrix()` calling `scoreCategory` from `../scoring.ts`.
- **Mandatory Invariant Tests**:
  - Exact counts: `252` hands, `462` keep states (`210` proper keep states of size `0..4`), `4,368` total edges (`4,116` proper reroll edges).
  - Probability conservation: for every `k` in `0..461`, outgoing probabilities sum to `1.0` (`<= 1e-12`).
  - `empty -> d` multinomial counts sum to `7,776` (`6^5`).
  - Score matrix spot-check + exhaustive equality with `scoreCategory` across all `252 × 12 = 3,024` cells.
- **Empirical DoD**: `git diff` of test + impl, raw `npm.cmd run check` output, and test metrics summary.
- **Suggested Commit**: `feat(solver): add 252-hand combinatorics and multinomial transition graph`

---

### [ ] Slice 2-2: Backward Induction DP, Precomputed Table & Monte Carlo Gate (Test-First — High-Risk Math)
- **Branch**: `feat/solver-dp-mc`
- **Recommended Internal Verification**: Run `/swarm` with an independent `@verifier` model in Antigravity to audit multinomial indexing and DP Bellman equations before final handoff.
- **Goal**: Implement exact 4,096-state DP solver, offline table generator, zero-drift test, decision evaluator, and 50,000-game Monte Carlo convergence verification.
- **Deliverables**:
  - `src/engine/solver/dp.ts`: `solveValueTable()`, `evaluateTurnOptions(mask, dice, rollsUsed, evTable)`, `getBestAction(...)`, `evaluateChosenReroll(...)`, `evaluateChosenScore(...)`.
  - `scripts/generateEvTable.ts` + `package.json` script `"solver:generate"` producing `src/engine/solver/precomputedEvTable.json`.
  - `src/engine/solver/evTable.ts`: exports `PRECOMPUTED_EV_TABLE: Float64Array` loaded cleanly from the static JSON.
  - `src/engine/solver/monteCarlo.ts`: seeded Mulberry32 simulation executing full games strictly through Phase 1 `gameReducer`.
  - `src/engine/solver/dp.test.ts` & `src/engine/solver/monteCarlo.test.ts` (Test-First):
    - Base cases (`V[4095] === 0`; exact analytical single-category endgames).
    - Chaser strategic sanity: on `[1,2,4,5,6]` with both straights open and `rollsUsed === 1`, keeping `[1,2,4,5]` strictly outranks keeping `[2,4,5,6]`.
    - Proper-keep alignment: `evaluateTurnOptions` NEVER recommends `REROLL` with 5 locked dice (maps stopping early to `SCORE`).
    - Zero-drift gate: `PRECOMPUTED_EV_TABLE` matches runtime `solveValueTable()` across all `4,096` states (`<= 1e-9`).
    - Monte Carlo gate: 50,000 seeded games through `gameReducer` converge within `|zScore| < 3.0` of `V[0]`, printing exact `V[0]`, simulated mean, stdDev, SE, and z-score.
- **Empirical DoD**: `git diff` (excluding bulk JSON numbers), raw `npm.cmd run check` output, and raw Monte Carlo convergence metrics (`V[0]`, mean, SE, z-score, runtime ms).
- **Suggested Commit**: `feat(solver): add exact 4096-state DP solver, precomputed EV table, and Monte Carlo gate`

---

### [ ] Slice 2-3: Coach Mode UI — On-Demand Peek & Post-Action Review
- **Branch**: `feat/ui-coach-mode`
- **Goal**: Mount zero-latency Coach Mode (collapsed Peek panel + toggleable Post-Action $\Delta\text{EV}$ Review strip) onto existing UI without altering Phase 1 gameplay or storage.
- **Deliverables**:
  - `src/storage/coachPrefs.ts` + `src/storage/coachPrefs.test.ts` (`chaser:v1:coachPrefs` with corruption fallback).
  - `src/components/CoachPanel.tsx`: default collapsed; expands to show projected final score, Top 3 actions with EV & $\Delta\text{EV}$, and non-intrusive hover highlight of suggested keep dice.
  - `src/components/ReviewBanner.tsx`: toggleable post-action $\Delta\text{EV}$ feedback strip (triggers after `IN_TURN` reroll or `COMMIT_SCORE`, clears on `UNDO_SCORE` / `NEW_GAME`).
  - Wire into `src/App.tsx` and `src/components/DiceTray.tsx` (optional `suggestedLocks` dashed outline prop only), keeping mouse-click `blur()` and modal keyboard blocking intact.
- **Empirical DoD**: `git diff`, raw `npm.cmd run check` output, AND `/browser` real playthrough screenshots (collapsed default, expanded Top 3, post-action $\Delta\text{EV}$ review, post-Undo clear) + zero-error browser console log.
- **Suggested Commit**: `feat(ui): add on-demand strategy coach panel and post-action EV review`

---

### Milestone Gate: Phase 2A Release
- Merge all Phase 2A slices into `main` (fast-forward), tag `v2.0.0-phase2a`, and delete merged feature branches.

---

## Phase 2B: Player vs. AI Opponent (Deferred — Detailed Spec After `v2.0.0-phase2a`)
- `[ ] Slice 2B-1`: Pure `src/engine/matchReducer.ts` + AI turn controller reusing `getBestAction` + unit tests.
- `[ ] Slice 2B-2`: Solo / Vs. AI mode switcher, dual scorecard layout, step-paced AI turns, and isolated `chaser:v1:aiMatch` persistence.