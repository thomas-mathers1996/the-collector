# 001 · Combat readability and hand continuity

| | |
| --- | --- |
| Status | **Complete** (approved by Tom 2026-12-17) |
| Planned by | GPT |
| Built and verified by | Claude |
| Decides | Tom |
| Branch | `claude/combat-playtest`, from `gpt/combat-reinvention` at `09ecbff` (draft PR #11) |
| Approved | 2026-12-17 by Tom, for verification and handover setup only |

## Brief (as approved)

Approved for verification and handover setup only. GPT plans and reviews. Claude builds and verifies. Tom decides what ships.

**Workspace.** Read AGENTS.md, CLAUDE.md and docs/OWNERSHIP.md first. Check current ownership and remote branch tips. Use an isolated Claude worktree on `claude/combat-playtest` from `origin/gpt/combat-reinvention` (expected 09ecbff, draft PR #11). Verify the baseline contains that commit. Leave the main checkout and GPT branches alone. Read docs/COMBAT_REINVENTION.md and relevant area guides. Follow all repository checks, claim, push and draft PR rules. Do not merge.

**Set up once.** Claim only docs/briefs/001-combat-playtest.md and docs/ROADMAP.md if free. Keep the existing combat document as the rules reference. No edits to GPT-owned code or existing claims. Put this brief and results in the brief file. Keep the roadmap short. Record owner, status, baseline and next decision. Use Draft → Approved → Building → Ready for review → Complete. Future briefs require Tom's approval. Before future implementation in GPT-owned files, coordinate the ownership transfer with Tom and record it first.

**Roadmap in order.** (1) Can Tom follow the resolution and explain the outcome? (2) Does carrying a card make the next deal feel connected? (3) Do expensive cards create real choices before the duel ends? (4) Review stack interactions, including Shatter and Flicker. (5) Review draw exposure and counterplay. (6) Consider tournament integration only after combat works.

**First assignment.** The features already exist. Verify the current experience in development at `/?stacks`. No gameplay, balance, art or UI changes. Use existing tooling and temporary local browser automation where helpful. Avoid new dependencies and large balance sweeps.

- Guided seed 37. Queue Heavy Swing, reveal, react with Stonewall on Oliver's Heavy Swing. Check 8 incoming minus 6 leaves 2, and 8 outgoing minus 5 leaves 3. Verify the visible breakdown, HP and remaining shield agree with actual state. Verify Step waits, Auto gives time to read and Skip reaches the same impact. Check that parallel cards do not suggest a false mechanical pairing. Identify any ambiguous moment with a screenshot or exact reproduction.
- Flicker. Verify the third-position refund is visible, including after draw cards. Check it requires payment first and can fund a later card. Use existing tests for edge cases. Report whether the player can tell what the refund enabled.
- Free play, Workshop vs Fortress, seed 37. Compare Fresh five and Keep one via the same-seed restart. Repeat the same first turn leaving at least one spare. Check the opening matches, the selected spare survives, the hand tops up to five before bonuses, discard-all works and the transition is legible. Record the decision the kept card creates. Guided always deals fresh.
- Separate exploratory check only. Compare Burst and Finisher against Fortress on Fresh five with matching seeds. Look for a reproducible deal where Meteor Strike can actually be played. Report if it sits dead or the duel ends early. Limit to five paired attempts. No balance conclusions from this sample.

**Return to Tom.** One short report with branch, SHA, draft PR, check results, failed cases and reproduction steps, and a working local play link if available. Identify inherited PR changes separately. Two quick play instructions covering the guided impact and same-seed hand comparison. Distinguish observed defects from opinions. Mark Ready for review and stop.

## Results · 2026-12-18

### How it was checked

- Worktree `.claude/worktrees/combat-playtest` on Tom's PC, dev server on port 5190, `/?stacks`.
- Browser: temporary Playwright scripts driving the installed Microsoft Edge at 1280×720, clicking canvas coordinates and reading the scene's text objects. Headless: temporary `tsx` scripts calling the `Duel` model directly. Both scripts lived outside the repository and were deleted; nothing was added to the project.
- No code, gameplay, balance, art or UI changed. Typecheck, lint, tests (580) and build pass on the baseline.

### Observed defects

**D1 · Old screens stay clickable (ghost input). Severity: high, can soft-lock or crash the practice.**
`StackScene.clear()` calls `this.children.removeAll(true)` (`src/game/reinvention/scene.ts:71`). In Phaser 4 the argument of `List.removeAll` is `skipCallback`, not "destroy", so every earlier screen's objects are only taken off the display list. They are never destroyed, keep their input handlers, and still receive clicks wherever the current screen has nothing on top. They also accumulate every repaint. Reproductions (guided duel, seed 37, after Resolve):

| Screen | Click on empty space at | Ghost that fires | Result |
| --- | --- | --- | --- |
| Round summary | (640, 632), below "Next round" | Menu's Speed button | `Error: Illegal plan`, screen goes blank |
| Resolving stacks | (1128, 32), top right | Plan screen's Speed button | `Error: Illegal plan`, screen goes blank |
| Round summary | (1129, 373), right side | Plan screen's "Undo response" | Jumps back to Round 1 · 01 PLAN after the round has resolved |
| Shared impact | (88, 32), top left | "Exit practice" | Leaves to the practice menu mid-round |

Visible buttons still win where they overlap, so the scripted happy path works. A human clicking around the summary or impact screens will hit this. Escape recovers to the menu.

**D2 · Minor: console 404 for `/favicon.ico`.** Harmless noise; the same on any dev page.

### Guided duel, seed 37 (Workshop vs Fortress)

Opening: Guard Up, Antidote, Stonewall, Haymaker, Heavy Swing at 3 energy. Queue Heavy Swing → "Reveal & reserve 1" → Oliver shows one hidden card and a locked Heavy Swing → React under Stonewall → click Oliver's Heavy Swing → Resolve.

| | Model state | Shown on impact and summary | Match |
| --- | --- | --- | --- |
| You | incoming 8, Stonewall prevented 6, shield 0 → 2 damage, 40 → 38 HP, shield 0 | "8 incoming − 6 prevented − 0 shield", "2 attack damage", "2 HP lost", 38 HP, Shield 0 | Yes |
| Oliver | incoming 8, his hidden Stonewall gave 5 shield → 3 damage, 40 → 37 HP, shield 0 | "8 incoming − 0 prevented − 5 shield", "3 attack damage", "3 HP lost", 37 HP, Shield 0 | Yes |

- **Step** waits on every play and before the impact (left 4 s on the last step: no advance).
- **Auto** advances about every 1.9 s, stops on "Show shared impact" and waits for a click.
- **Skip** goes straight to the same impact numbers. Step, Auto and Skip end with identical numbers.
- Step order: (1) your Stonewall "Reacts to Heavy Swing" while Oliver waits; (2) your Heavy Swing +8 beside Oliver's Stonewall +5 shield; (3) Oliver's Heavy Swing "+2 attack · 6 damage prevented"; impact. The stacks advance independently and no text claims a pairing.

Ambiguous moments (opinions, for GPT to weigh):

- A1. Both stack strips show the same two icons (Stonewall, Heavy Swing), mirrored. Your Stonewall is a reaction (−6 to an attack), Oliver's is an ordinary card (+5 shield), but the strip does not mark which is which. Step 2 then shows your Heavy Swing directly beside his Stonewall, which reads as "his Stonewall blocks my Heavy Swing". Here that is true only because his shield absorbs at impact.
- A2. On step 3 Oliver's card face says "Deal 8 damage." while the line below says "+2 attack · 6 damage prevented". It does not say your Stonewall caused the reduction, and that Stonewall resolved two steps earlier.
- A3. On the impact screen Oliver's Heavy Swing is still highlighted as the current card in his strip.

### Flicker (Storm vs Fortress, seed 34)

Opening: Heavy Swing, Flicker, Spark, Deep Breath, Spark at 3 energy.

- Activate Deep Breath (2 energy left, Deep Breath locks at the front as "Draw").
- Spark → Heavy Swing → Flicker: Flicker is refused ("That move would break a lock or exceed your plan budget"). It would be the third card after a draw but must be paid before its refund, and 2 energy is already spent. **Payment first: confirmed.**
- Spark → Flicker → Heavy Swing is accepted: Flicker shows a **Refund +1** badge (third position counting Deep Breath), the side panel shows "1 refunded within stack", 0 energy free, plan 12 damage. **Refund after a draw and funding a later card: confirmed.** Without the refund Heavy Swing would need 3.
- Existing tests cover the edge cases (`tests/game/reinvention.test.ts`, "needs the upfront energy for Flicker and credits the refund to later plays"); they pass.

Can the player tell what the refund enabled? Partly (opinion). Planning shows the badge and the refund count, but nothing links the refund to Heavy Swing becoming affordable. The refusal message for Flicker in the wrong slot does not mention "pay first". During resolution Flicker shows only "+3 attack". Energy and the refund are not shown in playback.

### Free play, Workshop vs Fortress, seed 37: Fresh five vs Keep one

Reached from the guided summary with **Same seed · Keep one**, and back with **Same seed · Fresh five**. Same first turn both times: Heavy Swing only, four spares.

- Opening identical in both modes; round 1 ends 32 / 37 HP in both (Oliver plays his own plan; no reaction).
- Keep one: summary offers Guard Up, Antidote, Stonewall, Haymaker plus "Discard all and continue". Keeping Guard Up shows "Keeping Guard Up · 3 to discard · Round 2 next". Round 2 hand: **Guard Up**, Quick Jab, Arcane Note, Flicker, Counterpoint (5 cards, 4 energy). The kept card survives and the hand tops up to five.
- Fresh five: "Discarding unplayed cards · 4 to discard". Round 2 hand: Quick Jab, Arcane Note, Flicker, Counterpoint, **Shatter**.
- Keep one with "Discard all" gives exactly the Fresh five hand (checked in the model).
- Guided always deals fresh: the guided summary offers only "Next round".
- Decision the kept card creates: the kept card replaces the fifth new card (here Shatter). Keeping Haymaker gives a 3-cost attack at 4 energy; keeping Stonewall saves a reaction; keeping nothing takes an unknown card.
- Notes (observed, not defects): in Keep one, Oliver also keeps his most expensive spare, so from round 2 both sides differ between the modes. In round 2 the kept card looks like any other card (opinion: a "Kept" tag would make the link clearer). The keep buttons show names only, without the card text.

### Exploratory: Burst vs Finisher against Fortress, Fresh five

Five paired seeds through the model with a simple pilot (Meteor Strike if affordable, then the most expensive cards that fit). The rival plays its normal AI. No balance conclusions.

| Seed | Burst | Finisher | Meteor Strike |
| --- | --- | --- | --- |
| 37 | win, round 4 | win, round 4 | drawn round 3 at 6 energy (after round 1 Grow), played: Oliver 26 → 3 |
| 38 | win, round 4 | win, round 4 | drawn rounds 1 and 3 at 3 and 5 energy, dead |
| 39 | double KO, round 4 | double KO, round 4 | drawn round 3 at 5 energy, dead |
| 40 | double KO, round 4 | double KO, round 4 | dead at 4 energy in round 2, played round 4 |
| 41 | double KO, round 5 | double KO, round 5 | dead at 3 energy in round 1, played round 5 |

Reproducible playable deal: Finisher vs Fortress, seed 37. Round 1 Grow + Quick Jab, round 2 Heavy Swing ×2 + Quick Jab, round 3 Meteor Strike at 6 energy. The UI cannot pick a seed for free play ("Deal" is random), so open it from the browser console on `/?stacks`:

```js
const s = game.scene.getScene('stack-practice'); s.decks = ['Finisher', 'Fortress']; s.seed = 37; s.startDuel(false);
```

### Inherited changes in the PR

This branch is `gpt/combat-reinvention` plus two documentation commits. Against `main`, PR #11 already carries GPT's Combat Lab (PR #9: `src/game/lab/`, `src/game/battle/describeEvent.ts`, `src/game/scenes/MenuScene.ts`, `tests/game/lab.test.ts`, `docs/COMBAT_LAB_PLAN.md`) and the reinvention (`index.html`, `src/game/reinvention/`, `tests/game/reinvention.test.ts`, `docs/COMBAT_REINVENTION.md`, and edits to `CLAUDE.md`, `docs/DECISIONS.md`, `docs/KEY_DECISIONS.md`, `docs/OWNERSHIP.md`). Claude's own changes are only `docs/briefs/001-combat-playtest.md`, `docs/ROADMAP.md` and one row in `docs/OWNERSHIP.md`.

### Play it yourself

Start the game from the worktree (`npm run dev` in `.claude/worktrees/combat-playtest`) and open `/?stacks`.

1. **Guided impact.** Choose *Learn to counter · Guided duel*. Click Heavy Swing, then *Reveal & reserve 1*. Press *React* under Stonewall and click Oliver's Heavy Swing. *Resolve both stacks*, then *Next step* until *Show shared impact*. Expect 38 vs 37 HP. Avoid clicking empty space on the result screens (D1).
2. **Same-seed hand comparison.** On the guided round summary press *Same seed · Keep one*. Play only Heavy Swing, reveal, resolve, skip to impact, open the summary and keep one card. Note your round 2 hand. Play round 2 to its summary, press *Same seed · Fresh five*, repeat the same first turn and compare the round 2 hands.
