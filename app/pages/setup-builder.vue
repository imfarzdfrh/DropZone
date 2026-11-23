<script setup lang="ts">
import {
  setupSlots, slotLabels, selectableSetupSlots, internalSetupSlots,
  getSetupPart, setupParts, type SetupPart, type SetupSelection, type SetupSlot,
} from '~/data/setup/parts';
import {
  evaluateSetup, recommendParts, catalogReadyIds, estimatedPowerRequirement, selectedParts,
} from '~/utils/setupCompatibility';
import { setupShowcaseArtwork } from '~/utils/setupShowcase';
import { brandsForSlot, filterByBrand, setupBrandLabel } from '~/data/setup/brands';
import type { SetupBrand } from '~/data/setup/brands';

const { locale } = useLocale();
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en;
const cart = useCart();
const liveCart = useCommerceCart();
const liveCommerceEnabled = String(useRuntimeConfig().public.commerceCatalogEnabled) === 'true';
const router = useRouter();
const { data: liveResponse, error: liveLoadError, status: liveLoadStatus } = useFetch<{ data: SetupPart[] }>(
  '/api/v1/setup/parts', { immediate: liveCommerceEnabled, server: false },
);
const allParts = computed<SetupPart[]>(() => liveCommerceEnabled ? (liveResponse.value?.data ?? []) : setupParts);
const pendingSelectionRaw = ref<unknown>(null);
const selection = ref<SetupSelection>(liveCommerceEnabled ? {} : {
  desk: 'desk-carbon', monitor: 'monitor-horizon', keyboard: 'keyboard-strike',
  mouse: 'mouse-vector', case: 'case-flow', motherboard: 'mb-asus-b650',
});
const activeSlot = ref<SetupSlot>('monitor');
const activeTab = ref<'studio' | 'pc'>('studio');
const hydrated = ref(false);
const message = ref('');
const isBusy = ref(false);
const clearConfirmationOpen = ref(false);
const productList = ref<HTMLElement | null>(null);
const accent = '#b95cff';
const isPcArea = computed(() => activeTab.value === 'pc');
const numberFmt = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 0 });
const studioPicture = (slot: SetupSlot) => setupShowcaseArtwork[slot];
const availableSlotParts = computed(() => visibleCandidates.value.length);
const currentModelIndex = computed(() => visibleCandidates.value.findIndex((item) => item.part.id === selection.value[activeSlot.value]) + 1);
const completionPercent = computed(() => Math.round((chosenParts.value.length / setupSlots.length) * 100));

const STORAGE_KEY = 'dropzone-setup-builder-v1';
const BRAND_FILTER_KEY = 'dropzone-setup-brand-filters-v1';
const brandFilters = ref<Partial<Record<SetupSlot, string>>>({});
const activeBrand = computed(() => brandFilters.value[activeSlot.value] ?? 'all');
const activeBrandList = computed<readonly SetupBrand[]>(() => {
  if (!liveCommerceEnabled) return brandsForSlot(activeSlot.value);
  const brands = [...new Set(allParts.value.filter(part => part.slot === activeSlot.value).map(part => part.brand))];
  return brands.map(id => {
    const known = brandsForSlot(activeSlot.value).find(item => item.id === id);
    return known ?? { id, en: id, fa: id };
  });
});
const brandCounts = computed<Record<string, number>>(() => {
  const result: Record<string, number> = {};
  for (const item of candidates.value) {
    result[item.part.brand] = (result[item.part.brand] ?? 0) + 1;
  }
  return result;
});
const visibleCandidates = computed(() => filterByBrand(candidates.value, activeBrand.value));
function setBrand(slot: SetupSlot, brandId: string) {
  if (brandId !== 'all' && !(liveCommerceEnabled ? activeBrandList.value : brandsForSlot(slot)).some((item) => item.id === brandId)) return;
  brandFilters.value = { ...brandFilters.value, [slot]: brandId };
  // A brand facet only filters available models. It never silently changes
  // the already selected PC component or bypasses compatibility checks.
  message.value = '';
}
const partBrand = (slot: SetupSlot, brand: string) =>
  setupBrandLabel(slot, brand, locale.value === 'fa');
const selected = (slot: SetupSlot) => getSetupPart(selection.value[slot], allParts.value);
const titleFor = (slot: SetupSlot) =>
  locale.value === 'fa' ? slotLabels[slot].fa : slotLabels[slot].en;

useSeoMeta({
  title: () => L('Build Your Setup | DropZone', 'ستاپ خودتو بساز | دراپ‌زون'),
  description: () => L(
    'Explore gaming gear and check compatibility between PC components.',
    'محصول انتخابی را با تصویر بزرگ و مشخصات فنی بررسی کن و سازگاری قطعات را ببین.',
  ),
});

const compatibility = computed(() => evaluateSetup(selection.value, allParts.value));
const issues = computed(() => compatibility.value.issues);
const chosenParts = computed(() => selectedParts(selection.value, allParts.value));
const total = computed(() => chosenParts.value.reduce((sum, part) => sum + part.price, 0));
const totalToman = computed(() => chosenParts.value.reduce((sum, part) => sum + BigInt(part.priceToman ?? '0'), 0n));
const moneyToman = (amount: string | bigint) => BigInt(amount).toLocaleString(locale.value === 'fa' ? 'fa-IR' : 'en-US');
const liveReady = computed(() => chosenParts.value.filter(part => part.catalogVariantId && (part.availableUnits ?? 0) > 0));
const readyToCart = computed(() => catalogReadyIds(selection.value, allParts.value));
const previewOnlyCount = computed(() => chosenParts.value.filter((part) => !part.catalogId).length);
const estimateWatts = computed(() => estimatedPowerRequirement(selection.value, allParts.value));
const candidates = computed(() => recommendParts(selection.value, activeSlot.value, allParts.value));
const visibleSlots = computed<SetupSlot[]>(() => activeTab.value === 'studio'
  ? selectableSetupSlots : ['case', ...internalSetupSlots]);

const isPcSlot = (slot: SetupSlot) => internalSetupSlots.includes(slot);
const changeSlot = (slot: SetupSlot) => {
  activeSlot.value = slot;
  activeTab.value = slot === 'case' || isPcSlot(slot) ? 'pc' : 'studio';
  message.value = '';
  if (import.meta.client && window.innerWidth < 790) {
    nextTick(() => productList.value?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    }));
  }
};
function choosePart(slot: SetupSlot, id: string) {
  const part = getSetupPart(id, allParts.value);
  if (!part || part.slot !== slot) return;
  selection.value = { ...selection.value, [slot]: id };
  message.value = L('Selection updated.', 'انتخاب به‌روزرسانی شد.');
}
// Move through available models in the current category and brand, wrapping at each end.
function stepModel(direction: -1 | 1) {
  const choices = visibleCandidates.value;
  if (choices.length < 2) return;
  const current = choices.findIndex(({ part }) => part.id === selection.value[activeSlot.value]);
  const next = current < 0
    ? (direction === 1 ? 0 : choices.length - 1)
    : (current + direction + choices.length) % choices.length;
  const part = choices[next]?.part;
  if (part) choosePart(activeSlot.value, part.id);
}
function validSelection(value: unknown): SetupSelection {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  const safe: SetupSelection = {};
  for (const slot of setupSlots) {
    const id = source[slot];
    if (typeof id === 'string' && id.length < 64 && getSetupPart(id, allParts.value)?.slot === slot) {
      safe[slot] = id;
    }
  }
  return safe;
}
onMounted(() => {
  try {
    const url = new URL(window.location.href);
    const shared: Record<string, string> = {};
    for (const slot of setupSlots) {
      const id = url.searchParams.get(slot);
      if (id) shared[slot] = id;
    }
    const savedBrands = localStorage.getItem(BRAND_FILTER_KEY);
    if (savedBrands) {
      const parsed: unknown = JSON.parse(savedBrands);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const source = parsed as Record<string, unknown>;
        const safe: Partial<Record<SetupSlot, string>> = {};
        for (const slot of setupSlots) {
          const id = source[slot];
          if (typeof id === 'string' && (id === 'all' || (liveCommerceEnabled ? [...new Set(allParts.value.filter(part => part.slot === slot).map(part => part.brand))].includes(id) : brandsForSlot(slot).some(brand => brand.id === id)))) {
            safe[slot] = id;
          }
        }
        brandFilters.value = safe;
      }
    }
    const stored = localStorage.getItem(STORAGE_KEY);
    const raw = Object.keys(shared).length ? shared : stored ? JSON.parse(stored) as unknown : null;
    if (liveCommerceEnabled) {
      pendingSelectionRaw.value = raw;
      if (liveResponse.value) {
        selection.value = validSelection(raw);
        pendingSelectionRaw.value = null;
      }
    } else if (raw) selection.value = validSelection(raw);
  } catch {
    /* Private browsing, corrupt storage, and malformed links use safe defaults. */
  }
  hydrated.value = true;
});
watch(liveResponse, (response) => {
  if (liveCommerceEnabled && response && hydrated.value && pendingSelectionRaw.value !== null) {
    selection.value = validSelection(pendingSelectionRaw.value);
    pendingSelectionRaw.value = null;
  }
});
watch(selection, (value) => {
  if (!hydrated.value) return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch { /* Storage disabled. */ }
}, { deep: true });
watch(brandFilters, (value) => {
  if (!hydrated.value) return;
  try { localStorage.setItem(BRAND_FILTER_KEY, JSON.stringify(value)); } catch { /* Storage disabled. */ }
}, { deep: true });

function saveBuild() {
  if (!import.meta.client) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(selection.value));
    message.value = L('Your setup was saved in this browser.', 'ستاپ شما در همین مرورگر ذخیره شد.');
  } catch {
    message.value = L('Unable to save in this browser.', 'ذخیره در این مرورگر امکان‌پذیر نیست.');
  }
}
function clearBuild() {
  // Clearing the draft must NOT restore the six demo parts. An empty object is
  // a valid persisted selection and stays empty on reload.
  selection.value = {};
  brandFilters.value = {};
  activeSlot.value = 'monitor';
  activeTab.value = 'studio';
  clearConfirmationOpen.value = false;
  void router.replace({ path: '/setup-builder', query: {} });
  message.value = L('Your selected setup is empty. Choose the first item to start again.', 'لیست ستاپ خالی شد. برای شروع دوباره اولین محصول را انتخاب کن.');
}
function reset() {
  brandFilters.value = {};
  selection.value = liveCommerceEnabled ? {} : {
    desk: 'desk-carbon', monitor: 'monitor-horizon', keyboard: 'keyboard-strike',
    mouse: 'mouse-vector', case: 'case-flow', motherboard: 'mb-asus-b650',
  };
  changeSlot('monitor');
  void router.replace({ path: '/setup-builder', query: {} });
  message.value = liveCommerceEnabled
    ? L('New live setup ready.', 'ستاپ جدید واقعی آماده انتخاب است.')
    : L('Original sample setup restored.', 'ستاپ نمونه اولیه بازگردانی شد.');
}
async function share() {
  if (!import.meta.client) return;
  const url = new URL(window.location.href);
  url.search = '';
  for (const slot of setupSlots) {
    const id = selection.value[slot];
    if (id && getSetupPart(id, allParts.value)?.slot === slot) url.searchParams.set(slot, id);
  }
  try {
    await navigator.clipboard.writeText(url.toString());
    message.value = L('Share link copied.', 'لینک اشتراک‌گذاری کپی شد.');
  } catch {
    message.value = L('Clipboard unavailable. Copy the page URL from your browser.', 'کپی خودکار ممکن نیست. لینک را از نوار آدرس مرورگر بردار.');
  }
}
async function addAvailable() {
  if (liveCommerceEnabled) {
    if (compatibility.value.verdict === 'incompatible') {
      message.value = L('Fix the verified compatibility conflict first.', 'ابتدا ناسازگاری قطعی را برطرف کن.');
      return;
    }
    if (!liveReady.value.length || isBusy.value) return;
    isBusy.value = true;
    let added = 0;
    try {
      for (const part of liveReady.value) {
        if (!part.catalogVariantId) continue;
        await liveCart.add(part.catalogVariantId);
        added++;
      }
      message.value = L(
        added + ' live products added individually. ' + (compatibility.value.verdict === 'unknown' ? 'Full PC compatibility is NOT verified.' : 'Compatibility checks passed.'),
        added + ' محصول واقعی به سبد افزوده شد. ' + (compatibility.value.verdict === 'unknown' ? 'سازگاری کامل سیستم هنوز تأیید نشده است.' : 'بررسی‌های سازگاری موفق بودند.'),
      );
    } catch {
      message.value = L(
        added + ' items added; the next product failed stock or cart validation. Review your cart.',
        added + ' محصول اضافه شد؛ افزودن محصول بعدی به دلیل موجودی یا اعتبارسنجی سبد ناموفق بود. سبد را بررسی کن.',
      );
    } finally { isBusy.value = false; }
    return;
  }
  if (!readyToCart.value.length) {
    message.value = L('No selected items match live catalog entries.', 'هیچ‌کدام از آیتم‌های انتخابی در کاتالوگ فروش وجود ندارند.');
    return;
  }
  isBusy.value = true;
  let added = 0;
  for (const id of readyToCart.value) {
    if ((cart.items.value[id] ?? 0) >= 99) continue;
    cart.addToCart(id);
    added += 1;
  }
  isBusy.value = false;
  message.value = L(
    `${added} products added to your cart. Custom PC parts are currently unavailable.`,
    `${added} محصول موجود در کاتالوگ به سبد اضافه شد. قطعات سفارشی کیس هنوز قابل خرید نیستند.`,
  );
}
</script>

<template>
  <div class="storefront dz-store studio-page">
    <SiteHeader />
    <main class="studio-shell">
      <header class="studio-toolbar">
        <div class="studio-toolbar-title min-w-0">
          <span class="studio-eyebrow"><span class="studio-symbol">✦</span> DROPZONE LAB / {{ L('INTERACTIVE BUILDER', 'سازنده تعاملی') }}</span>
          <h1>{{ L('Build Your', 'ستاپ رویایی') }} <em>{{ L('Dream Setup', 'خودتو بساز') }}</em></h1>
          <p>{{ L('Choose exact models and see verified conflicts, unknown checks and source evidence.', 'مدل دقیق را انتخاب کن و ناسازگاری تأییدشده، بررسی‌های نامشخص و منابع مشخصات را ببین.') }}</p>
        </div>
        <div class="studio-toolbar-actions"/>
      </header>

      <div class="studio-layout">
        <aside class="studio-library flex flex-col min-w-0" :aria-label="L('Choose equipment and models', 'انتخاب تجهیزات و مدل‌ها')">
          <div class="studio-library-top flex flex-col min-w-0">
            <div class="studio-mini-title"><span>{{ L('Choose equipment', 'انتخاب تجهیزات') }}</span><small>{{ titleFor(activeSlot) }}</small></div>
            <div class="studio-mini-tabs" role="group" :aria-label="L('Setup area', 'بخش ستاپ')">
              <button type="button" :class="{ active: !isPcArea }" :aria-pressed="!isPcArea" @click="changeSlot('monitor')">{{ L('Desk gear', 'تجهیزات میز') }}</button>
              <button type="button" :class="{ active: isPcArea }" :aria-pressed="isPcArea" @click="changeSlot('motherboard')">{{ L('PC build', 'قطعات کیس') }}</button>
            </div>
            <div class="studio-category-meta">
              <span>{{ L('Categories', 'دسته‌بندی‌ها') }}</span>
              <small>{{ L('Selected:', 'انتخاب:') }} {{ titleFor(activeSlot) }}</small>
            </div>
            <div class="studio-category-grid" :aria-label="L('Select a category', 'انتخاب دسته‌بندی')">
              <button v-for="slot in visibleSlots" :key="slot" type="button" :class="{ active: activeSlot === slot }" :aria-pressed="activeSlot === slot" @click="changeSlot(slot)">
                <span class="studio-category-icon" aria-hidden="true">{{ slotLabels[slot].icon }}</span>
                <span class="studio-category-label">{{ titleFor(slot) }}</span>
                <span v-if="selected(slot)" class="studio-category-check" aria-hidden="true">●</span>
              </button>
            </div>
          </div>

          <div class="studio-library-products flex flex-col min-w-0 py-5 px-3.5 min-h-0 flex-1 pt-5 pr-3.5 pb-4 pl-3.5">
            <SetupBrandFilter
              :key="activeSlot"
              :brands="activeBrandList"
              :selected="activeBrand"
              :counts="brandCounts"
              :total="candidates.length"
              @select="(brandId) => setBrand(activeSlot, brandId)"
            />
            <p
              v-if="activeBrand !== 'all' && selected(activeSlot) && selected(activeSlot)?.brand !== activeBrand"
              class="studio-brand-selection-note">
              {{ L('Filter active. Your previously selected model remains in the setup until you choose another.', 'فیلتر فعال است. مدل قبلی تا وقتی مدل تازه‌ای انتخاب نکنید در ستاپ حفظ می‌شود.') }}
            </p>
            <div class="studio-library-heading flex flex-col min-w-0">
              <span>{{ titleFor(activeSlot) }}</span>
              <small>{{ L(`${availableSlotParts} options`, `${availableSlotParts} انتخاب`) }}</small>
            </div>
            <div ref="productList" class="studio-library-scroll flex flex-col min-w-0">
              <button
                v-for="option in visibleCandidates" :key="option.part.id" type="button"
                class="studio-product-tile"
                :class="{ selected: selection[activeSlot] === option.part.id, conflict: option.verdict === 'incompatible' }"
                :aria-pressed="selection[activeSlot] === option.part.id"
                :aria-label="L(option.part.name, option.part.faName)"
                :title="L(option.reasonEn, option.reasonFa)"
                @click="choosePart(activeSlot, option.part.id)">
                <span class="studio-product-art" :style="{ '--part-color': option.part.accent }">
                  <img v-if="option.part.imageUrl || studioPicture(activeSlot)" class="studio-product-image" :src="option.part.imageUrl || studioPicture(activeSlot)" :alt="option.part.imageUrl ? L(option.part.name, option.part.faName) : ''" loading="lazy" width="120" height="90">
                  <span v-else class="studio-product-art-symbol" aria-hidden="true">{{ slotLabels[activeSlot].icon }}</span>
                  <span v-if="selection[activeSlot] === option.part.id" class="studio-product-selected" aria-hidden="true">✓</span>
                </span>
                <span class="studio-product-copy">
                  <span class="studio-product-brand">{{ partBrand(activeSlot, option.part.brand) }}</span>
                  <span class="studio-product-name">{{ L(option.part.name, option.part.faName) }}</span>
                  <span class="studio-product-cost">
                    <bdi v-if="liveCommerceEnabled && option.part.priceToman">{{ moneyToman(option.part.priceToman) }} {{ L('Toman', 'تومان') }}</bdi>
                    <bdi v-else-if="!liveCommerceEnabled">${{ numberFmt(option.part.price) }}</bdi>
                    <span v-else>{{ L('Price unavailable', 'قیمت نامشخص') }}</span>
                  </span>
                  <span v-if="liveCommerceEnabled && !option.part.availableUnits" class="studio-tile-warning">{{ L('OUT OF STOCK', 'ناموجود') }}</span>
                  <span v-if="option.verdict === 'incompatible'" class="studio-tile-warning">{{ L('CONFLICT', 'ناسازگار') }}</span>
                  <span v-else-if="option.verdict === 'unknown' && isPcArea" class="studio-tile-unverified">{{ L('VERIFY', 'نیاز به بررسی') }}</span>
                  <span v-else-if="option.verdict === 'compatible'" class="studio-tile-recommended">✓ {{ L('VERIFIED', 'تأییدشده') }}</span>
                </span>
              </button>
              <div v-if="!visibleCandidates.length" class="studio-brand-empty" role="status">
                <strong>{{ liveCommerceEnabled ? L('No verified-catalogue model available', 'مدل ثبت‌شده در کاتالوگ یافت نشد') : L('No models found for this brand', 'هنوز مدلی از این برند پیدا نشده') }}</strong>
                <p>{{ L('There are no matching products in this category. Your current selection has been saved.', 'در حال حاضر محصولی از این برند موجود نیست. انتخاب قبلی شما حفظ می‌شود.') }}</p>
                <button type="button" @click="setBrand(activeSlot, 'all')">{{ L('Show all brands', 'نمایش همه برندها') }}</button>
              </div>
            </div>
          </div>
          <div class="studio-library-footer flex flex-col min-w-0">
            <span>{{ L('Model changes update the preview', 'تغییر مدل همگام با پیش‌نمایش') }}</span>
            <kbd>← / →</kbd>
            <button type="button" class="studio-reset-btn" @click="reset">{{ L('Restore default setup', 'بازیابی ستاپ اولیه') }}</button>
          </div>
        </aside>

        <section class="studio-stage min-w-0 flex flex-col" :aria-label="L('Selected product preview and specifications', 'پیش‌نمایش و مشخصات محصول انتخابی')">
          <SetupProductShowcase
            :setup-slot="activeSlot"
            :part="selected(activeSlot)"
            :live-commerce-enabled="liveCommerceEnabled"
            :accent="accent"
            :model-index="currentModelIndex"
            :model-count="visibleCandidates.length"
            :can-navigate="visibleCandidates.length > 1"
            @previous="stepModel(-1)"
            @next="stepModel(1)"
          />

          <p class="studio-navigation-hint">{{ L('Use left and right arrows to change models', 'برای تغییر مدل از فلش‌های چپ و راست استفاده کن') }}</p>
        </section>

        <aside class="studio-inspector" :aria-label="L('Selected setup summary', 'خلاصه ستاپ انتخابی')">
          <div class="studio-summary-heading">
            <div>
              <h2>{{ L('Your selected setup', 'خلاصه ستاپ انتخابی شما') }}</h2>
              <p>{{ L('Your desk and PC configuration', 'پیکربندی سیستم و میز') }}</p>
            </div>
            <span class="studio-summary-count"><bdi>{{ chosenParts.length }} / {{ setupSlots.length }}</bdi> {{ L('items', 'قطعه') }}</span>
            <div class="studio-clear-actions">
              <button
                v-if="!clearConfirmationOpen" type="button" class="studio-clear-trigger"
                :disabled="!chosenParts.length" @click="clearConfirmationOpen = true">
                <StoreIcon name="close" :size="15" />
                {{ L('Start over — clear all', 'شروع از صفر · پاک کردن انتخاب‌ها') }}
              </button>
              <div v-else class="studio-clear-confirmation" role="group" :aria-label="L('Confirm clearing the setup', 'تأیید پاک‌کردن ستاپ')">
                <span>{{ L('Remove every selected item?', 'همه قطعات انتخاب‌شده حذف بشن؟') }}</span>
                <div>
                  <button type="button" class="studio-clear-cancel" @click="clearConfirmationOpen = false">{{ L('Cancel', 'انصراف') }}</button>
                  <button type="button" class="studio-clear-accept" @click="clearBuild">{{ L('Clear all', 'بله، پاک کن') }}</button>
                </div>
              </div>
            </div>
          </div>

          <div class="studio-progress-section">
            <div class="studio-progress-label">
              <span>{{ L('Setup progress', 'پیشرفت تکمیل ستاپ') }}</span>
              <strong><bdi>{{ completionPercent }}%</bdi></strong>
            </div>
            <div
              class="studio-progress-track" role="progressbar" :aria-label="L('Setup progress', 'پیشرفت تکمیل ستاپ')"
              :aria-valuenow="completionPercent" aria-valuemin="0" aria-valuemax="100">
              <span :style="{ width: completionPercent + '%' }" />
            </div>
          </div>

          <div class="studio-summary-scroll">
            <h3>{{ L('Selected components', 'اقلام انتخاب‌شده') }}</h3>
            <p v-if="!chosenParts.length" class="studio-summary-empty">{{ L('Choose a model to start.', 'برای شروع یک مدل انتخاب کن.') }}</p>
            <button
              v-for="part in chosenParts" :key="part.id" type="button"
              class="studio-summary-item" :class="{ active: activeSlot === part.slot }"
              :aria-label="L(part.name, part.faName)"
              @click="changeSlot(part.slot)">
              <span class="studio-summary-item-dot" :class="{ active: activeSlot === part.slot }" aria-hidden="true" />
              <span class="studio-summary-item-copy">
                <strong>{{ L(part.name, part.faName) }}</strong>
                <small>{{ titleFor(part.slot) }} <span v-if="liveCommerceEnabled && !part.availableUnits">{{ L(' · Out of stock', ' · ناموجود') }}</span></small>
              </span>
              <bdi v-if="liveCommerceEnabled && part.priceToman">{{ moneyToman(part.priceToman) }} {{ L('Toman', 'تومان') }}</bdi><bdi v-else-if="!liveCommerceEnabled">${{ numberFmt(part.price) }}</bdi><span v-else>{{ L('Unpriced', 'بدون قیمت') }}</span>
            </button>

            <div class="studio-system-report">
              <div class="studio-report-title">
                <span>{{ L('Evidence-based compatibility', 'سازگاری مستند قطعات') }}</span>
                <span :class="compatibility.verdict === 'compatible' ? 'studio-status-good' : compatibility.verdict === 'incompatible' ? 'studio-status-bad' : 'studio-status-unknown'">
                  {{ compatibility.verdict === 'incompatible'
                    ? L('INCOMPATIBLE', 'ناسازگار')
                    : compatibility.verdict === 'compatible'
                      ? L('VERIFIED COMPATIBLE', 'سازگاری تأییدشده')
                      : L('NOT VERIFIED', 'نیازمند بررسی') }}
                </span>
              </div>
              <p v-if="estimateWatts" class="studio-power-estimate">
                {{ L('Illustrative PSU estimate (not a certified minimum)', 'برآورد نمونه توان پاور (نه حداقل قطعی)') }}
                <bdi>{{ estimateWatts }} W</bdi>
              </p>
              <div v-if="compatibility.verdict === 'compatible'" class="studio-report-ok">
                <StoreIcon name="check" :size="17" />
                <span>{{ L('All required rules have verified evidence for these exact models.', 'همه بررسی‌های لازم برای مدل‌های دقیق انتخابی مستند و تأیید شده‌اند.') }}</span>
              </div>
              <div v-else-if="compatibility.verdict === 'unknown'" class="studio-report-issue">
                <span aria-hidden="true">i</span>
                <p>{{ L(
                  'Not certified: ' + compatibility.missingSlots.length + ' missing PC categories and ' + compatibility.pendingRules.length + ' checks without verified evidence (including BIOS, clearance and connectors).',
                  'سازگاری هنوز تأیید نشده: ' + compatibility.missingSlots.length + ' دسته قطعه انتخاب نشده و ' + compatibility.pendingRules.length + ' بررسی مدرک معتبر ندارد (از جمله BIOS، فضای کیس و کانکتورها).'
                ) }}</p>
              </div>
              <p class="studio-summary-note">{{ L(
                compatibility.verifiedRules.length + ' manufacturer-sourced checks • sample data never counts as verification.',
                compatibility.verifiedRules.length + ' بررسی با سند سازنده • اطلاعات نمونه به‌عنوان تأیید محاسبه نمی‌شوند.'
              ) }}</p>
              <div v-for="issue in issues" :key="issue.key" class="studio-report-issue" :class="{ critical: issue.severity === 'error' }">
                <span aria-hidden="true">{{ issue.severity === 'error' ? '!' : 'i' }}</span>
                <p>{{ L(issue.en, issue.fa) }}</p>
                <button type="button" @click="changeSlot(issue.slots[0]!)">{{ L('Fix', 'اصلاح') }}</button>
              </div>
            </div>
          </div>

          <div class="studio-summary-purchase">
            <div class="studio-grand-total">
              <span>{{ L('Estimated setup total', 'مجموع برآورد ستاپ') }}
                <small>{{ L('Estimated prices', 'قیمت‌های تخمینی') }}</small>
              </span>
              <strong v-if="liveCommerceEnabled"><bdi>{{ moneyToman(totalToman) }} {{ L('Toman', 'تومان') }}</bdi></strong><strong v-else><bdi>${{ numberFmt(total) }}</bdi></strong>
            </div>
            <button class="studio-add-cart" type="button" :disabled="isBusy || (liveCommerceEnabled ? !liveReady.length || compatibility.verdict === 'incompatible' : !readyToCart.length)" @click="addAvailable">
              <StoreIcon name="cart" :size="17" />
              {{ liveCommerceEnabled
                ? L('Add ' + liveReady.length + ' live items to cart', 'افزودن ' + liveReady.length + ' کالای واقعی به سبد')
                : L(`Add ${readyToCart.length} catalog items to cart`, `افزودن ${readyToCart.length} محصول موجود به سبد خرید`) }}
            </button>
            <p v-if="liveCommerceEnabled" class="studio-summary-note">
              {{ liveLoadError
                ? L('Live catalogue unavailable; no sample products are substituted.', 'کاتالوگ واقعی در دسترس نیست؛ کالای نمونه جایگزین نمی‌شود.')
                : liveLoadStatus === 'pending'
                  ? L('Loading live inventory...', 'در حال دریافت موجودی واقعی...')
                  : L('Live prices and stock come from the store database. Unknown compatibility requires manual verification before assembly.', 'قیمت و موجودی از دیتابیس فروشگاه می‌آیند؛ برای سازگاری نامشخص قبل از مونتاژ بررسی فنی لازم است.') }}
            </p>
            <div class="studio-inspector-actions">
              <button class="studio-save-btn" type="button" @click="saveBuild"><StoreIcon name="check" :size="16" />{{ L('Save setup', 'ذخیره ستاپ') }}</button>
              <button class="studio-share-btn" type="button" @click="share"><StoreIcon name="share" :size="16" />{{ L('Share', 'اشتراک‌گذاری') }}</button>
            </div>
            <p v-if="previewOnlyCount && !liveCommerceEnabled" class="studio-summary-note">{{ L(`${previewOnlyCount} components are not available for purchase yet.`, `${previewOnlyCount} قطعه فعلاً برای خرید در دسترس نیست.`) }}</p>
            <p v-if="message" class="studio-message" role="status">{{ message }}</p>
          </div>
        </aside>
      </div>
    </main>
    <SiteFooter />
  </div>
</template>

<!-- Intentionally unscoped: existing selectors and RTL styling remain unchanged. -->
<style src="../assets/css/setup-studio.css"></style>
<style src="../assets/css/setup-product-focus.css"></style>
<style src="../assets/css/setup-brand-filter.css"></style>
<style src="../assets/css/setup-one-screen.css"></style>
<style src="../assets/css/setup-stitch.css"></style>
