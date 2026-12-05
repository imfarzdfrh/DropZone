import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { demoProducts } from '../app/data/demo/products.ts';
import { productHref } from '../app/utils/productRoutes.ts';
import { faTranslations } from '../app/i18n/fa.ts';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const shortcuts = [
  {
    id: 'faceit', demoId: 106, liveSlug: 'faceit-faceit-premium-1-month',
    label: 'FACEIT Premium', caption: 'FACEIT membership',
  },
  {
    id: 'psplus', demoId: 125, liveSlug: 'sony-playstation-plus-essential-1-month',
    label: 'PlayStation Plus', caption: 'PlayStation Plus plans',
  },
  {
    id: 'steam', demoId: 103, liveSlug: 'valve-steam-wallet-gift-card-usd-20',
    label: 'Steam', caption: 'Steam Wallet cards',
  },
];

test('every homepage quick card has meaningful Persian title and description', () => {
  const source = read('app/pages/index.vue');
  for (const { label, caption } of shortcuts) {
    assert.ok(faTranslations[label] && faTranslations[label] !== label, label);
    assert.ok(faTranslations[caption] && faTranslations[caption] !== caption, caption);
  }
  assert.match(source, /<strong>\{\{ t\(item\.label\) \}\}<\/strong>/);
  assert.match(source, /<small>\{\{ t\(item\.caption\) \}\}<\/small>/);
  assert.match(source, /:to="heroShortcutHref\(item\)"/);
});

test('quick cards link to real seeded products, not catalog search results', () => {
  const source = read('app/pages/index.vue');
  const seed = read('server/db/seeds/002_curated_gaming_catalog.sql');
  assert.match(source, /if \(commerceEnabled\) return `\/products\/\$\{item\.liveSlug\}`/);
  assert.doesNotMatch(source, /to:\s*['"]\/shop\?category=digital&search=/);
  for (const shortcut of shortcuts) {
    assert.ok(source.includes(`id: '${shortcut.id}'`), shortcut.id);
    assert.ok(source.includes(`demoProductId: ${shortcut.demoId}`), shortcut.id);
    assert.ok(source.includes(`liveSlug: '${shortcut.liveSlug}'`), shortcut.id);
    assert.ok(seed.includes(`('${shortcut.liveSlug}', 'digital',`),
      'Missing seeded live product: ' + shortcut.liveSlug);
  }
});

test('demo shortcuts resolve to distinct valid localized product detail pages', () => {
  const source = read('app/pages/index.vue');
  assert.match(source, /productHref\(product, locale\.value\)/);
  const links = new Set();
  for (const shortcut of shortcuts) {
    const product = demoProducts.find((p) => p.id === shortcut.demoId);
    assert.ok(product, 'Missing demo product: ' + shortcut.id);
    assert.equal(product.category, 'digital');
    assert.equal(product.kind, 'digital');
    const en = productHref(product, 'en');
    const fa = productHref(product, 'fa');
    assert.ok(en.startsWith('/product/'), en);
    assert.ok(fa.startsWith('/fa/product/'), fa);
    assert.ok(!links.has(fa), 'Duplicate shortcut destination: ' + fa);
    links.add(fa);
    if (shortcut.id === 'psplus') {
      assert.match(product.name, /PlayStation Plus/);
      assert.ok(faTranslations[product.name]);
    }
  }
});
