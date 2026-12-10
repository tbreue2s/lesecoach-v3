import { describe, it, expect } from 'vitest';
import {
  classifyWordLevel,
  splitSyllables,
  parseSentenceEndTarget,
  type AllowedWordInfo,
} from '../src/lib/core/levelRules.js';

describe('levelRules: deterministischer 5-Stufen-Filter', () => {
  it('klassifiziert Stufe 1 (Erste offene Silben) exakt', () => {
    const level1Words = [
      'Mama',
      'Lima',
      'Lama',
      'Rose',
      'Nase',
      'Hose',
      'Sofa',
      'Kino',
      'Limo',
      'Lupe',
      'Besen',
      'Igel',
      'Paket',
      'Oma',
      'Opa',
      'Vase',
      'Dose',
    ];
    for (const word of level1Words) {
      expect(classifyWordLevel(word), `Expected "${word}" to be level 1`).toBe(1);
    }
  });

  it('klassifiziert Stufe 2 (Erste geschlossene Silben) exakt', () => {
    const level2Words = [
      'Hut',
      'Tor',
      'Wal',
      'Bus',
      'Rad',
      'Hund',
      'Mond',
      'Berg',
      'Burg',
      'Wolke',
      'Sonne',
      'Palme',
    ];
    for (const word of level2Words) {
      expect(classifyWordLevel(word), `Expected "${word}" to be level 2`).toBe(2);
    }
  });

  it('klassifiziert Stufe 3 (Zwielaute ei, au, eu, ie) exakt', () => {
    const level3Words = ['Baum', 'Haus', 'Maus', 'Eis', 'Tier', 'Brief', 'Zauberer', 'Feuer'];
    for (const word of level3Words) {
      expect(classifyWordLevel(word), `Expected "${word}" to be level 3`).toBe(3);
    }
  });

  it('klassifiziert Stufe 4 (Mehrgliedrige Laute sch, ch, st, sp, ck, ng, qu) exakt', () => {
    const level4Words = ['Drache', 'Schule', 'Stern', 'Fisch', 'Stock', 'Schatz', 'Ring', 'Quelle'];
    for (const word of level4Words) {
      expect(classifyWordLevel(word), `Expected "${word}" to be level 4`).toBe(4);
    }
  });

  it('klassifiziert Stufe 5 (Umlaute, ß, lange Komposita) exakt', () => {
    const level5Words = ['Bäcker', 'Löwe', 'Tür', 'Straße', 'Zauberschloss', 'Drachenhöhle'];
    for (const word of level5Words) {
      expect(classifyWordLevel(word), `Expected "${word}" to be level 5`).toBe(5);
    }
  });

  it('lehnt ungültige Eingaben mit null ab', () => {
    expect(classifyWordLevel('')).toBeNull();
    expect(classifyWordLevel('a')).toBeNull();
    expect(classifyWordLevel('Lama!')).toBeNull();
    expect(classifyWordLevel('123')).toBeNull();
  });

  it('trennt Silben deterministisch für typische Erstleserwörter', () => {
    expect(splitSyllables('Lama')).toEqual(['La', 'ma']);
    expect(splitSyllables('Besen')).toEqual(['Be', 'sen']);
    expect(splitSyllables('Igel')).toEqual(['I', 'gel']);
    expect(splitSyllables('Paket')).toEqual(['Pa', 'ket']);
    expect(splitSyllables('Hut')).toEqual(['Hut']);
  });
});

describe('levelRules: deterministischer Satzende-Parser', () => {
  const level1Map = new Map<string, AllowedWordInfo>([
    ['lama', { word: 'Lama', level: 1, syllables: ['La', 'ma'] }],
    ['sofa', { word: 'Sofa', level: 1, syllables: ['So', 'fa'] }],
    ['tor', { word: 'Tor', level: 2, syllables: ['Tor'] }],
  ]);

  it('markiert das letzte Wort als targetWord, wenn es in der Stufenliste steht', () => {
    const res = parseSentenceEndTarget('Der Zauberer streichelt das kleine Lama!', level1Map);
    expect(res.appText).toBe('Der Zauberer streichelt das kleine');
    expect(res.targetWord).toEqual({
      word: 'Lama',
      punctuation: '!',
      syllables: ['La', 'ma'],
    });
  });

  it('lässt den gesamten Satz bei appText, wenn das letzte Wort NICHT in der Liste steht', () => {
    const res = parseSentenceEndTarget('Der kleine Drache fliegt durch die Nacht.', level1Map);
    expect(res.appText).toBe('Der kleine Drache fliegt durch die Nacht.');
    expect(res.targetWord).toBeNull();
  });

  it('ignoriert passende Wörter in der Satzmitte (prüft ausschließlich Satzende)', () => {
    const res = parseSentenceEndTarget('Das Lama schläft tief und fest.', level1Map);
    expect(res.appText).toBe('Das Lama schläft tief und fest.');
    expect(res.targetWord).toBeNull();
  });
});
