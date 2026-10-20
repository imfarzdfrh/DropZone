<script setup lang="ts">
import {
  setupSlots, slotLabels, selectableSetupSlots, internalSetupSlots,
  getSetupPart, type SetupSelection, type SetupSlot,
} from '~/data/setup/parts';
import {
  analyzeSetup, recommendParts, catalogReadyIds, estimatedPowerRequirement, selectedParts,
} from '~/utils/setupCompatibility';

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
const STORAGE_KEY = 'dropzone-setup-builder-v1';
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
    'Create a custom gaming station and explore sample PC part compatibility.',
    'ستاپ گیمینگ دلخواه خود را بساز و سازگاری قطعات نمونه را بررسی کن.',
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
};
function choosePart(slot: SetupSlot, id: string) {
  const part = getSetupPart(id);
  if (!part || part.slot !== slot) return;
  selection.value = { ...selection.value, [slot]: id };
  message.value = L('Selection updated.', 'انتخاب به‌روزرسانی شد.');
}
function removePart(slot: SetupSlot) {
  const next = { ...selection.value };
  delete next[slot];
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

function reset() {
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
  <div class="storefront dz-store sb-root">
    <SiteHeader />
    <main class="sb-page">
      <header class="sb-heading">
        <div>
          <p class="sb-overline"><span class="sb-led" /> {{ L('THE DROPZONE LAB / INTERACTIVE BETA', 'آزمایشگاه دراپ‌زون / نسخه تعاملی آزمایشی') }}</p>
          <h1>{{ L('Build your', 'ستاپ گیمینگ') }} <em>{{ L('battlestation.', 'خودتو بساز.') }}</em></h1>
          <p>{{ L('Tap your desk setup, customize every part, then explore which PC components fit together.', 'روی تجهیزات میز بزن، هر قطعه را عوض کن و سازگاری قطعات داخل کیس را بررسی کن.') }}</p>
        </div>
        <div class="sb-head-actions">
          <Button variant="ghost" @click="reset"><StoreIcon name="close" :size="17" /> {{ L('Reset', 'شروع دوباره') }}</Button>
          <Button variant="outline" @click="share"><StoreIcon name="arrow" :size="17" /> {{ L('Share build', 'اشتراک ستاپ') }}</Button>
        </div>
      </header>

      <div class="sb-workspace">
        <div class="sb-stage-column">
          <section class="sb-scene-wrap" :aria-label="L('Interactive setup scene', 'صحنه تعاملی ستاپ')">
            <div class="sb-scene-header">
              <span><i class="sb-led" /> LIVE SETUP PREVIEW</span>
              <span class="sb-stage-id">DROPZONE // 01.0</span>
            </div>
            <div class="sb-scene" :style="{ '--sb-desk-accent': selected('desk')?.accent ?? '#efac49', '--sb-monitor-accent': selected('monitor')?.accent ?? '#efac49', '--sb-keyboard-accent': selected('keyboard')?.accent ?? '#efac49', '--sb-mouse-accent': selected('mouse')?.accent ?? '#efac49', '--sb-case-accent': selected('case')?.accent ?? '#efac49' }">
              <div class="sb-scene-grid" aria-hidden="true" />
              <div class="sb-scene-glow" aria-hidden="true" />
              <div class="sb-scene-title" aria-hidden="true"><span>01 / DESK STATION</span><strong>DROPZONE LAB</strong></div>

              <button type="button" class="sb-object sb-desk" :class="{ 'sb-object-active': activeSlot === 'desk' }"
                :aria-label="L('Choose desk', 'انتخاب میز')" @click="changeSlot('desk')">
                <span class="sb-desk-surface" /><span class="sb-desk-front" />
                <span class="sb-desk-leg sb-leg-left" /><span class="sb-desk-leg sb-leg-right" />
                <span class="sb-hotspot sb-desk-spot">+</span>
              </button>
              <button type="button" class="sb-object sb-monitor" :class="{ 'sb-object-active': activeSlot === 'monitor' }"
                :aria-label="L('Choose monitor', 'انتخاب مانیتور')" @click="changeSlot('monitor')">
                <span class="sb-monitor-frame"><span class="sb-monitor-screen"><span class="sb-scanlines" /><span>DROPZONE</span><b>LEVEL UP</b></span></span>
                <span class="sb-monitor-stand" />
                <span class="sb-hotspot">+</span>
              </button>
              <button type="button" class="sb-object sb-keyboard" :class="{ 'sb-object-active': activeSlot === 'keyboard' }"
                :aria-label="L('Choose keyboard', 'انتخاب کیبورد')" @click="changeSlot('keyboard')">
                <img src="/images/catalog/keyboard.svg" alt="" width="290" height="210">
                <span class="sb-hotspot">+</span>
              </button>
              <button type="button" class="sb-object sb-mouse" :class="{ 'sb-object-active': activeSlot === 'mouse' }"
                :aria-label="L('Choose mouse', 'انتخاب ماوس')" @click="changeSlot('mouse')">
                <img src="/images/catalog/mouse.svg" alt="" width="200" height="200">
                <span class="sb-hotspot">+</span>
              </button>
              <button type="button" class="sb-object sb-case" :class="{ 'sb-object-active': activeSlot === 'case' || activeTab === 'pc' }"
                :aria-label="L('Configure PC case', 'تنظیم قطعات کیس')" @click="changeSlot('case')">
                <span class="sb-case-shell">
                  <span class="sb-case-window">
                    <span class="sb-case-fan" /><span class="sb-case-fan" /><span class="sb-case-gpu" />
                  </span>
                  <span class="sb-case-light" />
                </span>
                <span class="sb-hotspot">+</span>
              </button>
              <div class="sb-scene-legend">
                <span>{{ L('CLICK AN ITEM TO CONFIGURE', 'برای انتخاب روی تجهیزات بزن') }}</span>
                <span class="sb-scene-live">● {{ L('INTERACTIVE', 'تعاملی') }}</span>
              </div>
            </div>
            <div class="sb-scene-dock">
              <div v-for="slot in selectableSetupSlots" :key="slot" class="sb-dock-item">
                <button type="button" :class="{ active: activeSlot === slot }" @click="changeSlot(slot)">
                  <span class="sb-dock-icon">{{ slotLabels[slot].icon }}</span>
                  <span><strong>{{ titleFor(slot) }}</strong><small>{{ partName(slot) }}</small></span>
                </button>
              </div>
            </div>
          </section>

          <section class="sb-health" aria-labelledby="sb-health-heading">
            <div class="sb-section-title">
              <div><span class="sb-eyebrow">02 / SYSTEM CHECK</span><h2 id="sb-health-heading">{{ L('Compatibility report', 'گزارش سازگاری قطعات') }}</h2></div>
              <span class="sb-health-status" :class="{ 'has-errors': blockingIssues.length }">
                {{ blockingIssues.length ? L('CHECK REQUIRED', 'نیاز به بررسی') : L('NO DETECTED CONFLICTS', 'تداخل شناخته‌شده‌ای نیست') }}
              </span>
            </div>
            <div class="sb-issues" aria-live="polite">
              <div v-if="!issues.length" class="sb-issue sb-issue-ok">
                <StoreIcon name="check" :size="21" />
                <div><strong>{{ L('Selected parts pass the current checks.', 'قطعات انتخابی از بررسی‌های فعلی عبور کرده‌اند.') }}</strong>
                <p>{{ L('Add CPU, RAM, GPU and PSU to check more relationships. This is not a manufacturer guarantee.', 'برای بررسی بیشتر پردازنده، رم، گرافیک و پاور را اضافه کن. این تأییدیه رسمی سازنده نیست.') }}</p></div>
              </div>
              <div v-for="issue in issues" :key="issue.key" class="sb-issue" :class="issue.severity === 'error' ? 'sb-issue-error' : 'sb-issue-warning'">
                <strong class="sb-issue-icon">{{ issue.severity === 'error' ? '!' : 'i' }}</strong>
                <div><strong>{{ L(issue.severity === 'error' ? 'Compatibility conflict' : 'Performance note', issue.severity === 'error' ? 'ناسازگاری قطعات' : 'نکته عملکردی') }}</strong>
                <p>{{ L(issue.en, issue.fa) }}</p>
                <button type="button" @click="changeSlot(issue.slots[0]!)">{{ L('Review part', 'بررسی قطعه') }} ↗</button></div>
              </div>
            </div>
            <p class="sb-disclaimer">{{ L('Demo specs and estimates only. Check manufacturer BIOS versions, power connectors, RAM QVL and case measurements before purchasing.', 'مشخصات و محاسبات نمایشی هستند. قبل از خرید، نسخه BIOS، کانکتورهای برق، فهرست رم‌های تأییدشده و ابعاد واقعی کیس را در سایت سازنده بررسی کنید.') }}</p>
          </section>
        </div>

        <aside class="sb-panel" aria-label="Setup configuration">
          <div class="sb-panel-header">
            <span class="sb-eyebrow">03 / BUILD CONTROLS</span>
            <h2>{{ L('Customize your setup', 'ستاپت را شخصی‌سازی کن') }}</h2>
            <p>{{ L('Select parts and see your station update.', 'قطعه را انتخاب کن و تغییرات ستاپ را ببین.') }}</p>
          </div>
          <div class="sb-tabs" role="group" :aria-label="L('Configuration area', 'بخش تنظیمات')">
            <button type="button" :class="{ active: activeTab === 'studio' }" :aria-pressed="activeTab === 'studio'" @click="activeTab = 'studio'; changeSlot('monitor')">{{ L('Desk setup', 'تجهیزات میز') }}</button>
            <button type="button" :class="{ active: activeTab === 'pc' }" :aria-pressed="activeTab === 'pc'" @click="activeTab = 'pc'; changeSlot('motherboard')">{{ L('Inside the PC', 'داخل کیس') }}</button>
          </div>
          <div class="sb-slot-grid" :aria-label="L('Select a component', 'انتخاب قطعه')">
            <button v-for="slot in visibleSlots" :key="slot"
              type="button" :class="{ active: activeSlot === slot, filled: !!selected(slot) }"
              :aria-pressed="activeSlot === slot" @click="changeSlot(slot)">
              <span aria-hidden="true">{{ slotLabels[slot].icon }}</span>{{ titleFor(slot) }}
              <i v-if="selected(slot)" aria-hidden="true">●</i>
            </button>
          </div>
          <div class="sb-picker">
            <div class="sb-picker-head">
              <div><span class="sb-eyebrow">{{ L('SELECT COMPONENT', 'انتخاب قطعه') }}</span><h3>{{ titleFor(activeSlot) }}</h3></div>
              <button v-if="selected(activeSlot)" type="button" @click="removePart(activeSlot)">{{ L('Remove', 'حذف') }}</button>
            </div>
            <div class="sb-parts-list" :aria-label="titleFor(activeSlot)">
              <button v-for="(option, index) in candidates" :key="option.part.id" type="button"
                class="sb-part" :class="{ selected: selection[activeSlot] === option.part.id, incompatible: !option.compatible }"
                :aria-pressed="selection[activeSlot] === option.part.id" @click="choosePart(activeSlot, option.part.id)">
                <span class="sb-part-art" :style="{ '--part-accent': option.part.accent }">
                  <span aria-hidden="true">{{ slotLabels[option.part.slot].icon }}</span>
                </span>
                <span class="sb-part-details">
                  <strong>{{ L(option.part.name, option.part.faName) }}</strong>
                  <small>{{ L(option.part.detail, option.part.faDetail) }}</small>
                  <span v-if="index === 0 && option.compatible && (activeTab === 'pc')" class="sb-reco-tag">✦ {{ L('RECOMMENDED', 'پیشنهادی') }}</span>
                  <span v-else-if="!option.compatible" class="sb-conflict-tag">{{ L('CONFLICT', 'ناسازگار') }}</span>
                  <span v-if="activeTab === 'pc'" class="sb-reason">{{ L(option.reasonEn, option.reasonFa) }}</span>
                  <span v-if="option.part.catalogId" class="sb-catalog-mark">{{ L('In DropZone catalog', 'موجود در کاتالوگ دراپ‌زون') }}</span>
                </span>
                <span class="sb-part-meta">
                  <bdi>${{ option.part.price.toFixed(0) }}</bdi>
                  <span class="sb-choice-check">{{ selection[activeSlot] === option.part.id ? '✓' : '+' }}</span>
                </span>
              </button>
            </div>
          </div>

          <div class="sb-summary">
            <div class="sb-summary-title">
              <span class="sb-eyebrow">04 / YOUR BUILD</span>
              <h3>{{ L('Current loadout', 'ترکیب فعلی ستاپ') }}</h3>
            </div>
            <div class="sb-summary-stats">
              <span>{{ L('Parts selected', 'قطعات انتخابی') }} <bdi>{{ chosenParts.length }}/{{ setupSlots.length }}</bdi></span>
              <span>{{ L('Estimated PSU', 'پاور پیشنهادی') }} <bdi>{{ estimateWatts ? estimateWatts + ' W' : '—' }}</bdi></span>
              <span>{{ L('Detected conflicts', 'ناسازگاری‌ها') }} <bdi>{{ blockingIssues.length }}</bdi></span>
            </div>
            <div class="sb-summary-total">
              <span>{{ L('Estimated demo total', 'جمع قیمت نمایشی') }}</span>
              <strong><bdi>${{ total.toLocaleString('en-US', { maximumFractionDigits: 0 }) }}</bdi></strong>
            </div>
            <p class="sb-summary-caption">{{ L('Prices are examples, not real offers. Selected custom PC parts cannot be ordered.', 'قیمت‌ها نمونه‌اند و پیشنهاد فروش واقعی نیستند. قطعات سفارشی کیس فعلاً قابل سفارش نیستند.') }}</p>
            <Button block :disabled="!readyToCart.length || isBusy" @click="addAvailable">
              <StoreIcon name="cart" :size="18" />
              {{ L(`Add ${readyToCart.length} catalog items`, `افزودن ${readyToCart.length} محصول کاتالوگ`) }}
            </Button>
            <p class="sb-summary-caption">{{ L(`${previewOnlyCount} custom-only parts excluded from cart.`, `${previewOnlyCount} قطعه نمایشی وارد سبد نمی‌شود.`) }}</p>
            <p v-if="message" class="sb-toast" role="status">{{ message }}</p>
            <NuxtLink class="sb-shop-link" to="/cart">{{ L('View cart', 'مشاهده سبد خرید') }} ↗</NuxtLink>
          </div>
        </aside>
      </div>
    </main>
    <SiteFooter />
  </div>
</template>
