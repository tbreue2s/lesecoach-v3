---
work_package_id: WP04
title: Offline-Audio-Engine, Buch-Loader, Otter-Weckspiel & Adaptiver State
dependencies:
- WP03
requirement_refs:
- FR-006
- FR-007
- FR-010
- NFR-001
- NFR-002
- C-001
planning_base_branch: feat/lesecoach-v3-mvp
merge_target_branch: feat/lesecoach-v3-mvp
branch_strategy: Planning artifacts for this mission were generated on feat/lesecoach-v3-mvp. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/lesecoach-v3-mvp unless the human explicitly redirects the landing branch.
subtasks:
- T013
- T014
- T015
- T016
phase: Phase 4 - Offline-Player-Core & Adaptiver State
history:
- timestamp: '2026-12-10T14:55:00Z'
  agent: system
  action: Prompt generated via /spec-kitty.tasks
authoritative_surface: src/lib/services/
create_intent:
- tests/audioEngine.test.ts
- tests/profileStore.test.ts
execution_mode: code_change
owned_files:
- src/lib/types/**
- src/lib/data/**
- src/lib/services/**
- src/lib/stores/**
- tests/audioEngine.test.ts
- tests/profileStore.test.ts
tags: []
tracker_refs: []
---

# Work Package Prompt: WP04 – Offline-Audio-Engine, Buch-Loader, Otter-Weckspiel & Adaptiver State

## Ziel & Scope
Implementierung der gesamten Client-Logik unter `src/lib/` ohne UI-Abhängigkeiten: Buch-Loader, `<audio>`-Playback-Engine mit `requestAnimationFrame`-Karaoke-Sync (übernommen aus `../lesecoach-v2`), Otter-Weckspiel-Logik und `localStorage`-Store mit lautloser Hintergrund-Anpassung.

## Subtasks
1. **T013**: `src/lib/types/book.ts`, `src/lib/data/themes.ts` (Themen-Katalog inkl. `drachen_zauberer` aktiv + vorbereitete Themen wie `piraten`, `einhorn_prinzessin`, `weltraum`), `src/lib/data/otterTestWords.ts` (5 Testwörter Stufe 1–5 mit Silben & Hilfsaudio-Fallback/Pre-Baked-Support, z. B. *Lama, Hut, Maus, Drache, Bäcker*) und `src/lib/services/bookLoader.ts` (lädt `src/lib/books/**/book.json` & `chapter-*.json` per `import.meta.glob`).
2. **T014**: `src/lib/services/audioEngine.ts`:
   - Übernimmt `resolveAssetUrl`, `setupMobileAudioUnlock`, `playHtmlAudioWithSync` (`<audio>` + `requestAnimationFrame` + `currentTime * 1000` + `mapElapsedTimeToTokenId`) aus `../lesecoach-v2/src/lib/services/audioEngineService.ts` und `charMapper.ts`.
   - Kein `window.speechSynthesis`, kein Piper-WASM, kein Mikrofon/STT.
   - Bietet `playAppSentence(audioFile, timestamps, callbacks)`, `playHelpAudio(audioFile, onEnd)` und `stopAudio()`.
3. **T015**: `src/lib/stores/profileStore.ts`:
   - Persistiert `ReadingProfileState` in `localStorage` (`currentLevel: 1..5`, `onboardingCompleted`, `readingMode: 'endword' | 'alternating'`, `completedChapters`, `recentStatsWindow`).
   - `evaluateOtterWakeup(results)`: Sobald 2× hintereinander „Hilfe“ angetippt wird oder alle 5 Testwörter gelöst sind, wird `currentLevel` berechnet (`max(1, lastSucceededLevel)` bzw. `1` bei frühem Abbruch) und `onboardingCompleted = true` gesetzt.
   - `recordChapterResult(stat)`: Zählt Hilfe-Tipps lokal mit; berechnet über die letzten 2 Kapitel die Hilfe-freie Quote (`>= 85 %` -> `min(5, currentLevel + 1)` freischalten; `< 60 %` -> sanft `max(1, currentLevel - 1)` für das nächste Buch).
   - Aktionen für Eltern-Menü: `setManualLevel(1..5)`, `setReadingMode('endword' | 'alternating')`, `resetOtterCheck()`.
4. **T016**: Unit-Tests `tests/profileStore.test.ts` und `tests/audioEngine.test.ts` (Otter-Weckspiel alle Abbruch-/Erfolgspfade, `>= 85 %` / `< 60 %` Hintergrund-Anpassung über 2 Kapitel, `mapElapsedTimeToTokenId` Sync-Mapping, `resolveAssetUrl`).

## Akzeptanzkriterien & Verifikation
- `npm run test` und `npm run check` bestehen zu 100 %.
- Kein Import von LLM-SDKs, `SpeechRecognition` oder `window.speechSynthesis` in `src/` (`C-001`).
