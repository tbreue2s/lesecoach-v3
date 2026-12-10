import type { WordTimestamp } from '../types/book';

let activePlaybackId = 0;
let currentAudio: HTMLAudioElement | null = null;
let sharedAudioElement: HTMLAudioElement | null = null;
let activeRafId: number | null = null;
let mobileUnlockInstalled = false;

/**
 * Löst relative Asset-Pfade (z. B. "audio/books/...") sauber gegen document.baseURI
 * bzw. Vite BASE_URL auf (wichtig für GitHub Pages mit base: './').
 */
export function resolveAssetUrl(assetPath: string): string {
  if (
    !assetPath ||
    assetPath.startsWith('blob:') ||
    assetPath.startsWith('data:') ||
    assetPath.startsWith('http://') ||
    assetPath.startsWith('https://')
  ) {
    return assetPath;
  }

  const clean = assetPath.replace(/^\/+/, '');
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      let base = document.baseURI || window.location.href;
      const urlObj = new URL(base);
      if (!urlObj.pathname.endsWith('/') && !urlObj.pathname.split('/').pop()?.includes('.')) {
        urlObj.pathname += '/';
        base = urlObj.href;
      }
      return new URL(clean, base).href;
    } catch {
      // Fallback auf BASE_URL
    }
  }

  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || './';
  return base.endsWith('/') ? `${base}${clean}` : `${base}/${clean}`;
}

/**
 * Entsperrt ein persistentes HTMLAudioElement auf den ersten User-Tap (Android Chrome / iOS Safari).
 */
export function setupMobileAudioUnlock(): void {
  if (mobileUnlockInstalled || typeof window === 'undefined') return;
  const isJsdom = typeof navigator !== 'undefined' && navigator.userAgent?.includes('jsdom');
  if (isJsdom) return;

  mobileUnlockInstalled = true;
  const unlock = () => {
    try {
      if (!sharedAudioElement && typeof Audio !== 'undefined') {
        sharedAudioElement = new Audio();
        sharedAudioElement.preload = 'auto';
      }
    } catch {
      // Ignorieren
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('click', unlock, { passive: true });
}

setupMobileAudioUnlock();

/**
 * Ordnet die aktuelle Audio-Zeit (ms) rückwärts dem aktuell gesprochenen Wort-Index zu.
 * In Mikro-Pausen bleibt das zuletzt gesprochene Wort markiert (kein Rücksprung auf 0).
 */
export function mapElapsedTimeToWordIndex(
  elapsedMs: number,
  timestamps: WordTimestamp[]
): number {
  if (!timestamps || timestamps.length === 0 || elapsedMs < 0) return -1;

  for (let i = timestamps.length - 1; i >= 0; i--) {
    if (elapsedMs >= timestamps[i].startMs) {
      return i;
    }
  }
  return 0;
}

function clearSyncRaf(): void {
  if (activeRafId !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }
}

export function stopAudio(): void {
  clearSyncRaf();
  activePlaybackId++;
  if (currentAudio) {
    try {
      currentAudio.onplay = null;
      currentAudio.ontimeupdate = null;
      currentAudio.onended = null;
      currentAudio.onerror = null;
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // Ignorieren
    }
    currentAudio = null;
  }
}

export interface AppPlaybackCallbacks {
  onStart?: () => void;
  onWordIndex?: (wordIndex: number) => void;
  onEnd?: () => void;
  onError?: (err?: unknown) => void;
}

/**
 * Spielt ein vorab gebackenes `role: 'app'`-MP3 ab und synchronisiert gelbes Karaoke-Highlighting
 * über requestAnimationFrame + audio.currentTime * 1000 gegen die Word-Timestamps.
 */
export function playAppSentence(
  audioFile: string,
  timestamps: WordTimestamp[],
  callbacks: AppPlaybackCallbacks = {}
): void {
  stopAudio();
  const isJsdom = typeof navigator !== 'undefined' && navigator.userAgent?.includes('jsdom');
  if (isJsdom || typeof window === 'undefined' || typeof Audio === 'undefined') {
    callbacks.onEnd?.();
    return;
  }

  const playbackId = activePlaybackId;
  const audio = sharedAudioElement || new Audio();
  audio.src = resolveAssetUrl(audioFile);
  audio.playbackRate = 1.0;
  currentAudio = audio;

  let started = false;
  let finished = false;
  let lastWordIdx = -1;

  const finish = () => {
    if (finished || playbackId !== activePlaybackId) return;
    finished = true;
    clearSyncRaf();
    callbacks.onWordIndex?.(-1);
    callbacks.onEnd?.();
  };

  const syncFrame = () => {
    if (finished || playbackId !== activePlaybackId || !currentAudio) return;
    const elapsedMs = currentAudio.currentTime * 1000;
    const idx = mapElapsedTimeToWordIndex(elapsedMs, timestamps);
    if (idx !== lastWordIdx) {
      lastWordIdx = idx;
      callbacks.onWordIndex?.(idx);
    }
    if (!currentAudio.paused && !currentAudio.ended) {
      activeRafId = requestAnimationFrame(syncFrame);
    }
  };

  audio.onplay = () => {
    if (playbackId !== activePlaybackId) return;
    if (!started) {
      started = true;
      callbacks.onStart?.();
      if (timestamps.length > 0) {
        lastWordIdx = 0;
        callbacks.onWordIndex?.(0);
      }
    }
    if (activeRafId === null && typeof requestAnimationFrame !== 'undefined') {
      activeRafId = requestAnimationFrame(syncFrame);
    }
  };

  audio.ontimeupdate = () => syncFrame();
  audio.onended = () => finish();
  audio.onerror = (err) => {
    if (finished || playbackId !== activePlaybackId) return;
    finished = true;
    clearSyncRaf();
    callbacks.onError?.(err);
    callbacks.onEnd?.();
  };

  audio.play().catch((err) => {
    callbacks.onError?.(err);
    finish();
  });
}

/**
 * Spielt ein kurzes Hilfs-Audio (help_syllable1.mp3 oder help_full.mp3) ab.
 */
export function playHelpAudio(audioFile: string, onEnd?: () => void): void {
  stopAudio();
  const isJsdom = typeof navigator !== 'undefined' && navigator.userAgent?.includes('jsdom');
  if (isJsdom || typeof window === 'undefined' || typeof Audio === 'undefined') {
    onEnd?.();
    return;
  }

  const playbackId = activePlaybackId;
  const audio = sharedAudioElement || new Audio();
  audio.src = resolveAssetUrl(audioFile);
  audio.playbackRate = 1.0;
  currentAudio = audio;

  let finished = false;
  const finish = () => {
    if (finished || playbackId !== activePlaybackId) return;
    finished = true;
    onEnd?.();
  };

  audio.onended = finish;
  audio.onerror = finish;
  audio.play().catch(finish);
}
