import { describe, it, expect } from 'vitest';
import {
  mapElapsedTimeToWordIndex,
  resolveAssetUrl,
} from '../src/lib/services/audioEngine';
import type { WordTimestamp } from '../src/lib/types/book';

describe('audioEngine: Karaoke Word-Timestamp Mapping & Asset URL', () => {
  const timestamps: WordTimestamp[] = [
    { word: 'Miro', startMs: 100, endMs: 450 },
    { word: 'fegt', startMs: 500, endMs: 850 },
    { word: 'den', startMs: 900, endMs: 1150 },
  ];

  it('hält in Sprechpausen das zuletzt aktive Wort markiert', () => {
    expect(mapElapsedTimeToWordIndex(50, timestamps)).toBe(0);
    expect(mapElapsedTimeToWordIndex(475, timestamps)).toBe(0);
    expect(mapElapsedTimeToWordIndex(880, timestamps)).toBe(1);
    expect(mapElapsedTimeToWordIndex(1050, timestamps)).toBe(2);
  });

  it('löst relative Pfade korrekt gegen baseURI auf', () => {
    const resolved = resolveAssetUrl('/audio/books/drachen_zauberer/stufe-1/app_c01_s00.mp3');
    expect(resolved).toContain('audio/books/drachen_zauberer/stufe-1/app_c01_s00.mp3');
  });
});
