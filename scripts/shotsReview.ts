/**
 * Compares two screenshot runs (`npm run shots`) and writes a review page:
 * before, after and the changed pixels for every screen, most changed first.
 *
 * Usage: npm run shots:review -- <before dir> <after dir> [--out shots/review]
 *
 * A pixel counts as changed when any colour channel moves by more than 24.
 * Moving touches (dust, twinkles, a blinking cursor) change a few pixels on
 * every run, so screens under `NOISE` (0.02%) are listed as unchanged; the
 * duel moves a little between runs (about 0.1%) and may show as changed. Also writes
 * `summary.md` (for the GitHub Actions run page).
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { readImage, writeImage, type Image } from './art/lib/png';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: 'string', default: 'shots/review' } } });
const [beforeDir, afterDir] = positionals;
if (beforeDir === undefined || afterDir === undefined) {
  console.error('Usage: npm run shots:review -- <before dir> <after dir> [--out shots/review]');
  process.exit(1);
}
const out = path.resolve(values.out);
/** Share of pixels below which a screen counts as unchanged (moving touches). */
const NOISE = 0.0002;
const THRESHOLD = 24;

interface Manifest {
  shots: { name: string; what: string }[];
  errors: string[];
}
function manifest(dir: string): Manifest {
  const file = path.join(dir, 'shots.json');
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as Manifest) : { shots: [], errors: [] };
}

/** The after image dimmed, with changed pixels in magenta; and the share changed. */
function diff(a: Image, b: Image): { image: Image; share: number } {
  const width = Math.max(a.width, b.width);
  const height = Math.max(a.height, b.height);
  const data = new Uint8Array(width * height * 4);
  let changed = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      const inA = x < a.width && y < a.height;
      const inB = x < b.width && y < b.height;
      const ia = (y * a.width + x) * 4;
      const ib = (y * b.width + x) * 4;
      let moved = !inA || !inB;
      if (!moved) for (let c = 0; c < 3; c++) if (Math.abs((a.data[ia + c] ?? 0) - (b.data[ib + c] ?? 0)) > THRESHOLD) moved = true;
      if (moved) {
        changed++;
        data.set([255, 0, 200, 255], o);
      } else {
        const grey = ((b.data[ib] ?? 0) + (b.data[ib + 1] ?? 0) + (b.data[ib + 2] ?? 0)) / 3 / 3;
        data.set([grey, grey, grey, 255], o);
      }
    }
  }
  return { image: { width, height, data }, share: changed / (width * height) };
}

const before = manifest(beforeDir);
const after = manifest(afterDir);
const names = [...new Set([...after.shots.map((s) => s.name), ...before.shots.map((s) => s.name)])];
const what = new Map([...before.shots, ...after.shots].map((s) => [s.name, s.what]));
fs.mkdirSync(out, { recursive: true });

interface Row { name: string; status: 'changed' | 'unchanged' | 'new' | 'removed'; share: number }
const rows: Row[] = names.map((name) => {
  const a = path.join(beforeDir, `${name}.png`);
  const b = path.join(afterDir, `${name}.png`);
  const hasA = fs.existsSync(a);
  const hasB = fs.existsSync(b);
  if (hasA) fs.copyFileSync(a, path.join(out, `${name}.before.png`));
  if (hasB) fs.copyFileSync(b, path.join(out, `${name}.after.png`));
  if (!hasA) return { name, status: 'new', share: 1 };
  if (!hasB) return { name, status: 'removed', share: 1 };
  const d = diff(readImage(a), readImage(b));
  writeImage(path.join(out, `${name}.diff.png`), d.image);
  return { name, status: d.share > NOISE ? 'changed' : 'unchanged', share: d.share };
});
rows.sort((x, y) => y.share - x.share);

const pct = (share: number): string => `${(share * 100).toFixed(2)}%`;
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const changed = rows.filter((r) => r.status !== 'unchanged');
const html = `<!doctype html><meta charset="utf-8"><title>Screenshot review</title>
<style>
body{background:#1c1820;color:#f1e1c0;font:14px system-ui,sans-serif;margin:24px}
h1{font-size:20px}h2{font-size:16px;margin:32px 0 8px}.tag{padding:2px 8px;border-radius:4px;margin-left:8px;font-size:12px}
.changed,.new,.removed{background:#c43a1b}.unchanged{background:#3b7045}
.row{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.row figure{margin:0}.row img{width:100%;image-rendering:pixelated;border:1px solid #5c321f}
figcaption{color:#d9c39a;font-size:12px;margin:4px 0}ul{color:#fed886}
</style>
<h1>Screenshot review: ${String(changed.length)} of ${String(rows.length)} screens changed</h1>
<p>Before: ${esc(beforeDir)} · After: ${esc(afterDir)} · Magenta = changed pixels. Under ${pct(NOISE)} counts as unchanged (dust, twinkles and the cursor move on every run).</p>
${after.errors.length > 0 ? `<h2>Console errors and warnings (after)</h2><ul>${after.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
${rows.map((r) => `<h2>${esc(r.name)}<span class="tag ${r.status}">${r.status}${r.status === 'changed' || r.status === 'unchanged' ? ` ${pct(r.share)}` : ''}</span></h2>
<p>${esc(what.get(r.name) ?? '')}</p>
<div class="row">
<figure><figcaption>Before</figcaption>${r.status === 'new' ? '<p>(none)</p>' : `<img src="${r.name}.before.png">`}</figure>
<figure><figcaption>After</figcaption>${r.status === 'removed' ? '<p>(none)</p>' : `<img src="${r.name}.after.png">`}</figure>
<figure><figcaption>Changes</figcaption>${r.status === 'changed' || r.status === 'unchanged' ? `<img src="${r.name}.diff.png">` : ''}</figure>
</div>`).join('\n')}
`;
fs.writeFileSync(path.join(out, 'index.html'), html);
const summary = [
  `### Screenshots: ${String(changed.length)} of ${String(rows.length)} screens changed`,
  '',
  '| Screen | Status | Pixels changed |',
  '| --- | --- | --- |',
  ...rows.map((r) => `| ${r.name} | ${r.status} | ${r.status === 'new' || r.status === 'removed' ? '' : pct(r.share)} |`),
  '',
  after.errors.length > 0 ? `Console errors and warnings: ${String(after.errors.length)} (listed in the review page).` : 'No console errors or warnings.',
].join('\n');
fs.writeFileSync(path.join(out, 'summary.md'), `${summary}\n`);
console.log(summary);
console.log(`\nReview page: ${path.relative(process.cwd(), path.join(out, 'index.html'))}`);
