import { assetUrl } from './assetUrl';

const TITLE_BGM_TRACKS = [
  assetUrl('sounds/title01.mp3'),
  assetUrl('sounds/title02.mp3'),
] as const;

/**
 * Manages continuous random-loop Title BGM playback with smooth volume ducking
 * across Title, Song Select (ducked during YouTube preview playback), and Gameplay.
 */
class TitleBgmController {
  private audio: HTMLAudioElement | null = null;
  private targetVolume = 0;
  private currentVolume = 0;
  private fadeRafId: number | null = null;
  private wantsPlay = false;
  private unlockBound = false;

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audio) {
      const src = TITLE_BGM_TRACKS[Math.floor(Math.random() * TITLE_BGM_TRACKS.length)];
      const el = new Audio(src);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      this.audio = el;
    }
    return this.audio;
  }

  /**
   * Preloads the selected title BGM track and resolves when it is ready to play
   * (or after `timeoutMs` fallback so loading never stalls).
   */
  public preloadAndWaitReady(timeoutMs = 4500): Promise<void> {
    const el = this.ensureAudio();
    if (!el) return Promise.resolve();
    this.bindUnlockHandlers();
    if (el.readyState >= 3) return Promise.resolve();

    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        el.removeEventListener('canplaythrough', done);
        el.removeEventListener('canplay', done);
        el.removeEventListener('error', done);
        resolve();
      };
      const timer = window.setTimeout(done, timeoutMs);
      el.addEventListener('canplaythrough', done, { once: true });
      el.addEventListener('canplay', done, { once: true });
      el.addEventListener('error', done, { once: true });
      el.load();
    });
  }

  private bindUnlockHandlers() {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;

    const handleUnlock = () => {
      this.unlockBound = false;
      window.removeEventListener('pointerdown', handleUnlock, true);
      window.removeEventListener('keydown', handleUnlock, true);
      if (this.wantsPlay) {
        this.tryPlay();
      } else {
        // Silently unlock audio element during loading if user clicked early
        const el = this.ensureAudio();
        if (el && el.paused) {
          el.volume = 0;
          const p = el.play();
          if (p && typeof p.then === 'function') {
            p.then(() => {
              if (!this.wantsPlay) {
                el.pause();
                el.currentTime = 0;
              }
            }).catch(() => {});
          }
        }
      }
    };

    window.addEventListener('pointerdown', handleUnlock, true);
    window.addEventListener('keydown', handleUnlock, true);
  }

  private tryPlay() {
    const el = this.ensureAudio();
    if (!el) return;
    if (!el.paused) return;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Browser blocked autoplay before user gesture; retry on first interaction.
        this.bindUnlockHandlers();
      });
    }
  }

  private stepFade = () => {
    const el = this.audio;
    if (!el) {
      this.fadeRafId = null;
      return;
    }

    const diff = this.targetVolume - this.currentVolume;
    if (Math.abs(diff) <= 0.008) {
      this.currentVolume = this.targetVolume;
      el.volume = Math.max(0, Math.min(1, this.currentVolume));
      if (this.targetVolume === 0 && !this.wantsPlay && !el.paused) {
        el.pause();
      }
      this.fadeRafId = null;
      return;
    }

    this.currentVolume += diff * 0.16;
    el.volume = Math.max(0, Math.min(1, this.currentVolume));
    this.fadeRafId = window.requestAnimationFrame(this.stepFade);
  };

  private scheduleFade() {
    if (typeof window === 'undefined') return;
    if (this.fadeRafId === null) {
      this.fadeRafId = window.requestAnimationFrame(this.stepFade);
    }
  }

  /**
   * Starts (or resumes) BGM playback and smoothly ramps to `volume` (0..1).
   */
  public playWithVolume(volume: number) {
    this.wantsPlay = true;
    this.targetVolume = Math.max(0, Math.min(1, volume));
    this.tryPlay();
    this.scheduleFade();
  }

  /**
   * Ducks volume to 0 and pauses once faded out (used during gameplay/result).
   */
  public pause() {
    this.wantsPlay = false;
    this.targetVolume = 0;
    this.scheduleFade();
  }

  /**
   * Releases audio resources on app unmount.
   */
  public dispose() {
    this.wantsPlay = false;
    if (this.fadeRafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
    if (this.audio) {
      this.audio.pause();
      this.audio.src = '';
      this.audio = null;
    }
  }
}

export const titleBgm = new TitleBgmController();
