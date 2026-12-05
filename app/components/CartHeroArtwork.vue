<script setup lang="ts">
// Keep the original artwork available if the optimized asset is missing or
// cannot be decoded (including stale deployments or older browsers).
const primary = '/images/cart/cart-showcase.webp'
const fallback = '/images/cart/cart-showcase.png'
const source = ref(primary)
const image = ref<HTMLImageElement | null>(null)
const unavailable = ref(false)

function recover() {
  // Ignore a second notification for an earlier source before Vue patches the DOM.
  if (image.value?.getAttribute('src') !== source.value) return
  if (source.value === primary) source.value = fallback
  else unavailable.value = true
}

// SSR images can fail before Vue attaches the error listener.
onMounted(() => {
  if (image.value?.complete && image.value.naturalWidth === 0) recover()
})
</script>

<template>
  <img
    v-if="!unavailable"
    ref="image"
    :src="source"
    alt=""
    width="960"
    height="960"
    decoding="async"
    fetchpriority="low"
    @error="recover"
  >
</template>
