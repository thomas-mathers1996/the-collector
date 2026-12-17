# Combat Lab

Run `npm run dev` and open [Combat Lab](http://localhost:5173/src/game/lab/) or press backtick in the bedroom and choose Combat Lab. Use the port Vite prints if different. This separate development page never boots the profile store. The release build excludes it.

## First experiment

1. Open Advanced settings & results. Select Original MVP and Fixed seed 123. Save a preset called Baseline. Play once and simulate 100 games.
2. Restore that result, change only health to 50, name the experiment and repeat. The batch uses the same consecutive seeds. Compare first-player wins, median turns and p95 (95% of games finished by this many individual turns). Win rates exclude draws. Play and Power trigger counts are totals.
3. Try Poison against Oliver. Select both his deck and his AI profile. Record whether you had time to set up and whether you wanted another match. Export a result to share the setup, note and, for a live duel, the action list.

## Controls and limits

- Play follows the two seat controls. Two humans pass the keyboard behind a handoff screen. Two AIs can be paused. Simulate always uses both AI profiles.
- Fresh chooses a seed per launch. Restart seed repeats the current opening. Restore setup fixes the seed of a recorded run. A forced starter changes how the engine consumes randomness.
- Deck size and copy limits apply to both seats. Fit both decks keeps legal cards in order and fills gaps in catalogue order. Review the additions before drawing balance conclusions. Impossible configurations stay blocked.
- Named presets and the last 30 completed runs live in browser storage under `the-collector.lab.v1`. Export important runs before clearing storage. Leaving a duel early discards that run.
- The lab uses the current engine and original card pool. Arena rules and permanent slots are future experiments requiring a separate decision.

## Power targeting experiment · 2026-12-16

The four shortcuts launch the same seed (123), decks and opponent. Try Original and 8 HP. Play Spore Engine and Quick Jab, then end turn. Select Iron Memory before your next attack to redirect direct damage. The target resets after attacking. Poison and shield break retain their normal targets. Player shields do not absorb damage to Powers. Damage persists until destruction, excess is lost and the actual instance returns to discard at full durability. The game outside the Lab is unchanged.

### Reproduce

- `npx tsx src/game/lab/powerStudy.ts screen` tests all 2,024 trios against 15 shared fixtures (seed 1). Use it for candidate selection only.
- `npx tsx src/game/lab/powerStudy.ts compare 40` uses 40 fresh schedules (seed 824858) with Max AI piloting the draft against Max, Oliver, Max with Ramp, Luna and Violet. Each trio sees the same 200 duels per condition. Start with three Quick Jabs, three Guard Ups and the trio. Model one uniformly selected booster slot per round, with normal rarity odds and neither basic. Deck grows from 10 to 14. The study reuses identical results when no attack could target a Power.
- `npx tsx src/game/lab/powerStudy.ts expert` repeats the protected and two-sided selective comparisons with Violet piloting the draft.
- Face always attacks the player. Focus always redirects positive damage to the most wounded Power, even at lethal. Selective takes direct lethal and otherwise compares estimated prevention with lost face damage. All choose cards with the existing AI before choosing a target. This tests targeting heuristics only. A human can plan several attacks, draft for synergies and time a Power differently.

### Player wins out of 200 with both sides selective

| Trio | Original | 4 | 8 | 12 | Violet AI, same order |
|---|---:|---:|---:|---:|---|
| spore_engine, iron_memory, resonance | 29 | 36 | 42 | 49 | 38 / 41 / 48 / 72 |
| spore_engine, venom_needle, bitter_brew | 88 | 107 | 111 | 106 | 90 / 115 / 125 / 113 |
| iron_memory, stonewall, ramplate | 61 | 77 | 66 | 69 | 58 / 60 / 59 / 61 |
| resonance, spark, arcane_note | 30 | 21 | 32 | 39 | 46 / 34 / 41 / 51 |
| grow, haymaker, flicker | 95 | 102 | 99 | 96 | 99 / 112 / 101 / 104 |
| venom_needle, bitter_brew, flicker | 113 | 132 | 119 | 117 | 125 / 143 / 134 / 130 |
| venom_needle, flicker, resonance | 78 | 78 | 87 | 89 | 87 / 86 / 99 / 98 |
| heavy_swing, venom_needle, flicker | 79 | 86 | 82 | 80 | 100 / 100 / 100 / 101 |

### Totals for eight trios, 1,600 games per row

Rivals only means the draft attacks the player. Unused counts destroyed instances that had not triggered since entering play. Turns count individual player turns. All comparisons reuse the same schedules.

| HP | Policy | Targeting | Draft wins | First wins | Draws | Mean turns | Power hits / attacks | Played | Destroyed | Replayed | Unused |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Original | face | Neither | 573 | 939 | 0 | 9.34 | 0 / 30680 | 1105 | 0 | 0 | 0 |
| 4 | selective | Both | 639 | 919 | 0 | 10.63 | 2181 / 33170 | 1635 | 1316 | 464 | 523 |
| 4 | focus | Rivals only | 590 | 910 | 0 | 10.43 | 1885 / 32771 | 1748 | 1258 | 550 | 675 |
| 4 | selective | Rivals only | 555 | 919 | 0 | 9.74 | 1268 / 31461 | 1345 | 658 | 187 | 177 |
| 8 | selective | Both | 638 | 912 | 0 | 10.38 | 2304 / 32564 | 1494 | 774 | 326 | 212 |
| 8 | focus | Rivals only | 652 | 902 | 0 | 10.67 | 2471 / 33439 | 1795 | 1291 | 584 | 679 |
| 8 | selective | Rivals only | 598 | 918 | 0 | 9.82 | 1466 / 31710 | 1334 | 494 | 174 | 118 |
| 12 | selective | Both | 645 | 923 | 0 | 9.97 | 2183 / 31809 | 1298 | 419 | 147 | 34 |
| 12 | focus | Rivals only | 761 | 880 | 3 | 10.89 | 3302 / 34086 | 1649 | 1090 | 445 | 291 |
| 12 | selective | Rivals only | 616 | 930 | 0 | 9.78 | 1440 / 31539 | 1231 | 284 | 94 | 35 |

Fast poison led these eight on fresh seeds with both pilots. The screen winner Grow, Haymaker and Flicker fell to 95/200. At 8 HP, rivals always targeting Powers handed the player 117 new wins while taking away 38. Check the fun of deciding between a kill and disruption before adopting a rule. The sample cannot establish the strongest possible human build.

## Experiment 2 · simultaneous combat · 2026-12-17

1. Isolate a deterministic rules model in the Lab. Test locks, timing, private information and conservation.
2. Give six AI policies the same redacted information as the human.
3. Compare reactions, exposure and ramps on paired seeds, screen 2,024 trios and retest candidates on fresh schedules.
4. Offer one-click comparisons, restartable scenarios and a pair-by-pair replay. Keep release combat, the Cup and saves unchanged.

### Play

Start the development server from the Lab worktree. Open /src/game/lab/ and choose Locked positions. The default Balanced vs Burst deal (seed 8, Adaptive) lets you queue Heavy Swing then Quick Jab. Reveal, select the queued Jab, replace it with Stonewall and resolve. Compare the same seed with No reactions and Movable reveals. Original combat uses the old rules, AI and shuffle with the same deck lists. The previous Power trial is collapsed. Advanced settings and stored runs belong to the earlier Lab.

### Working assumptions

- Both players start at 40 HP, draw five and discard unused cards. Energy rises from 3 to 8. Grow permanently advances the ramp by one up to 8. Flicker needs its upfront cost and can fund later cards. The minimum energy needed to execute the submitted sequence becomes its budget.
- Activations occupy the first slots in order. Only the draw and payment happen immediately. Arcane Note damage, card counts and triggers resolve in sequence. A draw needs at least one available card. No card can cycle back before the round ends.
- Reveal the highest cost ordinary card plus one per two extra cards actually drawn, rounded up. Ties default to earliest slot. Select a card to prioritise it. The rival sees the length and exposed slots. No new draws or more expensive cards during reactions. Fully revealed plans cannot add cards. Movable reveals preserve the exposed cards but permit order changes.
- Each pair resolves shield and healing, shield breaks and poison, cleansing, then simultaneous strikes with Power bonuses. A new Power starts triggering on later slots. Check defeat after every pair. Poison bypasses shield, ticks once at round end and falls by one. Simultaneous lethal draws. A 60-round safety stop counts separately as a stall.
- Six policies use a bounded local search with a simple Quick Jab forecast for hidden slots. The greedy pilot keeps its first plan. The draw pilot activates every available draw. Other pilots vary their weights or draw choices. They cannot inspect actual hidden cards. This is an early approximation of human play.

### Reproduce the 2026-12-17 study

Run `npx tsx src/game/lab/pairedStudy.ts` with the following arguments.

- `compare 720` uses seeds 1–720 across all 36 ordered scenario pairings, then swaps seats with RNG streams attached to the decks. These are 720 independent setups per variant. Each mirrored run is a symmetry check. Extra policy and exposure comparisons use the same seeds.
- `selective` compares the Adaptive and Draw pilots in two decks on all four exposure settings against Adaptive opponents.
- `screen 3` ranks 2,024 distinct trios over 15 shared fixtures each, using seed 1. Three Jabs and three Guards plus the trio grow by one random booster slot per duel. Rival scenario decks also grow from 10 to 14. This models card acquisition, without simulating strategic choices among the five offers. Recheck the first five leaders and four reference trios on 200 fresh fixtures each, seed 824858.

| Mode | Outcomes changed vs off / 720 | Revised plans / non-fully-locked or movable | Median rounds | Reached 8 energy |
| --- | ---: | ---: | ---: | ---: |
| Off | — | — | 5 | 29.5% |
| Fixed | 83 | 13.2% | 5 | 26.4% |
| Movable | 115 | 18.5% | 5 | 26.5% |

The revision denominator approximates opportunity. Some plans have no distinct legal alternative. Fixed positions gave 684 wins per seat and 72 draws over 1,440 runs. The slow and fast ramps reached 8 in 4.0% and 77.4% of duels for the first seat, with median lengths 5 and 4. No run reached the safety stop. Faster energy also raised full-hand plays from 31.2% to 45.2%.

| Pilot and deck | None | Light | Moderate | Heavy |
| --- | ---: | ---: | ---: | ---: |
| Adaptive on Draw | 164 | 181 | 181 | 183 |
| Draw on Draw | 21 | 20 | 20 | 18 |
| Adaptive on Combo | 289 | 289 | 283 | 273 |
| Draw on Combo | 179 | 173 | 154 | 155 |

Wins out of 720. Exposure affects both sides. Draw-first sequencing can delay defence and damage, so these results do not isolate information cost. On fresh fixtures fast poison won 146/200, three Powers 75, Deep Breath + Arcane Note + Echo Pulse 19, and Grow + Haymaker + Heavy Swing 88. Human comparison comes before tuning. No changes to ladder, economy or release cards.

### Guided playtest · 2026-12-17

Select **Play guided round** for the fixed seed 8 lesson. It walks through Heavy Swing and Quick Jab, then a swap to Stonewall against a revealed Heavy Swing. Look for 5 blocked and 3 lost HP. Use Next pair to step through, or Auto play to advance the playback. Skip guide leaves your plan intact. In free play you can click to queue, select a slot to replace or swap, or drag a hand card onto a slot. Draw cards lock on activation. Hover over a queued card for its full text. Round history lists the resolved pairs.

Keep mechanics and the AI identical to the study to separate interface confusion from strategy. Show known card effects before resolution and actual block amounts after it. Hidden plays can change the outcome.
