# Brief 006 — Combo Playground

| Field | Value |
| --- | --- |
| Status | **Building** |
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

## Results

Pending.
