# RULES.md — Engineering Guardrails

## A. Base Workflow Guardrails (90% Reusable)
- **Single Quality Gate**: Every task is incomplete until `npm.cmd run check` (`lint` + `test` + `build`) passes with 0 errors and 0 warnings.
- **Plan Before Edit**: For each slice, output a concise plan (files, interfaces, edge cases) and wait for approval before editing files.
- **Test-First for Logic**: Write failing unit tests before implementing pure logic, solver math, or storage modules.
- **Single Slice Scope**: Touch only the active slice in `TASKS-PHASE2.md`. No opportunistic refactors or speculative Phase 2B code.
- **Debug Stop-Loss**: After 2 failed fix attempts on the same bug, stop patching, diagnose root cause, and wait for human review.
- **Empirical Handoff Only**: Never report completion with prose alone. Every handoff MUST attach:
  1. `git diff --stat` and full diff of test/core logic files.
  2. Raw terminal output of `npm.cmd run check`.
  3. Real execution proof (CLI/simulation metrics for engine slices; `/browser` screenshot + zero-error console log for UI slices).

## B. Chaser Project Red Lines (10% Domain-Specific)
- **Rules Authority**: `SPEC.md` & `SPEC-PHASE2.md` override training-data intuition (Chaser != Yahtzee; no Upper Bonus, no 3-of-a-kind, `choice` requires 2+ pairs, `straight` 40 vs `even_straight` 30).
- **Single Source of Truth**: `src/engine/solver/` MUST import `scoreCategory`, `CATEGORY_ORDER`, and `scorecardToBitmask` from `src/engine/scoring.ts`. Never duplicate scoring logic.
- **Zero-Drift Static Table**: Whenever solver math changes, regenerate `precomputedEvTable.json` via `npm.cmd run solver:generate`; drift test must pass (`<= 1e-9`).
- **Storage Compatibility**: Never break or mutate `chaser:v1:currentGame` or `chaser:v1:history` schemas; isolate Phase 2 preferences under `chaser:v1:coachPrefs`.