// Pure helpers for the practice stack screens (brief 002). No Phaser: every
// number here is read from the resolver's cues and totals, never worked out anew.
import { RULES } from '../../engine';
import type { Board, Pair } from '../lab/simultaneous';
import { budget, flickerRefund, getCard } from '../reinvention/planning';
import type { Cue, Totals } from '../reinvention/whole';

export interface Projection {
  /** Health after the shared impact if nothing else resolves. */
  hp: number;
  /** Shield held going into the impact (zero if it will be broken). */
  shield: number;
  /** Shield left after it absorbs the incoming attack. */
  shieldLeft: number;
  blocked: number;
  hit: number;
  tick: number;
  healed: number;
  breaks: boolean;
}

/**
 * The shared impact for the totals resolved so far. It repeats resolveRound's
 * impact step, so with the final totals it gives exactly the resolver's result.
 * `latest[a]` is side a's totals after its last resolved cue (undefined before
 * its first), so cards not yet shown never count.
 */
export function project(
  before: Pair<Board>,
  latest: Pair<Totals | undefined>,
  maxHp: number = RULES.startingHealth,
): Pair<Projection> {
  const one = (a: 0 | 1): Projection => {
    const own = latest[a];
    const incoming = latest[a === 0 ? 1 : 0];
    const breaks = incoming?.breaks ?? false;
    const shield = breaks ? 0 : (own?.shield ?? before[a].shield);
    const attack = incoming?.attack ?? 0;
    const blocked = Math.min(shield, attack);
    const hit = attack - blocked;
    const tick = Math.max(0, (incoming?.poison ?? before[a].poison) - (own?.cleanse ?? 0));
    const healed = Math.min(maxHp - before[a].hp, own?.heal ?? 0);
    return {
      hp: Math.max(0, before[a].hp + healed - hit - tick),
      shield,
      shieldLeft: shield - blocked,
      blocked,
      hit,
      tick,
      healed,
      breaks,
    };
  };
  return [one(0), one(1)];
}

export interface ReactionNote {
  /** One line for the reaction's own step, e.g. "Stonewall reduces Heavy Swing from 8 to 2". */
  text: string;
  /** The opposing cue the reaction acted on, when it can be found. */
  target?: Cue;
}

/** What each reaction did, plus a short note for the step of the card it changed. */
export function describeReactions(cues: Cue[]) {
  const notes = new Map<Cue, ReactionNote>();
  const changed = new Map<Cue, string>();
  const previous = (c: Cue) => {
    const own = cues.filter((x) => x.actor === c.actor);
    return own[own.indexOf(c) - 1]?.totals;
  };
  const claimed = new Set<Cue>();
  const find = (c: Cue, test: (x: Cue) => boolean) => {
    const hit = cues.find(
      (x) =>
        x.actor !== c.actor &&
        x.kind !== 'react' &&
        x.kind !== 'copy' &&
        x.id === c.target &&
        !claimed.has(x) &&
        test(x),
    );
    if (hit) claimed.add(hit);
    return hit;
  };
  for (const c of cues) {
    if (c.kind !== 'react') continue;
    const source = getCard(c.id).name;
    const name = c.target ? getCard(c.target).name : '';
    let text = name ? source + ' targets ' + name : source;
    let target: Cue | undefined;
    switch (c.id) {
      case 'stonewall': {
        target = find(c, (x) => x.kind === 'play' && x.totals.reduced > (previous(x)?.reduced ?? 0));
        if (target) {
          const old = previous(target);
          const cut = target.totals.reduced - (old?.reduced ?? 0);
          const after =
            target.totals.attack - (old?.attack ?? 0) - (target.triggers.includes('resonance') ? 2 : 0);
          // The numbers wait for the target's own step: its damage may depend on cards not yet shown.
          text = `${source} will reduce ${name} by up to 6`;
          changed.set(target, `${source} reduces ${name} from ${after + cut} to ${after}`);
        }
        break;
      }
      case 'shatter': {
        target = find(c, (x) => x.kind === 'cancel');
        const shield = getCard(c.target || c.id).effects.reduce(
          (sum, e) => sum + (e.op === 'shield' && typeof e.amount === 'number' ? e.amount : 0),
          0,
        );
        text = `${source} cancels ${name}` + (shield ? ` (${shield} shield lost)` : '');
        if (target) changed.set(target, 'Cancelled by ' + source);
        break;
      }
      case 'counterpoint':
        target = find(c, () => true);
        text = `${source} copies ${name}`;
        break;
      case 'arcane_note':
        target = find(c, () => true);
        text = `${source} reveals ${name}`;
        break;
      case 'deep_breath':
        text = `${source} inspects their plan`;
        break;
      case 'antidote':
        text = `${source} blocks new poison`;
        break;
      default:
        break; // Any future reaction falls back to naming its target.
    }
    notes.set(c, target ? { text, target } : { text });
  }
  return { notes, changed };
}

export interface RefundUse {
  /** Energy Flicker gives back within the plan. */
  refund: number;
  /** Plan index of the first card only affordable thanks to the refund. */
  enables?: number;
  /** Energy left over for reactions because of the refund. */
  saved: number;
}

/** What Flicker's refund does for a plan, read from the same budget() the rules use. */
export function refundUse(plan: string[], prefix: number, energy: number): RefundUse {
  const refund = plan.reduce((n, id, i) => n + flickerRefund(id, i + prefix), 0);
  let spent = 0;
  let peak = 0;
  let enables: number | undefined;
  plan.forEach((id, i) => {
    spent += getCard(id).cost;
    peak = Math.max(peak, spent);
    if (enables === undefined && spent > energy) enables = i;
  });
  const saved = enables === undefined ? peak - budget(plan, prefix) : 0;
  return enables === undefined ? { refund, saved } : { refund, enables, saved };
}

/** Flicker's refund on a resolved play: its place among that side's cards, copies and reactions aside. */
export function refundOn(stack: Cue[], index: number): number {
  const cue = stack[index];
  if (!cue || cue.kind === 'react' || cue.kind === 'copy') return 0;
  const position = stack.slice(0, index).filter((c) => c.kind === 'play' || c.kind === 'cancel').length;
  return flickerRefund(cue.id, position);
}
