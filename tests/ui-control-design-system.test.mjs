import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('shared controls use one radius token across Tailwind and legacy CSS', () => {
  const store = read('app/assets/css/store.css');
  const polish = read('app/assets/css/ui-controls.css');
  assert.match(store, /--dz-radius:\s*10px/);
  assert.match(read('app/components/ui/Button.vue'), /rounded-\[var\(--dz-radius\)\]/);
  assert.match(polish, /--dz-control-radius:\s*var\(--dz-radius, 10px\)/);
  for (const name of ['Button', 'Card']) {
    assert.match(read('app/components/ui/' + name + '.vue'),
      /rounded-\[var\(--dz-radius\)\]/, name + ' must use the shared radius');
  }
  const shared = read('app/utils/uiFieldClasses.ts');
  assert.match(shared, /rounded-\[var\(--dz-radius\)\]/);
  for (const name of ['Input', 'Select', 'Textarea']) {
    assert.match(read('app/components/ui/' + name + '.vue'), /uiFieldFrame/);
  }
});

test('danger button keeps readable foreground on its hover layer', () => {
  const button = read('app/components/ui/Button.vue');
  assert.match(button, /case 'danger':\s*return 'bg-danger-hover'/);
  assert.match(button, /'group-hover\/button:text-white': props\.variant === 'danger'/);
  assert.match(button, /motion-reduce:animate-none/);
});
