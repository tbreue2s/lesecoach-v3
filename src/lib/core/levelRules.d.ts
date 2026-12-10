export type ReadingLevel = 1 | 2 | 3 | 4 | 5;

export interface AllowedWordInfo {
  word: string;
  level: number;
  syllables: string[];
}

export interface SentenceTargetWord {
  word: string;
  punctuation: string;
  syllables: string[];
}

export interface ParsedSentenceEnd {
  fullText: string;
  appText: string;
  targetWord: SentenceTargetWord | null;
}

export function stripOuterPunctuation(token: string): { clean: string; punctuation: string };
export function splitSyllables(word: string): string[];
export function normalizeSyllables(word: string, providedSyllables?: string[]): string[];
export function classifyWordLevel(rawWord: string, providedSyllables?: string[]): ReadingLevel | null;
export function parseSentenceEndTarget(
  sentenceText: string,
  allowedWords: Map<string, AllowedWordInfo> | Record<string, AllowedWordInfo>
): ParsedSentenceEnd;
