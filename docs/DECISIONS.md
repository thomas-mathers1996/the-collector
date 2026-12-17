# Decisions

Meaningful design and architecture decisions, newest last. Each entry has a date, the decision and the reason. Important ones are also copied into "Key decisions" in `CLAUDE.md`.

**Current state (2026-12-07):** the MVP is complete (Phases 1–6, history in `docs/HISTORY.md`). The room art pass and decorating (save version 4, the decorate screen) are on `main`, and the art continues on `claude/` branches. A technical health review (project files, `reviews/tech-health-review.md`) set an incremental refactoring plan that Tom approved: step 1 is done (the dev menu and `?seed=` URLs are development-only, the dev menu's own shop screen is gone, a card-text test). Open questions are at the end of `CLAUDE.md`.

## 2026-12-03: Phaser 4 rather than Phaser 3

**Decision:** Use Phaser 4 (4.2.1 at scaffold time).
**Reason:** Phaser 4 has been stable since April 2026 and its team now develops only v4.

## 2026-12-03: The engine returns a new state for every action

**Decision:** `applyAction` never mutates its input; it returns a new state plus events.
**Reason:** Keeps AI lookahead, replays and tests simple.

## 2026-12-03: The UI and the AI read redacted views

**Decision:** Both the UI and the AI read `PlayerView`s from `getView`, never the raw `BattleState`.
**Reason:** Neither can leak hidden cards, which also makes the AI's fairness testable.

## 2026-12-03: Phase 1 plan approved

**Decision:** The Phase 1 combat-prototype plan in `CLAUDE.md` (milestones 1.1 to 1.6) is approved by the user.
**Reason:** Start with the question in GDD §12: is the duel fun on its own?

## 2026-12-03: TypeScript 6.0, not 7.0

**Decision:** Pin `typescript` to `~6.0.3`.
**Reason:** TypeScript 7.0 (the native compiler) is the npm `latest`, but `typescript-eslint` 8.74 supports only `>=4.8.4 <6.1.0`, and its type-aware rules (such as `switch-exhaustiveness-check`) are part of how we enforce the engine contract. Revisit when `typescript-eslint` supports 7.x.

## 2026-12-03: Architecture boundaries use built-in ESLint rules

**Decision:** Enforce the folder rules with ESLint's built-in `no-restricted-imports` (regex patterns per folder) instead of a plugin such as `eslint-plugin-boundaries`. The pure layers (`engine`, `content`, `ai`) also ban `Math.random`, `Date`, timers, `window` and `document` with `no-restricted-properties` and `no-restricted-globals`.
**Reason:** No extra dependency, a short readable config, and the rules are covered by `tests/architecture/boundaries.test.ts`, which lints probe snippets as if they lived in each folder.

## 2026-12-03: A second tsconfig for the pure layers

**Decision:** `npm run typecheck` runs `tsc` twice: once with the full config, and once with `tsconfig.pure.json`, which checks `engine`, `content` and `ai` with only the ES2022 library and no `@types` packages.
**Reason:** DOM, timer and Node APIs become compile errors in the pure layers, backing up the ESLint rules with the compiler.

## 2026-12-03: Strict lint and compiler settings

**Decision:** Use `typescript-eslint`'s `strictTypeChecked` preset (numbers allowed in template strings), `switch-exhaustiveness-check`, and compiler flags including `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
**Reason:** The project is new, so starting strict costs little, and these catch the bugs a rules engine is prone to (missing union cases, unchecked array reads).

## 2026-12-03: Node.js version

**Decision:** `package.json` requires Node.js `>=22.13.0`. The user's machine runs Node 24.13 (also an LTS line), which works.
**Reason:** Vite 8 needs `^20.19.0 || >=22.12.0`; ESLint 10 needs `^22.13.0 || >=24` within the 22 line. Node 22 LTS or Node 24 LTS both work.

## 2026-12-03: Phase 1 content slice

**Decision:** Phase 1 uses a 12-card slice (6 neutral, 3 poison, 3 fortress), a dev deck picker and the AI-vs-AI simulation script, which was moved up from Phase 2. Approved by the user.
**Reason:** Enough variety to judge whether duels are fun, without the loop risks of powers and energy generation.

## 2026-12-03: Version control

**Decision:** The project is a git repository on `main`, backed up to a private GitHub repository named `the-collector`. Line endings are normalised to LF by `.gitattributes`. Approved by the user.
**Reason:** Small verified commits give a safe history, and the remote is an off-machine backup.

## 2026-12-03: Engine core rule interpretations (milestone 1.2)

Where GDD §4 leaves room for interpretation, the engine does the following. Each is covered by a test in `tests/engine/`.

- **Second player's opening hand.** Only the active player draws at turn start, so the second player has no hand until their first turn. Turn order advantage is an open question, to be measured in simulations.
- **Energy** is set to 3 at the start of each own turn. Leftover energy is lost, not added.
- **Shield** gained on your turn lasts through the opponent's turn and expires at the start of your next turn (event `shield_expired`).
- **Played cards** leave the hand and go to the discard pile (or the powers zone) before their effects resolve. A draw effect can therefore reshuffle and draw back the card being played. This is already listed as a Phase 2 loop risk.
- **End of turn order:** discard the unplayed hand, then poison ticks on the active player, then the turn passes.
- **Poison** ignores shield. The `poison_ticked` event reports the health actually lost.
- **Health** never drops below zero. `damage_dealt.healthLost` counts only health actually lost, so overkill isn't counted.
- **Lethal** is checked after every damage step. The rest of the card's effects are skipped, and every later action is rejected with `battle_over`.
- **Results** are `victory`, or `draw` with reason `turn_limit` (safety cap, `RULES.maxTurns` = 100 total turns) or `mutual_defeat` (not reachable yet; it's for future self-damage cards).
- **Instance ids** are numbered in deck-list order before shuffling, p1 first. That leaks nothing, because views hide the opponent's hand and draw pile entirely.

## 2026-12-03: Engine state and views

**Decision:**
- The battle state embeds the definitions of the cards in play.
- Each action works on one copy of the state (`startDraft`), and that copy is the only thing the engine's internal operations change.
- Views hide the RNG and the seed as well as hidden cards, and events get their own redacted form (`getEventsView`).

**Reason:**
- Embedding the definitions keeps `applyAction(state, action)` self-contained and makes a state a full replay starting point.
- Copying once per action is simpler and faster than returning new objects from every small operation, and tests deep-freeze inputs to prove the original is never touched.
- The RNG would let a reader predict shuffles, and raw draw events would reveal the opponent's hand.

## 2026-12-03: Effect operations start simple

**Decision:** In milestone 1.2, an effect operation is one of `damage`, `shield`, `heal`, `poison` or `draw`, with a fixed amount. Damage and poison target the opponent; the others affect the owner. Milestone 1.3 adds amounts read from the state, caps and conditions.
**Reason:** These are enough to test every core rule. The 12-card slice needs computed amounts (Ramplate, Catalytic Burst) and a condition (Reinforce), which belong with the effect interpreter.

## 2026-12-03: Effect amounts and conditions (milestone 1.3)

**Decision:**
- An amount is a fixed number or a stat read from the state (`health`, `shield`, `energy`, `poison`, `handCount` or `cardsPlayedThisTurn`, of `self` or `opponent`) with an optional cap.
- A condition is a stat that must be at least a given value.
- `conditional` runs `then` or `else`.
- Each amount and condition is read when its own operation resolves.
- `cardsPlayedThisTurn` already counts the card being resolved.

**Reason:** This covers the 12-card slice with no special cases and is close to what Phase 2 needs (Flicker's "third or later card"). Cultivate's "+50% poison" and Echo Pulse's "3 per other card" will need a multiplier, which can be added to amounts when those cards arrive.

## 2026-12-03: Card readings in the Phase 1 slice

- **Reinforce** checks for existing shield *before* gaining its own 3, so it gives 3, or 6 if you already had shield. Two in a row give 3 + 6 = 9.
- **Catalytic Burst** reads the opponent's poison without removing it. It is attack damage, so shield absorbs it.
- **Ramplate** reads your shield without spending it.
- **Venom Needle's** poison applies even when shield absorbs all of its damage.

## 2026-12-03: Phase 1 decks

**Decision:** Four 15-card decks in `src/content/decks.ts`:

| Deck | Cards |
| --- | --- |
| Starter (GDD §5) | Quick Jab ×3, Guard Up ×3, Venom Needle ×3, Heavy Swing ×2, Deep Breath ×2, Counterpoint ×2 |
| Max | Quick Jab ×3, Heavy Swing ×3, Counterpoint ×3, Venom Needle ×3, Guard Up ×2, Field Remedy ×1 |
| Poison (dev) | Venom Needle ×3, Bitter Brew ×3, Catalytic Burst ×3, Guard Up ×2, Deep Breath ×2, Quick Jab ×2 |
| Fortress (dev) | Stonewall ×3, Reinforce ×3, Ramplate ×3, Guard Up ×3, Counterpoint ×2, Field Remedy ×1 (changed in 1.6, see below) |

**Reason:** Max follows GDD §6 (cheap, direct attacks). The dev decks each push one Phase 1 combination so playtests and simulations can compare strategies.
**Watch in 1.4/1.6:** Stonewall + Reinforce + Ramplate gives 13 damage *and* 13 shield for 3 energy, against 11 damage for 2 energy from Heavy Swing. Fortress may be too strong.

## 2026-12-03: Deck validation lives in the engine

**Decision:** `validateDeck(deck, catalog, rules)` returns every problem (wrong size, unknown card, too many copies: 3 per card, 2 per power). `createBattle` does not call it, so small test decks stay possible. The code that starts a real match must validate first.
**Reason:** The deck rules are game rules and use `RULES`. The deckbuilder (Phase 3) and the match setup will share the same check.

## 2026-12-03: AI design (milestone 1.4)

**Decision:**
- **What it sees.** `chooseAction(view, profile, rng)` reads only a `PlayerView`. It builds a searchable state with `determinise`: its own draw pile is shuffled with the AI's RNG, and the opponent's hidden cards become a `__hidden__` placeholder.
- **How it searches.** It tries every order of distinct plays for the rest of its turn, up to `searchDepth` actions deep, and averages over `samples` shuffles. It scores the position just after its own turn would end, adds up to `randomness` points of noise, then makes only the first move of the best line.
- **Where profiles live.** Profiles and rivals live in `src/content/rivals.ts`, because `content` may not import `ai`.

**Reason:** This follows CLAUDE.md "AI" directly. Scoring after the end of the turn takes the turn's own poison tick into account, and values shield only while it actually protects. Dedupe by card id keeps the search small: a decision takes well under a millisecond.

**Tests:**
- Tactics: lethal, playing Stonewall before Ramplate, Guard Up before Reinforce, ending the turn when no play helps.
- Fairness: the same decision for states that differ only in hidden information, checked at every decision of 12 full matches.
- Strength: Max beats a random-move baseline in at least 80% of 40 games.

## 2026-12-03: tsx for scripts

**Decision:** Add `tsx` as a dev dependency to run `scripts/sim.ts`.
**Reason:** Node can strip types itself, but it needs file extensions in imports, and the codebase uses extensionless imports, which Vite expects.

## 2026-12-03: First simulation results (milestone 1.4)

`npm run sim -- --games 400`, Max's AI on both sides, every pairing of the four Phase 1 decks, 4,000 games. Runs at about 2.5 ms per game.

| Finding | Numbers |
| --- | --- |
| First player wins | ~83% of decided games overall (82.4–83.4% across two seeds, with or without noise); 93–97% in Starter/Max mirrors and Starter vs Max |
| Match length | ~3 turns per player in aggro pairings (5.5–6.2 total turns); ~6 per player against Fortress |
| Deck strength (vs other decks) | Max 63%, Starter 62%, Poison 49%, Fortress 26% |
| Fortress mirror | 100% of games hit the 100-turn safety cap |

**Why:** With 40 health and about 5 damage per energy, two good turns kill, so the match is a race and the first player is a full turn ahead. Fortress has only five damage cards, and in the mirror each side's fresh shield absorbs the other's Ramplate every turn.

**Not decided:** these are design questions for the user, to settle before or during 1.6. Options to test with the sim:
1. **Slow the race.** Raise starting health (for example to 60). This also moves matches toward the GDD's 3–8 minute target.
2. **Weaken the first turn.** The first player draws 3 cards (or gets 2 energy) on turn 1.
3. **Compensate the second player.** For example, extra shield or an extra card on their first turn.
4. **Break stalemates.** Add a real rule, such as damage that grows after turn N, or a smaller safety cap that ends in a draw. Or make Fortress more varied so the mirror can't lock.

## 2026-12-03: Battle screen structure (milestone 1.5)

**Decision:**
- **Controller and screen.** `BattleController` holds the engine state and talks to the screen through a small `BattlePresenter` interface: `present(event)`, `settle(view, playable, canAct)`, `lock()` and `rejected(message)`.
- **Event playback.** The screen plays redacted events one at a time and keeps its own per-player numbers, taken straight from each event's "after" values. When events stop, it checks them against `getView` and warns in development if they differ.
- **Rejected plays.** Clicks always go to the engine. A refused play shows the engine's own error message in the log.
- **AI pacing.** AI actions wait 650 ms (scaled by fast mode).
- **Replays.** The AI's RNG is seeded from the match seed (`aiSeedFor`), so a seed alone replays the AI too.

**Reason:** This keeps every rule in the engine and gives step-by-step animation without the engine needing to produce intermediate states. The drift check catches any presentation bug at once. In browser testing it never fired: four full matches, rematches, and leaving mid-animation.

## 2026-12-03: Phase 1 deck menu

**Decision:** A simple `MenuScene` lets the player pick their own deck and Max's deck from the four Phase 1 decks before each duel. Esc and the results screen return to it.
**Reason:** The Phase 1 scope includes picking dev decks before a match. The room hub (Phase 5) will replace this screen.

## 2026-12-03: Smooth text on a pixel-art canvas

**Decision:** All text goes through `addText`, which renders at double resolution with linear filtering. Sprites keep nearest-neighbour filtering (`pixelArt: true`).
**Reason:** In a window smaller than 1280×720, nearest-neighbour downscaling dropped one-pixel strokes from text (dashes in the combat log disappeared). The GDD asks for readable text, and the placeholder pixel art should stay crisp.

## 2026-12-03: Second-player compensation (milestone 1.6)

**Decision:** The second player draws 1 extra card and gains 1 extra energy on their first turn (turn 2) only (GDD §4). It is on by default: `RULES.secondPlayerExtraCards = 1` and `RULES.secondPlayerExtraEnergy = 1`. Starting health stays at 40. Before the match, the battle screen shows a banner with the turn order and the bonus, which it reads from the match rules.
**Reason:** The user chose this fix after playtesting showed going first was too strong. It brings the first player's win rate from 83% to 66%. The GDD's backup, 60 starting health, helped much less and nearly broke Fortress, so it was not applied.

`npm run sim -- --games 400 --rules ...` (new option), Max's AI on both sides, 4,000 games per row, seed 1 unless noted:

| Rules | First player wins | Total turns | Deck win rates (vs other decks) |
| --- | --- | --- | --- |
| Baseline (40 health, no bonus) | 82.9% | 16.8 | Max 63, Starter 60, Poison 53, Fortress 24 |
| **+1 card, +1 energy (applied)** | **65.9%** (66.1% with seed 2) | 16.7 | Max 65, Starter 56, Poison 47, Fortress 31 |
| 60 health | 76.1% | 19.4 | Poison 69, Max 65, Starter 62, Fortress 4 |
| 60 health, +1 card, +1 energy | 63.8% | 19.3 | Poison 70, Max 64, Starter 60, Fortress 6 |
| +2 cards, +1 energy | 60.7% | 16.7 | Max 66, Starter 57, Poison 43, Fortress 34 |
| +1 card, +2 energy | 46.9% | 16.5 | Max 71, Starter 55, Poison 40, Fortress 35 |
| +2 cards, +2 energy | 41.9% | 16.3 | Max 68, Starter 54, Fortress 42, Poison 37 |

Total turns include the Fortress mirror, which still reaches the 100-turn cap in every game.

**Findings:**
- Energy matters more than cards. One extra energy is worth a whole card or more in this slice.
- 60 health barely slows the race: matches only get about 2.5 turns longer in total. It also makes Fortress hopeless (4–6% against other decks), because its few damage cards can't get through 60 health.
- The aggro mirrors still favour the first player most (Max mirror 81%, Starter mirror 75%).
- These numbers are AI against AI. Human playtesting in 1.6 should confirm them.

**Not decided:** whether 66% is close enough. The next step on the evidence is +1 card and +2 energy (47%), not 60 health. That changes the GDD's stated backup, so it is the user's call.

## 2026-12-03: Fortress dev deck gets real damage (milestone 1.6)

**Decision:** The Fortress (dev) deck swaps Counterpoint ×2 and Field Remedy for Heavy Swing ×2 and Quick Jab. Its list is now Stonewall ×3, Reinforce ×3, Ramplate ×3, Guard Up ×3, Heavy Swing ×2, Quick Jab ×1. No card or rule changed.
**Reason:** Every Fortress mirror reached the 100-turn safety cap. Shield is cheaper than damage (Stonewall gives 7 shield for 1 energy, most damage is about 5 per energy), and Ramplate's damage equals the attacker's own shield, which roughly matches the shield the defender built on their turn. With only three weak damage cards, neither side could break through.

Experiments (300 mirror games and 900 games against the other decks per row, card and deck data only):

| Change | Mirror draws | Mirror length (total turns) | Fortress vs other decks |
| --- | --- | --- | --- |
| None | 100% | 100 (cap) | 32% |
| **Counterpoint ×2 + Field Remedy → Heavy Swing ×2 + Quick Jab (applied)** | **0%** | **33** | **49%** |
| Guard Up ×3 → Quick Jab ×3 | 1% | 40 | 43% |
| Stonewall gives 5 shield, not 7 | 100% | 100 | 14% |
| Ramplate costs 0 | 0% | 14 | 96% |
| Ramplate has no cap | 100% | 100 | 34% |

Full `npm run sim -- --games 400` afterwards: no draws in any pairing. Deck win rates against the other decks: Max 59%, Fortress 53%, Starter 49%, Poison 40%. The first player wins 66% of decided games. The Fortress mirror is still long, at about 33 turns in total.

**Still open:** this fixes the dev deck, not the underlying risk. A human or Oliver (the shield rival, GDD §6) with enough shield and little damage could still stall. Phase 2 may need a rule that ends long matches, for example damage that grows after a set turn. Poison lost its easy Fortress matchup and is now the weakest dev deck.

## 2026-12-03: First-player balance accepted; Phase 1 complete

**Decision:** The user kept second-player compensation at +1 card and +1 energy, with a 66% first-player win rate in AI-vs-AI simulations, and closed milestone 1.6. Phase 1 is complete.
**Reason:** It is a clear improvement on 83%, and it was the fix the user chose. Matches are still short with the Phase 1 cards. Phase 2 adds draw, energy and Power cards, which will change the race, so the balance should be measured again then. If first-player wins need to come down, the strongest lever is extra energy: +1 card and +2 energy gave 47%.

## 2026-12-03: Engine extensions for Phase 2 (milestone 2.1)

**Decision:**
- **Energy operation.** `energy` adds energy for the current turn only. The next turn start refills to the normal amount (GDD §4 "temporary energy"). It emits `energy_gained`.
- **Calculated amounts.** A stat amount can have `plus`, `times` and `cap`, worked out as (stat + plus) × times, rounded down, then capped, and never below 0. Echo Pulse is `cardsPlayedThisTurn`, plus −1, times 3, cap 18. Cultivate is 50% of the opponent's poison: `times: 0.5`, rounded down.
- **Power triggers.** Powers carry data, not code. `triggers` (so far `card_played`, optionally limited by `cardType` or `everyNth`) fire after the played card has fully resolved, in the order the powers entered play. A power does not react to the play that put it into play, so Resonance played as the third card does not fire for itself. Cards played earlier in the turn still count towards `everyNth`. Trigger effects are not card plays, so they cannot feed `everyNth` or start a loop. Triggers stop as soon as the battle ends.
- **Iron Memory is a passive, not a trigger.** `keep_shield` changes the turn-start shield expiry itself: the player keeps `fraction` of their shield, rounded down, and loses the rest. Copies do not stack; the strongest one applies. This settles the Phase 2 open question: it acts *instead of* the clear, not after it. A trigger at turn start would have had to restore shield after it was cleared, which is harder to read.
- **Events.** `power_triggered { player, card }` comes before a power's effects, so the screen can light up the power that fired. `shield_expired` now also reports the shield left, keeping the rule that every event carries its "after" values.

**Reason:** These cover all 12 remaining GDD cards with data only. The 2.1 tests use stand-in cards (Spore Engine, Resonance and Iron Memory shapes) to check order, filtering, copies, ownership, lethal stops and the no-mutation rule. Milestone 2.2 then adds the real cards with no further engine change.

## 2026-12-03: The 24 cards and Phase 2 dev decks (milestone 2.2)

**Decision:**
- All 12 remaining GDD §5 cards are in `src/content/cards.ts` as pure data, with the GDD's first-pass numbers. No engine change was needed.
- Card readings:
  - **Arcane Note** draws before it deals its 1 damage. It is a Skill, so Spore Engine does not trigger on it.
  - **Flicker** counts itself: it refunds 1 energy when it is the third or later card of the turn.
  - **Echo Pulse** counts the *other* cards played this turn, so not itself.
  - **Cultivate** adds 50% of the current poison, rounded down: 1 poison stays 1.
  - The Power cards (Spore Engine, Iron Memory, Resonance) have no on-play effect. Their rules text starts with "Power."
- Dev decks:
  - **Poison:** Venom Needle ×3, Bitter Brew ×2, Noxious Guard ×2, Cultivate ×2, Catalytic Burst ×3, Spore Engine, Quick Jab ×2.
  - **Fortress:** Stonewall ×3, Reinforce ×2, Ramplate ×3, Shield Tap ×3, Iron Memory, Brace, Heavy Swing ×2.
  - **Spellcasting (new):** Spark ×3, Arcane Note ×3, Flicker ×3, Momentum ×2, Echo Pulse ×2, Resonance, Quick Jab.
- Tests: one block per card, five combo tests (GDD §5 examples plus Spore Engine, Resonance with Flicker, and Iron Memory with Ramplate), a powers-zone invariant, and a fuzz test of 400 games between random legal decks that between them use all 24 cards.

**Reason:** This implements the GDD cards as written, so balance problems show up in measurements rather than being guessed at.

**Finding: Spellcasting is far too strong (for milestone 2.6).** `npm run sim -- --games 200` with Max's AI on both sides:

| Deck | Win rate vs the other decks |
| --- | --- |
| Spellcasting (dev) | 90% |
| Fortress (dev) | 56% |
| Max | 42% |
| Poison (dev) | 32% |
| Starter | 31% |

Games against Spellcasting last 3.6–4.3 turns in total.

- **It is not a loop.** In 300 games against the Starter deck, Spellcasting never reached the 30-card play limit. It played at most 12 cards in a turn, and its largest hand was 9.
- **It is raw strength.** It deals about 21 damage per turn on average, with a median of 20, a 90th percentile of 36 and a maximum of 46. A 40-health opponent is usually dead in two turns.
- **Single-card tweaks don't fix it** (150 games against each other deck):

| Tweak | Spellcasting win rate |
| --- | --- |
| None | 90% |
| Spark deals 1 | 86% |
| Flicker deals 3 | 85% |
| Echo Pulse 2 per card, at most 12 | 79% |
| Momentum gives 1 energy | 72% |
| Arcane Note draws 1 | 69% |
| Echo Pulse 2/12 + Spark 1 | 69% |
| Echo Pulse 2/12 + Flicker 3 | 67% |

  Its strength comes from cheap card draw and net-positive energy feeding damage that scales with every card played.
- **Not changed yet.** These are GDD card values, and the AI work in 2.4 may move the numbers. Tuning is planned for 2.6, with the user.

## 2026-12-03: Battle screen for Powers and new cards (milestone 2.3)

**Decision:**
- **Powers row.** Each player has a row of Power chips in the gap between their panel and the play zone: the rival's row below the rival's panel, the player's above theirs. Six chips fit, two copies of each of the three Powers. A chip uses its card's group colour. A played Power flies to its slot instead of the discard pile. A chip pulses gold when its Power triggers, and hovering it shows the card's name and rules text. The rival's tooltip opens downwards and the player's upwards, so neither covers the hand. The "Powers N" line left the pile counts.
- **Energy above normal** shows as "+N" after the normal pips, for example "●●● +1" on the second player's first turn or after Momentum.
- **Card text fit.** `fitText` shrinks a text object's font one pixel at a time, down to 9px, until it fits. Cards use it for the type line and the rules text, Power chips for their names. Group names on cards are capitalised ("Attack · Spellcasting").
- **Display model.** The rows are rebuilt from the view in `settle()`, like the hand. The per-player drift check still covers the Power count.

**Reason:** The GDD (§3) asks the duel screen to show active effects. Chips keep Powers visible without taking space from the hand or the log, and the tooltip lets the player read an opponent's Power. Checked in the browser:
- A played Resonance became a chip and fired on the third card for 5 + 3 damage, with its log line.
- Both tooltips open in the right direction.
- "+1" energy shows on the second player's first turn.
- Flicker and Echo Pulse text fit on their cards.
- No drift warnings or console errors.

## 2026-12-03: AI for Powers and a search budget (milestone 2.4)

**Decision:**
- **Powers have value.** The profile weight `power` (with optional per-card `powerValues`) gives each of the AI's own Powers in play a value. It is scaled by `matchLeft`, the lower of the two players' health fractions, because a Power pays off over later turns and is worth less when either player is close to defeat. A second copy of a passive-only Power (Iron Memory) is worth nothing, because copies do not stack. The opponent's Powers are left out: the AI cannot remove them, so they would not change any choice.
- **No separate weights for energy or cards drawn.** This differs from the plan. Energy and cards left at the end of a turn are lost, so scoring them would mislead the AI. The search already values them correctly, because after Momentum or Arcane Note it searches the plays they make possible, with its own draws sampled from a shuffled copy of its draw pile. Tests show it plays Momentum when the energy buys more damage and skips it when it doesn't.
- **Search budget.** `maxNodes` caps the positions searched per sample for one decision. The budget is split evenly between the first actions, so their order does not bias the choice, and a line that runs out is scored as if the turn ended there. Max's budget is 20,000. In 22,000 measured decisions, the median was 30 positions per decision and the 99.9th percentile 14,700. The largest was 20,700, about 10,000 per sample, all in Spellcasting turns. The budget never binds today; it is a guard for deeper rival profiles. A test checks that Max's budget gives the same decision as an unlimited search on a big combo hand.
- **Max's Power weight is 5.** He is the aggressive beginner (GDD §6), so he sets up a Power only when he has energy to spare.

**Finding: valuing Powers more does not help the AI win, yet.** With both sides on the same profile, 120 games per pairing:

| Power weight | Poison (dev) | Fortress (dev) | Spellcasting (dev) | Power in play at the end (per game, per Power deck) |
| --- | --- | --- | --- | --- |
| 0 | 30% | 58% | 91% | 0.12 |
| 5 | 27% | 58% | 92% | 0.21 |
| 10 | 23% | 60% | 92% | 0.32 |
| 15 | 21% | 59% | 93% | 0.42 |
| 25 | 20% | 53% | 94% | 0.64 |

Matches last about 3 turns per player, so 2 energy on a slow Power rarely pays back; Spore Engine especially. This is a card-balance question for 2.6, together with Spellcasting's strength.

**Performance:** A simulated game takes 3.5 ms, the same as before 2.4. The first version was 40% slower because it worked out the match-length factor for every position searched, even with no Powers in play. It now does that work only when a Power is in play. Full `npm run sim -- --games 400`: Spellcasting 91%, Fortress 58%, Max 40%, Starter 32%, Poison 30% against the other decks. The first player won 63%. There were no draws, and no turn reached the play limit.

## 2026-12-03: Spellcasting tuned: Arcane Note draws 1, Momentum gives 1 energy

**Decision (chosen by the user after playtesting):** Arcane Note is now "Draw 1 card. Deal 1 damage." (GDD: draw 2). Momentum is now "Gain 1 energy." (GDD: gain 2). Momentum now pays for itself: it adds one to the play count for Flicker, Echo Pulse and Resonance, but gives no net energy. Max's search budget went from 20,000 to 50,000 positions per sample.
**Reason:** The user was dying by turn 2 against the Spellcasting dev deck. The sim agreed: Spellcasting won 90% of games, 37% of its wins came by total turn 3, and the Starter deck won only 5% against it. Draw and net energy were its fuel. Results of each option, 150 games against each other deck:

| Change | Spellcasting wins | Its wins by total turn 3 |
| --- | --- | --- |
| None | 90% | 37% |
| **Arcane Note draws 1 + Momentum gives 1 (applied)** | **53%** | **4%** |
| Arcane Note draws 1 + Echo Pulse 2 per card, at most 12 | 48% | 3% |
| Momentum gives 1 + Echo Pulse 2 per card, at most 12 | 48% | 2% |
| All three | 28% | 0% |
| Momentum costs 0 and gives 1 + Echo Pulse 2 per card, at most 12 | 81% | 17% |

This choice keeps Echo Pulse as the archetype's big finisher. It also removes the Momentum + Arcane Note loop risk by design, because neither card now gains net cards or net energy.

**After the change** (`npm run sim -- --games 400`):
- Win rates against the other decks: Fortress 72%, Spellcasting 54%, Max 49%, Starter 39%, Poison 36%.
- Starter against Spellcasting: from 5% to 39%. Total match length from 3.7 to 5.0 turns.
- Spellcasting deals 17 damage per turn on average (was 21), with a maximum of 38 (was 46). Its largest hand is 6.
- No turn reached the play limit. No draws. The first player won 63%.

**Budget:** With the new cards, a large test hand (8 cards, 4 energy) needed about 29,000 positions per sample. At 20,000, its first-action split cut Spark's line short, so the decision differed from an unlimited search. At 50,000 the decision matches, and it costs about 25 ms. In 23,700 decisions from real simulated games, the largest needed 9,000, so the budget still does not bind in normal play.

**Still open for 2.6:** the Fortress dev deck, now the strongest at 72%, and Poison, the weakest at 36%.

**GDD:** At the user's request, the GDD §5 table now shows the new values.

## 2026-12-04: Milestone 2.5, the rivals Oliver, Luna and Violet

**Decision:** Three rivals join Max (GDD §6). Each has a fixed deck, an AI profile, an introduction and a placeholder portrait:

| Rival | Difficulty | Deck | AI profile |
| --- | --- | --- | --- |
| Oliver | Intermediate | Stonewall ×3, Reinforce ×2, Ramplate ×3, Shield Tap ×2, Iron Memory, Brace, Counterpoint, Heavy Swing ×2 | Even weights; shield 0.6 up to 15; Powers 10; depth 6, 2 samples, randomness 1.0 |
| Luna | Advanced | Spark ×3, Flicker ×3, Arcane Note ×2, Momentum, Echo Pulse ×2, Resonance, Quick Jab ×2, Deep Breath | Attack-leaning (1.1 / 0.9); Powers 12; depth 8, 3 samples, randomness 0.6 |
| Violet | Champion | Heavy Swing ×2, Quick Jab ×2, Venom Needle ×2, Stonewall ×2, Ramplate ×2, Flicker ×2, Spark ×2, Echo Pulse | Careful (low-health weight 1.0 below 15); Powers 8; depth 8, 4 samples, randomness 0.2 |

The menu now has a rival picker (buttons, or keys 1 to 4). Picking a rival also picks their own deck, and the deck column can still override it. The details panel shows the rival's portrait, difficulty and introduction. Esc from a battle returns to the same rival. Portrait colours and features are presentation data (`RIVAL_LOOKS` in `src/game/layout.ts`), not content.

**Tool:** `npm run sim -- --rivals [--player-decks id,...]` plays each rival, with its own deck and profile, against a stand-in for the player: each player deck, played by Max's AI. It reports each rival's win rate, average match length and draws.

**Reason for the tuning:** The difficulty should rise in GDD §6 order against the deck a new player actually has, the Starter deck. The first drafts did not: Oliver won only 44% against Starter, less than Max. Two changes fixed it:
- **Oliver:** Guard Up ×2 became Brace and Counterpoint, and his shield weight fell from 0.8 (up to 18) to 0.6 (up to 15). He had been over-valuing shield and stacking it instead of attacking. Brace (cost 0) was worth far more than Guard Up in his deck: the same deck with Brace in place of Guard Up rose from 45% to 57% with his old profile.
- **Luna:** one Momentum became Deep Breath, taking her from 68% to 77%. Momentum gives no net energy since the 2026-12-03 tuning, so the draw does more for her combos.
- **Violet:** no change. Swapping a Spark for Bitter Brew, Shield Tap or Catalytic Burst moved her by at most 2 points against Starter or the Fortress dev deck.

**Ladder after tuning** (`npm run sim -- --rivals --games 400`, rival's win rate):

| Rival | Starter | Max | Poison (dev) | Fortress (dev) | Spellcasting (dev) |
| --- | --- | --- | --- | --- | --- |
| Max | 59% | 47% | 66% | 34% | 39% |
| Oliver | 70% | 71% | 71% | 70% | 87% |
| Luna | 77% | 79% | 80% | 28% | 60% |
| Violet | 83% | 79% | 82% | 44% | 68% |

Against Starter the order holds: Max < Oliver < Luna < Violet. Against the Max deck it nearly holds (Luna and Violet tie at 79%). No draws; Oliver's matches are the longest (8.5 turns against Starter, 14 against the Fortress dev deck), but none stalled.

**Still open for 2.6:**
- Against the Fortress dev deck, Oliver beats Violet, and Luna wins only 28%. The Fortress dev deck itself is still the strongest deck (67% against the others).
- With Max's AI playing every deck (`npm run sim`), Oliver's deck is the strongest (69%) and Violet's third (64%). Violet's edge comes partly from her more careful AI.
- Whether a playtester feels the same order as the sim.

## 2026-12-04: Milestone 2.6, simulation findings; no card changes

**Decision (user):** No card nerfs. Capping numbers is "kinda boring"; the balance problems below will be solved with new mechanics at a later date. All 24 cards keep their GDD §5 values (with the 2026-12-03 Arcane Note and Momentum tuning). The rival decks and profiles from 2.5 stay as they are.

**Tool:** Both sim modes now end with health checks (`scripts/matchStats.ts`, which replays each match's action list): first-player rate, match length (average, median, 95th percentile, longest), wins by total turn 3, matches over 20 turns, turn-limit draws, largest hand, most cards played in one turn, play-limit hits and most attack damage in one turn.

**Health checks** (`npm run sim -- --games 400`, all 8 decks, 14,400 games; the rival ladder over all 8 player decks gave the same picture):
- First player wins 60% of decided games (66% at the end of Phase 1; accepted then).
- Match length: average 6.2 total turns, median 5, 95th percentile 12, longest 24 (29 in the ladder). Wins by total turn 3: 3%.
- No turn-limit draws. No match hit the 30-play limit; the most cards played in one turn was 10.
- Largest hand: 6 in 97% of matches (the second player's first turn), 7 in 3%, 8 a handful of times.
- Most attack damage in one turn: 39.

**Stress decks** (custom decks that are not in the game, 100 games each, Max's AI):
- A draw-heavy deck (Deep Breath ×3, Arcane Note ×3, Spark ×3, Brace ×3, Quick Jab ×3) never held more than 8 cards and lost 100% to Starter.
- A turtle deck (shield, Iron Memory ×2, Field Remedy ×3, one Counterpoint) lost every game against Starter, Oliver and the Fortress dev deck, but took 20 to 33 turns on average (longest 71). The turtle mirror, and a turtle with one Ramplate, hit the 100-turn safety cap in every game.
- A poison and shield deck beat the turtle every time, in about 11 turns.

**Balance problems found (left for new mechanics):**
- Shield decks are the strongest: with Max's AI on every deck, the Fortress dev deck and Oliver's deck win about 67–70% against the others. Ramplate deals damage equal to your shield (up to 15) without spending it, so Stonewall + Reinforce + Ramplate gives 13 shield and 13 damage for 3 energy.
- Poison is the weakest (27–31%). Most matches end within about three turns per player, before poison has ticked for long, and Catalytic Burst (2 energy) comes too late.
- Because of the above, Oliver's deck beats Violet's (Violet wins 41% against it), and Luna wins only 22–24% against shield decks. Against the Starter deck, the deck a new player has, the ladder still rises in order (Max 59%, Oliver 70%, Luna 77%, Violet 83%).

Card-number fixes that were measured and turned down (8 decks, 100–150 games per pairing):

| Change | Shield decks | Poison | Deck spread |
| --- | --- | --- | --- |
| None | 66–67% | 31% | 31–67% |
| Ramplate capped at 10 | 56% | 33% | 33–66% |
| Ramplate deals half your shield | 24–26% | 44% | 24–71% |
| Ramplate costs 2 | 20–23% | 46% | 20–72% |
| Stonewall gives 5 shield | 50–52% | 37% | 37–60% |
| Catalytic Burst costs 1 | 62–63% | 51% | 34–63% |
| Ramplate cap 10 + Catalytic Burst costs 1 | 52% | 56% | 37–63% |

**Hand size:** resolved. No hand limit, as the GDD has none; nothing in normal play or the draw-heavy stress deck went above 8 cards.

**Stalemates:** no rival matchup stalls, so Phase 2 needs no rule. A deck with almost no damage can stall against another such deck, and drags out a loss against the rivals. That becomes possible once players build their own decks (Phase 3), so the rule stays open until then.

**New idea (user, open):** a minimum deck size instead of an exact one, so a bigger deck is less consistent. The engine currently requires exactly `RULES.deckSize` (15) cards in `validateDeck`. This mostly matters with the Phase 3 deckbuilder.

## 2026-12-04: Phase 2 complete

**Decision:** The user closed milestone 2.6 and Phase 2. All 24 GDD §5 cards are in the game, Powers work, and the four rivals (Max, Oliver, Luna, Violet) each have a deck, an AI profile, an introduction and a placeholder portrait. The cards keep their GDD values; the shield-versus-poison imbalance waits for new mechanics, and stalemates and a minimum deck size wait for the Phase 3 deckbuilder (see the 2.6 entry above).
**Reason:** Phase 2's goal (GDD §9: the 24 cards, their interactions, four AI profiles, tests and simulations that look for loops and balance problems) is met. The simulations found no loops and no stalls among the real decks, and the balance problems are recorded with the options that were measured.

## 2026-12-04: Phase 3 plan approved

**Decision:** The user approved the Phase 3 plan (collection and deckbuilder), with these defaults:
- **New pure layer `src/meta/`** for everything outside a duel: the collection and active deck now, the economy and progression later. Like the engine it has no Phaser, DOM, timers or `Math.random`. It may import `engine` and `content`; `game` may import it.
- **Deck size** becomes a min–max range in `RULES`, kept at exactly 15 for now. A minimum on its own does not make decks less consistent, because a player who wants consistency builds at the minimum. Only a larger required size or a lower copy limit does that, and a larger size also means a bigger starting collection. 3.6 measures 20-card decks and a 2-copy limit, and the options go to the user.
- **A minimal local save** (collection and active deck, versioned, safe fallback) moves forward from Phase 6 into 3.5, because without it every page reload wipes deck edits during playtesting. Coins, unlocks and the reset screen stay in later phases.
- **No stalemate rule yet.** Every rival deck deals damage, so a player-built deck cannot stall against one; a turtle deck only loses slowly. 3.6 measures this.
**Reason:** GDD §9 Phase 3 (owned quantities, starter deck, catalogue, deck validation) and the §5 deckbuilder requirements, kept playable and testable before the economy exists.

## 2026-12-04: Collection model (milestone 3.1)

**Decision:**
- **`src/meta/`** is a new pure layer, with the same determinism rules as the engine (ESLint and `tsconfig.pure.json`). It may import `engine` and `content`; `engine`, `content` and `ai` may not import it. The boundary test covers it.
- **`Profile`** = `{ collection, activeDeck }`, plain JSON so it can be saved as it is (3.5). The collection maps card ids to owned copies, with sorted keys and only counts above 0, so two equal collections serialise the same way.
- **Deck edits** check, in order: unknown card, not owned, copy limit, every owned copy already in the deck, deck full. So a player who owns five Quick Jabs is told about the copy limit, and one who owns two is told they have no more.
- **Unfinished decks can be saved.** The deckbuilder should not lose work just because a deck has 12 cards. Saving refuses only problems that edits can't create anyway (unowned copies, unknown cards, too many copies), which protects against bad saved data. The duel check (`activeDeckProblems`) refuses the wrong size too (GDD §5: "reject incomplete or illegal decks before a battle starts").
- **Deck stats** report cards per energy cost from 0 up to the highest cost in the catalogue, so the curve has a fixed width (0, 1, 2 today).
**Reason:** GDD §5 "Deckbuilder" and §7 starting collection, kept free of Phaser so the deckbuilder scene (3.4) only displays it and sends edits.

## 2026-12-04: Deck size as a range (milestone 3.2)

**Decision:** `RULES.deckSize` is replaced by `minDeckSize` and `maxDeckSize`, both 15, so the game still asks for exactly 15 cards (GDD §5). `validateDeck` accepts any size in the range; its `wrong_size` problem now carries `min` and `max`, and reads "it needs exactly 15" or "it needs 15 to 20". Deck edits in `src/meta` stop at `maxDeckSize`. The sim takes both as `--rules` keys and refuses a minimum above the maximum.
**Reason:** The user's minimum deck size idea, and the 3.6 measurements of larger decks, become a data change instead of a code change. Nothing else in the engine depends on the deck size: drawing and reshuffling already work for any size, and the fuzz invariants count each player's actual deck.

## 2026-12-04: Binder scene (milestone 3.3)

**Decision:**
- The binder shows all 24 cards in an 8×3 grid of normal-size cards, so every card fits on one screen with no scrolling. Filters (All and the four groups, keys 1 to 5) narrow it down.
- Each card has a count chip ("×3") on its art. Unowned cards are faded to 45% with a "Not owned" chip, but stay visible (GDD §5).
- Clicking a card opens a full-size view: the card drawn at 2× (a whole-number scale, so the pixel art stays crisp), its rarity in colour, group, type, cost, rules text, how many you own and how many are in your deck. Left and Right step through the filtered cards.
- The header tracks distinct cards collected out of 24 and total copies (GDD §7).
- The binder is reached from the menu (B) until the room arrives. Esc returns to the menu with its rival and deck choices kept.
- The profile lives in `src/game/profileStore.ts`, in memory only until 3.5. In development, `profile.grantAll()` in the browser console gives three of every card, until the dev presets arrive in 3.5.
**Reason:** GDD §3 (bookshelf or binder: browse the complete collection and inspect cards) and §5 (unowned cards visible but not usable).

## 2026-12-04: Deckbuilder scene (milestone 3.4)

**Decision:**
- **Lists, not card grids.** The collection is one compact row per card (all 24 fit without scrolling): group stripe, cost, name, rarity letter and "in deck / owned". The deck is one row per distinct card, sorted by cost then name, with type and copies. Hovering any row shows the card at 2× in the middle, so the lists stay compact and the full card is still one glance away.
- **Click to add, click to remove.** A refused add says why in the status line ("You don't own this card yet", "Every copy you own is already in the deck", the copy limit, a full deck), using the messages from `src/meta`.
- **A working copy, saved on request.** Edits change a copy of the active deck; S saves it to the profile, R reverts to the last save. Esc with unsaved changes asks once ("press Esc again to leave without saving, or S to save") instead of silently discarding work.
- **Unfinished decks can be saved** (decided in 3.1). The header says "ready" or "not ready", and the problems under the deck list say what stops a duel, so a half-built deck is never mistaken for a legal one.
- **Energy curve** as one bar per cost (0, 1 and 2 today), with attack, skill and power counts and the average cost (GDD §5).
- The menu's bottom row is now Start duel, Deck (D) and Binder (B). The menu's own player-deck choice does not use the active deck yet; that is milestone 3.5 ("My deck").
**Reason:** GDD §5 "Deckbuilder": owned and deck quantities, cost, effects, rarity, deck size, energy curve, add and remove owned cards, inspect them, save one active deck, and reject illegal decks before a battle.

## 2026-12-04: My deck, dev presets and the local save (milestone 3.5)

**Decision:**
- **Save format.** `{ version: 1, profile: { collection, activeDeck } }` as JSON in local storage under `the-collector.save`. Parsing and repair are pure (`src/meta/save.ts`); `src/game/profileStore.ts` only reads and writes storage. The profile is saved on every change (a deck save or a preset), the GDD §8 "save after a completed transaction".
- **Loading safely.** No save gives a starting profile. A save with unknown cards (for example a card renamed in a later version), bad counts, or deck copies the player doesn't own is repaired: those parts are dropped, in order, and the menu says so. A save that can't be read at all (bad JSON, wrong shape, an unknown version) starts a fresh profile, but its text is first copied to `the-collector.save.unreadable`, so a newer or broken save is never silently lost. Repair does not enforce copy limits or deck size; the duel check still refuses those. If the browser blocks storage, the game plays on without saving.
- **My deck** is the saved active deck, at the top of the menu's player decks and the default. It shows "(not ready)" with its problems in the details panel, and Start duel refuses it with the reasons (GDD §5). The dev decks stay available for testing and ignore ownership. `?deck=my_deck` works in URLs; the URL default stays the starter deck so a URL always means the same match. Copied replays now include the player's cards, since My deck changes.
- **Dev collection presets** in the menu's top-left corner: Starter, All ×3 (three of every card on top of the starter cards) and Random +30 (thirty cards drawn evenly with a seeded RNG; rarity weights wait for packs). Each keeps the starter cards and resets the active deck to the starter deck, so My deck is always legal afterwards. A preset replaces the collection, so it needs a second click to confirm. The presets are a stand-in for packs and should go once Phase 4 adds them.
- The menu subtitle now says "Phase 3 prototype".
**Reason:** The approved Phase 3 plan (a minimal save moved forward from Phase 6 so playtesting the deckbuilder survives a reload) and GDD §5 and §8.

## 2026-12-04: Milestone 3.6 measurements: player-built decks, deck size and copy limits

**Player-built decks against the rivals** (decks a player could build with every card; Max's AI plays them; 200 games per rival; player's win rate, average total turns, longest match):

| Player deck | Max | Oliver | Luna | Violet |
| --- | --- | --- | --- | --- |
| Turtle (shield and healing, no damage) | 0%, 18 turns, max 49 | 0%, 26, max 52 | 0%, 11, max 22 | 0%, 15, max 31 |
| Turtle + 2 Ramplate | 22% | 2%, max 63 | 46% | 40% |
| Shield wall (the Fortress dev deck) | 65% | 26% | 75% | 56% |
| All-in aggro (Quick Jab, Heavy Swing, Shield Tap, Spark, Flicker ×3) | 88% | 33% | 73% | 59% |
| Poison control | 59% | 75% | 35% | 35% |
| Spell combo | 51% | 7% | 31% | 24% |
| Healer (Field Remedy, Guard Up, Counterpoint, attacks) | 30% | 5% | 25% | 7% |

- **No stalls.** Every rival deals damage, so no player deck can stall against one; no match reached the turn limit. A turtle deck just loses slowly (up to 63 turns). The stalemate rule stays unneeded while rivals are the only opponents.
- **Oliver is the wall, not Violet.** For most player decks Oliver is the hardest rival; only poison beats him (75%). A simple aggro deck beats Violet 59% of the time, and the shield wall 56%. This follows from the shield imbalance recorded on 2026-12-04 (2.6), and is for the new mechanics to solve.

**Consistency: deck size and copy limits** (all 8 decks, Max's AI, 120 games per pairing; 20-card and 2-copy versions of each deck were built by hand in the spirit of each deck; "key pieces" is the chance a deck has its combo in its first two hands, from 20,000 shuffles):

| Rules | Key pieces in first two hands (Fortress, Spellcasting, Poison) | Deck win rates (spread) | Rival ladder vs Starter (Max, Oliver, Luna, Violet) | First player | Average turns |
| --- | --- | --- | --- | --- | --- |
| **15 cards, 3 copies, draw 5 (now)** | 98%, 91%, 98% | 30–70% (40) | 59, 64, 74, 83 | 61% | 6.0 |
| 20 cards, 3 copies | 89%, 90%, 89% | 34–69% (35) | 51, 60, **44**, 85 | 59% | 6.8 |
| 15 cards, 2 copies | 91%, 91%, 90% | 31–72% (41) | 50, **45**, 50, 83 | 60% | 6.5 |
| 15 cards, draw 4 | 92%, 80%, 91% | 19–68% (49) | 56, 55, **30**, 59 | 56% | 6.7 |
| 20 cards, draw 4 | 81%, 80%, 78% | 19–65% (46) | 49, 45, **19**, 61 | 55% | 7.7 |

- **Why decks are so consistent:** drawing 5 cards a turn from 15 means a player sees two-thirds of their deck by their second turn and all of it by their third. A bigger deck or fewer copies only trims this (98% to about 90%); drawing fewer cards trims it more.
- **Every option changes balance more than consistency.** 20 cards and 2 copies both weaken Luna and the combo decks (fewer full chains) and help Starter and Poison a little. Drawing 4 hits combo decks hard (Spellcasting 19%) and lowers the first-player advantage (56%). Each option breaks the rival ladder, so the rivals would need retuning.
- **Costs beyond balance:** 20-card decks need a 20-card starting collection (the GDD starter deck is 15). A 2-copy limit needs at least 8 different cards in every deck, so the starter collection (6 different cards) would have to change too.

**Decision (user, 2026-12-04):** keep 15-card decks, at most 3 copies, and 5 cards drawn a turn. Every option lowered consistency only a little, broke the rival ladder and needed a new starter collection. Deck consistency will be revisited with the new mechanics, when the rivals are rebalanced anyway. `minDeckSize` and `maxDeckSize` stay in `RULES` so a range can be tried later without code changes.

## 2026-12-04: First-player advantage: measured, no change until costlier cards arrive

**Playtest finding (user):** going first still feels strong, especially with the starter deck against the Starter deck.

**Measurements** (Max's AI on both sides; first player's win rate; the Starter mirror from 1,200 games, all 8 decks from 3,600, the rival ladder from 1,200 against the Starter deck):

| Option | Starter mirror | All decks | Rival ladder (Max, Oliver, Luna, Violet) |
| --- | --- | --- | --- |
| Now: second player +1 card, +1 energy on their first turn | 74% | 60% | 58, 69, 78, 84 (in order) |
| Second player +1 card, +2 energy | 49% | 42% | 63, 72, 77, 86 (in order) |
| Second player +2 cards, +1 energy | 70% | 52% | — |
| Second player +3 cards, +1 energy | 67% | 47% | — |
| First player draws 1 fewer on turn 1 (bonus unchanged) | 68% | 52% | 61, 69, 72, 80 (in order) |
| First player draws 2 fewer on turn 1 | 61% | 44% | — |
| First player −1 energy on turn 1 | 39% | 37% | — |

- **The cause is short matches, not cantrips.** The Starter deck has no draw cards, yet its mirror is the most lopsided. Matches last about 6 turns in total, so the first player usually gets one more attack turn than the second.
- **Energy is the big lever.** Every card costs 0–2, so one energy is nearly always one more card played: one point moves the first-player rate by about 25 points, one card by only 5–8.
- The first-player rules ("draws fewer", "less energy") were added only for the measurement and then removed.

**Decision (user):** no change for now. Higher-cost cards are planned; they should lengthen matches and change what a point of energy is worth, so the bonus will be measured again when they arrive. If a fix is wanted before then, the second player's first-turn energy bonus going from +1 to +2 is the one-number option that evens the mirror.

## 2026-12-04: Card numbers scaled down by about 0.7 (damage, shield, healing and poison)

**Playtest finding (user):** damage feels high. A 1-cost Quick Jab took 5 of 40 health, and matches lasted about 6 turns in total.

**Decision (user asked to reduce damage across the board):** every damage, shield, healing and poison number on the cards is multiplied by about 0.7 and rounded; starting health stays at 40 and energy at 3. Draw and energy effects, Cultivate's 50%, Catalytic Burst (it reads the poison) and Iron Memory's half are unchanged. The GDD §5 table is updated.

| Card | Was | Now |
| --- | --- | --- |
| Quick Jab | 5 damage | 4 |
| Heavy Swing | 11 damage | 8 |
| Guard Up | 6 shield | 4 |
| Field Remedy | 4 health | 3 |
| Counterpoint | 3 damage, 3 shield | 2, 2 |
| Venom Needle | 2 damage, 3 poison | 1, 2 |
| Bitter Brew | 4 poison | 3 |
| Noxious Guard | 4 shield, 2 poison | 3, 1 |
| Stonewall | 7 shield | 5 |
| Shield Tap | 4 damage, 2 shield | 3, 1 |
| Reinforce | 3 shield, +3 | 2, +2 |
| Ramplate | cap 15 | cap 11 |
| Brace | 2 shield | 1 |
| Spark | 2 damage | 1 |
| Flicker | 4 damage | 3 |
| Echo Pulse | 3 per other card, cap 18 | 2, cap 12 |
| Resonance | 3 damage | 2 |

**Why all of them, not only damage:** cutting only damage (×0.7) let shield outgrow it: 160 of 3,600 deck-pairing games hit the turn limit at ×0.6, and at ×0.7 the rival ladder broke (against the Starter deck Oliver won only 7%, Luna 38% and Violet 48%). Corrected 2026-12-04: an earlier version of this entry said Oliver won 93%, misreading the sim's column. Scaling every number keeps the groups in proportion. It is close to raising health to about 57, but it leaves room above the numbers for the planned higher-cost cards.

**Results** (`npm run sim`, 200 games per pairing; `--rivals`, 300 games; before → after):

- Match length: 6.2 → 8.7 total turns on average (longest 35); no turn-limit draws. Most attack damage in one turn: 38 → 27.
- First player: 60% → 58% across all decks; 74% → 66% in the Starter mirror.
- Rival ladder against the Starter deck: Max 58 → 58, Oliver 69 → 72, Luna 78 → 83, Violet 84 → 87, still in order.
- Deck win rates (mirrors excluded): Violet 65, Oliver 62, Fortress 62, Poison 59, Luna 49, Spellcasting 36, Max 35, Starter 31. Poison rose from 27–31% to 59%: poison has time to tick in longer matches. Shield decks are still strong.
- Player-built decks against the rivals (200 games each): a no-damage turtle still loses every game but lasts up to 80 turns against Oliver and Violet. Poison control now beats every rival (Max 89%, Oliver 99%, Luna 54%, Violet 72%); all-in aggro 95/37/80/62; spell combo 55/11/27/19.
- Some small numbers round to 1 (Spark, Brace, Arcane Note's damage, Shield Tap's and Noxious Guard's second number). Hand-tune them if they feel weak in play.

**Also measured, not adopted (options for the user):** ramping energy (start at 1, +1 per own turn, up to 5) with these card numbers gives matches of about 9 turns but makes going first worse (79% in the Starter mirror), because the first player reaches every energy step first. Keeping the second player's +1 card and +1 energy and adding extra starting health for the second player evens it: +4 health gives 55% (all decks 49%), +5 gives 48% (46%), +10 overshoots (17%). Extra cards, a starting shield, or the first player drawing fewer barely helped (73–79%). The user does not want a +2 energy bonus. With flat energy, +4 health for the second player overshoots (33%). With ramping energy Oliver rises to about 85% against the Starter deck, so the rivals would need retuning.

## 2026-12-04: Catalytic Burst costs 3 (was 2)

**Request (user):** raise the costs of the strongest cards, up to 3 for now; which cards was left to Claude.

**How strength was judged:** after the 0.7 scaling, 1 energy buys about 4 damage, 4–5 shield or 3 poison. Three cards clearly beat that: Ramplate (1 energy for damage equal to your shield, up to 11, keeping the shield), Catalytic Burst (damage equal to the opponent's poison, often 7–10 or more) and Cultivate (+50% poison; a stack of n deals n(n+1)/2 over time, so +3 poison is worth far more than 1 energy). Everything else is near the rate or below it.

**Measured** (deck pairings, 150 games each; rival ladder against Starter, 300 games; player-built decks against the rivals, 200 games):

| Change | Deck win rates (mirrors excluded) | Rival ladder | Player-built poison control vs Max, Oliver, Luna, Violet | Stalls |
| --- | --- | --- | --- | --- |
| None | Poison 60, shield decks 62–63 | 58, 72, 83, 87 | 89, 99, 54, 72 | none |
| Ramplate 2 | Fortress 18, Oliver 18 | 58, **4**, 83, 76 | — | 34 turn-limit draws |
| **Catalytic Burst 3** | **Poison 43**, others 34–66 | unchanged | **74, 94, 34, 55** | none |
| Catalytic Burst 3 + Cultivate 2 | Poison 34 (weakest again) | unchanged | 57, 87, 27, 41 | none |

**Decision:** only Catalytic Burst goes up, to 3. Ramplate stays at 1: it is the shield decks' only real attack, and at 2 they collapse and stall. Cultivate stays at 1, since Poison falls back to the weakest group otherwise. Final run: Violet 66, Fortress 65, Oliver 64, Luna 52, Poison 42, Max 39, Spellcasting 38, Starter 34; first player 57%; average 8.8 turns, no turn-limit draws; rival ladder 58, 72, 83, 87. The deckbuilder's energy curve now runs from 0 to 3.

## 2026-12-04: Phase 3 complete

**Decision:** The user playtested and closed Phase 3. The player has a collection and one active deck (`src/meta/`), a binder, a deckbuilder, "My deck" in the menu, dev collection presets and a versioned local save. Decks stay at 15 cards with at most 3 copies. Playtesting led to two balance changes: card numbers scaled down by about 0.7, and Catalytic Burst at 3 energy (entries above).
**Reason:** Phase 3's goal (GDD §9: owned quantities, the starter deck, the catalogue and deck validation, plus the §5 deckbuilder) is met and playable. Still open: going first (66% in the Starter mirror; ramping energy with extra health for the second player is the measured option), shield decks being the strongest group, and a stalemate rule for when two player-built decks can meet.

## 2026-12-04: Phase 4 plan approved

**Decision:** The user approved the Phase 4 plan (economy and packs): profile v2 and save migration, economy rules in `src/meta/economy.ts`, battle rewards, a shop and pack-opening scene, menu progression, and an economy sim. Numbers start at the GDD §7 suggestions (50 per win, 10 per loss, 25 first-win bonus, 50 per booster, 3 common + 1 uncommon + 1 rare-or-uncommon slot at 20%). Defaults: only real matches pay (My deck against the rival's own deck on a fresh seed; dev decks, same-seed rematches and `?seed=` URLs are practice); locked rivals cannot be picked; extra copies stay in the collection; the rival ladder is unchanged.
**Reason:** GDD §9 Phase 4 ("rewards, shop, purchase, five-card pack opening, unlocks and progression; make purchase/reward actions atomic and prevent duplicate claims"). Practice matches pay nothing so a known winning seed cannot be farmed for coins.

## 2026-12-04: Milestone 4.1: profile v2 and save version 2

**Decision:** The profile gains `coins`, `unopenedPacks`, `unlockedRivals`, `rivalRecords`, `packRng`, `nextMatchId` and `openMatch`, and the save moves to version 2. The economy's numbers live in one `ECONOMY` object (`src/meta/economy.ts`), like the duel's `RULES`.
- **New players** start with the starter deck, 0 coins, one free booster and Max unlocked (GDD §7).
- **Version 1 saves** keep their collection and deck and get a new player's coins, free booster and unlocks. The upgraded save is written back at once, so the free booster is given only once.
- **Repairs field by field:** a bad or missing value falls back to a new player's value with a note; unknown rivals are dropped; unlocks are kept in ladder order and always include the first rival; all-zero records are left out.
- **Unlocks are stored, not worked out from wins,** so the dev "unlock all" button (4.5) can set them.
- **The booster RNG lives in the save** (seeded randomly by the game layer for a new profile), so reloading cannot reroll a pack.
- **An open match is never saved:** a match left by reloading earns nothing and records no loss.
- **Dev presets** now replace only the collection and deck; coins, boosters, unlocks and records stay.
**Reason:** GDD §7 (starting state, tracking wins and losses and unlocks) and §8 (versioned save, safe with missing or invalid data). Everything the economy rules in 4.2 need is in one save version, so the format does not change again within Phase 4.

## 2026-12-04: Milestone 4.2: economy rules

**Decision:** The economy rules are pure functions in `src/meta`: `matches.ts` (`beginMatch`, `settleMatch`, `unlockAllRivals`) and `packs.ts` (`buyPack`, `openPack`, `grantCoins`, `grantPacks`). The numbers stay in `ECONOMY` (`economy.ts`); keeping the rules in their own files avoids an import cycle with `profile.ts`.
- **Exactly-once payment:** `beginMatch` stores the open match's id; `settleMatch` pays only for that id and clears it. Settling twice, settling an earlier match after a new one began, or settling after a reload (the open match is never saved) pays nothing and changes nothing.
- **Rewards:** win 50, plus a 25 first-win bonus per rival; loss 10. A draw (only the simulation turn cap makes one) pays like a loss and is recorded as neither a win nor a loss.
- **Unlocks:** a win unlocks the next rival on the ladder if it is not unlocked yet; the first win against the last rival reports `championDefeated` once.
- **Boosters:** slots in a fixed order (three commons, one uncommon, then the rare-or-uncommon slot), each card of a rarity equally likely. The rare roll comes first from the profile's RNG, then the five draws, so the same save always opens the same cards.
- **"New" cards:** the first copy in a booster of a card the player did not own before.
**Tests:** every reward and refusal, double claims, the ladder from Max to Violet, buying with too few coins, opening with no booster, pack contents over 200 seeds, odds over 20,000 boosters (rare slot about 20%, each common within 5% of its share), and a 50-seed fuzz test that checks coins, boosters and copies always add up and survive a save.

## 2026-12-04: Milestone 4.3: battle rewards

**Decision:** Every duel is either real or practice (`MatchSetup.mode`). A real match is My deck against the rival's own deck, on a fresh random seed, against an unlocked rival; the battle scene opens it with `beginMatch` when it starts and pays it with `settleMatch` once when the duel ends. Everything else is practice and says why on the results panel: not My deck, the rival not using their own deck, a chosen seed (a `?seed=` URL or the same-seed rematch), or a locked rival.
- **Rematch (R)** uses a fresh seed and works the mode out again, so rematching a real match is real; **same seed (S)** is always practice.
- **Leaving early** (Esc or a reload) abandons the open match: no coins and no loss.
- **Results panel:** the coins earned and why (win or loss, first-win bonus), the new total, an unlocked rival, a "Champion!" title and line the first time Violet is beaten, and a hint when a booster is affordable. A solid panel now sits behind the results so the lines stay readable over the board.
**Checked in the browser:** from a new profile, losses paid 10 each and were recorded once; a win paid 75 (50 + 25 first-win bonus) and unlocked Oliver; a reload during a real match recorded nothing; a `?seed=` match with My deck paid nothing and said "the seed was chosen".
**Reason:** Phase 4 plan defaults ("only real matches pay", "leaving mid-match earns nothing and records no loss"). Practice on a chosen seed pays nothing, so a known winning seed cannot be farmed.

## 2026-12-04: Milestone 4.4: shop and booster opening

**Decision:** A shop scene (S from the menu) buys and opens boosters.
- **Buying asks twice:** the first click (or B) shows "Spend 50 of your N coins on a booster?"; the second buys, Esc or any other action cancels. With too few coins the button is disabled and the shop says how many more are needed.
- **Opening saves first:** `openPack` runs and the profile is saved before the first card is turned over, so leaving or reloading mid-reveal keeps the cards. The header's collection count waits until the last card is shown, so it does not spoil the reveal.
- **The reveal:** five face-down cards are dealt in slot order (commons, uncommon, then the rare-or-uncommon slot). Click a card or press Space to flip the next; A reveals all. Each card shows its rarity in colour (common muted, uncommon blue, rare gold with a glow and a small pop), a "NEW" badge for a card not owned before, and the owned count. A summary line follows (new cards, any rare), then "Open next (O)" while boosters remain.
- **Menu:** a Shop (S) button joins Deck and Binder; the battle results' booster hint points to it.
**Checked in the browser:** a new profile opened its free booster (4 new cards, header 6 → 10 of 24); buying with 30 coins was refused, with 120 asked first and then paid 50 once; a booster with a rare showed the gold rare; cards were saved with only one card turned over, and a reload kept coins, boosters and cards.
**Reason:** Phase 4 plan (GDD §3 shop, §7 boosters). The confirm guards against spending by accident; saving before the reveal keeps opening atomic, matching `openPack`.

## 2026-12-04: Milestone 4.5: menu and progression

**Decision:** The menu shows progress and enforces the ladder.
- **Stats bar** under the title: coins, unopened boosters, distinct cards out of 24 with total copies, and the total record (real matches only). It replaces the "Phase 3 prototype" subtitle.
- **Rival buttons** show each rival's record. A locked rival's button is disabled and says "Locked: beat X"; picking it from the keyboard explains how to unlock it, and a locked rival handed back by another scene falls back to Max. The rival panel shows the record and whether the first-win bonus is still available.
- **Champion banner:** "Champion defeated!" in gold once Violet has a real win. It is read from the records, so it stays after later losses; unlocking every rival does not trigger it.
- **Booster reminder:** when the menu opens with boosters waiting (and no other notice), it says so and points to the shop.
- **Dev progress buttons** (top right, next to the dev collection presets): +500 coins, +5 boosters, unlock all. They apply at once, since none of them takes anything away.
- **Pure summaries** in `src/meta/progress.ts` (`rivalLadder`, `isChampionDefeated`, `profileStats`), with tests.
**Checked in the browser:** a new profile shows Max open and the others locked with the rival to beat; a keyboard pick of Luna was refused with the reason; after a scripted ladder run (6 real matches, 320 coins) every button showed its record and the banner appeared; the dev buttons gave 500 coins, 6 boosters and all four rivals, and the save kept them.
**Reason:** Phase 4 plan (GDD §6 unlock order, §7 tracking wins and losses, §9 "champion defeated").

## 2026-12-04: Milestone 4.6: economy simulation and playtest

**What was built:** `npm run sim -- --economy` (`scripts/economy.ts`). Each career starts from `startingProfile` and plays real matches only, paid by `settleMatch`. After each match the player buys and opens every booster it can afford; after new cards it rebuilds its deck by copying each known deck (starter, rivals', dev) as closely as the collection allows (filling gaps with owned cards of the same groups, then neutrals) and keeping the candidate that wins most in 16 test games against the next rival. Two rival policies: **push** (always the newest rival not beaten, then the champion) and **smart** (the best expected payout, counting the first-win bonus and an unlock as worth 100 coins, so it farms easier rivals when the next is out of reach). A career ends at the champion plus a full playset, or after 100 matches. The stand-in is Max's AI by default; `--player-ai violet` is a stronger, steadier player.

**Results** (20 careers per policy, seed 1; push / smart; Max's AI, then Violet's AI):

| Matches needed (median, 10th–90th) | Push, Max AI | Smart, Max AI | Push, Violet AI | Smart, Violet AI |
| --- | --- | --- | --- | --- |
| Unlock Oliver | 1 (1–3) | 1 (1–3) | 1 (1–2) | 1 (1–2) |
| Unlock Luna | 3 (2–7) | 3 (2–7) | 3 (2–4) | 3 (2–4) |
| Unlock Violet | 7 (4–11) | 7 (4–11) | 6 (3–9) | 6 (3–9) |
| Beat the champion | 9 (6–13) | 13 (6–17), 19 of 20 | 7 (5–14) | 10 (5–23) |
| All 24 cards | 41 (21–62), 18 of 20 | 41 (20–82) | 40 (19–62), 18 of 20 | 34 (17–59), 19 of 20 |
| Full playset | 63 (40–92), 15 of 20 | 57 (33–78), 16 of 20 | 65 (42–99), 16 of 20 | 54 (29–84), 15 of 20 |

- **At the champion:** about 340–520 coins earned, 6–9 boosters opened, 18–20 of 24 cards. The winning decks were mostly built on the Poison dev deck or Violet's and Oliver's decks: cards from boosters matter, as the plan intended.
- **Coins:** 33–41 per match, so a booster every 1.2–1.5 matches.
- **New cards per booster:** booster 1: 3.3; boosters 2–5: 1.9; 6–10: 0.8; 11–20: 0.2; 21–40: 0.04. After about 10 boosters nearly every card is a duplicate, and once the playset is complete (and the champion beaten) coins and boosters have no use; careers ended with about 280 copies for a playset of 69.
- **Rival difficulty:** the player's win rate was Max 57–76%, Oliver 51–87%, Luna 32–35% (push), Violet 54–62%. Luna, not Violet, is the wall. The rival ladder with dev decks shows why: the matchups are rock-paper-scissors. Fortress beats Luna (73%) and Max (70%) and is the best deck against Violet (59%), but loses to Oliver (23%); Poison beats Oliver (62%) but loses to Luna (18%) and Violet (25%); Spellcasting loses to everyone but Max. Only against the Starter deck does difficulty rise Max < Oliver < Luna < Violet.
- **Smart is slower to the champion** because it farms Max or Oliver while Violet is unlikely to fall, which pays more coins and cards first.

**Full loop in the browser** (fresh save, the player driven by Violet's AI, my test save restored afterwards): the menu pointed to the free booster; the shop opened it (4 new cards); a real win against Max paid 75 and unlocked Oliver; the shop bought and opened the next booster. Then a push player with an owned-cards Fortress deck lost to Oliver five times in a row (10 coins each, so a booster every 5 losses). With every card (dev preset, which kept coins and records) it beat Oliver, Luna and Violet: each results panel showed the coins, the first-win bonus and the unlock, the last said "Champion!", and the menu showed the champion banner and every record.

**Caveats:** the stand-in tries nine deck copies with test games after every booster, which is better deckbuilding than a new player's, but it plays worse than a careful human (Max's AI has noise 1.5). Real players will probably be slower to build and faster to win.

**Options for the user** (no numbers changed yet):
1. **Keep the numbers.** The champion falls in roughly an hour of play, with boosters clearly needed; the collection takes 40–65 matches.
2. **Make Violet the final wall.** Retune Violet's deck or AI so she is harder than Luna for collection decks (a content change; the rival sim and economy sim measure it).
3. **Soften losing streaks.** Raise the loss reward from 10 to 15–20, so a stuck player still gets a booster every 3–4 losses.
4. **Late-game duplicates.** Boosters become empty after about 10. Duplicate protection (a slot rerolls a card already owned up to its copy limit) is a small change to `openPack`; converting extras to coins is out of Phase 4 scope (GDD §10a-style idea for later).
**Reason:** Phase 4 plan, milestone 4.6 ("the economy sim, the full loop from a fresh save, findings, options to the user").

## 2026-12-04: Phase 4 complete: the economy keeps its numbers

**Decision:** The user chose option 1 after milestone 4.6: keep the planned economy (win 50, loss 10, first-win bonus 25, booster 50 with three commons, one uncommon and a 20% rare slot). Phase 4 is complete.
**Left for later (recorded, not scheduled):** making Violet the hardest rival for decks built from boosters (Luna is now the wall), a larger loss reward to soften losing streaks, and duplicate protection for late boosters. The economy sim (`npm run sim -- --economy`) measures any of them.
**Reason:** The champion falls in roughly an hour of play and needs cards from boosters, which is what the Phase 4 plan wanted; the remaining issues are about the late game and rival order, which the user prefers to revisit with later content.

## 2026-12-04: Phase 5 plan approved

**Decision:** Phase 5 builds the bedroom (GDD §3, §9.5) in six milestones (5.1–5.6, listed in CLAUDE.md): save v3 and pure room rules, the room scene, the computer (Rivals and Shop apps), the desk and bookshelf, the display cabinet and bed, then a playtest against GDD §11. Defaults: smooth four-directional movement, 6 display slots, a day counter for show only, boosters opened at the computer after buying and at the desk, placeholder art drawn in code in the style guide's palette. The current menu becomes a dev menu behind a key.
**Reason:** Approved by the user. The room is the last missing piece of the MVP loop (GDD §11: "a new player can enter the room and interact with each functional object").

## 2026-12-04: Milestone 5.1: save version 3 and the room's rules

**Decision:**
- **Favourites and the day** live in the profile (`favorites`, `day`) with pure functions in `src/meta/display.ts`. The cabinet holds 6 distinct owned cards in shelf order; adding refuses unknown, unowned or repeated cards and a full cabinet. The day starts at 1 and only the bed changes it.
- **Save version 3.** A version 2 save keeps everything and gets an empty cabinet on day 1, with no notes; the menu says the save was updated, and mentions a free booster only for a version 1 save. Favourites are repaired one by one (unknown, unowned, repeated or past the 6th are dropped with a note); a bad day resets to 1. Dev presets drop favourites the new collection does not own.
- **`src/world/`**, a new pure folder with the same rules as `meta` (no Phaser, randomness, clock, timers or DOM; checked by ESLint and `tsconfig.pure.json`). It may import `engine`, `content` and `meta`; only `game` may import it. It holds the room layout (14×9 tiles of 16 pixels; bed, desk, computer, bookshelf, cabinet, plus a plant and a rug), collision and the facing rule.
- **Movement model:** the position is the player's feet with a 10×6 hitbox; moving is along one axis and stops flush against the first wall or footprint, so the player slides up to furniture. Using something needs facing it, with the point 6 pixels ahead inside its footprint plus 2 pixels.
**Tests:** display rules and refusals, the day, save v3 repairs and the version 2 upgrade, presets dropping unowned favourites; the room layout (no overlapping footprints, everything inside the room), every usable piece's spot is free and faces it, 40 random walks of 500 steps never end inside anything, and a search on foot from the start reaches every spot. The architecture test covers `world`.
**Checked in the browser:** the dev server's reload upgraded the save in the browser pane from version 2 to 3, keeping coins and records, with an empty cabinet on day 1.
**Reason:** Tests can't import `src/game`, so putting the room's rules in a pure folder lets movement and interaction be tested without a browser, the same way the engine and `meta` are.

## 2026-12-04: Milestone 5.2: the room scene

**Decision:**
- **The game starts in the bedroom.** `BootScene` opens `RoomScene`; a `?seed=` URL still goes straight to a practice duel. The old menu is now the dev menu, opened with the backtick key, and its Esc returns to the room.
- **Placeholder art drawn in code** (`src/game/room/roomArt.ts`) in the style guide's room palette, at 16-pixel tiles shown ×4: a plank floor, cream wall with a window and poster, the furniture, and a chibi player (16×32, four facings, a three-frame walk). Real sprites can replace them under the same texture keys.
- **Movement:** 60 room pixels a second (about 3.7 tiles), four directions, the most recently pressed direction wins; positions are drawn rounded to whole room pixels so the sprite stays on the pixel grid. Furniture and the player sort by where they meet the floor, so whichever stands lower in the room is drawn in front.
- **Interim jobs until later milestones:** the computer opens the dev menu (5.3 brings the desktop), the desk opens the deckbuilder (5.4 adds opening boosters there), the bookshelf opens the binder, and the cabinet and bed only show a short message (5.5).
- **Returning:** the player's spot is kept for the session only (the plan: a reload starts next to the bed). The binder, deckbuilder and shop take `fromRoom` and return to the room; a duel still returns to the dev menu until 5.3.
- **Messages and prompts share one box** at the bottom of the screen, so nothing overlaps the room's frame.
**Checked in the browser:** the game boots into the room next to the bed; walls and furniture stop the player flush; each usable piece shows its prompt when faced; the desk, bookshelf, computer and backtick open their screens and Esc returns to the same spot; the cabinet and bed messages show in the prompt box.
**Reason:** Phase 5 plan, milestone 5.2.

## 2026-12-04: Milestone 5.3: the computer

**Decision:**
- **The computer is its own scene** (`ComputerScene`): a cream monitor bezel around a blue-grey desktop with two icons, a taskbar (Back to room, a button per app, and the day, coins and boosters) and one window at a time with a blue title bar and a close button (STYLE_GUIDE.md §6.2). Keys: 1 Rivals, 2 Shop, Esc closes the window and then leaves. Placeholder art drawn in code in the style guide's OS colours.
- **Rivals app:** the whole ladder is listed, locked rivals greyed with "Locked: beat X", so the player sees what is ahead; only unlocked rivals can be picked. It opens on the newest unlocked rival (the next challenge) or the one picked last this session. It shows the introduction, the record, the rewards (with the first-win bonus until the first win), the rival's deck description (not its card list) and whether My deck is ready. Start duel is always a real match: My deck against the rival's own deck on a fresh seed. An unready deck is refused with a pointer to the desk.
- **Shop app:** one booster tile; buying asks for a second click, then buys and opens the booster in one step, saved before the reveal. Boosters already owned stay for the desk (5.4), as the plan says; the shop's header counts them.
- **Shared reveal:** the booster reveal moved out of `ShopScene` into the `PackReveal` widget, used by the shop, the computer and (in 5.4) the desk.
- **Duels return to the room** in front of the computer, after a result (the results panel says "Back to room (M)") or Esc mid-match (which still abandons a real match). `MatchSetup.fromRoom` carries this through rematches; dev-menu duels still return to the dev menu.
**Checked in the browser** (save backed up and restored): the desktop, both apps, a real match against Oliver started from Rivals, the results panel and M back to the computer spot, Esc mid-match back to the room with no record change, buying and opening a booster (50 coins spent, five cards added, unopened count unchanged), Esc cancelling a purchase, closing the window and leaving, and the dev-menu shop still opening boosters.
**Reason:** Phase 5 plan, milestone 5.3.

## 2026-12-04: Milestone 5.4: the desk and bookshelf

**Decision:**
- **The desk is its own screen** (`DeskScene`), a wooden desktop seen from above with two things on it: the pile of unopened boosters ("Open a booster (O)", the same reveal as the shop, saved before the cards turn over) and the deck box ("Edit my deck (D)", which opens the deckbuilder). It was chosen over a small choice menu inside the room because the reveal needs the whole screen anyway. Esc, and the deckbuilder's Esc, return to the room by the desk.
- **The bookshelf** keeps opening the binder (since 5.2); its Esc returns to the bookshelf.
- **The room tells the player about boosters:** the desk's prompt says how many wait ("Use the desk (1 booster to open)"), and the first time the room opens in a session it says so in the prompt box.
- **Save notices moved into the room.** Since 5.2 the game starts in the room, so the dev menu's messages about an upgraded, repaired or unreadable save were never seen; the room's first-visit message now says them (the dev menu keeps them too).
**Checked in the browser** (save backed up and restored): the room's greeting and desk prompt, opening a booster at the desk (one booster fewer, five cards more), the empty desk's message, desk → deckbuilder → Esc and desk → Esc both back at the desk, and the bookshelf's binder back at the bookshelf.
**Reason:** Phase 5 plan, milestone 5.4.

## 2026-12-04: Milestone 5.5: the display cabinet and bed

**Decision:**
- **Display cabinet screen** (`CabinetScene`): a dark wooden case with two lit glass shelves of three full-size cards (the 6 slots), and every owned card listed on the right with its rarity stripe and group. Clicking a row puts the card on the next free shelf or takes it off; clicking a shelved card takes it off, and the rest close the gap. Every change is saved at once, so there is no save button. A seventh card is refused with "The cabinet holds 6 cards. Take one off first."
- **The room's cabinet shows the favourites** as tiny cards (5×7 room pixels) in their group colours, two per shelf, in the same order. The screen uses two shelves of three because full-size cards fit better that way; the order is the same reading order.
- **Sleeping** stays inside the room (no new scene): the screen fades to dark, "Day N" appears, the next day is saved, and the room fades back with the player beside the bed. Movement and use are ignored while it plays. The day is still for show only.
**Checked in the browser** (save backed up and restored): putting six cards up, the seventh refused, removing one closes the gap, Esc back in front of the cabinet, the tiny cards on the room's cabinet, and sleeping (day 1 to 2, the status line updated, the player able to walk afterwards).
**Reason:** Phase 5 plan, milestone 5.5.

## 2026-12-04: Milestone 5.6: playtest of the room loop and the GDD §11 checklist

**How it was tested:** a fresh save in the browser pane (the user's save backed up and restored), played only through the room with keyboard input: walking between furniture, the desk, the computer's Rivals and Shop apps, the deckbuilder from the desk, the cabinet and the bed. Duels were played by a script through the battle controller (the same calls as clicking a card or End turn): first a naive "most expensive affordable card" player, then the Violet AI as the player's stand-in. After each set of boosters the deck was rebuilt from owned cards (a dev shortcut for the career run only; editing the deck in the deckbuilder from the desk was checked separately).
**The career (real matches only, through the room):**

| Matches | What happened |
| --- | --- |
| 1–6 | Lost to Max (5 with the naive player). Each loss paid 10 coins once; the 5th loss bought the first booster. |
| 7 | Beat Max (+75 with the first-win bonus); Oliver unlocked, and the Rivals app opened on him. |
| 8–9 | Lost to and then beat Oliver; Luna unlocked. |
| 10–11 | Lost to and then beat Luna; Violet unlocked. |
| 12 | Beat Violet: "Champion!" on the results screen. |
| 13 | Played on (lost to Violet); the Rivals app now says "You beat the champion! Keep collecting and duelling." |

The champion fell in real match 12 with 20 of 24 cards. That is close to the economy sim (median 7–9 with a stand-in that never plays as badly as the naive script). Every duel returned to the room in front of the computer, and no screen got stuck.
**Problems found and fixed:**
1. **The room put the player back at the computer** after the binder, deckbuilder, shop, cabinet or dev menu if a duel had been played earlier: Phaser keeps a scene's previous start data when `scene.start` gets none, so the room reused `{ spot: 'computer' }`. Every start of the room now passes data. Earlier milestone checks missed it because they restarted the room at the same spot they tested.
2. **The Rivals app reopened on the last rival picked**, so after beating Max it still showed Max instead of the newly unlocked Oliver. It now opens on an unlocked rival not played yet, else the last pick, else the newest unlocked.
3. **Nothing in the room said the champion was beaten** after the results screen (only the dev menu had a banner). The Rivals app now shows it below the ladder.
**Checked and fine:** the greeting on a fresh save ("You have a booster to open at your desk", shown for 5 seconds), the free booster at the desk, deck editing at the desk (a refused 4th copy, an unfinished deck saved and then refused by Rivals, then fixed), the cabinet and sleeping, and a reload keeping the collection, deck, coins, boosters, unlocks, records, favourites and the day (the player starts beside the bed).

**GDD §11 acceptance checklist:**

| Criterion | Status |
| --- | --- |
| A new player can enter the room and use each functional object | Met: computer, desk, bookshelf, cabinet and bed, each reached on foot from a fresh save |
| The player can duel all four rivals as they unlock | Met: Max → Oliver → Luna → Violet in real matches |
| Both sides play legal decks under the same rules; the AI cannot cheat | Met: one engine for both sides, decks validated before a duel, AI reads only redacted views (fairness test) |
| Meaningful combinations across at least three strategies | Met: Poison, Fortress and Spellcasting, with combo tests (Phase 2) |
| Results pay currency exactly once, spent on and opening a pack | Met: `settleMatch` pays once (tested); every match in the run paid once; coins bought and opened boosters |
| Owned cards can be inspected and added to a valid deck | Met: binder at the bookshelf, deckbuilder at the desk |
| Win, unlock the champion, defeat the champion and continue playing | Met: champion beaten in match 12, then match 13 |
| Collection, deck, currency, unlocks and display survive a reload | Met: compared field by field before and after a reload |
| No crash or softlock in normal play, including empty draw piles and defeated players | Met in this run and in the engine's fuzz and invariant tests |
| A playtester can spend about 30 minutes playing, opening packs and trying decks, with a reason to continue | **Not judged:** this needs a human. By the economy sim the champion falls after 7–9 real matches (roughly an hour of play), but whether it is fun is for the user's own playtest |

**Reason:** Phase 5 plan, milestone 5.6.

## 2026-12-04: Phase 5 complete: the bedroom

**Decision:** The user closed Phase 5 after milestone 5.6. The MVP's whole loop now runs from the room: walk, duel rivals at the computer, buy and open boosters, build the deck at the desk, browse the binder, show favourites in the cabinet and sleep to the next day.
**Open:** the GDD §11 item about 30 minutes of enjoyable play needs a human playtest; the user decides when it is met. The open design questions (going first, stalemates, shield against poison) carry over to Phase 6.
**Reason:** Approved by the user.

## 2026-12-04: Phase 6 plan approved

**Decision:** Phase 6 (saves and polish, GDD §9.6) has six milestones, listed in CLAUDE.md: save safety and settings, a title screen, readability (a pixel font), synthesised sound effects, animations and feel, and a final tune and playtest including the going-first decision. Defaults: improve code-drawn art only where it hurts readability, no music, no stalemate rule, no new cards or mechanics.
**Reason:** Approved by the user.

## 2026-12-04: Milestone 6.1: save safety and settings

**Decision:**
- **Settings are separate from progress:** a versioned `Settings` object (`src/meta/settings.ts`: volume, mute, fast animations) under its own storage key, so starting a new game keeps them. Bad fields fall back to their defaults one by one. Volume and mute are stored now and get their controls with sound in 6.4.
- **Fast animations** became a setting: duels start at the saved speed, and F during a duel changes the setting as well (before, F lasted only for the session's duels).
- **New game (GDD §8, "an explicit reset option with confirmation"):** a Settings app on the computer (key 3). "Start a new game…" needs two more clicks, each with a stronger warning; Esc cancels. The old save is copied to `the-collector.save.before-reset` first, and `profile.undoReset()` in the dev console puts it back. After a reset the player starts beside the bed and is greeted like a new player.
- **Blocked storage:** a write probe at start-up and every save's result set `saveBlocked()`. The room's first message of a session then warns that progress will be lost, and the Settings app says the same.
- **Save fuzz test:** 40 random careers of 60 steps from a fresh profile (coins, buying and opening boosters, cards, deck edits, matches settled or left open, favourites, sleep, unlocks). Every profile along the way loads back unchanged with no repair notes, apart from the open match, which is never saved.
**Checked in the browser** (the user's save backed up and restored exactly): the Settings window, the fast-animations switch saved at once and used by the next duel (speed 0.3), both confirmation steps and Esc cancelling, the reset (new player beside the bed with the booster greeting, settings kept, the backup key equal to the old save), the blocked-storage message (simulated by making storage writes fail), and `undoReset` restoring the old save.
**Reason:** Phase 6 plan, milestone 6.1.

## 2026-12-04: Milestone 6.2: title screen

**Decision:**
- **The game opens on a title screen**, then the bedroom; a `?seed=` URL still goes straight to its duel. The screen shows the title, the bedroom in miniature (the game's whole world, GDD §3) and three choices driven by Up/Down, Enter or Space, or the mouse.
- **Continue** shows the save beside it (day, distinct cards, record, and "Champion defeated" once Violet is beaten) and enters the room beside the bed.
- **New game** asks twice, like the Settings app (GDD §8): "Yes, delete my progress", then "Start over now", each with a warning; Esc or moving to another choice cancels. It uses the same reset as the Settings app, so the old save is kept under the backup key and settings stay.
- **A brand-new player** (no save found) sees only "Start" and "Controls": there is nothing to delete. An unreadable or repaired save still counts as a save, so Continue and New game both show.
- **Controls card:** the keys for the room, the computer and duels, drawn over the room picture; Esc hides it.
**Checked in the browser** (the user's save backed up and restored exactly): the layout, keyboard choice, the controls card, both confirmation steps and both ways of cancelling, Continue into the room beside the bed with the save unchanged, New game (a new player with the free booster and the backup equal to the old save), and the fresh-player menu with no save.
**Reason:** Phase 6 plan, milestone 6.2.

## 2026-12-04: Milestone 6.3: readability

**Decision:**
- **Font: Pixel Operator** (Jayvee Enaguas, CC0), chosen by the user from three open-licence candidates (Pixel Operator, m5x7, Pixelify Sans). The author's own repository is offline, so the 2018-10-04 files come from the author's DaFont listing; the CC0 licence text ships with them (`src/game/fonts/`). Only four files are used: Pixel Operator and Pixel Operator 8, regular and bold (about 73 kB).
- **Crisp sizes only** (STYLE_GUIDE.md §6.6): `addText` snaps the requested size to a face drawn at a whole multiple of its grid: 8 px (Pixel Operator 8), 16 px (Pixel Operator, body text), and 16–48 px of Pixel Operator 8 for headings, picked by the closest capital height to the old monospace placeholder, so layouts kept their proportions. `fitText` steps down through these faces instead of one pixel at a time. The fonts load before the game starts.
- **Cards at real size:** every card's name, type line and rules text fits at 16 px (checked for all 24 cards). Rules text lost its 2 px line spacing; "Catalytic Burst" drops its bold rather than its size; "Attack · Spellcasting" is wider than the card at any crisp size, so the card face says "Spell" (`CARD_GROUP_LABEL`; the binder, deckbuilder and filters keep "Spellcasting").
- **Icons with numbers** (STYLE_GUIDE.md §7): the duel panels show a 9×9 pixel icon at ×2 beside health, shield, poison, energy, hand, draw pile and discard pile. Shield and poison stay in place at 0, dimmed. Energy pips are drawn squares, because the font has no ● ○ glyphs.
- **Fitting:** buttons fit their labels (a few labels were shortened or buttons widened so pairs match: "Open booster (O)", "Start duel (Enter)", the results buttons, the Shop's "Reveal all"). Titles no longer run into the text beside them (cabinet, deckbuilder). The room's key help moved to the margin right of the room. An automatic check over every screen and state (title with the controls card and confirmation, room with a message, the three computer apps, desk with a reveal, cabinet, binder, deckbuilder, dev menu, shop, duel board and results) finds no overlapping or off-screen text.
- **Contrast** (WCAG ratios against the backgrounds used): every text colour is at least 4.5:1 on the background and panels, except the health number on the red bar (3.9:1), which now has a hard one-pixel shadow. Small text on the desk's wood sits on a dark plate, since a thick outline blurs the thin 16 px face.
- **Smaller windows:** the browser was shrinking the 1280×720 canvas with nearest neighbour (`image-rendering: pixelated`), which drops whole pixel rows and with them the font's one-pixel strokes. `smoothWhenShrunk` now smooths the canvas while it is shown smaller than its real size and keeps it pixel-sharp at 1280×720 and above (checked at 800×450 and back).
**Reason:** Phase 6 plan, milestone 6.3.

## 2026-12-04: Milestone 6.4: sound

**Decision:**
- **Synthesised, no files:** every sound effect is built in code with the Web Audio API (`src/game/audio/sound.ts`): short oscillator tones with pitch slides and filtered white noise, each with a quick exponential envelope. There are no audio files and no new dependency. Phaser's own audio system is switched off (`audio: { noAudio: true }`), so it never opens a second audio context. No music (Phase 6 plan).
- **34 effects** (`Sfx`): UI (click, tick, confirm, deny, open, close), room (footsteps, use, sleep and wake), duels (your turn and the rival's turn, draw, play, shuffle, hit, big hit for 8 or more health lost, blocked hit, shield up and expiring, heal, poison applied and ticking, energy, a Power triggering, victory, defeat, champion), coins (purchase, the coin jingle after a paid result) and boosters (pack tear, card flip, a new card, a rare). Duel sounds come from the engine events the battle scene already animates, so the UI still works out nothing itself.
- **Browsers block sound until the player acts**, so the audio context is created on the first real click or key press. Until then sounds are skipped, never queued.
- **Volume and mute** live in Settings (stored apart from the save): the Settings app has -/+ volume buttons in 10% steps, a mute button, and keys (Left/Right or -/+, M). Changing the volume unmutes and plays a click to preview it. Loudness follows volume squared, which sounds more even than a straight line. A compressor sits before the output, and each effect plays at most once every 35 ms, so revealing a whole booster or a burst of events never stacks into one loud spike.
- **Levels:** each effect was rendered offline and measured. Footsteps, card draws, the shuffle and the coin jingle were far quieter than the rest, and the click louder; their gains were rebalanced so every effect peaks within roughly the same range, with the big hit and the result jingles on top.
- **Checked in the browser:** the title, the room (footsteps, using the computer, opening and closing screens), the Settings controls (volume saved, gain followed, mute), a practice duel (turns, draws, plays, hits, blocks, shields, poison, Powers, energy, refused plays), victory and defeat, and a booster reveal, with no console errors.
**Reason:** Phase 6 plan, milestone 6.4 (GDD §9.6).

## 2026-12-05: Milestone 6.5: animations and feel

**Decision:**
- **Code-drawn effects, no particle system:** `src/game/ui/fx.ts` builds every effect from square pixels and one 7×7 white star texture, tinted (bursts, rising bubbles and sparkles, star rings, twinkles, confetti). Each cleans itself up, and effects drawn inside a container go away with it. No art files or dependencies.
- **Duel feedback** follows the engine events the scene already presents, so the UI still works out nothing itself. Damage numbers pop large and rise (larger for a heavy hit of 8 or more); a hit flashes the portrait white, shakes it and throws red pixels; the health bar drops at once and leaves a pale strip that drains after a moment (healing fills it up instead); shield gained grows a frame out of the portrait, a pulsing frame stays while shielded, and the frame breaks into pieces when it wears off; blocked damage flashes blue; poison flashes purple, bubbles rise when it is applied or ticks, and a few keep rising while poisoned; healing raises green sparkles and makes the bar glow; extra energy sparks gold. A heavy hit also jolts the camera a little. Every duration follows the fast-animations setting. Floating labels stay on screen while they pop.
- **Portrait expressions:** every portrait has four moods drawn at boot: neutral, happy (^ ^ and a grin), hurt (> < and an open mouth) and worried (a wobbly mouth and a drop of sweat). A hit makes the target wince and a heavy hit pleases the attacker, healing makes a smile, and a player at 25% health or less looks worried. On the results screen the winner keeps a grin and the loser a wince (both worried on a draw). The Rivals app and dev menu keep the neutral face.
- **Results:** a win pops its title in under confetti and a ring of stars (more of both, and a second ring, for the champion); a loss drops its title in.
- **Booster reveal:** a new card bursts gold; a rare pops, bursts in its rarity colour, rings with stars and keeps twinkling on its edge while it is shown.
- **Room touches:** a gold arrow bobs over the piece the player faces, the computer screen has a blinking cursor, gold twinkles show over the desk's boosters while some wait to be opened, dust drifts in the window light, and each footstep raises two puffs. They move one room pixel at a time, so the art stays on its ×4 grid.
- **Checked in the browser:** every mood of every portrait, each duel reaction, a whole duel played through with no errors and no display drift, victory and defeat, a booster with a new card and a rare, and the room touches. Phaser tweens time themselves with `Date.now()`, so frame-by-frame checks drive a fake clock.
**Reason:** Phase 6 plan, milestone 6.5 (GDD §9.6).

## 2026-12-05: Going first: kept as it is (user)

**Measurements** (milestone 6.6; Max's AI on both sides; the first player's win rate in the Starter mirror from 3,600 games, across all 8 decks from 10,800, and the rival ladder against the Starter deck from 400 games each). The second player keeps +1 card and +1 energy on their first turn in every row.

| Option | Starter mirror | All decks | Rival ladder (Max, Oliver, Luna, Violet) |
| --- | --- | --- | --- |
| Now | 68% | 57% | 58, 71, 82, 88 (in order) |
| Second player +1 health | 58% | 53% | 57, 72, 83, 89 (in order) |
| Second player +2 health | 52% | 48% | 57, 72, 83, 88 (in order) |
| Second player +3 health | 41% | 43% | 55, 74, 84, 88 (in order) |
| Second player +4 health | 34% | 39% | — |
| Ramping energy (1, +1 a turn, up to 5) | 79% | 65% | — |
| Ramping energy and second player +4 health | — | — | 60, 86, 79, 83 (Oliver hardest) |
| Ramping energy (2 to 4) and second player +3 health | — | — | 66, 90, 81, 85 (Oliver hardest) |

- A little extra health for the second player is the gentlest lever: +2 evens both the mirror and the deck field and leaves the rival ladder in order. It barely lengthens matches (7.9 → 8.2 turns in the mirror).
- Ramping energy makes going first worse on its own, because the first player reaches every energy step first. With health added it is roughly even, but Oliver's shield deck becomes the hardest rival, so the rivals would need retuning.
- The rules used for these measurements (`secondPlayerExtraHealth`, `energyRamp`, `rampStartEnergy`) were added only for the measurement and then removed.

**Decision (user):** keep going first as it is for the MVP: the second player gets +1 card and +1 energy on their first turn, and the first player wins about 68% of Starter mirrors and 57% across all decks. If it is revisited after the MVP (for example when higher-cost cards arrive), +2 starting health for the second player is the measured one-number option.

## 2026-12-05: Milestone 6.6: final tune and playtest

**Economy re-checked** (`npm run sim -- --economy`, 20 careers per policy): unchanged from milestone 4.6, since no card, rule or reward has changed since. The champion falls after a median of 9 real matches (10th–90th: 6–13) when pushing ahead and 13 (6–17) when grinding unlocked rivals first, with about 6–9 boosters opened. Every card takes a median of 41 matches and a full playset 57–63. A booster gives 3.3 new cards at first, about 2 in boosters 2–5 and under 1 from the 6th on. The economy keeps its numbers.

**The full loop from a fresh save, in the browser** (the user's save backed up and restored exactly): everything went through the real screens with keyboard input. The title's New game took both confirmations, the room greeted with the free booster, and the desk opened it with the reveal. The computer's Rivals app started each duel and the Shop app bought boosters. The deckbuilder at the desk saved each new deck, and the cabinet, the bed and a reload followed. Duels were played by the Violet AI as the player's stand-in, through the same controller calls as clicks. After each set of boosters the deck was rebuilt from owned cards by a script, which then saved it through the deckbuilder's own save (a dev shortcut, as in 5.6).

| Real match | Result |
| --- | --- |
| 1 | Beat Max (+75 with the first-win bonus); Oliver unlocked. Bought a booster (a rare: Iron Memory) and rebuilt the deck. |
| 2 | Beat Oliver; Luna unlocked. Bought two boosters. |
| 3–4 | Lost to Luna twice (10 coins each). |
| 5 | Beat Luna; Violet unlocked. Bought a booster. |
| 6 | Beat Violet: "Champion!", with 16 of 24 cards. |
| 7 | Played on and lost to Violet. The Rivals app says "You beat the champion! Keep collecting and duelling." |

Then the cabinet took two favourites, the bed moved the day to 2, and after a reload the title said "Day 2, 16 of 24 cards, Record 4W 3L, Champion defeated". The collection, deck, coins, boosters, unlocks, records, favourites and day were identical before and after. Every duel returned to the room in front of the computer. There were no console errors, no display drift warnings and no stuck screens. The stand-in plays better than a new player, so the champion fell sooner than the sim's median.

**GDD §11 acceptance checklist:**

| Criterion | Status |
| --- | --- |
| A new player can enter the room and use each functional object | Met: title, room, computer, desk, bookshelf (5.6), cabinet and bed from a fresh save |
| The player can duel all four rivals as they unlock | Met: Max → Oliver → Luna → Violet in real matches |
| Both sides play legal decks under the same rules; the AI cannot cheat | Met: one engine for both sides, decks validated before a duel, the AI reads only redacted views (fairness test) |
| Meaningful combinations across at least three strategies | Met: Poison, Fortress and Spellcasting, with combo tests |
| Results pay currency exactly once, spent on and opening a pack | Met: every match paid once; coins bought and opened boosters |
| Owned cards can be inspected and added to a valid deck | Met: binder at the bookshelf, deckbuilder at the desk |
| Win, unlock the champion, defeat the champion and continue playing | Met: champion beaten in match 6, then match 7 |
| Collection, deck, currency, unlocks and display survive a reload | Met: compared field by field |
| No crash or softlock in normal play, including empty draw piles and defeated players | Met in this run, in 5.6, and in the engine's fuzz and invariant tests |
| A playtester can spend about 30 minutes playing, opening packs and trying decks, with a reason to continue | Met: the user's own 30-minute playtest was fun (2026-12-05) |

**Reason:** Phase 6 plan, milestone 6.6.

## 2026-12-05: Phase 6 complete; the MVP is complete

**Decision (user):** after a 30-minute playtest that the user found fun, Phase 6 (saves and polish) is closed and the MVP is complete. Every GDD §11 acceptance criterion is met (see "Milestone 6.6" above): the player can enter the room, duel all four rivals as they unlock, buy and open boosters, build decks, beat the champion and keep playing, and everything survives a reload.
**Still open after the MVP (not scheduled):** a stalemate rule for when two player-built decks can meet, shield decks being the strongest group (new mechanics rather than nerfs, by the user's choice), going first (+2 health for the second player is the measured option), the GDD §10a ideas, and final hand-drawn art. Any of these needs a new plan approved by the user.
**Reason:** GDD §9.6 and §11; closed by the user.

## 2026-12-05: A simple pixel icon for every card

**Decision (user asked for simple pictures so cards can be told apart):** each card's art box shows a 12×12 pixel icon drawn at ×4 (the room's scale) on the group colour, over a soft oval of the card's face colour. The icons are drawn in code from text rows and one shared palette (`src/game/ui/cardArt.ts`): Quick Jab a boxing glove, Heavy Swing a hammer, Guard Up a shield, Deep Breath a cloud breathing wind, Field Remedy a first-aid kit, Counterpoint a sword on a shield, Venom Needle a syringe, Bitter Brew a flask, Noxious Guard a shield with a poison drop, Cultivate a sprout, Catalytic Burst an explosion, Spore Engine a mushroom, Stonewall a brick wall, Shield Tap a shield struck by lightning, Reinforce a steel shield with a plus, Ramplate a charging plate, Iron Memory a helmet, Brace a barricade, Spark a lightning bolt, Arcane Note a page with a music note, Flicker a candle, Momentum double chevrons, Echo Pulse rings and Resonance a bell. A card with no icon keeps the old hash pattern. Placeholder art: real art replaces it under the same texture keys.
**Reason:** the hash patterns looked alike, so cards were hard to tell apart without reading their names.

## 2026-12-05: Bedroom art redrawn after the references

**Decision (user: the room looked bad; make it more like the reference images):** the bedroom is redrawn in code, still placeholder art under the same texture keys, following the three bedroom references (STYLE_GUIDE.md §2 and §4) without copying any of their sprites:
- Walls: green panelled wallpaper (the "warm floors with cool-green walls" pairing from the Stardew reference) over a cream wainscot, with a wooden rail and skirting. In the gaps the furniture leaves: a landscape picture over the bed, a calendar (the day counter's home), a window with pink curtains over the desk, a wall clock and a card poster.
- Floor: honey boards of mixed lengths, each with its own tone, a lit top edge and a little grain; shade where the floor meets the walls; a soft shadow along the front and right of every footprint; warm lamp light as whole-pixel ellipses.
- Furniture: a carved wooden bed with a patchwork quilt, a desk with binders, two boosters, a mug of pens, drawers and a pushed-in chair, a beige CRT with keyboard, mouse and tower, a bookshelf with books, a trophy, a cactus and card boxes, and a lit display cabinet with two glass doors.
- New decoration in `src/world` (`DecorId`, no use, only collision): a nightstand with a lamp, a rosy armchair, a floor lamp and a tall plant, so the floor feels lived in like the references. The world tests (footprints apart, every spot free and reachable, random walks) pass unchanged.
- The frame: a bevelled orange band with board seams and a drop shadow (`drawRoomFrame`), shared by the room and the title preview; the side and front walls in the texture are capped in the same orange.
- The player sprite gained eye highlights, rosy cheeks, a hair shine, hoodie strings and hands.
Everything that depends on positions still lines up: the favourites on the cabinet's shelves, the cursor on the computer's screen, the twinkle over the desk's boosters, and the dust, which now drifts in the new window (`ROOM_WINDOW`).
**Reason:** the old room was flat boxes on a cream wall and an empty floor; the references are warm, detailed and cluttered in a pleasant way (STYLE_GUIDE.md §2, "cosy and owned").

## 2026-12-05: Card faces restyled for readability

**Decision (user: the font was hard to read, especially on Heavy Swing; "study what makes [a Slay the Spire Strike card] nice to read and apply it to our cards"):** what makes the reference easy to read is contrast (light, bold text on dark areas, with a dark edge around the letters), centring (the name on its own banner, the rules text in the middle of its box), one short type label instead of a type and group line, and room around few words. Our cards had thin dark text on a pale face, pushed to the top left, with an "Attack · Neutral" line. Now:
- The name is light and bold, centred on a dark banner in a darker shade of the group colour, beside the cost circle (which gained a gold ring).
- The art sits in a dark-edged window, with a small type tag ("Attack", "Skill", "Power") on its lower edge. The group is no longer written on the card: the frame colour shows it, and the binder's full-size view and the deckbuilder still name it.
- The rules text is light and bold, centred both ways in a dark panel with the group's accent as a rim. Long text drops the bold, then closes up its lines, before it would shrink, so all 24 cards stay at the 16-pixel size.
- All card text has a hard one-pixel shadow, which keeps the thin strokes of Pixel Operator clear on the dark panels (a thick outline blurs them).
- The binder's owned count moved to the art's top-right corner, off the type tag.
The font itself stays Pixel Operator (the user's choice in 6.3); only its colour, weight, size and placement changed.
**Reason:** readability. Part of the blur the user saw also comes from the Browser pane showing the 1280×720 canvas at about 1.18× with blocky scaling, which doubles some pixel columns and not others; the next entry fixes that.

## 2026-12-05: Sharp scaling at in-between window sizes

**Decision (user: "Yes, fix scaling"):** when the canvas is shown at a scale that is not a whole number and not below 1 (1.18× in the Browser pane, 1.5× in a 1920×1080 window), each frame is copied after rendering onto a second canvas enlarged by the next whole number with nearest neighbour, and the browser smoothly shrinks that to the window ("sharp bilinear"). Every game pixel then shows at the same width, with edges soft by at most one screen pixel. At exactly 1×, 2× and so on the game's canvas keeps plain nearest neighbour, and below 1× it stays smoothed (6.3). The game's canvas stays underneath at opacity 0, so pointer input still lands on it; the copy ignores the pointer. The mode is checked after every render, so a resize, a change of browser zoom or Phaser's own rescaling takes effect the same frame. Phaser 4 has no setting to render at a higher internal resolution, which would be the other way.
**Reason:** with nearest neighbour at 1.18×, about one pixel column in six was drawn twice as wide as the rest, so the one-pixel strokes of the pixel font looked uneven (the user found Heavy Swing hard to read). Checked in the Browser pane at 1514 px wide (sharp, 2560×1440 copy), 1280×720 (pixelated, no copy), 800×450 (smooth, no copy) and 1600×900 (sharp), with clicks still reaching the title menu.

## 2026-12-05: A rarity symbol on every card

**Decision (user asked for a symbol for the rarity):** each card shows its rarity on the art's lower-right corner, level with the type tag, the way trading card games do: a circle for common, a diamond for uncommon and a star for rare. The shapes tell the rarities apart without colour, and the colours match the rarity colours used elsewhere (lavender, blue, gold). They are 9×9 pixel icons drawn at ×2 with an ink outline, like the duel status icons (`src/game/ui/rarityIcons.ts`, `TEXTURE_KEYS.rarityIcon`, placed at `CARD_LAYOUT.rarity`), so they show everywhere a card does: the hand, the binder, the deckbuilder preview, the booster reveal and the cabinet.
**Reason:** rarity was only written out in the binder's full-size view and the booster reveal, so a card's rarity could not be seen at a glance.

## 2026-12-05: Type tags in small capitals

**Decision:** the type tag on a card's art ("ATTACK", "SKILL", "POWER") uses the crisp small face (Pixel Operator 8 at 8 px) in capitals instead of 16 px body text, and is placed on whole pixels in the middle of its 54×16 box.

**Reason:** the user found the tag text cramped: the 16 px face filled the box edge to edge, and its lowercase letters sat off-centre. Capitals at 8 px have no descenders, so they centre evenly with 3–6 px around them, read like a label and stay sharp at ×1 and in the ×2 previews.

## 2026-12-05: A type ribbon over the art

**Decision:** the type tag became a ribbon across the art's lower edge: a 60×15 banner in the group's banner colour with a lit top row and a shaded bottom row, over two darker folded tails with a notch cut in their ends, all outlined. It is its own texture (`TEXTURE_KEYS.typeRibbon(group)`), laid over the art. The word is bold body text ("Attack", "Skill", "Power"), with its capitals centred on the ribbon (`placeCapsTop` in `src/game/ui/text.ts`) rather than its line box. This replaces the small capitals tried just before.

**Reason:** the user still found the tag poor. The real fault was that the art, drawn over the card frame, hid the top half of the tag, so the word never sat inside its box. The small capitals were also too faint at normal size.

## 2026-12-05: The type ribbon moved below the art

**Decision:** the type ribbon sits in the gap between the art and the rules panel instead of across the art's lower edge, so it covers none of the art. To make room the art moved up 1 pixel (y 31), the ribbon is 13 pixels tall (y 98), the rules panel starts 6 pixels lower (y 116, 72 tall) and the rarity symbol moved inside the art's lower-right corner (y 75). Every card's rules text still fits at 16 px; Iron Memory now drops its bold like Flicker, Echo Pulse and Resonance.

**Reason:** the user asked for the ribbon to stop covering the art.

## 2026-12-05: The room at ×3, with the collector layout

**Decision:** The room layer is drawn at ×3 instead of ×4 and grows from 14×9 to 18×12 tiles (288×192 room pixels, 864×576 on screen), with the back wall three rows tall. The layout follows the main room reference: a bed corner, the window, the computer desk and the collection shelf on the back wall, the display cabinet on the left wall, the card table on a rug at the right (used from its left), a bean bag on a round rug and a cat bed at the bottom. The armchair and floor lamp are gone. The player is 24×40 with a 14×8 hitbox, reach 8, and walks 80 room pixels a second, the same on screen as before. UI, portraits and cards stay at ×2.
**Reason:** The main room references (chosen by the user) need more detail than ×4 allows in a 1280×720 window.

## 2026-12-05: Room art split between code and PixelLab

**Decision:** Claude draws the rule-based parts of the room in code (floor planks, wall and skirting, window, wall decor, rugs, drop shadows, light glows, the palette). The detailed props (bed, computer desk, collection shelf, display cabinet, card table, bean bag, cat bed, plants) come from PixelLab, generated by the user from the prompts in `docs/ROOM_ART_PLAN.md`, then snapped to `ROOM_PALETTE`. Until then they are blockouts. Each prop is its own sprite: a PNG named after its furniture id in `src/game/room/sprites/` replaces the blockout under the same texture key, with no code change.
**Reason:** Agreed with the user: code is consistent and free for repeating structure; PixelLab's soft shading beats code-drawn props. Separate sprites keep each piece usable and depth-sorted, which a single generated room image would not.
**Also:** the room's glow along the skirting board is amber, not the reference's violet, because violet belongs to Spellcasting and Luna (STYLE_GUIDE.md §2). The title screen's room preview now sits behind the rugs as it should (it used to draw the room over them).

## 2026-12-05: A softer room shell and a wooden frame

**Decision:** After the first ×3 pass (Tom: the room still looked too blocky), the floor uses narrow 5-pixel planks with lit and shaded edges, grain and knots in close tones; light and shade are worked out per pixel and drawn with ordered dithering, so glows, the window light and the drop shadows fade smoothly; and the room frame is dark wood like the main reference instead of the Stardew-style orange.
**Reason:** The reference has thin boards and soft gradients; the first pass had tall boards in patchwork tones and hard-edged stacked ellipses for light.

## 2026-12-05: The room as an empty shell with props on a placement grid (room art plan v3)

**Decision:** The target is Tom's dark-plank room image (`art/room/target-dark-plank.png`). Claude draws it in code as an empty shell: dark reddish planks over the whole floor (nothing missing under furniture), a plaster wall strip with a dark wainscot, the window, string lights, light and shade, and an orange wood frame with a doorway. The room shrinks to 16×12 tiles (256×192) with a two-row back wall. Every prop is its own sprite with a `placement` (floor, flat or wall), and every floor footprint sits on an 8-pixel `GRID`. Colours were sampled from the image.

**Reason:** Tom wants to decorate the room later and to add the cat as its own piece, so nothing may be painted into the floor, and pieces need footprints a decorating mode can move along a grid. Drop shadows and lantern glows are still baked into the shell at today's positions; they move to the pieces when decorating is built. The prop list with sizes, footprints and PixelLab prompts is in `docs/ROOM_ART_PLAN.md` (plan v3).

## 2026-12-05: The room uses an elevated top view

**Decision:** The room's art follows the elevated top view of the dark-plank image (Tom: "lets pivot towards that"). The camera looks almost straight down: the floor from above, a 32-pixel back-wall strip, no side or front walls (the frame stands in for them), free-standing props showing mostly their tops with a front edge about 1/6 of their depth, and back-wall furniture showing its full front face. The PixelLab prompts say "elevated top-down" instead of "three-quarter". The player will be redrawn at about 16×24 for this view (the 24×40 placeholder was made for the three-quarter view). For decorating, drop shadows will be made from each piece's footprint and lantern glows stored as light data on the piece, so both move with it; the shell keeps only what never moves.

**Reason:** It is the look of the target image Tom chose, it reads more cleanly at ×3, and nearly overhead props are easier to move around a grid. `docs/ROOM_ART_PLAN.md` was rewritten for this view, with the earlier plans listed as superseded.

## 2026-12-06: The room's shell comes from Tom's empty-room image

**Decision:** Tom made two empty-room images (one plain, one with a dusk window). The plain one is the room's shell: `npm run art:shell` (`scripts/art/shell.ts`) maps the room's inside to exactly 256×192 pixels (cells 5.41×5.15 image pixels, a 5% stretch nobody sees), keeps the frame around it, and rebuilds the planks row by row from the image's own seams, joints and board tones, because snapping alone lost seams. The window is not baked in: it is a wall piece (`window`) drawn in code after the window image, so decorating can move it. The code-drawn floor, wall, frame and their ambient shading are gone; the image has its own shading.

**Reason:** It is Tom's art and matches the target better than code; keeping the window separate fits the decorating plan.

## 2026-12-05: The placement grid is locked (decorating, grid first)

**Decision:** Tom approved the decorating plan (`docs/ROOM_PLACEMENT_PLAN.md`), grid first, so PixelLab props can be made to fit before the decorate screen exists. One cell is 8 room pixels (32 across, 4 rows of wall, 20 of floor). Each piece is data in `src/content/furniture.ts`: a kind (`free`, `backWall`, `corner`, `flat`, `wallHung`), a footprint in cells and a sprite size with an offset from the footprint. Where pieces stand is a layout in cells (`DEFAULT_LAYOUT` in `src/world/layout.ts`), and `resolveLayout` works out the room: positions, collision, and each usable piece's use spot (the first of its sides that is free and reachable from the door). The placement rules (`src/world/placement.ts`) keep back-wall pieces on the wall line, corner pieces in their corner, wall pieces in the wall strip, standing pieces apart and out of the doorway, and refuse any move that cuts the door off from a piece with a job. No rotation or mirroring; the five pieces with a job (and the window and doormat) are never stored; the first version only rearranges today's pieces. A dev overlay (G in the room) shows the grid, footprints by kind, the doorway and the use spots.
**Changes from the hand-placed room:** the bed's and the nightstand's footprints reach the wall line (they covered the gap behind them anyway); the card table's footprint covers its legs (7×7 cells), so its use spot is 8 pixels lower; the wall pieces moved by at most 5 pixels onto the grid; the window's glass (dust) follows the window.
**Reason:** Tom's art plan needs exact sizes and footprints for every prop, and the rules are pure and tested (a fuzz test makes random moves and checks every rule and use spot after each) before any editing screen is built on them.

## 2026-12-06: The decorate screen (R in the room) and save version 4

**Decision:** Tom said to proceed with the decorate screen. R in the room opens `DecorateScene` over the room: click a piece to pick it up, it follows the mouse snapped to the grid (wall pieces stay in the strip, back-wall pieces on the wall line, corner pieces in their corner), its footprint shows green where it fits and red with the reason where it doesn't (`refusalText`), and a click puts it down. X or Delete stores a piece that can be stored; the storage list takes it back out. S saves, "Default room" asks twice, Esc cancels the held piece, then leaves (twice if there are unsaved changes). The layout is part of the profile (`Profile.room`, save version 4; older saves get the default room). The save checks only the layout's shape; the game checks the placement rules on load and falls back to the default room with a note if a rule is broken. Shadows and glows are drawn per piece from the layout (cached by arrangement), so they move with each piece. Only today's starter pieces can be rearranged (the default, since the furniture-source question is open).
**Reason:** It is step 5 of `docs/ROOM_PLACEMENT_PLAN.md`, built on the tested placement rules; keeping the rules out of `meta` keeps the layer boundaries (only `game` may import `world`).

## 2026-12-06: The bed slides along the back wall

**Decision:** The bed is now a back-wall piece instead of a corner piece, so in the decorate screen it slides along the back wall and can stand in either back corner (Tom asked to move the furniture stuck to the walls). Its sprite is finished on both sides, so it needs no mirroring. The back-wall pieces (the computer desk, both shelves, the nightstand, the bed) still stay against the back wall. Turning pieces to face other ways, or letting them stand in the room, waits for PixelLab rotations. The `corner` kind stays in the code for later pieces.
**Reason:** Their sprites show only a front, so away from the back wall their sides and backs would be missing. Sliding along the wall needs no new art.

## 2026-12-07: Furniture against the back wall can stand anywhere on the floor

**Decision:** The bed, computer desk, binder shelf, box shelf and nightstand are `free` pieces now, so the decorate screen lets them stand anywhere on the floor, like the card table and plants (Tom: everything except the entrance should move). Pictures and the window still hang on the wall strip, the doormat stays fixed in the doorway, and the five pieces with a job still can't be stored. The placement rules are unchanged: no overlaps, the doorway clear, and every piece with a job reachable from the door. The `backWall` and `corner` kinds stay in the code for later pieces.
**Reason:** In the near top-down view a piece away from the wall still reads well, so this needs no new art; turning pieces to face other ways waits for PixelLab rotations.

## 2026-12-08: Pieces can turn (the bed first)

**Decision:** A piece can face four ways (`Turn`: `down`, `left`, `up`, `right`, where its front, for the bed its foot, points). A def lists the extra ways it can face in `turned`, each with its own sprite size and offset; facing left or right swaps the footprint's width and height, and its use sides turn with it (`turnSide`). The layout stores `turn` on a placed piece only when it isn't `down`, so older saves need no upgrade; a turn the piece doesn't have resets the room with a note. In the decorate screen T turns the held piece about its middle (pieces that face one way say "That piece only faces one way."). Each turned view is its own PNG named `<id>-<turn>.png` (`bed-left.png`, `bed-right.png`, `bed-up.png`, drawn by hand at full size from today's bed). A turned piece casts its drop shadow but no lights yet. Only the bed turns so far.
**Reason:** Tom asked to move the furniture stuck to the walls and wondered about rotation; the PixelLab rotate test gave shorter views (~60 against 88 pixels), so Tom chose full-size views stretched by hand. Other pieces can turn once their views are drawn, with no code change.

## 2026-12-08: Things on top of furniture are their own pieces (the lamp first)

**Decision:** Tom asked for the drawer and the things on top of it to be separate items. A new kind, `onTop`, stands in a `slot` of another piece (`slots` on the host's def, points on its down-facing sprite) instead of on the grid: the layout stores `on: { uid, slot }`. It moves with its host, goes into storage with it, sorts just in front of it and casts its own light. A host can't be turned while something stands on it. The nightstand's lamp is the first such piece (cut out of the nightstand's picture, which now has a bare top); the nightstand has one slot and the card table three. In the decorate screen a carried lamp snaps to the nearest free slot (gold dots), and the arrow keys step through them. Saves from before get the lamp on their nightstand, or in storage if the nightstand is stored. Other pieces with things drawn on top (low shelf, computer desk, shelves) wait for Tom's choice.
**Reason:** Tom wants to decorate with small things as well as furniture; slots keep the rules simple and every spot looks right on its host's picture.

## 2026-12-11: Energy ramp and a shield answer (Grow, Haymaker, Shatter)

**Decision:** Three neutral cards join the pool (27 cards): Grow (2 energy, Skill, common: +1 max energy from the next turn, up to 5), Haymaker (4, Attack, uncommon: 18 damage) and Shatter (1, Attack, common: remove the opponent's shield, deal 2). The engine gained `maxEnergy` per player, `RULES.maxEnergyCap` (5) and the `ramp` and `break_shield` operations. The AI values each point of max energy above the start at `ramp` = 15 (scaled by how much of the match is left). Rival and starter decks are unchanged; the cards come from boosters. A `dev_ramp` deck (the starter with 2 Grow, Haymaker and Shatter) is for sims and testing. The binder now pages (24 per page) and the deckbuilder's rows are 2 pixels shorter so 27 fit.
**Reason:** Tom wants ramp as a design lever for future cards (2026-12-09), and the card review (`docs/CARD_REVIEW_PLAN.md`, after ShuffleKit's design guides) found shield had only one answer. Sims (trial copy, `docs/RAMP_PROPOSAL.md`): energy that grows every turn raised the first player's win rate to 69%; Grow at 1 energy widened the spread; Ramplate spending its shield on top of Shatter sank Oliver to 14%; ramp cards in rival decks broke the ladder (Luna below Oliver, Violet 86% → 66% against Starter). AI ramp weight 3 made the AI ignore Grow; 25 was worse than 15.
**Results on the build (seed 1):** rival ladder, rival win rate against Starter unchanged (Max 59%, Oliver 69%, Luna 82%, Violet 86%); against Ramp (dev) Max 52%, Oliver 53%, Luna 79%, Violet 77% (Violet below Luna for this deck, as for Poison (dev) today). All pairings (500 games): Ramp (dev) 42% against the others, Starter 36%, first player 57.7%. Economy (20 careers): champion beaten after a median of 9 matches for both policies (was 9 and 13), all 27 cards after 41 and 36, full playset after 73 and 62.

## 2026-12-11: Antidote in; Field Remedy, Brace, Momentum and Reinforce out (24 cards)

**Decision:** Tom wanted a way to interact with the opponent without growing the pool past 24 ("Yes, build the swap"). Antidote (1 energy, Skill, neutral, uncommon: remove up to 3 of your poison, restore 2 health; new `cleanse` operation and `poison_cleansed` event) joins. Field Remedy, Brace, Momentum and Reinforce are retired. Saves convert their copies (collection, active deck, cabinet) into Antidote, Haymaker, Grow and Shatter (`RETIRED_CARDS`); the save version does not change. Decks: Max Field Remedy → Guard Up; Oliver and Fortress (dev) Reinforce ×2 + Brace → Guard Up ×3; Luna Momentum → Deep Breath; Spellcasting (dev) Momentum ×2 → Deep Breath ×2.
**Reason:** Of the answer cards tried (Antidote, full cleanse, Siphon, Unplug, Jam, Crowbar), only Antidote moved the numbers without breaking them: a deck with it beat Poison (dev) 75% instead of 50%. The retired cards were the weakest or redundant: Field Remedy is what Antidote replaces, Brace and Reinforce were the thinnest Fortress cards, and Momentum gave no net energy. Dropping Haymaker instead sank the Ramp deck to 34%.
**Results on the build (1000 games per pairing, seed 1):** rivals against Starter Max 57%, Oliver 66%, Luna 83%, Violet 86% (ladder in order); against Ramp (dev) 52%, 45%, 76%, 77%. All pairings: first player 57.8%, win rates from 39% (Starter) to 69% (Violet); Fortress (dev) 61%, Poison (dev) 44%, Ramp (dev) 43%. Economy (20 careers): champion median 10 matches ("push") and 14 ("smart"), full playset median 72 and 66.

## 2026-12-11: The player in the room is PixelLab art with a steady head

**Decision:** The code-drawn 24×40 placeholder is replaced by a PixelLab character after Tom's chibi reference: messy brown hair, round glasses, a deep mustard sweater, dark brown trousers and shoes, high top-down. Each frame is a 32×32 cell with the figure about 22×30 and the feet on row 30. `src/game/room/player/player-walk.png` is a 3×4 sheet (stand, left step, right step × down, up, left, right) loaded by `playerSprite.ts`, which cuts it into the existing `TEXTURE_KEYS.player` textures, so `RoomScene` and the title preview only changed their origin. The walks come from a described 8-frame walk per view (PixelLab's ready-made walk changed his size and dropped the glasses); the two steps are the frames with the legs furthest apart, and their head is the standing head moved by the bounce, because PixelLab redrew the face on every frame and it flickered (Tom). Left is right mirrored. The hitbox (14×8) is unchanged.
**Paper doll:** Tom wants to dress the player up later. PixelLab's swappable equipment layers need a paid tier, so the dressed standing sprite was split by script into a bald base and hair, glasses, sweater, trousers and shoe layers (in `art/player/layers/v1/`, with the scripts in `art/player/tools/`, committed 2026-12-15); the game uses the flat sheet for now. Plan: https://claude.ai/artifact/TPnhL7sQ1NHv3iAJU8kadQ
**Reason:** The placeholder was too big and side-on for the elevated room. About 7 generations on the free daily bonus; Tom approved each step.

## 2026-12-11: Furniture sized for the chibi player

**Decision:** Tom approved the furniture size rules for the chibi player ("Furniture size and style rules (chibi scale)": 1 m = 4 cells). Four pieces shrink: the bed 40×88 to 32×64 (footprint 5×11 to 4×8; turned views 64×32 and 32×64), the card table 56×64 to 48×48 (footprint 7×7 to 6×5; boosters anchor and lamp slots moved), the stool 16×20 to 16×16 and the low shelf 32×50 to 32×42 (same footprints). The default room moves the nightstand to (4, 4), the card table to (25, 11), the stool to (22, 14) and the low shelf to (1, 21). The bed was redrawn by hand in chunky shapes (its turned views are exact rotations); the table, stool and low shelf are today's art with rows and columns taken out, at 0 PixelLab generations. The room keeps its size. Saved rooms stay valid, since footprints only shrink and pieces keep their top-left cell (tested with the old positions).
**Reason:** The new chibi player made the old bed and table look oversized next to him.

## 2026-12-11: Furniture standardised by type against the player

**Decision:** Tom picked a second, in-between concept and asked for furniture sizes standardised by type relative to the player ("ok proceed"). The player stays as it is (about 22×30); furniture shrinks to a fixed size per type (rules doc, "Furniture size and style rules (chibi scale)"): bed 32×48 (footprint 4×6; turned views 48×32 and 32×48), computer desk 64×40 (8×4, rises 8), card table 32×40 (4×4, rises 8), nightstand 16×24 (2×2, rises 8), low shelf 32×40 (4×3, rises 16), stool 16×16; everything else keeps its size. The default room moves the card table to (26, 11) and the stool to (23, 13). Anchors, lights and slots moved onto the new pictures (the lamp stands on the nightstand's top). For now the pictures are the earlier art with rows and columns taken out; PixelLab versions at exactly these sizes are next. Saved rooms stay valid (footprints only shrink and pieces keep their top-left cell; both older default positions are tested).
**Reason:** One size per type keeps every piece in proportion to the player, and new pieces have a size to aim for.

## 2026-12-12: The desk chair is its own piece

**Decision:** Tom asked to separate the chair from the computer desk. The chair (`deskChair`, 20×16 on a 2×2 footprint, Tom asked for a square) was cut out of the desk's picture; the computer desk is now 64×32 on an 8×3 footprint, with the floor showing between its drawers. A new def flag `walkable` lets the player walk through the chair (no collision), so it can stand where the player uses the computer, though it still may not overlap other standing pieces. It is storable. The default room puts it at (12, 7); an older save gets it in front of its computer at the same offset (`NEW_PIECE_PARTNERS` in `roomLayout.ts`), or in storage if another piece stands there, so the room stays valid. The same commit also brings back the old furniture art trimmed to the standard sizes, after Tom found the PixelLab redraws a "massive downgrade".
**Reason:** Tom wants to place and move the chair on its own in the decorate screen.


## 2026-12-12: The things on the two back-wall shelves are their own pieces

**Decision:** Tom asked to separate the bookshelf from the things on top, since it looked weird. The binder shelf (`bookshelf`) and the box shelf (`cabinet`) each get two slots, and what stood on them became `onTop` pieces: a small potted plant (`shelfPlant`, 12×14, hand-drawn in the floor plant's colours, replacing a shapeless trailing plant with no outline) and a fox figure (`foxFigure`) on the binder shelf, a bear (`bearFigure`) and a dog (`dogFigure`) on the box shelf, each cut out along its outline. Both shelves now have the same clean top (the box shelf's flat wood rows; the binder shelf had an olive band across its top that clashed). Older saves get the four pieces on their shelves through `addNewPieces`, or into storage if a slot is taken. The sprite-overhang rule no longer applies to `onTop` pieces, which are drawn just in front of their host.
**Reason:** Tom wants to move these things around the room himself, and the shelves line up side by side.

## 2026-12-12: The low shelf's flower pot and lantern are their own pieces

**Decision:** Tom asked to separate the things on top of the drawer unit too. The low shelf (`lowShelf`) gets two slots and a plain wooden top. Its flower pot (`flowerPot`: today's flowers over a hand-drawn terracotta pot, since the old pot was the same orange as the wood) and its lantern (`shelfLantern`, hand-drawn, casting the lantern light the shelf used to cast) stand in them as `onTop` pieces. Older saves get both on their low shelf, or into storage with it.
**Reason:** Tom wants every small thing to be movable, and the old pot and lantern were blurred into the shelf's wood.

## 2026-12-13: CLAUDE.md split into a short core and per-folder guides

**Decision:** The root `CLAUDE.md` keeps only the project summary, status, working rules, version control, tech stack, architecture and boundaries, a few engine essentials, commands, testing and coding conventions (about 12 KB, was 55 KB). The detailed rules moved, word for word, into `CLAUDE.md` files in `src/engine`, `src/content`, `src/ai`, `src/meta`, `src/world` and `src/game`, which Claude Code loads only when working in that folder. "Key decisions" moved to `docs/KEY_DECISIONS.md` (working rule 5 now points there), "Open design questions" to `docs/OPEN_QUESTIONS.md`, and the long status notes to `docs/HISTORY.md`.
**Reason:** Every session and thread loaded the whole 55 KB file (about 14,000 tokens) before starting, most of it about areas the session never touched (Tom approved, after the 2026-12-13 workflow review).

## 2026-12-13: Art bible, art check, sprite drop-in and hot reload

**Decision:** The practical art rules live in `art/README.md`, with the numbers in `art/style.json`: scales, the player's size, the furniture size standard by type (Tom's of 2026-12-11, the desk 64×32 without its chair since 2026-12-12) and a 40-colour palette reduced from the room sprites Tom approved, marked proposed until Tom locks it. `npm run art:check` (and a Vitest test) fails a room sprite that matches no piece, differs from its def's size or has half-transparent pixels, and warns about more than 32 colours, more than 5% off the palette, stray single pixels and def sizes off the standard. `npm run art:import` removes a flat background, trims, checks or pads to the def's size (never scales), can snap to the palette, writes the sprite and makes a ×6 old/new/beside-the-player compare in the git-ignored `art/inbox/`. In development a Vite plugin tells the game when a sprite PNG is saved, and `src/game/dev/spriteHotReload.ts` swaps the texture and restarts the scenes that show it. `npm run art:palette` exports the palette for Aseprite and other editors. No new dependency (pngjs was already there).
**Reason:** Tom asked for more creative control with less prompting (workflow review, 2026-12-13, options 2 and 4). Art rules were spread over an artifact, the style guide, memory and threads; size mistakes only showed as a console warning; every art change needed a round trip through Claude.

## 2026-12-13: Screenshots, a review page and CI

**Decision:** `npm run shots` starts the Vite dev server, opens the game in headless Chromium at 1280×720 with a fresh save and a seeded `Math.random`, opens 11 screens through the dev-only `window.game` (title, room, decorate, desk, cabinet, the three computer apps, binder, deckbuilder and a seed-1 duel) and saves a PNG of each. `--root` points it at another checkout, so a base branch needs no script of its own. `npm run shots:review` compares two runs and writes an HTML page with before, after and the changed pixels in magenta, most changed first (a channel moving by more than 24 counts; under 0.02% of pixels counts as unchanged). Two runs of the same code differ by 0% on every screen except the duel (about 0.1%). GitHub Actions (`.github/workflows/ci.yml`) runs typecheck, lint, tests, build and the art check on every push, and screenshots of the base and the pull request with the review page as an artifact on every pull request. Playwright 1.63.0 is a new dev dependency (pinned to the browser build the cloud sessions have).
**Reason:** Tom asked for automated visual testing and screenshot reviews (workflow review, 2026-12-13, option 5). The Phaser layer is most of the code and had no visual checks; checks only ran when a session remembered to.

## 2026-12-13: Tweak panel (F2, development only)

**Decision:** F2 in a development build opens a Tweakpane panel (new dev dependencies `tweakpane` 4.0.5 and its types `@tweakpane/core` 2.0.5; loaded only behind `import.meta.env.DEV`, not in the release build). It nudges a piece's sprite offset and lights and tries colourways (hue, saturation, brightness through a canvas filter) with the room redrawing at once, and copies a plain list of changes for Claude to write into the data. It saves nothing itself. Lighting strength, radius and colour sliders, and saving straight into the data, wait until the room branch has merged, because they need `src/game/room/lighting.ts` and `src/content/furniture.ts` changes that branch also makes.
**Reason:** Tom wants to experiment without prompting Claude each time (workflow review, 2026-12-13, option 3).

## 2026-12-15: Rules for more than one AI agent (AGENTS.md)

**Decision:** Claude and GPT (ChatGPT or Codex) both work on the repository under one agent-neutral rulebook, `AGENTS.md` (the file Codex reads by default; `CLAUDE.md` points to it and stays the project rulebook for every agent). Each agent works on its own branches (`claude/<topic>` or `gpt/<topic>`), never commits to another agent's branch or to `main`, claims the files it will change in `docs/OWNERSHIP.md` before starting and never changes files in another agent's active row, runs typecheck, lint, tests and build before every commit, and reaches `main` only through a pull request that Tom approves. Shared files (`CLAUDE.md`, `AGENTS.md`, the decision logs, `docs/OWNERSHIP.md`, `package.json` and its lock file) take small, append-style edits with `main` merged in first.
**Reason:** Tom asked for rules on how Claude and GPT work together that both can read and follow (2026-12-15). They extend the project's existing thread rules (one thread, one goal, one branch; stay in your lane; checks before commits; merge only with Tom's OK) to a second agent that cannot message Claude directly.

## 2026-12-17: The computer becomes the Classic Desktop

**Decision:** The computer screen follows Tom's Classic Desktop concept (brief and mockups made with GPT, 2026-12-17). The taskbar, its app buttons and the centre instructions are gone. A 44 px indigo strip runs across the top of the screen: "‹ Room" on the left (with "Esc" beside it while Esc leaves the computer), and the day, coins and unopened boosters on the right, refreshed after a Shop purchase. Below it is an original, static pixel sunset over a lake (stepped sky, pale sun about two thirds across, layered hills, sun path on the water, pines and a lit cabin on a jetty), drawn in code at ×2 by `src/game/computer/desktopWallpaper.ts`. The shortcuts are a column on the left: Rivals (1), Shop (2), Settings (3), as 32×32 icons at rest and 24×24 while a window is open, with a translucent blue highlight on hover, the number key shown on hover and the open app's label on a blue plate. The one window sits at (222, 88), 994 × 564, with a cream frame and a blue title bar. The apps, their keys and the two Esc steps are unchanged. The mockup's Tournament shortcut (key 4) waits until the Beginner's Cup is integrated.
**Reason:** Tom wants the idle computer to feel like someone's home computer, with the picture visible down to the bezel (2026-12-17). He parked GPT's Cup PR #8 while the combat system changes (PR #9) and asked for this to be built from `main` without the Tournament shortcut. The narrower window still fits the widest Shop and Settings states (checked on screen). STYLE_GUIDE.md §6.2 is updated to match.

## 2026-12-16 Combat Lab

Use a separate Vite development page and isolated browser storage so experiments can run without loading the career save. Live play and worker batches share one engine adapter for reproducible comparisons. Keep production rules and cards unchanged.

## 2026-12-16 — Lab-only Power durability

Tested direct attack redirection at 4, 8 and 12 HP to investigate repeatable three-card starts. With Max piloting the draft, all three Powers won 29/200 protected duels and fast poison won 113/200. At 8 HP the first player won 912/1600 and mean length rose from 9.34 to 10.38 turns with both sides choosing targets selectively. Keep this experimental pending human playtests. Methods and counts are in docs/COMBAT_LAB_PLAN.md.

## 2026-12-17 — Simultaneous planning trial

Tom approved a Lab experiment to test whether revealed commitments create useful decisions. Fixed positions changed 83/720 matched outcomes and movable reveals changed 115/720. Selective drawing won 181/720 with the Draw deck against 20/720 for drawing at every opportunity under moderate exposure. Retain both timing options for playtesting. Attackable Powers are shelved. See docs/COMBAT_LAB_PLAN.md for assumptions and limits.

## 2026-12-17 — Whole-turn practice

Tom approved a Phaser playtest with independent card sequences, reserved energy and six reaction abilities to test whether seeing the two combinations build makes combat easier to follow. The adaptive pilot drew 352 of 720 games through mutual defeat. The paired baseline drew 49. Keep the experiment separate from release and tournament combat. See docs/COMBAT_REINVENTION.md for timing and study design.

## 2026-12-18 — Resolution and refill playtest

Tom approved step-by-step stack resolution and a visible Flicker refund. The next playtest keeps Fresh five as the default and offers a same-seed comparison that carries one unplayed card. The separate Finisher preset adds a six-cost attack to test the late-round energy ramp. See docs/COMBAT_REINVENTION.md.
