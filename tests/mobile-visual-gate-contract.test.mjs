import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('main-branch pushes run the existing real browser readiness and upload screenshots', () => {
  const workflow = read('.github/workflows/frontend-readiness.yml');
  assert.match(workflow, /on:\s*\n[\s\S]*?push:\s*\n\s+branches:\s*\n\s+- main/);
  assert.match(workflow, /- 'app\/\*\*'/);
  assert.match(workflow, /run: npm run test:frontend:readiness/);
  assert.match(workflow, /run: node tests\/setup-builder-browser\.mjs/);
  assert.match(workflow, /name: dropzone-frontend-visual-uat/);
  assert.match(workflow, /artifacts\/frontend-readiness\/\*\.png/);
});

test('320px and 370px snapshots are prepared in both locale directions', () => {
  const browser = read('tests/frontend-readiness-browser.mjs');
  assert.match(browser, /for \(const width of \[320, 370, 390, 768, 1440\]\)/);
  assert.match(browser, /for \(const width of \[320, 370, 390\]\)/);
  assert.match(browser, /\['\/', '\/shop', '\/cart', '\/setup-builder'\]\.includes\(path\)/);
  assert.ok(browser.includes('fa-${width}-${slug}.png'));
  assert.ok(browser.includes('en-${width}-${slug}.png'));
  assert.ok(browser.includes('checkNoOverflow(page, `fa ${width} ${path}`)'));
  assert.ok(browser.includes('checkNoOverflow(page, `en ${width} ${path}`)'));
  assert.match(browser, /animations: 'disabled'/);
});
