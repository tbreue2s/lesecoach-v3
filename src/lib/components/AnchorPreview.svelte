<script lang="ts">
  import { onMount } from 'svelte';
  import type { AnchorWord } from '../types/book';
  import SyllableWord from './SyllableWord.svelte';

  interface Props {
    chapterNumber: number;
    chapterTitle: string;
    anchorWords: AnchorWord[];
    onReady: () => void;
    onBack: () => void;
  }

  let { chapterNumber, chapterTitle, anchorWords, onReady, onBack }: Props = $props();

  let progress = $state(0);

  onMount(() => {
    const durationMs = 15000;
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      progress = Math.min(100, (elapsed / durationMs) * 100);
      if (elapsed >= durationMs) {
        clearInterval(interval);
        onReady();
      }
    }, 100);

    return () => clearInterval(interval);
  });
</script>

<div class="preview-screen">
  <div class="preview-card">
    <button type="button" class="btn-back" onclick={onBack}>← Zurück</button>

    <p class="preview-kicker">Kapitel {chapterNumber} · {chapterTitle}</p>
    <h1 class="preview-heading">Diese Wörter begegnen uns gleich:</h1>

    <div class="anchors-grid">
      {#each anchorWords as anchor}
        <div class="anchor-chip">
          <SyllableWord word={anchor.word} syllables={anchor.syllables} />
        </div>
      {/each}
    </div>

    <div class="calm-progress-track" aria-hidden="true">
      <div class="calm-progress-fill" style={`width: ${progress}%`}></div>
    </div>

    <button type="button" class="btn-go" onclick={onReady}>
      Jetzt loslesen →
    </button>
  </div>
</div>

<style>
  .preview-screen {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1.5rem;
    background: var(--color-page-bg);
  }

  .preview-card {
    width: 100%;
    max-width: 38rem;
    background: var(--color-surface-card);
    border: 2px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 1.75rem 1.5rem 2rem;
    text-align: center;
    box-shadow: var(--shadow-warm-lg);
  }

  .btn-back {
    display: inline-block;
    margin-bottom: 1rem;
    background: none;
    border: none;
    color: var(--color-text-muted);
    font-weight: 600;
    font-size: 0.95rem;
    cursor: pointer;
  }

  .preview-kicker {
    margin: 0 0 0.4rem;
    font-size: 0.95rem;
    font-weight: 700;
    color: var(--color-primary);
  }

  .preview-heading {
    margin: 0 0 1.5rem;
    font-size: 1.45rem;
    color: var(--color-text-main);
  }

  .anchors-grid {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 1rem;
    margin-bottom: 2rem;
  }

  .anchor-chip {
    background: var(--color-page-bg);
    border: 2px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: 0.9rem 1.35rem;
    font-size: clamp(1.8rem, 5vw, 2.3rem);
  }

  .calm-progress-track {
    height: 6px;
    background: var(--color-border);
    border-radius: 9999px;
    overflow: hidden;
    margin-bottom: 1.5rem;
  }

  .calm-progress-fill {
    height: 100%;
    background: var(--color-primary);
    transition: width 0.1s linear;
  }

  .btn-go {
    width: 100%;
    min-height: 3.75rem;
    border: none;
    border-radius: var(--radius-md);
    background: var(--color-primary);
    color: #FFFFFF;
    font-size: 1.2rem;
    font-weight: 700;
    cursor: pointer;
  }
</style>
