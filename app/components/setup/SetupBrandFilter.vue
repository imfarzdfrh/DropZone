<script setup lang="ts">
import type { SetupBrand } from '~/data/setup/brands';

const props = defineProps<{
  brands: readonly SetupBrand[];
  selected: string;
  counts: Record<string, number>;
  total: number;
}>();

const emit = defineEmits<{ select: [id: string] }>();
const { locale } = useLocale();
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en;

// Keep the logo artwork deliberately identical for every brand. Real vendor
// logos can replace the single mark below later, without changing filtering.
const brandTiles = computed(() => [
  { id: 'all', en: 'All brands', fa: 'همه برندها', count: props.total },
  ...props.brands.map(brand => ({
    id: brand.id,
    en: brand.en,
    fa: brand.fa,
    count: props.counts[brand.id] ?? 0,
  })),
]);
</script>

<template>
  <section class="studio-brand-filter" :aria-label="L('Filter models by brand', 'فیلتر مدل‌ها بر اساس برند')">
    <div class="studio-brand-heading">
      <span>{{ L('CHOOSE BRAND', 'انتخاب برند') }}</span>
      <span>{{ L('By category · scroll for more', 'مختص دسته · برندهای بیشتر با اسکرول') }}</span>
    </div>
    <div class="studio-brand-options" role="group" :aria-label="L('Available brands', 'برندهای قابل انتخاب')">
      <button v-for="brand in brandTiles" :key="brand.id" type="button"
        class="studio-brand-option"
        :class="{ active: selected === brand.id, empty: brand.id !== 'all' && !brand.count }"
        :aria-pressed="selected === brand.id"
        :title="L(`${brand.count} sample models`, `${brand.count} مدل نمایشی`)"
        @click="emit('select', brand.id)">
        <span class="studio-brand-mark" aria-hidden="true">
          <svg viewBox="0 0 48 48" width="27" height="27" fill="none" aria-hidden="true" focusable="false">
            <path d="M24 5.5 40 14.5v19L24 42.5 8 33.5v-19L24 5.5Z" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" />
            <path d="M8 14.5 24 23.5l16-9M24 23.5v19" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" />
          </svg>
        </span>
        <span class="studio-brand-label">{{ L(brand.en, brand.fa) }}</span>
      </button>
    </div>
    <p class="studio-brand-footnote">
      {{ L('Brand names are filters; model counts are illustrative.', 'برندها فیلترند؛ تعداد مدل‌ها صرفاً نمایشی است.') }}
    </p>
  </section>
</template>
