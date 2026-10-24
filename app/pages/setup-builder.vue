<script setup lang="ts">
import {
  setupSlots, slotLabels, selectableSetupSlots, internalSetupSlots,
  getSetupPart, type SetupSelection, type SetupSlot,
} from '~/data/setup/parts';
import {
  analyzeSetup, recommendParts, catalogReadyIds, estimatedPowerRequirement, selectedParts,
} from '~/utils/setupCompatibility';
import { setupShowcaseArtwork } from '~/utils/setupShowcase';
import { brandsForSlot, filterByBrand, setupBrandLabel } from '~/data/setup/brands';

const { locale } = useLocale();
const L = (en: string, fa: string) => locale.value === 'fa' ? fa : en;
const cart = useCart();
const router = useRouter();
const selection = ref<SetupSelection>({
  desk: 'desk-carbon', monitor: 'monitor-horizon', keyboard: 'keyboard-strike',
  mouse: 'mouse-vector', case: 'case-flow', motherboard: 'mb-asus-b650',
});
const activeSlot = ref<SetupSlot>('monitor');
const activeTab = ref<'studio' | 'pc'>('studio');
const hydrated = ref(false);
const message = ref('');
const isBusy = ref(false);
const productList = ref<HTMLElement | null>(null);
const lightPresets = [
  { id: 'violet', color: '#b95cff', name: 'Violet', fa: 'بنفش' },
  { id: 'cyan', color: '#39dce8', name: 'Cyan', fa: 'فیروزه‌ای' },
  { id: 'ice', color: '#a2a7ff', name: 'Ice', fa: 'یخی' },
  { id: 'rose', color: '#f56bc9', name: 'Pink', fa: 'صورتی' },
  { id: 'lilac', color: '#8e62f8', name: 'Lilac', fa: 'یاسی' },
] as const;
type LightPreset = (typeof lightPresets)[number]['id'];
const lightPreset = ref<LightPreset>('violet');
const accent = computed(() =>
  lightPresets.find((preset) => preset.id === lightPreset.value)?.color ?? '#b95cff',
);
const isPcArea = computed(() => activeTab.value === 'pc');
const numberFmt = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 0 });
const studioPicture = (slot: SetupSlot) => setupShowcaseArtwork[slot];
const availableSlotParts = computed(() => visibleCandidates.value.length);

const STORAGE_KEY = 'dropzone-setup-builder-v1';
const BRAND_FILTER_KEY = 'dropzone-setup-brand-filters-v1';
const brandFilters = ref<Partial<Record<SetupSlot, string>>>({});
const activeBrand = computed(() => brandFilters.value[activeSlot.value] ?? 'all');
const activeBrandList = computed(() => brandsForSlot(activeSlot.value));
const brandCounts = computed<Record<string, number>>(() => {
  const result: Record<string, number> = {};
  for (const item of candidates.value) {
    result[item.part.brand] = (result[item.part.brand] ?? 0) + 1;
  }
  return result;
});
const visibleCandidates = computed(() => filterByBrand(candidates.value, activeBrand.value));
const recommendedVisible = computed(() =>
  visibleCandidates.value.find((item) => item.compatible),
);
function setBrand(slot: SetupSlot, brandId: string) {
  if (brandId !== 'all' && !brandsForSlot(slot).some((item) => item.id === brandId)) return;
  brandFilters.value = { ...brandFilters.value, [slot]: brandId };
  // A brand facet only filters available models. It never silently changes
  // the already selected PC component or bypasses compatibility checks.
  message.value = '';
}
const partBrand = (slot: SetupSlot, brand: string) =>
  setupBrandLabel(slot, brand, locale.value === 'fa');
const selected = (slot: SetupSlot) => getSetupPart(selection.value[slot]);
const titleFor = (slot: SetupSlot) =>
  locale.value === 'fa' ? slotLabels[slot].fa : slotLabels[slot].en;
const partName = (slot: SetupSlot) => {
  const part = selected(slot);
  return part ? L(part.name, part.faName) : L('Choose', 'انتخاب کن');
};

useSeoMeta({
  title: () => L('Build Your Setup | DropZone', 'ستاپ خودتو بساز | دراپ‌زون'),
  description: () => L(
    'Preview selected gaming equipment in detail and explore sample PC part compatibility.',
    'محصول انتخابی را با تصویر بزرگ و مشخصات فنی بررسی کن و سازگاری قطعات را ببین.',
  ),
});

const issues = computed(() => analyzeSetup(selection.value));
const blockingIssues = computed(() => issues.value.filter((item) => item.severity === 'error'));
const chosenParts = computed(() => selectedParts(selection.value));
const total = computed(() => chosenParts.value.reduce((sum, part) => sum + part.price, 0));
const readyToCart = computed(() => catalogReadyIds(selection.value));
const previewOnlyCount = computed(() => chosenParts.value.filter((part) => !part.catalogId).length);
const estimateWatts = computed(() => estimatedPowerRequirement(selection.value));
const candidates = computed(() => recommendParts(selection.value, activeSlot.value));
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
function focusChoices() {
  if (!import.meta.client) return;
  nextTick(() => {
    productList.value?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    productList.value?.querySelector<HTMLButtonElement>('button')?.focus();
  });
}
function choosePart(slot: SetupSlot, id: string) {
  const part = getSetupPart(id);
  if (!part || part.slot !== slot) return;
  selection.value = { ...selection.value, [slot]: id };
  message.value = L('Selection updated.', 'انتخاب به‌روزرسانی شد.');
}
function removePart(slot: SetupSlot) {
  const next = { ...selection.value };
  Reflect.deleteProperty(next, slot);
  selection.value = next;
  message.value = L('Item removed.', 'آیتم حذف شد.');
}
function validSelection(value: unknown): SetupSelection {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  const safe: SetupSelection = {};
  for (const slot of setupSlots) {
    const id = source[slot];
    if (typeof id === 'string' && id.length < 64 && getSetupPart(id)?.slot === slot) {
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
          if (typeof id === 'string' && (id === 'all' || brandsForSlot(slot).some((brand) => brand.id === id))) {
            safe[slot] = id;
          }
        }
        brandFilters.value = safe;
      }
    }
    const savedLight = localStorage.getItem('dropzone-studio-light-v1');
    if (lightPresets.some((preset) => preset.id === savedLight)) {
      lightPreset.value = savedLight as LightPreset;
    }
    if (Object.keys(shared).length) {
      selection.value = validSelection(shared);
    } else {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) selection.value = validSelection(JSON.parse(stored));
    }
  } catch {
    /* Private browsing, corrupt storage, and malformed links use safe defaults. */
  }
  hydrated.value = true;
});
watch(selection, (value) => {
  if (!hydrated.value) return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch { /* Storage disabled. */ }
}, { deep: true });
watch(brandFilters, (value) => {
  if (!hydrated.value) return;
  try { localStorage.setItem(BRAND_FILTER_KEY, JSON.stringify(value)); } catch { /* Storage disabled. */ }
}, { deep: true });

function setLight(preset: LightPreset) {
  lightPreset.value = preset;
  if (import.meta.client) {
    try { localStorage.setItem('dropzone-studio-light-v1', preset); } catch { /* optional storage */ }
  }
}
function saveBuild() {
  if (!import.meta.client) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(selection.value));
    localStorage.setItem('dropzone-studio-light-v1', lightPreset.value);
    message.value = L('Your setup was saved in this browser.', 'ستاپ شما در همین مرورگر ذخیره شد.');
  } catch {
    message.value = L('Unable to save in this browser.', 'ذخیره در این مرورگر امکان‌پذیر نیست.');
  }
}
function reset() {
  brandFilters.value = {};
  selection.value = {
    desk: 'desk-carbon', monitor: 'monitor-horizon', keyboard: 'keyboard-strike',
    mouse: 'mouse-vector', case: 'case-flow', motherboard: 'mb-asus-b650',
  };
  changeSlot('monitor');
  void router.replace({ path: '/setup-builder', query: {} });
  message.value = L('Demo setup restored.', 'ستاپ اولیه بازگردانی شد.');
}
async function share() {
  if (!import.meta.client) return;
  const url = new URL(window.location.href);
  url.search = '';
  for (const slot of setupSlots) {
    const id = selection.value[slot];
    if (id && getSetupPart(id)?.slot === slot) url.searchParams.set(slot, id);
  }
  try {
    await navigator.clipboard.writeText(url.toString());
    message.value = L('Share link copied.', 'لینک اشتراک‌گذاری کپی شد.');
  } catch {
    message.value = L('Clipboard unavailable. Copy the page URL from your browser.', 'کپی خودکار ممکن نیست. لینک را از نوار آدرس مرورگر بردار.');
  }
}
function addAvailable() {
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
    `${added} matching demo catalog items added. Custom PC parts are not sold yet.`,
    `${added} محصول موجود در کاتالوگ به سبد اضافه شد. قطعات سفارشی کیس هنوز قابل خرید نیستند.`,
  );
}
</script>

<template>
  <div class="storefront dz-store studio-page">
    <SiteHeader />
    <main class="studio-shell">
      <header class="studio-toolbar">
        <div class="studio-toolbar-title">
          <span class="studio-eyebrow"><span class="studio-symbol">✦</span> DROPZONE LAB / {{ L('INTERACTIVE BUILDER', 'سازنده تعاملی') }}</span>
          <h1>{{ L('Build Your', 'ستاپ رویایی') }} <em>{{ L('Dream Setup', 'خودتو بساز') }}</em></h1>
          <p>{{ L('Choose a category, pick a model, and review your setup—all in one place.', 'اول دسته‌بندی رو انتخاب کن، بعد مدل دلخواهت رو بزن و همون‌جا نتیجه رو ببین.') }}</p>
        </div>
        <div class="studio-toolbar-actions">
          <span class="studio-live-tag"><span />{{ L('STUDIO ONLINE', 'استودیو فعال') }}</span>
          <Button variant="ghost" @click="reset"><StoreIcon name="close" :size="16" />{{ L('Reset', 'بازنشانی') }}</Button>
        </div>
      </header>

      <div class="studio-layout">
        <aside class="studio-library" :aria-label="L('Choose equipment and models', 'انتخاب تجهیزات و مدل‌ها')">
          <div class="studio-library-top">
            <div class="studio-mini-title"><span>{{ L('1 · SELECT A PART', '۱ · انتخاب قطعه') }}</span><span class="studio-dot-menu">•••</span></div>
            <div class="studio-mini-tabs" role="group" :aria-label="L('Setup area', 'بخش ستاپ')">
              <button type="button" :class="{ active: !isPcArea }" :aria-pressed="!isPcArea" @click="changeSlot('monitor')">{{ L('Desk gear', 'تجهیزات میز') }}</button>
              <button type="button" :class="{ active: isPcArea }" :aria-pressed="isPcArea" @click="changeSlot('motherboard')">{{ L('PC build', 'قطعات کیس') }}</button>
            </div>
            <div class="studio-category-grid" :aria-label="L('Select a category', 'انتخاب دسته‌بندی')">
              <button v-for="slot in visibleSlots" :key="slot" type="button" :class="{ active: activeSlot === slot }" :aria-pressed="activeSlot === slot" @click="changeSlot(slot)">
                <span class="studio-category-icon" aria-hidden="true">{{ slotLabels[slot].icon }}</span>
                <span class="studio-category-label">{{ titleFor(slot) }}</span>
                <span v-if="selected(slot)" class="studio-category-check" aria-hidden="true">●</span>
              </button>
            </div>
          </div>

          <div class="studio-library-products">
            <SetupBrandFilter
              :key="activeSlot"
              :brands="activeBrandList"
              :selected="activeBrand"
              :counts="brandCounts"
              :total="candidates.length"
              @select="(brandId) => setBrand(activeSlot, brandId)"
            />
            <p v-if="activeBrand !== 'all' && selected(activeSlot) && selected(activeSlot)?.brand !== activeBrand"
              class="studio-brand-selection-note">
              {{ L('Filter active. Your previously selected model remains in the setup until you choose another.', 'فیلتر فعال است. مدل قبلی تا وقتی مدل تازه‌ای انتخاب نکنید در ستاپ حفظ می‌شود.') }}
            </p>
            <div class="studio-library-heading">
              <span>{{ titleFor(activeSlot) }}</span>
              <small>{{ L(`${availableSlotParts} options`, `${availableSlotParts} انتخاب`) }}</small>
            </div>
            <div ref="productList" class="studio-library-scroll">
              <button v-for="(option, index) in visibleCandidates" :key="option.part.id" type="button"
                class="studio-product-tile"
                :class="{ selected: selection[activeSlot] === option.part.id, conflict: !option.compatible }"
                :aria-pressed="selection[activeSlot] === option.part.id"
                :aria-label="L(option.part.name, option.part.faName)"
                :title="L(option.reasonEn, option.reasonFa)"
                @click="choosePart(activeSlot, option.part.id)">
                <span class="studio-product-art" :style="{ '--part-color': option.part.accent }">
                  <img v-if="studioPicture(activeSlot)" class="studio-product-image" :src="studioPicture(activeSlot)" alt="" loading="lazy" width="120" height="90">
                  <span v-else class="studio-product-art-symbol" aria-hidden="true">{{ slotLabels[activeSlot].icon }}</span>
                  <span v-if="selection[activeSlot] === option.part.id" class="studio-product-selected" aria-hidden="true">✓</span>
                </span>
                <span class="studio-product-brand">{{ partBrand(activeSlot, option.part.brand) }}</span>
                <span class="studio-product-name">{{ L(option.part.name, option.part.faName) }}</span>
                <span class="studio-product-cost"><bdi>${{ numberFmt(option.part.price) }}</bdi></span>
                <span v-if="!option.compatible" class="studio-tile-warning">{{ L('CONFLICT', 'ناسازگار') }}</span>
                <span v-else-if="index === 0 && isPcArea" class="studio-tile-recommended">✦ {{ L('RECOMMENDED', 'پیشنهادی') }}</span>
              </button>
              <div v-if="!visibleCandidates.length" class="studio-brand-empty" role="status">
                <strong>{{ L('No demo models for this brand yet', 'هنوز مدل نمایشی از این برند نداریم') }}</strong>
                <p>{{ L('This brand is supported as a filter, but no matching product is in the demo catalog. Your existing selection stays saved.', 'این برند قابل انتخاب است اما هنوز مدلی از آن در کاتالوگ نمونه نیست. انتخاب قبلی شما حفظ می‌شود.') }}</p>
                <button type="button" @click="setBrand(activeSlot, 'all')">{{ L('Show all brands', 'نمایش همه برندها') }}</button>
              </div>
            </div>
          </div>
        </aside>

        <section class="studio-stage" :aria-label="L('Selected product preview and specifications', 'پیش‌نمایش و مشخصات محصول انتخابی')">
          <div class="studio-stage-top">
            <div class="studio-stage-breadcrumb"><span>01</span> / {{ L('2 · YOUR CHOICE', '۲ · انتخاب شما') }} <span class="studio-separator">/</span> <strong>{{ L('PREVIEW & SPECS', 'تصویر و مشخصات') }}</strong></div>
            <div class="studio-stage-mode"><span class="studio-stage-mode-led" />{{ L('PRODUCT PREVIEW', 'پیش‌نمایش محصول') }}</div>
          </div>

          <SetupProductShowcase :setup-slot="activeSlot" :part="selected(activeSlot)" :accent="accent" />

          <div class="studio-stage-bottom">
            <div class="studio-stage-bottom-selection">
              <span class="studio-breadcrumb-number">02</span>
              <span><small>{{ L('VIEWING', 'در حال مشاهده') }}</small><strong>{{ titleFor(activeSlot) }}</strong></span>
              <span class="studio-current-name">{{ partName(activeSlot) }}</span>
            </div>
            <button type="button" @click="changeSlot(activeTab === 'pc' ? 'monitor' : 'motherboard')">
              {{ activeTab === 'pc' ? L('Back to desk', 'بازگشت به میز') : L('Configure PC', 'تنظیم قطعات کیس') }} <StoreIcon name="arrow" :size="17" />
            </button>
          </div>

          <div class="studio-system-report">
            <div class="studio-report-title">
              <span><span class="studio-bolt">✦</span> {{ L('SMART BUILD CHECK', 'بررسی هوشمند قطعات') }}</span>
              <span :class="blockingIssues.length ? 'studio-status-bad' : 'studio-status-good'">
                {{ blockingIssues.length ? L(`${blockingIssues.length} incompatibilities`, `${blockingIssues.length} ناسازگاری`) : L('NO KNOWN CONFLICTS', 'بدون تداخل شناخته‌شده') }}
              </span>
            </div>
            <div v-if="!issues.length" class="studio-report-ok">
              <StoreIcon name="check" :size="20" />
              <span>{{ L('Selected parts pass current basic checks. Add CPU, RAM, graphics and power for more guidance.', 'قطعات فعلی از بررسی اولیه عبور کردند. برای پیشنهاد دقیق‌تر پردازنده، رم، گرافیک و پاور را هم انتخاب کن.') }}</span>
            </div>
            <div v-for="issue in issues" :key="issue.key" class="studio-report-issue" :class="{ critical: issue.severity === 'error' }">
              <span aria-hidden="true">{{ issue.severity === 'error' ? '!' : 'i' }}</span>
              <p>{{ L(issue.en, issue.fa) }}</p>
              <button type="button" @click="changeSlot(issue.slots[0]!)">{{ L('Fix', 'اصلاح') }} <StoreIcon name="arrow" :size="16" /></button>
            </div>
            <p class="studio-verify-note">{{ L('Illustrative prices and hardware data. Check real manufacturer specifications before purchasing.', 'قیمت‌ها و مشخصات نمونه‌اند؛ پیش از خرید، سازگاری واقعی را از سازنده استعلام کن.') }}</p>
          </div>
        </section>

        <aside class="studio-inspector" :aria-label="L('Customize setup and summary', 'شخصی‌سازی و خلاصه ستاپ')">
          <div class="studio-profile">
            <div class="studio-avatar" aria-hidden="true">D</div>
            <div class="studio-profile-copy"><strong>{{ L('Your setup', 'ستاپ شما') }}</strong><small>{{ L('Custom gaming station', 'ستاپ گیمینگ اختصاصی') }}</small></div>
            <span class="studio-profile-status"><i />{{ L('Draft', 'پیش‌نویس') }}</span>
          </div>

          <div class="studio-inspector-section">
            <div class="studio-inspector-title">
              <h2>{{ L('Personalize', 'شخصی‌سازی') }}</h2>
              <span class="studio-inspector-number">01</span>
            </div>
            <p class="studio-inspector-description">{{ L('Choose the glow color behind your product preview.', 'رنگ نورپردازی پس‌زمینه محصول رو انتخاب کن.') }}</p>
            <div class="studio-palette" role="group" :aria-label="L('Lighting color', 'رنگ نورپردازی')">
              <button v-for="preset in lightPresets" :key="preset.id" type="button"
                :style="{ '--swatch': preset.color }"
                :aria-label="L(preset.name, preset.fa)"
                :aria-pressed="lightPreset === preset.id"
                :class="{ selected: lightPreset === preset.id }"
                :title="L(preset.name, preset.fa)"
                @click="setLight(preset.id)">
                <span /><i v-if="lightPreset === preset.id" aria-hidden="true">✓</i>
              </button>
            </div>
          </div>

          <div class="studio-inspector-section studio-inspector-product">
            <div class="studio-inspector-title">
              <h2>{{ L('Customizing', 'تنظیم تجهیزات') }}</h2><span class="studio-inspector-number">02</span>
            </div>
            <div class="studio-selected-card" :style="{ '--part-color': selected(activeSlot)?.accent ?? accent }">
              <span class="studio-selected-illustration" aria-hidden="true">
                <img v-if="studioPicture(activeSlot)" :src="studioPicture(activeSlot)" alt="" width="100" height="80">
                <span v-else>{{ slotLabels[activeSlot].icon }}</span>
              </span>
              <span class="studio-selected-copy">
                <small>{{ titleFor(activeSlot) }} · {{ selected(activeSlot) ? partBrand(activeSlot, selected(activeSlot)!.brand) : L('Not selected', 'انتخاب نشده') }}</small>
                <strong>{{ partName(activeSlot) }}</strong>
                <span v-if="selected(activeSlot)" class="studio-selected-price"><bdi>${{ numberFmt((selected(activeSlot)?.price ?? 0)) }}</bdi></span>
              </span>
            </div>
            <div class="studio-selected-actions">
              <button type="button" @click="focusChoices"><StoreIcon name="filter" :size="16" />{{ L('Change model', 'تغییر مدل') }}</button>
              <button type="button" :disabled="!selected(activeSlot)" @click="removePart(activeSlot)">{{ L('Remove', 'حذف') }}</button>
            </div>
            <details v-if="isPcArea && visibleCandidates.length" class="studio-smart-tip">
              <summary>✦ {{ L('Smart part suggestion', 'پیشنهاد قطعه سازگار') }}</summary>
              <p>{{ L(recommendedVisible?.reasonEn ?? 'No compatible model from this brand for your current build.', recommendedVisible?.reasonFa ?? 'فعلاً مدل سازگاری از این برند برای ترکیب فعلی شما وجود ندارد.') }}</p>
              <button v-if="recommendedVisible && selection[activeSlot] !== recommendedVisible.part.id" type="button"
                @click="choosePart(activeSlot, recommendedVisible!.part.id)">{{ L('Use recommended part', 'انتخاب قطعه پیشنهادی') }} <StoreIcon name="arrow" :size="16" /></button>
            </details>
          </div>

          <div class="studio-inspector-section studio-build-details">
            <div class="studio-inspector-title"><h2>{{ L('Your loadout', 'لیست قطعات') }}</h2><span class="studio-inspector-number">03</span></div>
            <div class="studio-build-metrics">
              <span>{{ L('Selected items', 'تعداد قطعات') }} <bdi>{{ chosenParts.length }}/{{ setupSlots.length }}</bdi></span>
              <span>{{ L('Recommended PSU', 'پاور پیشنهادی') }} <bdi>{{ estimateWatts ? estimateWatts + ' W' : '—' }}</bdi></span>
              <span>{{ L('Compatibility', 'سازگاری') }} <strong :class="{ 'studio-error-color': !!blockingIssues.length }">{{ blockingIssues.length ? L('Review', 'بررسی شود') : L('No conflicts', 'بدون تداخل') }}</strong></span>
            </div>
            <div class="studio-grand-total">
              <span>{{ L('Estimated setup total', 'جمع قیمت تخمینی') }}</span>
              <strong><bdi>${{ numberFmt(total) }}</bdi></strong>
            </div>
            <div class="studio-inspector-actions">
              <button class="studio-save-btn" type="button" @click="saveBuild"><StoreIcon name="check" :size="17" />{{ L('Save my setup', 'ذخیره ستاپ من') }}</button>
              <button type="button" class="studio-share-btn" @click="share"><StoreIcon name="share" :size="17" />{{ L('Share', 'اشتراک‌گذاری') }}</button>
            </div>
            <button class="studio-add-cart" type="button" :disabled="!readyToCart.length || isBusy" @click="addAvailable">
              <StoreIcon name="cart" :size="17" />{{ L(`Add ${readyToCart.length} catalog items to cart`, `افزودن ${readyToCart.length} محصول به سبد`) }}
            </button>
            <p v-if="previewOnlyCount" class="studio-summary-note">{{ L(`${previewOnlyCount} preview-only components cannot be purchased yet.`, `${previewOnlyCount} قطعه صرفاً نمایشی است و فعلاً قابل خرید نیست.`) }}</p>
            <p v-if="message" class="studio-message" role="status">{{ message }}</p>
            <NuxtLink class="studio-cart-link" to="/cart">{{ L('View shopping cart', 'مشاهده سبد خرید') }} <StoreIcon name="arrow" :size="16" /></NuxtLink>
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
