import { ESLint } from 'eslint';
import { fileURLToPath } from 'node:url';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

/**
 * Lints small snippets as if they lived in each layer, using the real
 * eslint.config.js, to prove the architecture rules in CLAUDE.md are enforced.
 *
 * The probe files do not exist on disk, so type-aware rules (which need the
 * TypeScript project) are switched off here. The boundary rules do not use types.
 */
const cwd = fileURLToPath(new URL('../..', import.meta.url));
const eslint = new ESLint({ cwd, overrideConfig: [tseslint.configs.disableTypeChecked] });

async function violations(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .map((m) => m.ruleId ?? 'fatal')
    .filter((rule) => rule.startsWith('no-restricted') || rule === 'fatal');
}

const cases: { layer: string; file: string; allowed: string[]; forbidden: string[] }[] = [
  {
    layer: 'engine',
    file: 'src/engine/__probe__.ts',
    allowed: ['./assertNever'],
    forbidden: ['../content/cards', '../ai/scoring', '../meta/collection', '../world/room', '../game/layout', 'phaser'],
  },
  {
    layer: 'content',
    file: 'src/content/__probe__.ts',
    allowed: ['../engine/assertNever'],
    forbidden: ['../ai/scoring', '../meta/collection', '../world/room', '../game/layout', 'phaser'],
  },
  {
    layer: 'ai',
    file: 'src/ai/__probe__.ts',
    allowed: ['../engine/assertNever', '../content/cards'],
    forbidden: ['../meta/collection', '../world/room', '../game/layout', 'phaser'],
  },
  {
    layer: 'meta',
    file: 'src/meta/__probe__.ts',
    allowed: ['../engine/assertNever', '../content/cards'],
    forbidden: ['../ai/scoring', '../world/room', '../game/layout', 'phaser'],
  },
  {
    layer: 'world',
    file: 'src/world/__probe__.ts',
    allowed: ['../engine/assertNever', '../content/cards', '../meta/collection'],
    forbidden: ['../ai/scoring', '../game/layout', 'phaser'],
  },
  {
    layer: 'tests',
    file: 'tests/engine/__probe__.ts',
    allowed: ['../../src/engine/assertNever'],
    forbidden: ['../../src/game/layout', 'phaser'],
  },
  {
    layer: 'game',
    file: 'src/game/__probe__.ts',
    allowed: ['phaser', '../engine/assertNever', '../content/cards', '../ai/scoring', '../meta/collection', '../world/room'],
    forbidden: [],
  },
];

describe('architecture boundaries', () => {
  for (const { layer, file, allowed, forbidden } of cases) {
    for (const source of allowed) {
      it(`${layer} may import ${source}`, async () => {
        expect(await violations(file, `export * from '${source}';\n`)).toEqual([]);
      });
    }
    for (const source of forbidden) {
      it(`${layer} may not import ${source}`, async () => {
        expect(await violations(file, `export * from '${source}';\n`)).toEqual(['no-restricted-imports']);
      });
    }
  }

  it('the pure layers may not use Math.random or Date', async () => {
    for (const layer of ['engine', 'content', 'ai', 'meta', 'world']) {
      const found = await violations(
        `src/${layer}/__probe__.ts`,
        'export const roll = (): number => Math.random();\nexport const now = (): number => Date.now();\n',
      );
      expect(found.sort(), layer).toEqual(['no-restricted-globals', 'no-restricted-properties', 'no-restricted-properties']);
    }
  });
});
