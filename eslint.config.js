// @ts-check
import js from '@eslint/js';
import globals from 'globals';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

/**
 * Architecture boundaries (see CLAUDE.md, "Architecture").
 *
 *   engine   imports nothing from content, ai, meta or game
 *   content  may import engine
 *   ai       may import engine and content
 *   meta     may import engine and content (collection, decks, economy and progression)
 *   world    may import engine, content and meta (the bedroom's layout and movement rules)
 *   game     may import anything, and is the only folder (with main.ts) that may import Phaser
 *
 * Each import path is matched by folder name, so both `../content/cards` and
 * `../../content` are caught.
 */
const folderImport = (/** @type {string[]} */ folders) => ({
  regex: `(^|/)(${folders.join('|')})(/|$)`,
  message: `This layer may not import from ${folders.join(', ')}. See CLAUDE.md, "Architecture".`,
});

const noPhaser = {
  name: 'phaser',
  message: 'Only src/game and src/main.ts may import Phaser.',
};

/** @param {string[]} forbiddenFolders */
const boundary = (forbiddenFolders) => ({
  'no-restricted-imports': [
    'error',
    {
      paths: [noPhaser],
      patterns: forbiddenFolders.length > 0 ? [folderImport(forbiddenFolders)] : [],
    },
  ],
});

/**
 * The pure layers must be deterministic: all randomness comes from a seeded RNG
 * and nothing depends on wall-clock time. DOM and timer globals are already
 * compile errors there (see tsconfig.pure.json); these cover what ES itself provides.
 */
const determinism = {
  'no-restricted-properties': [
    'error',
    { object: 'Math', property: 'random', message: 'Use the seeded RNG instead of Math.random.' },
    { object: 'Date', property: 'now', message: 'Pure layers may not read the clock.' },
    { object: 'performance', property: 'now', message: 'Pure layers may not read the clock.' },
  ],
  'no-restricted-globals': [
    'error',
    { name: 'Date', message: 'Pure layers may not read the clock.' },
    { name: 'setTimeout', message: 'Pure layers may not use timers.' },
    { name: 'setInterval', message: 'Pure layers may not use timers.' },
    { name: 'requestAnimationFrame', message: 'Pure layers may not use timers.' },
    { name: 'window', message: 'Pure layers may not touch the DOM.' },
    { name: 'document', message: 'Pure layers may not touch the DOM.' },
  ],
};

export default defineConfig(
  { ignores: ['dist/', 'coverage/', 'node_modules/', 'art/player/tools/'] },

  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { considerDefaultExhaustiveForUnions: false, requireDefaultForNonUnion: true },
      ],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      eqeqeq: ['error', 'always'],
    },
  },

  // Plain JS files (this config) are not part of the TypeScript project.
  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },

  // Boundaries. Default for everything outside src/game: no Phaser.
  { files: ['**/*.ts'], rules: boundary([]) },
  { files: ['src/engine/**/*.ts'], rules: { ...boundary(['content', 'ai', 'meta', 'world', 'game']), ...determinism } },
  { files: ['src/content/**/*.ts'], rules: { ...boundary(['ai', 'meta', 'world', 'game']), ...determinism } },
  { files: ['src/ai/**/*.ts'], rules: { ...boundary(['meta', 'world', 'game']), ...determinism } },
  { files: ['src/meta/**/*.ts'], rules: { ...boundary(['ai', 'world', 'game']), ...determinism } },
  { files: ['src/world/**/*.ts'], rules: { ...boundary(['ai', 'game']), ...determinism } },
  { files: ['tests/**/*.ts', 'scripts/**/*.ts'], rules: boundary(['game']) },
  // Tests of the Phaser-free parts of the game layer (BattleController, describeEvent): game is allowed, Phaser still is not.
  { files: ['tests/game/**/*.ts'], rules: boundary([]) },
  { files: ['src/game/**/*.ts', 'src/main.ts'], rules: { 'no-restricted-imports': 'off' } },

  // The browser layer.
  {
    files: ['src/game/**/*.ts', 'src/main.ts'],
    languageOptions: { globals: globals.browser },
  },
);
