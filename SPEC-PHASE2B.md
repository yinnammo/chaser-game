# SPEC-PHASE2B.md — Chaser (追擊者) Phase 2B: Player vs. AI Opponent

## 1. Scope & Hard Isolation Boundaries

Phase 2B adds a **Player vs. AI Opponent** mode on top of `v2.0.0-phase2a` without breaking any Phase 1 or Phase 2A feature.

### Must NOT Modify
- `src/engine/scoring.ts`, `src/engine/gameReducer.ts`, `src/engine/solver/**`
- `src/storage/persistence.ts` (`chaser:v1:currentGame`, `chaser:v1:history`)
- `src/storage/coachPrefs.ts` (`chaser:v1:coachPrefs`)

### New Engine & Storage Modules
- Engine (`100% pure TypeScript`, zero React/DOM/Node/timer imports):
  - `src/engine/aiPolicy.ts` — Dual difficulty selector (`standard` vs `master`) reusing `evaluateTurnOptions` & `getBestAction`.
  - `src/engine/matchReducer.ts` — Alternating 12-round state machine + Atomic AI Stepper (`stepAiTurn`, `resolveAiTurnInstant`).
- Storage (isolated keys):
  - `src/storage/aiMatchStorage.ts` — Persists `chaser:v1:aiMatch`, `chaser:v1:aiHistory`, and `chaser:v1:aiPrefs`.

---

## 2. Game Rules & State Machine (`src/engine/matchReducer.ts`)

### Core Rules
- **Scoring**: 100% identical to Phase 1 Chaser (`scoreCategory`, 12 categories, max 315, no Upper Bonus).
- **Random First Player**: On `createInitialMatchState` and `NEW_MATCH`, determine `firstActor: 'PLAYER' | 'AI'` via injected `rng()` (`rng() < 0.5 ? 'PLAYER' : 'AI'`).
- **Immediate Turn End & No Undo**:
  - `COMMIT_SCORE` immediately ends the active actor's turn and hands off to the opponent (UI still retains `ConfirmModal` before dispatching a 0-point `COMMIT_SCORE` for the player).
  - **Undo is completely disabled** in Vs. AI mode (no `UNDO_SCORE` action exists in `MatchAction`).
- **Round & Match Termination**:
  - Each `round` (`1..12`) consists of `firstActor`'s turn followed by `secondActor`'s turn.
  - When `firstActor` commits: `round` stays unchanged; `activeActor` switches to `secondActor`; dice/locks/`rollsUsed` reset; `phase = 'AWAITING_FIRST_ROLL'`.
  - When `secondActor` commits:
    - If `round < 12`: `round += 1`; `activeActor` switches to `firstActor`; dice/locks/`rollsUsed` reset; `phase = 'AWAITING_FIRST_ROLL'`.
    - If `round === 12`: `phase = 'MATCH_OVER'`; compute `winner: 'PLAYER_WIN' | 'AI_WIN' | 'DRAW'` from `getTotalScore(playerScores)` vs `getTotalScore(aiScores)`.

### Match State Schema
```ts
export type MatchActor = 'PLAYER' | 'AI';
export type AiDifficulty = 'standard' | 'master';
export type MatchPhase = 'AWAITING_FIRST_ROLL' | 'IN_TURN' | 'MATCH_OVER';
export type MatchWinner = 'PLAYER_WIN' | 'AI_WIN' | 'DRAW';

export type AiStepRecord =
  | { readonly type: 'ROLL'; readonly round: number; readonly rollNumber: 1; readonly dice: Dice }
  | { readonly type: 'LOCK'; readonly round: number; readonly rollNumber: 1 | 2; readonly keepValues: readonly DieValue[]; readonly locks: DiceLocks }
  | { readonly type: 'REROLL'; readonly round: number; readonly rollNumber: 2 | 3; readonly keepValues: readonly DieValue[]; readonly dice: Dice }
  | { readonly type: 'SCORE'; readonly round: number; readonly category: CategoryId; readonly score: number };

export interface PendingAiReroll {
  readonly keepValues: readonly DieValue[];
  readonly locks: DiceLocks;
}

export interface MatchState {
  readonly matchId: string;
  readonly difficulty: AiDifficulty;
  readonly firstActor: MatchActor;
  readonly activeActor: MatchActor;
  readonly round: number; // 1..12
  readonly phase: MatchPhase;
  readonly dice: Dice;
  readonly locked: DiceLocks;
  readonly rollsUsed: 0 | 1 | 2 | 3;
  readonly playerScores: Scorecard;
  readonly aiScores: Scorecard;
  readonly pendingAiReroll: PendingAiReroll | null;
  readonly lastAiStep: AiStepRecord | null;
  readonly winner: MatchWinner | null;
}
```

### Player Actions (`matchReducer`)
- `PLAYER_ROLL_DICE`: legal only when `activeActor === 'PLAYER'` and (`phase === 'AWAITING_FIRST_ROLL'` OR (`phase === 'IN_TURN'` && `rollsUsed < 3` && at least 1 die unlocked)).
- `PLAYER_TOGGLE_LOCK`: legal only when `activeActor === 'PLAYER'` && `phase === 'IN_TURN'` && `rollsUsed < 3`.
- `PLAYER_COMMIT_SCORE`: legal only when `activeActor === 'PLAYER'` && `phase === 'IN_TURN'` && `playerScores[category] === null`.
- `NEW_MATCH`: accepts `{ difficulty: AiDifficulty; matchId?: string }`, re-rolls `firstActor` via `rng`.
- Illegal actions return the exact same state reference (no-op).

---

## 3. Dual Difficulty AI Policy (`src/engine/aiPolicy.ts`)

Zero duplicated scoring rules; both difficulties operate exclusively on `evaluateTurnOptions` / `getBestAction` + `PRECOMPUTED_EV_TABLE`.

- **`master` (大師 / Exact DP)**:
  - Always returns `getBestAction(mask, dice, rollsUsed, evTable, maskTables)` (expected mean `~174.56`).
- **`standard` (標準 / Bounded-Rationality Perturbed EV)**:
  - Evaluates all legal options via `evaluateTurnOptions(mask, dice, rollsUsed, evTable, maskTables)`.
  - Adds bounded symmetric uniform noise `(rng() * 2 - 1) * STANDARD_EV_NOISE` to each candidate's `ev` and picks the highest perturbed score (deterministic tie-break via original option rank).
  - `STANDARD_EV_NOISE` is calibrated as a single named constant so that a 2,000-game seeded simulation proves:
    - `130 <= standardMean <= 155` (challenging, human-like play; never brain-dead)
    - `standardMean <= masterMean - 15` (clear, meaningful gap below Master)
  - Never returns an illegal 5-locked `REROLL` or already-filled `SCORE`.

---

## 4. Atomic AI Stepper (`stepAiTurn` & `resolveAiTurnInstant`)

Pure synchronous functions in `src/engine/matchReducer.ts` (zero timers).

### `stepAiTurn(state, evTable, rng, maskTables?): MatchState`
- No-op (returns `state`) if `state.phase === 'MATCH_OVER'` or `state.activeActor !== 'AI'`.
- **Case 1 (`phase === 'AWAITING_FIRST_ROLL'`)**:
  - Roll all 5 dice -> `phase = 'IN_TURN'`, `rollsUsed = 1`, `locked = all false`, `pendingAiReroll = null`, `lastAiStep = { type: 'ROLL', round, rollNumber: 1, dice }`.
- **Case 2 (`phase === 'IN_TURN'` && `pendingAiReroll !== null`)**:
  - Execute the committed reroll keeping `pendingAiReroll.locks` -> `rollsUsed += 1`, `pendingAiReroll = null`, `lastAiStep = { type: 'REROLL', round, rollNumber, keepValues, dice }`.
  - *(Guarantees `standard` difficulty never flips its decision between the Lock tick and Reroll tick.)*
- **Case 3 (`phase === 'IN_TURN'` && `pendingAiReroll === null`)**:
  - Compute `action = chooseAiAction(state.difficulty, mask, state.dice, state.rollsUsed, evTable, rng, maskTables)`.
  - If `action.type === 'SCORE'`:
    - Write score to `aiScores[action.category]`, set `lastAiStep = { type: 'SCORE', round, category, score }`, and immediately advance turn / check `MATCH_OVER`.
  - If `action.type === 'REROLL'` and `action.keepValues.length > 0`:
    - Apply `locked = action.suggestedLocks`, store `pendingAiReroll = { keepValues: action.keepValues, locks: action.suggestedLocks }`, set `lastAiStep = { type: 'LOCK', round, rollNumber: state.rollsUsed, keepValues, locks }`.
  - If `action.type === 'REROLL'` and `action.keepValues.length === 0` (reroll all 5):
    - Clear `locked` and immediately execute reroll (`rollsUsed += 1`), `pendingAiReroll = null`, `lastAiStep = { type: 'REROLL', round, rollNumber, keepValues: [], dice }`.

### `resolveAiTurnInstant(state, evTable, rng, maskTables?): MatchState`
- Repeatedly invokes `stepAiTurn` until `next.activeActor !== 'AI' || next.phase === 'MATCH_OVER'` (hard safety cap: `10` steps per turn; throws if exceeded).
- Used by the UI's "Skip AI Turn" button and automated full-match simulation tests.

---

## 5. Storage Isolation (`src/storage/aiMatchStorage.ts`)

All helpers accept optional `storage?: StorageLike | null` and provide strict runtime schema validation + corruption cleanup fallback (matching `persistence.ts` discipline).

1. **`chaser:v1:aiMatch`**: Persists current `MatchState` (schema version `1`).
2. **`chaser:v1:aiHistory`**:
   - Schema:
     ```ts
     export interface MatchHistoryEntry {
       readonly matchId: string;
       readonly completedAt: string;
       readonly difficulty: AiDifficulty;
       readonly firstActor: MatchActor;
       readonly playerTotal: number;
       readonly aiTotal: number;
       readonly winner: MatchWinner;
       readonly playerScores: Scorecard;
       readonly aiScores: Scorecard;
     }

     export interface MatchHistory {
       readonly version: 1;
       readonly stats: { readonly wins: number; readonly losses: number; readonly draws: number };
       readonly entries: readonly MatchHistoryEntry[]; // newest first, capped at 10
     }
     ```
   - `recordCompletedMatch(state)` deduplicates by `matchId` (never double-counts `stats` on reload or StrictMode).
3. **`chaser:v1:aiPrefs`**:
   - Schema: `{ readonly version: 1; readonly aiSpeed: 'normal' | 'fast'; readonly preferredDifficulty: AiDifficulty }` (default `{ version: 1, aiSpeed: 'normal', preferredDifficulty: 'standard' }`).

---

## 6. Vs. AI Mode UI & UX Specification

- **Top Mode Switcher**: Clean segmented toggle in Header: `單人 / Solo` vs. `對戰 AI / Vs. AI`.
  - Switching modes preserves both Solo (`chaser:v1:currentGame`) and Vs. AI (`chaser:v1:aiMatch`) states independently; cancels any active AI playback timer immediately; clears ephemeral `lastReview` & `suggestedLocks`.
- **Match Controls Bar (Vs. AI only)**:
  - Displays `回合 X / 12`、`先手：你 / AI`、active turn badge (`你的回合` vs `AI 思考中`), difficulty selector (`標準 / Standard` vs `大師 / Master` — changing mid-match prompts `ConfirmModal` before starting a new match), speed toggle (`一般 550ms` / `快速 150ms`), and `跳過本回合 / Skip` button (enabled only during AI turn).
  - Live AI Action Status strip showing bilingual narration of `lastAiStep` (e.g., `AI 鎖定 [6, 6] 準備重擲`, `AI 填入「順子」+40 分`).
- **DiceTray & Keyboard Shortcuts in Vs. AI**:
  - Undo button hidden or clearly marked disabled (`對戰模式不支援撤回 / Undo disabled in Vs. AI`).
  - During `activeActor === 'AI'`: dice lock toggles, Roll button, scorecard clicks, and `Space` / `1–5` shortcuts are all disabled (`Z` / `Ctrl+Z` always disabled in Vs. AI).
  - When `firstActor === 'AI'` at Round 1, show a brief initial beat (normal `550ms` / fast `150ms`) before AI's first roll so the player sees who won the coin toss.
- **Dual-Column Scorecard (`MatchScorecardTable.tsx`)**:
  - Renders all 12 categories in `CATEGORY_ORDER` with two score columns: `你 / You` and `AI`, plus live `總分 / Total` row and score lead indicator.
  - Only `你 / You` unfilled cells are interactive during `activeActor === 'PLAYER'` && `phase === 'IN_TURN'` (still guarded by `ConfirmModal` on 0-point commits); AI's most recently scored cell gets a crisp subtle highlight.
- **Coach Mode in Vs. AI (4A)**:
  - `CoachPanel` remains **collapsed by default** on load and mode switch; when manually expanded, evaluates strictly during Player's turn (`activeActor === 'PLAYER'`). During AI's turn, displays `AI 回合進行中 / AI turn in progress` (zero AI math leakage).
  - `ReviewBanner` evaluates Player's `IN_TURN` rerolls and score commits when `coachPrefs.reviewEnabled` is ON, clearing on `NEW_MATCH` or mode switch.
- **Match Over Banner & Match History Drawer**:
  - `MatchOverBanner`: displays outcome (`你贏了 / Victory`、`AI 獲勝 / Defeat`、`平手 / Draw`), final `你 XX : AI YY` score, difficulty badge, and `再戰一局 / Rematch` button.
  - History Drawer in Vs. AI mode displays cumulative `勝 / 敗 / 平手` record + up to latest 10 matches with expandable dual-column 12-category breakdown.