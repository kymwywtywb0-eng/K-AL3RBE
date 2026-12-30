/**
 * Procedural Web Audio synthesizer for atmospheric action-platformer SFX.
 * Zero external audio assets needed; safely unlocks on first user gesture.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        this.ctx = new AudioCtor();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, filterFreq: number, gainPeak: number): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration);
  }

  public jump(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(155 * jitter, 340 * jitter, 0.13, 'triangle', 0.11);
    this.playNoise(0.07, 900, 0.04);
  }

  public land(): void {
    this.playNoise(0.06, 260, 0.07);
    this.playTone(95, 48, 0.08, 'sine', 0.09);
  }

  public dash(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playNoise(0.14, 1500 * jitter, 0.11);
    this.playTone(320 * jitter, 110 * jitter, 0.15, 'sawtooth', 0.06);
  }

  public stompKill(): void {
    this.playTone(190, 58, 0.16, 'triangle', 0.16);
    this.playTone(540, 240, 0.12, 'square', 0.07);
    this.playNoise(0.1, 600, 0.09);
  }

  public playerHurt(): void {
    this.playTone(165, 62, 0.24, 'sawtooth', 0.15);
    this.playNoise(0.18, 420, 0.12);
  }

  public laserZap(): void {
    this.playTone(880, 120, 0.22, 'sawtooth', 0.11);
    this.playNoise(0.18, 2200, 0.08);
  }

  public enemyShoot(): void {
    this.playTone(520, 190, 0.14, 'sawtooth', 0.06);
  }

  public enemyTelegraph(): void {
    this.playTone(260, 440, 0.18, 'triangle', 0.045);
  }

  public checkpoint(): void {
    this.playTone(330, 330, 0.18, 'triangle', 0.11, 0);
    this.playTone(440, 440, 0.22, 'triangle', 0.11, 0.08);
    this.playTone(554, 554, 0.34, 'triangle', 0.12, 0.16);
  }

  public death(): void {
    this.playTone(180, 72, 0.42, 'sawtooth', 0.13, 0);
    this.playTone(135, 52, 0.55, 'triangle', 0.14, 0.12);
    this.playNoise(0.28, 340, 0.1);
  }

  public trophyFanfare(): void {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.005, idx === 3 ? 0.68 : 0.24, 'triangle', 0.12, idx * 0.1);
      this.playTone(n * 0.5, n * 0.5, idx === 3 ? 0.68 : 0.24, 'sine', 0.07, idx * 0.1);
    });
  }
}

export const soundEngine = new SoundEngine();
