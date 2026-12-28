import { STORAGE_KEYS } from '../services/storage';

export type MusicTrackId = 'bossa' | 'jazz' | 'lofi' | 'classic';

export interface MusicTrackMeta {
  id: MusicTrackId;
  label: string;
  shortLabel: string;
  bpm: number;
}

export const MUSIC_TRACKS: readonly MusicTrackMeta[] = [
  { id: 'bossa', label: 'Cafe Bossa Nova', shortLabel: 'Bossa', bpm: 108 },
  { id: 'jazz', label: 'Monopoly Lounge Jazz', shortLabel: 'Jazz', bpm: 92 },
  { id: 'lofi', label: 'Chill Lo-Fi', shortLabel: 'Lo-Fi', bpm: 78 },
  { id: 'classic', label: 'Board Game Clasic', shortLabel: 'Clasic', bpm: 112 },
] as const;

export interface AudioPreferences {
  musicEnabled: boolean;
  musicVolume: number;
  musicTrack: MusicTrackId;
  sfxEnabled: boolean;
  sfxVolume: number;
  mutedAll: boolean;
}

export type SfxName =
  | 'dice_roll'
  | 'pawn_hop'
  | 'pawn_swoosh'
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
  musicTrack: 'bossa',
  sfxEnabled: true,
  sfxVolume: 0.7,
  mutedAll: false,
};

type AudioContextCtor = new () => AudioContext;

function clampVolume(value: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function normalizeTrack(value: unknown): MusicTrackId {
  if (value === 'bossa' || value === 'jazz' || value === 'lofi' || value === 'classic') {
    return value;
  }
  return DEFAULT_AUDIO_PREFS.musicTrack;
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
    musicTrack: normalizeTrack(raw?.musicTrack),
    sfxEnabled:
      typeof raw?.sfxEnabled === 'boolean' ? raw.sfxEnabled : DEFAULT_AUDIO_PREFS.sfxEnabled,
    sfxVolume: clampVolume(raw?.sfxVolume ?? NaN, DEFAULT_AUDIO_PREFS.sfxVolume),
    mutedAll: typeof raw?.mutedAll === 'boolean' ? raw.mutedAll : DEFAULT_AUDIO_PREFS.mutedAll,
  };
}

interface BarChord {
  bass: readonly number[];
  voicing: readonly number[];
  melody: ReadonlyArray<{ beat: number; freq: number; dur: number }>;
}

// 8-bar Cafe Bossa Nova (~108 BPM): Fmaj7 → G6 → Em7 → A7b13 → Dm9 → G13 → Cmaj9 → C6/9
const BOSSA_BARS: readonly BarChord[] = [
  {
    bass: [130.81, 196.0],
    voicing: [261.63, 329.63, 392.0, 493.88],
    melody: [
      { beat: 0.5, freq: 659.25, dur: 0.7 },
      { beat: 2.0, freq: 587.33, dur: 0.45 },
      { beat: 3.0, freq: 523.25, dur: 0.65 },
    ],
  },
  {
    bass: [146.83, 220.0],
    voicing: [293.66, 349.23, 440.0, 523.25],
    melody: [
      { beat: 0.0, freq: 587.33, dur: 0.55 },
      { beat: 1.5, freq: 698.46, dur: 0.7 },
      { beat: 3.0, freq: 659.25, dur: 0.6 },
    ],
  },
  {
    bass: [164.81, 246.94],
    voicing: [246.94, 329.63, 392.0, 493.88],
    melody: [
      { beat: 0.5, freq: 739.99, dur: 0.6 },
      { beat: 2.0, freq: 659.25, dur: 0.55 },
      { beat: 3.5, freq: 587.33, dur: 0.4 },
    ],
  },
  {
    bass: [110.0, 164.81],
    voicing: [220.0, 277.18, 329.63, 392.0],
    melody: [
      { beat: 0.0, freq: 554.37, dur: 0.75 },
      { beat: 2.0, freq: 659.25, dur: 0.75 },
    ],
  },
  {
    bass: [146.83, 220.0],
    voicing: [261.63, 329.63, 349.23, 440.0],
    melody: [
      { beat: 0.5, freq: 659.25, dur: 0.55 },
      { beat: 1.5, freq: 587.33, dur: 0.6 },
      { beat: 2.75, freq: 523.25, dur: 0.6 },
    ],
  },
  {
    bass: [98.0, 146.83],
    voicing: [246.94, 293.66, 329.63, 349.23],
    melody: [
      { beat: 0.0, freq: 523.25, dur: 0.5 },
      { beat: 1.0, freq: 587.33, dur: 0.55 },
      { beat: 2.5, freq: 493.88, dur: 0.85 },
    ],
  },
  {
    bass: [130.81, 196.0],
    voicing: [246.94, 293.66, 329.63, 392.0],
    melody: [
      { beat: 0.5, freq: 659.25, dur: 0.8 },
      { beat: 2.25, freq: 587.33, dur: 0.55 },
      { beat: 3.25, freq: 523.25, dur: 0.55 },
    ],
  },
  {
    bass: [130.81, 146.83],
    voicing: [220.0, 293.66, 329.63, 392.0],
    melody: [
      { beat: 0.0, freq: 523.25, dur: 1.1 },
      { beat: 2.5, freq: 493.88, dur: 0.85 },
    ],
  },
];

// 8-bar Monopoly Lounge Jazz (~92 BPM): ii–V–I progressions with walking bass
const JAZZ_BARS: readonly BarChord[] = [
  {
    bass: [146.83, 174.61, 196.0, 207.65],
    voicing: [261.63, 329.63, 349.23, 440.0],
    melody: [{ beat: 0.65, freq: 587.33, dur: 0.6 }, { beat: 2.5, freq: 659.25, dur: 0.5 }],
  },
  {
    bass: [98.0, 123.47, 146.83, 138.59],
    voicing: [246.94, 293.66, 329.63, 349.23],
    melody: [{ beat: 1.0, freq: 523.25, dur: 0.65 }, { beat: 3.0, freq: 493.88, dur: 0.55 }],
  },
  {
    bass: [130.81, 164.81, 196.0, 185.0],
    voicing: [246.94, 293.66, 329.63, 392.0],
    melody: [{ beat: 0.0, freq: 493.88, dur: 0.8 }, { beat: 2.0, freq: 587.33, dur: 0.65 }],
  },
  {
    bass: [110.0, 130.81, 164.81, 155.56],
    voicing: [220.0, 261.63, 329.63, 392.0],
    melody: [{ beat: 0.5, freq: 523.25, dur: 0.55 }, { beat: 2.65, freq: 440.0, dur: 0.6 }],
  },
  {
    bass: [174.61, 196.0, 220.0, 196.0],
    voicing: [261.63, 329.63, 349.23, 440.0],
    melody: [{ beat: 0.0, freq: 659.25, dur: 0.7 }, { beat: 2.25, freq: 587.33, dur: 0.55 }],
  },
  {
    bass: [164.81, 196.0, 246.94, 220.0],
    voicing: [246.94, 293.66, 329.63, 392.0],
    melody: [{ beat: 0.65, freq: 587.33, dur: 0.5 }, { beat: 2.5, freq: 493.88, dur: 0.7 }],
  },
  {
    bass: [146.83, 174.61, 196.0, 220.0],
    voicing: [261.63, 329.63, 349.23, 440.0],
    melody: [{ beat: 0.0, freq: 523.25, dur: 0.55 }, { beat: 1.65, freq: 659.25, dur: 0.7 }],
  },
  {
    bass: [98.0, 123.47, 146.83, 130.81],
    voicing: [246.94, 293.66, 329.63, 349.23],
    melody: [{ beat: 0.5, freq: 587.33, dur: 0.55 }, { beat: 2.5, freq: 523.25, dur: 0.8 }],
  },
];

// 8-bar Chill Lo-Fi (~78 BPM): soft chords + gentle arpeggio
const LOFI_BARS: readonly BarChord[] = [
  {
    bass: [110.0, 130.81],
    voicing: [220.0, 261.63, 329.63, 392.0],
    melody: [
      { beat: 0.0, freq: 523.25, dur: 0.7 },
      { beat: 1.0, freq: 659.25, dur: 0.6 },
      { beat: 2.5, freq: 587.33, dur: 0.75 },
    ],
  },
  {
    bass: [87.31, 130.81],
    voicing: [174.61, 220.0, 261.63, 329.63],
    melody: [
      { beat: 0.5, freq: 523.25, dur: 0.7 },
      { beat: 2.0, freq: 440.0, dur: 0.8 },
    ],
  },
  {
    bass: [130.81, 164.81],
    voicing: [246.94, 293.66, 329.63, 392.0],
    melody: [
      { beat: 0.0, freq: 587.33, dur: 0.6 },
      { beat: 1.5, freq: 659.25, dur: 0.7 },
      { beat: 3.0, freq: 783.99, dur: 0.55 },
    ],
  },
  {
    bass: [98.0, 146.83],
    voicing: [196.0, 246.94, 293.66, 349.23],
    melody: [
      { beat: 0.5, freq: 659.25, dur: 0.65 },
      { beat: 2.0, freq: 587.33, dur: 0.85 },
    ],
  },
  {
    bass: [110.0, 146.83],
    voicing: [220.0, 261.63, 329.63, 392.0],
    melody: [
      { beat: 0.0, freq: 440.0, dur: 0.7 },
      { beat: 1.25, freq: 523.25, dur: 0.65 },
      { beat: 2.5, freq: 659.25, dur: 0.75 },
    ],
  },
  {
    bass: [87.31, 110.0],
    voicing: [174.61, 220.0, 261.63, 329.63],
    melody: [
      { beat: 0.0, freq: 523.25, dur: 0.6 },
      { beat: 2.0, freq: 493.88, dur: 0.9 },
    ],
  },
  {
    bass: [146.83, 174.61],
    voicing: [220.0, 261.63, 293.66, 349.23],
    melody: [
      { beat: 0.5, freq: 523.25, dur: 0.65 },
      { beat: 1.75, freq: 587.33, dur: 0.65 },
      { beat: 3.0, freq: 523.25, dur: 0.6 },
    ],
  },
  {
    bass: [98.0, 130.81],
    voicing: [196.0, 246.94, 293.66, 329.63],
    melody: [
      { beat: 0.5, freq: 493.88, dur: 0.75 },
      { beat: 2.5, freq: 440.0, dur: 0.85 },
    ],
  },
];

// 8-bar Board Game Clasic (~112 BPM): upbeat warm marimba / pizzicato
const CLASSIC_BARS: readonly BarChord[] = [
  {
    bass: [130.81, 196.0],
    voicing: [261.63, 329.63, 392.0],
    melody: [
      { beat: 0.0, freq: 523.25, dur: 0.25 },
      { beat: 0.5, freq: 659.25, dur: 0.25 },
      { beat: 1.0, freq: 783.99, dur: 0.35 },
      { beat: 2.0, freq: 659.25, dur: 0.3 },
      { beat: 3.0, freq: 587.33, dur: 0.3 },
    ],
  },
  {
    bass: [196.0, 146.83],
    voicing: [246.94, 293.66, 392.0],
    melody: [
      { beat: 0.0, freq: 587.33, dur: 0.28 },
      { beat: 1.0, freq: 493.88, dur: 0.28 },
      { beat: 2.0, freq: 587.33, dur: 0.32 },
      { beat: 3.0, freq: 783.99, dur: 0.35 },
    ],
  },
  {
    bass: [110.0, 164.81],
    voicing: [220.0, 261.63, 329.63],
    melody: [
      { beat: 0.0, freq: 659.25, dur: 0.25 },
      { beat: 0.5, freq: 587.33, dur: 0.25 },
      { beat: 1.0, freq: 523.25, dur: 0.35 },
      { beat: 2.5, freq: 659.25, dur: 0.35 },
    ],
  },
  {
    bass: [174.61, 130.81],
    voicing: [220.0, 261.63, 349.23],
    melody: [
      { beat: 0.0, freq: 523.25, dur: 0.3 },
      { beat: 1.0, freq: 587.33, dur: 0.3 },
      { beat: 2.0, freq: 698.46, dur: 0.4 },
      { beat: 3.0, freq: 659.25, dur: 0.3 },
    ],
  },
  {
    bass: [130.81, 196.0],
    voicing: [261.63, 329.63, 392.0],
    melody: [
      { beat: 0.0, freq: 783.99, dur: 0.25 },
      { beat: 0.5, freq: 659.25, dur: 0.25 },
      { beat: 1.0, freq: 523.25, dur: 0.35 },
      { beat: 2.0, freq: 587.33, dur: 0.25 },
      { beat: 2.5, freq: 659.25, dur: 0.35 },
    ],
  },
  {
    bass: [146.83, 174.61],
    voicing: [220.0, 293.66, 349.23],
    melody: [
      { beat: 0.0, freq: 698.46, dur: 0.3 },
      { beat: 1.0, freq: 659.25, dur: 0.25 },
      { beat: 2.0, freq: 587.33, dur: 0.35 },
      { beat: 3.0, freq: 523.25, dur: 0.3 },
    ],
  },
  {
    bass: [196.0, 146.83],
    voicing: [246.94, 293.66, 392.0],
    melody: [
      { beat: 0.0, freq: 587.33, dur: 0.25 },
      { beat: 1.0, freq: 659.25, dur: 0.25 },
      { beat: 2.0, freq: 783.99, dur: 0.4 },
      { beat: 3.0, freq: 587.33, dur: 0.3 },
    ],
  },
  {
    bass: [130.81, 196.0],
    voicing: [261.63, 329.63, 392.0],
    melody: [
      { beat: 0.0, freq: 523.25, dur: 0.4 },
      { beat: 1.5, freq: 659.25, dur: 0.3 },
      { beat: 2.5, freq: 523.25, dur: 0.6 },
    ],
  },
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
  private lastPawnHopAtMs = 0;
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
      this.startMusicLoop(0.5);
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
      this.startMusicLoop(0.45);
    } else {
      this.stopMusicLoop(0.28);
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

  public setMusicTrack(trackId: MusicTrackId): void {
    const normalized = normalizeTrack(trackId);
    if (this.prefs.musicTrack === normalized) return;
    this.prefs = { ...this.prefs, musicTrack: normalized };
    this.barIndex = 0;
    this.savePrefs();
    if (this.musicTimer) {
      this.stopMusicLoop(0.18);
      if (this.unlocked && this.prefs.musicEnabled && !this.prefs.mutedAll && !this.isHidden()) {
        this.startMusicLoop(0.35);
      }
    }
    this.emitChange();
  }

  public nextMusicTrack(): MusicTrackId {
    const idx = MUSIC_TRACKS.findIndex((t) => t.id === this.prefs.musicTrack);
    const next = MUSIC_TRACKS[(idx + 1) % MUSIC_TRACKS.length];
    this.setMusicTrack(next.id);
    return next.id;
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
      this.startMusicLoop(0.45);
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
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.45));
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
        ? Math.max(0.0001, this.prefs.musicVolume * 0.48)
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
          this.startMusicLoop(0.75);
        }
        this.emitChange();
      }
      return running;
    } catch {
      return false;
    }
  }

  private getCurrentTrackMeta(): MusicTrackMeta {
    return MUSIC_TRACKS.find((t) => t.id === this.prefs.musicTrack) ?? MUSIC_TRACKS[0];
  }

  private startMusicLoop(fadeSec = 0.65): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || this.isDisposed) return;
    if (this.musicTimer) {
      this.applyGainTargets(fadeSec);
      return;
    }

    this.nextBarTime = ctx.currentTime + 0.08;
    const target = Math.max(0.0001, this.prefs.musicVolume * 0.48);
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
      const meta = this.getCurrentTrackMeta();
      const beatSec = 60 / meta.bpm;
      const barSec = beatSec * 4;
      while (this.nextBarTime < this.ctx.currentTime + 0.45) {
        this.scheduleTrackBar(this.ctx, this.musicGain, meta.id, this.barIndex, this.nextBarTime, beatSec);
        this.barIndex = (this.barIndex + 1) % 8;
        this.nextBarTime += barSec;
      }
    };

    scheduleAhead();
    this.musicTimer = setInterval(scheduleAhead, 120);
  }

  private stopMusicLoop(fadeSec = 0.25): void {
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

  private scheduleFilteredVoice(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    startTime: number,
    duration: number,
    volume: number,
    type: OscillatorType,
    cutoffHz: number,
    attack = 0.012,
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, startTime);
    filter.Q.value = 0.7;

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, volume), startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private scheduleNoiseAt(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    duration: number,
    filterFreq: number,
    q: number,
    volume: number,
    filterType: BiquadFilterType = 'bandpass',
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.Q.value = q;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.008, duration * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(dest);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  private scheduleTrackBar(
    ctx: AudioContext,
    dest: AudioNode,
    trackId: MusicTrackId,
    barIdx: number,
    t0: number,
    beat: number,
  ): void {
    if (trackId === 'bossa') {
      const chord = BOSSA_BARS[barIdx % BOSSA_BARS.length];
      // Syncopated nylon guitar comping (clave pattern: 0, 1.5, 2.5, 3.5)
      [0, 1.5, 2.5, 3.5].forEach((b, hitIdx) => {
        const hitTime = t0 + b * beat;
        const accent = hitIdx === 0 || hitIdx === 2 ? 0.05 : 0.036;
        chord.voicing.forEach((f, i) => {
          this.scheduleFilteredVoice(
            ctx,
            dest,
            f,
            hitTime + i * 0.011,
            beat * 0.58,
            accent,
            'triangle',
            1280,
            0.009,
          );
        });
      });
      // Soft syncopated bass
      this.scheduleFilteredVoice(ctx, dest, chord.bass[0], t0, beat * 1.35, 0.16, 'sine', 260, 0.02);
      this.scheduleFilteredVoice(ctx, dest, chord.bass[1], t0 + beat * 2.0, beat * 1.35, 0.14, 'sine', 260, 0.02);
      // Very gentle shaker
      for (let i = 0; i < 8; i++) {
        this.scheduleNoiseAt(ctx, dest, t0 + i * beat * 0.5, 0.042, 4600, 1.8, i % 2 === 0 ? 0.016 : 0.01, 'highpass');
      }
      // Warm lead melody
      chord.melody.forEach((note) => {
        this.scheduleFilteredVoice(
          ctx,
          dest,
          note.freq,
          t0 + note.beat * beat,
          note.dur * beat,
          0.062,
          'sine',
          1900,
          0.015,
        );
      });
      return;
    }

    if (trackId === 'jazz') {
      const chord = JAZZ_BARS[barIdx % JAZZ_BARS.length];
      // Swung Rhodes comping (soft sine + gentle triangle harmonic)
      [0, 1.65, 3.0].forEach((b) => {
        const hitTime = t0 + b * beat;
        chord.voicing.forEach((f) => {
          this.scheduleFilteredVoice(ctx, dest, f, hitTime, beat * 1.25, 0.042, 'sine', 1100, 0.022);
          this.scheduleFilteredVoice(ctx, dest, f * 2, hitTime, beat * 0.6, 0.012, 'triangle', 1200, 0.018);
        });
      });
      // Walking upright bass
      chord.bass.forEach((f, idx) => {
        this.scheduleFilteredVoice(ctx, dest, f, t0 + idx * beat, beat * 0.85, 0.145, 'triangle', 290, 0.018);
      });
      // Subtle brushed ride tick
      [0, 1, 1.66, 2, 3, 3.66].forEach((b) => {
        this.scheduleNoiseAt(ctx, dest, t0 + b * beat, 0.038, 5200, 2.2, 0.011, 'highpass');
      });
      // Lounge melody
      chord.melody.forEach((note) => {
        this.scheduleFilteredVoice(ctx, dest, note.freq, t0 + note.beat * beat, note.dur * beat, 0.055, 'sine', 1650, 0.02);
      });
      return;
    }

    if (trackId === 'lofi') {
      const chord = LOFI_BARS[barIdx % LOFI_BARS.length];
      // Warm muffled Rhodes pad
      chord.voicing.forEach((f, i) => {
        this.scheduleFilteredVoice(ctx, dest, f, t0 + i * 0.02, beat * 3.85, 0.038, 'triangle', 840, 0.06);
      });
      // Soft bass notes
      this.scheduleFilteredVoice(ctx, dest, chord.bass[0], t0, beat * 1.9, 0.15, 'sine', 210, 0.03);
      this.scheduleFilteredVoice(ctx, dest, chord.bass[1], t0 + beat * 2.0, beat * 1.85, 0.13, 'sine', 210, 0.03);
      // Muffled kick & gentle snare
      [0, 2.5].forEach((b) => {
        const kt = t0 + b * beat;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(108, kt);
        osc.frequency.exponentialRampToValueAtTime(42, kt + 0.11);
        env.gain.setValueAtTime(0.0001, kt);
        env.gain.linearRampToValueAtTime(0.11, kt + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, kt + 0.15);
        osc.connect(env);
        env.connect(dest);
        osc.start(kt);
        osc.stop(kt + 0.18);
      });
      [1, 3].forEach((b) => {
        this.scheduleNoiseAt(ctx, dest, t0 + b * beat, 0.09, 980, 1.1, 0.032, 'lowpass');
      });
      // Slow warm arpeggio
      chord.melody.forEach((note) => {
        this.scheduleFilteredVoice(ctx, dest, note.freq, t0 + note.beat * beat, note.dur * beat, 0.048, 'sine', 1350, 0.02);
      });
      return;
    }

    // classic — Board Game Clasic (marimba / pizzicato)
    const chord = CLASSIC_BARS[barIdx % CLASSIC_BARS.length];
    // Light alternating bass pizzicato
    this.scheduleFilteredVoice(ctx, dest, chord.bass[0], t0, beat * 0.45, 0.13, 'triangle', 420, 0.008);
    this.scheduleFilteredVoice(ctx, dest, chord.bass[1], t0 + beat * 2.0, beat * 0.45, 0.12, 'triangle', 420, 0.008);
    // Crisp off-beat chord pluck
    [1, 3].forEach((b) => {
      chord.voicing.forEach((f) => {
        this.scheduleFilteredVoice(ctx, dest, f, t0 + b * beat, beat * 0.28, 0.032, 'triangle', 1600, 0.006);
      });
    });
    // Cheerful marimba melody
    chord.melody.forEach((note) => {
      this.scheduleFilteredVoice(ctx, dest, note.freq, t0 + note.beat * beat, note.dur * beat, 0.068, 'sine', 2200, 0.006);
      this.scheduleFilteredVoice(ctx, dest, note.freq * 2, t0 + note.beat * beat, note.dur * beat * 0.45, 0.015, 'sine', 2600, 0.005);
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
    cutoffHz = 2800,
  ): void {
    const t0 = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
    }
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, t0);
    filter.Q.value = 0.65;

    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, volume), t0 + Math.min(0.012, duration * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(filter);
    filter.connect(env);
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
    this.scheduleNoiseAt(ctx, dest, ctx.currentTime + startOffset, duration, filterFreq, q, volume, filterType);
  }

  public playSfx(name: SfxName, options?: SfxOptions): void {
    if (this.isDisposed || this.prefs.mutedAll || !this.prefs.sfxEnabled) return;
    if (!this.unlocked) return;

    if (name === 'pawn_hop') {
      const nowMs = Date.now();
      if (nowMs - this.lastPawnHopAtMs < 90) return;
      this.lastPawnHopAtMs = nowMs;
    }

    const ctx = this.ctx;
    const dest = this.sfxGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    try {
      switch (name) {
        case 'dice_roll': {
          // Realistic short wooden knocks + soft board settle
          [0, 0.085, 0.18, 0.29].forEach((offset, i) => {
            this.playNoiseBurst(ctx, dest, offset, 0.048, 780 + i * 190, 2.8, 0.2 - i * 0.025);
            this.playTone(ctx, dest, 220 + i * 32, offset, 0.042, 0.1, 'triangle', 125, 1100);
          });
          this.playTone(ctx, dest, 150, 0.39, 0.085, 0.18, 'triangle', 76, 680);
          this.playNoiseBurst(ctx, dest, 0.39, 0.045, 580, 2.1, 0.14);
          break;
        }
        case 'pawn_hop': {
          // Warm short woodblock / low marimba tap (60ms decay)
          const step = Math.max(0, Math.min(12, options?.stepIndex ?? 0));
          const pitch = 260 * Math.pow(1.028, step);
          this.playTone(ctx, dest, pitch, 0, 0.06, 0.17, 'sine', pitch * 0.84, 1200);
          this.playNoiseBurst(ctx, dest, 0, 0.02, 1150, 3.2, 0.055);
          break;
        }
        case 'pawn_swoosh': {
          // Smooth airy arc glide for long moves / direct jumps
          this.playNoiseBurst(ctx, dest, 0, 0.42, 620, 0.9, 0.13);
          this.playNoiseBurst(ctx, dest, 0.12, 0.38, 1280, 1.1, 0.09);
          this.playTone(ctx, dest, 260, 0, 0.44, 0.06, 'sine', 520, 1100);
          break;
        }
        case 'cash_in': {
          this.playTone(ctx, dest, 783.99, 0, 0.16, 0.14, 'sine', undefined, 2600);
          this.playTone(ctx, dest, 1046.5, 0.07, 0.28, 0.14, 'sine', undefined, 2600);
          this.playTone(ctx, dest, 1318.51, 0.13, 0.32, 0.1, 'sine', undefined, 2600);
          break;
        }
        case 'cash_out': {
          this.playTone(ctx, dest, 220.0, 0, 0.14, 0.16, 'triangle', 164.81, 900);
          this.playTone(ctx, dest, 164.81, 0.08, 0.18, 0.14, 'sine', 130.81, 700);
          break;
        }
        case 'buy_property': {
          [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
            this.playTone(ctx, dest, freq, i * 0.055, 0.3, 0.14, 'sine', undefined, 2200);
          });
          break;
        }
        case 'build_upgrade': {
          [440.0, 554.37, 659.25, 880.0].forEach((freq, i) => {
            this.playTone(ctx, dest, freq, i * 0.055, 0.32, 0.135, 'triangle', undefined, 1900);
          });
          break;
        }
        case 'card_flip': {
          this.playNoiseBurst(ctx, dest, 0, 0.13, 1650, 1.3, 0.18);
          this.playTone(ctx, dest, 460, 0.04, 0.08, 0.06, 'sine', 700, 1800);
          break;
        }
        case 'bus_ticket': {
          if (options?.expiredOthers) {
            this.playTone(ctx, dest, 466.16, 0, 0.15, 0.15, 'triangle', 349.23, 1200);
            this.playTone(ctx, dest, 349.23, 0.14, 0.28, 0.16, 'triangle', 220.0, 950);
          } else {
            this.playTone(ctx, dest, 440, 0, 0.11, 0.13, 'sine', undefined, 1800);
            this.playTone(ctx, dest, 554.37, 0.1, 0.18, 0.13, 'sine', undefined, 1800);
          }
          break;
        }
        case 'jail': {
          // Warm muffled cell gate thud + metallic ring (no harsh square wave)
          this.playTone(ctx, dest, 185, 0, 0.22, 0.2, 'triangle', 92, 600);
          this.playTone(ctx, dest, 329.63, 0.015, 0.28, 0.11, 'triangle', 220, 1250);
          this.playNoiseBurst(ctx, dest, 0, 0.12, 2200, 3.2, 0.15, 'highpass');
          break;
        }
        case 'auction_bid': {
          this.playTone(ctx, dest, 698.46, 0, 0.085, 0.12, 'sine', 880, 2200);
          break;
        }
        case 'auction_tick': {
          this.playNoiseBurst(ctx, dest, 0, 0.028, 1900, 4.2, 0.11);
          this.playTone(ctx, dest, 820, 0, 0.03, 0.07, 'sine', undefined, 2000);
          break;
        }
        case 'auction_win': {
          // Wooden gavel + warm chord
          this.playTone(ctx, dest, 175, 0, 0.12, 0.24, 'triangle', 82, 720);
          this.playNoiseBurst(ctx, dest, 0, 0.06, 920, 2.2, 0.19);
          this.playTone(ctx, dest, 523.25, 0.09, 0.55, 0.14, 'sine', undefined, 2200);
          this.playTone(ctx, dest, 659.25, 0.11, 0.52, 0.11, 'sine', undefined, 2200);
          this.playTone(ctx, dest, 783.99, 0.13, 0.5, 0.1, 'triangle', undefined, 1900);
          break;
        }
        case 'trade_offer': {
          this.playTone(ctx, dest, 587.33, 0, 0.14, 0.12, 'sine', undefined, 2200);
          this.playTone(ctx, dest, 880, 0.09, 0.2, 0.1, 'sine', undefined, 2200);
          break;
        }
        case 'trade_done': {
          [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
            this.playTone(ctx, dest, freq, i * 0.055, 0.28, 0.13, 'sine', undefined, 2200);
          });
          break;
        }
        case 'victory': {
          [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((freq, i) => {
            this.playTone(ctx, dest, freq, i * 0.095, i === 4 ? 0.85 : 0.34, 0.15, 'sine', undefined, 2600);
          });
          this.playTone(ctx, dest, 523.25, 0.38, 0.85, 0.11, 'triangle', undefined, 1500);
          break;
        }
        case 'ui_tap': {
          this.playTone(ctx, dest, 640, 0, 0.022, 0.045, 'sine', 460, 1800);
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
