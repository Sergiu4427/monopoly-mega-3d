import { ScrollText, X } from 'lucide-react';
import { formatMoney } from '../../engine/megaRules';
import type { RoomSnapshot } from '../../types/game';

interface JournalDrawerProps {
  open: boolean;
  snapshot: RoomSnapshot;
  onClose: () => void;
}

export function JournalDrawer({ open, snapshot, onClose }: JournalDrawerProps) {
  if (!open) return null;

  const nameById = new Map(snapshot.players.map((p) => [p.id, p.name]));

  return (
    <aside
      id="journal-drawer"
      className="safe-top safe-right fixed z-40 flex max-h-[calc(100vh-1rem)] w-[320px] flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-cream/95 shadow-card backdrop-blur-md"
    >
      <div className="flex items-center justify-between bg-studio-emerald px-3.5 py-2.5 text-white">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
          <ScrollText className="h-4 w-4" />
          Jurnal Tranzacții ({snapshot.transactions.length})
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25"
          aria-label="Închide jurnal"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-3 text-xs">
        {snapshot.transactions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-studio-border bg-white p-5 text-center text-[11px] text-studio-muted">
            Nu există tranzacții înregistrate încă.
          </div>
        ) : (
          snapshot.transactions.map((tx) => {
            const fromName = tx.from_player_id ? nameById.get(tx.from_player_id) ?? 'Jucător' : 'Banca';
            const toName = tx.to_player_id ? nameById.get(tx.to_player_id) ?? 'Jucător' : 'Banca';
            const time = new Date(tx.created_at).toLocaleTimeString('ro-RO', {
              hour: '2-digit',
              minute: '2-digit',
            });
            const isBankCredit = !tx.from_player_id && Boolean(tx.to_player_id);
            const isBankDebit = Boolean(tx.from_player_id) && !tx.to_player_id;

            return (
              <div
                key={tx.id}
                className="rounded-xl border border-studio-border bg-white px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] font-extrabold text-studio-ink">
                    {fromName} → {toName}
                  </span>
                  <span
                    className={`shrink-0 text-[11px] font-extrabold tabular-nums ${
                      isBankCredit
                        ? 'text-studio-emerald'
                        : isBankDebit
                          ? 'text-[#B91C1C]'
                          : 'text-studio-ink'
                    }`}
                  >
                    {isBankCredit ? '+' : isBankDebit ? '-' : ''}
                    {formatMoney(tx.amount)}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-studio-muted tabular-nums">
                  <span className="truncate">{tx.description}</span>
                  <span className="shrink-0 font-semibold text-studio-ink/70">{time}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
