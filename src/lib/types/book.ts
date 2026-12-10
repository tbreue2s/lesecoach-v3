import type { ReadingLevel } from '../core/levelRules.js';

export type ReadingMode = 'endword' | 'alternating';

export interface WordTimestamp {
  word: string;
  startMs: number;
  endMs: number;
}

export interface AnchorWord {
  word: string;
  syllables: string[];
}

export interface TargetWordPayload {
  word: string;
  punctuation: string;
  syllables: string[];
  helpSyllable1Audio: string;
  helpFullAudio: string;
}

export interface ChapterSentence {
  index: number;
  fullText: string;
  appText: string;
  appAudioFile: string;
  appWordTimestamps: WordTimestamp[];
  targetWord: TargetWordPayload | null;
}

export interface ChapterData {
  bookId: string;
  themeId: string;
  level: ReadingLevel;
  chapterNumber: number;
  title: string;
  summarySoFar: string;
  cliffhangerPreview: string;
  anchorWords: AnchorWord[];
  sentences: ChapterSentence[];
}

export interface ChapterSummary {
  chapterNumber: number;
  title: string;
  file: string;
  sentenceCount: number;
  childWordCount: number;
}

export interface BookManifest {
  id: string;
  themeId: string;
  themeLabel: string;
  level: ReadingLevel;
  title: string;
  anchorWords: AnchorWord[];
  chapters: ChapterSummary[];
}

export interface ThemeMeta {
  id: string;
  label: string;
  icon: string;
  description: string;
}

export interface OtterTestWord {
  level: ReadingLevel;
  word: string;
  syllables: string[];
}

export interface ChapterCompletionStat {
  bookId: string;
  chapterNumber: number;
  level: ReadingLevel;
  totalChildWords: number;
  helpedWordsCount: number;
  completedAt: string;
}

export interface ReadingProfileState {
  currentLevel: ReadingLevel;
  onboardingCompleted: boolean;
  readingMode: ReadingMode;
  activeThemeId: string;
  recentStatsWindow: ChapterCompletionStat[];
  completedChapters: Record<string, boolean>;
  lastLevelAdjustment: 'up' | 'down' | null;
}
