---
work_package_id: WP01
title: Projekt-Grundgerüst, PWA-Setup & Deployment
dependencies: []
requirement_refs:
- NFR-001
- NFR-003
- NFR-005
- C-001
- C-003
planning_base_branch: feat/lesecoach-v3-mvp
merge_target_branch: feat/lesecoach-v3-mvp
branch_strategy: Planning artifacts for this mission were generated on feat/lesecoach-v3-mvp. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/lesecoach-v3-mvp unless the human explicitly redirects the landing branch.
subtasks:
- T001
- T002
- T003
- T004
phase: Phase 1 - Fundament & Deployment
history:
- timestamp: '2026-12-10T14:55:00Z'
  agent: system
  action: Prompt generated via /spec-kitty.tasks
authoritative_surface: src/
create_intent:
- package.json
- tsconfig.json
- svelte.config.js
- vitest.config.ts
- vite.config.ts
- index.html
- src/app.css
- src/main.ts
- src/App.svelte
- public/favicon.svg
- public/apple-touch-icon.png
- public/pwa-icon.svg
- public/pwa-192x192.png
- public/pwa-512x512.png
- public/pwa-maskable-192x192.png
- public/pwa-maskable-512x512.png
- .github/workflows/deploy.yml
- .env.example
execution_mode: code_change
owned_files:
- package.json
- tsconfig.json
- svelte.config.js
- vitest.config.ts
- vite.config.ts
- index.html
- src/app.css
- src/main.ts
- src/App.svelte
- public/favicon.svg
- public/apple-touch-icon.png
- public/pwa-icon.svg
- public/pwa-192x192.png
- public/pwa-512x512.png
- public/pwa-maskable-192x192.png
- public/pwa-maskable-512x512.png
- .github/workflows/deploy.yml
- .env.example
tags: []
tracker_refs: []
---

# Work Package Prompt: WP01 – Projekt-Grundgerüst, PWA-Setup & Deployment

## Ziel & Scope
Aufbau des schlanken Vite + Svelte 5 + TypeScript + Vitest Grundgerüsts für `lesecoach-v3` ohne Altlasten aus V2 (kein Piper-WASM, keine Web-Speech-Abhängigkeiten). Übernahme des bewährten PWA- und GitHub-Pages-Setups aus `../lesecoach-v2`.

## Subtasks
1. **T001**: `package.json`, `tsconfig.json`, `svelte.config.js`, `vitest.config.ts` anlegen (`dev`, `build`, `preview`, `check`, `test`, `build:wordlist`, `create:book` Scripts). Abhängigkeiten installieren (`npm install`).
2. **T002**: `vite.config.ts` aus `../lesecoach-v2/vite.config.ts` adaptieren: `base: './'`, `VitePWA` mit `registerType: 'autoUpdate'`, `display: 'standalone'`, `orientation: 'portrait-primary'`, Workbox `globPatterns: ['**/*.{js,css,html,svg,png,woff2,mp3,json}']` und ausreichendem `maximumFileSizeToCacheInBytes` für Audio-Assets.
3. **T003**: PWA-Icons (`favicon.svg`, `pwa-icon.svg`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-*`, `apple-touch-icon.png`) und `index.html` (`Andika`/`Lexend` Google Fonts + Workbox Font-Caching) sowie `src/app.css` (warmes Creme-Buchdesign `#FBF9F5`, keine reinen Weiß-/Dark-Mode-Elemente) aus `../lesecoach-v2` übernehmen. `.env.example` dokumentiert `GEMINI_API_KEY`, `GEMINI_TTS_MODEL`, `GOOGLE_CLOUD_TTS_KEY`; `.gitignore` schützt `.env`, `node_modules/`, `dist/`.
4. **T004**: `.github/workflows/deploy.yml` aus `../lesecoach-v2` übernehmen (`vitest run` + `npm run build` + GitHub Pages Deploy) und minimales `src/main.ts` + `src/App.svelte` (lädt `src/lib/components/AppRouter.svelte` per `import.meta.glob`, solange WP05 noch nicht umgesetzt ist mit ruhigem Lade-Platzhalter) anlegen.

## Akzeptanzkriterien & Verifikation
- `npm run check` und `npm run build` laufen fehlerfrei durch.
- `dist/manifest.webmanifest` existiert nach Build mit `"display": "standalone"`.
- In `src/` und `package.json` existieren keine STT-, `SpeechSynthesis`- oder Piper-WASM-Abhängigkeiten (`C-001`, `C-004`).
