# 002 · Combat stability and clarity

| | |
| --- | --- |
| Status | **Ready for review** |
| Planned and reviewed by | GPT (design reviewer) |
| Built by | Claude |
| Decides | Tom |
| Branch | `claude/combat-stability`, from brief 001's verified baseline `5b9d9af` |
| Approved | 2026-12-17 by Tom |
| Ownership | Tom transferred `src/game/reinvention/scene.ts` from GPT to Claude on 2026-12-17, recorded in `docs/OWNERSHIP.md` before any code change |

## Brief (as approved by Tom)

Requirement 5 was added by Tom on 2026-12-17 and is part of this brief.

1. Fix D1 from brief 001. Properly destroy obsolete Phaser display objects and input handlers on screen transitions. Verify all four reported reproduction cases and repeated transitions. Check for accumulating interactive objects. Do not mask the problem with coordinate-specific guards.
2. Visually distinguish reactions from ordinary cards during resolution. Clearly communicate the source, target and numerical result of each reaction where applicable. Example: Stonewall reduces Heavy Swing from 8 to 2.
3. Improve Flicker's refund feedback. Show the energy refund and, where determinable, which subsequent play it enables. Do not change its underlying mechanics.
4. Add a subtle Kept indicator to a retained card when the next hand is dealt.
5. Persistent health and combat feedback. Both players keep readable health bars, current/max HP, portraits, shield and poison throughout planning, reactions, resolution and impact. During resolution, accumulate shield, attack and poison visibly and preview projected health loss as a translucent part of the bar, clearly apart from actual HP, never exposing hidden information early. At impact, animate shield absorption and breakage, both players' health loss together, floating damage numbers, poison as a separate later beat, a brief trailing damage indicator, and feedback scaled with damage. Derive everything from the authoritative resolver; no extra confirmation screens; cosy pixel art, readability first. Include screenshots or a recording of a complete resolution.

Preserve the existing pixel-art direction. Avoid extra confirmation screens, unnecessary text and additional delays. No combat balance changes, new cards, hand-rule changes, tournament integration or production combat changes. If additional GPT-owned files are necessary, identify them before editing so ownership can be coordinated.

Run repository checks and browser regression tests. Provide before/after screenshots of the resolution and retained-card improvements. Return a concise handover report for GPT review with the branch, commit, draft PR, test results and playable link. Do not merge or proceed to subsequent milestones.

## Results · 2026-12-18

Commit `a660340` on `claude/combat-stability`. Typecheck, lint, tests (586, six new) and build pass. A temporary Playwright script (Edge, 1280×720, outside the repository) ran 23 browser checks twice, all passing.

### Files

- `src/game/reinvention/scene.ts` (transferred to Claude): screen clearing, reaction styling, refund text, Kept tab, the panels in resolution and impact.
- New, claimed in `docs/OWNERSHIP.md`: `src/game/practice/stackFeedback.ts` (pure: `project`, `describeReactions`, `refundUse`, `refundOn`), `src/game/practice/StackPanel.ts` (the player panel), `tests/game/stackFeedback.test.ts`.
- No other GPT-owned file changed. `whole.ts`, `duel.ts` and `planning.ts` are only read.

### 1 · D1 fixed

`clear()` now destroys every child (`child.destroy()`) instead of `children.removeAll(true)`, whose argument is `skipCallback` in Phaser 4. No coordinate guards. Browser checks: all four reproductions (summary (640,632) and (1129,373), resolve (1128,32), impact (88,32)) now leave the screen unchanged with no error. Interactive objects stay flat: menu 8 across six repaints, resolve 3 across six repaints, plan screen 9 in each of five rounds, and 3 interactive and 59 children after a whole multi-round session (before the fix they only grew).

### 2 · Reactions

Reaction slots in the stack strip have a pink frame and a REACT tag. The card they target is outlined in pink in the other strip while the reaction plays. The reaction card keeps a pink frame, its line reads "Reaction → Heavy Swing", and its step says "Stonewall will reduce Heavy Swing by up to 6". The numbers appear on the target's own step: "Heavy Swing · Stonewall reduces Heavy Swing from 8 to 2". They wait because a target's damage can depend on cards not yet shown, such as Echo Pulse. Shatter reads "Shatter cancels Guard Up (4 shield lost)" and the cancelled card says "Cancelled by Shatter". Counterpoint, Arcane Note, Deep Breath and Antidote each get a one-line description. The rival's unresolved cards in the strip are face down.

### 3 · Flicker

Planning: the side panel says "Flicker +1 energy pays for Heavy Swing" and that card's tile says "Paid by refund". When nothing needed it, the panel says "kept for reactions" or "not needed". Playback: "Flicker · +3 attack · +1 energy refund paid for Heavy Swing". This uses the same `budget()`, and the mechanics are unchanged.

### 4 · Kept

A small gold "Kept" tab sits on the carried card's top edge in the new hand. It leaves with the card when the card is queued and returns if the card goes back to hand.

### 5 · Health and impact

- The panel shows portrait, name, "HP / 40", a bar, and shield and poison icons with numbers. It is the same on the plan, react, resolve, impact and summary screens.
- During resolution, each side's panel shows the shield and poison so far (popping as they grow), "→ 38 at impact" and a pale, pulsing part of the bar for the projected loss. Only resolved cues count, and existing poison counts from the start.
- `project()` repeats the resolver's impact step. A test checks it equals `resolveRound` (HP, shield left, hits, poison, blocked, healed) for every round of 24 seeded duels across all six decks.
- At impact both panels play together: shield chips burst and float "-5 shield" (or "Shield broken"), the bar drops with a pale trailing strip that drains, the damage number pops (22, 30 or 40 px by size), and the portrait jolts and the camera shakes in proportion. Poison follows 0.52 s later as its own beat: purple bubbles, "-2 poison" and a second drop. Nothing waits for input except the existing "Round summary" button, and Instant speed still skips straight to the summary.

### Screenshots

Before and after pairs for the reaction step, the targeted step, impact, the Kept card and Flicker, plus a full guided sequence and a poison impact sequence (Venom vs Workshop, seed 2, Venom Needle), were sent to Tom with the handover. No video: recording needs Playwright's ffmpeg download, which was not added.

### Not changed, for GPT to weigh

- The impact breakdown lines ("8 incoming − 6 prevented − 0 shield") are unchanged.
- The panels sit at the screen edges during resolution, so the stacks stay where they were.
