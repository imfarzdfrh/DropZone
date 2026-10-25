<script setup lang="ts">
import { MAX_PRODUCT_IMAGES } from '~/utils/productMediaClient'
const api = useCommerceApi()

const props = defineProps<{ modelValue: string[] }>()
const emit = defineEmits<{ 'update:modelValue': [urls: string[]] }>()
const urlInput = ref('')
const busy = ref(false)
const error = ref('')
function put(urls: string[]) { emit('update:modelValue', urls) }
function addUrl() {
  error.value = ''
  const value = urlInput.value.trim()
  try {
    const url = new URL(value)
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('Invalid')
    if (props.modelValue.length >= MAX_PRODUCT_IMAGES || props.modelValue.includes(value)) throw new Error('Limit')
    put([...props.modelValue, value]); urlInput.value = ''
  } catch { error.value = 'آدرس عکس باید HTTP/HTTPS معتبر و غیرتکراری باشد (حداکثر ۶ تصویر).' }
}
function remove(index: number) { put(props.modelValue.filter((_, i) => i !== index)) }
function move(index: number, direction: number) {
  const next = [...props.modelValue]
  const destination = index + direction
  if (destination < 0 || destination >= next.length) return
  ;[next[index], next[destination]] = [next[destination]!, next[index]!]
  put(next)
}
async function upload(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  if (!files.length) return
  error.value = ''
  if (files.length + props.modelValue.length > MAX_PRODUCT_IMAGES) {
    error.value = 'حداکثر ۶ تصویر برای هر محصول قابل ثبت است.'
    input.value = ''
    return
  }
  busy.value = true
  try {
    const result = [...props.modelValue]
    for (const file of files) {
      if (file.size > 3 * 1024 * 1024) throw new Error('بیشترین حجم هر تصویر ۳ مگابایت است.')
      const form = new FormData()
      form.append('file', file)
      const response = await api.fetch<{ data: { url: string } }>(api.endpoint('/api/v1/admin/media'), { method: 'POST', body: form })
      result.push(response.data.url)
      put([...result])
    }
  } catch (e: unknown) {
    error.value = (e as { data?: { statusMessage?: string }; message?: string }).data?.statusMessage ||
      (e as Error).message || 'آپلود عکس انجام نشد.'
  } finally {
    busy.value = false
    input.value = ''
  }
}
</script>

<template>
  <div class="dzadmin-media">
    <label class="dzadmin-media-title">گالری محصول (تصویر اول، تصویر اصلی است)</label>
    <p class="dzadmin-note">تا ۶ عکس JPG، PNG یا WebP با حجم حداکثر ۳ مگابایت؛ می‌توانی از فایل یا لینک استفاده کنی.</p>
    <div v-if="modelValue.length" class="dzadmin-gallery-grid">
      <div v-for="(url, i) in modelValue" :key="url" class="dzadmin-gallery-item">
        <img :src="url" :alt="'تصویر ' + (i + 1)" loading="lazy">
        <span v-if="i === 0" class="dzadmin-gallery-cover">تصویر اصلی</span>
        <div class="dzadmin-gallery-actions">
          <button type="button" class="dzadmin-button ghost" :disabled="busy || i === 0" :aria-label="'جابه‌جایی تصویر ' + (i + 1) + ' به جلو'" @click="move(i, -1)">↑</button>
          <button type="button" class="dzadmin-button ghost" :disabled="busy || i === modelValue.length - 1" :aria-label="'جابه‌جایی تصویر ' + (i + 1) + ' به عقب'" @click="move(i, 1)">↓</button>
          <button type="button" class="dzadmin-button ghost" :disabled="busy" :aria-label="'حذف تصویر ' + (i + 1)" @click="remove(i)">×</button>
        </div>
      </div>
    </div>
    <div v-if="modelValue.length < MAX_PRODUCT_IMAGES" class="dzadmin-gallery-add">
      <label class="dzadmin-button secondary">
        {{ busy ? 'در حال آپلود...' : '＋ آپلود تصویر' }}
        <input type="file" accept="image/png,image/jpeg,image/webp" multiple :disabled="busy" class="dzadmin-media-file" @change="upload">
      </label>
      <div class="dzadmin-gallery-link">
        <input v-model="urlInput" type="url" dir="ltr" placeholder="https://example.com/photo.webp" :disabled="busy" @keydown.enter.prevent="addUrl">
        <button type="button" class="dzadmin-button ghost" :disabled="busy" @click="addUrl">افزودن لینک</button>
      </div>
    </div>
    <p v-if="error" role="alert" class="dzadmin-notice">{{ error }}</p>
  </div>
</template>
