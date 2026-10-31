import type { CommerceCartResponse } from '~/types/commerce'

export function useCommerceCart() {
  const api = useCommerceApi()
  const cart = useState<CommerceCartResponse | null>('dropzone-commerce-cart', () => null)
  const busy = useState('dropzone-commerce-cart-busy', () => false)
  const initialized = useState('dropzone-commerce-cart-initialized', () => false)
  const error = useState('dropzone-commerce-cart-error', () => '')
  const enabled = api.enabled
  const count = computed(() => cart.value?.data.count ?? 0)

  // Serialize refreshes and mutations. A second click waits for the first
  // request instead of being discarded or leaving the header/cart out of sync.
  async function acquire() {
    while (busy.value) {
      await new Promise<void>((resolve) => {
        const stop = watch(busy, (value) => {
          if (!value) {
            stop()
            resolve()
          }
        }, { flush: 'sync' })
      })
    }
    busy.value = true
  }

  async function refresh() {
    if (!enabled) return null
    await acquire()
    error.value = ''
    try {
      const result = await api.fetch<CommerceCartResponse>(api.endpoint('/api/v1/cart'))
      cart.value = result
      initialized.value = true
      return result
    } catch (err: unknown) {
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

  async function mutate(url: string, method: 'POST' | 'PUT', body: Record<string, unknown>) {
    if (!enabled) throw new Error('The live commerce cart is not enabled.')
    await acquire()
    error.value = ''
    let result: CommerceCartResponse | null = null
    let failed = false
    let failure: unknown
    try {
      result = await api.fetch<CommerceCartResponse>(api.endpoint(url), { method, body })
      cart.value = result
      initialized.value = true
    } catch (err: unknown) {
      failed = true
      failure = err
      const status = (err as { statusCode?: number; data?: { statusCode?: number } })?.data?.statusCode ??
        (err as { statusCode?: number })?.statusCode
      error.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        'Could not update your cart.'
      if (status === 404 || status === 409) {
        // Stock or cart contents may have changed on the server; refresh the
        // authoritative snapshot after releasing the mutation lock.
      } else if (status === undefined || status >= 500 || status === 401 || status === 403) {
        cart.value = null
        initialized.value = false
      }
    } finally {
      busy.value = false
    }
    if (failed) {
      const status = (failure as { statusCode?: number; data?: { statusCode?: number } })?.data?.statusCode ??
        (failure as { statusCode?: number })?.statusCode
      if (status === 404 || status === 409) await refresh()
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
  onMounted(() => { if (enabled && !initialized.value) void refresh() })
  return { cart, count, busy, error, refresh, add, setQuantity, initialized }
}
