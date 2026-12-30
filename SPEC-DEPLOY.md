# SPEC-DEPLOY.md — Mode Selection Landing, Share Polish & GitHub Pages CD

## 1. Scope & Hard Isolation Boundaries

This slice prepares Chaser (`v2.1.0-phase2b`) for public URL sharing via GitHub Pages.

### Must NOT Modify
- `src/engine/**`
- `src/storage/**` (`chaser:v1:currentGame`, `chaser:v1:history`, `chaser:v1:coachPrefs`, `chaser:v1:aiMatch`, `chaser:v1:aiHistory`, `chaser:v1:aiPrefs` remain 100% untouched)

### Deliverables
1. **Default Mode Selection Landing (`src/components/ModeSelectScreen.tsx`)**
2. **Share Metadata & SVG Favicon (`index.html`, `public/favicon.svg`)**
3. **Subpath-Safe Vite Base Path (`vite.config.ts`)**
4. **Quality-Gated GitHub Pages CD Workflow (`.github/workflows/deploy.yml`)**

---

## 2. Mode Selection Landing Specification

### State Model (`src/App.tsx`)
- Extend `AppMode` to `'select' | 'solo' | 'vs-ai'`.
- **Initial value on every page load MUST be `'select'`** (never auto-enter Solo or Vs. AI).
- While `mode === 'select'`:
  - `useAiTurnPlayback` MUST be disabled (`enabled: false`) so AI never ticks in the background.
  - `useGameKeyboardShortcuts` MUST be disabled (`isDisabled: true`) so `Space` / `1–5` / `Z` are completely inert on the landing screen.
  - `CoachPanel` stays collapsed (`peekExpanded = false`), and `lastReview` / `suggestedLocks` stay `null`.

### Landing UI (`ModeSelectScreen.tsx`)
- Minimalist high-contrast layout matching existing design tokens:
  - **Hero Header**: Bilingual title `追擊者 / Chaser` + 1-line subtitle (`12 回合策略骰子遊戲 · 精確期望值教練 × 雙難度 AI`).
  - **Two Primary Mode Cards** (accessible `<button type="button">` with pointer-click `blur()`):
    1. **單人挑戰 / Solo Mode**:
       - Brief description: 12 回合衝刺高分（上限 315），支援單步撤回與策略教練。
       - Dynamic status badge: if `hasSoloProgress`, show `進行中 · 回合 X / 12` (resume); else if `bestScore !== null`, show `個人最佳：XX 分`; else `開始新局 / Start`.
    2. **對戰 AI / Vs. AI Mode**:
       - Brief description: 隨機先手 12 回合輪流對決（標準均分 ~145／大師精確 DP ~175）。
       - Dynamic status badge: if `hasMatchProgress`, show `對戰中 · 回合 X / 12` (resume); else if total matches `> 0`, show `累計戰績 W-L-D`; else `開始對戰 / Start`.
  - **Collapsible Quick Rules (`<details>`)** (collapsed by default so UI stays clean, 1-click expandable for first-time friends):
    - 12 回合、每回合最多擲 3 次、每次可自選鎖定骰子。
    - 關鍵規則提醒（與 Yahtzee 不同）：**無上區獎勵**、**無三條**、`全選 / Choice` 需**至少兩對**、`順子 / Straight (1-2-3-4-5)` 得 **40 分**、`偶順 / Even Straight (2-3-4-5-6)` 得 **30 分**、`五同花 / Chase off` 得 **50 分**。
- **Return to Mode Select**: In Solo / Vs. AI header, provide a subtle `模式首頁 / Home` button (or clickable title) returning to `mode = 'select'` cleanly (cancelling AI playback, closing modals/drawers, clearing `lastReview` / `suggestedLocks`, and preserving both Solo and Vs. AI saved progress).

---

## 3. Share Polish & Static Hosting Config

### `public/favicon.svg` & `index.html`
- Add `public/favicon.svg`: crisp high-contrast minimalist die SVG (5-pip face).
- Update `index.html`:
  - `<html lang="zh-Hant">`
  - `<link rel="icon" type="image/svg+xml" href="./favicon.svg" />`
  - `<title>追擊者 / Chaser — 策略骰子遊戲</title>`
  - `<meta name="description" content="追擊者 (Chaser) 12 回合策略骰子網頁遊戲：內建 4,096 狀態精確期望值策略教練與雙難度 AI 對戰，免安裝即開即玩。" />`
  - `<meta property="og:title" content="追擊者 / Chaser — 策略骰子遊戲" />`
  - `<meta property="og:description" content="12 回合策略骰子對決：支援單人高分挑戰、精確期望值覆盤教練，以及標準／大師級 AI 對戰。" />`
  - `<meta property="og:type" content="website" />`
  - `<meta name="theme-color" content="#0f172a" />`
  - *(Do NOT add a relative SVG `og:image`; social scrapers ignore relative SVG paths.)*

### `vite.config.ts`
- Set `base: './'` so built asset references work identically on local `vite preview` (`http://localhost:4173/`) AND any GitHub Pages subpath (`https://<user>.github.io/<repo>/`) with zero hardcoded repo name and zero `@types/node` dependency.

### `.github/workflows/deploy.yml`
- Triggers: `push` to `main` AND `workflow_dispatch` (manual trigger fallback).
- Permissions: `contents: read`, `pages: write`, `id-token: write`.
- Concurrency: `group: pages`, `cancel-in-progress: false`.
- Jobs:
  1. `build`: `ubuntu-latest`, Node `24` (`cache: npm`), `npm ci`, **`npm run check`** (enforces lint + all 172 tests + `tsc -b && vite build` before deploying), `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3` (`path: ./dist`).
  2. `deploy`: `needs: build`, `environment: { name: github-pages, url: ${{ steps.deployment.outputs.page_url }} }`, `actions/deploy-pages@v4`.

## 4. Non-Goals
- No backend, leaderboard server, user accounts, or real-time PvP networking.
- No custom domain CNAME or PWA service worker cache (avoid stale-cache traps when sharing updates with friends).