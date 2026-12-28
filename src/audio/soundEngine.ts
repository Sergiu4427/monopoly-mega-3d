import { STORAGE_KEYS } from '../services/storage';

export interface AudioPreferences {
  musicEnabled: boolean;
  musicVolume: number;
  sfxEnabled: boolean;
  sfxVolume: number;
  mutedAll: boolean;
}

export type SfxName =
  | 'dice_roll'
  | 'pawn_hop'
  | 'cash_in'
  | 'cash_out'
  | 'buy_property'
  | 'build_upgrade'
  | 'card_flip'
  | 'bus_ticket'
  | 'jail'
  | 'auction_bid'
  | 'auction_tick'
  | 'auction_win'
  | 'trade_offer'
  | 'trade_done'
  | 'victory'
  | 'ui_tap';

export interface SfxOptions {
  stepIndex?: number;
  expiredOthers?: boolean;
}

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const DEFAULT_AUDIO_PREFS: AudioPreferences = {
  musicEnabled: true,
  musicVolume: 0.25,
  sfxEnabled: true,
  sfxVolume: 0.7,
  mutedAll: false,
};

type AudioContextCtor = new () => AudioContext;

function clampVolume(value: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function getDefaultStorage(): StorageAdapter | null {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function normalizePrefs(raw: Partial<AudioPreferences> | null | undefined): AudioPreferences {
  return {
    musicEnabled:
      typeof raw?.musicEnabled === 'boolean' ? raw.musicEnabled : DEFAULT_AUDIO_PREFS.musicEnabled,
    musicVolume: clampVolume(raw?.musicVolume ?? NaN, DEFAULT_AUDIO_PREFS.musicVolume),
    sfxEnabled:
      typeof raw?.sfxEnabled === 'boolean' ? raw.sfxEnabled : DEFAULT_AUDIO_PREFS.sfxEnabled,
    sfxVolume: clampVolume(raw?.sfxVolume ?? NaN, DEFAULT_AUDIO_PREFS.sfxVolume),
    mutedAll: typeof raw?.mutedAll === 'boolean' ? raw.mutedAll : DEFAULT_AUDIO_PREFS.mutedAll,
  };
}

// Warm board-game lounge chord progression (~76 BPM): Fmaj7 → Dm9 → Gm9 → C13
const LOUNGE_BAR_DURATION = (60 / 76) * 4; // ~3.16s per bar
const LOUNGE_CHORDS: Array<{ bass: number; notes: number[]; sparkle: number[] }> = [
  { bass: 87.31, notes: [174.61, 220.0, 261.63, 329.63], sparkle: [523.25, 659.25] }, // Fmaj7
  { bass: 73.42, notes: [146.83, 174.61, 220.0, 261.63, 329.63], sparkle: [440.0, 523.25] }, // Dm9
  { bass: 98.0, notes: [196.0, 233.08, 293.66, 349.23, 440.0], sparkle: [587.33, 698.46] }, // Gm9
  { bass: 65.41, notes: [130.81, 233.08, 293.66, 329.63, 440.0], sparkle: [523.25, 587.33] }, // C13
];

export class SoundEngine {
  private readonly storage: StorageAdapter | null;
  private prefs: AudioPreferences;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private unlocked = false;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private barIndex = 0;
  private nextBarTime = 0;
  private listeners = new Set<() => void>();
  private globalListenersAttached = false;
  private visibilityListenerAttached = false;
  private isDisposed = false;

  private readonly onFirstGesture = () => {
    void this.unlock();
  };

  private readonly onVisibilityChange = () => {
    if (this.isDisposed) return;
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      this.stopMusicLoop(0.25);
    } else if (this.unlocked && this.prefs.musicEnabled && !this.prefs.mutedAll) {
      this.startMusicLoop(0.6);
    }
  };

  constructor(storage?: StorageAdapter | null) {
    this.storage = storage === undefined ? getDefaultStorage() : storage;
    this.prefs = this.loadPrefs();
    this.attachBrowserListeners();
  }

  private loadPrefs(): AudioPreferences {
    if (!this.storage) return { ...DEFAULT_AUDIO_PREFS };
    try {
      const raw = this.storage.getItem(STORAGE_KEYS.audioPrefs);
      if (!raw) return { ...DEFAULT_AUDIO_PREFS };
      return normalizePrefs(JSON.parse(raw) as Partial<AudioPreferences>);
    } catch {
      return { ...DEFAULT_AUDIO_PREFS };
    }
  }

  private savePrefs(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEYS.audioPrefs, JSON.stringify(this.prefs));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }

  private emitChange(): void {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch {
        // Keep other listeners healthy
      }
    });
  }

  private attachBrowserListeners(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!this.globalListenersAttached) {
      this.globalListenersAttached = true;
      window.addEventListener('pointerdown', this.onFirstGesture, { passive: true, capture: true });
      window.addEventListener('keydown', this.onFirstGesture, { passive: true, capture: true });
    }
    if (!this.visibilityListenerAttached) {
      this.visibilityListenerAttached = true;
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  private detachGestureListeners(): void {
    if (typeof window === 'undefined' || !this.globalListenersAttached) return;
    this.globalListenersAttached = false;
    window.removeEventListener('pointerdown', this.onFirstGesture, { capture: true });
    window.removeEventListener('keydown', this.onFirstGesture, { capture: true });
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getPrefs(): AudioPreferences {
    return { ...this.prefs };
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public needsUnlock(): boolean {
    if (this.isDisposed) return false;
    if (!getAudioContextCtor()) return false;
    if (this.prefs.mutedAll || (!this.prefs.musicEnabled && !this.prefs.sfxEnabled)) return false;
    return !this.unlocked;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.prefs = { ...this.prefs, musicEnabled: Boolean(enabled) };
    this.savePrefs();
    this.applyGainTargets(0.35);
    if (this.unlocked && this.prefs.musicEnabled && !this.prefs.mutedAll && !this.isHidden()) {
      this.startMusicLoop(0.5);
    } else {
      this.stopMusicLoop(0.3);
    }
    this.emitChange();
  }

  public setMusicVolume(volume: number): void {
    this.prefs = {
      ...this.prefs,
      musicVolume: clampVolume(volume, this.prefs.musicVolume),
    };
    this.savePrefs();
    this.applyGainTargets(0.08);
    this.emitChange();
  }

  public setSfxEnabled(enabled: boolean): void {
    this.prefs = { ...this.prefs, sfxEnabled: Boolean(enabled) };
    this.savePrefs();
    this.applyGainTargets(0.08);
    this.emitChange();
  }

  public setSfxVolume(volume: number): void {
    this.prefs = {
      ...this.prefs,
      sfxVolume: clampVolume(volume, this.prefs.sfxVolume),
    };
    this.savePrefs();
    this.applyGainTargets(0.08);
    this.emitChange();
  }

  public setMutedAll(muted: boolean): void {
    this.prefs = { ...this.prefs, mutedAll: Boolean(muted) };
    this.savePrefs();
    this.applyGainTargets(0.18);
    if (this.prefs.mutedAll) {
      this.stopMusicLoop(0.25);
    } else if (this.unlocked && this.prefs.musicEnabled && !this.isHidden()) {
      this.startMusicLoop(0.5);
    }
    this.emitChange();
  }

  public toggleMuteAll(): void {
    this.setMutedAll(!this.prefs.mutedAll);
  }

  private isHidden(): boolean {
    return typeof document !== 'undefined' && Boolean(document.hidden);
  }

  private ensureContext(): AudioContext | null {
    if (this.isDisposed) return null;
    if (this.ctx) return this.ctx;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;

    try {
      const ctx = new Ctor();
      const masterGain = ctx.createGain();
      const musicGain = ctx.createGain();
      const sfxGain = ctx.createGain();

      musicGain.gain.value = 0.0001;
      sfxGain.gain.value = this.prefs.mutedAll || !this.prefs.sfxEnabled ? 0.0001 : this.prefs.sfxVolume;
      masterGain.gain.value = this.prefs.mutedAll ? 0.0001 : 1;

      musicGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.musicGain = musicGain;
      this.sfxGain = sfxGain;
      this.noiseBuffer = this.createNoiseBuffer(ctx);
      return ctx;
    } catch {
      return null;
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.4));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private applyGainTargets(fadeSec: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = ctx.currentTime;
    const tc = Math.max(0.02, fadeSec / 3);
    const masterTarget = this.prefs.mutedAll ? 0.0001 : 1;
    const sfxTarget = this.prefs.sfxEnabled && !this.prefs.mutedAll ? this.prefs.sfxVolume : 0.0001;
    const musicTarget =
      this.prefs.musicEnabled && !this.prefs.mutedAll && !this.isHidden()
        ? Math.max(0.0001, this.prefs.musicVolume * 0.42)
        : 0.0001;

    try {
      this.masterGain.gain.setTargetAtTime(masterTarget, now, tc);
      this.sfxGain.gain.setTargetAtTime(sfxTarget, now, tc);
      this.musicGain.gain.setTargetAtTime(musicTarget, now, tc);
    } catch {
      // Ignore scheduling errors on closing contexts
    }
  }

  public async unlock(): Promise<boolean> {
    if (this.isDisposed) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      // iOS Safari 1-sample silent buffer unlock
      const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);

      const running = ctx.state === 'running';
      if (running && !this.unlocked) {
        this.unlocked = true;
        this.detachGestureListeners();
        this.applyGainTargets(0.2);
        if (this.prefs.musicEnabled && !this.prefs.mutedAll && !this.isHidden()) {
          this.startMusicLoop(0.9);
        }
        this.emitChange();
      }
      return running;
    } catch {
      return false;
    }
  }

  private startMusicLoop(fadeSec = 0.8): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || this.isDisposed) return;
    if (this.musicTimer) {
      this.applyGainTargets(fadeSec);
      return;
    }

    this.nextBarTime = ctx.currentTime + 0.08;
    const target = Math.max(0.0001, this.prefs.musicVolume * 0.42);
    try {
      this.musicGain.gain.cancelScheduledValues(ctx.currentTime);
      this.musicGain.gain.setValueAtTime(Math.max(0.0001, this.musicGain.gain.value), ctx.currentTime);
      this.musicGain.gain.linearRampToValueAtTime(target, ctx.currentTime + fadeSec);
    } catch {
      // Safe fallback
    }

    const scheduleAhead = () => {
      if (!this.ctx || !this.musicGain || this.isHidden() || !this.prefs.musicEnabled || this.prefs.mutedAll) {
        return;
      }
      while (this.nextBarTime < this.ctx.currentTime + 0.65) {
        const chord = LOUNGE_CHORDS[this.barIndex % LOUNGE_CHORDS.length];
        this.scheduleLoungeBar(this.ctx, this.musicGain, chord, this.nextBarTime);
        this.barIndex = (this.barIndex + 1) % LOUNGE_CHORDS.length;
        this.nextBarTime += LOUNGE_BAR_DURATION;
      }
    };

    scheduleAhead();
    this.musicTimer = setInterval(scheduleAhead, 220);
  }

  private stopMusicLoop(fadeSec = 0.3): void {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (!this.ctx || !this.musicGain) return;
    try {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.0001, now, Math.max(0.04, fadeSec / 3));
    } catch {
      // Safe fallback
    }
  }

  private scheduleLoungeBar(
    ctx: AudioContext,
    dest: AudioNode,
    chord: { bass: number; notes: number[]; sparkle: number[] },
    startTime: number,
  ): void {
    // Soft Rhodes-like chord pad
    const chordFilter = ctx.createBiquadFilter();
    chordFilter.type = 'lowpass';
    chordFilter.frequency.setValueAtTime(1320, startTime);
    chordFilter.Q.value = 0.6;
    chordFilter.connect(dest);

    const perVoiceGain = 0.14 / Math.max(1, chord.notes.length);
    chord.notes.forEach((freq, idx) => {
      const t0 = startTime + idx * 0.045;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t0);

      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(perVoiceGain, t0 + 0.09);
      env.gain.exponentialRampToValueAtTime(perVoiceGain * 0.55, t0 + LOUNGE_BAR_DURATION * 0.55);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + LOUNGE_BAR_DURATION + 0.25);

      osc.connect(env);
      env.connect(chordFilter);
      osc.start(t0);
      osc.stop(t0 + LOUNGE_BAR_DURATION + 0.3);
    });

    // Warm rounded bass note
    const bassFilter = ctx.createBiquadFilter();
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(280, startTime);
    bassFilter.connect(dest);

    const bassOsc = ctx.createOscillator();
    const bassEnv = ctx.createGain();
    bassOsc.type = 'triangle';
    bassOsc.frequency.setValueAtTime(chord.bass, startTime);
    bassEnv.gain.setValueAtTime(0.0001, startTime);
    bassEnv.gain.linearRampToValueAtTime(0.18, startTime + 0.07);
    bassEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + LOUNGE_BAR_DURATION * 0.92);
    bassOsc.connect(bassEnv);
    bassEnv.connect(bassFilter);
    bassOsc.start(startTime);
    bassOsc.stop(startTime + LOUNGE_BAR_DURATION);

    // Occasional delicate melodic chime inside bar
    chord.sparkle.forEach((freq, idx) => {
      const t = startTime + (idx === 0 ? 1.15 : 2.35);
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.04, t + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      osc.connect(env);
      env.connect(chordFilter);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  private playTone(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    startOffset: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sine',
    endFreq?: number,
  ): void {
    const t0 = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
    }
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, volume), t0 + Math.min(0.014, duration * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(env);
    env.connect(dest);
    osc.start(t0);
    osc.stop(t0 + duration + 0.04);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    dest: AudioNode,
    startOffset: number,
    duration: number,
    filterFreq: number,
    q: number,
    volume: number,
    filterType: BiquadFilterType = 'bandpass',
  ): void {
    if (!this.noiseBuffer) return;
    const t0 = ctx.currentTime + startOffset;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.Q.value = q;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(volume, t0 + Math.min(0.01, duration * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(dest);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  public playSfx(name: SfxName, options?: SfxOptions): void {
    if (this.isDisposed || this.prefs.mutedAll || !this.prefs.sfxEnabled) return;
    if (!this.unlocked) return;
    const ctx = this.ctx;
    const dest = this.sfxGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    try {
      switch (name) {
        case 'dice_roll': {
          [0, 0.09, 0.19, 0.31].forEach((offset, i) => {
            this.playNoiseBurst(ctx, dest, offset, 0.065, 920 + i * 240, 2.2, 0.24 - i * 0.03);
          });
          this.playTone(ctx, dest, 165, 0.42, 0.11, 0.24, 'triangle', 74);
          this.playNoiseBurst(ctx, dest, 0.42, 0.055, 620, 1.8, 0.16);
          break;
        }
        case 'pawn_hop': {
          const step = Math.max(0, Math.min(12, options?.stepIndex ?? 0));
          const pitch = 290 * Math.pow(1.035, step);
          this.playTone(ctx, dest, pitch, 0, 0.075, 0.2, 'triangle', pitch * 0.78);
          this.playNoiseBurst(ctx, dest, 0, 0.024, 1500, 3.0, 0.06);
          break;
        }
        case 'cash_in': {
          this.playTone(ctx, dest, 1318.51, 0, 0.16, 0.18, 'sine');
          this.playTone(ctx, dest, 1975.53, 0.08, 0.26, 0.16, 'sine');
          break;
        }
        case 'cash_out': {
          this.playTone(ctx, dest, 196.0, 0, 0.15, 0.2, 'triangle', 146.83);
          this.playTone(ctx, dest, 146.83, 0.09, 0.18, 0.16, 'sine', 123.47);
          break;
        }
        case 'buy_property': {
          [523.25, 659.25, 783.99].forEach((freq, i) => {
            this.playTone(ctx, dest, freq, i * 0.065, 0.28, 0.17, 'triangle');
          });
          break;
        }
        case 'build_upgrade': {
          [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
            this.playTone(ctx, dest, freq, i * 0.06, 0.3, 0.16, 'triangle');
          });
          break;
        }
        case 'card_flip': {
          this.playNoiseBurst(ctx, dest, 0, 0.14, 1850, 1.3, 0.22);
          this.playTone(ctx, dest, 480, 0.04, 0.08, 0.07, 'sine', 760);
          break;
        }
        case 'bus_ticket': {
          if (options?.expiredOthers) {
            this.playTone(ctx, dest, 540, 0, 0.14, 0.19, 'sawtooth', 390);
            this.playTone(ctx, dest, 370, 0.16, 0.24, 0.2, 'triangle', 220);
          } else {
            this.playTone(ctx, dest, 440, 0, 0.11, 0.14, 'triangle');
            this.playTone(ctx, dest, 554.37, 0.12, 0.18, 0.14, 'triangle');
          }
          break;
        }
        case 'jail': {
          this.playTone(ctx, dest, 310, 0, 0.28, 0.16, 'square', 190);
          this.playTone(ctx, dest, 467, 0.01, 0.25, 0.12, 'sawtooth', 295);
          this.playNoiseBurst(ctx, dest, 0, 0.16, 2600, 3.6, 0.2, 'highpass');
          break;
        }
        case 'auction_bid': {
          this.playTone(ctx, dest, 760, 0, 0.09, 0.14, 'sine', 960);
          break;
        }
        case 'auction_tick': {
          this.playNoiseBurst(ctx, dest, 0, 0.032, 2200, 4.5, 0.14);
          this.playTone(ctx, dest, 880, 0, 0.035, 0.09, 'triangle');
          break;
        }
        case 'auction_win': {
          // Gavel strike + warm gong
          this.playTone(ctx, dest, 185, 0, 0.12, 0.28, 'triangle', 85);
          this.playNoiseBurst(ctx, dest, 0, 0.07, 980, 2.0, 0.22);
          this.playTone(ctx, dest, 523.25, 0.09, 0.55, 0.18, 'sine');
          this.playTone(ctx, dest, 783.99, 0.11, 0.5, 0.13, 'triangle');
          break;
        }
        case 'trade_offer': {
          this.playTone(ctx, dest, 587.33, 0, 0.14, 0.14, 'sine');
          this.playTone(ctx, dest, 880, 0.1, 0.2, 0.12, 'sine');
          break;
        }
        case 'trade_done': {
          [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
            this.playTone(ctx, dest, freq, i * 0.055, 0.28, 0.15, 'triangle');
          });
          break;
        }
        case 'victory': {
          [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((freq, i) => {
            this.playTone(ctx, dest, freq, i * 0.095, i === 4 ? 0.85 : 0.34, 0.18, 'triangle');
          });
          this.playTone(ctx, dest, 523.25, 0.38, 0.85, 0.12, 'sine');
          break;
        }
        case 'ui_tap': {
          this.playTone(ctx, dest, 720, 0, 0.022, 0.05, 'sine', 520);
          break;
        }
      }
    } catch {
      // Never allow audio synthesis errors to interrupt gameplay
    }
  }

  public dispose(): void {
    this.isDisposed = true;
    this.stopMusicLoop(0.05);
    this.detachGestureListeners();
    if (typeof document !== 'undefined' && this.visibilityListenerAttached) {
      this.visibilityListenerAttached = false;
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    this.listeners.clear();
    if (this.ctx) {
      const toClose = this.ctx;
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.noiseBuffer = null;
      void toClose.close?.().catch(() => {});
    }
  }
}

export function createSoundEngine(storage?: StorageAdapter | null): SoundEngine {
  return new SoundEngine(storage);
}

export const soundEngine = new SoundEngine();
