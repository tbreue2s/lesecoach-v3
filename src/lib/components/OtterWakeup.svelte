<script lang="ts">
  import { OTTER_TEST_WORDS } from '../data/otterTestWords';
  import { computeOtterLevel, profileStore } from '../stores/profileStore';
  import type { ReadingLevel } from '../core/levelRules.js';
  import SyllableWord from './SyllableWord.svelte';

  let currentIndex = $state(0);
  let results = $state<{ level: ReadingLevel; success: boolean }[]>([]);
  let consecutiveHelp = $state(0);
  let wokenUp = $state(false);
  let determinedLevel = $state<ReadingLevel>(1);

  const currentWord = $derived(OTTER_TEST_WORDS[currentIndex]);

  function handleAnswer(success: boolean) {
    if (wokenUp || !currentWord) return;

    const nextResults = [...results, { level: currentWord.level, success }];
    results = nextResults;

    const nextConsecutiveHelp = success ? 0 : consecutiveHelp + 1;
    consecutiveHelp = nextConsecutiveHelp;

    const shouldFinish = nextConsecutiveHelp >= 2 || currentIndex >= OTTER_TEST_WORDS.length - 1;
    if (shouldFinish) {
      determinedLevel = computeOtterLevel(nextResults);
      wokenUp = true;
      return;
    }

    currentIndex += 1;
  }

  function finishOnboarding() {
    profileStore.completeOtterWakeup(determinedLevel);
  }
</script>

<div class="otter-screen">
  <div class="otter-card">
    {#if !wokenUp}
      <div class="otter-avatar" aria-hidden="true">🦦 💤</div>
      <h1 class="otter-title">Weck den kleinen Otter!</h1>
      <p class="otter-subtitle">
        Der Otter schläft noch tief. Lies ihm bis zu 5 Zauberwörter vor!
      </p>

      <div class="progress-dots" aria-label="Fortschritt">
        {#each OTTER_TEST_WORDS as _item, idx}
          <span
            class="dot"
            class:dot-done={idx < currentIndex}
            class:dot-current={idx === currentIndex}
          ></span>
        {/each}
      </div>

      {#if currentWord}
        <div class="word-stage">
          <div class="word-display">
            <SyllableWord
              word={currentWord.word}
              syllables={currentWord.syllables}
              active={true}
            />
          </div>
          <p class="parent-hint">Eltern-Tipp: Hat dein Kind das Wort gelesen?</p>
        </div>

        <div class="touch-actions">
          <button
            type="button"
            class="btn-zone btn-help"
            onclick={() => handleAnswer(false)}
          >
            Hilfe 🦦
          </button>
          <button
            type="button"
            class="btn-zone btn-success"
            onclick={() => handleAnswer(true)}
          >
            Geschafft ✓
          </button>
        </div>
      {/if}
    {:else}
      <div class="otter-avatar awake" aria-hidden="true">🦦 ✨</div>
      <h1 class="otter-title">Guten Morgen, kleiner Otter!</h1>
      <p class="otter-subtitle">
        Wunderbar gemacht! Wir starten gemeinsam auf <strong>Lesestufe {determinedLevel}</strong>.
      </p>
      <button
        type="button"
        class="btn-start"
        onclick={finishOnboarding}
      >
        Bücher entdecken →
      </button>
    {/if}
  </div>
</div>

<style>
  .otter-screen {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1.5rem;
    background-color: var(--color-page-bg);
  }

  .otter-card {
    width: 100%;
    max-width: 34rem;
    background: var(--color-surface-card);
    border: 2px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 2rem 1.5rem;
    text-align: center;
    box-shadow: var(--shadow-warm-lg);
  }

  .otter-avatar {
    font-size: 3.5rem;
    margin-bottom: 0.75rem;
  }

  .otter-title {
    margin: 0 0 0.5rem 0;
    font-size: 1.65rem;
    color: var(--color-text-main);
  }

  .otter-subtitle {
    margin: 0 0 1.5rem 0;
    font-size: 1.05rem;
    color: var(--color-text-muted);
    line-height: 1.5;
  }

  .progress-dots {
    display: flex;
    justify-content: center;
    gap: 0.6rem;
    margin-bottom: 1.75rem;
  }

  .dot {
    width: 0.75rem;
    height: 0.75rem;
    border-radius: 9999px;
    background: var(--color-border);
  }

  .dot-done {
    background: var(--color-accent-green);
  }

  .dot-current {
    background: var(--color-primary);
    transform: scale(1.2);
  }

  .word-stage {
    background: var(--color-page-bg);
    border: 2px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: 2rem 1rem 1.25rem;
    margin-bottom: 1.5rem;
  }

  .word-display {
    font-size: clamp(2.4rem, 7vw, 3.4rem);
    margin-bottom: 1rem;
  }

  .parent-hint {
    margin: 0;
    font-size: 0.9rem;
    color: var(--color-text-subtle);
  }

  .touch-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
  }

  .btn-zone {
    min-height: 4.2rem;
    border-radius: var(--radius-md);
    font-size: 1.2rem;
    font-weight: 700;
    cursor: pointer;
    border: 2px solid transparent;
    transition: background-color 0.15s ease, transform 0.1s ease;
  }

  .btn-zone:active {
    transform: scale(0.98);
  }

  .btn-help {
    background: var(--color-surface-soft);
    border-color: var(--color-border);
    color: var(--color-text-main);
  }

  .btn-success {
    background: var(--color-accent-green);
    color: #FFFFFF;
  }

  .btn-start {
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
