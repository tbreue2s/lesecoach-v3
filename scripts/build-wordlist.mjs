import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv, REPO_ROOT } from './lib/env.mjs';
import { classifyWordLevel, normalizeSyllables } from '../src/lib/core/levelRules.js';

loadEnv();

const API_KEY = process.env.GEMINI_API_KEY;
const TEXT_MODEL =
  process.argv.find((a) => a.startsWith('--model='))?.split('=')[1] ||
  process.env.GEMINI_TEXT_MODEL ||
  'gemini-3.8-flash';

const VALID_THEMES = new Set([
  'drachen_zauberer',
  'piraten',
  'einhorn_prinzessin',
  'weltraum',
  'universal',
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function callGeminiJson(prompt, maxRetries = 4) {
  if (!API_KEY) {
    throw new Error('GEMINI_API_KEY fehlt in .env');
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${TEXT_MODEL}:generateContent?key=${API_KEY}`;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.7,
        },
      }),
    });

    if (resp.status === 429) {
      const waitMs = 8000 * attempt;
      console.warn(`  [Gemini 429] Warte ${waitMs / 1000}s...`);
      await sleep(waitMs);
      continue;
    }

    if (!resp.ok) {
      const txt = await resp.text();
      if (attempt === maxRetries) throw new Error(`Gemini API Fehler (${resp.status}): ${txt}`);
      await sleep(3000 * attempt);
      continue;
    }

    const data = await resp.json();
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) throw new Error('Leere Gemini-Antwort');
    return JSON.parse(raw);
  }
  throw new Error('Gemini API nach Retries fehlgeschlagen');
}

const GENERATION_BATCHES = [
  {
    label: 'Stufe 1 Fokus (einfache offene Silben, Nomen)',
    prompt: `Erzeuge 200 deutsche Grundschulwörter (Schwerpunkt konkrete Nomen, die natürlich am Satzende stehen, z. B. Mama, Lama, Rose, Nase, Hose, Sofa, Kino, Limo, Lupe, Besen, Igel, Paket, Vase, Dose, Oma, Opa, Esel, Rabe, Kater, Biber, Vogel, Feder, Boden, Hafen, Laden, Bote, Melone, Banane, Tomate, Pirat, Rakete? Achtung: nur Wörter OHNE ä/ö/ü/ß, OHNE ei/au/eu/ie, OHNE sch/ch/st/sp/ck/ng/qu, möglichst einfache offene Silben!).
Gib ein JSON-Objekt zurück: {"words": [{"word": "Lama", "syllables": ["La", "ma"]}]}.`,
  },
  {
    label: 'Stufe 2 Fokus (einfache geschlossene Silben, 1-2 Silben)',
    prompt: `Erzeuge 220 deutsche Grundschulwörter (Schwerpunkt konkrete Nomen für Satzenden, 1- bis 2-silbig mit geschlossenen Silben wie Hut, Tor, Wal, Bus, Rad, Hund, Mond, Berg, Burg, Wolf, Wald, Bild, Korb, Topf? Nein, ohne pf/tz/ck/sch/ch/st/sp/ng/qu/ei/au/eu/ie/ä/ö/ü/ß! Z. B. Arm, Ball, Band, Bank, Boot, Brot, Dorn, Dorf, Farm, Feld, Fest, Film, Frosch? Nein ohne sch! Besser: Gans, Gold, Glas, Gras, Hand, Helm, Herd, Hof, Horn, Kamm, Kind, Kleid? Nein ei! Klotz? Nein tz! Korb, Korn, Krug, Lamm, Land, Lied? Nein ie! List? Nein st! Luft, Magd, Mann, Meer, Mehl, Mond, Moos, Mund, Nest? Nein st! Nord, Obst? Nein st! Ort, Park, Pelz, Pfad? Nein pf! Pilz, Plan, Puls, Rand, Ring? Nein ng! Ritt, Rock? Nein ck! Rohr, Rost? Nein st! Ruf, Saal, Sack? Nein ck! Saft, Salz, Sand, Sarg, Satz? Nein tz! Seil? Nein ei! Sieb? Nein ie! Sinn, Sohn, Sold, Sorg, Tal, Tank, Tanz, Tart, Tee, Teil? Nein ei! Tier? Nein ie! Tipp, Ton, Topf? Nein pf! Tor, Turm, Ufer, Volk, Wald, Wand, Wart, Weg, Welt, Werk, West? Nein st! Wind, Wirt, Wolf, Wort, Wurm, Zahl, Zahn, Zaun? Nein au! Zelt, Ziel? Nein ie! Zimt, Zinn, Zorn, Zug, Wolke, Sonne, Blume, Lampe, Tasse, Kanne, Mappe, Jacke? Nein ck! Puppe, Suppe, Palme, Tulpe, Gurke, Birne, Kirsche? Nein sch! Mantel, Gabel, Frosch? Nein!).
Gib ein JSON-Objekt zurück: {"words": [{"word": "Hund", "syllables": ["Hund"]}]}.`,
  },
  {
    label: 'Stufe 3 Fokus (Zwielaute ei, au, eu, ie)',
    prompt: `Erzeuge 220 deutsche Grundschulwörter (Schwerpunkt Nomen) mit den Zwielauten ei, au, eu, ie (wie Baum, Haus, Maus, Eis, Tier, Brief, Zauberer, Feuer, Reise, Seife, Geige, Pfeil? ohne pf wenn möglich, Traum, Raum, Laub, Staub? ohne st wenn möglich, Freund, Eule, Beule, Scheune? ohne sch, Wiese, Riese, Biene, Fliege, Spiel? ohne sp, Liebe, Dieb, Kleid, Kreide, Weide, Meise, Leiter, Reiter, Feder? ohne Zwielaut). Möglichst ohne sch/ch/st/sp/ck/ng/qu und ohne ä/ö/ü/ß.
Gib ein JSON-Objekt zurück: {"words": [{"word": "Baum", "syllables": ["Baum"]}]}.`,
  },
  {
    label: 'Stufe 4 Fokus (Mehrgliedrige Laute sch, ch, st, sp, ck, ng, qu)',
    prompt: `Erzeuge 220 deutsche Grundschulwörter (Schwerpunkt Nomen) mit mehrgliedrigen Lauten (sch, ch, st, sp, ck, ng, qu, z. B. Drache, Schule, Stern, Fisch, Stock, Schatz, Schiff, Schloss? ohne ss/ß, Schirm, Schuh, Tisch, Buch, Tuch, Dach, Bach, Nacht, Licht, Stein, Stuhl, Straße? ohne ß, Spinne, Spiegel, Sport, Sprache, Fleck, Stock, Rock, Glocke, Brücke? ohne ü, Ring, König? ohne ö, Zange, Schlange, Quelle, Quark, Qualle). Ohne Umlaute ä/ö/ü/ß.
Gib ein JSON-Objekt zurück: {"words": [{"word": "Drache", "syllables": ["Dra", "che"]}]}.`,
  },
  {
    label: 'Stufe 5 Fokus (Umlaute ä, ö, ü, ß & Zusammensetzungen)',
    prompt: `Erzeuge 200 deutsche Grundschulwörter (Schwerpunkt Nomen) mit Umlauten (ä, ö, ü), ß oder schönen längeren Zusammensetzungen aus Kinderwelten wie Zauberer, Drachen, Piraten, Einhörner und Weltraum (z. B. Bäcker, Löwe, Tür, Bär, Käfer, König, Kröte, Flügel, Hügel, Mütze, Schlüssel, Räuber, Träume, Zauberstab, Drachenhöhle, Schatztruhe, Piratenschiff, Einhornwiese, Sternenhimmel, Raumschiff, Mondrakete).
Gib ein JSON-Objekt zurück: {"words": [{"word": "Bäcker", "syllables": ["Bä", "cker"]}]}.`,
  },
];

async function tagThemes(entries) {
  const chunkSize = 150;
  for (let i = 0; i < entries.length; i += chunkSize) {
    const chunk = entries.slice(i, i + chunkSize);
    const wordList = chunk.map((e) => e.word);
    const prompt = `Ordne jedem der folgenden deutschen Wörter passende Themen-Tags zu.
Erlaubte Tags: "drachen_zauberer", "piraten", "einhorn_prinzessin", "weltraum", "universal".
Regeln:
- Alltägliche Wörter, Natur, Tiere, Gegenstände, die überall passen -> ["universal"] (oder z. B. ["universal", "drachen_zauberer"]).
- Spezifische Themenwörter erhalten die passenden Themen-Tags (1 bis 3 Tags pro Wort).
Wörter: ${JSON.stringify(wordList)}
Gib ausschließlich JSON zurück: {"tags": {"Wort": ["tag1"]}}`;

    console.log(`  [Themen-Tagging] Batch ${Math.floor(i / chunkSize) + 1}/${Math.ceil(entries.length / chunkSize)} (${chunk.length} Wörter)...`);
    const res = await callGeminiJson(prompt);
    const map = res?.tags || {};
    for (const entry of chunk) {
      const rawTags = Array.isArray(map[entry.word]) ? map[entry.word] : [];
      const filtered = rawTags.filter((t) => VALID_THEMES.has(t));
      entry.themes = filtered.length > 0 ? [...new Set(filtered)] : ['universal'];
    }
    await sleep(800);
  }
}

async function main() {
  console.log('===============================================================');
  console.log(`  LeseCoach v3 – Wort-Matrix Builder (${TEXT_MODEL})`);
  console.log('===============================================================');

  const uniqueMap = new Map();

  // Garantierte Anker-Basiswörter aus der Spezifikation mit einpflegen, falls LLM sie auslässt
  const seedWords = [
    ['Mama', ['Ma', 'ma']], ['Lima', ['Li', 'ma']], ['Lama', ['La', 'ma']],
    ['Rose', ['Ro', 'se']], ['Nase', ['Na', 'se']], ['Hose', ['Ho', 'se']],
    ['Sofa', ['So', 'fa']], ['Kino', ['Ki', 'no']], ['Limo', ['Li', 'mo']],
    ['Lupe', ['Lu', 'pe']], ['Besen', ['Be', 'sen']], ['Igel', ['I', 'gel']],
    ['Paket', ['Pa', 'ket']], ['Hut', ['Hut']], ['Tor', ['Tor']],
    ['Wal', ['Wal']], ['Bus', ['Bus']], ['Rad', ['Rad']],
    ['Hund', ['Hund']], ['Mond', ['Mond']], ['Berg', ['Berg']],
    ['Burg', ['Burg']], ['Baum', ['Baum']], ['Haus', ['Haus']],
    ['Maus', ['Maus']], ['Eis', ['Eis']], ['Tier', ['Tier']],
    ['Brief', ['Brief']], ['Zauberer', ['Zau', 'be', 'rer']],
    ['Drache', ['Dra', 'che']], ['Schule', ['Schu', 'le']],
    ['Stern', ['Stern']], ['Fisch', ['Fisch']], ['Stock', ['Stock']],
    ['Schatz', ['Schatz']], ['Bäcker', ['Bä', 'cker']], ['Löwe', ['Lö', 'we']],
  ];

  for (const [w, syl] of seedWords) {
    const level = classifyWordLevel(w, syl);
    if (level) {
      uniqueMap.set(w.toLowerCase(), {
        word: w,
        level,
        syllables: normalizeSyllables(w, syl),
        themes: ['universal'],
        pos: 'noun',
      });
    }
  }

  for (const batch of GENERATION_BATCHES) {
    console.log(`\n> Generiere: ${batch.label}...`);
    const data = await callGeminiJson(batch.prompt);
    const list = Array.isArray(data?.words) ? data.words : [];
    let accepted = 0;

    for (const item of list) {
      const rawWord = String(item?.word || '').trim();
      if (!rawWord) continue;
      const providedSyl = Array.isArray(item?.syllables) ? item.syllables.map(String) : undefined;
      const level = classifyWordLevel(rawWord, providedSyl);
      if (!level) continue;

      const key = rawWord.toLowerCase();
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, {
          word: rawWord,
          level,
          syllables: normalizeSyllables(rawWord, providedSyl),
          themes: ['universal'],
          pos: 'noun',
        });
        accepted++;
      }
    }
    console.log(`  +${accepted} neue geprüfte Wörter (Gesamt: ${uniqueMap.size})`);
    await sleep(1000);
  }

  const allEntries = Array.from(uniqueMap.values()).sort((a, b) =>
    a.level !== b.level ? a.level - b.level : a.word.localeCompare(b.word, 'de')
  );

  console.log(`\n> Starte Themen-Tagging für ${allEntries.length} Wörter...`);
  await tagThemes(allEntries);

  const outPath = path.resolve(REPO_ROOT, 'scripts', 'wordlist.json');
  const payload = {
    version: 1,
    generatedAt: new Date().toISOString(),
    count: allEntries.length,
    words: allEntries,
  };
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');

  const byLevel = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const e of allEntries) byLevel[e.level]++;
  console.log('\n✅ scripts/wordlist.json gespeichert:', outPath);
  console.log('   Verteilung nach Stufen:', byLevel, '| Gesamt:', allEntries.length);
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
