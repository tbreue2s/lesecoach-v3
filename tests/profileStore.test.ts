import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { profileStore, computeOtterLevel } from '../src/lib/stores/profileStore';

describe('Otter-Weckspiel Auswertung', () => {
  it('setzt Stufe 1, wenn bereits die ersten beiden Wörter Hilfe brauchten', () => {
    const level = computeOtterLevel([
      { level: 1, success: false },
      { level: 2, success: false },
    ]);
    expect(level).toBe(1);
  });

  it('setzt Stufe 2, wenn Stufe 1 & 2 gelöst wurden und danach 2x Hilfe kommt', () => {
    const level = computeOtterLevel([
      { level: 1, success: true },
      { level: 2, success: true },
      { level: 3, success: false },
      { level: 4, success: false },
    ]);
    expect(level).toBe(2);
  });

  it('setzt Stufe 5, wenn alle 5 Zauberwörter gelöst wurden', () => {
    const level = computeOtterLevel([
      { level: 1, success: true },
      { level: 2, success: true },
      { level: 3, success: true },
      { level: 4, success: true },
      { level: 5, success: true },
    ]);
    expect(level).toBe(5);
  });
});

describe('profileStore: lautlose Hintergrund-Anpassung & Persistenz', () => {
  beforeEach(() => {
    window.localStorage.clear();
    profileStore.resetAll();
  });

  it('schaltet nach 2 Kapiteln mit >= 85% ohne Hilfe automatisch auf Stufe + 1', () => {
    profileStore.completeOtterWakeup(1);
    profileStore.recordChapterCompletion({
      bookId: 'drachen_zauberer-stufe-1',
      chapterNumber: 1,
      level: 1,
      totalChildWords: 10,
      helpedWordsCount: 1, // 90%
      completedAt: new Date().toISOString(),
    });
    expect(get(profileStore).currentLevel).toBe(1);

    profileStore.recordChapterCompletion({
      bookId: 'drachen_zauberer-stufe-1',
      chapterNumber: 2,
      level: 1,
      totalChildWords: 10,
      helpedWordsCount: 1, // Gesamt 18/20 = 90%
      completedAt: new Date().toISOString(),
    });

    const state = get(profileStore);
    expect(state.currentLevel).toBe(2);
    expect(state.lastLevelAdjustment).toBe('up');
  });

  it('regelt nach 2 Kapiteln mit < 60% ohne Hilfe sanft um 1 Stufe herunter', () => {
    profileStore.completeOtterWakeup(3);
    profileStore.recordChapterCompletion({
      bookId: 'drachen_zauberer-stufe-3',
      chapterNumber: 1,
      level: 3,
      totalChildWords: 10,
      helpedWordsCount: 5, // 50%
      completedAt: new Date().toISOString(),
    });
    profileStore.recordChapterCompletion({
      bookId: 'drachen_zauberer-stufe-3',
      chapterNumber: 2,
      level: 3,
      totalChildWords: 10,
      helpedWordsCount: 5, // Gesamt 10/20 = 50%
      completedAt: new Date().toISOString(),
    });

    const state = get(profileStore);
    expect(state.currentLevel).toBe(2);
    expect(state.lastLevelAdjustment).toBe('down');
  });

  it('unterstützt manuelle Stufenwahl, Leseanteil-Umschaltung und Otter-Reset', () => {
    profileStore.completeOtterWakeup(2);
    profileStore.setReadingMode('alternating');
    profileStore.setManualLevel(4);

    let state = get(profileStore);
    expect(state.currentLevel).toBe(4);
    expect(state.readingMode).toBe('alternating');
    expect(state.onboardingCompleted).toBe(true);

    profileStore.resetOtterCheck();
    state = get(profileStore);
    expect(state.onboardingCompleted).toBe(false);
  });
});
