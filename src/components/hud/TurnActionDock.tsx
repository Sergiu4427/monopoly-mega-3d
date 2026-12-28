import {
  ArrowRight,
  BadgeDollarSign,
  Bus,
  Dices,
  Gavel,
  Gift,
  KeyRound,
  MapPin,
  ShieldAlert,
} from 'lucide-react';
import { OWNABLE_PROPERTIES, PROPERTY_BY_KEY } from '../../data/megaRomaniaBoard';
import { formatMoney } from '../../engine/megaRules';
import { JAIL_FINE_AMOUNT } from '../../engine/turnEngine';
import type { PlayerRecord, RoomSnapshot } from '../../types/game';

interface TurnActionDockProps {
  snapshot: RoomSnapshot;
  activePlayer: PlayerRecord | null;
  canAct: boolean;
  busy: boolean;
  onRollDice: () => void;
  onUtilityRentRoll: () => void;
  onStartUseBusTicket: () => void;
  onCancelBusDestination: () => void;
  onJailPayFine: () => void;
  onJailUseCard: () => void;
  onBuyProperty: () => void;
  onDeclineAuction: (propertyKey: string) => void;
  onChooseAuctionProperty: (propertyKey: string) => void;
  onPayPending: () => void;
  onOpenSolvency: (amount: number, creditorPlayerId: string | null, context: 'payment' | 'buy') => void;
  onBirthdayChoice: (choice: 'cash' | 'bus_ticket') => void;
  onEndTurn: () => void;
}

export function TurnActionDock({
  snapshot,
  activePlayer,
  canAct,
  busy,
  onRollDice,
  onUtilityRentRoll,
  onStartUseBusTicket,
  onCancelBusDestination,
  onJailPayFine,
  onJailUseCard,
  onBuyProperty,
  onDeclineAuction,
  onChooseAuctionProperty,
  onPayPending,
  onOpenSolvency,
  onBirthdayChoice,
  onEndTurn,
}: TurnActionDockProps) {
  const { game, properties, players } = snapshot;
  const phase = game.turn_phase;
  const action = game.dice_state.pendingAction ?? null;

  if (!activePlayer || game.status !== 'active') return null;
  if (snapshot.activeAuction) return null;

  const freeProperties = OWNABLE_PROPERTIES.filter((p) => {
    const s = properties.find((row) => row.property_key === p.key);
    return !s || s.owner_player_id === null;
  });

  if (!canAct) {
    return (
      <div className="safe-bottom safe-right pointer-events-auto fixed">
        <div className="hud-panel flex items-center gap-2.5 rounded-2xl px-3 py-2">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: activePlayer.color }}
          />
          <div className="text-right">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-studio-muted">
              Tura lui
            </div>
            <div className="text-xs font-extrabold text-studio-ink">{activePlayer.name}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      id="turn-action-dock"
      className="safe-bottom safe-right pointer-events-auto fixed max-w-[348px]"
    >
      <div className="hud-panel flex flex-col gap-2 rounded-2xl px-3 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: activePlayer.color }}
            />
            <span className="text-xs font-extrabold text-studio-ink">{activePlayer.name}</span>
          </div>
          <span className="whitespace-nowrap text-[10px] font-bold uppercase tracking-wider text-studio-emerald">
            {phase === 'awaiting_roll'
              ? activePlayer.in_jail
                ? `Închisoare (${activePlayer.jail_turns}/3)`
                : 'Aruncă'
              : phase === 'rolling'
                ? 'Zaruri'
                : phase === 'moving'
                  ? 'Mutare'
                  : phase === 'action_required'
                    ? 'Acțiune'
                    : 'Gata'}
          </span>
        </div>

        {/* Phase: awaiting_roll */}
        {phase === 'awaiting_roll' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              id="btn-roll-dice"
              disabled={busy}
              onClick={onRollDice}
              className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-studio-emerald px-3 py-2 text-xs font-bold text-white transition hover:bg-studio-emeraldDark disabled:opacity-55"
            >
              <Dices className="h-4 w-4" />
              {activePlayer.in_jail ? 'Aruncă 2 zaruri' : 'Aruncă zarurile'}
            </button>

            {!activePlayer.in_jail && activePlayer.bus_tickets > 0 && (
              <button
                type="button"
                id="btn-use-bus-ticket"
                disabled={busy}
                onClick={onStartUseBusTicket}
                className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-studio-emerald/35 bg-studio-sage/80 px-2.5 py-2 text-[11px] font-bold text-studio-emerald transition hover:bg-studio-sage disabled:opacity-55"
                title="Folosește un Bilet de Autobuz în locul aruncării de zaruri"
              >
                <Bus className="h-3.5 w-3.5" />
                Autobuz (×{activePlayer.bus_tickets})
              </button>
            )}

            {activePlayer.in_jail && (
              <>
                <button
                  type="button"
                  disabled={busy || activePlayer.balance < JAIL_FINE_AMOUNT}
                  onClick={onJailPayFine}
                  className="inline-flex items-center gap-1 rounded-xl border border-studio-border bg-white px-2.5 py-2 text-[11px] font-bold text-studio-ink hover:bg-studio-sage/50 disabled:opacity-50"
                >
                  <BadgeDollarSign className="h-3.5 w-3.5 text-studio-emerald" />
                  M50
                </button>
                {activePlayer.get_out_of_jail_cards > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onJailUseCard}
                    className="inline-flex items-center gap-1 rounded-xl border border-studio-emerald/30 bg-studio-sage/60 px-2.5 py-2 text-[11px] font-bold text-studio-emerald hover:bg-studio-sage disabled:opacity-50"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Card ({activePlayer.get_out_of_jail_cards})
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {/* Phase: action_required */}
        {phase === 'action_required' && action?.type === 'utility_rent_roll' && (
          <button
            type="button"
            id="btn-roll-utility"
            disabled={busy}
            onClick={onUtilityRentRoll}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-55"
          >
            <Dices className="h-4 w-4" />
            Aruncă zarurile pentru chiria Utilității
          </button>
        )}

        {phase === 'action_required' && action?.type === 'choose_bus_destination' && (
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-studio-emerald/35 bg-studio-sage/75 px-2.5 py-1.5 text-[11px] font-bold text-studio-emerald">
              <Bus className="h-4 w-4 shrink-0" />
              Atinge un spațiu evidențiat pe latură (inclusiv colț)!
            </div>
            {action.fromStartOfTurn && (
              <button
                type="button"
                onClick={onCancelBusDestination}
                className="w-full rounded-lg border border-studio-border bg-white py-1 text-[10px] font-bold text-studio-muted hover:text-studio-ink"
              >
                Anulează și aruncă zarurile
              </button>
            )}
          </div>
        )}

        {phase === 'action_required' && action?.type === 'buy_or_auction' && (() => {
          const prop = PROPERTY_BY_KEY.get(action.propertyKey);
          const canAfford = activePlayer.balance >= action.price;
          return (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-studio-ink">
                {prop?.name ?? action.propertyKey} ·{' '}
                <span className="font-extrabold text-studio-emerald tabular-nums">
                  {formatMoney(action.price)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {canAfford ? (
                  <button
                    type="button"
                    id="btn-buy-property"
                    disabled={busy}
                    onClick={onBuyProperty}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-studio-emerald px-3 py-2 text-xs font-bold text-white hover:bg-studio-emeraldDark disabled:opacity-55"
                  >
                    Cumpără {formatMoney(action.price)}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onOpenSolvency(action.price, null, 'buy')}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-amber-600 px-2.5 py-2 text-[11px] font-bold text-white hover:bg-amber-700"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Fă rost de bani
                  </button>
                )}
                <button
                  type="button"
                  id="btn-start-auction"
                  disabled={busy}
                  onClick={() => onDeclineAuction(action.propertyKey)}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-studio-border bg-white px-3 py-2 text-xs font-bold text-studio-ink hover:bg-studio-sage/50 disabled:opacity-55"
                >
                  <Gavel className="h-3.5 w-3.5" />
                  Licitează
                </button>
              </div>
            </div>
          );
        })()}

        {phase === 'action_required' &&
          (action?.type === 'pay_rent' ||
            action?.type === 'pay_tax' ||
            action?.type === 'card_payment' ||
            action?.type === 'jail_mandatory_fine') && (() => {
            const creditorId = action.type === 'pay_rent' ? action.ownerPlayerId : null;
            const creditor = creditorId ? players.find((p) => p.id === creditorId) : null;
            const hasCash = activePlayer.balance >= action.amount;
            const label =
              action.type === 'pay_rent'
                ? `Chirie → ${creditor?.name ?? 'proprietar'}`
                : action.type === 'pay_tax'
                  ? 'Impozit pe venit'
                  : action.type === 'jail_mandatory_fine'
                    ? 'Amendă obligatorie Închisoare'
                    : action.description;

            return (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-studio-ink">{label}</div>
                {hasCash ? (
                  <button
                    type="button"
                    id="btn-pay-pending"
                    disabled={busy}
                    onClick={onPayPending}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#B91C1C] px-3 py-2 text-xs font-bold text-white hover:bg-[#991B1B] disabled:opacity-55"
                  >
                    <BadgeDollarSign className="h-4 w-4" />
                    Plătește {formatMoney(action.amount)}
                  </button>
                ) : (
                  <button
                    type="button"
                    id="btn-open-solvency"
                    onClick={() => onOpenSolvency(action.amount, creditorId, 'payment')}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700"
                  >
                    <ShieldAlert className="h-4 w-4" />
                    Fă rost de bani ({formatMoney(action.amount)})
                  </button>
                )}
              </div>
            );
          })()}

        {phase === 'action_required' && action?.type === 'birthday_choice' && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => onBirthdayChoice('cash')}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-studio-emerald px-3 py-2 text-xs font-bold text-white hover:bg-studio-emeraldDark"
            >
              <Gift className="h-3.5 w-3.5" />
              +M100
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onBirthdayChoice('bus_ticket')}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-studio-border bg-white px-3 py-2 text-xs font-bold text-studio-ink hover:bg-studio-sage/60"
            >
              <Bus className="h-3.5 w-3.5 text-studio-emerald" />
              +1 Autobuz
            </button>
          </div>
        )}

        {phase === 'action_required' && action?.type === 'choose_triple_destination' && (
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] font-bold text-amber-900">
            <MapPin className="h-4 w-4 shrink-0" />
            Triplă! Atinge orice spațiu de pe tabla 3D.
          </div>
        )}

        {phase === 'action_required' && action?.type === 'choose_auction_property' && (
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-900">
              <Gavel className="h-3.5 w-3.5 shrink-0" />
              Atinge o proprietate liberă pe tablă sau alege rapid:
            </div>
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) onChooseAuctionProperty(e.target.value);
              }}
              className="w-full rounded-xl border border-studio-border bg-white px-2.5 py-1.5 text-xs font-semibold text-studio-ink outline-none focus:border-studio-emerald"
            >
              <option value="" disabled>
                Selectează proprietate ({freeProperties.length} libere)
              </option>
              {freeProperties.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name} ({formatMoney(p.price ?? 0)})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Phase: awaiting_end_turn */}
        {phase === 'awaiting_end_turn' && (
          <button
            type="button"
            id="btn-end-turn"
            disabled={busy}
            onClick={onEndTurn}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-studio-emerald px-3.5 py-2 text-xs font-bold text-white transition hover:bg-studio-emeraldDark disabled:opacity-55"
          >
            <span>Încheie tura</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
