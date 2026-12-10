<script lang="ts">
  interface Props {
    word: string;
    syllables: string[];
    punctuation?: string;
    completed?: boolean;
    active?: boolean;
  }

  let {
    word,
    syllables,
    punctuation = '',
    completed = false,
    active = false,
  }: Props = $props();

  const parts = $derived(syllables && syllables.length > 0 ? syllables : [word]);
</script>

<span
  class="syllable-word"
  class:is-completed={completed}
  class:is-active={active}
>
  {#each parts as syl, idx}
    <span class={idx % 2 === 0 ? 'syl-1' : 'syl-2'}>{syl}</span>
  {/each}{#if punctuation}<span class="syl-punct">{punctuation}</span>{/if}
</span>

<style>
  .syllable-word {
    display: inline-block;
    font-family: var(--font-reading);
    font-weight: 700;
    letter-spacing: 0.01em;
    padding: 0.05em 0.25em;
    border-radius: 0.4rem;
    transition: background-color 0.2s ease, transform 0.2s ease;
  }

  .syllable-word.is-active {
    background-color: #FFFFFF;
    box-shadow: 0 2px 10px rgba(37, 99, 235, 0.14);
    border: 2px solid #CBD5E1;
  }

  .syllable-word.is-completed {
    background-color: var(--color-accent-green-soft);
    border: 2px solid #9AE6B4;
  }

  .syl-1 {
    color: var(--color-syllable-1, #2563EB);
  }

  .syl-2 {
    color: var(--color-syllable-2, #DC2626);
  }

  .syllable-word.is-completed .syl-1,
  .syllable-word.is-completed .syl-2 {
    color: var(--color-accent-green, #276749);
  }

  .syl-punct {
    color: var(--color-text-main);
  }
</style>
