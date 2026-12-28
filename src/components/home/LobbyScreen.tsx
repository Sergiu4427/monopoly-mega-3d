import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Play,
  UserPlus,
  Users,
} from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { PLAYER_TOKENS } from '../../data/megaRomaniaBoard';
import { addLocalDemoPlayer, getBackendMode, startGame } from '../../services/gameRepository';
import { getClientToken } from '../../services/storage';
import type { RoomSnapshot } from '../../types/game';
import { TokenIcon } from '../icons/TokenIcons';

interface LobbyScreenProps {
  snapshot: RoomSnapshot;
  onUpdated: (snapshot: RoomSnapshot) => void;
  onLeave: () => void;
}

export function LobbyScreen({ snapshot, onUpdated, onLeave }: LobbyScreenProps) {
  const { game, players } = snapshot;
  const backendMode = getBackendMode();
  const clientToken = getClientToken();
  const me = players.find((p) => p.client_token === clientToken);
  const isHost = Boolean(me?.is_host);
  const canStart = players.length >= 2 && players.length <= 6;

  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shareUrl = `${window.location.origin}${window.location.pathname}?room=${game.room_code}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleAddDemoPlayer = async () => {
    void soundEngine.unlock();
    setError(null);
    setBusy(true);
    try {
      const updated = await addLocalDemoPlayer(game.id);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nu am putut adăuga jucătorul local.');
    } finally {
      setBusy(false);
    }
  };

  const handleStart = async () => {
    void soundEngine.unlock();
    setError(null);
    setBusy(true);
    try {
      const updated = await startGame(game.id);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nu am putut porni jocul 3D.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="safe-area-pad flex h-full w-full items-center justify-center overflow-y-auto bg-gradient-to-br from-[#F6F5F0] via-[#EEF3EC] to-[#E5ECE2]">
      <div className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-3 md:grid-cols-12 md:gap-5">
        {/* Room code & QR card */}
        <section className="flex flex-col items-center justify-between rounded-2xl border border-studio-border bg-white p-4 text-center shadow-card md:col-span-5 md:p-5">
          <div className="flex w-full items-center justify-between">
            <button
              type="button"
              onClick={onLeave}
              className="inline-flex items-center gap-1.5 rounded-lg border border-studio-border bg-studio-cream px-2.5 py-1.5 text-xs font-semibold text-studio-ink hover:bg-studio-sage/50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Înapoi
            </button>
            <span className="rounded-full bg-studio-sage/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-studio-emerald">
              {backendMode === 'supabase' ? 'Live' : 'Demo Local'}
            </span>
          </div>

          <div className="mt-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-studio-muted">
              Cod cameră
            </p>
            <div className="mt-0.5 text-3xl font-extrabold tracking-[0.26em] text-studio-emerald tabular-nums md:text-4xl">
              {game.room_code}
            </div>
          </div>

          <div className="my-2 rounded-2xl border border-studio-border bg-studio-cream p-3">
            <QRCodeSVG
              value={shareUrl}
              size={132}
              bgColor="#F6F5F0"
              fgColor="#1D5B3A"
              level="M"
            />
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-cream px-3 py-2 text-xs font-bold text-studio-ink transition hover:bg-studio-sage/50"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-studio-emerald" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Link copiat' : 'Copiază link de invitație'}
          </button>
        </section>

        {/* Connected players & Start action */}
        <section className="flex flex-col rounded-2xl border border-studio-border bg-white p-4 shadow-card md:col-span-7 md:p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-studio-emerald" />
              <h2 className="text-sm font-extrabold text-studio-ink md:text-base">
                Jucători conectați ({players.length}/6)
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-studio-muted tabular-nums">
              Start: M{game.starting_money}
            </span>
          </div>

          <div className="mt-3 grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
            {Array.from({ length: 6 }, (_, slotIdx) => {
              const player = players[slotIdx];
              if (!player) {
                return (
                  <div
                    key={slotIdx}
                    className="flex items-center gap-2 rounded-xl border border-dashed border-studio-border bg-studio-cream/40 px-3 py-2.5 text-xs font-medium text-studio-muted/70"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-studio-border text-[11px] font-bold">
                      {slotIdx + 1}
                    </span>
                    Loc liber
                  </div>
                );
              }
              const tokenLabel =
                PLAYER_TOKENS.find((t) => t.type === player.token_type)?.label ?? player.token_type;
              return (
                <div
                  key={player.id}
                  className="flex items-center gap-2.5 rounded-xl border border-studio-border bg-studio-cream/70 px-3 py-2"
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-sm"
                    style={{ backgroundColor: player.color }}
                  >
                    <TokenIcon type={player.token_type} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-studio-ink">
                        {player.name}
                      </span>
                      {player.is_host && (
                        <Crown className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-label="Gazdă" />
                      )}
                    </div>
                    <p className="text-[10px] font-medium text-studio-muted">{tokenLabel}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {error && (
            <p className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {backendMode === 'demo' && players.length < 6 && (
              <button
                type="button"
                id="btn-add-demo-player"
                onClick={handleAddDemoPlayer}
                disabled={busy}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-studio-emerald/25 bg-studio-sage/60 px-3.5 py-2.5 text-xs font-bold text-studio-emerald transition hover:bg-studio-sage disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                Adaugă jucător local
              </button>
            )}

            {isHost ? (
              <button
                type="button"
                id="btn-start-game-3d"
                onClick={handleStart}
                disabled={!canStart || busy}
                className="ml-auto inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-studio-emerald px-4 py-2.5 text-sm font-bold text-white transition hover:bg-studio-emeraldDark disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="h-4 w-4 fill-current" />
                {canStart ? 'Începe jocul 3D' : 'Minim 2 jucători'}
              </button>
            ) : (
              <div className="ml-auto rounded-xl bg-studio-cream px-3 py-2 text-xs font-semibold text-studio-muted">
                Se așteaptă pornirea meciului de către gazdă...
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
