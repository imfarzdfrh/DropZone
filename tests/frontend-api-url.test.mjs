import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// Works across Node 22 patch releases (native .ts loading is not universal).
const source = await readFile(new URL('../app/utils/commerceApiUrl.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { commerceApiUrl, commerceMediaUrl } = await import(
  'data:text/javascript;base64,' + Buffer.from(compiled).toString('base64')
);

test('local demo/legacy API paths remain relative without a backend host', () => {
  assert.equal(commerceApiUrl('/api/v1/products'), '/api/v1/products');
  assert.equal(commerceApiUrl('/api/v1/cart/items', ''), '/api/v1/cart/items');
});

test('external API origins and same-origin proxy prefixes are normalized', () => {
  assert.equal(commerceApiUrl('/api/v1/products', 'https://api.example.com/'), 'https://api.example.com/api/v1/products');
  assert.equal(commerceApiUrl('/api/v1/products', 'https://api.example.com/commerce/'), 'https://api.example.com/commerce/api/v1/products');
  assert.equal(commerceApiUrl('/api/v1/products', '/commerce/'), '/commerce/api/v1/products');
});

test('only v1 endpoints are accepted, without unsafe URL bases', () => {
  assert.throws(() => commerceApiUrl('https://untrusted.example/products', ''));
  assert.throws(() => commerceApiUrl('/admin/auth', ''));
  assert.throws(() => commerceApiUrl('/api/v1/products', 'javascript:alert(1)'));
  assert.throws(() => commerceApiUrl('/api/v1/products', '//untrusted.example'));
  assert.throws(() => commerceApiUrl('/api/v1/products', 'https://user:pass@api.example.com'));
});

test('API-hosted media moves with the server; demo assets and CDN URLs do not', () => {
  assert.equal(commerceMediaUrl('/api/v1/product-media/photo.webp', 'https://api.example.com'), 'https://api.example.com/api/v1/product-media/photo.webp');
  assert.equal(commerceMediaUrl('/images/catalog/setup.svg', 'https://api.example.com'), '/images/catalog/setup.svg');
  assert.equal(commerceMediaUrl('https://cdn.example.com/a.webp', 'https://api.example.com'), 'https://cdn.example.com/a.webp');
  assert.equal(commerceMediaUrl(null, 'https://api.example.com'), '');
});
