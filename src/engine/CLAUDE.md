# Engine (`src/engine`)

Loaded by Claude Code when working in this folder. The core rules are in the root `CLAUDE.md`. Card data and effect operations are described in `src/content/CLAUDE.md`.

## Engine contract

- `BattleState` is plain JSON-serialisable data, including the RNG state. It holds no classes, functions or Phaser objects.
- `createBattle(config)` returns `{ state, events }`.
- `applyAction(state, action)` returns either `{ ok: true, state, events }` or `{ ok: false, error }`. It never mutates its input. An illegal action returns an error and changes nothing.
- `getLegalActions(state, playerId)` returns an `Action[]`.
- `getView(state, viewerId)` returns a redacted `PlayerView`: the opponent's hand, both draw-pile orders, the RNG and the seed are hidden. **The UI and the AI read views, never the raw state.**
- `getEventsView(events, viewerId)` redacts events the same way (the opponent's draws don't say which card). The UI and the AI read these, never raw events.
- The state embeds the definitions of every card in the match, so `applyAction` needs nothing else and a state is a complete replay starting point.
- Each action copies the state once (`startDraft` in `src/engine/draft.ts`) and the engine's internal operations change only that copy. Card instances, definitions and rules are shared and never changed. Tests deep-freeze inputs to prove nothing else is touched.
- Code outside `src/engine` imports the engine through `src/engine/index.ts`.
- Actions, events and effect operations are discriminated unions. Every `switch` over them must be exhaustive and end with `assertNever`.
- The combat log and all animations come from engine events. The UI never works out game results itself.
- All tuning constants (starting health, deck size, starting energy and the max-energy cap, cards drawn, the second player's first-turn bonus, per-turn play limit, copy limits) live in one `RULES` object.
- All randomness uses the seeded RNG stored in the state, so a match can be replayed from its seed, decks and action list.
