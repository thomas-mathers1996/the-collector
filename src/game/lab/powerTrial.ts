import { determinise } from '../../ai';
import { applyAction, getView, opponentOf, type Action, type BattleState, type PlayerView } from '../../engine';

export type Policy = 'face' | 'focus' | 'selective';
export type Durability = 0 | 4 | 8 | 12;

function attack(view: PlayerView, action: Action) {
  if (action.type !== 'play_card') return;
  const card = view.self.hand.find(c => c.instanceId === action.instanceId);
  const def = card && view.cards[card.cardId];
  return def?.type === 'attack' ? def : undefined;
}

// Only the direct hit can move. Poison, shield break and Power triggers retain their targets.
// Each current Attack has one unconditional damage op. Ask the engine for its public amount.
function hit(view: PlayerView, action: Action) {
  const preview = applyAction(determinise(view, 1)[0], action);
  if (!preview.ok) throw new Error(preview.error.message);
  const damage = preview.events.find(e => e.type === 'damage_dealt');
  if (!damage) throw new Error('Expected an Attack with direct damage');
  return damage;
}

export class PowerTrial {
  readonly wounds = new Map<number, number>();
  private readonly used = new Set<number>();
  private readonly lost = new Set<number>();
  readonly counts = { attacks:0, choices:0, targeted:0, played:0, destroyed:0, replayed:0, unused:0, triggers:0 };
  constructor(readonly hp: Durability) {}

  remaining(id: number) {
    return this.hp - (this.wounds.get(id) ?? 0);
  }

  // Same card chooser in all arms. Only the target policy varies.
  target(view: PlayerView, action: Action, policy: Policy) {
    if (!this.hp || policy === 'face' || !view.opponent.powers.length || !attack(view, action)) return;
    const damage = hit(view, action);
    if (!damage.amount) return;
    if (policy === 'selective' && damage.healthLost >= view.opponent.health) return;
    let best = 0;
    let target: number | undefined;
    for (const card of view.opponent.powers) {
      const left = this.remaining(card.instanceId);
      const value = card.cardId === 'spore_engine' ? 9 : card.cardId === 'resonance' ? 5 : 4;
      const horizon = Math.min(1, Math.min(view.self.health, view.opponent.health) / 20);
      const prevention = value * horizon * Math.min(1, damage.amount / left);
      const score = policy === 'focus' ? 20 - left : prevention - damage.healthLost - damage.absorbed * 0.25;
      if (score > best) {
        best = score;
        target = card.instanceId;
      }
    }
    return target;
  }

  act(state: BattleState, action: Action, target?: number) {
    const view = getView(state, action.player);
    const def = attack(view, action);
    let input = state;
    let amount = 0;
    if (target !== undefined) {
      if (!this.hp || !def || !view.opponent.powers.some(p => p.instanceId === target))
        throw new Error('Illegal Power target');
      amount = hit(view, action).amount;
      const redirected = { ...def, effects: def.effects.filter(op => op.op !== 'damage') };
      input = { ...state, cards: { ...state.cards, [def.id]: redirected } };
    }
    const result = applyAction(input, action);
    if (!result.ok) throw new Error(result.error.message);
    const next = result.state;
    next.cards = state.cards;
    if (def) {
      this.counts.attacks++;
      if (view.opponent.powers.length) this.counts.choices++;
    }
    for (const event of result.events) {
      if (event.type === 'card_played' && view.cards[event.card.cardId]?.type === 'power') {
        this.counts.played++;
        if (this.lost.delete(event.card.instanceId)) this.counts.replayed++;
      }
      if (event.type === 'power_triggered') {
        this.counts.triggers++;
        this.used.add(event.card.instanceId);
      }
    }
    let destroyed = false;
    if (target !== undefined) {
      this.counts.targeted++;
      this.wounds.set(target, (this.wounds.get(target) ?? 0) + amount);
      if (this.remaining(target) <= 0) {
        const player = next.players[opponentOf(action.player)];
        const index = player.powers.findIndex(p => p.instanceId === target);
        const [card] = player.powers.splice(index, 1);
        if (!card) throw new Error('Missing Power');
        player.discardPile.push(card);
        this.wounds.delete(target);
        this.lost.add(target);
        this.counts.destroyed++;
        if (!this.used.delete(target)) this.counts.unused++;
        destroyed = true;
      }
    }
    return { state:next, events:result.events, amount, destroyed };
  }
}
