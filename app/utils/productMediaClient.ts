export const MAX_PRODUCT_IMAGES = 6

export function galleryImages(images: string[] | null | undefined, cover: string | null | undefined): string[] {
  const filtered = Array.isArray(images) ? images.filter((url): url is string => typeof url === 'string' && url.length > 0) : []
  return filtered.length ? filtered : cover ? [cover] : []
}
