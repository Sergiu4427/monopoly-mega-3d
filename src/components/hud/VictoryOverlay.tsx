import { Trophy } from 'lucide-react';
import { formatMoney } from '../../engine/megaRules';
import type { RoomSnapshot } from '../../types/game';
import { TokenIcon } from '../icons/TokenIcons';

interface VictoryOverlayProps {
  snapshot: RoomSnapshot;
  dismissed: boolean;
  onDismiss: () => void;
  onExitHome: () => void;
}

export function VictoryOverlay({
  snapshot,
  dismissed,
  onDismiss,
  onExitHome,
}: VictoryOverlayProps) {
  if (snapshot.game.status !== 'finished' || dismissed) return null;
  const winner =
    snapshot.players.find((p) => p.id === snapshot.game.winner_player_id) ??
    snapshot.players.find((p) => !p.is_bankrupt) ??
    snapshot.players[0];
  if (!winner) return null;

  const ownedCount = snapshot.properties.filter((p) => p.owner_player_id === winner.id).length;

  return (
    <div
      id="victory-overlay"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm"
    >
      <div className="hud-panel-solid w-full max-w-sm rounded-2xl p-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-studio-sage text-studio-emerald">
          <Trophy className="h-7 w-7" />
        </div>
        <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-studio-emerald">
          Partidă încheiată
        </p>
        <h2 className="mt-1 text-2xl font-extrabold text-studio-ink">{winner.name} a câștigat!</h2>

        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-studio-border bg-white px-3 py-1.5 text-xs font-bold">
          <span
            className="flex h-6 w-6 items-center justify-center rounded-full text-white"
            style={{ backgroundColor: winner.color }}
          >
            <TokenIcon type={winner.token_type} className="h-3.5 w-3.5" />
          </span>
          <span className="tabular-nums">{formatMoney(winner.balance)}</span>
          <span className="text-studio-muted">· {ownedCount} proprietăți</span>
        </div>

        <div className="mt-5 flex items-center gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="flex-1 rounded-xl border border-studio-border bg-white px-3 py-2 text-xs font-bold text-studio-ink hover:bg-studio-sage/40"
          >
            Vezi tabla 3D
          </button>
          <button
            type="button"
            onClick={onExitHome}
            className="flex-1 rounded-xl bg-studio-emerald px-3 py-2 text-xs font-bold text-white hover:bg-studio-emeraldDark"
          >
            Înapoi la Home
          </button>
        </div>
      </div>
    </div>
  );
}
