import {
  createShuffledBusDeck,
  createShuffledChanceDeck,
  createShuffledCommunityDeck,
} from '../data/megaCards';
import {
  OWNABLE_PROPERTIES,
  PLAYER_COLORS,
  PLAYER_TOKENS,
  PROPERTY_BY_KEY,
  STARTING_MONEY,
} from '../data/megaRomaniaBoard';
import { formatMoney, getGroupOwnership, isPropertyTradable } from '../engine/megaRules';
import { continueAfterAction, type TurnMutationResult } from '../engine/turnEngine';
import type {
  AuctionRecord,
  FloatingBadge,
  GameRecord,
  MatchHistoryEntry,
  PlayerRecord,
  PropertyStateRecord,
  RoomSnapshot,
  TokenType,
  TradeRecord,
  TransactionRecord,
  TurnPhase,
} from '../types/game';
import {
  STORAGE_KEYS,
  createUuid,
  getClientToken,
  loadMatchHistory,
  readRawJson,
  savePlayerName,
  upsertMatchHistory,
  writeRawJson,
} from './storage';
import { isSupabaseConfigured, supabase } from './supabaseClient';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DEMO_CHANNEL_NAME = 'mm3d_v1_demo_sync';
const DEMO_NAMES = ['Andrei', 'Ioana', 'Vlad', 'Elena', 'Mihai', 'Sofia'];

let serverClockOffsetMs = 0;

export function syncServerClock(serverIso: string | null | undefined): void {
  if (!serverIso) return;
  const serverMs = new Date(serverIso).getTime();
  if (!Number.isFinite(serverMs)) return;
  const diff = serverMs - Date.now();
  // Only adopt realistic network/device clock offsets (< 24h)
  if (Math.abs(diff) < 86_400_000) {
    serverClockOffsetMs = diff;
  }
}

export function getServerNowMs(): number {
  return Date.now() + serverClockOffsetMs;
}

interface DemoDatabase {
  games: GameRecord[];
  players: PlayerRecord[];
  properties: PropertyStateRecord[];
  transactions: TransactionRecord[];
  trades: TradeRecord[];
  auctions: AuctionRecord[];
}

export interface CreateRoomInput {
  playerName: string;
  color: string;
  tokenType: TokenType;
  startingMoney?: number;
  freeParkingEnabled?: boolean;
}

export interface JoinRoomInput {
  roomCode: string;
  playerName: string;
  color: string;
  tokenType: TokenType;
}

export interface CreateTradeInput {
  fromPlayerId: string;
  toPlayerId: string;
  offerCash: number;
  requestCash: number;
  offerProperties: string[];
  requestProperties: string[];
  offerJailCards: number;
  requestJailCards: number;
}

export function isDemoQueryForced(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('demo') === '1';
}

export function getBackendMode(): 'supabase' | 'demo' {
  if (isDemoQueryForced()) return 'demo';
  return isSupabaseConfigured && supabase ? 'supabase' : 'demo';
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

function generateRoomCode(existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      const idx = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
      code += ROOM_CODE_ALPHABET[idx];
    }
    if (!existingCodes.has(code)) return code;
  }
  return createUuid().replace(/-/g, '').slice(0, 4).toUpperCase();
}

function readDemoDb(): DemoDatabase {
  const db = readRawJson<Partial<DemoDatabase>>(STORAGE_KEYS.demoDb, {});
  return {
    games: Array.isArray(db.games) ? db.games : [],
    players: Array.isArray(db.players) ? db.players : [],
    properties: Array.isArray(db.properties) ? db.properties : [],
    transactions: Array.isArray(db.transactions) ? db.transactions : [],
    trades: Array.isArray(db.trades) ? db.trades : [],
    auctions: Array.isArray(db.auctions) ? db.auctions : [],
  };
}

function emitDemoSync(gameId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const channel = new BroadcastChannel(DEMO_CHANNEL_NAME);
    channel.postMessage({ gameId, at: Date.now() });
    channel.close();
  } catch {
    // Fallback below
  }
  window.dispatchEvent(new CustomEvent(DEMO_CHANNEL_NAME, { detail: { gameId } }));
}

function writeDemoDb(db: DemoDatabase, notifyGameId?: string): void {
  writeRawJson(STORAGE_KEYS.demoDb, db);
  if (notifyGameId) emitDemoSync(notifyGameId);
}

function buildInitialProperties(gameId: string, nowIso: string): PropertyStateRecord[] {
  return OWNABLE_PROPERTIES.map((prop) => ({
    id: createUuid(),
    game_id: gameId,
    property_key: prop.key,
    owner_player_id: null,
    houses: 0,
    has_depot: false,
    is_mortgaged: false,
    updated_at: nowIso,
  }));
}

function sortPlayers(players: PlayerRecord[]): PlayerRecord[] {
  return [...players].sort((a, b) => {
    if (a.turn_order !== b.turn_order) return a.turn_order - b.turn_order;
    return a.created_at.localeCompare(b.created_at);
  });
}

function recordHistory(snapshot: RoomSnapshot, playerName: string): void {
  upsertMatchHistory({
    gameId: snapshot.game.id,
    roomCode: snapshot.game.room_code,
    status: snapshot.game.status,
    playerCount: snapshot.players.length,
    playerName,
    backend: getBackendMode(),
    updatedAt: new Date().toISOString(),
  });
}

export function listMatchHistory(): MatchHistoryEntry[] {
  return loadMatchHistory();
}

export async function createRoom(input: CreateRoomInput): Promise<RoomSnapshot> {
  const playerName = input.playerName.trim();
  if (!playerName) throw new Error('Introdu numele tău înainte de a crea o cameră.');
  savePlayerName(playerName);

  const clientToken = getClientToken();
  const startingMoney = input.startingMoney ?? STARTING_MONEY;
  const freeParkingEnabled = Boolean(input.freeParkingEnabled);
  const nowIso = new Date().toISOString();

  const chanceDeck = createShuffledChanceDeck();
  const communityDeck = createShuffledCommunityDeck();
  const busDeck = createShuffledBusDeck();

  if (getBackendMode() === 'supabase' && supabase) {
    const roomCode = generateRoomCode(new Set());
    const { data: gameData, error: gameError } = await supabase
      .from('mm3d_games')
      .insert({
        room_code: roomCode,
        status: 'lobby',
        starting_money: startingMoney,
        free_parking_enabled: freeParkingEnabled,
        free_parking_pot: 0,
        turn_phase: 'awaiting_roll',
        dice_state: {},
        chance_deck: chanceDeck,
        community_deck: communityDeck,
        bus_tickets_deck: busDeck,
        last_event: {
          id: createUuid(),
          type: 'room_created',
          message: `${playerName} a creat camera ${roomCode}.`,
          createdAt: nowIso,
        },
      })
      .select()
      .single();

    if (gameError || !gameData) {
      throw new Error(gameError?.message ?? 'Nu am putut crea camera în Supabase.');
    }

    const game = gameData as GameRecord;
    const { data: playerData, error: playerError } = await supabase
      .from('mm3d_players')
      .insert({
        game_id: game.id,
        client_token: clientToken,
        name: playerName,
        color: input.color,
        token_type: input.tokenType,
        turn_order: 0,
        balance: startingMoney,
        position: 0,
        is_host: true,
      })
      .select()
      .single();

    if (playerError || !playerData) {
      throw new Error(playerError?.message ?? 'Nu am putut adăuga gazda în cameră.');
    }

    const propRows = OWNABLE_PROPERTIES.map((prop) => ({
      game_id: game.id,
      property_key: prop.key,
      owner_player_id: null,
      houses: 0,
      has_depot: false,
      is_mortgaged: false,
    }));

    const { data: propertiesData, error: propsError } = await supabase
      .from('mm3d_properties_state')
      .insert(propRows)
      .select();
    if (propsError) throw new Error(propsError.message);

    const snapshot: RoomSnapshot = {
      game,
      players: [playerData as PlayerRecord],
      properties: (propertiesData ?? []) as PropertyStateRecord[],
      transactions: [],
      trades: [],
      activeAuction: null,
    };
    recordHistory(snapshot, playerName);
    return snapshot;
  }

  const db = readDemoDb();
  const roomCode = generateRoomCode(new Set(db.games.map((g) => g.room_code)));
  const gameId = createUuid();
  const playerId = createUuid();

  const game: GameRecord = {
    id: gameId,
    room_code: roomCode,
    status: 'lobby',
    starting_money: startingMoney,
    free_parking_enabled: freeParkingEnabled,
    free_parking_pot: 0,
    current_turn_player_id: null,
    turn_phase: 'awaiting_roll',
    dice_state: {},
    chance_deck: chanceDeck,
    community_deck: communityDeck,
    bus_tickets_deck: busDeck,
    last_event: {
      id: createUuid(),
      type: 'room_created',
      message: `${playerName} a creat camera ${roomCode}.`,
      playerId,
      spaceIndex: 0,
      createdAt: nowIso,
    },
    winner_player_id: null,
    created_at: nowIso,
    finished_at: null,
  };

  const host: PlayerRecord = {
    id: playerId,
    game_id: gameId,
    client_token: clientToken,
    name: playerName,
    color: input.color,
    token_type: input.tokenType,
    turn_order: 0,
    balance: startingMoney,
    position: 0,
    in_jail: false,
    jail_turns: 0,
    get_out_of_jail_cards: 0,
    bus_tickets: 0,
    doubles_streak: 0,
    is_host: true,
    is_bankrupt: false,
    created_at: nowIso,
  };

  const properties = buildInitialProperties(gameId, nowIso);
  db.games.unshift(game);
  db.players.push(host);
  db.properties.push(...properties);
  writeDemoDb(db, gameId);

  const snapshot: RoomSnapshot = {
    game,
    players: [host],
    properties,
    transactions: [],
    trades: [],
    activeAuction: null,
  };
  recordHistory(snapshot, playerName);
  return snapshot;
}

export async function previewRoomByCode(roomCodeInput: string): Promise<RoomSnapshot | null> {
  const roomCode = normalizeRoomCode(roomCodeInput);
  if (roomCode.length !== 4) return null;

  if (getBackendMode() === 'supabase' && supabase) {
    const { data: gameData, error } = await supabase
      .from('mm3d_games')
      .select('*')
      .eq('room_code', roomCode)
      .maybeSingle();
    if (error || !gameData) return null;
    return getRoomSnapshot((gameData as GameRecord).id);
  }

  const db = readDemoDb();
  const game = db.games.find((g) => g.room_code === roomCode);
  if (!game) return null;
  return getRoomSnapshot(game.id);
}

export async function joinRoom(input: JoinRoomInput): Promise<RoomSnapshot> {
  const roomCode = normalizeRoomCode(input.roomCode);
  if (roomCode.length !== 4) throw new Error('Codul camerei trebuie să conțină exact 4 caractere.');
  const playerName = input.playerName.trim();
  if (!playerName) throw new Error('Introdu numele tău pentru a intra în cameră.');
  savePlayerName(playerName);

  const clientToken = getClientToken();
  const preview = await previewRoomByCode(roomCode);
  if (!preview) throw new Error(`Camera ${roomCode} nu a fost găsită.`);

  const existingPlayer = preview.players.find((p) => p.client_token === clientToken);
  if (existingPlayer) {
    recordHistory(preview, existingPlayer.name);
    return preview;
  }

  if (preview.game.status !== 'lobby') {
    throw new Error('Această cameră a început deja. O poți deschide din Istoric în modul vizionare.');
  }
  if (preview.players.length >= 6) throw new Error('Camera este plină (maxim 6 jucători).');
  if (preview.players.some((p) => p.color.toLowerCase() === input.color.toLowerCase())) {
    throw new Error('Culoarea aleasă este deja folosită de alt jucător.');
  }
  if (preview.players.some((p) => p.token_type === input.tokenType)) {
    throw new Error('Pionul ales este deja folosit de alt jucător.');
  }

  const nowIso = new Date().toISOString();

  if (getBackendMode() === 'supabase' && supabase) {
    const { error } = await supabase.from('mm3d_players').insert({
      game_id: preview.game.id,
      client_token: clientToken,
      name: playerName,
      color: input.color,
      token_type: input.tokenType,
      turn_order: preview.players.length,
      balance: preview.game.starting_money,
      position: 0,
      is_host: false,
    });
    if (error) throw new Error(error.message);

    const updated = await getRoomSnapshot(preview.game.id);
    if (!updated) throw new Error('Nu am putut reîncărca starea camerei.');
    recordHistory(updated, playerName);
    return updated;
  }

  const db = readDemoDb();
  db.players.push({
    id: createUuid(),
    game_id: preview.game.id,
    client_token: clientToken,
    name: playerName,
    color: input.color,
    token_type: input.tokenType,
    turn_order: preview.players.length,
    balance: preview.game.starting_money,
    position: 0,
    in_jail: false,
    jail_turns: 0,
    get_out_of_jail_cards: 0,
    bus_tickets: 0,
    doubles_streak: 0,
    is_host: false,
    is_bankrupt: false,
    created_at: nowIso,
  });
  writeDemoDb(db, preview.game.id);

  const updated = (await getRoomSnapshot(preview.game.id))!;
  recordHistory(updated, playerName);
  return updated;
}

export async function addLocalDemoPlayer(gameId: string): Promise<RoomSnapshot> {
  if (getBackendMode() !== 'demo') {
    throw new Error('Jucătorii locali rapizi sunt disponibili doar în Modul Demo Local.');
  }

  const db = readDemoDb();
  const game = db.games.find((g) => g.id === gameId);
  if (!game) throw new Error('Camera demo nu există.');
  const existing = db.players.filter((p) => p.game_id === gameId);
  if (existing.length >= 6) throw new Error('Camera are deja 6 jucători.');

  const takenColors = new Set(existing.map((p) => p.color.toLowerCase()));
  const takenTokens = new Set(existing.map((p) => p.token_type));
  const takenNames = new Set(existing.map((p) => p.name.toLowerCase()));

  const freeColor =
    PLAYER_COLORS.find((c) => !takenColors.has(c.hex.toLowerCase()))?.hex ?? PLAYER_COLORS[0].hex;
  const freeToken =
    PLAYER_TOKENS.find((t) => !takenTokens.has(t.type))?.type ?? PLAYER_TOKENS[0].type;
  const freeName =
    DEMO_NAMES.find((n) => !takenNames.has(n.toLowerCase())) ?? `Jucător ${existing.length + 1}`;

  db.players.push({
    id: createUuid(),
    game_id: gameId,
    client_token: `demo_${createUuid()}`,
    name: freeName,
    color: freeColor,
    token_type: freeToken,
    turn_order: existing.length,
    balance: game.starting_money,
    position: 0,
    in_jail: false,
    jail_turns: 0,
    get_out_of_jail_cards: 0,
    bus_tickets: 0,
    doubles_streak: 0,
    is_host: false,
    is_bankrupt: false,
    created_at: new Date().toISOString(),
  });
  writeDemoDb(db, gameId);
  const snapshot = (await getRoomSnapshot(gameId))!;
  recordHistory(snapshot, existing[0]?.name ?? freeName);
  return snapshot;
}

export async function createShowcaseDemoGame(): Promise<RoomSnapshot> {
  const nowIso = new Date().toISOString();
  const db = readDemoDb();
  const roomCode = generateRoomCode(new Set(db.games.map((g) => g.room_code)));
  const gameId = createUuid();
  const clientToken = getClientToken();

  const p1Id = createUuid();
  const p2Id = createUuid();
  const p3Id = createUuid();
  const p4Id = createUuid();

  const players: PlayerRecord[] = [
    {
      id: p1Id,
      game_id: gameId,
      client_token: clientToken,
      name: 'Andrei',
      color: PLAYER_COLORS[0].hex,
      token_type: 'car',
      turn_order: 0,
      balance: 2140,
      position: 0,
      in_jail: false,
      jail_turns: 0,
      get_out_of_jail_cards: 1,
      bus_tickets: 1,
      doubles_streak: 0,
      is_host: true,
      is_bankrupt: false,
      created_at: nowIso,
    },
    {
      id: p2Id,
      game_id: gameId,
      client_token: `demo_${createUuid()}`,
      name: 'Ioana',
      color: PLAYER_COLORS[1].hex,
      token_type: 'top_hat',
      turn_order: 1,
      balance: 1890,
      position: 1,
      in_jail: false,
      jail_turns: 0,
      get_out_of_jail_cards: 0,
      bus_tickets: 1,
      doubles_streak: 0,
      is_host: false,
      is_bankrupt: false,
      created_at: nowIso,
    },
    {
      id: p3Id,
      game_id: gameId,
      client_token: `demo_${createUuid()}`,
      name: 'Vlad',
      color: PLAYER_COLORS[4].hex,
      token_type: 'scottie_dog',
      turn_order: 2,
      balance: 2420,
      position: 26,
      in_jail: false,
      jail_turns: 0,
      get_out_of_jail_cards: 0,
      bus_tickets: 1,
      doubles_streak: 0,
      is_host: false,
      is_bankrupt: false,
      created_at: nowIso,
    },
    {
      id: p4Id,
      game_id: gameId,
      client_token: `demo_${createUuid()}`,
      name: 'Elena',
      color: PLAYER_COLORS[3].hex,
      token_type: 'battleship',
      turn_order: 3,
      balance: 1560,
      position: 48,
      in_jail: false,
      jail_turns: 0,
      get_out_of_jail_cards: 0,
      bus_tickets: 0,
      doubles_streak: 0,
      is_host: false,
      is_bankrupt: false,
      created_at: nowIso,
    },
  ];

  const properties = buildInitialProperties(gameId, nowIso).map((prop) => {
    switch (prop.property_key) {
      case 'prop_01_dacia':
        return { ...prop, owner_player_id: p1Id, houses: 3 };
      case 'prop_03_decebal':
        return { ...prop, owner_player_id: p1Id, houses: 2 };
      case 'prop_04_republicii_oradea':
        return { ...prop, owner_player_id: p1Id, houses: 2 };
      case 'prop_06_airport_iasi':
        return { ...prop, owner_player_id: p1Id, has_depot: true };
      case 'prop_07_tampa':
        // Neconstruită -> eligibilă pentru Trade E2E!
        return { ...prop, owner_player_id: p1Id, houses: 0 };
      case 'prop_15_piata_mica':
        return { ...prop, owner_player_id: p2Id, houses: 1 };
      case 'prop_16_cetatii_sibiu':
        return { ...prop, owner_player_id: p2Id, is_mortgaged: true };
      case 'prop_10_gas':
        return { ...prop, owner_player_id: p2Id };
      case 'prop_27_stefan':
        return { ...prop, owner_player_id: p3Id, houses: 5 };
      case 'prop_29_pacurari':
        return { ...prop, owner_player_id: p3Id, houses: 4 };
      case 'prop_30_unirii':
        return { ...prop, owner_player_id: p3Id, houses: 5 };
      case 'prop_48_victoriei':
        return { ...prop, owner_player_id: p4Id, houses: 5 };
      case 'prop_49_romana':
        return { ...prop, owner_player_id: p4Id, houses: 5 };
      case 'prop_51_universitatii':
        return { ...prop, owner_player_id: p4Id, houses: 6 };
      case 'prop_45_airport_bucuresti':
        return { ...prop, owner_player_id: p4Id, has_depot: true };
      default:
        return prop;
    }
  });

  // Remove chance_16 from shuffled deck since Andrei starts holding 1 card
  const chanceDeck = createShuffledChanceDeck().filter((id) => id !== 'chance_16');
  const communityDeck = createShuffledCommunityDeck();
  const busDeck = createShuffledBusDeck();

  const game: GameRecord = {
    id: gameId,
    room_code: roomCode,
    status: 'active',
    starting_money: STARTING_MONEY,
    free_parking_enabled: false,
    free_parking_pot: 0,
    current_turn_player_id: p1Id,
    turn_phase: 'awaiting_roll',
    dice_state: {},
    chance_deck: chanceDeck,
    community_deck: communityDeck,
    bus_tickets_deck: busDeck,
    last_event: {
      id: createUuid(),
      type: 'demo_showcase',
      message: 'Masă 3D Demo pregătită! Încearcă zarurile, Biletul de Autobuz sau Schimburile.',
      playerId: p1Id,
      spaceIndex: 0,
      createdAt: nowIso,
    },
    winner_player_id: null,
    created_at: nowIso,
    finished_at: null,
  };

  db.games.unshift(game);
  db.players.push(...players);
  db.properties.push(...properties);
  writeDemoDb(db, gameId);

  const snapshot: RoomSnapshot = {
    game,
    players,
    properties,
    transactions: [],
    trades: [],
    activeAuction: null,
  };
  recordHistory(snapshot, 'Andrei (Demo 3D)');
  return snapshot;
}

export async function startGame(gameId: string): Promise<RoomSnapshot> {
  const snapshot = await getRoomSnapshot(gameId);
  if (!snapshot) throw new Error('Camera nu a fost găsită.');
  if (snapshot.players.length < 2) {
    throw new Error('Ai nevoie de cel puțin 2 jucători pentru a începe jocul 3D.');
  }

  const ordered = sortPlayers(snapshot.players);
  const firstPlayerId = ordered[0].id;
  const nowIso = new Date().toISOString();

  if (getBackendMode() === 'supabase' && supabase) {
    for (let i = 0; i < ordered.length; i++) {
      await supabase.from('mm3d_players').update({ turn_order: i }).eq('id', ordered[i].id);
    }

    const { error } = await supabase
      .from('mm3d_games')
      .update({
        status: 'active',
        current_turn_player_id: firstPlayerId,
        turn_phase: 'awaiting_roll',
        chance_deck: createShuffledChanceDeck(),
        community_deck: createShuffledCommunityDeck(),
        bus_tickets_deck: createShuffledBusDeck(),
        last_event: {
          id: createUuid(),
          type: 'game_started',
          message: `Jocul a început! Este rândul jucătorului ${ordered[0].name}.`,
          playerId: firstPlayerId,
          spaceIndex: 0,
          createdAt: nowIso,
        },
      })
      .eq('id', gameId);
    if (error) throw new Error(error.message);

    const updated = await getRoomSnapshot(gameId);
    if (!updated) throw new Error('Nu am putut încărca meciul pornit.');
    const me = updated.players.find((p) => p.client_token === getClientToken());
    recordHistory(updated, me?.name ?? ordered[0].name);
    return updated;
  }

  const db = readDemoDb();
  const game = db.games.find((g) => g.id === gameId);
  if (!game) throw new Error('Camera demo nu a fost găsită.');
  ordered.forEach((p, idx) => {
    const dbPlayer = db.players.find((row) => row.id === p.id);
    if (dbPlayer) dbPlayer.turn_order = idx;
  });
  game.status = 'active';
  game.current_turn_player_id = firstPlayerId;
  game.turn_phase = 'awaiting_roll';
  game.chance_deck = createShuffledChanceDeck();
  game.community_deck = createShuffledCommunityDeck();
  game.bus_tickets_deck = createShuffledBusDeck();
  game.last_event = {
    id: createUuid(),
    type: 'game_started',
    message: `Jocul a început! Este rândul jucătorului ${ordered[0].name}.`,
    playerId: firstPlayerId,
    spaceIndex: 0,
    createdAt: nowIso,
  };
  writeDemoDb(db, gameId);

  const updated = (await getRoomSnapshot(gameId))!;
  const me = updated.players.find((p) => p.client_token === getClientToken());
  recordHistory(updated, me?.name ?? ordered[0].name);
  return updated;
}

export async function getRoomSnapshot(gameId: string): Promise<RoomSnapshot | null> {
  if (getBackendMode() === 'supabase' && supabase) {
    const [gameRes, playersRes, propsRes, txRes, tradesRes, auctionRes] = await Promise.all([
      supabase.from('mm3d_games').select('*').eq('id', gameId).maybeSingle(),
      supabase.from('mm3d_players').select('*').eq('game_id', gameId),
      supabase.from('mm3d_properties_state').select('*').eq('game_id', gameId),
      supabase
        .from('mm3d_transactions')
        .select('*')
        .eq('game_id', gameId)
        .order('created_at', { ascending: false })
        .limit(60),
      supabase
        .from('mm3d_trades')
        .select('*')
        .eq('game_id', gameId)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('mm3d_auctions')
        .select('*')
        .eq('game_id', gameId)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (gameRes.error || !gameRes.data) return null;

    return {
      game: gameRes.data as GameRecord,
      players: sortPlayers((playersRes.data ?? []) as PlayerRecord[]),
      properties: (propsRes.data ?? []) as PropertyStateRecord[],
      transactions: (txRes.data ?? []) as TransactionRecord[],
      trades: (tradesRes.data ?? []) as TradeRecord[],
      activeAuction: (auctionRes.data as AuctionRecord | null) ?? null,
    };
  }

  const db = readDemoDb();
  const game = db.games.find((g) => g.id === gameId);
  if (!game) return null;

  return {
    game,
    players: sortPlayers(db.players.filter((p) => p.game_id === gameId)),
    properties: db.properties.filter((p) => p.game_id === gameId),
    transactions: db.transactions
      .filter((t) => t.game_id === gameId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 60),
    trades: db.trades
      .filter((t) => t.game_id === gameId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 20),
    activeAuction:
      db.auctions.find((a) => a.game_id === gameId && a.status === 'active') ?? null,
  };
}

export async function persistTurnMutation(
  gameId: string,
  mutation: TurnMutationResult,
  expectedPhase?: TurnPhase,
): Promise<RoomSnapshot | null> {
  if (getBackendMode() === 'supabase' && supabase) {
    let gameQuery = supabase
      .from('mm3d_games')
      .update({
        status: mutation.game.status,
        free_parking_pot: mutation.game.free_parking_pot,
        current_turn_player_id: mutation.game.current_turn_player_id,
        turn_phase: mutation.game.turn_phase,
        dice_state: mutation.game.dice_state,
        chance_deck: mutation.game.chance_deck,
        community_deck: mutation.game.community_deck,
        bus_tickets_deck: mutation.game.bus_tickets_deck,
        last_event: mutation.game.last_event,
        winner_player_id: mutation.game.winner_player_id,
        finished_at: mutation.game.finished_at,
      })
      .eq('id', gameId);

    if (expectedPhase) gameQuery = gameQuery.eq('turn_phase', expectedPhase);

    const { data: updatedGame, error: gameError } = await gameQuery.select().maybeSingle();
    if (gameError) throw new Error(gameError.message);
    if (!updatedGame) return getRoomSnapshot(gameId);

    await Promise.all([
      ...mutation.players.map((p) =>
        supabase!
          .from('mm3d_players')
          .update({
            balance: p.balance,
            position: p.position,
            in_jail: p.in_jail,
            jail_turns: p.jail_turns,
            get_out_of_jail_cards: p.get_out_of_jail_cards,
            bus_tickets: p.bus_tickets,
            doubles_streak: p.doubles_streak,
            is_bankrupt: p.is_bankrupt,
          })
          .eq('id', p.id),
      ),
      ...mutation.properties.map((prop) =>
        supabase!
          .from('mm3d_properties_state')
          .update({
            owner_player_id: prop.owner_player_id,
            houses: prop.houses,
            has_depot: prop.has_depot,
            is_mortgaged: prop.is_mortgaged,
            updated_at: prop.updated_at,
          })
          .eq('id', prop.id),
      ),
      ...(mutation.newTransactions.length > 0
        ? [supabase!.from('mm3d_transactions').insert(mutation.newTransactions)]
        : []),
    ]);

    return getRoomSnapshot(gameId);
  }

  const db = readDemoDb();
  const gameIdx = db.games.findIndex((g) => g.id === gameId);
  if (gameIdx === -1) return null;
  if (expectedPhase && db.games[gameIdx].turn_phase !== expectedPhase) {
    return getRoomSnapshot(gameId);
  }

  db.games[gameIdx] = mutation.game;
  for (const player of mutation.players) {
    const idx = db.players.findIndex((p) => p.id === player.id);
    if (idx !== -1) db.players[idx] = player;
  }
  for (const prop of mutation.properties) {
    const idx = db.properties.findIndex((p) => p.id === prop.id);
    if (idx !== -1) db.properties[idx] = prop;
  }
  const nowIso = new Date().toISOString();
  for (const tx of mutation.newTransactions) {
    db.transactions.unshift({
      ...tx,
      id: createUuid(),
      created_at: nowIso,
    });
  }
  writeDemoDb(db, gameId);
  return getRoomSnapshot(gameId);
}

// =============================================================================
// LIVE TRADES (mm3d_trades)
// =============================================================================

export async function createLiveTrade(
  gameId: string,
  input: CreateTradeInput,
): Promise<RoomSnapshot | null> {
  const snapshot = await getRoomSnapshot(gameId);
  if (!snapshot) throw new Error('Camera nu există.');

  const from = snapshot.players.find((p) => p.id === input.fromPlayerId && !p.is_bankrupt);
  const to = snapshot.players.find((p) => p.id === input.toPlayerId && !p.is_bankrupt);
  if (!from || !to || from.id === to.id) throw new Error('Selectează un partener valid de schimb.');

  const offerCash = Math.max(0, Math.round(input.offerCash));
  const requestCash = Math.max(0, Math.round(input.requestCash));
  if (offerCash > from.balance) throw new Error('Nu ai suficienți bani pentru oferta propusă.');
  if (requestCash > to.balance) throw new Error(`${to.name} nu are suma cerută.`);

  const offerJail = Math.max(0, Math.round(input.offerJailCards));
  const requestJail = Math.max(0, Math.round(input.requestJailCards));
  if (offerJail > from.get_out_of_jail_cards) {
    throw new Error('Nu ai destule cartonașe Ieșire Gratis.');
  }
  if (requestJail > to.get_out_of_jail_cards) {
    throw new Error(`${to.name} nu are destule cartonașe Ieșire Gratis.`);
  }

  for (const key of input.offerProperties) {
    const check = isPropertyTradable(key, from.id, snapshot.properties);
    if (!check.allowed) throw new Error(check.reason ?? 'Proprietate indisponibilă pentru schimb.');
  }
  for (const key of input.requestProperties) {
    const check = isPropertyTradable(key, to.id, snapshot.properties);
    if (!check.allowed) throw new Error(check.reason ?? 'Proprietate indisponibilă pentru schimb.');
  }

  if (
    offerCash === 0 &&
    requestCash === 0 &&
    input.offerProperties.length === 0 &&
    input.requestProperties.length === 0 &&
    offerJail === 0 &&
    requestJail === 0
  ) {
    throw new Error('Adaugă cel puțin un bun în ofertă sau cerere.');
  }

  const nowIso = new Date().toISOString();

  if (getBackendMode() === 'supabase' && supabase) {
    const { error } = await supabase.from('mm3d_trades').insert({
      game_id: gameId,
      from_player_id: from.id,
      to_player_id: to.id,
      status: 'pending',
      offer_cash: offerCash,
      request_cash: requestCash,
      offer_properties: input.offerProperties,
      request_properties: input.requestProperties,
      offer_jail_cards: offerJail,
      request_jail_cards: requestJail,
      offer_bus_tickets: 0,
      request_bus_tickets: 0,
    });
    if (error) throw new Error(error.message);

    await supabase
      .from('mm3d_games')
      .update({
        last_event: {
          id: createUuid(),
          type: 'trade_created',
          message: `${from.name} a trimis o ofertă de schimb către ${to.name}.`,
          playerId: to.id,
          createdAt: nowIso,
        },
      })
      .eq('id', gameId);
    return getRoomSnapshot(gameId);
  }

  const db = readDemoDb();
  db.trades.unshift({
    id: createUuid(),
    game_id: gameId,
    from_player_id: from.id,
    to_player_id: to.id,
    status: 'pending',
    offer_cash: offerCash,
    request_cash: requestCash,
    offer_properties: [...input.offerProperties],
    request_properties: [...input.requestProperties],
    offer_jail_cards: offerJail,
    request_jail_cards: requestJail,
    offer_bus_tickets: 0,
    request_bus_tickets: 0,
    created_at: nowIso,
    resolved_at: null,
  });
  const game = db.games.find((g) => g.id === gameId);
  if (game) {
    game.last_event = {
      id: createUuid(),
      type: 'trade_created',
      message: `${from.name} a trimis o ofertă de schimb către ${to.name}.`,
      playerId: to.id,
      createdAt: nowIso,
    };
  }
  writeDemoDb(db, gameId);
  return getRoomSnapshot(gameId);
}

export async function acceptLiveTrade(
  gameId: string,
  tradeId: string,
): Promise<RoomSnapshot | null> {
  const snapshot = await getRoomSnapshot(gameId);
  if (!snapshot) return null;
  const trade = snapshot.trades.find((t) => t.id === tradeId && t.status === 'pending');
  if (!trade) throw new Error('Oferta nu mai este activă.');

  const from = snapshot.players.find((p) => p.id === trade.from_player_id && !p.is_bankrupt);
  const to = snapshot.players.find((p) => p.id === trade.to_player_id && !p.is_bankrupt);
  if (!from || !to) throw new Error('Unul dintre jucători nu mai este activ.');

  if (from.balance < trade.offer_cash || to.balance < trade.request_cash) {
    throw new Error('Fonduri insuficiente pentru a finaliza acest schimb.');
  }
  if (
    from.get_out_of_jail_cards < trade.offer_jail_cards ||
    to.get_out_of_jail_cards < trade.request_jail_cards
  ) {
    throw new Error('Cartonașele Ieșire Gratis nu mai sunt disponibile.');
  }
  for (const key of trade.offer_properties) {
    const check = isPropertyTradable(key, from.id, snapshot.properties);
    if (!check.allowed) throw new Error(check.reason ?? 'Proprietate indisponibilă.');
  }
  for (const key of trade.request_properties) {
    const check = isPropertyTradable(key, to.id, snapshot.properties);
    if (!check.allowed) throw new Error(check.reason ?? 'Proprietate indisponibilă.');
  }

  const nowIso = new Date().toISOString();

  if (getBackendMode() === 'supabase' && supabase) {
    const { data: claimed } = await supabase
      .from('mm3d_trades')
      .update({ status: 'accepted', resolved_at: nowIso })
      .eq('id', tradeId)
      .eq('status', 'pending')
      .select()
      .maybeSingle();
    if (!claimed) return getRoomSnapshot(gameId);
  }

  const nextFromBalance = from.balance - trade.offer_cash + trade.request_cash;
  const nextToBalance = to.balance - trade.request_cash + trade.offer_cash;
  const nextFromJail = from.get_out_of_jail_cards - trade.offer_jail_cards + trade.request_jail_cards;
  const nextToJail = to.get_out_of_jail_cards - trade.request_jail_cards + trade.offer_jail_cards;

  const summaryParts: string[] = [];
  if (trade.offer_properties.length > 0) {
    summaryParts.push(
      trade.offer_properties.map((k) => PROPERTY_BY_KEY.get(k)?.shortName.replace('\n', ' ') ?? k).join(', '),
    );
  }
  if (trade.request_properties.length > 0) {
    summaryParts.push(
      trade.request_properties.map((k) => PROPERTY_BY_KEY.get(k)?.shortName.replace('\n', ' ') ?? k).join(', '),
    );
  }
  if (trade.offer_jail_cards > 0 || trade.request_jail_cards > 0) {
    summaryParts.push('Card Ieșire Gratis');
  }

  const txAmount = Math.abs(trade.offer_cash - trade.request_cash);
  const txDesc = `Schimb acceptat${summaryParts.length > 0 ? `: ${summaryParts.join(' ↔ ')}` : ''}`;

  const simulatedProps = snapshot.properties.map((p) => {
    if (trade.offer_properties.includes(p.property_key)) {
      return { ...p, owner_player_id: to.id, updated_at: nowIso };
    }
    if (trade.request_properties.includes(p.property_key)) {
      return { ...p, owner_player_id: from.id, updated_at: nowIso };
    }
    return p;
  });

  const existingBadges = snapshot.game.dice_state.badges ? [...snapshot.game.dice_state.badges] : [];
  const newBadges: FloatingBadge[] = [];
  const addMonopolyIfCompleted = (
    playerId: string,
    receivedKeys: readonly string[],
  ) => {
    const seenGroups = new Set<string>();
    for (const key of receivedKeys) {
      const sp = PROPERTY_BY_KEY.get(key);
      if (!sp?.colorGroup || seenGroups.has(sp.colorGroup)) continue;
      seenGroups.add(sp.colorGroup);
      const before = getGroupOwnership(sp.colorGroup, playerId, snapshot.properties);
      const after = getGroupOwnership(sp.colorGroup, playerId, simulatedProps);
      if (!before.hasFullMonopoly && after.hasFullMonopoly) {
        newBadges.push({
          id: createUuid(),
          playerId,
          text: 'MONOPOL!',
          tone: 'gold',
          spaceIndex: sp.index,
          createdAt: nowIso,
        });
      }
    }
  };
  addMonopolyIfCompleted(to.id, trade.offer_properties);
  addMonopolyIfCompleted(from.id, trade.request_properties);
  const nextDiceState = {
    ...snapshot.game.dice_state,
    badges: [...existingBadges, ...newBadges].slice(-8),
  };

  if (getBackendMode() === 'supabase' && supabase) {
    await Promise.all([
      supabase
        .from('mm3d_players')
        .update({ balance: nextFromBalance, get_out_of_jail_cards: nextFromJail })
        .eq('id', from.id),
      supabase
        .from('mm3d_players')
        .update({ balance: nextToBalance, get_out_of_jail_cards: nextToJail })
        .eq('id', to.id),
      ...trade.offer_properties.map((key) =>
        supabase!
          .from('mm3d_properties_state')
          .update({ owner_player_id: to.id, updated_at: nowIso })
          .eq('game_id', gameId)
          .eq('property_key', key),
      ),
      ...trade.request_properties.map((key) =>
        supabase!
          .from('mm3d_properties_state')
          .update({ owner_player_id: from.id, updated_at: nowIso })
          .eq('game_id', gameId)
          .eq('property_key', key),
      ),
      supabase.from('mm3d_transactions').insert({
        game_id: gameId,
        from_player_id: from.id,
        to_player_id: to.id,
        amount: txAmount,
        type: 'trade',
        description: txDesc,
      }),
      supabase
        .from('mm3d_games')
        .update({
          dice_state: nextDiceState,
          last_event: {
            id: createUuid(),
            type: 'trade_accepted',
            message: `${to.name} a acceptat schimbul cu ${from.name}!`,
            playerId: to.id,
            createdAt: nowIso,
          },
        })
        .eq('id', gameId),
    ]);
    return getRoomSnapshot(gameId);
  }

  const db = readDemoDb();
  const dbTrade = db.trades.find((t) => t.id === tradeId && t.status === 'pending');
  if (!dbTrade) return getRoomSnapshot(gameId);
  dbTrade.status = 'accepted';
  dbTrade.resolved_at = nowIso;

  const dbFrom = db.players.find((p) => p.id === from.id)!;
  const dbTo = db.players.find((p) => p.id === to.id)!;
  dbFrom.balance = nextFromBalance;
  dbFrom.get_out_of_jail_cards = nextFromJail;
  dbTo.balance = nextToBalance;
  dbTo.get_out_of_jail_cards = nextToJail;

  for (const key of trade.offer_properties) {
    const p = db.properties.find((row) => row.game_id === gameId && row.property_key === key);
    if (p) {
      p.owner_player_id = to.id;
      p.updated_at = nowIso;
    }
  }
  for (const key of trade.request_properties) {
    const p = db.properties.find((row) => row.game_id === gameId && row.property_key === key);
    if (p) {
      p.owner_player_id = from.id;
      p.updated_at = nowIso;
    }
  }

  db.transactions.unshift({
    id: createUuid(),
    game_id: gameId,
    from_player_id: from.id,
    to_player_id: to.id,
    amount: txAmount,
    type: 'trade',
    description: txDesc,
    created_at: nowIso,
  });

  const game = db.games.find((g) => g.id === gameId);
  if (game) {
    game.dice_state = nextDiceState;
    game.last_event = {
      id: createUuid(),
      type: 'trade_accepted',
      message: `${to.name} a acceptat schimbul cu ${from.name}!`,
      playerId: to.id,
      createdAt: nowIso,
    };
  }
  writeDemoDb(db, gameId);
  return getRoomSnapshot(gameId);
}

export async function rejectLiveTrade(
  gameId: string,
  tradeId: string,
): Promise<RoomSnapshot | null> {
  const nowIso = new Date().toISOString();
  if (getBackendMode() === 'supabase' && supabase) {
    await supabase
      .from('mm3d_trades')
      .update({ status: 'rejected', resolved_at: nowIso })
      .eq('id', tradeId)
      .eq('status', 'pending');
    return getRoomSnapshot(gameId);
  }
  const db = readDemoDb();
  const row = db.trades.find((t) => t.id === tradeId && t.status === 'pending');
  if (row) {
    row.status = 'rejected';
    row.resolved_at = nowIso;
  }
  writeDemoDb(db, gameId);
  return getRoomSnapshot(gameId);
}

export async function cancelLiveTrade(
  gameId: string,
  tradeId: string,
): Promise<RoomSnapshot | null> {
  const nowIso = new Date().toISOString();
  if (getBackendMode() === 'supabase' && supabase) {
    await supabase
      .from('mm3d_trades')
      .update({ status: 'cancelled', resolved_at: nowIso })
      .eq('id', tradeId)
      .eq('status', 'pending');
    return getRoomSnapshot(gameId);
  }
  const db = readDemoDb();
  const row = db.trades.find((t) => t.id === tradeId && t.status === 'pending');
  if (row) {
    row.status = 'cancelled';
    row.resolved_at = nowIso;
  }
  writeDemoDb(db, gameId);
  return getRoomSnapshot(gameId);
}

// =============================================================================
// LIVE AUCTIONS (mm3d_auctions)
// =============================================================================

export async function startLiveAuction(
  gameId: string,
  propertyKey: string,
): Promise<RoomSnapshot | null> {
  const snapshot = await getRoomSnapshot(gameId);
  if (!snapshot) return null;
  if (snapshot.activeAuction?.status === 'active') return snapshot;

  const localNowMs = getServerNowMs();
  let endsAt = new Date(localNowMs + 10_000).toISOString();
  const nowIso = new Date(localNowMs).toISOString();
  const space = PROPERTY_BY_KEY.get(propertyKey);
  const savedSpeedAction =
    snapshot.game.dice_state.pending_speed_die_action ??
    snapshot.game.dice_state.pendingFollowUp ??
    null;

  if (getBackendMode() === 'supabase' && supabase) {
    const { data: auctionData, error } = await supabase
      .from('mm3d_auctions')
      .insert({
        game_id: gameId,
        property_key: propertyKey,
        status: 'active',
        current_bid: 0,
        highest_bidder_player_id: null,
        passed_player_ids: [],
        ends_at: endsAt,
      })
      .select()
      .single();
    if (error || !auctionData) throw new Error(error?.message ?? 'Eroare la pornirea licitației.');

    const auction = auctionData as AuctionRecord;
    syncServerClock(auction.created_at);
    const serverCreatedMs = new Date(auction.created_at).getTime();
    if (Number.isFinite(serverCreatedMs) && Math.abs(serverCreatedMs - localNowMs) > 400) {
      endsAt = new Date(serverCreatedMs + 10_000).toISOString();
      await supabase
        .from('mm3d_auctions')
        .update({ ends_at: endsAt })
        .eq('id', auction.id)
        .eq('status', 'active');
    }

    await supabase
      .from('mm3d_games')
      .update({
        turn_phase: 'action_required',
        dice_state: {
          ...snapshot.game.dice_state,
          pendingFollowUp: savedSpeedAction,
          pending_speed_die_action: savedSpeedAction,
          pendingAction: { type: 'auction_active', auctionId: auction.id, propertyKey },
          auctionMeta: { auctionId: auction.id, extendedByPlayerIds: [] },
        },
        last_event: {
          id: createUuid(),
          type: 'auction_started',
          message: `Licitație live (10s) pentru ${space?.name ?? propertyKey}!`,
          spaceIndex: space?.index ?? null,
          createdAt: nowIso,
        },
      })
      .eq('id', gameId);
    return getRoomSnapshot(gameId);
  }

  const db = readDemoDb();
  const auction: AuctionRecord = {
    id: createUuid(),
    game_id: gameId,
    property_key: propertyKey,
    status: 'active',
    current_bid: 0,
    highest_bidder_player_id: null,
    passed_player_ids: [],
    ends_at: endsAt,
    created_at: nowIso,
    completed_at: null,
  };
  db.auctions.push(auction);
  const game = db.games.find((g) => g.id === gameId);
  if (game) {
    game.turn_phase = 'action_required';
    game.dice_state = {
      ...game.dice_state,
      pendingFollowUp: savedSpeedAction,
      pending_speed_die_action: savedSpeedAction,
      pendingAction: { type: 'auction_active', auctionId: auction.id, propertyKey },
      auctionMeta: { auctionId: auction.id, extendedByPlayerIds: [] },
    };
    game.last_event = {
      id: createUuid(),
      type: 'auction_started',
      message: `Licitație live (10s) pentru ${space?.name ?? propertyKey}!`,
      spaceIndex: space?.index ?? null,
      createdAt: nowIso,
    };
  }
  writeDemoDb(db, gameId);
  return getRoomSnapshot(gameId);
}

export async function placeLiveBid(
  gameId: string,
  auctionId: string,
  playerId: string,
  amount: number,
): Promise<RoomSnapshot | null> {
  const snapshot = await getRoomSnapshot(gameId);
  if (!snapshot?.activeAuction || snapshot.activeAuction.id !== auctionId) return snapshot;
  const auction = snapshot.activeAuction;
  const bidder = snapshot.players.find((p) => p.id === playerId && !p.is_bankrupt);
  if (!bidder) throw new Error('Jucător invalid.');
  if (auction.passed_player_ids.includes(playerId)) {
    throw new Error('Te-ai retras deja din această licitație.');
  }
  if (!Number.isFinite(amount) || amount <= auction.current_bid) {
    throw new Error(`Oferta trebuie să fie mai mare de ${formatMoney(auction.current_bid)}.`);
  }
  if (bidder.balance < amount) {
    throw new Error('Sold insuficient! Folosește „Fă rost de bani”.');
  }

  const endsAt = new Date(getServerNowMs() + 10_000).toISOString();
  if (getBackendMode() === 'supabase' && supabase) {
    await supabase
      .from('mm3d_auctions')
      .update({ current_bid: Math.round(amount), highest_bidder_player_id: playerId, ends_at: endsAt })
      .eq('id', auctionId)
      .eq('status', 'active');
    return getRoomSnapshot(gameId);
  }
  const db = readDemoDb();
  const row = db.auctions.find((a) => a.id === auctionId && a.status === 'active');
  if (row) {
    row.current_bid = Math.round(amount);
    row.highest_bidder_player_id = playerId;
    row.ends_at = endsAt;
  }
  writeDemoDb(db, gameId);
  return getRoomSnapshot(gameId);
}

export async function passLiveAuction(
  gameId: string,
  auctionId: string,
  playerId: string,
): Promise<RoomSnapshot | null> {
  const snapshot = await getRoomSnapshot(gameId);
  if (!snapshot?.activeAuction || snapshot.activeAuction.id !== auctionId) return snapshot;
  const auction = snapshot.activeAuction;
  const nextPassed = Array.from(new Set([...auction.passed_player_ids, playerId]));

  if (getBackendMode() === 'supabase' && supabase) {
    await supabase
      .from('mm3d_auctions')
      .update({ passed_player_ids: nextPassed })
      .eq('id', auctionId)
      .eq('status', 'active');
  } else {
    const db = readDemoDb();
    const row = db.auctions.find((a) => a.id === auctionId && a.status === 'active');
    if (row) row.passed_player_ids = nextPassed;
    writeDemoDb(db, gameId);
  }

  const alive = snapshot.players.filter((p) => !p.is_bankrupt);
  const remaining = alive.filter((p) => !nextPassed.includes(p.id));
  if (
    remaining.length === 0 ||
    (remaining.length === 1 && remaining[0].id === auction.highest_bidder_player_id)
  ) {
    return finalizeLiveAuction(gameId, auctionId, { forceEarly: true });
  }
  return getRoomSnapshot(gameId);
}

export async function extendLiveAuction30s(
  gameId: string,
  auctionId: string,
  playerId: string,
): Promise<RoomSnapshot | null> {
  const snapshot = await getRoomSnapshot(gameId);
  if (!snapshot?.activeAuction || snapshot.activeAuction.id !== auctionId) return snapshot;
  const meta = snapshot.game.dice_state.auctionMeta;
  const alreadyExtended =
    meta?.auctionId === auctionId && meta.extendedByPlayerIds.includes(playerId);
  if (alreadyExtended) {
    throw new Error('Ai folosit deja prelungirea de +30s pentru această licitație.');
  }

  const baseMs = Math.max(getServerNowMs(), new Date(snapshot.activeAuction.ends_at).getTime());
  const nextEndsAt = new Date(baseMs + 30_000).toISOString();
  const nextExtended = [...(meta?.auctionId === auctionId ? meta.extendedByPlayerIds : []), playerId];

  if (getBackendMode() === 'supabase' && supabase) {
    await Promise.all([
      supabase
        .from('mm3d_auctions')
        .update({ ends_at: nextEndsAt })
        .eq('id', auctionId)
        .eq('status', 'active'),
      supabase
        .from('mm3d_games')
        .update({
          dice_state: {
            ...snapshot.game.dice_state,
            auctionMeta: { auctionId, extendedByPlayerIds: nextExtended },
          },
        })
        .eq('id', gameId),
    ]);
    return getRoomSnapshot(gameId);
  }

  const db = readDemoDb();
  const row = db.auctions.find((a) => a.id === auctionId && a.status === 'active');
  if (row) row.ends_at = nextEndsAt;
  const game = db.games.find((g) => g.id === gameId);
  if (game) {
    game.dice_state = {
      ...game.dice_state,
      auctionMeta: { auctionId, extendedByPlayerIds: nextExtended },
    };
  }
  writeDemoDb(db, gameId);
  return getRoomSnapshot(gameId);
}

export async function finalizeLiveAuction(
  gameId: string,
  auctionId: string,
  options?: { forceEarly?: boolean },
): Promise<RoomSnapshot | null> {
  const nowMs = getServerNowMs();
  const nowIso = new Date(nowMs).toISOString();
  let completedAuction: AuctionRecord | null = null;

  if (getBackendMode() === 'supabase' && supabase) {
    if (!options?.forceEarly) {
      const { data: current } = await supabase
        .from('mm3d_auctions')
        .select('id, status, ends_at')
        .eq('id', auctionId)
        .maybeSingle();
      if (!current || current.status !== 'active') return getRoomSnapshot(gameId);
      const remaining = new Date(String(current.ends_at)).getTime() - nowMs;
      if (remaining > 300) {
        return getRoomSnapshot(gameId);
      }
    }

    const { data } = await supabase
      .from('mm3d_auctions')
      .update({ status: 'completed', completed_at: nowIso })
      .eq('id', auctionId)
      .eq('status', 'active')
      .select()
      .maybeSingle();
    if (!data) return getRoomSnapshot(gameId);
    completedAuction = data as AuctionRecord;
  } else {
    const db = readDemoDb();
    const row = db.auctions.find((a) => a.id === auctionId && a.status === 'active');
    if (!row) return getRoomSnapshot(gameId);
    if (!options?.forceEarly && new Date(row.ends_at).getTime() - nowMs > 300) {
      return getRoomSnapshot(gameId);
    }
    row.status = 'completed';
    row.completed_at = nowIso;
    completedAuction = { ...row };
    writeDemoDb(db);
  }

  const snapshot = await getRoomSnapshot(gameId);
  if (!snapshot || !completedAuction) return snapshot;

  const space = PROPERTY_BY_KEY.get(completedAuction.property_key);
  const savedSpeedAction =
    snapshot.game.dice_state.pending_speed_die_action ??
    snapshot.game.dice_state.pendingFollowUp ??
    null;

  const mutation: TurnMutationResult = {
    game: {
      ...snapshot.game,
      dice_state: {
        ...snapshot.game.dice_state,
        pendingAction: null,
        pendingFollowUp: savedSpeedAction,
        pending_speed_die_action: savedSpeedAction,
        badges: snapshot.game.dice_state.badges ? [...snapshot.game.dice_state.badges] : [],
        auctionMeta: null,
      },
    },
    players: snapshot.players.map((p) => ({ ...p })),
    properties: snapshot.properties.map((p) => ({ ...p })),
    newTransactions: [],
  };

  if (completedAuction.highest_bidder_player_id && completedAuction.current_bid > 0) {
    const winner = mutation.players.find(
      (p) => p.id === completedAuction!.highest_bidder_player_id,
    );
    const prop = mutation.properties.find(
      (p) => p.property_key === completedAuction!.property_key,
    );
    if (winner && prop && winner.balance >= completedAuction.current_bid) {
      winner.balance -= completedAuction.current_bid;
      prop.owner_player_id = winner.id;
      prop.updated_at = nowIso;
      mutation.newTransactions.push({
        game_id: gameId,
        from_player_id: winner.id,
        to_player_id: null,
        amount: completedAuction.current_bid,
        type: 'auction_won',
        description: `${winner.name} a câștigat licitația pentru ${space?.name ?? completedAuction.property_key} (${formatMoney(completedAuction.current_bid)}).`,
      });
      const badges = mutation.game.dice_state.badges ? [...mutation.game.dice_state.badges] : [];
      badges.push({
        id: createUuid(),
        playerId: winner.id,
        text: `-${formatMoney(completedAuction.current_bid)}`,
        tone: 'negative',
        createdAt: nowIso,
      });
      if (space?.colorGroup) {
        const ownership = getGroupOwnership(space.colorGroup, winner.id, mutation.properties);
        if (ownership.hasFullMonopoly) {
          badges.push({
            id: createUuid(),
            playerId: winner.id,
            text: 'MONOPOL!',
            tone: 'gold',
            spaceIndex: space.index,
            createdAt: nowIso,
          });
        }
      }
      mutation.game.dice_state.badges = badges.slice(-8);
      mutation.game.last_event = {
        id: createUuid(),
        type: 'auction_won',
        message: `${winner.name} a câștigat ${space?.name ?? completedAuction.property_key} la licitație (${formatMoney(completedAuction.current_bid)})!`,
        playerId: winner.id,
        spaceIndex: space?.index ?? null,
        createdAt: nowIso,
      };
    }
  } else {
    mutation.game.last_event = {
      id: createUuid(),
      type: 'auction_no_bid',
      message: `Licitația pentru ${space?.name ?? completedAuction.property_key} s-a încheiat fără oferte.`,
      spaceIndex: space?.index ?? null,
      createdAt: nowIso,
    };
  }

  return persistTurnMutation(gameId, continueAfterAction(mutation, nowIso, null));
}

export function subscribeToRoom(
  gameId: string,
  onSnapshot: (snapshot: RoomSnapshot) => void,
): () => void {
  let cancelled = false;
  const refresh = async () => {
    const snap = await getRoomSnapshot(gameId);
    if (!cancelled && snap) onSnapshot(snap);
  };

  if (getBackendMode() === 'supabase' && supabase) {
    const client = supabase;
    const channel = client
      .channel(`mm3d_room_${gameId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mm3d_games', filter: `id=eq.${gameId}` }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mm3d_players', filter: `game_id=eq.${gameId}` }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mm3d_properties_state', filter: `game_id=eq.${gameId}` }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mm3d_transactions', filter: `game_id=eq.${gameId}` }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mm3d_trades', filter: `game_id=eq.${gameId}` }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mm3d_auctions', filter: `game_id=eq.${gameId}` }, () => void refresh())
      .subscribe();

    return () => {
      cancelled = true;
      void client.removeChannel(channel);
    };
  }

  let broadcast: BroadcastChannel | null = null;
  try {
    broadcast = new BroadcastChannel(DEMO_CHANNEL_NAME);
    broadcast.onmessage = (event: MessageEvent<{ gameId?: string }>) => {
      if (event.data?.gameId === gameId) void refresh();
    };
  } catch {
    broadcast = null;
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEYS.demoDb) void refresh();
  };
  const onLocalEvent = (event: Event) => {
    const custom = event as CustomEvent<{ gameId?: string }>;
    if (custom.detail?.gameId === gameId) void refresh();
  };

  window.addEventListener('storage', onStorage);
  window.addEventListener(DEMO_CHANNEL_NAME, onLocalEvent);

  return () => {
    cancelled = true;
    broadcast?.close();
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(DEMO_CHANNEL_NAME, onLocalEvent);
  };
}
