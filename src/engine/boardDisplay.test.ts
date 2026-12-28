import { describe, expect, it } from 'vitest';
import { OWNABLE_PROPERTIES } from '../data/megaRomaniaBoard';
import type { PlayerRecord, PropertyStateRecord } from '../types/game';
import { computeBoardOwnershipDisplay } from './boardDisplay';

function makePlayers(): PlayerRecord[] {
  return [
    {
      id: 'p1',
      game_id: 'g1',
      client_token: 't1',
      name: 'Sergiu',
      color: '#1D4ED8',
      token_type: 'car',
      turn_order: 0,
      balance: 2500,
      position: 0,
      in_jail: false,
      jail_turns: 0,
      get_out_of_jail_cards: 0,
      bus_tickets: 0,
      doubles_streak: 0,
      is_host: true,
      is_bankrupt: false,
      created_at: '2026-12-28T00:00:00.000Z',
    },
    {
      id: 'p2',
      game_id: 'g1',
      client_token: 't2',
      name: 'Alexandra',
      color: '#DC2626',
      token_type: 'top_hat',
      turn_order: 1,
      balance: 2500,
      position: 0,
      in_jail: false,
      jail_turns: 0,
      get_out_of_jail_cards: 0,
      bus_tickets: 0,
      doubles_streak: 0,
      is_host: false,
      is_bankrupt: false,
      created_at: '2026-12-28T00:00:00.000Z',
    },
  ];
}

function makeProperties(overrides: Record<string, Partial<PropertyStateRecord>>): PropertyStateRecord[] {
  return OWNABLE_PROPERTIES.map((prop, idx) => ({
    id: `ps_${idx}`,
    game_id: 'g1',
    property_key: prop.key,
    owner_player_id: null,
    houses: 0,
    has_depot: false,
    is_mortgaged: false,
    updated_at: '2026-12-28T00:00:00.000Z',
    ...(overrides[prop.key] ?? {}),
  }));
}

describe('boardDisplay — nume întreg & regulă monopol pe orașe', () => {
  it('afișează numele ÎNTREG al jucătorului pe căsuțele individuale fără monopol complet', () => {
    const players = makePlayers();
    const properties = makeProperties({
      prop_01_dacia: { owner_player_id: 'p1' },
      prop_03_decebal: { owner_player_id: 'p1' }, // doar 2/3 Oradea = majoritate, nu monopol complet
      prop_04_republicii_oradea: { owner_player_id: 'p2' },
    });

    const display = computeBoardOwnershipDisplay(players, properties);
    expect(display.tilesByKey.prop_01_dacia.tileOwnerLabel).toBe('Sergiu');
    expect(display.tilesByKey.prop_03_decebal.tileOwnerLabel).toBe('Sergiu');
    expect(display.tilesByKey.prop_04_republicii_oradea.tileOwnerLabel).toBe('Alexandra');
    expect(display.tilesByKey.prop_01_dacia.hasGroupMonopoly).toBe(false);

    const oradeaBanner = display.cityBanners.find((b) => b.group === 'brown');
    expect(oradeaBanner?.monopolyOwnerName).toBeNull();
  });

  it('ascunde numele pe căsuțele individuale și îl mută sus în bannerul orașului la monopol complet', () => {
    const players = makePlayers();
    const properties = makeProperties({
      prop_01_dacia: { owner_player_id: 'p1' },
      prop_03_decebal: { owner_player_id: 'p1' },
      prop_04_republicii_oradea: { owner_player_id: 'p1' },
    });

    const display = computeBoardOwnershipDisplay(players, properties);
    expect(display.tilesByKey.prop_01_dacia.hasGroupMonopoly).toBe(true);
    expect(display.tilesByKey.prop_01_dacia.tileOwnerLabel).toBeNull();
    expect(display.tilesByKey.prop_03_decebal.tileOwnerLabel).toBeNull();
    expect(display.tilesByKey.prop_04_republicii_oradea.tileOwnerLabel).toBeNull();

    const oradeaBanner = display.cityBanners.find((b) => b.group === 'brown');
    expect(oradeaBanner?.monopolyOwnerName).toBe('Sergiu');
    expect(oradeaBanner?.monopolyOwnerColor).toBe('#1D4ED8');
    expect(oradeaBanner?.city).toBe('Oradea');
  });

  it('păstrează numele întreg pe aeroporturi și utilități (nu sunt grupuri de oraș)', () => {
    const players = makePlayers();
    const properties = makeProperties({
      prop_06_airport_iasi: { owner_player_id: 'p2' },
      prop_10_gas: { owner_player_id: 'p1' },
      prop_17_electric: { owner_player_id: 'p1' },
      prop_36_water: { owner_player_id: 'p1' },
    });

    const display = computeBoardOwnershipDisplay(players, properties);
    expect(display.tilesByKey.prop_06_airport_iasi.tileOwnerLabel).toBe('Alexandra');
    expect(display.tilesByKey.prop_10_gas.tileOwnerLabel).toBe('Sergiu');
    expect(display.tilesByKey.prop_17_electric.tileOwnerLabel).toBe('Sergiu');
    expect(display.tilesByKey.prop_36_water.tileOwnerLabel).toBe('Sergiu');
    expect(display.cityBanners).toHaveLength(8);
  });
});
