class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private sfxEnabled = true;
  private musicEnabled = false;
  private volume = 0.8;
  private noiseBuffer: AudioBuffer | null = null;
  private musicGain: GainNode | null = null;
  private musicOscA: OscillatorNode | null = null;
  private musicOscB: OscillatorNode | null = null;
  private musicActive = false;

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.syncMusicState();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    this.syncMusicState();
  }

  public setMusicPlaying(active: boolean) {
    this.musicActive = active;
    this.syncMusicState();
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.musicGain && this.ctx) {
      const target = this.shouldPlayMusic() ? 0.032 * this.volume : 0;
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  private shouldPlayMusic(): boolean {
    return !this.muted && this.musicEnabled && this.musicActive;
  }

  private syncMusicState() {
    if (!this.ctx) {
      if (this.shouldPlayMusic()) {
        this.ensureContext(true);
      }
      return;
    }
    if (this.shouldPlayMusic()) {
      this.startAmbientBed(this.ctx);
    } else if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  private startAmbientBed(ctx: AudioContext) {
    if (!this.musicGain) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, ctx.currentTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);
      filter.connect(gain);
      gain.connect(ctx.destination);

      const oscA = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscA.frequency.setValueAtTime(55, ctx.currentTime); // A1 deep pulse

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(110.35, ctx.currentTime); // subtle detuned octave

      oscA.connect(filter);
      oscB.connect(filter);
      oscA.start();
      oscB.start();

      this.musicGain = gain;
      this.musicOscA = oscA;
      this.musicOscB = oscB;
    }
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(0.032 * this.volume, ctx.currentTime, 0.14);
    }
  }

  private ensureContext(forMusic = false): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!forMusic && !this.sfxEnabled) return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const length = Math.floor(this.ctx.sampleRate * 0.25);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    if (this.shouldPlayMusic()) {
      this.startAmbientBed(this.ctx);
    }
    return this.ctx;
  }

  /** Tactile mechanical switch click + deep housing thock + crisp spring snap */
  public playKeyHit(combo: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const jitter = 0.93 + Math.random() * 0.14;
    const comboBoost = Math.min(combo, 50) * 3.5;

    // 1. Deep PBT bottom-out thock
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime((225 + comboBoost * 0.45) * jitter, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(64, now + 0.058);

    bodyGain.gain.setValueAtTime(0.32 * this.volume, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.07);

    // 2. Crisp mechanical click-bar transient
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(1680 * jitter, now);
    clickOsc.frequency.exponentialRampToValueAtTime(620, now + 0.016);

    clickGain.gain.setValueAtTime(0.11 * this.volume, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

    clickOsc.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.02);

    // 3. Sharp tactile switch snap burst
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3200 * jitter, now);
      filter.Q.setValueAtTime(1.8, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.28 * this.volume, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.03);
    }
  }

  /** Subtle mechanical keycap top-out snap on keyup */
  public playKeyRelease() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1950 * jitter, now);
    filter.Q.setValueAtTime(2.6, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.08 * this.volume, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.02);
  }

  public playCountdownTick(value: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(value <= 0 ? 880 : 440, now);
    gain.gain.setValueAtTime(0.18 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (value <= 0 ? 0.22 : 0.14));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /** Deliberate 2.5s cinematic camera push whoosh + heavy mechanical keyboard lock-in thock */
  public playLaunchSequence() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Slow deep forward surge swell
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(48, now);
    sub.frequency.exponentialRampToValueAtTime(106, now + 0.95);
    sub.frequency.exponentialRampToValueAtTime(44, now + 2.1);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.22 * this.volume, now + 0.42);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 2.25);

    // 2. Slow filtered air whoosh as camera glides forward into arena
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(240, now);
      filter.frequency.exponentialRampToValueAtTime(1350, now + 1.25);
      filter.Q.setValueAtTime(1.1, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.11 * this.volume, now + 0.45);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.65);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 1.7);
    }

    // 3. Heavy mechanical chassis slam/lock-in clack timed with keyboard overshoot (~1.55s)
    const lockAt = now + 1.55;
    const clack = ctx.createOscillator();
    const clackGain = ctx.createGain();
    clack.type = 'triangle';
    clack.frequency.setValueAtTime(190, lockAt);
    clack.frequency.exponentialRampToValueAtTime(52, lockAt + 0.1);
    clackGain.gain.setValueAtTime(0.3 * this.volume, lockAt);
    clackGain.gain.exponentialRampToValueAtTime(0.001, lockAt + 0.12);
    clack.connect(clackGain);
    clackGain.connect(ctx.destination);
    clack.start(lockAt);
    clack.stop(lockAt + 0.13);

    const latch = ctx.createOscillator();
    const latchGain = ctx.createGain();
    latch.type = 'square';
    latch.frequency.setValueAtTime(1180, lockAt + 0.012);
    latch.frequency.exponentialRampToValueAtTime(420, lockAt + 0.038);
    latchGain.gain.setValueAtTime(0.095 * this.volume, lockAt + 0.012);
    latchGain.gain.exponentialRampToValueAtTime(0.001, lockAt + 0.042);
    latch.connect(latchGain);
    latchGain.connect(ctx.destination);
    latch.start(lockAt + 0.012);
    latch.stop(lockAt + 0.046);
  }

  public playWordClear(combo: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(148, now);
    sub.frequency.exponentialRampToValueAtTime(40, now + 0.24);
    subGain.gain.setValueAtTime(0.34 * this.volume, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.27);

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(950, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.2 * this.volume, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.18);
    }

    const baseFreq = combo >= 24 ? 659.25 : 523.25;
    [baseFreq, baseFreq * 1.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.11 * this.volume, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.24);
    });
  }

  public playError() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(66, now + 0.12);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);

    gain.gain.setValueAtTime(0.19 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playComboBomb() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Deep sub-bass boom
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.36);
    subGain.gain.setValueAtTime(0.42 * this.volume, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.42);

    // Filtered noise shock blast
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.28);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.28 * this.volume, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.32);
    }
  }

  public playCleanSlice() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Razor-sharp harmonic sweep
    const blade = ctx.createOscillator();
    const bGain = ctx.createGain();
    blade.type = 'triangle';
    blade.frequency.setValueAtTime(2600, now);
    blade.frequency.exponentialRampToValueAtTime(840, now + 0.14);
    bGain.gain.setValueAtTime(0.14 * this.volume, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    blade.connect(bGain);
    bGain.connect(ctx.destination);
    blade.start(now);
    blade.stop(now + 0.2);

    // Crisp metallic air slice
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(5200, now);
      filter.frequency.exponentialRampToValueAtTime(1800, now + 0.16);
      filter.Q.setValueAtTime(3.2, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.22 * this.volume, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.19);
    }
  }

  public playSentenceClear() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [392.0, 523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playLevelCleared() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.15 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public dispose() {
    try {
      this.musicOscA?.stop();
      this.musicOscB?.stop();
      this.ctx?.close();
    } catch {
      // ignore dispose errors
    }
    this.ctx = null;
  }
}

export const soundEngine = new SoundEngine();
