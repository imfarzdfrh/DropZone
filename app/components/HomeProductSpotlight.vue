<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ChevronLeft, ChevronRight, ArrowUpRight } from '@lucide/vue';
import type { CommerceProductsResponse } from '~/types/commerce';
import type { Product } from '~/types/product';
import { formatToman } from '~/utils/commerce';
import { productPhotoUrl } from '~/utils/curatedProductImages';
import { productHref } from '~/utils/productRoutes';

const props = defineProps<{
  demoProducts: Product[];
  commerceEnabled: boolean;
  data: CommerceProductsResponse | null | undefined;
  error: boolean;
  status: 'idle' | 'pending' | 'success' | 'error';
}>();
const emit = defineEmits<{ refresh: [] }>();

const { locale, t } = useLocale();
const api = useCommerceApi();
const fa = computed(() => locale.value === 'fa');

// The page supplies one live snapshot shared with Latest Products.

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
    return (props.data?.data ?? []).slice(0, 6).map((product, index) => ({
      id: product.id,
      title: fa.value ? product.title_fa : (product.title_en || product.title_fa),
      description: fa.value
        ? (product.description_fa || 'جزئیات و مشخصات کامل محصول را در فروشگاه ببینید.')
        : 'Explore the details and available options for this product.',
      category: product.brand_name || (fa.value ? product.category_name_fa : 'Gaming essentials'),
      image: api.mediaUrl(productPhotoUrl(product.slug, product.image_url)),
      href: '/products/' + encodeURIComponent(product.slug),
      price: product.starting_price_toman && product.starting_price_toman !== '0'
        ? formatToman(product.starting_price_toman, locale.value)
        : null,
      unit: fa.value ? 'تومان' : 'Toman',
      note: product.available_units < 1
        ? (fa.value ? 'ناموجود' : 'Out of stock')
        : !product.starting_price_toman || product.starting_price_toman === '0'
          ? (fa.value ? 'در انتظار اعلام قیمت' : 'Price to be confirmed')
          : (fa.value ? 'موجود در فروشگاه' : 'In stock'),
      available: product.available_units > 0 && !!product.starting_price_toman && product.starting_price_toman !== '0',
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
const failedImages = ref<Record<string, boolean>>({});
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
      <Button type="button" variant="outline" size="sm" @click="emit('refresh')">{{ fa ? 'تلاش دوباره' : 'Retry' }}</Button>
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
            <Button :to="activeSlide.href" class="dz-spotlight-primary" variant="primary" size="lg">
              {{ fa ? 'مشاهده محصول' : 'Explore product' }}
              <ArrowUpRight :size="19" aria-hidden="true" />
            </Button>
            <Button to="/shop" class="dz-spotlight-secondary" variant="secondary" size="lg">
              {{ fa ? 'همه محصولات' : 'Browse all' }}
            </Button>
          </div>
        </div>

        <div class="dz-spotlight-stage">
          <div class="dz-spotlight-stage-halo" aria-hidden="true" />
          <div class="dz-spotlight-stage-ring" aria-hidden="true" />
          <div class="dz-spotlight-stage-orbit" aria-hidden="true" />
          <NuxtLink :to="activeSlide.href" class="dz-spotlight-image-link" :aria-label="activeSlide.title">
            <img
              v-if="activeSlide.image && !failedImages[activeSlide.id]"
              :src="activeSlide.image"
              :alt="activeSlide.title"
              width="700"
              height="580"
              loading="lazy"
              decoding="async"
              @error="failedImages[activeSlide.id] = true"
            >
            <span v-else class="dz-live-photo-missing">{{ fa ? 'تصویر واقعی این محصول به‌زودی' : 'Real model photo coming soon' }}</span>
          </NuxtLink>
          <span class="dz-spotlight-stage-mark" aria-hidden="true">DZ<span>®</span></span>
        </div>
      </div>

      <div class="dz-spotlight-bottom">
        <div class="dz-spotlight-menu" role="group" :aria-label="fa ? 'انتخاب محصول ویترین' : 'Choose a spotlight product'" @touchstart.stop @touchend.stop>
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
            <span class="dz-spotlight-menu-image"><img :src="slide.image" alt="" width="48" height="44" loading="lazy" decoding="async" ></span>
            <span class="dz-spotlight-menu-name">{{ slide.title }}</span>
            <span class="dz-spotlight-menu-indicator" aria-hidden="true" />
          </button>
        </div>
        <div class="dz-spotlight-arrows">
          <Button
            type="button"
            :disabled="slides.length < 2"
            :aria-label="fa ? 'محصول قبلی' : 'Previous product'"
            @click="navigate(activeIndex - 1)"
           variant="outline" size="icon"><ChevronLeft :size="23" aria-hidden="true" /></Button>
          <Button
            type="button"
            :disabled="slides.length < 2"
            :aria-label="fa ? 'محصول بعدی' : 'Next product'"
            @click="navigate(activeIndex + 1)"
           variant="outline" size="icon"><ChevronRight :size="23" aria-hidden="true" /></Button>
        </div>
      </div>
    </div>
  </section>
</template>
