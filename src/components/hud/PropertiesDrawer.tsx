import { useState } from 'react';
import { Building2, Crosshair, Lock, X } from 'lucide-react';
import { COLOR_GROUP_META, OWNABLE_PROPERTIES } from '../../data/megaRomaniaBoard';
import {
  canBuildDepot,
  canBuildOnStreet,
  canMortgageProperty,
  formatMoney,
  getBuildingLabel,
} from '../../engine/megaRules';
import type { PropertyManageAction } from '../../engine/turnEngine';
import type { BoardSpace, RoomSnapshot } from '../../types/game';

interface PropertiesDrawerProps {
  open: boolean;
  snapshot: RoomSnapshot;
  actorPlayerId: string | null;
  busy: boolean;
  onManageProperty: (playerId: string, propertyKey: string, action: PropertyManageAction) => void;
  onFocusSpace: (spaceIndex: number) => void;
  onClose: () => void;
}

type PropFilter = 'mine' | 'all' | 'free';

export function PropertiesDrawer({
  open,
  snapshot,
  actorPlayerId,
  busy,
  onManageProperty,
  onFocusSpace,
  onClose,
}: PropertiesDrawerProps) {
  const [filter, setFilter] = useState<PropFilter>('mine');
  if (!open) return null;

  const filtered = OWNABLE_PROPERTIES.filter((space) => {
    const st = snapshot.properties.find((p) => p.property_key === space.key);
    if (filter === 'mine') return st?.owner_player_id === actorPlayerId;
    if (filter === 'free') return !st || st.owner_player_id === null;
    return true;
  });

  const groups = new Map<string, BoardSpace[]>();
  for (const space of filtered) {
    const groupLabel = space.colorGroup
      ? `${COLOR_GROUP_META[space.colorGroup].city} (${COLOR_GROUP_META[space.colorGroup].label})`
      : space.kind === 'airport'
        ? 'Aeroporturi'
        : 'Utilități';
    const arr = groups.get(groupLabel) ?? [];
    arr.push(space);
    groups.set(groupLabel, arr);
  }

  return (
    <aside
      id="properties-drawer"
      className="safe-top safe-right fixed z-40 flex max-h-[calc(100vh-1rem)] w-[324px] flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-cream/95 shadow-card backdrop-blur-md"
    >
      <div className="flex items-center justify-between bg-studio-emerald px-3.5 py-2.5 text-white">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
          <Building2 className="h-4 w-4" />
          Proprietăți ({filtered.length})
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25"
          aria-label="Închide proprietăți"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1 border-b border-studio-border bg-white/70 p-1.5">
        {(
          [
            ['mine', 'Ale mele'],
            ['all', 'Toate'],
            ['free', 'Libere'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
              filter === id ? 'bg-studio-emerald text-white' : 'text-studio-muted hover:text-studio-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
        {groups.size === 0 ? (
          <div className="rounded-xl border border-dashed border-studio-border bg-white p-5 text-center text-[11px] text-studio-muted">
            Nicio proprietate pentru acest filtru.
          </div>
        ) : (
          Array.from(groups.entries()).map(([groupLabel, items]) => (
            <div key={groupLabel} className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-studio-muted">
                {groupLabel}
              </div>
              {items.map((space) => {
                const st = snapshot.properties.find((p) => p.property_key === space.key);
                const owner = st?.owner_player_id
                  ? snapshot.players.find((p) => p.id === st.owner_player_id)
                  : null;
                const isMine = Boolean(actorPlayerId && st?.owner_player_id === actorPlayerId);
                const groupHex = space.colorGroup ? COLOR_GROUP_META[space.colorGroup].hex : '#1D5B3A';
                const buildCheck = isMine && space.kind === 'street' ? canBuildOnStreet(space.key, actorPlayerId!, snapshot.properties) : null;
                const depotCheck = isMine && space.kind === 'airport' ? canBuildDepot(space.key, actorPlayerId!, snapshot.properties) : null;
                const mortCheck = isMine ? canMortgageProperty(space.key, actorPlayerId!, snapshot.properties) : null;

                return (
                  <div
                    key={space.key}
                    className="rounded-xl border border-studio-border bg-white p-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: groupHex }}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-bold text-studio-ink">
                            {space.name}
                          </div>
                          <div className="text-[10px] text-studio-muted tabular-nums">
                            {formatMoney(space.price ?? 0)}
                            {owner ? ` · ${owner.name}` : ' · Liberă'}
                            {st?.is_mortgaged ? ' · Ipotecat' : st && st.houses > 0 ? ` · ${getBuildingLabel(st.houses)}` : st?.has_depot ? ' · Depozit' : ''}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onFocusSpace(space.index)}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-cream text-studio-emerald hover:bg-studio-sage"
                        title="Focalizează pe tablă"
                      >
                        <Crosshair className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {isMine && (buildCheck?.allowed || depotCheck?.allowed || mortCheck?.allowed) && (
                      <div className="mt-1.5 flex items-center gap-1 border-t border-studio-border pt-1.5">
                        {buildCheck?.allowed && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onManageProperty(actorPlayerId!, space.key, 'build')}
                            className="rounded-lg bg-studio-emerald px-2 py-1 text-[10px] font-bold text-white hover:bg-studio-emeraldDark"
                          >
                            Construiește (-M{space.houseCost})
                          </button>
                        )}
                        {depotCheck?.allowed && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onManageProperty(actorPlayerId!, space.key, 'build_depot')}
                            className="rounded-lg bg-studio-emerald px-2 py-1 text-[10px] font-bold text-white hover:bg-studio-emeraldDark"
                          >
                            Depozit (-M100)
                          </button>
                        )}
                        {mortCheck?.allowed && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onManageProperty(actorPlayerId!, space.key, 'mortgage')}
                            className="inline-flex items-center gap-0.5 rounded-lg border border-studio-border bg-studio-cream px-2 py-1 text-[10px] font-bold text-studio-ink"
                          >
                            <Lock className="h-2.5 w-2.5" />
                            Ipotecă
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
