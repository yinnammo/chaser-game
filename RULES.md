# RULES.md — Project Engineering Guardrails

## 1. Tech Stack & Quality Gates
- **Stack**: React 19 (or 18) + TypeScript (`strict: true`) + Vite + Vitest + ESLint.
- **No `any`**: Avoid `any` and unsafe type assertions; model domain states with discriminated unions.
- **Definition of Done (Every Slice)**: Before reporting a task complete, you MUST run and pass all three commands with zero errors:
  ```bash
  npm test
  npm run lint
  npm run build
  ```

## 2. Architecture Boundaries
- `src/engine/` is **100% pure TypeScript**. NEVER import React, DOM APIs, `window`, or `localStorage` inside `src/engine/`.
- `src/storage/` handles all `localStorage` read/write and runtime validation.
- `src/components/` handles presentation and user input only; never compute scoring formulas or mutate game rules inside React components.

## 3. Domain Red Lines (Chaser != Yahtzee)
- Always consult `SPEC.md` before modifying scoring or turn logic.
- NEVER add Upper Section Bonus, Three of a Kind, wild Choice, 4-dice Small Straight, or Yahtzee Joker rules.
- NEVER allow `UNDO_SCORE` after a `ROLL_DICE` action has occurred.

## 4. Vibe Engineering Workflow
1. **Explore & Plan First**: Before editing files for any slice in `TASKS.md`, summarize your plan (files to create/modify + edge cases) and wait for confirmation unless explicitly told to proceed immediately.
2. **Test-First for Engine & Storage**: Write failing Vitest unit tests covering normal cases and edge cases BEFORE implementing logic in `src/engine/` and `src/storage/`.
3. **One Slice Per Session**: Work strictly on the single assigned slice from `TASKS.md`. Do NOT refactor unrelated modules or speculatively build Phase 2 features.
4. **Small, Clean Commits**: Keep diffs minimal and focused. After tests pass, propose a concise Conventional Commit message (`feat:`, `test:`, `chore:`).
5. **Debug Stop-Loss**: If a bug persists after 2 fix attempts, STOP patching symptoms. Report the root cause hypothesis and wait for human review.