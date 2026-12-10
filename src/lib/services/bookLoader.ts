import type { ReadingLevel } from '../core/levelRules.js';
import type { BookManifest, ChapterData } from '../types/book';

const bookModules = import.meta.glob<{ default: BookManifest }>('../books/**/book.json', {
  eager: true,
});

const chapterModules = import.meta.glob<{ default: ChapterData }>('../books/**/chapter-*.json', {
  eager: true,
});

const booksByKey = new Map<string, BookManifest>();
const chaptersByKey = new Map<string, ChapterData>();

for (const [modPath, mod] of Object.entries(bookModules)) {
  const manifest = mod.default ?? (mod as unknown as BookManifest);
  if (manifest?.themeId && manifest?.level) {
    booksByKey.set(`${manifest.themeId}:stufe-${manifest.level}`, manifest);
  } else {
    console.warn('[bookLoader] Ungültiges book.json übersprungen:', modPath);
  }
}

for (const mod of Object.values(chapterModules)) {
  const ch = mod.default ?? (mod as unknown as ChapterData);
  if (ch?.bookId && ch?.chapterNumber) {
    chaptersByKey.set(`${ch.bookId}:c${ch.chapterNumber}`, ch);
  }
}

export function getAllBooks(): BookManifest[] {
  return Array.from(booksByKey.values());
}

export function getAvailableThemeIds(): Set<string> {
  return new Set(getAllBooks().map((b) => b.themeId));
}

/**
 * Liefert das passende Buch für Thema + Zielstufe; falls für diese Stufe noch kein Buch
 * generiert wurde, fällt es sauber auf das nächstgelegene verfügbare Buch des Themas zurück.
 */
export function getBookForThemeAndLevel(themeId: string, level: ReadingLevel): BookManifest | null {
  const exact = booksByKey.get(`${themeId}:stufe-${level}`);
  if (exact) return exact;

  const sameTheme = getAllBooks()
    .filter((b) => b.themeId === themeId)
    .sort((a, b) => Math.abs(a.level - level) - Math.abs(b.level - level));
  if (sameTheme.length > 0) return sameTheme[0];

  return getAllBooks()[0] ?? null;
}

export function getChapterData(bookId: string, chapterNumber: number): ChapterData | null {
  return chaptersByKey.get(`${bookId}:c${chapterNumber}`) ?? null;
}
