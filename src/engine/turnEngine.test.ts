import { describe, expect, it } from 'vitest';
import { OWNABLE_PROPERTIES } from '../data/megaRomaniaBoard';
import type {
  AuctionRecord,
  GameRecord,
  PlayerRecord,
  PropertyStateRecord,
  RoomSnapshot,
} from '../types/game';
import { calculateRent, checkSolvency, getLiquidationOptions } from './megaRules';
import {
  JAIL_SPACE_INDEX,
  applyAutoLiquidate,
  applyBankruptcy,
  applyBuyProperty,
  applyCardAck,
  applyEndTurn,
  applyPaymentAction,
  applyPostRollMovement,
  applyPropertyAction,
  applyTripleDestination,
  continueAfterAction,
  formatDiceSummary,
  hasActiveAuctionLock,
  resolveCurrentSpace,
  rollMegaDice,
  startRollPhase,
} from './turnEngine';

function makeSnapshot(options?: {
  players?: Partial<PlayerRecord>[];
  propOverrides?: Record<string, Partial<PropertyStateRecord>>;
  gameOverrides?: Partial<GameRecord>;
}): RoomSnapshot {
  const basePlayers: PlayerRecord[] = (options?.players ?? [{ id: 'p1', name: 'Andrei' }, { id: 'p2', name: 'Ioana' }]).map(
    (p, idx) => ({
      id: p.id ?? `p${idx + 1}`,
      game_id: 'g1',
      client_token: p.client_token ?? `tok_${idx + 1}`,
      name: p.name ?? `Jucător ${idx + 1}`,
      color: p.color ?? (idx === 0 ? '#1D4ED8' : '#DC2626'),
      token_type: p.token_type ?? (idx === 0 ? 'car' : 'top_hat'),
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
    }),
  );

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
    room_code: 'TEST',
    status: 'active',
    starting_money: 2500,
    free_parking_enabled: false,
    free_parking_pot: 0,
    current_turn_player_id: basePlayers[0].id,
    turn_phase: 'awaiting_roll',
    dice_state: {},
    chance_deck: ['chance_03'],
    community_deck: ['comm_12'],
    bus_tickets_deck: ['bus_04', 'bus_05'],
    last_event: null,
    winner_player_id: null,
    created_at: '2026-12-28T00:00:00.000Z',
    finished_at: null,
    ...(options?.gameOverrides ?? {}),
  };

  return { game, players: basePlayers, properties, transactions: [], trades: [], activeAuction: null };
}

describe('turnEngine — zaruri, duble, triple și 3 duble → Închisoare', () => {
  it('acordă extraRoll la dublă și incrementează doubles_streak', () => {
    const snap = makeSnapshot();
    const rolled = startRollPhase(snap, {
      die1: 3,
      die2: 3,
      speedDie: 2,
      inJailRoll: false,
      isDouble: true,
      isTriple: false,
      numericSum: 8,
    });
    expect(formatDiceSummary(rolled.game.dice_state)).toBe('3 + 3 + 2 · Dublă!');

    const moved = applyPostRollMovement(rolled);
    expect(moved.players[0].doubles_streak).toBe(1);
    expect(moved.game.dice_state.extraRollGranted).toBe(true);
    expect(moved.players[0].position).toBe(8);
  });

  it('activează choose_triple_destination la Triplă și acordă încă o aruncare după salt', () => {
    const snap = makeSnapshot();
    const rolled = startRollPhase(snap, {
      die1: 2,
      die2: 2,
      speedDie: 2,
      inJailRoll: false,
      isDouble: true,
      isTriple: true,
      numericSum: 6,
    });
    expect(formatDiceSummary(rolled.game.dice_state)).toBe('2 + 2 + 2 · Triplă!');

    const afterRoll = applyPostRollMovement(rolled);
    expect(afterRoll.game.turn_phase).toBe('action_required');
    expect(afterRoll.game.dice_state.pendingAction?.type).toBe('choose_triple_destination');

    const jumped = applyTripleDestination(afterRoll, 26);
    expect(jumped.players[0].position).toBe(26);
    expect(jumped.game.turn_phase).toBe('moving');

    const resolved = resolveCurrentSpace(jumped);
    // Parcare gratuită → continueAfterAction → extra roll!
    expect(resolved.game.turn_phase).toBe('awaiting_roll');
  });

  it('trimite jucătorul direct la Închisoare la 3 duble la rând (fără +M200)', () => {
    const snap = makeSnapshot({ players: [{ id: 'p1', position: 45, doubles_streak: 2, balance: 1000 }] });
    const rolled = startRollPhase(snap, {
      die1: 4,
      die2: 4,
      speedDie: 1,
      inJailRoll: false,
      isDouble: true,
      isTriple: false,
      numericSum: 9,
    });
    const moved = applyPostRollMovement(rolled);
    expect(moved.players[0].position).toBe(JAIL_SPACE_INDEX);
    expect(moved.players[0].in_jail).toBe(true);
    expect(moved.players[0].balance).toBe(1000);
    expect(moved.game.dice_state.moveTrace?.directJump).toBe(true);

    const resolved = resolveCurrentSpace(moved);
    expect(resolved.game.turn_phase).toBe('awaiting_end_turn');
  });
});

describe('turnEngine — Mr. Monopoly, Autobuz & Utilități', () => {
  it('Mr. Monopoly sare la următoarea proprietate liberă când mai sunt libere', () => {
    const snap = makeSnapshot({
      players: [{ id: 'p1', position: 0 }],
      propOverrides: {
        prop_01_dacia: { owner_player_id: 'p2' },
        prop_03_decebal: { owner_player_id: 'p2' },
      },
    });
    const rolled = startRollPhase(snap, {
      die1: 1,
      die2: 1,
      speedDie: 'mr_monopoly',
      inJailRoll: false,
      isDouble: true,
      isTriple: false,
      numericSum: 2,
    });
    const moved = applyPostRollMovement(rolled);
    expect(moved.players[0].position).toBe(2); // Cufărul Comunității
    expect(moved.game.dice_state.pendingFollowUp).toBe('mr_monopoly');

    const revealed = resolveCurrentSpace(moved);
    expect(revealed.game.dice_state.pendingAction?.type).toBe('card_ack');
    const resolved = applyCardAck(revealed);
    // comm_12 (+M100) -> continueAfterAction -> Mr. Monopoly sare la următoarea liberă (index 4: Calea Republicii)
    expect(resolved.players[0].position).toBe(4);
    expect(resolved.game.turn_phase).toBe('moving');
    const resolvedSecond = resolveCurrentSpace(resolved);
    expect(resolvedSecond.game.dice_state.pendingAction?.type).toBe('buy_or_auction');
  });

  it('Mr. Monopoly sare la proprietatea adversă cu chirie (cu +M200 peste START) când toate sunt deținute', () => {
    const allOwned: Record<string, Partial<PropertyStateRecord>> = {};
    OWNABLE_PROPERTIES.forEach((p, idx) => {
      allOwned[p.key] = { owner_player_id: idx === 0 ? 'p2' : 'p1' };
    });
    const snap = makeSnapshot({
      players: [{ id: 'p1', position: 48, balance: 500 }, { id: 'p2' }],
      propOverrides: allOwned,
    });
    snap.game.dice_state.pendingFollowUp = 'mr_monopoly';
    const next = continueAfterAction({
      game: snap.game,
      players: snap.players,
      properties: snap.properties,
      newTransactions: [],
    });
    expect(next.players[0].position).toBe(1); // prop_01_dacia (owner p2)
    expect(next.players[0].balance).toBe(700); // +M200 START
    expect(next.game.dice_state.moveTrace?.passedStart).toBe(true);
  });

  it('Autobuz acordă +1 Bilet și mută la următorul spațiu Șansă/Cufărul Comunității', () => {
    const snap = makeSnapshot({ players: [{ id: 'p1', position: 0 }] });
    snap.game.dice_state.pendingFollowUp = 'bus';
    const next = continueAfterAction({
      game: snap.game,
      players: snap.players,
      properties: snap.properties,
      newTransactions: [],
    });
    expect(next.players[0].bus_tickets).toBe(1);
    expect(next.players[0].position).toBe(2); // Cufărul Comunității
  });

  it('calculează chiria Utilităților considerând simbolul de pe zarul de viteză ca 0', () => {
    const roll = rollMegaDice(false, () => 0.6); // die1=4, die2=4, speedDie='mr_monopoly'
    expect(roll.numericSum).toBe(roll.die1 + roll.die2);

    const snap = makeSnapshot({
      players: [{ id: 'p1', position: 10 }, { id: 'p2' }],
      propOverrides: {
        prop_10_gas: { owner_player_id: 'p2' },
        prop_17_electric: { owner_player_id: 'p2' },
      },
    });
    expect(calculateRent('prop_10_gas', snap.properties, 7)).toBe(70); // 10x(d1+d2+0)
  });
});

describe('turnEngine — reguli Închisoare (3 ture)', () => {
  it('gestionează 2 ratări și plata obligatorie M50 la a 3-a ratare', () => {
    const snap = makeSnapshot({
      players: [{ id: 'p1', position: JAIL_SPACE_INDEX, in_jail: true, jail_turns: 0, balance: 200 }],
    });
    const rollFail = {
      die1: 2,
      die2: 5,
      speedDie: null,
      inJailRoll: true,
      isDouble: false,
      isTriple: false,
      numericSum: 7,
    };

    const t1 = applyPostRollMovement(startRollPhase(snap, rollFail));
    expect(t1.players[0].in_jail).toBe(true);
    expect(t1.players[0].jail_turns).toBe(1);
    expect(t1.game.turn_phase).toBe('awaiting_end_turn');

    t1.game.turn_phase = 'awaiting_roll';
    const t2 = applyPostRollMovement(startRollPhase(t1, rollFail));
    expect(t2.players[0].jail_turns).toBe(2);

    t2.game.turn_phase = 'awaiting_roll';
    const t3 = applyPostRollMovement(startRollPhase(t2, rollFail));
    expect(t3.players[0].in_jail).toBe(false);
    expect(t3.players[0].jail_turns).toBe(0);
    expect(t3.players[0].balance).toBe(150); // M200 - M50
    expect(t3.players[0].position).toBe(JAIL_SPACE_INDEX + 7);
  });

  it('activează Solvency Guard la a 3-a ratare dacă jucătorul are sub M50', () => {
    const snap = makeSnapshot({
      players: [{ id: 'p1', position: JAIL_SPACE_INDEX, in_jail: true, jail_turns: 2, balance: 20 }],
    });
    const t3 = applyPostRollMovement(
      startRollPhase(snap, {
        die1: 3,
        die2: 1,
        speedDie: null,
        inJailRoll: true,
        isDouble: false,
        isTriple: false,
        numericSum: 4,
      }),
    );
    expect(t3.game.turn_phase).toBe('action_required');
    expect(t3.game.dice_state.pendingAction?.type).toBe('jail_mandatory_fine');
  });
});

describe('turnEngine — Solvency Guard, sortare crescătoare, faliment & victorie', () => {
  it('blochează plata sub M0 și sortează opțiunile de lichidare crescător după preț', () => {
    const snap = makeSnapshot({
      players: [{ id: 'p1', balance: 40 }, { id: 'p2', balance: 500 }],
      propOverrides: {
        prop_51_universitatii: { owner_player_id: 'p1' }, // M400
        prop_01_dacia: { owner_player_id: 'p1' }, // M60
        prop_15_piata_mica: { owner_player_id: 'p1' }, // M140
      },
      gameOverrides: {
        turn_phase: 'action_required',
        dice_state: {
          pendingAction: {
            type: 'pay_rent',
            propertyKey: 'prop_03_decebal',
            ownerPlayerId: 'p2',
            amount: 100,
            spaceIndex: 3,
          },
        },
      },
    });

    expect(() => applyPaymentAction(snap)).toThrow();

    const options = getLiquidationOptions('p1', snap.properties);
    expect(options.map((o) => o.propertyKey)).toEqual([
      'prop_01_dacia',
      'prop_15_piata_mica',
      'prop_51_universitatii',
    ]);

    const solvency = checkSolvency(40, 'p1', 100, snap.properties);
    expect(solvency.hasCashNow).toBe(false);
    expect(solvency.canRaiseEnough).toBe(true);
    expect(solvency.deficit).toBe(60);

    const liquidated = applyAutoLiquidate(snap, 'p1', 100);
    expect(liquidated.players[0].balance).toBeGreaterThanOrEqual(100);
    const paid = applyPaymentAction(liquidated);
    expect(paid.players[0].balance).toBeGreaterThanOrEqual(0);
  });

  it('transferă activele la creditor la faliment și declară câștigătorul când rămâne 1 jucător', () => {
    const snap = makeSnapshot({
      players: [
        { id: 'p1', name: 'Andrei', balance: 35 },
        { id: 'p2', name: 'Ioana', balance: 900 },
      ],
      propOverrides: {
        prop_01_dacia: { owner_player_id: 'p1' },
      },
    });

    const result = applyBankruptcy(snap, 'p1', 'p2');
    expect(result.players[0].is_bankrupt).toBe(true);
    expect(result.players[1].balance).toBe(935);
    expect(result.properties.find((p) => p.property_key === 'prop_01_dacia')?.owner_player_id).toBe('p2');
    expect(result.game.status).toBe('finished');
    expect(result.game.winner_player_id).toBe('p2');
  });

  it('emite badge-uri aurii MONOPOL! la cumpărarea ultimei străzi și ZGÂRIE-NORI! la construire nivel 6', () => {
    const buySnap = makeSnapshot({
      players: [{ id: 'p1', name: 'Andrei', balance: 1000, position: 4 }],
      propOverrides: {
        prop_01_dacia: { owner_player_id: 'p1' },
        prop_03_decebal: { owner_player_id: 'p1' },
      },
      gameOverrides: {
        turn_phase: 'action_required',
        dice_state: {
          pendingAction: {
            type: 'buy_or_auction',
            propertyKey: 'prop_04_republicii_oradea',
            price: 60,
            spaceIndex: 4,
          },
        },
      },
    });

    const bought = applyBuyProperty(buySnap);
    expect(
      bought.game.dice_state.badges?.some(
        (b) => b.text === 'MONOPOL!' && b.tone === 'gold' && b.spaceIndex === 4,
      ),
    ).toBe(true);

    const buildSnap = makeSnapshot({
      players: [{ id: 'p1', name: 'Andrei', balance: 1000 }],
      propOverrides: {
        prop_01_dacia: { owner_player_id: 'p1', houses: 5 },
        prop_03_decebal: { owner_player_id: 'p1', houses: 5 },
        prop_04_republicii_oradea: { owner_player_id: 'p1', houses: 5 },
      },
    });

    const built = applyPropertyAction(buildSnap, 'p1', 'prop_01_dacia', 'build');
    expect(built.game.last_event?.type).toBe('building_built');
    expect(
      built.game.dice_state.badges?.some(
        (b) => b.text === 'ZGÂRIE-NORI!' && b.tone === 'gold' && b.spaceIndex === 1,
      ),
    ).toBe(true);
  });
});

describe('turnEngine — blocare strictă tranziții în timpul licitației active (v1.1.0)', () => {
  const activeAuction: AuctionRecord = {
    id: 'auc_1',
    game_id: 'g1',
    property_key: 'prop_15_piata_mica',
    status: 'active',
    current_bid: 50,
    highest_bidder_player_id: 'p1',
    passed_player_ids: [],
    ends_at: '2026-12-28T00:00:10.000Z',
    created_at: '2026-12-28T00:00:00.000Z',
    completed_at: null,
  };

  it('blochează pasul 2 de la Mr. Monopoly (aterizare pe Licitație index 14) până la finalizarea licitației', () => {
    const snap = makeSnapshot({
      players: [{ id: 'p1', position: 6 }, { id: 'p2' }],
    });
    const rolled = startRollPhase(snap, {
      die1: 4,
      die2: 4,
      speedDie: 'mr_monopoly',
      inJailRoll: false,
      isDouble: true,
      isTriple: false,
      numericSum: 8,
    });
    const moved = applyPostRollMovement(rolled);
    expect(moved.players[0].position).toBe(14); // Licitație
    expect(moved.game.dice_state.pending_speed_die_action).toBe('mr_monopoly');

    const landed = resolveCurrentSpace(moved);
    expect(landed.game.dice_state.pendingAction?.type).toBe('choose_auction_property');

    // Simulează pornirea licitației active
    const duringAuctionSnap: RoomSnapshot = {
      ...snap,
      game: {
        ...landed.game,
        dice_state: {
          ...landed.game.dice_state,
          pendingAction: { type: 'auction_active', auctionId: 'auc_1', propertyKey: 'prop_15_piata_mica' },
        },
      },
      players: landed.players,
      properties: landed.properties,
      activeAuction,
    };
    expect(hasActiveAuctionLock(duringAuctionSnap)).toBe(true);

    // Nici continueAfterAction, nici applyEndTurn nu au voie să ruleze cât timp licitația e activă
    const blockedContinue = continueAfterAction(
      {
        game: duringAuctionSnap.game,
        players: duringAuctionSnap.players,
        properties: duringAuctionSnap.properties,
        newTransactions: [],
      },
      '2026-12-28T00:00:05.000Z',
      activeAuction,
    );
    expect(blockedContinue.players[0].position).toBe(14);
    expect(blockedContinue.game.dice_state.pending_speed_die_action).toBe('mr_monopoly');
    expect(() => applyEndTurn(duringAuctionSnap)).toThrow();

    // După ce licitația se finalizează (activeAuction = null, pendingAction = null), pasul 2 rulează
    const afterAuction = continueAfterAction(
      {
        game: {
          ...duringAuctionSnap.game,
          dice_state: {
            ...duringAuctionSnap.game.dice_state,
            pendingAction: null,
          },
        },
        players: duringAuctionSnap.players,
        properties: duringAuctionSnap.properties.map((p) =>
          p.property_key === 'prop_15_piata_mica' ? { ...p, owner_player_id: 'p1' } : p,
        ),
        newTransactions: [],
      },
      '2026-12-28T00:00:11.000Z',
      null,
    );
    expect(afterAuction.game.dice_state.pending_speed_die_action).toBeNull();
    expect(afterAuction.game.turn_phase).toBe('moving');
    expect(afterAuction.players[0].position).toBe(16); // Strada Cetății (următoarea proprietate liberă)
  });

  it('blochează pasul 2 de la Autobuz cât timp licitația este activă și îl execută strict după', () => {
    const snap = makeSnapshot({
      players: [{ id: 'p1', position: 15, bus_tickets: 0 }],
      gameOverrides: {
        turn_phase: 'action_required',
        dice_state: {
          pendingFollowUp: 'bus',
          pending_speed_die_action: 'bus',
          pendingAction: { type: 'auction_active', auctionId: 'auc_1', propertyKey: 'prop_15_piata_mica' },
        },
      },
    });
    const blocked = continueAfterAction(
      {
        game: snap.game,
        players: snap.players,
        properties: snap.properties,
        newTransactions: [],
      },
      '2026-12-28T00:00:05.000Z',
      activeAuction,
    );
    expect(blocked.players[0].position).toBe(15);
    expect(blocked.players[0].bus_tickets).toBe(0);
    expect(blocked.game.dice_state.pending_speed_die_action).toBe('bus');

    const released = continueAfterAction(
      {
        game: {
          ...snap.game,
          dice_state: {
            ...snap.game.dice_state,
            pendingAction: null,
          },
        },
        players: snap.players,
        properties: snap.properties,
        newTransactions: [],
      },
      '2026-12-28T00:00:11.000Z',
      null,
    );
    expect(released.players[0].bus_tickets).toBe(1);
    expect(released.players[0].position).toBe(22); // următorul Șansă/Cufărul Comunității
    expect(released.game.dice_state.pending_speed_die_action).toBeNull();
  });
});
