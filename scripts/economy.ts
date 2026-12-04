/**
 * Economy simulation (milestone 4.6): whole careers from a fresh save.
 *
 *   npm run sim -- --economy [--careers 20] [--max-matches 100] [--policy push|smart|both] [--player-ai max] [--eval-games 16]
 *
 * Each career starts from `startingProfile` and plays real matches only: My
 * deck against a rival's own deck, paid by `settleMatch`. After every match
 * the player buys and opens every booster it can afford, and after new cards
 * it rebuilds its deck. The player's choices are a stand-in, not a human:
 *
 * - Deckbuilding: copy each known deck (the starter, the rivals' and the dev
 *   decks) as closely as the collection allows, fill the gaps with owned
 *   cards from the same groups, then neutrals, and keep whichever candidate
 *   (or the current deck) wins most against the next rival in a short test.
 * - Rival choice: `push` always fights the newest rival it has not beaten
 *   (the champion once all are beaten). `smart` fights the rival with the
 *   best expected payout, counting the first-win bonus and an unlock as
 *   worth `UNLOCK_VALUE` coins, so it farms an easier rival when the next
 *   one is out of reach, and after the champion.
 */
import { playMatch, profileAgent, type Agent } from '../src/ai';
import { CARDS } from '../src/content/cards';
import { DECKS, type DeckDefinition } from '../src/content/decks';
import { RIVALS, type AiProfile, type RivalDefinition } from '../src/content/rivals';
import { RULES, type BattleConfig, type CardDefinition, type CardGroup, type CardId } from '../src/engine';
import {
  beginMatch,
  buyPack,
  copyLimit,
  distinctOwned,
  ECONOMY,
  isRivalUnlocked,
  openPack,
  ownedCount,
  rivalRecord,
  saveActiveDeck,
  settleMatch,
  startingProfile,
  totalCopies,
  validatePlayerDeck,
  type Profile,
} from '../src/meta';

export type Policy = 'push' | 'smart';

export interface EconomyOptions {
  careers: number;
  maxMatches: number;
  policies: readonly Policy[];
  player: AiProfile;
  evalGames: number;
  seed: number;
}

/** What `smart` counts an unlock as being worth, in coins, when it picks a rival. */
const UNLOCK_VALUE = 100;
const DECK_SIZE = RULES.maxDeckSize;
const BOOSTER_BUCKETS: readonly { label: string; from: number; to: number }[] = [
  { label: '1', from: 1, to: 1 },
  { label: '2-5', from: 2, to: 5 },
  { label: '6-10', from: 6, to: 10 },
  { label: '11-20', from: 11, to: 20 },
  { label: '21-40', from: 21, to: 40 },
  { label: '41+', from: 41, to: Number.POSITIVE_INFINITY },
];

interface CareerResult {
  /** The match on which each rival was unlocked (the first rival: 0). */
  unlockedAt: Map<string, number>;
  championAt: number | null;
  atChampion: { coinsEarned: number; boostersOpened: number; distinct: number; copies: number; deck: string } | null;
  allCardsAt: number | null;
  playsetAt: number | null;
  matches: number;
  coinsEarned: number;
  boostersOpened: number;
  /** New cards found in each booster, in the order they were opened. */
  newPerBooster: number[];
  /** Wins and games against each rival. */
  results: Map<string, { wins: number; games: number }>;
  finalDistinct: number;
  finalCopies: number;
}

const CARD_INDEX = new Map(CARDS.map((card, i) => [card.id, i]));
const CARD_DEF = new Map(CARDS.map((card) => [card.id, card]));

function card(id: CardId): CardDefinition {
  const found = CARD_DEF.get(id);
  if (found === undefined) throw new Error(`Unknown card ${id}`);
  return found;
}

/** The copies of every card the copy limit allows, so a full playset is reached when each is owned. */
function hasPlayset(profile: Profile): boolean {
  return CARDS.every((c) => ownedCount(profile.collection, c.id) >= copyLimit(c));
}

/**
 * The closest version of `template` the collection allows: its cards up to
 * the copies owned, then owned cards from its groups, then neutrals, then the
 * rest (cheaper first), up to the deck size.
 */
export function buildFromTemplate(template: readonly CardId[], profile: Profile): CardId[] {
  const room = (id: CardId, deck: readonly CardId[]): number =>
    Math.min(ownedCount(profile.collection, id), copyLimit(card(id))) - deck.filter((c) => c === id).length;
  const deck: CardId[] = [];
  const wanted = new Map<CardId, number>();
  for (const id of template) wanted.set(id, (wanted.get(id) ?? 0) + 1);
  for (const [id, count] of wanted) {
    const take = Math.min(count, room(id, deck));
    for (let i = 0; i < take && deck.length < DECK_SIZE; i++) deck.push(id);
  }
  const groups = new Set<CardGroup>(template.map((id) => card(id).group).filter((g) => g !== 'neutral'));
  const rank = (c: CardDefinition): number => (wanted.has(c.id) ? 0 : groups.has(c.group) ? 1 : c.group === 'neutral' ? 2 : 3);
  const fillers = CARDS.filter((c) => ownedCount(profile.collection, c.id) > 0).sort(
    (a, b) => rank(a) - rank(b) || a.cost - b.cost || (CARD_INDEX.get(a.id) ?? 0) - (CARD_INDEX.get(b.id) ?? 0),
  );
  for (const filler of fillers) {
    while (deck.length < DECK_SIZE && room(filler.id, deck) > 0) deck.push(filler.id);
  }
  return deck;
}

function deckKey(deck: readonly CardId[]): string {
  return [...deck].sort().join(',');
}

function describeDeck(deck: readonly CardId[], source: string): string {
  const groups = new Map<string, number>();
  for (const id of deck) groups.set(card(id).group, (groups.get(card(id).group) ?? 0) + 1);
  const main = [...groups].filter(([g]) => g !== 'neutral').sort((a, b) => b[1] - a[1])[0];
  return `${source} (${main === undefined ? 'neutral' : `${main[0]} ${String(main[1])}`})`;
}

class Career {
  private profile: Profile;
  private readonly player: Agent;
  private readonly rivalAgents: Map<string, Agent>;
  private readonly winRates = new Map<string, number>();
  private deckSource = 'Starter';
  private matchSeed: number;
  private readonly result: CareerResult;

  constructor(
    private readonly seed: number,
    private readonly policy: Policy,
    private readonly options: EconomyOptions,
  ) {
    this.profile = startingProfile(seed);
    this.player = profileAgent(options.player);
    this.rivalAgents = new Map(RIVALS.map((r) => [r.id, profileAgent(r.ai)]));
    this.matchSeed = seed * 7_919;
    const first = RIVALS[0];
    this.result = {
      unlockedAt: new Map(first === undefined ? [] : [[first.id, 0]]),
      championAt: null,
      atChampion: null,
      allCardsAt: null,
      playsetAt: null,
      matches: 0,
      coinsEarned: 0,
      boostersOpened: 0,
      newPerBooster: [],
      results: new Map(),
      finalDistinct: 0,
      finalCopies: 0,
    };
  }

  run(): CareerResult {
    this.shop();
    for (let m = 1; m <= this.options.maxMatches; m++) {
      this.playOne(m);
      this.shop();
      if (this.result.allCardsAt === null && distinctOwned(this.profile.collection, CARDS) === CARDS.length) this.result.allCardsAt = m;
      if (this.result.playsetAt === null && hasPlayset(this.profile)) this.result.playsetAt = m;
      this.result.matches = m;
      if (this.result.playsetAt !== null && this.result.championAt !== null) break;
    }
    this.result.finalDistinct = distinctOwned(this.profile.collection, CARDS);
    this.result.finalCopies = totalCopies(this.profile.collection);
    return this.result;
  }

  /** The newest unlocked rival not beaten yet, or the champion once every rival is beaten. */
  private target(): RivalDefinition {
    const unbeaten = RIVALS.filter((r) => isRivalUnlocked(this.profile, r.id) && rivalRecord(this.profile, r.id).wins === 0);
    const fallback = RIVALS[RIVALS.length - 1];
    if (fallback === undefined) throw new Error('No rivals.');
    return unbeaten[unbeaten.length - 1] ?? fallback;
  }

  private chooseRival(): RivalDefinition {
    if (this.policy === 'push') return this.target();
    let best = this.target();
    let bestValue = Number.NEGATIVE_INFINITY;
    for (const [i, rival] of RIVALS.entries()) {
      if (!isRivalUnlocked(this.profile, rival.id)) continue;
      const p = this.winRate(this.profile.activeDeck, rival);
      const firstWin = rivalRecord(this.profile, rival.id).wins === 0;
      const next = RIVALS[i + 1];
      const unlocks = next !== undefined && !isRivalUnlocked(this.profile, next.id);
      const value = p * (ECONOMY.winReward + (firstWin ? ECONOMY.firstWinBonus : 0) + (unlocks ? UNLOCK_VALUE : 0)) + (1 - p) * ECONOMY.lossReward;
      if (value > bestValue) {
        bestValue = value;
        best = rival;
      }
    }
    return best;
  }

  private playOne(matchNumber: number): void {
    const rival = this.chooseRival();
    const begun = beginMatch(this.profile, rival.id);
    if (!begun.ok) throw new Error(`beginMatch refused: ${begun.reason}`);
    this.matchSeed++;
    const won = this.duel(this.profile.activeDeck, rival, this.matchSeed);
    const settled = settleMatch(begun.profile, begun.matchId, won === null ? 'draw' : won ? 'win' : 'loss');
    if (!settled.ok) throw new Error('settleMatch refused');
    this.profile = settled.profile;
    const { reward } = settled;
    this.result.coinsEarned += reward.coins;
    const tally = this.result.results.get(rival.id) ?? { wins: 0, games: 0 };
    tally.games++;
    if (won === true) tally.wins++;
    this.result.results.set(rival.id, tally);
    if (reward.unlocked !== null) this.result.unlockedAt.set(reward.unlocked, matchNumber);
    if (reward.championDefeated) {
      this.result.championAt = matchNumber;
      this.result.atChampion = {
        coinsEarned: this.result.coinsEarned,
        boostersOpened: this.result.boostersOpened,
        distinct: distinctOwned(this.profile.collection, CARDS),
        copies: totalCopies(this.profile.collection),
        deck: describeDeck(this.profile.activeDeck, this.deckSource),
      };
    }
  }

  /** Buys every booster it can afford and opens them all; rebuilds the deck if any were opened. */
  private shop(): void {
    let opened = 0;
    for (;;) {
      const bought = buyPack(this.profile);
      if (!bought.ok) break;
      this.profile = bought.profile;
    }
    for (;;) {
      const result = openPack(this.profile);
      if (!result.ok) break;
      this.profile = result.profile;
      this.result.newPerBooster.push(result.cards.filter((c) => c.isNew).length);
      opened++;
    }
    this.result.boostersOpened += opened;
    if (opened > 0) this.rebuild();
  }

  /** Tries the current deck and a copy of every known deck, and keeps the one that does best against the next rival. */
  private rebuild(): void {
    const rival = this.target();
    const candidates = new Map<string, { deck: CardId[]; source: string }>();
    candidates.set(deckKey(this.profile.activeDeck), { deck: [...this.profile.activeDeck], source: this.deckSource });
    for (const template of DECKS) {
      const deck = buildFromTemplate(template.cards, this.profile);
      if (deck.length !== DECK_SIZE || validatePlayerDeck(deck, this.profile.collection, CARDS).length > 0) continue;
      const key = deckKey(deck);
      if (!candidates.has(key)) candidates.set(key, { deck, source: templateName(template) });
    }
    let best = { deck: [...this.profile.activeDeck], source: this.deckSource };
    let bestRate = this.winRate(this.profile.activeDeck, rival);
    for (const candidate of candidates.values()) {
      const rate = this.winRate(candidate.deck, rival);
      if (rate > bestRate) {
        bestRate = rate;
        best = candidate;
      }
    }
    const saved = saveActiveDeck(this.profile, best.deck, CARDS);
    if (!saved.ok) throw new Error(`Could not save the rebuilt deck: ${JSON.stringify(saved)}`);
    this.profile = saved.profile;
    this.deckSource = best.source;
  }

  /** The deck's win rate against a rival over `evalGames` fixed seeds, cached per deck and rival. */
  private winRate(deck: readonly CardId[], rival: RivalDefinition): number {
    const key = `${rival.id}|${deckKey(deck)}`;
    const cached = this.winRates.get(key);
    if (cached !== undefined) return cached;
    let wins = 0;
    for (let g = 0; g < this.options.evalGames; g++) {
      if (this.duel(deck, rival, 900_000_000 + this.seed * 1_000 + g) === true) wins++;
    }
    const rate = wins / this.options.evalGames;
    this.winRates.set(key, rate);
    return rate;
  }

  /** True if the player wins, false if the rival does, null for a turn-limit draw. */
  private duel(deck: readonly CardId[], rival: RivalDefinition, seed: number): boolean | null {
    const config: BattleConfig = { seed, cards: CARDS, players: { p1: { name: 'Player', deck }, p2: { name: rival.name, deck: rival.deck.cards } } };
    const rivalAgent = this.rivalAgents.get(rival.id);
    if (rivalAgent === undefined) throw new Error(`No agent for ${rival.id}`);
    const { state } = playMatch(config, { p1: this.player, p2: rivalAgent }, seed ^ 0x2545f491);
    return state.result?.kind === 'victory' ? state.result.winner === 'p1' : null;
  }
}

function templateName(deck: DeckDefinition): string {
  return deck.id.startsWith('dev_') || deck.id === 'starter' ? deck.name : `${deck.name}'s deck`;
}

// ---- Report --------------------------------------------------------------------

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return Number.NaN;
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? Number.NaN;
}

function spread(values: readonly (number | null)[], careers: number): string {
  const reached = values.filter((v): v is number => v !== null).sort((a, b) => a - b);
  if (reached.length === 0) return `never (0 of ${careers})`;
  const share = reached.length === careers ? '' : `, reached in ${reached.length} of ${careers}`;
  return `median ${percentile(reached, 0.5)} (10th-90th: ${percentile(reached, 0.1)}-${percentile(reached, 0.9)}${share})`;
}

function mean(values: readonly number[]): number {
  return values.length === 0 ? Number.NaN : values.reduce((a, b) => a + b, 0) / values.length;
}

function report(policy: Policy, results: readonly CareerResult[], options: EconomyOptions): void {
  const n = results.length;
  console.log(`\nPolicy "${policy}" (${n} careers, up to ${options.maxMatches} matches each)`);
  console.log('  Matches needed (a match is one real duel):');
  for (const rival of RIVALS.slice(1)) console.log(`    Unlock ${rival.name.padEnd(8)} ${spread(results.map((r) => r.unlockedAt.get(rival.id) ?? null), n)}`);
  console.log(`    Beat the champion ${spread(results.map((r) => r.championAt), n)}`);
  console.log(`    All ${CARDS.length} cards     ${spread(results.map((r) => r.allCardsAt), n)}`);
  console.log(`    Full playset     ${spread(results.map((r) => r.playsetAt), n)}`);

  const champs = results.flatMap((r) => (r.atChampion === null ? [] : [r.atChampion]));
  if (champs.length > 0) {
    console.log(
      `  When the champion fell: ${mean(champs.map((c) => c.coinsEarned)).toFixed(0)} coins earned, ${mean(champs.map((c) => c.boostersOpened)).toFixed(1)} boosters opened, ${mean(champs.map((c) => c.distinct)).toFixed(1)} of ${CARDS.length} cards, ${mean(champs.map((c) => c.copies)).toFixed(1)} copies (averages).`,
    );
    const decks = new Map<string, number>();
    for (const c of champs) decks.set(c.deck, (decks.get(c.deck) ?? 0) + 1);
    console.log(`  Deck that beat the champion: ${[...decks].sort((a, b) => b[1] - a[1]).map(([d, k]) => `${d} ×${String(k)}`).join(', ')}`);
  }

  const totalMatches = results.reduce((a, r) => a + r.matches, 0);
  const totalCoins = results.reduce((a, r) => a + r.coinsEarned, 0);
  console.log(`  Coins per match: ${(totalCoins / totalMatches).toFixed(1)} (a booster is ${ECONOMY.packPrice}).`);
  const perRival = RIVALS.map((rival) => {
    let wins = 0;
    let games = 0;
    for (const r of results) {
      const t = r.results.get(rival.id);
      if (t !== undefined) {
        wins += t.wins;
        games += t.games;
      }
    }
    return `${rival.name} ${games === 0 ? '-' : `${((100 * wins) / games).toFixed(0)}%`} of ${games}`;
  });
  console.log(`  Player win rate by rival: ${perRival.join(', ')}.`);

  const buckets = BOOSTER_BUCKETS.map(({ label, from, to }) => {
    const values = results.flatMap((r) => r.newPerBooster.filter((_, i) => i + 1 >= from && i + 1 <= to));
    return values.length === 0 ? null : `${label}: ${mean(values).toFixed(2)}`;
  }).filter((s): s is string => s !== null);
  console.log(`  New cards per booster, by booster number: ${buckets.join(', ')}.`);
  console.log(
    `  At the end: ${mean(results.map((r) => r.matches)).toFixed(0)} matches, ${mean(results.map((r) => r.boostersOpened)).toFixed(1)} boosters, ${mean(results.map((r) => r.finalDistinct)).toFixed(1)} of ${CARDS.length} cards, ${mean(results.map((r) => r.finalCopies)).toFixed(1)} copies (averages).`,
  );
}

export function runEconomy(options: EconomyOptions): void {
  const started = performance.now();
  console.log('The Collector: economy simulation');
  console.log(
    `${options.careers} careers per policy from a fresh save, up to ${options.maxMatches} real matches each, seed ${options.seed}. Player stand-in: ${options.player.id} AI (noise ${options.player.randomness}); deck tests: ${options.evalGames} games.`,
  );
  console.log(
    `Economy: win ${ECONOMY.winReward}, loss ${ECONOMY.lossReward}, first-win bonus ${ECONOMY.firstWinBonus}, booster ${ECONOMY.packPrice} (${ECONOMY.commonSlots} common, 1 uncommon, 1 rare ${Math.round(ECONOMY.rareChance * 100)}% else uncommon). A career stops once the champion is beaten and every card is owned up to its copy limit (${RULES.maxCopiesPerCard}, Powers ${RULES.maxCopiesPerPower}).`,
  );
  for (const policy of options.policies) {
    const results: CareerResult[] = [];
    for (let c = 0; c < options.careers; c++) results.push(new Career(options.seed * 10_007 + c + 1, policy, options).run());
    report(policy, results, options);
  }
  console.log(`\nDone in ${((performance.now() - started) / 1000).toFixed(1)} s.`);
}
