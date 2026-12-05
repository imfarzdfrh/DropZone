import test from 'node:test'
import assert from 'node:assert/strict'
import {
  REQUIRED_TABLES, REQUIRED_COLUMNS, assessPhase1Schema, assessPhase1Catalog,
} from '../scripts/phase1-checks.mjs'

test('Phase 1 preflight requires migrations 001-007, including cart ownership and profile fields', () => {
  const complete = assessPhase1Schema(REQUIRED_TABLES, REQUIRED_COLUMNS)
  assert.equal(complete.ready, true)
  assert.deepEqual(complete.missing_tables, [])
  assert.deepEqual(complete.missing_columns, [])
  const partial = assessPhase1Schema(
    REQUIRED_TABLES.filter(name => name !== 'commerce_customer_action_tokens'),
    REQUIRED_COLUMNS.filter(name => name !== 'commerce_cart_sessions.customer_id'),
  )
  assert.equal(partial.ready, false)
  assert.deepEqual(partial.missing_tables, ['commerce_customer_action_tokens'])
  assert.deepEqual(partial.missing_columns, ['commerce_cart_sessions.customer_id'])
})

test('A zero-price or out-of-stock catalogue is not mistaken for sellable stock', () => {
  const blocked = assessPhase1Catalog({
    published_products: 122,
    in_stock_products: 1,
    priced_in_stock_products: 0,
    unpriced_in_stock_products: 1,
    products_without_cover: 104,
    catalog_candidates: 0,
  })
  assert.equal(blocked.published_products, 122)
  assert.equal(blocked.has_candidates, false)
  assert.equal(blocked.manual_product_approval_required, true)
  const possible = assessPhase1Catalog({
    published_products: 122,
    in_stock_products: 2,
    priced_in_stock_products: 1,
    unpriced_in_stock_products: 1,
    products_without_cover: 104,
    catalog_candidates: 1,
  })
  assert.equal(possible.has_candidates, true)
  assert.equal(possible.manual_product_approval_required, true,
    'Automated checks must never claim product prices, rights or fulfillment are approved')
})

test('preflight rejects incomplete authentication, recovery and inventory schemas', () => {
  const absentTables = ['commerce_admin_sessions', 'commerce_orders']
  const absentColumns = ['commerce_customer_credentials.password_hash',
    'commerce_customer_sessions.revoked_at', 'commerce_customer_action_tokens.consumed_at',
    'commerce_product_variants.stock_reserved']
  const result = assessPhase1Schema(
    REQUIRED_TABLES.filter(name => !absentTables.includes(name)),
    REQUIRED_COLUMNS.filter(name => !absentColumns.includes(name)),
  )
  assert.equal(result.ready, false)
  assert.deepEqual(result.missing_tables, absentTables)
  assert.deepEqual(result.missing_columns, absentColumns)
})
