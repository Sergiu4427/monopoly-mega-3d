import { COLOR_GROUP_META, OWNABLE_PROPERTIES } from '../data/megaRomaniaBoard';
import type { ColorGroup, PlayerRecord, PropertyStateRecord } from '../types/game';
import { getGroupOwnership } from './megaRules';

export interface TileOwnershipDisplay {
  propertyKey: string;
  ownerId: string | null;
  ownerName: string | null;
  ownerColor: string | null;
  isMortgaged: boolean;
  hasGroupMonopoly: boolean;
  /** Full player name to show on individual tile; null when group has full monopoly (moved to city banner). */
  tileOwnerLabel: string | null;
}

export interface CityBannerDisplay {
  group: ColorGroup;
  city: string;
  groupHex: string;
  textHex: string;
  monopolyOwnerId: string | null;
  monopolyOwnerName: string | null;
  monopolyOwnerColor: string | null;
}

export interface CityBannerPlacement {
  group: ColorGroup;
  x: number;
  z: number;
  rotY: number;
  width: number;
  height: number;
}

export const CITY_BANNER_LAYOUT: readonly CityBannerPlacement[] = [
  { group: 'brown', x: 3.35, z: 5.3, rotY: 0, width: 2.95, height: 0.54 },
  { group: 'light_blue', x: -2.85, z: 5.3, rotY: 0, width: 3.75, height: 0.54 },
  { group: 'pink', x: -5.3, z: 2.375, rotY: -Math.PI / 2, width: 3.55, height: 0.54 },
  { group: 'orange', x: -5.3, z: -3.05, rotY: -Math.PI / 2, width: 3.55, height: 0.54 },
  { group: 'red', x: -3.05, z: -5.3, rotY: 0, width: 3.55, height: 0.54 },
  { group: 'yellow', x: 3.05, z: -5.3, rotY: 0, width: 3.55, height: 0.54 },
  { group: 'green', x: 5.3, z: -3.05, rotY: Math.PI / 2, width: 3.55, height: 0.54 },
  { group: 'dark_blue', x: 5.3, z: 3.35, rotY: Math.PI / 2, width: 2.95, height: 0.54 },
] as const;

const COLOR_GROUPS: readonly ColorGroup[] = [
  'brown',
  'light_blue',
  'pink',
  'orange',
  'red',
  'yellow',
  'green',
  'dark_blue',
] as const;

export interface BoardOwnershipDisplay {
  tilesByKey: Record<string, TileOwnershipDisplay>;
  cityBanners: CityBannerDisplay[];
}

export function computeBoardOwnershipDisplay(
  players: readonly PlayerRecord[],
  properties: readonly PropertyStateRecord[],
): BoardOwnershipDisplay {
  const playerById = new Map<string, PlayerRecord>();
  for (const player of players) {
    playerById.set(player.id, player);
  }

  const monopolyByGroup = new Map<ColorGroup, PlayerRecord>();
  const cityBanners: CityBannerDisplay[] = COLOR_GROUPS.map((group) => {
    const meta = COLOR_GROUP_META[group];
    let monopolyOwner: PlayerRecord | null = null;
    for (const player of players) {
      if (player.is_bankrupt) continue;
      if (getGroupOwnership(group, player.id, properties).hasFullMonopoly) {
        monopolyOwner = player;
        monopolyByGroup.set(group, player);
        break;
      }
    }
    return {
      group,
      city: meta.city,
      groupHex: meta.hex,
      textHex: meta.textHex,
      monopolyOwnerId: monopolyOwner?.id ?? null,
      monopolyOwnerName: monopolyOwner?.name ?? null,
      monopolyOwnerColor: monopolyOwner?.color ?? null,
    };
  });

  const propStateByKey = new Map<string, PropertyStateRecord>();
  for (const prop of properties) {
    propStateByKey.set(prop.property_key, prop);
  }

  const tilesByKey: Record<string, TileOwnershipDisplay> = {};
  for (const space of OWNABLE_PROPERTIES) {
    const state = propStateByKey.get(space.key);
    const owner = state?.owner_player_id ? playerById.get(state.owner_player_id) ?? null : null;
    const isMortgaged = Boolean(state?.is_mortgaged);
    const monopolyOwner = space.colorGroup ? monopolyByGroup.get(space.colorGroup) ?? null : null;
    const hasGroupMonopoly = Boolean(owner && monopolyOwner && owner.id === monopolyOwner.id);

    tilesByKey[space.key] = {
      propertyKey: space.key,
      ownerId: owner?.id ?? null,
      ownerName: owner?.name ?? null,
      ownerColor: owner?.color ?? null,
      isMortgaged,
      hasGroupMonopoly,
      // When full monopoly is held on the color group, hide individual tile owner label and show it on the city banner.
      tileOwnerLabel: owner && !hasGroupMonopoly ? owner.name : null,
    };
  }

  return { tilesByKey, cityBanners };
}
