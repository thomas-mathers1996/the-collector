import { describe, expect, it } from 'vitest';
import { applyAction, createBattle, type PlayerView, type ViewEvent } from '../../src/engine';
import { CARDS } from '../../src/content/cards';
import { STARTER_DECK } from '../../src/content/decks';
import { MAX } from '../../src/content/rivals';
import { BattleController, HUMAN, type BattlePresenter } from '../../src/game/battle/BattleController';
import { describeEvent } from '../../src/game/battle/describeEvent';
import type { MatchSetup } from '../../src/game/battle/matchSetup';

const CARD_DEFS = Object.fromEntries(CARDS.map((c) => [c.id, c]));

/** Records what the battle screen would be asked to do, with no animation time. */
class FakePresenter implements BattlePresenter {
  readonly events: ViewEvent[] = [];
  readonly rejections: string[] = [];
  locked = false;
  view: PlayerView | null = null;
  playable: ReadonlySet<number> = new Set();
  canAct = false;
  /** True if an event arrived while the presenter was meant to be unlocked. */
  eventWhileUnlocked = false;

  present(event: ViewEvent): Promise<void> {
    if (!this.locked) this.eventWhileUnlocked = true;
    this.events.push(event);
    return Promise.resolve();
  }

  settle(view: PlayerView, playable: ReadonlySet<number>, canAct: boolean): void {
    this.view = view;
    this.playable = playable;
    this.canAct = canAct;
    if (canAct) this.locked = false;
  }

  lock(): void {
    this.locked = true;
  }

  rejected(message: string): void {
    this.rejections.push(message);
  }
}

function setupFor(seed: number): MatchSetup {
  return { seed, playerDeck: STARTER_DECK, rival: MAX, rivalDeck: MAX.deck, mode: { kind: 'practice', reason: 'seed' } };
}

/** Plays a whole duel through the controller: the human plays the first playable card each time, else ends the turn. */
async function playOut(seed: number): Promise<{ controller: BattleController; presenter: FakePresenter }> {
  const presenter = new FakePresenter();
  const controller = new BattleController(setupFor(seed), presenter, () => Promise.resolve());
  await controller.start();
  for (let steps = 0; steps < 2000 && presenter.view?.result === null; steps++) {
    expect(presenter.canAct).toBe(controller.canAct);
    const [first] = presenter.playable;
    if (first !== undefined) await controller.playCard(first);
    else await controller.endTurn();
  }
  return { controller, presenter };
}

describe('BattleController', () => {
  it('plays a whole duel against Max through the presenter', async () => {
    const { controller, presenter } = await playOut(11);
    expect(presenter.view?.result).not.toBeNull();
    expect(presenter.events.at(-1)?.type).toBe('battle_ended');
    expect(presenter.eventWhileUnlocked).toBe(false);
    expect(presenter.rejections).toEqual([]);
    expect(controller.canAct).toBe(false);
  });

  it('records a replay that rebuilds the same result from the seed', async () => {
    const { controller, presenter } = await playOut(23);
    const replay = controller.replay();
    let { state } = createBattle({
      seed: replay.seed,
      cards: CARDS,
      players: { p1: { name: 'You', deck: replay.playerCards }, p2: { name: MAX.name, deck: MAX.deck.cards } },
    });
    for (const action of replay.actions) {
      const result = applyAction(state, action);
      if (!result.ok) throw new Error(result.error.message);
      state = result.state;
    }
    expect(state.result).toEqual(presenter.view?.result);
  });

  it('never shows which cards the rival draws', async () => {
    const { presenter } = await playOut(5);
    const rivalDraws = presenter.events.filter((e) => e.type === 'card_drawn' && e.player !== HUMAN);
    expect(rivalDraws.length).toBeGreaterThan(0);
    for (const draw of rivalDraws) expect(JSON.stringify(draw)).not.toMatch(/"cardId"/);
  });

  it('passes a refused action to the presenter and changes nothing', async () => {
    const presenter = new FakePresenter();
    const controller = new BattleController(setupFor(3), presenter, () => Promise.resolve());
    await controller.start();
    expect(controller.canAct).toBe(true);
    const before = presenter.view;
    await controller.playCard(-1);
    expect(presenter.rejections).toHaveLength(1);
    expect(presenter.view).toBe(before);
  });

  it('stops presenting once disposed', async () => {
    const presenter = new FakePresenter();
    const controller = new BattleController(setupFor(7), presenter, () => Promise.resolve());
    controller.dispose();
    await controller.start();
    expect(presenter.events).toEqual([]);
  });
});

describe('describeEvent (combat log lines)', () => {
  it('describes every event of several duels without throwing', async () => {
    for (const seed of [1, 2, 3]) {
      const { presenter } = await playOut(seed);
      const lines = presenter.events.map((e) => describeEvent(e, { p1: 'You', p2: MAX.name }, CARD_DEFS));
      expect(lines.filter((l) => l !== null).length).toBeGreaterThan(10);
      for (const line of lines) if (line !== null) expect(line).not.toMatch(/undefined|NaN/);
    }
  });

  it('speaks to the player as "you" and names the rival', () => {
    const names = { p1: 'You', p2: 'Max' } as const;
    expect(describeEvent({ type: 'shield_gained', player: 'p1', amount: 4, shield: 4 }, names, CARD_DEFS)).toBe('You gain 4 shield (4 total).');
    expect(describeEvent({ type: 'shield_gained', player: 'p2', amount: 4, shield: 7 }, names, CARD_DEFS)).toBe('Max gains 4 shield (7 total).');
  });
});
