---
work_package_id: WP02
title: Deterministische Wort-Matrix, Stufen-Filter & Satzende-Parser
dependencies:
- WP01
requirement_refs:
- FR-001
- FR-002
- FR-004
- NFR-004
- C-002
planning_base_branch: feat/lesecoach-v3-mvp
merge_target_branch: feat/lesecoach-v3-mvp
branch_strategy: Planning artifacts for this mission were generated on feat/lesecoach-v3-mvp. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/lesecoach-v3-mvp unless the human explicitly redirects the landing branch.
subtasks:
- T005
- T006
- T007
- T008
phase: Phase 2 - Deterministische Sprach-Regeln & Wortmatrix
history:
- timestamp: '2026-12-10T14:55:00Z'
  agent: system
  action: Prompt generated via /spec-kitty.tasks
authoritative_surface: src/lib/core/
create_intent:
- src/lib/core/levelRules.d.ts
- src/lib/core/levelRules.js
- scripts/lib/env.mjs
- scripts/build-wordlist.mjs
- scripts/wordlist.json
- tests/levelRules.test.ts
execution_mode: code_change
owned_files:
- src/lib/core/levelRules.d.ts
- src/lib/core/levelRules.js
- scripts/lib/env.mjs
- scripts/build-wordlist.mjs
- scripts/wordlist.json
- tests/levelRules.test.ts
- tests/levelRules.test.ts
tags: []
tracker_refs: []
---

# Work Package Prompt: WP02 – Deterministische Wort-Matrix, Stufen-Filter & Satzende-Parser

## Ziel & Scope
Implementierung des deterministischen Code-Filters für die 5 festen Lesestufen (`level 1..5`), des Satzende-Parsers sowie des einmaligen Wortmatrix-Generators (`scripts/build-wordlist.mjs`) zur Erstellung von `scripts/wordlist.json`.

## Subtasks
1. **T005**: `src/lib/core/levelRules.js` + `src/lib/core/levelRules.d.ts` (gemeinsam von Node `.mjs` und TypeScript/Vitest nutzbar):
   - `classifyWordLevel(word, syllables?) -> 1 | 2 | 3 | 4 | 5 | null`:
     - **Stufe 1**: Nur einfache offene Silben und grundlegende Einzelbuchstaben, max. 2–3 Silben, ohne Zwielaute (`ei, au, eu, ie`), ohne Mehrgrapheme (`sch, ch, st, sp, ck, ng, qu, tz, pf`), ohne Umlaute/ß, ohne Doppelkonsonanten oder Konsonantenhäufungen (abgedeckt werden z. B. *Ma-ma, Li-ma, La-ma, Ro-se, Na-se, Ho-se, So-fa, Ki-no, Li-mo, Lu-pe, Be-sen, I-gel, Pa-ket*).
     - **Stufe 2**: Einfache 1- oder 2-silbige Wörter mit geschlossenen Silben ohne Zwielaute/Mehrgrapheme/Umlaute (z. B. *Hut, Tor, Wal, Bus, Rad, Hund, Mond, Berg, Burg*).
     - **Stufe 3**: Wörter mit Zwielauten (`ei, au, eu, ie`), ohne Mehrgrapheme/Umlaute (z. B. *Baum, Haus, Maus, Eis, Tier, Brief, Zauberer*).
     - **Stufe 4**: Wörter mit mehrgliedrigen Lauten (`sch, ch, st, sp, ck, ng, qu`), ohne Umlaute/überlange Komposita (z. B. *Drache, Schule, Stern, Fisch, Stock, Schatz*).
     - **Stufe 5**: Umlaute (`ä, ö, ü`), `ß`, längere Zusammensetzungen und komplexe Wörter.
   - `splitWordSyllables(word)`: Validiert/normalisiert vorgetrennte Silben (`["La", "ma"]`) und stellt deterministischen Fallback bereit.
   - `parseSentenceEndTarget(sentenceText, allowedWordsMap)`: Extrahiert **ausschließlich** das letzte Wort (bereinigt um Satzzeichen), prüft es gegen die übergebene geprüfte Stufen-Wortliste und gibt `{ appText, targetWord }` zurück (`targetWord: null`, falls kein exakter Stufen-Treffer).
2. **T006**: `scripts/lib/env.mjs` aus `../lesecoach-v2` übernehmen (`loadEnv()` aus Repo-Root `.env`, Fallback auf `../lesecoach-v2/.env` vermeiden oder nur lokal dokumentieren; hier strikt `.env` im Repo-Root).
3. **T007**: `scripts/build-wordlist.mjs`:
   - Generiert per Gemini LLM ~800–1.000 deutsche Grundschulwörter (Schwerpunkt Nomen) inkl. vorgetrennter Silben in Batches.
   - Wendet zwingend `classifyWordLevel()` per Code an (LLM-Stufen-Angaben werden niemals ungeprüft übernommen).
   - Lässt die deterministisch gefilterten Wörter per LLM mit Themen-Tags versehen (`drachen_zauberer`, `piraten`, `einhorn_prinzessin`, `weltraum`, `universal`).
   - Schreibt `scripts/wordlist.json`.
4. **T008**: `scripts/wordlist.json` erstellen (mit ~800–1.000 Wörtern und guter Abdeckung aller 5 Stufen und Themen) und `tests/levelRules.test.ts` mit umfangreichen Positiv-/Negativ-Tests für alle 5 Stufen und den Satzende-Parser implementieren.

## Akzeptanzkriterien & Verifikation
- Alle Prompt-Beispiele (*Mama, Lima, Lama, Rose, Nase, Hose, Sofa, Kino, Limo, Lupe, Besen, Igel, Paket* -> Stufe 1; *Hut, Tor, Wal, Bus, Rad, Hund, Mond, Berg, Burg* -> Stufe 2; *Baum, Haus, Maus, Eis, Tier, Brief, Zauberer* -> Stufe 3; *Drache, Schule, Stern, Fisch, Stock, Schatz* -> Stufe 4; Umlaute/Komposita -> Stufe 5) werden in `tests/levelRules.test.ts` exakt klassifiziert.
- `scripts/wordlist.json` existiert, ist valides JSON mit >= 800 geprüften Wörtern über Stufe 1–5.
- `npm run test` besteht zu 100 %.
