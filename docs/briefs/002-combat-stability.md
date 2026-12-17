# 002 · Combat stability and clarity

| | |
| --- | --- |
| Status | **Building** |
| Planned and reviewed by | GPT (design reviewer) |
| Built by | Claude |
| Decides | Tom |
| Branch | `claude/combat-stability`, from brief 001's verified baseline `5b9d9af` |
| Approved | 2026-12-17 by Tom |
| Ownership | Tom transferred `src/game/reinvention/scene.ts` from GPT to Claude on 2026-12-17, recorded in `docs/OWNERSHIP.md` before any code change |

## Brief (as approved by Tom)

1. Fix D1 from brief 001. Properly destroy obsolete Phaser display objects and input handlers on screen transitions. Verify all four reported reproduction cases and repeated transitions. Check for accumulating interactive objects. Do not mask the problem with coordinate-specific guards.
2. Visually distinguish reactions from ordinary cards during resolution. Clearly communicate the source, target and numerical result of each reaction where applicable. Example: Stonewall reduces Heavy Swing from 8 to 2.
3. Improve Flicker's refund feedback. Show the energy refund and, where determinable, which subsequent play it enables. Do not change its underlying mechanics.
4. Add a subtle Kept indicator to a retained card when the next hand is dealt.

Preserve the existing pixel-art direction. Avoid extra confirmation screens, unnecessary text and additional delays. No combat balance changes, new cards, hand-rule changes, tournament integration or production combat changes. If additional GPT-owned files are necessary, identify them before editing so ownership can be coordinated.

Run repository checks and browser regression tests. Provide before/after screenshots of the resolution and retained-card improvements. Return a concise handover report for GPT review with the branch, commit, draft PR, test results and playable link. Do not merge or proceed to subsequent milestones.

## Results

Pending.
