<script setup lang="ts">
import { galleryImages } from '~/utils/productMediaClient'
import { catalogFallbackImage } from '~/utils/catalogImages'
const api = useCommerceApi()

const props = defineProps<{ images?: string[] | null; cover?: string | null; category?: string; title: string }>()
const images = computed(() => galleryImages(props.images, props.cover))
const selected = ref(0)
watch(images, () => { selected.value = 0 })
const active = computed(() => images.value[selected.value] || catalogFallbackImage(props.category || ''))
</script>

<template>
  <div class="dz-product-gallery">
    <div class="dz-live-detail-visual">
      <img :src="api.mediaUrl(active)" :alt="title" width="800" height="640" fetchpriority="high" decoding="async">
    </div>
    <div v-if="images.length > 1" class="dz-product-gallery-thumbs" :aria-label="'Product images: ' + title">
      <button v-for="(image, index) in images" :key="image" type="button" :aria-pressed="index === selected"
        :aria-label="title + ' - ' + (index + 1)" @click="selected = index">
        <img :src="api.mediaUrl(image)" :alt="title + ' - ' + (index + 1)" width="100" height="80" loading="lazy" decoding="async">
      </button>
    </div>
  </div>
</template>
