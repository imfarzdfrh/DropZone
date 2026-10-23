import test from 'node:test';
import assert from 'node:assert/strict';
import { demoProducts } from '../app/data/demo/products.ts';
import { discountedProducts, discountPercent, discountSaving, isDiscounted } from '../app/utils/discounts.ts';
import { filterProducts } from '../app/utils/catalog.ts';

test('markdown helper only accepts positive, finite and genuinely lower prices', () => {
  const base = { id: 1, price: 80, compareAtPrice: 100 };
  assert.equal(isDiscounted(base), true);
  assert.equal(discountPercent(base), 20);
  assert.equal(discountSaving(base), 20);
  for (const invalid of [
    { ...base, compareAtPrice: undefined },
    { ...base, compareAtPrice: 80 },
    { ...base, compareAtPrice: 70 },
    { ...base, compareAtPrice: Infinity },
    { ...base, price: 0 },
    { ...base, price: NaN },
  ]) {
    assert.equal(isDiscounted(invalid), false);
    assert.equal(discountPercent(invalid), 0);
    assert.equal(discountSaving(invalid), 0);
  }
});

test('demo hot deals have distinct IDs, realistic arithmetic and no digital wallet markdowns', () => {
  const sales = discountedProducts(demoProducts);
  assert.equal(sales.length, 7);
  assert.equal(new Set(sales.map((item) => item.id)).size, sales.length);
  assert.ok(sales.every((item) => item.compareAtPrice > item.price));
  assert.ok(sales.every((item) => discountPercent(item) >= 10));
  assert.ok(!sales.some((item) => item.id === 103));
  assert.deepEqual(demoProducts.filter((item) => item.compareAtPrice).length, sales.length);
  for (let i = 1; i < sales.length; i++) {
    assert.ok(discountPercent(sales[i - 1]) >= discountPercent(sales[i]));
  }
});

test('shop deals collection applies category, budget and custom sorting', () => {
  const sales = filterProducts(demoProducts, { collection: 'deals' });
  assert.deepEqual(sales.map((p) => p.id), discountedProducts(demoProducts).map((p) => p.id));
  assert.ok(sales.every(isDiscounted));
  assert.deepEqual(filterProducts(demoProducts, { collection: 'deals', category: 'monitors' }).map((x) => x.id), [104]);
  assert.ok(filterProducts(demoProducts, { collection: 'deals', budget: '100' }).every((x) => x.price <= 100));
  const cheap = filterProducts(demoProducts, { collection: 'deals', sort: 'price-low' });
  assert.deepEqual(cheap.map((p) => p.price), [...cheap].map((p) => p.price).sort((a, b) => a - b));
  assert.equal(filterProducts(demoProducts, { collection: 'featured' }).length,
    demoProducts.filter((p) => p.featured).length);
});
