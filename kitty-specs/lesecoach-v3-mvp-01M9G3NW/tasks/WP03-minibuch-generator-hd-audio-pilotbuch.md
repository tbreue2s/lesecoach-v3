---
work_package_id: WP03
title: Mini-Buch- & Kapitel-Generator, HD-TTS Pre-Baking & Pilotbuch
dependencies:
- WP02
requirement_refs:
- FR-003
- FR-004
- FR-005
- FR-012
- C-003
- C-004
planning_base_branch: feat/lesecoach-v3-mvp
merge_target_branch: feat/lesecoach-v3-mvp
branch_strategy: Planning artifacts for this mission were generated on feat/lesecoach-v3-mvp. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/lesecoach-v3-mvp unless the human explicitly redirects the landing branch.
subtasks:
- T009
- T010
- T011
- T012
phase: Phase 3 - Mini-Buch-Generator, HD-Audio & Pilotbuch
history:
- timestamp: '2026-12-10T14:55:00Z'
  agent: system
  action: Prompt generated via /spec-kitty.tasks
authoritative_surface: src/lib/books/
create_intent:
- scripts/lib/tts-client.mjs
- scripts/create-book.mjs
- tests/bookLoader.test.ts
execution_mode: code_change
owned_files:
- scripts/lib/tts-client.mjs
- scripts/create-book.mjs
- src/lib/books/**
- public/audio/**
- tests/bookLoader.test.ts
tags: []
tracker_refs: []
---

# Work Package Prompt: WP03 – Mini-Buch- & Kapitel-Generator, HD-TTS Pre-Baking & Pilotbuch

## Ziel & Scope
Implementierung der kompletten lokalen Buch- und HD-Audio-Produktionspipeline (`scripts/create-book.mjs`) unter Übernahme der bewährten TTS-Prompts, Gemini-Flash-TTS- / Chirp-3-HD-Aufrufe und Alignment/Slicing-Verfahren aus `../lesecoach-v2`, sowie Erzeugung des vollständigen 4-Kapitel-Pilotbuchs *„Zauberer & Drachen“ (Stufe 1)* samt MP3-Dateien.

## Subtasks
1. **T009**: `scripts/lib/tts-client.mjs` auf Basis von `../lesecoach-v2/scripts/generate-gemini-studio-stories.ts` und `generate-tts-demos.ts` aufbauen:
   - Gemini Flash TTS (`Kore` / `Puck`, `GEMINI_TTS_MODEL` / `gemini-3.1-flash-tts-preview` + Quota-Rotation/429-Retry) und optional Google Cloud TTS Chirp 3 HD (`de-DE-Chirp3-HD-Fenrir` / `Puck`).
   - Akustisches Word-Timestamp-Alignment (`analyzeWordBoundaries`) + `ffmpeg` PCM/WAV->MP3-Konvertierung + präziser Schnitt vor dem Zielwort (`findAcousticBoundary` / `calibrateCutPoint` + `afade`), damit `app_cXX_sYY.mp3` natürlich vor dem `role: 'child'`-Wort endet.
   - Dedizierte Generierung von `help_syllable1.mp3` (nur 1. Silbe gesprochen) und `help_full.mp3` (langsam und deutlich gesprochenes ganzes Wort) pro eindeutigem Zielwort (mit Dateicache zur Vermeidung doppelter Synthesen).
2. **T010**: `scripts/create-book.mjs`:
   - CLI-Parameter `--theme <thema> --level <1..5> --chapters <4|5> [--skip-audio]`.
   - Lädt **alle** Wörter der Zielstufe aus `scripts/wordlist.json` für `theme + universal`.
   - Lässt das LLM 3–4 Anker-Requisiten/Begleiter wählen und Kapitel 1..N (je 15–20 Sätze) sequenziell mit fortlaufendem Plot, Cliffhanger und ab Kapitel 2 einer 3-Satz-Zusammenfassung der bisherigen Kapitel schreiben (~50 % der Sätze enden natürlich auf ein Wort der Stufenliste, ~50 % frei).
   - Prüft **deterministisch** per `parseSentenceEndTarget()` aus `src/lib/core/levelRules.js` ausschließlich das letzte Wort jedes Satzes gegen die Stufen-Wortliste -> `targetWord` (`role: 'child'`, inkl. `syllables`) vs. vollständiger `app`-Satz.
   - Schreibt `src/lib/books/<theme>/stufe-<level>/book.json` & `chapter-01..0N.json` sowie `public/audio/books/<theme>/stufe-<level>/*.mp3`.
3. **T011**: Pilotbuch *„Zauberer & Drachen“ (Stufe 1, 4 Kapitel)* komplett generieren (`drachen_zauberer/stufe-1/`), inkl. aller `app_cXX_sYY.mp3`, `help/<Wort>_syl1.mp3`, `help/<Wort>_full.mp3` und Word-Timestamps.
4. **T012**: `tests/bookLoader.test.ts` prüft strukturell alle JSON-Dateien unter `src/lib/books/`, dass jedes Kapitel 15–20 Sätze hat, jedes `targetWord` deterministisch zu Stufe 1 passt und alle referenzierten MP3-Dateien unter `public/` existieren und > 0 Bytes groß sind.

## Akzeptanzkriterien & Verifikation
- 4 Kapitel für `drachen_zauberer/stufe-1` liegen vollständig vor; jedes Kapitel hat 15–20 zusammenhängende Sätze und ~8–10 verifizierte `role: 'child'`-Zielwörter am Satzende.
- Alle referenzierten `.mp3`-Dateien und `appWordTimestamps` existieren und bestehen `npm run test`.
