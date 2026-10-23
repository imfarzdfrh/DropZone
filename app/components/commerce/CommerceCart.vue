<script setup lang="ts">
import { formatToman } from '~/utils/commerce'

const { locale } = useLocale()
const fa = computed(() => locale.value === 'fa')
const cart = useCommerceCart()
const note = ref('')
const lines = computed(() => cart.cart.value?.data.items || [])
const money = (value: string) => formatToman(value, fa.value ? 'fa' : 'en')
const title = (line: { title_fa: string; title_en: string | null }) =>
  fa.value ? line.title_fa : (line.title_en || line.title_fa)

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
  <div class="storefront dz-store dz-commerce-cart">
    <SiteHeader />
    <main>
      <StoreLayout>
        <nav class="dz-breadcrumb" :aria-label="fa ? 'مسیر صفحه' : 'Breadcrumb'">
          <NuxtLink to="/">{{ fa ? 'خانه' : 'Home' }}</NuxtLink>
          <StoreIcon name="next" :size="14" />
          <NuxtLink to="/shop">{{ fa ? 'فروشگاه' : 'Shop' }}</NuxtLink>
          <StoreIcon name="next" :size="14" />
          <span aria-current="page">{{ fa ? 'سبد خرید' : 'Cart' }}</span>
        </nav>
        <header class="dz-live-heading">
          <span class="section-kicker">DROPZONE / YOUR CART</span>
          <h1>{{ fa ? 'سبد خرید شما' : 'Your shopping cart' }}</h1>
          <p>{{ fa ? 'قیمت‌ها و موجودی از دیتابیس فروشگاه به‌روز می‌شوند.' : 'Prices and availability are updated from the store database.' }}</p>
        </header>
        <div v-if="cart.error.value || note" class="dz-live-empty" role="alert">
          {{ note || cart.error.value }}
          <button type="button" class="dz-live-reset" :disabled="cart.busy.value" @click="cart.refresh()">
            {{ fa ? 'تلاش دوباره' : 'Retry' }}
          </button>
        </div>
        <div v-if="!cart.initialized.value && !cart.error.value" class="dz-live-empty" role="status">
          {{ fa ? 'در حال دریافت سبد خرید...' : 'Loading shopping cart...' }}
        </div>
        <div v-else-if="lines.length" class="dz-live-cart-layout">
          <section class="dz-live-cart-items" :aria-label="fa ? 'محصولات سبد' : 'Cart items'">
            <article v-for="line in lines" :key="line.variant_id" class="dz-live-cart-line">
              <NuxtLink :to="'/products/' + line.slug" class="dz-live-cart-thumb">
                <img :src="line.image_url || '/images/catalog/setup.svg'" :alt="title(line)" width="200" height="160" loading="lazy">
              </NuxtLink>
              <div class="dz-live-cart-line-body">
                <h2><NuxtLink :to="'/products/' + line.slug">{{ title(line) }}</NuxtLink></h2>
                <p>{{ line.variant_title }} <small><bdi>{{ line.sku }}</bdi></small></p>
                <span class="dz-live-stock" :class="{ out: !line.is_available }">
                  {{ line.is_available
                    ? (fa ? 'موجود' : 'In stock')
                    : (fa ? 'موجودی کافی نیست یا محصول غیرفعال شده است' : 'Insufficient stock or product inactive') }}
                </span>
                <div class="dz-live-cart-quantity">
                  <button type="button" :disabled="cart.busy.value || line.quantity <= 1"
                    :aria-label="fa ? 'کم کردن تعداد' : 'Decrease quantity'"
                    @click="quantity(line.variant_id, line.quantity - 1)">−</button>
                  <strong>{{ line.quantity }}</strong>
                  <button type="button"
                    :disabled="cart.busy.value || !line.is_available || line.quantity >= 20 || line.quantity >= line.available_units"
                    :aria-label="fa ? 'زیاد کردن تعداد' : 'Increase quantity'"
                    @click="quantity(line.variant_id, line.quantity + 1)">＋</button>
                  <button type="button" class="dz-live-cart-remove" :disabled="cart.busy.value" @click="quantity(line.variant_id, 0)">
                    {{ fa ? 'حذف' : 'Remove' }}
                  </button>
                </div>
              </div>
              <div class="dz-live-cart-pricing">
                <del v-if="line.sale_price_toman !== null && line.sale_price_toman !== line.regular_price_toman">
                  <bdi>{{ money(line.regular_price_toman) }}</bdi>
                </del>
                <strong><bdi>{{ money(line.line_total_toman) }}</bdi> {{ fa ? 'تومان' : 'Toman' }}</strong>
                <small>{{ fa ? 'قیمت واحد:' : 'Unit price:' }} <bdi>{{ money(line.unit_price_toman) }}</bdi></small>
              </div>
            </article>
          </section>
          <aside class="dz-live-cart-summary">
            <span class="section-kicker">ORDER SUMMARY</span>
            <h2>{{ fa ? 'خلاصه سبد' : 'Cart summary' }}</h2>
            <div class="dz-live-cart-summary-row">
              <span>{{ fa ? 'تعداد کالا' : 'Items' }}</span>
              <strong>{{ cart.cart.value?.data.count ?? 0 }}</strong>
            </div>
            <div class="dz-live-cart-summary-row">
              <span>{{ fa ? 'جمع قیمت فعلی' : 'Current subtotal' }}</span>
              <strong><bdi>{{ money(cart.cart.value?.data.subtotal_toman || '0') }}</bdi> {{ fa ? 'تومان' : 'Toman' }}</strong>
            </div>
            <div v-if="cart.cart.value?.data.has_inventory_issues" class="dz-live-cart-warning" role="status">
              {{ fa ? 'برخی کالاها اکنون قابل سفارش نیستند. تعداد یا موجودی آن‌ها را بررسی کن.' : 'Some items are no longer available. Review quantities and stock.' }}
            </div>
            <p class="dz-live-checkout-note">
              {{ fa ? 'سبد خرید ثبت می‌شود، اما هنوز سفارش، رزرو کالا یا پرداخت آنلاین انجام نمی‌شود.' :
                'Your cart is saved, but order placement, inventory reservation, and online payment are not enabled yet.' }}
            </p>
            <button type="button" class="dz-live-card-action" disabled :aria-label="fa ? 'ثبت سفارش به‌زودی' : 'Checkout coming soon'">
              {{ fa ? 'ثبت سفارش (به‌زودی)' : 'Checkout coming soon' }}
            </button>
            <NuxtLink to="/shop" class="dz-live-cart-continue">
              {{ fa ? 'ادامه خرید' : 'Continue shopping' }} ↗
            </NuxtLink>
          </aside>
        </div>
        <div v-else-if="cart.initialized.value" class="dz-live-empty">
          <h2>{{ fa ? 'سبد خرید خالی است' : 'Your cart is empty' }}</h2>
          <p>{{ fa ? 'محصولات موردنظرت را از فروشگاه انتخاب کن.' : 'Choose a product from the shop to get started.' }}</p>
          <NuxtLink class="dz-live-card-action" to="/shop">{{ fa ? 'مشاهده فروشگاه' : 'Browse products' }}</NuxtLink>
        </div>
      </StoreLayout>
    </main>
    <SiteFooter />
  </div>
</template>
