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
| 4 | Review stack interactions, including Shatter and Flicker. | — | — | Not started |
| 5 | Review draw exposure and counterplay. | — | — | Not started |
| 6 | Consider tournament integration only after combat works. | — | — | Not started |

Ownership: `src/game/reinvention/scene.ts` moved from GPT to Claude on 2026-12-17 (Tom). The rest of `src/game/reinvention/` stays with GPT.

**Next decision (Tom, after GPT reviews brief 002):** whether 002's fixes are ready for Tom's own playtest, and what brief 003 covers (roadmap item 3 or 4).
