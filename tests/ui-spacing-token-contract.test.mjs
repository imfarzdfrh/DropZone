import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('global component spacing tokens retain the original Tailwind spacing values', () => {
  const css = read('app/assets/css/store.css');
  const config = read('nuxt.config.ts');
  assert.match(css, /--dz-card-inset:\s*1\.5rem;/);
  assert.match(css, /--dz-field-feedback-gap:\s*0\.5rem;/);
  assert.match(config, /['"]~\/assets\/css\/store\.css['"]/);
  assert.ok(config.indexOf('main.css') < config.indexOf('store.css'));
});

test('card sections share a single inset without changing their original layout roles', () => {
  const header = read('app/components/ui/CardHeader.vue');
  const content = read('app/components/ui/CardContent.vue');
  const footer = read('app/components/ui/CardFooter.vue');
  assert.match(header, /flex flex-col gap-1\.5 p-\[var\(--dz-card-inset\)\]/);
  assert.match(content, /px-\[var\(--dz-card-inset\)\] pb-\[var\(--dz-card-inset\)\]/);
  assert.match(footer, /flex items-center px-\[var\(--dz-card-inset\)\] pb-\[var\(--dz-card-inset\)\]/);
  for (const component of [header, content, footer]) {
    assert.doesNotMatch(component, /\b(?:p|px|pb)-6\b/);
    assert.match(component, /<slot\s*\/>/);
  }
});

test('form feedback shares its old gap while preserving distinct hint and error states', () => {
  const field = read('app/components/ui/FormField.vue');
  const token = 'mt-[var(--dz-field-feedback-gap)]';
  assert.equal(field.split(token).length - 1, 2);
  assert.match(field, /v-if="error" class="mt-\[var\(--dz-field-feedback-gap\)\] text-sm text-danger"/);
  assert.match(field, /v-else-if="hint" class="mt-\[var\(--dz-field-feedback-gap\)\] text-sm text-muted"/);
  assert.match(field, /<Label v-if="label" :input-id="inputId" :required="required">/);
  assert.match(field, /\{\{ t\(error\) \}\}/);
  assert.match(field, /\{\{ t\(hint\) \}\}/);
});
