import { describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../services/storage';
import {
  DEFAULT_AUDIO_PREFS,
  MUSIC_TRACKS,
  createSoundEngine,
  type SfxName,
  type StorageAdapter,
} from './soundEngine';

function createMemoryStorage(initial: Record<string, string> = {}): StorageAdapter & {
  dump: () => Record<string, string>;
} {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    dump: () => Object.fromEntries(map.entries()),
  };
}

describe('soundEngine', () => {
  it('folosește preferințele implicite (inclusiv piesa implicită bossa) când storage-ul este gol', () => {
    const engine = createSoundEngine(createMemoryStorage());
    expect(engine.getPrefs()).toEqual(DEFAULT_AUDIO_PREFS);
    expect(engine.getPrefs().musicEnabled).toBe(true);
    expect(engine.getPrefs().musicVolume).toBeCloseTo(0.25);
    expect(engine.getPrefs().musicTrack).toBe('bossa');
    expect(engine.getPrefs().sfxEnabled).toBe(true);
    expect(engine.getPrefs().sfxVolume).toBeCloseTo(0.7);
    expect(engine.getPrefs().mutedAll).toBe(false);
    expect(MUSIC_TRACKS.map((t) => t.id)).toEqual(['bossa', 'jazz', 'lofi', 'classic']);
    engine.dispose();
  });

  it('salvează și reîncarcă preferințele și piesa selectată din mm3d_v1_audio_prefs', () => {
    const storage = createMemoryStorage();
    const first = createSoundEngine(storage);
    first.setMusicEnabled(false);
    first.setMusicVolume(0.45);
    first.setMusicTrack('jazz');
    first.setSfxEnabled(true);
    first.setSfxVolume(0.85);
    first.setMutedAll(true);
    first.dispose();

    const raw = storage.getItem(STORAGE_KEYS.audioPrefs);
    expect(raw).not.toBeNull();
    expect(STORAGE_KEYS.audioPrefs).toBe('mm3d_v1_audio_prefs');

    const second = createSoundEngine(storage);
    expect(second.getPrefs()).toEqual({
      musicEnabled: false,
      musicVolume: 0.45,
      musicTrack: 'jazz',
      sfxEnabled: true,
      sfxVolume: 0.85,
      mutedAll: true,
    });
    second.dispose();
  });

  it('ciclează corect prin cele 4 piese muzicale cu nextMusicTrack și normalizează valori invalide', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEYS.audioPrefs]: JSON.stringify({ musicTrack: 'invalid_track' }),
    });
    const engine = createSoundEngine(storage);
    expect(engine.getPrefs().musicTrack).toBe('bossa');
    expect(engine.nextMusicTrack()).toBe('jazz');
    expect(engine.nextMusicTrack()).toBe('lofi');
    expect(engine.nextMusicTrack()).toBe('classic');
    expect(engine.nextMusicTrack()).toBe('bossa');
    engine.dispose();
  });

  it('gestionează corect toggleMuteAll și clamping-ul volumelor (0..1)', () => {
    const storage = createMemoryStorage();
    const engine = createSoundEngine(storage);

    engine.setMusicVolume(-0.2);
    expect(engine.getPrefs().musicVolume).toBe(0);

    engine.setMusicVolume(1.8);
    expect(engine.getPrefs().musicVolume).toBe(1);

    engine.setSfxVolume(-5);
    expect(engine.getPrefs().sfxVolume).toBe(0);

    engine.setSfxVolume(2.4);
    expect(engine.getPrefs().sfxVolume).toBe(1);

    engine.toggleMuteAll();
    expect(engine.getPrefs().mutedAll).toBe(true);
    engine.toggleMuteAll();
    expect(engine.getPrefs().mutedAll).toBe(false);
    engine.dispose();
  });

  it('nu aruncă erori în Node/Vitest fără AudioContext și acceptă toate cele 17 SFX-uri inclusiv pawn_swoosh', async () => {
    const engine = createSoundEngine(null);
    expect(engine.needsUnlock()).toBe(false);
    expect(await engine.unlock()).toBe(false);
    expect(engine.isUnlocked()).toBe(false);

    const allSfx: SfxName[] = [
      'dice_roll',
      'pawn_hop',
      'pawn_swoosh',
      'cash_in',
      'cash_out',
      'buy_property',
      'build_upgrade',
      'card_flip',
      'bus_ticket',
      'jail',
      'auction_bid',
      'auction_tick',
      'auction_win',
      'trade_offer',
      'trade_done',
      'victory',
      'ui_tap',
    ];

    for (const sfx of allSfx) {
      expect(() => engine.playSfx(sfx, { stepIndex: 3, expiredOthers: sfx === 'bus_ticket' })).not.toThrow();
    }

    // Double rapid pawn_hop call should be safely throttled without error
    expect(() => {
      engine.playSfx('pawn_hop', { stepIndex: 1 });
      engine.playSfx('pawn_hop', { stepIndex: 2 });
    }).not.toThrow();

    expect(() => engine.setMusicEnabled(true)).not.toThrow();
    expect(() => engine.dispose()).not.toThrow();
  });
});
