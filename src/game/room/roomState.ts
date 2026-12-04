import { START_SPOT, type Spot } from '../../world';

/**
 * Where the player stood when they last left the room, so every screen
 * returns them there (GDD §3: "returning from a battle restores the player
 * to the room"). It lives only for this session: a reload starts by the bed.
 */
let lastSpot: Spot = START_SPOT;

export function rememberSpot(spot: Spot): void {
  lastSpot = { ...spot };
}

export function savedSpot(): Spot {
  return lastSpot;
}

/** The rival last picked in the computer's Rivals app, for this session only. */
let lastRivalId: string | null = null;

export function rememberRival(rivalId: string): void {
  lastRivalId = rivalId;
}

export function savedRival(): string | null {
  return lastRivalId;
}
