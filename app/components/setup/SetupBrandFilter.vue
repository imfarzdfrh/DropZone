<script setup lang="ts">
import type { SetupBrand } from '~/data/setup/brands';

defineProps<{
  brands: readonly SetupBrand[];
  selected: string;
  counts: Record<string, number>;
  total: number;
}>();

const emit = defineEmits<{ select: [id: string] }>();
const { locale } = useLocale();
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en;
</script>

<template>
  <section class="studio-brand-filter" :aria-label="L('Filter models by brand', 'فیلتر مدل‌ها بر اساس برند')">
    <div class="studio-brand-heading">
      <span>{{ L('CHOOSE BRAND', 'انتخاب برند') }}</span>
      <span>{{ L('By category', 'مختص دسته') }}</span>
    </div>
    <div class="studio-brand-options" role="group" :aria-label="L('Available brands', 'برندهای قابل انتخاب')">
      <button type="button" class="studio-brand-option" :class="{ active: selected === 'all' }"
        :aria-pressed="selected === 'all'" @click="emit('select', 'all')">
        <span>{{ L('All brands', 'همه برندها') }}</span>
        <small aria-hidden="true">{{ total }}</small>
      </button>
      <button v-for="brand in brands" :key="brand.id" type="button"
        class="studio-brand-option" :class="{ active: selected === brand.id, empty: !counts[brand.id] }"
        :aria-pressed="selected === brand.id" @click="emit('select', brand.id)">
        <span>{{ L(brand.en, brand.fa) }}</span>
        <small aria-hidden="true">{{ counts[brand.id] ?? 0 }}</small>
      </button>
    </div>
    <p class="studio-brand-footnote">
      {{ L('Numbers show demo models, not shop stock.', 'تعدادها مدل‌های نمایشی را نشان می‌دهند، نه موجودی فروشگاه.') }}
    </p>
  </section>
</template>
