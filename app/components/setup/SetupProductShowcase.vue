<script setup lang="ts">
import { slotLabels, type SetupPart, type SetupSlot } from '~/data/setup/parts';
import { setupSpecsFor, setupShowcaseArtwork } from '~/utils/setupShowcase';
import { setupBrandLabel } from '~/data/setup/brands';

const props = defineProps<{
  setupSlot: SetupSlot;
  part?: SetupPart;
  liveCommerceEnabled?: boolean;
  accent: string;
  canNavigate?: boolean;
  modelIndex?: number;
  modelCount?: number;
}>();
const emit = defineEmits<{ previous: []; next: [] }>();

function navigateLeft() {
  if (!props.canNavigate) return;
  if (locale.value === 'fa') emit('next');
  else emit('previous');
}

function navigateRight() {
  if (!props.canNavigate) return;
  if (locale.value === 'fa') emit('previous');
  else emit('next');
}

const { locale } = useLocale();
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en;
const category = computed(() => L(slotLabels[props.setupSlot].en, slotLabels[props.setupSlot].fa));
const specs = computed(() => setupSpecsFor(props.part));
// Balance only actual catalog specs between the two floating cards.
const leftSpecs = computed(() => specs.value.slice(0, Math.ceil(specs.value.length / 2)));
const rightSpecs = computed(() => specs.value.slice(Math.ceil(specs.value.length / 2)));
const brandName = computed(() => props.part ? setupBrandLabel(props.setupSlot, props.part.brand, locale.value === 'fa') : '');
const image = computed(() => props.part?.imageUrl || setupShowcaseArtwork[props.setupSlot]);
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
        <span v-if="modelCount" class="focused-product-count">{{ L(`Model ${modelIndex || '—'} of ${modelCount}`, `مدل ${modelIndex || '—'} از ${modelCount}`) }}</span>
      </div>
    </div>

    <div class="focused-product-content min-w-0 flex-1">
        <div class="focused-product-details">
          <div class="focused-product-heading flex justify-between gap-4 items-start">
            <div>
              <p class="focused-product-eyebrow">{{ L('YOUR SELECTED', 'محصول انتخابی') }} {{ category }}</p>
              <span v-if="part" class="focused-product-brand-chip">{{ brandName }}</span>
              <h2 class="focused-product-name" aria-live="polite">{{ model }}</h2>
              <p class="focused-product-summary">{{ summary }}</p>
            </div>
            <div v-if="part && !liveCommerceEnabled" class="focused-product-price">
              <span>{{ L('Demo price (not live)', 'قیمت نمونه (غیرواقعی)') }}</span>
              <strong><bdi>${{ part.price.toLocaleString('en-US') }}</bdi></strong>
            </div>
          </div>

          <div class="focused-product-bottom-row">
            <p class="focused-product-inline-disclaimer">
              {{ part?.specSourceUrl
                ? L('Only cited fields are verified; other specs are examples.', 'فقط مشخصات مستند تأیید شده‌اند؛ بقیه نمونه‌اند.')
                : L('Illustrative specs; not manufacturer verified.', 'مشخصات نمونه‌اند و توسط سازنده تأیید نشده‌اند.') }}
              <a v-if="part?.specSourceUrl" :href="part.specSourceUrl" target="_blank" rel="noopener noreferrer">
                {{ L('Official source', 'منبع رسمی') }}
              </a>
            </p>
          </div>
        </div>

        <div
          class="focused-product-stage"
          tabindex="0"
          :aria-label="L('Product image. Use left and right arrow keys to change models.', 'تصویر محصول؛ برای تغییر مدل از کلیدهای جهت چپ و راست استفاده کن.')"
          @keydown.left.prevent="navigateLeft"
          @keydown.right.prevent="navigateRight"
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
                 :alt="part.imageUrl ? L(part.name, part.faName) : L(`Illustration of ${part.name}`, `تصویر نمایشی ${part.faName}`)"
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
          <Transition name="focused-side-specs" mode="out-in">
            <div
              v-if="specs.length" :key="part?.id ?? setupSlot" class="focused-floating-specs"
              :aria-label="L('Product specifications', 'مشخصات محصول')">
              <div class="focused-spec-panel focused-spec-panel--left">
                <div v-for="(item, index) in leftSpecs" :key="item.enLabel" class="focused-side-spec">
                  <span class="focused-side-icon" aria-hidden="true">{{ index === 0 ? '▣' : '◈' }}</span>
                  <span class="focused-side-copy">
                    <span class="focused-side-label">{{ L(item.enLabel, item.faLabel) }}</span>
                    <strong class="focused-side-value"><bdi>{{ L(item.enValue, item.faValue) }}</bdi></strong>
                  </span>
                </div>
              </div>
              <div v-if="rightSpecs.length" class="focused-spec-panel focused-spec-panel--right">
                <div v-for="(item, index) in rightSpecs" :key="item.enLabel" class="focused-side-spec">
                  <span class="focused-side-icon" aria-hidden="true">{{ index === 0 ? '⌁' : '◇' }}</span>
                  <span class="focused-side-copy">
                    <span class="focused-side-label">{{ L(item.enLabel, item.faLabel) }}</span>
                    <strong class="focused-side-value"><bdi>{{ L(item.enValue, item.faValue) }}</bdi></strong>
                  </span>
                </div>
              </div>
            </div>
          </Transition>
          <button
            class="focused-model-nav focused-model-prev" type="button"
            :disabled="!canNavigate"
            :aria-label="L('Previous model', 'مدل بعدی')"
            @click="navigateLeft">
            <span aria-hidden="true">‹</span>
          </button>
          <button
            class="focused-model-nav focused-model-next" type="button"
            :disabled="!canNavigate"
            :aria-label="L('Next model', 'مدل قبلی')"
            @click="navigateRight">
            <span aria-hidden="true">›</span>
          </button>
          <div class="focused-product-stage-footer" aria-hidden="true">
            <span>{{ L('MODEL VIEW', 'نمایش مدل') }}</span>
            <span>01 // FOCUS</span>
          </div>
        </div>
    </div>
  </div>
</template>
