# TASKS-PHASE2B.md — Phase 2B Vertical Slices (Player vs. AI Opponent)

Execute **one slice per Antigravity session** on a dedicated branch from `main` (after `v2.0.0-phase2a` is tagged). Every slice requires empirical handoff (`git diff`, raw `npm.cmd run check` output, and execution proof) before commit/merge.

---

### [x] Slice 2B-1: Dual-Difficulty AI Policy, Match State Machine & Atomic Stepper (Test-First)
- **Branch**: `feat/ai-match-engine`
- **Goal**: Build 100% pure TypeScript Vs. AI engine (`aiPolicy.ts`, `matchReducer.ts`) with full unit tests and 2,000-game difficulty calibration verification.
- **Deliverables**:
  - `src/engine/aiPolicy.test.ts` & `src/engine/aiPolicy.ts` (Test-First): `master` (exact DP) + `standard` (bounded perturbed EV) policies.
  - `src/engine/matchReducer.test.ts` & `src/engine/matchReducer.ts` (Test-First): random `firstActor`, alternating 12-round state machine, immediate turn end, zero Undo actions, `stepAiTurn`, and `resolveAiTurnInstant`.
- **Mandatory Invariant Tests**:
  - Random `firstActor` distribution covers both `'PLAYER'` and `'AI'` cleanly across seeds.
  - Strict turn isolation: player actions are no-op during AI turn; `stepAiTurn` is no-op during player turn or `MATCH_OVER`; `pendingAiReroll` prevents Standard AI lock-reroll oscillation.
  - Exact 12-round completion & winner determination (`PLAYER_WIN`, `AI_WIN`, `DRAW`) for both `firstActor === 'PLAYER'` and `firstActor === 'AI'`.
  - Calibration gate (2,000 seeded full games per difficulty): `130 <= standardMean <= 155`, `masterMean` within `174.56 ± 3*SE`, and `standardMean <= masterMean - 15` (printed in test output).
- **Empirical DoD**: `git diff --stat` + full code of impl & test files, raw `npm.cmd run check` output, and calibration metrics (`standardMean`, `masterMean`, elapsed ms).
- **Suggested Commit**: `feat(engine): add dual-difficulty AI policy and alternating match state machine`

---

### [x] Slice 2B-2: Vs. AI Storage, Dual Scorecard, Playback Clock & Mode Integration
- **Branch**: `feat/ui-vs-ai`
- **Goal**: Persist isolated Vs. AI state/history/prefs and integrate Solo/Vs. AI mode switcher, dual scorecard, step-paced AI playback (Normal/Fast/Skip), and optional Coach support into the web UI.
- **Deliverables**:
  - `src/storage/aiMatchStorage.test.ts` & `src/storage/aiMatchStorage.ts` (Test-First): `chaser:v1:aiMatch`, `chaser:v1:aiHistory` (cumulative W/L/D + max 10 entries, `matchId` deduplication), `chaser:v1:aiPrefs`, strict corruption fallback & `StorageLike` exception resilience.
  - `src/hooks/useAiTurnPlayback.ts`: clean timer hook (`550ms` normal / `150ms` fast) that cancels safely on unmount, mode switch, new match, or skip; zero stale closures or double-steps under StrictMode.
  - UI components: `src/components/MatchScorecardTable.tsx`, `src/components/MatchControlsBar.tsx`, `src/components/MatchOverBanner.tsx`, `src/components/MatchHistoryDrawer.tsx`.
  - Wire mode switcher (`單人 / Solo` vs `對戰 AI / Vs. AI`) and optional Coach/Review support in `src/App.tsx` without mutating Solo storage or Phase 1/2A behavior.
- **Empirical DoD**: `git diff --stat` + full code/diff of new & modified files, raw `npm.cmd run check` output, AND `/browser` real playthrough screenshots (mode switch preserving Solo state, AI step playback / dual scorecard, Player 0-pt confirm & ReviewBanner, Match Over & Match History drawer) + zero-error console log.
- **Suggested Commit**: `feat(ui): add Player vs AI mode with dual scorecard, step playback, and match history`

---

### Milestone Gate: Phase 2B Release
- Merge both slices into `main` (fast-forward), tag `v2.1.0-phase2b`, and delete merged feature branches.