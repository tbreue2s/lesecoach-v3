<script lang="ts">
  import { profileStore } from '../stores/profileStore';
  import { getChapterData } from '../services/bookLoader';
  import type { BookManifest, ChapterData, ChapterSummary, TargetWordPayload } from '../types/book';
  import OtterWakeup from './OtterWakeup.svelte';
  import HomeView from './HomeView.svelte';
  import AnchorPreview from './AnchorPreview.svelte';
  import ReadingView from './ReadingView.svelte';
  import ChapterComplete from './ChapterComplete.svelte';

  type Screen = 'home' | 'preview' | 'reading' | 'complete';

  let screen = $state<Screen>('home');
  let activeBook = $state<BookManifest | null>(null);
  let activeChapter = $state<ChapterData | null>(null);
  let lastHelpedWords = $state<TargetWordPayload[]>([]);

  function openChapter(book: BookManifest, chSummary: ChapterSummary) {
    const ch = getChapterData(book.id, chSummary.chapterNumber);
    if (!ch) return;
    activeBook = book;
    activeChapter = ch;
    lastHelpedWords = [];
    screen = 'preview';
  }

  function handleChapterComplete(helpedWords: TargetWordPayload[], totalChildWords: number) {
    if (activeChapter) {
      profileStore.recordChapterCompletion({
        bookId: activeChapter.bookId,
        chapterNumber: activeChapter.chapterNumber,
        level: activeChapter.level,
        totalChildWords,
        helpedWordsCount: helpedWords.length,
        completedAt: new Date().toISOString(),
      });
    }
    lastHelpedWords = helpedWords;
    screen = 'complete';
  }

  function handleNextChapter() {
    if (!activeBook || !activeChapter) {
      screen = 'home';
      return;
    }
    const nextSummary = activeBook.chapters.find(
      (c) => c.chapterNumber === activeChapter!.chapterNumber + 1
    );
    if (!nextSummary) {
      screen = 'home';
      return;
    }
    openChapter(activeBook, nextSummary);
  }
</script>

{#if !$profileStore.onboardingCompleted}
  <OtterWakeup />
{:else if screen === 'preview' && activeChapter}
  <AnchorPreview
    chapterNumber={activeChapter.chapterNumber}
    chapterTitle={activeChapter.title}
    anchorWords={activeChapter.anchorWords}
    onReady={() => (screen = 'reading')}
    onBack={() => (screen = 'home')}
  />
{:else if screen === 'reading' && activeChapter}
  <ReadingView
    chapter={activeChapter}
    readingMode={$profileStore.readingMode}
    onComplete={handleChapterComplete}
    onExit={() => (screen = 'home')}
  />
{:else if screen === 'complete' && activeBook && activeChapter}
  <ChapterComplete
    book={activeBook}
    chapter={activeChapter}
    helpedWords={lastHelpedWords}
    onNextChapter={handleNextChapter}
    onDoneToday={() => (screen = 'home')}
  />
{:else}
  <HomeView onSelectChapter={openChapter} />
{/if}
