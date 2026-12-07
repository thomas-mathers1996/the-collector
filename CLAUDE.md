# CLAUDE.md — The Collector

Core instructions for working on this project. Read this at the start of every session.

## Project

The Collector is a cosy single-player 2D pixel-art game. The whole world is one bedroom. From their computer the player duels fictional rivals in a 1v1 deckbuilding card game, earns coins, opens booster packs and improves a 15-card deck. The MVP is complete when the player can beat the champion and keep playing.

- **Primary design document:** `THE_COLLECTOR_MVP.md` (the GDD). It is the design baseline.
- **Style guide:** `STYLE_GUIDE.md` (with `STYLE_GUIDE_palette.png`) sets the visual direction, palette, pixel scale, character design and UI references. Read it before any art or UI work. The reference images it cites are in `references/`. They are inspiration only, are git-ignored, and must never be used as game assets.
- Anything the GDD marks as *suggested* or *proposed* (numbers, card effects, rewards, deck limits, unlocks) is a working default to tune, not a fixed requirement.
- **The question to answer first:** is a duel against another card player enjoyable on its own, and does it make the player want to discover new combinations?

## Current status

- **Phase 1: Combat prototype (complete 2026-12-03).** All milestones, 1.1 to 1.6, are done. The game is playable in the browser (`npm run dev`). The second player gets +1 card and +1 energy on their first turn, and the Fortress dev deck no longer stalls. In simulations the first player wins 66% of decided games, which the user accepted.
- **Phase 2: Cards and rivals (complete 2026-12-04).** All milestones, 2.1 to 2.6, are done: all 24 GDD cards are playable, the battle screen shows Powers in play, the AI values Powers and has a search budget, and all four rivals (Max, Oliver, Luna, Violet) can be picked from the menu. The sim reports health checks; the findings and the balance problems left for new mechanics are in `docs/DECISIONS.md`. No cards were nerfed (user's choice).
- **Phase 3: Collection and deckbuilder (complete 2026-12-04).** All milestones, 3.1 to 3.6, are done: the collection model in `src/meta/`, the binder (B from the menu), the deckbuilder (D from the menu), "My deck", dev collection presets and a versioned local save. Decks stay at 15 cards with at most 3 copies. After playtesting, card numbers were scaled down by about 0.7 and Catalytic Burst costs 3 (`docs/DECISIONS.md`). 
- **Phase 4: Economy and packs (complete 2026-12-04).** All milestones, 4.1 to 4.6, are done: profile v2 and a version 2 save, real matches that pay coins once and unlock rivals in ladder order, the shop and booster reveal, the menu's stats, locks and champion banner, dev progress aids, and `npm run sim -- --economy`. The economy numbers stay as planned (user's choice after 4.6): the champion falls after about 7–9 real matches and the full collection takes 40–65. Next step: draft the Phase 5 plan (the room hub, display cabinet and day counter) for the user's approval.
- **Phase 5: Bedroom (complete 2026-12-04).** All milestones, 5.1 to 5.6, are done: the game starts in a walkable bedroom (`src/world/` rules, `RoomScene`), the computer has Rivals and Shop apps, the desk opens boosters and the deckbuilder, the bookshelf the binder, the display cabinet holds 6 favourites, and the bed advances the day (save version 3). The old menu is a dev menu behind the backtick key. A full career from a fresh save through the room beat the champion; the GDD §11 checklist is met except the 30-minute human playtest, which is the user's call. The user closed the phase after 5.6. Next step: Phase 6.
- **Phase 6: Saves and polish (complete 2026-12-05).** The plan was approved on 2026-12-04. Milestone 6.1 is done: settings (`src/meta/settings.ts`, stored apart from the save), a Settings app on the computer with fast animations and a new game behind two confirmations (the old save kept under a backup key), a warning when the browser blocks saving, and a save round-trip fuzz test. Milestone 6.2 is done: a title screen before the room with Continue (day, cards, record), New game behind two confirmations, and a controls card. Milestone 6.3 is done: the Pixel Operator pixel font (CC0, chosen by the user) drawn only at crisp sizes, icons beside every duel status, text fitted on every screen, a contrast pass, and smooth scaling when the window is smaller than 1280×720. Milestone 6.4 is done: 34 sound effects synthesised with the Web Audio API (no files, no dependency) for duels, boosters, coins, the room and the UI, with volume and mute in the Settings app. Milestone 6.5 is done: duel feedback (popping damage numbers, hit flashes, a draining health bar, a shield frame, poison bubbles, heal sparkles, a jolt on heavy hits), portrait expressions, a confetti victory, a rare-card sparkle and touches in the room. Milestone 6.6 is done: going first stays as it is (user's choice after the sim), the economy is unchanged, and a full career from a fresh save through the real screens beat the champion in match 6 and kept everything across a reload. The user's 30-minute playtest was fun, so every GDD §11 criterion is met.
- **The MVP is complete (2026-12-05).** The player can beat the champion and keep playing (GDD §11). Anything further (GDD §10a ideas, new cards and mechanics, a stalemate rule, final art) needs a new plan approved by the user.
- **Room art pass (started 2026-12-05, plan in `docs/ROOM_ART_PLAN.md`, approved by the user).** The room is ×3 and 16×12 tiles. Since plan v3 (2026-12-05) the target is Tom's dark-plank image (`art/room/target-dark-plank.png`): the empty shell (floor, wall strip, frame and door) is Tom's own empty-room image turned into pixel art (`npm run art:shell`, 2026-12-06), the window is a movable wall piece, and every prop is its own sprite on an 8-pixel placement grid so the room can be decorated later (the cat will be its own piece). Tom then pivoted the whole plan to the image's **elevated top view** (camera almost straight down, a 32-pixel wall strip, props showing mostly their tops, a new 16×24 player, shadows and glows that move with each piece); see `docs/ROOM_ART_PLAN.md`. The props are blockouts until Tom's PixelLab sprites arrive (prop table with grid footprints and prompts in the plan). The work is on branch `claude/project-thread-2nzlw5`.
- **Decorating (plan in `docs/ROOM_PLACEMENT_PLAN.md`, approved by Tom 2026-12-05, grid first).** Steps 2 and 3 are done: the furniture catalogue (`src/content/furniture.ts`: kind, footprint in 8-pixel cells, sprite size and offset), the default layout in cells, use spots worked out from footprints, the placement rules with reachability from the door, storage, tests, and a dev grid overlay (G in the room). Prop sizes are locked in `docs/ROOM_ART_PLAN.md` §9a. Steps 1, 4 and 5 are done (2026-12-06): shadows and glows drawn per piece from the layout, the layout saved in the profile (save version 4), and the decorate screen (R in the room). The first version only rearranges today's pieces.
- Update this section whenever a milestone or phase is finished.

### Phase 1 scope (approved 2026-12-03)

- Pure TypeScript rules engine with typed actions and events, a seeded RNG, and unit tests.
- A 12-card slice: all 6 neutral cards, plus Venom Needle, Bitter Brew and Catalytic Burst (poison), and Stonewall, Reinforce and Ramplate (fortress). Powers and energy-generating cards wait for Phase 2.
- Decks: the GDD starter deck for the player, an aggressive deck for Max, and two dev decks (Poison, Fortress) that can be picked before a match.
- One AI rival (Max) driven by a scoring profile.
- A battle scene with placeholder graphics, a combat log, a win/loss screen and rematch.
- A headless AI-vs-AI simulation script for balance numbers.

**Not in Phase 1:** collection, deckbuilder UI, economy, packs, room, saves, the other rivals, sound.

### Phase 1 milestones

- [x] 1.1 Scaffold (done 2026-12-03): check that Node.js 22 LTS is installed (`node -v`); rename `THE_COLLECTOR_MVP.md.crdownload` to `THE_COLLECTOR_MVP.md` if that hasn't been done; initialise a git repository with a `.gitignore`; with the user, create a private GitHub repository named `the-collector` and push the first commit to it; set up Vite + TypeScript + Phaser 4 + Vitest + ESLint boundary rules; add an empty battle scene and `docs/DECISIONS.md`.
- [x] 1.2 Engine core (done 2026-12-03): state, RNG, setup, turn flow, draw and reshuffle, energy, damage and shield, healing, poison, lethal checks, legal actions, events, player views. Effects so far are fixed-amount operations with implied targets; 1.3 adds computed amounts and conditions.
- [x] 1.3 (done 2026-12-03) Effect interpreter, the 12 cards, decks, deck validation, per-card tests, invariant fuzz test.
- [x] 1.4 (done 2026-12-03) AI for Max, AI fairness test, `npm run sim`.
- [x] 1.5 (done 2026-12-03) Battle scene: hand, play and end turn, status panels, combat log, event-driven animation, paced AI turns, results and rematch. Plus a dev deck menu.
- [x] 1.6 (done 2026-12-03) Playtest and tune: second-player compensation, the turn-order banner, `npm run sim -- --rules`, and a Fortress dev deck that no longer stalls. Findings are in `docs/DECISIONS.md`.

### Phase 2 scope (approved 2026-12-03)

- The 12 remaining GDD §5 cards: Noxious Guard, Cultivate, Spore Engine (poison); Shield Tap, Iron Memory, Brace (fortress); Spark, Arcane Note, Flicker, Momentum, Echo Pulse, Resonance (spellcasting).
- Power cards that stay in play and trigger later.
- Three more rivals (GDD §6): Oliver (shields), Luna (energy and combos) and Violet (champion, hybrid). Each has a fixed 15-card deck, an AI profile, a placeholder portrait and a short introduction.
- A Spellcasting dev deck; the Poison and Fortress dev decks gain their new cards.
- The menu lets the player pick any rival and both decks. Every rival is available; unlocks wait for Phase 4.
- Tests for every effect and combo, and simulations that look for loops and balance problems.

**Not in Phase 2:** collection, deckbuilder, economy, packs, unlocks, the room, saves, sound, and the GDD §10a ideas.

**Defaults agreed with the plan:** Iron Memory keeps half the shield (rounded down) when it would expire, and a second copy does not stack. No hand size limit unless 2.6 shows a need (fallback: 10). The Momentum + Arcane Note loop and long matches are measured in 2.6 before any rule change, and options go to the user. The second-player bonus stays at +1 card and +1 energy and is measured again.

### Phase 2 milestones

- [x] 2.1 (done 2026-12-03) Engine extensions: an energy operation, calculated amounts (multiply, add, round down, cap), Power triggers (after you play a card, optionally only Attacks or every Nth card), the Iron Memory shield rule, trigger events, tests.
- [x] 2.2 (done 2026-12-03) The 12 cards, a test block for each, combo tests and a fuzz test over random legal decks from all 24 cards.
- [x] 2.3 (done 2026-12-03) Battle screen: Powers in play, energy above the base amount, trigger animations and log lines, card text fit.
- [x] 2.4 (done 2026-12-03) AI: weights for energy, Powers and draw; a search budget; fairness and baseline tests still pass.
- [x] 2.5 (done 2026-12-04) Rivals: Oliver, Luna and Violet decks and profiles, a rival picker with introductions and placeholder portraits, and a rival ladder in the sim (`--rivals`).
- [x] 2.6 (done 2026-12-04) Simulate and tune: sim health checks (play-limit hits, largest hand, match length, first-player rate, stalls), stress decks, findings in `docs/DECISIONS.md`. No card changes (user's choice).

### Phase 3 scope (approved 2026-12-04)

- A collection model in `src/meta/` (pure TypeScript, like the engine): owned copies per card and one active deck. The economy and progression will join it later.
- The starting collection is the 15 starter-deck cards (GDD §7), and the starter deck is the active deck.
- Deck checks: the existing deck rules plus "no more copies than you own". An illegal deck is refused before a duel, with the reason shown.
- A binder (catalogue): all 24 cards in a grid with group filters and owned counts; unowned cards greyed out; click a card to see it at full size with its rarity.
- A deckbuilder: owned cards on one side, the deck on the other, click to add or remove; owned and in-deck counts, cost, effect, rarity, deck size, energy curve and problems; save or revert the active deck.
- Dev collection presets (packs arrive in Phase 4): "Starter only", "Every card ×3", "A random 30 cards (seeded)".
- The menu: "My deck" becomes the default player deck (dev decks stay for testing), with buttons for the binder and the deckbuilder. All rivals stay available.

**Not in Phase 3:** coins, rewards, shop, packs, unlocks (Phase 4), the room and display cabinet (Phase 5), sound, more than one deck slot, a reset-save screen (Phase 6), and the GDD §10a ideas.

**Defaults agreed with the plan:** deck size becomes a min–max range in `RULES`, kept at exactly 15 until 3.6 measures larger decks (for example 20) and a 2-copy limit, with the options going to the user (a minimum alone does not lower consistency, because players build at the minimum). A minimal local save (collection and active deck only, versioned, with a safe fallback) moves forward into 3.5; the full save work stays in Phase 6. No stalemate rule yet: rivals always deal damage, so 3.6 measures player-built decks against them first.

### Phase 3 milestones

- [x] 3.1 (done 2026-12-04) Collection model: `src/meta/` with the collection, active deck, starting state, deck edits within owned copies and copy limits, deck stats (size, energy curve, groups), boundary rules and tests, including an edit fuzz test.
- [x] 3.2 (done 2026-12-04) Deck size rule: `validateDeck` takes a min and max size from `RULES`; default exactly 15.
- [x] 3.3 (done 2026-12-04) Binder scene: grid, group filters, owned counts, full-size card view.
- [x] 3.4 (done 2026-12-04) Deckbuilder scene: editing, counts, energy curve, problem messages, save and revert.
- [x] 3.5 (done 2026-12-04) Menu and local save: "My deck", dev collection presets, refusing illegal decks, a versioned local save of the collection and active deck.
- [x] 3.6 (done 2026-12-04) Simulate, playtest and tune: player-built decks (including a turtle) against each rival, deck size and copy-limit options, findings in `docs/DECISIONS.md`.

### Phase 4 scope (approved 2026-12-04)

- Profile v2 in `src/meta`: coins, unopened packs, unlocked rivals, wins and losses per rival, a pack RNG state and the open match. The save moves to version 2; version 1 saves are migrated. A new player starts with the starter deck, 0 coins and one free booster (GDD §7).
- Rewards (GDD §7 suggestions, to tune): 50 coins per win, 10 per loss, a 25-coin first-win bonus per rival. A match is opened when it starts and settled once; settling again pays nothing.
- Shop: a booster costs 50 coins. Pack opening: three common slots, one uncommon, and one slot that is rare 20% of the time, otherwise uncommon; duplicates allowed. The pack RNG lives in the save, so a reload cannot reroll a pack. A reveal scene: face-down cards flipped one at a time, rarity colours, a "NEW" badge, updated owned counts.
- Unlocks: Max from the start; beating a rival unlocks the next (Oliver, Luna, Violet). Beating Violet shows a "Champion defeated" moment and play continues.
- The menu shows coins, packs, distinct cards out of 24, total copies, and wins and losses per rival. Dev aids: +500 coins, +5 packs, unlock all rivals.
- An economy sim (`npm run sim -- --economy`).

**Not in Phase 4:** the room, display cabinet and day counter (Phase 5), the reset-save screen, sound and polish (Phase 6), converting extra copies to coins or crafting, real money, and the GDD §10a ideas. Going first, shield decks and stalemates stay open questions.

**Defaults agreed with the plan:** only real matches pay: My deck against the rival's own deck on a fresh random seed. Dev decks, the same-seed rematch (S) and `?seed=` URLs are practice with no rewards or unlocks, and the results screen says so. Locked rivals cannot be picked, even for practice (the dev "unlock all" covers testing). Extra copies beyond the copy limit stay in the collection. The rival ladder is unchanged: beating Violet should need cards from packs.

### Phase 4 milestones

- [x] 4.1 (done 2026-12-04) Profile v2 and save migration: new fields, version 1 to 2 migration (existing saves keep their cards and get the free booster), repair of bad values, tests.
- [x] 4.2 (done 2026-12-04) Economy rules (`ECONOMY` in `src/meta/economy.ts`, rules in `matches.ts` and `packs.ts`): one `ECONOMY` object, `beginMatch` and `settleMatch` (pays exactly once), `buyPack` and `openPack` (seeded slot odds), unlock rules, tests (double claims, not enough coins, pack odds over many seeds).
- [x] 4.3 (done 2026-12-04) Battle rewards: real matches only; the results screen shows coins, the first-win bonus, unlocks and the champion message; rematch starts a new match; leaving mid-match earns nothing and records no loss.
- [x] 4.4 (done 2026-12-04) Shop and pack-opening scene: buy with a confirm, open, reveal one at a time, open the next, back to the menu.
- [x] 4.5 (done 2026-12-04) Menu and progression: locked rivals, stats panel, champion banner, dev buttons.
- [x] 4.6 (done 2026-12-04) Simulate, playtest and tune: the economy sim, the full loop from a fresh save, findings in `docs/DECISIONS.md`, options to the user.

### Phase 5 scope (approved 2026-12-04)

- One bedroom (GDD §3, STYLE_GUIDE.md §4): top-down three-quarter view, 16-pixel tiles at ×4, about 14×9 tiles; a player character about 16×32 pixels with four facings and a short walk cycle; furniture collision; an interaction prompt ("E: Use the computer"); WASD or arrows to move, E or Space to use, Esc to close; no movement while a screen is open; a status line with coins, boosters and the day.
- Computer: a retro desktop in a monitor frame with a taskbar (day, coins) and two apps: **Rivals** (unlocked rivals with portraits, introductions and records, My deck's problems, Start duel; real matches only) and **Shop** (buy, then open straight away).
- Desk: open unopened boosters (the same reveal) or edit the deck. Bookshelf: the binder. Display cabinet: choose up to 6 owned favourite cards and view them on lit shelves; the cabinet in the room shows them. Bed: sleep, fade, "Day N", the day counter goes up.
- Every screen returns the player to where they stood; a duel returns them next to the computer, and the results panel's "Decks (M)" becomes "Back to room". Short fades between screens.
- Save version 3: favourites and the day. Version 2 saves keep everything. The position in the room is not saved; a reload starts next to the bed.
- The current menu becomes a dev menu behind a key in the room (dev decks, practice, presets, dev progress, `?seed=` URLs).
- A new pure folder `src/world/` for the room's layout, collision and interaction rules, testable without Phaser.

**Not in Phase 5:** the reset-save screen, sound and polish (Phase 6), a title screen, more rooms, redecorating, pets or other characters, time of day, card or economy changes, and the GDD §10a ideas.

**Defaults agreed with the plan:** smooth four-directional movement (no diagonals, not tile steps); 6 display slots; the day counter is for show only; boosters can be opened at the computer right after buying and at the desk; placeholder art drawn in code in the style guide's palette, with hand-drawn sprites later.

### Phase 5 milestones

- [x] 5.1 (done 2026-12-04) Save v3 and room rules: favourites (add, remove, at most 6, owned only), the day counter, save version 3 with the version 2 upgrade and repairs, `src/world/` (layout, collision, facing target, spots), boundary rules and tests (random walks never end inside furniture, every object reachable).
- [x] 5.2 (done 2026-12-04) Room scene: placeholder room and character art, movement and collision, the interaction prompt, the status line, the game starts in the room, the menu moves behind a dev key.
- [x] 5.3 (done 2026-12-04) Computer: desktop and taskbar, the Rivals app, the Shop app, duels return to the room.
- [x] 5.4 (done 2026-12-04) Desk and bookshelf: open boosters or edit the deck at the desk, the binder at the bookshelf, Esc back to where the player stood.
- [x] 5.5 (done 2026-12-04) Display cabinet and bed: the favourites picker and shelf view, favourites on the room's cabinet, sleeping with a fade and "Day N".
- [x] 5.6 (done 2026-12-04) Playtest and tune: the full loop from a fresh save using only the room, the GDD §11 acceptance checklist (including about 30 minutes of play), findings in `docs/DECISIONS.md`.

### Phase 6 scope (approved 2026-12-04)

- GDD §9.6: verify persistence, refine visual readability, add sound and animations, test the complete progression loop and tune the game.
- Save safety: a Settings app on the computer with a reset that needs two confirmations (GDD §8: "an explicit reset option with confirmation"); the old save kept under a backup key; settings (volume, mute, fast animations) stored apart from progress; a warning when the browser blocks saving; a save round-trip fuzz test.
- A title screen with Continue and New game before the room.
- Readability: one open-licence pixel font (candidates go to the user before any download), real-size text checks, every duel status shown with an icon and a number, a contrast pass, smaller windows.
- Sound effects synthesised in code with the Web Audio API (no asset files, no dependency), with volume and mute.
- Animations and feel: duel feedback, room touches, rare sparkle, rival portrait expressions.
- Tuning: the going-first question measured with the sim (the user chooses), the economy re-checked, the full loop from a fresh save, the GDD §11 checklist with the user's 30-minute playtest.

**Not in Phase 6:** GDD §10 and §10a, new cards or mechanics (shield against poison stays open), more rooms or deck slots, final hand-drawn art unless the user provides it.

**Defaults agreed with the plan:** code-drawn placeholder art improved only where it hurts readability; no music, only sound effects; no stalemate rule.

### Phase 6 milestones

- [x] 6.1 (done 2026-12-04) Save safety and settings: the Settings app (fast animations, reset with two confirmations and a backup), the settings store, the blocked-storage warning, the save round-trip fuzz test.
- [x] 6.2 (done 2026-12-04) Title screen: Continue (day, cards, record) and New game (a confirmed reset when a save exists), a controls card.
- [x] 6.3 (done 2026-12-04) Readability: the pixel font, card and log text at real size, icons with numbers, contrast, smaller windows.
- [x] 6.4 (done 2026-12-04) Sound: synthesised effects for duels, boosters, coins, the room and the UI; volume and mute in Settings.
- [x] 6.5 (done 2026-12-05) Animations and feel: damage numbers, hit flashes, poison and shield effects, room touches, rare sparkle, portrait expressions.
- [x] 6.6 (done 2026-12-05) Tune and final playtest: the going-first decision, the economy, the full loop, the GDD §11 checklist with the user's 30-minute playtest; the MVP complete. Findings in `docs/DECISIONS.md`.

## Working rules

1. Build one phase at a time (GDD §9). Do not build later-phase features without the user's explicit approval.
2. Raise major design conflicts with the user before changing the game's direction. Small tuning changes are fine, but record them.
3. Make small, testable changes. Every milestone ends with something that can be run or tested.
4. Before calling a task done, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` must all pass. If they could not be run, say so plainly.
5. Record meaningful design and architecture decisions in `docs/DECISIONS.md`, each with a date, the decision and the reason. Copy the important ones into "Key decisions" below.
6. Placeholder graphics are fine. Never hold up testing for art.
7. Respect the out-of-scope list in GDD §10.
8. The user develops on Windows, so npm scripts must work on every platform: no bash-only syntax.

## Version control

- The project is a git repository, created in milestone 1.1. Work happens on `claude/...` branches (one per piece of work), and `main` is the last verified state.
- Push every verified commit to its branch straight away, so no work exists only on one machine. Merge a branch into `main` at each milestone (a fast-forward where possible), not only at the end of the work. If a push is blocked, say so and give the user the command to run.
- Commit after every finished, verified step (typecheck, lint, tests and build all pass). Never leave `main` broken.
- Keep commits small and focused. The message says what changed and why, for example `engine: poison ticks at end of the poisoned player's turn`.
- `.gitignore` covers `node_modules/`, `dist/`, `coverage/`, `.env*`, and editor and OS files. Commit `package-lock.json`.
- `.gitattributes` contains `* text=auto eol=lf` so Windows line endings don't clutter diffs.
- Never commit secrets.
- The remote `origin` is the private GitHub repository https://github.com/thomas-mathers1996/the-collector, set up in milestone 1.1. It is the backup, so it must stay current (see above).
- Keep the repository private. Ask the user before changing its visibility, adding another remote, force-pushing or rewriting history.
- The user signs in to GitHub themselves. Never handle their passwords or tokens.

## Tech stack

- Phaser 4 (latest 4.x), TypeScript in strict mode, Vite, Vitest, ESLint.
- npm, with Node.js 22 or 24 LTS (`package.json` requires 22.13+; the user's machine runs 24.13).
- TypeScript is pinned to 6.0.x because `typescript-eslint` does not yet support TypeScript 7.
- No backend, no network calls and no language models at runtime.

## Architecture

The rules engine is the single source of truth. The presentation layer only displays engine state and sends actions to it.

```
src/
  engine/    Pure TypeScript rules engine. No Phaser, DOM, timers, Math.random or Date.
  content/   Data: card definitions, decks, rivals and AI profiles.
  ai/        Pure TypeScript opponent AI. Reads a PlayerView and returns an Action.
  meta/      Pure TypeScript for everything outside a duel: collection and active deck (later economy and progression).
  world/     Pure TypeScript for the bedroom: layout, collision and which furniture the player can use.
  game/      Phaser layer: scenes, UI widgets, BattleController, the room's and computer's art and apps.
  main.ts    Phaser bootstrap.
tests/       Vitest tests that mirror src/ (engine, content, ai, meta), plus architecture/ for the boundary rules.
scripts/     Headless tools such as the AI-vs-AI simulation.
docs/        DECISIONS.md and other design notes.
```

Dependency rules, enforced by ESLint (`no-restricted-imports` in `eslint.config.js`, tested in `tests/architecture/boundaries.test.ts`):

- `engine` imports nothing from the other folders.
- `content` may import `engine` types. `ai` may import `engine` and `content`. `meta` may import `engine` and `content`; `engine`, `content` and `ai` may not import `meta`. `world` may import `engine`, `content` and `meta`; only `game` may import `world`.
- Only `game` and `main.ts` may import Phaser.
- `engine`, `content`, `ai`, `meta` and `world` may not use `Math.random`, `Date`, timers, `window` or `document`. `tsconfig.pure.json` also type-checks them with no DOM or Node types.

### Engine contract

- `BattleState` is plain JSON-serialisable data, including the RNG state. It holds no classes, functions or Phaser objects.
- `createBattle(config)` returns `{ state, events }`.
- `applyAction(state, action)` returns either `{ ok: true, state, events }` or `{ ok: false, error }`. It never mutates its input. An illegal action returns an error and changes nothing.
- `getLegalActions(state, playerId)` returns an `Action[]`.
- `getView(state, viewerId)` returns a redacted `PlayerView`: the opponent's hand, both draw-pile orders, the RNG and the seed are hidden. **The UI and the AI read views, never the raw state.**
- `getEventsView(events, viewerId)` redacts events the same way (the opponent's draws don't say which card). The UI and the AI read these, never raw events.
- The state embeds the definitions of every card in the match, so `applyAction` needs nothing else and a state is a complete replay starting point.
- Each action copies the state once (`startDraft` in `src/engine/draft.ts`) and the engine's internal operations change only that copy. Card instances, definitions and rules are shared and never changed. Tests deep-freeze inputs to prove nothing else is touched.
- Code outside `src/engine` imports the engine through `src/engine/index.ts`.
- Actions, events and effect operations are discriminated unions. Every `switch` over them must be exhaustive and end with `assertNever`.
- The combat log and all animations come from engine events. The UI never works out game results itself.
- All tuning constants (starting health, deck size, energy, cards drawn, the second player's first-turn bonus, per-turn play limit, copy limits) live in one `RULES` object.
- All randomness uses the seeded RNG stored in the state, so a match can be replayed from its seed, decks and action list.

### Card effects

- Cards are data in `src/content/cards.ts`. Each has a stable string id (such as `quick_jab`, never renamed once saves exist), a name, cost, type (Attack, Skill or Power), group, rarity, art key and a list of effect operations.
- Effects are built from reusable typed operations (damage, shield, poison, draw, energy, heal and so on), amounts (a fixed number, or a value read from the state with an optional cap) and conditions. Powers register triggers, such as "after you play an attack" or "at turn start".
- Operations: `damage` and `poison` (hit the opponent), `shield`, `heal`, `draw` and `energy` (affect the owner), and `conditional` (`if` / `then` / optional `else`). An amount is a number or `{ stat, of: 'self' | 'opponent', plus?, times?, cap? }`, worked out as (stat + plus) × times, rounded down, then capped, never below 0. A condition is `{ stat, of, atLeast }`. Energy from a card lasts only for the current turn. Each is read when its own operation resolves, so the order of operations on a card matters (Reinforce checks its bonus first).
- Powers go to the powers zone. A Power card can have `triggers` (so far only `card_played`, optionally limited by `cardType` or `everyNth`) and `passives` (so far only `keep_shield`, Iron Memory). Triggers fire after the played card has resolved, in the order the powers entered play, and never for the play that put the power into play. Their effects do not count as playing a card. Copies of a passive do not stack. Every firing emits `power_triggered` before its effects.
- `tests/content/cards.test.ts` has one test block per card and fails if a card in `CARDS` has none. Deck legality is `validateDeck` in the engine; `createBattle` does not check it, so callers must.
- A new card that uses existing operations must not need any engine or UI change. A new operation type needs an engine change and its own tests.
- Each card in a match gets a unique instance id so the UI can track it.

### AI

- The AI uses the same `getLegalActions` and `applyAction` as the player, and never reads the full `BattleState`.
- To look ahead, it builds a *determinised* copy of its `PlayerView`: its own draw pile is shuffled with the AI's own RNG. It never advances the game RNG.
- It searches the possible play orders for the rest of its turn, carries out only the best first action, then plans again. It ends its turn when no play scores better than ending.
- A rival's personality is a data profile (scoring weights, search depth, randomness), not separate code.
- Profiles (`AiProfile`, `AiWeights`) and rivals live in `src/content/rivals.ts`; the search is `chooseAction` in `src/ai/search.ts`. It scores the position just after its own turn would end: health on both sides, shield up to a cap, remaining poison damage, and a survival penalty at low health. Its own Powers in play are worth `power` each (or a per-card value), scaled by how much of the match is left (the lower of the two health fractions); a second copy of a passive-only Power is worth nothing. Energy and cards drawn have no weight of their own: the search sees what they let it play, and anything unused is lost at turn end. Each sample may search at most `maxNodes` positions, split evenly between the first actions. A win scores `WIN_SCORE` minus the actions it takes, so the AI takes the quickest win. Ties go to ending the turn.
- `playMatch(config, agents, aiSeed)` in `src/ai/match.ts` runs a headless match and returns the action list for replays. `randomAgent` is a baseline that Max must clearly beat (tested).

### Collection and decks (`src/meta`)

- `Profile` is the player's progress outside a duel, as plain JSON: `collection` (owned copies per card id, keys sorted, counts above 0), `activeDeck` (a list of card ids), `coins`, `unopenedPacks`, `unlockedRivals` (rival ids in ladder order, always including the first), `rivalRecords` (wins and losses per rival, real matches only), `packRng` (the booster RNG, saved so a reload cannot reroll a pack), `nextMatchId` and `openMatch` (an unsettled real match; never saved). Functions return new data and never change their input. Economy numbers live in one `ECONOMY` object (`src/meta/economy.ts`).
- `startingProfile(packSeed)` gives the starter deck's cards with that deck active, 0 coins, one free booster and the first rival unlocked (GDD §7). `grantCards` adds copies (for packs and dev presets). `isRivalUnlocked` and `rivalRecord` answer progression questions; `rivalLadder` (each rival's lock, record and the rival that unlocks it), `isChampionDefeated` and `profileStats` (`src/meta/progress.ts`) summarise them for the menu.
- Deck edits (`addToDeck`, `removeFromDeck`) never break a copy limit, use more copies than are owned or go past the deck size; `addRefusal` says why a card can't be added. `validatePlayerDeck` is the engine's `validateDeck` plus `not_enough_owned`. A deck may be saved unfinished (`saveActiveDeck` allows only a wrong size); `activeDeckProblems` is what refuses it before a duel.
- `deckStats` gives the size, energy curve (cards per cost), average cost, groups and types for the deckbuilder.
- Matches (`src/meta/matches.ts`, GDD §6–7): `beginMatch(profile, rivalId)` opens a real match against an unlocked rival and returns its id (a match still open is abandoned). `settleMatch(profile, matchId, outcome)` pays only if that id is the open match, so a result is paid exactly once: a win pays `winReward`, plus `firstWinBonus` the first time that rival is beaten, and unlocks the next rival; a loss pays `lossReward`; a draw pays like a loss and records nothing. The `MatchReward` it returns says what was paid, what was unlocked and whether the champion was beaten for the first time. `unlockAllRivals` is a dev aid.
- Boosters (`src/meta/packs.ts`, GDD §7): `buyPack` turns `packPrice` coins into an unopened booster; `openPack` draws `commonSlots` commons, one uncommon and one rare-or-uncommon slot (`rareChance`) from the profile's `packRng`, every card of a rarity equally likely, and marks the first copy of a card not owned before as `isNew`. Each returns the whole new profile or a refusal that changes nothing. `grantCoins` and `grantPacks` are dev aids.
- `loadProfile(text, catalog, newSeed)` and `serializeProfile` (`src/meta/save.ts`) turn a profile into a versioned save (`{ version: 3, profile }`) and back. Every field is repaired on its own (bad values fall back to a new player's, with a note). A version 1 (Phase 3) save keeps its cards and deck and gets a new player's coins, free booster and unlocks; a version 2 (Phase 4) save keeps everything and gets an empty cabinet on day 1 (both status `upgraded`, with `upgradedFrom`). `presetProfile(preset, seed, catalog, base)` (`src/meta/presets.ts`) replaces only the collection of `base` with a dev collection (starter cards plus the preset's) and makes the starter deck active; coins, boosters, unlocks and records stay.
- Display and day (`src/meta/display.ts`, GDD §3): `favorites` are owned cards on the cabinet's shelves, in order, each once, at most `DISPLAY_SLOTS` (6). `addFavorite` refuses unknown, unowned, repeated cards and a full cabinet; `removeFavorite` closes the gap; `keepOwnedFavorites` drops cards no longer owned (presets use it). `day` starts at 1 and `sleep` adds one; nothing depends on it yet.
- Room layout (save version 4): `Profile.room` is a `RoomLayout`; `withRoom` replaces it. `loadProfile` checks only its shape (known pieces, whole-number cells, unique uids below `nextUid`, every piece with a job placed once) and resets it to `DEFAULT_LAYOUT` with a note otherwise; versions 1–3 get the default room. The placement rules are checked in the game layer (`checkRoom` in `profileStore.ts`, with `layoutProblems`), because `meta` may not import `world`.
- Settings (`src/meta/settings.ts`, Phase 6): `Settings` holds `volume` (0–1 in tenths), `muted` and `fastAnimations`. `loadSettings` repairs each field on its own and gives `DEFAULT_SETTINGS` for missing or unreadable text; `serializeSettings` writes `{ version: 1, settings }`; `withVolume` clamps and rounds. Settings are not part of the profile, so a reset keeps them.
- `tests/meta/saveFuzz.test.ts` plays 40 random careers (coins, boosters, cards, deck edits, matches settled or left open, favourites, sleep, unlocks) and checks that every profile along the way loads back unchanged, without notes, apart from the open match.
- Code outside `src/meta` imports it through `src/meta/index.ts`.

### The bedroom (`src/world`)

- Pure layout data and rules, in room pixels (16-pixel tiles, 16×12 tiles with the back wall in the top two rows, origin at the room's top-left; the game layer scales by a whole number, ×3 since 2026-12-05). Pieces sit on the 8-pixel `GRID` (`CELLS`: 32 columns, 4 wall rows, 20 floor rows). What a piece is lives in `src/content/furniture.ts` (`FURNITURE_DEFS`: id, name, `kind` (`free`, `backWall`, `corner` with a `side`, `flat`, `wallHung`), `footprint` in cells, `sprite` size and offset from the footprint, `use` with a prompt and the sides it can be used from, `storable`, `fixed`); a sprite may rise above its footprint but overhang it sideways or below by at most `MAX_SPRITE_OVERHANG` (4). Where pieces stand is a `RoomLayout` (`placed`: uid, def, cell x and y; `stored`; `nextUid`), defined with `DEFAULT_LAYOUT` in `src/content/roomLayout.ts` (re-exported by `src/world/layout.ts`) and saved in the profile (`Profile.room`). `resolveLayout` turns a layout into a `ResolvedRoom`: `pieces` (`Furniture`: uid, id, kind, `placement` `floor`/`flat`/`wall`, sprite, footprint, `collision` for standing pieces, `use` with its spot), `solid` (walls plus collision), `reachable` (a flood fill in 4-pixel `LATTICE` steps from `DOOR_SPOT`) and `unreachable`. A usable piece's spot is the first of its sides (`useSpot`: the middle of that edge, 4 pixels away, facing it) that is free and reachable. `DEFAULT_ROOM`, `FURNITURE`, `furniture(id, room?)`, `spotFor(id, room?)` and `START_SPOT` (the bed's spot facing down) use the default room. The layout follows the dark-plank target (`docs/ROOM_ART_PLAN.md` §9a): the bed in the left corner with the nightstand, the computer desk, the binder shelf (`bookshelf`) and the box shelf (`cabinet`, the favourites) along the back wall, the rug in the middle, the card table (`desk`) at the right, the doormat fixed in `DOOR_ZONE`.
- Placement rules (`src/world/placement.ts`, docs/ROOM_PLACEMENT_PLAN.md §4–5): `pieceRefusal` (on the grid; wall pieces on row 0 inside the strip; floor pieces on the floor; back-wall and corner pieces on the wall line, corners against their side wall; standing pieces out of `DOOR_ZONE`; no overlap with a piece of the same placement, so standing pieces may stand on rugs), `pathRefusal` (the door spot free and every usable piece reachable), `layoutProblems` (all of that plus each usable piece placed once), and `movePiece`, `storePiece`, `placeFromStorage`, which return the new layout or a `PlaceRefusal` (`refusalText` gives the player's wording). The room and the title preview draw the saved layout (`currentRoom()` in `roomState.ts`, memoised on the profile's room), and the decorate screen edits it.
- The player is a position at their feet with a 14×8 hitbox (reach 8), so the head may overlap furniture against the wall. `move(feet, facing, distance, solid)` moves along one axis and stops flush against walls and furniture; starting free always ends free. `facingTarget(feet, facing, pieces)` is the usable piece whose footprint (plus a 2-pixel margin) contains the point `REACH` pixels in front of the feet.
- Tests: every usable piece's spot is free and faces it, random walks never end inside anything, every spot is reachable on foot from the start, the default layout follows every placement rule, each refusal, and a fuzz test of random moves that checks every rule and use spot after each accepted move (`tests/world/placement.test.ts`).
- Code outside `src/world` imports it through `src/world/index.ts`.

### Presentation (Phaser)

- Real and practice matches (`src/game/battle/matchSetup.ts`): every `MatchSetup` has a `mode`, and `fromRoom` when the computer started it (leaving goes back to the room next to the computer, and the results panel says "Back to room (M)"; otherwise to the dev menu). `matchMode` makes it real only for My deck against the rival's own deck, on a fresh random seed, against an unlocked rival; otherwise it is practice with a reason (`PRACTICE_REASON_TEXT`). `newMatch` starts a duel on a fresh seed; a `?seed=` URL and the same-seed rematch (S) are always practice, and a fresh rematch (R) works the mode out again. `BattleScene` calls `beginMatch` in `create()` for a real match and `settleMatch` once when `battle_ended` arrives; leaving early (Esc or a reload) abandons the match. The battle's info line says which kind it is, and the results panel lists the coins (with the first-win bonus), the running total, an unlocked rival, the champion moment (title "Champion!") and a hint when a booster is affordable, or why a practice match paid nothing.
- `BattleController` holds the current engine state. It sends player and AI actions to the engine and plays the resulting events one at a time. Input is locked while animations run, and AI actions are spaced out with short delays.
- The logical resolution is 1280×720, with `Scale.FIT` and `pixelArt: true`. Pixel art is drawn at whole-number scales. `sharpScaling` (`src/game/canvasSmoothing.ts`) picks how the browser scales the canvas, checked after every render: smooth while it is shown smaller than 1280×720 (nearest-neighbour shrinking drops the font's one-pixel strokes), `pixelated` at a whole-number scale, and at any other scale "sharp bilinear": each frame is copied onto a second canvas (fixed, `pointer-events: none`) enlarged by the next whole number with nearest neighbour, which the browser shrinks smoothly to the window, while the game's own canvas stays underneath at opacity 0 to take the input.
- Placeholder textures are generated at boot. Real art will replace them later, looked up by art key. Each card's art is a 12×12 pixel icon drawn at ×4 on its group colour with a soft halo (`CARD_ICONS` in `src/game/ui/cardArt.ts`, by art key); a card without an icon gets the old hash pattern, so a new card still needs no UI change. The bedroom (`src/game/room/roomArt.ts`, plan v3 in `docs/ROOM_ART_PLAN.md`) is an empty shell: Tom's empty-room image as clean pixel art (`src/game/room/shell/room-shell.png`, 268×211 with its frame, `SHELL_INSET` pixels outside the room on each side; made by `npm run art:shell`, which rebuilds the planks row by row from the image), loaded in BootScene's `preload` (`TEXTURE_KEYS.roomShell`) and drawn by `drawRoomFrame` (shared by the room and the title preview). The room texture on top of it (`roomBase`, transparent) adds string lights and light worked out per pixel by `LightMap`, drawn as a few alpha levels with 4×4 ordered dithering: fading drop shadows below and right of each footprint, lantern pools, the string lights, an amber glow under the shelves, the monitor and the window. The window is a wall piece (`window`) drawn in code after Tom's window image; its glass `ROOM_WINDOW` is where the dust drifts. The shadows and glows are baked in at today's positions (to move with each piece once decorating exists). The rug, doormat and window are finished code art; the other pieces are **blockouts** (flat top, darker front, ink outline) waiting for PixelLab sprites: a PNG named after a furniture id in `src/game/room/sprites/` is loaded in BootScene's `preload` under the same texture key and replaces the blockout (`src/game/room/roomSprites.ts`, which warns if its size differs from the sprite rectangle). `COMPUTER_CURSOR`, `TABLE_BOOSTERS` and `CABINET_CARDS` say where on those sprites the cursor blinks, the boosters twinkle and the favourites sit.
- Decorating (`src/game/scenes/DecorateScene.ts`, R in the room): a working copy of the layout drawn by `RoomView` (`src/game/room/RoomView.ts`, which draws pieces, their depths by footprint bottom and the cabinet's favourites, shared with the room and title), a faint grid, the held piece as a ghost with its footprint green or red and the refusal text, use-spot markers, a storage list and help panel. Click picks up and puts down, right click or Esc cancels, X or Delete stores, S saves (`withRoom`), "Default room" needs two clicks, Esc leaves (twice with unsaved changes). Shadows and glows come from `roomLightTexture(scene, room, hidden)` per arrangement (`PIECE_LIGHTS` per furniture id), cached for the last few arrangements. In development `window.decorate.scene.layout()` gives the working layout.
- Debug aids: the match seed is shown on screen; `?seed=123&rival=oliver&deck=starter&vs=oliver` in the URL starts that exact match as practice (`deck=my_deck` uses the saved deck; rival ids are in `src/content/rivals.ts`, deck ids in `src/content/decks.ts`; `vs` defaults to the rival's own deck); C copies the replay (seed, AI seed, deck ids, the player's cards and every action) to the clipboard; F toggles fast animations; Esc returns to the deck menu. In development, `window.battle` exposes the controller and scene, and `window.profile` the player's profile (`profile.get()`, `profile.preset('all')`, `profile.reset()` for a brand-new player, `profile.undoReset()` to put back the save from before the last reset), `window.room.scene.position()` the player's feet and facing in the room (and G in the room toggles the placement grid overlay, `src/game/room/gridOverlay.ts`), and `window.computer.scene.openApp()` the computer's open window, and `window.title.scene` the title screen.
- Settings live in `src/game/settingsStore.ts` (`getSettings`, `setSettings`, local storage key `the-collector.settings`). Duels start at the saved speed, and F in a duel changes the setting too. `resetProfile()` in the profile store copies the save to `the-collector.save.before-reset`, then starts a new profile (and `lastLoad` reports it as new); `saveBlocked()` is true when a storage probe at start-up or any later save failed. The room's first-visit message warns about it first, and the Settings app says so.
- Sound effects are synthesised by `SoundPlayer` (`src/game/audio/sound.ts`, Web Audio, no files): `playSfx(name)` plays one of the `Sfx` recipes (tones and filtered noise). The audio context starts on the first real click or key press (browsers block it before); sounds before that are skipped, and each effect plays at most once every 35 ms. The output is master gain (volume squared, 0 when muted) → compressor → speakers; call `sound.applySettings()` after a settings change. Phaser's own audio is off (`audio: { noAudio: true }`). Duel sounds are played from the battle scene's event handlers, so they follow engine events. The Settings app has -/+ volume buttons (10% steps), a mute button and keys (Left/Right or -/+, M). In development `window.sound.recent` lists the last 60 effects asked for, even before audio starts.
- Effects (`src/game/ui/fx.ts`, milestone 6.5) are plain rectangles and one white star texture (`TEXTURE_KEYS.sparkle`, tinted), with no particle system: `burst` (pixels flying out), `rise` (bubbles or sparkles rising), `sparkle`, `sparkleRing`, `twinkle` (stars on a rectangle's edge until its timer is removed or its parent destroyed) and `confetti`. Each takes an optional `parent` container and a `speed` multiplier. Phaser tweens time themselves with `Date.now()`, so a test that steps frames by hand must also drive a fake clock.
- Duel reactions live on `PlayerPanel`, which BattleScene calls from its event handlers: `hit(big)`, `blocked`, `shieldUp`, `shieldBroken`, `poisonedBy`, `poisonTick`, `healed`, `energized`, and `float(text, color, offset, size)` with status, damage and big sizes. The health bar drops at once and leaves a pale strip that drains; healing fills it smoothly. A pulsing frame shows while shielded, and bubbles rise while poisoned. Durations follow the duel's speed (fast animations). A heavy hit (8 or more) jolts the camera and pleases the attacker.
- Portraits come in four moods (`PortraitMood`: neutral, happy, hurt, worried), drawn at boot; `TEXTURE_KEYS.portrait(who, mood)` keeps the old key for neutral. In a duel a panel shows `react(mood, ms)` for a moment, looks worried at 25% health or less, and `lockMood` keeps the result on both faces. A win pops its title under confetti and stars (more for the champion); a loss drops in.
- The booster reveal bursts gold around a new card; a rare pops, bursts, rings with stars and keeps twinkling while shown. The room (`src/game/room/roomTouches.ts`) has a bobbing arrow over the piece the player faces, a blinking cursor on the computer, gold twinkles over the desk's boosters while some wait, dust drifting in the window light and puffs at each footstep, all moving in whole room pixels.
- The player's `Profile` lives in `src/game/profileStore.ts` (`getProfile`, `setProfile`, `applyPreset`). Scenes replace it with new values from `src/meta`, never change it in place. Every `setProfile` saves it to local storage (`the-collector.save`). At start-up `loadProfile` (in `src/meta/save.ts`) reads it, with a random seed for any new booster RNG: a missing save gives a starting profile, bad parts are dropped or reset (`repaired`), an older version is upgraded and written back at once (`upgraded`), and an unreadable save starts fresh after its text is copied to `the-collector.save.unreadable`. The menu tells the player when any of these happens. Storage errors (blocked storage) never stop play.
- Card labels (type, group, rarity names and rarity colours) are in `src/game/ui/labels.ts`.
- Every `scene.start` of the room passes data (`{}` at least): Phaser keeps the previous start's data when none is given, so a bare start would put the player back where a duel left them (the computer).
- Scenes: `BootScene` (placeholder textures, including the room's from `src/game/room/roomArt.ts`) → `TitleScene` → `RoomScene` (or straight to `BattleScene` for a `?seed=` URL). `TitleScene` shows the title, the bedroom in miniature with the player beside the bed, and a menu (Up/Down or the mouse, Enter or Space): "Continue" with the day, cards and record beside it, "New game" (two more presses, "Yes, delete my progress" then "Start over now", each with a warning; Esc or moving away cancels; it calls `resetProfile` and `resetRoomState`) and "Controls", which shows a card of every key over the room picture. A brand-new player (`lastLoad().status === 'new'`) sees only "Start" and "Controls". Both go to the room beside the bed. `RoomScene` draws the room at ×3 from `src/world` (furniture sorted by where it meets the floor), moves the player with WASD or the arrows (held keys by `event.code`, the newest wins, cleared when the window loses focus), shows the facing piece's prompt and short messages in a box at the bottom, a status line (day, coins, boosters, cards) at the top, and opens other screens with a short fade. `src/game/room/roomState.ts` remembers where the player stood for this session (not saved), so every screen hands them back to the same spot. Screens opened from the room get `fromRoom: true` and their Esc returns there; the backtick key opens `MenuScene`, the dev menu, whose Esc returns to the room. `ComputerScene` (the computer) draws a monitor bezel around a desktop with icons, a taskbar (Back to room, a button per app, and the day, coins and boosters) and one app window at a time with a title bar and close button; 1 and 2 or the icons open Rivals and Shop (switching restarts the scene quietly), and Esc closes the window, then leaves for the room. The apps are in `src/game/computer/`: `RivalsApp` lists the ladder (portraits, records, locked rivals greyed with who unlocks them, and "You beat the champion!" once Violet is beaten), opens on an unlocked rival not played yet, else the last pick, else the newest unlocked, shows the picked rival's introduction, rewards and deck description and whether My deck is ready, and starts a real match (My deck against the rival's own deck, fresh seed); the pick is remembered for the session (`roomState`). `SettingsApp` (key 3) has the fast-animations switch, a summary of the save and "Start a new game…", which needs two more clicks ("Yes, delete my progress", "Reset now"; Esc cancels); the reset then sends the player to the room beside the bed with the room state cleared (`resetRoomState`). `ShopApp` buys a booster on a second click and opens it at once (saved before the reveal); boosters already owned are opened at the desk. `DeskScene` (the desk) shows the booster pile with an "Open booster (O)" button and the same reveal, and a deck box with My deck's readiness and "Edit my deck (D)" (the deckbuilder, whose Esc returns to the room); Esc returns to the room. The booster reveal is the shared `PackReveal` widget (`src/game/ui/PackReveal.ts`), used by `ShopScene`, `ShopApp` and `DeskScene`. The first time the room opens in a session it says, in the prompt box, what happened to the save (upgraded, repaired, unreadable; the dev menu still says it too) or how many boosters wait on the desk (`firstVisit` in `roomState`), and the desk's prompt adds the number of boosters to open. `CabinetScene` (the display cabinet) shows the favourites as full cards on two lit glass shelves of three, with every owned card listed on the right: clicking a row puts the card on the next free shelf or takes it off, and clicking a shelved card takes it off; each change is saved (`addFavorite`, `removeFavorite`), and a full cabinet's refusal is shown. The room draws the favourites on its cabinet sprite as tiny cards in their group colours, two per shelf. The bed calls `sleep`: the room fades to dark, shows "Day N", saves, and fades back with the player beside the bed, facing down; input is ignored meanwhile. `MenuScene` (pick a rival and both decks; "My deck" is the saved active deck and the default, refused with its problems if not ready; a stats bar with coins, boosters, cards and the total record; rival buttons with each record, locked rivals disabled with "Locked: beat X" and refused from the keyboard, and a locked rival handed back by another scene falls back to Max; a "Champion defeated!" banner once Violet is beaten; a reminder when boosters are waiting; dev collection presets Starter, All ×3 and Random +30 replace the collection after a second click, and dev progress buttons add 500 coins, add 5 boosters or unlock every rival) → `BattleScene`. `BinderScene` (B from the menu) shows every card with owned counts; unowned cards are faded, and clicking a card opens a full-size view (the card at 2× scale, rarity, ownership, Left/Right to step through). `DeckbuilderScene` (D from the menu) edits a working copy of the active deck: collection rows on the left (click to add, faded if unowned, "in deck / owned" counts), deck rows on the right (click to remove) with the problems that stop a duel below them, and a 2× preview of the hovered card and the energy curve in the middle. S saves (an unfinished deck may be saved), R reverts, Esc leaves and asks again if there are unsaved changes. `ShopScene` (S from the menu) buys a booster on a second click (B) and opens one (O): `openPack` is saved before the reveal, then five face-down cards flip one at a time (click or Space, A for all) with rarity colours, a "NEW" badge and owned counts. `BattleScene` implements `BattlePresenter`: it keeps a small display model per player, updated event by event, and when events stop `settle()` checks it against the view and warns in the console if they ever differ.
- Text uses the pixel font **Pixel Operator** (CC0; `src/game/fonts/`, with its licence and source in `README.md`), loaded by `loadFonts` before the game starts, because Phaser measures text when it is created. Create text with `addText` (`src/game/ui/text.ts`), never `scene.add.text`: it reads `fontSize` in the old placeholder's pixels and snaps it to a crisp face (`PIXEL_FACES`): 10 and below Pixel Operator 8 at 8 px, 11–16 Pixel Operator at 16 px (body text), larger sizes Pixel Operator 8 at 16, 24, 32, 40 or 48 px (or Pixel Operator at 32) by the closest capital height. `setTextSize` changes a size the same way. Text renders at double resolution with smooth filtering. Bold uses each family's bold file. A thick outline blurs the thin 16 px face, so small text on busy backgrounds sits on a dark plate instead.
- Text that must fit a fixed space (card rules text, Power chip names, button labels) goes through `fitText`, which steps down through the crisp faces to a minimum. `Button` fits its label (never below body text). A card face (`CARD_LAYOUT` in `src/game/layout.ts`, drawn by BootScene's frame and `CardView`) follows the Slay the Spire reference for readability: the name centred on a dark banner in the group's `banner` colour beside the cost circle, the art in a dark-edged window, a type ribbon in the gap between the art and the rules panel (its own texture, drawn over the art, `TEXTURE_KEYS.typeRibbon`, with folded, notched tails; the bold word "Attack", "Skill" or "Power" has its capitals centred by `placeCapsTop`) (the group shows in the frame colour), a rarity symbol inside the art's lower-right corner (a lavender circle for common, a blue diamond for uncommon, a gold star for rare; 9×9 at ×2, `src/game/ui/rarityIcons.ts`), and the rules text centred in a dark panel. All card text is light (`CARD_LIGHT_TEXT`) with a hard one-pixel shadow. A long name drops its bold (Catalytic Burst); long rules text drops its bold, then closes up its lines (Echo Pulse, Resonance), so every card's text stays at 16 px. The binder's owned count sits in the art's top-right corner.
- `PlayerPanel` shows every duel status as a 9×9 icon at ×2 (`src/game/ui/statusIcons.ts`, drawn at boot) with its number: health (a bar with the number in it, with a one-pixel shadow), shield and poison (dimmed at 0), energy (drawn pips, "+N" for extra) and the hand, draw and discard piles.
- Powers in play are shown by `PowersRow`: one row of chips per player, in the gap between that player's panel and the play zone. A played Power flies to its chip slot instead of the discard pile. A chip pulses on `power_triggered`, and hovering it shows the card's rules text. Energy above the normal amount shows as "+N" after the pips.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server (http://localhost:5173) |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run typecheck` | Run `tsc` with `tsconfig.json`, then with `tsconfig.pure.json` |
| `npm run lint` | Run ESLint, including the architecture boundary rules |
| `npm run build` | Make a production build in `dist/` |
| `npm run preview` | Serve the production build |
| `npm run sim` | Run headless AI-vs-AI matches and print summary statistics. Options: `-- --games N --seed S --decks id,id --noise on|off --rules key=value,...` (for example `--rules startingHealth=60`). `-- --rivals [--player-decks id,...]` instead plays each rival, with its own deck and AI, against each player deck (played by Max's AI). Both modes end with health checks: first-player rate, match length, largest hand, plays per turn and burst damage. `-- --economy [--careers N --max-matches N --policy push|smart|both --player-ai rivalId --eval-games N]` plays whole careers from a fresh save (real rewards, boosters, deck rebuilt from owned cards) and reports matches to each unlock, the champion, all cards and a full playset, coins per match and new cards per booster (`scripts/economy.ts`; about 4 minutes at the defaults) |

## Testing guidelines

- Every rule and every card effect has a deterministic test with a fixed seed.
- Build test states directly with helpers (setting hands, piles and health) instead of relying on shuffles.
- For illegal actions, check that an error comes back and that the state is deeply equal to before.
- Invariant (fuzz) test: play random legal actions across many seeds and check that cards are conserved (hand + draw + discard + powers = deck size for each player), that no value goes negative, that health never exceeds its maximum and that every game ends.
- AI fairness test: two states that differ only in hidden information must produce the same AI decision.
- Keep the engine fast enough to simulate thousands of matches in a few seconds.

## Coding conventions

- TypeScript strict mode, with no `any` in `engine`, `content` or `ai`.
- Engine code is made of small pure functions over plain data.
- Prefer clear names to comments. Comment non-obvious rules and cite the GDD section.
- Do not add a dependency without saying why it is needed.

## Key decisions

- 2026-12-03: Use Phaser 4 rather than Phaser 3 (confirmed by the user). Phaser 4 has been stable since April 2026, and its team now develops only v4.
- 2026-12-03: Phase 1 uses the 12-card slice. It also includes the dev deck picker and the AI-vs-AI simulation script, which was moved up from Phase 2 (both approved by the user).
- 2026-12-03: The project uses git, with a private GitHub repository as its backup (approved by the user).
- 2026-12-03: The engine returns a new state for every action, which keeps AI lookahead, replays and tests simple.
- 2026-12-03: The UI and the AI read redacted `PlayerView`s, so neither can leak hidden cards.
- 2026-12-03: TypeScript is pinned to 6.0.x, since `typescript-eslint` supports only up to 6.0 and its type-aware rules help enforce the engine contract.
- 2026-12-03: Engine rule interpretations for GDD §4 (shield expiry, end-of-turn order, cards leave the hand before resolving, overkill not counted, turn-cap draw) are listed in `docs/DECISIONS.md`.
- 2026-12-03: Visual references are organised in `references/` and summarised in `STYLE_GUIDE.md`. The folder is git-ignored because the images are third-party work (approved by the user).
- 2026-12-03: Architecture boundaries use ESLint's built-in `no-restricted-imports` rather than a plugin, and a second tsconfig keeps DOM and Node types out of the pure layers.
- 2026-12-03: The coin-and-pack loop stays the default. Field rules, character bonuses and an optional ante mode are recorded in GDD §10a as later ideas, not current scope. Rival hands stay hidden (approved by the user).
- 2026-12-03: The second player draws 1 extra card and gains 1 extra energy on their first turn (GDD §4, chosen by the user). Starting health stays at 40, because 60 helped little in simulations and broke Fortress. The battle screen shows the turn order and the bonus before each match. The resulting 66% first-player win rate in simulations is accepted for now (user, closing 1.6).
- 2026-12-03: Arcane Note draws 1 card (was 2) and Momentum gives 1 energy (was 2), because the Spellcasting dev deck won 90% and killed by turn 2 (user's choice after playtesting). This also rules out the Momentum + Arcane Note loop. The GDD table has been updated to match.
- 2026-12-04: Rival decks and AI profiles are tuned so that, against the Starter deck, difficulty rises Max < Oliver < Luna < Violet (measured with `npm run sim -- --rivals`). Oliver's deck uses Brace and Counterpoint instead of Guard Up, and Luna's has one Momentum and one Deep Breath.
- 2026-12-04: Card numbers (damage, shield, healing and poison) are scaled down by about 0.7 (user: damage felt high). Matches went from about 6 to 9 turns, the rival ladder stays in order, and Poison rose from the weakest group to about 59%. Scaling only damage made shield outgrow it and matches stall. Table in `docs/DECISIONS.md`.
- 2026-12-04: Catalytic Burst costs 3 (was 2), the strongest card for its cost after the scaling (user asked for the strongest cards to cost more, up to 3). Poison falls from 60% to 42% and the rival ladder is unchanged. Raising Ramplate to 2 collapsed the shield decks and caused stalls, so it stays at 1.
- 2026-12-04: Decks stay at exactly 15 cards with at most 3 copies, and players draw 5 a turn (user, after 3.6). Bigger decks, a 2-copy limit and drawing 4 lowered consistency only a little, broke the rival ladder and needed a new starter collection; consistency will be revisited with the new mechanics.
- 2026-12-04: The Phase 4 economy keeps its planned numbers (win 50, loss 10, first-win bonus 25, booster 50, rare 20%), chosen by the user after the economy sim: the champion falls after a median of 7–9 real matches with about 6 boosters opened, and the full collection takes 40–65 matches. A harder Violet, a bigger loss reward and duplicate protection stay as options for later.
- 2026-12-04: No card nerfs for balance (user). Shield decks are too strong and Poison too weak in simulations, but capping or repricing cards is "kinda boring"; new mechanics will address it later. No hand size limit (nothing went above 8 cards).
- 2026-12-04: The game starts in the bedroom (GDD §3); the Phase 3–4 menu became a dev menu behind the backtick key. Each piece of furniture opens one screen and every screen returns the player to where they stood (the position is kept for the session, not saved). Duels from the computer are always real matches.
- 2026-12-04: The room's layout, collision and interaction rules live in the pure `src/world/`, tested without Phaser (random walks, reachability), like the engine and `meta`.
- 2026-12-04: Phase 5 is complete (closed by the user after 5.6). The room loop was played from a fresh save to the champion; fixes and the GDD §11 checklist are in `docs/DECISIONS.md`.
- 2026-12-04: The game's font is Pixel Operator (CC0, chosen by the user over m5x7 and Pixelify Sans), drawn only at whole multiples of its pixel grid. The author's repository is gone, so the files come from the author's DaFont listing; licence and source are in `src/game/fonts/README.md`.
- 2026-12-04: Sound effects are synthesised in code with the Web Audio API (no audio files, no dependency, Phaser's audio off), with volume (squared) and mute in Settings; no music. Levels were measured offline and balanced. Details in `docs/DECISIONS.md`.
- 2026-12-05: Animations and effects are drawn in code from square pixels and one tinted star texture (no particle system or art files), follow engine events and the fast-animations setting, and move room art only in whole room pixels. Portraits have four moods (neutral, happy, hurt, worried). Details in `docs/DECISIONS.md`.
- 2026-12-05: Going first stays as it is for the MVP (user, after the 6.6 sim): the second player gets +1 card and +1 energy on their first turn, and the first player wins about 68% of Starter mirrors and 57% across all decks. If revisited later, +2 starting health for the second player evened both (52% and 48%) and kept the rival ladder in order; ramping energy made it worse and reordered the rivals.
- 2026-12-05: Phase 6 and the MVP are complete (closed by the user after a fun 30-minute playtest). Every GDD §11 criterion is met.
- 2026-12-05: The room's view is an elevated top view (camera almost straight down), replacing the three-quarter view; props, PixelLab prompts and the coming 16×24 player follow it, and shadows and glows will move with each piece (Tom). Details in `docs/ROOM_ART_PLAN.md`.
- 2026-12-05 (plan v3): The room is an empty shell drawn in code after Tom's dark-plank image, 16×12 tiles, with every prop as its own sprite on an 8-pixel placement grid (`placement`: floor, flat or wall) so the room can be decorated later; the cat will be its own piece (Tom). Details in `docs/ROOM_ART_PLAN.md`.
- 2026-12-05: The placement grid is locked (Tom approved the decorating plan, grid first): 8-pixel cells, each piece's kind, footprint and sprite size as data in `src/content/furniture.ts`, layouts in cells, use spots worked out from footprints, and placement rules that keep the door connected to every piece with a job. No rotation or mirroring; the first version rearranges today's pieces only. Details in `docs/DECISIONS.md` and `docs/ROOM_PLACEMENT_PLAN.md`.
- 2026-12-06: Decorating works: R in the room opens the decorate screen, which moves, stores and restores today's pieces on the 8-pixel grid with the tested placement rules; the layout is saved (save version 4) and shadows and glows move with each piece (Tom said proceed). Details in `docs/DECISIONS.md`.
- 2026-12-05: The room is drawn at ×3 (was ×4) and is 18×12 tiles (16×12 since plan v3), laid out after the main room reference; the player is 24×40. Claude draws the room's structure, rugs, shadows and light in code; the detailed props come from PixelLab as separate sprites dropped into `src/game/room/sprites/` (user's choice). Details in `docs/DECISIONS.md` and `docs/ROOM_ART_PLAN.md`.

## Open design questions


Keep each question here until it is resolved, then move it to `docs/DECISIONS.md`.

- **Long matches and stalemates (dev deck fixed 2026-12-03; rule still open).** The GDD sets no turn limit, and the engine has a safety cap meant only for simulations. The Fortress (dev) mirror used to hit it in every game; giving the dev deck Heavy Swing ×2 and Quick Jab fixed that (no draws, about 33 turns in total). In 2.6 no rival matchup stalled, but a turtle mirror (shield and healing, almost no damage) hits the cap every time and a turtle drags a loss against the rivals out to 20–70 turns. In 3.6 player-built decks never stalled against the rivals (a no-damage turtle loses every game, at most 63 turns), so a rule is needed only once two player-built decks can meet. Details in `docs/DECISIONS.md` (2026-12-04).
- **Shield decks too strong, Poison too weak (new mechanics later; changed by the 0.7 card scaling).** After the scaling Poison is no longer weak (Poison dev 59%, a player-built poison control deck beats every rival), and the shield decks still win about 62%. Before it, with the same AI on every deck, the shield decks (Fortress dev, Oliver) win about 67–70% and Poison 27–31%. Ramplate turns shield into damage without spending it; poison has little time to tick in short matches. The user chose not to nerf cards with caps or costs; new mechanics will address this later. Until then Oliver's deck beats Violet's, and Luna struggles against shields, though against the Starter deck the ladder rises in order. In 3.6 Oliver was the hardest rival for most player-built decks, and a simple aggro deck beat Violet 59% of the time. Powers also rarely pay back their 2 energy in short matches. Details in `docs/DECISIONS.md` (2026-12-04).
