import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Eye,
  Play,
  Plus,
  Users,
} from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { PLAYER_COLORS, PLAYER_TOKENS, STARTING_MONEY } from '../../data/megaRomaniaBoard';
import {
  createRoom,
  createShowcaseDemoGame,
  getBackendMode,
  joinRoom,
  listMatchHistory,
  normalizeRoomCode,
  previewRoomByCode,
} from '../../services/gameRepository';
import { getSavedPlayerName } from '../../services/storage';
import type { MatchHistoryEntry, RoomSnapshot, TokenType } from '../../types/game';
import { TokenIcon } from '../icons/TokenIcons';

interface HomeScreenProps {
  initialRoomCode?: string;
  onEnterRoom: (snapshot: RoomSnapshot, readOnly?: boolean) => void;
  onOpenHistoryRoom: (gameId: string, roomCode: string, readOnly: boolean) => void;
}

type HomeTab = 'create' | 'join' | 'history';

export function HomeScreen({
  initialRoomCode = '',
  onEnterRoom,
  onOpenHistoryRoom,
}: HomeScreenProps) {
  const backendMode = getBackendMode();
  const [tab, setTab] = useState<HomeTab>(initialRoomCode ? 'join' : 'create');
  const [playerName, setPlayerName] = useState(() => getSavedPlayerName() || 'Andrei');
  const [selectedColor, setSelectedColor] = useState<string>(PLAYER_COLORS[0].hex);
  const [selectedToken, setSelectedToken] = useState<TokenType>('car');
  const [freeParkingEnabled, setFreeParkingEnabled] = useState(false);

  const [joinCode, setJoinCode] = useState(() => normalizeRoomCode(initialRoomCode));
  const [joinPreview, setJoinPreview] = useState<RoomSnapshot | null>(null);
  const [joinPreviewLoading, setJoinPreviewLoading] = useState(false);
  const [joinPreviewError, setJoinPreviewError] = useState<string | null>(null);

  const [history, setHistory] = useState<MatchHistoryEntry[]>(() => listMatchHistory());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setHistory(listMatchHistory());
  }, [tab]);

  useEffect(() => {
    const code = normalizeRoomCode(joinCode);
    if (code.length !== 4) {
      setJoinPreview(null);
      setJoinPreviewError(null);
      return;
    }

    let active = true;
    setJoinPreviewLoading(true);
    setJoinPreviewError(null);

    const timer = window.setTimeout(() => {
      void previewRoomByCode(code)
        .then((snap) => {
          if (!active) return;
          if (!snap) {
            setJoinPreview(null);
            setJoinPreviewError(`Camera ${code} nu a fost găsită.`);
          } else {
            setJoinPreview(snap);
            setJoinPreviewError(null);
          }
        })
        .catch(() => {
          if (!active) return;
          setJoinPreviewError('Nu am putut verifica camera acum.');
        })
        .finally(() => {
          if (active) setJoinPreviewLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [joinCode]);

  const takenColors = useMemo(() => {
    if (tab !== 'join' || !joinPreview) return new Set<string>();
    return new Set(joinPreview.players.map((p) => p.color.toLowerCase()));
  }, [tab, joinPreview]);

  const takenTokens = useMemo(() => {
    if (tab !== 'join' || !joinPreview) return new Set<TokenType>();
    return new Set(joinPreview.players.map((p) => p.token_type));
  }, [tab, joinPreview]);

  // Ensure selected color/token automatically jumps to a free one when joining a room
  useEffect(() => {
    if (tab !== 'join' || !joinPreview) return;
    if (takenColors.has(selectedColor.toLowerCase())) {
      const next = PLAYER_COLORS.find((c) => !takenColors.has(c.hex.toLowerCase()));
      if (next) setSelectedColor(next.hex);
    }
    if (takenTokens.has(selectedToken)) {
      const next = PLAYER_TOKENS.find((t) => !takenTokens.has(t.type));
      if (next) setSelectedToken(next.type);
    }
  }, [tab, joinPreview, takenColors, takenTokens, selectedColor, selectedToken]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    void soundEngine.unlock();
    setFormError(null);
    setSubmitting(true);
    try {
      const snapshot = await createRoom({
        playerName,
        color: selectedColor,
        tokenType: selectedToken,
        startingMoney: STARTING_MONEY,
        freeParkingEnabled,
      });
      onEnterRoom(snapshot, false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Eroare la crearea camerei.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    void soundEngine.unlock();
    setFormError(null);
    setSubmitting(true);
    try {
      const snapshot = await joinRoom({
        roomCode: joinCode,
        playerName,
        color: selectedColor,
        tokenType: selectedToken,
      });
      onEnterRoom(snapshot, false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Eroare la intrarea în cameră.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLaunchShowcase = async () => {
    void soundEngine.unlock();
    setFormError(null);
    setSubmitting(true);
    try {
      const snapshot = await createShowcaseDemoGame();
      onEnterRoom(snapshot, false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Nu am putut deschide demo-ul 3D.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="safe-area-pad flex h-full w-full items-center justify-center overflow-y-auto bg-gradient-to-br from-[#F6F5F0] via-[#EEF3EC] to-[#E5ECE2]">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-2.5 md:grid-cols-12 md:gap-4">
        {/* Left studio brand column */}
        <section className="flex flex-col justify-between rounded-2xl border border-studio-border bg-white/85 p-3.5 shadow-card backdrop-blur md:col-span-5 lg:p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-studio-border bg-studio-sage/60 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-studio-emerald">
                <span className="h-1.5 w-1.5 rounded-full bg-studio-emerald" />
                {backendMode === 'supabase' ? 'Supabase Live' : 'Mod Demo Local'}
              </div>
              <span className="whitespace-nowrap text-[11px] font-semibold text-studio-muted tabular-nums">
                52 spații · 2–6 jucători
              </span>
            </div>

            <div className="mt-3 lg:mt-5">
              <div className="inline-block rounded-lg bg-[#CE2424] px-2.5 py-0.5 text-[11px] font-extrabold tracking-[0.18em] text-white">
                MONOPOLY
              </div>
              <h1 className="mt-2 text-xl font-extrabold leading-tight tracking-tight text-studio-ink lg:text-3xl">
                Ediția Mega România 3D
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-studio-muted lg:text-sm">
                Masă de joc complet 3D, multiplayer în timp real pe telefon (landscape) și desktop.
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-2 lg:mt-6">
            {backendMode === 'demo' && (
              <button
                type="button"
                id="btn-launch-showcase"
                onClick={handleLaunchShowcase}
                disabled={submitting}
                className="flex w-full items-center justify-between rounded-xl border border-studio-emerald/25 bg-studio-sage/70 px-3 py-2 text-left text-xs font-bold text-studio-emerald transition hover:bg-studio-sage disabled:opacity-60"
              >
                <span className="inline-flex items-center gap-2">
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Previzualizare Masă 3D Demo
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            <div className="flex items-center justify-between rounded-xl border border-studio-border bg-studio-cream px-3 py-1.5 text-[11px] text-studio-muted">
              <span className="truncate">{backendMode === 'supabase' ? 'Sincronizare realtime activă' : 'Configurează .env.local pentru Supabase'}</span>
              <span className="ml-2 shrink-0 font-semibold text-studio-ink">v1.0.0</span>
            </div>
          </div>
        </section>

        {/* Right interactive card */}
        <section className="flex flex-col rounded-2xl border border-studio-border bg-white p-3.5 shadow-card md:col-span-7 lg:p-5">
          {/* Segmented tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-studio-cream p-1">
            <button
              type="button"
              id="tab-create"
              onClick={() => {
                setTab('create');
                setFormError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition ${
                tab === 'create'
                  ? 'bg-studio-emerald text-white shadow-sm'
                  : 'text-studio-muted hover:text-studio-ink'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              Creează
            </button>
            <button
              type="button"
              id="tab-join"
              onClick={() => {
                setTab('join');
                setFormError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition ${
                tab === 'join'
                  ? 'bg-studio-emerald text-white shadow-sm'
                  : 'text-studio-muted hover:text-studio-ink'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Intră
            </button>
            <button
              type="button"
              id="tab-history"
              onClick={() => {
                setTab('history');
                setFormError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition ${
                tab === 'history'
                  ? 'bg-studio-emerald text-white shadow-sm'
                  : 'text-studio-muted hover:text-studio-ink'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              Istoric
            </button>
          </div>

          {tab !== 'history' ? (
            <form
              onSubmit={tab === 'create' ? handleCreate : handleJoin}
              className="mt-3 flex flex-1 flex-col gap-3"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-studio-muted">
                    Numele tău
                  </span>
                  <input
                    id="input-player-name"
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Ex: Andrei"
                    className="rounded-xl border border-studio-border bg-studio-cream px-3 py-2 text-sm font-semibold text-studio-ink outline-none transition focus:border-studio-emerald focus:bg-white"
                  />
                </label>

                {tab === 'join' ? (
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-studio-muted">
                      Cod cameră (4 caractere)
                    </span>
                    <input
                      id="input-room-code"
                      type="text"
                      maxLength={4}
                      value={joinCode}
                      onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                      placeholder="AB12"
                      className="rounded-xl border border-studio-border bg-studio-cream px-3 py-2 text-sm font-extrabold uppercase tracking-[0.22em] text-studio-ink tabular-nums outline-none transition focus:border-studio-emerald focus:bg-white"
                    />
                  </label>
                ) : (
                  <div className="flex flex-col justify-end">
                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-studio-border bg-studio-cream px-3 py-2">
                      <div>
                        <div className="text-xs font-bold text-studio-ink">Parcare Gratuită</div>
                        <div className="text-[10px] text-studio-muted">Potul strâns din taxe</div>
                      </div>
                      <input
                        id="toggle-free-parking"
                        type="checkbox"
                        checked={freeParkingEnabled}
                        onChange={(e) => setFreeParkingEnabled(e.target.checked)}
                        className="h-4 w-4 accent-studio-emerald"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Live preview of connected players when joining */}
              {tab === 'join' && (joinPreviewLoading || joinPreviewError || joinPreview) && (
                <div className="rounded-xl border border-studio-border bg-studio-cream/70 p-2.5">
                  {joinPreviewLoading && (
                    <p className="text-xs font-medium text-studio-muted">Se verifică camera...</p>
                  )}
                  {joinPreviewError && (
                    <p className="text-xs font-semibold text-red-700">{joinPreviewError}</p>
                  )}
                  {joinPreview && (
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-studio-ink">
                        <span>
                          Camera {joinPreview.game.room_code} · {joinPreview.players.length}/6 jucători
                        </span>
                        <span className="rounded-md bg-studio-sage px-1.5 py-0.5 text-[10px] uppercase text-studio-emerald">
                          {joinPreview.game.status === 'lobby' ? 'Lobby deschis' : joinPreview.game.status}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {joinPreview.players.map((p) => (
                          <span
                            key={p.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-studio-border bg-white px-2 py-1 text-[11px] font-semibold"
                          >
                            <span
                              className="flex h-4 w-4 items-center justify-center rounded-full text-white"
                              style={{ backgroundColor: p.color }}
                            >
                              <TokenIcon type={p.token_type} className="h-2.5 w-2.5" />
                            </span>
                            {p.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Token selector */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-studio-muted">
                    Pion 3D argintiu
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {PLAYER_TOKENS.map((tok) => {
                    const isTaken = takenTokens.has(tok.type);
                    const isSelected = selectedToken === tok.type;
                    return (
                      <button
                        key={tok.type}
                        type="button"
                        disabled={isTaken}
                        onClick={() => setSelectedToken(tok.type)}
                        className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                          isTaken
                            ? 'cursor-not-allowed border-studio-border bg-stone-100 text-stone-400 line-through opacity-60'
                            : isSelected
                              ? 'border-studio-emerald bg-studio-sage/75 text-studio-emerald'
                              : 'border-studio-border bg-studio-cream text-studio-ink hover:border-studio-emerald/40'
                        }`}
                      >
                        <TokenIcon type={tok.type} className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{tok.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color selector */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-studio-muted">
                    Culoarea bazei
                  </span>
                </div>
                <div className="grid grid-cols-8 gap-1.5">
                  {PLAYER_COLORS.map((col) => {
                    const isTaken = takenColors.has(col.hex.toLowerCase());
                    const isSelected = selectedColor.toLowerCase() === col.hex.toLowerCase();
                    return (
                      <button
                        key={col.hex}
                        type="button"
                        title={isTaken ? `${col.label} (ocupat)` : col.label}
                        disabled={isTaken}
                        onClick={() => setSelectedColor(col.hex)}
                        className={`relative flex h-8 items-center justify-center rounded-xl transition ${
                          isTaken ? 'cursor-not-allowed opacity-25' : 'hover:scale-105'
                        } ${isSelected ? 'ring-2 ring-studio-emerald ring-offset-2' : 'ring-1 ring-black/10'}`}
                        style={{ backgroundColor: col.hex }}
                      >
                        {isSelected && <span className="h-2 w-2 rounded-full bg-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {formError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                id={tab === 'create' ? 'btn-create-room' : 'btn-join-room'}
                disabled={submitting}
                className="mt-auto flex w-full items-center justify-center gap-2 rounded-xl bg-studio-emerald px-4 py-2.5 text-sm font-bold text-white transition hover:bg-studio-emeraldDark disabled:opacity-60"
              >
                {submitting
                  ? 'Se pregătește...'
                  : tab === 'create'
                    ? 'Creează cameră'
                    : 'Alătură-te camerei'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <div className="mt-3 flex max-h-64 flex-1 flex-col gap-2 overflow-y-auto pr-1">
              {history.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-studio-border bg-studio-cream/50 p-6 text-center">
                  <Clock className="h-6 w-6 text-studio-muted/60" />
                  <p className="mt-2 text-xs font-semibold text-studio-ink">
                    Niciun meci salvat încă
                  </p>
                  <p className="mt-0.5 text-[11px] text-studio-muted">
                    Camerele create sau accesate vor apărea aici pentru reluare rapidă.
                  </p>
                </div>
              ) : (
                history.map((entry) => (
                  <div
                    key={entry.gameId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-studio-border bg-studio-cream/60 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold tracking-widest text-studio-ink tabular-nums">
                          {entry.roomCode}
                        </span>
                        <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase text-studio-emerald border border-studio-border">
                          {entry.status}
                        </span>
                        <span className="text-[10px] font-medium uppercase text-studio-muted">
                          {entry.backend}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-studio-muted tabular-nums">
                        {entry.playerName} · {entry.playerCount} jucători ·{' '}
                        {new Date(entry.updatedAt).toLocaleDateString('ro-RO')}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenHistoryRoom(entry.gameId, entry.roomCode, true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-studio-border bg-white px-2.5 py-1.5 text-[11px] font-bold text-studio-ink hover:bg-studio-sage/40"
                        title="Deschide în modul doar vizualizare"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Vezi
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenHistoryRoom(entry.gameId, entry.roomCode, false)}
                        className="inline-flex items-center gap-1 rounded-lg bg-studio-emerald px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-studio-emeraldDark"
                      >
                        Reluare
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
