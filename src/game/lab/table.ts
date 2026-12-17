import {
  activate,
  deal,
  finished,
  legal,
  reveal,
  settle,
  start,
  view,
  visible,
  type Frame,
  type Lock,
  type Options,
  type Pair,
  type Side,
  type View,
} from './simultaneous';
import { choose, prepare, type Style } from './planner';

// The rival commits before human input. Its reaction sees only the original reveal.
export class Table {
  private readonly sides: Pair<Side>;
  private rival!: View;
  private rivalLock!: Lock;
  private committed?: Lock;
  private reply: string[] = [];
  private resolved = true;
  round = 0;
  constructor(
    decks: Pair<string[]>,
    seed: number,
    readonly options: Options,
    readonly bot: Style,
  ) {
    this.sides = [start(decks[0], seed), start(decks[1], seed ^ 0x9e3779b9)];
    this.next();
  }
  get state() {
    return view(this.sides[0], this.sides[1]);
  }
  get shown() {
    return this.committed ? visible(this.rival, this.rivalLock) : [];
  }
  get done() {
    return finished(this.sides) || this.round >= 60;
  }
  next() {
    if (!this.resolved || this.done) throw Error('Round unavailable');
    this.resolved = false;
    this.round++;
    for (const s of this.sides) deal(s, this.round, this.options);
    this.rival = prepare(this.sides[1], this.sides[0], this.bot);
    this.rivalLock = reveal(this.rival, choose(this.rival, this.bot), this.options);
    delete this.committed;
  }
  draw(id: string, plan: string[]) {
    if (this.resolved || this.committed || !legal(this.state, plan)) return false;
    const s = this.sides[0];
    const copy = { ...s, pile: [...s.pile], hand: [...s.hand], draws: [...s.draws] };
    if (!activate(copy, id) || !legal(view(copy, this.sides[1]), plan)) return false;
    this.sides[0] = copy;
    return true;
  }
  commit(plan: string[], priority: number[]) {
    if (this.resolved || this.committed) throw Error('Already revealed');
    const v = this.state;
    this.committed = reveal(v, plan, this.options, priority);
    this.reply = choose(this.rival, this.bot, this.rivalLock, visible(v, this.committed));
    return structuredClone(this.committed);
  }
  play(plan: string[]) {
    if (!this.committed) throw Error('Reveal first');
    const frames: Frame[] = [];
    settle(this.sides, [this.committed, this.rivalLock], [plan, this.reply], frames);
    delete this.committed;
    this.resolved = true;
    return frames;
  }
}
