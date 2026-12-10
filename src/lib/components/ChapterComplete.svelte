<script lang="ts">
  import type { BookManifest, ChapterData, TargetWordPayload } from '../types/book';
  import { playHelpAudio } from '../services/audioEngine';
  import SyllableWord from './SyllableWord.svelte';

  interface Props {
    book: BookManifest;
    chapter: ChapterData;
    helpedWords: TargetWordPayload[];
    onNextChapter: () => void;
    onDoneToday: () => void;
  }

  let { book, chapter, helpedWords, onNextChapter, onDoneToday }: Props = $props();

  const nextChapter = $derived(
    book.chapters.find((c) => c.chapterNumber === chapter.chapterNumber + 1) ?? null
  );
</script>

<div class="complete-screen">
  <div class="complete-card">
    {#if helpedWords.length > 0}
      <section class="review-box">
        <h2 class="review-title">Noch einmal entspannt nachlesen</h2>
        <p class="review-sub">Tippe auf ein Wort, um es noch einmal zu hören:</p>
        <div class="review-words">
          {#each helpedWords as hw}
            <button
              type="button"
              class="review-chip"
              onclick={() => playHelpAudio(hw.helpFullAudio)}
            >
              <SyllableWord word={hw.word} syllables={hw.syllables} />
              <span class="speaker" aria-hidden="true">🔊</span>
            </button>
          {/each}
        </div>
      </section>
    {/if}

    <div class="stamp" aria-label="Kapitel abgeschlossen">
      ✓ Kapitel {chapter.chapterNumber} geschafft
    </div>
    <h1 class="complete-title">{chapter.title}</h1>

    {#if nextChapter && chapter.cliffhangerPreview}
      <div class="preview-box">
        <span class="preview-label">Vorschau auf Kapitel {nextChapter.chapterNumber}:</span>
        <p class="preview-text">{chapter.cliffhangerPreview}</p>
      </div>
    {/if}

    <div class="complete-actions">
      {#if nextChapter}
        <button type="button" class="btn-binge" onclick={onNextChapter}>
          Direkt weiter zu Kapitel {nextChapter.chapterNumber} →
        </button>
        <button type="button" class="btn-done" onclick={onDoneToday}>
          Für heute fertig
        </button>
      {:else}
        <button type="button" class="btn-binge" onclick={onDoneToday}>
          Buch abgeschlossen · Zur Übersicht
        </button>
      {/if}
    </div>
  </div>
</div>

<style>
  .complete-screen {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1.5rem;
    background: var(--color-page-bg);
  }

  .complete-card {
    width: 100%;
    max-width: 38rem;
    background: var(--color-surface-card);
    border: 2px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 2rem 1.5rem;
    text-align: center;
    box-shadow: var(--shadow-warm-lg);
  }

  .review-box {
    background: var(--color-page-bg);
    border: 1.5px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: 1rem;
    margin-bottom: 1.5rem;
  }

  .review-title {
    margin: 0 0 0.25rem;
    font-size: 1.05rem;
    color: var(--color-text-main);
  }

  .review-sub {
    margin: 0 0 0.75rem;
    font-size: 0.85rem;
    color: var(--color-text-muted);
  }

  .review-words {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.65rem;
  }

  .review-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.5rem 0.9rem;
    border-radius: var(--radius-sm);
    border: 1.5px solid var(--color-border);
    background: var(--color-surface-card);
    font-size: 1.35rem;
    cursor: pointer;
  }

  .speaker {
    font-size: 1rem;
  }

  .stamp {
    display: inline-block;
    padding: 0.4rem 1rem;
    border-radius: 9999px;
    background: var(--color-accent-green-soft);
    border: 1.5px solid #9AE6B4;
    color: var(--color-accent-green);
    font-weight: 700;
    font-size: 0.95rem;
    margin-bottom: 0.75rem;
  }

  .complete-title {
    margin: 0 0 1.25rem;
    font-size: 1.6rem;
    color: var(--color-text-main);
  }

  .preview-box {
    background: var(--color-surface-highlight);
    border-left: 4px solid var(--color-primary);
    border-radius: var(--radius-sm);
    padding: 0.9rem 1rem;
    text-align: left;
    margin-bottom: 1.75rem;
  }

  .preview-label {
    display: block;
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--color-primary);
    margin-bottom: 0.25rem;
  }

  .preview-text {
    margin: 0;
    font-size: 1rem;
    color: var(--color-text-main);
    line-height: 1.5;
  }

  .complete-actions {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .btn-binge {
    width: 100%;
    min-height: 3.9rem;
    border: none;
    border-radius: var(--radius-md);
    background: var(--color-primary);
    color: #FFFFFF;
    font-size: 1.2rem;
    font-weight: 700;
    cursor: pointer;
  }

  .btn-done {
    align-self: center;
    background: none;
    border: none;
    color: var(--color-text-muted);
    font-size: 0.95rem;
    font-weight: 600;
    padding: 0.5rem 1rem;
    cursor: pointer;
  }
</style>
