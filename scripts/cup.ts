/** npx tsx scripts/cup.ts 1000. Fixed three-card entry, shuffle the pool before filling a legal deck, prefer new prizes. */
import { playMatch, profileAgent } from '../src/ai';
import { CARDS } from '../src/content/cards';
import { MAX, RIVALS } from '../src/content/rivals';
import { shuffle } from '../src/engine';
import {
  CUP,
  addToDeck,
  claimCup,
  cupProfile,
  editCupDeck,
  enterCup,
  finishRound,
  newCup,
  openCupPack,
  prizeCount,
  prizePool,
  startingProfile,
  totalCopies,
} from '../src/meta';

const runs = Number(process.argv[2] ?? 1000);
let cup = newCup(startingProfile().collection, 123);
let wins = 0,
  extra = 0,
  newPrizes = 0,
  complete = 0,
  unique = 0,
  options = 0;
for (let i = 1; i <= runs; i++) {
  cup = enterCup(cup, ['quick_jab', 'guard_up', 'venom_needle']);
  for (const id of CUP.rivals) {
    while (cup.run?.pending) cup = openCupPack(cup);
    const run = cup.run;
    const rival = RIVALS.find((r) => r.id === id);
    if (!run || !rival) throw new Error('Missing round');
    const { collection } = cupProfile(cup);
    let deck: string[] = [];
    const pool = run.opened.flat().map((c) => c.cardId);
    if (run.results.length === 0) {
      unique += new Set(pool).size;
      extra += run.opened.length - CUP.opening;
    } else if (run.opened.at(-1)?.some((card) => !pool.slice(0, -5).includes(card.cardId))) options++;
    for (const card of [...run.brought, ...shuffle(pool, run.seed)[0]]) {
      const edit = addToDeck(deck, card, collection, CARDS);
      if (edit.ok) deck = edit.deck;
    }
    cup = editCupDeck(cup, deck);
    const { state } = playMatch(
      {
        seed: run.seed,
        cards: CARDS,
        players: { p1: { name: 'Test', deck }, p2: { name: id, deck: rival.deck.cards } },
      },
      { p1: profileAgent(MAX.ai), p2: profileAgent(rival.ai) },
      i,
    );
    const won = state.result?.kind === 'victory' && state.result.winner === 'p1';
    if (won) wins++;
    cup = finishRound(cup, run.seed, won ? 'win' : 'loss');
  }
  const pool = prizePool(cup);
  const picks = Object.keys(pool)
    .sort((a, b) => (cup.binder[a] ?? 0) - (cup.binder[b] ?? 0))
    .slice(0, prizeCount(cup));
  newPrizes += picks.filter((id) => !cup.binder[id]).length;
  cup = claimCup(cup, picks);
  if (!complete && Object.keys(cup.binder).length === CARDS.length) complete = i;
}
console.log({
  runs,
  wins,
  extra,
  meanDistinct: unique / runs,
  bonusPacksWithNewType: options,
  newPrizes,
  firstCompleteCup: complete,
  totalPrizes: totalCopies(cup.binder) - 15,
});
