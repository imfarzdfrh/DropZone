import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('input, select and textarea reuse the same static Tailwind control classes', () => {
  const shared = read('app/utils/uiFieldClasses.ts');
  for (const token of [
    'w-full rounded-[var(--dz-radius)] border border-border bg-surface text-foreground',
    'placeholder:text-muted/75',
    'transition-[border-color,box-shadow,background-color] duration-200',
    'outline-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none',
    'border-red-400',
  ]) {
    assert.ok(shared.includes(token), 'shared utility absent: ' + token);
  }
  for (const name of ['Input', 'Select', 'Textarea']) {
    const src = read('app/components/ui/' + name + '.vue');
    for (const token of ['uiFieldFrame', 'uiFieldTransition', 'uiFieldInteraction', 'uiFieldError']) {
      assert.match(src, new RegExp('\\b' + token + '\\b'),
        name + ' must use ' + token);
    }
    assert.match(src, /error \? uiFieldError : ''/);
    assert.doesNotMatch(src, /'border-red-400'/,
      name + ' must not declare another validation-color utility');
    assert.doesNotMatch(src, /focus-visible:ring-/,
      name + ' must not reintroduce a competing focus ring');
  }
  assert.match(read('app/components/ui/Input.vue'), /uiFieldPlaceholder/);
  assert.match(read('app/components/ui/Textarea.vue'), /uiFieldPlaceholder/);
  // Component-specific size and resize behavior remains independent.
  assert.match(read('app/components/ui/Input.vue'), /size === 'md'/);
  assert.match(read('app/components/ui/Select.vue'), /'min-h-11 px-4 text-base'/);
  assert.match(read('app/components/ui/Textarea.vue'), /'resize-y': resize/);
});
