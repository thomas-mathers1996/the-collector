/**
 * Checks every room sprite against its furniture def and the art bible
 * (art/README.md, art/style.json).
 *
 * Usage: npm run art:check [-- --quiet]
 *
 * Errors (wrong size, unknown file name, half-transparent pixels) also fail
 * `npm test`. Warnings (too many colours, off the palette, stray pixels,
 * not the size standard for the piece's type) are for a person to judge.
 */
import { checkAllSprites } from './lib/sprites';
import { loadStyle } from './lib/style';

const quiet = process.argv.includes('--quiet');
const results = checkAllSprites(loadStyle());
let errors = 0;
let warnings = 0;
for (const { file, issues } of results) {
  errors += issues.filter((i) => i.severity === 'error').length;
  warnings += issues.filter((i) => i.severity === 'warning').length;
  if (issues.length === 0) {
    if (!quiet) console.log(`ok       ${file}`);
    continue;
  }
  for (const issue of issues) console.log(`${issue.severity === 'error' ? 'ERROR  ' : 'warning'}  ${file} ${issue.text}`);
}
console.log(`\n${String(results.length)} sprites: ${String(errors)} errors, ${String(warnings)} warnings.`);
if (errors > 0) process.exitCode = 1;
