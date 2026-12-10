<script lang="ts">
  import { THEMES } from '../data/themes';
  import { getAvailableThemeIds, getBookForThemeAndLevel } from '../services/bookLoader';
  import { profileStore } from '../stores/profileStore';
  import type { BookManifest, ChapterSummary } from '../types/book';
  import type { ReadingLevel } from '../core/levelRules.js';

  interface Props {
    onSelectChapter: (book: BookManifest, chapter: ChapterSummary) => void;
  }

  let { onSelectChapter }: Props = $props();

  let parentMenuOpen = $state(false);
  const availableThemes = getAvailableThemeIds();

  const activeBook = $derived(
    getBookForThemeAndLevel($profileStore.activeThemeId, $profileStore.currentLevel)
  );

  const levels: ReadingLevel[] = [1, 2, 3, 4, 5];
</script>

<div class="home-screen">
  <header class="home-header">
    <div>
      <h1 class="app-title">LeseCoach</h1>
      <p class="level-badge">Stufe {$profileStore.currentLevel} · Ruhiges Vorlesebuch</p>
    </div>

    <button
      type="button"
      class="btn-parent-toggle"
      aria-expanded={parentMenuOpen}
      onclick={() => (parentMenuOpen = !parentMenuOpen)}
    >
      ⚙️ Eltern
    </button>
  </header>

  {#if parentMenuOpen}
    <section class="parent-panel" aria-label="Eltern-Einstellungen">
      <div class="parent-row">
        <span class="parent-label">Lesestufe manuell wählen</span>
        <div class="level-pills">
          {#each levels as lvl}
            <button
              type="button"
              class="pill-btn"
              class:is-active={$profileStore.currentLevel === lvl}
              onclick={() => profileStore.setManualLevel(lvl)}
            >
              {lvl}
            </button>
          {/each}
        </div>
      </div>

      <div class="parent-row">
        <span class="parent-label">Leseanteil des Kindes</span>
        <div class="mode-toggle">
          <button
            type="button"
            class="pill-btn"
            class:is-active={$profileStore.readingMode === 'endword'}
            onclick={() => profileStore.setReadingMode('endword')}
          >
            Nur Zielwort am Satzende
          </button>
          <button
            type="button"
            class="pill-btn"
            class:is-active={$profileStore.readingMode === 'alternating'}
            onclick={() => profileStore.setReadingMode('alternating')}
          >
            Wechsellesen
          </button>
        </div>
      </div>

      <div class="parent-row">
        <button
          type="button"
          class="btn-recheck"
          onclick={() => profileStore.resetOtterCheck()}
        >
          🦦 Stufen-Check wiederholen
        </button>
      </div>
    </section>
  {/if}

  <section class="themes-section">
    <h2 class="section-title">Themenwelt</h2>
    <div class="themes-grid">
      {#each THEMES as theme}
        {@const isAvailable = availableThemes.has(theme.id)}
        {@const isSelected = $profileStore.activeThemeId === theme.id}
        <button
          type="button"
          class="theme-card"
          class:is-selected={isSelected}
          class:is-disabled={!isAvailable}
          disabled={!isAvailable}
          onclick={() => profileStore.setActiveTheme(theme.id)}
        >
          <span class="theme-icon" aria-hidden="true">{theme.icon}</span>
          <span class="theme-label">{theme.label}</span>
          {#if !isAvailable}
            <span class="theme-soon">Bald verfügbar</span>
          {/if}
        </button>
      {/each}
    </div>
  </section>

  {#if activeBook}
    <section class="book-section">
      <div class="book-header">
        <span class="book-tag">Mini-Buch · Stufe {activeBook.level}</span>
        <h2 class="book-title">{activeBook.title}</h2>
      </div>

      <div class="chapters-list">
        {#each activeBook.chapters as ch}
          {@const doneKey = `${activeBook.id}:c${ch.chapterNumber}`}
          {@const isDone = Boolean($profileStore.completedChapters[doneKey])}
          <button
            type="button"
            class="chapter-card"
            class:is-done={isDone}
            onclick={() => onSelectChapter(activeBook, ch)}
          >
            <div class="chapter-num">Kapitel {ch.chapterNumber}</div>
            <div class="chapter-info">
              <div class="chapter-title">{ch.title}</div>
              <div class="chapter-meta">{ch.sentenceCount} Sätze · {ch.childWordCount} Zielwörter</div>
            </div>
            <div class="chapter-action">
              {#if isDone}
                <span class="done-badge">✓ Gelesen</span>
              {:else}
                <span class="play-badge">Lesen →</span>
              {/if}
            </div>
          </button>
        {/each}
      </div>
    </section>
  {/if}
</div>

<style>
  .home-screen {
    max-width: 46rem;
    margin: 0 auto;
    padding: 1.5rem 1.25rem 3rem;
  }

  .home-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1.5rem;
  }

  .app-title {
    margin: 0;
    font-size: 1.85rem;
    color: var(--color-text-main);
  }

  .level-badge {
    margin: 0.25rem 0 0;
    font-size: 0.95rem;
    color: var(--color-text-muted);
  }

  .btn-parent-toggle {
    background: var(--color-surface-card);
    border: 1.5px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: 0.6rem 1rem;
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--color-text-muted);
    cursor: pointer;
  }

  .parent-panel {
    background: var(--color-surface-card);
    border: 2px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: 1.25rem;
    margin-bottom: 1.75rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .parent-row {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .parent-label {
    font-size: 0.9rem;
    font-weight: 700;
    color: var(--color-text-muted);
  }

  .level-pills,
  .mode-toggle {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .pill-btn {
    padding: 0.55rem 0.95rem;
    border-radius: var(--radius-sm);
    border: 1.5px solid var(--color-border);
    background: var(--color-page-bg);
    color: var(--color-text-main);
    font-weight: 600;
    cursor: pointer;
  }

  .pill-btn.is-active {
    background: var(--color-primary);
    border-color: var(--color-primary);
    color: #FFFFFF;
  }

  .btn-recheck {
    align-self: flex-start;
    padding: 0.6rem 1rem;
    border-radius: var(--radius-sm);
    border: 1.5px solid var(--color-border);
    background: var(--color-surface-soft);
    color: var(--color-text-main);
    font-weight: 600;
    cursor: pointer;
  }

  .section-title {
    margin: 0 0 0.75rem;
    font-size: 1.15rem;
    color: var(--color-text-muted);
  }

  .themes-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr));
    gap: 0.75rem;
    margin-bottom: 2rem;
  }

  .theme-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.4rem;
    padding: 1rem 0.75rem;
    border-radius: var(--radius-md);
    border: 2px solid var(--color-border);
    background: var(--color-surface-card);
    cursor: pointer;
    text-align: center;
  }

  .theme-card.is-selected {
    border-color: var(--color-primary);
    background: var(--color-primary-soft);
  }

  .theme-card.is-disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .theme-icon {
    font-size: 2rem;
  }

  .theme-label {
    font-weight: 700;
    font-size: 0.95rem;
    color: var(--color-text-main);
  }

  .theme-soon {
    font-size: 0.75rem;
    color: var(--color-text-subtle);
  }

  .book-header {
    margin-bottom: 1rem;
  }

  .book-tag {
    display: inline-block;
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--color-primary);
    background: var(--color-primary-soft);
    padding: 0.2rem 0.6rem;
    border-radius: 9999px;
    margin-bottom: 0.4rem;
  }

  .book-title {
    margin: 0;
    font-size: 1.5rem;
    color: var(--color-text-main);
  }

  .chapters-list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .chapter-card {
    display: flex;
    align-items: center;
    gap: 1rem;
    width: 100%;
    padding: 1.1rem 1.25rem;
    border-radius: var(--radius-md);
    border: 2px solid var(--color-border);
    background: var(--color-surface-card);
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-warm);
  }

  .chapter-card.is-done {
    border-color: #B7DEC2;
    background: #F4FBF6;
  }

  .chapter-num {
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--color-text-subtle);
    min-width: 4.5rem;
  }

  .chapter-info {
    flex: 1;
  }

  .chapter-title {
    font-size: 1.15rem;
    font-weight: 700;
    color: var(--color-text-main);
    margin-bottom: 0.2rem;
  }

  .chapter-meta {
    font-size: 0.85rem;
    color: var(--color-text-muted);
  }

  .play-badge {
    font-weight: 700;
    color: var(--color-primary);
  }

  .done-badge {
    font-weight: 700;
    color: var(--color-accent-green);
  }
</style>
