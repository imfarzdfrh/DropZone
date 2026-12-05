import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { cheapestAvailableVariant, formatToman } from '../app/utils/commerce.ts'
import { formatLocalizedNumber } from '../app/utils/numberFormat.ts'
import { formatCustomerOrderAmount } from '../app/utils/customerOrderDisplay.ts'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const sku = (id, price, sale, stock = 1) => ({
  id, price_toman: price, sale_price_toman: sale, available_units: stock,
})

test('one-pass variant selection preserves exact integer prices, stock and stable ties', () => {
  const variants = Object.freeze([
    sku('sold-out', '1', null, 0),
    sku('regular', '9007199254740993002', null),
    sku('first-cheapest', '9007199254740993009', '9007199254740993001'),
    sku('equal-price', '9007199254740993001', null),
  ])
  assert.equal(cheapestAvailableVariant(variants)?.id, 'first-cheapest')
  assert.equal(cheapestAvailableVariant([]), undefined)
  assert.equal(cheapestAvailableVariant([variants[0]]), undefined)
  assert.equal(cheapestAvailableVariant([sku('only', '100', null)])?.id, 'only')
  assert.equal(variants[0].id, 'sold-out')
})

test('number formatters preserve FA/EN and BigInt precision', () => {
  const amount = '9007199254740993001'
  for (const locale of ['fa', 'en']) {
    const expected = new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(BigInt(amount))
    assert.equal(formatToman(amount, locale), expected)
    assert.equal(formatCustomerOrderAmount(amount, locale), expected)
    assert.equal(formatLocalizedNumber(23, locale), new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(23))
  }
  assert.equal(formatToman('invalid', 'en'), 'Price unavailable')
  assert.equal(formatCustomerOrderAmount('invalid', 'fa'), '—')
})

test('product cards and wishlist share variant selection while deals keep the advertised SKU', () => {
  for (const path of ['app/components/commerce/CommerceProductCard.vue', 'app/pages/account/wishlist.vue']) {
    const source = read(path)
    assert.match(source, /cheapestAvailableVariant\(detail\.data\.variants\)/)
    assert.match(source, /await commerceCart\.add\(variant\.id\)/)
    assert.doesNotMatch(source, /available\.sort/)
  }
  assert.match(read('app/components/commerce/CommerceDealCard.vue'), /await commerceCart\.add\(props\.product\.variant_id\)/)
})

test('motion batches skip covered subtrees and retain reduced-motion and detach guards', () => {
  const source = read('app/plugins/motion.client.ts')
  assert.match(source, /const rootSet = new Set\(roots\)/)
  assert.match(source, /rootSet\.has\(document\)/)
  assert.match(source, /rootSet\.has\(parent\)/)
  assert.match(source, /if \(node\.isConnected\) continue/)
  assert.match(source, /if \(root instanceof Element && !root\.isConnected\) continue/)
  assert.match(source, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)/)
  assert.match(source, /motionPreference\.matches/)
  assert.match(source, /ambient\.unobserve/)
  assert.match(source, /reveal\.unobserve/)
})
