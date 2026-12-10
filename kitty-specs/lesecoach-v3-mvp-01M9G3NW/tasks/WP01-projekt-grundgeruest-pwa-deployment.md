---
work_package_id: "WP01"
title: "Projekt-Grundgerüst, PWA-Setup & Deployment"
dependencies: []
planning_base_branch: "feat/lesecoach-v3-mvp"
merge_target_branch: "feat/lesecoach-v3-mvp"
branch_strategy: "Planning artifacts were generated on feat/lesecoach-v3-mvp; completed changes must merge back into feat/lesecoach-v3-mvp."
subtasks:
  - "T001"
  - "T002"
  - "T003"
  - "T004"
phase: "Phase 1 - Fundament & Deployment"
assignee: ""
agent: ""
shell_pid: ""
history:
  - timestamp: "2026-12-10T14:55:00Z"
    agent: "system"
    action: "Prompt generated via /spec-kitty.tasks"
---

# Work Package Prompt: WP01 – Projekt-Grundgerüst, PWA-Setup & Deployment

## Ziel & Scope
Aufbau des schlanken Vite + Svelte 5 + TypeScript + Vitest Grundgerüsts für `lesecoach-v3` ohne Altlasten aus V2 (kein Piper-WASM, keine Web-Speech-Abhängigkeiten). Übernahme des bewährten PWA- und GitHub-Pages-Setups aus `../lesecoach-v2`.

## Subtasks
1. **T001**: `package.json`, `tsconfig.json`, `svelte.config.js`, `vitest.config.ts` anlegen (`dev`, `build`, `preview`, `check`, `test`, `build:wordlist`, `create:book` Scripts). Abhängigkeiten installieren (`npm install`).
2. **T002**: `vite.config.ts` aus `../lesecoach-v2/vite.config.ts` adaptieren: `base: './'`, `VitePWA` mit `registerType: 'autoUpdate'`, `display: 'standalone'`, `orientation: 'portrait-primary'`, Workbox `globPatterns: ['**/*.{js,css,html,svg,png,woff2,mp3,json}']` und ausreichendem `maximumFileSizeToCacheInBytes` für Audio-Assets.
3. **T003**: PWA-Icons (`favicon.svg`, `pwa-icon.svg`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-*`, `apple-touch-icon.png`) und `index.html` (`Andika`/`Lexend` Google Fonts + Workbox Font-Caching) sowie `src/app.css` (warmes Creme-Buchdesign `#FBF9F5`, keine reinen Weiß-/Dark-Mode-Elemente) aus `../lesecoach-v2` übernehmen. `.env.example` dokumentiert `GEMINI_API_KEY`, `GEMINI_TTS_MODEL`, `GOOGLE_CLOUD_TTS_KEY`; `.gitignore` schützt `.env`, `node_modules/`, `dist/`.
4. **T004**: `.github/workflows/deploy.yml` aus `../lesecoach-v2` übernehmen (`vitest run` + `npm run build` + GitHub Pages Deploy) und minimales `src/main.ts` + `src/App.svelte` (nur PWA-Shell) anlegen.

## Akzeptanzkriterien & Verifikation
- `npm run check` und `npm run build` laufen fehlerfrei durch.
- `dist/manifest.webmanifest` existiert nach Build mit `"display": "standalone"`.
- In `src/` und `package.json` existieren keine STT-, `SpeechSynthesis`- oder Piper-WASM-Abhängigkeiten (`C-001`, `C-004`).
