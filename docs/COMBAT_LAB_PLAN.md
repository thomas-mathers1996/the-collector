# Combat Lab

Run `npm run dev` and open [Combat Lab](http://localhost:5173/src/game/lab/) or press backtick in the bedroom and choose Combat Lab. Use the port Vite prints if different. This separate development page never boots the profile store. The release build excludes it.

## First experiment

1. Select Original MVP and Fixed seed 123. Save a preset called Baseline. Play once and simulate 100 games.
2. Restore that result, change only health to 50, name the experiment and repeat. The batch uses the same consecutive seeds. Compare first-player wins, median turns and p95 (95% of games finished by this many individual turns). Win rates exclude draws. Play and Power trigger counts are totals.
3. Try Poison against Oliver. Select both his deck and his AI profile. Record whether you had time to set up and whether you wanted another match. Export a result to share the setup, note and, for a live duel, the action list.

## Controls and limits

- Play follows the two seat controls. Two humans pass the keyboard behind a handoff screen. Two AIs can be paused. Simulate always uses both AI profiles.
- Fresh chooses a seed per launch. Restart seed repeats the current opening. Restore setup fixes the seed of a recorded run. A forced starter changes how the engine consumes randomness.
- Deck size and copy limits apply to both seats. Fit both decks keeps legal cards in order and fills gaps in catalogue order. Review the additions before drawing balance conclusions. Impossible configurations stay blocked.
- Named presets and the last 30 completed runs live in browser storage under `the-collector.lab.v1`. Export important runs before clearing storage. Leaving a duel early discards that run.
- The lab uses the current engine and original card pool. Arena rules and permanent slots are future experiments requiring a separate decision.
