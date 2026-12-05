<script setup lang="ts">
import type { CommerceCartLine } from '~/types/commerce'
import { formatToman } from '~/utils/commerce'

defineProps<{ line: CommerceCartLine; busy: boolean; imageUrl: string }>()
const emit = defineEmits<{ quantity: [variantId: string, next: number] }>()

const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const L = (en: string, persian: string) => fa.value ? persian : en
const money = (value: string) => formatToman(value, fa.value ? 'fa' : 'en')
const title = (line: CommerceCartLine) => fa.value ? line.title_fa : (line.title_en || line.title_fa)
</script>

<template>
  <article class="dz-live-cart-line dzcx-line">
    <div class="dzcx-product">
      <NuxtLink class="dz-live-cart-thumb dzcx-thumb" :to="'/products/' + line.slug" :aria-label="title(line)">
        <img :src="imageUrl" :alt="title(line)" width="180" height="150" loading="lazy">
      </NuxtLink>
      <div class="dz-live-cart-line-body dzcx-info">
        <h3><NuxtLink :to="'/products/' + line.slug">{{ title(line) }}</NuxtLink></h3>
        <p>{{ line.variant_title }} <small><bdi>{{ line.sku }}</bdi></small></p>
        <span class="dz-live-stock" :class="{ out: !line.is_available }">
          {{ line.is_available ? L('In stock', 'موجود') : L('Insufficient stock or product inactive', 'موجودی کافی نیست یا محصول غیرفعال شده است') }}
        </span>
      </div>
    </div>
    <div class="dz-live-cart-quantity dzcx-quantity">
      <Button variant="ghost" size="icon" type="button" :disabled="busy || line.quantity <= 1" :aria-label="L('Decrease quantity', 'کم کردن تعداد')" @click="emit('quantity', line.variant_id, line.quantity - 1)">−</Button>
      <strong>{{ line.quantity }}</strong>
      <Button variant="ghost" size="icon" type="button" :disabled="busy || !line.is_available || line.quantity >= 20 || line.quantity >= line.available_units" :aria-label="L('Increase quantity', 'زیاد کردن تعداد')" @click="emit('quantity', line.variant_id, line.quantity + 1)">+</Button>
    </div>
    <div class="dz-live-cart-pricing dzcx-pricing">
      <del v-if="line.sale_price_toman !== null && line.sale_price_toman !== line.regular_price_toman"><bdi>{{ money(line.regular_price_toman) }}</bdi></del>
      <strong><bdi>{{ money(line.line_total_toman) }}</bdi><small> {{ L('Toman', 'تومان') }}</small></strong>
      <small>{{ L('Unit price:', 'قیمت واحد:') }} <bdi>{{ money(line.unit_price_toman) }}</bdi></small>
    </div>
    <Button type="button" class="dz-live-cart-remove dzcx-remove" :disabled="busy" :aria-label="L('Remove product', 'حذف محصول')" @click="emit('quantity', line.variant_id, 0)" variant="danger" size="icon">
      <StoreIcon name="close" :size="20" />
    </Button>
  </article>
</template>
