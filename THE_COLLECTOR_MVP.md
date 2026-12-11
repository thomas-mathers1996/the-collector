# The Collector
## MVP game design and development brief

Version 0.1 | Working title | Single player PC/web game

## 1. Vision

The Collector is a cosy 2D pixel art game about becoming a competitive trading card player and building a collection. The entire explorable world is a single bedroom. The player uses their computer to challenge fictional rivals, earns coins, opens booster packs, discovers card combinations and improves their decks.

The visual direction is inspired by classic handheld RPGs: a top down room, four directional movement, crisp pixel art and readable interfaces. Use original characters, card artwork, environments and game rules.

The card game takes inspiration from the build diversity and satisfying synergies of deckbuilding roguelikes, but is a competitive duel against another simulated card player. Both participants draw from real decks and follow the same rules. There is no monster encounter campaign, map traversal or deck reset between matches.

### Design pillars

1. Collecting has a purpose: new cards unlock new strategies.
2. Battles reward clever combinations rather than rarity or raw damage alone.
3. Opponents feel like distinct people with decks and preferences.
4. A single room makes the world manageable and gives the player a cosy sense of ownership.
5. The core loop must be enjoyable before adding more content.

## 2. Core loop

Challenge a rival → play a card duel → earn coins → buy and open a booster → add cards to the collection → edit the deck → challenge stronger rivals.

The player starts with an accessible starter deck and a small collection. The MVP goal is to defeat the champion. The player can continue collecting and replaying opponents after doing so.

## 3. Room hub

A fixed bedroom viewed from above, with original retro pixel art, a controllable character, furniture collision and clear interaction prompts.

| Object | Interaction |
| --- | --- |
| Computer | Choose AI rivals, start matches and buy packs |
| Desk | Open owned booster packs and edit decks |
| Bookshelf or binder | Browse the complete card collection and inspect cards |
| Display cabinet | Select a small number of favourite owned cards to display |
| Bed | Advance the day counter; no complex time simulation required |

Suggested controls: WASD or arrow keys to move, E or Space to interact, Escape to close menus. Pause room movement when a menu is open. Returning from a battle restores the player to the room.

## 4. Card battle

The duel takes place in a dedicated interface showing the player and rival portraits, health, energy, shield, active effects, the player's hand, draw/discard counts, and a readable combat log. The rival has an actual hand and deck, but does not reveal private cards unless an effect explicitly allows it.

### Initial balance targets

| Rule | Value |
| --- | --- |
| Starting health | 40 each |
| Deck size | Exactly 15 cards |
| Energy | Refill to 3 at the start of each own turn |
| Draw | 5 cards at the start of each own turn |
| Victory | Reduce opposing health to zero |
| Card categories | Attack, Skill, Power |
| Match duration | Target 3–8 minutes |

These are initial tuning parameters, not immutable design constraints.

### Proposed first-pass rules

* Alternate turns. Randomly select the starting player. No real-time timer. The player may go first or second; show the turn order before the match starts.
* Second-player compensation (proposed, to test in Phase 1): on their first turn only, the second player draws one extra card and gains 1 extra energy. If simulations still show a large first-player advantage, the backup is raising starting health (for example to 60).
* At the start of a turn, clear that player's remaining temporary shield, refill energy, resolve start-of-turn effects and draw five cards.
* Play any number of affordable cards from the current hand, resolving each effect immediately. Reject illegal actions without changing state.
* Attacks normally reduce opposing shield before health. Skills can generate shield or manipulate cards and resources. Powers create persistent effects for the current match.
* At the end of a turn, discard unplayed cards and resolve end-of-turn effects. Played cards normally enter the discard pile; powers enter an active effect zone instead.
* If a draw is needed from an empty draw pile, shuffle its discard pile into a new draw pile. If both are empty, draw as many as available.
* Poison is a stack applied to a rival: at the end of that rival's turn, damage health directly equal to the current stack, then reduce the stack by one. Define explicit exceptions on cards.
* Cap health at its starting maximum. Shield, poison and temporary energy cannot become negative. Resolve lethal damage immediately and stop further actions.
* Use a seeded random number generator for reproducible tests. Reset all combat state between matches.
* No creatures on a board, lanes, positioning, boss patterns or persistent combat upgrades.

The shield expiration rule is deliberately simple. A defensive card protects against the next opposing turn; specific powers may change retention.

## 5. Card collection and archetypes

Start with 24 unique cards: six neutral, six poison, six fortress and six spellcasting. After the MVP, Grow, Haymaker and Shatter joined the neutral cards (27 in all; energy ramp and an answer to shield, `docs/RAMP_PROPOSAL.md`). All cards may be combined in one deck. No class restrictions.

The following card concepts are a proposed first-pass content list for implementation and playtesting, not final balance. Common (C), uncommon (U), rare (R) refer to collectible rarity rather than guaranteed power.

| Card | Group | Cost | Type | Effect | Rarity |
| --- | --- | ---: | --- | --- | --- |
| Quick Jab | Neutral | 1 | Attack | Deal 4 damage | C |
| Heavy Swing | Neutral | 2 | Attack | Deal 8 damage | C |
| Guard Up | Neutral | 1 | Skill | Gain 4 shield | C |
| Deep Breath | Neutral | 1 | Skill | Draw 2 cards | C |
| Field Remedy | Neutral | 1 | Skill | Restore 3 health | U |
| Counterpoint | Neutral | 1 | Attack | Deal 2 damage; gain 2 shield | U |
| Grow | Neutral | 2 | Skill | Gain 1 max energy from your next turn (up to 5) | C |
| Haymaker | Neutral | 4 | Attack | Deal 18 damage | U |
| Shatter | Neutral | 1 | Attack | Remove the opponent's shield; deal 2 damage | C |
| Venom Needle | Poison | 1 | Attack | Deal 1 damage and apply 2 poison | C |
| Bitter Brew | Poison | 1 | Skill | Apply 3 poison | C |
| Noxious Guard | Poison | 1 | Skill | Gain 3 shield and apply 1 poison | C |
| Cultivate | Poison | 1 | Skill | Increase opposing poison by 50%, rounded down | U |
| Catalytic Burst | Poison | 3 | Attack | Deal damage equal to opposing poison | U |
| Spore Engine | Poison | 2 | Power | Apply 1 poison after each Attack you play | R |
| Stonewall | Fortress | 1 | Skill | Gain 5 shield | C |
| Shield Tap | Fortress | 1 | Attack | Deal 3 damage and gain 1 shield | C |
| Reinforce | Fortress | 1 | Skill | Gain 2 shield, plus 2 if you already have shield | C |
| Ramplate | Fortress | 1 | Attack | Deal damage equal to your current shield, capped at 11 | U |
| Iron Memory | Fortress | 2 | Power | Retain half of your shield at your turn start, rounded down | R |
| Brace | Fortress | 0 | Skill | Gain 1 shield | U |
| Spark | Spellcasting | 0 | Attack | Deal 1 damage | C |
| Arcane Note | Spellcasting | 1 | Skill | Draw 1 card and deal 1 damage | C |
| Flicker | Spellcasting | 1 | Attack | Deal 3 damage; gain 1 energy if this is your third or later card this turn | C |
| Momentum | Spellcasting | 1 | Skill | Gain 1 energy | U |
| Echo Pulse | Spellcasting | 2 | Attack | Deal 2 damage per other card played this turn, capped at 12 | U |
| Resonance | Spellcasting | 2 | Power | After every third card you play each turn, deal 2 damage | R |

Test all effects and interactions before expanding the pool. In particular, energy generation and repeated draw can create infinite loops. The initial suggested protection is a limit of two copies of each power card in a deck, three copies of other cards, and a finite per-turn card play limit (30) as a safety guard. Tune the mechanics to avoid relying on the guard in normal play.

### Example interactions

* Poison: Venom Needle and Bitter Brew build poison for Cultivate and Catalytic Burst.
* Fortress: Stonewall and Reinforce create a shield for Ramplate; Iron Memory supports longer setups.
* Spellcasting: Spark, Momentum and Arcane Note enable a strong Echo Pulse.
* Hybrid: defensive cards buy time for poison to accumulate; cheap spells enable multiple persistent effects.

### Deckbuilder

Show owned quantities, current deck quantities, cost, effects, rarity, deck size and an energy curve. Allow adding/removing owned cards, inspecting them and saving one active deck. Unowned cards are visible in the collection catalogue, but cannot be added. Reject incomplete or illegal decks before a battle starts. Starter deck: three each of Quick Jab, Guard Up and Venom Needle; two each of Heavy Swing, Deep Breath and Counterpoint.

## 6. Fictional rivals

| Rival | Difficulty | Preference |
| --- | --- | --- |
| Max | Beginner | Direct aggression and affordable attacks |
| Oliver | Intermediate | Shields and defensive conversions |
| Luna | Advanced | Energy generation, draw and combos |
| Violet | Champion | Optimised hybrid deck and adaptive play |

Each rival has a distinct original portrait, short introduction, valid fixed 15-card deck and AI scoring profile.

The AI must use the same battle rules and legal actions as the player. It may inspect its own hand and public combat state, but not the player's hidden hand or future draws. It evaluates damage, lethal opportunities, survival, shield, energy, setup effects and synergy. Execute one action at a time, re-evaluating after every action; end the turn when further plays are not useful or possible. Basic heuristics are sufficient for the MVP; no language model or online service is required.

Suggested unlocks: Max available immediately; Oliver after beating Max; Luna after beating Oliver; Violet after beating Luna. Previously unlocked rivals remain replayable.

## 7. Collecting and progression

* Start with the starter deck cards, zero coins and one free booster.
* Suggested initial rewards: 50 coins per victory and 10 per defeat, with a first-win bonus of 25 coins per rival. Adjust based on playtests.
* A booster costs 50 coins and contains five cards: three guaranteed common slots, one uncommon slot and one slot with a chance of rare (suggested 20% rare, otherwise uncommon).
* Booster rewards are random from the original card pool; duplicates are allowed.
* Show pack opening, reveals, rarity and updated ownership.
* Track distinct cards collected out of all cards (24 at the MVP, 27 now), total copies, wins/losses, opponent unlocks and cards selected for display.
* No real currency, purchases, paid packs or external accounts.

Keep the economy generous enough that players can experiment without grinding. Rarity should support collectibility, but strong strategies must remain accessible with commons and uncommons.

## 8. Technical direction

Proposed technology: Phaser, TypeScript and a lightweight browser build tool such as Vite. Start fresh rather than migrating an existing unrelated RPG project. Reuse only independently owned assets or isolated utility code if useful.

Separate deterministic gameplay logic from presentation.

Suggested modules (adapt names to the project):

| System | Responsibility |
| --- | --- |
| Combat engine | Battle state, legal actions, turn transitions, damage and effects |
| Card definitions | Stable IDs, costs, artwork keys, rarity and data-driven effects |
| AI | Legal action selection and rival-specific scoring |
| Collection and decks | Ownership, validation, editing and card catalogue |
| Economy | Rewards, pack purchase and opening |
| Progression | Rival unlocks, stats, favourite displays and day counter |
| Saves | Versioned local save data and default state |
| Room scene | Movement, collisions and furniture interactions |
| Battle scene | Input, animation, portraits and presentation of engine state |
| UI scenes | Shop, binder, deckbuilder, pack reveal and results |

Use a pure TypeScript rules engine that does not depend on Phaser. Make the engine the single source of truth, with typed actions and events consumed by the UI. Define card effects using reusable typed operations, conditions and triggers instead of hardcoding every card inside the battle screen.

Persist collection, currency, owned packs, active deck, rival unlocks, stats, display choices and day counter in local storage. Save after a completed transaction or match; resuming an unfinished battle is not required. Handle missing or invalid saves safely. Use a versioned schema and an explicit reset option with confirmation.

Use original placeholder assets initially. Keep pixel art consistent, with nearest-neighbour scaling and readable text. Do not delay testing for finished artwork.

## 9. Phased implementation

1. **Combat prototype.** Pure rules engine, basic hand and battle screen, two valid test decks, one AI rival and win/loss results. Unit test actions, shield, poison, energy, turn transitions, drawing, shuffling and lethal damage.
2. **Cards and rivals.** Implement the 24 cards, their interactions and four AI scoring profiles. Add deterministic tests for every effect and simulated matches to identify loops and balance problems.
3. **Collection and deckbuilder.** Add owned card quantities, starter deck, catalogue and deck validation.
4. **Economy and packs.** Add rewards, shop, purchase, five-card pack opening, unlocks and progression. Make purchase/reward actions atomic and prevent duplicate claims.
5. **Bedroom.** Add one walkable original pixel-art room, furniture interactions, transitions, favourite displays and a simple day counter.
6. **Saves and polish.** Verify persistence, refine visual readability, add sound and animations, test the complete progression loop and tune the game.

Each phase should be playable or testable independently. Keep scope fixed until the core battle and collecting loop are fun.

## 10. Explicitly out of scope

Online multiplayer, network accounts, live opponents, additional rooms, movement during duels, creature boards, dynamic markets, trading, grading, card variants, expansions, tournaments, online rankings, character relationships, complex daily schedules, room redecorating, other collectible categories and monetisation.

These may be considered later but should not shape the first implementation.

## 10a. Proposed ideas for after the core loop

Ideas from design discussions. They are not part of the current scope and need the user's approval before any build work. Add them only once the core duel and collecting loop are fun.

* **Field rules for rivals (Phase 2 or later).** Each rival, or a match setting, has a rule that affects both sides, such as "no healing" or "poison cards cost 1 less". The rival's deck is built to exploit it, so the player adapts their deck. This rewards collecting widely.
* **Character bonuses for rivals (Phase 2 or later).** Difficulty can come from boosts on the rival rather than their cards: more starting health, an extra card in the opening hand, or a once-per-match ability. Cards themselves keep the same rules for both sides.
* **Optional ante mode (after the MVP).** Before a match the player may put up one of their cards against a card of similar value from the rival's deck. Win and take the rival's card; lose and give up yours. It is always optional; the coin-and-pack loop stays the default. Safety nets to consider: starter cards can't be anted, both antes are shown before the match with a chance to back out, and a lost card joins the rival's deck so it can be won back. Rival decks must stay valid when cards are taken.
* **Rival hands stay hidden.** Telegraphing a rival's next plays was considered and rejected for now; GDD §4 stands, and only card effects may reveal private cards.

## 11. MVP acceptance criteria

* A new player can enter the room and interact with each functional object.
* The player can duel all four fictional rivals as they unlock.
* Both sides play legal decks under identical combat rules; the AI cannot cheat.
* Cards support meaningful combinations across at least three strategies.
* Match results award currency exactly once, which can be spent to purchase and open a pack.
* Owned cards can be inspected and added to a valid deck.
* The player can win, unlock the champion, defeat the champion and continue playing.
* Collection, deck, currency, unlocks and display choices survive a game reload.
* The game does not crash or softlock during normal play, including empty draw piles and defeated players.
* A playtester can spend around 30 minutes playing, opening packs and trying new decks with a reason to continue.

## 12. Instructions for the development assistant

Treat this document as the current design baseline. Values, exact card effects, rewards, deck limits and unlock rules labelled suggested or proposed are working defaults to test, not permanent user requirements.

Begin by reviewing this document and proposing a small Phase 1 implementation plan, including the project structure, rules engine and tests. Do not build every phase at once. Prefer the simplest playable version with placeholders.

Raise major design conflicts before changing the game direction. Make small, testable changes, verify them with automated tests and a running build, and record meaningful design decisions. Keep the MVP scope focused and avoid implementing future features without approval.

The main question to validate first is: is a duel against another card player enjoyable on its own, and does it make the player want to discover new combinations?
