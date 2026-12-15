---
name: balance-sim
description: Run and report AI-vs-AI balance simulations (card changes, rival decks, rules, economy). Use before proposing or after building any card, deck, AI or RULES/ECONOMY change.
---

# Balance simulation

## Commands

- `npm run sim -- --games N --seed S --decks id,id` plays deck pairings (round robin). `--rules key=value` overrides `RULES` for an experiment without code changes.
- `npm run sim -- --rivals [--player-decks starter,...]` plays each rival with its own deck and AI against player decks. This is the ladder check.
- `npm run sim -- --economy [--careers N --policy push|smart|both]` plays whole careers from a fresh save (about 4 minutes at the defaults).
- The full default sim takes about 5 minutes. Use `--seed 1` so results compare with earlier runs.

## What must hold (compare against the last numbers in `docs/DECISIONS.md`)

- **Rival ladder against Starter rises in order:** Max < Oliver < Luna < Violet (last: 57 / 66 / 83 / 86%).
- **First player win rate** stays near the accepted level (about 57 to 58% across all decks).
- **No stalls:** match length, largest hand, plays per turn and burst damage in the health checks at the end of each run look sane.
- **Economy:** champion median around 9 to 14 real matches.
- Tom doesn't want card nerfs by caps or repricing for balance, or a bigger card pool without asking.

## Reporting

1. For an experiment, keep the change as a patch and save it with the raw output to `/mnt/project-files/card-review/<name>-experiment.patch` and `<name>-results.txt`.
2. Give Tom a short table (the change, ladder, first player, spread) and a recommendation, not the raw output.
3. Once Tom decides, record it in `docs/DECISIONS.md` with the numbers, add a line to `docs/KEY_DECISIONS.md` if it matters, and update the card table in the GDD if cards changed.
