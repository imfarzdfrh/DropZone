<script setup lang="ts">
import { slotLabels, type SetupPart, type SetupSlot } from '~/data/setup/parts';
import { setupSpecsFor, setupShowcaseArtwork } from '~/utils/setupShowcase';
import { setupBrandLabel } from '~/data/setup/brands';

const props = defineProps<{
  setupSlot: SetupSlot;
  part?: SetupPart;
  accent: string;
  canNavigate?: boolean;
}>();
const emit = defineEmits<{ previous: []; next: [] }>();

const { locale } = useLocale();
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en;
const category = computed(() => L(slotLabels[props.setupSlot].en, slotLabels[props.setupSlot].fa));
const specs = computed(() => setupSpecsFor(props.part));
const brandName = computed(() => props.part ? setupBrandLabel(props.setupSlot, props.part.brand, locale.value === 'fa') : '');
const image = computed(() => setupShowcaseArtwork[props.setupSlot]);
const model = computed(() => props.part ? L(props.part.name, props.part.faName) : L('No model selected', 'مدلی انتخاب نشده'));
const summary = computed(() => props.part
  ? L(props.part.detail, props.part.faDetail)
  : L('Choose a product from the library to preview its details.', 'برای نمایش مشخصات، یک محصول از لیست انتخاب کن.'));
</script>

<template>
  <div
    class="focused-product-showcase"
    :style="{ '--focused-accent': accent, '--focused-model-accent': part?.accent ?? accent }"
    :aria-label="L('Selected product preview', 'پیش‌نمایش محصول انتخاب‌شده')"
  >
    <div class="focused-product-header">
      <div class="focused-product-category">
        <span class="focused-product-category-led" aria-hidden="true" />
        <span>{{ L('PRODUCT INSPECTOR', 'بررسی محصول') }}</span>
        <span class="focused-product-header-separator">/</span>
        <strong>{{ category }}</strong>
      </div>
      <span class="focused-product-illustration-tag">{{ L('ILLUSTRATIVE IMAGE', 'تصویر نمایشی') }}</span>
    </div>

    <div class="focused-product-content">
        <div
          class="focused-product-stage"
          tabindex="0"
          :aria-label="L('Product image. Use left and right arrow keys to change models.', 'تصویر محصول؛ برای تغییر مدل از کلیدهای جهت چپ و راست استفاده کن.')"
          @keydown.left.prevent="canNavigate && emit('previous')"
          @keydown.right.prevent="canNavigate && emit('next')"
        >
          <div class="focused-product-orbit focused-product-orbit-one" aria-hidden="true" />
          <div class="focused-product-orbit focused-product-orbit-two" aria-hidden="true" />
          <div class="focused-product-glow" aria-hidden="true" />
          <span class="focused-product-decor-top" aria-hidden="true">DROPZONE // 01</span>
          <span class="focused-product-decor-side" aria-hidden="true">{{ setupSlot.toUpperCase() }}</span>

          <!-- Key on the model, not the category artwork: even models sharing
               one demo SVG get a smooth visual transition. -->
          <Transition name="focused-model-switch" mode="out-in">
            <div :key="part?.id ?? `empty-${setupSlot}`" class="focused-product-visual">
              <img
                v-if="part"
                :src="image"
                :alt="L(`Illustration of ${part.name}`, `تصویر نمایشی ${part.faName}`)"
                class="focused-product-image"
                :class="`focused-art-${setupSlot}`"
                width="480"
                height="360"
                loading="eager"
                fetchpriority="high"
              >
              <div v-else class="focused-product-empty">
                <span aria-hidden="true">{{ slotLabels[setupSlot].icon }}</span>
                <p>{{ L('Select a model to begin', 'برای شروع یک مدل انتخاب کن') }}</p>
              </div>
            </div>
          </Transition>
          <button class="focused-model-nav focused-model-prev" type="button"
            :disabled="!canNavigate"
            :aria-label="L('Previous model', 'مدل قبلی')"
            @click="emit('previous')">
            <span aria-hidden="true">‹</span>
          </button>
          <button class="focused-model-nav focused-model-next" type="button"
            :disabled="!canNavigate"
            :aria-label="L('Next model', 'مدل بعدی')"
            @click="emit('next')">
            <span aria-hidden="true">›</span>
          </button>
          <div class="focused-product-stage-footer" aria-hidden="true">
            <span>{{ L('MODEL VIEW', 'نمایش مدل') }}</span>
            <span>01 // FOCUS</span>
          </div>
        </div>

        <div class="focused-product-details">
          <div class="focused-product-heading">
            <div>
              <p class="focused-product-eyebrow">{{ L('YOUR SELECTED', 'محصول انتخابی') }} {{ category }}</p>
              <span v-if="part" class="focused-product-brand-chip">{{ brandName }}</span>
              <h2 class="focused-product-name" aria-live="polite">{{ model }}</h2>
              <p class="focused-product-summary">{{ summary }}</p>
            </div>
            <div v-if="part" class="focused-product-price">
              <span>{{ L('SAMPLE PRICE', 'قیمت نمونه') }}</span>
              <strong><bdi>${{ part.price.toLocaleString('en-US') }}</bdi></strong>
            </div>
          </div>

          <div class="focused-product-specification">
            <div class="focused-product-spec-title">
              <strong>{{ L('Specifications', 'مشخصات فنی') }}</strong>
              <span>{{ L('DEMO DATA', 'اطلاعات نمونه') }}</span>
            </div>
            <div v-if="specs.length" class="focused-product-spec-grid" :aria-label="L('Product specifications', 'مشخصات محصول')">
              <div v-for="item in specs" :key="item.enLabel" class="focused-product-spec">
                <span>{{ L(item.enLabel, item.faLabel) }}</span>
                <strong><bdi>{{ L(item.enValue, item.faValue) }}</bdi></strong>
              </div>
            </div>
            <p v-else class="focused-product-no-specs">{{ L('Pick a model to view the details.', 'برای دیدن مشخصات یک مدل انتخاب کن.') }}</p>
            <p class="focused-product-disclaimer">
              {{ L('Illustrations and specifications are for this demo. Confirm exact manufacturer specifications before purchase.', 'تصاویر و مشخصات صرفاً برای نسخه نمایشی هستند؛ قبل از خرید مشخصات دقیق را از سازنده بررسی کنید.') }}
            </p>
          </div>
        </div>
    </div>
  </div>
</template>
