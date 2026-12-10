# Implementation Plan: LeseCoach v3 PWA & Offline Content Pipeline

**Branch**: `feat/lesecoach-v3-mvp` | **Date**: 2026-12-10 | **Spec**: [spec.md](file:///home/thomas/projects/lesecoach-v3/kitty-specs/lesecoach-v3-mvp-01M9G3NW/spec.md)
**Input**: Feature specification from `/kitty-specs/lesecoach-v3-mvp-01M9G3NW/spec.md`

---

## Summary

`lesecoach-v3` trennt konsequent zwischen einer lokalen Node-Content-Pipeline (`scripts/`) auf dem Entwickler-PC und einem schlanken, 100 % offlinefähigen Svelte-PWA-Player (`src/`) für Android-Tablets und Smartphones. Aus `../lesecoach-v2` werden die bewährte Gemini-Flash-TTS- / Chirp-3-HD-Synthese samt `.env`-Anbindung und `WordBoundary`-Alignment, die `<audio>`-Playback-Logik mit `requestAnimationFrame` + Word-Timestamps (`mapElapsedTimeToTokenId`) sowie das GitHub-Pages-/Workbox-PWA-Deployment (`base: './'`, `display: "standalone"`, `.github/workflows/deploy.yml`) übernommen; die 9-Stufen-Matrix, Live-STT, `window.speechSynthesis` und isolierte 4-Satz-Geschichten entfallen vollständig.

---

## Technical Context

**Language/Version**: TypeScript 5.x + Svelte 5 + ESM Node.js (`.mjs` / Node 20+)  
**Primary Dependencies**: `vite`, `@sveltejs/vite-plugin-svelte`, `vite-plugin-pwa`, `vitest`, `jsdom`, `svelte-check`; lokale PC-Skripte nutzen `node:fs`, `node:child_process` (`ffmpeg`/`ffprobe`), Gemini API (`GEMINI_API_KEY`) bzw. optional Google Cloud TTS (`GOOGLE_CLOUD_TTS_KEY`)  
**Storage**: Statische JSON-Bücher (`src/lib/books/`), statische MP3s (`public/audio/books/`), Client-Zustand in `localStorage` (`lesecoach_v3_profile_v1`)  
**Testing**: `vitest run` (`npm run test`) + `svelte-check` (`npm run check`) + `vite build` (`npm run build`)  
**Target Platform**: Mobile-First Web / Android-Tablet & Smartphone PWA (`display: "standalone"`, Offline via Workbox Service Worker), Hosting via GitHub Pages (`base: './'`)  
**Project Type**: Single Repo mit klarer Aufteilung: `scripts/` (PC Content-Pipeline) + `src/` (Offline-PWA-Player) + `tests/` (Unit-Tests)  
**Performance Goals**: 60fps Word-Highlighting via `requestAnimationFrame`, < 50 ms Touch-Reaktion für Eltern-Buttons, 0 ms Audio-Verzögerung durch Preloading der aktiven Seite  
**Constraints**: Keine Live-LLM-Calls, kein `SpeechRecognition`, kein `window.speechSynthesis` in `src/`; keine Secrets im Frontend-Bundle  
**Scale/Scope**: 5 feste Lesestufen, ~800–1.000 kuratierte Wörter in `scripts/wordlist.json`, 4–5 Kapitel pro Mini-Buch à 15–20 Sätze, Pilot-Buch „Zauberer & Drachen“ (Stufe 1, 4 Kapitel)

---

## Charter Check

- Kein separates Charter-File vorhanden; die Governance folgt den Constraints `C-001`–`C-004` aus `spec.md` (strikte `scripts/` vs. `src/` Trennung, keine Live-KI/STT/System-TTS im Player, 5 feste Lesestufen ohne manuelle Buchstabenkonfiguration).
- Alle Work Packages `WP01`–`WP05` sind sequenziell schneidbar, unabhängig verifizierbar und ohne Spezifikations-Drift umsetzbar.

---

## Architektur & Datenfluss

```mermaid
flowchart TB
  subgraph BuildTime["PC Build-Time (scripts/)"]
    BWL["scripts/build-wordlist.mjs"] -->|LLM + deterministischer Code-Filter 1..5| WL["scripts/wordlist.json"]
    WL --> CBK["scripts/create-book.mjs"]
    CBK -->|Plot + 3-4 Ankerwörter + 3-Satz-Summary| CHK["Deterministischer Satzende-Check\n(shared core rules)"]
    CHK -->|Book & Chapter JSON| BOOK["src/lib/books/<theme>/stufe-<1..5>/"]
    CHK -->|Vollsatz-TTS + Cut + Silben-Hilfe| BAK["Gemini Flash TTS / Chirp 3 HD\n+ Alignment + ffmpeg"]
    BAK --> AUD["public/audio/books/<theme>/stufe-<1..5>/"]
  end

  subgraph Runtime["Offline Tablet PWA (src/)"]
    BOOK --> BL["bookLoader.ts (import.meta.glob)"]
    AUD --> AE["audioEngine.ts\n(<audio> + rAF + WordTimestamps + Mobile-Unlock)"]
    ST["readingProfileStore.ts\n(localStorage + Otter-Weckspiel + >=85%/<60% Auto-Level)"] --> UI["Sofa-UI (Svelte)\nStart / Otter / Vorschau / Paginiertes Lesen / Abschluss"]
    BL --> UI
    AE --> UI
  end
```

### Wichtige Design-Entscheidungen

1. **Gemeinsamer deterministischer Regel-Kern (`src/lib/rules/levelClassifier.ts` & `scripts/lib/level-rules.mjs` oder CJS/ESM-kompatibles JS-Modul):**
   Damit `scripts/build-wordlist.mjs`, `scripts/create-book.mjs` und `vitest` exakt dieselbe Logik für Stufen-Klassifikation (`level 1..5`), Silben-Regeln und Satzende-Check nutzen, werden die deterministischen Filterfunktionen in einem reinen, browser- und node-tauglichen Modul (`src/lib/core/levelRules.ts` bzw. `.mjs`-Wrapper für Node-Skripte, oder über `tsx`/reines ESM `.mjs` importierbar) gekapselt. Da `scripts/` reine `.mjs`-Skripte ohne Build-Schritt sein sollen, liegt die kanonische pure-JS-Implementierung in `src/lib/core/levelRules.js` (mit `levelRules.d.ts` oder JSDoc/TS-Re-Export in `src/lib/core/levelRules.ts`), sodass sowohl Node (`node scripts/build-wordlist.mjs`) als auch Vitest/Vite direkt ohne Transpiler-Reibung dasselbe Modul importieren!
2. **Vollsatz-TTS mit präzisem Schnitt (aus V2 WP15 übernommen):**
   Damit die Satzmelodie eines vorgelesenen Satzes vor dem Zielwort am Ende nicht unnatürlich abfällt, synthetisiert `create-book.mjs` den vollständigen Satz über Gemini Flash TTS (`Kore` / `Puck`, Modell aus `GEMINI_TTS_MODEL` / `gemini-3.1-flash-tts-preview` mit Quota-Rotation) oder optional Google Cloud TTS Chirp 3 HD (`de-DE-Chirp3-HD-Fenrir` / `Puck`), bestimmt per Alignment (`gemini-3.8-flash`) + akustischer Energieminimum-Suche (`ffmpeg`) die Schnittgrenze vor dem letzten Wort und schneidet `app_sXX.mp3` sauber mit kurzem `afade` heraus. Zusätzlich werden für jedes eindeutige `role: 'child'`-Zielwort `help_syllable1.mp3` (erste Silbe isoliert) und `help_full.mp3` (langsamer, deutlich gesprochenes ganzes Wort) erzeugt.
3. **Dynamische Themen- und Buch-Erkennung (`import.meta.glob`):**
   `src/lib/services/bookLoader.ts` lädt per Vite `import.meta.glob('../books/**/book.json', { eager: true })` und `../books/**/chapter-*.json` alle vorhandenen Themen und Stufen automatisch. Neue Themen-Ordner unter `src/lib/books/<thema>/stufe-<1..5>/` erscheinen automatisch auf dem Startbildschirm.
4. **Ruhige Sofa-UI & Wechsellesen-Unterstützung:**
   - Standard-Modus (*„Nur Zielwort am Satzende“*): App liest jedes `app`-Segment per `<audio>` + `requestAnimationFrame` Karaoke vor und pausiert bei `role: 'child'` am Satzende.
   - Option *„Wechsellesen“* im Eltern-Menü: Jeder zweite Satz mit Zielwort (oder geeignete kurze Sätze) schaltet auf komplettes Kind-Lesen des Satzes um (ohne App-Audio für diesen Satz), während die Eltern unten weiterhin über *„Hilfe 🦦“* / *„Geschafft ✓“* steuern.
   - Paginierung: 3–4 Sätze pro Buchseite (`sentencesPerPage` adaptiv zu 3–4 Sätzen je nach Kapitelgesamtlänge, sodass 15–20 Sätze sauber in 4–6 Seiten à 3–4 Sätze aufgehen).

---

## Project Structure

### Documentation (this mission)

```text
kitty-specs/lesecoach-v3-mvp-01M9G3NW/
├── spec.md              # Vollständige fachliche & technische Spezifikation
├── plan.md              # Architektur- und Umsetzungsplan (diese Datei)
├── data-model.md        # Datenstrukturen: wordlist.json, book.json, chapter-XX.json, localStorage
├── tasks.md             # Sequenzielle Work-Package-Übersicht (WP01..WP05)
└── tasks/
    ├── WP01-projekt-grundgeruest-pwa-deployment.md
    ├── WP02-wortmatrix-stufenfilter-satzende-parser.md
    ├── WP03-minibuch-generator-hd-audio-pilotbuch.md
    ├── WP04-offline-audio-engine-otter-adaptive-state.md
    └── WP05-sofa-ui-elternsteuerung-abnahme.md
```

### Source Code (repository root)

```text
.github/
└── workflows/
    └── deploy.yml                       # GitHub Pages CI/CD (vitest + vite build + deploy-pages)
public/
├── favicon.svg
├── pwa-icon.svg / pwa-*.png / apple-touch-icon.png
└── audio/
    └── books/
        └── drachen_zauberer/
            └── stufe-1/
                ├── app_c01_s00.mp3      # Pre-baked App-Audio pro Satz
                └── help/
                    ├── Lama_syl1.mp3    # 1. Silbe (pro eindeutigem Zielwort)
                    └── Lama_full.mp3    # Langsam gesprochenes ganzes Wort
scripts/
├── lib/
│   ├── env.mjs                          # .env Loader (aus V2)
│   └── tts-client.mjs                   # Gemini Flash TTS / Chirp 3 HD + Alignment + ffmpeg Slicer (aus V2)
├── build-wordlist.mjs                   # 1x Wortmatrix-Generator (LLM + Code-Filter + Themen-Tags)
├── create-book.mjs                      # Mini-Buch-Generator (4-5 Kap., 15-20 Sätze, Ankerwörter, Audio)
└── wordlist.json                        # ~800-1000 geprüfte Wörter (level 1..5, syllables, themes)
src/
├── app.css                              # Ruhiges Creme-Buch-Design (#FBF9F5, Andika/Lexend)
├── main.ts
├── App.svelte                           # View-Router (Otter / Start / Vorschau / Lesen / Abschluss)
└── lib/
    ├── core/
    │   ├── levelRules.js                # Kanonischer deterministischer 5-Stufen-Filter & Satzende-Parser
    │   └── levelRules.d.ts              # TypeScript-Definitionen
    ├── types/
    │   └── book.ts                      # Book, Chapter, Sentence, WordTimestamp, Profile Types
    ├── data/
    │   ├── themes.ts                    # Themen-Metadaten (Pilot: drachen_zauberer aktiv; weitere vorbereitet)
    │   └── otterTestWords.ts            # 5 Testwörter für das Otter-Weckspiel (Stufe 1..5)
    ├── services/
    │   ├── bookLoader.ts                # Lädt src/lib/books/** dynamisch via import.meta.glob
    │   └── audioEngine.ts               # <audio> + rAF Karaoke-Sync + Mobile-Unlock + Help-Playback
    ├── stores/
    │   └── profileStore.ts              # localStorage Persistenz, Otter-Auswertung, >=85%/<60% Auto-Level
    ├── books/
    │   └── drachen_zauberer/
    │       └── stufe-1/
    │           ├── book.json
    │           └── chapter-01.json .. chapter-04.json
    └── components/
        ├── OtterWakeup.svelte           # 45s-Erststart-Einstufung
        ├── HomeView.svelte              # Themenwahl, Kapitel-Übersicht, dezentes Eltern-Menü
        ├── AnchorPreview.svelte         # 15s-Ankerwort-Vorschau (blau/rote Silben)
        ├── ReadingView.svelte           # Paginierter 3-4-Sätze-Reader + Karaoke + Eltern-Touch-Zonen
        └── ChapterComplete.svelte       # Hilfe-Wörter-Nachlese, Stempel, Vorschau, Binge-Button
tests/
├── levelRules.test.ts                   # Unit-Tests für Stufe 1..5 Filter & Satzende-Parser
├── profileStore.test.ts                 # Unit-Tests für Otter-Weckspiel & >=85%/<60% Background-Leveling
└── bookLoader.test.ts                   # Integritäts-Tests für generierte Bücher & Audio-Pfade
```

**Structure Decision**: Single-Repository-Layout mit gemeinsamer deterministischer Regel-Schicht (`src/lib/core/levelRules.js`) zwischen `scripts/` (Node `.mjs`) und `src/` + `tests/` (Vite/Vitest/TypeScript).

---

## Implementation Concern Map

### IC-01 — PWA-Infrastruktur, Build & Deployment-Fundament

- **Purpose**: Reproduzierbares Vite + Svelte + TypeScript + Vitest + PWA-Fundament mit GitHub-Pages-Workflow und übernommenen V2-Assets.
- **Relevant requirements**: `NFR-001`, `NFR-003`, `NFR-005`, `C-001`, `C-003`
- **Affected surfaces**: `package.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `svelte.config.js`, `index.html`, `src/app.css`, `src/main.ts`, `public/pwa-*`, `.github/workflows/deploy.yml`, `.env.example`
- **Sequencing/depends-on**: none
- **Risks**: Workbox `globPatterns` und `maximumFileSizeToCacheInBytes` müssen MP3s & JSONs einschließen, damit das Tablet offline alle Kapitel abspielen kann.

### IC-02 — Deterministische 5-Stufen-Regeln & Wortmatrix-Pipeline

- **Purpose**: Code-erzwungene Klassifikation deutscher Wörter in Stufe `1..5`, Satzende-Parser und einmalige Generierung von `scripts/wordlist.json`.
- **Relevant requirements**: `FR-001`, `FR-002`, `FR-004`, `NFR-004`, `C-002`
- **Affected surfaces**: `src/lib/core/levelRules.js`, `src/lib/core/levelRules.d.ts`, `scripts/lib/env.mjs`, `scripts/build-wordlist.mjs`, `scripts/wordlist.json`, `tests/levelRules.test.ts`
- **Sequencing/depends-on**: `IC-01`
- **Risks**: Deutsche Sonderfälle (`ß`, `ie` vs. `ei`, Konsonantencluster `sch/ch/st/sp/ck/ng/qu`, Umlaute `ä/ö/ü`, Groß-/Kleinschreibung, gebeugte Endungen) müssen deterministisch und streng in der richtigen Präzedenz (Stufe 5 -> 4 -> 3 -> 2 -> 1) geprüft werden.

### IC-03 — Mini-Buch-Generator, HD-TTS-Pre-Baking & Pilotbuch

- **Purpose**: Generiert zusammenhängende 4–5-Kapitel-Bücher mit Anker-Requisiten, Plot-Kontinuität, deterministischem Satzende-Check und V2-übernommenem Gemini Flash TTS / Chirp 3 HD Audio inkl. Word-Timestamps und Silben-Hilfen.
- **Relevant requirements**: `FR-003`, `FR-004`, `FR-005`, `FR-012`, `C-003`, `C-004`
- **Affected surfaces**: `scripts/lib/tts-client.mjs`, `scripts/create-book.mjs`, `src/lib/books/drachen_zauberer/stufe-1/*`, `public/audio/books/drachen_zauberer/stufe-1/*`, `tests/bookLoader.test.ts`
- **Sequencing/depends-on**: `IC-02`
- **Risks**: Gemini TTS Rate Limits (429) und präziser Vollsatz-Audio-Schnitt vor dem letzten Wort; sauberer Retry + Caching bereits erzeugter Hilfs-Audios (`help_syllable1`, `help_full`) pro eindeutigem Zielwort spart API-Calls.

### IC-04 — Offline-Audio-Engine, Buch-Loader & Adaptiver Lesestatus

- **Purpose**: Zuverlässiges `<audio>`-Karaoke-Playback (`requestAnimationFrame` + `WordTimestamp`), Mobile-Audio-Unlock, Buch-Loader und `localStorage`-State inkl. Otter-Weckspiel & lautlosem Background-Leveling (`>= 85 %` / `< 60 %`).
- **Relevant requirements**: `FR-006`, `FR-007`, `FR-010`, `NFR-001`, `NFR-002`, `C-001`
- **Affected surfaces**: `src/lib/types/book.ts`, `src/lib/data/themes.ts`, `src/lib/data/otterTestWords.ts`, `src/lib/services/bookLoader.ts`, `src/lib/services/audioEngine.ts`, `src/lib/stores/profileStore.ts`, `tests/profileStore.test.ts`
- **Sequencing/depends-on**: `IC-01`, `IC-02`
- **Risks**: Android Chrome Autoplay-Sperren nach Pausen; durch einen auf User-Tap entsperrten persistenten `HTMLAudioElement`/Playback-Pfad und `resolveAssetUrl` bleibt Offline-Playback unter `./`-Subpfaden stabil.

### IC-05 — Ruhige Sofa-UI, Eltern-Tipp-Steuerung & Abnahme-Review

- **Purpose**: Alle 5 ruhigen Mobile-First-Screens (`OtterWakeup`, `HomeView` + Eltern-Menü, `AnchorPreview`, paginiertes `ReadingView`, `ChapterComplete`) ohne Punkte/Timer/Streaks sowie Gesamtverifikation.
- **Relevant requirements**: `FR-008`, `FR-009`, `FR-010`, `FR-011`, `NFR-003`, `NFR-004`, `NFR-005`
- **Affected surfaces**: `src/App.svelte`, `src/lib/components/OtterWakeup.svelte`, `src/lib/components/HomeView.svelte`, `src/lib/components/AnchorPreview.svelte`, `src/lib/components/ReadingView.svelte`, `src/lib/components/ChapterComplete.svelte`
- **Sequencing/depends-on**: `IC-03`, `IC-04`
- **Risks**: Paginierung und 4s-Stille-Hinweis dürfen nicht flackern oder wackeln; Touch-Zonen unten müssen auf Tablet & Smartphone im Portrait- und Landscape-Betrieb ergonomisch erreichbar sein.
