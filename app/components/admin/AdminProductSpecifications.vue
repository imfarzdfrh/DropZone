<script setup lang="ts">
import { getSpecificationTemplate, type SpecificationField } from '~/utils/specificationTemplates'
import type { SpecificationRow, SpecificationValue } from '~/utils/productSpecifications'

const props = defineProps<{
  modelValue: SpecificationRow[]
  categorySlug: string
  categoryName?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: SpecificationRow[]] }>()

const template = computed(() => getSpecificationTemplate(props.categorySlug, props.categoryName))
const setupMetadataFields: SpecificationField[] = [
  { key: 'setupSlot', label: 'دسته در سازنده ستاپ', type: 'select', options: ['desk', 'monitor', 'keyboard', 'mouse', 'case', 'motherboard', 'cpu', 'gpu', 'ram', 'psu', 'cooler', 'storage'] },
  { key: 'setupExactModel', label: 'مدل دقیق سازنده (نام و نسخه)', placeholder: 'ASUS TUF GAMING B650-PLUS WIFI' },
  { key: 'setupSpecSourceUrl', label: 'لینک رسمی مشخصات سازنده', placeholder: 'https://www.asus.com/...' },
  { key: 'setupSpecVerifiedOn', label: 'تاریخ بررسی مستندات (میلادی)', placeholder: '2026-11-05' },
  { key: 'setupVerifiedFields', label: 'فیلدهای بررسی‌شده با مدرک (انگلیسی، با کاما)', placeholder: 'socket,memory,formFactor' },
  { key: 'setupReviewed', label: 'تأیید دستی تطبیق فیلدهای مشخصات با مدل دقیق', type: 'boolean' },
]
const editorFields = computed(() => [...(template.value?.fields ?? []), ...setupMetadataFields])
const presetKeys = computed(() => new Set(editorFields.value.map(field => field.key)))
const customRows = computed(() =>
  props.modelValue
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => !presetKeys.value.has(row.key)),
)

function fieldValue(key: string): string {
  const row = props.modelValue.find((item) => item.key === key)
  if (!row || row.value === null) return ''
  return String(row.value)
}
function updatePreset(field: SpecificationField, event: Event) {
  const raw = (event.target as HTMLInputElement | HTMLSelectElement).value
  const next = props.modelValue.map((row) => ({ ...row }))
  const index = next.findIndex((row) => row.key === field.key)
  if (raw === '') {
    if (index !== -1) next.splice(index, 1)
  } else {
    const value: SpecificationValue = field.type === 'boolean' ? raw === 'true' : raw
    if (index === -1) next.push({ key: field.key, value })
    else next[index] = { key: field.key, value }
  }
  emit('update:modelValue', next)
}
function updateCustom(index: number, property: 'key' | 'value', value: string) {
  const next = props.modelValue.map((row) => ({ ...row }))
  const row = next[index]
  if (!row) return
  next[index] = { ...row, [property]: value }
  emit('update:modelValue', next)
}
function addCustom() {
  if (props.modelValue.length < 35) {
    emit('update:modelValue', [...props.modelValue, { key: '', value: '' }])
  }
}
function removeCustom(index: number) {
  const next = [...props.modelValue]
  next.splice(index, 1)
  emit('update:modelValue', next)
}
</script>

<template>
  <section class="dzadmin-field wide dz-smart-specs" aria-labelledby="smart-specifications-title">
    <div class="dz-smart-specs-heading flex gap-4 justify-between items-start flex-wrap">
      <div>
        <h3 id="smart-specifications-title">مشخصات فنی محصول <span class="dzadmin-note">(اختیاری)</span></h3>
        <p class="dzadmin-note">
          {{ template
            ? 'فیلدهای پیشنهادی ویژه ' + template.title + '؛ فقط مقادیر واقعی محصول را وارد کن.'
            : 'برای این دسته‌بندی قالب اختصاصی نداریم؛ ویژگی‌های موردنظر را اضافه کن.' }}
        </p>
      </div>
      <span v-if="template" class="dz-smart-specs-pill">فرم هوشمند: {{ template.title }}</span>
    </div>
    <div class="dz-smart-specs-grid">
      <div v-for="field in editorFields" :key="field.key" class="dzadmin-field dz-smart-spec-field min-w-0">
        <label :for="'smart-' + field.key">
          {{ field.label }} <small v-if="field.unit">({{ field.unit }})</small>
        </label>
        <select
          v-if="field.type === 'select'"
          :id="'smart-' + field.key"
          :value="fieldValue(field.key)"
          @change="updatePreset(field, $event)"
        >
          <option value="">ثبت نشده</option>
          <option
            v-if="fieldValue(field.key) && !field.options?.includes(fieldValue(field.key))"
            :value="fieldValue(field.key)"
          >{{ fieldValue(field.key) }} (مقدار قبلی)</option>
          <option v-for="option in field.options" :key="option" :value="option">{{ option }}</option>
        </select>
        <select
          v-else-if="field.type === 'boolean'"
          :id="'smart-' + field.key"
          :value="fieldValue(field.key)"
          @change="updatePreset(field, $event)"
        >
          <option value="">ثبت نشده</option>
          <option value="true">بله</option>
          <option value="false">خیر</option>
        </select>
        <input
          v-else
          :id="'smart-' + field.key"
          :type="field.type === 'number' ? 'number' : 'text'"
          :inputmode="field.type === 'number' ? 'decimal' : undefined"
          :step="field.type === 'number' ? 'any' : undefined"
          :min="field.type === 'number' ? 0 : undefined"
          :value="fieldValue(field.key)"
          :placeholder="field.placeholder || 'اختیاری'"
          maxlength="500"
          dir="ltr"
          @input="updatePreset(field, $event)"
        >
        <small class="dz-smart-specs-key">{{ field.key }}</small>
      </div>
    </div>
    <div class="dz-smart-specs-custom">
      <h4>ویژگی‌های بیشتر</h4>
      <p class="dzadmin-note">
        ویژگی‌های اختصاصی محصول یا مقادیر قبلی دسته‌بندی‌های دیگر اینجا می‌مانند.
        نام ویژگی انگلیسی و مقدار آن را وارد کن؛ نیازی به JSON نیست.
        مشخصات سازگاری فقط پس از تطبیق مدل دقیق با سایت رسمی سازنده معتبر می‌شوند.
        «تأیید دستی» را قبل از بررسی واقعی فعال نکن؛ قیمت و موجودی از واریانت فروشگاه محاسبه می‌شود.
      </p>
      <div v-for="item in customRows" :key="item.index" class="dz-smart-specs-row">
        <div class="dzadmin-field">
          <label :for="'extra-spec-key-' + item.index">نام ویژگی</label>
          <input
            :id="'extra-spec-key-' + item.index"
            :value="item.row.key"
            dir="ltr"
            maxlength="100"
            autocomplete="off"
            placeholder="color"
            @input="updateCustom(item.index, 'key', ($event.target as HTMLInputElement).value)"
          >
        </div>
        <div class="dzadmin-field">
          <label :for="'extra-spec-value-' + item.index">مقدار</label>
          <input
            :id="'extra-spec-value-' + item.index"
            :value="item.row.value === null ? '' : String(item.row.value)"
            dir="ltr"
            maxlength="500"
            placeholder="Black"
            @input="updateCustom(item.index, 'value', ($event.target as HTMLInputElement).value)"
          >
        </div>
        <button
          type="button"
          class="dzadmin-button ghost"
          :aria-label="'حذف ویژگی ' + (item.index + 1)"
          @click="removeCustom(item.index)"
        >حذف</button>
      </div>
      <button
        type="button"
        class="dzadmin-button secondary"
        :disabled="modelValue.length >= 35"
        @click="addCustom"
      >＋ افزودن ویژگی دلخواه</button>
    </div>
  </section>
</template>
