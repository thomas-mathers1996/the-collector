# 005 · Enemy Intent: does seeing the threat make one decision satisfying?

| | |
| --- | --- |
| Status | **Building** |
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

## Results

Pending.
