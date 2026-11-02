import photoList from '~/data/curatedProductPhotos.json'

export interface CuratedProductPhoto {
  slug: string
  url: string
  source: string
  author: string
  license: string
  licenseUrl: string
  provider: string
  file: string
}

const photos = new Map((photoList as CuratedProductPhoto[]).map(photo => [photo.slug, photo]))

/** Exact-SKU curated photos only: never substitute an unrelated model's photo. */
export function curatedPhoto(slug: string): CuratedProductPhoto | undefined {
  return photos.get(slug)
}

/** Preserve any uploaded product image; curated image is a fallback for new listings. */
export function productPhotoUrl(slug: string, savedImage?: string | null): string {
  return savedImage || curatedPhoto(slug)?.url || ''
}

export function productPhotoCredit(slug: string, shownUrl: string): CuratedProductPhoto | undefined {
  const photo = curatedPhoto(slug)
  return photo && shownUrl === photo.url ? photo : undefined
}
