export type MegaCardEffect =
  | { kind: 'collect'; amount: number }
  | { kind: 'pay'; amount: number }
  | { kind: 'move_to'; spaceIndex: number; awardStart: boolean }
  | { kind: 'go_to_jail' }
  | { kind: 'jail_free_card' };

export interface MegaCardDefinition {
  id: string;
  deck: 'chance' | 'community';
  title: string;
  text: string;
  effect: MegaCardEffect;
}

export const CHANCE_CARDS: readonly MegaCardDefinition[] = [
  {
    id: 'chance_01',
    deck: 'chance',
    title: 'Avansează la START',
    text: 'Avansează direct la spațiul START și încasează M200.',
    effect: { kind: 'move_to', spaceIndex: 0, awardStart: true },
  },
  {
    id: 'chance_02',
    deck: 'chance',
    title: 'Dividend bancar',
    text: 'Banca îți plătește un dividend de M100.',
    effect: { kind: 'collect', amount: 100 },
  },
  {
    id: 'chance_03',
    deck: 'chance',
    title: 'Amenda de circulație',
    text: 'Ai depășit viteza legală. Plătește M50.',
    effect: { kind: 'pay', amount: 50 },
  },
  {
    id: 'chance_04',
    deck: 'chance',
    title: 'Zbor spre București',
    text: 'Mergi la Aeroportul Internațional Henri Coandă București (primești M200 dacă treci prin START).',
    effect: { kind: 'move_to', spaceIndex: 45, awardStart: true },
  },
  {
    id: 'chance_05',
    deck: 'chance',
    title: 'Piața Universității',
    text: 'Mergi direct la Piața Universității (București).',
    effect: { kind: 'move_to', spaceIndex: 51, awardStart: true },
  },
  {
    id: 'chance_06',
    deck: 'chance',
    title: 'Ieșire gratis din Închisoare',
    text: 'Păstrează acest cartonaș până când ai nevoie să ieși gratuit din Închisoare.',
    effect: { kind: 'jail_free_card' },
  },
  {
    id: 'chance_07',
    deck: 'chance',
    title: 'Du-te la Închisoare',
    text: 'Mergi direct la Închisoare. Nu treci prin START și nu primești M200.',
    effect: { kind: 'go_to_jail' },
  },
  {
    id: 'chance_08',
    deck: 'chance',
    title: 'Taxă de drum',
    text: 'Plătește o taxă de infrastructură de M100.',
    effect: { kind: 'pay', amount: 100 },
  },
  {
    id: 'chance_09',
    deck: 'chance',
    title: 'Rambursare proiect',
    text: 'Ai finalizat un proiect imobiliar cu profit. Încasează M150.',
    effect: { kind: 'collect', amount: 150 },
  },
] as const;

export const COMMUNITY_CARDS: readonly MegaCardDefinition[] = [
  {
    id: 'community_01',
    deck: 'community',
    title: 'Eroare bancară în favoarea ta',
    text: 'Banca a greșit calculul în favoarea ta. Încasează M200.',
    effect: { kind: 'collect', amount: 200 },
  },
  {
    id: 'community_02',
    deck: 'community',
    title: 'Consultanță medicală',
    text: 'Plătește M50 pentru consultație.',
    effect: { kind: 'pay', amount: 50 },
  },
  {
    id: 'community_03',
    deck: 'community',
    title: 'Bonus de fidelitate',
    text: 'Încasează M100 din fondul comunității.',
    effect: { kind: 'collect', amount: 100 },
  },
  {
    id: 'community_04',
    deck: 'community',
    title: 'Taxe școlare',
    text: 'Plătește M150 către Bancă.',
    effect: { kind: 'pay', amount: 150 },
  },
  {
    id: 'community_05',
    deck: 'community',
    title: 'Ieșire gratis din Închisoare',
    text: 'Păstrează acest cartonaș pentru a ieși gratuit din Închisoare.',
    effect: { kind: 'jail_free_card' },
  },
  {
    id: 'community_06',
    deck: 'community',
    title: 'Premiu de design urban',
    text: 'Ai câștigat locul II la concursul orașului. Încasează M50.',
    effect: { kind: 'collect', amount: 50 },
  },
  {
    id: 'community_07',
    deck: 'community',
    title: 'Avansează la START',
    text: 'Mergi la spațiul START și încasează M200.',
    effect: { kind: 'move_to', spaceIndex: 0, awardStart: true },
  },
  {
    id: 'community_08',
    deck: 'community',
    title: 'Du-te la Închisoare',
    text: 'Mergi direct la Închisoare fără să încasezi M200.',
    effect: { kind: 'go_to_jail' },
  },
  {
    id: 'community_09',
    deck: 'community',
    title: 'Contribuție locală',
    text: 'Plătește M100 pentru renovarea parcului central.',
    effect: { kind: 'pay', amount: 100 },
  },
] as const;

export const CARD_BY_ID: ReadonlyMap<string, MegaCardDefinition> = new Map(
  [...CHANCE_CARDS, ...COMMUNITY_CARDS].map((card) => [card.id, card]),
);

export function drawCardFromDeck(
  deckIds: readonly string[],
  fallbackDeck: 'chance' | 'community',
): { card: MegaCardDefinition; nextDeck: string[] } {
  const pool = fallbackDeck === 'chance' ? CHANCE_CARDS : COMMUNITY_CARDS;
  const normalized = deckIds.length > 0 ? [...deckIds] : pool.map((c) => c.id);
  const topId = normalized.shift()!;
  const resolved = CARD_BY_ID.get(topId) ?? pool[0];
  normalized.push(resolved.id);
  return { card: resolved, nextDeck: normalized };
}
