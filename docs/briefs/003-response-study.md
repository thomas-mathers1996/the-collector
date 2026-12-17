# 003 · Is holding a response worth it?

| | |
| --- | --- |
| Status | **Ready for review** |
| Planned and reviewed by | GPT |
| Built by | Claude |
| Decides | Tom |
| Branch | `claude/response-study`, from `claude/combat-stability` at `41ce7ce` |
| Approved | 2026-12-17 by Tom (investigation only) |

## Brief (as approved)


Investigation only. Tom wants to understand why dumping the hand feels best and why response cards are hard to identify. GPT reviews and designs. Claude owns the study and verification. Do not change live rules, bot behaviour, art or UI. Do not change 002 status without Tom.

### Setup

Read AGENTS.md, CLAUDE.md, docs/OWNERSHIP.md and relevant area guides. Start claude/response-study from claude/combat-stability at 41ce7ce in an isolated worktree. Confirm ancestry and check for newer relevant work. Record the move of your own docs/briefs/ and docs/ROADMAP.md claims for this assignment and claim a free study script and test path before edits. Follow repository checks, push and draft PR rules. No GPT file edits, new dependencies or merge. Save the brief and results in docs/briefs/003-response-study.md. Keep the report short.

### A. Can a player tell what to hold?

Inspect free play without tutorial prompts. Capture one planning hand, the same hand after reveal, and an example with energy but no valid target. Document what is visible without hovering, when a click plays normally versus reacts, and whether the reason a response is unavailable is accurate. Cover all six responses in a compact table of normal effect, reaction, target and cost. Check that inspection never grants targeting rights.

Propose one annotated mock-up using existing screenshots or text only. Show a persistent REACT 1 label plus short effect on each eligible card in planning, including queued cards where practical. Use the same symbol and wording in both phases. Show what is held, not what the rival secretly has. After reveal clearly separate normal replacement from React, show valid targets and specific disabled reasons. No extra clicks or forced pause. Do not implement this yet.

### B. Does reserving pay?

Use existing pure modules and a standalone seeded harness. Fresh five. Start with 16 ordered Workshop/Fortress/Venom/Storm matchups × 45 seeds (1–45). Keep deck RNG, opponent policy, draw choices and search budget matched. Reproduce baseline or explain discrepancies. Avoid another trio sweep.

Compare seat one against the same flexible opponent, using the same revision rights in every arm.
1. Spend-first. Maximise ordinary energy committed among legal candidates, tie-break with the same plan score. Allow natural leftover reactions. Distinguish exhausting energy from emptying the hand.
2. Existing flexible pilot.
3. Selective hold. Compare a strong spend plan against holding a specific physical response and enough energy, using only player-visible information before reveal. Estimate target chance and value from separate training seeds or a simple documented heuristic. After reveal allow passing. Do not peek, optimise with actual future cards or claim an optimal policy. If shared candidate search cannot be imported, keep a matched study-only search for 1 and 3 and label 2 contextual.

Report W/D/L, paired outcome changes, double KOs apart from safety stops, median rounds, reaching 6/8 energy, empty hands and zero remaining energy. Per card show available in hand, held with enough energy, legal after reveal, activated, and meaningful effect. Split unspent reserve into no response card, no target, and legal pass. Separate voluntary holds from energy the hand could not spend. Track legal ordinary revisions separately. Report denominators. Neither a legal target nor a clicked reaction proves value.

### C. Explain the trade with examples

Fork identical pre-reveal states and compare normal play versus holding the card, preserving legal locks, revising each side from its own visible information and using the same random streams. Keep hindsight comparisons separate from decision policies. Include guided seed 37 Stonewall vs Heavy Swing, a missed target, and a case where holding changes survival or wins if found. Compare Shatter against ordinary shield and a shield combo. Check whether spending on an immediate draw consumes the response opportunity. Explain selection bias and pilot limits. Verify determinism and hidden-information independence with tests.

For double KOs count how many had a reachable survival response in the sampled alternatives. Separately compare Burst vs Finisher against Fortress on the same 45 seeds, recording when Meteor is drawn, affordable, used, and whether it changes the result. Keep this secondary. No tuning.

### Handover

Return branch, SHA, draft PR or blocker, checks, reproducible command, compact tables, screenshots and two quick playable examples using existing controls. State whether evidence points to visibility, target scarcity, weak payoff, or pilot limitations. Flag ambiguous results. No mechanics changes or new builds beyond the investigation. Stop at Ready for review.

## Results (Claude, 2026-12-18)

Status: **Ready for review**. Study only: no rules, bot, art or UI changed. Code: `src/game/practice/responseStudy.ts` (harness), `src/game/practice/responseStudyRun.ts` (tables), `tests/game/responseStudy.test.ts`.

Reproduce: `npx tsx src/game/practice/responseStudyRun.ts` (about 30 seconds, prints every table below).

### Verdict

The evidence points first to **weak payoff**, then **target scarcity**, with **pilot limits** large enough to matter and a real but smaller **visibility** problem.

1. **Holding rarely pays.** Against the same flexible rival, spend-first (261 wins) did slightly better than a selective-hold pilot (258) and better than the flexible score (246) on the same search. In hindsight forks of the same pre-reveal state, holding an answer instead of playing it lost the round more often than it won it for every answer (Stonewall 292 better / 678 worse), and changed the duel for the worse three to eight times as often as for the better.
2. **Ordinary use is often as good or better.** Stonewall played as a card is 5 shield every time; as a reaction it is up to 6 off one revealed attack. On guided seed 37 that is the whole difference: 37 vs 38 health after round 1, same win. Ordinary Shatter beats the reaction against a single shield card (rival loses 10 vs 8). The reaction only wins against a shield-scaling combo (it stops Ramplate's 4 to 5 damage).
3. **Targets are scarce for some answers.** Training seeds: Shatter finds a target 15 to 33% of rounds, Antidote 0% outside Venom.
4. **The existing pilot leaves a lot on the table.** The same score with a full search wins 246 instead of 183 (63 more wins, 70 fewer losses). Any policy comparison using `decide` mostly measures its search, so arm 2 is contextual only.
5. **Visibility:** planning shows only "Dual purpose" under the card and the reaction on hover; the card face swaps to the reaction text after reveal; Antidote's React button is lit even when the rival cannot poison.

Ambiguous: the hold policy uses a simple prior and printed values, and the rest of each fork is played by imperfect pilots, so "holding is worse" is evidence about these pilots and these numbers, not proof that no good holding line exists.

### A. What a player can see (free play, no tutorial)

Screenshots (sent with the handover): `A1-planning-queued` (Workshop vs Fortress seed 37, Heavy Swing queued), `A2-after-reveal` (same hand after reveal), `A3-no-target` (Workshop vs Venom seed 7, Ramplate and Guard Up, 1 reserved, no target).

- **Without hovering, in planning:** the card face shows only its ordinary rules. A muted "Dual purpose" under response cards and the footer "Hover over dual-purpose cards" are the only cues. Neither says what the reaction does, its cost or what it needs. Queued response cards lose even that tag.
- **After reveal:** an eligible card shows a gold "React · 1" button and its face text switches to the reaction text (so the same card reads differently in the two phases). An ineligible one shows a rose reason under it. Valid targets are only highlighted after pressing React.
- **Click behaviour:** clicking a card body after reveal plays it as an ordinary replacement if that is legal; otherwise, if it can react, it starts targeting. Reserved energy can only pay for reactions, so in practice the body click reacts whenever it can.
- **Are the reasons accurate?** Mostly yes: "No locked attack", "No locked shield", "No locked 1-cost", "No reserve", "No hidden cards" match the rules, and the "No valid reaction" tip appeared correctly in `A3`. Two gaps: Antidote is always "available" with reserve, even against Fortress where no poison can come (React lit in `A2`; the bot itself skips it); and the tip "Select an unlocked card to replace it" shows even when every card is locked.
- **Inspection never grants targeting:** tested. After Deep Breath, a peeked card stays untargetable by every answer (`tests/game/responseStudy.test.ts`). Arcane Note may target a hidden slot by design, peeked or not.

| Card | Normal effect | Reaction | Target | Cost |
| --- | --- | --- | --- | --- |
| Stonewall | Gain 5 shield | Reduce a locked attack by 6 | A revealed attack | 1 |
| Shatter | Remove the rival's shield, deal 2 | Cancel a locked card that grants shield | A revealed shield card | 1 |
| Counterpoint | Deal 2, gain 2 shield | Copy a locked 1-cost card | A revealed 1-cost card | 1 |
| Antidote | Remove up to 3 own poison, restore 2 | Prevent new poison this round | None (always legal with reserve) | 1 |
| Deep Breath | Draw 2 (activated in planning) | Inspect their original plan | None; needs a hidden card | 1 |
| Arcane Note | Draw 1, deal 1 (activated in planning) | Reveal and lock a hidden card | A hidden slot | 1 |

**Mock-up (proposal only, not built).** Same symbol and words in both phases; shows what *you* hold, never what the rival has.

```
PLANNING                                        AFTER REVEAL
┌──────────────┐                                ┌──────────────┐
│1 Stonewall   │                                │1 Stonewall   │
│ [art]        │                                │ [art]        │
│ Gain 5 shield│  ← ordinary text stays          │ Gain 5 shield│  ← same face, no text swap
├──────────────┤                                ├──────────────┤
│⚡REACT 1      │  ← persistent strip             │⚡REACT 1      │
│ −6 to 1 attack│    (same wording both phases)  │ −6 to 1 attack│
└──────────────┘                                └──────────────┘
 queued tile: small ⚡ corner mark                [ React → Heavy Swing ]  ← names the valid target(s),
 energy row: "1 kept for ⚡Stonewall"              rival tiles it can hit get a gold ⚡ outline at once
                                                 disabled: "⚡ No attack revealed" / "⚡ Rival can't poison"
                                                 ordinary replacement stays "Replace" on the card body
```

### B. Does reserving pay? (16 ordered matchups × seeds 1–45, 720 duels per arm, seat one vs the flexible rival)

Baseline reproduced exactly: `study.ts` fixtures give 184 wins, 352 draws, 3,009 rounds (also a test). Every arm uses the same decks, seeds, rival pilot, draw rule (`botPlan`'s), revision (`revise`) and response automation.

| Arm | W / D / L | Double KO | Safety stops | Median rounds | Reached 6 / 8 energy | Results changed vs arm 2 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 Spend-first (study search) | 261 / 358 / 101 | 358 | 0 | 4 | 585 / 6 | 205 |
| 2 Flexible pilot, existing `decide` (contextual) | 183 / 349 / 188 | 349 | 0 | 4 | 620 / 20 | — |
| 2b Flexible score, study search | 246 / 356 / 118 | 356 | 0 | 4 | 592 / 8 | 171 |
| 3 Selective hold (study search) | 258 / 355 / 107 | 355 | 0 | 4 | 588 / 7 | 208 |

Every draw was a double knockout; there were no safety stops. Selective hold chose to hold in 226 of 2,879 rounds (8%) and its held answer then had a target in 172 (76%). Spend-first vs selective hold is the matched comparison (same search, same score apart from the hold value): +3 wins for spending.

Where seat one's energy went (rounds):

| Arm | Hand emptied | Energy exhausted | Reserve left | … no affordable response | … response, no target | … legal pass | Reserve by choice / forced | Ordinary revisions | Draw-responses spent as draws |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 Spend-first | 548 / 2,873 | 2,711 | 162 | 162 | 0 | 0 | 0 / 170 | 76 | 626 |
| 2 Flexible | 647 / 3,007 | 2,481 | 526 | 340 | 33 | 153 | 321 / 662 | 132 | 670 |
| 3 Selective hold | 568 / 2,879 | 2,610 | 269 | 231 | 35 | 3 | 131 / 382 | 99 | 627 |

"By choice" means an ordinary card that still fit was kept back; "forced" means nothing in hand fit the leftover energy. Most legal passes in arm 2 are Antidote with no poison coming.

Per response card, selective hold (arm 2 in brackets):

| Card | In hand (rounds) | Held with energy | Legal target | Activated | Changed the impact |
| --- | --- | --- | --- | --- | --- |
| Stonewall | 1,180 (1,258) | 60 (21) | 47 (14) | 47 (14) | 47 (14) |
| Counterpoint | 1,322 (1,367) | 126 (56) | 56 (27) | 52 (27) | 41 (18) |
| Shatter | 913 (983) | 13 (1) | 1 (0) | 0 (0) | 0 (0) |
| Antidote | 648 (694) | 30 (196) | 23 (201) | 6 (5) | 6 (5) |
| Arcane Note | 942 (968) | 112 (255) | 110 (252) | 110 (252) | 2 (0) |
| Deep Breath | 929 (969) | 73 (258) | 41 (185) | 41 (185) | 0 (0) |

"Changed the impact" re-resolves the round without that reaction. Information reactions change no totals by themselves (Arcane Note counts only if a later answer hit the card it exposed). Spend-first held no answers at all.

### C. Forks: play the answer, or hold it (hindsight, not a policy)

For every flexible-pilot round where seat one had an answer in hand: the strongest legal plan that plays it vs the strongest that keeps it with enough energy. Same pre-reveal state and random streams; both sides revise from their own view; the rest of the duel uses the flexible pilots.

| Answer | Forks | Held answer found a target | Round swing better / worse | Duel better / same / worse |
| --- | --- | --- | --- | --- |
| Stonewall | 1,258 | 719 (57%) | 292 / 678 | 61 / 1,021 / 176 |
| Counterpoint | 1,367 | 404 (30%) | 126 / 983 | 43 / 1,093 / 231 |
| Shatter | 983 | 139 (14%) | 63 / 696 | 21 / 794 / 168 |
| Antidote | 694 | 105 (15%) | 107 / 359 | 32 / 586 / 76 |

- **Guided seed 37** (Workshop vs Fortress, round 1): Heavy Swing + Stonewall as shield → 37 / 37 health; Heavy Swing, hold Stonewall, react on Heavy Swing → 38 / 37. Both win.
- **A missed target:** Workshop vs Workshop seed 2 round 3: holding Shatter found no shield to cancel, and the duel went from a double knockout to a loss.
- **Holding saves the duel:** Workshop vs Workshop seed 1 round 3: playing Haymaker + Stonewall lost; holding Stonewall and reacting to the rival's attack turned it into a double knockout.
- **Shatter vs shields** (my Heavy Swing; health lost me / rival): against Guard Up, no answer 0/4, Shatter reaction 0/8, Shatter as a card 0/10. Against Guard Up + Ramplate: 4/4, 0/8, 4/10. Against Stonewall + Ramplate: 5/3, 0/8, 5/10. My own Guard Up instead: 0/4, 0/4, 1/3.
- **Draws consume the response:** Deep Breath and Arcane Note are physical draw cards. The shared draw rule activates them in planning whenever the ordinary hand cannot use the energy (626 to 670 times per arm), and an activated card can no longer react.
- **Double knockouts:** 349 in arm 2. In 47 (13%) at least one legal final-round plan (every legal plan was tried) left seat one alive; in 37 (11%) a surviving plan also used an answer.
- **Selection bias and pilot limits:** forks exist only where both plans were legal; the strongest-spend rule is a simple heuristic; the rest of each duel is played by `decide`, which this study shows is a weak search. Read these as directions, not exact values.

Tests (`tests/game/responseStudy.test.ts`, 4): baseline reproduction, determinism per arm, plans unchanged when the rival's hidden hand and pile differ, and inspection never granting targets.

### Secondary: Burst vs Finisher against Fortress (seeds 1–45, flexible pilots)

Meteor Strike was drawn in 45 of 45 duels, affordable while in hand in 24, and played in 7. The result differed from Burst on the same seed in 4 duels (win→loss 1, win→draw 1, draw→loss 2). No tuning conclusions.

### Playable examples (practice, existing controls)

Open `/?stacks` in dev, press F12 and run one line, then play with the mouse:

1. `const s = game.scene.getScene('stack-practice'); s.decks = ['Workshop','Fortress']; s.seed = 37; s.keepOne = false; s.startDuel(false);` Queue Heavy Swing, Reveal & reserve 1, then React on Stonewall and click Oliver's Heavy Swing. Note Antidote's React is also lit though Oliver has no poison.
2. Same line with `['Workshop','Venom']` and seed `7`: queue Ramplate and Guard Up, reveal. Stonewall says "No locked attack" and the tip says no valid reaction.
