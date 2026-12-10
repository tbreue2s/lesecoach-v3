/**
 * Deterministische 5-Stufen-Klassifikation, Silben-Validierung und Satzende-Parser
 * für LeseCoach v3. Wird sowohl von scripts/*.mjs (Node) als auch src/ & tests/ genutzt.
 */

const VALID_WORD_RE = /^[a-zA-ZäöüÄÖÜß]+$/;
const UMLAUT_OR_SZ_RE = /[äöüÄÖÜß]/;
const COMPLEX_CHARS_RE = /[xyXY]|q(?!u)/i;
const DIGRAPH_LEVEL4_RE = /(sch|ch|st|sp|ck|ng|qu|tz|pf)/i;
const DIPHTHONG_LEVEL3_RE = /(ei|au|eu|ie)/i;
const DOUBLE_CONSONANT_RE = /([bcdfghjklmnpqrstvwxz])\1/i;
const DOUBLE_VOWEL_RE = /([aeiou])\1/i;

// Einfache offene Silbe (Konsonant? + Vokal), z. B. "Ma", "La", "I", "So"
const OPEN_SYLLABLE_RE = /^[bcdfghjklmnprstvwz]?[aeiou]$/i;
// Einfache offene Silbe oder unbetonte einfache Endsilbe (-en, -el, -er, -et), z. B. "sen", "gel", "ket"
const SIMPLE_FINAL_SYLLABLE_RE = /^[bcdfghjklmnprstvwz]?[aeiou][lmnrst]?$/i;

/**
 * Normalisiert ein Wort (entfernt Satzzeichen am Rand).
 * @param {string} token
 * @returns {{ clean: string, punctuation: string }}
 */
export function stripOuterPunctuation(token) {
  const trimmed = String(token || '').trim();
  const match = trimmed.match(/^[„"»«'(*\[]*([a-zA-ZäöüÄÖÜß-]+)[.,!?;:„"»«')*\]]*$/);
  if (!match) {
    return { clean: trimmed.replace(/[.,!?;:„"»«'"()\[\]]+/g, ''), punctuation: '' };
  }
  const clean = match[1];
  const idx = trimmed.lastIndexOf(clean);
  const punctuation = idx >= 0 ? trimmed.slice(idx + clean.length) : '';
  return { clean, punctuation };
}

/**
 * Deterministische deutsche Sprechsilben-Trennung als Fallback, falls keine
 * vorgetrennten Silben übergeben werden.
 * @param {string} word
 * @returns {string[]}
 */
export function splitSyllables(word) {
  const clean = String(word || '').trim();
  if (!clean || !VALID_WORD_RE.test(clean)) return clean ? [clean] : [];
  if (clean.length <= 2) return [clean];

  const vowels = 'aeiouäöüAEIOUÄÖÜ';
  const isVowel = (ch) => vowels.includes(ch);
  const syllables = [];
  let current = '';

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    current += ch;

    if (isVowel(ch)) {
      // Prüfe auf Diphthong / Doppelvokal (zusammenlassen)
      const next = clean[i + 1];
      if (next && isVowel(next)) {
        const pair = (ch + next).toLowerCase();
        if (['ei', 'ai', 'au', 'äu', 'eu', 'ie', 'aa', 'ee', 'oo'].includes(pair)) {
          current += next;
          i++;
        }
      }

      // Nach dem Vokal: wie viele Konsonanten folgen vor dem nächsten Vokal?
      let j = i + 1;
      while (j < clean.length && !isVowel(clean[j])) {
        j++;
      }

      // Kein weiterer Vokal mehr -> Rest gehört zu dieser letzten Silbe
      if (j >= clean.length) {
        current += clean.slice(i + 1);
        break;
      }

      const consCount = j - (i + 1);
      if (consCount === 0) {
        // V-V Trennung (z.B. O-a-se)
        syllables.push(current);
        current = '';
      } else if (consCount === 1) {
        // V-CV Trennung (z.B. La-ma, Be-sen, I-gel, Pa-ket)
        syllables.push(current);
        current = '';
      } else {
        // >= 2 Konsonanten: Prüfe untrennbare Cluster am Silbenanfang
        const cluster = clean.slice(i + 1, j).toLowerCase();
        if (cluster === 'sch' || cluster === 'ch' || cluster === 'qu') {
          syllables.push(current);
          current = '';
        } else if (cluster.endsWith('sch') && cluster.length > 3) {
          current += clean.slice(i + 1, j - 3);
          i = j - 4;
          syllables.push(current);
          current = '';
        } else {
          // VC-CV: ersten Konsonant zur aktuellen Silbe, Rest zur nächsten
          current += clean[i + 1];
          i++;
          syllables.push(current);
          current = '';
        }
      }
    }
  }

  if (current) {
    syllables.push(current);
  }

  // Sicherheitscheck: keine konsonantische Einzelsilbe ohne Vokal stehen lassen
  const merged = [];
  for (const syl of syllables) {
    const hasVowel = [...syl].some(isVowel);
    if (!hasVowel && merged.length > 0) {
      merged[merged.length - 1] += syl;
    } else {
      merged.push(syl);
    }
  }

  return merged.length > 0 ? merged : [clean];
}

/**
 * Validiert vorgetrennte Silben gegen das Wort oder nutzt splitSyllables().
 * @param {string} word
 * @param {string[]} [providedSyllables]
 * @returns {string[]}
 */
export function normalizeSyllables(word, providedSyllables) {
  if (
    Array.isArray(providedSyllables) &&
    providedSyllables.length > 0 &&
    providedSyllables.every((s) => typeof s === 'string' && s.length > 0) &&
    providedSyllables.join('').toLowerCase() === String(word || '').toLowerCase()
  ) {
    return providedSyllables;
  }
  return splitSyllables(word);
}

/**
 * Prüft deterministisch, ob ein Wort die Kriterien für Stufe 1 (Erste offene Silben) erfüllt.
 * @param {string} word
 * @param {string[]} syllables
 * @returns {boolean}
 */
function isLevel1Word(word, syllables) {
  if (syllables.length < 2 || syllables.length > 3) return false;
  if (word.length > 8) return false;
  if (UMLAUT_OR_SZ_RE.test(word)) return false;
  if (COMPLEX_CHARS_RE.test(word)) return false;
  if (DIGRAPH_LEVEL4_RE.test(word)) return false;
  if (DIPHTHONG_LEVEL3_RE.test(word)) return false;
  if (DOUBLE_CONSONANT_RE.test(word)) return false;
  if (DOUBLE_VOWEL_RE.test(word)) return false;

  // Keine H-Dehnungen wie "Uhr", "Hahn", "Kuhn"
  if (/[aeiou]h/i.test(word)) return false;

  for (let i = 0; i < syllables.length; i++) {
    const syl = syllables[i];
    const isLast = i === syllables.length - 1;
    if (isLast) {
      if (!SIMPLE_FINAL_SYLLABLE_RE.test(syl)) return false;
    } else {
      if (!OPEN_SYLLABLE_RE.test(syl)) return false;
    }
  }
  return true;
}

/**
 * Ordnet ein deutsches Wort deterministisch genau einer der 5 festen Lesestufen zu.
 * Gibt `null` zurück, wenn das Wort ungültige Zeichen enthält.
 *
 * @param {string} rawWord
 * @param {string[]} [providedSyllables]
 * @returns {1 | 2 | 3 | 4 | 5 | null}
 */
export function classifyWordLevel(rawWord, providedSyllables) {
  const word = String(rawWord || '').trim();
  if (word.length < 2 || !VALID_WORD_RE.test(word)) {
    return null;
  }

  const syllables = normalizeSyllables(word, providedSyllables);

  // Stufe 5: Umlaute (ä, ö, ü), ß, komplexe Zeichen, >= 4 Silben oder lange Zusammensetzungen
  if (
    UMLAUT_OR_SZ_RE.test(word) ||
    COMPLEX_CHARS_RE.test(word) ||
    syllables.length >= 4 ||
    word.length >= 11
  ) {
    return 5;
  }

  // Stufe 4: Mehrgliedrige Laute (sch, ch, st, sp, ck, ng, qu, tz, pf)
  if (DIGRAPH_LEVEL4_RE.test(word)) {
    return 4;
  }

  // Stufe 3: Zwielaute (ei, au, eu, ie)
  if (DIPHTHONG_LEVEL3_RE.test(word)) {
    return 3;
  }

  // Stufe 1: Erste offene Silben (2-3 Silben ohne Konsonantenhäufungen/Doppelkonsonanten)
  if (isLevel1Word(word, syllables)) {
    return 1;
  }

  // Stufe 2: Einfache 1-2-silbige Wörter mit geschlossenen Silben (Hut, Tor, Wal, Hund, Mond, Berg, Burg)
  if (syllables.length <= 2) {
    return 2;
  }

  // 3-silbige Wörter mit geschlossenen Silben oder Clustern -> Stufe 5 (Komposita/Fortgeschritten)
  return 5;
}

/**
 * Deterministischer Satzende-Parser:
 * Prüft AUSSCHLIESSLICH das letzte Wort des Satzes gegen die geprüfte Stufen-Wortliste.
 * Nur wenn es exakt in der Map existiert, wird es als targetWord (`role: 'child'`) markiert;
 * der restliche Satz davor ist `appText`. Passt es nicht, bleibt der gesamte Satz `appText`.
 *
 * @param {string} sentenceText
 * @param {Map<string, { word: string, level: number, syllables: string[] }> | Record<string, { word: string, level: number, syllables: string[] }>} allowedWords
 * @returns {{ fullText: string, appText: string, targetWord: { word: string, punctuation: string, syllables: string[] } | null }}
 */
export function parseSentenceEndTarget(sentenceText, allowedWords) {
  const fullText = String(sentenceText || '').trim();
  if (!fullText) {
    return { fullText: '', appText: '', targetWord: null };
  }

  const tokens = fullText.split(/\s+/).filter(Boolean);
  if (tokens.length < 2) {
    return { fullText, appText: fullText, targetWord: null };
  }

  const lastToken = tokens[tokens.length - 1];
  const { clean, punctuation } = stripOuterPunctuation(lastToken);
  if (!clean) {
    return { fullText, appText: fullText, targetWord: null };
  }

  const lookupKey = clean.toLowerCase();
  const entry =
    allowedWords instanceof Map
      ? allowedWords.get(lookupKey)
      : allowedWords?.[lookupKey];

  if (!entry) {
    return { fullText, appText: fullText, targetWord: null };
  }

  const appText = tokens.slice(0, -1).join(' ');
  return {
    fullText,
    appText,
    targetWord: {
      word: clean,
      punctuation: punctuation || '.',
      syllables: normalizeSyllables(clean, entry.syllables),
    },
  };
}
