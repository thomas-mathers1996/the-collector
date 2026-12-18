# 004 · Adapt: does seeing their plan change mine?

| | |
| --- | --- |
| Status | **Ready for review** |
| Planned and reviewed by | GPT |
| Built by | Claude |
| Decides | Tom |
| Branch | `claude/adapt`, from `claude/response-study` at `50b229d` |
| Approved | 2026-12-18 by Tom, with the transfer of `duel.ts`, `whole.ts` and `planning.ts` |

## Brief (as approved)


Tom authorises this development-only prototype by sending the approval message. GPT designs and reviews. Claude implements, tests and reports. Tom decides what ships. Preserve previous experiments. No merge.

### Setup and scope

Read AGENTS.md, CLAUDE.md, relevant area guides, docs/OWNERSHIP.md, docs/ROADMAP.md, docs/COMBAT_REINVENTION.md and Brief 003. Follow UI and art guides. Use a separate Claude worktree on claude/adapt from claude/response-study (50b229d). Confirm ancestry. Follow the repository claim-first, checks, push and draft PR rules. Move relevant Claude claims from 002/003, claim new study/test files and record Tom's limited transfer of src/game/reinvention/duel.ts, whole.ts and planning.ts from GPT if needed. Leave the rest of GPT's areas alone. Store this brief and results in docs/briefs/004-adapt.md. Update roadmap. Do not assume earlier briefs are marked Complete.

Only development practice at /?stacks. No changes to production combat, card pool, collections, tournament, saves, Combat Lab or economy. Reuse art and the same resolver for playback and simulations. No new dependencies. Preserve the 003 baseline and original guided duel.

### Deliver three easy choices

1. Original — existing reserve and reactions, 40 HP, current ramp. Preserve Original's behaviour and Fresh Five default.
2. Adapt — 40 HP and current ramp, Keep One default. Fresh Five selectable.
3. Adapt Long — identical to Adapt except starting and maximum HP are 60.

Let Tom replay a fixed seed with one click across modes. Keep deck choices and explicit hand rule when comparing. Provide a matched Fresh Five comparison so hand retention cannot explain a mode difference. Keep the menu simple. No console or seed entry needed. A same seed guarantees the same opening for identical decks, not identical later draws after decisions diverge.

### Adapt rules

- Plan normally. No dedicated reaction abilities, payment, reserve, targeting buttons or changing text. All existing dual-purpose cards retain their ordinary effects. Draws still resolve immediately, cost energy, lock at the front and cannot be activated after reveal. Keep Flicker, Grow, powers, poison and simultaneous impact.
- Reveal once using existing lock logic. Expose both original stack lengths and locked slots, highest ordinary cost first with current tie selection, plus one ordinary lock per two extra cards drawn rounded up. Freeze the public reveal for both players. Show the reveal even if there is no choice.
- Adapt on the same board. Click or drag to replace and rearrange unlocked cards. Use the existing legal() contract, including fixed lock indices, original plan budget after draws, printed cost ceiling, physical copies and Flicker's up-front cost. No spending uncommitted energy. No added fixed-length rule. Empty or fully locked submissions stay fixed. Allow undo back to the original plan. Changes stay private until both finish. One Clash button accepts an unchanged or revised plan.
- If no distinct legal alternative exists, show the reveal briefly and advance without an extra confirmation. Preserve Step playback and let the rival adapt independently. Check all legal alternatives, including reorder-only changes. Never auto-advance just because the bot thinks changes are pointless.
- Use the same card wording throughout. Mark locked and editable cards clearly and show the reason for an illegal swap. Indicate when a condition is active and highlight the public card that triggered it. Keep health, shield, poison, forecast, damage feedback and replay controls from 002. Parameterise max HP throughout, including healing cap, bar, text, forecasts and bot evaluation. Do not mutate global RULES.

### Small interactive test deck

Leave existing decks selectable without modification. Add one practice-only Workshop variant, available in all modes for matched comparisons. Replace Counterpoint, Antidote and Shatter respectively with these ordinary one-cost cards. Use distinct names and existing placeholder art. These provisional values are for testing.

- Riposte (skill) — Gain 3 shield. If the rival revealed an attack, deal 4 damage.
- Ambush (attack) — Deal 3 damage, plus 3 per draw card the rival activated this round.
- Brace for Impact (skill) — Gain 2 shield plus the energy cost of the rival's most expensive revealed card.

Use the frozen initial public reveal, including locked draw activations. Count cards activated, not cards drawn. Only a printed attack type qualifies for Riposte. Multiple attacks trigger it once per Riposte. Empty reveal means zero bonus. No bonus from later private edits or additional Original-mode information. Apply at the card's normal sequence position and use existing trigger rules. Before reveal display conditions without leaking outcomes. No extra targets, currencies or prompts.

Provide two one-click deals with the same player opening, one facing a large revealed attack and one facing a different threat. Make a legal, meaningful swap possible in both. Prefer real seeded openings. Clearly label scripted teaching fixtures if used and exclude them from study results. Demonstrate an actual trade, e.g. taking less damage versus pushing for lethal. No tutorial that dictates the choice.

### Study

First isolate the rules. Use the 003 ordered deck fixtures with Fresh Five, 40 HP and standard ramp. Compare Original, Adapt and Adapt with revisions disabled after reveal. Then test the interactive variant in all three under matched conditions. Separate adding cards from changing rules. Run a Keep One check on the interactive variant. Same pilot quality, draw and carry policy, seed mapping and search budget across arms and seats. Keep the original bot available as baseline. Use improved study search for both players in matched runs. Respect hidden information. Use the same visible-state evaluation before and after reveal except for newly public facts. Explain approximations and cap costly searches transparently. No perfect-information selection.

Then compare Adapt at 40, 60, 80 HP with the standard 3–8 ramp and 60 HP with 3,3,4,4,5,5… capped at 8 before Grow adjustments. Only 40 and 60 standard need playable presets. Use matched seeds, include Finisher vs Fortress, keep other variables fixed. Start with a small smoke batch and scale to 45 seeds per matchup where feasible. No trio sweep. Report actual denominators and avoid tuning to these seeds.

Report compactly
- W/D/L, double KOs separately from safety stops, median and p90 rounds, fraction reaching six/eight energy. For Meteor report drawn, affordable, used and results against paired Burst.
- Of all rounds, how often could a player legally change anything, did they change, and did that change matter? Separate reorder, replacement and cosmetic changes. Compare the revised turn against the frozen original with the same final rival plan. Report HP, shield, poison, powers or survival changes separately from whether the change helped. Include cases where holding the original plan was better. Record no-choice skips and whether cheap placeholder commitments bypass meaningful planning.
- Give three reproducible examples and explain search limits. Investigate 6–9 rounds and under 10% double KO as aspirations only. No caps, forced tiebreaks, extra restrictions or tuning changes to hit targets.

### Check and hand back

Test legality, draw locks, duplicate cards, empty plans, tied costs, one-sided auto-advance, unchanged plans, undo, hidden information, condition timing, HP/healing/forecast parity, Keep One, and Original regression. Run repository checks and browser smoke tests including repeated transitions and both guided comparisons. Return a working link, two quick instructions, screenshots, branch/SHA, draft PR or blocker, checks and a compact result table. Separate inherited PR changes. Mark Ready for review. Stop for Tom and GPT review.

## Results (Claude, 2026-12-18)

Status: **Ready for review**. Development practice only (`/?stacks`). No production combat, card pool, collection, tournament, save, Combat Lab or economy changes. Original is unchanged and stays the default.

### How to play the comparison

`npm run dev` in this worktree, open `/?stacks` (on Tom's PC the session left it running at http://localhost:5191/?stacks).

1. **Adapt deal A · big attack** and **Adapt deal B · draw engine** (menu, bottom row) deal the same opening (seed 36, Tactics deck) against Oliver, who reveals Heavy Swing, and against Luna, who activates Arcane Note and reveals Counterpoint and Flicker. Play Heavy Swing + Guard Up, reveal, then select Guard Up and click Riposte, Ambush or Guard Up again. Deal A: Riposte ends round one 32 / 29, Guard Up 33 / 33. Deal B: Ambush 32 / 33, Riposte 35 / 35, Guard Up 36 / 39. Real seeded openings, not scripted fixtures.
2. **Mode** cycles Original · 40 HP, Adapt · 40 HP, Adapt Long · 60 HP. **Replay seed N** replays the current seed, decks and hand rule in the chosen mode, and the end screen has **Same seed · (other mode)** buttons. Adapt defaults to Keep one until you pick a hand rule yourself; set Fresh five for a matched comparison. The guided duel is always Original.

### What changed

- `duel.ts`: a `Setup` (mode, max HP, ramp, search, revise) with `ORIGINAL`, `ADAPT`, `ADAPT_LONG`; the slow ramp; `plans()` and `revisions()` (every legal pre-reveal plan, every legal revision under the lock, original first); `revealBoth`; `Duel` takes a setup and reports `canAdapt`, `adapted` and the frozen reveals. The original local search is still the default bot.
- `whole.ts`: the frozen public reveal (`freeze`, `Turn.seen`), condition bonuses at the card's own step (`Cue.bonus`), max HP in the resolver.
- `planning.ts`: Riposte, Ambush and Brace for Impact (practice only, existing art), `condition()`, and `whyIllegal()` reasons ("Needs 7 energy. Your revealed plan committed 3", "Locked cards stay in place", "… costs more than your highest locked card (2)", "You only hold so many copies").
- `scene.ts`: mode, replay and deal buttons; Adapt screens (01 PLAN, 02 ADAPT, Clash, Undo changes, budget left, no React or reserve, card text never changes); conditions shown as "Active · +4 damage" or "Not active" with the triggering rival card outlined and marked "→ Riposte"; a fully locked or no-alternative plan shows the reveal for 1.5 s then clashes. `StackPanel` and `project()` take max HP.
- Tactics deck: Workshop with Counterpoint → Riposte, Antidote → Ambush, Shatter → Brace for Impact. All existing decks are unchanged.

### Study

Reproduce: `npx tsx src/game/practice/adaptStudyRun.ts` (45 seeds, about 30 s; `… 2` for a smoke batch). The original bot still reproduces brief 003 exactly (184 / 352 / 3,009). Matched arms use the full study search for both players: every legal plan before reveal and every legal revision after it (cap 4,000, never reached in 46,854 searches), scored with the existing one-round evaluation from the player's view (hidden cards as Jabs, conditions only after reveal). It does not look ahead or model the rival's revision. W/D/L is seat one; every draw was a double knockout; there were no safety stops.

**1 · Rules only** (16 ordered matchups × 45 seeds = 720, Fresh five, 40 HP, standard ramp)

| Arm | W / D / L | Double KO | Median / p90 rounds | Reached 6 / 8 energy |
| --- | --- | --- | --- | --- |
| Original, original bot (baseline) | 183 / 349 / 188 | 349 (48%) | 4 / 5 | 620 / 20 |
| Original, full search | 169 / 379 / 172 | 379 (53%) | 4 / 5 | 555 / 5 |
| Adapt, full search | 150 / 427 / 143 | 427 (59%) | 4 / 5 | 537 / 8 |
| Adapt, no revisions | 164 / 407 / 149 | 407 (57%) | 4 / 5 | 517 / 8 |

| Arm (player-rounds) | Could change | Changed | Reorder / replace | Cosmetic | Helped / hurt / mixed | Survival flipped | Placeholder lock / then changed |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Original, full (5,606) | 5,012 (89%) | 180 (3%) | 0 / 180 | 28 | 90 / 34 / 28 | 26 | 417 / 2 |
| Adapt, full (5,590) | 5,146 (92%) | 167 (3%) | 0 / 167 | 28 | 81 / 35 / 23 | 24 | 351 / 1 |

**2 · Cards vs rules** (seat one Workshop or Tactics vs the four decks, 180 games each, Fresh five, 40 HP)

| Arm | W / D / L | Changed rounds | Helped / hurt |
| --- | --- | --- | --- |
| Original · Workshop | 38 / 103 / 39 | 50 of 1,440 | 28 / 5 |
| Original · Tactics | 55 / 84 / 41 | 127 of 1,452 | 78 / 14 |
| Adapt · Workshop | 37 / 116 / 27 | 41 of 1,438 | 19 / 8 |
| Adapt · Tactics | 59 / 87 / 34 | 138 of 1,454 | 89 / 20 |
| Adapt, no revisions · Workshop | 40 / 116 / 24 | — | — |
| Adapt, no revisions · Tactics | 48 / 90 / 42 | — | — |
| Adapt · Tactics · Keep one | 51 / 104 / 25 | 116 of 1,368 | 63 / 7 |

**3 · Adapt health and ramp** (720 games each, plus Burst and Finisher vs Fortress, 45 each)

| Arm | W / D / L | Double KO | Median / p90 rounds | Reached 6 / 8 | Meteor drawn / affordable / used | Finisher vs paired Burst |
| --- | --- | --- | --- | --- | --- | --- |
| 40 HP | 150 / 427 / 143 | 59% | 4 / 5 | 537 / 8 | 45 / 17 / 15 | 10 changed (win→draw 7, draw→loss 3) |
| 60 HP | 186 / 338 / 196 | 47% | 5 / 6 | 720 / 142 | 45 / 33 / 32 | 14 changed, mixed |
| 80 HP | 257 / 238 / 225 | 33% | 6 / 7 | 720 / 398 | 45 / 42 / 42 | 6 changed, mostly to draws |
| 60 HP, slow ramp | 238 / 263 / 219 | 37% | 6 / 7 | 179 / 0 | 45 / 12 / 8 | 14 changed, mostly worse |

### What it shows

1. **The Adapt rule alone does not create choices with these decks.** A legal change existed in about 9 of 10 player-rounds, but the full-search pilot changed only 3% of them and the change mattered in about 2%. Double knockouts rose (379 → 427 of 720), and revisions themselves added 20 (407 → 427). Only a few cards in the four decks are worth more after seeing the rival's plan.
2. **Cards that read the reveal do.** Tactics roughly triples changed rounds (41 → 138), the changes helped four times as often as they hurt, and revisions are worth +11 wins to Tactics (48 → 59) but nothing to Workshop (40 → 37). The interaction comes from the cards, not from the rule.
3. **Health moves length, not the knockout problem.** 60 HP gives 5 / 6 rounds and 47% double KOs; 80 HP 6 / 7 and 33%; 60 HP slow 6 / 7 and 37% but nobody reaches 8 energy. None is near the 6–9 rounds and under-10% aspiration. More health makes Meteor usable (15 → 32 → 42 uses).
4. **Placeholders don't bypass planning.** Cheap one-cost locks happen (351 of 5,590), but the cost ceiling then limits replacements to one-cost cards, and the pilot almost never revised after one (1).
5. **No reorders.** The search keeps the original on ties and never found a reorder worth more under its one-round score. Reorders matter only for Flicker, Ramplate, Echo Pulse and Powers.

Ambiguous: one-round scoring, no model of the rival's revision, and a bot that never bluffs. Human players may value a change differently. Seat-one W/D/L is not balance: both seats use the same pilot.

**Examples** (reproduce with `play([...], seed, { ...ADAPT, search: 'full' })` in `adaptStudy.ts`):

- Survival: Workshop vs Workshop, seed 17, round 3, seat two: Counterpoint + Haymaker → Guard Up + Haymaker kept seat two alive.
- Helpful swap: Workshop vs Workshop, seed 16, round 4, seat two: Counterpoint → Quick Jab dealt 2 more.
- Original was better: Workshop vs Workshop, seed 6, round 4, seat one: Shatter → Antidote let the rival keep 2 health.

### Checks

Typecheck, lint, 601 tests and the build pass. New `tests/game/adapt.test.ts` (11): lock legality and reasons, tied costs, copies, empty and fully locked plans, draw locks, no reactions in Adapt, one-sided auto-advance, hidden-information independence, condition timing and frozen reveal, max-HP healing, forecast and bot, slow ramp, Original guided 38 / 37 regression, private revision against the same reveal, determinism, Keep one. Browser (Edge, 24 checks, run twice, all pass): guided duel unchanged, Original still has React and Dual purpose, Adapt defaults, deals A and B (same opening), swap, illegal-move reason, Undo, summary, no-choice auto-advance, Adapt Long 60 / 60, steady object counts over repeated starts, no page errors.

**PR:** compare `claude/response-study...claude/adapt` for brief 004 alone. Against `main` the PR also carries briefs 001–003 and GPT's unmerged Combat Lab and reinvention branches.
