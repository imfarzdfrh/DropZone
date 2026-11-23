import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const run = (script, args = []) =>
  execFileSync(process.execPath, [resolve(root, 'scripts', script), ...args], {
    cwd: root,
    encoding: 'utf8',
  });

test('no stylesheet still ships a provably unreachable selector', () => {
  const report = JSON.parse(run('audit-dead-css.mjs', ['--json']));
  const offenders = report
    .filter((entry) => entry.dead > 0)
    .map((entry) => `${entry.file}: ${entry.dead} dead rule(s)`);
  assert.deepEqual(
    offenders,
    [],
    'Dead CSS came back. Run `npm run css:dead` to list it, then `npm run css:dead -- --fix`.',
  );
});

test('no stylesheet repeats a declaration the cascade already overrides', () => {
  const report = JSON.parse(run('dedupe-css.mjs', ['--json']));
  const offenders = report
    .filter((entry) => entry.count > 0)
    .map((entry) => `${entry.file}: ${entry.count} redundant declaration(s)`);
  assert.deepEqual(
    offenders,
    [],
    'Duplicate declarations came back. Run `npm run css:dedupe -- --fix`.',
  );
});

test('utility translations never approximate an off-scale value', async () => {
  const { translate, translateDeclarations } = await import(
    '../scripts/lib/css-to-tailwind.mjs'
  );

  // Exact scale values do translate…
  assert.deepEqual(translate('gap', '10px'), ['gap-2.5']);
  assert.deepEqual(translate('display', 'none'), ['hidden']);
  assert.deepEqual(translateDeclarations([['padding', '16px 12px']]), [
    'pt-4',
    'pr-3',
    'pb-4',
    'pl-3',
  ]);
  // …and 4-value shorthands keep every side instead of collapsing to two.
  assert.deepEqual(translateDeclarations([['padding', '38px 0 24px 32px']]), null);

  // Off-scale or bespoke values must be refused, never rounded.
  for (const [property, value] of [
    ['gap', '17px'],
    ['font-size', '13px'],
    ['color', '#aabbcd'],
    ['letter-spacing', '0.12em'],
    ['line-height', '1.7'],
    ['box-shadow', '0 1px 2px rgb(0 0 0 / 40%)'],
    ['background', 'linear-gradient(90deg, #fff, #000)'],
  ]) {
    assert.equal(translate(property, value), null, `${property}: ${value} must not translate`);
  }
});
