import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

for (const name of ['CommerceCatalog', 'CommerceDealsCatalog']) {
  test(name + ' retains valid shared pagination button attributes', () => {
    const source = readFileSync(new URL('../app/components/commerce/' + name + '.vue', import.meta.url), 'utf8');
    assert.match(source, /<Button type="button" :disabled="page <= 1" @click="movePage\(page - 1\)" variant="outline" size="sm">/);
    assert.match(source, /<Button type="button" :disabled="page >= data\.pagination\.totalPages" @click="movePage\(page \+ 1\)" variant="outline" size="sm">/);
  });
}
