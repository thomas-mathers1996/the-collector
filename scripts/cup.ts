/** npx tsx scripts/cup.ts 1000. Uniform picks, fixed starter trio, prioritise missing prizes. */
import { playMatch, profileAgent } from '../src/ai';
import { CARDS } from '../src/content/cards';
import { MAX } from '../src/content/rivals';
import { nextInt } from '../src/engine';
import {
  CUP, claimCup, cupDeck, cupPack, enterCup, finishRound, newCup, pendingPicks, pickCupCard,
  prizeCount, startingProfile,
} from '../src/meta';

const runs = Number(process.argv[2] ?? 1000);
let cup = newCup(startingProfile().collection, 1);
let rng = 123;
const wins = CUP.rivals.map(() => 0);
let turns = 0, draws = 0, firstWins = 0, complete = 0;
for (let i = 1; i <= runs; i++) {
  cup = enterCup(cup, ['heavy_swing', 'deep_breath', 'venom_needle']);
  for (const [round, rival] of CUP.rivals.entries()) {
    while (pendingPicks(cup)) {
      const { cards } = cupPack(cup);
      const [slot, next] = nextInt(rng, cards.length);
      rng = next;
      cup = pickCupCard(cup, cards[slot] ?? '');
    }
    const run = cup.run;
    const deck = cupDeck(cup);
    if (!run || deck.length !== 12 + 2 * round) throw new Error('Unexpected round');
    const { state, actions } = playMatch(
      {
        seed: run.seed, cards: CARDS,
        players: { p1: { name: 'Test', deck }, p2: { name: rival.name, deck: rival.deck.cards } },
      },
      { p1: profileAgent(MAX.ai), p2: profileAgent(rival.ai) }, i,
    );
    turns += state.turn;
    const winner = state.result?.kind === 'victory' ? state.result.winner : null;
    if (!winner) draws++;
    if (winner === actions[0]?.player) firstWins++;
    if (winner === 'p1') wins[round] = (wins[round] ?? 0) + 1;
    cup = finishRound(cup, run.seed, !winner ? 'draw' : winner === 'p1' ? 'win' : 'loss');
  }
  const pool = cup.run?.picks ?? [];
  const options = [...new Set(pool)].sort((a, b) => (cup.binder[a] ?? 0) - (cup.binder[b] ?? 0));
  const copies = pool.filter((id, i) => pool.indexOf(id) !== i);
  cup = claimCup(cup, [...options, ...copies].slice(0, prizeCount(cup)));
  if (!complete && Object.keys(cup.binder).length === CARDS.length) complete = i;
}
const games = runs * CUP.rivals.length;
console.log({runs, wins, draws, meanTurns: turns / games, firstWins, firstCompleteCup: complete});
