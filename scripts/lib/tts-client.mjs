import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadEnv } from './env.mjs';

loadEnv();

const GEMINI_TTS_MODELS = [
  process.env.GEMINI_TTS_MODEL || 'gemini-3.1-flash-tts-preview',
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
].filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx);

let currentTtsModelIdx = 0;

const ALIGNMENT_MODEL = process.env.GEMINI_TEXT_MODEL || 'gemini-3.8-flash';

export const VOICES = {
  katja: {
    id: 'katja',
    name: 'Klara',
    geminiVoice: 'Kore',
    chirpVoice: 'de-DE-Chirp3-HD-Fenrir',
  },
  conrad: {
    id: 'conrad',
    name: 'Konrad',
    geminiVoice: 'Puck',
    chirpVoice: 'de-DE-Chirp3-HD-Puck',
  },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Liefert die Audio-Dauer in Sekunden via ffprobe.
 */
export function getAudioDurationSec(filePath) {
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
      { encoding: 'utf8' }
    ).trim();
    return parseFloat(out) || 0;
  } catch {
    return 0;
  }
}

/**
 * Fallback-Timestamps proportional zur deutschen Vorlese-Kadenz (aus lesecoach-v2).
 */
export function calculateProportionalTimestamps(text, durationSec) {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const totalDurationMs = Math.max(800, durationSec * 1000);
  const leadSilenceMs = 80;
  const trailSilenceMs = 100;
  const spokenDurationMs = Math.max(500, totalDurationMs - leadSilenceMs - trailSilenceMs);

  const weights = words.map((w) => {
    const clean = w.replace(/[.,!?;:„“"»«”]/g, '');
    let syllables = Math.max(1, Math.round(clean.length / 2.8));
    if (/[aeiouäöü]{2,}/i.test(clean)) syllables = Math.max(1, syllables - 1);
    let weight = Math.max(1.0, syllables * 1.35 + clean.length * 0.15);
    if (/[.,!?;:]$/.test(w)) weight += 0.6;
    return weight;
  });

  const totalWeight = weights.reduce((a, b) => a + b, 0);
  let cursor = leadSilenceMs;
  return words.map((w, idx) => {
    const dur = (weights[idx] / totalWeight) * spokenDurationMs;
    const startMs = Math.round(cursor);
    const endMs = Math.round(cursor + dur * 0.88);
    cursor += dur;
    return { word: w, startMs, endMs };
  });
}

/**
 * Sucht per PCM-Energie-Analyse das Stille-Tal um approxMs (aus lesecoach-v2).
 */
export function findAcousticBoundary(audioPath, approxMs, searchWindowMs = 240) {
  try {
    const pcm = execFileSync(
      'ffmpeg',
      ['-y', '-i', audioPath, '-f', 's16le', '-ac', '1', '-ar', '24000', 'pipe:1'],
      { stdio: ['pipe', 'pipe', 'ignore'] }
    );
    const samples = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2);
    const totalMs = Math.round(samples.length / 24);
    const minMs = Math.max(30, approxMs - searchWindowMs);
    const maxMs = Math.min(totalMs - 30, approxMs + searchWindowMs);

    let bestMs = approxMs;
    let minEnergy = Infinity;

    for (let ms = minMs; ms <= maxMs; ms += 2) {
      const startSample = Math.round(ms * 24);
      let sum = 0;
      for (let i = 0; i < 240; i++) {
        const s = samples[startSample + i] || 0;
        sum += s * s;
      }
      if (sum < minEnergy) {
        minEnergy = sum;
        bestMs = ms;
      }
    }
    return bestMs;
  } catch {
    return approxMs;
  }
}

/**
 * Konvertiert Gemini-TTS-Output (PCM L16 / WAV) in MP3 (192k).
 */
function encodeToMp3(rawBuf, mimeType, outMp3Path) {
  fs.mkdirSync(path.dirname(outMp3Path), { recursive: true });
  const tmpFile = `${outMp3Path}.tmp`;

  if (mimeType.includes('l16') || mimeType.includes('pcm')) {
    fs.writeFileSync(tmpFile, rawBuf);
    execFileSync(
      'ffmpeg',
      ['-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', tmpFile, '-b:a', '192k', outMp3Path],
      { stdio: 'pipe' }
    );
  } else {
    fs.writeFileSync(tmpFile, rawBuf);
    execFileSync('ffmpeg', ['-y', '-i', tmpFile, '-b:a', '192k', outMp3Path], { stdio: 'pipe' });
  }
  try {
    fs.unlinkSync(tmpFile);
  } catch {}
}

/**
 * Synthetisiert Text via Gemini Flash TTS (oder optional Google Cloud Chirp 3 HD).
 */
export async function synthesizeSpeechToMp3(text, outMp3Path, voiceId = 'katja') {
  const apiKey = process.env.GEMINI_API_KEY;
  const gcpKey = process.env.GOOGLE_CLOUD_TTS_KEY || process.env.GCP_TTS_API_KEY;
  const voice = VOICES[voiceId] || VOICES.katja;

  if (!apiKey && gcpKey) {
    const resp = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${gcpKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text },
        voice: { languageCode: 'de-DE', name: voice.chirpVoice },
        audioConfig: { audioEncoding: 'MP3', speakingRate: 0.94 },
      }),
    });
    if (!resp.ok) throw new Error(`Chirp 3 HD TTS Fehler (${resp.status}): ${await resp.text()}`);
    const data = await resp.json();
    fs.mkdirSync(path.dirname(outMp3Path), { recursive: true });
    fs.writeFileSync(outMp3Path, Buffer.from(data.audioContent, 'base64'));
    return;
  }

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY oder GOOGLE_CLOUD_TTS_KEY fehlt in .env');
  }

  for (let attempt = 1; attempt <= 5; attempt++) {
    const model = GEMINI_TTS_MODELS[currentTtsModelIdx];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice.geminiVoice },
            },
          },
        },
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      if (
        (resp.status === 404 || errText.includes('requests_per_model_per_day') || errText.includes('per day limit exceeded')) &&
        currentTtsModelIdx < GEMINI_TTS_MODELS.length - 1
      ) {
        currentTtsModelIdx++;
        console.warn(`  [TTS Model Switch] Wechsle auf ${GEMINI_TTS_MODELS[currentTtsModelIdx]}...`);
        attempt--;
        continue;
      }
      if (resp.status === 429) {
        const waitMs = 12000 * attempt;
        console.warn(`  [TTS 429] Warte ${waitMs / 1000}s (Versuch ${attempt}/5)...`);
        await sleep(waitMs);
        continue;
      }
      if (attempt === 5) throw new Error(`Gemini TTS Fehler (${resp.status}): ${errText}`);
      await sleep(4000);
      continue;
    }

    const data = await resp.json();
    const part = data.candidates?.[0]?.content?.parts?.[0];
    if (!part?.inlineData?.data) {
      throw new Error('Gemini TTS lieferte keine Audio-Daten');
    }
    encodeToMp3(Buffer.from(part.inlineData.data, 'base64'), part.inlineData.mimeType || 'audio/wav', outMp3Path);
    return;
  }
}

/**
 * Akustische Wortgrenzen-Analyse via Gemini Multimodal (aus lesecoach-v2).
 */
export async function analyzeWordBoundaries(mp3Path, text) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return calculateProportionalTimestamps(text, getAudioDurationSec(mp3Path));
  }

  const mp3Buf = fs.readFileSync(mp3Path);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${ALIGNMENT_MODEL}:generateContent?key=${apiKey}`;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `You are an expert audio alignment engineer. Analyze this audio recording of the German sentence: "${text}". Return ONLY a JSON object with an array "words", where each item is {"word": string, "startSec": number, "endSec": number}. Be acoustically accurate.`,
                },
                { inlineData: { mimeType: 'audio/mp3', data: mp3Buf.toString('base64') } },
              ],
            },
          ],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });

      if (resp.status === 429) {
        await sleep(8000 * attempt);
        continue;
      }
      if (!resp.ok) throw new Error(`Alignment HTTP ${resp.status}`);

      const data = await resp.json();
      const parsed = JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text || '{}');
      if (Array.isArray(parsed.words) && parsed.words.length > 0) {
        return parsed.words.map((w) => ({
          word: String(w.word || ''),
          startMs: Math.round(Number(w.startSec ?? 0) * 1000),
          endMs: Math.round(Number(w.endSec ?? 0) * 1000),
        }));
      }
    } catch (err) {
      if (attempt === 3) {
        console.warn(`  [Alignment Fallback] ${err.message}`);
      } else {
        await sleep(2000);
      }
    }
  }

  return calculateProportionalTimestamps(text, getAudioDurationSec(mp3Path));
}

/**
 * Erzeugt App-Segment-Audio inkl. exakter Word-Timestamps.
 * Bei Zielwort am Satzende wird der Vollsatz synthetisiert und unmittelbar vor dem Zielwort
 * mit kurzem Fade-Out sauber abgeschnitten (Full-Sentence Prosody Slicing aus V2).
 */
export async function bakeSentenceAppAudio({
  fullText,
  appText,
  hasTargetWord,
  outMp3Path,
  voiceId = 'katja',
}) {
  const tmpFull = `${outMp3Path}.full.mp3`;
  await synthesizeSpeechToMp3(fullText, hasTargetWord ? tmpFull : outMp3Path, voiceId);
  await sleep(6200); // Tier-1 Rate-Limit-Pacing

  if (!hasTargetWord) {
    const timestamps = await analyzeWordBoundaries(outMp3Path, appText);
    return timestamps;
  }

  const fullWords = await analyzeWordBoundaries(tmpFull, fullText);
  const appWordCount = appText.split(/\s+/).filter(Boolean).length;
  const lastAppWord = fullWords[Math.min(fullWords.length - 1, Math.max(0, appWordCount - 1))];
  const targetWord = fullWords[Math.min(fullWords.length - 1, appWordCount)];

  const approxCutMs =
    lastAppWord && targetWord && targetWord.startMs > lastAppWord.endMs - 80
      ? Math.round((lastAppWord.endMs + targetWord.startMs) / 2)
      : Math.max(250, (lastAppWord?.endMs ?? Math.round(getAudioDurationSec(tmpFull) * 750)) - 20);

  const cutMs = findAcousticBoundary(tmpFull, approxCutMs, 180);
  const cutSec = Math.max(0.25, cutMs / 1000);
  const fadeStart = Math.max(0, cutSec - 0.02);

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      tmpFull,
      '-to',
      cutSec.toFixed(3),
      '-af',
      `afade=t=out:st=${fadeStart.toFixed(3)}:d=0.02`,
      '-b:a',
      '192k',
      outMp3Path,
    ],
    { stdio: 'pipe' }
  );

  try {
    fs.unlinkSync(tmpFull);
  } catch {}

  return fullWords.slice(0, appWordCount).map((w) => ({
    ...w,
    endMs: Math.min(w.endMs, cutMs),
  }));
}

/**
 * Erzeugt die zwei Hilfs-Audios für ein eindeutiges Zielwort:
 * - help_syllable1.mp3 (nur die 1. Silbe gesprochen)
 * - help_full.mp3 (das ganze Wort langsam und deutlich gesprochen)
 */
export async function bakeTargetWordHelpAudio({
  word,
  syllable1,
  syl1OutPath,
  fullOutPath,
  voiceId = 'katja',
}) {
  if (!fs.existsSync(syl1OutPath) || fs.statSync(syl1OutPath).size < 1000) {
    const promptText = `Sprich langsam und deutlich nur diese eine deutsche Silbe aus: "${syllable1}".`;
    await synthesizeSpeechToMp3(promptText, syl1OutPath, voiceId);
    await sleep(6200);
  }
  if (!fs.existsSync(fullOutPath) || fs.statSync(fullOutPath).size < 1000) {
    const promptText = `Sprich dieses deutsche Wort langsam und deutlich für ein Erstleserkind aus: "${word}".`;
    await synthesizeSpeechToMp3(promptText, fullOutPath, voiceId);
    await sleep(6200);
  }
}
