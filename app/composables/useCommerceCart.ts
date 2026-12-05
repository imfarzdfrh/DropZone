import type { CommerceCartResponse } from '~/types/commerce'

export function useCommerceCart() {
  const api = useCommerceApi()
  const cart = useState<CommerceCartResponse | null>('dropzone-commerce-cart', () => null)
  const busy = useState('dropzone-commerce-cart-busy', () => false)
  const initialized = useState('dropzone-commerce-cart-initialized', () => false)
  const error = useState('dropzone-commerce-cart-error', () => '')
  const revision = useState<number>('dropzone-commerce-cart-revision', () => 0)
  const identityChanging = useState('dropzone-customer-identity-changing', () => false)
  const enabled = api.enabled
  const count = computed(() => cart.value?.data.count ?? 0)

  // Drop any snapshot fetched under a previous guest/customer identity.
  // In-flight requests carry the old revision and cannot repopulate stale data.
  function invalidate() {
    revision.value += 1
    cart.value = null
    initialized.value = false
    error.value = ''
  }

  // Serialize refreshes and mutations. A second click waits for the first
  // request instead of being discarded or leaving the header/cart out of sync.
  async function acquire() {
    while (busy.value) {
      await new Promise<void>((resolve) => {
        let stop: () => void = () => {}
        stop = watch(busy, (value) => {
          if (!value) {
            stop()
            resolve()
          }
        }, { flush: 'sync' })
      })
    }
    busy.value = true
  }

  async function waitForIdle() {
    await acquire()
    busy.value = false
  }

  async function readCart(initialOnly: boolean) {
    if (!enabled || identityChanging.value) return null
    await acquire()
    // Several components can mount before the first read finishes. Recheck
    // under the lock so queued initial reads reuse that successful snapshot.
    // Explicit refreshes (checkout, retry, identity changes) never skip.
    if (identityChanging.value) {
      busy.value = false
      return null
    }
    if (initialOnly && initialized.value) {
      busy.value = false
      return cart.value
    }
    const requestRevision = revision.value
    error.value = ''
    try {
      const result = await api.fetch<CommerceCartResponse>(api.endpoint('/api/v1/cart'))
      if (requestRevision !== revision.value) return null
      cart.value = result
      initialized.value = true
      return result
    } catch (err: unknown) {
      if (requestRevision !== revision.value) return null
      // Never keep showing a previous customer's or a stale cart after a
      // failed server revalidation. The next retry restores it from Postgres.
      cart.value = null
      initialized.value = false
      error.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        'Could not load your shopping cart.'
      return null
    } finally {
      busy.value = false
    }
  }

  function refresh() {
    return readCart(false)
  }

  async function mutate(url: string, method: 'POST' | 'PUT', body: Record<string, unknown>) {
    if (!enabled) throw new Error('The live commerce cart is not enabled.')
    if (identityChanging.value) throw new Error('Your cart session changed. Please try again.')
    const intentRevision = revision.value
    await acquire()
    if (identityChanging.value || intentRevision !== revision.value) {
      busy.value = false
      throw new Error('Your cart session changed. Please try again.')
    }
    const requestRevision = revision.value
    error.value = ''
    let result: CommerceCartResponse | null = null
    let failed = false
    let failure: unknown
    try {
      const response = await api.fetch<CommerceCartResponse>(api.endpoint(url), { method, body })
      if (requestRevision !== revision.value) {
        failed = true
        failure = new Error('Your cart session changed. Refresh the cart before continuing.')
      } else {
        result = response
        cart.value = response
        initialized.value = true
      }
    } catch (err: unknown) {
      failed = true
      failure = err
      if (requestRevision === revision.value) {
        const status = (err as { statusCode?: number; data?: { statusCode?: number } })?.data?.statusCode ??
          (err as { statusCode?: number })?.statusCode
        error.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
          'Could not update your cart.'
        if (status !== 404 && status !== 409 &&
            (status === undefined || status >= 500 || status === 401 || status === 403)) {
          cart.value = null
          initialized.value = false
        }
      } else {
        failure = new Error('Your cart session changed. Refresh the cart before continuing.')
      }
    } finally {
      busy.value = false
    }
    if (failed) {
      const status = (failure as { statusCode?: number; data?: { statusCode?: number } })?.data?.statusCode ??
        (failure as { statusCode?: number })?.statusCode
      if (requestRevision === revision.value && (status === 404 || status === 409)) await refresh()
      throw failure
    }
    return result!
  }

  function add(variantId: string, quantity = 1) {
    return mutate('/api/v1/cart/items', 'POST', { variant_id: variantId, quantity })
  }
  function setQuantity(variantId: string, quantity: number) {
    return mutate('/api/v1/cart/items/' + encodeURIComponent(variantId), 'PUT', { quantity })
  }
  onMounted(() => { if (enabled && !initialized.value) void readCart(true) })
  return { cart, count, busy, error, refresh, invalidate, waitForIdle, add, setQuantity, initialized }
}
