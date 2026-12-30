# TASKS-DEPLOY.md — Public Sharing & GitHub Pages Deployment

### [x] Slice 3-1: Mode Selection Landing, Share Polish & GitHub Pages CD
- **Branch**: `feat/mode-select-and-deploy`
- **Goal**: Add default Mode Selection screen (`mode = 'select'`), bilingual share metadata + SVG favicon, subpath-safe Vite `base: './'`, and quality-gated GitHub Pages CD workflow.
- **Deliverables**:
  - `src/components/ModeSelectScreen.tsx` & wiring in `src/App.tsx` + styling in `src/index.css`.
  - `public/favicon.svg` & updated `index.html`.
  - `vite.config.ts` updated with `base: './'`.
  - `.github/workflows/deploy.yml` (verified YAML indentation, runs `npm run check` prior to uploading `dist`).
- **Empirical DoD**:
  - `git diff --stat` + full code/diff of new & modified files (excluding bulky CSS if needed, keep all TS/TSX/HTML/YAML/config diffs complete).
  - Raw `npm.cmd run check` output (0 errors/warnings, all 172 tests passing, `dist/index.html` referencing `./assets/` and `./favicon.svg`).
  - `/browser` real execution proof on `npm.cmd run preview`: (a) default landing screen with Quick Rules expandable and `Space` inert, (b) entering Solo & returning Home showing resume badge, (c) entering Vs. AI & confirming AI playback only runs after entering Vs. AI, plus **zero console errors**.
- **Suggested Commit**: `feat(deploy): add mode selection landing, share metadata, and GitHub Pages CD`