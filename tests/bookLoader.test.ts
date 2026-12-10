import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { classifyWordLevel } from '../src/lib/core/levelRules.js';

const REPO_ROOT = path.resolve(__dirname, '..');

describe('Pilotbuch Integrität (Zauberer & Drachen, Stufe 1)', () => {
  const bookDir = path.join(REPO_ROOT, 'src/lib/books/drachen_zauberer/stufe-1');
  const manifestPath = path.join(bookDir, 'book.json');

  it('besitzt ein valides book.json mit 4 Kapiteln', () => {
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    expect(manifest.themeId).toBe('drachen_zauberer');
    expect(manifest.level).toBe(1);
    expect(manifest.chapters).toHaveLength(4);
    expect(manifest.anchorWords.length).toBeGreaterThanOrEqual(3);
  });

  it('jedes Kapitel hat 15-20 Sätze, gültige Stufe-1-Zielwörter und vorhandene MP3s', () => {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    for (const chMeta of manifest.chapters) {
      const chPath = path.join(bookDir, chMeta.file);
      expect(fs.existsSync(chPath)).toBe(true);
      const ch = JSON.parse(fs.readFileSync(chPath, 'utf8'));

      expect(ch.sentences.length).toBeGreaterThanOrEqual(15);
      expect(ch.sentences.length).toBeLessThanOrEqual(20);

      let targetCount = 0;
      for (const s of ch.sentences) {
        const appMp3 = path.join(REPO_ROOT, 'public', s.appAudioFile);
        expect(fs.existsSync(appMp3), `Missing MP3: ${s.appAudioFile}`).toBe(true);
        expect(fs.statSync(appMp3).size).toBeGreaterThan(500);
        expect(Array.isArray(s.appWordTimestamps)).toBe(true);
        expect(s.appWordTimestamps.length).toBeGreaterThan(0);

        if (s.targetWord) {
          targetCount++;
          expect(classifyWordLevel(s.targetWord.word, s.targetWord.syllables)).toBe(1);
          const syl1Mp3 = path.join(REPO_ROOT, 'public', s.targetWord.helpSyllable1Audio);
          const fullMp3 = path.join(REPO_ROOT, 'public', s.targetWord.helpFullAudio);
          expect(fs.existsSync(syl1Mp3), `Missing syl1 MP3: ${s.targetWord.helpSyllable1Audio}`).toBe(true);
          expect(fs.existsSync(fullMp3), `Missing full MP3: ${s.targetWord.helpFullAudio}`).toBe(true);
        }
      }

      expect(targetCount).toBeGreaterThanOrEqual(5);
    }
  });
});
