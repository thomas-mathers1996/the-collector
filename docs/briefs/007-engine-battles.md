# Brief 007 — Engine Battles

| Field | Value |
| --- | --- |
| Status | **Building** |
| Approved by | Tom, 2026-12-18 |
| Branch | `claude/engine-battles`, from `claude/combo-playground` at `4787bd2` |
| Builder | Claude |
| Reviewer | GPT |

Tom approved a single-player prototype. GPT plans and reviews, Claude builds, tests and runs it. Tom approves merges. The main reward should be assembling an engine during combat. It must also be possible to race an engine or disrupt it. Let the player see the rival building something dangerous, recognise what will happen next turn, and decide how to respond through ordinary card plays.

## Workspace

Read AGENTS.md, CLAUDE.md, applicable area and visual guides, docs/OWNERSHIP.md, docs/ROADMAP.md and brief 006. Use an isolated worktree on claude/engine-battles based on claude/combo-playground at 4787bd2. Verify ancestry and current claims. Move relevant Claude claims from 006, claim any new files first, respect other work. Follow repository checks before each commit, push and draft PR rules. List inherited changes separately. Save this brief and results in docs/briefs/007-engine-battles.md and update roadmap. Do not mark previous briefs Complete on Tom's behalf.

Only development practice at /?stacks. Add a prominent Engine Battles entry in Combo Playground. Extend its pure seeded rules, event log, deck editor, replay and UI. Preserve the 006 demos, starters, ordinary rivals, study and previous prototypes. Keep changes inside the claimed sandbox. No production card, collection, save, pack, tournament, multiplayer, art pipeline or dependency changes. No merge.

## What should be playable

- One click from Engine Battles starts a real shuffled duel against the Engineer. Both sides begin with zero Powers, statuses, poison and charge. No preloaded combos. Same starting/max HP for both sides, default 80. Make HP configurable for the study. Default Fixed 3 energy, with the existing Ramp 3 to 8 selectable. Retain five cards, end-turn discard, immediate individual plays, full rival intent, one End Turn and no responses. Energy beyond the normal allocation expires. Keep seed, rival and deck when switching energy for a replay.
- Give Tom three editable player starter choices, Rush, Engine and Control. Keep the unrestricted sandbox collection including the previous 24 cards. Each starter has 15 cards. Rush should threaten quickly with direct damage, Flurry and burst, without requiring Powers. Engine should combine shield generation, Living Armour, Fortress, Rapid Guard and long-term energy. Control should combine suppression, poison and sustain plus a credible win condition. No mandatory archetypes. Use existing editable deck controls. Preserve custom lists and starter edits separately. Let Tom discover his own combinations without a required tutorial or suggested moves.
- Three new named rivals with portraits from the existing assets. Show their specialty in one line. Use real independently shuffled decks of about 12–15 cards rather than scripts. Explain any changes to provisional values. No free hidden scaling or reading the player's private cards. All ordinary new cards usable in the sandbox for either side. Only generated counters stay out of deck construction.

## First playable milestone — race the Engineer

Implement this matchup end to end before expanding to the others. Use provisional values below. Tune only if a demo cannot function, then document why and keep matched runs consistent.

- Dynamo, Power, 1. At the start of each of your subsequent turns gain 2 Charge. When it enters play, shuffle two Loose Wire cards into the opposing draw pile.
- Amplifier, Power, 1. Double each positive Charge gain while active. Copies stack multiplicatively.
- Auto Turret, Power, 2. At the start of your subsequent turns deal damage equal to your current Charge without consuming it. This is shieldable Power damage.
- Discharge, Attack, 1. Consume all your Charge and deal twice that much damage in one hit.
- Generator, Power, 2. Gain 1 additional energy at the start of each of your subsequent turns. Multiple copies stack. This benefit is separate from Charge and can exceed the normal energy allocation.
- Loose Wire, generated Skill, 1. Remove up to 4 enemy Charge, draw one, then remove this physical Wire from combat. Always playable if affordable. If ignored it discards normally and may return. No further Wires from automatic start triggers or resuming a silenced Power. Each new actual Dynamo play generates its own two, including after Sabotage. Use the recipient's seeded shuffle stream. Leave the hand, discard and committed rival plan untouched. Wires never enter the permanent collection. Preserve existing card identity. Do not award a free draw on receipt.
- Engineer deck starting point: Dynamo ×2, Auto Turret ×2, Amplifier, Generator, Discharge, Guard Up ×2, Quick Jab, Heavy Swing, Ramplate. Prioritise a generator of Charge and a way to spend or fire it. Preserve a path to win when the draw order is awkward. We want the threat to grow over several turns.

## Two more opponents and interaction

Implement this bounded first set of statuses. Defer additional status types and complex theft or Power copying until review. Keep all 006 effects and poison.

- Strength persists. Add 1 per stack to each printed Attack hit, additive with Aftershock before Overcharge. No effect on triggered damage, self-costs or poison.
- Weakness lasts through the end of the affected side's next active turn. Each stack subtracts 1 per printed Attack hit after the additive bonuses, before multipliers, minimum zero. Clear expired stacks together. No negative damage or healing.
- Thorns persists while the source Power is active. Return 1 shieldable damage per stack to the attacker for every printed Attack hit that removes HP. Resolve after each hit before the next. No retaliation to Power hits or other Thorns. Stop immediately on lethal, including mid-Flurry. A lethal hit ends the duel before retaliation. Preserve event ownership.
- Charge persists until spent or drained. Poison unchanged. No generic debuff added just to fill a slot.
- Battle Cry, Skill, 1. Gain 1 Strength. Barbed Guard, Power, 1. Grants 2 Thorns while active. Sapping Strike, Attack, 1. Deal 3 damage and apply 1 Weakness. Jam, Skill, 1. Silence one chosen active enemy Power through the end of its owner's next turn. It stays on the board. Disable continuous and triggered effects immediately, including start-of-turn effects. Restore it without replaying it. Do not remove previously earned resources. Sabotage, Skill, 2. Shuffle one chosen active enemy Power into its owner's draw pile. Remove only that instance, preserving other copies. No basic attacks against Powers.
- Aggressor uses Quick Jab, Heavy Swing, Flurry, Battle Cry, Aftershock and Overcharge. Favour early pressure and threatening follow-ups. Controller uses Sapping Strike, Barbed Guard, Jam, poison and direct damage. Pressure opponents who blindly play Powers or multi-hit attacks. Skip Jam when there is no valid target. No random forced hand destruction. Choose deck counts and practical AI priorities, record them. Keep Fixed 3 decks playable.
- Jam and Sabotage use clear target highlighting and free cancellation. Refuse invalid choices before payment. Jam cannot select an already silenced Power. Sabotage may. Play via ordinary cards only. Enemy picks and announces a specific target when committing. If a target disappears, display a fizzle and skip without secretly changing the target or spending energy.

## Timing and visibility contract

Keep the 006 cadence. Enemy draws and commits before player input using its own legal hand, public persistent state and anticipated start of its turn. Never inspect private piles or use its forecast to advance real RNG. Apply each side's start effects once at the actual start of that side's turn. Reset shield per 006, allocate energy including active Generators, grant Charge for each active Dynamo with active Amplifiers, then fire each active Turret. Respect activation order within each group. No firing or recurring income on installation. Enemy start damage hits the shield the player just built. Check lethal before further automatic work. End turn retains 006 poison, discard and energy cleanup. Expire Jam and Weakness after the affected turn. The rival may use generated Wires against a player engine. Mid-turn draws do not extend its announced plan.

Keep enemy card identities and order fixed. Display anticipated start effects separately before the card row, including projected Charge, Turret damage and energy. Update amounts after player actions using authoritative state without changing commitments. Jamming a Generator may make a later card unaffordable. Mark it visibly and skip at execution if still unaffordable, continuing to affordable later cards. Show what actually happened and why. Never leak future draws or add hidden counters.

Both sides need stable HP, shield, poison, energy, named Powers and visible stack counts. Inspect a Power for exact timing, target and silenced duration. Show active statuses compactly with text on hover/tap. At least one clear cue when Wires are shuffled in, when a Power triggers, and when a threat changes. Let players inspect the latest chain and use fast/instant playback. No extra confirmation stage. Keep the board readable at 1280×720 and handle long Power rows and duplicate targets. Verify the same logic in live play and study.

## Playtest and evidence

- Find reproducible real seeds after building. Offer quick replay of an early rush opportunity, a multi-turn engine coming online, and a Loose Wire decision where a strong competing play exists. Start all from round one, no scripted draws or starting bonuses. Keep the menu simple. Report the rival, starter, seed, energy mode, key round and optional play line. If an example cannot be found, say why.
- Main study: three starters × three rivals × Fixed 3/Ramp × 30 paired seeds at 80 HP (540 games). Use a modest deterministic pilot that considers setup across turns, future income, imminent turret hits and racing lethal, with fixed policy across energy arms. Respect hidden information. Do not run an expensive exhaustive search. Keep existing 006 baseline separate.
- Report W/L/D/timeouts, median rounds, early lethal rate, turn of first Power, turn of first recurring payoff, player and enemy engine activation rates, and how often an engine dies before paying off. Identify if Rush usually wins before setup or engine setup is always best. Separate activation from useful payoff. Record Wires generated, drawn, played, wasted or displacing a live draw, actual Charge removed and predicted damage prevented. Compare playing Wire vs best affordable line ignoring it on matched sampled states. Include examples in both directions if found. Track Jam/Sabotage target rates and whether always disabling the same Power is obviously best. Avoid conclusions about enjoyment from win rates. No sweeping balance pass.
- Unit tests: explicit start order independent of installation order, no activation on installation, stacking, damaged shields, Shield Bash, Echo/Flurry plus Strength/Weakness/Thorns, lethal interruption, poison, both seats operating engines, enemy commitment independence, plan cost changes, exact duplicate targeting, silence and restoration, Sabotage replay, generated cards across reshuffle, empty pile, no lasting collection edits, deterministic replay, loop protection and event snapshot parity. Example at 6 Charge with a Dynamo, Amplifier and Turret predicts 10 incoming. Wire leaves 2, then +4 and 6 incoming. Jam on Turret prevents that shot, lets Charge grow and restores the Turret afterwards.
- Verify normal and instant playback, deck edits, rematches, previous demos and real controls in a browser. Complete repo checks. Return a running play link, one short click path per seed, screenshots, branch/SHA, draft PR or specific blocker, concise tables and limitations. Mark Ready for review and stop. No further design phase.

## Results

Pending.
