import type { CommerceCartResponse } from '~/types/commerce'

export function useCommerceCart() {
  const api = useCommerceApi()
  const cart = useState<CommerceCartResponse | null>('dropzone-commerce-cart', () => null)
  const busy = useState('dropzone-commerce-cart-busy', () => false)
  const initialized = useState('dropzone-commerce-cart-initialized', () => false)
  const error = useState('dropzone-commerce-cart-error', () => '')
  const enabled = api.enabled
  const count = computed(() => cart.value?.data.count ?? 0)

  async function refresh() {
    if (!enabled || busy.value) return
    busy.value = true
    error.value = ''
    try {
      cart.value = await api.fetch<CommerceCartResponse>(api.endpoint('/api/v1/cart'))
      initialized.value = true
    } catch (err: unknown) {
      error.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        'Could not load your shopping cart.'
    } finally {
      busy.value = false
    }
  }

  async function mutate(url: string, method: 'POST' | 'PUT', body: Record<string, unknown>) {
    if (busy.value) throw new Error('Cart is already updating')
    busy.value = true
    error.value = ''
    try {
      const result = await api.fetch<CommerceCartResponse>(api.endpoint(url), { method, body })
      cart.value = result
      initialized.value = true
      return result
    } catch (err: unknown) {
      error.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        'Could not update your cart.'
      throw err
    } finally {
      busy.value = false
    }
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
