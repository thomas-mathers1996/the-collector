# Clash of cards · development practice

Run `npm run dev` in the combat worktree and open `/?stacks` on the displayed port. The computer also has a Practice Stacks shortcut in development. Select **Guided duel**, then play Heavy Swing, reveal with one energy left and choose **React** on Stonewall. Click Oliver's exposed Heavy Swing. His 8 becomes 2, and his hidden Stonewall absorbs 5 of your 8. Start the next round or return to practice. Free play cycles five decks independently. Deal randomises the seed. Rematch repeats the deal.

The practice scene uses the main game's loaded textures, portraits, fonts, effects and sound settings. It never awards coins, saves a match or changes a deck. The Combat Lab button opens the previous experiments. The new scene imports the pure planning helpers from the unmerged Lab (PR #9). A PR against main will include that work until #9 lands. Keep this experimental pending Tom's playtest.

## Controls and working assumptions

- Click to append, select to swap or replace, or drag cards into the plan. Drag a queued card down to remove it. A selected card can win ties for the highest-cost reveal. Hover for details. Escape clears targeting or selection, then returns to practice.
- Deal five at 3 energy rising by 1 each round to 8. Grow advances the ramp. Draws lock at the front and spend immediately. The highest ordinary commitment and one more per two extra cards drawn (round up) lock in place. The rival sees the locks, plan length and initial reserve.
- Unspent energy pays only for reactions. Ordinary revisions stay within the submitted plan's energy requirement and highest revealed cost. Flicker must be affordable before its refund. The preview shows your output before opponents interfere. Copies and reactions each consume one physical card from hand at its printed cost. No response chains.
- Deep Breath privately inspects the original plan. Arcane Note exposes and locks a hidden commitment. Neither can be undone. A peek alone never enables targeting. Secret non-information responses can be undone until confirmation. The rival buys information against your submitted plan before you edit it, then chooses its other responses using the original reveal and any purchased information.
- Counterpoint copies the ordinary effect of a locked one-cost card, even if that card is also cancelled. Copied draw effects supply bonus cards at the next deal. Stonewall reduces one locked attack by up to six. Shatter cancels an entire locked shield-granting card. Antidote prevents new poison, including multiplication and Power applications.
- Resolve copied effects before ordinary cards. Cancelled cards contribute no effects, triggers or play count. Each side builds its own totals in sequence. Ordinary Shatter strips shield at impact, after Ramplate has taken its value. Normal Antidote cleanses after the opponent builds poison and calculates Burst. Healing is capped before the strike. Apply shield, damage and the poison tick, decay poison by one and check both health totals together. Double lethal draws. Powers persist. The safety stop is 60 rounds.
- Playback comes from the same resolver as simulations. Choose normal, fast or instant. The parallel animation does not pair the cards mechanically.

## Study · 2026-12-17

Run `npx tsx src/game/reinvention/study.ts` and `npx tsx src/game/reinvention/study.ts screen`. Each comparison uses 720 seed/deck assignments across the 16 ordered matchups of Workshop, Fortress, Venom and Storm, starting at seed 1. Counters for reserves, replies and reaching eight refer to seat one. The swapped control attaches shuffle streams to decks. The paired baseline uses its original Adaptive planner. The comparison therefore changes both rules and pilot.

| Condition | Wins | Draws | Median / p95 rounds | Rounds with a response |
| --- | ---: | ---: | ---: | ---: |
| Flexible | 184 | 352 | 4 / 5 | 447 of 3,009 |
| No revisions or responses | 184 | 343 | 4 / 5 | 0 of 2,979 |
| Prefer normal commitments | 186 | 352 | 4 / 5 | 158 of 3,031 |
| Strong reserve preference | 85 | 314 | 4 / 6 | 1,758 of 3,102 |
| Previous paired duel | 324 | 49 | 4 / 6 | Separate planner |

The flexible pilot reserved energy in 970 rounds, reached eight energy in 23 games, played the full hand in 594 rounds and never used Shatter as a response. Removing reactions and revisions changed 56 outcomes. All mirrored outcomes agreed. Peak direct damage through shield was 33 in the flexible run. There were no safety stops. A simpler pilot before survival scoring drew 354 of the same 720 games.

The screen tests all 2,024 trios on 15 shared fixtures each, with three Jabs, three Guards and one sampled booster slot before each of five rivals growing from 10 to 14 cards. This approximates a uniform slot pick. Retest five leaders and four reference trios on 200 fresh fixtures per trio starting at seed 824858.

| Trio | Wins | Draws |
| --- | ---: | ---: |
| Shatter, Venom Needle, Bitter Brew | 97 | 84 |
| Spore Engine, Venom Needle, Bitter Brew | 101 | 85 |
| All three Powers | 18 | 70 |
| Deep Breath, Arcane Note, Echo Pulse | 12 | 46 |
| Grow, Haymaker, Heavy Swing | 32 | 83 |

The AI uses a bounded local search and approximates hidden cards as Jabs. It does not learn human bluffing or value every cancellation. The high mutual knockout rate, weak deliberate reserving and rare late turns make balance the first issue to revisit before any tournament integration. No release cards, career progression or ladder tuning changed.

### Resolution and hand comparison

Step mode waits after every play and before the shared impact. Both stacks stay in view. The running totals show attack, shield and poison as each card resolves. Auto advances card steps every 1.9 seconds and waits for the shared impact. Skip goes straight to the damage breakdown. The round summary stays until you choose to continue, then the remaining hand discards before the deal.

Flicker shows Refund +1 from the third card onward, including activated draws at the front. Pay the printed cost first. The refund can fund later cards within the stack.

Free play offers Fresh five and Keep one. With Keep one, choose an unplayed card after the impact. The new hand tops up to five before bonus draws. Use the same-seed button on the round summary for a matched opening under the other hand rule. The separate Finisher deck swaps one of Burst's Haymakers for Meteor Strike, a six-cost attack that deals 28 damage.
