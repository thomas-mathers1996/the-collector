import {
  applyAction,
  createBattle,
  getEventsView,
  getLegalActions,
  getView,
  seedRng,
  type Action,
  type BattleEvent,
  type BattleState,
  type PlayerId,
  type PlayerView,
  type RngState,
  type ViewEvent,
} from '../../engine';
import { chooseAction } from '../../ai';
import { CARDS } from '../../content/cards';
import { aiSeedFor, type MatchSetup, type ReplayRecord } from './matchSetup';

/** The human player's seat. */
export const HUMAN: PlayerId = 'p1';
const RIVAL: PlayerId = 'p2';

/** Pause before each AI action, so the player can follow what happens. */
const AI_ACTION_DELAY_MS = 650;

/** What the battle screen must do for the controller. */
export interface BattlePresenter {
  /** Shows one event, resolving when its animation has finished. */
  present(event: ViewEvent): Promise<void>;
  /** Called when events stop: redraw from the view and enable or disable input. */
  settle(view: PlayerView, playable: ReadonlySet<number>, canAct: boolean): void;
  /** Disables input while events play. */
  lock(): void;
  /** The engine refused an action the player tried. */
  rejected(message: string): void;
}

/**
 * Holds the engine state for one duel (CLAUDE.md, "Presentation"). It sends
 * the human's and the AI's actions to the engine and plays the resulting
 * events one at a time through the presenter. Input is locked while events
 * play, and AI actions are spaced out with short delays.
 */
export class BattleController {
  private state: BattleState | null = null;
  private aiRng: RngState;
  private readonly actions: Action[] = [];
  private busy = false;
  private disposed = false;

  constructor(
    readonly setup: MatchSetup,
    private readonly presenter: BattlePresenter,
    private readonly wait: (ms: number) => Promise<void>,
  ) {
    this.aiRng = seedRng(aiSeedFor(setup.seed));
  }

  /** Creates the battle and plays its opening events (and the AI's turn if it goes first). */
  async start(): Promise<void> {
    const { state, events } = createBattle({
      seed: this.setup.seed,
      cards: CARDS,
      players: {
        p1: { name: 'You', deck: this.setup.playerDeck.cards },
        p2: { name: this.setup.rival.name, deck: this.setup.rivalDeck.cards },
      },
    });
    this.state = state;
    await this.run(events);
  }

  get canAct(): boolean {
    return !this.busy && !this.disposed && this.state?.result === null && this.state.activePlayer === HUMAN;
  }

  async playCard(instanceId: number): Promise<void> {
    if (this.canAct) await this.submit({ type: 'play_card', player: HUMAN, instanceId });
  }

  async endTurn(): Promise<void> {
    if (this.canAct) await this.submit({ type: 'end_turn', player: HUMAN });
  }

  /** Stops all further work, for example when the scene closes mid-animation. */
  dispose(): void {
    this.disposed = true;
  }

  /** A method rather than a field read, so TypeScript does not assume it is unchanged across an await. */
  private isDisposed(): boolean {
    return this.disposed;
  }

  replay(): ReplayRecord {
    return {
      version: 1,
      seed: this.setup.seed,
      aiSeed: aiSeedFor(this.setup.seed),
      playerDeck: this.setup.playerDeck.id,
      playerCards: [...this.setup.playerDeck.cards],
      rival: this.setup.rival.id,
      rivalDeck: this.setup.rivalDeck.id,
      actions: [...this.actions],
    };
  }

  /** The human's view, for debugging from the browser console. */
  view(): PlayerView | null {
    return this.state === null ? null : getView(this.state, HUMAN);
  }

  private async submit(action: Action): Promise<void> {
    if (this.state === null) return;
    const result = applyAction(this.state, action);
    if (!result.ok) {
      this.presenter.rejected(result.error.message);
      return;
    }
    this.state = result.state;
    this.actions.push(action);
    await this.run(result.events);
  }

  /** Plays events, then lets the AI act while it is its turn, then hands control back. */
  private async run(events: readonly BattleEvent[]): Promise<void> {
    this.busy = true;
    this.presenter.lock();
    await this.presentAll(events);

    while (!this.disposed && this.state !== null && this.state.result === null && this.state.activePlayer === RIVAL) {
      this.settle();
      await this.wait(AI_ACTION_DELAY_MS);
      if (this.isDisposed()) return;
      const decision = chooseAction(getView(this.state, RIVAL), this.setup.rival.ai, this.aiRng);
      this.aiRng = decision.rng;
      const result = applyAction(this.state, decision.action);
      if (!result.ok) throw new Error(`The AI chose an illegal action: ${result.error.message}`);
      this.state = result.state;
      this.actions.push(decision.action);
      await this.presentAll(result.events);
    }

    this.busy = false;
    this.settle();
  }

  private async presentAll(events: readonly BattleEvent[]): Promise<void> {
    for (const event of getEventsView(events, HUMAN)) {
      if (this.isDisposed()) return;
      await this.presenter.present(event);
    }
  }

  private settle(): void {
    if (this.disposed || this.state === null) return;
    const playable = new Set<number>();
    for (const action of getLegalActions(this.state, HUMAN)) {
      if (action.type === 'play_card') playable.add(action.instanceId);
    }
    this.presenter.settle(getView(this.state, HUMAN), playable, this.canAct);
  }
}
