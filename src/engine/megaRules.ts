import {
  BOARD_SIZE,
  DEPOT_COST,
  OWNABLE_PROPERTIES,
  PASS_START_BONUS,
  PROPERTIES_BY_GROUP,
  PROPERTY_BY_KEY,
  STARTING_MONEY,
} from '../data/megaRomaniaBoard';
import type { ColorGroup, PlayerRecord, PropertyStateRecord } from '../types/game';

export { BOARD_SIZE, DEPOT_COST, PASS_START_BONUS, STARTING_MONEY };

export interface GroupOwnershipSummary {
  ownedCount: number;
  totalInGroup: number;
  hasMajority: boolean;
  hasFullMonopoly: boolean;
  anyMortgaged: boolean;
}

export function advancePosition(
  currentPos: number,
  steps: number,
): { nextPosition: number; passedStart: boolean } {
  const normalized = ((currentPos % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  const raw = normalized + steps;
  const passedStart = steps > 0 && raw >= BOARD_SIZE;
  const nextPosition = ((raw % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  return { nextPosition, passedStart };
}

function findPropertyState(
  propertyKey: string,
  propertiesState: readonly PropertyStateRecord[],
): PropertyStateRecord | undefined {
  return propertiesState.find((p) => p.property_key === propertyKey);
}

export function getGroupOwnership(
  group: ColorGroup,
  ownerPlayerId: string,
  propertiesState: readonly PropertyStateRecord[],
): GroupOwnershipSummary {
  const groupSpaces = PROPERTIES_BY_GROUP[group];
  const totalInGroup = groupSpaces.length;
  let ownedCount = 0;
  let anyMortgaged = false;

  for (const space of groupSpaces) {
    const state = findPropertyState(space.key, propertiesState);
    if (state?.owner_player_id === ownerPlayerId) {
      ownedCount += 1;
      if (state.is_mortgaged) {
        anyMortgaged = true;
      }
    }
  }

  // În Monopoly Mega: majoritatea = toate mai puțin 1 (ex: 2/3 sau 3/4), monopol complet = toate.
  const majorityThreshold = Math.max(2, totalInGroup - 1);

  return {
    ownedCount,
    totalInGroup,
    hasMajority: ownedCount >= majorityThreshold,
    hasFullMonopoly: ownedCount === totalInGroup,
    anyMortgaged,
  };
}

export function calculateRent(
  propertyKey: string,
  propertiesState: readonly PropertyStateRecord[],
  diceSum = 7,
): number {
  const space = PROPERTY_BY_KEY.get(propertyKey);
  if (!space || !space.rents) return 0;

  const state = findPropertyState(propertyKey, propertiesState);
  if (!state || !state.owner_player_id || state.is_mortgaged) {
    return 0;
  }

  if (space.kind === 'street' && space.colorGroup) {
    if (state.houses > 0) {
      const clampedLevel = Math.min(Math.max(state.houses, 0), 6);
      return space.rents[clampedLevel] ?? 0;
    }

    const ownership = getGroupOwnership(space.colorGroup, state.owner_player_id, propertiesState);
    const baseRent = space.rents[0] ?? 0;
    if (ownership.hasFullMonopoly) return baseRent * 3;
    if (ownership.hasMajority) return baseRent * 2;
    return baseRent;
  }

  if (space.kind === 'airport') {
    const ownedAirports = OWNABLE_PROPERTIES.filter((p) => {
      if (p.kind !== 'airport') return false;
      const pState = findPropertyState(p.key, propertiesState);
      return pState?.owner_player_id === state.owner_player_id && !pState.is_mortgaged;
    }).length;
    if (ownedAirports === 0) return 0;
    const baseRent = space.rents[Math.min(ownedAirports, 4) - 1] ?? 0;
    return state.has_depot ? baseRent * 2 : baseRent;
  }

  if (space.kind === 'utility') {
    const ownedUtilities = OWNABLE_PROPERTIES.filter((p) => {
      if (p.kind !== 'utility') return false;
      const pState = findPropertyState(p.key, propertiesState);
      return pState?.owner_player_id === state.owner_player_id && !pState.is_mortgaged;
    }).length;
    if (ownedUtilities === 0) return 0;
    const multiplier = space.rents[Math.min(ownedUtilities, 3) - 1] ?? 0;
    return Math.max(0, diceSum) * multiplier;
  }

  return 0;
}

export function canBuildOnStreet(
  propertyKey: string,
  ownerPlayerId: string,
  propertiesState: readonly PropertyStateRecord[],
): { allowed: boolean; reason?: string; targetLevel?: number } {
  const space = PROPERTY_BY_KEY.get(propertyKey);
  if (!space || space.kind !== 'street' || !space.colorGroup) {
    return { allowed: false, reason: 'Proprietatea nu este o stradă construibilă.' };
  }

  const state = findPropertyState(propertyKey, propertiesState);
  if (!state || state.owner_player_id !== ownerPlayerId) {
    return { allowed: false, reason: 'Nu deții această stradă.' };
  }

  if (state.is_mortgaged) {
    return { allowed: false, reason: 'Proprietatea este ipotecată.' };
  }

  if (state.houses >= 6) {
    return { allowed: false, reason: 'Are deja un Zgârie-nori.' };
  }

  const ownership = getGroupOwnership(space.colorGroup, ownerPlayerId, propertiesState);
  if (!ownership.hasMajority) {
    return { allowed: false, reason: 'Ai nevoie de majoritatea culorii pentru a construi.' };
  }

  if (ownership.anyMortgaged) {
    return { allowed: false, reason: 'Nu poți construi cât timp o stradă din grup este ipotecată.' };
  }

  const nextLevel = state.houses + 1;
  if (nextLevel === 6 && !ownership.hasFullMonopoly) {
    return { allowed: false, reason: 'Zgârie-nori necesită monopolul complet pe culoare.' };
  }

  const ownedGroupStates = PROPERTIES_BY_GROUP[space.colorGroup]
    .map((p) => findPropertyState(p.key, propertiesState))
    .filter((s): s is PropertyStateRecord => !!s && s.owner_player_id === ownerPlayerId);

  const minHouses = Math.min(...ownedGroupStates.map((s) => s.houses));
  if (state.houses > minHouses) {
    return { allowed: false, reason: 'Construcțiile trebuie distribuite uniform în grup.' };
  }

  return { allowed: true, targetLevel: nextLevel };
}

export function canBuildDepot(
  propertyKey: string,
  ownerPlayerId: string,
  propertiesState: readonly PropertyStateRecord[],
): { allowed: boolean; reason?: string } {
  const space = PROPERTY_BY_KEY.get(propertyKey);
  if (!space || space.kind !== 'airport') {
    return { allowed: false, reason: 'Depozitele pot fi construite doar pe aeroporturi.' };
  }

  const state = findPropertyState(propertyKey, propertiesState);
  if (!state || state.owner_player_id !== ownerPlayerId) {
    return { allowed: false, reason: 'Nu deții acest aeroport.' };
  }

  if (state.is_mortgaged) {
    return { allowed: false, reason: 'Aeroportul este ipotecat.' };
  }

  if (state.has_depot) {
    return { allowed: false, reason: 'Aeroportul are deja un Depozit.' };
  }

  return { allowed: true };
}

export function getUnmortgageCost(mortgageValue: number): number {
  return Math.ceil((mortgageValue * 11) / 10);
}

export function formatMoney(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return amount < 0 ? `-M${formatted}` : `M${formatted}`;
}

export function getBuildingLabel(houses: number): string {
  if (houses <= 0) return 'Fără clădiri';
  if (houses === 1) return '1 Casă';
  if (houses >= 2 && houses <= 4) return `${houses} Case`;
  if (houses === 5) return 'Hotel';
  return 'Zgârie-nori';
}

export function canSellBuildingOnStreet(
  propertyKey: string,
  ownerPlayerId: string,
  propertiesState: readonly PropertyStateRecord[],
): { allowed: boolean; reason?: string; refund?: number } {
  const space = PROPERTY_BY_KEY.get(propertyKey);
  if (!space || space.kind !== 'street' || !space.colorGroup) {
    return { allowed: false, reason: 'Proprietatea nu este o stradă construibilă.' };
  }

  const state = findPropertyState(propertyKey, propertiesState);
  if (!state || state.owner_player_id !== ownerPlayerId) {
    return { allowed: false, reason: 'Nu deții această stradă.' };
  }

  if (state.houses <= 0) {
    return { allowed: false, reason: 'Nu există clădiri de vândut pe această stradă.' };
  }

  const ownedGroupStates = PROPERTIES_BY_GROUP[space.colorGroup]
    .map((p) => findPropertyState(p.key, propertiesState))
    .filter((s): s is PropertyStateRecord => !!s && s.owner_player_id === ownerPlayerId);

  const maxHouses = Math.max(...ownedGroupStates.map((s) => s.houses));
  if (state.houses < maxHouses) {
    return { allowed: false, reason: 'Vânzarea clădirilor se face uniform din nivelul cel mai înalt.' };
  }

  return { allowed: true, refund: Math.floor((space.houseCost ?? 0) / 2) };
}

export function canSellDepot(
  propertyKey: string,
  ownerPlayerId: string,
  propertiesState: readonly PropertyStateRecord[],
): { allowed: boolean; reason?: string; refund?: number } {
  const space = PROPERTY_BY_KEY.get(propertyKey);
  if (!space || space.kind !== 'airport') {
    return { allowed: false, reason: 'Nu este aeroport.' };
  }
  const state = findPropertyState(propertyKey, propertiesState);
  if (!state || state.owner_player_id !== ownerPlayerId) {
    return { allowed: false, reason: 'Nu deții acest aeroport.' };
  }
  if (!state.has_depot) {
    return { allowed: false, reason: 'Nu există depozit de vândut.' };
  }
  return { allowed: true, refund: Math.floor((space.depotCost ?? DEPOT_COST) / 2) };
}

export function canMortgageProperty(
  propertyKey: string,
  ownerPlayerId: string,
  propertiesState: readonly PropertyStateRecord[],
): { allowed: boolean; reason?: string; cashGain?: number } {
  const space = PROPERTY_BY_KEY.get(propertyKey);
  if (!space) {
    return { allowed: false, reason: 'Proprietate necunoscută.' };
  }
  const state = findPropertyState(propertyKey, propertiesState);
  if (!state || state.owner_player_id !== ownerPlayerId) {
    return { allowed: false, reason: 'Nu deții această proprietate.' };
  }
  if (state.is_mortgaged) {
    return { allowed: false, reason: 'Proprietatea este deja ipotecată.' };
  }
  if (space.kind === 'airport' && state.has_depot) {
    return { allowed: false, reason: 'Vinde întâi depozitul de pe aeroport.' };
  }
  if (space.kind === 'street' && space.colorGroup) {
    const hasBuildingsInGroup = PROPERTIES_BY_GROUP[space.colorGroup].some((p) => {
      const s = findPropertyState(p.key, propertiesState);
      return s?.owner_player_id === ownerPlayerId && s.houses > 0;
    });
    if (hasBuildingsInGroup) {
      return {
        allowed: false,
        reason: 'Vinde întâi toate clădirile de pe această grupă de culoare.',
      };
    }
  }
  return { allowed: true, cashGain: space.mortgageValue ?? 0 };
}

export function canUnmortgageProperty(
  propertyKey: string,
  ownerPlayerId: string,
  propertiesState: readonly PropertyStateRecord[],
  balance: number,
): { allowed: boolean; reason?: string; cost?: number } {
  const space = PROPERTY_BY_KEY.get(propertyKey);
  if (!space) {
    return { allowed: false, reason: 'Proprietate necunoscută.' };
  }
  const state = findPropertyState(propertyKey, propertiesState);
  if (!state || state.owner_player_id !== ownerPlayerId) {
    return { allowed: false, reason: 'Nu deții această proprietate.' };
  }
  if (!state.is_mortgaged) {
    return { allowed: false, reason: 'Proprietatea nu este ipotecată.' };
  }
  const cost = getUnmortgageCost(space.mortgageValue ?? 0);
  if (balance < cost) {
    return { allowed: false, reason: `Ai nevoie de ${formatMoney(cost)} pentru răscumpărare.`, cost };
  }
  return { allowed: true, cost };
}

export interface LiquidationOption {
  kind: 'sell_building' | 'sell_depot' | 'mortgage';
  propertyKey: string;
  propertyName: string;
  propertyPrice: number;
  spaceIndex: number;
  cashGain: number;
  label: string;
}

export function getLiquidationOptions(
  playerId: string,
  propertiesState: readonly PropertyStateRecord[],
): LiquidationOption[] {
  const options: LiquidationOption[] = [];

  for (const space of OWNABLE_PROPERTIES) {
    const state = findPropertyState(space.key, propertiesState);
    if (!state || state.owner_player_id !== playerId) continue;

    const sellBuilding = canSellBuildingOnStreet(space.key, playerId, propertiesState);
    if (sellBuilding.allowed && sellBuilding.refund) {
      options.push({
        kind: 'sell_building',
        propertyKey: space.key,
        propertyName: space.name,
        propertyPrice: space.price ?? 0,
        spaceIndex: space.index,
        cashGain: sellBuilding.refund,
        label: `Vinde ${state.houses === 6 ? 'Zgârie-nori' : state.houses === 5 ? 'Hotel' : '1 Casă'} (+${formatMoney(sellBuilding.refund)})`,
      });
    }

    const sellDepot = canSellDepot(space.key, playerId, propertiesState);
    if (sellDepot.allowed && sellDepot.refund) {
      options.push({
        kind: 'sell_depot',
        propertyKey: space.key,
        propertyName: space.name,
        propertyPrice: space.price ?? 0,
        spaceIndex: space.index,
        cashGain: sellDepot.refund,
        label: `Vinde Depozit (+${formatMoney(sellDepot.refund)})`,
      });
    }

    const mortgage = canMortgageProperty(space.key, playerId, propertiesState);
    if (mortgage.allowed && mortgage.cashGain) {
      options.push({
        kind: 'mortgage',
        propertyKey: space.key,
        propertyName: space.name,
        propertyPrice: space.price ?? 0,
        spaceIndex: space.index,
        cashGain: mortgage.cashGain,
        label: `Ipotechează (+${formatMoney(mortgage.cashGain)})`,
      });
    }
  }

  // Sortare strict crescătoare după prețul proprietății, apoi după index
  return options.sort((a, b) => {
    if (a.propertyPrice !== b.propertyPrice) return a.propertyPrice - b.propertyPrice;
    if (a.spaceIndex !== b.spaceIndex) return a.spaceIndex - b.spaceIndex;
    const priority = { sell_building: 0, sell_depot: 1, mortgage: 2 };
    return priority[a.kind] - priority[b.kind];
  });
}

export function calculateMaxLiquidatableCash(
  playerBalance: number,
  playerId: string,
  propertiesState: readonly PropertyStateRecord[],
): number {
  let total = Math.max(0, playerBalance);
  for (const space of OWNABLE_PROPERTIES) {
    const state = findPropertyState(space.key, propertiesState);
    if (!state || state.owner_player_id !== playerId) continue;

    if (space.kind === 'street' && state.houses > 0) {
      total += state.houses * Math.floor((space.houseCost ?? 0) / 2);
    }
    if (space.kind === 'airport' && state.has_depot) {
      total += Math.floor((space.depotCost ?? DEPOT_COST) / 2);
    }
    if (!state.is_mortgaged) {
      total += space.mortgageValue ?? 0;
    }
  }
  return total;
}

export function checkSolvency(
  playerBalance: number,
  playerId: string,
  requiredAmount: number,
  propertiesState: readonly PropertyStateRecord[],
): {
  hasCashNow: boolean;
  canRaiseEnough: boolean;
  deficit: number;
  maxPossibleCash: number;
} {
  const maxPossibleCash = calculateMaxLiquidatableCash(playerBalance, playerId, propertiesState);
  const deficit = Math.max(0, requiredAmount - playerBalance);
  return {
    hasCashNow: playerBalance >= requiredAmount,
    canRaiseEnough: maxPossibleCash >= requiredAmount,
    deficit,
    maxPossibleCash,
  };
}

export function isPropertyTradable(
  propertyKey: string,
  ownerPlayerId: string,
  propertiesState: readonly PropertyStateRecord[],
): { allowed: boolean; reason?: string } {
  const space = PROPERTY_BY_KEY.get(propertyKey);
  if (!space) {
    return { allowed: false, reason: 'Proprietate necunoscută.' };
  }
  const state = findPropertyState(propertyKey, propertiesState);
  if (!state || state.owner_player_id !== ownerPlayerId) {
    return { allowed: false, reason: 'Nu deții această proprietate.' };
  }
  if (space.kind === 'airport' && state.has_depot) {
    return { allowed: false, reason: 'Vinde depozitul înainte de schimb.' };
  }
  if (space.kind === 'street' && space.colorGroup) {
    const hasBuildingsInGroup = PROPERTIES_BY_GROUP[space.colorGroup].some((p) => {
      const s = findPropertyState(p.key, propertiesState);
      return s?.owner_player_id === ownerPlayerId && s.houses > 0;
    });
    if (hasBuildingsInGroup) {
      return {
        allowed: false,
        reason: 'Nu poți schimba străzi dintr-un grup care are clădiri.',
      };
    }
  }
  return { allowed: true };
}

export interface PlayerNetWorthSummary {
  netWorth: number;
  propertyCount: number;
  housesCount: number;
  hotelsCount: number;
  skyscrapersCount: number;
  depotsCount: number;
  totalBuildings: number;
}

export function calculatePlayerNetWorth(
  player: Pick<PlayerRecord, 'id' | 'balance' | 'is_bankrupt'>,
  propertiesState: readonly PropertyStateRecord[],
): PlayerNetWorthSummary {
  if (player.is_bankrupt) {
    return {
      netWorth: 0,
      propertyCount: 0,
      housesCount: 0,
      hotelsCount: 0,
      skyscrapersCount: 0,
      depotsCount: 0,
      totalBuildings: 0,
    };
  }

  let netWorth = Math.max(0, player.balance);
  let propertyCount = 0;
  let housesCount = 0;
  let hotelsCount = 0;
  let skyscrapersCount = 0;
  let depotsCount = 0;

  for (const space of OWNABLE_PROPERTIES) {
    const state = findPropertyState(space.key, propertiesState);
    if (!state || state.owner_player_id !== player.id) continue;

    propertyCount += 1;
    netWorth += state.is_mortgaged ? (space.mortgageValue ?? 0) : (space.price ?? 0);

    if (space.kind === 'street' && state.houses > 0) {
      netWorth += state.houses * (space.houseCost ?? 0);
      if (state.houses <= 4) {
        housesCount += state.houses;
      } else if (state.houses === 5) {
        hotelsCount += 1;
      } else {
        skyscrapersCount += 1;
      }
    }

    if (space.kind === 'airport' && state.has_depot) {
      netWorth += space.depotCost ?? DEPOT_COST;
      depotsCount += 1;
    }
  }

  return {
    netWorth,
    propertyCount,
    housesCount,
    hotelsCount,
    skyscrapersCount,
    depotsCount,
    totalBuildings: housesCount + hotelsCount + skyscrapersCount + depotsCount,
  };
}

