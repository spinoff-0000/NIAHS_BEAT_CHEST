// Lightweight Web Audio API arcade beat & bassline generator for offline demo tracks
class SynthMusicPlayer {
  private ctx: AudioContext | null = null;
  private lastBeatIndex = -1;
  private volume = 0.45;

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  reset() {
    this.lastBeatIndex = -1;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  tick(songTimeMs: number, bpm: number) {
    if (songTimeMs < 0 || this.volume <= 0.01) return;
    const stepMs = 60000 / Math.max(60, bpm) / 2; // eighth-note grid
    const idx = Math.floor(songTimeMs / stepMs);
    if (idx <= this.lastBeatIndex) return;
    this.lastBeatIndex = idx;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Kick on even beats
    if (idx % 2 === 0) {
      const kick = ctx.createOscillator();
      const gain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(145, now);
      kick.frequency.exponentialRampToValueAtTime(42, now + 0.09);
      gain.gain.setValueAtTime(this.volume * 0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      kick.connect(gain);
      gain.connect(ctx.destination);
      kick.start(now);
      kick.stop(now + 0.12);
    }

    // Arcade bass / arpeggio
    const scale = [220, 261.63, 293.66, 329.63, 392.0, 329.63, 293.66, 261.63];
    const freq = scale[idx % scale.length];
    const arp = ctx.createOscillator();
    const arpGain = ctx.createGain();
    arp.type = idx % 4 === 0 ? 'square' : 'triangle';
    arp.frequency.setValueAtTime(freq, now);
    arpGain.gain.setValueAtTime(this.volume * 0.09, now);
    arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    arp.connect(arpGain);
    arpGain.connect(ctx.destination);
    arp.start(now);
    arp.stop(now + 0.15);
  }
}

export const synthMusic = new SynthMusicPlayer();
