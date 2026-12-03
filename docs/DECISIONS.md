# Decisions

Meaningful design and architecture decisions, newest last. Each entry has a date, the decision and the reason. Important ones are also copied into "Key decisions" in `CLAUDE.md`.

## 2026-12-03: Phaser 4 rather than Phaser 3

**Decision:** Use Phaser 4 (4.2.1 at scaffold time).
**Reason:** Phaser 4 has been stable since April 2026 and its team now develops only v4.

## 2026-12-03: The engine returns a new state for every action

**Decision:** `applyAction` never mutates its input; it returns a new state plus events.
**Reason:** Keeps AI lookahead, replays and tests simple.

## 2026-12-03: The UI and the AI read redacted views

**Decision:** Both the UI and the AI read `PlayerView`s from `getView`, never the raw `BattleState`.
**Reason:** Neither can leak hidden cards, which also makes the AI's fairness testable.

## 2026-12-03: Phase 1 plan approved

**Decision:** The Phase 1 combat-prototype plan in `CLAUDE.md` (milestones 1.1 to 1.6) is approved by the user.
**Reason:** Start with the question in GDD §12: is the duel fun on its own?

## 2026-12-03: TypeScript 6.0, not 7.0

**Decision:** Pin `typescript` to `~6.0.3`.
**Reason:** TypeScript 7.0 (the native compiler) is the npm `latest`, but `typescript-eslint` 8.74 supports only `>=4.8.4 <6.1.0`, and its type-aware rules (such as `switch-exhaustiveness-check`) are part of how we enforce the engine contract. Revisit when `typescript-eslint` supports 7.x.

## 2026-12-03: Architecture boundaries use built-in ESLint rules

**Decision:** Enforce the folder rules with ESLint's built-in `no-restricted-imports` (regex patterns per folder) instead of a plugin such as `eslint-plugin-boundaries`. The pure layers (`engine`, `content`, `ai`) also ban `Math.random`, `Date`, timers, `window` and `document` with `no-restricted-properties` and `no-restricted-globals`.
**Reason:** No extra dependency, a short readable config, and the rules are covered by `tests/architecture/boundaries.test.ts`, which lints probe snippets as if they lived in each folder.

## 2026-12-03: A second tsconfig for the pure layers

**Decision:** `npm run typecheck` runs `tsc` twice: once with the full config, and once with `tsconfig.pure.json`, which checks `engine`, `content` and `ai` with only the ES2022 library and no `@types` packages.
**Reason:** DOM, timer and Node APIs become compile errors in the pure layers, backing up the ESLint rules with the compiler.

## 2026-12-03: Strict lint and compiler settings

**Decision:** Use `typescript-eslint`'s `strictTypeChecked` preset (numbers allowed in template strings), `switch-exhaustiveness-check`, and compiler flags including `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
**Reason:** The project is new, so starting strict costs little, and these catch the bugs a rules engine is prone to (missing union cases, unchecked array reads).

## 2026-12-03: Node.js version

**Decision:** `package.json` requires Node.js `>=22.13.0`. The user's machine runs Node 24.13 (also an LTS line), which works.
**Reason:** Vite 8 needs `^20.19.0 || >=22.12.0`; ESLint 10 needs `^22.13.0 || >=24` within the 22 line. Node 22 LTS or Node 24 LTS both work.

## 2026-12-03: Phase 1 content slice

**Decision:** Phase 1 uses a 12-card slice (6 neutral, 3 poison, 3 fortress), a dev deck picker and the AI-vs-AI simulation script, which was moved up from Phase 2. Approved by the user.
**Reason:** Enough variety to judge whether duels are fun, without the loop risks of powers and energy generation.

## 2026-12-03: Version control

**Decision:** The project is a git repository on `main`, backed up to a private GitHub repository named `the-collector`. Line endings are normalised to LF by `.gitattributes`. Approved by the user.
**Reason:** Small verified commits give a safe history, and the remote is an off-machine backup.
