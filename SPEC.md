# SPEC.md — Chaser (追擊者) Phase 1 Specification

## 1. Overview & Scope
Build a local, single-player web implementation of **Chaser (追擊者)**, the 5-dice scoring game from Volume 6 of the Korean novel *Children of the Rune: Winterer* (*符文之子：冬霜劍*).

### Phase 1 Goals
- Strictly faithful 12-round single-player Chaser rules engine (pure TypeScript, Phase 2 solver-ready).
- Minimalist, high-contrast React UI with bilingual labels (`繁體中文 / English`).
- Live score preview, 0-point confirmation guard, anti-save-scum 1-step Undo, keyboard shortcuts, and `localStorage` persistence (in-progress save + personal best & last 10 completed games).

### Phase 1 Non-Goals (Strictly Out of Scope)
- NO multiplayer / hot-seat / AI opponent (reserved for Phase 2).
- NO expected-value hints or DP solver UI (reserved for Phase 2; only keep engine types solver-friendly).
- NO backend, authentication, or cloud deployment (local run only).
- NO 3D dice physics, rolling animations, or audio effects.

---

## 2. Anti-Yahtzee Red Lines (CRITICAL — DO NOT VIOLATE)
AI agents often default to standard Yahtzee rules from training data. The following rules are **strictly forbidden** in Chaser:
1. **NO Upper Section Bonus** (do NOT add a +35 bonus for 63+ points in the Beans/numbers section).
2. **NO Three of a Kind** category (there are strictly **12** categories, not 13).
3. **NO Wild/Unconditional Choice**: `choice` (兩對) REQUIRES at least two pairs; otherwise it scores `0`.
4. **NO 4-Dice Small Straight**: Both straights require all **5** dice in sequence, and their fixed scores are **asymmetric** (`1-2-3-4-5` = **40 pts**, `2-3-4-5-6` = **30 pts**).
5. **NO Multiple Chase-off Bonus or Joker Rule**: `chase_off` is worth a flat 50 pts once; additional 5-of-a-kinds simply use standard downward compatibility.
6. **NO Fixed 25-pt Full House**: `full_house` scores the **sum of all 5 dice** (max 30 pts).

---

## 3. Complete Scoring Rules (12 Categories, Theoretical Max: 315)
Each category acts as a **minimum threshold** (downward compatibility applies). For example, `5-5-5-5-5` qualifies for `chase_off` (50), `four_dice` (25), `full_house` (25), `choice` (25), and `five_beans` (25).

Let `counts` be the frequency array of face values `1..6` sorted descending (e.g., `3-3-3-5-5` -> `[3, 2]`), and `sum` be the sum of all 5 dice.

| Bit Index | `CategoryId` | UI Label (繁中 / EN) | Valid Condition | Score if Valid | Score if Invalid |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 0 | `chase_off` | 五同花 / Chase off | `counts[0] === 5` | **50** (fixed) | 0 |
| 1 | `straight` | 順點 / Straight | Sorted dice equal `[1,2,3,4,5]` | **40** (fixed) | 0 |
| 2 | `even_straight` | 次順點 / Even Straight | Sorted dice equal `[2,3,4,5,6]` | **30** (fixed) | 0 |
| 3 | `four_dice` | 四同 / Four Dice | `counts[0] >= 4` (`[4,1]` or `[5]`) | `sum` (max 30) | 0 |
| 4 | `full_house` | 福爾蒙斯 / Full House | `[3,2]` or `[5]` | `sum` (max 30) | 0 |
| 5 | `choice` | 兩對 / Choice | Total pair count `>= 2`, i.e., `sum(floor(c / 2)) >= 2` (`[2,2,1]`, `[3,2]`, `[4,1]`, `[5]`) | `sum` (max 30) | 0 |
| 6 | `six_beans` | 六豆 / Six Beans | Always valid | Sum of `6`s (0–30) | — |
| 7 | `five_beans` | 五豆 / Five Beans | Always valid | Sum of `5`s (0–25) | — |
| 8 | `four_beans` | 四豆 / Four Beans | Always valid | Sum of `4`s (0–20) | — |
| 9 | `three_beans` | 三豆 / Three Beans | Always valid | Sum of `3`s (0–15) | — |
| 10 | `two_beans` | 二豆 / Two Beans | Always valid | Sum of `2`s (0–10) | — |
| 11 | `aces` | 一豆 / Aces | Always valid | Sum of `1`s (0–5) | — |

---

## 4. State Machine & Undo Contract

### Game Phases
1. `AWAITING_FIRST_ROLL` (`rollsUsed === 0`, `turn` in `1..12`):
   - Player has not rolled yet for the current turn.
   - `TOGGLE_LOCK` and `COMMIT_SCORE` are **disabled**.
   - `ROLL_DICE` rolls all 5 dice (ignoring any stale locks, resetting all locks to `false`), sets `rollsUsed = 1`, transitions to `IN_TURN`, and **immediately clears `undoSnapshot = null`**.
   - `UNDO_SCORE` is **enabled** if `undoSnapshot !== null`.
2. `IN_TURN` (`rollsUsed` in `1..3`):
   - `TOGGLE_LOCK(index)` is enabled while `rollsUsed < 3` (freely toggleable; no undo stack needed).
   - `ROLL_DICE` is enabled iff `rollsUsed < 3` AND **at least one die is unlocked** (prevent wasting a roll when all 5 dice are locked). Rerolls only unlocked dice, increments `rollsUsed`, and ensures `undoSnapshot = null`.
   - `COMMIT_SCORE(categoryId)` is enabled for any unfilled category:
     - Captures a deep snapshot of the current pre-commit turn (`turn`, `rollsUsed`, `dice`, `locked`, `scores`) into `undoSnapshot`.
     - Records the calculated score into `scores[categoryId]`.
     - If all 12 categories are now filled -> transitions to `GAME_OVER`.
     - Otherwise -> increments `turn`, resets `rollsUsed = 0`, resets `locked` to `[false, false, false, false, false]`, transitions to `AWAITING_FIRST_ROLL`.
3. `GAME_OVER`:
   - All 12 categories filled; display total score.
   - `UNDO_SCORE` remains **enabled** if `undoSnapshot !== null` (allows reverting an accidental final-turn commit before starting a new game).
   - `NEW_GAME` generates a fresh `gameId`, resets all state, clears `undoSnapshot = null`.

### Undo Rule (Anti-Save-Scum Invariant)
- **Allowed**: Reverting the immediately preceding `COMMIT_SCORE` while in `AWAITING_FIRST_ROLL` (`rollsUsed === 0`) or `GAME_OVER` before any subsequent roll or `NEW_GAME`.
- **Forbidden**: Undoing any `ROLL_DICE` action. Once new RNG is revealed, `undoSnapshot` MUST be `null`.
- Calling `UNDO_SCORE` restores `turn`, `rollsUsed`, `dice`, `locked`, and `scores` from `undoSnapshot`, transitions back to `IN_TURN`, and sets `undoSnapshot = null` (single-step undo only).

---

## 5. Architecture & Phase 2 Solver Readiness
All game logic must live in `src/engine/` as **pure TypeScript** (zero imports from `react`, DOM, or `localStorage`).

### Core Types
```ts
export type DieValue = 1 | 2 | 3 | 4 | 5 | 6;
export type Dice = readonly [DieValue, DieValue, DieValue, DieValue, DieValue];
export type DiceLocks = readonly [boolean, boolean, boolean, boolean, boolean];

export const CATEGORY_ORDER = [
  'chase_off', 'straight', 'even_straight', 'four_dice', 'full_house', 'choice',
  'six_beans', 'five_beans', 'four_beans', 'three_beans', 'two_beans', 'aces',
] as const;

export type CategoryId = (typeof CATEGORY_ORDER)[number];
export type Scorecard = Record<CategoryId, number | null>;
export type RngFn = () => number; // returns [0, 1), injectable for deterministic tests
```

### Phase 2 Compatibility Helpers (Include in `src/engine/`)
- `scorecardToBitmask(scores: Scorecard): number` — maps filled categories to a 12-bit integer (`0..4095`) matching `CATEGORY_ORDER` indices (enables direct DP state indexing in Phase 2).
- `scoreCategory(dice: Dice, category: CategoryId): number` — pure, side-effect-free scoring function.
- `getAllCategoryPreviews(dice: Dice, scores: Scorecard): Record<CategoryId, number | null>` — returns projected score for unfilled categories, `null` for already-filled ones.
- `gameReducer(state: GameState, action: GameAction, rng?: RngFn): GameState` — deterministic state transition function.

---

## 6. LocalStorage Persistence & History
- Storage keys: `chaser:v1:currentGame` and `chaser:v1:history`.
- **In-progress auto-save**: Persist `GameState` (including `gameId` and `undoSnapshot`) on every state change.
- **History (`last 10 completed games` + `bestScore`)**:
  - Store `{ gameId, totalScore, completedAt, scorecard }`.
  - Use `gameId` to deduplicate: if a player reaches `GAME_OVER`, triggers `UNDO_SCORE`, and finishes again, update or remove the entry by `gameId` cleanly so duplicate records never occur.
  - Keep `bestScore` accurate across all historical games (even beyond the last 10 displayed).
- **Corruption fallback**: If stored JSON is malformed, fails schema validation, or has an unrecognized version, discard the corrupted key safely and initialize a fresh default state without crashing.

---

## 7. Minimalist High-Contrast UI & Controls

### Layout (Desktop-first, clean responsive fallback)
1. **Header Bar**: Title `追擊者 / Chaser`, Turn indicator (`回合 X / 12`), Personal Best badge, `新局 / New Game` button (with confirm if game is in progress), and collapsible `歷史紀錄 / History` drawer/modal.
2. **Dice Area**:
   - 5 flat pip-rendered SVG dice (crisp black/white high contrast).
   - Clear visual state for `Locked` (e.g., bold accent border + `已鎖定 / LOCKED` tag + keycap badge `1`–`5`).
   - Controls: `擲骰 / Roll (剩餘 X 次)` button, `撤回上步填格 / Undo` button (visible & disabled with tooltip when unavailable).
3. **Scorecard Table (12 Rows + Total Row)**:
   - Columns: Category (`繁中 / English`), Condition hint (compact), Score / Live Preview.
   - During `IN_TURN`, unfilled rows display projected score in muted/accent preview style and are clickable.
   - **0-Point Confirmation Guard**: Clicking an unfilled category whose projected score is `0` MUST open a lightweight confirmation dialog (`確定將「{Category}」填入 0 分？ / Confirm 0 points for {Category}?`) with `確認填 0 / Confirm` and `取消 / Cancel` (supports `Esc` to cancel). Non-zero scores commit directly on click.
4. **Game Over Banner / Modal**: Displays final score, whether it's a new Personal Best, `撤回最後填格 / Undo Last Score`, and `再玩一局 / Play Again`.

### Keyboard Shortcuts (Disabled while any confirmation modal is open)
- `Space`: Trigger `ROLL_DICE` (prevent default page scroll).
- `1`–`5`: Toggle lock on die index `0`–`4` (active only in `IN_TURN` when `rollsUsed < 3`).
- `Z` (or `Ctrl+Z` / `Cmd+Z`): Trigger `UNDO_SCORE` when available.