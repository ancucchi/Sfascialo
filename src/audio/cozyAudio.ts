import type { PropMaterial, WeaponId } from '../game/types';

export class CozyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private stepIndex = 0;
  private musicMuted = false;
  private sfxMuted = false;
  private paused = false;
  private started = false;

  public initOnGesture(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicMuted || this.paused ? 0 : 0.22;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxMuted ? 0 : 0.7;
      this.sfxGain.connect(this.masterGain);
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    if (!this.started && this.ctx) {
      this.started = true;
      this.startLoFiLoop();
    }
  }

  public setMuted(musicMuted: boolean, sfxMuted: boolean): void {
    this.musicMuted = musicMuted;
    this.sfxMuted = sfxMuted;
    this.syncGains();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.syncGains();
  }

  private syncGains(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const targetMusic = this.musicMuted || this.paused ? 0 : 0.22;
    this.musicGain.gain.setTargetAtTime(targetMusic, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.sfxMuted ? 0 : 0.7, now, 0.05);
  }

  private startLoFiLoop(): void {
    if (this.musicTimer !== null) return;
    // Cozy lo-fi chord progression (~76 BPM, step every 395ms = eighth-note feel)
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
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const bar = Math.floor(this.stepIndex / 8) % chords.length;
      const beatInBar = this.stepIndex % 8;

      // Play warm Rhodes-like chord on beat 0 of each bar
      if (beatInBar === 0) {
        const chord = chords[bar];
        for (let i = 0; i < chord.length; i++) {
          this.playRhodesNote(chord[i], now + i * 0.025, 2.4, 0.12);
        }
        // Soft warm bass root
        this.playRhodesNote(chord[0] * 0.5, now, 2.2, 0.18);
      }

      // Gentle sparse lo-fi bell melody
      if (beatInBar === 2 || beatInBar === 5 || (beatInBar === 7 && bar % 2 === 1)) {
        const noteIdx = (bar * 2 + (beatInBar === 2 ? 0 : 1)) % melodyNotes.length;
        this.playRhodesNote(melodyNotes[noteIdx], now, 0.9, 0.065);
      }

      // Soft brushed shaker / lo-fi kick pulse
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
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.045);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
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
    noise.start(startTime);
  }

  public playSmash(material: PropMaterial, tier: number): void {
    this.initOnGesture();
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    const pitchVar = 0.92 + Math.random() * 0.16;

    switch (material) {
      case 'ceramic':
      case 'glass': {
        // ASMR crystalline tinkle + crisp crunch
        const baseFreqs = material === 'glass' ? [1850, 2420, 3180, 4100] : [1320, 1780, 2340];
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
        // Satisfying keycap/plastic ASMR clatter cascade
        for (let i = 0; i < 4; i++) {
          const t = now + i * 0.028;
          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime((480 + i * 130) * pitchVar, t);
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
        // Soft crisp paper flutter
        this.playNoiseBurst(now, 0.18, 2200, 'bandpass', 0.22);
        this.playNoiseBurst(now + 0.05, 0.14, 3400, 'highpass', 0.14);
        break;
      }
      case 'plant': {
        // Soft pot pop + leafy rustle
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
        // Warm hollow woody snap + splinter pop
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime((240 - tier * 20) * pitchVar, now);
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
        // Resonant heavy cozy bonk + metallic overtone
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
    const bufferSize = Math.max(256, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(amp, startTime);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(startTime);
  }

  public playLockedThud(): void {
    this.initOnGesture();
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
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
    this.initOnGesture();
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
    const now = this.ctx.currentTime;
    this.playNoiseBurst(now, 0.14, 1400, 'bandpass', 0.11);
  }

  public playWeaponAttack(weaponId: WeaponId): void {
    this.initOnGesture();
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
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
    this.initOnGesture();
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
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
    this.initOnGesture();
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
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
    this.initOnGesture();
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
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
                : 1.0; // Subtle pitch prestige by NPC difficulty

    // "Ta-ra-ta-ta-taaaa!" fanfare pattern: G4 - C5 - E5 - G5 - C6 (triad chord hold)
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
    this.initOnGesture();
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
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
    this.initOnGesture();
    if (!this.ctx || !this.sfxGain || this.sfxMuted) return;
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
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
