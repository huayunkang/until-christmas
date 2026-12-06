/**
 * Original Procedural Winter Soundtrack & Foley Synthesizer using Web Audio API.
 * Produces warm, ethereal celesta, harp arpeggios, analog winter string pads,
 * algorithmic convolution reverb, and synchronized cinema SFX — 100% self-contained
 * with zero third-party copyright dependencies or unstable CDN audio links.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private enabled = false;
  private musicTimer: number | null = null;
  private stepIndex = 0;
  private galaxyMode = false;
  private hushMode = false;

  // D Major / B Minor warm winter holiday progression (frequencies in Hz)
  private readonly chords: number[][] = [
    [146.83, 220.0, 293.66, 369.99], // Dmaj7 (D3 A3 D4 F#4)
    [123.47, 220.0, 293.66, 369.99], // Bm7
    [196.0, 246.94, 293.66, 369.99], // Gmaj7
    [164.81, 220.0, 277.18, 329.63] // A6/E
  ];

  // Delicate celesta melody phrases (D Major pentatonic / Lydian winter color)
  private readonly melodyNotes: Array<number | null> = [
    587.33, null, 739.99, 880.0, 1174.66, null, 880.0, 739.99,
    659.25, null, 739.99, 587.33, 493.88, null, 587.33, null,
    587.33, 659.25, 739.99, 987.77, 880.0, null, 739.99, 659.25,
    554.37, null, 659.25, 739.99, 587.33, null, null, null
  ];

  // Musical pentatonic chimes for ornament clicking
  private readonly ornamentScale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.51, 1479.98];

  public get isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(ctx.destination);

    // Algorithmic Cathedral / Winter Hall Impulse Response Reverb
    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = this.createImpulseResponse(ctx, 3.2, 2.4);

    const reverbWet = ctx.createGain();
    reverbWet.gain.value = 0.42;
    this.reverbNode.connect(reverbWet);
    reverbWet.connect(this.masterGain);

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.56;
    this.musicGain.connect(this.masterGain);
    this.musicGain.connect(this.reverbNode);

    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.85;
    this.sfxGain.connect(this.masterGain);
    this.sfxGain.connect(this.reverbNode);

    return ctx;
  }

  private createImpulseResponse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.5;
      }
    }
    return impulse;
  }

  public async enable(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      this.enabled = true;
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.88, now, 0.35);
      this.startAmbientLoop();
      return true;
    } catch {
      return false;
    }
  }

  public disable(): void {
    this.enabled = false;
    this.stopAmbientLoop();
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.18);
    }
  }

  public async toggle(): Promise<boolean> {
    if (this.enabled) {
      this.disable();
      return false;
    }
    return this.enable();
  }

  public setSuspended(hidden: boolean): void {
    if (!this.ctx || !this.enabled) return;
    if (hidden) {
      this.ctx.suspend().catch(() => {});
    } else {
      this.ctx.resume().catch(() => {});
    }
  }

  public setGalaxyMode(active: boolean): void {
    this.galaxyMode = active;
  }

  public setHush(hush: boolean): void {
    this.hushMode = hush;
    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.setTargetAtTime(hush ? 0.14 : 0.56, now, 0.45);
    }
  }

  private startAmbientLoop(): void {
    if (this.musicTimer !== null) return;
    const tickStep = () => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const step = this.stepIndex % 32;
      const chordIdx = Math.floor(step / 8) % this.chords.length;

      // Trigger warm lush pad chord every 8 steps (~4.4s)
      if (step % 8 === 0) {
        const chord = this.chords[chordIdx];
        this.playWarmPadChord(chord, 4.9, this.galaxyMode ? 1.5 : 1.0);
      }

      // Delicate celesta note on melodic steps
      const melFreq = this.melodyNotes[step];
      if (melFreq && !this.hushMode) {
        const octaveShift = this.galaxyMode && step % 4 === 0 ? 2.0 : 1.0;
        this.playCelestaNote(melFreq * octaveShift, 0.14, 1.9, (Math.random() - 0.5) * 0.45);
      }

      // Gentle soft harp arpeggio undertone on offbeats
      if (step % 2 === 1 && !this.hushMode) {
        const chord = this.chords[chordIdx];
        const arpNote = chord[(step >> 1) % chord.length] * 2;
        this.playCelestaNote(arpNote, 0.055, 1.3, (Math.random() - 0.5) * 0.6);
      }

      this.stepIndex++;
    };

    tickStep();
    this.musicTimer = window.setInterval(tickStep, 560);
  }

  private stopAmbientLoop(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playWarmPadChord(freqs: number[], duration: number, shimmerMul = 1.0): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680 * shimmerMul, now);
    filter.frequency.linearRampToValueAtTime(1120 * shimmerMul, now + duration * 0.45);
    filter.frequency.linearRampToValueAtTime(620, now + duration);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.11, now + 1.35);
    env.gain.setValueAtTime(0.1, now + duration * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    filter.connect(env);
    env.connect(this.musicGain);

    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.detune.setValueAtTime((idx - 1.5) * 4.5, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + duration + 0.1);
    });
  }

  private playCelestaNote(freq: number, volume: number, decay: number, pan = 0, toSfx = false): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dest = toSfx ? this.sfxGain : this.musicGain;

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      panner.connect(dest);
    }
    const out = panner ?? dest;

    // Fundamental sine + crystalline bell overtone (2.0x and 3.98x)
    const partials: Array<[number, number, number]> = [
      [1.0, volume, decay],
      [2.0, volume * 0.34, decay * 0.62],
      [3.98, volume * 0.12, decay * 0.32]
    ];

    partials.forEach(([ratio, gainAmt, dec]) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainAmt, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dec);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + dec + 0.05);
    });
  }

  // ==================== SYNCHRONIZED SFX ====================

  public playStarGather(): void {
    if (!this.enabled || !this.ctx) return;
    const notes = [440, 554.37, 659.25, 880, 1174.66, 1479.98];
    notes.forEach((f, i) => {
      window.setTimeout(() => {
        if (this.enabled) this.playCelestaNote(f, 0.11, 1.8, (i / notes.length - 0.5) * 0.8, true);
      }, i * 165);
    });
  }

  public playStarIgnite(): void {
    if (!this.enabled || !this.ctx) return;
    [293.66, 440, 587.33, 739.99, 1174.66].forEach((f, i) => {
      this.playCelestaNote(f, 0.14 - i * 0.012, 3.2, (i - 2) * 0.25, true);
    });
  }

  public playOrnamentTap(streakIndex: number): void {
    if (!this.enabled || !this.ctx) return;
    const freq = this.ornamentScale[streakIndex % this.ornamentScale.length];
    this.playCelestaNote(freq, 0.2, 1.5, (Math.random() - 0.5) * 0.5, true);
  }

  public playBellChime(): void {
    if (!this.enabled || !this.ctx) return;
    this.playCelestaNote(1174.66, 0.16, 1.6, 0.2, true);
    window.setTimeout(() => {
      if (this.enabled) this.playCelestaNote(1479.98, 0.13, 1.8, -0.2, true);
    }, 95);
  }

  public playWishLaunch(): void {
    if (!this.enabled || !this.ctx) return;
    const arp = [587.33, 739.99, 880, 1174.66, 1318.51, 1760];
    arp.forEach((f, i) => {
      window.setTimeout(() => {
        if (this.enabled) this.playCelestaNote(f, 0.13, 1.5, -0.4 + i * 0.16, true);
      }, i * 85);
    });
  }

  public playWishAttach(): void {
    if (!this.enabled || !this.ctx) return;
    this.playCelestaNote(880, 0.16, 2.2, 0, true);
    this.playCelestaNote(1174.66, 0.15, 2.4, 0.15, true);
    this.playCelestaNote(1479.98, 0.12, 2.6, -0.15, true);
  }

  public playGiftOpen(): void {
    if (!this.enabled || !this.ctx) return;
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      window.setTimeout(() => {
        if (this.enabled) this.playCelestaNote(f, 0.17, 1.5, (i - 1.5) * 0.28, true);
      }, i * 70);
    });
  }

  public playMeteor(): void {
    if (!this.enabled || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2400 + Math.random() * 700, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.72);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.78);
  }

  public playAurora(): void {
    if (!this.enabled || !this.ctx) return;
    this.playWarmPadChord([220, 329.63, 440, 659.25], 5.5, 1.8);
    this.playBellChime();
  }

  public playSnowmanDance(): void {
    if (!this.enabled || !this.ctx) return;
    const motif = [587.33, 659.25, 739.99, 880, 739.99, 1174.66];
    motif.forEach((f, i) => {
      window.setTimeout(() => {
        if (this.enabled) this.playCelestaNote(f, 0.15, 0.9, (i % 2 === 0 ? -0.3 : 0.3), true);
      }, i * 115);
    });
  }

  public playChristmasBells(): void {
    if (!this.enabled || !this.ctx || !this.sfxGain) return;
    // Deep majestic cathedral chime motif (D4 - A4 - F#4 - D5)
    const bellSeq = [293.66, 440.0, 369.99, 587.33];
    bellSeq.forEach((baseFreq, idx) => {
      window.setTimeout(() => {
        if (!this.enabled || !this.ctx || !this.sfxGain) return;
        const now = this.ctx.currentTime;
        // Realistic church bell partial ratios
        const ratios: Array<[number, number, number]> = [
          [0.5, 0.12, 4.2],
          [1.0, 0.18, 3.8],
          [1.2, 0.09, 2.8],
          [2.0, 0.11, 2.2],
          [2.76, 0.06, 1.5]
        ];
        ratios.forEach(([r, amp, dec]) => {
          if (!this.ctx || !this.sfxGain) return;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(baseFreq * r, now);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(amp, now + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, now + dec);
          osc.connect(g);
          g.connect(this.sfxGain);
          osc.start(now);
          osc.stop(now + dec + 0.08);
        });
      }, idx * 820);
    });
  }

  public playFireworkPop(): void {
    if (!this.enabled || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Soft filtered winter firework burst + high shimmer crackle
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.45);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.2);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.25);
    filter.Q.value = 1.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);

    // High sparkling twinkle tail
    this.playCelestaNote(1760 + Math.random() * 600, 0.06, 0.7, (Math.random() - 0.5) * 0.8, true);
  }

  public dispose(): void {
    this.stopAmbientLoop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
