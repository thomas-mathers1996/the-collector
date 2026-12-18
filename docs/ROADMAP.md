# Roadmap

Short and current. Details live in each brief (`docs/briefs/`). The combat rules reference is `docs/COMBAT_REINVENTION.md`.

## Roles and workflow

- **Tom** makes every final design decision and approves every brief and merge.
- **GPT** designs, plans the architecture and implementation, writes briefs and reviews.
- **Claude** implements, debugs, tests, runs simulations and manages Git.
- One brief per piece of work: `docs/briefs/NNN-short-name.md`, holding the approved brief and, below it, the results and handover.
- Status: **Draft → Approved → Building → Ready for review → Complete.** Only Tom moves a brief to Approved or Complete. A Draft is never built.
- Claude claims files in `docs/OWNERSHIP.md` before changing them. Before Claude implements anything in GPT-owned files, the ownership transfer is agreed with Tom and recorded in `docs/OWNERSHIP.md` first.
- Handover: the builder updates the brief's results section, sets Ready for review, pushes, opens a draft PR and gives Tom a short report to pass on. Nothing merges without Tom.

## Combat reinvention

Baseline: `gpt/combat-reinvention` at `09ecbff` (draft PR #11, which also carries the unmerged Combat Lab from PR #9).

| # | Question | Brief | Owner | Status |
| --- | --- | --- | --- | --- |
| 1 | Can Tom follow the resolution and explain the outcome? | [001](briefs/001-combat-playtest.md) verified, [002](briefs/002-combat-stability.md) fixes | Claude (build), GPT (review) | 001 Complete · 002 Ready for review |
| 2 | Does carrying a card make the next deal feel connected? | [001](briefs/001-combat-playtest.md) verified, [002](briefs/002-combat-stability.md) Kept tag | Claude (build), GPT (review) | 001 Complete · 002 Ready for review |
| 3 | Do expensive cards create real choices before the duel ends? | 001 (exploratory only) | — | Not started |
| 4 | Review stack interactions, including Shatter and Flicker. | [003](briefs/003-response-study.md) (responses: visibility and payoff) | Claude (study), GPT (review) | 003 Ready for review |
| 5 | Review draw exposure and counterplay. | [004](briefs/004-adapt.md) (Adapt: see their plan, change yours) | Claude (build), GPT (review) | 004 Ready for review |
| 7 | Is one planning phase against a visible enemy intent satisfying, and does timing matter? | [005](briefs/005-enemy-intent.md) (Enemy Intent, Whole vs Sequence) | Claude (build), GPT (review) | 005 Ready for review |
| 8 | Does discovering a combination make you want to change your deck and play again at once? | [006](briefs/006-combo-playground.md) (Combo Playground, immediate plays, Fixed 3 vs Ramp) | Claude (build), GPT (review) | 006 Ready for review |
| 9 | Is building an engine mid-duel, racing one or disrupting one rewarding, and can you read the rival's engine? | [007](briefs/007-engine-battles.md) (Engine Battles: Charge, Turrets, Loose Wires, statuses, Jam and Sabotage) | Claude (build), GPT (review) | 007 Ready for review |
| 6 | Consider tournament integration only after combat works. | — | — | Not started |

Ownership: `src/game/reinvention/scene.ts` moved from GPT to Claude on 2026-12-17, and `duel.ts`, `whole.ts` and `planning.ts` on 2026-12-18 for brief 004 (Tom), carried to `claude/enemy-intent` for brief 005; `scene.ts` then to `claude/combo-playground` for brief 006 (its practice menu entry) and `claude/engine-battles` for brief 007. The rest of `src/game/reinvention/` stays with GPT.

**Next decision (Tom, after GPT reviews briefs 002 to 004):** whether Adapt replaces reserve-and-react, and at what health.
