# Content (`src/content`)

Loaded by Claude Code when working in this folder. The core rules are in the root `CLAUDE.md`. The engine contract is in `src/engine/CLAUDE.md`; rival AI profiles are described in `src/ai/CLAUDE.md`; furniture data in `src/world/CLAUDE.md`.

## Card effects

- Cards are data in `src/content/cards.ts`. Each has a stable string id (such as `quick_jab`, never renamed once saves exist), a name, cost, type (Attack, Skill or Power), group, rarity, art key and a list of effect operations.
- Effects are built from reusable typed operations (damage, shield, poison, draw, energy, heal and so on), amounts (a fixed number, or a value read from the state with an optional cap) and conditions. Powers register triggers, such as "after you play an attack" or "at turn start".
- Operations: `damage`, `poison` and `break_shield` (hit the opponent; `break_shield` removes all their shield), `shield`, `heal`, `cleanse` (removes up to an amount of the owner's poison, Antidote), `draw`, `energy` and `ramp` (affect the owner), and `conditional` (`if` / `then` / optional `else`). An amount is a number or `{ stat, of: 'self' | 'opponent', plus?, times?, cap? }`, worked out as (stat + plus) × times, rounded down, then capped, never below 0. A condition is `{ stat, of, atLeast }`. Energy from a card lasts only for the current turn. Each player has a `maxEnergy` (starts at `RULES.energyPerTurn`) that every turn refills to; `ramp` raises it for the rest of the match, from the next refill, up to `RULES.maxEnergyCap` (Grow). Each is read when its own operation resolves, so the order of operations on a card matters (a `conditional` reads the state when it resolves).
- Powers go to the powers zone. A Power card can have `triggers` (so far only `card_played`, optionally limited by `cardType` or `everyNth`) and `passives` (so far only `keep_shield`, Iron Memory). Triggers fire after the played card has resolved, in the order the powers entered play, and never for the play that put the power into play. Their effects do not count as playing a card. Copies of a passive do not stack. Every firing emits `power_triggered` before its effects.
- `tests/content/cards.test.ts` has one test block per card and fails if a card in `CARDS` has none. Deck legality is `validateDeck` in the engine; `createBattle` does not check it, so callers must.
- A new card that uses existing operations must not need any engine or UI change. A new operation type needs an engine change and its own tests.
- Each card in a match gets a unique instance id so the UI can track it.
