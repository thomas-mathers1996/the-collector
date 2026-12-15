# History of the MVP phases

The full status notes, approved scopes and milestones of Phases 1–6, moved out of `CLAUDE.md` on 2026-12-07 to keep it short (tech health review, step 2). Decisions and their reasons are in `DECISIONS.md`.

## Status at the end of each phase

- **Phase 1: Combat prototype (complete 2026-12-03).** All milestones, 1.1 to 1.6, are done. The game is playable in the browser (`npm run dev`). The second player gets +1 card and +1 energy on their first turn, and the Fortress dev deck no longer stalls. In simulations the first player wins 66% of decided games, which the user accepted.
- **Phase 2: Cards and rivals (complete 2026-12-04).** All milestones, 2.1 to 2.6, are done: all 24 GDD cards are playable, the battle screen shows Powers in play, the AI values Powers and has a search budget, and all four rivals (Max, Oliver, Luna, Violet) can be picked from the menu. The sim reports health checks; the findings and the balance problems left for new mechanics are in `docs/DECISIONS.md`. No cards were nerfed (user's choice).
- **Phase 3: Collection and deckbuilder (complete 2026-12-04).** All milestones, 3.1 to 3.6, are done: the collection model in `src/meta/`, the binder (B from the menu), the deckbuilder (D from the menu), "My deck", dev collection presets and a versioned local save. Decks stay at 15 cards with at most 3 copies. After playtesting, card numbers were scaled down by about 0.7 and Catalytic Burst costs 3 (`docs/DECISIONS.md`). 
- **Phase 4: Economy and packs (complete 2026-12-04).** All milestones, 4.1 to 4.6, are done: profile v2 and a version 2 save, real matches that pay coins once and unlock rivals in ladder order, the shop and booster reveal, the menu's stats, locks and champion banner, dev progress aids, and `npm run sim -- --economy`. The economy numbers stay as planned (user's choice after 4.6): the champion falls after about 7–9 real matches and the full collection takes 40–65. Next step: draft the Phase 5 plan (the room hub, display cabinet and day counter) for the user's approval.
- **Phase 5: Bedroom (complete 2026-12-04).** All milestones, 5.1 to 5.6, are done: the game starts in a walkable bedroom (`src/world/` rules, `RoomScene`), the computer has Rivals and Shop apps, the desk opens boosters and the deckbuilder, the bookshelf the binder, the display cabinet holds 6 favourites, and the bed advances the day (save version 3). The old menu is a dev menu behind the backtick key. A full career from a fresh save through the room beat the champion; the GDD §11 checklist is met except the 30-minute human playtest, which is the user's call. The user closed the phase after 5.6. Next step: Phase 6.
- **Phase 6: Saves and polish (complete 2026-12-05).** The plan was approved on 2026-12-04. Milestone 6.1 is done: settings (`src/meta/settings.ts`, stored apart from the save), a Settings app on the computer with fast animations and a new game behind two confirmations (the old save kept under a backup key), a warning when the browser blocks saving, and a save round-trip fuzz test. Milestone 6.2 is done: a title screen before the room with Continue (day, cards, record), New game behind two confirmations, and a controls card. Milestone 6.3 is done: the Pixel Operator pixel font (CC0, chosen by the user) drawn only at crisp sizes, icons beside every duel status, text fitted on every screen, a contrast pass, and smooth scaling when the window is smaller than 1280×720. Milestone 6.4 is done: 34 sound effects synthesised with the Web Audio API (no files, no dependency) for duels, boosters, coins, the room and the UI, with volume and mute in the Settings app. Milestone 6.5 is done: duel feedback (popping damage numbers, hit flashes, a draining health bar, a shield frame, poison bubbles, heal sparkles, a jolt on heavy hits), portrait expressions, a confetti victory, a rare-card sparkle and touches in the room. Milestone 6.6 is done: going first stays as it is (user's choice after the sim), the economy is unchanged, and a full career from a fresh save through the real screens beat the champion in match 6 and kept everything across a reload. The user's 30-minute playtest was fun, so every GDD §11 criterion is met.

## Phase 1 scope (approved 2026-12-03)

- Pure TypeScript rules engine with typed actions and events, a seeded RNG, and unit tests.
- A 12-card slice: all 6 neutral cards, plus Venom Needle, Bitter Brew and Catalytic Burst (poison), and Stonewall, Reinforce and Ramplate (fortress). Powers and energy-generating cards wait for Phase 2.
- Decks: the GDD starter deck for the player, an aggressive deck for Max, and two dev decks (Poison, Fortress) that can be picked before a match.
- One AI rival (Max) driven by a scoring profile.
- A battle scene with placeholder graphics, a combat log, a win/loss screen and rematch.
- A headless AI-vs-AI simulation script for balance numbers.

**Not in Phase 1:** collection, deckbuilder UI, economy, packs, room, saves, the other rivals, sound.

## Phase 1 milestones

- [x] 1.1 Scaffold (done 2026-12-03): check that Node.js 22 LTS is installed (`node -v`); rename `THE_COLLECTOR_MVP.md.crdownload` to `THE_COLLECTOR_MVP.md` if that hasn't been done; initialise a git repository with a `.gitignore`; with the user, create a private GitHub repository named `the-collector` and push the first commit to it; set up Vite + TypeScript + Phaser 4 + Vitest + ESLint boundary rules; add an empty battle scene and `docs/DECISIONS.md`.
- [x] 1.2 Engine core (done 2026-12-03): state, RNG, setup, turn flow, draw and reshuffle, energy, damage and shield, healing, poison, lethal checks, legal actions, events, player views. Effects so far are fixed-amount operations with implied targets; 1.3 adds computed amounts and conditions.
- [x] 1.3 (done 2026-12-03) Effect interpreter, the 12 cards, decks, deck validation, per-card tests, invariant fuzz test.
- [x] 1.4 (done 2026-12-03) AI for Max, AI fairness test, `npm run sim`.
- [x] 1.5 (done 2026-12-03) Battle scene: hand, play and end turn, status panels, combat log, event-driven animation, paced AI turns, results and rematch. Plus a dev deck menu.
- [x] 1.6 (done 2026-12-03) Playtest and tune: second-player compensation, the turn-order banner, `npm run sim -- --rules`, and a Fortress dev deck that no longer stalls. Findings are in `docs/DECISIONS.md`.

## Phase 2 scope (approved 2026-12-03)

- The 12 remaining GDD §5 cards: Noxious Guard, Cultivate, Spore Engine (poison); Shield Tap, Iron Memory, Brace (fortress); Spark, Arcane Note, Flicker, Momentum, Echo Pulse, Resonance (spellcasting).
- Power cards that stay in play and trigger later.
- Three more rivals (GDD §6): Oliver (shields), Luna (energy and combos) and Violet (champion, hybrid). Each has a fixed 15-card deck, an AI profile, a placeholder portrait and a short introduction.
- A Spellcasting dev deck; the Poison and Fortress dev decks gain their new cards.
- The menu lets the player pick any rival and both decks. Every rival is available; unlocks wait for Phase 4.
- Tests for every effect and combo, and simulations that look for loops and balance problems.

**Not in Phase 2:** collection, deckbuilder, economy, packs, unlocks, the room, saves, sound, and the GDD §10a ideas.

**Defaults agreed with the plan:** Iron Memory keeps half the shield (rounded down) when it would expire, and a second copy does not stack. No hand size limit unless 2.6 shows a need (fallback: 10). The Momentum + Arcane Note loop and long matches are measured in 2.6 before any rule change, and options go to the user. The second-player bonus stays at +1 card and +1 energy and is measured again.

## Phase 2 milestones

- [x] 2.1 (done 2026-12-03) Engine extensions: an energy operation, calculated amounts (multiply, add, round down, cap), Power triggers (after you play a card, optionally only Attacks or every Nth card), the Iron Memory shield rule, trigger events, tests.
- [x] 2.2 (done 2026-12-03) The 12 cards, a test block for each, combo tests and a fuzz test over random legal decks from all 24 cards.
- [x] 2.3 (done 2026-12-03) Battle screen: Powers in play, energy above the base amount, trigger animations and log lines, card text fit.
- [x] 2.4 (done 2026-12-03) AI: weights for energy, Powers and draw; a search budget; fairness and baseline tests still pass.
- [x] 2.5 (done 2026-12-04) Rivals: Oliver, Luna and Violet decks and profiles, a rival picker with introductions and placeholder portraits, and a rival ladder in the sim (`--rivals`).
- [x] 2.6 (done 2026-12-04) Simulate and tune: sim health checks (play-limit hits, largest hand, match length, first-player rate, stalls), stress decks, findings in `docs/DECISIONS.md`. No card changes (user's choice).

## Phase 3 scope (approved 2026-12-04)

- A collection model in `src/meta/` (pure TypeScript, like the engine): owned copies per card and one active deck. The economy and progression will join it later.
- The starting collection is the 15 starter-deck cards (GDD §7), and the starter deck is the active deck.
- Deck checks: the existing deck rules plus "no more copies than you own". An illegal deck is refused before a duel, with the reason shown.
- A binder (catalogue): all 24 cards in a grid with group filters and owned counts; unowned cards greyed out; click a card to see it at full size with its rarity.
- A deckbuilder: owned cards on one side, the deck on the other, click to add or remove; owned and in-deck counts, cost, effect, rarity, deck size, energy curve and problems; save or revert the active deck.
- Dev collection presets (packs arrive in Phase 4): "Starter only", "Every card ×3", "A random 30 cards (seeded)".
- The menu: "My deck" becomes the default player deck (dev decks stay for testing), with buttons for the binder and the deckbuilder. All rivals stay available.

**Not in Phase 3:** coins, rewards, shop, packs, unlocks (Phase 4), the room and display cabinet (Phase 5), sound, more than one deck slot, a reset-save screen (Phase 6), and the GDD §10a ideas.

**Defaults agreed with the plan:** deck size becomes a min–max range in `RULES`, kept at exactly 15 until 3.6 measures larger decks (for example 20) and a 2-copy limit, with the options going to the user (a minimum alone does not lower consistency, because players build at the minimum). A minimal local save (collection and active deck only, versioned, with a safe fallback) moves forward into 3.5; the full save work stays in Phase 6. No stalemate rule yet: rivals always deal damage, so 3.6 measures player-built decks against them first.

## Phase 3 milestones

- [x] 3.1 (done 2026-12-04) Collection model: `src/meta/` with the collection, active deck, starting state, deck edits within owned copies and copy limits, deck stats (size, energy curve, groups), boundary rules and tests, including an edit fuzz test.
- [x] 3.2 (done 2026-12-04) Deck size rule: `validateDeck` takes a min and max size from `RULES`; default exactly 15.
- [x] 3.3 (done 2026-12-04) Binder scene: grid, group filters, owned counts, full-size card view.
- [x] 3.4 (done 2026-12-04) Deckbuilder scene: editing, counts, energy curve, problem messages, save and revert.
- [x] 3.5 (done 2026-12-04) Menu and local save: "My deck", dev collection presets, refusing illegal decks, a versioned local save of the collection and active deck.
- [x] 3.6 (done 2026-12-04) Simulate, playtest and tune: player-built decks (including a turtle) against each rival, deck size and copy-limit options, findings in `docs/DECISIONS.md`.

## Phase 4 scope (approved 2026-12-04)

- Profile v2 in `src/meta`: coins, unopened packs, unlocked rivals, wins and losses per rival, a pack RNG state and the open match. The save moves to version 2; version 1 saves are migrated. A new player starts with the starter deck, 0 coins and one free booster (GDD §7).
- Rewards (GDD §7 suggestions, to tune): 50 coins per win, 10 per loss, a 25-coin first-win bonus per rival. A match is opened when it starts and settled once; settling again pays nothing.
- Shop: a booster costs 50 coins. Pack opening: three common slots, one uncommon, and one slot that is rare 20% of the time, otherwise uncommon; duplicates allowed. The pack RNG lives in the save, so a reload cannot reroll a pack. A reveal scene: face-down cards flipped one at a time, rarity colours, a "NEW" badge, updated owned counts.
- Unlocks: Max from the start; beating a rival unlocks the next (Oliver, Luna, Violet). Beating Violet shows a "Champion defeated" moment and play continues.
- The menu shows coins, packs, distinct cards out of 24, total copies, and wins and losses per rival. Dev aids: +500 coins, +5 packs, unlock all rivals.
- An economy sim (`npm run sim -- --economy`).

**Not in Phase 4:** the room, display cabinet and day counter (Phase 5), the reset-save screen, sound and polish (Phase 6), converting extra copies to coins or crafting, real money, and the GDD §10a ideas. Going first, shield decks and stalemates stay open questions.

**Defaults agreed with the plan:** only real matches pay: My deck against the rival's own deck on a fresh random seed. Dev decks, the same-seed rematch (S) and `?seed=` URLs are practice with no rewards or unlocks, and the results screen says so. Locked rivals cannot be picked, even for practice (the dev "unlock all" covers testing). Extra copies beyond the copy limit stay in the collection. The rival ladder is unchanged: beating Violet should need cards from packs.

## Phase 4 milestones

- [x] 4.1 (done 2026-12-04) Profile v2 and save migration: new fields, version 1 to 2 migration (existing saves keep their cards and get the free booster), repair of bad values, tests.
- [x] 4.2 (done 2026-12-04) Economy rules (`ECONOMY` in `src/meta/economy.ts`, rules in `matches.ts` and `packs.ts`): one `ECONOMY` object, `beginMatch` and `settleMatch` (pays exactly once), `buyPack` and `openPack` (seeded slot odds), unlock rules, tests (double claims, not enough coins, pack odds over many seeds).
- [x] 4.3 (done 2026-12-04) Battle rewards: real matches only; the results screen shows coins, the first-win bonus, unlocks and the champion message; rematch starts a new match; leaving mid-match earns nothing and records no loss.
- [x] 4.4 (done 2026-12-04) Shop and pack-opening scene: buy with a confirm, open, reveal one at a time, open the next, back to the menu.
- [x] 4.5 (done 2026-12-04) Menu and progression: locked rivals, stats panel, champion banner, dev buttons.
- [x] 4.6 (done 2026-12-04) Simulate, playtest and tune: the economy sim, the full loop from a fresh save, findings in `docs/DECISIONS.md`, options to the user.

## Phase 5 scope (approved 2026-12-04)

- One bedroom (GDD §3, STYLE_GUIDE.md §4): top-down three-quarter view, 16-pixel tiles at ×4, about 14×9 tiles; a player character about 16×32 pixels with four facings and a short walk cycle; furniture collision; an interaction prompt ("E: Use the computer"); WASD or arrows to move, E or Space to use, Esc to close; no movement while a screen is open; a status line with coins, boosters and the day.
- Computer: a retro desktop in a monitor frame with a taskbar (day, coins) and two apps: **Rivals** (unlocked rivals with portraits, introductions and records, My deck's problems, Start duel; real matches only) and **Shop** (buy, then open straight away).
- Desk: open unopened boosters (the same reveal) or edit the deck. Bookshelf: the binder. Display cabinet: choose up to 6 owned favourite cards and view them on lit shelves; the cabinet in the room shows them. Bed: sleep, fade, "Day N", the day counter goes up.
- Every screen returns the player to where they stood; a duel returns them next to the computer, and the results panel's "Decks (M)" becomes "Back to room". Short fades between screens.
- Save version 3: favourites and the day. Version 2 saves keep everything. The position in the room is not saved; a reload starts next to the bed.
- The current menu becomes a dev menu behind a key in the room (dev decks, practice, presets, dev progress, `?seed=` URLs).
- A new pure folder `src/world/` for the room's layout, collision and interaction rules, testable without Phaser.

**Not in Phase 5:** the reset-save screen, sound and polish (Phase 6), a title screen, more rooms, redecorating, pets or other characters, time of day, card or economy changes, and the GDD §10a ideas.

**Defaults agreed with the plan:** smooth four-directional movement (no diagonals, not tile steps); 6 display slots; the day counter is for show only; boosters can be opened at the computer right after buying and at the desk; placeholder art drawn in code in the style guide's palette, with hand-drawn sprites later.

## Phase 5 milestones

- [x] 5.1 (done 2026-12-04) Save v3 and room rules: favourites (add, remove, at most 6, owned only), the day counter, save version 3 with the version 2 upgrade and repairs, `src/world/` (layout, collision, facing target, spots), boundary rules and tests (random walks never end inside furniture, every object reachable).
- [x] 5.2 (done 2026-12-04) Room scene: placeholder room and character art, movement and collision, the interaction prompt, the status line, the game starts in the room, the menu moves behind a dev key.
- [x] 5.3 (done 2026-12-04) Computer: desktop and taskbar, the Rivals app, the Shop app, duels return to the room.
- [x] 5.4 (done 2026-12-04) Desk and bookshelf: open boosters or edit the deck at the desk, the binder at the bookshelf, Esc back to where the player stood.
- [x] 5.5 (done 2026-12-04) Display cabinet and bed: the favourites picker and shelf view, favourites on the room's cabinet, sleeping with a fade and "Day N".
- [x] 5.6 (done 2026-12-04) Playtest and tune: the full loop from a fresh save using only the room, the GDD §11 acceptance checklist (including about 30 minutes of play), findings in `docs/DECISIONS.md`.

## Phase 6 scope (approved 2026-12-04)

- GDD §9.6: verify persistence, refine visual readability, add sound and animations, test the complete progression loop and tune the game.
- Save safety: a Settings app on the computer with a reset that needs two confirmations (GDD §8: "an explicit reset option with confirmation"); the old save kept under a backup key; settings (volume, mute, fast animations) stored apart from progress; a warning when the browser blocks saving; a save round-trip fuzz test.
- A title screen with Continue and New game before the room.
- Readability: one open-licence pixel font (candidates go to the user before any download), real-size text checks, every duel status shown with an icon and a number, a contrast pass, smaller windows.
- Sound effects synthesised in code with the Web Audio API (no asset files, no dependency), with volume and mute.
- Animations and feel: duel feedback, room touches, rare sparkle, rival portrait expressions.
- Tuning: the going-first question measured with the sim (the user chooses), the economy re-checked, the full loop from a fresh save, the GDD §11 checklist with the user's 30-minute playtest.

**Not in Phase 6:** GDD §10 and §10a, new cards or mechanics (shield against poison stays open), more rooms or deck slots, final hand-drawn art unless the user provides it.

**Defaults agreed with the plan:** code-drawn placeholder art improved only where it hurts readability; no music, only sound effects; no stalemate rule.

## Phase 6 milestones

- [x] 6.1 (done 2026-12-04) Save safety and settings: the Settings app (fast animations, reset with two confirmations and a backup), the settings store, the blocked-storage warning, the save round-trip fuzz test.
- [x] 6.2 (done 2026-12-04) Title screen: Continue (day, cards, record) and New game (a confirmed reset when a save exists), a controls card.
- [x] 6.3 (done 2026-12-04) Readability: the pixel font, card and log text at real size, icons with numbers, contrast, smaller windows.
- [x] 6.4 (done 2026-12-04) Sound: synthesised effects for duels, boosters, coins, the room and the UI; volume and mute in Settings.
- [x] 6.5 (done 2026-12-05) Animations and feel: damage numbers, hit flashes, poison and shield effects, room touches, rare sparkle, portrait expressions.
- [x] 6.6 (done 2026-12-05) Tune and final playtest: the going-first decision, the economy, the full loop, the GDD §11 checklist with the user's 30-minute playtest; the MVP complete. Findings in `docs/DECISIONS.md`.

## Status notes after the MVP (moved from CLAUDE.md on 2026-12-13)

- **Room art pass (started 2026-12-05, plan in `docs/ROOM_ART_PLAN.md`, approved by the user).** The room is ×3, 16×12 tiles, in the **elevated top view** of Tom's dark-plank target (`art/room/target-dark-plank.png`): an empty shell from Tom's own empty-room image (`npm run art:shell`) with every piece as its own sprite on the 8-pixel placement grid. Most pieces are PixelLab or hand-drawn PNGs (status, prop table and prompts in the plan); the cat is still to come. The player is done (2026-12-11): a PixelLab chibi (messy brown hair, round glasses, mustard sweater), 32×32 cells with the figure about 22×30, a 3×4 walk sheet with a steady head (`src/game/room/player/player-walk.png`, loaded by `playerSprite.ts`); the art sources and layer split are on Tom's PC under `art/player/`. Room-art work is on branch `claude/project-thread-2nzlw5`.
- **Decorating (plan in `docs/ROOM_PLACEMENT_PLAN.md`, approved by Tom 2026-12-05, grid first).** Steps 2 and 3 are done: the furniture catalogue (`src/content/furniture.ts`: kind, footprint in 8-pixel cells, sprite size and offset), the default layout in cells, use spots worked out from footprints, the placement rules with reachability from the door, storage, tests, and a dev grid overlay (G in the room). Prop sizes are locked in `docs/ROOM_ART_PLAN.md` §9a. Steps 1, 4 and 5 are done (2026-12-06): shadows and glows drawn per piece from the layout, the layout saved in the profile (save version 4), and the decorate screen (R in the room). The first version only rearranges today's pieces.
- **Card review and energy ramp (plan in `docs/CARD_REVIEW_PLAN.md`, proposal in `docs/RAMP_PROPOSAL.md`, approved by Tom 2026-12-11).** Three neutral cards: Grow (2, +1 max energy up to 5), Haymaker (4, 18 damage) and Shatter (1, removes the opponent's shield, 2 damage). They come from boosters. Then (approved by Tom 2026-12-11, to keep 24 cards) Antidote (1, remove up to 3 of your poison, restore 2 health) joined and Field Remedy, Brace, Momentum and Reinforce were retired; saves turn their copies into Antidote, Haymaker, Grow and Shatter (`RETIRED_CARDS`). Rival and dev decks that used them got Guard Up or Deep Breath. Card work is on branch `claude/project-thread-ywpofd`.
