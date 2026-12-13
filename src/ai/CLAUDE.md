# AI (`src/ai`)

Loaded by Claude Code when working in this folder. The core rules are in the root `CLAUDE.md`.

- The AI uses the same `getLegalActions` and `applyAction` as the player, and never reads the full `BattleState`.
- To look ahead, it builds a *determinised* copy of its `PlayerView`: its own draw pile is shuffled with the AI's own RNG. It never advances the game RNG.
- It searches the possible play orders for the rest of its turn, carries out only the best first action, then plans again. It ends its turn when no play scores better than ending.
- A rival's personality is a data profile (scoring weights, search depth, randomness), not separate code.
- Profiles (`AiProfile`, `AiWeights`) and rivals live in `src/content/rivals.ts`; the search is `chooseAction` in `src/ai/search.ts`. It scores the position just after its own turn would end: health on both sides, shield up to a cap, remaining poison damage, and a survival penalty at low health. Its own Powers in play are worth `power` each (or a per-card value), scaled by how much of the match is left (the lower of the two health fractions); a second copy of a passive-only Power is worth nothing. Each point of max energy above the start is worth `ramp` (15 for every rival), scaled the same way; much lower and the AI never plays Grow. Energy and cards drawn have no weight of their own: the search sees what they let it play, and anything unused is lost at turn end. Each sample may search at most `maxNodes` positions, split evenly between the first actions. A win scores `WIN_SCORE` minus the actions it takes, so the AI takes the quickest win. Ties go to ending the turn.
- `playMatch(config, agents, aiSeed)` in `src/ai/match.ts` runs a headless match and returns the action list for replays. `randomAgent` is a baseline that Max must clearly beat (tested).
