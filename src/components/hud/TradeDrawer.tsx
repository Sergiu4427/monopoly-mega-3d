import { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, KeyRound, Send, X } from 'lucide-react';
import { PROPERTY_BY_KEY } from '../../data/megaRomaniaBoard';
import { formatMoney, isPropertyTradable } from '../../engine/megaRules';
import { getBackendMode, type CreateTradeInput } from '../../services/gameRepository';
import type { RoomSnapshot } from '../../types/game';
import { TokenIcon } from '../icons/TokenIcons';

interface TradeDrawerProps {
  open: boolean;
  snapshot: RoomSnapshot;
  localPlayerId: string | null;
  onCreateTrade: (input: CreateTradeInput) => Promise<void>;
  onAcceptTrade: (tradeId: string) => Promise<void>;
  onRejectTrade: (tradeId: string) => Promise<void>;
  onCancelTrade: (tradeId: string) => Promise<void>;
  onClose: () => void;
}

export function TradeDrawer({
  open,
  snapshot,
  localPlayerId,
  onCreateTrade,
  onAcceptTrade,
  onRejectTrade,
  onCancelTrade,
  onClose,
}: TradeDrawerProps) {
  const isDemo = getBackendMode() === 'demo';
  const alive = useMemo(
    () => snapshot.players.filter((p) => !p.is_bankrupt),
    [snapshot.players],
  );

  const [tab, setTab] = useState<'new' | 'pending'>('pending');
  const [actorId, setActorId] = useState<string>(localPlayerId ?? alive[0]?.id ?? '');
  const effectiveActorId = isDemo ? actorId || alive[0]?.id || '' : localPlayerId ?? alive[0]?.id ?? '';
  const fromPlayer = alive.find((p) => p.id === effectiveActorId) ?? alive[0];

  const [targetId, setTargetId] = useState<string>(
    () => alive.find((p) => p.id !== fromPlayer?.id)?.id ?? '',
  );
  const toPlayer = alive.find((p) => p.id === targetId && p.id !== fromPlayer?.id) ??
    alive.find((p) => p.id !== fromPlayer?.id);

  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [offerProps, setOfferProps] = useState<string[]>([]);
  const [requestProps, setRequestProps] = useState<string[]>([]);
  const [offerJail, setOfferJail] = useState(0);
  const [requestJail, setRequestJail] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open || !fromPlayer) return null;

  const fromTradable = snapshot.properties.filter(
    (p) => p.owner_player_id === fromPlayer.id && isPropertyTradable(p.property_key, fromPlayer.id, snapshot.properties).allowed,
  );
  const toTradable = toPlayer
    ? snapshot.properties.filter(
        (p) => p.owner_player_id === toPlayer.id && isPropertyTradable(p.property_key, toPlayer.id, snapshot.properties).allowed,
      )
    : [];

  const pendingTrades = snapshot.trades.filter((t) => t.status === 'pending');

  const toggleProp = (list: string[], setList: (next: string[]) => void, key: string) => {
    setList(list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toPlayer) return;
    setError(null);
    setBusy(true);
    try {
      await onCreateTrade({
        fromPlayerId: fromPlayer.id,
        toPlayerId: toPlayer.id,
        offerCash,
        requestCash,
        offerProperties: offerProps,
        requestProperties: requestProps,
        offerJailCards: offerJail,
        requestJailCards: requestJail,
      });
      setOfferCash(0);
      setRequestCash(0);
      setOfferProps([]);
      setRequestProps([]);
      setOfferJail(0);
      setRequestJail(0);
      setTab('pending');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eroare la trimiterea ofertei.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside
      id="trade-drawer"
      className="safe-top safe-right fixed z-40 flex max-h-[calc(100vh-1rem)] w-[332px] flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-cream/95 shadow-card backdrop-blur-md"
    >
      <div className="flex items-center justify-between bg-studio-emerald px-3.5 py-2.5 text-white">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
          <ArrowLeftRight className="h-4 w-4" />
          Schimburi Live
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25"
          aria-label="Închide schimburi"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1 bg-white/70 p-1.5 border-b border-studio-border">
        <button
          type="button"
          id="tab-trade-pending"
          onClick={() => setTab('pending')}
          className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
            tab === 'pending' ? 'bg-studio-emerald text-white' : 'text-studio-muted hover:text-studio-ink'
          }`}
        >
          Oferte active ({pendingTrades.length})
        </button>
        <button
          type="button"
          id="tab-trade-new"
          onClick={() => setTab('new')}
          className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
            tab === 'new' ? 'bg-studio-emerald text-white' : 'text-studio-muted hover:text-studio-ink'
          }`}
        >
          Ofertă nouă
        </button>
      </div>

      {isDemo && (
        <div className="flex items-center justify-between gap-2 border-b border-studio-border bg-studio-sage/40 px-3 py-1.5 text-[10px]">
          <span className="font-bold uppercase tracking-wider text-studio-emerald">Perspectivă Demo:</span>
          <select
            id="select-trade-actor"
            value={fromPlayer.id}
            onChange={(e) => {
              setActorId(e.target.value);
              setOfferProps([]);
              setOfferJail(0);
            }}
            className="rounded-lg border border-studio-border bg-white px-2 py-0.5 text-[11px] font-bold text-studio-ink outline-none"
          >
            {alive.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({formatMoney(p.balance)})
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 text-xs">
        {error && (
          <p className="mb-2 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700">
            {error}
          </p>
        )}

        {tab === 'pending' ? (
          <div className="space-y-2">
            {pendingTrades.length === 0 ? (
              <div className="rounded-xl border border-dashed border-studio-border bg-white p-5 text-center text-[11px] text-studio-muted">
                Nu există oferte de schimb în așteptare.
              </div>
            ) : (
              pendingTrades.map((trade) => {
                const sender = snapshot.players.find((p) => p.id === trade.from_player_id);
                const receiver = snapshot.players.find((p) => p.id === trade.to_player_id);
                const canRespond = isDemo || receiver?.id === localPlayerId;
                const canCancel = isDemo || sender?.id === localPlayerId;
                return (
                  <div
                    key={trade.id}
                    className="space-y-2 rounded-xl border border-studio-border bg-white p-2.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-extrabold text-studio-ink">
                      <span>
                        {sender?.name} → {receiver?.name}
                      </span>
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] uppercase text-amber-800">
                        În așteptare
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <div className="rounded-lg bg-studio-cream p-1.5">
                        <div className="font-bold text-studio-muted">Oferă ({sender?.name})</div>
                        {trade.offer_cash > 0 && <div className="font-extrabold text-studio-emerald tabular-nums">{formatMoney(trade.offer_cash)}</div>}
                        {trade.offer_properties.map((k) => (
                          <div key={k} className="truncate font-semibold">
                            {PROPERTY_BY_KEY.get(k)?.shortName.replace('\n', ' ') ?? k}
                          </div>
                        ))}
                        {trade.offer_jail_cards > 0 && (
                          <div className="inline-flex items-center gap-0.5 font-semibold text-amber-800">
                            <KeyRound className="h-2.5 w-2.5" /> {trade.offer_jail_cards}× Ieșire Gratis
                          </div>
                        )}
                      </div>
                      <div className="rounded-lg bg-studio-cream p-1.5">
                        <div className="font-bold text-studio-muted">Cere ({receiver?.name})</div>
                        {trade.request_cash > 0 && <div className="font-extrabold text-studio-emerald tabular-nums">{formatMoney(trade.request_cash)}</div>}
                        {trade.request_properties.map((k) => (
                          <div key={k} className="truncate font-semibold">
                            {PROPERTY_BY_KEY.get(k)?.shortName.replace('\n', ' ') ?? k}
                          </div>
                        ))}
                        {trade.request_jail_cards > 0 && (
                          <div className="inline-flex items-center gap-0.5 font-semibold text-amber-800">
                            <KeyRound className="h-2.5 w-2.5" /> {trade.request_jail_cards}× Ieșire Gratis
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {canRespond && (
                        <>
                          <button
                            type="button"
                            id="btn-trade-accept"
                            disabled={busy}
                            onClick={() => {
                              setBusy(true);
                              setError(null);
                              void onAcceptTrade(trade.id)
                                .catch((err) => setError(err instanceof Error ? err.message : 'Eroare.'))
                                .finally(() => setBusy(false));
                            }}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-studio-emerald py-1.5 text-[11px] font-bold text-white hover:bg-studio-emeraldDark"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Acceptă
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void onRejectTrade(trade.id)}
                            className="flex-1 rounded-lg border border-studio-border bg-studio-cream py-1.5 text-[11px] font-bold text-studio-ink hover:bg-red-50"
                          >
                            Refuză
                          </button>
                        </>
                      )}
                      {canCancel && !canRespond && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onCancelTrade(trade.id)}
                          className="w-full rounded-lg border border-studio-border bg-studio-cream py-1.5 text-[11px] font-bold text-studio-muted"
                        >
                          Anulează oferta
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2.5">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-studio-muted">
                Partener
              </span>
              <select
                value={toPlayer?.id ?? ''}
                onChange={(e) => {
                  setTargetId(e.target.value);
                  setRequestProps([]);
                  setRequestJail(0);
                }}
                className="mt-1 w-full rounded-xl border border-studio-border bg-white px-2.5 py-1.5 text-xs font-bold text-studio-ink outline-none focus:border-studio-emerald"
              >
                {alive
                  .filter((p) => p.id !== fromPlayer.id)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatMoney(p.balance)})
                    </option>
                  ))}
              </select>
            </div>

            {toPlayer && (
              <div className="grid grid-cols-2 gap-2">
                {/* Offer column */}
                <div className="space-y-1.5 rounded-xl border border-studio-border bg-white p-2">
                  <div className="flex items-center gap-1 text-[10px] font-extrabold text-studio-ink">
                    <span
                      className="flex h-4 w-4 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: fromPlayer.color }}
                    >
                      <TokenIcon type={fromPlayer.token_type} className="h-2.5 w-2.5" />
                    </span>
                    Oferi
                  </div>
                  <input
                    id="input-trade-offer-cash"
                    type="number"
                    min={0}
                    max={fromPlayer.balance}
                    value={offerCash}
                    onChange={(e) => setOfferCash(Number(e.target.value) || 0)}
                    placeholder="Bani M"
                    className="w-full rounded-lg border border-studio-border bg-studio-cream px-2 py-1 text-[11px] font-bold tabular-nums outline-none"
                  />
                  {fromPlayer.get_out_of_jail_cards > 0 && (
                    <label className="flex items-center gap-1 text-[10px] font-semibold">
                      <input
                        id="chk-trade-offer-jail"
                        type="checkbox"
                        checked={offerJail > 0}
                        onChange={(e) => setOfferJail(e.target.checked ? 1 : 0)}
                        className="accent-studio-emerald"
                      />
                      Ieșire Gratis ({fromPlayer.get_out_of_jail_cards})
                    </label>
                  )}
                  <div className="max-h-24 space-y-1 overflow-y-auto">
                    {fromTradable.map((prop) => {
                      const sp = PROPERTY_BY_KEY.get(prop.property_key);
                      const checked = offerProps.includes(prop.property_key);
                      return (
                        <label
                          key={prop.property_key}
                          className={`flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[10px] ${
                            checked ? 'bg-studio-sage font-bold text-studio-emerald' : ''
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleProp(offerProps, setOfferProps, prop.property_key)}
                            className="accent-studio-emerald"
                          />
                          <span className="truncate">{sp?.shortName.replace('\n', ' ')}</span>
                        </label>
                      );
                    })}
                    {fromTradable.length === 0 && (
                      <div className="text-[9px] text-studio-muted">Nicio proprietate fără clădiri</div>
                    )}
                  </div>
                </div>

                {/* Request column */}
                <div className="space-y-1.5 rounded-xl border border-studio-border bg-white p-2">
                  <div className="flex items-center gap-1 text-[10px] font-extrabold text-studio-ink">
                    <span
                      className="flex h-4 w-4 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: toPlayer.color }}
                    >
                      <TokenIcon type={toPlayer.token_type} className="h-2.5 w-2.5" />
                    </span>
                    Ceri
                  </div>
                  <input
                    id="input-trade-req-cash"
                    type="number"
                    min={0}
                    max={toPlayer.balance}
                    value={requestCash}
                    onChange={(e) => setRequestCash(Number(e.target.value) || 0)}
                    placeholder="Bani M"
                    className="w-full rounded-lg border border-studio-border bg-studio-cream px-2 py-1 text-[11px] font-bold tabular-nums outline-none"
                  />
                  {toPlayer.get_out_of_jail_cards > 0 && (
                    <label className="flex items-center gap-1 text-[10px] font-semibold">
                      <input
                        type="checkbox"
                        checked={requestJail > 0}
                        onChange={(e) => setRequestJail(e.target.checked ? 1 : 0)}
                        className="accent-studio-emerald"
                      />
                      Ieșire Gratis ({toPlayer.get_out_of_jail_cards})
                    </label>
                  )}
                  <div className="max-h-24 space-y-1 overflow-y-auto">
                    {toTradable.map((prop) => {
                      const sp = PROPERTY_BY_KEY.get(prop.property_key);
                      const checked = requestProps.includes(prop.property_key);
                      return (
                        <label
                          key={prop.property_key}
                          className={`flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[10px] ${
                            checked ? 'bg-studio-sage font-bold text-studio-emerald' : ''
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleProp(requestProps, setRequestProps, prop.property_key)}
                            className="accent-studio-emerald"
                          />
                          <span className="truncate">{sp?.shortName.replace('\n', ' ')}</span>
                        </label>
                      );
                    })}
                    {toTradable.length === 0 && (
                      <div className="text-[9px] text-studio-muted">Nicio proprietate fără clădiri</div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              id="btn-trade-send"
              disabled={busy || !toPlayer}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-studio-emerald py-2 text-xs font-bold text-white hover:bg-studio-emeraldDark disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Trimite oferta
            </button>
          </form>
        )}
      </div>
    </aside>
  );
}
