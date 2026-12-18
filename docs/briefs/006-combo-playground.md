# Brief 006 — Combo Playground

| Field | Value |
| --- | --- |
| Status | **Ready for review** |
| Approved by | Tom, 2026-12-18 |
| Branch | `claude/combo-playground`, from `claude/enemy-intent` at `768357a` |
| Builder | Claude |
| Reviewer | GPT |

Tom approved a single-player experiment. GPT plans and reviews. Claude implements, tests and runs the build. Tom makes final decisions. The question is whether discovering a combination makes you want to change your deck and immediately play again. Test it with real card choices and immediate consequences. No multiplayer implementation.

## Delivery boundaries

Read AGENTS.md, CLAUDE.md, docs/OWNERSHIP.md and applicable area, UI and art guides. Start an isolated claude/combo-playground worktree from claude/enemy-intent (768357a). Check ancestry and active claims. Transfer only needed Claude claims from 005, including the practice menu entry, docs/briefs/ and docs/ROADMAP.md. Claim a new isolated practice module and corresponding tests before writing them. Respect the 003 study exception and GPT claims. Follow repository checks before every commit, push, and open a draft PR per repository rules. Identify inherited changes. No merge. Store this brief and results in docs/briefs/006-combo-playground.md and update roadmap. Leave earlier statuses alone.

Stay behind the development-only /?stacks entry. Preserve Intent, Sequence, Adapt, Original and their studies. No changes to production combat, collection ownership, economy, packs, saves, tournament or shared card definitions. Reuse existing textures with legible names and consistent icons. No new dependencies. Use the existing pure engine and helpers where compatible. Put experimental rules in a pure, seeded TypeScript module independent of Phaser. Keep the presentation driven by the same events and state used by tests and simulations.

## What Tom plays

- Prominent Combo Playground entry. Immediate choices to try a combo or build a deck. Include three one-click teaching hands below and three editable, normally shuffled starter decks of about 15 cards each. Clearly label demonstrations and their preloaded Powers. Real matches begin with no preloaded effects.
- Open sandbox collection with all 24 cards below plus familiar basics such as Quick Jab, Guard Up, Heavy Swing, Deep Breath, Venom Needle, Bitter Brew, Ramplate and Haymaker. Keep original ordinary effects and costs for imported basics. No reaction or Adapt abilities. Use two or more distinct existing rival decks, e.g. Fortress and Venom, with full visible intent. Keep rivals on understood ordinary card rules. Exclude incompatible cards or document their practice mapping. No silent no-ops.
- Browse by effect, inspect cards and add/remove duplicates quickly. Show quantities, total cards, energy costs and concise descriptions. Allow any nonempty sandbox deck. Handle small decks and empty piles gracefully. No ownership requirements, forced archetypes, copy limits or mandatory three-card selection. Preserve edits in memory between duels. Rematch same seed, new shuffle and Edit deck all one click away. Allow reset to a starter without accidentally losing a custom deck.
- Default 80 HP both, five cards, discard unplayed hand at end of turn. Choose Fixed 3 or Ramp 3/4/5/6/7/8 then 8, default Ramp. Same-seed restart between settings. Reset energy each player turn. Bonus energy may exceed the normal allocation and expires with the turn.
- Rival chooses an ordered legal plan before player input. Show all cards, order and effects. No peeking, replanning or hidden responses. Player plays one card at a time. Pay, resolve all triggered effects, restore input with the updated hand. Clicking a card has immediate consequences. No stack submission, second decision phase, reserved energy or mandatory autoplay. End Turn is always available between actions. No confirmation ritual. Opponent executes its surviving plan in order if alive. Stop at lethal. No simultaneous paired resolution in this prototype.
- Shield persists through the opponent's turn and expires at the start of its owner's next turn, subject to Iron Memory. Apply poison through shield at the end of the poisoned side's turn and decay by one. Cap healing at max HP. Give both combatants clear HP, shield, poison and Power indicators. Use draw and discard piles, seeded reshuffling on exhaustion. A played non-Power goes to discard after its action chain. Active Powers leave circulation. Empty draw/discard means draw as many as possible. No hard hand size limit. Make large hands navigable.
- Keep a stable board. Show direct damage and blocked hits at the target, draw cards into hand immediately, animate a trigger at its source, briefly name the cause, and show the updated result. Example “Living Armour · 4 hits · 12 damage”. Distinguish poison, shield, healing and damage. Let long chains play quickly or finish instantly without changing the outcome. Provide a compact optional breakdown of the last play. Do not bury the hand under logs, popups or debug controls. Show unplayable reasons and prevent stale/double input.

## Provisional sandbox collection

Costs are energy. Powers stay active and stack independently. Everything else is a normal one-use play that goes to discard. These numbers are experiment defaults. Use plain card text in the UI.

| Card | Cost | Kind | Effect |
| --- | ---: | --- | --- |
| Living Armour | 1 | Power | Whenever you gain shield, deal half that gain as damage, rounded down per gain. |
| Fortress | 2 | Power | Double each shield gain. |
| Rapid Guard | 1 | Skill | Gain 3 shield four times. |
| Shield Bash | 1 | Attack | Spend all your shield. Deal that much damage. |
| Flurry | 1 | Attack | Deal 2 damage five times. |
| Aftershock | 1 | Power | Each hit printed on an Attack deals 1 extra damage. |
| Overcharge | 1 | Skill | Double the damage of your next Attack this turn, including every hit. |
| Blood Battery | 2 | Power | Gain 1 energy after every fifth unblocked hit you deal this turn. |
| Second Wind | 1 | Power | Draw one card after every third card you play this turn. |
| Brainwave | 1 | Skill | Draw three cards. |
| Hoarder | 1 | Attack | Deal 2 damage for every other card currently in hand. |
| Unstable Reactor | 1 | Power | When paying for a card takes your energy from positive to zero, deal 5 damage. |
| Chain Reaction | 1 | Power | Whenever you apply poison, deal damage equal to the amount added. |
| Needle Rain | 1 | Attack | Apply 1 poison three times. |
| Toxic Bloom | 2 | Skill | Double the opponent's current poison. |
| Venom Rush | 1 | Attack | Deal damage equal to enemy poison, then remove that poison. |
| Echo | 1 | Skill | Repeat your next Attack this turn for free. |
| Mirror Ink | 1 | Skill | Add a temporary copy of the last Attack you played this turn to hand. |
| Recycling | 1 | Power | Gain 1 shield for each card you deliberately discard during your turn. |
| Rummage | 0 | Skill | Choose another hand card to discard, then draw two. |
| Desperate Bargain | 0 | Skill | Lose 3 HP. Gain 1 energy. |
| Second Chance | 1 | Skill | Restore 5 HP. Draw one card. |
| Red Ink | 1 | Power | Whenever a card costs you HP, gain 4 shield. |
| Renewed Strength | 1 | Power | Whenever you actually recover HP, deal that much damage. |

## Resolution contract

- Attribute every event to actor, source card instance, affected combatant and parent action. Keep owner and target distinct so future ally triggers can reuse the model. No networking or ally UI.
- Validate targets, energy and prerequisites before committing. Mirror Ink needs a previous Attack. Rummage needs another card and allows cancelling selection without cost. Mark temporary copies clearly. They cost the printed amount and vanish on play or leaving the hand. Distinguish deliberate discards from cleanup, Powers entering play and playing a card.
- Use deterministic event ordering, never recursive UI callbacks. Pay once, resolve existing payment triggers, then printed effects in order. Finish consequences of each hit/gain before the next. Apply additive hit bonuses before multipliers. Trigger Powers in activation order. Resolve Echo repeats after the original, then after-play triggers. Count actual card plays including Powers; free Echo repeats copy printed Attack effects with the same hit modifiers, no extra payment, play count or repeat scheduling. Multiple Echo charges add one repeat each. Mirror Ink creates a separate playable card. Reset pending modifiers and turn counters at turn end. Blood Battery counts separate HP-damaging hits including triggered damage, excluding poison ticks and HP costs. Aftershock modifies printed hits and never generates its own hit. Overcharge doubles direct Attack hits only. All shield gains are separate. HP costs bypass shield and can kill. Stop immediately upon lethal. Powers see events only once active.
- Protect the app from accidental automatic loops. Use acyclic trigger definitions where possible. Detect repeated automatic states including pending work, and guard pathological execution with a recoverable diagnostic and rollback to the last player choice. Do not impose gameplay damage, card-count or combo caps. Large finite combos must complete, including in fast playback. Let the player manually stop or restart. A new voluntary play is a new action.
- Resolve ambiguous details consistently and document them. Do not silently simplify cards or retune the player between energy comparisons.

## Three playable teaching hands

Use normal card logic, 80 HP unshielded rival, 3 starting energy, and label all setup. No scripted damage, auto-play or mandatory sequence. Permit experimentation and reset.
1. Living Armour and Fortress active. Play Rapid Guard for 24 shield and 12 damage. Try Shield Bash afterwards for 24 more damage at the cost of all protection.
2. Aftershock and Blood Battery active. Echo → Overcharge → Flurry delivers ten hits of 6, deals 60 and returns 2 energy. Include a playable follow-up so the refund matters.
3. Recycling, Fortress and Living Armour active. Rummage discards a chosen spare to gain 2 shield and deal 1, then draws two. Place Desperate Bargain and Red Ink on top in this demo. Playing Red Ink then Bargain costs 3 HP, gives 1 energy, gains 8 shield and deals 4 through Living Armour. Make the cross-deck discovery visible.

## Verification and handover

- First verify a vertical slice with immediate plays, first teaching hand, working enemy turn and deck editing. Continue through all 24 cards and the remaining hands within this assignment.
- Test exact demo totals, draw/reshuffle, copies, targeting cancellation, discard cleanup, poison, healing, energy boundaries, Powers, lethal interruption, overflow hands and event attribution. Compare normal and instant final states. Force an artificial automatic loop in a test and stress a large finite chain. Verify enemy plans stay fixed, restart determinism, sandbox isolation and prior prototype smoke checks.
- Compare Fixed 3 and Ramp on identical starters and seeds against two rivals, ideally 30 seeds per pairing. Use a modest deterministic pilot that can set up Powers, play follow-ups and end a turn. Report pilot limitations. Measure median rounds, plays and distinct triggered cards per turn, dead hands, resource loops, chain lengths and outcome counts. Separate pilot timeouts from actual draws. No exhaustive search, balance sweep or claims about fun from win rate.
- Verify in browser, inspect legibility at the actual window size and give Tom a working link, three quick click paths and screenshots or a short clip. Report branch, SHA, draft PR or specific blocker, checks, findings and deviations. Mark Ready for review and stop for Tom and GPT.

## Results (Claude, 2026-12-18)

Status: **Ready for review**. Development practice only: `/?stacks`, then **< Combo Playground** (gold button, top left of the practice menu). Intent, Sequence, Adapt, Original, the guided duel and their studies are unchanged (their tests pass and the browser regression opens them). No production engine, content, collection, economy, pack, save or tournament change, no shared card definition touched, and no new dependencies.

### How to play

`npm run dev` in this worktree and open `/?stacks` (on Tom's PC this session left it at http://localhost:5193/?stacks), then **< Combo Playground**.

1. **Try a combo:** one click on **Try it** under any of the three teaching hands. Each says which Powers are preloaded. Hand 1: Rapid Guard (24 shield, "Living Armour · 4 hits · 12 damage"), then Shield Bash for 24. Hand 2: Echo, Overcharge, Flurry (ten hits of 6, 60 damage, 2 energy back), then Heavy Swing with the refund. Hand 3: Rummage a spare (Esc or a second click on Rummage cancels for free), then Red Ink and Desperate Bargain (3 health becomes 8 shield and 4 damage).
2. **Play a duel:** pick a deck (Bulwark, Barrage, Blood & Venom or Custom), a rival (Fortress or Venom) and Fixed 3 or Ramp, then **Start duel**. Click a card to play it at once; **End turn** (or E) lets the rival play its shown plan. The top bar switches Fixed 3 and Ramp on the same seed, and **Same seed**, **New shuffle**, **Edit deck** and **Restart** are one click away; so is Speed (Normal, Fast, Instant) and the Breakdown panel.
3. **Edit deck:** filter by Shield, Hits, Poison, Health, Cards or Basics; hover a tile to inspect the card, + and − change copies, and the right panel shows the total, the cost curve and the list. Edits stay in memory for the session; **Reset to starter** (or **Clear deck** for Custom) needs a second click.

### What was built

- `src/game/combo/cards.ts`: the 24 new cards as written in the brief, the eight basics with their ordinary costs and effects, and the rivals' remaining ordinary cards. Three 15-card starters that together hold all 24 new cards. Card faces reuse existing art and frames.
- `src/game/combo/rules.ts` (pure, seeded, Phaser-free): turns, piles, seeded reshuffles, the rival's committed plan and one resolver for both sides. Every action returns a new game plus events; each event names its actor, target, source card instance and parent event, and carries both sides' numbers just after it. The screen, tests and study read the same events.
- `src/game/combo/ComboScene.ts`: the home screen, the duel and the deck editor. Playback walks the events: the played card is shown beside the board; hits, blocks, shield, poison, healing and costs float at the side they change in their own colours; a Power's chip lights and names itself when it triggers; the middle tallies each cause ("Living Armour · 4 hits · 12 damage"). The hand is locked until the chain finishes, and Esc or **Finish now** completes it instantly on the same final state.
- `src/game/combo/pilot.ts` and `studyRun.ts`: the study.
- `src/game/reinvention/scene.ts`: only the new menu button and scene registration.

### Turn and resolution rules as built

- **Round:** the rival draws five and commits an ordered plan from its own cards and the public board (shown in full, with today's numbers). The player's shield expires (the rival's Iron Memory keeps half of its own), energy resets to the allocation (Fixed 3, or Ramp 3, 4, 5, 6, 7, then 8), and the player draws five. The player plays any number of cards one at a time, then ends the turn: the hand is discarded (copies vanish), poison ticks through shield and decays by one, bonus energy expires. The rival then plays its plan in order, skipping (and saying so) any card it can no longer pay for, and the same cleanup applies to it. Lethal stops everything at once.
- **One play:** take the card from the hand, count the play, pay once, then any payment triggers (Unstable Reactor), then the printed effects in order, then Echo repeats, then after-play triggers (Second Wind, the rival's Spore Engine), then the card goes to discard (a Power stays active; a copy vanishes). Each hit or gain finishes all its consequences before the next starts (a depth-first task stack, no recursion). Powers trigger in activation order.
- **Ambiguous details, resolved one way and documented:**
  - A Power becomes active as its own play resolves, so it never sees its own payment or play. Second Wind counts every play this turn, including those before it entered.
  - Aftershock adds 1 to every printed Attack hit, before Overcharge doubles it. A printed hit of 0 (Shield Bash with no shield, Ramplate or Venom Rush at 0) still deals Aftershock's 1. Triggered damage is never modified.
  - Overcharge charges stack (each doubles again) and are used by the next Attack even if it has no printed hits (Needle Rain). Echo repeats keep the same multiplier; several Echo charges give one repeat each; repeats cost nothing and do not count as plays.
  - Blood Battery counts the owner's hits that reach health this turn, including triggered damage, never poison ticks or health costs; each copy pays 1 energy at every fifth.
  - Living Armour deals half of each gain after Fortress (a gain of 1 deals nothing). Every shield gain is separate (Rapid Guard is four gains).
  - Toxic Bloom applies poison equal to the opponent's current poison, so Chain Reaction deals the amount added. Venom Rush removes all of the opponent's poison after its hit.
  - Hoarder counts the other cards in hand when it resolves. Renewed Strength deals only health actually recovered (healing caps at maximum).
  - Rummage needs a second card; choosing a Mirror Ink copy discards it (it vanishes) and still counts for Recycling. End-of-turn discards never count.
  - Desperate Bargain's health loss ignores shield, triggers Red Ink and can lose the match.
- **Loop guard:** no damage, card-count or combo caps. If an automatic chain returns to an identical state (pending work included, sampled every 64 steps after 20,000) or passes 1,000,000 steps, the play is rolled back to before the click and the reason is shown. No card in the collection can loop; a test-only card proves the guard. A 45-hit chain (8 Echo, 3 Overcharge, Flurry) completes.
- **Rival:** tries every legal ordering of its hand within its energy on a copy (the player's hand and piles blanked) and scores the result on damage, poison, its own shield, healing, cleansing and Powers. Fortress and Venom are the existing 12-card practice decks; all their cards keep their ordinary effects (Iron Memory as its usual passive), so no mapping was needed.

### Study

`npx tsx src/game/combo/studyRun.ts` (30 seeds per pairing, about 5 seconds). The three starters against Fortress and Venom, Fixed 3 and Ramp on the same seeds: 360 matches. The pilot tries every legal play (and every Rummage target) on a copy, keeps the best by a simple score (damage, poison on the rival, useful shield, health, Powers, cards in hand, pending charges) and ends the turn when nothing beats stopping. It looks one play ahead, so it never sets up a combo deliberately, never holds a card for a later turn and plays Powers because the score values them.

| Starter | Rival | Energy | W / L / D / timeout | Median / p90 rounds | Plays per turn (median / p90) | Distinct Powers triggered per turn (mean) | Dead hands | Resource turns | Longest chain, events (median / max) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Bulwark | Fortress | Fixed 3 | 30 / 0 / 0 / 0 | 6 / 8 | 3 / 4 | 1.15 | 0 of 187 | 24 (13%) | 10 / 15 |
| Bulwark | Fortress | Ramp | 30 / 0 / 0 / 0 | 5 / 6 | 4 / 6 | 1.08 | 0 of 144 | 17 (12%) | 14 / 15 |
| Bulwark | Venom | Fixed 3 | 24 / 6 / 0 / 0 | 6 / 7 | 3 / 4 | 1.13 | 0 of 173 | 25 (14%) | 10 / 14 |
| Bulwark | Venom | Ramp | 27 / 3 / 0 / 0 | 5 / 5 | 4 / 6 | 1.01 | 0 of 139 | 15 (11%) | 12 / 15 |
| Barrage | Fortress | Fixed 3 | 30 / 0 / 0 / 0 | 5 / 6 | 3 / 4 | 0.75 | 0 of 145 | 38 (26%) | 7 / 17 |
| Barrage | Fortress | Ramp | 30 / 0 / 0 / 0 | 4 / 4 | 4 / 6 | 0.91 | 0 of 117 | 39 (33%) | 7 / 17 |
| Barrage | Venom | Fixed 3 | 30 / 0 / 0 / 0 | 5 / 5 | 3 / 4 | 0.71 | 0 of 140 | 34 (24%) | 7 / 10 |
| Barrage | Venom | Ramp | 29 / 1 / 0 / 0 | 4 / 4 | 4 / 6 | 0.84 | 0 of 118 | 40 (34%) | 7 / 11 |
| Blood & Venom | Fortress | Fixed 3 | 30 / 0 / 0 / 0 | 5 / 6 | 3 / 3 | 1.51 | 0 of 164 | 0 | 7 / 13 |
| Blood & Venom | Fortress | Ramp | 29 / 1 / 0 / 0 | 5 / 5 | 3 / 4 | 1.26 | 0 of 140 | 0 | 7 / 13 |
| Blood & Venom | Venom | Fixed 3 | 30 / 0 / 0 / 0 | 5 / 5 | 3 / 3 | 1.43 | 0 of 147 | 0 | 6 / 13 |
| Blood & Venom | Venom | Ramp | 30 / 0 / 0 / 0 | 4 / 5 | 3 / 4 | 1.22 | 0 of 132 | 0 | 6 / 13 |

Overall: Fixed 3 174 / 6 / 0 / 0 of 180, median 5 rounds, 3 plays per turn, 36% of turns trigger two or more different Powers. Ramp 175 / 5 / 0 / 0, median 4 rounds, 4 plays per turn, 26%. No draws or timeouts; no dead hands. "Resource turns" are turns that gained 2+ energy or drew 3+ cards mid-turn; "longest chain" is the most events one click produced.

What it shows (simulation only, not fun):

1. **The sandbox decks overpower the ordinary rivals.** 349 of 360 wins. The rivals are deliberately ordinary, so results say nothing about balance; the losses are Bulwark against Venom, whose poison ignores shield.
2. **Ramp shortens matches and adds plays per turn, but fewer turns stack two Powers**, because matches end before the Powers pile up. Fixed 3 keeps each turn to about three decisions.
3. **The three starters feel different in the numbers:** Barrage refunds and draws (a quarter to a third of turns), Blood & Venom triggers the most Powers per turn without any resource turns, Bulwark makes the longest single chains early.
4. **Caveats:** the pilot is greedy and one play deep, so it under-uses Echo, Overcharge and Mirror Ink sequences that a person would plan; chain lengths and trigger counts are a floor, not a ceiling.

### Checks

Typecheck, lint, 639 tests and build pass. New `tests/game/combo.test.ts` (22): the three teaching totals; every new card does something visible; draw and reshuffle with too few cards; Mirror Ink prerequisite, cost and vanishing; Rummage refusal and free cancel; chosen vs cleanup discards; poison through shield and decay; heal cap and Renewed Strength; Unstable Reactor's boundary and bonus energy expiry; activation order, stacked Fortress and Powers not seeing their own play; health costs that kill; lethal stopping a Flurry mid-way; a 12-card hand; event attribution and depth-first order; snapshots ending on the final state (normal and instant agree); an artificial loop rolled back with a diagnostic; a 45-hit finite chain; the rival playing exactly its committed plan, and its plan not depending on the player's cards; deterministic restart; sandbox isolation.

Browser (Edge at 1280×720, 30 checks, all pass): the Intent and Adapt entries still open; all three teaching hands give the brief's numbers through clicks, including the "Living Armour · 4 hits · 12 damage" callout; an unplayable card says why and changes nothing; a double click plays once; Instant ends on the same state as Normal; Esc cancels Rummage at no cost; End turn plays the rival's plan with input locked; an empty deck goes to the editor; adding and removing copies; a 4-card deck plays and reshuffles; edits survive between duels; reset needs two clicks; switching Fixed 3 and Ramp keeps the seed and hand; a full duel reaches a result; rematches keep object counts steady and deal the same hand; no page errors.

**PR:** compare `claude/enemy-intent...claude/combo-playground` for brief 006 alone. Against `main` it also carries briefs 001–005 and GPT's unmerged Combat Lab and reinvention branches.
