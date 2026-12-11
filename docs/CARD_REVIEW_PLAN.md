# Card review plan

Status: **proposal, waiting for Tom** (2026-12-08). Nothing in this plan changes a card yet. Every card change it leads to is a separate step that Tom approves.

## Why

Tom asked for a plan to review and improve the 24 cards, using the guidance on ShuffleKit (shufflekit.com), a card game design tool whose blog teaches card design. The three articles that apply to The Collector:

- **Game Card Graphic Design: 6 Rules for Cards People Can Actually Read** (shufflekit.com/blog/game-card-graphic-design-rules)
- **Balancing a Trading Card Game: 5 Tips That Catch Problems Early** (shufflekit.com/blog/how-to-balance-trading-card-game)
- **How to Make a Trading Card Game: From Core Rules to Your First Playable Set** (shufflekit.com/blog/how-to-make-a-trading-card-game)

The rest of the site is about printing, templates and its own editor, which a digital game doesn't need.

## What ShuffleKit teaches, in short

**Readability (graphic design)**
1. Put what players need most often where they look first (name, cost, effect; minor details small).
2. Keep vital information visible when cards overlap (the left and top of a card stay visible in a fanned hand).
3. Cut card text in half: "Gain 1 power", not a sentence.
4. Replace phrases that appear on three or more cards with icons.
5. Test at real size and distance, not zoomed in on the screen.
6. Keep one layout across every card type.
Also: don't rely on colour alone (colour blindness), keep text on plain backgrounds, and keep the rules on the card, not in a rulebook.

**Balance**
1. Set up a cost curve first: what one energy buys with no extras, and check every card against it.
2. Every effect needs at least two answers. Powerful cards get a drawback rather than being untouchable.
3. Write specific effects, not broad ones: give them a ceiling so they stay fair when stronger cards arrive.
4. Playtest at different quantities (one copy versus three), test combos, and always ask "was that fun?".
5. Log games and track win rates, so "that card is broken" is settled by data.
Also: rare should mean different, not stronger.

**Set structure**
- Groups (factions) need a colour, a bias and a **hole**: each should be bad at two things. Check with a grid of capabilities by group.
- Keep the neutral pool lean.
- Work out set size from the deck rules: each group needs two to three times the cards a deck uses to feel like a choice.
- Rarity paces complexity: commons are the clean "grammar", rares the strange build-arounds. Strong decks must stay buildable from commons and uncommons.
- Cover the archetypes (aggro, midrange, control, combo) and play every pairing, not just the fun ones.
- Keep the whole set in one sheet, with every balance number in its own column.

## Where The Collector already stands

Much of this is already done, which is worth knowing before we change anything:

- **One sheet with numbers in columns:** `src/content/cards.ts` holds every card as data, with effects as typed operations, and `npm run sim` plays every pairing.
- **One layout:** every card uses `CARD_LAYOUT`. The cost sits top left, which stays visible when six or more cards overlap in the hand.
- **Rarity shapes, not just colours:** circle, diamond and star.
- **Rares are different, not stronger:** the three rares are the three Powers, which are build-arounds.
- **Ceilings:** Ramplate (11) and Echo Pulse (12) already have caps.
- **Archetypes:** Max is aggro, Oliver control, Luna combo, Violet midrange, plus the Poison dev deck.
- **Rarity split:** 12 common (50%), 9 uncommon (37.5%), 3 rare (12.5%), close to ShuffleKit's suggested split.

### Baseline (sim run 2026-12-08, 2,000 games per pairing, seed 1, 72,000 games)

| Deck | Win rate against the others |
| --- | ---: |
| Violet | 65.7% |
| Oliver | 64.3% |
| Fortress (dev) | 63.6% |
| Luna | 51.1% |
| Poison (dev) | 42.8% |
| Max | 39.0% |
| Spellcasting (dev) | 38.5% |
| Starter | 34.9% |

First player wins 57.1%. Average match 8.8 turns. Shield decks still lead, and Oliver beats Luna 82% and Spellcasting 88%. Fortress mirrors run about 19 turns. Poison beats both shield decks (it skips shield), so it is already the one real answer to them.

### First look at the cards against ShuffleKit's rules

**Cost curve (first guess, to be checked by the sim in step 2).** The neutral commons set the baseline: 1 energy ≈ 4 damage (Quick Jab, Heavy Swing) ≈ 4 shield (Guard Up). Against that:

| Card | Cost | Value | Note |
| --- | ---: | --- | --- |
| Stonewall | 1 | 5 shield | Above the curve for a common |
| Ramplate | 1 | up to 11 damage | Far above the curve once shield is built; uncommon |
| Bitter Brew | 1 | 3 poison = 6 damage over 3 turns | Above the curve if the match lasts |
| Field Remedy | 1 | 3 health | Below the curve |
| Reinforce | 1 | 2 or 4 shield | At or below the curve |
| Momentum | 1 | 1 energy | No net energy; only counts as a play |
| Echo Pulse | 2 | up to 12 damage | 6 per energy at its cap, after a long turn |
| Powers | 2 | — | Rarely pay back their cost in short matches (DECISIONS 2026-12-04) |

**Answers (two per effect).** There is no interaction on the opponent's turn, so the "answers" are racing, shield, healing and poison skipping shield. Gaps:
- **Shield** has one answer (poison) and nothing that removes or pierces it.
- **Powers** have no answer at all: nothing removes one.
- **Poison** has one answer (healing, and only Field Remedy heals).
- **Long spell turns** (Echo Pulse, Resonance) have only shield as an answer.

**Broad effects without a ceiling.** Cultivate grows poison by half with no cap, and poison's total damage grows with the square of the stack (6 poison is 21 damage over time, 9 is 45). Catalytic Burst has no cap either. Fine today, but they are the cards most likely to break when new poison cards arrive.

**Group holes (first draft of the grid).**

| | Damage | Defence | Draw | Healing | Burst | Scaling |
| --- | --- | --- | --- | --- | --- | --- |
| Poison | good (slow) | some | can't | can't | Catalytic Burst | good |
| Fortress | **good** (Ramplate) | **good** | can't | can't | Ramplate | Iron Memory |
| Spellcasting | good | **can't** | some | can't | Echo Pulse | Resonance |
| Neutral | baseline | baseline | Deep Breath | Field Remedy | — | — |

Fortress is good at both damage and defence, so it has only one hole (draw). That is the likeliest root of "shield decks too strong". Spellcasting has the clearest hole (defence), which matches it losing to Oliver.

**Readability.**
- Every card spells out "Deal N damage", "Gain N shield", "Apply N poison" or "Draw N cards" (all on three or more cards). The status icons from the duel panels (`statusIcons.ts`) could stand in for them.
- Groups are shown by frame colour only. A small group symbol would help colour-blind players.
- The longest texts (Echo Pulse, Flicker, Iron Memory, Reinforce, Resonance, Cultivate) need their bold and line spacing dropped to fit. The Powers start with "Power.", which the type ribbon already says.
- Rules players must know but that are not on any card: shield ends at your next turn, poison ticks at the end of the poisoned player's turn and drops by one. A hover glossary for keywords would keep these "on the card".
- Card text is written by hand next to the effect data, so the two could drift apart unnoticed.

## The plan

Each step ends with something Tom can look at, and changes nothing about how the game plays until step 6.

### Step 1: The card sheet (a tool, no card changes)
A script, `npm run cards`, prints every card as one table: cost, type, group, rarity, each effect's numbers, value per energy against the baseline, text length, and flags (above or below the curve, no cap on a growing amount, text longer than four lines). It also writes a CSV Tom can open in Excel. A test checks that every number in a card's text matches its effect data.

### Step 2: Per-card numbers from the sim (a tool, no card changes)
A new sim mode, `npm run sim -- --cards`, reports for each card: how often it is played when in hand, win rate in games where it was played against games where it wasn't, and what it delivered per energy (damage, shield, poison ticked). It also runs **quantity tests** (one copy against three in a fixed deck) and **combo tests** (Stonewall + Ramplate, Spark + Momentum + Echo Pulse, Bitter Brew + Cultivate + Catalytic Burst), as ShuffleKit suggests.

### Step 3: Card review document
Using steps 1 and 2, a short review of each card: on, above or below the curve, its answers, whether its text can be shorter, and a recommendation (keep, reword, retune, or needs an answer). Plus the finished group grid and answers table. **Tom decides card by card.**

### Step 4: Readability pass (visual only, no balance change)
Proposed one at a time with before and after screenshots at real size (1280×720, and shrunk to a laptop window):
1. Shorter card texts (for example drop "Power.", "Grow poison by half.") with the same effects.
2. Inline icons for damage, shield, poison, draw and energy in the rules text.
3. A small group symbol beside the frame colour.
4. A hover glossary for shield, poison, Power and energy.

### Step 5: Tom's playtest log
A short `docs/PLAYTESTS.md` template: deck, rival, result, turns, and the two questions ShuffleKit stresses: "Was that fun?" and "Did a card feel unfair or useless?". A handful of Tom's games beside the sim numbers catches what the numbers miss.

### Step 6: Card changes, only with Tom's approval
From the review, a short list of changes, each with its sim result (the rival ladder Max < Oliver < Luna < Violet must hold, the first-player rate must not rise, and the economy sim must still reach the champion in about 7–9 matches). **Note:** ShuffleKit's usual fixes are caps and cost changes, and Tom ruled out nerfs by caps or costs on 2026-12-04 ("kinda boring"). So the plan leans on its other tools:
- **Add answers** rather than weaken cards: for example a card that pierces or breaks shield, something more against poison, and maybe a way to answer Powers. These are new operations, so they need an engine change and Tom's go-ahead (new cards are post-MVP scope).
- **Give holes back**: make Fortress weaker at something other than shield, rather than capping it.
- **Drawbacks** for the strongest cards instead of higher costs.
- **Rewording and buffs** for cards below the curve (Field Remedy, Reinforce, the Powers).

### Later: growing the set
With 15-card decks and three copies, a deck needs at least 5 different cards. ShuffleKit's rule of two to three times that per group suggests 10 to 15 cards per group to make each feel like a choice; today each has 6. This is where the open questions in CLAUDE.md (stalemates, shield too strong) can be answered with new mechanics, as Tom planned. It needs its own approved plan.

## Questions for Tom
1. Start with steps 1 and 2 (the tools), or with the readability pass in step 4?
2. Are reworded card texts fine if the effect stays the same? (Ids stay the same, so saves are safe.)
3. Is adding new "answer" cards in scope now, or only after the review?
