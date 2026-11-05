import photoList from '../../app/data/curatedProductPhotos.json'

interface SourcePhoto {
  slug: string
  url: string
  source: string
  author: string
  license: string
  licenseUrl: string
  provider: string
}

const curated = new Map<string, SourcePhoto>()
for (const record of photoList as SourcePhoto[]) {
  // Manufacturer-supplied images require separate permission. Exclude them here.
  if (record.provider !== 'Wikimedia Commons' ||
      !/^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//.test(record.url) ||
      !/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(record.source) ||
      !/^https:\/\/creativecommons\.org\/(licenses|publicdomain)\//.test(record.licenseUrl) ||
      !/^(CC BY(?:-SA)?(?: [234]\.0)?|CC0 1\.0|Public Domain)/.test(record.license) ||
      !record.author) continue
  curated.set(record.slug, record)
}

/** Exact slug-to-image allowlist, not a fuzzy match. The admin still approves each image. */
export function trustedCuratedPhoto(slug: string, url: string): SourcePhoto | undefined {
  const match = curated.get(slug)
  return match?.url === url ? match : undefined
}

export function trustedCuratedCount(): number {
  return curated.size
}
