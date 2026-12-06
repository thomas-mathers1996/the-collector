import { resolveLayout, START_SPOT, type ResolvedRoom, type RoomLayout, type Spot } from '../../world';
import { getProfile } from '../profileStore';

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

/** Whether the room has already greeted the player this session (save notices, boosters waiting). */
let greeted = false;

/** True the first time it is called in a session. */
export function firstVisit(): boolean {
  const first = !greeted;
  greeted = true;
  return first;
}

/** After a reset: the new game starts beside the bed, greeted again, with no remembered rival. */
export function resetRoomState(): void {
  lastSpot = START_SPOT;
  greeted = false;
  lastRivalId = null;
}

/** The rival last picked in the computer's Rivals app, for this session only. */
let lastRivalId: string | null = null;

export function rememberRival(rivalId: string): void {
  lastRivalId = rivalId;
}

export function savedRival(): string | null {
  return lastRivalId;
}

let resolved: { layout: RoomLayout; room: ResolvedRoom } | null = null;

/** The saved room layout, resolved (positions, collision, use spots); worked out again only when the layout changes. */
export function currentRoom(): ResolvedRoom {
  const layout = getProfile().room;
  if (resolved === null || resolved.layout !== layout) resolved = { layout, room: resolveLayout(layout) };
  return resolved.room;
}
