/**
 * Screenshots of every screen, taken the same way each time (docs/DECISIONS.md, 2026-12-13).
 *
 * Usage: npm run shots [-- --out shots/current] [--root <project dir>] [--only room,title]
 *
 * Starts the Vite dev server for the project at --root (default: this one),
 * opens it in headless Chromium at 1280×720 with a fresh save and a seeded
 * Math.random, opens each screen through the dev-only `window.game`, and saves
 * one PNG per screen plus `shots.json`. Compare two runs with `npm run shots:review`.
 *
 * Needs Playwright's Chromium once per machine: `npx playwright install chromium`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, type Page } from 'playwright';
import { createServer } from 'vite';

const { values } = parseArgs({
  options: {
    out: { type: 'string', default: 'shots/current' },
    root: { type: 'string', default: '.' },
    only: { type: 'string' },
  },
});
const root = path.resolve(values.root);
const out = path.resolve(values.out);

interface Shot {
  readonly name: string;
  readonly what: string;
  /** A URL query to load instead of starting a scene (`?seed=` duels). */
  readonly query?: string;
  readonly scene?: string;
  readonly data?: Record<string, unknown>;
  /** Milliseconds to wait for fades and entrances to settle. */
  readonly settle: number;
}

const SHOTS: readonly Shot[] = [
  { name: 'title', what: 'Title screen', scene: 'title', settle: 1500 },
  { name: 'room', what: 'The bedroom, a new player beside the bed', scene: 'room', data: {}, settle: 1500 },
  { name: 'decorate', what: 'Decorate screen (R in the room)', scene: 'decorate', settle: 1500 },
  { name: 'desk', what: 'Card table: boosters and the deck box', scene: 'desk', settle: 1500 },
  { name: 'cabinet', what: 'Display cabinet', scene: 'cabinet', settle: 1500 },
  { name: 'computer-rivals', what: 'Computer: Rivals app', scene: 'computer', data: { app: 'rivals' }, settle: 1500 },
  { name: 'computer-shop', what: 'Computer: Shop app', scene: 'computer', data: { app: 'shop' }, settle: 1500 },
  { name: 'computer-settings', what: 'Computer: Settings app', scene: 'computer', data: { app: 'settings' }, settle: 1500 },
  { name: 'binder', what: 'Binder, first page', scene: 'binder', data: { fromRoom: true }, settle: 1500 },
  { name: 'deckbuilder', what: 'Deckbuilder with the starter deck', scene: 'deckbuilder', data: { fromRoom: true }, settle: 1500 },
  { name: 'duel', what: 'A practice duel against Max, seed 1, after the opening', query: '?seed=1&rival=max&deck=starter', settle: 4000 },
];

/** A seeded Math.random, so drifting dust, sparkles and new saves land the same way each run. */
const SEED_RANDOM = `(() => {
  let s = 12345;
  Math.random = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
})();`;

async function waitForGame(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const game = (window as unknown as { game?: { scene: { getScenes(active: boolean): unknown[] } } }).game;
    return game !== undefined && game.scene.getScenes(true).length > 0;
  }, undefined, { timeout: 30_000 });
}

async function main(): Promise<void> {
  const wanted = values.only?.split(',');
  const shots = SHOTS.filter((s) => wanted === undefined || wanted.includes(s.name));
  const server = await createServer({ root, configFile: path.join(root, 'vite.config.ts'), logLevel: 'warn', server: { port: 5190, strictPort: false } });
  await server.listen();
  const base = server.resolvedUrls?.local[0] ?? 'http://localhost:5190/';
  const browser = await chromium.launch();
  const errors: string[] = [];
  fs.mkdirSync(out, { recursive: true });
  try {
    for (const shot of shots) {
      // A fresh context per screen: a brand-new save, nothing left over from the last screen.
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
      await context.addInitScript(SEED_RANDOM);
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${shot.name}: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error' || (m.type() === 'warning' && !m.text().includes('GL Driver'))) errors.push(`${shot.name}: ${m.type()}: ${m.text()}`);
      });
      await page.goto(base + (shot.query ?? ''));
      await waitForGame(page);
      await page.waitForTimeout(800);
      if (shot.scene !== undefined) {
        await page.evaluate(({ scene, data }) => {
          const game = (window as unknown as { game: { scene: { getScenes(active: boolean): { scene: { key: string } }[]; stop(key: string): void; start(key: string, data?: unknown): void } } }).game;
          for (const s of game.scene.getScenes(true)) game.scene.stop(s.scene.key);
          game.scene.start(scene, data);
        }, { scene: shot.scene, data: shot.data });
      }
      await page.waitForTimeout(shot.settle);
      await page.screenshot({ path: path.join(out, `${shot.name}.png`) });
      console.log(`shot ${shot.name}`);
      await context.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  fs.writeFileSync(path.join(out, 'shots.json'), `${JSON.stringify({ shots: shots.map(({ name, what }) => ({ name, what })), errors }, null, 2)}\n`);
  for (const e of errors) console.warn(`console: ${e}`);
  console.log(`${String(shots.length)} screenshots in ${path.relative(process.cwd(), out) || '.'}`);
}

void main();
