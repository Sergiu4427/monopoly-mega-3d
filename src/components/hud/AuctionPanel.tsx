import { useEffect, useRef, useState } from 'react';
import { Clock, Gavel, ShieldAlert, Zap } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { COLOR_GROUP_META, PROPERTY_BY_KEY } from '../../data/megaRomaniaBoard';
import { formatMoney } from '../../engine/megaRules';
import { getBackendMode } from '../../services/gameRepository';
import type { AuctionRecord, PlayerRecord, RoomSnapshot } from '../../types/game';

interface AuctionPanelProps {
  snapshot: RoomSnapshot;
  auction: AuctionRecord;
  localPlayerId: string | null;
  onBid: (playerId: string, amount: number) => Promise<void>;
  onPass: (playerId: string) => Promise<void>;
  onExtend30s: (playerId: string) => Promise<void>;
  onAutoLiquidate: (playerId: string, targetCash: number) => Promise<void>;
  onOpenManualSolvency: (playerId: string, targetCash: number) => void;
  onFinalize: () => Promise<void>;
}

export function AuctionPanel({
  snapshot,
  auction,
  localPlayerId,
  onBid,
  onPass,
  onExtend30s,
  onAutoLiquidate,
  onOpenManualSolvency,
  onFinalize,
}: AuctionPanelProps) {
  const isDemo = getBackendMode() === 'demo';
  const alivePlayers = snapshot.players.filter((p) => !p.is_bankrupt);
  const [demoActorId, setDemoActorId] = useState<string>(
    localPlayerId ?? alivePlayers[0]?.id ?? '',
  );
  const actorId = isDemo ? demoActorId : localPlayerId ?? alivePlayers[0]?.id ?? '';
  const actor: PlayerRecord | undefined = alivePlayers.find((p) => p.id === actorId);

  const [manualBid, setManualBid] = useState<string>(String(auction.current_bid + 20));
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, new Date(auction.ends_at).getTime() - Date.now()),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const finalizingRef = useRef(false);
  const lastTickSecRef = useRef<number | null>(null);

  useEffect(() => {
    setManualBid(String(auction.current_bid + 20));
    lastTickSecRef.current = null;
  }, [auction.current_bid]);

  useEffect(() => {
    finalizingRef.current = false;
    lastTickSecRef.current = null;
  }, [auction.id]);

  useEffect(() => {
    const tick = () => {
      const left = Math.max(0, new Date(auction.ends_at).getTime() - Date.now());
      setRemainingMs(left);
      const secCeil = Math.ceil(left / 1000);
      if (left > 0 && secCeil <= 3 && secCeil >= 1 && lastTickSecRef.current !== secCeil) {
        lastTickSecRef.current = secCeil;
        soundEngine.playSfx('auction_tick');
      }
      if (left <= 0 && !finalizingRef.current) {
        finalizingRef.current = true;
        void onFinalize();
      }
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [auction.ends_at, onFinalize]);

  const space = PROPERTY_BY_KEY.get(auction.property_key);
  const groupMeta = space?.colorGroup ? COLOR_GROUP_META[space.colorGroup] : null;
  const leader = auction.highest_bidder_player_id
    ? snapshot.players.find((p) => p.id === auction.highest_bidder_player_id)
    : null;
  const hasPassed = actor ? auction.passed_player_ids.includes(actor.id) : true;
  const alreadyExtended =
    snapshot.game.dice_state.auctionMeta?.auctionId === auction.id &&
    Boolean(actor && snapshot.game.dice_state.auctionMeta.extendedByPlayerIds.includes(actor.id));

  const tryBid = async (amount: number) => {
    if (!actor) return;
    setError(null);
    setBusy(true);
    try {
      await onBid(actor.id, amount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ofertă invalidă.');
    } finally {
      setBusy(false);
    }
  };

  const handleManualExtend = async () => {
    if (!actor) return;
    setError(null);
    setBusy(true);
    try {
      await onExtend30s(actor.id);
      const target = Math.max(auction.current_bid + 10, Number(manualBid) || auction.current_bid + 10);
      onOpenManualSolvency(actor.id, target);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nu se poate prelungi acum.');
    } finally {
      setBusy(false);
    }
  };

  const handleAutoRaise = async () => {
    if (!actor) return;
    setError(null);
    setBusy(true);
    try {
      const target = Math.max(auction.current_bid + 10, Number(manualBid) || auction.current_bid + 10);
      await onAutoLiquidate(actor.id, target);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nu s-au putut lichida active.');
    } finally {
      setBusy(false);
    }
  };

  const seconds = (remainingMs / 1000).toFixed(1);

  return (
    <div
      id="auction-panel"
      role="dialog"
      aria-modal="false"
      aria-label="Licitație live"
      className="safe-bottom safe-right pointer-events-auto fixed z-40 w-[332px] overflow-hidden rounded-2xl border border-studio-border bg-studio-cream/95 shadow-card backdrop-blur-md"
    >
      <div
        className="flex items-center justify-between gap-2 px-3.5 py-2.5"
        style={{
          backgroundColor: groupMeta ? groupMeta.hex : '#1D5B3A',
          color: groupMeta ? groupMeta.textHex : '#FFFFFF',
        }}
      >
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider opacity-90">
            <Gavel className="h-3 w-3" />
            Licitație Live
          </div>
          <div className="truncate text-sm font-extrabold">{space?.name ?? auction.property_key}</div>
        </div>
        <div
          className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-extrabold tabular-nums ${
            remainingMs <= 3500 ? 'bg-red-700 text-white' : 'bg-black/20 text-current'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          {seconds}s
        </div>
      </div>

      <div className="space-y-2.5 p-3 text-xs">
        <div className="flex items-center justify-between rounded-xl border border-studio-border bg-white px-3 py-2">
          <div>
            <div className="text-[10px] font-semibold uppercase text-studio-muted">Ofertă maximă</div>
            <div className="text-base font-extrabold text-studio-emerald tabular-nums">
              {formatMoney(auction.current_bid)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-semibold uppercase text-studio-muted">Lider</div>
            <div className="text-xs font-extrabold text-studio-ink">
              {leader ? leader.name : 'Nicio ofertă'}
            </div>
          </div>
        </div>

        {isDemo && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-studio-muted">
              Licitezi ca:
            </span>
            <select
              value={actorId}
              onChange={(e) => setDemoActorId(e.target.value)}
              className="rounded-lg border border-studio-border bg-white px-2 py-1 text-[11px] font-bold text-studio-ink outline-none"
            >
              {alivePlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatMoney(p.balance)})
                  {auction.passed_player_ids.includes(p.id) ? ' · Retras' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5">
          {[10, 50, 100].map((inc) => (
            <button
              key={inc}
              type="button"
              disabled={busy || hasPassed || !actor}
              onClick={() => void tryBid(auction.current_bid + inc)}
              className="rounded-xl border border-studio-emerald/25 bg-studio-sage/65 py-1.5 text-xs font-extrabold text-studio-emerald tabular-nums transition hover:bg-studio-sage disabled:opacity-45"
            >
              +M{inc}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={auction.current_bid + 1}
            value={manualBid}
            onChange={(e) => setManualBid(e.target.value)}
            className="w-24 rounded-xl border border-studio-border bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums outline-none focus:border-studio-emerald"
          />
          <button
            type="button"
            disabled={busy || hasPassed || !actor}
            onClick={() => void tryBid(Number(manualBid))}
            className="flex-1 rounded-xl bg-studio-emerald px-3 py-1.5 text-xs font-bold text-white hover:bg-studio-emeraldDark disabled:opacity-45"
          >
            Licitează
          </button>
          <button
            type="button"
            id="btn-auction-pass"
            disabled={busy || hasPassed || !actor}
            onClick={() => actor && void onPass(actor.id)}
            className="rounded-xl border border-studio-border bg-white px-2.5 py-1.5 text-[11px] font-bold text-studio-ink hover:bg-stone-100 disabled:opacity-45"
          >
            Fold
          </button>
        </div>

        {/* Raise money inside auction */}
        <div className="flex items-center gap-1.5 border-t border-studio-border pt-2">
          <button
            type="button"
            disabled={busy || hasPassed || !actor}
            onClick={() => void handleAutoRaise()}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2 py-1.5 text-[10px] font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-45"
          >
            <Zap className="h-3 w-3" />
            Bani Automat
          </button>
          <button
            type="button"
            disabled={busy || hasPassed || !actor || alreadyExtended}
            onClick={() => void handleManualExtend()}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-studio-border bg-white px-2 py-1.5 text-[10px] font-bold text-studio-ink hover:bg-studio-cream disabled:opacity-45"
          >
            <ShieldAlert className="h-3 w-3 text-amber-700" />
            {alreadyExtended ? '+30s folosit' : 'Manual (+30s)'}
          </button>
        </div>

        {error && (
          <p className="rounded-lg bg-red-50 px-2 py-1 text-[10px] font-semibold text-red-700">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
