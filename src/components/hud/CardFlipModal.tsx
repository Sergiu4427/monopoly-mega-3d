import { useEffect, useState } from 'react';
import { Bus, Check, Dices, ShieldAlert, Sparkles } from 'lucide-react';
import { formatRepairsSummary } from '../../data/megaCards';
import { formatMoney } from '../../engine/megaRules';
import type { CardRevealPayload, PendingTurnAction } from '../../types/game';

interface CardFlipModalProps {
  reveal: CardRevealPayload | null;
  pendingAction: PendingTurnAction | null;
  canAct: boolean;
  busy: boolean;
  onAck: () => void;
  onPayOrChance: (choice: 'pay' | 'chance') => void;
  onBusTicketChoice: (choice: 'use_now' | 'keep') => void;
  onDismissPassive: () => void;
}

export function CardFlipModal({
  reveal,
  pendingAction,
  canAct,
  busy,
  onAck,
  onPayOrChance,
  onBusTicketChoice,
  onDismissPassive,
}: CardFlipModalProps) {
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (!reveal) {
      setFlipped(false);
      return;
    }
    setFlipped(false);
    const t = window.setTimeout(() => setFlipped(true), 80);
    return () => window.clearTimeout(t);
  }, [reveal?.revealId]);

  if (!reveal) return null;

  const isChance = reveal.deck === 'chance';
  const isCommunity = reveal.deck === 'community';
  const isBus = reveal.deck === 'bus';
  const isExpiryBus = isBus && Boolean(reveal.expiresOthers);

  const isAckPending = pendingAction?.type === 'card_ack' && pendingAction.reveal.revealId === reveal.revealId;
  const isPayOrChancePending =
    pendingAction?.type === 'card_pay_or_chance' && pendingAction.reveal.revealId === reveal.revealId;
  const isBusDrawnChoice =
    pendingAction?.type === 'bus_ticket_drawn_choice' &&
    pendingAction.reveal.revealId === reveal.revealId;

  const backBg = isExpiryBus
    ? 'bg-gradient-to-br from-[#9E1B1B] to-[#6D1313]'
    : isChance
      ? 'bg-gradient-to-br from-[#E07A2F] to-[#B8571A]'
      : isCommunity
        ? 'bg-gradient-to-br from-[#1D5C87] to-[#13405E]'
        : 'bg-gradient-to-br from-[#1D5B3A] to-[#123B25]';

  const headerBg = isExpiryBus
    ? 'bg-[#9E1B1B] text-white'
    : isChance
      ? 'bg-[#E07A2F] text-white'
      : isCommunity
        ? 'bg-[#1D5C87] text-white'
        : 'bg-[#1D5B3A] text-white';

  const deckLabel = isExpiryBus
    ? 'Bilet de Autobuz · Expirare'
    : isChance
      ? 'Șansă'
      : isCommunity
        ? 'Cufărul Comunității'
        : 'Bilet de Autobuz';

  return (
    <div
      id="card-flip-modal"
      role="dialog"
      aria-modal="true"
      aria-label={deckLabel}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
    >
      <div className="card-flip-scene h-[270px] w-full max-w-[392px] sm:h-[282px]">
        <div className={`card-flip-inner ${flipped ? 'is-flipped' : ''}`}>
          {/* Back face */}
          <div
            className={`card-face flex flex-col items-center justify-center rounded-3xl border-4 border-[#F6F5F0] p-6 text-white shadow-card ${backBg}`}
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-white/50 bg-white/15 text-4xl font-extrabold">
              {isChance ? '?' : isBus ? <Bus className="h-9 w-9" /> : <Sparkles className="h-9 w-9" />}
            </div>
            <div className="mt-3 text-lg font-extrabold uppercase tracking-widest">
              {deckLabel}
            </div>
          </div>

          {/* Front face */}
          <div className="card-face card-face-front flex flex-col overflow-hidden rounded-3xl border-2 border-studio-border bg-white shadow-card">
            <div className={`flex items-center justify-between gap-2 px-4 py-2.5 ${headerBg}`}>
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
                {isBus ? <Bus className="h-4 w-4" /> : isChance ? <Dices className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                {deckLabel}
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: reveal.drawnByColor }}
                />
                {reveal.drawnByName}
              </span>
            </div>

            <div className="flex flex-1 flex-col justify-between p-4 text-center">
              <div className="my-auto space-y-2">
                {isExpiryBus && (
                  <div className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[10px] font-extrabold text-red-700 border border-red-200">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Toate celelalte bilete expiră!
                  </div>
                )}

                <h3 className="text-sm font-extrabold leading-snug text-studio-ink">
                  {reveal.title}
                </h3>

                <p className="text-xs leading-relaxed text-studio-muted">{reveal.text}</p>

                {reveal.repairsBreakdown && (
                  <div className="rounded-xl border border-studio-border bg-studio-cream px-3 py-2 text-[11px] font-bold text-studio-emerald tabular-nums">
                    {formatRepairsSummary(reveal.repairsBreakdown)}
                  </div>
                )}
              </div>

              <div className="mt-3">
                {isPayOrChancePending && canAct && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      id="btn-card-pay-10"
                      disabled={busy}
                      onClick={() => onPayOrChance('pay')}
                      className="rounded-xl bg-[#B91C1C] px-3 py-2 text-xs font-bold text-white hover:bg-[#991B1B] disabled:opacity-55"
                    >
                      Plătește {formatMoney(pendingAction.amount)}
                    </button>
                    <button
                      type="button"
                      id="btn-card-draw-chance"
                      disabled={busy}
                      onClick={() => onPayOrChance('chance')}
                      className="rounded-xl bg-[#E07A2F] px-3 py-2 text-xs font-bold text-white hover:bg-[#C7651F] disabled:opacity-55"
                    >
                      Trage Șansă
                    </button>
                  </div>
                )}

                {isBusDrawnChoice && canAct && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      id="btn-bus-use-now"
                      disabled={busy}
                      onClick={() => onBusTicketChoice('use_now')}
                      className="rounded-xl bg-studio-emerald px-3 py-2 text-xs font-bold text-white hover:bg-studio-emeraldDark disabled:opacity-55"
                    >
                      Folosește acum
                    </button>
                    <button
                      type="button"
                      id="btn-bus-keep"
                      disabled={busy}
                      onClick={() => onBusTicketChoice('keep')}
                      className="rounded-xl border border-studio-border bg-studio-cream px-3 py-2 text-xs font-bold text-studio-ink hover:bg-studio-sage/50 disabled:opacity-55"
                    >
                      Păstrează
                    </button>
                  </div>
                )}

                {isAckPending && canAct && (
                  <button
                    type="button"
                    id="btn-card-ack"
                    disabled={busy}
                    onClick={onAck}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-studio-emerald px-4 py-2 text-xs font-bold text-white hover:bg-studio-emeraldDark disabled:opacity-55"
                  >
                    <Check className="h-4 w-4" />
                    {reveal.repairsBreakdown && reveal.repairsBreakdown.total > 0
                      ? `Continuă (${formatMoney(reveal.repairsBreakdown.total)})`
                      : 'Aplică efectul'}
                  </button>
                )}

                {(!canAct || !reveal.requiresAck) && (
                  <button
                    type="button"
                    onClick={onDismissPassive}
                    className="w-full rounded-xl border border-studio-border bg-studio-cream px-4 py-2 text-xs font-bold text-studio-ink hover:bg-studio-sage/40"
                  >
                    Închide
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
