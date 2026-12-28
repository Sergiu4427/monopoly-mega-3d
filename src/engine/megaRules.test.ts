import { describe, expect, it } from 'vitest';
import {
  BOARD_SPACES,
  COLOR_GROUP_META,
  OWNABLE_PROPERTIES,
  PLAYER_COLORS,
  PLAYER_TOKENS,
  PROPERTIES_BY_GROUP,
  PROPERTY_BY_KEY,
  SPACE_BY_INDEX,
} from '../data/megaRomaniaBoard';
import {
  advancePosition,
  calculatePlayerNetWorth,
  calculateRent,
  canBuildDepot,
  canBuildOnStreet,
  formatMoney,
  getUnmortgageCost,
} from './megaRules';
import type { PropertyStateRecord } from '../types/game';

function makeState(
  overrides: Partial<Record<string, Partial<PropertyStateRecord>>> = {},
): PropertyStateRecord[] {
  return OWNABLE_PROPERTIES.map((prop, i) => ({
    id: `ps-${i}`,
    game_id: 'game-1',
    property_key: prop.key,
    owner_player_id: null,
    houses: 0,
    has_depot: false,
    is_mortgaged: false,
    updated_at: '2026-12-27T00:00:00.000Z',
    ...(overrides[prop.key] ?? {}),
  }));
}

describe('Monopoly Ediția Mega România — date tablă 1:1', () => {
  it('are exact 52 de spații ordonate 0..51 cu colțurile corecte', () => {
    expect(BOARD_SPACES).toHaveLength(52);
    BOARD_SPACES.forEach((space, idx) => {
      expect(space.index).toBe(idx);
    });

    expect(SPACE_BY_INDEX.get(0)?.kind).toBe('start');
    expect(SPACE_BY_INDEX.get(13)?.kind).toBe('jail');
    expect(SPACE_BY_INDEX.get(26)?.kind).toBe('free_parking');
    expect(SPACE_BY_INDEX.get(39)?.kind).toBe('go_to_jail');

    expect(SPACE_BY_INDEX.get(14)?.kind).toBe('auction');
    expect(SPACE_BY_INDEX.get(32)?.kind).toBe('bus_ticket');
    expect(SPACE_BY_INDEX.get(47)?.kind).toBe('birthday');
    expect(SPACE_BY_INDEX.get(5)?.taxAmount).toBe(200);
    expect(SPACE_BY_INDEX.get(50)?.taxAmount).toBe(100);
  });

  it('are exact 37 de proprietăți unice (30 străzi, 4 aeroporturi, 3 utilități)', () => {
    expect(OWNABLE_PROPERTIES).toHaveLength(37);
    const uniqueKeys = new Set(OWNABLE_PROPERTIES.map((p) => p.key));
    expect(uniqueKeys.size).toBe(37);

    expect(OWNABLE_PROPERTIES.filter((p) => p.kind === 'street')).toHaveLength(30);
    expect(OWNABLE_PROPERTIES.filter((p) => p.kind === 'airport')).toHaveLength(4);
    expect(OWNABLE_PROPERTIES.filter((p) => p.kind === 'utility')).toHaveLength(3);
  });

  it('respectă exact dimensiunile grupelor, prețurile, ipotecile și grilele de chirii', () => {
    expect(PROPERTIES_BY_GROUP.brown).toHaveLength(3);
    expect(PROPERTIES_BY_GROUP.light_blue).toHaveLength(4);
    expect(PROPERTIES_BY_GROUP.pink).toHaveLength(4);
    expect(PROPERTIES_BY_GROUP.orange).toHaveLength(4);
    expect(PROPERTIES_BY_GROUP.red).toHaveLength(4);
    expect(PROPERTIES_BY_GROUP.yellow).toHaveLength(4);
    expect(PROPERTIES_BY_GROUP.green).toHaveLength(4);
    expect(PROPERTIES_BY_GROUP.dark_blue).toHaveLength(3);

    expect(COLOR_GROUP_META.brown.buildingCost).toBe(50);
    expect(COLOR_GROUP_META.light_blue.buildingCost).toBe(50);
    expect(COLOR_GROUP_META.pink.buildingCost).toBe(100);
    expect(COLOR_GROUP_META.orange.buildingCost).toBe(100);
    expect(COLOR_GROUP_META.red.buildingCost).toBe(150);
    expect(COLOR_GROUP_META.yellow.buildingCost).toBe(150);
    expect(COLOR_GROUP_META.green.buildingCost).toBe(200);
    expect(COLOR_GROUP_META.dark_blue.buildingCost).toBe(200);

    expect(PROPERTY_BY_KEY.get('prop_01_dacia')?.rents).toEqual([2, 10, 30, 90, 160, 250, 750]);
    expect(PROPERTY_BY_KEY.get('prop_03_decebal')?.rents).toEqual([4, 20, 60, 180, 320, 450, 950]);
    expect(PROPERTY_BY_KEY.get('prop_04_republicii_oradea')?.rents).toEqual([4, 20, 60, 180, 320, 450, 950]);

    expect(PROPERTY_BY_KEY.get('prop_07_tampa')?.rents).toEqual([6, 30, 90, 270, 400, 550, 1050]);
    expect(PROPERTY_BY_KEY.get('prop_12_sfatului')?.rents).toEqual([8, 40, 100, 300, 450, 600, 1100]);

    expect(PROPERTY_BY_KEY.get('prop_15_piata_mica')?.rents).toEqual([10, 50, 150, 450, 625, 750, 1250]);
    expect(PROPERTY_BY_KEY.get('prop_19_piata_mare')?.rents).toEqual([12, 60, 180, 500, 700, 900, 1400]);

    expect(PROPERTY_BY_KEY.get('prop_21_cazino')?.rents).toEqual([14, 70, 200, 550, 750, 950, 1450]);
    expect(PROPERTY_BY_KEY.get('prop_25_tomis')?.rents).toEqual([16, 80, 220, 600, 800, 1000, 1500]);

    expect(PROPERTY_BY_KEY.get('prop_27_stefan')?.rents).toEqual([18, 90, 250, 700, 875, 1050, 2050]);
    expect(PROPERTY_BY_KEY.get('prop_31_palat')?.rents).toEqual([20, 100, 300, 750, 925, 1100, 2100]);

    expect(PROPERTY_BY_KEY.get('prop_34_take_ionescu')?.rents).toEqual([22, 110, 330, 800, 975, 1150, 2150]);
    expect(PROPERTY_BY_KEY.get('prop_38_cetatii_timisoara')?.rents).toEqual([24, 120, 360, 850, 1025, 1200, 2200]);

    expect(PROPERTY_BY_KEY.get('prop_40_muzeului')?.rents).toEqual([26, 130, 390, 900, 1100, 1275, 2275]);
    expect(PROPERTY_BY_KEY.get('prop_44_21_decembrie')?.rents).toEqual([28, 150, 450, 1000, 1200, 1400, 2400]);

    expect(PROPERTY_BY_KEY.get('prop_48_victoriei')?.rents).toEqual([35, 175, 500, 1100, 1300, 1500, 2500]);
    expect(PROPERTY_BY_KEY.get('prop_51_universitatii')?.price).toBe(400);
    expect(PROPERTY_BY_KEY.get('prop_51_universitatii')?.mortgageValue).toBe(200);
    expect(PROPERTY_BY_KEY.get('prop_51_universitatii')?.rents).toEqual([50, 200, 600, 1400, 1700, 2000, 3000]);

    expect(PROPERTY_BY_KEY.get('prop_06_airport_iasi')?.rents).toEqual([25, 50, 100, 200]);
    expect(PROPERTY_BY_KEY.get('prop_06_airport_iasi')?.depotCost).toBe(100);
    expect(PROPERTY_BY_KEY.get('prop_10_gas')?.rents).toEqual([4, 10, 20]);
    expect(PROPERTY_BY_KEY.get('prop_17_electric')?.mortgageValue).toBe(75);
  });

  it('are 8 pioni și 8 culori unice conform cerinței', () => {
    expect(PLAYER_TOKENS).toHaveLength(8);
    expect(PLAYER_COLORS).toHaveLength(8);
    expect(new Set(PLAYER_TOKENS.map((t) => t.type)).size).toBe(8);
    expect(new Set(PLAYER_COLORS.map((c) => c.hex)).size).toBe(8);
  });
});

describe('Motor de reguli Monopoly Mega România', () => {
  it('calculează mutarea pe tabla de 52 de spații și trecerea peste START', () => {
    expect(advancePosition(0, 7)).toEqual({ nextPosition: 7, passedStart: false });
    expect(advancePosition(49, 5)).toEqual({ nextPosition: 2, passedStart: true });
    expect(advancePosition(50, 2)).toEqual({ nextPosition: 0, passedStart: true });
  });

  it('calculează chiria străzilor pentru bază, majoritate 2×, monopol complet 3×, clădiri și ipotecă', () => {
    const single = makeState({ prop_01_dacia: { owner_player_id: 'p1' } });
    expect(calculateRent('prop_01_dacia', single)).toBe(2);

    const majority = makeState({
      prop_01_dacia: { owner_player_id: 'p1' },
      prop_03_decebal: { owner_player_id: 'p1' },
    });
    expect(calculateRent('prop_01_dacia', majority)).toBe(4);

    const monopoly = makeState({
      prop_01_dacia: { owner_player_id: 'p1' },
      prop_03_decebal: { owner_player_id: 'p1' },
      prop_04_republicii_oradea: { owner_player_id: 'p1' },
    });
    expect(calculateRent('prop_01_dacia', monopoly)).toBe(6);

    const hotel = makeState({
      prop_01_dacia: { owner_player_id: 'p1', houses: 5 },
      prop_03_decebal: { owner_player_id: 'p1', houses: 5 },
    });
    expect(calculateRent('prop_01_dacia', hotel)).toBe(250);

    const skyscraper = makeState({
      prop_51_universitatii: { owner_player_id: 'p1', houses: 6 },
    });
    expect(calculateRent('prop_51_universitatii', skyscraper)).toBe(3000);

    const mortgaged = makeState({
      prop_51_universitatii: { owner_player_id: 'p1', is_mortgaged: true },
    });
    expect(calculateRent('prop_51_universitatii', mortgaged)).toBe(0);
  });

  it('calculează chiria aeroporturilor (inclusiv Depozit) și utilităților (4×/10×/20×)', () => {
    const airports = makeState({
      prop_06_airport_iasi: { owner_player_id: 'p1', has_depot: true },
      prop_20_airport_timisoara: { owner_player_id: 'p1' },
      prop_33_airport_cluj: { owner_player_id: 'p1' },
    });
    // 3 aeroporturi = 100; cu depozit = 200
    expect(calculateRent('prop_06_airport_iasi', airports)).toBe(200);
    expect(calculateRent('prop_20_airport_timisoara', airports)).toBe(100);

    const utilities2 = makeState({
      prop_10_gas: { owner_player_id: 'p1' },
      prop_17_electric: { owner_player_id: 'p1' },
    });
    expect(calculateRent('prop_10_gas', utilities2, 8)).toBe(80);

    const utilities3 = makeState({
      prop_10_gas: { owner_player_id: 'p1' },
      prop_17_electric: { owner_player_id: 'p1' },
      prop_36_water: { owner_player_id: 'p1' },
    });
    expect(calculateRent('prop_10_gas', utilities3, 10)).toBe(200);
  });

  it('impune regulile de construire (majoritate, monopol pentru zgârie-nori, uniform, ipotecă)', () => {
    const onlyOne = makeState({ prop_01_dacia: { owner_player_id: 'p1' } });
    expect(canBuildOnStreet('prop_01_dacia', 'p1', onlyOne).allowed).toBe(false);

    const majority = makeState({
      prop_01_dacia: { owner_player_id: 'p1', houses: 5 },
      prop_03_decebal: { owner_player_id: 'p1', houses: 5 },
    });
    // Zgârie-nori (nivel 6) necesită monopol complet (3/3)
    expect(canBuildOnStreet('prop_01_dacia', 'p1', majority).allowed).toBe(false);

    const uneven = makeState({
      prop_01_dacia: { owner_player_id: 'p1', houses: 2 },
      prop_03_decebal: { owner_player_id: 'p1', houses: 1 },
      prop_04_republicii_oradea: { owner_player_id: 'p1', houses: 1 },
    });
    expect(canBuildOnStreet('prop_01_dacia', 'p1', uneven).allowed).toBe(false);
    expect(canBuildOnStreet('prop_03_decebal', 'p1', uneven).allowed).toBe(true);

    const mortgagedGroup = makeState({
      prop_01_dacia: { owner_player_id: 'p1', houses: 0 },
      prop_03_decebal: { owner_player_id: 'p1', houses: 0, is_mortgaged: true },
      prop_04_republicii_oradea: { owner_player_id: 'p1', houses: 0 },
    });
    expect(canBuildOnStreet('prop_01_dacia', 'p1', mortgagedGroup).allowed).toBe(false);

    const fullHotel = makeState({
      prop_01_dacia: { owner_player_id: 'p1', houses: 5 },
      prop_03_decebal: { owner_player_id: 'p1', houses: 5 },
      prop_04_republicii_oradea: { owner_player_id: 'p1', houses: 5 },
    });
    expect(canBuildOnStreet('prop_01_dacia', 'p1', fullHotel)).toEqual({
      allowed: true,
      targetLevel: 6,
    });

    const airport = makeState({ prop_06_airport_iasi: { owner_player_id: 'p1' } });
    expect(canBuildDepot('prop_06_airport_iasi', 'p1', airport).allowed).toBe(true);
  });

  it('formatează banii și costul de scoatere de sub ipotecă', () => {
    expect(formatMoney(2500)).toBe('M2.500');
    expect(formatMoney(-150)).toBe('-M150');
    expect(getUnmortgageCost(100)).toBe(110);
    expect(getUnmortgageCost(75)).toBe(83);
  });

  it('calculează averea netă și numărul de clădiri pentru clasamentul final', () => {
    const state = makeState({
      prop_01_dacia: { owner_player_id: 'p1', houses: 5 }, // preț 60 + 5*50 = 310 (1 hotel)
      prop_03_decebal: { owner_player_id: 'p1', houses: 2 }, // preț 60 + 2*50 = 160 (2 case)
      prop_04_republicii_oradea: { owner_player_id: 'p1', houses: 6 }, // preț 60 + 6*50 = 360 (1 zgârie-nori)
      prop_06_airport_iasi: { owner_player_id: 'p1', has_depot: true }, // preț 200 + 100 = 300 (1 depozit)
      prop_10_gas: { owner_player_id: 'p1', is_mortgaged: true }, // ipotecă 75
    });

    const summary = calculatePlayerNetWorth(
      { id: 'p1', balance: 500, is_bankrupt: false },
      state,
    );
    expect(summary).toEqual({
      netWorth: 500 + 310 + 160 + 360 + 300 + 75,
      propertyCount: 5,
      housesCount: 2,
      hotelsCount: 1,
      skyscrapersCount: 1,
      depotsCount: 1,
      totalBuildings: 5,
    });

    expect(
      calculatePlayerNetWorth({ id: 'p2', balance: 200, is_bankrupt: true }, state).netWorth,
    ).toBe(0);
  });
});
