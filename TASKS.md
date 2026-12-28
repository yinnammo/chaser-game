# TASKS.md — Phase 1 Vertical Slices

Execute **one slice per Antigravity session**. Verify all acceptance criteria and commit on a dedicated branch (or clean sequential commits) before moving to the next slice.

---

## [x] Slice 0: Project Bootstrap & Toolchain Setup
- **Branch**: `chore/bootstrap`
- **Goal**: Initialize a clean Vite + React + TypeScript (strict) + Vitest + ESLint project with the planned directory structure (`src/engine/`, `src/storage/`, `src/components/`).
- **Deliverables**:
  - Scaffold project, enable TypeScript `strict: true` and `noUncheckedIndexedAccess: true`.
  - Configure Vitest (`npm test` runs non-watch `vitest run`) and ESLint.
  - Add a trivial smoke test to verify Vitest works.
  - Initialize Git repo with proper `.gitignore` and place `SPEC.md`, `RULES.md`, `TASKS.md` at project root.
- **Verification**: `npm test && npm run lint && npm run build` all pass.
- **Suggested Commit**: `chore: initialize Vite React TS strict project with Vitest and ESLint`

---

## [x] Slice 1: Pure Scoring Engine & Exhaustive Unit Tests (Test-First)
- **Branch**: `feat/scoring-engine`
- **Goal**: Implement `src/engine/types.ts` and `src/engine/scoring.ts` with 100% deterministic coverage of all 12 Chaser categories and downward compatibility rules.
- **Deliverables**:
  - Define `DieValue`, `Dice`, `CATEGORY_ORDER`, `CategoryId`, `Scorecard`, `scorecardToBitmask`.
  - **Write tests first** (`src/engine/scoring.test.ts`) covering:
    - All 12 valid categories + invalid (0-pt) cases.
    - Asymmetric straights: `[1,2,3,4,5]` -> `40`, `[2,3,4,5,6]` -> `30`, `[1,2,3,4,6]` -> `0` for both.
    - Unsorted dice inputs (e.g., `[5,3,1,4,2]` -> `40`).
    - Downward compatibility: `[5,5,5,5,5]` scores `50` (`chase_off`), `25` (`four_dice`, `full_house`, `choice`, `five_beans`), `0` (`straight`, `even_straight`).
    - `choice` edge cases: `[4,4,4,4,1]` -> `17` (valid, 2 pairs), `[3,3,3,2,2]` -> `13` (valid), `[2,2,5,5,1]` -> `15` (valid), `[3,3,3,1,2]` -> `0` (invalid, only 1 pair), `[6,6,1,2,3]` -> `0` (invalid).
    - Theoretical max score sum equals `315`.
    - `scorecardToBitmask` exact bit positions (`0..4095`).
  - Implement `src/engine/scoring.ts` until all tests pass.
- **Verification**: All unit tests pass; `src/engine/` has zero React/DOM imports; lint & build pass.
- **Suggested Commit**: `feat(engine): implement Chaser 12-category scoring engine with unit tests`

---

## [x] Slice 2: Pure Game State Machine & Anti-Save-Scum Undo (Test-First)
- **Branch**: `feat/state-machine`
- **Goal**: Implement `src/engine/gameReducer.ts` managing turns, dice rolls, locking, scoring, game over, and strict 1-step Undo.
- **Deliverables**:
  - **Write tests first** (`src/engine/gameReducer.test.ts`) using injected deterministic `rng`:
    - Cannot lock or commit score during `AWAITING_FIRST_ROLL`.
    - First roll sets `rollsUsed = 1`, moves to `IN_TURN`, clears any prior `undoSnapshot`.
    - Locking preserves locked dice across rerolls; rolling is blocked if all 5 dice are locked or `rollsUsed === 3`.
    - Committing a score records points, saves `undoSnapshot`, advances turn, resets locks & `rollsUsed = 0`.
    - Cannot commit to an already-filled category.
    - **Undo valid**: Immediately after `COMMIT_SCORE` (during `AWAITING_FIRST_ROLL` or `GAME_OVER`), `UNDO_SCORE` restores previous turn's dice, locks, `rollsUsed`, removes the committed score, and clears `undoSnapshot` (cannot double-undo).
    - **Undo blocked (Anti-Save-Scum)**: After `ROLL_DICE`, `UNDO_SCORE` is a no-op / rejected.
    - Full 12-turn playthrough transitions cleanly to `GAME_OVER` with accurate total score.
  - Implement `src/engine/gameReducer.ts`.
- **Verification**: All tests pass; lint & build pass.
- **Suggested Commit**: `feat(engine): add game state machine and anti-save-scum undo logic`

---

## [x] Slice 3: LocalStorage Persistence & History Service (Test-First)
- **Branch**: `feat/storage`
- **Goal**: Implement `src/storage/persistence.ts` for auto-saving active games and tracking Personal Best + last 10 completed games.
- **Deliverables**:
  - **Write tests first** (`src/storage/persistence.test.ts`) using an in-memory `Storage` mock:
    - Save & load active `GameState` (including `undoSnapshot`).
    - Record completed game to history, keep max 10 recent entries, maintain accurate all-time `bestScore`.
    - `gameId` deduplication: reverting from `GAME_OVER` via `UNDO_SCORE` and re-finishing updates/replaces the entry without duplicating it.
    - Corrupt JSON, wrong version, or invalid category data falls back safely to clean defaults without throwing.
  - Implement `src/storage/persistence.ts`.
- **Verification**: All tests pass; lint & build pass.
- **Suggested Commit**: `feat(storage): add localStorage persistence, history tracking, and corruption fallback`

---

## [x] Slice 4: Minimalist UI — Dice Tray, Controls & Keyboard Shortcuts
- **Branch**: `feat/ui-dice-tray`
- **Goal**: Build the high-contrast layout shell, SVG pip dice component, Roll/Lock controls, Undo button, and keyboard bindings.
- **Deliverables**:
  - `src/components/DieFace.tsx`: Crisp flat SVG pip rendering for `1..6`, high-contrast locked state, and keycap badge `1`–`5`.
  - `src/components/DiceTray.tsx`: 5 dice row, `擲骰 / Roll (剩餘 X 次)` button (disabled when `rollsUsed === 3` or all 5 locked), and `撤回上步填格 / Undo` button.
  - Keyboard shortcuts hook: `Space` (Roll), `1`–`5` (Toggle lock), `Z` / `Ctrl+Z` (Undo), automatically disabled when a modal is open.
  - Wire up `useReducer` with `gameReducer` and `persistence.ts` auto-save in `src/App.tsx`.
- **Verification**: Run `npm run dev` and manually QA rolling, locking, max-3-roll limit, all-5-locked guard, page reload recovery, and keyboard shortcuts. `npm test && npm run lint && npm run build` pass.
- **Suggested Commit**: `feat(ui): build minimalist SVG dice tray, controls, and keyboard shortcuts`

---

## [x] Slice 5: Minimalist UI — Bilingual Scorecard, 0-Pt Confirm Guard & History
- **Branch**: `feat/ui-scorecard-history`
- **Goal**: Complete the playable Phase 1 game with live bilingual scorecard, 0-point confirmation guard, Game Over summary, and History panel.
- **Deliverables**:
  - `src/components/ScorecardTable.tsx`: 12 bilingual rows (`繁中 / English`) + Total row; displays live projected scores during `IN_TURN`; clicking non-zero commits immediately; clicking `0` opens confirmation modal.
  - `src/components/ConfirmModal.tsx`: Accessible modal for 0-point confirmation and mid-game New Game confirmation (`Esc` cancels, blocks background keyboard shortcuts).
  - `src/components/HistoryDrawer.tsx`: Displays all-time Personal Best and last 10 completed games (score + date + expandable category breakdown).
  - `src/components/GameOverBanner.tsx`: Final score, New Best highlight, `撤回最後填格 / Undo Last Score`, and `再玩一局 / Play Again`.
- **Verification**:
  - Full manual QA playthrough (12 turns): verify 0-pt confirmation, post-commit Undo before roll, Undo disabled immediately after roll, Turn-12 Undo history deduplication, reload mid-game, and visual clarity.
  - `npm test && npm run lint && npm run build` all pass with zero warnings.
- **Suggested Commit**: `feat(ui): complete bilingual scorecard, 0-pt confirm guard, game over, and history`