---
work_package_id: WP05
title: Ruhige Sofa-UI, Eltern-Tipp-Steuerung & End-to-End-Verifikation
dependencies:
- WP04
requirement_refs:
- FR-008
- FR-009
- FR-010
- FR-011
- NFR-003
- NFR-004
- NFR-005
planning_base_branch: feat/lesecoach-v3-mvp
merge_target_branch: feat/lesecoach-v3-mvp
branch_strategy: Planning artifacts for this mission were generated on feat/lesecoach-v3-mvp. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/lesecoach-v3-mvp unless the human explicitly redirects the landing branch.
subtasks:
- T017
- T018
- T019
- T020
phase: Phase 5 - Ruhige Sofa-UI & End-to-End-Abnahme
history:
- timestamp: '2026-12-10T14:55:00Z'
  agent: system
  action: Prompt generated via /spec-kitty.tasks
authoritative_surface: src/lib/components/
create_intent: []
execution_mode: code_change
owned_files:
- src/lib/components/**
tags: []
tracker_refs: []
---

# Work Package Prompt: WP05 – Ruhige Sofa-UI, Eltern-Tipp-Steuerung & End-to-End-Verifikation

## Ziel & Scope
Umsetzung der ruhigen, Mobile-First Sofa-Oberfläche in Svelte 5 (ohne Punkte, Timer, Streaks oder wackelnde Animationen) inklusive Otter-Weckspiel, Startbildschirm, Eltern-Menü, 15s-Ankerwort-Vorschau, paginiertem Lese-Screen und Binge-Reading-Kapitelabschluss sowie abschließender Review-Subagent-Prüfung.

## Subtasks
1. **T017**: `OtterWakeup.svelte` (schlafender Otter, 5 Zauberwörter in `#2563EB`/`#DC2626`-Silben, Eltern-Buttons *„Hilfe 🦦“* / *„Geschafft ✓“*, fröhliches Aufwachen) und `HomeView.svelte` (Themenwahl mit aktivem Pilot „Zauberer & Drachen“ + vorbereiteten Ordnern, Kapitel-Übersicht des aktuellen Mini-Buchs, dezentes Eltern-Menü mit *„Stufen-Check wiederholen“*, manuellem Stufen-Regler `1..5` und Umschalter *„Nur Zielwort am Satzende“* vs. *„Wechsellesen“*).
2. **T018**: `AnchorPreview.svelte` (15-Sekunden-Ankerwort-Vorschau der 3–4 Haupt-Ankerwörter des Kapitels groß in `#2563EB` für 1. Silbe/Einsilber und `#DC2626` für 2. Silbe + „Jetzt lesen“-Button) und `ReadingView.svelte`:
   - Paginiert auf 3–4 Sätze pro Seite (kein Scroll-Wall-of-Text), warmer Buchhintergrund, große Fibel-freundliche Schrift.
   - Spielt `app`-MP3s mit gelbem Karaoke-Highlighting via `requestAnimationFrame`.
   - Pausiert am Satzende vor `role: 'child'`-Wort (oder bei *Wechsellesen*-Sätzen vor dem Kind-Satz); zeigt Zielwort in blau/roten Silben.
   - Unten zwei große Touch-Zonen: rechts *„Geschafft ✓“* (grüne Markierung + nahtloser Start des nächsten Satzes), links *„Hilfe 🦦“* (nach 4 s Stille sanft durch ruhigen Rahmen/Helligkeit hervorgehoben, ohne Wackeln; 1. Tipp -> `help_syllable1.mp3`, 2. Tipp -> `help_full.mp3` + Vormerkung fürs Kapitelende).
3. **T019**: `ChapterComplete.svelte` (falls Hilfe-Wörter angefallen sind: kurze ruhige Nachlese dieser Wörter mit Abhör-Tipp; ruhiger Kapitel-Stempel; neugierige Vorschau auf Kapitel `N+1`; großer Button *„Direkt weiter zu Kapitel X →“* + kleinerer *„Für heute fertig“*) und `src/lib/components/AppRouter.svelte` (Navigation zwischen den 5 Zuständen, automatisch von `src/App.svelte` eingebunden).
4. **T020**: Vollständige Verifikation (`npm run test`, `npm run check`, `npm run build`) und Start eines unabhängigen **Review-Subagenten** (im frischen Kontext), der `git diff`, die Natürlichkeit der generierten Kapiteltexte und `npm run build` prüft.

## Akzeptanzkriterien & Verifikation
- Alle UI-Screens sind responsiv für Android-Tablets & Smartphones ohne horizontales Überlaufen und ohne Punkte/Timer/Streaks.
- `npm run test`, `npm run check` und `npm run build` laufen nach den letzten Edits sauber durch.
- Review-Subagent gibt grünes Licht zu `git diff`, Pilotbuch-Qualität und Build.
