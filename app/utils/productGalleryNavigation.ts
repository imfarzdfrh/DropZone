/** Pure navigation helpers shared by the live product gallery and its regression tests. */
export const PRODUCT_THUMBNAIL_WINDOW = 4

/** Wrap cyclic previous/next navigation. A gallery with no images stays at zero. */
export function wrapGalleryIndex(index: number, length: number): number {
  if (!Number.isInteger(length) || length < 1) return 0
  return ((index % length) + length) % length
}

/** Keep the selected image in the four-image thumbnail window. */
export function galleryThumbnailStart(
  active: number,
  currentStart: number,
  length: number,
  count = PRODUCT_THUMBNAIL_WINDOW,
): number {
  if (length <= 0 || count <= 0) return 0
  const maxStart = Math.max(0, length - count)
  const safeActive = Math.min(Math.max(active, 0), length - 1)
  let first = Math.min(Math.max(currentStart, 0), maxStart)
  if (safeActive < first) first = safeActive
  if (safeActive >= first + count) first = safeActive - count + 1
  return Math.min(Math.max(first, 0), maxStart)
}

/** Touch gestures are horizontal only so vertical page scrolling stays available. */
export function gallerySwipeDirection(
  deltaX: number,
  deltaY: number,
): 'next' | 'prev' | null {
  if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return null
  return deltaX < 0 ? 'next' : 'prev'
}
