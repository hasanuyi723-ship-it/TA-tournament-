let activeWelcomeAudio: HTMLAudioElement | null = null;
let lastPlayedAtMs = 0;
let pendingUnlockCleanup: (() => void) | null = null;

function clearUnlockListeners() {
  if (pendingUnlockCleanup) {
    pendingUnlockCleanup();
    pendingUnlockCleanup = null;
  }
}

export async function playWelcomeVoice(): Promise<void> {
  if (typeof window === 'undefined') return;

  const now = Date.now();
  // Prevent duplicate overlapping playback if triggered twice during auth -> modal mount
  if (now - lastPlayedAtMs < 6000 && activeWelcomeAudio && !activeWelcomeAudio.paused) {
    return;
  }

  try {
    if (!activeWelcomeAudio) {
      activeWelcomeAudio = new Audio('/api/welcome-audio');
      activeWelcomeAudio.preload = 'auto';
    }
    activeWelcomeAudio.currentTime = 0;
    lastPlayedAtMs = now;
    await activeWelcomeAudio.play();
    clearUnlockListeners();
  } catch {
    // If browser autoplay policy blocks initial audio before interaction, play on first tap/click
    if (!pendingUnlockCleanup) {
      const retryOnGesture = () => {
        clearUnlockListeners();
        if (!activeWelcomeAudio) {
          activeWelcomeAudio = new Audio('/api/welcome-audio');
        }
        activeWelcomeAudio.currentTime = 0;
        lastPlayedAtMs = Date.now();
        void activeWelcomeAudio.play().catch(() => {});
      };
      window.addEventListener('pointerdown', retryOnGesture, { once: true, capture: true });
      window.addEventListener('keydown', retryOnGesture, { once: true, capture: true });
      pendingUnlockCleanup = () => {
        window.removeEventListener('pointerdown', retryOnGesture, true);
        window.removeEventListener('keydown', retryOnGesture, true);
      };
    }
  }
}

export function resetWelcomeVoiceLock() {
  lastPlayedAtMs = 0;
  clearUnlockListeners();
  if (activeWelcomeAudio) {
    activeWelcomeAudio.pause();
    activeWelcomeAudio.currentTime = 0;
  }
}
