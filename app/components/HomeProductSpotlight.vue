<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ChevronLeft, ChevronRight, ArrowUpRight } from '@lucide/vue';
import type { CommerceProductsResponse } from '~/types/commerce';
import type { Product } from '~/types/product';
import { formatToman } from '~/utils/commerce';
import { productHref } from '~/utils/productRoutes';

const props = defineProps<{
  demoProducts: Product[];
  commerceEnabled: boolean;
}>();

const { locale, t } = useLocale();
const api = useCommerceApi();
const fa = computed(() => locale.value === 'fa');

// Never replace an unavailable live catalog with imaginary sellable inventory.
const { data, error, status, refresh } = await useFetch<CommerceProductsResponse>(
  api.endpoint('/api/v1/products'),
  {
    // Share the same Nuxt useFetch key/data as CommerceHome to avoid duplicate API requests.
    query: { limit: 8, page: 1 },
    immediate: props.commerceEnabled,
  },
);

interface SpotlightSlide {
  id: string;
  title: string;
  description: string;
  category: string;
  image: string;
  href: string;
  price: string | null;
  unit: string;
  note: string;
  available: boolean;
  theme: string;
}

const palettes = [
  '92 220 255',
  '255 167 103',
  '183 147 255',
  '112 236 194',
  '255 132 178',
  '115 180 255',
];

const slides = computed<SpotlightSlide[]>(() => {
  if (props.commerceEnabled) {
    return (data.value?.data ?? []).slice(0, 6).map((product, index) => ({
      id: product.id,
      title: fa.value ? product.title_fa : (product.title_en || product.title_fa),
      description: fa.value
        ? (product.description_fa || 'جزئیات و مشخصات کامل محصول را در فروشگاه ببینید.')
        : 'Explore the details and available options for this product.',
      category: product.brand_name || (fa.value ? product.category_name_fa : 'Gaming essentials'),
      image: api.mediaUrl(product.image_url) || '/images/catalog/setup.svg',
      href: '/products/' + encodeURIComponent(product.slug),
      price: product.starting_price_toman
        ? formatToman(product.starting_price_toman, locale.value)
        : null,
      unit: fa.value ? 'تومان' : 'Toman',
      note: product.available_units > 0
        ? (fa.value ? 'موجود در فروشگاه' : 'In stock')
        : (fa.value ? 'در حال حاضر ناموجود' : 'Currently out of stock'),
      available: product.available_units > 0,
      theme: palettes[index % palettes.length]!,
    }));
  }

  return props.demoProducts.slice(0, 6).map((product, index) => ({
    id: String(product.id),
    title: t(product.name),
    description: t(product.summary),
    category: t(product.platform),
    image: product.image,
    href: productHref(product, locale.value),
    price: new Intl.NumberFormat(locale.value === 'fa' ? 'fa-IR' : 'en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(product.price),
    unit: '',
    note: fa.value ? 'قیمت تقریبی' : 'Indicative price',
    available: true,
    theme: palettes[index % palettes.length]!,
  }));
});

const activeIndex = ref(0);
const activeSlide = computed(() => slides.value[activeIndex.value] ?? null);
watch(() => slides.value.length, (length) => {
  if (activeIndex.value >= length) activeIndex.value = 0;
});

function navigate(index: number) {
  if (slides.value.length < 2) return;
  activeIndex.value = (index + slides.value.length) % slides.value.length;
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    navigate(activeIndex.value - 1);
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    navigate(activeIndex.value + 1);
  }
}

let touchStartX: number | null = null;
function onTouchStart(event: TouchEvent) {
  touchStartX = event.changedTouches[0]?.clientX ?? null;
}
function onTouchEnd(event: TouchEvent) {
  if (touchStartX === null) return;
  const endX = event.changedTouches[0]?.clientX;
  if (endX !== undefined && Math.abs(endX - touchStartX) > 48) {
    navigate(activeIndex.value + (endX < touchStartX ? 1 : -1));
  }
  touchStartX = null;
}
</script>

<template>
  <section
    class="dz-product-spotlight"
    aria-labelledby="dz-product-spotlight-title"
    aria-roledescription="carousel"
  >
    <header class="dz-spotlight-section-head">
      <div>
        <span class="dz-spotlight-overline">
          <span class="dz-spotlight-overline-mark" aria-hidden="true" />
          {{ fa ? 'منتخب دراپ‌زون / ویترین گیمینگ' : 'DROPZONE / THE SPOTLIGHT' }}
        </span>
        <h2 id="dz-product-spotlight-title">{{ fa ? 'ویترین محصولات ویژه' : 'The gaming spotlight' }}</h2>
      </div>
      <p>
        {{ fa
          ? 'هر بار یک انتخاب متفاوت؛ محصول مورد علاقه‌ات را کشف کن.'
          : 'One standout pick at a time. Discover your next upgrade.' }}
      </p>
    </header>

    <div v-if="commerceEnabled && error" class="dz-spotlight-message" role="alert">
      <span>{{ fa ? 'دریافت محصولات ویترین ممکن نشد.' : 'Could not load spotlight products.' }}</span>
      <button type="button" @click="refresh()">{{ fa ? 'تلاش دوباره' : 'Retry' }}</button>
    </div>
    <div v-else-if="commerceEnabled && status === 'pending' && !slides.length" class="dz-spotlight-message" role="status">
      {{ fa ? 'در حال دریافت محصولات…' : 'Loading featured products…' }}
    </div>
    <div v-else-if="!slides.length" class="dz-spotlight-message">
      {{ fa ? 'هنوز محصولی برای نمایش در ویترین منتشر نشده است.' : 'No products have been published for the spotlight yet.' }}
    </div>

    <div
      v-if="activeSlide && !(commerceEnabled && error)"
      class="dz-spotlight-frame"
      :style="{ '--dz-spotlight-rgb': activeSlide.theme }"
      tabindex="0"
      :aria-label="fa ? 'ویترین محصولات؛ با کلیدهای جهت‌دار جابه‌جا شوید' : 'Product spotlight; use arrow keys to navigate'"
      @keydown="onKeydown"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <div class="dz-spotlight-sheen" aria-hidden="true" />
      <div class="dz-spotlight-dots" aria-hidden="true" />

      <div :key="activeSlide.id" class="dz-spotlight-main">
        <div class="dz-spotlight-copy" aria-live="polite" aria-atomic="true">
          <div class="dz-spotlight-topline">
            <span class="dz-spotlight-glass-tag">
              <span aria-hidden="true" class="dz-spotlight-live-dot" />
              {{ commerceEnabled ? (fa ? 'محصولات فروشگاه' : 'STORE SELECTION') : (fa ? 'محصولات منتخب' : 'FEATURED PRODUCTS') }}
            </span>
            <span class="dz-spotlight-counter" dir="ltr">
              {{ String(activeIndex + 1).padStart(2, '0') }}
              <span>/</span>
              {{ String(slides.length).padStart(2, '0') }}
            </span>
          </div>

          <p class="dz-spotlight-product-category">{{ activeSlide.category }}</p>
          <h3>{{ activeSlide.title }}</h3>
          <p class="dz-spotlight-description">{{ activeSlide.description }}</p>

          <div class="dz-spotlight-price-line">
            <div v-if="activeSlide.price" class="dz-spotlight-price">
              <span>{{ commerceEnabled ? (fa ? 'شروع قیمت از' : 'Starting at') : (fa ? 'قیمت تقریبی' : 'Indicative price') }}</span>
              <strong><bdi>{{ activeSlide.price }}</bdi> <small>{{ activeSlide.unit }}</small></strong>
            </div>
            <span class="dz-spotlight-availability" :class="{ 'dz-spotlight-unavailable': !activeSlide.available }">
              <span aria-hidden="true" />
              {{ activeSlide.note }}
            </span>
          </div>

          <div class="dz-spotlight-actions">
            <NuxtLink :to="activeSlide.href" class="dz-spotlight-primary">
              {{ fa ? 'مشاهده محصول' : 'Explore product' }}
              <ArrowUpRight :size="19" aria-hidden="true" />
            </NuxtLink>
            <NuxtLink to="/shop" class="dz-spotlight-secondary">
              {{ fa ? 'همه محصولات' : 'Browse all' }}
            </NuxtLink>
          </div>
        </div>

        <div class="dz-spotlight-stage">
          <div class="dz-spotlight-stage-halo" aria-hidden="true" />
          <div class="dz-spotlight-stage-ring" aria-hidden="true" />
          <div class="dz-spotlight-stage-orbit" aria-hidden="true" />
          <span class="dz-spotlight-stage-label" aria-hidden="true">DROPZONE / 0{{ activeIndex + 1 }}</span>
          <NuxtLink :to="activeSlide.href" class="dz-spotlight-image-link" :aria-label="activeSlide.title">
            <img
              :src="activeSlide.image"
              :alt="activeSlide.title"
              width="700"
              height="580"
              loading="lazy"
              decoding="async"
            />
          </NuxtLink>
          <span class="dz-spotlight-stage-mark" aria-hidden="true">DZ<span>®</span></span>
        </div>
      </div>

      <div class="dz-spotlight-bottom">
        <div class="dz-spotlight-menu" role="group" @touchstart.stop @touchend.stop :aria-label="fa ? 'انتخاب محصول ویترین' : 'Choose a spotlight product'">
          <button
            v-for="(slide, index) in slides"
            :key="slide.id"
            type="button"
            class="dz-spotlight-menu-item"
            :class="{ 'is-active': index === activeIndex }"
            :aria-pressed="index === activeIndex"
            :aria-label="slide.title"
            @click="navigate(index)"
          >
            <span class="dz-spotlight-menu-image"><img :src="slide.image" alt="" width="48" height="44" loading="lazy" decoding="async" /></span>
            <span class="dz-spotlight-menu-name">{{ slide.title }}</span>
            <span class="dz-spotlight-menu-indicator" aria-hidden="true" />
          </button>
        </div>
        <div class="dz-spotlight-arrows">
          <button
            type="button"
            :disabled="slides.length < 2"
            :aria-label="fa ? 'محصول قبلی' : 'Previous product'"
            @click="navigate(activeIndex - 1)"
          ><ChevronLeft :size="23" aria-hidden="true" /></button>
          <button
            type="button"
            :disabled="slides.length < 2"
            :aria-label="fa ? 'محصول بعدی' : 'Next product'"
            @click="navigate(activeIndex + 1)"
          ><ChevronRight :size="23" aria-hidden="true" /></button>
        </div>
      </div>
    </div>
  </section>
</template>
