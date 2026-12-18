# 004 · Adapt: does seeing their plan change mine?

| | |
| --- | --- |
| Status | **Building** |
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

## Results

Pending.
