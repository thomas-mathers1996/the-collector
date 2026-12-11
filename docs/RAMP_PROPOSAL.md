# Proposal: energy ramp and a shield answer

Status: **approved and built** (Tom, 2026-12-11), followed by the swap to 24 cards at the end of this file. The results on the real build are in `docs/DECISIONS.md` (2026-12-11). Tom chose this direction on 2026-12-09: ramp through cards, Grow at 2 energy, Haymaker as the payoff, and Shatter as the answer to shield. Ramplate stays as it is. This is new scope after the MVP (new cards and two new engine operations). Background: `docs/CARD_REVIEW_PLAN.md`.

## The three cards

| Card | Cost | Type | Group | Rarity | Text | New engine part |
| --- | ---: | --- | --- | --- | --- | --- |
| Grow | 2 | Skill | Neutral | Common | +1 max energy (at most 5). | `ramp` operation, a `maxEnergy` per player |
| Haymaker | 4 | Attack | Neutral | Uncommon | Deal 18 damage. | none |
| Shatter | 1 | Attack | Neutral | Common | Remove the opponent's shield. Deal 2 damage. | `break_shield` operation |

- Grow lasts the whole match and counts from the next turn. Max energy starts at 3 and stops at 5 (`RULES.maxEnergyCap`).
- Haymaker can only be played after one Grow, or on the second player's first turn (3 + 1 bonus). At 4.5 damage per energy it is slightly above the 4-per-energy baseline, because it costs a turn of setup.
- Shatter is the second answer to shield that the review found missing (until now only poison got past shield).
- Names, numbers and rarities are first picks to tune. Neutral, so every deck can use them.

## Who gets them

- **The rivals keep their decks.** Putting Grow and Haymaker into rival decks broke the ladder: Luna fell below Max and Oliver, and Violet dropped from 86% to 66% against the Starter deck. The rivals' ladder therefore stays exactly as it is today.
- **The Starter deck stays as it is.** The new cards come from boosters, so they are something to find and build around. Shatter in particular is the player's tool against Oliver.
- **Later:** a new rival built around ramp would fit well, since more rivals are planned. That would be its own plan.

## Sim evidence

All runs on a trial copy, Grow at 2 (results in the project's `card-review/` folder).

**Every deck pairing, each deck with 2 Grow, 1 Haymaker and 1 Shatter (Max's AI on both sides, 1,000 games per pair):**

| | Today | With the new cards |
| --- | ---: | ---: |
| Win-rate range | 34–69% | 38–57% |
| Oliver | 61% | 50% |
| Starter | 34% | 46% |
| First player wins | 58.9% | 57.7% |
| Average match | 8.4 turns | 7.8 turns |

**Rival ladder, rivals unchanged (rival win rate against the player stand-in, 1,000 games each):**

| Rival | Starter today | Starter with 2 Grow, Haymaker, Shatter |
| --- | ---: | ---: |
| Max | 59% | 50% |
| Oliver | 69% | 53% |
| Luna | 82% | 79% |
| Violet | 86% | 76% |

Max and Oliver end up close, and Violet (76%) falls just below Luna (79%) for this deck. For the plain Starter deck nothing changes, because the rivals keep their decks. The player's deck with the new cards does better against every rival, most of all against Oliver.

**Economy (20 careers per policy):** about the same time to the champion (median 9 → 12 matches for the "push" player, 13 → 12 for the "smart" one). The full playset takes longer, because there are 27 cards instead of 24 (median 63 → 79 and 57 → 66 matches).

**Caveats.**
- Poison is a little weaker, because matches get shorter (41% → 38% in the pairings).
- The AI has to value Grow properly. Played with a low value for ramp, it hardly ever plays Grow, and Starter with ramp lost 77–92% of games against the rivals. The best value found was 15 per extra energy (scaled by how much of the match is left). It becomes a profile weight, `ramp`.

## What the build would change

1. **Engine:** `maxEnergy` on each player (refill uses it), `RULES.maxEnergyCap` (5), the operations `ramp` and `break_shield`, new events `max_energy_gained` and `shield_broken`, `maxEnergy` in the views. Tests for each, plus the fuzz test.
2. **AI:** a `ramp` weight in `AiWeights` (15 for every rival to start), used in `evaluate`.
3. **Cards:** Grow, Haymaker and Shatter in `src/content/cards.ts`, each with its test block and a 12×12 icon. Rival and Starter decks unchanged.
4. **UI:** the energy pips show the max (up to 5), and the log and animations cover the two new events.
5. **Docs:** GDD §5 card table, CLAUDE.md, DECISIONS.md.
6. **Checks:** typecheck, lint, tests and build; then the full sim, `--rivals` and `--economy` to confirm the numbers above.

Saves are safe: new card ids only, and the save version does not change. (The later swap retires four ids; saves convert them, see below.)

## Follow-up: Antidote and the swap back to 24 cards (approved and built 2026-12-11)

Tom asked for some way to interact with the opponent, then for the card count to stay at 24. Antidote (1 energy, Skill, neutral, uncommon: remove up to 3 of your poison, restore 2 health) answers Poison through a new `cleanse` operation. Four cards were retired: Field Remedy (Antidote does its job), Brace (0 energy, 1 shield), Momentum (no net energy) and Reinforce (Fortress keeps Stonewall, Shield Tap, Ramplate, Iron Memory and Guard Up). Saves turn copies of a retired card into its replacement: Field Remedy → Antidote, Brace → Haymaker, Momentum → Grow, Reinforce → Shatter.

Rival and dev decks that used them: Max Field Remedy → Guard Up (with Antidote Max rose to 75% against Starter), Oliver and Fortress (dev) Reinforce ×2 + Brace → Guard Up ×3, Luna Momentum → Deep Breath, Spellcasting (dev) Momentum ×2 → Deep Breath ×2.

Results on the build (1000 games per pairing, seed 1) are in `docs/DECISIONS.md` (2026-12-11, the swap).
