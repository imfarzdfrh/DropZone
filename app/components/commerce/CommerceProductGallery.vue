<script setup lang="ts">
import { galleryImages } from '~/utils/productMediaClient'
import { productPhotoUrl, productPhotoCredit } from '~/utils/curatedProductImages'
const api = useCommerceApi()

const props = defineProps<{ images?: string[] | null; cover?: string | null; category?: string; slug?: string; title: string }>()
const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const images = computed(() => galleryImages(props.images, productPhotoUrl(props.slug || '', props.cover)))
const selected = ref(0)
watch(images, () => { selected.value = 0 })
const active = computed(() => images.value[selected.value] || '')
const imageFailed = ref(false)
watch(active, () => { imageFailed.value = false })
const credit = computed(() => productPhotoCredit(props.slug || '', active.value))
</script>

<template>
  <div class="dz-product-gallery">
    <div class="dz-live-detail-visual">
      <img v-if="active && !imageFailed" :src="api.mediaUrl(active)" :alt="title" width="800" height="640" fetchpriority="high" decoding="async" @error="imageFailed = true">
      <span v-else class="dz-live-photo-missing">{{ fa ? 'تصویر واقعی این مدل در حال تکمیل است' : 'Model photo coming soon' }}</span>
    </div>
    <p v-if="credit && !imageFailed" class="dz-live-photo-credit">
      {{ fa ? 'منبع تصویر:' : 'Photo by:' }}
      <a :href="credit.source" target="_blank" rel="noopener noreferrer">{{ credit.author }} / {{ credit.provider }}</a>
      <template v-if="credit.licenseUrl"> · <a :href="credit.licenseUrl" target="_blank" rel="noopener noreferrer">{{ credit.license }}</a></template>
      <template v-else> · {{ credit.license }}</template>
    </p>
    <div v-if="images.length > 1" class="dz-product-gallery-thumbs" :aria-label="'Product images: ' + title">
      <button v-for="(image, index) in images" :key="image" type="button" :aria-pressed="index === selected"
        :aria-label="title + ' - ' + (index + 1)" @click="selected = index">
        <img :src="api.mediaUrl(image)" :alt="title + ' - ' + (index + 1)" width="100" height="80" loading="lazy" decoding="async">
      </button>
    </div>
  </div>
</template>
