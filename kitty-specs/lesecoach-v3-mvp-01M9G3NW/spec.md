# Mission Specification: LeseCoach v3 PWA & Offline Content Pipeline

**Mission Branch**: `feat/lesecoach-v3-mvp`  
**Mission Slug**: `lesecoach-v3-mvp-01M9G3NW`  
**Created**: 2026-12-10  
**Status**: Draft  
**Input**: User specification for `lesecoach-v3` (Vite + Svelte + TypeScript offline-first PWA, reusing proven V2 TTS/playback/PWA patterns while replacing live LLM/STT/9-level matrix with 5 fixed levels, pre-baked mini-books, and parent-tap sofa reading).

---

## Architektur-Überblick & Abgrenzung zu V2

```mermaid
flowchart LR
  subgraph PC["1. Lokale Content-Pipeline (scripts/) — nur auf Entwickler-PC"]
    W["build-wordlist.mjs\n~800-1000 Wörter -> Code-Filter (1..5) -> Themen-Tags"] --> WL["scripts/wordlist.json"]
    WL --> CB["create-book.mjs\n4-5 Kapitel Plot + Ankerwörter + Satzende-Check"]
    CB --> BK["src/lib/books/<thema>/stufe-<1..5>/\nchapter-01..05.json"]
    CB --> TTS["Gemini Flash TTS / Chirp 3 HD\n+ Alignment + ffmpeg"]
    TTS --> MP3["public/audio/books/<thema>/stufe-<1..5>/\napp_sXX.mp3 + help_syllable1.mp3 + help_full.mp3"]
  end

  subgraph PWA["2. Offline-Player (src/) — Tablet & Smartphone PWA"]
    BK --> APP["Svelte Offline-Player\n(Otter-Weckspiel, Anker-Vorschau, 3-4 Sätze/Seite)"]
    MP3 --> AUDIO["<audio> + rAF Karaoke-Sync\n+ Eltern-Tipp-Steuerung"]
    AUDIO --> APP
  end
```

- **Bewusst aus `../lesecoach-v2` übernommen:**
  - TTS-Stimmkonfiguration (`Klara` / `Konrad`), `.env`-Anbindung (`GEMINI_API_KEY`, optional `GEMINI_TTS_MODEL` / `GOOGLE_CLOUD_TTS_KEY`), Gemini Flash TTS / Chirp 3 HD Synthese, akustische Wortgrenzen-Analyse (`WordBoundary`), Vollsatz-Prosodie-Schnitt (`ffmpeg`).
  - Browser-`<audio>`-Playback-Logik mit `requestAnimationFrame` + Word-Timestamps (`mapElapsedTimeToTokenId`) und Mobile-Audio-Unlock.
  - GitHub-Pages- & PWA-Deployment (`base: './'` in `vite.config.ts`, `vite-plugin-pwa` mit `display: "standalone"`, Offline-Caching via Workbox, `.github/workflows/deploy.yml`).
- **Bewusst weggelassen aus V2:**
  - Keine 9-Stufen-Scoring-Matrix (stattdessen 5 feste Lesestufen).
  - Keine Live-LLMs in der App, keine Mikrofon-/Spracherkennung (STT), kein `window.speechSynthesis` (stattdessen ruhige Eltern-Tipp-Steuerung + vorab gebackene HD-Audios).
  - Keine isolierten 4-Satz-Zufallsgeschichten (stattdessen fortlaufende Mini-Bücher mit 4–5 Kapiteln).

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Offline-Wortmatrix & Stufengerechte Mini-Buch-Generierung (Priority: P1)

Als Content-Autor auf dem PC möchte ich per lokalem Node-Skript eine deterministisch geprüfte deutsche Grundschul-Wortmatrix (`scripts/wordlist.json`) aufbauen und daraus zusammenhängende 4–5-Kapitel-Mini-Bücher samt HD-Audios und Word-Timestamps generieren, damit auf dem Tablet 100 % offlinefähige, didaktisch exakte Leseabenteuer bereitstehen.

**Why this priority**: Ohne geprüfte Wortmatrix, zusammenhängende Kapitel und vorab gebackene MP3s hat der Offline-Player keine Inhalte.

**Independent Test**: `npm run test` prüft den deterministischen Stufen-Filter (`level 1..5`) und den Satzende-Parser an positiven und negativen Beispielwörtern; der Pilot-Lauf von `scripts/create-book.mjs` erzeugt ein komplettes 4-Kapitel-Buch *„Zauberer & Drachen“ (Stufe 1)* unter `src/lib/books/drachen_zauberer/stufe-1/` inklusive MP3s und `metadata.json`.

**Acceptance Scenarios**:

1. **Given** `scripts/build-wordlist.mjs` wird ausgeführt, **When** das LLM ~800–1.000 Grundschulwörter (Schwerpunkt Nomen) vorschlägt, **Then** ordnet der deterministische Code-Filter (Regex/Silbenregeln) jedes gültige Wort eindeutig genau einer Lesestufe `1..5` zu, speichert Sprechsilben (`syllables`) und lässt es thematisch taggen (`drachen_zauberer`, `piraten`, `einhorn_prinzessin`, `weltraum`, `universal`).
2. **Given** `scripts/wordlist.json` liegt vor, **When** `scripts/create-book.mjs --theme drachen_zauberer --level 1 --chapters 4` gestartet wird, **Then** entstehen 4 aufeinander aufbauende Kapitel à 15–20 Sätze mit 3–4 wiederkehrenden Anker-Requisiten/Begleitern, Plot-Zusammenfassung ab Kapitel 2, deterministischem Satzende-Check (`role: 'child'` nur bei exaktem Stufentreffer am Satzende) sowie MP3s (`app`, `help_syllable1`, `help_full`) inkl. Word-Timestamps.

---

### User Story 2 - Erststart mit „Otter-Weckspiel“ & Adaptive Hintergrund-Anpassung (Priority: P1)

Als Elternteil möchte ich beim ersten Öffnen der App in ca. 45 Sekunden spielerisch die passende Startstufe (1–5) meines Kindes ermitteln, ohne manuell Buchstabenlisten abhaken zu müssen, und die App im Hintergrund sanft auf Fortschritte oder Überforderung reagieren lassen.

**Why this priority**: Sofortige, stressfreie Einstufung ist der Einstiegspunkt in die App und bestimmt, welches Kapitel-Level geöffnet wird.

**Independent Test**: Beim ersten Start (leerer `localStorage`) erscheint das Otter-Weckspiel; 2× *„Hilfe 🦦“* hintereinander oder das Lösen aller 5 Stufenwörter beendet das Spiel, weckt den Otter auf und persistiert `currentLevel` (1–5) im `localStorage`. Über die Einstellungen lässt sich der Check wiederholen.

**Acceptance Scenarios**:

1. **Given** die App startet ohne gespeichertes `currentLevel`, **When** das Kind die Zauberwörter (je 1 pro Stufe 1–5, z. B. *Lama, Hut, Maus, Drache, Bäcker*) liest und der Elternteil *„Geschafft ✓“* oder *„Hilfe 🦦“* tippt, **Then** wacht der Otter nach dem ersten *„Hilfe“*-Doppelpack (oder nach Stufe 5) auf und setzt `currentLevel` passend.
2. **Given** das Kind liest 2 Kapitel auf `currentLevel`, **When** die Hilfe-freie Quote über 2 Kapitel `>= 85 %` erreicht, **Then** schaltet die App automatisch `currentLevel + 1` (max. 5) frei; sinkt sie unter `60 %`, regelt sie für das nächste Buch auf `max(1, currentLevel - 1)` herunter.

---

### User Story 3 - Ruhiges Sofa-Lesen mit Audio-Sync & Eltern-Tipp-Steuerung (Priority: P1)

Als Elternteil neben meinem Kind auf dem Sofa möchte ich eine ruhige, paginierte Buchansicht (3–4 Sätze pro Seite), in der die App die Erzählteile mit gelbem Karaoke-Highlighting vorliest, vor dem Zielwort am Satzende pausiert und über zwei große Touch-Zonen (*„Hilfe 🦦“* / *„Geschafft ✓“*) gesteuert wird.

**Why this priority**: Das gemeinsame Vorlesen und Zielwort-Lesen ist die Kerninteraktion der gesamten PWA.

**Independent Test**: Auf dem Lese-Screen eines Kapitels von *„Zauberer & Drachen“ (Stufe 1)* werden zunächst 15 Sekunden lang (oder per Weiter-Tipp) die 3–4 Ankerwörter in blau/roten Silben gezeigt; danach liest die App Satz 1 vor (gelbes Highlighting via `requestAnimationFrame`), stoppt vor dem `role: 'child'`-Wort, zeigt blau/rote Silben, hebt nach 4 s Stille *„Hilfe 🦦“* sanft hervor und spielt bei 1. Tipp `help_syllable1.mp3`, bei 2. Tipp `help_full.mp3`.

**Acceptance Scenarios**:

1. **Given** ein Kapitel startet, **When** die 15-Sekunden-Ankerwort-Vorschau läuft, **Then** werden die 3–4 Haupt-Ankerwörter des Kapitels groß in `#2563EB` / `#DC2626` Silbenfärbung gezeigt (inkl. Option „Sofort starten“).
2. **Given** Seite 1 (3–4 Sätze) wird gelesen, **When** ein `role: 'app'`-Segment läuft, **Then** hebt `requestAnimationFrame` + Word-Timestamps das aktuelle Wort sanft gelb hervor und stoppt präzise vor dem `role: 'child'`-Zielwort.
3. **Given** das Audio pausiert beim Zielwort, **When** der Elternteil rechts *„Geschafft ✓“* tippt, **Then** wird das Wort grün markiert und der nächste Satz (bzw. Seitenwechsel) startet nahtlos.
4. **Given** das Audio pausiert beim Zielwort, **When** 4 Sekunden nichts getippt wird, **Then** wird *„Hilfe 🦦“* links sanft (ohne Wackeln) hervorgehoben; Tipp 1 spielt `help_syllable1.mp3`, Tipp 2 spielt `help_full.mp3` und merkt das Wort für das Kapitelende vor.

---

### User Story 4 - Binge-Reading-Kapitelabschluss, Startbildschirm & Eltern-Menü (Priority: P2)

Als Kind und Elternteil möchte ich am Kapitelende schwierige Wörter noch einmal kurz nachlesen können und über einen großen Button direkt ins nächste Kapitel springen – sowie über das Start- und Eltern-Menü Thema, Stufe (1–5) und Lesemodus (*Nur Zielwort am Satzende* vs. *Wechsellesen*) anpassen können.

**Why this priority**: Fördert Lesemotivation über mehrere Kapitel am Stück und gibt Eltern unaufdringliche Kontrolle.

**Independent Test**: Am Kapitelende erscheinen vorgemerkte Hilfe-Wörter zum Nachlesen, gefolgt von Stempel, Vorschau auf Kapitel `N+1` und dem primären Button „Direkt weiter zu Kapitel N+1 →“. Im Eltern-Menü lassen sich Level (1–5), Stufen-Check-Wiederholung und Leseanteil umschalten.

**Acceptance Scenarios**:

1. **Given** ein Kapitel ist abgeschlossen und hatte `>= 1` Hilfe-Wort, **When** der Abschluss-Screen öffnet, **Then** werden genau diese Hilfe-Wörter noch einmal in blau/roten Silben zum Nachlesen (mit Abhör-Möglichkeit via `help_full.mp3`) angezeigt, bevor Stempel und Weiter-Button dominieren.
2. **Given** der Startbildschirm ist geöffnet, **When** das Eltern-Menü geöffnet wird, **Then** stehen „Stufen-Check wiederholen“, manueller Stufen-Regler (`1..5`) und Leseanteil-Umschalter (*Nur Zielwort am Satzende* vs. *Wechsellesen*) bereit; im Thema-Bereich ist „Zauberer & Drachen“ aktiv und weitere Themen-Ordner werden dynamisch erkannt.

---

### Edge Cases

- **Kein gültiges Stufen-Zielwort am Satzende:** Falls das letzte Wort eines LLM-generierten Satzes den deterministischen Stufen-Filter verfehlt oder nicht in der Themen-/Universal-Liste steht, wird der gesamte Satz als `role: 'app'` klassifiziert (kein falsches Kind-Wort).
- **Wortwiederholung / Sonderzeichen / Groß-Kleinschreibung:** Satzzeichen (`.`, `!`, `?`, `,`, `„`, `“`) werden beim Satzende-Abgleich gestrippt; gebeugte Formen oder Eigennamen außerhalb der verifizierten Stufenliste werden nicht fälschlich zu `role: 'child'`.
- **Android Autoplay-Sperre & Offline-Betrieb:** Nach der ersten Nutzer-Interaktion entsperrt die App `AudioContext` / `HTMLAudioElement`; alle App-Dateien, Buch-JSONs und MP3s werden vom Workbox-Service-Worker für 100 % Offline-Betrieb auf dem Tablet gecacht.
- **Wechsellesen-Modus:** Wählt der Elternteil im Menü *Wechsellesen*, darf das Kind abwechselnd ganze geeignete Sätze lesen (ohne dass dafür neue MP3s nötig wären – die App pausiert nach einem App-Satz beim nächsten Kind-Satz).
- **Keine Punkte, Timer oder Streaks:** Auf keinem Kinder-Screen erscheinen Punktzahlen, Countdowns, Fehlerzähler oder hektische Animationen.

---

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status |
|----|-------|------------|----------|--------|
| FR-001 | Deterministischer 5-Stufen-Wortfilter & Silben-Schema | Als Autor brauche ich `scripts/build-wordlist.mjs`, das per Code (Regex/Silbenregeln) jedes Wort eindeutig Stufe 1–5 zuordnet und `syllables` speichert. | High | Open |
| FR-002 | Themen-Tagging & `scripts/wordlist.json` | Als Autor brauche ich ~800–1.000 deutsche Grundschulwörter (Schwerpunkt Nomen) mit Themen-Tags (`drachen_zauberer`, `piraten`, `einhorn_prinzessin`, `weltraum`, `universal`). | High | Open |
| FR-003 | Zusammenhängender Mini-Buch-Generator | Als Autor brauche ich `scripts/create-book.mjs` für 4–5 aufeinander aufbauende Kapitel (15–20 Sätze, 3–4 Anker-Requisiten, ~50 % Zielwort-Sätze, 3-Satz-Plot-Gedächtnis ab Kap. 2). | High | Open |
| FR-004 | Deterministischer Satzende-Parser | Als System prüfe ich ausschließlich das letzte Wort jedes Satzes gegen die geprüfte Stufen-Wortliste und setze nur bei Treffer `role: 'child'` + `syllables`. | High | Open |
| FR-005 | HD-Audio Pre-Baking & Word-Timestamps | Als Autor erzeuge ich per V2-TTS-Pipeline (Gemini Flash TTS / Chirp 3 HD + Alignment + `ffmpeg`) pro `app`-Segment MP3 + Word-Timestamps sowie pro eindeutigem `child`-Wort `help_syllable1.mp3` & `help_full.mp3`. | High | Open |
| FR-006 | Otter-Weckspiel (Erststart-Einstufung) | Als Elternteil/Kind ermittle ich beim Erststart mit 5 Testwörtern (Stufe 1–5) und „Geschafft ✓“ / „Hilfe 🦦“ (Abbruch nach 2× Hilfe in Folge) `currentLevel` in `localStorage`. | High | Open |
| FR-007 | Lautlose Hintergrund-Anpassung | Als System zähle ich Tipps lokal mit und passe über 2 Kapitel bei `>= 85 %` Hilfe-frei auf `level + 1` bzw. bei `< 60 %` auf `level - 1` an. | High | Open |
| FR-008 | Startbildschirm, Themenwahl & Eltern-Menü | Als Nutzer sehe ich aktive Themen (Pilot: „Zauberer & Drachen“), Kapitel-Übersicht und ein dezentes Eltern-Menü (Check wiederholen, Level 1–5, Zielwort vs. Wechsellesen). | High | Open |
| FR-009 | 15-Sekunden-Ankerwort-Vorschau | Als Kind sehe ich vor Kapitelstart 15 s lang die 3–4 Ankerwörter des Kapitels groß in `#2563EB` / `#DC2626` Silbenfärbung. | Medium | Open |
| FR-010 | Paginierter Lese-Screen & Karaoke-Playback | Als Kind/Elternteil lese ich 3–4 Sätze pro Seite auf warmem Hintergrund mit `requestAnimationFrame`-Karaoke-Sync, Auto-Pause vor `role: 'child'`, 4s-Stille-Hinweis auf „Hilfe 🦦“ (Tipp 1: Silbe 1, Tipp 2: ganzes Wort) und „Geschafft ✓“. | High | Open |
| FR-011 | Binge-Reading-Kapitelabschluss | Als Kind sehe ich ggf. Hilfe-Wörter zum Nachlesen, einen ruhigen Kapitel-Stempel, Vorschau auf das nächste Kapitel und „Direkt weiter zu Kapitel X →“. | Medium | Open |
| FR-012 | Pilot-Buch „Zauberer & Drachen“ (Stufe 1, 4 Kapitel) | Als Produkt-Team liefern wir 4 vollständige, natürlich klingende Kapitel inkl. geprüfter MP3s und Word-Timestamps aus. | High | Open |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | 100 % Offline-Fähigkeit | Nach initialem Laden laufen alle App-Views, Texte und MP3s ohne Netzwerkzugriff über Workbox Service Worker (`vite-plugin-pwa`). | Reliability | High | Open |
| NFR-002 | 60fps Karaoke-Sync & Touch-Latenz | DOM-Highlighting via `requestAnimationFrame` ohne Virtual-DOM-Ruckler; Eltern-Tipp reagiert < 50 ms auf Touch-Events. | Performance | High | Open |
| NFR-003 | Ruhige, kindgerechte Ästhetik | Warmer Buchhintergrund (`#FBF9F5`), Fibel-freundliche Schrift (`Andika`/`Lexend`), keine Timer, Punkte, Streaks oder wackelnden UI-Elemente. | Usability | High | Open |
| NFR-004 | Deterministische Test-Abdeckung | Unit-Tests (`npm run test` via Vitest) decken den 5-Stufen-Filter, Satzende-Parser, Otter-Weckspiel-Logik und Background-Leveling vollständig ab. | Maintainability | High | Open |
| NFR-005 | Android-Tablet & GitHub-Pages-Kompatibilität | `base: './'`, `display: "standalone"`, Mobile-Audio-Unlock und funktionierender `npm run build` + `.github/workflows/deploy.yml`. | Portability | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Keine Live-KI / STT / Browser-TTS in `src/` | Im Browser-Bundle (`src/`) dürfen weder LLM-API-Calls, `SpeechRecognition` noch `window.speechSynthesis` vorkommen. | Technical | High | Open |
| C-002 | Keine manuelle Buchstaben-Konfiguration | Eltern wählen niemals einzelne Laute/Buchstaben aus; ausschließlich 5 feste Lesestufen. | Product | High | Open |
| C-003 | Strikte Trennung `scripts/` vs. `src/` | LLM- und TTS-API-Keys (`.env`) werden ausschließlich lokal in `scripts/` genutzt und niemals ins Frontend gebundelt. | Security | High | Open |
| C-004 | V2-Wiederverwendung ohne Altlasten | V2-TTS-Aufrufe, Word-Timestamp-Sync und PWA-Setup werden übernommen; 9-Stufen-Matrix, STT und Piper-WASM entfallen. | Technical | High | Open |

### Key Entities

- **WordEntry (`scripts/wordlist.json`)**: `{ word: string, level: 1 | 2 | 3 | 4 | 5, syllables: string[], themes: ThemeId[], pos?: 'noun' | 'other' }`.
- **Book & Chapter (`src/lib/books/<theme>/stufe-<1..5>/`)**: `book.json` (Metadaten, Titel, Ankerwörter, Kapitel-Liste) + `chapter-01..05.json` (`chapterNumber`, `title`, `summarySoFar`, `cliffhangerPreview`, `anchorWords`, `sentences[]` mit `segments[]` `{ role: 'app' | 'child', text, syllables?, audioFile?, wordTimestamps? }`).
- **ReadingProfile (`localStorage`)**: `{ currentLevel: 1..5, onboardingCompleted: boolean, readingMode: 'endword' | 'alternating', voiceId: 'katja' | 'conrad', chapterStats: ChapterStat[], completedChapters: Record<string, boolean> }`.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `npm run test` besteht zu 100 % inkl. umfassender Tests für den deterministischen Stufen-Filter (`level 1..5`) und den Satzende-Parser.
- **SC-002**: `npm run build` erzeugt ein fehlerfreies Produktions-Bundle mit PWA-Manifest (`display: "standalone"`) und Offline-Caching aller Buch- und MP3-Assets.
- **SC-003**: Das generierte 4-Kapitel-Pilotbuch *„Zauberer & Drachen“ (Stufe 1)* enthält pro Kapitel 15–20 flüssige Sätze mit fortlaufendem Plot, ~8–10 deterministisch verifizierten Stufe-1-Zielwörtern am Satzende, vollständigen MP3-Dateien (`app`, `help_syllable1`, `help_full`) und Word-Timestamps.
- **SC-004**: Ein unabhängiger Review-Subagent bestätigt nach Prüfung von `git diff`, Kapiteltext-Natürlichkeit und `npm run build` die Abnahmereife.
