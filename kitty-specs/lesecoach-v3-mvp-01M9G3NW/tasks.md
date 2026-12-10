# Work Packages & Tasks: LeseCoach v3 PWA & Offline Content Pipeline

**Mission**: `lesecoach-v3-mvp-01M9G3NW`  
**Branch**: `feat/lesecoach-v3-mvp`  
**Execution Order**: Strikt sequenziell `WP01` → `WP02` → `WP03` → `WP04` → `WP05`

---

## Phase 1: Fundament & Deployment

### WP01 — Projekt-Grundgerüst, PWA-Setup & Deployment
- **File**: [WP01-projekt-grundgeruest-pwa-deployment.md](file:///home/thomas/projects/lesecoach-v3/kitty-specs/lesecoach-v3-mvp-01M9G3NW/tasks/WP01-projekt-grundgeruest-pwa-deployment.md)
- **Depends on**: none
- **Requirements**: `NFR-001`, `NFR-003`, `NFR-005`, `C-001`, `C-003`
- **Subtasks**:
  - [ ] `T001` `package.json`, `tsconfig.json`, `svelte.config.js`, `vitest.config.ts` anlegen (ohne V2-Altlasten wie Piper-WASM)
  - [ ] `T002` `vite.config.ts` mit `base: './'` und `vite-plugin-pwa` (`display: "standalone"`, Offline-Workbox-Caching inkl. `.mp3`/`.json`) konfigurieren
  - [ ] `T003` PWA-Icons, `index.html` (Andika/Lexend Fonts) & `src/app.css` (Creme-Buchdesign `#FBF9F5`) sowie `.env.example` & `.gitignore` aus V2 übernehmen/bereinigen
  - [ ] `T004` `.github/workflows/deploy.yml` für Vitest + Vite Build + GitHub Pages Deployment anlegen und `src/main.ts` + minimales Platzhalter-`App.svelte` mit `npm run check` & `npm run build` verifizieren

---

## Phase 2: Deterministische Sprach-Regeln & Wortmatrix

### WP02 — Deterministische Wort-Matrix, Stufen-Filter & Satzende-Parser
- **File**: [WP02-wortmatrix-stufenfilter-satzende-parser.md](file:///home/thomas/projects/lesecoach-v3/kitty-specs/lesecoach-v3-mvp-01M9G3NW/tasks/WP02-wortmatrix-stufenfilter-satzende-parser.md)
- **Depends on**: WP01
- **Requirements**: `FR-001`, `FR-002`, `FR-004`, `NFR-004`, `C-002`
- **Subtasks**:
  - [ ] `T005` Kanonischen Code-Filter `src/lib/core/levelRules.js` (+ `.d.ts`) für die 5 festen Lesestufen (`level 1..5`), Silben-Regeln und Satzende-Parser implementieren
  - [ ] `T006` `scripts/lib/env.mjs` aus V2 übernehmen (`GEMINI_API_KEY`, `GEMINI_TTS_MODEL`, `GOOGLE_CLOUD_TTS_KEY`)
  - [ ] `T007` `scripts/build-wordlist.mjs` implementieren (LLM-Wortgenerierung ~800–1.000 Wörter, deterministischer Code-Filter `1..5` + Silben, LLM-Themen-Tagging `drachen_zauberer`/`piraten`/`einhorn_prinzessin`/`weltraum`/`universal`)
  - [ ] `T008` `scripts/wordlist.json` generieren und umfassende Vitest-Unit-Tests (`tests/levelRules.test.ts`) für `level 1..5` & Satzende-Parser schreiben

---

## Phase 3: Mini-Buch-Generator, HD-Audio & Pilotbuch

### WP03 — Mini-Buch- & Kapitel-Generator, HD-TTS Pre-Baking & Pilotbuch
- **File**: [WP03-minibuch-generator-hd-audio-pilotbuch.md](file:///home/thomas/projects/lesecoach-v3/kitty-specs/lesecoach-v3-mvp-01M9G3NW/tasks/WP03-minibuch-generator-hd-audio-pilotbuch.md)
- **Depends on**: WP02
- **Requirements**: `FR-003`, `FR-004`, `FR-005`, `FR-012`, `C-003`, `C-004`
- **Subtasks**:
  - [ ] `T009` `scripts/lib/tts-client.mjs` aus V2 übernehmen (Gemini Flash TTS / Chirp 3 HD, Quota/429-Retry, `WordBoundary`-Alignment, `ffmpeg` Vollsatz-Schnitt + `help_syllable1.mp3` & `help_full.mp3`)
  - [ ] `T010` `scripts/create-book.mjs` implementieren (lädt komplette Stufen-Themenliste + `universal`, wählt 3–4 Anker-Requisiten, erzeugt 4–5 zusammenhängende Kapitel à 15–20 Sätze mit ~50 % Stufen-Endwörtern + 3-Satz-Summary ab Kap. 2, deterministischer Satzende-Check, Pre-Baking aller MP3s)
  - [ ] `T011` Komplettes 4-Kapitel-Pilotbuch „Zauberer & Drachen“ (Stufe 1) unter `src/lib/books/drachen_zauberer/stufe-1/` inkl. MP3s und Word-Timestamps generieren
  - [ ] `T012` Integritäts- und Audio-Präsenz-Tests (`tests/bookLoader.test.ts`) für das generierte Pilotbuch erstellen

---

## Phase 4: Offline-Player-Core & Adaptiver State

### WP04 — Offline-Audio-Engine, Buch-Loader, Otter-Weckspiel & Adaptiver State
- **File**: [WP04-offline-audio-engine-otter-adaptive-state.md](file:///home/thomas/projects/lesecoach-v3/kitty-specs/lesecoach-v3-mvp-01M9G3NW/tasks/WP04-offline-audio-engine-otter-adaptive-state.md)
- **Depends on**: WP03
- **Requirements**: `FR-006`, `FR-007`, `FR-010`, `NFR-001`, `NFR-002`, `C-001`
- **Subtasks**:
  - [ ] `T013` Daten-Typen & Konfiguration (`src/lib/types/book.ts`, `src/lib/data/themes.ts`, `src/lib/data/otterTestWords.ts`) und dynamischer `bookLoader.ts` (`import.meta.glob`)
  - [ ] `T014` `src/lib/services/audioEngine.ts` (V2 `<audio>` + `requestAnimationFrame` + `WordTimestamp` Karaoke-Sync, `resolveAssetUrl`, Mobile-Audio-Unlock, Playback für `app`, `help_syllable1`, `help_full`)
  - [ ] `T015` `src/lib/stores/profileStore.ts` (`localStorage`, Otter-Weckspiel Auswertung nach 2× Hilfe in Folge / Stufe 5, Hintergrund-Anpassung `>= 85 %` hoch / `< 60 %` runter über 2 Kapitel, manueller Level-Regler & Wechsellesen-Toggle)
  - [ ] `T016` Unit-Tests (`tests/profileStore.test.ts`, `tests/audioEngine.test.ts`) für Otter-Weckspiel, Auto-Leveling und Timestamp-Mapping

---

## Phase 5: Ruhige Sofa-UI & End-to-End-Abnahme

### WP05 — Ruhige Sofa-UI, Eltern-Tipp-Steuerung & End-to-End-Verifikation
- **File**: [WP05-sofa-ui-elternsteuerung-abnahme.md](file:///home/thomas/projects/lesecoach-v3/kitty-specs/lesecoach-v3-mvp-01M9G3NW/tasks/WP05-sofa-ui-elternsteuerung-abnahme.md)
- **Depends on**: WP04
- **Requirements**: `FR-008`, `FR-009`, `FR-010`, `FR-011`, `NFR-003`, `NFR-004`, `NFR-005`
- **Subtasks**:
  - [ ] `T017` `OtterWakeup.svelte` (45s-Einstufung mit 5 Zauberwörtern & Eltern-Tipp „Geschafft ✓“ / „Hilfe 🦦“) und `HomeView.svelte` (Themenwahl, Kapitel-Übersicht, dezentes Eltern-Menü)
  - [ ] `T018` `AnchorPreview.svelte` (15s-Ankerwort-Vorschau in `#2563EB` / `#DC2626` Silbenfärbung) und `ReadingView.svelte` (paginiert 3–4 Sätze/Seite, Karaoke gelb, blau/rote Zielwort-Silben, Touch-Zonen unten + 4s-Stille-Hinweis ohne Wackeln)
  - [ ] `T019` `ChapterComplete.svelte` (Nachlese der Hilfe-Wörter, ruhiger Stempel, Kapitel-Vorschau, „Direkt weiter zu Kapitel X →“ vs. „Für heute fertig“) & `src/lib/components/AppRouter.svelte` Routing
  - [ ] `T020` Gesamtverifikation (`npm run test`, `npm run check`, `npm run build`) sowie Review-Subagent-Prüfung (`git diff`, Kapitel-Natürlichkeit, Build)
