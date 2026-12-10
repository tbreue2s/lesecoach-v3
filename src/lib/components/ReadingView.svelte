<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { ChapterData, ChapterSentence, ReadingMode, TargetWordPayload } from '../types/book';
  import { playAppSentence, playHelpAudio, stopAudio } from '../services/audioEngine';
  import SyllableWord from './SyllableWord.svelte';

  interface Props {
    chapter: ChapterData;
    readingMode: ReadingMode;
    onComplete: (helpedWords: TargetWordPayload[], totalChildWords: number) => void;
    onExit: () => void;
  }

  let { chapter, readingMode, onComplete, onExit }: Props = $props();

  // Sätze in ruhige Buchseiten à 3-4 Sätze aufteilen (kein Scroll-Wall-of-Text)
  function buildPages(sentences: ChapterSentence[]): ChapterSentence[][] {
    const pages: ChapterSentence[][] = [];
    const total = sentences.length;
    if (total === 0) return pages;

    // Gleichmäßige Verteilung auf 3-4 Sätze pro Seite
    const pageCount = Math.ceil(total / 4);
    const baseSize = Math.floor(total / pageCount);
    const remainder = total % pageCount;

    let offset = 0;
    for (let p = 0; p < pageCount; p++) {
      const size = baseSize + (p < remainder ? 1 : 0);
      pages.push(sentences.slice(offset, offset + size));
      offset += size;
    }
    return pages;
  }

  const pages = $derived(buildPages(chapter.sentences));

  let activeSentenceIndex = $state(0);
  let activeKaraokeWordIndex = $state(-1);
  let waitingForChild = $state(false);
  let helpTapCount = $state(0);
  let helpHintVisible = $state(false);
  let completedSentences = $state<Record<number, boolean>>({});
  let helpedWordsMap = $state<Record<string, TargetWordPayload>>({});
  let silenceTimer: ReturnType<typeof setTimeout> | null = null;

  const currentPageIndex = $derived(
    Math.max(
      0,
      pages.findIndex((page) => page.some((s) => s.index === activeSentenceIndex))
    )
  );
  const currentPage = $derived(pages[currentPageIndex] ?? []);

  const currentSentence = $derived(chapter.sentences[activeSentenceIndex] ?? null);

  function isAlternatingChildSentence(sentence: ChapterSentence): boolean {
    if (readingMode !== 'alternating') return false;
    return sentence.index % 2 === 1 && sentence.fullText.split(/\s+/).length <= 10;
  }

  function clearSilenceTimer() {
    if (silenceTimer !== null) {
      clearTimeout(silenceTimer);
      silenceTimer = null;
    }
    helpHintVisible = false;
  }

  function startSilenceTimer() {
    clearSilenceTimer();
    silenceTimer = setTimeout(() => {
      helpHintVisible = true;
    }, 4000);
  }

  function advanceToNextSentence() {
    clearSilenceTimer();
    waitingForChild = false;
    helpTapCount = 0;

    if (activeSentenceIndex < chapter.sentences.length - 1) {
      activeSentenceIndex += 1;
      playSentenceAt(activeSentenceIndex);
    } else {
      const totalChildWords = chapter.sentences.filter((s) => Boolean(s.targetWord)).length;
      onComplete(Object.values(helpedWordsMap), totalChildWords);
    }
  }

  function playSentenceAt(idx: number) {
    const sentence = chapter.sentences[idx];
    if (!sentence) return;

    clearSilenceTimer();
    waitingForChild = false;
    helpTapCount = 0;
    activeKaraokeWordIndex = -1;

    // Im Wechsellesen-Modus darf das Kind geeignete Sätze komplett lesen
    if (isAlternatingChildSentence(sentence)) {
      waitingForChild = true;
      startSilenceTimer();
      return;
    }

    playAppSentence(sentence.appAudioFile, sentence.appWordTimestamps, {
      onWordIndex: (wordIdx) => {
        activeKaraokeWordIndex = wordIdx;
      },
      onEnd: () => {
        activeKaraokeWordIndex = -1;
        if (sentence.targetWord) {
          waitingForChild = true;
          startSilenceTimer();
        } else {
          completedSentences = { ...completedSentences, [sentence.index]: true };
          setTimeout(() => {
            if (activeSentenceIndex === idx) {
              advanceToNextSentence();
            }
          }, 350);
        }
      },
    });
  }

  function handleParentSuccess() {
    if (!currentSentence || !waitingForChild) return;
    completedSentences = { ...completedSentences, [currentSentence.index]: true };
    advanceToNextSentence();
  }

  function handleParentHelp() {
    if (!currentSentence || !waitingForChild) return;
    clearSilenceTimer();

    if (currentSentence.targetWord) {
      const tw = currentSentence.targetWord;
      if (helpTapCount === 0) {
        helpTapCount = 1;
        playHelpAudio(tw.helpSyllable1Audio, () => {
          startSilenceTimer();
        });
      } else {
        helpTapCount = 2;
        helpedWordsMap = { ...helpedWordsMap, [tw.word.toLowerCase()]: tw };
        playHelpAudio(tw.helpFullAudio);
      }
    } else {
      // Im Wechsellesen-Satz ohne einzelnes targetWord spielt Hilfe den Satz vor
      playAppSentence(currentSentence.appAudioFile, currentSentence.appWordTimestamps, {
        onWordIndex: (wIdx) => (activeKaraokeWordIndex = wIdx),
        onEnd: () => (activeKaraokeWordIndex = -1),
      });
    }
  }

  onMount(() => {
    playSentenceAt(0);
  });

  onDestroy(() => {
    clearSilenceTimer();
    stopAudio();
  });
</script>

<div class="reading-screen">
  <header class="reading-header">
    <button type="button" class="btn-quiet-exit" onclick={() => { stopAudio(); onExit(); }}>
      ← Übersicht
    </button>
    <span class="page-indicator">
      Kapitel {chapter.chapterNumber} · Seite {currentPageIndex + 1} von {pages.length}
    </span>
  </header>

  <main class="book-page">
    {#each currentPage as sentence (sentence.index)}
      {@const isCurrent = sentence.index === activeSentenceIndex}
      {@const isDone = Boolean(completedSentences[sentence.index])}
      {@const appWords = sentence.appText.split(/\s+/).filter(Boolean)}
      <p
        class="book-sentence"
        class:is-current={isCurrent}
        class:is-upcoming={sentence.index > activeSentenceIndex}
        class:is-done={isDone}
      >
        {#each appWords as word, wIdx}
          <span
            class="app-word"
            class:is-karaoke={isCurrent && !waitingForChild && activeKaraokeWordIndex === wIdx}
          >{word}</span>{' '}
        {/each}

        {#if sentence.targetWord}
          <SyllableWord
            word={sentence.targetWord.word}
            syllables={sentence.targetWord.syllables}
            punctuation={sentence.targetWord.punctuation}
            active={isCurrent && waitingForChild}
            completed={isDone}
          />
        {/if}
      </p>
    {/each}
  </main>

  <footer class="parent-dock" class:is-waiting={waitingForChild}>
    <button
      type="button"
      class="touch-zone zone-help"
      class:is-gentle-highlight={waitingForChild && helpHintVisible}
      disabled={!waitingForChild}
      onclick={handleParentHelp}
    >
      <span class="zone-label">Hilfe 🦦</span>
      {#if waitingForChild && helpTapCount === 1}
        <span class="zone-sub">Nochmal für ganzes Wort</span>
      {/if}
    </button>

    <button
      type="button"
      class="touch-zone zone-success"
      disabled={!waitingForChild}
      onclick={handleParentSuccess}
    >
      <span class="zone-label">Geschafft ✓</span>
    </button>
  </footer>
</div>

<style>
  .reading-screen {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    max-width: 48rem;
    margin: 0 auto;
    padding: 1rem 1.25rem 1.25rem;
  }

  .reading-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1rem;
  }

  .btn-quiet-exit {
    background: none;
    border: none;
    color: var(--color-text-muted);
    font-size: 0.95rem;
    font-weight: 600;
    cursor: pointer;
    padding: 0.4rem 0;
  }

  .page-indicator {
    font-size: 0.9rem;
    color: var(--color-text-subtle);
    font-weight: 600;
  }

  .book-page {
    flex: 1;
    background: var(--color-surface-card);
    border: 2px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: clamp(1.25rem, 4vw, 2.25rem);
    box-shadow: var(--shadow-warm);
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 1.35rem;
    margin-bottom: 1.25rem;
  }

  .book-sentence {
    margin: 0;
    font-family: var(--font-reading);
    font-size: clamp(1.35rem, 3.2vw, 1.75rem);
    line-height: 1.75;
    color: var(--color-text-main);
    transition: opacity 0.25s ease;
  }

  .book-sentence.is-upcoming {
    opacity: 0.45;
  }

  .book-sentence.is-done {
    opacity: 0.72;
  }

  .app-word {
    padding: 0.05em 0.12em;
    border-radius: 0.3rem;
    transition: background-color 0.08s linear;
  }

  .app-word.is-karaoke {
    background-color: var(--color-karaoke-bg, #FEF08A);
  }

  .parent-dock {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    opacity: 0.45;
    transition: opacity 0.2s ease;
  }

  .parent-dock.is-waiting {
    opacity: 1;
  }

  .touch-zone {
    min-height: 4.8rem;
    border-radius: var(--radius-md);
    border: 2px solid var(--color-border);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    cursor: pointer;
    transition: background-color 0.35s ease, border-color 0.35s ease, box-shadow 0.35s ease;
  }

  .touch-zone:disabled {
    cursor: default;
  }

  .zone-help {
    background: var(--color-surface-card);
    color: var(--color-text-main);
  }

  /* Sanfte Hervorhebung nach 4s Stille — explizit ohne Wackeln */
  .zone-help.is-gentle-highlight {
    background: var(--color-accent-amber-soft);
    border-color: var(--color-accent-amber);
    box-shadow: 0 0 0 3px rgba(183, 121, 31, 0.16);
  }

  .zone-success {
    background: var(--color-accent-green);
    border-color: var(--color-accent-green);
    color: #FFFFFF;
  }

  .zone-label {
    font-size: 1.25rem;
    font-weight: 700;
  }

  .zone-sub {
    font-size: 0.8rem;
    color: var(--color-text-muted);
  }
</style>
