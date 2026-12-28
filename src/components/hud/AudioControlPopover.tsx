import { useEffect, useRef, useState } from 'react';
import { Music, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { MUSIC_TRACKS, soundEngine, type AudioPreferences } from '../../audio/soundEngine';

export function AudioControlPopover() {
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<AudioPreferences>(() => soundEngine.getPrefs());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return soundEngine.subscribe(() => setPrefs(soundEngine.getPrefs()));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const effectivelyMuted = prefs.mutedAll || (!prefs.musicEnabled && !prefs.sfxEnabled);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        id="btn-audio-controls"
        onClick={() => {
          void soundEngine.unlock();
          soundEngine.playSfx('ui_tap');
          setOpen((v) => !v);
        }}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border shadow-hud transition ${
          open
            ? 'border-studio-emerald bg-studio-emerald text-white'
            : effectivelyMuted
              ? 'border-red-200 bg-red-50/95 text-red-700 hover:bg-red-100'
              : 'hud-panel text-studio-ink hover:bg-white'
        }`}
        title="Control audio (muzică și efecte)"
        aria-label="Control audio"
        aria-expanded={open}
      >
        {effectivelyMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
      </button>

      {open && (
        <div
          id="audio-popover"
          role="dialog"
          aria-label="Setări sunet"
          className="hud-panel-solid absolute right-0 top-10 z-50 w-64 rounded-2xl p-3 text-xs"
        >
          <div className="mb-2.5 flex items-center justify-between border-b border-studio-border pb-2">
            <span className="font-extrabold uppercase tracking-wider text-studio-ink text-[10px]">
              Audio Studio
            </span>
            <button
              type="button"
              id="btn-mute-all"
              onClick={() => {
                void soundEngine.unlock();
                soundEngine.toggleMuteAll();
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-bold transition ${
                prefs.mutedAll
                  ? 'border-studio-emerald bg-studio-emerald text-white'
                  : 'border-studio-border bg-white text-studio-ink hover:bg-studio-sage/50'
              }`}
            >
              {prefs.mutedAll ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
              {prefs.mutedAll ? 'Reactivează tot' : 'Mute All'}
            </button>
          </div>

          <div className="space-y-3">
            {/* Music control */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  id="toggle-music"
                  onClick={() => {
                    void soundEngine.unlock();
                    soundEngine.setMusicEnabled(!prefs.musicEnabled);
                  }}
                  className="inline-flex items-center gap-1.5 font-bold text-studio-ink"
                >
                  <span
                    className={`flex h-4 w-7 items-center rounded-full p-0.5 transition ${
                      prefs.musicEnabled && !prefs.mutedAll ? 'bg-studio-emerald' : 'bg-stone-300'
                    }`}
                  >
                    <span
                      className={`h-3 w-3 rounded-full bg-white transition-transform ${
                        prefs.musicEnabled && !prefs.mutedAll ? 'translate-x-3' : 'translate-x-0'
                      }`}
                    />
                  </span>
                  <Music className="h-3 w-3 text-studio-emerald" />
                  Muzică
                </button>
                <span className="text-[10px] font-extrabold text-studio-muted tabular-nums">
                  {Math.round(prefs.musicVolume * 100)}%
                </span>
              </div>
              <input
                id="slider-music"
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(prefs.musicVolume * 100)}
                onChange={(e) => {
                  void soundEngine.unlock();
                  soundEngine.setMusicVolume(Number(e.target.value) / 100);
                }}
                aria-label="Volum muzică"
                className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-stone-200 accent-studio-emerald"
              />

              {/* Track selector + next button */}
              <div className="pt-1">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-studio-muted">
                    Piesă
                  </span>
                  <button
                    type="button"
                    id="btn-next-track"
                    onClick={() => {
                      void soundEngine.unlock();
                      soundEngine.nextMusicTrack();
                      soundEngine.playSfx('ui_tap');
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-studio-border bg-white px-1.5 py-0.5 text-[10px] font-bold text-studio-ink transition hover:bg-studio-sage/50"
                    title="Piesa următoare"
                    aria-label="Piesa următoare"
                  >
                    <SkipForward className="h-2.5 w-2.5 text-studio-emerald" />
                    Următoarea
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {MUSIC_TRACKS.map((track) => {
                    const selected = prefs.musicTrack === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        id={`btn-track-${track.id}`}
                        onClick={() => {
                          void soundEngine.unlock();
                          soundEngine.setMusicTrack(track.id);
                          soundEngine.playSfx('ui_tap');
                        }}
                        className={`rounded-lg border px-2 py-1 text-left text-[10px] font-bold transition ${
                          selected
                            ? 'border-studio-emerald bg-studio-emerald text-white'
                            : 'border-studio-border bg-white text-studio-ink hover:bg-studio-sage/40'
                        }`}
                        title={track.label}
                      >
                        {track.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* SFX control */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  id="toggle-sfx"
                  onClick={() => {
                    void soundEngine.unlock();
                    soundEngine.setSfxEnabled(!prefs.sfxEnabled);
                  }}
                  className="inline-flex items-center gap-1.5 font-bold text-studio-ink"
                >
                  <span
                    className={`flex h-4 w-7 items-center rounded-full p-0.5 transition ${
                      prefs.sfxEnabled && !prefs.mutedAll ? 'bg-studio-emerald' : 'bg-stone-300'
                    }`}
                  >
                    <span
                      className={`h-3 w-3 rounded-full bg-white transition-transform ${
                        prefs.sfxEnabled && !prefs.mutedAll ? 'translate-x-3' : 'translate-x-0'
                      }`}
                    />
                  </span>
                  <Volume2 className="h-3 w-3 text-studio-emerald" />
                  Efecte (SFX)
                </button>
                <span className="text-[10px] font-extrabold text-studio-muted tabular-nums">
                  {Math.round(prefs.sfxVolume * 100)}%
                </span>
              </div>
              <input
                id="slider-sfx"
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(prefs.sfxVolume * 100)}
                onChange={(e) => {
                  void soundEngine.unlock();
                  soundEngine.setSfxVolume(Number(e.target.value) / 100);
                }}
                aria-label="Volum efecte sonore"
                className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-stone-200 accent-studio-emerald"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
