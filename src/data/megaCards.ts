import type { PropertyStateRecord, RepairsBreakdown } from '../types/game';
import { PROPERTY_BY_KEY } from './megaRomaniaBoard';

export interface RepairRates {
  house: number;
  hotel: number;
  skyscraper: number;
  depot: number;
}

export type MegaCardEffect =
  | { kind: 'receive_bank'; amount: number }
  | { kind: 'pay_bank'; amount: number }
  | { kind: 'move_to_forward'; spaceIndex: number; passStart: boolean }
  | { kind: 'move_to_backward'; spaceIndex: number; passStart: false }
  | { kind: 'move_relative'; delta: number; passStart: false }
  | { kind: 'repairs'; rates: RepairRates }
  | { kind: 'go_to_jail' }
  | { kind: 'get_out_of_jail_card' }
  | { kind: 'pay_or_chance'; amount: number }
  | { kind: 'collect_from_each_player'; amount: number };

export interface MegaCardDefinition {
  id: string;
  deck: 'chance' | 'community';
  title: string;
  text: string;
  effect: MegaCardEffect;
}

export interface BusTicketDefinition {
  id: string;
  deck: 'bus';
  title: string;
  subtitle: string;
  expiresOthers: boolean;
}

export const CHANCE_CARDS: readonly MegaCardDefinition[] = [
  {
    id: 'chance_01',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Ai o întâlnire importantă de afaceri în capitala Moldovei și preferi să mergi cu avionul. Du-te la Aeroportul Internațional Iași. Dacă treci pe la START, primești M200.',
    effect: { kind: 'move_to_forward', spaceIndex: 6, passStart: true },
  },
  {
    id: 'chance_02',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Primăria face evaluarea riscului seismic tuturor clădirilor din oraș. Pentru fiecare casă plătești M25, pentru fiecare hotel plătești M100, pentru fiecare zgârie-nori plătești M110 și pentru fiecare depozit plătești M25.',
    effect: { kind: 'repairs', rates: { house: 25, hotel: 100, skyscraper: 110, depot: 25 } },
  },
  {
    id: 'chance_03',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Ai câștigat etapa comunală a campionatului național de integrame. Primești M100.',
    effect: { kind: 'receive_bank', amount: 100 },
  },
  {
    id: 'chance_04',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Prima ieșire în oraș cu prietenii după o lună. Te-ai îmbrăcat frumos, te-ai parfumat și ai plecat. Pe drum, îți aduci aminte că ai uitat aragazul pornit... Mergi înapoi trei spații!',
    effect: { kind: 'move_relative', delta: -3, passStart: false },
  },
  {
    id: 'chance_05',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Retragi parțial din dividendele obținute anul trecut. Primești M50.',
    effect: { kind: 'receive_bank', amount: 50 },
  },
  {
    id: 'chance_06',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Dai petrecere acasă de ziua ta, dar poliția locală îți face o vizită și te roagă să dai muzica mai încet. Plătești M20.',
    effect: { kind: 'pay_bank', amount: 20 },
  },
  {
    id: 'chance_07',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Rețeta de sarmale postată pe contul tău de TikTok s-a viralizat în Japonia. Primești M20.',
    effect: { kind: 'receive_bank', amount: 20 },
  },
  {
    id: 'chance_08',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Mătușa bogată din Monte Carlo îți lasă o mică moștenire. Primești M100.',
    effect: { kind: 'receive_bank', amount: 100 },
  },
  {
    id: 'chance_09',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Du-te la Piața Mică, Sibiu. Dacă treci pe la START, primești M200.',
    effect: { kind: 'move_to_forward', spaceIndex: 15, passStart: true },
  },
  {
    id: 'chance_10',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Banca a fost de acord să îți finanțeze noul proiect online. Du-te la START. (Primești M200.)',
    effect: { kind: 'move_to_forward', spaceIndex: 0, passStart: true },
  },
  {
    id: 'chance_11',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Ai făcut un coniac de casă excepțional și prietenii tăi se înghesuie să îl cumpere. Primești M25.',
    effect: { kind: 'receive_bank', amount: 25 },
  },
  {
    id: 'chance_12',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Du-te la Piața Unirii, Iași. Dacă treci pe la START, primești M200.',
    effect: { kind: 'move_to_forward', spaceIndex: 30, passStart: true },
  },
  {
    id: 'chance_13',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Ai fost oprit de poliție și aveai ITP-ul expirat. Plătești M15.',
    effect: { kind: 'pay_bank', amount: 15 },
  },
  {
    id: 'chance_14',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Te pregătești de o seară memorabilă în Centrul Vechi. Du-te la Piața Universității, București.',
    effect: { kind: 'move_to_forward', spaceIndex: 51, passStart: false },
  },
  {
    id: 'chance_15',
    deck: 'chance',
    title: 'ȘANSĂ',
    text: 'Du-te la Închisoare. Du-te direct la Închisoare. Nu treci de START. Nu primești M200.',
    effect: { kind: 'go_to_jail' },
  },
  {
    id: 'chance_16',
    deck: 'chance',
    title: 'IEȘIRE GRATIS DIN ÎNCHISOARE',
    text: 'Ieșire Gratis din Închisoare. Acest cartonaș poate fi păstrat până când ai nevoie de el sau poate fi dat la schimb.',
    effect: { kind: 'get_out_of_jail_card' },
  },
] as const;

export const COMMUNITY_CARDS: readonly MegaCardDefinition[] = [
  {
    id: 'comm_01',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Primăria te obligă să cotizezi la reabilitarea termică a clădirilor pe care le deții. Plătești M40 per casă, M115 per hotel, M200 per zgârie-nori și M25 per depozit.',
    effect: { kind: 'repairs', rates: { house: 40, hotel: 115, skyscraper: 200, depot: 25 } },
  },
  {
    id: 'comm_02',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Nepotul tău are nevoie de meditații la matematică pentru a lua bacalaureatul. Plătești M150.',
    effect: { kind: 'pay_bank', amount: 150 },
  },
  {
    id: 'comm_03',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Fosta prietenă îți mai acordă o șansă nesperată, iar tu faci toate eforturile ca relația să fie din nou ca la început. Du-te la START. (Primești M200.)',
    effect: { kind: 'move_to_forward', spaceIndex: 0, passStart: true },
  },
  {
    id: 'comm_04',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Anticipezi o nouă scădere a pieței și vinzi ultimele criptomonede pe care le mai deții. Primești M50.',
    effect: { kind: 'receive_bank', amount: 50 },
  },
  {
    id: 'comm_05',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Ai câștigat locul doi la un concurs local de travesti. Primești M10.',
    effect: { kind: 'receive_bank', amount: 10 },
  },
  {
    id: 'comm_06',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Ai plătit anticipat impozitele și ai primit 10% înapoi. Primești M150.',
    effect: { kind: 'receive_bank', amount: 150 },
  },
  {
    id: 'comm_07',
    deck: 'community',
    title: 'IEȘIRE GRATIS DIN ÎNCHISOARE',
    text: 'Ieșire Gratis din Închisoare. Acest cartonaș poate fi păstrat până când ai nevoie de el sau poate fi dat la schimb.',
    effect: { kind: 'get_out_of_jail_card' },
  },
  {
    id: 'comm_08',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Cine ar fi crezut că și băncile pot greși în favoarea ta?! Primești M200.',
    effect: { kind: 'receive_bank', amount: 200 },
  },
  {
    id: 'comm_09',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'O mare societate de asigurări dă faliment și RCA-ul se scumpește. Plătești M50.',
    effect: { kind: 'pay_bank', amount: 50 },
  },
  {
    id: 'comm_10',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Prevăzător fiind, îți faci abonament la o rețea de sănătate privată. Plătești M100.',
    effect: { kind: 'pay_bank', amount: 100 },
  },
  {
    id: 'comm_11',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Ai parcat din greșeală pe unul din locurile rezervate pentru persoane cu dizabilități. Plătești M10 amendă sau ia un cartonaș Șansă.',
    effect: { kind: 'pay_or_chance', amount: 10 },
  },
  {
    id: 'comm_12',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Depozitul tău bancar a ajuns la maturitate și retragi binemeritata dobândă. Primești M100.',
    effect: { kind: 'receive_bank', amount: 100 },
  },
  {
    id: 'comm_13',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Du-te la Închisoare. Du-te direct la Închisoare. Nu treci de START. Nu primești M200.',
    effect: { kind: 'go_to_jail' },
  },
  {
    id: 'comm_14',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Prietenii tăi au uitat din nou de ziua ta de naștere și fac chetă pentru tine. Primești M10 de la fiecare jucător.',
    effect: { kind: 'collect_from_each_player', amount: 10 },
  },
  {
    id: 'comm_15',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Credeai că ești încă tânăr și ai mers la schi în Poiana Brașov, dar ți-ai rupt piciorul la prima coborâre. Plătești M50.',
    effect: { kind: 'pay_bank', amount: 50 },
  },
  {
    id: 'comm_16',
    deck: 'community',
    title: 'CUFĂRUL COMUNITĂȚII',
    text: 'Du-te înapoi la Bulevardul Dacia, Oradea.',
    effect: { kind: 'move_to_backward', spaceIndex: 1, passStart: false },
  },
] as const;

export const BUS_TICKET_CARDS: readonly BusTicketDefinition[] = Array.from(
  { length: 16 },
  (_, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const isSpecial = idx < 3;
    return {
      id: `bus_${num}`,
      deck: 'bus' as const,
      title: isSpecial
        ? 'TOATE BILETELE DE AUTOBUZ, MAI PUȚIN ACESTA, EXPIRĂ.'
        : 'BILET DE AUTOBUZ',
      subtitle: isSpecial
        ? 'BILET DE AUTOBUZ — Du-te la orice spațiu din această latură a tablei (inclusiv colțuri.)'
        : 'Du-te la orice spațiu din această latură a tablei (inclusiv colțuri.)',
      expiresOthers: isSpecial,
    };
  },
);

export const CARD_BY_ID: ReadonlyMap<string, MegaCardDefinition> = new Map(
  [...CHANCE_CARDS, ...COMMUNITY_CARDS].map((card) => [card.id, card]),
);

export const BUS_TICKET_BY_ID: ReadonlyMap<string, BusTicketDefinition> = new Map(
  BUS_TICKET_CARDS.map((card) => [card.id, card]),
);

export function shuffleDeck(ids: readonly string[], rng: () => number = Math.random): string[] {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createShuffledChanceDeck(rng: () => number = Math.random): string[] {
  return shuffleDeck(
    CHANCE_CARDS.map((c) => c.id),
    rng,
  );
}

export function createShuffledCommunityDeck(rng: () => number = Math.random): string[] {
  return shuffleDeck(
    COMMUNITY_CARDS.map((c) => c.id),
    rng,
  );
}

export function createShuffledBusDeck(rng: () => number = Math.random): string[] {
  return shuffleDeck(
    BUS_TICKET_CARDS.map((c) => c.id),
    rng,
  );
}

export function drawCardFromDeck(
  deckIds: readonly string[],
  fallbackDeck: 'chance' | 'community',
): { card: MegaCardDefinition; nextDeck: string[] } {
  const pool = fallbackDeck === 'chance' ? CHANCE_CARDS : COMMUNITY_CARDS;
  const normalized = deckIds.length > 0 ? [...deckIds] : pool.map((c) => c.id);
  const topId = normalized.shift()!;
  const resolved = CARD_BY_ID.get(topId) ?? pool[0];

  // Get Out of Jail Free cards leave the deck until used or returned by bankruptcy to Bank
  if (resolved.effect.kind !== 'get_out_of_jail_card') {
    normalized.push(resolved.id);
  }
  return { card: resolved, nextDeck: normalized };
}

export function drawBusTicketCard(
  deckIds: readonly string[],
): { ticket: BusTicketDefinition; nextDeck: string[] } | null {
  if (deckIds.length === 0) return null;
  const nextDeck = [...deckIds];
  const topId = nextDeck.shift()!;
  const ticket = BUS_TICKET_BY_ID.get(topId) ?? BUS_TICKET_CARDS[3];
  // Bus tickets are permanently consumed and do NOT return to the deck
  return { ticket, nextDeck };
}

export function calculateRepairsBreakdown(
  playerId: string,
  properties: readonly PropertyStateRecord[],
  rates: RepairRates,
): RepairsBreakdown {
  let houses = 0;
  let hotels = 0;
  let skyscrapers = 0;
  let depots = 0;

  for (const prop of properties) {
    if (prop.owner_player_id !== playerId) continue;
    const space = PROPERTY_BY_KEY.get(prop.property_key);
    if (!space) continue;

    if (space.kind === 'street') {
      if (prop.houses >= 1 && prop.houses <= 4) houses += prop.houses;
      else if (prop.houses === 5) hotels += 1;
      else if (prop.houses >= 6) skyscrapers += 1;
    } else if (space.kind === 'airport' && prop.has_depot) {
      depots += 1;
    }
  }

  const total =
    houses * rates.house +
    hotels * rates.hotel +
    skyscrapers * rates.skyscraper +
    depots * rates.depot;

  return {
    houses,
    hotels,
    skyscrapers,
    depots,
    houseRate: rates.house,
    hotelRate: rates.hotel,
    skyscraperRate: rates.skyscraper,
    depotRate: rates.depot,
    total,
  };
}

export function formatRepairsSummary(b: RepairsBreakdown): string {
  const parts: string[] = [];
  if (b.houses > 0) parts.push(`${b.houses} ${b.houses === 1 ? 'casă' : 'case'} × M${b.houseRate}`);
  if (b.hotels > 0) parts.push(`${b.hotels} ${b.hotels === 1 ? 'hotel' : 'hoteluri'} × M${b.hotelRate}`);
  if (b.skyscrapers > 0) parts.push(`${b.skyscrapers} zgârie-nori × M${b.skyscraperRate}`);
  if (b.depots > 0) parts.push(`${b.depots} ${b.depots === 1 ? 'depozit' : 'depozite'} × M${b.depotRate}`);
  if (parts.length === 0) return 'Nicio clădire de taxat = M0';
  return `${parts.join(' + ')} = M${b.total}`;
}

/**
 * Valid destinations for a Bus Ticket: any space ahead on the current side,
 * including the end corner of that side.
 * - Side 0 (0..12) -> [pos+1 .. 13]
 * - Side 1 (13..25) -> [pos+1 .. 26]
 * - Side 2 (26..38) -> [pos+1 .. 39]
 * - Side 3 (39..51) -> [pos+1 .. 51, 0]
 */
export function getBusTicketValidSpaces(currentPos: number): number[] {
  const pos = ((currentPos % 52) + 52) % 52;
  const result: number[] = [];

  if (pos >= 0 && pos <= 12) {
    for (let i = pos + 1; i <= 13; i++) result.push(i);
    return result;
  }
  if (pos >= 13 && pos <= 25) {
    for (let i = pos + 1; i <= 26; i++) result.push(i);
    return result;
  }
  if (pos >= 26 && pos <= 38) {
    for (let i = pos + 1; i <= 39; i++) result.push(i);
    return result;
  }
  for (let i = pos + 1; i <= 51; i++) result.push(i);
  result.push(0);
  return result;
}
