import { AlertTriangle, ShieldAlert, X, Zap } from 'lucide-react';
import {
  checkSolvency,
  formatMoney,
  getLiquidationOptions,
} from '../../engine/megaRules';
import type { PropertyManageAction } from '../../engine/turnEngine';
import type { RoomSnapshot } from '../../types/game';

interface SolvencyDrawerProps {
  open: boolean;
  snapshot: RoomSnapshot;
  playerId: string;
  requiredAmount: number;
  creditorPlayerId: string | null;
  context: 'payment' | 'buy' | 'auction';
  busy: boolean;
  onManageProperty: (propertyKey: string, action: PropertyManageAction) => Promise<void>;
  onAutoLiquidate: () => Promise<void>;
  onPayNow: () => Promise<void>;
  onDeclareBankruptcy: () => Promise<void>;
  onClose: () => void;
}

export function SolvencyDrawer({
  open,
  snapshot,
  playerId,
  requiredAmount,
  creditorPlayerId,
  context,
  busy,
  onManageProperty,
  onAutoLiquidate,
  onPayNow,
  onDeclareBankruptcy,
  onClose,
}: SolvencyDrawerProps) {
  if (!open) return null;
  const player = snapshot.players.find((p) => p.id === playerId);
  if (!player) return null;

  const creditor = creditorPlayerId
    ? snapshot.players.find((p) => p.id === creditorPlayerId)
    : null;
  const solvency = checkSolvency(player.balance, player.id, requiredAmount, snapshot.properties);
  const options = getLiquidationOptions(player.id, snapshot.properties);

  return (
    <aside
      id="solvency-drawer"
      className="safe-top safe-right fixed z-50 flex max-h-[calc(100vh-1rem)] w-[304px] flex-col overflow-hidden rounded-2xl border border-amber-300 bg-studio-cream/95 shadow-card backdrop-blur-md"
    >
      <div className="flex items-start justify-between gap-2 bg-amber-600 px-3.5 py-2.5 text-white">
        <div>
          <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider opacity-90">
            <ShieldAlert className="h-3.5 w-3.5" />
            Solvency Guard
          </div>
          <h3 className="text-sm font-extrabold">Fă rost de bani · {player.name}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/15 hover:bg-black/25"
          aria-label="Închide Fă rost de bani"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-studio-border bg-white p-2 text-center">
          <div>
            <div className="text-[9px] font-semibold uppercase text-studio-muted">Necesar</div>
            <div className="text-xs font-extrabold text-studio-ink tabular-nums">
              {formatMoney(requiredAmount)}
            </div>
          </div>
          <div>
            <div className="text-[9px] font-semibold uppercase text-studio-muted">Sold</div>
            <div className="text-xs font-extrabold text-studio-emerald tabular-nums">
              {formatMoney(player.balance)}
            </div>
          </div>
          <div>
            <div className="text-[9px] font-semibold uppercase text-studio-muted">Lipsesc</div>
            <div className="text-xs font-extrabold text-red-700 tabular-nums">
              {formatMoney(solvency.deficit)}
            </div>
          </div>
        </div>

        {!solvency.hasCashNow && options.length > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void onAutoLiquidate()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
          >
            <Zap className="h-3.5 w-3.5" />
            Lichidează automat (de la cea mai ieftină)
          </button>
        )}

        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-studio-muted">
            Proprietăți eligibile (crescător după preț)
          </div>
          {options.length === 0 ? (
            <p className="rounded-xl border border-dashed border-studio-border bg-white p-3 text-center text-[11px] text-studio-muted">
              Nu mai ai clădiri sau proprietăți disponibile pentru lichidare.
            </p>
          ) : (
            options.map((opt) => (
              <div
                key={`${opt.kind}_${opt.propertyKey}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-studio-border bg-white px-2.5 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-bold text-studio-ink">
                    {opt.propertyName}
                  </div>
                  <div className="text-[10px] text-studio-muted tabular-nums">
                    Valoare: {formatMoney(opt.propertyPrice)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onManageProperty(opt.propertyKey, opt.kind)}
                  className="shrink-0 rounded-lg bg-studio-sage px-2 py-1 text-[10px] font-extrabold text-studio-emerald hover:bg-studio-emerald hover:text-white disabled:opacity-50"
                >
                  {opt.label}
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="space-y-1.5 border-t border-studio-border bg-white/80 p-3">
        {solvency.hasCashNow ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void onPayNow()}
            className="w-full rounded-xl bg-studio-emerald px-3 py-2 text-xs font-bold text-white hover:bg-studio-emeraldDark disabled:opacity-55"
          >
            {context === 'payment'
              ? `Plătește acum (${formatMoney(requiredAmount)})`
              : context === 'buy'
                ? `Cumpără acum (${formatMoney(requiredAmount)})`
                : 'Înapoi la licitație'}
          </button>
        ) : context === 'payment' && !solvency.canRaiseEnough ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void onDeclareBankruptcy()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-red-700 px-3 py-2 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-55"
          >
            <AlertTriangle className="h-4 w-4" />
            Declară Faliment {creditor ? `(→ ${creditor.name})` : '(→ Bancă)'}
          </button>
        ) : (
          <div className="rounded-xl bg-amber-50 px-2.5 py-2 text-center text-[10px] font-semibold text-amber-900">
            Active maxime disponibile: {formatMoney(solvency.maxPossibleCash)}
          </div>
        )}
      </div>
    </aside>
  );
}
