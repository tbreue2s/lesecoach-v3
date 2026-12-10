<script lang="ts">
  import type { Component } from 'svelte';

  const routerModules = import.meta.glob<{ default: Component }>('./lib/components/AppRouter.svelte', {
    eager: true,
  });

  const AppRouter = Object.values(routerModules)[0]?.default ?? null;
</script>

{#if AppRouter}
  <AppRouter />
{:else}
  <main class="shell-placeholder">
    <h1>LeseCoach v3</h1>
    <p>PWA-Grundgerüst bereit.</p>
  </main>
{/if}

<style>
  .shell-placeholder {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 2rem;
  }
</style>
