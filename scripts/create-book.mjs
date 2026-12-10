import fs from 'node:fs';
import path from 'node:path';
import { loadEnv, REPO_ROOT } from './lib/env.mjs';
import { parseSentenceEndTarget, normalizeSyllables } from '../src/lib/core/levelRules.js';
import { bakeSentenceAppAudio, bakeTargetWordHelpAudio } from './lib/tts-client.mjs';

loadEnv();

const API_KEY = process.env.GEMINI_API_KEY;
const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || 'gemini-3.8-flash';

const THEME_LABELS = {
  drachen_zauberer: 'Zauberer & Drachen',
  piraten: 'Piraten',
  einhorn_prinzessin: 'Einhorn & Prinzessin',
  weltraum: 'Weltraum',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseCliArgs() {
  const args = process.argv.slice(2);
  const opts = {
    theme: 'drachen_zauberer',
    level: 1,
    chapters: 4,
    voice: 'katja',
    skipAudio: false,
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--theme' && args[i + 1]) opts.theme = args[++i];
    else if (a === '--level' && args[i + 1]) opts.level = parseInt(args[++i], 10);
    else if (a === '--chapters' && args[i + 1]) opts.chapters = parseInt(args[++i], 10);
    else if (a === '--voice' && args[i + 1]) opts.voice = args[++i];
    else if (a === '--skip-audio') opts.skipAudio = true;
  }
  return opts;
}

async function callGeminiJson(prompt, maxRetries = 4) {
  if (!API_KEY) throw new Error('GEMINI_API_KEY fehlt in .env');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${TEXT_MODEL}:generateContent?key=${API_KEY}`;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.75,
        },
      }),
    });

    if (resp.status === 429) {
      await sleep(8000 * attempt);
      continue;
    }
    if (!resp.ok) {
      const err = await resp.text();
      if (attempt === maxRetries) throw new Error(`Gemini Fehler (${resp.status}): ${err}`);
      await sleep(3000);
      continue;
    }

    const data = await resp.json();
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) throw new Error('Leere LLM-Antwort');
    return JSON.parse(raw);
  }
  throw new Error('Gemini API fehlgeschlagen');
}

function loadLevelWordMap(theme, level) {
  const wlPath = path.resolve(REPO_ROOT, 'scripts', 'wordlist.json');
  if (!fs.existsSync(wlPath)) {
    throw new Error('scripts/wordlist.json nicht gefunden. Bitte zuerst npm run build:wordlist ausführen.');
  }
  const data = JSON.parse(fs.readFileSync(wlPath, 'utf8'));
  const matching = data.words.filter(
    (entry) => entry.level === level && (entry.themes.includes(theme) || entry.themes.includes('universal'))
  );

  const map = new Map();
  for (const entry of matching) {
    map.set(entry.word.toLowerCase(), entry);
  }
  return { list: matching, map };
}

async function generateBookBlueprint(themeLabel, level, chaptersCount, levelWords) {
  const wordNames = levelWords.map((w) => w.word);
  const prompt = `Du bist ein preisgekrönter deutscher Kinderbuch-Autor.
Plane ein zusammenhängendes Mini-Buch aus ${chaptersCount} aufeinander aufbauenden Kapiteln für das Thema "${themeLabel}" (Lesestufe ${level}).

Verfügbare Stufen-Zielwörter (Nomen):
${JSON.stringify(wordNames)}

Aufgabe:
1. Erfinde einen schönen Buchtitel.
2. Wähle aus der obigen Wortliste genau 4 passende Anker-Requisiten oder Begleiter aus, die als roter Faden durch alle ${chaptersCount} Kapitel wiederkehren (z. B. ein Tier, ein Gegenstand, ein Ort/Requisit).
3. Skizziere für jedes Kapitel einen kurzen Titel und einen 1-Satz-Plotbogen mit kleinem Cliffhanger (außer beim letzten Kapitel, das schön abschließt).

Gib ausschließlich JSON zurück:
{
  "title": "Buchtitel",
  "anchorWords": ["Wort1", "Wort2", "Wort3", "Wort4"],
  "chapterOutlines": [
    { "chapterNumber": 1, "title": "Kapiteltitel", "arc": "Kurzbeschreibung des Geschehens" }
  ]
}`;
  return callGeminiJson(prompt);
}

async function generateChapterText({
  themeLabel,
  level,
  chapterNumber,
  totalChapters,
  bookTitle,
  chapterOutline,
  anchorWords,
  levelWords,
  summarySoFar,
}) {
  const wordNames = levelWords.map((w) => w.word);
  const summaryBlock =
    chapterNumber > 1 && summarySoFar
      ? `\nZUSAMMENFASSUNG DER BISHERIGEN KAPITEL (für nahtlose Fortsetzung):\n${summarySoFar}\n`
      : '';

  const prompt = `Du bist ein deutscher Kinderbuch-Autor. Schreibe Kapitel ${chapterNumber} von ${totalChapters} des Mini-Buchs "${bookTitle}" (Thema: "${themeLabel}").
Kapitel-Titel: "${chapterOutline.title}"
Handlungsbogen: ${chapterOutline.arc}
Wiederkehrende Anker-Requisiten/Begleiter: ${anchorWords.join(', ')}
${summaryBlock}
STRIKTE REGELN FÜR DIE SÄTZE:
1. Schreibe genau 16 bis 18 lebendige, kindgerechte und grammatikalisch völlig flüssige Sätze mit fortlaufendem Plot.
2. Etwa die Hälfte der Sätze (8 bis 10 Sätze) soll ganz natürlich auf ein Wort aus der folgenden Stufen-Wortliste enden – aber NUR dann, wenn es sprachlich 100 % natürlich klingt! Keine erzwungenen Satzstellungen!
3. Die übrigen ~50 % der Sätze schreibst du völlig frei ohne Einschränkung am Satzende.
4. Nutze die 4 Ankerwörter (${anchorWords.join(', ')}) immer wieder organisch in diesem Kapitel.
5. Beende das Kapitel ${chapterNumber < totalChapters ? 'mit einem neugierig machenden kleinen Cliffhanger' : 'mit einem warmen, runden Buch-Abschluss'}.
6. Erstelle zusätzlich eine 3-Satz-Zusammenfassung (summarySoFar) der Handlung bis einschließlich dieses Kapitels sowie eine kurze 1-Satz-Vorschau auf das nächste Kapitel (cliffhangerPreview).

Verfügbare Stufen-Wortliste für natürliche Satzenden:
${JSON.stringify(wordNames)}

Gib ausschließlich JSON zurück:
{
  "title": "${chapterOutline.title}",
  "sentences": ["Satz 1.", "Satz 2.", "..."],
  "summarySoFar": "3-Satz-Zusammenfassung bis hierher.",
  "cliffhangerPreview": "Kurze Vorschau auf das nächste Kapitel."
}`;

  return callGeminiJson(prompt);
}

async function main() {
  const opts = parseCliArgs();
  const themeLabel = THEME_LABELS[opts.theme] || opts.theme;

  console.log('===============================================================');
  console.log(`  LeseCoach v3 – Mini-Buch & HD-Audio Generator`);
  console.log(`  Thema: ${themeLabel} (${opts.theme}) | Stufe: ${opts.level} | Kapitel: ${opts.chapters}`);
  console.log('===============================================================');

  const { list: levelWords, map: levelWordMap } = loadLevelWordMap(opts.theme, opts.level);
  console.log(`> ${levelWords.length} geprüfte Stufenwörter für ${opts.theme} + universal geladen.`);

  const blueprint = await generateBookBlueprint(themeLabel, opts.level, opts.chapters, levelWords);
  const validAnchors = (blueprint.anchorWords || [])
    .map((w) => levelWordMap.get(String(w).toLowerCase()))
    .filter(Boolean)
    .slice(0, 4);

  if (validAnchors.length < 3) {
    for (const candidate of levelWords) {
      if (!validAnchors.some((a) => a.word === candidate.word)) {
        validAnchors.push(candidate);
      }
      if (validAnchors.length >= 4) break;
    }
  }

  const bookId = `${opts.theme}-stufe-${opts.level}`;
  const bookDir = path.resolve(REPO_ROOT, 'src', 'lib', 'books', opts.theme, `stufe-${opts.level}`);
  const audioRelDir = `audio/books/${opts.theme}/stufe-${opts.level}`;
  const audioAbsDir = path.resolve(REPO_ROOT, 'public', audioRelDir);
  const helpAbsDir = path.join(audioAbsDir, 'help');
  fs.mkdirSync(bookDir, { recursive: true });
  fs.mkdirSync(helpAbsDir, { recursive: true });

  console.log(`> Buch-Titel: "${blueprint.title}"`);
  console.log(`> Ankerwörter: ${validAnchors.map((a) => a.word).join(', ')}`);

  let summarySoFar = '';
  const chapterSummariesForManifest = [];
  const uniqueTargetWords = new Map();

  for (let cNum = 1; cNum <= opts.chapters; cNum++) {
    const outline = blueprint.chapterOutlines?.[cNum - 1] || {
      chapterNumber: cNum,
      title: `Kapitel ${cNum}`,
      arc: 'Das Abenteuer geht weiter.',
    };

    console.log(`\n---------------------------------------------------------------`);
    console.log(`  Kapitel ${cNum}/${opts.chapters}: ${outline.title}`);
    console.log(`---------------------------------------------------------------`);

    const generated = await generateChapterText({
      themeLabel,
      level: opts.level,
      chapterNumber: cNum,
      totalChapters: opts.chapters,
      bookTitle: blueprint.title,
      chapterOutline: outline,
      anchorWords: validAnchors.map((a) => a.word),
      levelWords,
      summarySoFar,
    });

    summarySoFar = generated.summarySoFar || summarySoFar;
    const rawSentences = (generated.sentences || []).slice(0, 20);
    const parsedSentences = [];
    let childWordCount = 0;

    for (let sIdx = 0; sIdx < rawSentences.length; sIdx++) {
      const rawText = String(rawSentences[sIdx]).trim();
      if (!rawText) continue;

      // Deterministischer Satzende-Check im Code!
      const parsed = parseSentenceEndTarget(rawText, levelWordMap);
      const appFilename = `app_c${String(cNum).padStart(2, '0')}_s${String(sIdx).padStart(2, '0')}.mp3`;
      const appAudioRel = `${audioRelDir}/${appFilename}`;
      const appAudioAbs = path.join(audioAbsDir, appFilename);

      let appWordTimestamps = [];
      if (!opts.skipAudio) {
        console.log(`    [S${sIdx}] ${parsed.targetWord ? `APP+CHILD("${parsed.targetWord.word}")` : 'APP'}: "${parsed.fullText}"`);
        appWordTimestamps = await bakeSentenceAppAudio({
          fullText: parsed.fullText,
          appText: parsed.appText,
          hasTargetWord: Boolean(parsed.targetWord),
          outMp3Path: appAudioAbs,
          voiceId: opts.voice,
        });
      }

      let targetWordPayload = null;
      if (parsed.targetWord) {
        childWordCount++;
        const safeName = parsed.targetWord.word.replace(/[^a-zA-ZäöüÄÖÜß]/g, '');
        const syl1Rel = `${audioRelDir}/help/${safeName}_syl1.mp3`;
        const fullRel = `${audioRelDir}/help/${safeName}_full.mp3`;

        if (!uniqueTargetWords.has(safeName)) {
          uniqueTargetWords.set(safeName, {
            word: parsed.targetWord.word,
            syllable1: parsed.targetWord.syllables[0] || parsed.targetWord.word,
            syl1Abs: path.join(helpAbsDir, `${safeName}_syl1.mp3`),
            fullAbs: path.join(helpAbsDir, `${safeName}_full.mp3`),
          });
        }

        targetWordPayload = {
          word: parsed.targetWord.word,
          punctuation: parsed.targetWord.punctuation,
          syllables: parsed.targetWord.syllables,
          helpSyllable1Audio: syl1Rel,
          helpFullAudio: fullRel,
        };
      }

      parsedSentences.push({
        index: sIdx,
        fullText: parsed.fullText,
        appText: parsed.appText,
        appAudioFile: appAudioRel,
        appWordTimestamps,
        targetWord: targetWordPayload,
      });
    }

    const chapterFile = `chapter-${String(cNum).padStart(2, '0')}.json`;
    const chapterData = {
      bookId,
      themeId: opts.theme,
      level: opts.level,
      chapterNumber: cNum,
      title: generated.title || outline.title,
      summarySoFar,
      cliffhangerPreview: generated.cliffhangerPreview || '',
      anchorWords: validAnchors.map((a) => ({
        word: a.word,
        syllables: normalizeSyllables(a.word, a.syllables),
      })),
      sentences: parsedSentences,
    };

    fs.writeFileSync(path.join(bookDir, chapterFile), JSON.stringify(chapterData, null, 2) + '\n', 'utf8');
    console.log(`  ✅ ${chapterFile} gespeichert (${parsedSentences.length} Sätze, ${childWordCount} Zielwörter).`);

    chapterSummariesForManifest.push({
      chapterNumber: cNum,
      title: chapterData.title,
      file: chapterFile,
      sentenceCount: parsedSentences.length,
      childWordCount,
    });
  }

  if (!opts.skipAudio && uniqueTargetWords.size > 0) {
    console.log(`\n> Erzeuge Hilfs-Audios für ${uniqueTargetWords.size} eindeutige Zielwörter...`);
    for (const info of uniqueTargetWords.values()) {
      console.log(`    [Help] "${info.word}" (1. Silbe: "${info.syllable1}")`);
      await bakeTargetWordHelpAudio({
        word: info.word,
        syllable1: info.syllable1,
        syl1OutPath: info.syl1Abs,
        fullOutPath: info.fullAbs,
        voiceId: opts.voice,
      });
    }
  }

  const bookManifest = {
    id: bookId,
    themeId: opts.theme,
    themeLabel,
    level: opts.level,
    title: blueprint.title,
    anchorWords: validAnchors.map((a) => ({
      word: a.word,
      syllables: normalizeSyllables(a.word, a.syllables),
    })),
    chapters: chapterSummariesForManifest,
  };

  fs.writeFileSync(path.join(bookDir, 'book.json'), JSON.stringify(bookManifest, null, 2) + '\n', 'utf8');
  console.log(`\n🎉 Mini-Buch "${blueprint.title}" vollständig unter ${bookDir} erstellt!`);
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
