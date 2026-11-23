<script setup lang="ts">
import { MAX_PRODUCT_IMAGES } from '~/utils/productMediaClient'
import { curatedPhoto } from '~/utils/curatedProductImages'

const api = useCommerceApi()
const props = withDefaults(defineProps<{
  modelValue: string[]
  productSlug?: string
  disabled?: boolean
}>(), { productSlug: '', disabled: false })
const emit = defineEmits<{
  'update:modelValue': [urls: string[]]
  'busy-change': [busy: boolean]
}>()

const urlInput = ref('')
const busy = ref(false)
const error = ref('')
const failedImages = ref<Record<string, boolean>>({})
const suggested = computed(() => curatedPhoto(props.productSlug))
const canSuggest = computed(() => suggested.value && !props.modelValue.includes(suggested.value.url))
const atLimit = computed(() => props.modelValue.length >= MAX_PRODUCT_IMAGES)
const locked = computed(() => busy.value || props.disabled)

function put(urls: string[]) { emit('update:modelValue', urls) }
function addUrl() {
  if (locked.value) return
  error.value = ''
  const value = urlInput.value.trim()
  try {
    const url = new URL(value)
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('Invalid URL')
    if (atLimit.value || props.modelValue.includes(value)) throw new Error('Limit')
    put([...props.modelValue, value])
    urlInput.value = ''
  } catch { error.value = 'آدرس عکس معتبر و غیرتکراری وارد کن (حداکثر ۶ عکس).' }
}
function addSuggested() {
  if (locked.value || !suggested.value) return
  if (atLimit.value) { error.value = 'برای انتخاب عکس پیشنهادی ابتدا یک تصویر را حذف کن.'; return }
  error.value = ''
  put([suggested.value.url, ...props.modelValue])
}
function remove(index: number) {
  if (!locked.value) put(props.modelValue.filter((_, i) => i !== index))
}
function setCover(index: number) {
  if (locked.value || index === 0) return
  const next = [...props.modelValue]
  const [selected] = next.splice(index, 1)
  if (selected) { next.unshift(selected); put(next) }
}
function move(index: number, direction: number) {
  if (locked.value) return
  const next = [...props.modelValue]
  const destination = index + direction
  if (destination < 0 || destination >= next.length) return
  ;[next[index], next[destination]] = [next[destination]!, next[index]!]
  put(next)
}
function sourceOf(url: string) {
  const photo = suggested.value
  return photo?.url === url ? photo : null
}
async function uploadFiles(files: File[]) {
  if (locked.value || !files.length) return
  error.value = ''
  if (files.length + props.modelValue.length > MAX_PRODUCT_IMAGES) {
    error.value = 'حداکثر ۶ عکس برای هر محصول قابل ثبت است؛ تعداد عکس‌های انتخابی را کم کن.'
    return
  }
  busy.value = true
  emit('busy-change', true)
  try {
    const updated = [...props.modelValue]
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('فقط JPG، PNG و WebP مجاز هستند.')
      if (!file.size || file.size > 3 * 1024 * 1024) throw new Error('حجم هر عکس باید حداکثر ۳ مگابایت باشد.')
      const form = new FormData()
      form.append('file', file)
      const response = await api.fetch<{ data: { url: string } }>(api.endpoint('/api/v1/admin/media'), {
        method: 'POST',
        body: form,
      })
      if (!/^\/api\/v1\/product-media\/[a-f0-9-]+\.(?:jpg|png|webp)$/.test(response.data.url)) throw new Error('پاسخ آپلود نامعتبر بود.')
      updated.push(response.data.url)
      put([...updated])
    }
  } catch (err: unknown) {
    const response = err as { data?: { statusMessage?: string }; message?: string }
    error.value = response.data?.statusMessage || response.message || 'آپلود تصویر ناموفق بود.'
  } finally {
    busy.value = false
    emit('busy-change', false)
  }
}
function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  void uploadFiles(files).finally(() => { input.value = '' })
}
function onDrop(event: DragEvent) {
  if (!locked.value) void uploadFiles(Array.from(event.dataTransfer?.files ?? []))
}
</script>

<template>
  <div class="dzadmin-media w-full grid gap-3">
    <div class="dzadmin-media-header w-full grid gap-3">
      <div>
        <div class="dzadmin-media-title w-full grid gap-3">تصاویر محصول <small>({{ modelValue.length }}/{{ MAX_PRODUCT_IMAGES }})</small></div>
        <p class="dzadmin-note">عکس اول، تصویر اصلی فروشگاه است. می‌توانی از کامپیوتر آپلود کنی، لینک اضافه کنی یا عکس پیشنهادی همان مدل را انتخاب کنی.</p>
      </div>
    </div>

    <div
      v-if="!atLimit"
      class="dzadmin-media-drop w-full grid gap-3"
      :class="{ 'is-busy': busy }"
      @dragover.prevent
      @drop.prevent="onDrop"
    >
      <span class="dzadmin-media-drop-icon w-full grid gap-3" aria-hidden="true">＋</span>
      <strong>{{ busy ? 'در حال آپلود تصاویر...' : 'آپلود عکس از کامپیوتر' }}</strong>
      <span>فایل را انتخاب کن یا اینجا بکش و رها کن</span>
      <label class="dzadmin-button secondary">
        {{ busy ? 'در حال ارسال...' : 'انتخاب فایل عکس' }}
        <input class="dzadmin-media-file w-full grid gap-3 hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple :disabled="locked" aria-label="انتخاب تصاویر محصول" @change="onFileChange">
      </label>
      <small>JPG / PNG / WebP · حداکثر ۳ مگابایت برای هر عکس</small>
    </div>

    <div v-if="canSuggest" class="dzadmin-suggested-photo">
      <div class="dzadmin-suggested-photo-preview">
        <img v-if="!failedImages[suggested!.url]" :src="suggested!.url" alt="عکس پیشنهادی همان مدل" loading="lazy" @error="failedImages[suggested!.url] = true">
        <span v-else>پیش‌نمایش در دسترس نیست</span>
      </div>
      <div>
        <strong>عکس واقعی پیشنهادی برای این مدل</strong>
        <p class="dzadmin-note">منبع: {{ suggested!.author }} / {{ suggested!.provider }}. قبل از استفاده تجاری مجوز را بررسی کن.</p>
        <div class="dzadmin-actions">
          <button type="button" class="dzadmin-button secondary" :disabled="locked || atLimit" @click="addSuggested">استفاده به‌عنوان عکس اصلی</button>
          <a class="dzadmin-media-link w-full grid gap-3" :href="suggested!.source" target="_blank" rel="noopener noreferrer">مشاهده منبع تصویر</a>
        </div>
      </div>
    </div>

    <div v-if="modelValue.length" class="dzadmin-gallery-grid">
      <div v-for="(url, i) in modelValue" :key="url" class="dzadmin-gallery-item">
        <div class="dzadmin-gallery-preview">
          <img v-if="!failedImages[url]" :src="api.mediaUrl(url)" :alt="'تصویر محصول ' + (i + 1)" loading="lazy" @error="failedImages[url] = true">
          <span v-else class="dzadmin-gallery-image-error">پیش‌نمایش تصویر در دسترس نیست</span>
          <span v-if="i === 0" class="dzadmin-gallery-cover">تصویر اصلی</span>
        </div>
        <div class="dzadmin-gallery-actions flex items-center gap-1 flex-wrap justify-between">
          <button v-if="i !== 0" type="button" class="dzadmin-button secondary" :disabled="locked" @click="setCover(i)">انتخاب اصلی</button>
          <button type="button" class="dzadmin-button ghost" :disabled="locked || i === 0" :aria-label="'انتقال عکس ' + (i + 1) + ' به جلو'" @click="move(i, -1)">↑</button>
          <button type="button" class="dzadmin-button ghost" :disabled="locked || i === modelValue.length - 1" :aria-label="'انتقال عکس ' + (i + 1) + ' به عقب'" @click="move(i, 1)">↓</button>
          <button type="button" class="dzadmin-button ghost" :disabled="locked" :aria-label="'حذف عکس ' + (i + 1) + ' از گالری'" @click="remove(i)">×</button>
        </div>
        <a v-if="sourceOf(url)" class="dzadmin-media-link w-full grid gap-3" :href="sourceOf(url)!.source" target="_blank" rel="noopener noreferrer">
          منبع: {{ sourceOf(url)!.author }} ({{ sourceOf(url)!.license }})
        </a>
      </div>
    </div>
    <p v-else class="dzadmin-note">هنوز عکسی برای این محصول ذخیره نشده است.</p>

    <div v-if="!atLimit" class="dzadmin-gallery-link flex items-center gap-2.5 flex-wrap">
      <input v-model="urlInput" type="url" dir="ltr" placeholder="https://example.com/product.webp" :disabled="locked" aria-label="لینک مستقیم عکس" @keydown.enter.prevent="addUrl">
      <button class="dzadmin-button ghost" type="button" :disabled="locked || !urlInput.trim()" @click="addUrl">افزودن لینک عکس</button>
    </div>
    <p class="dzadmin-note">پس از آپلود، تغییر ترتیب یا انتخاب عکس اصلی، حتماً دکمه «ذخیره اطلاعات محصول» را بزن تا عکس‌ها به این محصول متصل شوند.</p>
    <p v-if="error" class="dzadmin-notice" role="alert">{{ error }}</p>
  </div>
</template>
