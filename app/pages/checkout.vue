<script setup lang="ts">
import { products } from '~/data/catalog';
import { productHref } from '~/utils/productRoutes';

const cart = useCart();
const account = useAccount();
const api = useCommerceApi();
const sandboxCheckoutEnabled = String(useRuntimeConfig().public.sandboxCheckoutEnabled) === 'true';
const { locale, t } = useLocale();
const fa = computed(() => locale.value === 'fa');
const L = (en: string, persian: string) => (fa.value ? persian : en);
const step = ref<'details' | 'review'>('details');
const attempted = ref(false);
const contact = reactive({ name: '', email: '', phone: '', city: '', address: '', postalCode: '' });

watch(() => account.user.value, (user) => {
  if (!user) return;
  if (!contact.name) contact.name = [user.firstName, user.lastName].filter(Boolean).join(' ');
  if (!contact.email) contact.email = user.email;
  if (!contact.phone) contact.phone = user.phone;
}, { immediate: true });

const lines = computed(() => Object.entries(cart.items.value).flatMap(([id, quantity]) => {
  const product = products.find((item) => item.id === Number(id));
  return product && quantity > 0 ? [{ ...product, quantity }] : [];
}));
const needsDelivery = computed(() => lines.value.some((item) => item.kind === 'physical'));
const detailsValid = computed(() =>
  contact.name.trim().length >= 2 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim()) &&
  (!needsDelivery.value || (contact.city.trim().length >= 2 && contact.address.trim().length >= 6))
);
const money = (amount: number) => '$' + new Intl.NumberFormat(fa.value ? 'fa-IR' : 'en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}).format(amount);
function review() {
  attempted.value = true;
  if (detailsValid.value && lines.value.length) {
    step.value = 'review';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
useSeoMeta({
  title: () => L('Checkout | DropZone', 'تسویه‌حساب | دراپ‌زون'),
  description: () => L('Review order details before payment.', 'بررسی مشخصات سفارش پیش از پرداخت.'),
  robots: 'noindex,nofollow',
});
</script>

<template>
  <div class="storefront dz-store dz-checkout" :dir="fa ? 'rtl' : 'ltr'">
    <SiteHeader />
    <main class="dz-checkout-shell">
      <nav class="dz-checkout-breadcrumb" :aria-label="L('Checkout steps', 'مراحل خرید')">
        <NuxtLink to="/cart">{{ L('Your cart', 'سبد خرید') }}</NuxtLink>
        <span aria-hidden="true">/</span>
        <span aria-current="step">{{ L('Checkout', 'تسویه‌حساب') }}</span>
      </nav>
      <header class="dz-checkout-heading">
        <span class="dz-checkout-kicker">{{ L('DROPZONE / CHECKOUT', 'دراپ‌زون / تسویه‌حساب') }}</span>
        <h1>{{ L('Review your order', 'سفارشت را بررسی کن') }}</h1>
        <p>{{ api.enabled && sandboxCheckoutEnabled
          ? L('Complete delivery details and create a sandbox-only order. No real payment is taken.', 'اطلاعات تحویل را تکمیل و سفارش آزمایشی ثبت کن؛ هیچ پرداخت واقعی انجام نمی‌شود.')
          : api.enabled
            ? L('Review live cart prices and stock. Checkout and payment remain disabled.', 'قیمت و موجودی واقعی سبد را بررسی کن. ثبت سفارش و پرداخت همچنان غیرفعال است.')
            : L('Review the order details. Ordering and payment are not available yet, and no details are submitted.', 'مشخصات سفارش را بررسی کن. ثبت سفارش و پرداخت فعلاً فعال نیست و اطلاعاتی ارسال نمی‌شود.') }}</p>
      </header>

      <CommerceCheckoutFlow v-if="api.enabled && sandboxCheckoutEnabled" />
      <CommerceCheckoutPreview v-else-if="api.enabled" />
      <section v-else-if="!cart.initialized.value" class="dz-checkout-notice" role="status">
        <h2>{{ L('Loading your cart', 'در حال دریافت سبد خرید') }}</h2>
        <p>{{ L('Restoring your cart...', 'در حال بازیابی سبد خرید...') }}</p>
      </section>
      <section v-else-if="!lines.length" class="dz-checkout-notice" role="status">
        <h2>{{ L('Your cart is empty', 'سبد خریدت خالیه') }}</h2>
        <p>{{ L('Add products to your cart to continue.', 'برای ادامه، چند محصول به سبد خرید اضافه کن.') }}</p>
        <Button to="/shop" variant="primary">{{ L('Explore products', 'مشاهده محصولات') }}</Button>
      </section>
      <div v-else class="dz-checkout-layout">
        <section class="dz-checkout-panel">
          <div class="dz-checkout-progress">
            <span :class="{ active: step === 'details' }">01 · {{ L('Your details', 'مشخصات') }}</span>
            <span :class="{ active: step === 'review' }">02 · {{ L('Review', 'بازبینی') }}</span>
            <span>03 · {{ L('Payment (locked)', 'پرداخت (غیرفعال)') }}</span>
          </div>
          <form v-if="step === 'details'" class="dz-checkout-form" novalidate @submit.prevent="review">
            <h2>{{ L('Contact information', 'اطلاعات تماس') }}</h2>
            <p>{{ L('These details are not saved or sent.', 'این اطلاعات ذخیره یا ارسال نمی‌شوند.') }}</p>
            <div class="dz-checkout-fields">
              <label>{{ L('Full name', 'نام و نام خانوادگی') }} <input v-model.trim="contact.name" type="text" autocomplete="name" required :placeholder="L('Your full name', 'نام کامل')" ></label>
              <label>{{ L('Email address', 'ایمیل') }} <input v-model.trim="contact.email" type="email" autocomplete="email" dir="ltr" required placeholder="name@example.com" ></label>
              <label>{{ L('Phone (optional)', 'تلفن (اختیاری)') }} <input v-model.trim="contact.phone" type="tel" autocomplete="tel" dir="ltr" ></label>
            </div>
            <template v-if="needsDelivery">
              <h2>{{ L('Delivery details', 'اطلاعات ارسال') }}</h2>
              <p>{{ L('Shipping fees and delivery times will be shown when ordering becomes available.', 'هزینه و زمان ارسال پس از فعال شدن ثبت سفارش مشخص می‌شود.') }}</p>
              <div class="dz-checkout-fields">
                <label>{{ L('City', 'شهر') }} <input v-model.trim="contact.city" type="text" autocomplete="address-level2" required ></label>
                <label class="wide">{{ L('Delivery address', 'آدرس ارسال') }} <textarea v-model.trim="contact.address" rows="3" autocomplete="street-address" required /></label>
                <label>{{ L('Postal code (optional)', 'کد پستی (اختیاری)') }} <input v-model.trim="contact.postalCode" type="text" autocomplete="postal-code" ></label>
              </div>
            </template>
            <div v-else class="dz-checkout-digital">{{ L('These items are digital and do not need a delivery address.', 'این محصولات دیجیتالی هستند و نیازی به نشانی ارسال ندارند.') }}</div>
            <p v-if="attempted && !detailsValid" class="dz-checkout-error" role="alert">{{ L('Please complete the required fields before reviewing.', 'لطفاً اطلاعات ضروری رو تکمیل کن.') }}</p>
            <Button class="dz-checkout-primary" type="submit" variant="primary" block>{{ L('Review order', 'بازبینی سفارش') }}</Button>
          </form>
          <div v-else class="dz-checkout-review">
            <h2>{{ L('Review your details', 'مشخصات رو بررسی کن') }}</h2>
            <dl>
              <div><dt>{{ L('Name', 'نام') }}</dt><dd>{{ contact.name }}</dd></div>
              <div><dt>{{ L('Email', 'ایمیل') }}</dt><dd dir="ltr">{{ contact.email }}</dd></div>
              <div v-if="needsDelivery"><dt>{{ L('City', 'شهر') }}</dt><dd>{{ contact.city }}</dd></div>
              <div v-if="needsDelivery"><dt>{{ L('Address', 'آدرس') }}</dt><dd>{{ contact.address }}</dd></div>
            </dl>
            <Button class="dz-checkout-secondary" type="button" @click="step = 'details'" variant="secondary" block>{{ L('Edit details', 'ویرایش مشخصات') }}</Button>
            <div class="dz-checkout-digital">{{ L('Ordering and payment are currently unavailable.', 'ثبت سفارش و پرداخت فعلاً در دسترس نیست.') }}</div>
            <Button class="dz-checkout-primary" type="button" disabled variant="primary" block>{{ L('Pay securely — coming soon', 'پرداخت امن — به‌زودی') }}</Button>
          </div>
        </section>
        <aside class="dz-checkout-panel dz-checkout-summary">
          <h2>{{ L('Order summary', 'خلاصه سفارش') }}</h2>
          <div v-for="line in lines" :key="line.id" class="dz-checkout-line">
            <NuxtLink :to="productHref(line, locale)"><img :src="line.image" :alt="L('Product illustration', 'تصویر محصول')" width="75" height="75" ></NuxtLink>
            <div><NuxtLink :to="productHref(line, locale)"><strong>{{ t(line.name) }}</strong></NuxtLink><small>{{ L('Quantity', 'تعداد') }}: {{ line.quantity }}</small></div>
            <b dir="ltr">{{ money(line.price * line.quantity) }}</b>
          </div>
          <div class="dz-checkout-total"><span>{{ L('Items subtotal', 'جمع محصولات') }}</span><strong dir="ltr">{{ money(cart.subtotal.value) }}</strong></div>
          <p class="dz-checkout-shipping">{{ L('Shipping, taxes and final totals will be calculated when ordering becomes available.', 'هزینه ارسال، مالیات و مبلغ نهایی پس از فعال شدن ثبت سفارش محاسبه می‌شود.') }}</p>
          <Button class="dz-checkout-back" to="/cart" variant="ghost" size="sm">{{ L('Edit cart', 'ویرایش سبد') }}</Button>
        </aside>
      </div>
    </main>
    <SiteFooter />
  </div>
</template>

<style scoped>
.dz-checkout { background:var(--color-background); min-height:100vh; color:var(--color-foreground); }
.dz-checkout-shell { max-width:1320px; margin:auto; padding:38px clamp(16px,3.3vw,48px) 100px; }
.dz-checkout-breadcrumb { display:flex; gap:12px; color:var(--color-info); font-size:13px; }
.dz-checkout-breadcrumb a:hover,.dz-checkout-back:hover { color:var(--color-primary-tint-25); }
.dz-checkout-heading { max-width:850px; margin:48px 0 42px; }
.dz-checkout-kicker { font-size:12px; font-weight:800; letter-spacing:.11em; color:var(--color-primary-tint-25); }
.dz-checkout-heading h1 { font-size:clamp(30px,4vw,52px); line-height:1.2; margin:14px 0 12px; }
.dz-checkout-heading p,.dz-checkout-form p,.dz-checkout-shipping { color:var(--color-muted); line-height:1.8; }
.dz-checkout-layout { display:grid; grid-template-columns:minmax(0,1.45fr) minmax(300px,.8fr); align-items:start; gap:24px; }
.dz-checkout-panel,.dz-checkout-notice { background:var(--dz-panel-background); border:1px solid var(--dz-panel-border); border-radius:18px; padding:clamp(18px,2.8vw,32px); box-shadow:var(--dz-panel-shadow); }
.dz-checkout-panel h2,.dz-checkout-notice h2 { font-size:21px; margin:12px 0; font-weight:780; }
.dz-checkout-progress { display:flex; flex-wrap:wrap; gap:10px; padding-bottom:23px; margin-bottom:24px; border-bottom:1px solid var(--color-border); }
.dz-checkout-progress span { font-size:12px; color:var(--color-info-shade-90); padding:8px 12px; border:1px solid var(--color-info-shade-30); border-radius:999px; }
.dz-checkout-progress .active { border-color:var(--color-primary); color:var(--color-primary-tint-75); background:color-mix(in srgb, var(--color-primary) 7.06%, transparent); }
.dz-checkout-form h2:not(:first-child) { margin-top:32px; }
.dz-checkout-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:18px; margin:20px 0 28px; }
.dz-checkout-fields label { display:grid; gap:9px; color:var(--color-foreground); font-size:13px; font-weight:700; }
.dz-checkout-fields .wide { grid-column:1/-1; }
.dz-checkout-fields input,.dz-checkout-fields textarea { width:100%; min-width:0; border:1px solid var(--color-info-shade-45); border-radius:10px; background:var(--color-background); color:var(--color-white); padding:13px 14px; outline:none; font:inherit; }
.dz-checkout-fields input:focus,.dz-checkout-fields textarea:focus { border-color:var(--color-primary-tint-25); box-shadow:0 0 0 3px color-mix(in srgb, var(--color-primary-tint-25) 10.2%, transparent); }
.dz-checkout-secondary { margin:15px 0; }
.dz-checkout-error { color:var(--color-danger-tint-50)!important; }
.dz-checkout-digital { background:var(--color-raised); border:1px solid var(--color-info-shade-45); color:var(--color-info-tint-50); padding:15px; border-radius:10px; line-height:1.8; margin:22px 0; }
.dz-checkout-line { display:flex; align-items:center; gap:12px; padding:15px 0; border-bottom:1px solid var(--color-info-shade-30); }
.dz-checkout-line img { width:70px; height:70px; object-fit:contain; border-radius:10px; background:var(--color-border); }
.dz-checkout-line div { flex:1; min-width:0; display:grid; gap:8px; overflow-wrap:anywhere; }
.dz-checkout-line strong { font-size:13px; }
.dz-checkout-line small { font-size:12px; color:var(--color-info); }
.dz-checkout-line b { white-space:nowrap; font-size:13px; }
.dz-checkout-total { display:flex; justify-content:space-between; gap:12px; font-size:18px; font-weight:800; margin:24px 0; }
.dz-checkout-back { margin-top:14px; }
.dz-checkout-review dl { margin:26px 0; display:grid; gap:16px; }
.dz-checkout-review dl div { display:grid; grid-template-columns:120px minmax(0,1fr); gap:12px; border-bottom:1px solid var(--color-info-shade-30); padding-bottom:12px; }
.dz-checkout-review dt { color:var(--color-muted); }.dz-checkout-review dd { margin:0; overflow-wrap:anywhere; }
.dz-checkout-notice { max-width:680px; }.dz-checkout-notice .ui-button { margin-top:20px; }
@media (max-width:880px) { .dz-checkout-layout { grid-template-columns:1fr; }.dz-checkout-summary { order:-1; } }
@media (max-width:520px) {
  .dz-checkout-shell { padding-block:26px 72px; }
  .dz-checkout-heading { margin-block:32px; }
  .dz-checkout-layout { gap:24px; }
  .dz-checkout-fields { gap:20px; }
  .dz-checkout-line { flex-wrap:wrap; }
  .dz-checkout-line b { margin-inline-start:auto; }
  .dz-checkout-primary,.dz-checkout-secondary { width:100%; }
  .dz-checkout-fields { grid-template-columns:1fr; }.dz-checkout-progress span { font-size:11px; }.dz-checkout-review dl div { grid-template-columns:1fr; } }
</style>
