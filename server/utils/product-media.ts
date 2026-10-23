import { createError } from 'h3'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { resolve, isAbsolute } from 'node:path'

const MAX_FILE_BYTES = 3 * 1024 * 1024
export const MAX_PRODUCT_IMAGES = 6
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp)$/

export function fileType(data: Uint8Array): 'jpg' | 'png' | 'webp' | null {
  if (data.length < 12 || data.length > MAX_FILE_BYTES) return null
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'jpg'
  if (data.slice(0,8).every((v,i) => v === [137,80,78,71,13,10,26,10][i]) &&
      data[12] === 73 && data[13] === 72 && data[14] === 68 && data[15] === 82) return 'png'
  if (String.fromCharCode(...data.slice(0,4)) === 'RIFF' &&
      String.fromCharCode(...data.slice(8,12)) === 'WEBP') return 'webp'
  return null
}

export function mediaFileName(name: string): string {
  if (!ID_PATTERN.test(name)) throw createError({ statusCode: 404, statusMessage: 'Image not found' })
  return name
}

export function mediaDirectory(): string {
  const configured = process.env.DROPZONE_UPLOAD_DIR
  if (!configured && process.env.NODE_ENV === 'production') {
    throw createError({ statusCode: 503, statusMessage: 'Product media storage is not configured' })
  }
  if (configured && !isAbsolute(configured)) {
    throw createError({ statusCode: 503, statusMessage: 'DROPZONE_UPLOAD_DIR must be an absolute path' })
  }
  return configured || resolve(process.cwd(), '.data/product-media')
}

export async function saveProductImage(bytes: Uint8Array): Promise<string> {
  const type = fileType(bytes)
  if (!type) throw createError({ statusCode: 415, statusMessage: 'Only JPEG, PNG, or WebP images up to 3 MB are accepted' })
  const name = randomUUID() + '.' + type
  const directory = mediaDirectory()
  await mkdir(directory, { recursive: true, mode: 0o700 })
  await writeFile(resolve(directory, name), bytes, { flag: 'wx', mode: 0o600 })
  return '/api/v1/product-media/' + name
}

export async function readProductImage(name: string): Promise<Buffer> {
  mediaFileName(name)
  try {
    const buffer = await readFile(resolve(mediaDirectory(), name))
    if (!fileType(buffer)) throw new Error('Invalid image')
    return buffer
  } catch {
    throw createError({ statusCode: 404, statusMessage: 'Image not found' })
  }
}
