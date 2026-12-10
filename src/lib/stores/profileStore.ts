import { writable } from 'svelte/store';
import type { ReadingLevel } from '../core/levelRules.js';
import type {
  ChapterCompletionStat,
  ReadingMode,
  ReadingProfileState,
} from '../types/book';

export const PROFILE_STORAGE_KEY = 'lesecoach_v3_profile_v1';

const DEFAULT_PROFILE: ReadingProfileState = {
  currentLevel: 1,
  onboardingCompleted: false,
  readingMode: 'endword',
  activeThemeId: 'drachen_zauberer',
  recentStatsWindow: [],
  completedChapters: {},
  lastLevelAdjustment: null,
};

function clampLevel(lvl: number): ReadingLevel {
  if (lvl <= 1) return 1;
  if (lvl >= 5) return 5;
  return Math.round(lvl) as ReadingLevel;
}

function loadInitialProfile(): ReadingProfileState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_PROFILE };
  }
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<ReadingProfileState>;
    return {
      currentLevel: clampLevel(Number(parsed.currentLevel ?? 1)),
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
      readingMode: parsed.readingMode === 'alternating' ? 'alternating' : 'endword',
      activeThemeId: typeof parsed.activeThemeId === 'string' ? parsed.activeThemeId : 'drachen_zauberer',
      recentStatsWindow: Array.isArray(parsed.recentStatsWindow) ? parsed.recentStatsWindow.slice(-2) : [],
      completedChapters:
        parsed.completedChapters && typeof parsed.completedChapters === 'object'
          ? parsed.completedChapters
          : {},
      lastLevelAdjustment:
        parsed.lastLevelAdjustment === 'up' || parsed.lastLevelAdjustment === 'down'
          ? parsed.lastLevelAdjustment
          : null,
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

function persistProfile(state: ReadingProfileState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage-Fehler still ignorieren
  }
}

/**
 * Berechnet aus den Ergebnissen des Otter-Weckspiels (Stufe 1..5, Abbruch nach 2x Hilfe in Folge)
 * die passende Start-Lesestufe.
 */
export function computeOtterLevel(
  results: { level: ReadingLevel; success: boolean }[]
): ReadingLevel {
  let highestSuccess: ReadingLevel = 1;
  let consecutiveHelp = 0;

  for (const item of results) {
    if (item.success) {
      highestSuccess = clampLevel(Math.max(highestSuccess, item.level));
      consecutiveHelp = 0;
    } else {
      consecutiveHelp++;
      if (consecutiveHelp >= 2) {
        break;
      }
    }
  }

  return highestSuccess;
}

function createProfileStore() {
  const { subscribe, set, update } = writable<ReadingProfileState>(loadInitialProfile());

  const saveAndReturn = (next: ReadingProfileState): ReadingProfileState => {
    persistProfile(next);
    return next;
  };

  return {
    subscribe,

    completeOtterWakeup(level: ReadingLevel) {
      update((s) =>
        saveAndReturn({
          ...s,
          currentLevel: clampLevel(level),
          onboardingCompleted: true,
          lastLevelAdjustment: null,
        })
      );
    },

    resetOtterCheck() {
      update((s) =>
        saveAndReturn({
          ...s,
          onboardingCompleted: false,
        })
      );
    },

    setManualLevel(level: ReadingLevel) {
      update((s) =>
        saveAndReturn({
          ...s,
          currentLevel: clampLevel(level),
          recentStatsWindow: [],
          lastLevelAdjustment: null,
        })
      );
    },

    setReadingMode(readingMode: ReadingMode) {
      update((s) =>
        saveAndReturn({
          ...s,
          readingMode,
        })
      );
    },

    setActiveTheme(activeThemeId: string) {
      update((s) =>
        saveAndReturn({
          ...s,
          activeThemeId,
        })
      );
    },

    /**
     * Erfasst ein abgeschlossenes Kapitel und passt die Stufe lautlos im Hintergrund an:
     * Über 2 Kapitel >= 85 % ohne Hilfe -> currentLevel + 1 (max 5).
     * Über 2 Kapitel < 60 % ohne Hilfe -> currentLevel - 1 (min 1).
     */
    recordChapterCompletion(stat: ChapterCompletionStat) {
      update((s) => {
        const key = `${stat.bookId}:c${stat.chapterNumber}`;
        const completedChapters = { ...s.completedChapters, [key]: true };
        const windowStats = [...s.recentStatsWindow, stat].slice(-2);

        let nextLevel = s.currentLevel;
        let adjustment: 'up' | 'down' | null = null;
        let nextWindow = windowStats;

        if (windowStats.length >= 2) {
          const totalWords = windowStats.reduce((sum, item) => sum + item.totalChildWords, 0);
          const totalHelped = windowStats.reduce((sum, item) => sum + item.helpedWordsCount, 0);

          if (totalWords > 0) {
            const unassistedRatio = (totalWords - totalHelped) / totalWords;
            if (unassistedRatio >= 0.85 && s.currentLevel < 5) {
              nextLevel = clampLevel(s.currentLevel + 1);
              adjustment = 'up';
              nextWindow = [];
            } else if (unassistedRatio < 0.60 && s.currentLevel > 1) {
              nextLevel = clampLevel(s.currentLevel - 1);
              adjustment = 'down';
              nextWindow = [];
            }
          }
        }

        return saveAndReturn({
          ...s,
          currentLevel: nextLevel,
          completedChapters,
          recentStatsWindow: nextWindow,
          lastLevelAdjustment: adjustment,
        });
      });
    },

    resetAll() {
      const fresh = { ...DEFAULT_PROFILE };
      persistProfile(fresh);
      set(fresh);
    },
  };
}

export const profileStore = createProfileStore();
