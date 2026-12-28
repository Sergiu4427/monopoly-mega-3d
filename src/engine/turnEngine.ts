import {
  calculateRepairsBreakdown,
  drawBusTicketCard,
  drawCardFromDeck,
  getBusTicketValidSpaces,
} from '../data/megaCards';
import {
  BOARD_SIZE,
  DEPOT_COST,
  OWNABLE_PROPERTIES,
  PASS_START_BONUS,
  PROPERTY_BY_KEY,
  SPACE_BY_INDEX,
  isOwnableSpace,
} from '../data/megaRomaniaBoard';
import type {
  AuctionRecord,
  CardRevealPayload,
  DiceState,
  FloatingBadge,
  GameRecord,
  MoveSource,
  MoveTrace,
  PlayerRecord,
  PropertyStateRecord,
  RoomSnapshot,
  SpeedDieFace,
  TransactionRecord,
} from '../types/game';
import {
  calculateRent,
  canBuildDepot,
  canBuildOnStreet,
  canMortgageProperty,
  canSellBuildingOnStreet,
  canSellDepot,
  canUnmortgageProperty,
  checkSolvency,
  formatMoney,
  getGroupOwnership,
  getLiquidationOptions,
} from './megaRules';

export const SPEED_DIE_FACES: readonly SpeedDieFace[] = [
  1,
  2,
  3,
  'mr_monopoly',
  'mr_monopoly',
  'bus',
] as const;

export const JAIL_SPACE_INDEX = 13;
export const JAIL_FINE_AMOUNT = 50;
export const BIRTHDAY_CASH_GIFT = 100;

export interface TurnMutationResult {
  game: GameRecord;
  players: PlayerRecord[];
  properties: PropertyStateRecord[];
  newTransactions: Array<Omit<TransactionRecord, 'id' | 'created_at'>>;
}

export interface MegaRollResult {
  die1: number;
  die2: number;
  speedDie: SpeedDieFace | null;
  inJailRoll: boolean;
  isDouble: boolean;
  isTriple: boolean;
  numericSum: number;
}

let localIdSeq = 0;
function makeEventId(prefix: string): string {
  localIdSeq += 1;
  return `${prefix}_${Date.now()}_${localIdSeq}`;
}

function cloneSnapshot(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'>,
): TurnMutationResult {
  return {
    game: {
      ...snapshot.game,
      dice_state: {
        ...snapshot.game.dice_state,
        badges: snapshot.game.dice_state.badges ? [...snapshot.game.dice_state.badges] : [],
      },
      chance_deck: [...snapshot.game.chance_deck],
      community_deck: [...snapshot.game.community_deck],
      bus_tickets_deck: [...snapshot.game.bus_tickets_deck],
    },
    players: snapshot.players.map((p) => ({ ...p })),
    properties: snapshot.properties.map((p) => ({ ...p })),
    newTransactions: [],
  };
}

function getActivePlayer(result: TurnMutationResult): PlayerRecord {
  const player = result.players.find((p) => p.id === result.game.current_turn_player_id);
  if (!player) throw new Error('Nu există jucător activ pentru această tură.');
  return player;
}

export function hasActiveAuctionLock(
  snapshot: Pick<RoomSnapshot, 'game'> & { activeAuction?: AuctionRecord | null },
): boolean {
  return (
    snapshot.activeAuction?.status === 'active' ||
    snapshot.game.dice_state.pendingAction?.type === 'auction_active'
  );
}

function pushBadge(
  diceState: DiceState,
  playerId: string,
  text: string,
  tone: FloatingBadge['tone'],
  nowIso: string,
  spaceIndex?: number | null,
): void {
  const existing = diceState.badges ?? [];
  const badge: FloatingBadge = {
    id: makeEventId('badge'),
    playerId,
    text,
    tone,
    ...(spaceIndex !== undefined && spaceIndex !== null ? { spaceIndex } : {}),
    createdAt: nowIso,
  };
  diceState.badges = [...existing.slice(-7), badge];
}

function setLastEvent(
  game: GameRecord,
  type: string,
  message: string,
  playerId: string | null,
  spaceIndex: number | null,
  nowIso: string,
  cardReveal: CardRevealPayload | null = null,
): void {
  game.last_event = {
    id: makeEventId('evt'),
    type,
    message,
    playerId,
    spaceIndex,
    cardReveal,
    createdAt: nowIso,
  };
}

function returnJailFreeCardToDeck(game: GameRecord): void {
  const hasChance = game.chance_deck.includes('chance_16');
  const hasComm = game.community_deck.includes('comm_07');
  if (!hasChance) {
    game.chance_deck.push('chance_16');
  } else if (!hasComm) {
    game.community_deck.push('comm_07');
  }
}

export function rollMegaDice(inJail: boolean, rng: () => number = Math.random): MegaRollResult {
  const die1 = Math.floor(rng() * 6) + 1;
  const die2 = Math.floor(rng() * 6) + 1;
  const speedDie = inJail
    ? null
    : SPEED_DIE_FACES[Math.floor(rng() * SPEED_DIE_FACES.length)];
  const isDouble = die1 === die2;
  const isTriple = !inJail && die1 === die2 && typeof speedDie === 'number' && speedDie === die1;
  const numericSum = die1 + die2 + (typeof speedDie === 'number' ? speedDie : 0);

  return {
    die1,
    die2,
    speedDie,
    inJailRoll: inJail,
    isDouble,
    isTriple,
    numericSum,
  };
}

export function formatDiceSummary(diceState: DiceState): string {
  if (diceState.die1 === undefined || diceState.die2 === undefined) return '';
  const parts = [String(diceState.die1), String(diceState.die2)];
  if (!diceState.inJailRoll && diceState.speedDie !== null && diceState.speedDie !== undefined) {
    if (diceState.speedDie === 'mr_monopoly') parts.push('Mr. Monopoly');
    else if (diceState.speedDie === 'bus') parts.push('Autobuz');
    else parts.push(String(diceState.speedDie));
  }
  const base = parts.join(' + ');
  if (diceState.rollPurpose === 'utility_rent') return `Chirie Utilitate: ${base}`;
  if (diceState.isTriple) return `${base} · Triplă!`;
  if (diceState.isDouble) return `${base} · Dublă!`;
  return base;
}

export function buildClockwisePath(
  from: number,
  steps: number,
): { path: number[]; to: number; passedStart: boolean } {
  const normalizedFrom = ((from % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  const path: number[] = [];
  let passedStart = false;
  let current = normalizedFrom;

  for (let i = 0; i < steps; i++) {
    const next = (current + 1) % BOARD_SIZE;
    if (next === 0) passedStart = true;
    path.push(next);
    current = next;
  }

  return { path, to: current, passedStart };
}

export function buildBackwardPath(
  from: number,
  steps: number,
): { path: number[]; to: number; passedStart: false } {
  const normalizedFrom = ((from % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  const path: number[] = [];
  let current = normalizedFrom;
  for (let i = 0; i < steps; i++) {
    current = (current - 1 + BOARD_SIZE) % BOARD_SIZE;
    path.push(current);
  }
  return { path, to: current, passedStart: false };
}

function buildClockwisePathToTarget(
  from: number,
  target: number,
): { path: number[]; to: number; passedStart: boolean } {
  const steps = (((target - from) % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  if (steps === 0) return { path: [], to: from, passedStart: false };
  return buildClockwisePath(from, steps);
}

export function buildBackwardPathToTarget(
  from: number,
  target: number,
): { path: number[]; to: number; passedStart: false } {
  const steps = (((from - target) % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  if (steps === 0) return { path: [], to: from, passedStart: false };
  return buildBackwardPath(from, steps);
}

export function findNextUnownedProperty(
  from: number,
  properties: readonly PropertyStateRecord[],
): number | null {
  for (let step = 1; step < BOARD_SIZE; step++) {
    const idx = (from + step) % BOARD_SIZE;
    const space = SPACE_BY_INDEX.get(idx);
    if (!space || !isOwnableSpace(space)) continue;
    const state = properties.find((p) => p.property_key === space.key);
    if (!state || state.owner_player_id === null) {
      return idx;
    }
  }
  return null;
}

export function findNextOpponentRentProperty(
  from: number,
  playerId: string,
  properties: readonly PropertyStateRecord[],
): number | null {
  for (let step = 1; step < BOARD_SIZE; step++) {
    const idx = (from + step) % BOARD_SIZE;
    const space = SPACE_BY_INDEX.get(idx);
    if (!space || !isOwnableSpace(space)) continue;
    const state = properties.find((p) => p.property_key === space.key);
    if (
      state &&
      state.owner_player_id &&
      state.owner_player_id !== playerId &&
      !state.is_mortgaged
    ) {
      return idx;
    }
  }
  return null;
}

export function findHighestRentOpponentProperty(
  playerId: string,
  properties: readonly PropertyStateRecord[],
  diceSum: number,
): number | null {
  let bestIndex: number | null = null;
  let bestRent = -1;

  for (const prop of OWNABLE_PROPERTIES) {
    const state = properties.find((p) => p.property_key === prop.key);
    if (
      !state ||
      !state.owner_player_id ||
      state.owner_player_id === playerId ||
      state.is_mortgaged
    ) {
      continue;
    }
    const rent = calculateRent(prop.key, properties, diceSum);
    if (rent > bestRent) {
      bestRent = rent;
      bestIndex = prop.index;
    }
  }

  return bestIndex;
}

export function findNextChanceOrCommunity(from: number): number {
  for (let step = 1; step < BOARD_SIZE; step++) {
    const idx = (from + step) % BOARD_SIZE;
    const space = SPACE_BY_INDEX.get(idx);
    if (space && (space.kind === 'chance' || space.kind === 'community')) {
      return idx;
    }
  }
  return 2;
}

export function getNextActivePlayerId(
  players: readonly PlayerRecord[],
  currentPlayerId: string | null,
): string | null {
  const ordered = [...players].sort((a, b) => a.turn_order - b.turn_order);
  const active = ordered.filter((p) => !p.is_bankrupt);
  if (active.length === 0) return null;
  if (!currentPlayerId) return active[0].id;
  const idx = active.findIndex((p) => p.id === currentPlayerId);
  if (idx === -1) return active[0].id;
  return active[(idx + 1) % active.length].id;
}

function awardStartSalary(
  result: TurnMutationResult,
  player: PlayerRecord,
  nowIso: string,
): void {
  player.balance += PASS_START_BONUS;
  result.newTransactions.push({
    game_id: result.game.id,
    from_player_id: null,
    to_player_id: player.id,
    amount: PASS_START_BONUS,
    type: 'start_salary',
    description: `${player.name} a trecut prin START (+${formatMoney(PASS_START_BONUS)}).`,
  });
  pushBadge(
    result.game.dice_state,
    player.id,
    `+${formatMoney(PASS_START_BONUS)} START`,
    'positive',
    nowIso,
  );
}

function sendPlayerToJailDirect(
  result: TurnMutationResult,
  player: PlayerRecord,
  reasonMessage: string,
  nowIso: string,
): void {
  const from = player.position;
  player.position = JAIL_SPACE_INDEX;
  player.in_jail = true;
  player.jail_turns = 0;
  player.doubles_streak = 0;
  result.game.dice_state.extraRollGranted = false;
  result.game.dice_state.pendingFollowUp = null;
  result.game.dice_state.pendingAction = null;
  result.game.dice_state.moveSource = 'card';
  result.game.dice_state.moveTrace = {
    moveId: makeEventId('move'),
    playerId: player.id,
    from,
    to: JAIL_SPACE_INDEX,
    path: [JAIL_SPACE_INDEX],
    directJump: true,
    passedStart: false,
  };
  result.game.turn_phase = 'moving';
  pushBadge(result.game.dice_state, player.id, 'Închisoare!', 'negative', nowIso);
  setLastEvent(result.game, 'go_to_jail', reasonMessage, player.id, JAIL_SPACE_INDEX, nowIso);
}

function applyMoveTrace(
  result: TurnMutationResult,
  player: PlayerRecord,
  from: number,
  pathInfo: { path: number[]; to: number; passedStart: boolean },
  awardStart: boolean,
  moveSource: MoveSource,
  nowIso: string,
): void {
  player.position = pathInfo.to;
  if (awardStart && pathInfo.passedStart) {
    awardStartSalary(result, player, nowIso);
  }
  const trace: MoveTrace = {
    moveId: makeEventId('move'),
    playerId: player.id,
    from,
    to: pathInfo.to,
    path: pathInfo.path,
    directJump: false,
    passedStart: awardStart && pathInfo.passedStart,
  };
  result.game.dice_state.moveTrace = trace;
  result.game.dice_state.moveSource = moveSource;
  result.game.dice_state.pendingAction = null;
  result.game.turn_phase = 'moving';
}

function drawAndGrantBusTicket(
  result: TurnMutationResult,
  player: PlayerRecord,
  nowIso: string,
): { reveal: CardRevealPayload | null; expiredOthers: boolean } {
  const drawn = drawBusTicketCard(result.game.bus_tickets_deck);
  if (!drawn) {
    return { reveal: null, expiredOthers: false };
  }
  result.game.bus_tickets_deck = drawn.nextDeck;

  if (drawn.ticket.expiresOthers) {
    for (const p of result.players) {
      p.bus_tickets = p.id === player.id ? 1 : 0;
    }
    pushBadge(result.game.dice_state, player.id, 'Bilet Expirare!', 'negative', nowIso);
  } else {
    player.bus_tickets += 1;
    pushBadge(result.game.dice_state, player.id, '+1 Bilet Autobuz', 'positive', nowIso);
  }

  const reveal: CardRevealPayload = {
    revealId: makeEventId('reveal'),
    deck: 'bus',
    cardId: drawn.ticket.id,
    title: drawn.ticket.title,
    text: drawn.ticket.subtitle,
    drawnByPlayerId: player.id,
    drawnByName: player.name,
    drawnByColor: player.color,
    expiresOthers: drawn.ticket.expiresOthers,
    requiresAck: true,
  };
  return { reveal, expiredOthers: drawn.ticket.expiresOthers };
}

function openCardReveal(
  result: TurnMutationResult,
  player: PlayerRecord,
  deck: 'chance' | 'community',
  spaceIndex: number,
  nowIso: string,
): void {
  const deckKey = deck === 'chance' ? 'chance_deck' : 'community_deck';
  const { card, nextDeck } = drawCardFromDeck(result.game[deckKey], deck);
  result.game[deckKey] = nextDeck;

  const repairsBreakdown =
    card.effect.kind === 'repairs'
      ? calculateRepairsBreakdown(player.id, result.properties, card.effect.rates)
      : undefined;

  const reveal: CardRevealPayload = {
    revealId: makeEventId('reveal'),
    deck,
    cardId: card.id,
    title: card.title,
    text: card.text,
    drawnByPlayerId: player.id,
    drawnByName: player.name,
    drawnByColor: player.color,
    repairsBreakdown,
    requiresAck: true,
  };

  result.game.dice_state.pendingAction =
    card.effect.kind === 'pay_or_chance'
      ? { type: 'card_pay_or_chance', reveal, amount: card.effect.amount }
      : { type: 'card_ack', reveal };
  result.game.turn_phase = 'action_required';

  const label = deck === 'chance' ? 'Șansă' : 'Cufărul Comunității';
  setLastEvent(
    result.game,
    'card_drawn',
    `${label}: ${player.name} a tras un cartonaș.`,
    player.id,
    spaceIndex,
    nowIso,
    reveal,
  );
}

function checkWinnerState(result: TurnMutationResult, nowIso: string): boolean {
  const alive = result.players.filter((p) => !p.is_bankrupt);
  if (alive.length === 1 && result.players.length >= 2) {
    result.game.status = 'finished';
    result.game.winner_player_id = alive[0].id;
    result.game.finished_at = nowIso;
    result.game.dice_state.pendingAction = null;
    result.game.dice_state.pendingFollowUp = null;
    result.game.dice_state.pending_speed_die_action = null;
    result.game.dice_state.extraRollGranted = false;
    result.game.turn_phase = 'awaiting_end_turn';
    setLastEvent(
      result.game,
      'game_won',
      `${alive[0].name} a câștigat partida de Monopoly Ediția Mega România!`,
      alive[0].id,
      alive[0].position,
      nowIso,
    );
    return true;
  }
  return false;
}

export function startRollPhase(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  roll: MegaRollResult,
  rollId: string = makeEventId('roll'),
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  if (hasActiveAuctionLock(snapshot)) {
    throw new Error('Există o licitație activă. Finalizează licitația înainte de a arunca zarurile.');
  }
  const result = cloneSnapshot(snapshot);
  const player = getActivePlayer(result);
  if (result.game.turn_phase !== 'awaiting_roll') {
    throw new Error('Nu poți arunca zarurile în această fază.');
  }

  result.game.dice_state = {
    ...result.game.dice_state,
    rollId,
    die1: roll.die1,
    die2: roll.die2,
    speedDie: roll.speedDie,
    inJailRoll: roll.inJailRoll,
    isDouble: roll.isDouble,
    isTriple: roll.isTriple,
    numericSum: roll.numericSum,
    extraRollGranted: false,
    pendingFollowUp: null,
    pending_speed_die_action: null,
    pendingAction: null,
    moveTrace: null,
    moveSource: 'dice',
    rollPurpose: 'turn',
    rolledAt: nowIso,
  };
  result.game.turn_phase = 'rolling';
  setLastEvent(
    result.game,
    'dice_rolled',
    `${player.name} a aruncat ${formatDiceSummary(result.game.dice_state)}.`,
    player.id,
    player.position,
    nowIso,
  );
  return result;
}

export function startUtilityRentRoll(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  roll: MegaRollResult,
  rollId: string = makeEventId('roll_util'),
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  if (hasActiveAuctionLock(snapshot)) {
    throw new Error('Există o licitație activă.');
  }
  const result = cloneSnapshot(snapshot);
  const player = getActivePlayer(result);
  const pending = result.game.dice_state.pendingAction;
  if (!pending || pending.type !== 'utility_rent_roll') {
    throw new Error('Nu este necesară aruncarea zarurilor pentru utilitate acum.');
  }

  result.game.dice_state = {
    ...result.game.dice_state,
    rollId,
    die1: roll.die1,
    die2: roll.die2,
    speedDie: roll.speedDie,
    inJailRoll: false,
    isDouble: roll.isDouble,
    isTriple: roll.isTriple,
    numericSum: roll.numericSum,
    rollPurpose: 'utility_rent',
    // Keep utility target metadata in pendingAction during rolling
    pendingAction: pending,
    rolledAt: nowIso,
  };
  result.game.turn_phase = 'rolling';
  setLastEvent(
    result.game,
    'utility_dice_rolled',
    `${player.name} aruncă zarurile pentru chiria Utilității (${formatDiceSummary(result.game.dice_state)}).`,
    player.id,
    pending.spaceIndex,
    nowIso,
  );
  return result;
}

export function applyPostRollMovement(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  const result = cloneSnapshot(snapshot);
  if (hasActiveAuctionLock(snapshot) || result.game.turn_phase !== 'rolling') {
    return result;
  }

  const player = getActivePlayer(result);
  const d = result.game.dice_state;

  // Aruncare specială pentru calculul chiriei unei Utilități (după Bilet de Autobuz / Șansă / Cufăr)
  if (d.rollPurpose === 'utility_rent' && d.pendingAction?.type === 'utility_rent_roll') {
    const utilAction = d.pendingAction;
    const sum = d.numericSum ?? (d.die1 ?? 0) + (d.die2 ?? 0);
    const rent = calculateRent(utilAction.propertyKey, result.properties, sum);
    const owner = result.players.find((p) => p.id === utilAction.ownerPlayerId);
    const space = PROPERTY_BY_KEY.get(utilAction.propertyKey);
    d.rollPurpose = 'turn';
    d.pendingAction = {
      type: 'pay_rent',
      propertyKey: utilAction.propertyKey,
      ownerPlayerId: utilAction.ownerPlayerId,
      amount: rent,
      spaceIndex: utilAction.spaceIndex,
    };
    result.game.turn_phase = 'action_required';
    setLastEvent(
      result.game,
      'rent_due',
      `Zaruri Utilitate (${sum}): ${player.name} datorează ${formatMoney(rent)} către ${owner?.name ?? 'proprietar'} (${space?.name}).`,
      player.id,
      utilAction.spaceIndex,
      nowIso,
    );
    return result;
  }

  const die1 = d.die1 ?? 1;
  const die2 = d.die2 ?? 1;
  const speedDie = d.speedDie ?? null;
  const isDouble = Boolean(d.isDouble);
  const isTriple = Boolean(d.isTriple);

  // Caz special: Închisoare (doar 2 zaruri standard)
  if (d.inJailRoll && player.in_jail) {
    if (isDouble) {
      player.in_jail = false;
      player.jail_turns = 0;
      player.doubles_streak = 0;
      d.extraRollGranted = false;
      d.pendingFollowUp = null;
      const steps = die1 + die2;
      const pathInfo = buildClockwisePath(player.position, steps);
      applyMoveTrace(result, player, player.position, pathInfo, true, 'dice', nowIso);
      pushBadge(d, player.id, 'Dublă! Liber', 'positive', nowIso);
      setLastEvent(
        result.game,
        'jail_escaped_double',
        `${player.name} a dat dublă și a ieșit gratuit din Închisoare!`,
        player.id,
        pathInfo.to,
        nowIso,
      );
      return result;
    }

    const nextTurns = player.jail_turns + 1;
    if (nextTurns >= 3) {
      if (player.balance >= JAIL_FINE_AMOUNT) {
        player.balance -= JAIL_FINE_AMOUNT;
        player.in_jail = false;
        player.jail_turns = 0;
        if (result.game.free_parking_enabled) {
          result.game.free_parking_pot += JAIL_FINE_AMOUNT;
        }
        result.newTransactions.push({
          game_id: result.game.id,
          from_player_id: player.id,
          to_player_id: null,
          amount: JAIL_FINE_AMOUNT,
          type: 'jail_fine',
          description: `${player.name} a plătit amenda obligatorie M50 (3 ture în Închisoare).`,
        });
        pushBadge(d, player.id, `-M${JAIL_FINE_AMOUNT}`, 'negative', nowIso);
        const pathInfo = buildClockwisePath(player.position, die1 + die2);
        applyMoveTrace(result, player, player.position, pathInfo, true, 'dice', nowIso);
        setLastEvent(
          result.game,
          'jail_mandatory_paid',
          `${player.name} a plătit M50 după 3 ture și avansează ${die1 + die2} spații.`,
          player.id,
          pathInfo.to,
          nowIso,
        );
        return result;
      }

      player.jail_turns = 3;
      result.game.turn_phase = 'action_required';
      d.pendingAction = {
        type: 'jail_mandatory_fine',
        amount: JAIL_FINE_AMOUNT,
        pendingMoveSteps: die1 + die2,
      };
      setLastEvent(
        result.game,
        'jail_fine_required',
        `${player.name} trebuie să achite M50 pentru a ieși din Închisoare.`,
        player.id,
        player.position,
        nowIso,
      );
      return result;
    }

    player.jail_turns = nextTurns;
    d.extraRollGranted = false;
    d.pendingAction = null;
    result.game.turn_phase = 'awaiting_end_turn';
    pushBadge(d, player.id, `Închisoare (${nextTurns}/3)`, 'neutral', nowIso);
    setLastEvent(
      result.game,
      'jail_stay',
      `${player.name} nu a dat dublă și rămâne în Închisoare (${nextTurns}/3).`,
      player.id,
      player.position,
      nowIso,
    );
    return result;
  }

  // 3 duble / triple la rând → direct la Închisoare fără M200
  if (isDouble && player.doubles_streak + 1 >= 3) {
    sendPlayerToJailDirect(
      result,
      player,
      `${player.name} a dat 3 duble la rând și merge direct la Închisoare!`,
      nowIso,
    );
    return result;
  }

  // Triplă (d1 === d2 === speedDie)
  if (isTriple) {
    player.doubles_streak += 1;
    d.extraRollGranted = true;
    d.pendingFollowUp = null;
    d.pending_speed_die_action = null;
    d.moveTrace = null;
    d.pendingAction = { type: 'choose_triple_destination' };
    result.game.turn_phase = 'action_required';
    pushBadge(d, player.id, 'Triplă! Alege căsuța', 'positive', nowIso);
    setLastEvent(
      result.game,
      'triple_rolled',
      `${player.name} a dat Triplă! Alege orice spațiu de pe tabla 3D.`,
      player.id,
      player.position,
      nowIso,
    );
    return result;
  }

  if (isDouble) {
    player.doubles_streak += 1;
    d.extraRollGranted = true;
  } else {
    player.doubles_streak = 0;
    d.extraRollGranted = false;
  }

  const followUp = speedDie === 'mr_monopoly' ? 'mr_monopoly' : speedDie === 'bus' ? 'bus' : null;
  d.pendingFollowUp = followUp;
  d.pending_speed_die_action = followUp;

  const steps = die1 + die2 + (typeof speedDie === 'number' ? speedDie : 0);
  const pathInfo = buildClockwisePath(player.position, steps);
  applyMoveTrace(result, player, player.position, pathInfo, true, 'dice', nowIso);
  setLastEvent(
    result.game,
    'player_moved',
    `${player.name} avansează ${steps} spații până la ${SPACE_BY_INDEX.get(pathInfo.to)?.name ?? pathInfo.to}.`,
    player.id,
    pathInfo.to,
    nowIso,
  );
  return result;
}

export function continueAfterAction(
  result: TurnMutationResult,
  nowIso: string = new Date().toISOString(),
  activeAuction?: AuctionRecord | null,
): TurnMutationResult {
  // GUARD STRICT: cât timp există o licitație activă, niciun pas automat (Mr. Monopoly, Autobuz, extra roll, end_turn) nu rulează!
  if (
    activeAuction?.status === 'active' ||
    result.game.dice_state.pendingAction?.type === 'auction_active'
  ) {
    return result;
  }

  if (checkWinnerState(result, nowIso)) return result;

  const player = getActivePlayer(result);
  const d = result.game.dice_state;
  d.pendingAction = null;

  const speedAction = d.pending_speed_die_action ?? d.pendingFollowUp ?? null;

  if (!player.in_jail && !player.is_bankrupt) {
    if (speedAction === 'mr_monopoly') {
      d.pendingFollowUp = null;
      d.pending_speed_die_action = null;
      const unownedIdx = findNextUnownedProperty(player.position, result.properties);
      const targetIdx =
        unownedIdx ?? findNextOpponentRentProperty(player.position, player.id, result.properties);
      if (targetIdx !== null && targetIdx !== player.position) {
        const pathInfo = buildClockwisePathToTarget(player.position, targetIdx);
        applyMoveTrace(result, player, player.position, pathInfo, true, 'mr_monopoly', nowIso);
        pushBadge(d, player.id, 'Mr. Monopoly!', 'neutral', nowIso);
        setLastEvent(
          result.game,
          'mr_monopoly_bonus',
          unownedIdx !== null
            ? `Mr. Monopoly: ${player.name} merge la următoarea proprietate liberă (${SPACE_BY_INDEX.get(targetIdx)?.name}).`
            : `Mr. Monopoly: toate proprietățile sunt ocupate; ${player.name} merge la ${SPACE_BY_INDEX.get(targetIdx)?.name}.`,
          player.id,
          targetIdx,
          nowIso,
        );
        return result;
      }
    }

    if (speedAction === 'bus') {
      d.pendingFollowUp = null;
      d.pending_speed_die_action = null;
      const { reveal, expiredOthers } = drawAndGrantBusTicket(result, player, nowIso);
      const targetIdx = findNextChanceOrCommunity(player.position);
      const pathInfo = buildClockwisePathToTarget(player.position, targetIdx);
      applyMoveTrace(result, player, player.position, pathInfo, true, 'card', nowIso);
      const msg = expiredOthers
        ? `${player.name} a tras biletul de expirare! Toate celelalte Bilete de Autobuz au expirat.`
        : reveal
          ? `Autobuz: ${player.name} a primit un Bilet de Autobuz și merge la ${SPACE_BY_INDEX.get(targetIdx)?.name}.`
          : `Nu mai sunt Bilete de Autobuz în joc — ${player.name} merge la ${SPACE_BY_INDEX.get(targetIdx)?.name}.`;
      setLastEvent(
        result.game,
        expiredOthers ? 'bus_ticket_expired_others' : 'bus_die_bonus',
        msg,
        player.id,
        targetIdx,
        nowIso,
        reveal ? { ...reveal, requiresAck: false } : null,
      );
      return result;
    }

    if (d.extraRollGranted) {
      d.extraRollGranted = false;
      d.moveTrace = null;
      result.game.turn_phase = 'awaiting_roll';
      setLastEvent(
        result.game,
        'extra_roll',
        `${player.name} a dat dublă și mai poate arunca o dată!`,
        player.id,
        player.position,
        nowIso,
      );
      return result;
    }
  }

  result.game.turn_phase = 'awaiting_end_turn';
  return result;
}

export function resolveCurrentSpace(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  const result = cloneSnapshot(snapshot);
  if (hasActiveAuctionLock(snapshot) || result.game.turn_phase !== 'moving') {
    return result;
  }

  const player = getActivePlayer(result);
  const d = result.game.dice_state;
  const trace = d.moveTrace;
  const moveSource = d.moveSource ?? 'dice';
  d.moveTrace = null;

  if (player.in_jail && player.position === JAIL_SPACE_INDEX && trace?.directJump) {
    d.extraRollGranted = false;
    d.pendingFollowUp = null;
    d.pending_speed_die_action = null;
    d.pendingAction = null;
    result.game.turn_phase = 'awaiting_end_turn';
    return result;
  }

  const space = SPACE_BY_INDEX.get(player.position);
  if (!space) return continueAfterAction(result, nowIso);

  if (isOwnableSpace(space)) {
    const propState = result.properties.find((p) => p.property_key === space.key);
    if (!propState || propState.owner_player_id === null) {
      d.pendingAction = {
        type: 'buy_or_auction',
        propertyKey: space.key,
        price: space.price ?? 0,
        spaceIndex: space.index,
      };
      result.game.turn_phase = 'action_required';
      setLastEvent(
        result.game,
        'property_available',
        `${space.name} este disponibilă pentru ${formatMoney(space.price ?? 0)}.`,
        player.id,
        space.index,
        nowIso,
      );
      return result;
    }

    if (propState.owner_player_id === player.id) {
      setLastEvent(
        result.game,
        'own_property',
        `${player.name} a ajuns pe propria proprietate (${space.name}).`,
        player.id,
        space.index,
        nowIso,
      );
      return continueAfterAction(result, nowIso);
    }

    if (propState.is_mortgaged) {
      setLastEvent(
        result.game,
        'mortgaged_property',
        `${space.name} este ipotecată — nu se plătește chirie.`,
        player.id,
        space.index,
        nowIso,
      );
      return continueAfterAction(result, nowIso);
    }

    // Regulă oficială Utilități: dacă ajungi prin Bilet de Autobuz / Șansă / Cufăr, arunci din nou zarurile!
    if (space.kind === 'utility' && (moveSource === 'bus_ticket' || moveSource === 'card')) {
      d.pendingAction = {
        type: 'utility_rent_roll',
        propertyKey: space.key,
        ownerPlayerId: propState.owner_player_id,
        spaceIndex: space.index,
      };
      result.game.turn_phase = 'action_required';
      setLastEvent(
        result.game,
        'utility_rent_roll_required',
        `${player.name}: aruncă zarurile pentru a calcula chiria la ${space.name}!`,
        player.id,
        space.index,
        nowIso,
      );
      return result;
    }

    const diceSumForRent = d.numericSum ?? (d.die1 ?? 0) + (d.die2 ?? 0);
    const rent = calculateRent(space.key, result.properties, diceSumForRent);
    if (rent > 0) {
      const owner = result.players.find((p) => p.id === propState.owner_player_id);
      d.pendingAction = {
        type: 'pay_rent',
        propertyKey: space.key,
        ownerPlayerId: propState.owner_player_id,
        amount: rent,
        spaceIndex: space.index,
      };
      result.game.turn_phase = 'action_required';
      setLastEvent(
        result.game,
        'rent_due',
        `${player.name} datorează ${formatMoney(rent)} chirie către ${owner?.name ?? 'proprietar'} (${space.name}).`,
        player.id,
        space.index,
        nowIso,
      );
      return result;
    }
    return continueAfterAction(result, nowIso);
  }

  if (space.kind === 'tax') {
    const amount = space.taxAmount ?? 0;
    d.pendingAction = {
      type: 'pay_tax',
      amount,
      spaceIndex: space.index,
      toFreeParking: result.game.free_parking_enabled,
    };
    result.game.turn_phase = 'action_required';
    setLastEvent(
      result.game,
      'tax_due',
      `${player.name} trebuie să plătească ${space.name} (${formatMoney(amount)}).`,
      player.id,
      space.index,
      nowIso,
    );
    return result;
  }

  if (space.kind === 'go_to_jail') {
    sendPlayerToJailDirect(
      result,
      player,
      `${player.name} a ajuns pe Du-te la Închisoare!`,
      nowIso,
    );
    return result;
  }

  if (space.kind === 'free_parking') {
    if (result.game.free_parking_enabled && result.game.free_parking_pot > 0) {
      const pot = result.game.free_parking_pot;
      result.game.free_parking_pot = 0;
      player.balance += pot;
      result.newTransactions.push({
        game_id: result.game.id,
        from_player_id: null,
        to_player_id: player.id,
        amount: pot,
        type: 'free_parking_pot',
        description: `${player.name} a încasat potul Parcării Gratuite (${formatMoney(pot)}).`,
      });
      pushBadge(d, player.id, `+${formatMoney(pot)}`, 'positive', nowIso);
      setLastEvent(
        result.game,
        'free_parking_won',
        `${player.name} a încasat ${formatMoney(pot)} din Parcarea Gratuită!`,
        player.id,
        space.index,
        nowIso,
      );
    } else {
      setLastEvent(
        result.game,
        'free_parking',
        `${player.name} se odihnește la Parcare Gratuită.`,
        player.id,
        space.index,
        nowIso,
      );
    }
    return continueAfterAction(result, nowIso);
  }

  if (space.kind === 'auction') {
    const hasUnowned = result.properties.some((p) => p.owner_player_id === null);
    if (hasUnowned) {
      d.pendingAction = { type: 'choose_auction_property' };
      result.game.turn_phase = 'action_required';
      setLastEvent(
        result.game,
        'auction_space',
        `${player.name} a ajuns pe Licitație! Alege o proprietate liberă pentru licitație.`,
        player.id,
        space.index,
        nowIso,
      );
      return result;
    }

    const diceSum = d.numericSum ?? (d.die1 ?? 0) + (d.die2 ?? 0);
    const highestIdx = findHighestRentOpponentProperty(player.id, result.properties, diceSum);
    if (highestIdx !== null && highestIdx !== player.position) {
      const pathInfo = buildClockwisePathToTarget(player.position, highestIdx);
      applyMoveTrace(result, player, player.position, pathInfo, true, 'dice', nowIso);
      setLastEvent(
        result.game,
        'auction_space_full',
        `Nu mai sunt proprietăți libere — ${player.name} merge la proprietatea cu cea mai mare chirie (${SPACE_BY_INDEX.get(highestIdx)?.name}).`,
        player.id,
        highestIdx,
        nowIso,
      );
      return result;
    }
    return continueAfterAction(result, nowIso);
  }

  // Bilet de Autobuz (32)
  if (space.kind === 'bus_ticket') {
    const { reveal, expiredOthers } = drawAndGrantBusTicket(result, player, nowIso);
    if (!reveal) {
      setLastEvent(
        result.game,
        'bus_ticket_empty',
        'Nu mai sunt Bilete de Autobuz în joc.',
        player.id,
        space.index,
        nowIso,
      );
      return continueAfterAction(result, nowIso);
    }
    d.pendingAction = { type: 'bus_ticket_drawn_choice', reveal };
    result.game.turn_phase = 'action_required';
    setLastEvent(
      result.game,
      expiredOthers ? 'bus_ticket_expired_others' : 'bus_ticket_drawn',
      expiredOthers
        ? `${player.name} a tras biletul de expirare! Toate celelalte Bilete de Autobuz au expirat.`
        : `${player.name} a tras un Bilet de Autobuz.`,
      player.id,
      space.index,
      nowIso,
      reveal,
    );
    return result;
  }

  // Cadou de ziua de naștere (47)
  if (space.kind === 'birthday') {
    d.pendingAction = { type: 'birthday_choice' };
    result.game.turn_phase = 'action_required';
    setLastEvent(
      result.game,
      'birthday',
      `${player.name}: alege +M${BIRTHDAY_CASH_GIFT} sau +1 Bilet de Autobuz.`,
      player.id,
      space.index,
      nowIso,
    );
    return result;
  }

  // Șansă / Cufărul Comunității (toate cele 32 de cartonașe oficiale cu flip 3D!)
  if (space.kind === 'chance' || space.kind === 'community') {
    openCardReveal(result, player, space.kind, space.index, nowIso);
    return result;
  }

  setLastEvent(
    result.game,
    'landed_neutral',
    `${player.name} se află pe ${space.name}.`,
    player.id,
    space.index,
    nowIso,
  );
  return continueAfterAction(result, nowIso);
}

export function applyCardAck(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  if (hasActiveAuctionLock(snapshot)) {
    throw new Error('Există o licitație activă.');
  }
  const result = cloneSnapshot(snapshot);
  const player = getActivePlayer(result);
  const action = result.game.dice_state.pendingAction;
  if (!action || action.type !== 'card_ack') {
    throw new Error('Nu există un cartonaș activ de confirmat.');
  }

  const reveal = action.reveal;
  const deck = reveal.deck === 'chance' ? 'chance' : 'community';
  const { card } = drawCardFromDeck([reveal.cardId], deck);
  const label = deck === 'chance' ? 'Șansă' : 'Cufărul Comunității';

  if (card.effect.kind === 'receive_bank') {
    player.balance += card.effect.amount;
    result.newTransactions.push({
      game_id: result.game.id,
      from_player_id: null,
      to_player_id: player.id,
      amount: card.effect.amount,
      type: 'card_collect',
      description: `${label}: ${card.text.slice(0, 72)}`,
    });
    pushBadge(result.game.dice_state, player.id, `+${formatMoney(card.effect.amount)}`, 'positive', nowIso);
    return continueAfterAction(result, nowIso);
  }

  if (card.effect.kind === 'pay_bank') {
    if (player.balance < card.effect.amount) {
      result.game.dice_state.pendingAction = {
        type: 'card_payment',
        amount: card.effect.amount,
        description: `${label}: ${card.text.slice(0, 64)}`,
        toFreeParking: result.game.free_parking_enabled,
      };
      result.game.turn_phase = 'action_required';
      return result;
    }
    player.balance -= card.effect.amount;
    if (result.game.free_parking_enabled) result.game.free_parking_pot += card.effect.amount;
    result.newTransactions.push({
      game_id: result.game.id,
      from_player_id: player.id,
      to_player_id: null,
      amount: card.effect.amount,
      type: 'card_pay',
      description: `${label}: ${card.text.slice(0, 72)}`,
    });
    pushBadge(result.game.dice_state, player.id, `-${formatMoney(card.effect.amount)}`, 'negative', nowIso);
    return continueAfterAction(result, nowIso);
  }

  if (card.effect.kind === 'repairs') {
    const breakdown =
      reveal.repairsBreakdown ?? calculateRepairsBreakdown(player.id, result.properties, card.effect.rates);
    if (breakdown.total <= 0) {
      pushBadge(result.game.dice_state, player.id, 'Reparații: M0', 'neutral', nowIso);
      return continueAfterAction(result, nowIso);
    }
    if (player.balance < breakdown.total) {
      result.game.dice_state.pendingAction = {
        type: 'card_payment',
        amount: breakdown.total,
        description: `${label}: Evaluare clădiri (${formatMoney(breakdown.total)})`,
        toFreeParking: result.game.free_parking_enabled,
      };
      result.game.turn_phase = 'action_required';
      return result;
    }
    player.balance -= breakdown.total;
    if (result.game.free_parking_enabled) result.game.free_parking_pot += breakdown.total;
    result.newTransactions.push({
      game_id: result.game.id,
      from_player_id: player.id,
      to_player_id: null,
      amount: breakdown.total,
      type: 'card_repairs',
      description: `${label}: Reparații clădiri (-${formatMoney(breakdown.total)})`,
    });
    pushBadge(result.game.dice_state, player.id, `-${formatMoney(breakdown.total)}`, 'negative', nowIso);
    return continueAfterAction(result, nowIso);
  }

  if (card.effect.kind === 'collect_from_each_player') {
    let totalCollected = 0;
    for (const other of result.players) {
      if (other.id === player.id || other.is_bankrupt) continue;
      if (other.balance < card.effect.amount) {
        // Încercare automată de lichidare pentru a păstra soldul >= M0
        const afterLiq = applyAutoLiquidate(result, other.id, card.effect.amount, nowIso);
        result.players = afterLiq.players;
        result.properties = afterLiq.properties;
        result.newTransactions.push(...afterLiq.newTransactions);
      }
      const updatedOther = result.players.find((p) => p.id === other.id)!;
      const paid = Math.min(updatedOther.balance, card.effect.amount);
      if (paid > 0) {
        updatedOther.balance -= paid;
        totalCollected += paid;
        result.newTransactions.push({
          game_id: result.game.id,
          from_player_id: updatedOther.id,
          to_player_id: player.id,
          amount: paid,
          type: 'card_collect_players',
          description: `${label}: ${updatedOther.name} → ${player.name} (${formatMoney(paid)})`,
        });
      }
      if (paid < card.effect.amount) {
        // Nu are suficient nici după lichidare → faliment către creditor
        const afterBankrupt = applyBankruptcy(result, updatedOther.id, player.id, nowIso);
        result.game = afterBankrupt.game;
        result.players = afterBankrupt.players;
        result.properties = afterBankrupt.properties;
        result.newTransactions.push(...afterBankrupt.newTransactions);
      }
    }
    const activeAfter = getActivePlayer(result);
    activeAfter.balance += totalCollected;
    pushBadge(result.game.dice_state, activeAfter.id, `+${formatMoney(totalCollected)}`, 'positive', nowIso);
    return continueAfterAction(result, nowIso);
  }

  if (card.effect.kind === 'get_out_of_jail_card') {
    player.get_out_of_jail_cards += 1;
    pushBadge(result.game.dice_state, player.id, '+1 Ieșire Gratis', 'positive', nowIso);
    return continueAfterAction(result, nowIso);
  }

  if (card.effect.kind === 'go_to_jail') {
    sendPlayerToJailDirect(result, player, `${label}: ${card.text}`, nowIso);
    return result;
  }

  if (card.effect.kind === 'move_to_forward') {
    const pathInfo = buildClockwisePathToTarget(player.position, card.effect.spaceIndex);
    applyMoveTrace(
      result,
      player,
      player.position,
      pathInfo,
      card.effect.passStart,
      'card',
      nowIso,
    );
    return result;
  }

  if (card.effect.kind === 'move_to_backward') {
    const pathInfo = buildBackwardPathToTarget(player.position, card.effect.spaceIndex);
    applyMoveTrace(result, player, player.position, pathInfo, false, 'card', nowIso);
    return result;
  }

  if (card.effect.kind === 'move_relative') {
    const steps = Math.abs(card.effect.delta);
    const pathInfo =
      card.effect.delta < 0
        ? buildBackwardPath(player.position, steps)
        : buildClockwisePath(player.position, steps);
    applyMoveTrace(result, player, player.position, pathInfo, false, 'card', nowIso);
    return result;
  }

  return continueAfterAction(result, nowIso);
}

export function applyPayOrChanceChoice(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  choice: 'pay' | 'chance',
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  if (hasActiveAuctionLock(snapshot)) {
    throw new Error('Există o licitație activă.');
  }
  const result = cloneSnapshot(snapshot);
  const player = getActivePlayer(result);
  const action = result.game.dice_state.pendingAction;
  if (!action || action.type !== 'card_pay_or_chance') {
    throw new Error('Acțiunea curentă nu permite alegerea Amendă / Șansă.');
  }

  if (choice === 'chance') {
    openCardReveal(result, player, 'chance', player.position, nowIso);
    return result;
  }

  if (player.balance < action.amount) {
    result.game.dice_state.pendingAction = {
      type: 'card_payment',
      amount: action.amount,
      description: 'Cufărul Comunității: Amendă parcare M10',
      toFreeParking: result.game.free_parking_enabled,
    };
    return result;
  }

  player.balance -= action.amount;
  if (result.game.free_parking_enabled) result.game.free_parking_pot += action.amount;
  result.newTransactions.push({
    game_id: result.game.id,
    from_player_id: player.id,
    to_player_id: null,
    amount: action.amount,
    type: 'card_pay',
    description: `${player.name} a plătit amenda de parcare (M${action.amount}).`,
  });
  pushBadge(result.game.dice_state, player.id, `-M${action.amount}`, 'negative', nowIso);
  return continueAfterAction(result, nowIso);
}

export function applyBusTicketDrawnChoice(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  choice: 'use_now' | 'keep',
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  if (hasActiveAuctionLock(snapshot)) {
    throw new Error('Există o licitație activă.');
  }
  const result = cloneSnapshot(snapshot);
  const player = getActivePlayer(result);
  if (result.game.dice_state.pendingAction?.type !== 'bus_ticket_drawn_choice') {
    throw new Error('Nu există un Bilet de Autobuz proaspăt extras.');
  }

  if (choice === 'use_now' && player.bus_tickets > 0) {
    result.game.dice_state.pendingAction = {
      type: 'choose_bus_destination',
      fromStartOfTurn: false,
    };
    result.game.turn_phase = 'action_required';
    setLastEvent(
      result.game,
      'bus_ticket_selecting',
      `${player.name}: alege orice spațiu din această latură (inclusiv colțuri).`,
      player.id,
      player.position,
      nowIso,
    );
    return result;
  }

  return continueAfterAction(result, nowIso);
}

export function applyStartUseBusTicket(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  if (hasActiveAuctionLock(snapshot)) {
    throw new Error('Există o licitație activă.');
  }
  const result = cloneSnapshot(snapshot);
  const player = getActivePlayer(result);
  if (result.game.turn_phase !== 'awaiting_roll') {
    throw new Error('Poți folosi un Bilet de Autobuz doar la începutul turei.');
  }
  if (player.in_jail) {
    throw new Error('Nu poți folosi Biletul de Autobuz cât ești în Închisoare.');
  }
  if (player.bus_tickets <= 0) {
    throw new Error('Nu deții niciun Bilet de Autobuz.');
  }

  result.game.turn_phase = 'action_required';
  result.game.dice_state.pendingAction = {
    type: 'choose_bus_destination',
    fromStartOfTurn: true,
  };
  setLastEvent(
    result.game,
    'bus_ticket_selecting',
    `${player.name}: alege destinația de pe latura curentă pentru Biletul de Autobuz.`,
    player.id,
    player.position,
    nowIso,
  );
  return result;
}

export function applyCancelBusDestination(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'>,
): TurnMutationResult {
  const result = cloneSnapshot(snapshot);
  const action = result.game.dice_state.pendingAction;
  if (!action || action.type !== 'choose_bus_destination' || !action.fromStartOfTurn) {
    return result;
  }
  result.game.dice_state.pendingAction = null;
  result.game.turn_phase = 'awaiting_roll';
  return result;
}

export function applyBusDestination(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  targetSpaceIndex: number,
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  if (hasActiveAuctionLock(snapshot)) {
    throw new Error('Există o licitație activă.');
  }
  const result = cloneSnapshot(snapshot);
  const player = getActivePlayer(result);
  const action = result.game.dice_state.pendingAction;
  if (!action || action.type !== 'choose_bus_destination') {
    throw new Error('Nu ești în modul de alegere destinație pentru Biletul de Autobuz.');
  }
  if (player.bus_tickets <= 0) {
    throw new Error('Nu mai ai niciun Bilet de Autobuz disponibil.');
  }

  const valid = getBusTicketValidSpaces(player.position);
  if (!valid.includes(targetSpaceIndex)) {
    throw new Error('Poți alege doar un spațiu înainte pe aceeași latură (inclusiv colțul de capăt).');
  }

  player.bus_tickets -= 1;
  player.doubles_streak = 0;
  result.game.dice_state.extraRollGranted = false;
  result.game.dice_state.pendingFollowUp = null;
  result.game.dice_state.pending_speed_die_action = null;

  const pathInfo = buildClockwisePathToTarget(player.position, targetSpaceIndex);
  applyMoveTrace(result, player, player.position, pathInfo, true, 'bus_ticket', nowIso);
  pushBadge(result.game.dice_state, player.id, 'Bilet Autobuz', 'neutral', nowIso);
  setLastEvent(
    result.game,
    'bus_ticket_used',
    `${player.name} folosește un Bilet de Autobuz spre ${SPACE_BY_INDEX.get(targetSpaceIndex)?.name ?? targetSpaceIndex}.`,
    player.id,
    targetSpaceIndex,
    nowIso,
  );
  return result;
}

export function applyTripleDestination(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  targetSpaceIndex: number,
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  if (hasActiveAuctionLock(snapshot)) {
    throw new Error('Există o licitație activă.');
  }
  const result = cloneSnapshot(snapshot);
  const player = getActivePlayer(result);
  if (result.game.dice_state.pendingAction?.type !== 'choose_triple_destination') {
    throw new Error('Nu ești în modul de alegere destinație pentru Triplă.');
  }
  const normalizedTarget = ((targetSpaceIndex % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  const pathInfo =
    normalizedTarget === player.position
      ? { path: [normalizedTarget], to: normalizedTarget, passedStart: false }
      : buildClockwisePathToTarget(player.position, normalizedTarget);

  applyMoveTrace(result, player, player.position, pathInfo, true, 'triple', nowIso);
  setLastEvent(
    result.game,
    'triple_chosen',
    `${player.name} a ales să sară la ${SPACE_BY_INDEX.get(normalizedTarget)?.name ?? normalizedTarget}.`,
    player.id,
    normalizedTarget,
    nowIso,
  );
  return result;
}

export function applyBuyProperty(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  if (hasActiveAuctionLock(snapshot)) {
    throw new Error('Există o licitație activă.');
  }
  const result = cloneSnapshot(snapshot);
  const player = getActivePlayer(result);
  const action = result.game.dice_state.pendingAction;
  if (!action || action.type !== 'buy_or_auction') {
    throw new Error('Nu există o proprietate disponibilă pentru cumpărare acum.');
  }
  if (player.balance < action.price) {
    throw new Error(
      'Sold insuficient pentru cumpărare. Folosește „Fă rost de bani” sau pornește licitația.',
    );
  }

  const propState = result.properties.find((p) => p.property_key === action.propertyKey);
  if (!propState || propState.owner_player_id !== null) {
    throw new Error('Proprietatea a fost deja cumpărată.');
  }

  player.balance -= action.price;
  propState.owner_player_id = player.id;
  propState.updated_at = nowIso;

  const space = PROPERTY_BY_KEY.get(action.propertyKey);
  result.newTransactions.push({
    game_id: result.game.id,
    from_player_id: player.id,
    to_player_id: null,
    amount: action.price,
    type: 'buy_property',
    description: `${player.name} a cumpărat ${space?.name ?? action.propertyKey}.`,
  });
  pushBadge(result.game.dice_state, player.id, `-${formatMoney(action.price)}`, 'negative', nowIso);
  if (space?.colorGroup) {
    const ownership = getGroupOwnership(space.colorGroup, player.id, result.properties);
    if (ownership.hasFullMonopoly) {
      pushBadge(result.game.dice_state, player.id, 'MONOPOL!', 'gold', nowIso, space.index);
    }
  }
  setLastEvent(
    result.game,
    'property_bought',
    `${player.name} a cumpărat ${space?.name ?? action.propertyKey} pentru ${formatMoney(action.price)}.`,
    player.id,
    action.spaceIndex,
    nowIso,
  );
  return continueAfterAction(result, nowIso);
}

export function applyPaymentAction(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  if (hasActiveAuctionLock(snapshot)) {
    throw new Error('Există o licitație activă.');
  }
  const result = cloneSnapshot(snapshot);
  const player = getActivePlayer(result);
  const action = result.game.dice_state.pendingAction;
  if (!action) throw new Error('Nu există nicio plată activă.');

  if (
    action.type !== 'pay_rent' &&
    action.type !== 'pay_tax' &&
    action.type !== 'card_payment' &&
    action.type !== 'jail_mandatory_fine'
  ) {
    throw new Error('Acțiunea curentă nu este o plată.');
  }

  if (player.balance < action.amount) {
    throw new Error(
      `Sold insuficient! Mai ai nevoie de ${formatMoney(action.amount - player.balance)}.`,
    );
  }

  player.balance -= action.amount;
  pushBadge(result.game.dice_state, player.id, `-${formatMoney(action.amount)}`, 'negative', nowIso);

  if (action.type === 'pay_rent') {
    const owner = result.players.find((p) => p.id === action.ownerPlayerId);
    if (owner) {
      owner.balance += action.amount;
      pushBadge(result.game.dice_state, owner.id, `+${formatMoney(action.amount)}`, 'positive', nowIso);
    }
    const space = PROPERTY_BY_KEY.get(action.propertyKey);
    result.newTransactions.push({
      game_id: result.game.id,
      from_player_id: player.id,
      to_player_id: action.ownerPlayerId,
      amount: action.amount,
      type: 'rent',
      description: `${player.name} a plătit chirie către ${owner?.name ?? 'proprietar'} (${space?.name ?? action.propertyKey}).`,
    });
    setLastEvent(
      result.game,
      'rent_paid',
      `${player.name} a plătit ${formatMoney(action.amount)} chirie către ${owner?.name ?? 'proprietar'}.`,
      player.id,
      action.spaceIndex,
      nowIso,
    );
    return continueAfterAction(result, nowIso);
  }

  if (action.type === 'pay_tax' || action.type === 'card_payment') {
    if (action.toFreeParking) {
      result.game.free_parking_pot += action.amount;
    }
    result.newTransactions.push({
      game_id: result.game.id,
      from_player_id: player.id,
      to_player_id: null,
      amount: action.amount,
      type: action.type === 'pay_tax' ? 'tax' : 'card_pay',
      description:
        action.type === 'pay_tax'
          ? `${player.name} a plătit impozit (${formatMoney(action.amount)}).`
          : `${player.name} — ${action.description}`,
    });
    setLastEvent(
      result.game,
      'payment_done',
      `${player.name} a plătit ${formatMoney(action.amount)}.`,
      player.id,
      player.position,
      nowIso,
    );
    return continueAfterAction(result, nowIso);
  }

  player.in_jail = false;
  player.jail_turns = 0;
  if (result.game.free_parking_enabled) result.game.free_parking_pot += action.amount;
  result.newTransactions.push({
    game_id: result.game.id,
    from_player_id: player.id,
    to_player_id: null,
    amount: action.amount,
    type: 'jail_fine',
    description: `${player.name} a achitat amenda obligatorie M50.`,
  });
  const pathInfo = buildClockwisePath(player.position, action.pendingMoveSteps);
  applyMoveTrace(result, player, player.position, pathInfo, true, 'dice', nowIso);
  setLastEvent(
    result.game,
    'jail_mandatory_paid',
    `${player.name} a plătit M50 și avansează ${action.pendingMoveSteps} spații.`,
    player.id,
    pathInfo.to,
    nowIso,
  );
  return result;
}

export function applyBirthdayChoice(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  choice: 'cash' | 'bus_ticket',
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  if (hasActiveAuctionLock(snapshot)) {
    throw new Error('Există o licitație activă.');
  }
  const result = cloneSnapshot(snapshot);
  const player = getActivePlayer(result);
  if (result.game.dice_state.pendingAction?.type !== 'birthday_choice') {
    throw new Error('Nu ești pe spațiul Cadou de ziua de naștere.');
  }

  if (choice === 'cash' || result.game.bus_tickets_deck.length === 0) {
    player.balance += BIRTHDAY_CASH_GIFT;
    result.newTransactions.push({
      game_id: result.game.id,
      from_player_id: null,
      to_player_id: player.id,
      amount: BIRTHDAY_CASH_GIFT,
      type: 'birthday_cash',
      description: `${player.name} a ales +${formatMoney(BIRTHDAY_CASH_GIFT)} (Cadou zi de naștere).`,
    });
    pushBadge(result.game.dice_state, player.id, `+${formatMoney(BIRTHDAY_CASH_GIFT)}`, 'positive', nowIso);
    setLastEvent(
      result.game,
      'birthday_cash',
      choice === 'bus_ticket'
        ? `Nu mai sunt Bilete de Autobuz în joc — ${player.name} primește +${formatMoney(BIRTHDAY_CASH_GIFT)}.`
        : `${player.name} a ales +${formatMoney(BIRTHDAY_CASH_GIFT)} de ziua de naștere.`,
      player.id,
      player.position,
      nowIso,
    );
    return continueAfterAction(result, nowIso);
  }

  const { reveal, expiredOthers } = drawAndGrantBusTicket(result, player, nowIso);
  if (!reveal) return continueAfterAction(result, nowIso);
  result.game.dice_state.pendingAction = { type: 'bus_ticket_drawn_choice', reveal };
  result.game.turn_phase = 'action_required';
  setLastEvent(
    result.game,
    expiredOthers ? 'bus_ticket_expired_others' : 'birthday_ticket',
    expiredOthers
      ? `${player.name} a tras biletul de expirare! Toate celelalte Bilete de Autobuz au expirat.`
      : `${player.name} a ales un Bilet de Autobuz.`,
    player.id,
    player.position,
    nowIso,
    reveal,
  );
  return result;
}

export function applyPayJailFine(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'>,
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  const result = cloneSnapshot(snapshot);
  const player = getActivePlayer(result);
  if (!player.in_jail || result.game.turn_phase !== 'awaiting_roll') {
    throw new Error('Nu poți plăti ieșirea din Închisoare acum.');
  }
  if (player.balance < JAIL_FINE_AMOUNT) {
    throw new Error('Nu ai suficienți bani (M50) pentru a ieși din Închisoare.');
  }

  player.balance -= JAIL_FINE_AMOUNT;
  player.in_jail = false;
  player.jail_turns = 0;
  if (result.game.free_parking_enabled) result.game.free_parking_pot += JAIL_FINE_AMOUNT;
  result.newTransactions.push({
    game_id: result.game.id,
    from_player_id: player.id,
    to_player_id: null,
    amount: JAIL_FINE_AMOUNT,
    type: 'jail_fine',
    description: `${player.name} a plătit M50 pentru a ieși din Închisoare.`,
  });
  pushBadge(result.game.dice_state, player.id, '-M50 · Liber', 'neutral', nowIso);
  setLastEvent(
    result.game,
    'jail_paid',
    `${player.name} a plătit M50 și a ieșit din Închisoare.`,
    player.id,
    player.position,
    nowIso,
  );
  return result;
}

export function applyUseJailCard(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'>,
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  const result = cloneSnapshot(snapshot);
  const player = getActivePlayer(result);
  if (!player.in_jail || result.game.turn_phase !== 'awaiting_roll') {
    throw new Error('Nu poți folosi cartonașul acum.');
  }
  if (player.get_out_of_jail_cards <= 0) {
    throw new Error('Nu ai un cartonaș de Ieșire Gratis din Închisoare.');
  }

  player.get_out_of_jail_cards -= 1;
  player.in_jail = false;
  player.jail_turns = 0;
  returnJailFreeCardToDeck(result.game);
  pushBadge(result.game.dice_state, player.id, 'Card folosit · Liber', 'positive', nowIso);
  setLastEvent(
    result.game,
    'jail_card_used',
    `${player.name} a folosit un cartonaș Ieșire Gratis din Închisoare (revine în teanc).`,
    player.id,
    player.position,
    nowIso,
  );
  return result;
}

export function applyEndTurn(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'> & {
    activeAuction?: AuctionRecord | null;
  },
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  if (hasActiveAuctionLock(snapshot)) {
    throw new Error('Nu poți încheia tura cât timp există o licitație activă.');
  }
  const result = cloneSnapshot(snapshot);
  if (checkWinnerState(result, nowIso)) return result;

  const current = result.players.find((p) => p.id === result.game.current_turn_player_id);
  if (current) current.doubles_streak = 0;

  const nextId = getNextActivePlayerId(result.players, result.game.current_turn_player_id);
  const nextPlayer = result.players.find((p) => p.id === nextId);
  result.game.current_turn_player_id = nextId;
  result.game.turn_phase = 'awaiting_roll';
  result.game.dice_state = {
    badges: result.game.dice_state.badges?.slice(-3) ?? [],
  };
  setLastEvent(
    result.game,
    'turn_changed',
    `Este rândul lui ${nextPlayer?.name ?? 'următorul jucător'}.`,
    nextId,
    nextPlayer?.position ?? 0,
    nowIso,
  );
  return result;
}

export type PropertyManageAction =
  | 'build'
  | 'sell_building'
  | 'build_depot'
  | 'sell_depot'
  | 'mortgage'
  | 'unmortgage';

export function applyPropertyAction(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'>,
  playerId: string,
  propertyKey: string,
  action: PropertyManageAction,
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  const result = cloneSnapshot(snapshot);
  const player = result.players.find((p) => p.id === playerId);
  if (!player || player.is_bankrupt) throw new Error('Jucător invalid.');
  const space = PROPERTY_BY_KEY.get(propertyKey);
  const propState = result.properties.find((p) => p.property_key === propertyKey);
  if (!space || !propState) throw new Error('Proprietate invalidă.');

  if (action === 'build') {
    const check = canBuildOnStreet(propertyKey, playerId, result.properties);
    if (!check.allowed || !check.targetLevel) throw new Error(check.reason ?? 'Nu poți construi aici.');
    const cost = space.houseCost ?? 0;
    if (player.balance < cost) throw new Error(`Ai nevoie de ${formatMoney(cost)} pentru a construi.`);
    player.balance -= cost;
    propState.houses = check.targetLevel;
    propState.updated_at = nowIso;
    result.newTransactions.push({
      game_id: result.game.id,
      from_player_id: player.id,
      to_player_id: null,
      amount: cost,
      type: 'build',
      description: `${player.name} a construit pe ${space.name} (nivel ${check.targetLevel}).`,
    });
    pushBadge(result.game.dice_state, player.id, `-${formatMoney(cost)}`, 'negative', nowIso);
    const buildBadgeText =
      check.targetLevel === 6
        ? 'ZGÂRIE-NORI!'
        : check.targetLevel === 5
          ? 'HOTEL!'
          : '+1 CASĂ';
    pushBadge(result.game.dice_state, player.id, buildBadgeText, 'gold', nowIso, space.index);
    setLastEvent(
      result.game,
      'building_built',
      `${player.name} a construit ${
        check.targetLevel === 6
          ? 'un Zgârie-nori'
          : check.targetLevel === 5
            ? 'un Hotel'
            : `o casă (nivel ${check.targetLevel})`
      } pe ${space.name}.`,
      player.id,
      space.index,
      nowIso,
    );
    return result;
  }

  if (action === 'sell_building') {
    const check = canSellBuildingOnStreet(propertyKey, playerId, result.properties);
    if (!check.allowed || !check.refund) throw new Error(check.reason ?? 'Nu poți vinde clădirea.');
    player.balance += check.refund;
    propState.houses -= 1;
    propState.updated_at = nowIso;
    result.newTransactions.push({
      game_id: result.game.id,
      from_player_id: null,
      to_player_id: player.id,
      amount: check.refund,
      type: 'sell_building',
      description: `${player.name} a vândut o clădire de pe ${space.name} (+${formatMoney(check.refund)}).`,
    });
    pushBadge(result.game.dice_state, player.id, `+${formatMoney(check.refund)}`, 'positive', nowIso);
    return result;
  }

  if (action === 'build_depot') {
    const check = canBuildDepot(propertyKey, playerId, result.properties);
    if (!check.allowed) throw new Error(check.reason ?? 'Nu poți construi depozit aici.');
    const cost = space.depotCost ?? DEPOT_COST;
    if (player.balance < cost) throw new Error(`Ai nevoie de ${formatMoney(cost)} pentru depozit.`);
    player.balance -= cost;
    propState.has_depot = true;
    propState.updated_at = nowIso;
    result.newTransactions.push({
      game_id: result.game.id,
      from_player_id: player.id,
      to_player_id: null,
      amount: cost,
      type: 'build_depot',
      description: `${player.name} a construit un Depozit pe ${space.name}.`,
    });
    pushBadge(result.game.dice_state, player.id, `-${formatMoney(cost)}`, 'negative', nowIso);
    pushBadge(result.game.dice_state, player.id, 'DEPOZIT 2×!', 'gold', nowIso, space.index);
    setLastEvent(
      result.game,
      'building_built',
      `${player.name} a construit un Depozit (2×) pe ${space.name}.`,
      player.id,
      space.index,
      nowIso,
    );
    return result;
  }

  if (action === 'sell_depot') {
    const check = canSellDepot(propertyKey, playerId, result.properties);
    if (!check.allowed || !check.refund) throw new Error(check.reason ?? 'Nu poți vinde depozitul.');
    player.balance += check.refund;
    propState.has_depot = false;
    propState.updated_at = nowIso;
    result.newTransactions.push({
      game_id: result.game.id,
      from_player_id: null,
      to_player_id: player.id,
      amount: check.refund,
      type: 'sell_depot',
      description: `${player.name} a vândut depozitul de pe ${space.name}.`,
    });
    pushBadge(result.game.dice_state, player.id, `+${formatMoney(check.refund)}`, 'positive', nowIso);
    return result;
  }

  if (action === 'mortgage') {
    const check = canMortgageProperty(propertyKey, playerId, result.properties);
    if (!check.allowed || !check.cashGain) throw new Error(check.reason ?? 'Nu poți ipoteca.');
    player.balance += check.cashGain;
    propState.is_mortgaged = true;
    propState.updated_at = nowIso;
    result.newTransactions.push({
      game_id: result.game.id,
      from_player_id: null,
      to_player_id: player.id,
      amount: check.cashGain,
      type: 'mortgage',
      description: `${player.name} a ipotecat ${space.name} (+${formatMoney(check.cashGain)}).`,
    });
    pushBadge(result.game.dice_state, player.id, `+${formatMoney(check.cashGain)}`, 'positive', nowIso);
    return result;
  }

  const check = canUnmortgageProperty(propertyKey, playerId, result.properties, player.balance);
  if (!check.allowed || !check.cost) throw new Error(check.reason ?? 'Nu poți răscumpăra.');
  player.balance -= check.cost;
  propState.is_mortgaged = false;
  propState.updated_at = nowIso;
  result.newTransactions.push({
    game_id: result.game.id,
    from_player_id: player.id,
    to_player_id: null,
    amount: check.cost,
    type: 'unmortgage',
    description: `${player.name} a răscumpărat ${space.name} (-${formatMoney(check.cost)}).`,
  });
  pushBadge(result.game.dice_state, player.id, `-${formatMoney(check.cost)}`, 'negative', nowIso);
  return result;
}

export function applyAutoLiquidate(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'>,
  playerId: string,
  targetCash: number,
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  let result = cloneSnapshot(snapshot);
  for (let guard = 0; guard < 120; guard++) {
    const player = result.players.find((p) => p.id === playerId);
    if (!player || player.balance >= targetCash) break;
    const options = getLiquidationOptions(playerId, result.properties);
    if (options.length === 0) break;
    const first = options[0];
    result = applyPropertyAction(result, playerId, first.propertyKey, first.kind, nowIso);
  }
  return result;
}

export function applyBankruptcy(
  snapshot: Pick<RoomSnapshot, 'game' | 'players' | 'properties'>,
  playerId: string,
  creditorPlayerId: string | null,
  nowIso: string = new Date().toISOString(),
): TurnMutationResult {
  const result = cloneSnapshot(snapshot);
  const player = result.players.find((p) => p.id === playerId);
  if (!player) throw new Error('Jucător invalid pentru faliment.');

  const creditor = creditorPlayerId
    ? result.players.find((p) => p.id === creditorPlayerId && !p.is_bankrupt)
    : null;

  const remainingCash = Math.max(0, player.balance);
  player.balance = 0;
  player.is_bankrupt = true;
  player.in_jail = false;
  player.jail_turns = 0;
  player.doubles_streak = 0;

  if (creditor && remainingCash > 0) {
    creditor.balance += remainingCash;
    result.newTransactions.push({
      game_id: result.game.id,
      from_player_id: player.id,
      to_player_id: creditor.id,
      amount: remainingCash,
      type: 'bankruptcy_cash',
      description: `${player.name} a intrat în faliment; ${creditor.name} a primit ${formatMoney(remainingCash)}.`,
    });
  }

  for (const prop of result.properties) {
    if (prop.owner_player_id !== player.id) continue;
    if (creditor) {
      prop.owner_player_id = creditor.id;
    } else {
      prop.owner_player_id = null;
      prop.houses = 0;
      prop.has_depot = false;
      prop.is_mortgaged = false;
    }
    prop.updated_at = nowIso;
  }

  if (creditor) {
    creditor.get_out_of_jail_cards += player.get_out_of_jail_cards;
    creditor.bus_tickets += player.bus_tickets;
  } else {
    for (let i = 0; i < player.get_out_of_jail_cards; i++) {
      returnJailFreeCardToDeck(result.game);
    }
  }
  player.get_out_of_jail_cards = 0;
  player.bus_tickets = 0;

  result.game.dice_state.pendingAction = null;
  result.game.dice_state.pendingFollowUp = null;
  result.game.dice_state.extraRollGranted = false;
  pushBadge(result.game.dice_state, player.id, 'Faliment!', 'negative', nowIso);
  setLastEvent(
    result.game,
    'player_bankrupt',
    creditor
      ? `${player.name} a declarat faliment! Activele au trecut la ${creditor.name}.`
      : `${player.name} a declarat faliment! Proprietățile s-au întors la Bancă.`,
    player.id,
    player.position,
    nowIso,
  );

  if (checkWinnerState(result, nowIso)) {
    return result;
  }

  if (result.game.current_turn_player_id === player.id) {
    const nextId = getNextActivePlayerId(result.players, player.id);
    result.game.current_turn_player_id = nextId;
    result.game.turn_phase = 'awaiting_roll';
    result.game.dice_state = { badges: result.game.dice_state.badges?.slice(-3) ?? [] };
  }

  return result;
}

export function getPlayerSolvencyForAmount(
  snapshot: Pick<RoomSnapshot, 'players' | 'properties'>,
  playerId: string,
  amount: number,
) {
  const player = snapshot.players.find((p) => p.id === playerId);
  if (!player) {
    return { hasCashNow: false, canRaiseEnough: false, deficit: amount, maxPossibleCash: 0 };
  }
  return checkSolvency(player.balance, playerId, amount, snapshot.properties);
}
