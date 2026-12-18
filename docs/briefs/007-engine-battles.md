# Brief 007 — Engine Battles

| Field | Value |
| --- | --- |
| Status | **Ready for review** |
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

## Results (Claude, 2026-12-18)

Status: **Ready for review**. Both milestones are built in development practice only: `/?stacks`, then **< Combo Playground**, then **NEW · Engine Battles** (gold, top right). The Combo Playground keeps its three teaching hands, starters, Fortress and Venom and its study (re-run: identical to the 006 baseline); Intent, Sequence, Adapt and Original are untouched. No production card, collection, save, pack, tournament, multiplayer, art pipeline or dependency change.

### How to play

`npm run dev` in this worktree and open `/?stacks` (on Tom's PC this session left it at http://localhost:5194/?stacks), then **< Combo Playground**, then **NEW · Engine Battles**.

- **Race the Engineer** (one click): a fresh shuffle of your selected deck (Rush by default) against the Engineer, Fixed 3. Nothing is preloaded: both sides start at 80 with no Powers, statuses, poison or Charge.
- **Pick a rival** (Engineer, Aggressor, Controller; each box says its specialty), a deck (Rush, Engine, Control or Custom) and Fixed 3 or Ramp, then **Duel**. **Switch to Ramp / Fixed 3** in the duel replays the same seed, rival and deck.
- **Edit deck**: the same editor as the playground, now with Engine and Disrupt filters and two pages (42 cards). Engine Battles lists and their Custom list are kept separately from the playground's.
- **Replay a moment** (all real shuffles from round one, nothing scripted; each shows its optional play line):

| Moment | Starter vs rival | Energy | Seed | Key round | What to look for |
| --- | --- | --- | --- | --- | --- |
| Rush before the engine | Rush vs Engineer | Fixed 3 | 6 | 3 | Line R1 Battle Cry, Overcharge, Flurry; R2 Battle Cry, Hoarder, Quick Jab; R3 Overcharge, Flurry wins before its Turret fires. |
| An engine comes online | Engine vs Engineer | Fixed 3 | 23 | 4 | The rival's start forecast grows 2, 10, then 32 by round 4 (line R1 Rapid Guard, Quick Jab, Shield Bash; R2 Rapid Guard, Deep Breath, Ramplate; R3 Rapid Guard, Shield Bash, Loose Wire). The pilot loses this one in round 7. |
| Wire or race? | Rush vs Engineer | Fixed 3 | 4 | 3 | After R1 Battle Cry, Heavy Swing, Desperate Bargain, Quick Jab and R2 Overcharge, Flurry, Quick Jab: the rival is at 31 with 8 Charge, a Turret and a Discharge planned. Wire (forecast 16 → 12, Discharge 32+ → 24+) or 3 energy of damage? |

Click paths: (1) **Replay** "Wire or race?", follow the line, then click Loose Wire and watch the forecast and Discharge drop with a "Threat changed" cue. (2) **Race the Engineer** with Control, click Jam, click a highlighted enemy Power (Esc or Jam again cancels free), and watch its shot leave the forecast. (3) **Edit deck**, change Rush or fill Custom, **Play this deck** against the Aggressor.

### What was built

- **Cards** (`src/game/combo/cards.ts`): Dynamo, Amplifier, Auto Turret, Discharge, Generator, Battle Cry, Barbed Guard, Sapping Strike, Jam and Sabotage at the brief's provisional values (no value was tuned), all in the sandbox collection for either side. Loose Wire is a generated card only: never in a deck, the collection or the editor. Three 15-card starters (Rush, Engine, Control) and three rivals (12–13 card shuffled decks).
- **Rules** (`rules.ts`, the same module as 006): Charge, Strength, Weakness, Thorns, silence and Sabotage; Wires; start-of-turn effects; forecasts; the rival planner now uses its start forecast for energy and announces Jam and Sabotage targets. Events still carry actor, target, source and parent, and snapshots now include Charge, Strength and Weakness.
- **Screen** (`EngineScene.ts`, extending the playground scene): the rival's and your panels each show health, shield, poison and a status line (Charge, Strength, Weakness, Thorns, the rival's energy in its turn; hover explains). Each side's Powers sit in their own "engine" column, one chip per instance (duplicates numbered, silenced ones struck through, hover gives exact timing, owner's Charge and silence duration). Above the rival's card row, **When the rival's turn starts** shows its energy (Generators included), Charge now → next, each Turret shot and the health it will cost you on today's shield, or LETHAL. It updates after every action and pulses with a "Threat changed" line when your play moved it. Plan tiles keep their identity and order; a card the rival can no longer afford is marked "can't afford (will skip)"; Jam and Sabotage tiles name their announced target. Your own next start is shown under your engine. Wires shuffled in, Power triggers (start effects included), silences, restorations and sabotage all have their own float, chip pulse or line. Normal, Fast and Instant playback; the Last action panel; Finish now.
- **Study tools**: `enginePilot.ts`, `engineStudy.ts` and `findReplays.ts` (`npx tsx src/game/combo/engineStudy.ts [seeds] [hp]`, about 60 s; the HP is configurable).

### Rules as built

- **Turn start, once, at the real start of a side's turn**: shield resets (006, Iron Memory keeps half), energy = allocation + 1 per active Generator, each active Dynamo grants 2 Charge × 2 per active Amplifier, then each active Auto Turret fires the current Charge as ordinary shieldable Power damage (not modified by Strength or Aftershock; Thorns ignore it). Each group in activation order, whatever order they were installed in; lethal stops everything after it. Nothing fires or pays out on the turn a Power enters. The rival's start comes after your whole turn, so its Turrets hit the shield you just built.
- **Charge** persists until Discharge spends it all (one printed hit of twice the Charge, so Strength, Aftershock and Overcharge apply) or a Loose Wire removes up to 4. Generators' energy is separate and can exceed the allocation; it expires at end of turn like all energy.
- **Loose Wire**: when a Dynamo is actually played (also when a sabotaged Dynamo is played again), two Wires are inserted at seeded random places in the opponent's draw pile with that side's own shuffle stream; hand, discard and the rival's committed plan are untouched and nothing is drawn. Played: remove up to 4 enemy Charge, draw 1, then the Wire leaves combat. Unplayed: it is discarded at cleanup and can come back in a reshuffle. A Rummaged Wire is discarded normally.
- **Strength** persists (+1 per stack per printed Attack hit, with Aftershock, before Overcharge). **Weakness** subtracts after the additive bonuses and before multipliers, never below 0, and all its stacks end together at the end of the affected side's next turn. **Thorns** (2 per active, unsilenced Barbed Guard) answer each printed Attack hit that cost health with one shieldable hit back, resolved before the next hit (before the attacker's own hit triggers); a lethal hit or a lethal retaliation ends the duel at once (mid-Flurry too). Thorns never answer Thorns or Power damage, and the retaliation counts as the defender's hit (Blood Battery).
- **Jam** silences one exact enemy Power instance until the end of its owner's next turn: it stays on the board but every continuous, triggered and start effect stops at once and comes back by itself, with Charge and other earned resources kept. It cannot target a silenced Power. **Sabotage** shuffles one exact instance (silenced or not) into its owner's draw pile with the owner's stream. Both refuse invalid choices before payment; cancelling is free. The rival commits a specific target; if it is gone (or already silenced for Jam) the card is skipped as a fizzle without spending energy.
- **Rival planning**: it draws five and plans from its own hand, the public board and its forecast start (energy with Generators). The player's hand and piles are blanked and its own draw order is hidden on every copy it plans on; forecasts never move the real game or its randomness. Mid-turn draws never extend the plan; an unaffordable card (for example after its Generator was jammed) is skipped and later affordable cards still play. Shared scoring: damage, poison, shield, healing, cleansing, Powers, plus Charge kept (more with Turrets), your Charge drained (more against your Turrets), the value of your Powers silenced or removed, Strength gained and Weakness applied. Weights per rival: Engineer Powers ×1.3 and Charge ×1.2; Aggressor damage ×1.25 and shield ×0.6; Controller disruption ×1.4 and statuses ×1.3. All of these terms are zero against the 006 rivals, whose study is unchanged.
- **Decks**: Engineer is the brief's list unchanged (Dynamo ×2, Auto Turret ×2, Amplifier, Generator, Discharge, Guard Up ×2, Quick Jab, Heavy Swing, Ramplate). Aggressor (13): Quick Jab ×3, Heavy Swing ×2, Flurry ×2, Battle Cry ×2, Aftershock, Overcharge ×2, Guard Up. Controller (13): Jam ×2, Sapping Strike ×2, Barbed Guard, Venom Needle ×2, Bitter Brew, Quick Jab ×2, Heavy Swing, Guard Up ×2. Rush: Quick Jab ×3, Flurry ×2, Heavy Swing ×2, Battle Cry ×2, Overcharge ×2, Echo, Desperate Bargain ×2, Hoarder (no Powers). Engine: Living Armour, Fortress, Generator ×2, Rapid Guard ×3, Guard Up ×2, Shield Bash ×2, Quick Jab ×2, Deep Breath, Ramplate. Control: Jam ×2, Sabotage, Sapping Strike ×2, Barbed Guard, Venom Needle ×2, Bitter Brew ×2, Toxic Bloom, Venom Rush ×2, Second Chance ×2.

### Study

`npx tsx src/game/combo/engineStudy.ts`: 3 starters × 3 rivals × Fixed 3 / Ramp × 30 paired seeds at 80 HP, 540 duels. The pilot looks two plays ahead (every play and target, then every follow-up) and scores the board with one fixed heuristic for both energy arms: damage dealt and taken, the shield that will actually be used against the rival's forecast start and committed plan, a heavy penalty when that would be lethal, each side's engine income over the turns likely left (Generators, Charge gains, Turret shots, other Powers), Charge on both sides weighted by Turrets, Strength, Weakness and cards in hand. A winning line always wins. It never sees the rival's hand or either draw order. "Paid off" means the side's Powers themselves produced 10+ points (unblocked damage, shield, healing, 3 per energy, 2 per card, 0.5 per Charge); "engine online" means at least one Power entered.

| Starter | Rival | Energy | W / L / D / timeout | Median rounds | Early lethal (≤ round 4) | First Power, you / rival (median round) | First recurring payoff, you / rival | Engine online, you / rival | Paid off, you / rival | Engine died before paying off, you / rival |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Rush | Engineer | Fixed 3 | 29 / 1 / 0 / 0 | 4 | 77% | – / 1 | – / 2 | 0% / 100% | 0% / 57% | 0% / 43% |
| Rush | Engineer | Ramp | 30 / 0 / 0 / 0 | 4 | 100% | – / 1 | – / 2 | 0% / 100% | 0% / 40% | 0% / 60% |
| Rush | Aggressor | Fixed 3 | 20 / 10 / 0 / 0 | 3 | 100% | – / 2 | – / – | 0% / 53% | 0% / 0% | 0% / 100% |
| Rush | Aggressor | Ramp | 22 / 8 / 0 / 0 | 3 | 100% | – / 2 | – / – | 0% / 60% | 0% / 0% | 0% / 100% |
| Rush | Controller | Fixed 3 | 30 / 0 / 0 / 0 | 4 | 83% | – / 2 | – / 3 | 0% / 90% | 0% / 67% | 0% / 26% |
| Rush | Controller | Ramp | 30 / 0 / 0 / 0 | 3 | 97% | – / 2 | – / 3 | 0% / 83% | 0% / 57% | 0% / 32% |
| Engine | Engineer | Fixed 3 | 27 / 3 / 0 / 0 | 5 | 23% | 1 / 1 | 2 / 2 | 100% / 100% | 93% / 70% | 7% / 30% |
| Engine | Engineer | Ramp | 29 / 1 / 0 / 0 | 5 | 40% | 1 / 1 | 2 / 2 | 100% / 100% | 97% / 77% | 3% / 23% |
| Engine | Aggressor | Fixed 3 | 22 / 8 / 0 / 0 | 4 | 80% | 1 / 2 | 2 / – | 100% / 73% | 90% / 0% | 10% / 100% |
| Engine | Aggressor | Ramp | 20 / 10 / 0 / 0 | 3 | 90% | 1 / 2 | 2 / – | 100% / 77% | 83% / 0% | 17% / 100% |
| Engine | Controller | Fixed 3 | 30 / 0 / 0 / 0 | 5 | 47% | 1 / 2 | 2 / 3 | 100% / 97% | 97% / 0% | 3% / 100% |
| Engine | Controller | Ramp | 30 / 0 / 0 / 0 | 4 | 53% | 1 / 2 | 2 / 3 | 100% / 97% | 100% / 0% | 0% / 100% |
| Control | Engineer | Fixed 3 | 18 / 12 / 0 / 0 | 7 | 0% | 2 / 1 | 3 / 2 | 93% / 100% | 0% / 100% | 100% / 0% |
| Control | Engineer | Ramp | 29 / 1 / 0 / 0 | 6 | 0% | 2 / 1 | 3 / 2 | 97% / 100% | 3% / 97% | 97% / 3% |
| Control | Aggressor | Fixed 3 | 8 / 22 / 0 / 0 | 4 | 57% | 2 / 2 | 2 / – | 80% / 80% | 77% / 0% | 4% / 100% |
| Control | Aggressor | Ramp | 9 / 21 / 0 / 0 | 4 | 93% | 2 / 2 | 2 / – | 87% / 87% | 77% / 0% | 12% / 100% |
| Control | Controller | Fixed 3 | 30 / 0 / 0 / 0 | 6 | 0% | 2 / 2 | 2 / 5 | 93% / 100% | 40% / 0% | 57% / 100% |
| Control | Controller | Ramp | 30 / 0 / 0 / 0 | 5 | 10% | 2 / 2 | 2 / 4 | 93% / 100% | 47% / 0% | 50% / 100% |

**Fixed 3 overall:** 214 / 56 / 0 / 0 of 270; median rounds 4; early lethal 52%.
**Ramp overall:** 229 / 41 / 0 / 0 of 270; median rounds 4; early lethal 65%.

**Racing and setup.** Rush vs Engineer: 59 of 60 won; 31 of those wins came before the rival's Powers had paid off 10 points. Rush vs Aggressor: 42 of 60 won; 42 of those wins came before the rival's Powers had paid off 10 points. Rush vs Controller: 60 of 60 won; 23 of those wins came before the rival's Powers had paid off 10 points. Rush overall: 161 of 180 won. Engine overall: 158 of 180 won. Control overall: 124 of 180 won.

**Loose Wires** (your side, against the Engineer, all 180 duels): Generated 720, drawn 910 (each one took a draw a live card would have filled), played 269, left in hand and discarded 505. Charge removed 658; predicted Turret damage prevented 1056 (Charge removed × the rival's active Turrets at the time, per later start).

Matched states (first affordable Wire in each duel while the rival had 2+ Charge, 152 states): played first then piloted, 135 wins; held this turn while the pilot plays its best other line, 122 wins. Playing it was better in 86, worse in 30, the same in 36 (margin: win or loss, then health lead). The pilot itself chose the Wire first in 50. Of those, 100 had the rival at 4+ Charge: with the Wire 90 wins, without 77; better 58, worse 15.
- Example where the Wire helped: Rush vs Engineer, Fixed 3, seed 2, round 4 (rival Charge 8): with Wire W round 5, without L round 4.
- Example where it hurt: Engine vs Engineer, Fixed 3, seed 14, round 5 (rival Charge 8): with Wire L round 5, without W round 6.

**Jam and Sabotage targets** (all 540 duels):

- You Jam → Dynamo: 84
- You Jam → Barbed Guard: 82
- Rival Jam → Barbed Guard: 75
- You Jam → Auto Turret: 61
- You Jam → Aftershock: 39
- Rival Jam → Living Armour: 34
- You Jam → Generator: 28
- You Sabotage → Dynamo: 26
- Rival Jam → Fortress: 25
- You Sabotage → Auto Turret: 22
- You Sabotage → Barbed Guard: 19
- Rival Jam → Generator: 18
- You Jam → Amplifier: 7
- You Sabotage → Aftershock: 7
- You Sabotage → Generator: 6
- You Sabotage → Amplifier: 6
- Fizzles (announced target gone): 7

Matched states (first Jam or Sabotage with two or more different enemy Powers to pick, 60 states; each target played first, then piloted to the end). Best target by outcome: Dynamo 30, Amplifier 21, Auto Turret 16, Generator 14. The pilot's own pick was among the best in 17.
- Example where the target mattered: Control vs Engineer, Fixed 3, seed 1, round 2, Jam: Amplifier L, Dynamo W.

What it shows (simulation only; nothing here measures fun):

1. **Racing beats building here.** Rush wins 161 of 180 with no Powers at all, half of its Engineer wins before the Engineer's Powers have produced 10 points, and early lethal (by round 4) is the norm against Aggressor and Controller. Engine setup is not always best: Engine wins 158 and Control 124.
2. **The Engineer's engine is real but slow to matter.** It installs a Power in round 1 in every duel and gets a recurring payoff from round 2, but against Rush it is still paying off when it dies (43% Fixed 3, 60% Ramp). Against Control, which has no burst, it pays off every time and Control wins only 18 of 30 on Fixed 3 (29 of 30 on Ramp): extra energy is what lets Control both disrupt and kill.
3. **Wires are often ignored but usually right when Charge is there.** Most Wires drawn are discarded unplayed (many arrive while the rival has no Charge yet). When the rival had 2+ Charge, playing the Wire first beat holding it in 86 of 152 matched states and lost in 30; with 4+ Charge, 90 wins against 77. There are examples both ways (above).
4. **No single Jam target dominates.** In matched states the best target was the Dynamo most often (30 of 60), then the Amplifier, Turret and Generator. The pilot jams the Dynamo, Barbed Guard and Turret most; the Controller jams Barbed Guard, Living Armour, Fortress and Generator.
5. **Fixed 3 vs Ramp**: Ramp gives the player more wins (229 against 214) and more early lethal (65% against 52%); the Aggressor is the only rival that wins more than a few duels in either arm.
6. **Caveats**: the pilot is greedy over two plays and cannot plan a turn ahead (it never holds a Wire or a Jam for next turn); the rival planner is one turn deep; the payoff measure does not credit modifiers (Aftershock, Fortress, Amplifier, Strength) that only raise other cards' numbers, so the Aggressor's and Controller's "paid off" figures read 0% even when their Powers help. No balance changes were made.

### Checks

Typecheck, lint, 668 tests and build pass. New `tests/game/engine.test.ts` (29): the brief's three examples (6 Charge with Dynamo, Amplifier and Turret predicts 10; a Wire leaves 2 then 6 incoming; Jam on the Turret stops its shot, Charge grows to 10 and the Turret comes back, next forecast 14); start order independent of installation order; nothing on installation; stacking of Amplifiers, Dynamos, Turrets and Generators; Turret damage through a shield built this turn; lethal starts; both seats running engines; Discharge with Strength; Strength with Aftershock, Overcharge and Shield Bash and not on triggered damage; Weakness floor and expiry; Echo and Flurry into Thorns with Strength, a Flurry that dies on Thorns, a lethal hit with no retaliation; Thorns ignoring Power damage and shielded hits; poison unchanged; Jam refusals before payment, exact duplicate targeting, silence switching off continuous effects; Sabotage of one instance and a replayed Dynamo making two new Wires; Wires leaving hand, discard and plan untouched, coming back through a reshuffle, and working with an empty pile; the rival's plan independent of the player's private cards, skipping Jam with no target, skipping an unaffordable planned card while later ones play, fizzling on a missing target; snapshot parity with Charge and statuses; no deck or collection edits; deterministic replay, also with the pilot. The 006 tests still pass (the collection count is now 42) and the 006 study re-runs to its baseline.

Browser (Edge at 1280×720): 32 Engine Battles checks pass (Combo Playground entry; 006 teaching hand 1 still exact; Race the Engineer starts empty at 80 and Fixed 3; Switch to Ramp keeps seed, rival and hand; New shuffle and Same seed; the "Wire or race?" replay reaches 31 HP and 8 Charge at round 3 through real clicks, with the forecast "Charge 8 → 16 · Turret fires 16" and Discharge 32+ before the plan; the Wire drains 4, the forecast becomes "Charge 4 → 12" with a "Threat changed" cue; Normal and Instant end on the same state; Jam aiming, free cancel by click and Esc, exact duplicate Turret targeting, the struck-through chip and the refusal of an already silenced Power before payment (this check places the Powers and Jams on the board directly); the editor's separate lists and pages; a full duel to a result; steady object counts on rematches; no page errors). The 30 Combo Playground checks from brief 006 also pass on this branch.

**Deviations and notes**: no provisional value was tuned. Charge is not a card in the editor; Loose Wire uses the Spark art. Rivals reuse existing portraits (Engineer: Luna, Aggressor: Max, Controller: Oliver). The Jam check in the browser places Powers directly on the board for a reliable two-Turret case; every other path is real play.

**PR:** compare `claude/combo-playground...claude/engine-battles` for brief 007 alone (`gh` is not installed here). Against `main` it also carries briefs 001–006 and GPT's unmerged Combat Lab and reinvention branches.
