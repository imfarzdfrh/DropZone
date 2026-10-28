import type { CustomerOrdersResponse } from '~/types/customerOrders'

/**
 * Session-scoped, never persisted in browser storage.
 * A stale response cannot repopulate another user's dashboard after sign out.
 */
export function useCustomerOrders() {
  const account = useAccount()
  const api = useCommerceApi()
  const ownerId = useState('dz-customer-orders-owner', () => '')
  const response = useState<CustomerOrdersResponse | null>('dz-customer-orders-data', () => null)
  const loading = useState('dz-customer-orders-loading', () => false)
  const error = useState('dz-customer-orders-error', () => false)
  const pendingPage = useState('dz-customer-orders-pending-page', () => 0)
  const generation = useState('dz-customer-orders-generation', () => 0)

  const data = computed(() =>
    account.isReal && ownerId.value && account.user.value?.id === ownerId.value
      ? response.value : null,
  )
  function clear() {
    generation.value++
    ownerId.value = ''
    response.value = null
    error.value = false
    loading.value = false
    pendingPage.value = 0
  }

  async function refresh(page = 1) {
    const id = account.user.value?.id
    if (!account.isReal || !id) {
      clear()
      return
    }
    if (!Number.isInteger(page) || page < 1 || page > 9999) return
    if (loading.value && ownerId.value === id && pendingPage.value === page) return
    if (ownerId.value !== id) {
      clear()
      ownerId.value = id
    }
    const version = ++generation.value
    loading.value = true
    error.value = false
    pendingPage.value = page
    try {
      const result = await api.fetch<CustomerOrdersResponse>(
        api.endpoint('/api/v1/customer/orders?page=' + page),
      )
      if (generation.value !== version || account.user.value?.id !== id) return
      response.value = result
    } catch {
      if (generation.value !== version || account.user.value?.id !== id) return
      error.value = true
      response.value = null // Never show a misleading empty/zero history on network failures.
    } finally {
      if (generation.value === version) {
        loading.value = false
        pendingPage.value = 0
      }
    }
  }

  onMounted(() => {
    watch(
      [account.initialized, account.loading, () => account.user.value?.id],
      ([initialized, accountLoading, id]) => {
        if (!account.isReal || !id) {
          clear()
        } else if (initialized && !accountLoading && ownerId.value !== id) {
          void refresh(1)
        } else if (initialized && !accountLoading && !loading.value &&
                   response.value && response.value.pagination.page !== 1) {
          // When the dashboard mounts after order pagination, always return to
          // page one: the "recent orders" preview must never show page two.
          void refresh(1)
        } else if (initialized && !accountLoading && !response.value && !loading.value && !error.value) {
          void refresh(1)
        }
      },
      { immediate: true },
    )
  })

  return { data, loading, error, refresh, clear }
}
