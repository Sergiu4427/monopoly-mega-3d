import { ArrowDown, ArrowUp, Building2, Lock, Unlock, X } from 'lucide-react';
import { COLOR_GROUP_META, DEPOT_COST, SPACE_BY_INDEX } from '../../data/megaRomaniaBoard';
import {
  calculateRent,
  canBuildDepot,
  canBuildOnStreet,
  canMortgageProperty,
  canSellBuildingOnStreet,
  canSellDepot,
  canUnmortgageProperty,
  formatMoney,
  getBuildingLabel,
} from '../../engine/megaRules';
import type { PropertyManageAction } from '../../engine/turnEngine';
import type { PlayerRecord, PropertyStateRecord } from '../../types/game';
import { TokenIcon } from '../icons/TokenIcons';

interface TitleDeedDrawerProps {
  spaceIndex: number | null;
  properties: PropertyStateRecord[];
  players: PlayerRecord[];
  actorPlayerId: string | null;
  busy?: boolean;
  onManageProperty?: (playerId: string, propertyKey: string, action: PropertyManageAction) => void;
  onClose: () => void;
}

export function TitleDeedDrawer({
  spaceIndex,
  properties,
  players,
  actorPlayerId,
  busy = false,
  onManageProperty,
  onClose,
}: TitleDeedDrawerProps) {
  if (spaceIndex === null) return null;
  const space = SPACE_BY_INDEX.get(spaceIndex);
  if (!space) return null;

  const propState = properties.find((p) => p.property_key === space.key);
  const owner = propState?.owner_player_id
    ? players.find((p) => p.id === propState.owner_player_id) ?? null
    : null;
  const occupants = players.filter((p) => p.position === space.index && !p.is_bankrupt);
  const groupMeta = space.colorGroup ? COLOR_GROUP_META[space.colorGroup] : null;
  const currentRent = owner && space.rents ? calculateRent(space.key, properties, 7) : null;

  const canManage = Boolean(owner && actorPlayerId && owner.id === actorPlayerId && onManageProperty);
  const buildStreet = canManage && space.kind === 'street' ? canBuildOnStreet(space.key, owner!.id, properties) : null;
  const sellStreet = canManage && space.kind === 'street' ? canSellBuildingOnStreet(space.key, owner!.id, properties) : null;
  const buildDepotCheck = canManage && space.kind === 'airport' ? canBuildDepot(space.key, owner!.id, properties) : null;
  const sellDepotCheck = canManage && space.kind === 'airport' ? canSellDepot(space.key, owner!.id, properties) : null;
  const mortgageCheck = canManage ? canMortgageProperty(space.key, owner!.id, properties) : null;
  const unmortgageCheck = canManage && owner ? canUnmortgageProperty(space.key, owner.id, properties, owner.balance) : null;

  return (
    <aside
      id="title-deed-drawer"
      className="safe-top safe-right fixed z-30 flex max-h-[calc(100vh-1rem)] w-[276px] flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-cream/95 shadow-card backdrop-blur-md"
    >
      <div
        className="flex items-start justify-between gap-2 px-3.5 py-2.5"
        style={{
          backgroundColor: groupMeta ? groupMeta.hex : '#1D5B3A',
          color: groupMeta ? groupMeta.textHex : '#FFFFFF',
        }}
      >
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider opacity-85">
            {groupMeta
              ? `${groupMeta.label} · ${groupMeta.city}`
              : space.kind === 'airport'
                ? 'Aeroport'
                : space.kind === 'utility'
                  ? 'Utilitate publică'
                  : `Spațiul ${space.index}`}
          </p>
          <h3 className="mt-0.5 text-sm font-extrabold leading-snug">{space.name}</h3>
        </div>
        <button
          type="button"
          id="btn-close-title-deed"
          onClick={onClose}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-black/15 transition hover:bg-black/25"
          aria-label="Închide detalii proprietate"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
        <p className="leading-relaxed text-studio-muted">{space.description}</p>

        {space.price !== undefined && (
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-studio-border bg-white px-2.5 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-studio-muted">Preț</div>
              <div className="text-sm font-extrabold text-studio-emerald tabular-nums">
                {formatMoney(space.price)}
              </div>
            </div>
            <div className="rounded-xl border border-studio-border bg-white px-2.5 py-1.5">
              <div className="text-[10px] font-semibold uppercase text-studio-muted">Ipotecă</div>
              <div className="text-sm font-extrabold text-studio-ink tabular-nums">
                {formatMoney(space.mortgageValue ?? 0)}
              </div>
            </div>
          </div>
        )}

        {owner && propState && (
          <div className="rounded-xl border border-studio-border bg-white p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-studio-ink">
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: owner.color }}
                >
                  <TokenIcon type={owner.token_type} className="h-3 w-3" />
                </span>
                {owner.name}
              </span>
              {propState.is_mortgaged && (
                <span className="inline-flex items-center gap-1 rounded-md bg-stone-200 px-1.5 py-0.5 text-[10px] font-bold text-stone-700">
                  <Lock className="h-3 w-3" />
                  Ipotecat
                </span>
              )}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-studio-border pt-2 text-[11px]">
              <span className="inline-flex items-center gap-1 text-studio-muted">
                <Building2 className="h-3.5 w-3.5" />
                {space.kind === 'airport'
                  ? propState.has_depot
                    ? 'Cu Depozit (2×)'
                    : 'Fără Depozit'
                  : getBuildingLabel(propState.houses)}
              </span>
              {currentRent !== null && (
                <span className="font-bold text-studio-emerald tabular-nums">
                  Chirie: {formatMoney(currentRent)}
                </span>
              )}
            </div>

            {/* Direct property management controls */}
            {canManage && (
              <div className="mt-2.5 space-y-1.5 border-t border-studio-border pt-2.5">
                {space.kind === 'street' && buildStreet && sellStreet && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      id="btn-build-property"
                      disabled={busy || !buildStreet.allowed || owner.balance < (space.houseCost ?? 0)}
                      onClick={() => onManageProperty!(owner.id, space.key, 'build')}
                      title={buildStreet.reason}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-studio-emerald px-2 py-1.5 text-[10px] font-bold text-white hover:bg-studio-emeraldDark disabled:opacity-45"
                    >
                      <ArrowUp className="h-3 w-3" />
                      {buildStreet.targetLevel === 6
                        ? 'Zgârie-nori'
                        : buildStreet.targetLevel === 5
                          ? 'Hotel'
                          : 'Casă'}{' '}
                      (-M{space.houseCost})
                    </button>
                    <button
                      type="button"
                      disabled={busy || !sellStreet.allowed}
                      onClick={() => onManageProperty!(owner.id, space.key, 'sell_building')}
                      title={sellStreet.reason}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-studio-border bg-studio-cream px-2 py-1.5 text-[10px] font-bold text-studio-ink hover:bg-stone-200 disabled:opacity-45"
                    >
                      <ArrowDown className="h-3 w-3" />
                      Vinde (+M{Math.floor((space.houseCost ?? 0) / 2)})
                    </button>
                  </div>
                )}

                {space.kind === 'airport' && buildDepotCheck && sellDepotCheck && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={busy || !buildDepotCheck.allowed || owner.balance < (space.depotCost ?? DEPOT_COST)}
                      onClick={() => onManageProperty!(owner.id, space.key, 'build_depot')}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-studio-emerald px-2 py-1.5 text-[10px] font-bold text-white hover:bg-studio-emeraldDark disabled:opacity-45"
                    >
                      <ArrowUp className="h-3 w-3" />
                      Depozit (-M{space.depotCost ?? DEPOT_COST})
                    </button>
                    <button
                      type="button"
                      disabled={busy || !sellDepotCheck.allowed}
                      onClick={() => onManageProperty!(owner.id, space.key, 'sell_depot')}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-studio-border bg-studio-cream px-2 py-1.5 text-[10px] font-bold text-studio-ink disabled:opacity-45"
                    >
                      <ArrowDown className="h-3 w-3" />
                      Vinde (+M50)
                    </button>
                  </div>
                )}

                {!propState.is_mortgaged ? (
                  <button
                    type="button"
                    id="btn-mortgage-property"
                    disabled={busy || !mortgageCheck?.allowed}
                    onClick={() => onManageProperty!(owner.id, space.key, 'mortgage')}
                    title={mortgageCheck?.reason}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-studio-border bg-studio-cream px-2 py-1.5 text-[10px] font-bold text-studio-ink hover:bg-amber-50 disabled:opacity-45"
                  >
                    <Lock className="h-3 w-3" />
                    Ipotechează (+{formatMoney(space.mortgageValue ?? 0)})
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy || !unmortgageCheck?.allowed}
                    onClick={() => onManageProperty!(owner.id, space.key, 'unmortgage')}
                    title={unmortgageCheck?.reason}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-studio-emerald/30 bg-studio-sage/60 px-2 py-1.5 text-[10px] font-bold text-studio-emerald hover:bg-studio-sage disabled:opacity-45"
                  >
                    <Unlock className="h-3 w-3" />
                    Răscumpără (-{formatMoney(unmortgageCheck?.cost ?? 0)})
                  </button>
                )}

                {buildStreet && !buildStreet.allowed && buildStreet.reason && (
                  <p className="text-[10px] leading-snug text-studio-muted">{buildStreet.reason}</p>
                )}
              </div>
            )}
          </div>
        )}

        {space.kind === 'street' && space.rents && (
          <div className="overflow-hidden rounded-xl border border-studio-border bg-white">
            {[
              ['Teren gol', space.rents[0]],
              ['Majoritate (2×)', space.rents[0] * 2],
              ['Monopol complet (3×)', space.rents[0] * 3],
              ['1 Casă', space.rents[1]],
              ['2 Case', space.rents[2]],
              ['3 Case', space.rents[3]],
              ['4 Case', space.rents[4]],
              ['Hotel', space.rents[5]],
              ['Zgârie-nori', space.rents[6]],
            ].map(([label, amount], idx) => (
              <div
                key={String(label)}
                className={`flex items-center justify-between px-3 py-1 ${
                  idx % 2 === 1 ? 'bg-studio-cream/60' : ''
                }`}
              >
                <span className="text-[11px] font-medium text-studio-muted">{label}</span>
                <span className="text-[11px] font-bold text-studio-ink tabular-nums">
                  {formatMoney(Number(amount))}
                </span>
              </div>
            ))}
          </div>
        )}

        {space.kind === 'airport' && space.rents && (
          <div className="overflow-hidden rounded-xl border border-studio-border bg-white">
            {space.rents.map((amount, idx) => (
              <div
                key={idx}
                className={`flex items-center justify-between px-3 py-1.5 ${
                  idx % 2 === 1 ? 'bg-studio-cream/60' : ''
                }`}
              >
                <span className="text-[11px] text-studio-muted">
                  {idx + 1} {idx === 0 ? 'Aeroport' : 'Aeroporturi'}
                </span>
                <span className="text-[11px] font-bold tabular-nums">{formatMoney(amount)}</span>
              </div>
            ))}
          </div>
        )}

        {space.kind === 'utility' && space.rents && (
          <div className="overflow-hidden rounded-xl border border-studio-border bg-white">
            {space.rents.map((mult, idx) => (
              <div
                key={idx}
                className={`flex items-center justify-between px-3 py-1.5 ${
                  idx % 2 === 1 ? 'bg-studio-cream/60' : ''
                }`}
              >
                <span className="text-[11px] text-studio-muted">
                  {idx + 1} {idx === 0 ? 'Utilitate' : 'Utilități'}
                </span>
                <span className="text-[11px] font-bold tabular-nums">{mult}× zarurile</span>
              </div>
            ))}
          </div>
        )}

        {occupants.length > 0 && (
          <div>
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-studio-muted">
              Pe acest spațiu
            </div>
            <div className="flex flex-wrap gap-1.5">
              {occupants.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-studio-border bg-white px-2 py-1 text-[11px] font-semibold"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                  {p.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
