import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('legacy aliases have a single owner after stylesheet ordering', () => {
  const main = read('app/assets/css/main.css');
  const store = read('app/assets/css/store.css');
  const config = read('nuxt.config.ts');
  const styles = config.match(/\bcss:\s*\[([\s\S]*?)\]/)?.[1];
  assert.ok(styles);
  assert.ok(styles.indexOf('main.css') >= 0 && styles.indexOf('main.css') < styles.indexOf('store.css'));
  for (const [token, alias] of Object.entries({
    ink: 'var(--dz-bg)',
    paper: 'var(--dz-text)',
    muted: 'var(--dz-muted)',
    line: 'var(--dz-border)',
    accent: 'var(--dz-accent)',
  })) {
    assert.ok(!main.includes('\n  --' + token + ': '),
      'main.css should not override legacy ' + token);
    assert.ok(store.includes('  --' + token + ': ' + alias + ';'),
      'store.css must retain the effective legacy ' + token);
  }
  assert.match(main, /color-scheme:\s*dark/);
  assert.match(read('app/assets/css/ui-controls.css'),
    /--dz-field-surface:\s*var\(--color-surface\)/);
});

test('theme inventory is a read-only machine-readable source audit', () => {
  const script = fileURLToPath(new URL('../scripts/audit-theme.mjs', import.meta.url));
  const run = spawnSync(process.execPath, [script, '--json'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const report = JSON.parse(run.stdout);
  assert.equal(report.darkColorSchemeDeclared, true);
  assert.equal(report.cssFileCount, readdirSync(new URL('../app/assets/css/', import.meta.url)).filter(name => name.endsWith('.css')).length);
  assert.equal(report.cssFileCount, 16);
  assert.equal(report.globalFileCount, 9);
  assert.equal(report.totalLiteralColorCandidates, 14);
  assert.equal(report.files.filter(file => file.file !== 'theme.css').reduce((n, file) => n + file.literalColorCandidateCount, 0), 0);
  assert.ok(report.files.some(file => file.file === 'theme.css' && file.global));
  assert.ok(Array.isArray(report.rootTokensInMultipleFiles));
  assert.ok(report.files.some(file => file.file === 'main.css' && file.global));
  assert.ok(Array.isArray(report.lightModeColorReviewRanking));
  assert.equal(report.lightModeColorReviewRanking.length, report.cssFileCount);
  for (const file of report.lightModeColorReviewRanking) {
    assert.equal(file.total, file.literalSurfaceDeclarationCandidates +
      file.literalForegroundDeclarationCandidates +
      file.literalBorderDeclarationCandidates);
    assert.ok(Number.isInteger(file.total) && file.total >= 0);
  }
  assert.ok(report.lightModeColorReviewRanking.every((file, i, rows) =>
    i === 0 || rows[i - 1].total >= file.total));
  assert.ok(report.lightModeColorReviewRanking.every(file => file.total === 0));
});

test('body background is owned by the existing legacy alias, not duplicated', () => {
  const main = read('app/assets/css/main.css');
  const store = read('app/assets/css/store.css');
  assert.match(main, /body\s*\{[^}]*background:\s*var\(--ink\)/s);
  assert.match(store, /--ink:\s*var\(--dz-bg\)/);
  const body = store.match(/body\s*\{([^}]*)\}/)?.[1];
  assert.ok(body);
  assert.doesNotMatch(body, /background(?:-color)?\s*:/);
  assert.match(body, /font-size:\s*16px/);
});
