<script setup lang="ts">
import type { CommerceProductsResponse } from '~/types/commerce'
import { formatToman } from '~/utils/commerce'
const api = useCommerceApi()

const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const L = (en: string, persian: string) => fa.value ? persian : en
const cart = useCommerceCart()
const account = useAccount()
const note = ref('')
const lines = computed(() => cart.cart.value?.data.items || [])
const money = (value: string) => formatToman(value, fa.value ? 'fa' : 'en')
const title = (line: { title_fa: string; title_en: string | null }) =>
  fa.value ? line.title_fa : (line.title_en || line.title_fa)
const demoBalance = computed(() =>
  account.user.value?.walletBalance.toLocaleString(fa.value ? 'fa-IR' : 'en-US', {
    style: 'currency', currency: 'USD',
  }) ?? null
)
const savings = computed(() => {
  const amount = lines.value.reduce((sum, line) => {
    const regular = BigInt(line.regular_price_toman)
    const price = BigInt(line.unit_price_toman)
    return sum + (regular > price ? (regular - price) * BigInt(line.quantity) : 0n)
  }, BigInt(0))
  return amount.toString()
})
const { data: recommended } = await useFetch<CommerceProductsResponse>(api.endpoint('/api/v1/products'), {
  query: { page: 1, limit: 6 },
})
const suggestions = computed(() =>
  (recommended.value?.data ?? []).filter((p) => !lines.value.some((line) => line.product_id === p.id)).slice(0, 3)
)

async function quantity(variantId: string, next: number) {
  note.value = ''
  try {
    await cart.setQuantity(variantId, next)
  } catch {
    note.value = fa.value
      ? 'تغییر موجودی یا تعداد امکان‌پذیر نیست. موجودی محصول را بررسی کن.'
      : 'Unable to change quantity. Please check stock availability.'
  }
}
</script>

<template>
  <div class="storefront dz-store dz-commerce-cart dzcx">
    <SiteHeader />
    <main class="dzcx-shell">
      <nav class="dz-breadcrumb dzcx-breadcrumb" :aria-label="L('Breadcrumb', 'مسیر صفحه')">
        <NuxtLink to="/">{{ L('Home', 'خانه') }}</NuxtLink>
        <StoreIcon name="next" :size="14" />
        <NuxtLink to="/shop">{{ L('Shop', 'فروشگاه') }}</NuxtLink>
        <StoreIcon name="next" :size="14" />
        <span aria-current="page">{{ L('Cart', 'سبد خرید') }}</span>
      </nav>

      <section class="dzcx-hero" :dir="fa ? 'rtl' : 'ltr'" :aria-label="L('Cart and wallet overview', 'نمای کلی کیف پول و سبد خرید')">
        <div class="dzcx-hero-main">
          <p class="dzcx-overline">{{ L('DROPZONE / CART CONTROL', 'دراپ‌زون / مدیریت سبد خرید') }}</p>
          <h1>{{ account.user.value ? L('Welcome back,', 'خوش برگشتی،') : L('Ready for your next upgrade?', 'آماده ارتقای بعدی هستی؟') }}
            <span v-if="account.user.value">{{ account.displayName.value }}</span>
          </h1>
          <p class="dzcx-hero-desc">{{ L('Your gear, your cart, all in one place.', 'تجهیزات انتخابی، سبد خرید و کیف پولت همه یک‌جا.') }}</p>
          <div class="dzcx-wallet">
            <div class="dzcx-wallet-caption"><StoreIcon name="wallet" :size="22" /> {{ L('Wallet information', 'اطلاعات کیف پول') }}</div>
            <div class="dzcx-wallet-amount" dir="ltr"><strong>{{ account.isReal ? '—' : (demoBalance ?? '—') }}</strong></div>
            <p class="dzcx-wallet-disclaimer">
              {{ account.isReal
                ? L('Real wallet payments and balances are unavailable. Your cart is priced in Toman.', 'موجودی و پرداخت کیف پول واقعی هنوز فعال نیستند. قیمت سبد خرید به تومان است.')
                : account.user.value
                  ? L('This demo USD balance cannot pay for Toman orders.', 'این موجودی نمایشی دلاری برای پرداخت سفارش‌های تومانی قابل استفاده نیست.')
                  : L('Sign in to view your demo wallet. Wallet payments are unavailable.', 'برای مشاهده کیف پول نمایشی وارد شو؛ پرداخت با کیف پول غیرفعال است.') }}
            </p>
            <div class="dzcx-wallet-actions">
              <NuxtLink class="dzcx-primary-link" :to="account.isReal ? (account.user.value ? '/account' : '/login') : account.user.value ? '/account/wallet' : '/login'">
                <StoreIcon :name="account.isReal ? 'user' : account.user.value ? 'wallet' : 'user'" :size="18" />
                {{ account.isReal ? (account.user.value ? L('Your account', 'حساب کاربری') : L('Sign in', 'ورود به حساب')) : account.user.value ? L('Demo wallet', 'کیف پول نمایشی') : L('Sign in', 'ورود به حساب') }}
              </NuxtLink>
              <NuxtLink class="dzcx-ghost-link" to="/shop">
                <StoreIcon name="cart" :size="18" />
                {{ L('Continue shopping', 'ادامه خرید') }}
              </NuxtLink>
            </div>
          </div>
        </div>
        <div class="dzcx-hero-art" aria-hidden="true">
          <img
            class="dzcx-hero-image"
            src="/images/cart/cart-showcase.png"
            alt=""
            width="1254"
            height="1254"
            decoding="async"
            fetchpriority="low"
          >
        </div>
      </section>

      <div v-if="cart.error.value || note" class="dzcx-feedback dz-live-empty" role="alert">
        {{ note || cart.error.value }}
        <button type="button" class="dz-live-reset" :disabled="cart.busy.value" @click="cart.refresh()">{{ L('Retry', 'تلاش دوباره') }}</button>
      </div>
      <CommerceLoadingGrid v-if="!cart.initialized.value && !cart.error.value" :count="2" />

      <div v-if="cart.initialized.value && !!cart.cart.value" class="dzcx-layout">
        <section class="dzcx-items" :dir="fa ? 'rtl' : 'ltr'" :aria-label="L('Cart items', 'محصولات سبد')">
          <header class="dzcx-section-title">
            <div class="dzcx-title-group">
              <div class="dzcx-icon"><StoreIcon name="cart" :size="24" /></div>
              <div>
                <h2>{{ L('Your shopping cart', 'سبد خرید شما') }} <span class="dzcx-count">{{ cart.cart.value?.data.count ?? 0 }}</span></h2>
                <p>{{ L('Live prices and available stock from the store.', 'قیمت‌ها و موجودی واقعی از دیتابیس فروشگاه دریافت می‌شوند.') }}</p>
              </div>
            </div>
            <NuxtLink class="dzcx-continue" to="/shop">{{ L('Keep browsing', 'ادامه خرید') }} <StoreIcon name="arrow" :size="16" /></NuxtLink>
          </header>

          <template v-if="lines.length">
            <div class="dzcx-tablehead" aria-hidden="true">
              <span>{{ L('Product', 'محصول') }}</span><span>{{ L('Quantity', 'تعداد') }}</span><span>{{ L('Total', 'قیمت کل') }}</span>
            </div>
            <div class="dz-live-cart-items grid gap-3.5 min-w-0">
              <article v-for="line in lines" :key="line.variant_id" class="dz-live-cart-line dzcx-line">
                <div class="dzcx-product">
                  <NuxtLink class="dz-live-cart-thumb dzcx-thumb" :to="'/products/' + line.slug" :aria-label="title(line)">
                    <img :src="api.mediaUrl(line.image_url) || '/images/catalog/setup.svg'" :alt="title(line)" width="180" height="150" loading="lazy">
                  </NuxtLink>
                  <div class="dz-live-cart-line-body dzcx-info">
                    <h3><NuxtLink :to="'/products/' + line.slug">{{ title(line) }}</NuxtLink></h3>
                    <p>{{ line.variant_title }} <small><bdi>{{ line.sku }}</bdi></small></p>
                    <span class="dz-live-stock" :class="{ out: !line.is_available }">
                      {{ line.is_available ? L('In stock', 'موجود') : L('Insufficient stock or product inactive', 'موجودی کافی نیست یا محصول غیرفعال شده است') }}
                    </span>
                  </div>
                </div>
                <div class="dz-live-cart-quantity dzcx-quantity flex items-center gap-3 flex-wrap mt-2.5">
                  <button type="button" :disabled="cart.busy.value || line.quantity <= 1" :aria-label="L('Decrease quantity', 'کم کردن تعداد')" @click="quantity(line.variant_id, line.quantity - 1)">−</button>
                  <strong>{{ line.quantity }}</strong>
                  <button type="button" :disabled="cart.busy.value || !line.is_available || line.quantity >= 20 || line.quantity >= line.available_units" :aria-label="L('Increase quantity', 'زیاد کردن تعداد')" @click="quantity(line.variant_id, line.quantity + 1)">+</button>
                </div>
                <div class="dz-live-cart-pricing dzcx-pricing">
                  <del v-if="line.sale_price_toman !== null && line.sale_price_toman !== line.regular_price_toman"><bdi>{{ money(line.regular_price_toman) }}</bdi></del>
                  <strong><bdi>{{ money(line.line_total_toman) }}</bdi><small> {{ L('Toman', 'تومان') }}</small></strong>
                  <small>{{ L('Unit price:', 'قیمت واحد:') }} <bdi>{{ money(line.unit_price_toman) }}</bdi></small>
                </div>
                <button type="button" class="dz-live-cart-remove dzcx-remove" :disabled="cart.busy.value" :aria-label="L('Remove product', 'حذف محصول')" @click="quantity(line.variant_id, 0)">
                  <StoreIcon name="close" :size="20" />
                </button>
              </article>
            </div>
          </template>
          <div v-else-if="cart.initialized.value" class="dzcx-empty">
            <StoreIcon name="cart" :size="42" />
            <h3>{{ L('Your cart is empty', 'سبد خرید خالی است') }}</h3>
            <p>{{ L('Find your next upgrade in the shop.', 'از فروشگاه محصول موردعلاقه‌ات را انتخاب کن.') }}</p>
            <NuxtLink class="dzcx-primary-link" to="/shop">{{ L('Browse products', 'مشاهده محصولات') }} <StoreIcon name="arrow" :size="18" /></NuxtLink>
          </div>

          <div v-if="suggestions.length" class="dzcx-recommend">
            <div class="dzcx-recommend-heading"><h3>{{ L('You might also like', 'شاید این‌ها رو هم دوست داشته باشی') }}</h3><NuxtLink to="/shop">{{ L('See all', 'نمایش همه') }} <StoreIcon name="arrow" :size="15" /></NuxtLink></div>
            <div class="dzcx-rec-grid">
              <article v-for="product in suggestions" :key="product.id" class="dzcx-rec">
                <NuxtLink :to="'/products/' + product.slug" class="dzcx-rec-image"><img :src="api.mediaUrl(product.image_url) || '/images/catalog/setup.svg'" :alt="title(product)" width="68" height="68" loading="lazy"></NuxtLink>
                <div class="dzcx-rec-desc"><NuxtLink :to="'/products/' + product.slug">{{ title(product) }}</NuxtLink><small v-if="product.starting_price_toman"><bdi>{{ money(product.starting_price_toman) }}</bdi> {{ L('Toman', 'تومان') }}</small></div>
                <NuxtLink class="dzcx-rec-view" :to="'/products/' + product.slug" :aria-label="L('View product', 'مشاهده محصول')"><StoreIcon name="arrow" :size="18" /></NuxtLink>
              </article>
            </div>
          </div>
        </section>

        <aside class="dz-live-cart-summary dzcx-summary" :dir="fa ? 'rtl' : 'ltr'">
          <div class="dzcx-title-group"><div class="dzcx-icon"><StoreIcon name="wallet" :size="23" /></div><h2>{{ L('Order summary', 'خلاصه سفارش') }}</h2></div>
          <div class="dz-live-cart-summary-row flex justify-between items-baseline gap-3.5 flex-wrap"><span>{{ L('Items', 'تعداد محصولات') }}</span><strong>{{ cart.cart.value?.data.count ?? 0 }}</strong></div>
          <div v-if="savings !== '0'" class="dz-live-cart-summary-row flex justify-between items-baseline gap-3.5 flex-wrap"><span>{{ L('Product discounts', 'تخفیف محصولات') }}</span><strong class="dzcx-savings">−<bdi>{{ money(savings) }}</bdi> {{ L('Toman', 'تومان') }}</strong></div>
          <div class="dz-live-cart-summary-row flex justify-between items-baseline gap-3.5 flex-wrap"><span>{{ L('Cart subtotal', 'جمع سبد خرید') }}</span><strong><bdi>{{ money(cart.cart.value?.data.subtotal_toman || '0') }}</bdi> {{ L('Toman', 'تومان') }}</strong></div>
          <div class="dzcx-wallet-split">
            <StoreIcon name="wallet" :size="20" />
            <div><strong>{{ L('Wallet payment unavailable', 'پرداخت با کیف پول غیرفعال است') }}</strong><p>{{ L('This wallet balance cannot be applied to your cart.', 'این موجودی کیف پول قابل استفاده در سبد خرید نیست.') }}</p></div>
          </div>
          <div v-if="cart.cart.value?.data.has_inventory_issues" class="dz-live-cart-warning" role="status">
            {{ L('Some items are no longer available. Review quantities and stock.', 'موجودی بعضی محصولات کافی نیست؛ تعداد را بررسی کن.') }}
          </div>
          <div class="dzcx-total"><span>{{ L('Current cart total', 'مبلغ فعلی سبد') }}</span><strong><bdi>{{ money(cart.cart.value?.data.subtotal_toman || '0') }}</bdi> {{ L('Toman', 'تومان') }}</strong></div>
          <NuxtLink
            v-if="lines.length" to="/checkout" class="dzcx-checkout dzcx-review-link"
            :aria-label="L('Review live cart without payment', 'بازبینی سبد واقعی بدون پرداخت')">
            {{ L('Review cart details', 'بازبینی جزئیات سبد') }} <StoreIcon name="shield" :size="20" />
          </NuxtLink>
          <button v-else type="button" class="dzcx-checkout" disabled>{{ L('Cart is empty', 'سبد خرید خالی است') }}</button>
          <p class="dz-live-checkout-note">{{ L('Review only. Checkout, payment and inventory reservation remain unavailable.', 'این مرحله فقط بازبینی است؛ ثبت سفارش، پرداخت و رزرو موجودی غیرفعال‌اند.') }}</p>
          <div class="dzcx-trust"><StoreIcon name="shield" :size="26" /><div><strong>{{ L('Order overview', 'نمای کلی سفارش') }}</strong><small>{{ L('No charge or inventory reservation takes place.', 'هیچ مبلغی کسر یا کالایی رزرو نمی‌شود.') }}</small></div></div>
          <div class="dzcx-perks">
            <div><StoreIcon name="cart" :size="22" /><span>{{ L('Edit items', 'ویرایش سبد') }}</span></div>
            <div><StoreIcon name="wallet" :size="22" /><span>{{ L('Wallet details', 'اطلاعات کیف پول') }}</span></div>
            <div><StoreIcon name="help" :size="22" /><span>{{ L('Support', 'پشتیبانی') }}</span></div>
          </div>
        </aside>
      </div>
    </main>
    <SiteFooter />
  </div>
</template>

<style>
.dz-commerce-cart.dzcx { background: radial-gradient(ellipse at 53% 0%, #0a343b 0%, transparent 42%), #09111c; color: #edf6f9; min-height: 100vh; }
.dzcx .dzcx-shell { max-width: 1490px; margin: 0 auto; padding: 22px clamp(15px, 3vw, 42px) 84px; }
.dzcx .dzcx-breadcrumb { margin: 0 0 18px; }
.dzcx .dzcx-hero {
  display: grid; grid-template-columns: minmax(0,1.5fr) minmax(220px,.7fr); gap: 20px;
  position: relative; isolation: isolate; overflow: hidden; min-height: 330px;
  padding: clamp(24px,3vw,40px); border: 1px solid #39767a; border-radius: 24px;
  background: linear-gradient(122deg, #172c39, #073643 65%, #091722);
  box-shadow: 0 16px 50px #0006, inset 0 1px #c7ffff24;
}
.dzcx .dzcx-hero::after { content:''; position:absolute; inset:-100px 35% -180px -110px; z-index:-1; background:radial-gradient(ellipse, #20eec02a,transparent 65%); pointer-events:none; }
.dzcx .dzcx-hero-main { display:grid; align-content:center; gap:12px; min-width:0; z-index:1; }
.dzcx .dzcx-overline { color:#9fe6e4; font: 800 11px/1.5 system-ui,sans-serif; letter-spacing:.2em; margin:0; }
.dzcx .dzcx-hero h1 { font-size:clamp(26px,2.5vw,36px); line-height:1.35; margin:0; }
.dzcx .dzcx-hero h1 span { color:#6af3e8; }
.dzcx .dzcx-hero-desc { color:#bdd3de; font-size:14px; margin:0; }
.dzcx .dzcx-wallet { max-width:760px; display:grid; gap:10px; padding:22px; border:1px solid #37d9d58a; border-radius:20px; background:linear-gradient(110deg,#0a242fff,#115a5cbb); box-shadow:0 0 22px #05ddc81b; }
.dzcx .dzcx-wallet-caption { display:flex; gap:8px; align-items:center; color:#e0fcfe; font-size:14px; }
.dzcx .dzcx-wallet-caption .store-icon { color:#6effed; }
.dzcx .dzcx-wallet-amount strong { color:#fff; font:800 clamp(30px,3.6vw,49px)/1.2 system-ui,sans-serif; text-shadow:0 0 20px #63effc72; }
.dzcx .dzcx-wallet-disclaimer { margin:0; font-size:12px; color:#a4d1da; line-height:1.7; }
.dzcx .dzcx-wallet-actions { display:flex; flex-wrap:wrap; gap:10px; }
.dzcx .dzcx-primary-link,.dzcx .dzcx-ghost-link {
  display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:44px; padding:8px 16px;
  border:1px solid #4c7881; border-radius:11px; text-decoration:none; font-size:13px; font-weight:750;
}
.dzcx .dzcx-primary-link { background:linear-gradient(110deg,#23e1f1,#4ce8bb); border-color:transparent; color:#06212c; }
.dzcx .dzcx-ghost-link { color:#defcff; background:#0c2534a6; }
.dzcx .dzcx-hero-art {
  position: relative;
  display: grid;
  place-items: center;
  align-self: stretch;
  min-width: 0;
  min-height: 260px;
  padding: 12px 18px;
  isolation: isolate;
}
.dzcx .dzcx-hero-art::before {
  position: absolute;
  z-index: -1;
  width: 80%;
  height: 70%;
  border-radius: 50%;
  background: radial-gradient(ellipse, rgb(44 218 229 / 14%), rgb(242 179 84 / 7%) 43%, transparent 75%);
  filter: blur(17px);
  pointer-events: none;
  content: '';
}
.dzcx .dzcx-hero-image {
  display: block;
  width: min(100%, 310px);
  height: auto;
  max-height: 310px;
  object-fit: contain;
  filter: drop-shadow(0 16px 21px rgb(0 0 0 / 25%));
}
.dzcx .dzcx-layout { display:grid; grid-template-columns:minmax(0,1.7fr) minmax(290px,.85fr); direction:ltr; gap:20px; margin-top:22px; align-items:start; }
.dzcx .dzcx-items,.dzcx .dzcx-summary { min-width:0; border:1px solid #294450; border-radius:17px; padding:clamp(16px,2vw,24px); background:linear-gradient(145deg,#0e2030,#0b1723); box-shadow:0 10px 35px #0003; }
.dzcx .dzcx-section-title { display:flex; gap:16px; justify-content:space-between; align-items:center; flex-wrap:wrap; margin-bottom:20px; }
.dzcx .dzcx-title-group { display:flex; align-items:center; gap:12px; }
.dzcx .dzcx-icon { display:grid; place-items:center; flex:0 0 auto; width:43px; height:43px; color:#55e5e9; border:1px solid #2b7d83; border-radius:11px; background:#0a3842; }
.dzcx .dzcx-section-title h2,.dzcx .dzcx-summary h2 { margin:0; font-size:21px; }
.dzcx .dzcx-section-title p { color:#9aafbd; font-size:12px; margin:3px 0 0; }
.dzcx .dzcx-count { font-size:12px; border-radius:7px; padding:3px 7px; background:#2de4e1; color:#05242a; }
.dzcx .dzcx-continue { display:inline-flex; align-items:center; gap:6px; border:1px solid #354f5c; padding:10px 12px; border-radius:9px; color:#d8f7f9; font-size:12px; }
.dzcx .dzcx-tablehead { display:grid; grid-template-columns:minmax(0,1fr) 124px minmax(200px,.74fr) 40px; gap:24px; padding:12px; border:1px solid #294351; border-radius:9px; background:#1a2c3a; font-size:12px; color:#c4d2da; }
.dzcx .dz-live-cart-items { display:grid; gap:0; }
.dzcx .dz-live-cart-line.dzcx-line {
  display:grid;
  grid-template-columns:minmax(0,1fr) 124px minmax(200px,.74fr) 40px;
  align-items:center;
  column-gap:24px;
  row-gap:18px;
  padding:24px 8px;
  border:0;
  border-bottom:1px solid #223a48;
  border-radius:0;
  background:transparent;
}
.dzcx .dzcx-product { display:flex; align-items:center; gap:12px; min-width:0; }
.dzcx .dz-live-cart-thumb.dzcx-thumb { flex:0 0 auto; width:84px; min-height:86px; border:1px solid #2e515c; border-radius:11px; background:#192c39; overflow:hidden; }
.dzcx .dzcx-thumb img { width:100%; height:83px; object-fit:contain; }
.dzcx .dzcx-info { min-width:0; display:grid; gap:6px; }
.dzcx .dzcx-info h3 { font-size:16px; margin:0; line-height:1.35; overflow-wrap:anywhere; }
.dzcx .dzcx-info h3 a:hover { color:#58eee5; }
.dzcx .dzcx-info p { color:#a8bbc7; font-size:12px; margin:0; overflow-wrap:anywhere; }
.dzcx .dzcx-info small { opacity:.7; }
.dzcx .dzcx-info .dz-live-stock { font-size:12px; }
.dzcx .dz-live-cart-quantity.dzcx-quantity { width:max-content; display:flex; flex-wrap:nowrap; gap:0; margin:0; border:1px solid #35515c; border-radius:8px; overflow:hidden; background:#102331; }
.dzcx .dzcx-quantity button { min-width:44px; min-height:44px; border:0; border-radius:0; background:#1d3545; color:#ecffff; padding:0; }
.dzcx .dzcx-quantity strong { min-width:32px; font-size:14px; text-align:center; }
.dzcx .dz-live-cart-pricing.dzcx-pricing {
  display:grid;
  min-width:0;
  align-content:center;
  justify-self:stretch;
  gap:7px;
  text-align:start;
}
.dzcx .dzcx-pricing strong {
  display:flex;
  align-items:baseline;
  flex-wrap:wrap;
  gap:3px 6px;
  font-size:17px;
  color:#f5d49e;
  white-space:normal;
}
.dzcx .dzcx-pricing bdi {
  white-space:nowrap;
  direction:ltr;
  unicode-bidi:isolate;
  font-variant-numeric:tabular-nums;
}
.dzcx .dzcx-pricing strong small { font-size:11px; font-weight:500; color:#a6c3cc; }
.dzcx .dzcx-pricing > small,.dzcx .dzcx-pricing del { font-size:11px; color:#9bb1c0; }
.dzcx .dz-live-cart-remove.dzcx-remove { min-width:40px; height:40px; display:grid; place-items:center; border:1px solid #345260; border-radius:9px; background:#152a38; color:#c1d5df; padding:0; cursor:pointer; }
.dzcx .dzcx-remove:hover { color:#ffabab; border-color:#c76666; }
.dzcx .dzcx-remove:disabled { opacity:.45; cursor:not-allowed; }
.dzcx .dz-live-cart-summary.dzcx-summary { display:grid; gap:12px; position:sticky; top:16px; }
.dzcx .dz-live-cart-summary-row { padding:15px 0; border-top:1px solid #28414d; font-size:13px; color:#c3d5de; flex-wrap:wrap; }
.dzcx .dz-live-cart-summary-row strong { color:#e8f8fd; font-size:14px; }
.dzcx .dz-live-cart-summary-row strong.dzcx-savings { color:#f2aa63; }
.dzcx .dzcx-wallet-split { display:flex; gap:10px; align-items:start; padding:12px; border:1px solid #27515a; border-radius:11px; background:#102e37; color:#7ce1e1; }
.dzcx .dzcx-wallet-split strong { font-size:13px; color:#d2edf0; }
.dzcx .dzcx-wallet-split p { margin:5px 0 0; font-size:11px; color:#a6c3ce; line-height:1.6; }
.dzcx .dzcx-total { display:grid; gap:9px; padding:18px 0; border-top:1px solid #345969; }
.dzcx .dzcx-total span { color:#c2dae1; font-size:13px; }
.dzcx .dzcx-total strong { font-size:clamp(20px,2.1vw,27px); color:#58e9e6; text-shadow:0 0 17px #52ffff44; }
.dzcx .dzcx-checkout { display:flex; justify-content:center; align-items:center; gap:8px; width:100%; min-height:53px; border:0; border-radius:11px; background:linear-gradient(95deg,#24deef,#46eac5); color:#06262b; font-size:15px; font-weight:800; opacity:.55; cursor:not-allowed; }
.dzcx .dz-live-checkout-note { color:#a7bfca; font-size:12px; line-height:1.7; margin:0; }
.dzcx .dzcx-trust { display:flex; align-items:center; gap:10px; padding:12px; border:1px solid #226773; border-radius:11px; background:#0c303a; color:#64dcd4; }
.dzcx .dzcx-trust strong { display:block; color:#defbf9; font-size:12px; }
.dzcx .dzcx-trust small { display:block; color:#9ebdc6; margin-top:4px; font-size:11px; }
.dzcx .dzcx-perks { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:7px; }
.dzcx .dzcx-perks > div { display:grid; place-items:center; text-align:center; gap:6px; min-height:76px; padding:7px; font-size:11px; color:#b9d4dc; border:1px solid #2b4755; border-radius:10px; }
.dzcx .dzcx-perks .store-icon { color:#7ce3ed; }
.dzcx .dzcx-empty,.dzcx .dzcx-feedback { display:grid; justify-items:center; gap:12px; padding:55px 15px; text-align:center; }
.dzcx .dzcx-empty .store-icon { color:#62e5e7; }
.dzcx .dzcx-empty h3 { margin:0; font-size:21px; }
.dzcx .dzcx-empty p { margin:0; font-size:13px; color:#adbfca; }
.dzcx .dzcx-recommend { margin-top:22px; padding:15px; border:1px solid #294a58; border-radius:13px; background:#0c2633; }
.dzcx .dzcx-recommend-heading { display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px; }
.dzcx .dzcx-recommend-heading h3 { font-size:15px; margin:0; }
.dzcx .dzcx-recommend-heading a { color:#67e4e2; font-size:12px; display:inline-flex; gap:5px; align-items:center; }
.dzcx .dzcx-rec-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:9px; }
.dzcx .dzcx-rec { display:flex; align-items:center; gap:7px; min-width:0; border:1px solid #274758; border-radius:10px; padding:8px; background:#0d1c29; }
.dzcx .dzcx-rec-image { flex:0 0 auto; width:55px; }
.dzcx .dzcx-rec-image img { width:55px; height:60px; object-fit:contain; }
.dzcx .dzcx-rec-desc { display:grid; gap:6px; min-width:0; flex:1; }
.dzcx .dzcx-rec-desc a { font-size:12px; font-weight:750; overflow-wrap:anywhere; }
.dzcx .dzcx-rec-desc small { font-size:10px; color:#a0d3db; }
.dzcx .dzcx-rec-view { flex:0 0 auto; display:grid; place-items:center; width:30px; height:34px; color:#5de6e8; border:1px solid #27718a; border-radius:7px; }
.dzcx .dzcx-review-link { opacity: 1; cursor: pointer; text-decoration: none; text-align: center; }
.dzcx .dzcx-review-link:hover { filter: brightness(1.08); }
.dzcx .dzcx-review-link:active { filter: brightness(.95); }
.dzcx .dzcx-review-link:focus-visible { outline: 3px solid #78f5e6; outline-offset: 3px; }
@media (max-width:1200px) {
  .dzcx .dzcx-layout { grid-template-columns:minmax(0,1fr) minmax(255px,.7fr); gap:13px; }
  .dzcx .dzcx-rec-grid { grid-template-columns:1fr; }
  .dzcx .dz-live-cart-line.dzcx-line,
.dzcx .dzcx-tablehead {
  grid-template-columns:minmax(0,1fr) 124px minmax(190px,.74fr) 40px;
  column-gap:18px;
}
.dzcx .dz-live-cart-line.dzcx-line { row-gap:18px; }
}
@media (max-width:960px) {
  .dzcx .dzcx-layout { grid-template-columns:1fr; }
  .dzcx .dzcx-summary { position:static; }
  .dzcx .dzcx-rec-grid { grid-template-columns:repeat(3,minmax(0,1fr)); }
}
@media (max-width:720px) {
  .dzcx .dzcx-shell { padding:12px 12px 48px; }
  .dzcx .dzcx-hero { grid-template-columns:1fr; min-height:0; padding:18px; border-radius:16px; }
  .dzcx .dzcx-hero-art {
    display:grid;
    min-height:0;
    padding:0 16px 8px;
  }
  .dzcx .dzcx-hero-image {
    width:min(100%,215px);
    max-height:180px;
  }
  .dzcx .dzcx-wallet { padding:16px; }
  .dzcx .dzcx-wallet-amount strong { font-size:32px; }
  .dzcx .dzcx-layout { gap:15px; margin-top:14px; }
  .dzcx .dzcx-items,.dzcx .dzcx-summary { padding:14px; }
  .dzcx .dzcx-tablehead { display:none; }
  .dzcx .dz-live-cart-line.dzcx-line {
    grid-template-columns:minmax(0,1fr) minmax(190px,auto);
    column-gap:24px;
    row-gap:18px;
    padding:21px 6px;
    position:relative;
  }
  .dzcx .dzcx-product { grid-column:1/-1; padding-inline-end:44px; }
  .dzcx .dzcx-quantity { grid-column:1; grid-row:2; }
  .dzcx .dzcx-pricing { grid-column:2; grid-row:2; justify-items:end; }
  .dzcx .dzcx-remove { position:absolute; inset-block-start:14px; inset-inline-end:0; }
  .dzcx .dzcx-rec-grid { grid-template-columns:1fr; }
  .dzcx .dzcx-section-title { align-items:start; }
  .dzcx .dzcx-thumb { width:70px!important; min-height:70px!important; }
  .dzcx .dzcx-thumb img { height:68px!important; }
}
@media (max-width: 520px) {
  /* Stacking prevents long Toman prices from touching quantity controls. */
  .dzcx .dz-live-cart-line.dzcx-line {
    grid-template-columns:minmax(0,1fr);
    row-gap:16px;
    padding-block:22px;
  }
  .dzcx .dzcx-product { grid-column:1; grid-row:1; }
  .dzcx .dzcx-quantity { grid-column:1; grid-row:2; justify-self:start; }
  .dzcx .dzcx-pricing {
    grid-column:1;
    grid-row:3;
    justify-self:stretch;
    justify-items:start;
    padding-block-start:13px;
    border-top:1px solid #2b4652;
  }
}
@media (prefers-reduced-motion:reduce) {
  .dzcx *, .dzcx *::before, .dzcx *::after { transition:none!important; animation:none!important; }
}
</style>