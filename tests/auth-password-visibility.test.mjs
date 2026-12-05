import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const auth = readFileSync(new URL('../app/components/AuthPage.vue', import.meta.url), 'utf8');

test('password visibility preserves the form value, including autofill', () => {
  assert.match(auth, /const passwordValue = ref\(''\)/);
  assert.match(auth, /id="password"\s+v-model="passwordValue"\s+:type="showPassword \? 'text' : 'password'"/);
  assert.match(auth, /passwordValue\.value = field\.value;\s+showPassword\.value = !showPassword\.value;/);
  assert.match(auth, /@click="togglePassword"/);
  assert.match(auth, /:name="showPassword \? 'eye-off' : 'eye'"/);
  assert.match(auth, /new FormData\(form\)/);
});
