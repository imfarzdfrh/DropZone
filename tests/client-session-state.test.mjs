import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import ts from 'typescript'

const source = readFileSync(new URL('../app/composables/useAccount.ts', import.meta.url), 'utf8')
const start = source.indexOf('export function useAccount()')
assert.ok(start >= 0)
const executable = ts.transpileModule(source.slice(start).replace('export function useAccount()', 'function useAccount()'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText

function deferred() {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}
const identity = id => ({ data: { id, email: id + '@example.test', full_name: id, created_at: '2026-01-01', email_verified: true } })
function setup(fetch) {
  const states = new Map()
  const events = []
  const cart = {
    invalidate: () => { events.push('invalidate') },
    waitForIdle: async () => { events.push('idle') },
    refresh: async () => { events.push('refresh') },
  }
  const context = {
    useState: (key, initial) => {
      if (!states.has(key)) states.set(key, { value: initial() })
      return states.get(key)
    },
    useRuntimeConfig: () => ({ public: { commerceCatalogEnabled: true, customerAuthEnabled: true } }),
    useCommerceApi: () => ({ endpoint: path => path, fetch }),
    useCommerceCart: () => cart,
    useWishlist: () => ({ favorites: { value: [] } }),
    computed: getter => ({ get value() { return getter() } }),
    onMounted: () => {},
  }
  return { account: runInNewContext(executable + '\nuseAccount()', context), events, states }
}

test('older account reads cannot overwrite a newer session response', async () => {
  const older = deferred()
  const newer = deferred()
  const pending = [older, newer]
  const { account } = setup(() => pending.shift().promise)
  const first = account.refreshSession()
  const second = account.refreshSession()
  newer.resolve(identity('second'))
  await second
  older.resolve(identity('first'))
  await first
  assert.equal(account.user.value.id, 'second')
})

test('logout invalidates pending account reads and drains cart work first', async () => {
  const old = deferred()
  let reads = 0
  let events
  const harness = setup(path => {
    if (path.endsWith('/session')) return reads++ === 0 ? Promise.resolve(identity('first')) : old.promise
    if (path.endsWith('/logout')) {
      assert.equal(events.at(-1), 'idle')
      return Promise.resolve({ ok: true })
    }
    throw new Error('Unexpected request')
  })
  events = harness.events
  const { account } = harness
  await account.refreshSession()
  const stale = account.refreshSession()
  await account.signOut()
  old.resolve(identity('first'))
  await stale
  assert.equal(account.user.value, null)
  assert.equal(account.emailVerified.value, false)
})

test('cart blocks new requests while the shared identity transition is active', () => {
  const cart = readFileSync(new URL('../app/composables/useCommerceCart.ts', import.meta.url), 'utf8')
  assert.match(cart, /dropzone-customer-identity-changing/)
  assert.match(cart, /if \(!enabled \|\| identityChanging.value\) return null/)
  assert.match(cart, /if \(identityChanging.value \|\| intentRevision !== revision.value\)/)
  assert.match(cart, /async function waitForIdle\(\)/)
})
