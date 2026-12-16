import { CARDS, CARD_BY_ID } from '../content/cards';
import { RAMP_DECK } from '../content/decks';
import { MAX, OLIVER, LUNA, VIOLET } from '../content/rivals';
import { nextFloat, nextInt, nextUint32 } from '../engine';
import { addCards, collectionOf, ownedCount, type Collection } from './collection';
import { ECONOMY } from './economy';
import type { MatchOutcome } from './matches';

export const CUP = {
  bring: 3, opening: 5, between: 2,
  basics: ['quick_jab', 'quick_jab', 'guard_up', 'guard_up'],
  rivals: [MAX, OLIVER, { ...MAX, deck: { ...RAMP_DECK, name: 'Ramp' } }, LUNA, VIOLET],
  prizes: [1, 1, 2, 3, 3, 3],
} as const;
const catalog = CARDS.filter(card => !CUP.basics.some(id => id === card.id));

export interface Cup {
  binder: Collection;
  rng: number;
  completed: number;
  run: Run | null;
}
interface Run {
  brought: string[];
  picks: string[];
  results: MatchOutcome[];
  seed: number;
}
export function newCup(binder: Collection, seed: number): Cup {
  return { binder, rng: seed, completed: 0, run: null };
}
function active(c: Cup) {
  if (!c.run) throw new Error('No active cup');
  return c.run;
}
export function enterCup(c: Cup, cards: string[]): Cup {
  if (c.run || cards.length !== CUP.bring || new Set(cards).size !== cards.length ||
    cards.some(id => !CARD_BY_ID.has(id) || !ownedCount(c.binder, id))) throw new Error('Invalid entry');
  const [seed, rng] = nextUint32(c.rng);
  return { ...c, rng, run: { seed, brought: [...cards], picks: [], results: [] } };
}
export function cupDeck(c: Cup) {
  const run = active(c);
  return [...CUP.basics, ...run.brought, ...run.picks];
}
export function prizePool(c: Cup) {
  return collectionOf(active(c).picks);
}
export function pendingPicks(c: Cup) {
  const r = active(c);
  return CUP.opening + CUP.between * Math.min(r.results.length, CUP.rivals.length - 1) - r.picks.length;
}

// A pack is a preview of the saved RNG. Only committing a pick advances it.
// Use shop rarity odds but draw without replacement within each offer.
export function cupPack(c: Cup) {
  if (pendingPicks(c) <= 0) throw new Error('No pending pack');
  const [roll, afterRoll] = nextFloat(c.rng);
  let rng = afterRoll;
  const cards: string[] = [];
  const slots = ['common', 'common', 'common', 'uncommon', roll < ECONOMY.rareChance ? 'rare' : 'uncommon'];
  for (const rarity of slots) {
    const pool = catalog.filter(card => card.rarity === rarity && !cards.includes(card.id));
    const [index, next] = nextInt(rng, pool.length);
    const card = pool[index];
    if (!card) throw new Error('Empty Cup slot');
    cards.push(card.id);
    rng = next;
  }
  return { cards, rng };
}
export function pickCupCard(c: Cup, id: string): Cup {
  const run = active(c);
  const { cards, rng } = cupPack(c);
  if (!cards.includes(id)) throw new Error('Choose a card from the current pack');
  return { ...c, rng, run: { ...run, picks: [...run.picks, id] } };
}
export function cupReady(c: Cup) {
  return pendingPicks(c) === 0 && active(c).results.length < CUP.rivals.length;
}
export function finishRound(c: Cup, seed: number, result: MatchOutcome): Cup {
  const run = active(c);
  if (run.seed !== seed || !cupReady(c)) throw new Error('Round already settled or unavailable');
  const [next, rng] = nextUint32(c.rng);
  return { ...c, rng, run: { ...run, seed: next, results: [...run.results, result] } };
}
export function prizeCount(c: Cup) {
  return CUP.prizes[active(c).results.filter((x) => x === 'win').length] ?? 1;
}
export function claimCup(c: Cup, picks: string[]): Cup {
  const pool = prizePool(c);
  if (active(c).results.length !== CUP.rivals.length || picks.length !== prizeCount(c) ||
    Object.entries(collectionOf(picks)).some(([id, n]) => !CARD_BY_ID.has(id) || n > ownedCount(pool, id)))
    throw new Error('Invalid prizes');
  return { ...c, binder: addCards(c.binder, picks), completed: c.completed + 1, run: null };
}

export function readCup(text: string): Cup {
  const c = JSON.parse(text) as Cup;
  const uint = (n: number) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;
  if (!uint(c.rng) || !uint(c.completed) || Array.isArray(c.binder) || typeof c.binder !== 'object' ||
    Object.entries(c.binder).some(([id, n]) => !CARD_BY_ID.has(id) || !uint(n) || !n))
    throw new Error('Invalid binder');
  const r = c.run;
  if (r !== null) {
    if (!Array.isArray(r.brought) || !Array.isArray(r.results) || !Array.isArray(r.picks) ||
      !uint(r.seed) || r.results.length > CUP.rivals.length ||
      r.results.some(v => !['win','loss','draw'].includes(v)) ||
      r.picks.some(id => !catalog.some(card => card.id === id)) ||
      pendingPicks(c) < 0 || pendingPicks(c) > (r.results.length === 0 ? CUP.opening :
        r.results.length === CUP.rivals.length ? 0 : CUP.between))
      throw new Error('Invalid tournament');
    enterCup({ ...c, run: null }, r.brought);
  }
  return c;
}

// Copy the previous prototype's binder once. Its editable runs remain in the old storage slot.
export function importCupBinder(text: string): Cup {
  const old = JSON.parse(text) as Cup;
  return readCup(JSON.stringify({ binder: old.binder, rng: old.rng, completed: old.completed, run: null }));
}
