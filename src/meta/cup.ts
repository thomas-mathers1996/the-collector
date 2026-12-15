import { CARDS, CARD_BY_ID } from '../content/cards';
import { RULES, nextUint32 } from '../engine';
import { addCards, collectionOf, ownedCount, type Collection } from './collection';
import { copyLimit, validatePlayerDeck, isSaveBlocking } from './deck';
import { openPack, type PackCard } from './packs';
import { startingProfile } from './profile';
import type { MatchOutcome } from './matches';

export const CUP = { bring: 3, opening: 5, rivals: ['max', 'oliver', 'luna'], prizes: [1, 1, 2, 3] } as const;
export interface Cup {
  binder: Collection;
  rng: number;
  completed: number;
  run: Run | null;
}
interface Run {
  brought: string[];
  deck: string[];
  opened: PackCard[][];
  pending: number;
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
  if (
    c.run ||
    cards.length > CUP.bring ||
    new Set(cards).size !== cards.length ||
    cards.some((id) => !CARD_BY_ID.has(id) || !ownedCount(c.binder, id))
  )
    throw new Error('Invalid entry');
  const [seed, rng] = nextUint32(c.rng);
  return { ...c, rng, run: { seed, brought: [...cards], opened: [], pending: CUP.opening, deck: [], results: [] } };
}
export function prizePool(c: Cup) {
  return collectionOf(
    active(c)
      .opened.flat()
      .map((x) => x.cardId),
  );
}
export function cupProfile(c: Cup) {
  const run = active(c);
  return {
    ...startingProfile(c.rng),
    collection: addCards(prizePool(c), run.brought),
    activeDeck: run.deck,
    unopenedPacks: run.pending,
  };
}
export function openCupPack(c: Cup): Cup {
  const run = active(c);
  const pack = openPack(cupProfile(c));
  if (!pack.ok) throw new Error('No pending pack');
  const capacity = CARDS.reduce(
    (sum, card) => sum + Math.min(copyLimit(card), ownedCount(pack.profile.collection, card.id)),
    0,
  );
  return {
    ...c,
    rng: pack.profile.packRng,
    run: {
      ...run,
      opened: [...run.opened, pack.cards],
      pending: Math.max(pack.profile.unopenedPacks, capacity < RULES.minDeckSize ? 1 : 0),
    },
  };
}
export function editCupDeck(c: Cup, deck: string[]): Cup {
  const run = active(c);
  if (
    run.pending ||
    run.results.length >= CUP.rivals.length ||
    validatePlayerDeck(deck, cupProfile(c).collection, CARDS).some(isSaveBlocking)
  )
    throw new Error('Invalid cup deck');
  return { ...c, run: { ...run, deck: [...deck] } };
}
export function cupReady(c: Cup) {
  const run = active(c);
  return (
    !run.pending &&
    run.results.length < CUP.rivals.length &&
    !validatePlayerDeck(run.deck, cupProfile(c).collection, CARDS).length
  );
}
export function finishRound(c: Cup, seed: number, result: MatchOutcome): Cup {
  const run = active(c);
  if (run.seed !== seed || !cupReady(c)) throw new Error('Round already settled or unavailable');
  const results = [...run.results, result];
  const [next, rng] = nextUint32(c.rng);
  return { ...c, rng, run: { ...run, seed: next, results, pending: results.length < CUP.rivals.length ? 1 : 0 } };
}
export function prizeCount(c: Cup) {
  return CUP.prizes[active(c).results.filter((x) => x === 'win').length] ?? 1;
}
export function claimCup(c: Cup, picks: string[]): Cup {
  const run = active(c);
  const pool = prizePool(c);
  if (
    run.results.length !== CUP.rivals.length ||
    picks.length !== prizeCount(c) ||
    Object.entries(collectionOf(picks)).some(([id, n]) => !CARD_BY_ID.has(id) || n > ownedCount(pool, id))
  )
    throw new Error('Invalid prizes');
  return { ...c, binder: addCards(c.binder, picks), completed: c.completed + 1, run: null };
}

// Refuse corrupt data instead of replacing a binder with a fresh save.
export function readCup(text: string): Cup {
  const c = JSON.parse(text) as Cup;
  const uint = (n: number) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;
  if (
    !uint(c.rng) ||
    !uint(c.completed) ||
    Array.isArray(c.binder) ||
    typeof c.binder !== 'object' ||
    Object.entries(c.binder).some(([id, n]) => !CARD_BY_ID.has(id) || !uint(n) || !n)
  )
    throw new Error('Invalid binder');
  const r = c.run;
  if (r !== null) {
    if (
      !Array.isArray(r.brought) ||
      !Array.isArray(r.deck) ||
      !Array.isArray(r.results) ||
      !Array.isArray(r.opened) ||
      !uint(r.seed) ||
      !uint(r.pending) ||
      r.pending > CUP.opening ||
      r.results.length > CUP.rivals.length ||
      r.results.some((v) => !['win', 'loss', 'draw'].includes(v)) ||
      r.opened.some(
        (pack) => !Array.isArray(pack) || pack.length !== 5 || pack.some((card) => !CARD_BY_ID.has(card.cardId)),
      ) ||
      r.opened.length + r.pending < CUP.opening + Math.min(r.results.length, 2) ||
      validatePlayerDeck(r.deck, cupProfile(c).collection, CARDS).some(isSaveBlocking)
    )
      throw new Error('Invalid tournament');
    enterCup({ ...c, run: null }, r.brought);
  }
  return c;
}
