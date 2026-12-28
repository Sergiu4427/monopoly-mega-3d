import { useMemo } from 'react';
import { Building2, Eye, Home, Play, Trophy } from 'lucide-react';
import { calculatePlayerNetWorth, formatMoney } from '../../engine/megaRules';
import type { RoomSnapshot } from '../../types/game';
import { TokenIcon } from '../icons/TokenIcons';

interface VictoryOverlayProps {
  snapshot: RoomSnapshot;
  dismissed: boolean;
  busy?: boolean;
  onDismiss: () => void;
  onPlayAgain: () => void;
  onExitHome: () => void;
}

export function VictoryOverlay({
  snapshot,
  dismissed,
  busy = false,
  onDismiss,
  onPlayAgain,
  onExitHome,
}: VictoryOverlayProps) {
  const rankings = useMemo(() => {
    const winnerId = snapshot.game.winner_player_id;
    return snapshot.players
      .map((player) => ({
        player,
        summary: calculatePlayerNetWorth(player, snapshot.properties),
      }))
      .sort((a, b) => {
        if (a.player.id === winnerId) return -1;
        if (b.player.id === winnerId) return 1;
        if (a.player.is_bankrupt !== b.player.is_bankrupt) return a.player.is_bankrupt ? 1 : -1;
        return b.summary.netWorth - a.summary.netWorth;
      });
  }, [snapshot.players, snapshot.properties, snapshot.game.winner_player_id]);

  if (snapshot.game.status !== 'finished' || dismissed) return null;

  const winner = rankings[0]?.player;
  const winnerSummary = rankings[0]?.summary;
  if (!winner || !winnerSummary) return null;

  return (
    <div
      id="victory-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Clasament final"
      className="safe-area-pad fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[2px]"
    >
      <div className="hud-panel-solid grid w-full max-w-[660px] grid-cols-1 gap-3 overflow-hidden rounded-3xl p-4 sm:grid-cols-12 sm:gap-4 sm:p-5">
        {/* Left winner hero column */}
        <div className="flex flex-col items-center justify-between text-center sm:col-span-5 sm:border-r sm:border-studio-border sm:pr-4">
          <div>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FDE68A] to-[#F59E0B] text-white shadow-sm">
              <Trophy className="h-6 w-6" />
            </div>
            <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-studio-emerald">
              Partidă încheiată
            </p>
            <h2 className="mt-1 text-xl font-extrabold leading-tight text-studio-ink">
              {winner.name} a câștigat!
            </h2>

            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-studio-border bg-white px-3 py-1.5 text-xs font-bold shadow-sm">
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: winner.color }}
              >
                <TokenIcon type={winner.token_type} className="h-3.5 w-3.5" />
              </span>
              <span className="text-studio-emerald tabular-nums">
                {formatMoney(winnerSummary.netWorth)}
              </span>
              <span className="text-studio-muted">avere netă</span>
            </div>

            <div className="mt-2 flex items-center justify-center gap-3 text-[11px] font-semibold text-studio-muted tabular-nums">
              <span>{winnerSummary.propertyCount} proprietăți</span>
              <span>·</span>
              <span>{winnerSummary.totalBuildings} clădiri</span>
            </div>
          </div>

          <div className="mt-4 flex w-full flex-col gap-1.5">
            <button
              type="button"
              id="btn-play-again"
              disabled={busy}
              onClick={onPlayAgain}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-studio-emerald px-3 py-2 text-xs font-bold text-white transition hover:bg-studio-emeraldDark disabled:opacity-55"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Joacă din nou (Cameră nouă)
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                id="btn-victory-lobby"
                onClick={onExitHome}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-studio-border bg-white px-2.5 py-1.5 text-[11px] font-bold text-studio-ink transition hover:bg-studio-sage/40"
              >
                <Home className="h-3.5 w-3.5" />
                Înapoi la Lobby
              </button>
              <button
                type="button"
                id="btn-victory-view-3d"
                onClick={onDismiss}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-studio-border bg-white px-2.5 py-1.5 text-[11px] font-bold text-studio-ink transition hover:bg-studio-sage/40"
              >
                <Eye className="h-3.5 w-3.5" />
                Scena 3D
              </button>
            </div>
          </div>
        </div>

        {/* Right final rankings column */}
        <div className="flex flex-col sm:col-span-7">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-studio-muted">
              Clasament final
            </h3>
            <span className="text-[10px] font-semibold text-studio-muted tabular-nums">
              {rankings.length} jucători
            </span>
          </div>

          <div className="max-h-[210px] space-y-1.5 overflow-y-auto pr-0.5 sm:max-h-[245px]">
            {rankings.map(({ player, summary }, idx) => (
              <div
                key={player.id}
                className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 ${
                  idx === 0
                    ? 'border-amber-300 bg-amber-50/75'
                    : 'border-studio-border bg-white/90'
                } ${player.is_bankrupt ? 'opacity-60' : ''}`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold tabular-nums ${
                    idx === 0
                      ? 'bg-[#D97706] text-white'
                      : 'bg-studio-cream text-studio-muted'
                  }`}
                >
                  {idx + 1}
                </span>
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: player.color }}
                >
                  <TokenIcon type={player.token_type} className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-extrabold text-studio-ink">
                    {player.name}
                    {player.is_bankrupt && (
                      <span className="ml-1.5 text-[10px] font-semibold text-red-700">
                        Faliment
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-medium text-studio-muted tabular-nums">
                    <span>{summary.propertyCount} prop.</span>
                    <span className="inline-flex items-center gap-0.5">
                      <Building2 className="h-2.5 w-2.5" />
                      {summary.totalBuildings}
                    </span>
                    <span>cash {formatMoney(player.balance)}</span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-xs font-extrabold text-studio-emerald tabular-nums">
                    {formatMoney(summary.netWorth)}
                  </div>
                  <div className="text-[9px] font-semibold uppercase text-studio-muted">
                    Avere netă
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
