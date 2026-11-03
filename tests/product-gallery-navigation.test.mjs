import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PRODUCT_THUMBNAIL_WINDOW,
  gallerySwipeDirection,
  galleryThumbnailStart,
  wrapGalleryIndex,
} from '../app/utils/productGalleryNavigation.ts'

test('gallery wraps in both directions, including empty and one-image sets', () => {
  assert.equal(wrapGalleryIndex(0, 0), 0)
  assert.equal(wrapGalleryIndex(0, 1), 0)
  assert.equal(wrapGalleryIndex(1, 4), 1)
  assert.equal(wrapGalleryIndex(4, 4), 0)
  assert.equal(wrapGalleryIndex(-1, 4), 3)
  assert.equal(wrapGalleryIndex(-5, 4), 3)
})

test('thumbnail window follows active image and never extends beyond six images', () => {
  assert.equal(PRODUCT_THUMBNAIL_WINDOW, 4)
  assert.equal(galleryThumbnailStart(0, 0, 0), 0)
  assert.equal(galleryThumbnailStart(0, 0, 2), 0)
  assert.equal(galleryThumbnailStart(3, 0, 6), 0)
  assert.equal(galleryThumbnailStart(4, 0, 6), 1)
  assert.equal(galleryThumbnailStart(5, 1, 6), 2)
  assert.equal(galleryThumbnailStart(0, 2, 6), 0)
  assert.equal(galleryThumbnailStart(1, 2, 6), 1)
  assert.equal(galleryThumbnailStart(5, 99, 6), 2)
})

test('horizontal touch swipes change image without hijacking normal vertical scrolling', () => {
  assert.equal(gallerySwipeDirection(-70, 2), 'next')
  assert.equal(gallerySwipeDirection(70, -2), 'prev')
  assert.equal(gallerySwipeDirection(20, 0), null)
  assert.equal(gallerySwipeDirection(65, 70), null)
  assert.equal(gallerySwipeDirection(-50, -45), null)
})
