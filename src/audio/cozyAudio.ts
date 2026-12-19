import type { PropMaterial, WeaponId } from '../game/types';

type AudioSessionNavigator = Navigator & {
  audioSession?: { type: string };
};

export class CozyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private stepIndex = 0;
  private musicMuted = false;
  private sfxMuted = false;
  private paused = false;
  private started = false;
  private unlocked = false;
  private lastSmashMs = 0;
  private lastWallHitMs = 0;
  private lastLockedMs = 0;
  private lastDashMs = 0;
  private lastWeaponMs = 0;
  private lastResumeAttemptMs = 0;
  private activeSfxVoices = 0;
  private readonly MAX_SFX_VOICES = 14;

  private ensureAudioSessionPlayback(): void {
    try {
      const nav = navigator as AudioSessionNavigator;
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        // iOS/iPadOS 17+ mutes Web Audio under 'ambient' when the Silent Mode switch is enabled
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignore browsers that do not implement or restrict navigator.audioSession
    }
  }

  private isContextPlayable(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  private getOrCreateNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === this.ctx.sampleRate) {
      return this.noiseBuffer;
    }
    try {
      const length = Math.max(1024, Math.floor(this.ctx.sampleRate * 0.6));
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
      return buffer;
    } catch {
      return null;
    }
  }

  private playSilentUnlockBuffer(): void {
    if (!this.ctx || this.ctx.state === 'closed') return;
    try {
      const buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(this.ctx.destination);
      src.start(0);
      this.unlocked = true;
    } catch {
      // Ignore unlock errors outside user gestures
    }
  }

  private ensureResumed(force = false): void {
    if (!this.ctx) return;
    const state = this.ctx.state as AudioContextState | 'interrupted';
    if (state === 'running' || state === 'closed') return;
    const nowMs = performance.now();
    if (!force && nowMs - this.lastResumeAttemptMs < 250) return;
    this.lastResumeAttemptMs = nowMs;
    try {
      const promise = this.ctx.resume();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          // Will retry on next user gesture
        });
      }
    } catch {
      // Safe ignore
    }
  }

  public initOnGesture(): void {
    this.ensureAudioSessionPlayback();

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      } catch {
        this.ctx = new AudioCtx();
      }

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -12;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.14;
      this.compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.88;
      this.masterGain.connect(this.compressor);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicMuted || this.paused ? 0 : 0.22;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxMuted ? 0 : 0.72;
      this.sfxGain.connect(this.masterGain);

      this.getOrCreateNoiseBuffer();

      this.ctx.addEventListener?.('statechange', () => {
        if (!this.ctx) return;
        const st = this.ctx.state as AudioContextState | 'interrupted';
        if (st === 'running') {
          this.unlocked = true;
          this.syncGains();
        }
      });
    }

    const state = this.ctx.state as AudioContextState | 'interrupted';
    if (state === 'suspended' || state === 'interrupted') {
      this.ensureResumed(true);
      this.playSilentUnlockBuffer();
    } else if (!this.unlocked && state === 'running') {
      this.playSilentUnlockBuffer();
    }

    if (!this.started && this.ctx) {
      this.started = true;
      this.startLoFiLoop();
    }
  }

  public resumeIfNeeded(): void {
    if (!this.ctx || this.paused) return;
    this.ensureAudioSessionPlayback();
    const state = this.ctx.state as AudioContextState | 'interrupted';
    if (state === 'suspended' || state === 'interrupted') {
      this.ensureResumed(true);
      this.playSilentUnlockBuffer();
    }
  }

  public getDebugState(): { state: string; unlocked: boolean; hasNoiseBuffer: boolean } {
    return {
      state: this.ctx ? (this.ctx.state as string) : 'uninitialized',
      unlocked: this.unlocked,
      hasNoiseBuffer: this.noiseBuffer !== null,
    };
  }

  public setMuted(musicMuted: boolean, sfxMuted: boolean): void {
    this.musicMuted = musicMuted;
    this.sfxMuted = sfxMuted;
    this.syncGains();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.syncGains();
    if (!paused) {
      this.resumeIfNeeded();
    }
  }

  private syncGains(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const targetMusic = this.musicMuted || this.paused ? 0 : 0.22;
    this.musicGain.gain.setTargetAtTime(targetMusic, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.sfxMuted ? 0 : 0.72, now, 0.05);
  }

  private trackVoice(durationSec: number): boolean {
    if (this.activeSfxVoices >= this.MAX_SFX_VOICES) return false;
    this.activeSfxVoices += 1;
    window.setTimeout(() => {
      this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
    }, Math.ceil(durationSec * 1000) + 40);
    return true;
  }

  private canPlaySfx(minGapMs: number, prevMs: number): number | null {
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return null;
    if (!this.isContextPlayable()) {
      this.ensureResumed(false);
      return null;
    }
    const nowMs = performance.now();
    if (nowMs - prevMs < minGapMs) return null;
    return nowMs;
  }

  private startLoFiLoop(): void {
    if (this.musicTimer !== null) return;
    const chords: number[][] = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G6/G7sus
    ];
    const melodyNotes = [659.25, 587.33, 523.25, 493.88, 523.25, 659.25, 783.99, 587.33];

    const tickMusic = () => {
      if (!this.ctx || !this.musicGain || this.musicMuted || this.paused) {
        this.stepIndex = (this.stepIndex + 1) % 32;
        return;
      }
      if (!this.isContextPlayable()) return;

      const now = this.ctx.currentTime;
      const bar = Math.floor(this.stepIndex / 8) % chords.length;
      const beatInBar = this.stepIndex % 8;

      if (beatInBar === 0) {
        const chord = chords[bar];
        for (let i = 0; i < chord.length; i++) {
          this.playRhodesNote(chord[i], now + i * 0.025, 2.4, 0.12);
        }
        this.playRhodesNote(chord[0] * 0.5, now, 2.2, 0.18);
      }

      if (beatInBar === 2 || beatInBar === 5 || (beatInBar === 7 && bar % 2 === 1)) {
        const noteIdx = (bar * 2 + (beatInBar === 2 ? 0 : 1)) % melodyNotes.length;
        this.playRhodesNote(melodyNotes[noteIdx], now, 0.9, 0.065);
      }

      if (beatInBar === 0 || beatInBar === 4) {
        this.playSoftKick(now);
      } else if (beatInBar % 2 === 1) {
        this.playSoftBrush(now);
      }

      this.stepIndex = (this.stepIndex + 1) % 32;
    };

    tickMusic();
    this.musicTimer = window.setInterval(tickMusic, 395);
  }

  private playRhodesNote(freq: number, startTime: number, duration: number, gainAmp: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, startTime);

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.14;

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainAmp, startTime + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);

    osc.start(startTime);
    sub.start(startTime);
    osc.stop(startTime + duration + 0.05);
    sub.stop(startTime + duration + 0.05);
  }

  private playSoftKick(startTime: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.14);

    env.gain.setValueAtTime(0.16, startTime);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.18);

    osc.connect(env);
    env.connect(this.musicGain);
    osc.start(startTime);
    osc.stop(startTime + 0.2);
  }

  private playSoftBrush(startTime: number): void {
    if (!this.ctx || !this.musicGain) return;
    const buffer = this.getOrCreateNoiseBuffer();
    if (!buffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 4200;
    filter.Q.value = 1.4;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.05, startTime);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045);

    noise.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);
    const offset = Math.random() * Math.max(0.01, buffer.duration - 0.06);
    noise.start(startTime, offset, 0.045);
  }

  public playSmash(material: PropMaterial, tier: number): void {
    const nowMs = this.canPlaySfx(55, this.lastSmashMs);
    if (nowMs === null || !this.ctx || !this.sfxGain) return;
    if (!this.trackVoice(0.28)) return;
    this.lastSmashMs = nowMs;

    const now = this.ctx.currentTime;
    const pitchVar = 0.92 + Math.random() * 0.16;

    switch (material) {
      case 'ceramic':
      case 'glass': {
        const baseFreqs = material === 'glass' ? [1850, 2420, 3180] : [1320, 1780, 2340];
        baseFreqs.forEach((f, idx) => {
          const osc = this.ctx!.createOscillator();
          const env = this.ctx!.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f * pitchVar * (0.95 + Math.random() * 0.1), now + idx * 0.022);
          env.gain.setValueAtTime(0.14, now + idx * 0.022);
          env.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.022 + 0.22);
          osc.connect(env);
          env.connect(this.sfxGain!);
          osc.start(now + idx * 0.022);
          osc.stop(now + idx * 0.022 + 0.24);
        });
        this.playNoiseBurst(now, 0.12, 3200, 'highpass', 0.18);
        break;
      }
      case 'plastic': {
        for (let i = 0; i < 3; i++) {
          const t = now + i * 0.028;
          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime((480 + i * 140) * pitchVar, t);
          osc.frequency.exponentialRampToValueAtTime(180, t + 0.05);
          env.gain.setValueAtTime(0.08, t);
          env.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
          osc.connect(env);
          env.connect(this.sfxGain);
          osc.start(t);
          osc.stop(t + 0.07);
        }
        this.playNoiseBurst(now, 0.08, 1900, 'bandpass', 0.16);
        break;
      }
      case 'paper': {
        this.playNoiseBurst(now, 0.18, 2200, 'bandpass', 0.22);
        this.playNoiseBurst(now + 0.05, 0.14, 3400, 'highpass', 0.14);
        break;
      }
      case 'plant': {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340 * pitchVar, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);
        env.gain.setValueAtTime(0.22, now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.13);
        this.playNoiseBurst(now + 0.02, 0.14, 1800, 'bandpass', 0.16);
        break;
      }
      case 'wood': {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime((240 - Math.min(8, tier) * 16) * pitchVar, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.16);
        env.gain.setValueAtTime(0.3, now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.2);
        this.playNoiseBurst(now, 0.14, 1100, 'bandpass', 0.24);
        break;
      }
      case 'metal': {
        const freqs = [150, 295, 440];
        freqs.forEach((f, idx) => {
          const osc = this.ctx!.createOscillator();
          const env = this.ctx!.createGain();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(f * pitchVar, now);
          osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.28);
          env.gain.setValueAtTime(idx === 0 ? 0.28 : 0.1, now);
          env.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
          osc.connect(env);
          env.connect(this.sfxGain!);
          osc.start(now);
          osc.stop(now + 0.32);
        });
        this.playNoiseBurst(now, 0.16, 900, 'bandpass', 0.2);
        break;
      }
    }
  }

  private playNoiseBurst(
    startTime: number,
    duration: number,
    freq: number,
    filterType: BiquadFilterType,
    amp: number,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const buffer = this.getOrCreateNoiseBuffer();
    if (!buffer) return;
    const clampedDur = Math.min(duration, buffer.duration - 0.01);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(amp, startTime);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + clampedDur);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    const offset = Math.random() * Math.max(0.01, buffer.duration - clampedDur - 0.01);
    src.start(startTime, offset, clampedDur);
  }

  public playLockedThud(): void {
    const nowMs = this.canPlaySfx(120, this.lastLockedMs);
    if (nowMs === null || !this.ctx || !this.sfxGain) return;
    if (!this.trackVoice(0.14)) return;
    this.lastLockedMs = nowMs;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.11);
    env.gain.setValueAtTime(0.14, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playDashSwoosh(): void {
    const nowMs = this.canPlaySfx(90, this.lastDashMs);
    if (nowMs === null || !this.ctx || !this.sfxGain) return;
    if (!this.trackVoice(0.16)) return;
    this.lastDashMs = nowMs;
    const now = this.ctx.currentTime;
    this.playNoiseBurst(now, 0.14, 1400, 'bandpass', 0.11);
  }

  public playWeaponAttack(weaponId: WeaponId): void {
    const nowMs = this.canPlaySfx(100, this.lastWeaponMs);
    if (nowMs === null || !this.ctx || !this.sfxGain) return;
    if (!this.trackVoice(0.32)) return;
    this.lastWeaponMs = nowMs;
    const now = this.ctx.currentTime;

    switch (weaponId) {
      case 'hammer':
      case 'crowbar': {
        this.playNoiseBurst(now, 0.12, 1650, 'bandpass', 0.14);
        break;
      }
      case 'sledgehammer':
      case 'double_axe': {
        this.playNoiseBurst(now, 0.18, 820, 'bandpass', 0.19);
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.18);
        env.gain.setValueAtTime(0.18, now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.22);
        break;
      }
      case 'chainsaw':
      case 'circular_saw':
      case 'drill': {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();
        osc.type = 'sawtooth';
        const baseF = weaponId === 'circular_saw' ? 220 : weaponId === 'drill' ? 92 : 132;
        osc.frequency.setValueAtTime(baseF, now);
        osc.frequency.linearRampToValueAtTime(baseF * 1.65, now + 0.12);
        osc.frequency.linearRampToValueAtTime(baseF * 1.1, now + 0.28);
        filter.type = 'bandpass';
        filter.frequency.value = weaponId === 'circular_saw' ? 1900 : 950;
        filter.Q.value = 1.6;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.15, now + 0.03);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.29);
        osc.connect(filter);
        filter.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.31);
        break;
      }
      case 'jackhammer': {
        for (let i = 0; i < 3; i++) {
          const t = now + i * 0.065;
          this.playNoiseBurst(t, 0.05, 920, 'bandpass', 0.2);
          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(115, t);
          osc.frequency.exponentialRampToValueAtTime(55, t + 0.055);
          env.gain.setValueAtTime(0.12, t);
          env.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
          osc.connect(env);
          env.connect(this.sfxGain);
          osc.start(t);
          osc.stop(t + 0.065);
        }
        break;
      }
      case 'flamethrower': {
        this.playNoiseBurst(now, 0.32, 680, 'bandpass', 0.24);
        this.playNoiseBurst(now + 0.04, 0.26, 2200, 'highpass', 0.12);
        break;
      }
      case 'rocket_launcher': {
        this.playNoiseBurst(now, 0.28, 420, 'lowpass', 0.28);
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(170, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
        env.gain.setValueAtTime(0.28, now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.32);
        break;
      }
      case 'laser_sword': {
        const osc = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc2.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.11);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.25);
        osc2.frequency.setValueAtTime(640, now);
        osc2.frequency.exponentialRampToValueAtTime(980, now + 0.12);
        env.gain.setValueAtTime(0.12, now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
        osc.connect(env);
        osc2.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc2.start(now);
        osc.stop(now + 0.28);
        osc2.stop(now + 0.28);
        break;
      }
      case 'seismic_maul':
      case 'gravity_maul': {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(weaponId === 'gravity_maul' ? 155 : 130, now);
        osc.frequency.exponentialRampToValueAtTime(28, now + 0.38);
        env.gain.setValueAtTime(0.32, now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.42);
        this.playNoiseBurst(now, 0.24, 900, 'bandpass', 0.22);
        break;
      }
      case 'sonic_hammer': {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.28);
        env.gain.setValueAtTime(0.24, now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.32);
        this.playNoiseBurst(now, 0.14, 1800, 'bandpass', 0.16);
        break;
      }
      case 'hydraulic_ram': {
        this.playNoiseBurst(now, 0.14, 1100, 'bandpass', 0.22);
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(125, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
        env.gain.setValueAtTime(0.2, now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.26);
        break;
      }
      case 'vibro_katana': {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(780, now);
        osc.frequency.exponentialRampToValueAtTime(1480, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.22);
        env.gain.setValueAtTime(0.18, now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.26);
        break;
      }
      case 'plasma_cannon':
      case 'orbital_laser': {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(weaponId === 'orbital_laser' ? 920 : 480, now);
        osc.frequency.exponentialRampToValueAtTime(90, now + 0.32);
        env.gain.setValueAtTime(0.2, now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.36);
        this.playNoiseBurst(now, 0.24, 1400, 'highpass', 0.14);
        break;
      }
      case 'cryo_disruptor': {
        this.playNoiseBurst(now, 0.3, 2800, 'highpass', 0.18);
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1320, now);
        osc.frequency.exponentialRampToValueAtTime(540, now + 0.26);
        env.gain.setValueAtTime(0.14, now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      }
      case 'emp_pulverizer': {
        for (let i = 0; i < 2; i++) {
          const t = now + i * 0.08;
          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(520 - i * 110, t);
          osc.frequency.exponentialRampToValueAtTime(140, t + 0.12);
          env.gain.setValueAtTime(0.16, t);
          env.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
          osc.connect(env);
          env.connect(this.sfxGain);
          osc.start(t);
          osc.stop(t + 0.15);
        }
        this.playNoiseBurst(now, 0.22, 1600, 'bandpass', 0.18);
        break;
      }
    }
  }

  public playLevelUp(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.isContextPlayable()) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.18, t);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playZoneUnlock(): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.isContextPlayable()) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.16, t);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playNpcFanfare(tier: number): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.isContextPlayable()) return;
    const now = this.ctx.currentTime;
    const shift =
      tier >= 30
        ? 1.335
        : tier >= 20
          ? 1.26
          : tier >= 12
            ? 1.189
            : tier >= 7
              ? 1.122
              : tier >= 4
                ? 1.059
                : 1.0;

    const sequence: { freq: number; delay: number; dur: number; amp: number; chord?: number[] }[] = [
      { freq: 392.0 * shift, delay: 0.0, dur: 0.085, amp: 0.2 },
      { freq: 523.25 * shift, delay: 0.095, dur: 0.085, amp: 0.21 },
      { freq: 659.25 * shift, delay: 0.19, dur: 0.085, amp: 0.22 },
      { freq: 783.99 * shift, delay: 0.285, dur: 0.105, amp: 0.24 },
      {
        freq: 1046.5 * shift,
        delay: 0.41,
        dur: 0.56,
        amp: 0.22,
        chord: [659.25 * shift, 783.99 * shift],
      },
    ];

    for (const step of sequence) {
      const start = now + step.delay;
      const allFreqs = [step.freq, ...(step.chord ?? [])];
      allFreqs.forEach((f, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, start);
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(f * 1.004, start);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(idx === 0 ? 2900 : 2200, start);
        filter.frequency.exponentialRampToValueAtTime(1400, start + step.dur);

        const amp = idx === 0 ? step.amp : step.amp * 0.52;
        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(amp, start + 0.015);
        env.gain.setValueAtTime(amp * 0.88, start + step.dur * 0.65);
        env.gain.exponentialRampToValueAtTime(0.0001, start + step.dur);

        osc.connect(filter);
        overtone.connect(filter);
        filter.connect(env);
        env.connect(this.sfxGain);

        osc.start(start);
        overtone.start(start);
        osc.stop(start + step.dur + 0.04);
        overtone.stop(start + step.dur + 0.04);
      });
    }
  }

  public playWallHit(isHedge = false): void {
    const nowMs = this.canPlaySfx(75, this.lastWallHitMs);
    if (nowMs === null || !this.ctx || !this.sfxGain) return;
    if (!this.trackVoice(0.18)) return;
    this.lastWallHitMs = nowMs;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isHedge ? 190 : 125, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    env.gain.setValueAtTime(0.24, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
    this.playNoiseBurst(now, 0.11, isHedge ? 1600 : 650, 'bandpass', 0.18);
  }

  public playWallBreak(isHedge = false): void {
    if (!this.ctx || !this.sfxGain || this.sfxMuted || !this.isContextPlayable()) return;
    const now = this.ctx.currentTime;
    const freqs = isHedge ? [220, 310] : [98, 165, 240];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.48, now + 0.34);
      env.gain.setValueAtTime(idx === 0 ? 0.32 : 0.14, now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.38);
    });
    this.playNoiseBurst(now, 0.28, isHedge ? 1800 : 780, 'bandpass', 0.28);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.noiseBuffer = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
