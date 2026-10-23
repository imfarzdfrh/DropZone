import test from 'node:test'
import assert from 'node:assert/strict'
import { fileType, mediaFileName } from '../server/utils/product-media.ts'
import { productImages } from '../server/utils/admin-validation.ts'
import { galleryImages } from '../app/utils/productMediaClient.ts'

const png = Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0])
const jpeg = Uint8Array.from([255,216,255,224,0,16,74,70,73,70,0,0])
const webp = Uint8Array.from([82,73,70,70,4,0,0,0,87,69,66,80])

test('accepts expected image signatures but rejects spoofed HTML and SVG', () => {
  assert.equal(fileType(png), 'png')
  assert.equal(fileType(jpeg), 'jpg')
  assert.equal(fileType(webp), 'webp')
  assert.equal(fileType(new TextEncoder().encode('<svg><script>x</script></svg>')), null)
  assert.equal(fileType(new Uint8Array(3 * 1024 * 1024 + 1)), null)
})
test('uploaded media names cannot traverse directories', () => {
  assert.equal(mediaFileName('12345678-1234-1234-1234-123456789abc.webp'),
    '12345678-1234-1234-1234-123456789abc.webp')
  for (const name of ['../../etc/passwd', '../x.jpg', 'abc.svg', 'blah.png', 'A'.repeat(50)]) {
    assert.throws(() => mediaFileName(name))
  }
})
test('gallery accepts up to six images, rejects duplicates and non-http schemes', () => {
  const urls = Array.from({ length: 6 }, (_, i) => 'https://example.com/' + i + '.webp')
  assert.deepEqual(productImages(urls, ''), urls)
  assert.throws(() => productImages([...urls, 'https://example.com/7.webp'], ''))
  assert.throws(() => productImages([urls[0], urls[0]], ''))
  assert.throws(() => productImages(['javascript:alert(1)'], ''))
  assert.deepEqual(productImages(undefined, 'https://example.com/legacy.jpg'), ['https://example.com/legacy.jpg'])
  assert.deepEqual(productImages(['/api/v1/product-media/12345678-1234-1234-1234-123456789abc.png'], null),
    ['/api/v1/product-media/12345678-1234-1234-1234-123456789abc.png'])
})
test('legacy product cover works as gallery fallback', () => {
  assert.deepEqual(galleryImages([], 'https://example.com/cover.jpg'), ['https://example.com/cover.jpg'])
  assert.deepEqual(galleryImages(['https://example.com/first.jpg'], 'https://example.com/cover.jpg'), ['https://example.com/first.jpg'])
})
