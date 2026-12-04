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
 *
 *   npm run sim -- --economy [--careers 20] [--max-matches 100] [--policy push|smart|both] [--player-ai max] [--eval-games 16]
 *
 * Economy: whole careers from a fresh save with real rewards, boosters and
 * deck rebuilding (scripts/economy.ts).
 *
 * The first two modes end with health checks (scripts/matchStats.ts): first-player
 * rate, match length, largest hand, plays per turn and burst damage.
 */
import { parseArgs } from 'node:util';
import { playMatch, profileAgent, type Agent } from '../src/ai';
import { CARDS } from '../src/content/cards';
import { DECKS, type DeckDefinition } from '../src/content/decks';
import { MAX_AI, RIVALS, type AiProfile } from '../src/content/rivals';
import { RULES, validateDeck, type BattleConfig, type PlayerId, type Rules } from '../src/engine';
import { runEconomy, type Policy } from './economy';
import { measureMatch, StatsSummary, type MatchStats } from './matchStats';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '200' },
    seed: { type: 'string', default: '1' },
    decks: { type: 'string' },
    noise: { type: 'string', default: 'on' },
    rules: { type: 'string' },
    rivals: { type: 'boolean', default: false },
    'player-decks': { type: 'string', default: 'starter' },
    economy: { type: 'boolean', default: false },
    careers: { type: 'string', default: '20' },
    'max-matches': { type: 'string', default: '100' },
    policy: { type: 'string', default: 'both' },
    'player-ai': { type: 'string', default: 'max' },
    'eval-games': { type: 'string', default: '16' },
    help: { type: 'boolean', default: false },
  },
});

if (values.help) {
  console.log('Usage: npm run sim -- [--games N] [--seed S] [--decks id,id,...] [--noise on|off] [--rules key=value,...] [--rivals [--player-decks id,...]] [--economy [--careers N] [--max-matches N] [--policy push|smart|both] [--player-ai rivalId] [--eval-games N]]');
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
if (rules.minDeckSize > rules.maxDeckSize) {
  console.error(`minDeckSize (${rules.minDeckSize}) is above maxDeckSize (${rules.maxDeckSize}).`);
  process.exit(1);
}
const decks = pickDecks(values.decks);
for (const deck of decks) {
  const problems = validateDeck(deck.cards, CARDS, rules);
  if (problems.length > 0) throw new Error(`${deck.name} is not a legal deck: ${JSON.stringify(problems)}`);
}
const profile: AiProfile = values.noise === 'off' ? { ...MAX_AI, randomness: 0 } : MAX_AI;
const summary = new StatsSummary();
const pct = (n: number, d: number): string => (d === 0 ? '   -  ' : `${((100 * n) / d).toFixed(1).padStart(5)}%`);

/** Plays and measures one match: p1 on `left`, p2 on `right`. */
function runMatch(seed: number, left: DeckDefinition, right: DeckDefinition, agents: Record<PlayerId, Agent>, names = { p1: left.name, p2: right.name }): MatchStats {
  const config: BattleConfig = { seed, cards: CARDS, rules: ruleOverrides, players: { p1: { name: names.p1, deck: left.cards }, p2: { name: names.p2, deck: right.cards } } };
  const { actions } = playMatch(config, agents, seed ^ 0x2545f491);
  const stats = measureMatch(config, actions);
  summary.add(stats);
  return stats;
}

function printHeader(title: string, detail: string): void {
  console.log(`The Collector: ${title}`);
  console.log(`${detail}\n`);
  if (Object.keys(ruleOverrides).length > 0) console.log(`Rule overrides: ${Object.entries(ruleOverrides).map(([k, v]) => `${k}=${String(v)}`).join(', ')}\n`);
}

function printFooter(started: number): void {
  const elapsed = (performance.now() - started) / 1000;
  console.log('');
  for (const line of summary.lines()) console.log(line);
  console.log(`${summary.count} games in ${elapsed.toFixed(1)} s (${((elapsed * 1000) / summary.count).toFixed(1)} ms per game).`);
}

/** Each rival, with its own deck and profile, against the player stand-in on each player deck. */
function runRivalLadder(playerDecks: DeckDefinition[]): void {
  const player = profileAgent(profile);
  const started = performance.now();
  printHeader('rival ladder', `Player stand-in: ${profile.id} AI (noise ${profile.randomness}). ${games} games per rival and player deck, seed ${baseSeed}`);
  const width = Math.max(...playerDecks.map((d) => d.name.length), 11);
  console.log(`${'Rival'.padEnd(10)} ${'Player deck'.padEnd(width)}   Rival wins   Avg turns   Draws`);
  for (const [r, rival] of RIVALS.entries()) {
    const agents = { p1: player, p2: profileAgent(rival.ai) };
    for (const [d, deck] of playerDecks.entries()) {
      let wins = 0;
      let decided = 0;
      let turns = 0;
      for (let g = 0; g < games; g++) {
        const stats = runMatch(baseSeed * 1_000_003 + (r * 31 + d) * 100_000 + g, deck, rival.deck, agents, { p1: deck.name, p2: rival.name });
        turns += stats.turns;
        if (stats.winner === null) continue;
        decided++;
        if (stats.winner === 'p2') wins++;
      }
      console.log(`${rival.name.padEnd(10)} ${deck.name.padEnd(width)}   ${pct(wins, decided).padStart(10)}   ${(turns / games).toFixed(1).padStart(9)}   ${String(games - decided).padStart(5)}`);
    }
  }
  printFooter(started);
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

/** Every pair of decks, Max's AI on both sides. */
function runDeckPairings(): void {
  const agent = profileAgent(profile);
  const agents = { p1: agent, p2: agent };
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
        const stats = runMatch(baseSeed * 1_000_003 + (i * 31 + j) * 100_000 + g, left, right, agents);
        tally.games++;
        tally.turns += stats.turns;
        if (stats.winner === null) {
          tally.draws++;
          continue;
        }
        tally.decided++;
        if (stats.winner === 'p1') tally.leftWins++;
        else tally.rightWins++;
        if (stats.winner === stats.firstPlayer) tally.firstPlayerWins++;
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

  printHeader('AI vs AI simulation', `AI: ${profile.id} (noise ${profile.randomness}), ${games} games per pairing, seed ${baseSeed}`);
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
  printFooter(started);
}

function economyOptions(): Parameters<typeof runEconomy>[0] {
  const careers = Number(values.careers);
  const maxMatches = Number(values['max-matches']);
  const evalGames = Number(values['eval-games']);
  if (![careers, maxMatches, evalGames].every((n) => Number.isInteger(n) && n > 0)) {
    console.error('--careers, --max-matches and --eval-games must be positive integers.');
    process.exit(1);
  }
  const policies: Policy[] = values.policy === 'both' ? ['push', 'smart'] : values.policy === 'push' || values.policy === 'smart' ? [values.policy] : [];
  if (policies.length === 0) {
    console.error('--policy must be push, smart or both.');
    process.exit(1);
  }
  const rival = RIVALS.find((r) => r.id === values['player-ai']);
  if (rival === undefined) {
    console.error(`Unknown --player-ai "${values['player-ai']}". Use a rival id: ${RIVALS.map((r) => r.id).join(', ')}`);
    process.exit(1);
  }
  const player: AiProfile = values.noise === 'off' ? { ...rival.ai, randomness: 0 } : rival.ai;
  return { careers, maxMatches, policies, player, evalGames, seed: baseSeed };
}

if (values.economy) runEconomy(economyOptions());
else if (values.rivals) runRivalLadder(pickDecks(values['player-decks']));
else runDeckPairings();
