import { describe, expect, it } from 'vitest';
import {
  BUS_TICKET_CARDS,
  CHANCE_CARDS,
  COMMUNITY_CARDS,
  calculateRepairsBreakdown,
  drawBusTicketCard,
  drawCardFromDeck,
  getBusTicketValidSpaces,
} from '../data/megaCards';
import { OWNABLE_PROPERTIES } from '../data/megaRomaniaBoard';
import type { GameRecord, PlayerRecord, PropertyStateRecord, RoomSnapshot } from '../types/game';
import { isPropertyTradable } from './megaRules';
import {
  applyBusDestination,
  applyCardAck,
  applyPayOrChanceChoice,
  applyPostRollMovement,
  applyStartUseBusTicket,
  applyUseJailCard,
  resolveCurrentSpace,
  startUtilityRentRoll,
} from './turnEngine';

function makeSnapshot(options?: {
  players?: Partial<PlayerRecord>[];
  propOverrides?: Record<string, Partial<PropertyStateRecord>>;
  gameOverrides?: Partial<GameRecord>;
}): RoomSnapshot {
  const players: PlayerRecord[] = (
    options?.players ?? [
      { id: 'p1', name: 'Andrei' },
      { id: 'p2', name: 'Ioana' },
      { id: 'p3', name: 'Vlad' },
    ]
  ).map((p, idx) => ({
    id: p.id ?? `p${idx + 1}`,
    game_id: 'g1',
    client_token: p.client_token ?? `tok_${idx + 1}`,
    name: p.name ?? `Jucător ${idx + 1}`,
    color: p.color ?? '#1D4ED8',
    token_type: p.token_type ?? 'car',
    turn_order: idx,
    balance: p.balance ?? 2500,
    position: p.position ?? 0,
    in_jail: p.in_jail ?? false,
    jail_turns: p.jail_turns ?? 0,
    get_out_of_jail_cards: p.get_out_of_jail_cards ?? 0,
    bus_tickets: p.bus_tickets ?? 0,
    doubles_streak: p.doubles_streak ?? 0,
    is_host: idx === 0,
    is_bankrupt: p.is_bankrupt ?? false,
    created_at: '2026-12-28T00:00:00.000Z',
  }));

  const properties: PropertyStateRecord[] = OWNABLE_PROPERTIES.map((prop, i) => ({
    id: `ps_${i}`,
    game_id: 'g1',
    property_key: prop.key,
    owner_player_id: null,
    houses: 0,
    has_depot: false,
    is_mortgaged: false,
    updated_at: '2026-12-28T00:00:00.000Z',
    ...(options?.propOverrides?.[prop.key] ?? {}),
  }));

  const game: GameRecord = {
    id: 'g1',
    room_code: 'CARD',
    status: 'active',
    starting_money: 2500,
    free_parking_enabled: false,
    free_parking_pot: 0,
    current_turn_player_id: players[0].id,
    turn_phase: 'awaiting_roll',
    dice_state: {},
    chance_deck: CHANCE_CARDS.map((c) => c.id),
    community_deck: COMMUNITY_CARDS.map((c) => c.id),
    bus_tickets_deck: BUS_TICKET_CARDS.map((c) => c.id),
    last_event: null,
    winner_player_id: null,
    created_at: '2026-12-28T00:00:00.000Z',
    finished_at: null,
    ...(options?.gameOverrides ?? {}),
  };

  return { game, players, properties, transactions: [], trades: [], activeAuction: null };
}

describe('megaCards — exact 48 de cartonașe oficiale 1:1', () => {
  it('are exact 16 Șansă, 16 Cufăr și 16 Bilete de Autobuz (3 expirare + 13 normale)', () => {
    expect(CHANCE_CARDS).toHaveLength(16);
    expect(COMMUNITY_CARDS).toHaveLength(16);
    expect(BUS_TICKET_CARDS).toHaveLength(16);
    expect(BUS_TICKET_CARDS.filter((b) => b.expiresOthers)).toHaveLength(3);
    expect(BUS_TICKET_CARDS.filter((b) => !b.expiresOthers)).toHaveLength(13);

    expect(CHANCE_CARDS.find((c) => c.id === 'chance_01')?.text).toContain(
      'Aeroportul Internațional Iași',
    );
    expect(COMMUNITY_CARDS.find((c) => c.id === 'comm_16')?.text).toBe(
      'Du-te înapoi la Bulevardul Dacia, Oradea.',
    );
    expect(BUS_TICKET_CARDS.find((b) => b.expiresOthers)?.title).toBe(
      'TOATE BILETELE DE AUTOBUZ, MAI PUȚIN ACESTA, EXPIRĂ.',
    );
  });

  it('calculează exact reparațiile pentru chance_02 (25/100/110/25) și comm_01 (40/115/200/25)', () => {
    const snap = makeSnapshot({
      propOverrides: {
        prop_01_dacia: { owner_player_id: 'p1', houses: 3 },
        prop_03_decebal: { owner_player_id: 'p1', houses: 5 },
        prop_51_universitatii: { owner_player_id: 'p1', houses: 6 },
        prop_06_airport_iasi: { owner_player_id: 'p1', has_depot: true },
      },
    });

    const chance2 = CHANCE_CARDS.find((c) => c.id === 'chance_02')!;
    const comm1 = COMMUNITY_CARDS.find((c) => c.id === 'comm_01')!;
    if (chance2.effect.kind !== 'repairs' || comm1.effect.kind !== 'repairs') {
      throw new Error('Tip efect invalid');
    }

    const r1 = calculateRepairsBreakdown('p1', snap.properties, chance2.effect.rates);
    expect(r1).toMatchObject({ houses: 3, hotels: 1, skyscrapers: 1, depots: 1, total: 310 });

    const r2 = calculateRepairsBreakdown('p1', snap.properties, comm1.effect.rates);
    expect(r2).toMatchObject({ houses: 3, hotels: 1, skyscrapers: 1, depots: 1, total: 460 });
  });
});

describe('megaCards — efecte mișcare, Bilet de Autobuz, expirare și Utilități', () => {
  it('comm_16 merge înapoi la Bulevardul Dacia (1) fără +M200', () => {
    const snap = makeSnapshot({
      players: [{ id: 'p1', position: 22, balance: 500 }],
      gameOverrides: {
        turn_phase: 'moving',
        community_deck: ['comm_16'],
      },
    });

    const revealed = resolveCurrentSpace(snap);
    expect(revealed.game.dice_state.pendingAction?.type).toBe('card_ack');

    const moved = applyCardAck(revealed);
    expect(moved.players[0].position).toBe(1);
    expect(moved.players[0].balance).toBe(500);
    expect(moved.game.dice_state.moveTrace?.passedStart).toBe(false);
    expect(moved.game.dice_state.moveTrace?.path[0]).toBe(21);
  });

  it('chance_04 merge înapoi 3 spații fără +M200', () => {
    const snap = makeSnapshot({
      players: [{ id: 'p1', position: 9, balance: 500 }],
      gameOverrides: {
        turn_phase: 'moving',
        chance_deck: ['chance_04'],
      },
    });
    const revealed = resolveCurrentSpace(snap);
    const moved = applyCardAck(revealed);
    expect(moved.players[0].position).toBe(6);
    expect(moved.players[0].balance).toBe(500);
    expect(moved.game.dice_state.moveTrace?.path).toEqual([8, 7, 6]);
  });

  it('getBusTicketValidSpaces acoperă exact toate cele 4 laturi inclusiv colțuri și START', () => {
    expect(getBusTicketValidSpaces(0)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(getBusTicketValidSpaces(10)).toEqual([11, 12, 13]);
    expect(getBusTicketValidSpaces(13)).toEqual([14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]);
    expect(getBusTicketValidSpaces(36)).toEqual([37, 38, 39]);
    expect(getBusTicketValidSpaces(49)).toEqual([50, 51, 0]);
  });

  it('biletul special de expirare șterge biletele tuturor celorlalți jucători și iese definitiv din teanc', () => {
    const snap = makeSnapshot({
      players: [
        { id: 'p1', name: 'Andrei', position: 32, bus_tickets: 2 },
        { id: 'p2', name: 'Ioana', bus_tickets: 3 },
        { id: 'p3', name: 'Vlad', bus_tickets: 1 },
      ],
      gameOverrides: {
        turn_phase: 'moving',
        bus_tickets_deck: ['bus_01'],
      },
    });

    const drawn = resolveCurrentSpace(snap);
    expect(drawn.players[0].bus_tickets).toBe(1);
    expect(drawn.players[1].bus_tickets).toBe(0);
    expect(drawn.players[2].bus_tickets).toBe(0);
    expect(drawn.game.bus_tickets_deck).toHaveLength(0);
    expect(drawn.game.last_event?.cardReveal?.expiresOthers).toBe(true);
    expect(drawBusTicketCard(drawn.game.bus_tickets_deck)).toBeNull();
  });

  it('folosirea Biletului de Autobuz spre START acordă +M200 și spre o Utilitate adversă declanșează utility_rent_roll', () => {
    const toStart = makeSnapshot({
      players: [{ id: 'p1', position: 49, balance: 500, bus_tickets: 1 }],
    });
    const selectingStart = applyStartUseBusTicket(toStart);
    const movedStart = applyBusDestination(selectingStart, 0);
    expect(movedStart.players[0].position).toBe(0);
    expect(movedStart.players[0].balance).toBe(700);
    expect(movedStart.players[0].bus_tickets).toBe(0);

    const toUtility = makeSnapshot({
      players: [
        { id: 'p1', position: 6, balance: 500, bus_tickets: 1 },
        { id: 'p2', name: 'Ioana', balance: 500 },
      ],
      propOverrides: {
        prop_10_gas: { owner_player_id: 'p2' },
      },
    });
    const selUtil = applyStartUseBusTicket(toUtility);
    const movedUtil = applyBusDestination(selUtil, 10);
    const resolved = resolveCurrentSpace(movedUtil);
    expect(resolved.game.dice_state.pendingAction?.type).toBe('utility_rent_roll');

    const rolling = startUtilityRentRoll(resolved, {
      die1: 4,
      die2: 3,
      speedDie: 'mr_monopoly',
      inJailRoll: false,
      isDouble: false,
      isTriple: false,
      numericSum: 7,
    });
    const afterRoll = applyPostRollMovement(rolling);
    expect(afterRoll.game.dice_state.pendingAction).toMatchObject({
      type: 'pay_rent',
      amount: 28, // 4x * (4+3+0)
    });
  });

  it('gestionează comm_11 (Amendă M10 vs Șansă), ieșirea & revenirea chance_16 și blocarea Trade cu clădiri', () => {
    const snap = makeSnapshot({
      players: [{ id: 'p1', position: 2, balance: 500 }],
      gameOverrides: {
        turn_phase: 'moving',
        community_deck: ['comm_11'],
        chance_deck: ['chance_16'],
      },
    });

    const drawn = resolveCurrentSpace(snap);
    expect(drawn.game.dice_state.pendingAction?.type).toBe('card_pay_or_chance');

    const choseChance = applyPayOrChanceChoice(drawn, 'chance');
    expect(choseChance.game.chance_deck).not.toContain('chance_16');

    const gotCard = applyCardAck(choseChance);
    expect(gotCard.players[0].get_out_of_jail_cards).toBe(1);

    // Folosire cartonaș → revine în teanc
    gotCard.players[0].in_jail = true;
    gotCard.game.turn_phase = 'awaiting_roll';
    const used = applyUseJailCard(gotCard);
    expect(used.players[0].get_out_of_jail_cards).toBe(0);
    expect(used.game.chance_deck).toContain('chance_16');

    // Validare drawCardFromDeck pentru get_out_of_jail_card
    const checkDraw = drawCardFromDeck(['chance_16', 'chance_03'], 'chance');
    expect(checkDraw.nextDeck).toEqual(['chance_03']);

    // Trade blocat pe grup cu clădiri
    const withHouses = makeSnapshot({
      propOverrides: {
        prop_01_dacia: { owner_player_id: 'p1', houses: 1 },
        prop_03_decebal: { owner_player_id: 'p1', houses: 0 },
      },
    });
    expect(isPropertyTradable('prop_03_decebal', 'p1', withHouses.properties).allowed).toBe(false);
    expect(isPropertyTradable('prop_06_airport_iasi', 'p2', withHouses.properties).allowed).toBe(false);
  });
});
