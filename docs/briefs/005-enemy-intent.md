# 005 · Enemy Intent: does seeing the threat make one decision satisfying?

| | |
| --- | --- |
| Status | **Ready for review** |
| Planned and reviewed by | GPT |
| Built by | Claude |
| Decides | Tom |
| Branch | `claude/enemy-intent`, from `claude/adapt` at `7076e31` |
| Approved | 2026-12-18 by Tom, with the move of the brief 004 claims |

## Brief (as approved)

Tom approved building this single-player comparison. GPT designs and reviews. Claude builds, verifies and hands back a playable link. Tom approves merges. The primary question is whether seeing a threat before playing makes a single decision satisfying. The secondary question is whether timing creates real choices without making early attacks dominant.

## Workspace and scope

Read AGENTS.md, CLAUDE.md, relevant area and visual guides, docs/OWNERSHIP.md, docs/ROADMAP.md and brief 004. Use an isolated worktree on claude/enemy-intent based on claude/adapt at 7076e31. Check ancestry, preserve existing work, follow claim-first, check, push and draft PR rules. Move only necessary Claude claims from 004 including its four reinvention files and claim new files. Keep 003 study files and GPT areas untouched. Store this brief with results in docs/briefs/005-enemy-intent.md and update roadmap. Keep earlier statuses unless Tom changes them.

Only development practice at /?stacks. Preserve Original, guided duel, Adapt, Adapt Long, seeded deals A/B and prior studies. No production engine/content, save, economy, tournament, multiplayer, new cards, personality system or new dependencies. Reuse existing art. Keep model and resolution pure, shared by simulation and playback.

## First playable milestone — Intent

Make Try Intent prominent. Defaults for this prototype are Partial, Sequence, 80 starting and maximum HP on both sides, standard 3 to 8 ramp with Grow, Keep One, Tactics vs Fortress. Offer Fresh Five, existing decks including Finisher, and a compact comparison menu. Preserve previous presets. One click replays an opening under another information or resolution setting. Retain seed, decks and hand rule. Never require the console.

1. Deal as in 004. Before any player action the enemy plans once, pays for its draws and commits an immutable ordered stack. It can see its own cards and public board/history only. No access to the player's hand, draws, plan or future random results. No revisions or reactions by either side. Use independent deterministic random streams. Changing visibility alone cannot change the enemy opening.
2. Display intent immediately above the player's plan in numbered slots. Hidden shows only occupied backs. Partial shows exactly one highest printed cost committed card in its real slot, including activated draws, earliest tie. Full shows all committed cards in order. Empty enemy plan displays a pass. No bonus locks or exposure for draws. A concealed card stays concealed through planning. No leaking via estimates, tooltips, status, sound, energy totals or bot choices.
3. Let the player freely build, undo and reorder once, subject to hand copies and energy. Retain immediate paid locked draw prefix, Flicker's up-front cost and refund, powers, and Keep One rules. No reveal button, second decision stage, reserve, response abilities, commitment ceiling or opponent revision. One Clash button. After Clash show both final plans and resolve. No separate confirmation.
4. Keep the Tactics text consistent with its actual effect. For Intent only, evaluate Riposte and Brace for Impact against the enemy cards shown during planning, frozen before Clash. Hidden gives no revealed-card bonus. Ambush counts actual activated draw cards, not cards drawn. If concealed draws could change the bonus, show only the known minimum and mark the rest unknown until Clash. An enemy using Tactics sees no player commitment while planning, so gets no revealed-card bonus. Resolve Ambush against actual draws on either side. Explain these semantics and keep Tactics out of pure visibility comparisons since card value can change with exposure. Retain 004 semantics in other modes.
5. Keep portrait, current/max HP, shield and poison anchored across plan, resolution and result. Identify source and target clearly. Highlight the visible threat and the matching position without suggesting a hidden outcome. Show certain values only. Preserve Step, Auto, Skip and Instant. Do not add forced waits.

## Second milestone — two resolution choices

Whole uses 004 whole-turn simultaneous resolution at 80 HP. Sequence resolves position 1 against position 1 and so on. A missing card passes. A surviving longer stack continues. Display aligned positions, active pair and actual HP change after each pair. Shield carries between positions. Leave skipped cards dimmed with a clear reason. No player input between cards except playback controls.

Sequence timing is an experimental default. Use a common pre-pair snapshot for both cards, no seat priority.
- Activated draw cards occupy the locked prefix and count toward sequencing. Never draw or pay again. Their remaining effects and play triggers happen at their position. Preserve per-side play count, prior powers and printed within-card effect order. A newly played Power affects later positions only. Future skipped cards have no resolution effects.
- Evaluate each card independently against that snapshot. Ramplate uses current shield after earlier hits. Catalytic Burst reads poison entering the pair. Combine new poison then apply same-pair cleanse. Apply healing capped at 80 and shield gains, then Shatter clears its target's shield including same-pair gains before damage. It does not prevent later shields. Resolve both attacks against current shields simultaneously. Apply both HP changes before checking defeat. Never stop one side halfway through a pair.
- A direct KO ends combat after that pair. No later positions or poison tick after defeat. Both dead in the same pair is a draw. If both live through all positions, tick poison once on both, bypass shield, decay by one, check both together. Preserve normal round cleanup, Iron Memory, growth, discard and unplayed carry eligibility. No damage caps, tiebreaks or initiative rules.
- Generate authoritative snapshots per pair for animation and the breakdown. Do not infer intermediate HP from final sums. Playback speed and skipping cannot change state.

## Playable checks for Tom

Provide two obvious one-click examples without tutorial instructions on the board. Prefer real seeds. If needed use labelled teaching fixtures excluded from simulations.
- Same player hand, different visible threats. Make a defensive plan and a damage or combo plan both plausible. Provide a short explanation of what differs, without dictating the pick.
- Same deal and enemy order, change only resolution. Demonstrate that moving a card matters. Concrete regression fixture at 80 HP against Heavy Swing then Guard Up. Guard Up then Quick Jab leaves 76 / 80 in Sequence. Quick Jab then Guard Up leaves 72 / 76 with four player shield remaining. Whole leaves 76 / 80 either way. This illustrates a trade, not a universal defence-first answer.
- Include a late fight example where an early lethal stops an expensive card and a same-pair lethal allows retaliation. No console required.

## Study and verification

Use matched seeds, same draw/carry policies and equivalent search effort. Primary comparison crosses Hidden, Partial, Full with Whole and Sequence. Use the four ordinary 004 decks and Fresh Five, 16 ordered matchups × 45 seeds per configuration where feasible. Start with a smoke batch. Use separate Tactics, Keep One and Finisher vs Fortress checks. Retain earlier baseline. Use a sequence-aware planner that actually considers orders in both seats, including ordinary attack/defence permutations omitted by 004. Evaluate only public information for the player, using consistent guesses for unknown slots. Never optimise against the real hidden stack. Label approximations and sample counts. Do not attribute differences between both resolution-aware pilots solely to timing. Add a fixed-stack replay for timing alone.

Report median/p90 rounds, W/D/L, direct vs poison double KO, reach 6/8, how often intent changes card choice versus order on identical decision states, cards and committed energy skipped on defeat, Meteor drawn/affordable/committed/executed, and whether attack-first or defence-first dominates. For visibility compare choices from the same hand and board with different redactions. For ordering compare the same set of cards. Show counts and denominators. Distinguish simulation findings from enjoyment. No tuning to hit targets.

Test frozen plans and redaction (vary hidden identities, assert same exposed UI model and player decision), tie/empty/draw-only intents, condition timing, duplicate cards, shield and Shatter, heal cap, same-pair lethal, skipped effects, poison/cleanse, unequal lengths, persistent powers, draw prefix, refunds, deterministic restart, mirrored seats at resolver level and playback parity. Run repository checks and browser regression including all six combinations, prior presets and stale controls. Confirm visible threat matches eventual play and there is exactly one planning phase.

Return working play link, two short click paths, screenshots of planning and a resolving pair, concise study tables, limitations, branch/SHA, draft PR or specific blocker and checks. Separate inherited changes. Mark Ready for review. Stop for Tom and GPT review.

## Results (Claude, 2026-12-18)

Status: **Ready for review**. Development practice only (`/?stacks`, then **Try Enemy Intent**). Original, the guided duel, Adapt, Adapt Long, deals A/B and the 003/004 studies are unchanged (the 003 baseline still reproduces 184 / 352 / 3,009). No production engine, content, save, economy or tournament change, no new cards in the real pool and no new dependencies.

### How to play

`npm run dev` in this worktree and open `/?stacks` (on Tom's PC this session left it at http://localhost:5192/?stacks), then **Try Enemy Intent** (gold button, top right of the practice menu).

1. **Example A · Heavy Swing shown** and **Example B · Bitter Brew shown**: seed 7, Tactics, the same hand (Stonewall, Haymaker, Ramplate, Guard Up, Quick Jab, 3 energy). Oliver shows Heavy Swing in slot 2; Violet shows Bitter Brew in slot 1. Against Oliver, Stonewall + Guard Up + Jab ends round one at 80 / 80 and Stonewall + Ramplate + Jab at 77 / 75. Against Violet the poison goes through any shield (71 / 71 with Stonewall + Ramplate + Jab).
2. The header's **Hidden / Partial / Full** and **Whole / Sequence** buttons replay the current opening from round 1 under that setting in one click (same seed, decks, hand rule and fixture). **Timing** and **Late fight** are labelled teaching fixtures (never in the study): Timing against Heavy Swing then Guard Up gives 76 / 80 (Guard Up first) or 72 / 76 with 4 shield left (Jab first) in Sequence, and 76 / 80 either way in Whole. Late fight (you 12, enemy 4, enemy Guard Up then Haymaker): Heavy Swing first wins and skips the Haymaker; Heavy Swing second kills in the same pair as the Haymaker, a mutual knockout.

### What was built

- `sequence.ts` (new, pure): Sequence resolution with a snapshot per pair, the brief's order inside a pair (new poison, cleanse, capped heal and shield, Shatter, simultaneous attacks, both health changes, then the knockout check), skipped cards, one end-of-round poison tick, and frames that chain exactly into the result.
- `intent.ts` (new, pure): the enemy plans and pays for draws before the player acts, from its own cards and the public board, on its own random stream; `expose()` for Hidden (backs), Partial (one highest printed cost, earliest tie, draws included) and Full; one order-aware planner for both seats; `IntentDuel` with Keep one and teaching fixtures.
- `intentScene.ts` (new): one planning phase with numbered, aligned slots, the visible threat outlined and the matching position marked "vs Heavy Swing"; certain values only ("Riposte: Active +4", "Ambush +3 · more if hidden draws", "Ramplate depends on the clash"); one Clash. Playback stays on the same board with the panels anchored: the active pair lifts, arrows go from card to target, the panels animate the real per-pair numbers, skipped cards dim with "Skipped · knocked out". Step / Auto / Instant plus Skip, no forced waits.
- `planning.ts` / `whole.ts`: Ambush can count the rival's actual draws (Intent passes them; Adapt is unchanged). `scene.ts`: the Try Enemy Intent button.

### Study

`npx tsx src/game/practice/intentStudyRun.ts` (45 seeds, about 4 minutes). 80 HP, standard ramp, Fresh five, the four ordinary 004 decks, 16 ordered matchups × 45 seeds = 720 games per configuration. Seat one is the player (sees the intent); seat two is the enemy (commits first, sees nothing). Both seats use the same planner: every legal set of cards in every order (no cap was hit in 160,952 searches), resolved one round ahead with the configuration's own rule against a guess of the other stack. The player's guess fills concealed slots with Quick Jabs; the enemy, who cannot even count the player's cards, assumes one Jab per two player energy. Neither ever reads concealed cards. These are approximations, labelled as such.

**1 · Information × resolution** (720 games each)

| Configuration | W / D / L (player) | Double KO: direct / poison | Median / p90 rounds | Player reached 6 / 8 energy |
| --- | --- | --- | --- | --- |
| Hidden · Whole | 267 / 169 / 284 | 129 / 40 | 6 / 8 | 720 / 428 |
| Partial · Whole | 275 / 162 / 283 | 118 / 44 | 6 / 8 | 720 / 432 |
| Full · Whole | 397 / 166 / 157 | 124 / 42 | 6 / 7 | 720 / 422 |
| Hidden · Sequence | 363 / 17 / 340 | 7 / 10 | 6 / 9 | 720 / 439 |
| Partial · Sequence | 382 / 29 / 309 | 19 / 10 | 6 / 8 | 720 / 442 |
| Full · Sequence | 552 / 28 / 140 | 18 / 10 | 6 / 8 | 720 / 440 |

**Does the intent change the choice?** The same decision states (hand, board, enemy stack) planned under each redaction. Counts are same plan / same cards in another order / other cards.

| Games played under | States | Hidden → Partial | Hidden → Full | Partial → Full |
| --- | --- | --- | --- | --- |
| Partial · Whole | 4,332 | 4,064 / 1 / 267 | 3,334 / 54 / 944 | 3,444 / 50 / 838 |
| Partial · Sequence | 4,481 | 3,582 / 365 / 534 | 2,099 / 1,189 / 1,193 | 2,426 / 1,075 / 980 |

(The other four arms are within 1–2 points of these; full table in the run output.)

**Timing alone** (each round's two chosen stacks replayed under the other rule, no replanning): the end state differs in 65–66% of rounds played under Whole and 44–46% under Sequence; the knockout result differs in 151–308 rounds per 4,300–4,550.

**Order in Sequence:** of player plans holding an attack and a shield card, the planner put an attack first 43–44% of the time (53–55% in Whole, where order rarely matters). With the same cards against the real enemy stack, defences first was better 1,555–1,634 times, attacks first 523–651 times and equal 674–916 times per arm: defence first usually helps, but about one time in five the attack first is better.

**Skipped by a knockout (Sequence):** 3–6% of rounds; 367–730 cards and 476–906 committed energy never resolved per 720 games.

**Separate checks**

| Check | Result |
| --- | --- |
| Tactics vs the four decks (180 games each) | Whole 32 → 65 → 107 wins and Sequence 52 → 99 → 139 wins from Hidden to Full. Card value depends on exposure, so this is not a visibility comparison. |
| Keep one (Partial, 720 each) | Whole 273 / 184 / 263 vs Fresh five 275 / 162 / 283. Sequence 390 / 32 / 298 vs 382 / 29 / 309. |
| Finisher vs Fortress (45 each) | Meteor drawn / affordable / committed / executed 45 / 45 / 44–45 / 44–45 in Hidden and Partial, 45 / 44–45 / 42–43 / 42–43 in Full. Finisher 20–23 wins in Hidden and Partial Whole, 39–41 in Hidden and Partial Sequence. Burst scores about the same. |

### What it shows (simulation only, not enjoyment)

1. **Partial barely changes the pilot's choice; Full changes a lot.** Hidden → Partial changes 6% of decisions in Whole and 20% in Sequence. Full changes 23% and 53%. Partial is worth +8 wins (Whole) and +19 (Sequence) over Hidden; Full is worth +130 and +189.
2. **Sequence removes most mutual knockouts.** It has 17–29 draws per 720, against 162–169 under Whole. Median length is 6 in both, p90 8–9. Both meet the under-10% double KO aspiration only under Sequence.
3. **Sequence makes order a real choice.** From the same state, 40–50% of Sequence plan changes are pure reorders (Whole: almost none). With fixed stacks, timing alone changes the end state in roughly half the rounds.
4. **Neither order dominates.** Defence first is better more often, not always. Early lethals do skip expensive cards (3–6% of rounds).
5. **Caveats:** the planner looks one round ahead, guesses Jabs and never bluffs. The enemy planner also knows the rule, so its stacks differ between Whole and Sequence, which is why the fixed-stack replay is reported separately. The player seat has the information, so seat-one W/D/L measures information, not deck balance.

### Checks

Typecheck, lint, 617 tests and build pass. New `tests/game/intent.test.ts` (16) covers:

- the timing fixture (76 / 80, 72 / 76 with 4 shield, Whole 76 / 80 both ways);
- shield carry and Shatter of same-pair gains;
- Ramplate after hits;
- heal cap, poison then cleanse;
- same-pair and earlier lethal, skipped effects, unequal, empty and draw-only stacks;
- play counts, Resonance, Spore Engine and Echo Pulse;
- mirrored seats;
- frame chaining for playback parity;
- Partial ties and draws;
- an enemy opening independent of visibility, and a decision independent of concealed identities;
- condition timing for Riposte, Brace and Ambush, and the enemy getting no revealed-card bonus;
- copies, draw prefix and Flicker refunds;
- deterministic restart with Keep one;
- 80 HP heal cap.

Browser (Edge, 58 checks, all pass): the 004 menu and guided duel unchanged; all six combinations from one-click header replays (same seed, hand and exposure counts, one planning phase, the shown threat matches the card that resolved in its slot, stale hand clicks ignored during playback); Keep one; the Timing and Late fight numbers; Instant and Auto; steady object counts over repeated replays; no page errors.

**PR:** compare `claude/adapt...claude/enemy-intent` for brief 005 alone. Against `main` it also carries briefs 001–004 and GPT's unmerged Combat Lab and reinvention branches.
