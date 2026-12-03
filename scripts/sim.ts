/**
 * Headless AI-vs-AI simulation for balance numbers (CLAUDE.md, Phase 1).
 *
 *   npm run sim
 *   npm run sim -- --games 500 --seed 7 --decks starter,max,dev_fortress --noise off
 *
 * Every pair of decks (including mirrors) plays `--games` matches with Max's
 * AI on both sides. The first player is picked at random from each match seed.
 *
 *   npm run sim -- --rivals [--player-decks starter,dev_poison]
 *
 * Rival ladder: each rival plays its own deck with its own AI profile against
 * a stand-in for the player (each player deck, played by Max's AI), to check
 * that difficulty rises in GDD §6 order.
 */
import { parseArgs } from 'node:util';
import { playMatch, profileAgent } from '../src/ai';
import { CARDS } from '../src/content/cards';
import { DECKS, type DeckDefinition } from '../src/content/decks';
import { MAX_AI, RIVALS, type AiProfile } from '../src/content/rivals';
import { RULES, opponentOf, validateDeck, type BattleState, type PlayerId, type Rules } from '../src/engine';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '200' },
    seed: { type: 'string', default: '1' },
    decks: { type: 'string' },
    noise: { type: 'string', default: 'on' },
    rules: { type: 'string' },
    rivals: { type: 'boolean', default: false },
    'player-decks': { type: 'string', default: 'starter' },
    help: { type: 'boolean', default: false },
  },
});

if (values.help) {
  console.log('Usage: npm run sim -- [--games N] [--seed S] [--decks id,id,...] [--noise on|off] [--rules key=value,...] [--rivals [--player-decks id,...]]');
  console.log(`Rule keys: ${Object.keys(RULES).join(', ')}`);
  console.log(`Deck ids: ${DECKS.map((d) => d.id).join(', ')}`);
  process.exit(0);
}

const games = Number(values.games);
const baseSeed = Number(values.seed);
if (!Number.isInteger(games) || games <= 0 || !Number.isInteger(baseSeed)) {
  console.error('--games must be a positive integer and --seed an integer.');
  process.exit(1);
}

function pickDecks(list: string | undefined): DeckDefinition[] {
  if (list === undefined) return [...DECKS];
  return list.split(',').map((id) => {
    const deck = DECKS.find((d) => d.id === id.trim());
    if (deck === undefined) {
      console.error(`Unknown deck "${id}". Known decks: ${DECKS.map((d) => d.id).join(', ')}`);
      process.exit(1);
    }
    return deck;
  });
}

function parseRules(list: string | undefined): Partial<Rules> {
  const rules: Partial<Record<keyof Rules, number>> = {};
  if (list === undefined) return rules;
  for (const pair of list.split(',')) {
    const [key, raw] = pair.split('=').map((s) => s.trim());
    const value = Number(raw);
    if (key === undefined || !(key in RULES) || !Number.isInteger(value) || value < 0) {
      console.error(`Bad rule "${pair}". Use key=value with a whole number. Rule keys: ${Object.keys(RULES).join(', ')}`);
      process.exit(1);
    }
    rules[key as keyof Rules] = value;
  }
  return rules;
}

const ruleOverrides = parseRules(values.rules);
const rules: Rules = { ...RULES, ...ruleOverrides };
const decks = pickDecks(values.decks);
for (const deck of decks) {
  const problems = validateDeck(deck.cards, CARDS, rules);
  if (problems.length > 0) throw new Error(`${deck.name} is not a legal deck: ${JSON.stringify(problems)}`);
}
const profile: AiProfile = values.noise === 'off' ? { ...MAX_AI, randomness: 0 } : MAX_AI;

if (values.rivals) {
  runRivalLadder(pickDecks(values['player-decks']));
  process.exit(0);
}

/** Each rival, with its own deck and profile, against the player stand-in on each player deck. */
function runRivalLadder(playerDecks: DeckDefinition[]): void {
  const player = profileAgent(profile);
  const started = performance.now();
  let total = 0;
  console.log('The Collector: rival ladder');
  console.log(`Player stand-in: ${profile.id} AI (noise ${profile.randomness}). ${games} games per rival and player deck, seed ${baseSeed}\n`);
  if (Object.keys(ruleOverrides).length > 0) console.log(`Rule overrides: ${Object.entries(ruleOverrides).map(([k, v]) => `${k}=${String(v)}`).join(', ')}\n`);
  const width = Math.max(...playerDecks.map((d) => d.name.length), 11);
  console.log(`${'Rival'.padEnd(10)} ${'Player deck'.padEnd(width)}   Rival wins   Avg turns   Draws   ms per game`);
  for (const [r, rival] of RIVALS.entries()) {
    const agent = profileAgent(rival.ai);
    for (const [d, deck] of playerDecks.entries()) {
      let wins = 0;
      let decided = 0;
      let draws = 0;
      let turns = 0;
      const t0 = performance.now();
      for (let g = 0; g < games; g++) {
        const seed = baseSeed * 1_000_003 + (r * 31 + d) * 100_000 + g;
        const { state } = playMatch(
          { seed, cards: CARDS, rules: ruleOverrides, players: { p1: { name: deck.name, deck: deck.cards }, p2: { name: rival.name, deck: rival.deck.cards } } },
          { p1: player, p2: agent },
          seed ^ 0x2545f491,
        );
        turns += state.turn;
        if (state.result === null || state.result.kind === 'draw') {
          draws++;
          continue;
        }
        decided++;
        if (state.result.winner === 'p2') wins++;
      }
      total += games;
      const ms = (performance.now() - t0) / games;
      const pctText = decided === 0 ? '   -  ' : `${((100 * wins) / decided).toFixed(1).padStart(5)}%`;
      console.log(`${rival.name.padEnd(10)} ${deck.name.padEnd(width)}   ${pctText.padStart(10)}   ${(turns / games).toFixed(1).padStart(9)}   ${String(draws).padStart(5)}   ${ms.toFixed(1).padStart(11)}`);
    }
  }
  console.log(`\n${total} games in ${((performance.now() - started) / 1000).toFixed(1)} s.`);
}

interface Tally {
  games: number;
  leftWins: number;
  rightWins: number;
  draws: number;
  firstPlayerWins: number;
  decided: number;
  turns: number;
}

function firstPlayerOf(state: BattleState): PlayerId {
  // Turns alternate, so the first player is whoever is active on odd turns.
  return state.turn % 2 === 1 ? state.activePlayer : opponentOf(state.activePlayer);
}

const agent = profileAgent(profile);
const rows: { label: string; tally: Tally }[] = [];
const deckTotals = new Map<string, { wins: number; games: number }>();
const started = performance.now();

for (let i = 0; i < decks.length; i++) {
  for (let j = i; j < decks.length; j++) {
    const left = decks[i];
    const right = decks[j];
    if (left === undefined || right === undefined) continue;
    const tally: Tally = { games: 0, leftWins: 0, rightWins: 0, draws: 0, firstPlayerWins: 0, decided: 0, turns: 0 };

    for (let g = 0; g < games; g++) {
      const seed = baseSeed * 1_000_003 + (i * 31 + j) * 100_000 + g;
      const { state } = playMatch(
        { seed, cards: CARDS, rules: ruleOverrides, players: { p1: { name: left.name, deck: left.cards }, p2: { name: right.name, deck: right.cards } } },
        { p1: agent, p2: agent },
        seed ^ 0x2545f491,
      );
      tally.games++;
      tally.turns += state.turn;
      const result = state.result;
      if (result === null || result.kind === 'draw') {
        tally.draws++;
        continue;
      }
      tally.decided++;
      if (result.winner === 'p1') tally.leftWins++;
      else tally.rightWins++;
      if (result.winner === firstPlayerOf(state)) tally.firstPlayerWins++;
    }

    rows.push({ label: `${left.name} vs ${right.name}`, tally });
    if (left !== right) {
      for (const [deck, wins] of [
        [left, tally.leftWins],
        [right, tally.rightWins],
      ] as const) {
        const total = deckTotals.get(deck.name) ?? { wins: 0, games: 0 };
        total.wins += wins;
        total.games += tally.games;
        deckTotals.set(deck.name, total);
      }
    }
  }
}

const elapsed = (performance.now() - started) / 1000;
const pct = (n: number, d: number): string => (d === 0 ? '   -  ' : `${((100 * n) / d).toFixed(1).padStart(5)}%`);
const totalGames = rows.reduce((n, r) => n + r.tally.games, 0);
const totalDecided = rows.reduce((n, r) => n + r.tally.decided, 0);
const totalFirst = rows.reduce((n, r) => n + r.tally.firstPlayerWins, 0);
const totalDraws = rows.reduce((n, r) => n + r.tally.draws, 0);
const totalTurns = rows.reduce((n, r) => n + r.tally.turns, 0);

console.log('The Collector: AI vs AI simulation');
console.log(`AI: ${profile.id} (noise ${profile.randomness}), ${games} games per pairing, seed ${baseSeed}\n`);
if (Object.keys(ruleOverrides).length > 0) console.log(`Rule overrides: ${Object.entries(ruleOverrides).map(([k, v]) => `${k}=${String(v)}`).join(', ')}\n`);
const width = Math.max(...rows.map((r) => r.label.length), 7);
console.log(`${'Matchup'.padEnd(width)}   Left wins   First player wins   Avg turns   Draws`);
for (const { label, tally } of rows) {
  console.log(
    `${label.padEnd(width)}   ${pct(tally.leftWins, tally.decided).padStart(9)}   ${pct(tally.firstPlayerWins, tally.decided).padStart(17)}   ${(tally.turns / tally.games).toFixed(1).padStart(9)}   ${String(tally.draws).padStart(5)}`,
  );
}

if (deckTotals.size > 0) {
  console.log('\nWin rate against the other decks (mirrors excluded):');
  for (const [name, { wins, games: played }] of [...deckTotals].sort((a, b) => b[1].wins / b[1].games - a[1].wins / a[1].games)) {
    console.log(`  ${name.padEnd(width)} ${pct(wins, played)}`);
  }
}

console.log(`\nFirst player won ${pct(totalFirst, totalDecided).trim()} of ${totalDecided} decided games.`);
console.log(`Average match length: ${(totalTurns / totalGames).toFixed(1)} turns (both players). Draws: ${totalDraws}.`);
console.log(`${totalGames} games in ${elapsed.toFixed(1)} s (${((elapsed * 1000) / totalGames).toFixed(1)} ms per game).`);
