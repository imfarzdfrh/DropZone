import type { CommerceProduct } from '~/types/commerce'

type SavedCommerceItem = Pick<CommerceProduct, 'id' | 'slug' | 'title_fa' | 'title_en' | 'image_url'>
const storageKey = 'dropzone-commerce-wishlist-v1'

export function useCommerceWishlist() {
  const items = useState<SavedCommerceItem[]>('dropzone-commerce-wishlist', () => [])
  const ready = useState('dropzone-commerce-wishlist-ready', () => false)

  onMounted(() => {
    if (ready.value) return
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]')
      if (Array.isArray(stored)) {
        items.value = stored.filter((item): item is SavedCommerceItem =>
          !!item && typeof item.id === 'string' && typeof item.slug === 'string' &&
          typeof item.title_fa === 'string' && (item.title_en === null || typeof item.title_en === 'string') &&
          (item.image_url === null || typeof item.image_url === 'string'),
        )
      }
    } catch {
      items.value = []
    }
    ready.value = true
  })

  function isFavorite(id: string) {
    return items.value.some((item) => item.id === id)
  }

  function toggleFavorite(product: CommerceProduct) {
    items.value = isFavorite(product.id)
      ? items.value.filter((item) => item.id !== product.id)
      : [...items.value, { id: product.id, slug: product.slug, title_fa: product.title_fa, title_en: product.title_en, image_url: product.image_url }]
    if (import.meta.client) {
      try { localStorage.setItem(storageKey, JSON.stringify(items.value)) } catch { /* Local storage unavailable. */ }
    }
  }

  function removeFavorite(id: string) {
    items.value = items.value.filter((item) => item.id !== id)
    if (import.meta.client) {
      try { localStorage.setItem(storageKey, JSON.stringify(items.value)) } catch { /* Local storage unavailable. */ }
    }
  }

  return { items, isFavorite, toggleFavorite, removeFavorite }
}
