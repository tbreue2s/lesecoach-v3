# Data Model & Contracts: LeseCoach v3

## 1. `scripts/wordlist.json`

```typescript
export type ReadingLevel = 1 | 2 | 3 | 4 | 5;

export type ThemeTag =
  | 'drachen_zauberer'
  | 'piraten'
  | 'einhorn_prinzessin'
  | 'weltraum'
  | 'universal';

export interface WordlistEntry {
  word: string;          // z. B. "Lama"
  level: ReadingLevel;   // deterministisch per Code-Filter ermittelt (1..5)
  syllables: string[];   // z. B. ["La", "ma"]
  themes: ThemeTag[];    // mindestens 1 ThemeTag
  pos?: 'noun' | 'verb' | 'adj' | 'other';
}

export interface WordlistFile {
  version: 1;
  generatedAt: string;
  count: number;
  words: WordlistEntry[];
}
```

### Deterministische Stufen-Klassifikation (`classifyWordLevel`)

Reihenfolge der Code-Prüfung (streng von schwierig nach einfach, Case-insensitive auf Grundbuchstaben):

1. **Stufe 5 (Fortgeschritten):**
   - Enthält Umlaute (`ä`, `ö`, `ü`, `Ä`, `Ö`, `Ü`) oder `ß` oder `y`/`x`/`v`/`j` in komplexer Position oder `>= 4` Silben oder Wortlänge `> 10` Zeichen oder komplexe Zusammensetzungen.
2. **Stufe 4 (Mehrgliedrige Laute):**
   - Enthält `sch`, `ch`, `st`, `sp`, `ck`, `ng`, `qu` (oder `tz`, `pf`).
3. **Stufe 3 (Zwielaute):**
   - Enthält `ei`, `au`, `eu`, `ie` (oder `äu`, falls nicht bereits Stufe 5).
4. **Stufe 1 vs. Stufe 2 (Erste offene Silben vs. Erste geschlossene Silben):**
   - **Stufe 1 (Erste Silben):** Maximal 2–3 Silben (Standard 2 Silben, bis 3 einfache CV-Silben), **nur** offene Silben (`Konsonant + Vokal` oder `Vokal` am Anfang wie `I-gel`, `O-ma`, optional unbetonte einfache Endsilbe `-en`/`-el`/`-er`/`-et` wie `Be-sen`, `I-gel`, `Pa-ket`, **keine** geschlossenen Konsonantenhäufungen, keine Doppelkonsonanten wie `ll/mm/nn/pp/tt/ss/ff/rr`, keine Zwielaute/Mehrgrapheme/Umlaute).
   - **Stufe 2 (Erste geschlossene Silben):** Einfache 1- oder 2-silbige Wörter mit geschlossenen Silben oder einfachem Auslaut-Cluster (z. B. `Hut`, `Tor`, `Wal`, `Bus`, `Rad`, `Hund`, `Mond`, `Berg`, `Burg`), ohne Zwielaute (`ei/au/eu/ie`), ohne Mehrgliedrige (`sch/ch/st/sp/ck/ng/qu`), ohne Umlaute (`ä/ö/ü`).

---

## 2. Mini-Buch & Kapitel (`src/lib/books/<theme>/stufe-<1..5>/`)

### `book.json`
```typescript
export interface BookManifest {
  id: string;                 // z. B. "drachen_zauberer-stufe-1"
  themeId: string;            // z. B. "drachen_zauberer"
  themeLabel: string;         // z. B. "Zauberer & Drachen"
  level: ReadingLevel;        // 1..5
  title: string;              // z. B. "Das Geheimnis im Drachenturm"
  anchorWords: {
    word: string;
    syllables: string[];
  }[];
  chapters: {
    chapterNumber: number;
    title: string;
    file: string;             // z. B. "chapter-01.json"
    sentenceCount: number;
    childWordCount: number;
  }[];
}
```

### `chapter-XX.json`
```typescript
export interface WordTimestamp {
  word: string;
  startMs: number;
  endMs: number;
}

export interface ChapterSentence {
  index: number;
  fullText: string;
  appText: string;            // Satz ohne Zielwort (oder ganzer Satz, falls kein Zielwort)
  appAudioFile: string;       // z. B. "audio/books/drachen_zauberer/stufe-1/app_c01_s00.mp3"
  appWordTimestamps: WordTimestamp[];
  targetWord: {
    word: string;             // z. B. "Lama"
    punctuation: string;      // z. B. "." | "!" | "?"
    syllables: string[];      // z. B. ["La", "ma"]
    helpSyllable1Audio: string; // "audio/books/drachen_zauberer/stufe-1/help/Lama_syl1.mp3"
    helpFullAudio: string;      // "audio/books/drachen_zauberer/stufe-1/help/Lama_full.mp3"
  } | null;
}

export interface ChapterData {
  bookId: string;
  themeId: string;
  level: ReadingLevel;
  chapterNumber: number;
  title: string;
  summarySoFar: string;       // 0-3 Sätze Plot-Gedächtnis für Folgekapitel
  cliffhangerPreview: string; // Kurze Vorschau fürs Kapitelende ("Nächstes Mal...")
  anchorWords: {
    word: string;
    syllables: string[];
  }[];                        // 3-4 Haupt-Ankerwörter dieses Kapitels
  sentences: ChapterSentence[]; // 15-20 Sätze
}
```

---

## 3. Client-State (`localStorage`: `lesecoach_v3_profile_v1`)

```typescript
export type ReadingMode = 'endword' | 'alternating';

export interface ChapterCompletionStat {
  bookId: string;
  chapterNumber: number;
  level: ReadingLevel;
  totalChildWords: number;
  helpedWordsCount: number;
  completedAt: string;
}

export interface ReadingProfileState {
  currentLevel: ReadingLevel;          // 1..5
  onboardingCompleted: boolean;        // true nach Otter-Weckspiel
  readingMode: ReadingMode;            // 'endword' (Default) | 'alternating'
  voiceId: 'katja' | 'conrad';
  activeThemeId: string;               // Default: 'drachen_zauberer'
  recentStatsWindow: ChapterCompletionStat[]; // Rollierendes 2-Kapitel-Fenster für Auto-Leveling
  completedChapters: Record<string, boolean>; // key: `${bookId}:c${chapterNumber}`
}
```
