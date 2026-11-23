<script setup lang="ts">
import { ChevronLeft, ChevronRight, Maximize2, X } from '@lucide/vue'
import { galleryImages } from '~/utils/productMediaClient'
import { productPhotoUrl, productPhotoCredit, categoryPreviewArtwork } from '~/utils/curatedProductImages'
import {
  PRODUCT_THUMBNAIL_WINDOW,
  gallerySwipeDirection,
  galleryThumbnailStart,
  wrapGalleryIndex,
} from '~/utils/productGalleryNavigation'

const props = defineProps<{
  images?: string[] | null
  cover?: string | null
  category?: string
  slug?: string
  title: string
}>()

const api = useCommerceApi()
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const images = computed(() => galleryImages(props.images, productPhotoUrl(props.slug || '', props.cover)))
const selected = ref(0)
const thumbStart = ref(0)
const direction = ref<'next' | 'prev'>('next')
const failedImages = reactive<Record<string, boolean>>({})
const lightbox = ref<HTMLDialogElement | null>(null)
const zoomButton = ref<HTMLButtonElement | null>(null)

const active = computed(() => images.value[selected.value] || '')
const imageSource = computed(() => api.mediaUrl(active.value))
const credit = computed(() => productPhotoCredit(props.slug || '', active.value))
const photoCount = computed(() => `${String(selected.value + 1).padStart(2, '0')} / ${String(images.value.length).padStart(2, '0')}`)
const visibleThumbs = computed(() => images.value.slice(thumbStart.value, thumbStart.value + PRODUCT_THUMBNAIL_WINDOW)
  .map((url, i) => ({ url, index: thumbStart.value + i })))
const canNavigate = computed(() => images.value.length > 1)

function select(index: number, move?: 'next' | 'prev') {
  if (!images.value.length) return
  const next = wrapGalleryIndex(index, images.value.length)
  if (next === selected.value) return
  direction.value = move || (next > selected.value ? 'next' : 'prev')
  selected.value = next
  thumbStart.value = galleryThumbnailStart(next, thumbStart.value, images.value.length)
}
function previous() { select(selected.value - 1, 'prev') }
function next() { select(selected.value + 1, 'next') }
function pageThumbnails(amount: number) {
  const max = Math.max(0, images.value.length - PRODUCT_THUMBNAIL_WINDOW)
  thumbStart.value = Math.min(max, Math.max(0, thumbStart.value + amount))
}
function markFailed(url: string) { failedImages[url] = true }

function reset() {
  selected.value = 0
  thumbStart.value = 0
  if (lightbox.value?.open) lightbox.value.close()
}
watch(images, reset)
watch(() => props.slug, reset)

let startX: number | null = null
let startY: number | null = null
function onTouchStart(event: TouchEvent) {
  const touch = event.changedTouches[0]
  startX = touch?.clientX ?? null
  startY = touch?.clientY ?? null
}
function onTouchEnd(event: TouchEvent) {
  const touch = event.changedTouches[0]
  if (!touch || startX === null || startY === null) return
  const swipe = gallerySwipeDirection(touch.clientX - startX, touch.clientY - startY)
  startX = null
  startY = null
  if (!canNavigate.value) return
  if (swipe === 'next') next()
  if (swipe === 'prev') previous()
}
function onTouchCancel() { startX = null; startY = null }

function openLightbox() {
  if (active.value && !failedImages[active.value]) lightbox.value?.showModal()
}
function closeLightbox() { lightbox.value?.close() }
function onLightboxClick(event: MouseEvent) {
  if (event.target === lightbox.value) closeLightbox()
}
function restoreZoomFocus() { zoomButton.value?.focus() }
</script>

<template>
  <section class="dz-product-gallery" :aria-label="fa ? 'گالری تصاویر محصول' : 'Product image gallery'">
    <div
      class="dz-gallery-stage"
      role="group"
      tabindex="0"
      :aria-label="fa ? 'تصاویر ' + title + '؛ با کلیدهای جهت‌دار جابه‌جا شوید' : title + ' images; use arrow keys to browse'"
      @keydown.left.prevent.stop="previous"
      @keydown.right.prevent.stop="next"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
      @touchcancel.passive="onTouchCancel"
    >
      <span v-if="images.length > 1" class="dz-gallery-count" dir="ltr" aria-live="polite">{{ photoCount }}</span>
      <button
        v-if="canNavigate"
        type="button"
        class="dz-gallery-arrow dz-gallery-previous"
        :aria-label="fa ? 'تصویر قبلی' : 'Previous image'"
        @click="previous"
      ><ChevronLeft :size="23" :stroke-width="1.7" aria-hidden="true" /></button>

      <div class="dz-gallery-frame">
        <button
          ref="zoomButton"
          type="button"
          class="dz-gallery-zoom"
          :disabled="!active || !!failedImages[active]"
          :aria-label="fa ? 'نمایش بزرگ تصویر ' + (selected + 1) : 'Enlarge image ' + (selected + 1)"
          @click="openLightbox"
        >
          <Transition :name="direction === 'next' ? 'dz-gallery-next' : 'dz-gallery-prev'" mode="out-in">
            <img
              v-if="active && !failedImages[active]"
              :key="active"
              class="dz-gallery-product-image"
              :src="imageSource"
              :alt="title + ' — ' + (selected + 1)"
              width="800"
              height="640"
              :fetchpriority="selected === 0 ? 'high' : 'auto'"
              decoding="async"
              @error="markFailed(active)"
            >
            <span v-else :key="'missing:' + active" class="dz-gallery-missing dz-gallery-illustrative">
              <img :src="categoryPreviewArtwork(category || '')" alt="" aria-hidden="true" width="220" height="170">
              <small>{{ fa ? 'تصویر نمادین دسته‌بندی؛ تصویر واقعی این مدل هنوز در دسترس نیست' : 'Category illustration — exact-model photo pending' }}</small>
            </span>
          </Transition>
          <span v-if="active && !failedImages[active]" class="dz-gallery-zoom-hint" aria-hidden="true">
            <Maximize2 :size="18" :stroke-width="1.7" />
          </span>
        </button>
      </div>

      <button
        v-if="canNavigate"
        type="button"
        class="dz-gallery-arrow dz-gallery-next-button"
        :aria-label="fa ? 'تصویر بعدی' : 'Next image'"
        @click="next"
      ><ChevronRight :size="23" :stroke-width="1.7" aria-hidden="true" /></button>
    </div>

    <div v-if="canNavigate" class="dz-gallery-thumbnails">
      <button
        v-if="images.length > PRODUCT_THUMBNAIL_WINDOW"
        type="button"
        class="dz-gallery-rail-arrow"
        :disabled="thumbStart === 0"
        :aria-label="fa ? 'تصاویر بندانگشتی قبلی' : 'Previous thumbnails'"
        @click="pageThumbnails(-1)"
      ><ChevronLeft :size="21" aria-hidden="true" /></button>

      <div class="dz-product-gallery-thumbs flex flex-wrap gap-2.5" role="group" :aria-label="fa ? 'انتخاب تصویر محصول' : 'Choose product image'">
        <button
          v-for="thumb in visibleThumbs"
          :key="thumb.url"
          class="dz-gallery-thumb"
          type="button"
          :aria-pressed="thumb.index === selected"
          :aria-label="(fa ? 'نمایش تصویر ' : 'Show image ') + (thumb.index + 1) + ' ' + title"
          @click="select(thumb.index)"
        >
          <img
            v-if="!failedImages[thumb.url]"
            :src="api.mediaUrl(thumb.url)"
            :alt="''"
            width="144"
            height="120"
            loading="lazy"
            decoding="async"
            @error="markFailed(thumb.url)"
          >
          <span v-else class="dz-gallery-thumb-missing">{{ fa ? 'بدون عکس' : 'No image' }}</span>
        </button>
      </div>

      <button
        v-if="images.length > PRODUCT_THUMBNAIL_WINDOW"
        type="button"
        class="dz-gallery-rail-arrow"
        :disabled="thumbStart >= images.length - PRODUCT_THUMBNAIL_WINDOW"
        :aria-label="fa ? 'تصاویر بندانگشتی بعدی' : 'Next thumbnails'"
        @click="pageThumbnails(1)"
      ><ChevronRight :size="21" aria-hidden="true" /></button>
    </div>

    <p v-if="credit && !failedImages[active]" class="dz-live-photo-credit">
      {{ fa ? 'منبع تصویر:' : 'Photo by:' }}
      <a :href="credit.source" target="_blank" rel="noopener noreferrer">{{ credit.author }} / {{ credit.provider }}</a>
      <template v-if="credit.licenseUrl"> · <a :href="credit.licenseUrl" target="_blank" rel="noopener noreferrer">{{ credit.license }}</a></template>
      <template v-else> · {{ credit.license }}</template>
    </p>

    <dialog
      ref="lightbox"
      class="dz-gallery-lightbox"
      :aria-label="fa ? 'نمایش تمام‌صفحه تصاویر محصول' : 'Fullscreen product photos'"
      @click="onLightboxClick"
      @close="restoreZoomFocus"
      @keydown.left.prevent.stop="previous"
      @keydown.right.prevent.stop="next"
    >
      <div class="dz-gallery-lightbox-inner" dir="ltr">
        <button type="button" class="dz-gallery-lightbox-close" :aria-label="fa ? 'بستن تصویر' : 'Close image'" @click="closeLightbox">
          <X :size="23" aria-hidden="true" />
        </button>
        <button v-if="canNavigate" type="button" class="dz-gallery-lightbox-nav dz-gallery-lightbox-prev" :aria-label="fa ? 'تصویر قبلی' : 'Previous image'" @click="previous">
          <ChevronLeft :size="26" aria-hidden="true" />
        </button>
        <img v-if="active && !failedImages[active]" class="dz-gallery-lightbox-image" :src="imageSource" :alt="title + ' — ' + (selected + 1)">
        <span v-else class="dz-gallery-lightbox-message">{{ fa ? 'تصویر در دسترس نیست' : 'Image unavailable' }}</span>
        <button v-if="canNavigate" type="button" class="dz-gallery-lightbox-nav dz-gallery-lightbox-next" :aria-label="fa ? 'تصویر بعدی' : 'Next image'" @click="next">
          <ChevronRight :size="26" aria-hidden="true" />
        </button>
        <span class="dz-gallery-lightbox-count" dir="ltr">{{ photoCount }}</span>
      </div>
    </dialog>
  </section>
</template>
