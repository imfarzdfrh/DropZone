import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('product cards use compact provisional labels instead of the full catalog notice', () => {
  const card = read('app/components/commerce/CommerceProductCard.vue');
  assert.doesNotMatch(card, /dz-live-curated-note|Starter catalog: indicative price/);
  assert.match(card, /product\.curated_seed \? \(fa \? 'تومان · قیمت تقریبی'/);
  assert.match(card, /موجودی نمایشی/);
  assert.match(read('app/pages/products/[slug].vue'), /v-if="product\.curated_seed" class="dz-live-curated-note"/);
  assert.doesNotMatch(read('app/assets/css/live-catalog.css'), /\.dz-live-card-body \.dz-live-curated-note/);
});
