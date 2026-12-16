import {
  createBattle,
  describeDeckProblem,
  getEventsView,
  getLegalActions,
  getView,
  RULES,
  seedRng,
  validateDeck,
  type Action,
  type BattleEvent,
  type PlayerId,
  type Rules,
} from '../../engine';
import { CARDS, getCard } from '../../content/cards';
import { STARTER_DECK } from '../../content/decks';
import { MAX, RIVALS } from '../../content/rivals';
import { profileAgent } from '../../ai';
import { describeEvent } from '../battle/describeEvent';

import { PowerTrial, type Durability, type Policy } from './powerTrial';

export const limits = {
  startingHealth: ['Health', 10, 120],
  energyPerTurn: ['Energy', 1, 5],
  cardsDrawnPerTurn: ['Draw', 1, 10],
  minDeckSize: ['Deck size', 5, 40],
  maxCopiesPerCard: ['Copies', 1, 6],
  maxCopiesPerPower: ['Power copies', 1, 6],
  secondPlayerExtraCards: ['Second +cards', 0, 4],
  secondPlayerExtraEnergy: ['Second +energy', 0, 4],
} as const;
export type Field = keyof typeof limits;
export const fields = Object.keys(limits) as Field[];
export const seats = ['p1', 'p2'] as const;

export function defaults() {
  return {
    rules: { ...RULES },
    first: 'random' as PlayerId | 'random',
    seed: 123,
    durability: 0 as Durability,
    policy: 'selective' as Policy,
    locked: false,
    p1: { deck: [...STARTER_DECK.cards], ai: MAX.id, human: true },
    p2: { deck: [...MAX.deck.cards], ai: MAX.id, human: false },
  };
}
export type Setup = ReturnType<typeof defaults>;

export function problems(s: Setup): string[] {
  const errors: string[] = [];
  for (const key of fields) {
    const [label, low, high] = limits[key];
    const value = s.rules[key];
    if (!Number.isInteger(value) || value < low || value > high)
      errors.push(label + ' must be ' + String(low) + '–' + String(high));
  }
  if (!Number.isInteger(s.seed) || s.seed < 0 || s.seed > 0xffffffff) errors.push('Use a seed from 0 to 4294967295');
  for (const id of seats) {
    for (const issue of validateDeck(s[id].deck, CARDS, s.rules))
      errors.push(id.toUpperCase() + ' · ' + describeDeckProblem(issue));
  }
  return errors;
}

// Preserve the chosen cards in order, then fill in catalogue order without exceeding copy limits.
export function fit(deck: string[], rules: Rules): string[] {
  const result: string[] = [];
  const take = (id: string) => {
    const cap = getCard(id).type === 'power' ? rules.maxCopiesPerPower : rules.maxCopiesPerCard;
    if (result.filter((c) => c === id).length < cap && result.length < rules.maxDeckSize) result.push(id);
  };
  deck.forEach(take);
  for (let i = 0; i < Math.max(rules.maxCopiesPerCard, rules.maxCopiesPerPower); i++)
    CARDS.forEach((c) => {
      take(c.id);
    });
  return result;
}

export class Duel {
  private state;
  private rng;
  private agents;
  readonly first: PlayerId;
  readonly log: string[] = [];
  readonly actions: (Action & { target?: number })[] = [];
  readonly trial: PowerTrial;
  plays = 0;
  triggers = 0;

  constructor(
    readonly setup: Setup,
    private readonly silent = false,
  ) {
    this.trial = new PowerTrial(setup.durability);
    const errors = problems(setup);
    if (errors.length) throw new Error(errors.join(' '));
    const solo = setup.p1.human !== setup.p2.human;
    const player = (id: PlayerId) => ({
      name: solo ? (setup[id].human ? 'You' : RIVALS.find(r => r.id === setup[id].ai)?.name ?? 'Opponent') : id.toUpperCase(),
      deck: setup[id].deck,
    });
    const { state, events } = createBattle({
      seed: setup.seed,
      rules: setup.rules,
      cards: CARDS,
      ...(setup.first === 'random' ? {} : { firstPlayer: setup.first }),
      players: { p1: player('p1'), p2: player('p2') },
    });
    this.state = state;
    this.first = this.view('p1').activePlayer;
    const agent = (id: PlayerId) => profileAgent((RIVALS.find((r) => r.id === setup[id].ai) ?? MAX).ai);
    this.agents = { p1: agent('p1'), p2: agent('p2') };
    const seed = setup.seed ^ 0x5f3759df;
    this.rng = { p1: seedRng(seed), p2: seedRng(seed ^ 0x9e3779b9) };
    this.record(events);
  }

  view(id: PlayerId) {
    return getView(this.state, id);
  }
  legal(id: PlayerId) {
    return getLegalActions(this.state, id);
  }

  private record(events: BattleEvent[]) {
    const viewer = this.setup.p2.human ? 'p2' : 'p1';
    const solo = this.setup.p1.human !== this.setup.p2.human;
    const {p1, p2} = this.state.players;
    for (const event of getEventsView(events, viewer)) {
      if (event.type === 'power_triggered') this.triggers++;
      if (event.type === 'card_played') this.plays++;
      if (this.silent) continue;
      const line = describeEvent(event, { p1: p1.name, p2: p2.name }, this.state.cards, !solo, viewer);
      if (line) this.log.push(line);
    }
  }

  act(action: Action & { target?: number }) {
    const enemy = action.target === undefined ? undefined : this.view(action.player).opponent;
    const result = this.trial.act(this.state, action, action.target);
    this.state = result.state;
    this.actions.push(action);
    this.record(result.events);
    if (!this.silent && action.target !== undefined && enemy) {
      const power = enemy.powers.find(p => p.instanceId === action.target);
      const owner = enemy.name === 'You' ? 'Your' : enemy.name + '’s';
      const name = power ? getCard(power.cardId).name : 'Power';
      const effect = result.destroyed ? 'Destroyed and discarded.' : String(this.trial.remaining(action.target)) + ' HP left.';
      this.log.push(`${owner} ${name} took ${result.amount} damage. ${effect}`);
    }
  }

  step() {
    const id = this.state.activePlayer;
    const choice = this.agents[id](this.view(id), this.rng[id]);
    this.rng[id] = choice.rng;
    const target = this.trial.target(this.view(id), choice.action, this.setup.policy);
    this.act(target === undefined ? choice.action : {...choice.action, target});
  }

  finish() {
    while (!this.state.result) this.step();
    return this.view('p1');
  }
}

export function batch(s: Setup, count: number) {
  let p1 = 0,
    first = 0,
    draws = 0,
    plays = 0,
    triggers = 0;
  const turns: number[] = [];
  for (let i = 0; i < count; i++) {
    const game = new Duel({ ...s, seed: (s.seed + i) >>> 0 }, true);
    const end = game.finish();
    if (end.result?.kind === 'victory') {
      if (end.result.winner === 'p1') p1++;
      if (end.result.winner === game.first) first++;
    } else draws++;
    turns.push(end.turn);
    plays += game.plays;
    triggers += game.triggers;
  }
  turns.sort((a, b) => a - b);
  const wins = count - draws;
  const rate = (n: number) => (wins ? ((100 * n) / wins).toFixed(1) + '%' : '—');
  return {
    games: count,
    p1: rate(p1),
    first: rate(first),
    draws,
    average: (turns.reduce((a, b) => a + b, 0) / count).toFixed(1),
    median: turns[Math.ceil(count / 2) - 1],
    p95: turns[Math.ceil(count * 0.95) - 1],
    plays,
    triggers,
  };
}
