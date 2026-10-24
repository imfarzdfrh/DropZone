<script setup lang="ts">
import { products } from '~/data/catalog';
import { productHref } from '~/utils/productRoutes';

const { t, locale } = useLocale();
const commerceEnabled = String(useRuntimeConfig().public.commerceCatalogEnabled) === 'true';
const fa = computed(() => locale.value === 'fa');
const L = (en: string, persian: string) => (fa.value ? persian : en);
const money = (amount: number) =>
  '$' +
  new Intl.NumberFormat(fa.value ? 'fa-IR' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

useSeoMeta({
  title: () => t('Your cart | Dropzone'),
  description: () => t('Review your Dropzone products before checkout.'),
});

const cart = useCart();
const account = useAccount();
const useWalletFunds = ref(false);
const checkoutMessage = ref('');

const cartLines = computed(() =>
  Object.entries(cart.items.value)
    .map(([id, quantity]) => {
      const product = products.find((item) => item.id === Number(id));
      return product ? { ...product, quantity } : null;
    })
    .filter((item) => item !== null),
);

const savedOnProducts = computed(() =>
  Math.round(
    cartLines.value.reduce(
      (sum, line) => sum + Math.max(0, (line.compareAtPrice ?? line.price) - line.price) * line.quantity,
      0,
    ) * 100,
  ) / 100,
);
const originalTotal = computed(() => Math.round((cart.subtotal.value + savedOnProducts.value) * 100) / 100);
const walletBalance = computed(() => Math.max(0, account.user.value?.walletBalance ?? 0));
const walletContribution = computed(() =>
  useWalletFunds.value && account.user.value
    ? Math.min(cart.subtotal.value, walletBalance.value)
    : 0,
);
const remainingAfterWallet = computed(() =>
  Math.max(0, Math.round((cart.subtotal.value - walletContribution.value) * 100) / 100),
);
const suggestions = computed(() =>
  products.filter((product) => product.featured && !cart.items.value[product.id]).slice(0, 3),
);

watch(
  [() => cart.subtotal.value, useWalletFunds],
  () => {
    checkoutMessage.value = '';
  },
);

function toggleWallet() {
  if (!account.user.value) return;
  useWalletFunds.value = !useWalletFunds.value;
}

function beginCheckout() {
  if (!cart.count.value) return;
  checkoutMessage.value = walletContribution.value
    ? 'Checkout is not connected. Wallet funds have not been charged.'
    : 'Checkout is not connected yet. Your cart is saved while you browse.';
}
</script>

<template>
  <CommerceCart v-if="commerceEnabled" />
  <main v-else class="storefront dzc-page">
    <SiteHeader />
    <div class="dzc-shell">
      <section class="dzc-hero" :dir="fa ? 'rtl' : 'ltr'" :aria-label="L('Your wallet and cart', 'کیف پول و سبد خرید')">
        <div class="dzc-hero-copy">
          <span class="dzc-eyebrow">{{ L('DROPZONE / CART CONTROL', 'دراپ‌زون / مرکز خرید شما') }}</span>
          <h1>
            {{ account.user.value ? L('Welcome back,', 'خوش برگشتی،') : L('Ready for your next upgrade?', 'آماده ارتقای بعدی هستی؟') }}
            <em v-if="account.user.value">{{ account.displayName.value }}</em>
          </h1>
          <p class="dzc-hero-intro">
            {{ L('Your next gaming upgrade starts here. Review your picks and wallet in one place.', 'محصولات انتخابی و موجودی کیف پولت رو یک‌جا ببین و با خیال راحت بررسی کن.') }}
          </p>
          <div class="dzc-wallet">
            <div class="dzc-wallet-top">
              <StoreIcon name="wallet" :size="22" />
              <span>{{ L('Your wallet balance', 'موجودی کیف پول شما') }}</span>
            </div>
            <div class="dzc-wallet-amount" dir="ltr">
              <strong v-if="account.user.value" :aria-label="L('Wallet balance: ' + money(walletBalance), 'موجودی کیف پول: ' + money(walletBalance))">{{ money(walletBalance) }}</strong>
              <strong v-else>—</strong>
              <small>{{ account.user.value ? 'USD' : L('Sign in to see your balance', 'برای نمایش موجودی وارد شوید') }}</small>
            </div>
            <div class="dzc-wallet-actions">
              <Button
                class="dzc-topup"
                variant="primary"
                :to="account.user.value ? '/account/wallet' : '/login'"
              >
                <StoreIcon :name="account.user.value ? 'wallet' : 'user'" :size="18" />
                {{ account.user.value ? L('Top up wallet', 'افزایش موجودی') : t('Sign in') }}
              </Button>
              <Button v-if="account.user.value" class="dzc-use" variant="outline" :disabled="cart.subtotal.value === 0 || walletBalance === 0" :aria-pressed="useWalletFunds" @click="toggleWallet">
                <StoreIcon name="check" :size="18" />
                {{ useWalletFunds ? L('Wallet enabled', 'کیف پول فعال شد') : t('Use wallet funds') }}
              </Button>
              <Button v-else class="dzc-use" variant="outline" to="/login">
                <StoreIcon name="wallet" :size="18" />
                {{ L('About the wallet', 'درباره کیف پول') }}
              </Button>
            </div>
          </div>
        </div>
        <div class="dzc-hero-art" aria-hidden="true">
          <div class="dzc-art-copy"><span>{{ L('DROPZONE / CHECKOUT', 'دراپ‌زون / سبد خرید') }}</span><strong v-if="fa">بیشتر بازی کن<br>هوشمندانه‌تر خرید کن</strong><strong v-else>PLAY<br>MORE<br>PAY LESS</strong></div>
        </div>
        <div class="dzc-preview-tag">{{ L('DEMO CHECKOUT', 'پرداخت آزمایشی') }}</div>
      </section>

      <div class="dzc-layout">
        <section class="dzc-items" :dir="fa ? 'rtl' : 'ltr'" aria-labelledby="dzc-cart-title">
          <div class="dzc-section-header">
            <div class="dzc-title-wrap">
              <div class="dzc-icon-square"><StoreIcon name="cart" :size="23" /></div>
              <div>
                <h2 id="dzc-cart-title">
                  {{ L('Your shopping cart', 'سبد خرید شما') }}
                  <span class="dzc-count">{{ cart.count.value }}</span>
                </h2>
                <p>{{ L('Review the items before checkout.', 'محصولات انتخاب‌شده‌ات را بررسی و ویرایش کن.') }}</p>
              </div>
            </div>
            <Button variant="outline" class="dzc-browse" to="/shop">
              {{ t('Keep browsing') }}
              <StoreIcon name="arrow" :size="17" />
            </Button>
          </div>

          <template v-if="cartLines.length">
            <div class="dzc-tablehead" aria-hidden="true">
              <span>{{ L('Product', 'محصول') }}</span>
              <span>{{ t('QUANTITY') }}</span>
              <span>{{ L('Line total', 'قیمت کل') }}</span>
              <span></span>
            </div>
            <article v-for="line in cartLines" :key="line.id" class="cart-line dzc-line">
              <div class="dzc-product">
                <NuxtLink :to="productHref(line, locale)" class="dzc-thumb" :aria-label="t(line.name)">
                  <img :src="line.image" :alt="t(line.name)" width="100" height="100" loading="lazy">
                </NuxtLink>
                <div class="dzc-product-detail">
                  <h3><NuxtLink :to="productHref(line, locale)">{{ t(line.name) }}</NuxtLink></h3>
                  <small>{{ t(line.summary) }}</small>
                  <span class="dzc-category">{{ t(line.platform) }}</span>
                </div>
              </div>

              <div class="dzc-quantity" :aria-label="L('Quantity for ' + t(line.name), 'تعداد ' + t(line.name))">
                <Button
                  variant="ghost"
                  size="icon"
                  :disabled="line.quantity <= 1"
                  :aria-label="t('Remove one') + ' ' + t(line.name)"
                  @click="cart.setQuantity(line.id, line.quantity - 1)"
                >−</Button>
                <span>{{ line.quantity }}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  :disabled="line.quantity >= 99"
                  :aria-label="t('Add one') + ' ' + t(line.name)"
                  @click="cart.setQuantity(line.id, line.quantity + 1)"
                >+</Button>
              </div>

              <div class="dzc-line-price">
                <strong dir="ltr">{{ money(line.price * line.quantity) }}</strong>
                <small>{{ money(line.price) }} {{ L('each', 'قیمت واحد') }}</small>
              </div>
              <Button
                class="dzc-remove"
                variant="outline"
                size="icon"
                :aria-label="t('Remove')"
                :title="t('Remove') + ' ' + t(line.name)"
                @click="cart.removeFromCart(line.id)"
              ><StoreIcon name="close" :size="19" /></Button>
            </article>
          </template>

          <div v-else class="dzc-empty">
            <StoreIcon name="cart" :size="50" />
            <h3>{{ t('Your cart is taking a breather.') }}</h3>
            <p>{{ t('There are plenty of good looks still waiting to be found.') }}</p>
            <Button variant="primary" class="dzc-topup" to="/shop">
              {{ t('Explore the shop') }} <StoreIcon name="arrow" :size="18" />
            </Button>
          </div>

          <section v-if="suggestions.length" class="dzc-recommendations" :aria-label="L('Recommended products', 'محصولات پیشنهادی')">
            <div class="dzc-recommend-head">
              <h3>{{ L('You might also like', 'شاید این محصولات هم خوشت بیاد') }}</h3>
              <NuxtLink to="/shop">{{ L('View all', 'نمایش همه') }} <StoreIcon name="arrow" :size="15" /></NuxtLink>
            </div>
            <div class="dzc-rec-grid">
              <article v-for="product in suggestions" :key="product.id" class="dzc-rec">
                <img :src="product.image" :alt="t(product.name)" width="70" height="70" loading="lazy">
                <div class="dzc-rec-info">
                  <NuxtLink :to="productHref(product, locale)">{{ t(product.name) }}</NuxtLink>
                  <small dir="ltr">{{ money(product.price) }}</small>
                </div>
                <Button
                  class="dzc-rec-add"
                  size="icon"
                  variant="outline"
                  :aria-label="t('Add to cart') + ': ' + t(product.name)"
                  @click="cart.addToCart(product.id)"
                ><StoreIcon name="cart" :size="19" /></Button>
              </article>
            </div>
          </section>
        </section>

        <aside class="dzc-summary order-summary" :dir="fa ? 'rtl' : 'ltr'" :aria-label="t('Order summary')">
          <div class="dzc-summary-title">
            <div class="dzc-icon-square"><StoreIcon name="wallet" :size="23" /></div>
            <h2>{{ t('Order summary') }}</h2>
          </div>
          <div v-if="savedOnProducts > 0" class="dzc-sum-row">
            <span>{{ L('Original items total', 'جمع قیمت اصلی محصولات') }}</span>
            <strong dir="ltr">{{ money(originalTotal) }}</strong>
          </div>
          <div v-if="savedOnProducts > 0" class="dzc-sum-row">
            <span>{{ L('Product discounts', 'تخفیف محصولات') }}</span>
            <strong class="dzc-saving-amount" dir="ltr">−{{ money(savedOnProducts) }}</strong>
          </div>
          <div class="dzc-sum-row">
            <span>{{ L('Cart subtotal', 'جمع سبد خرید') }}</span>
            <strong dir="ltr">{{ money(cart.subtotal.value) }}</strong>
          </div>
          <div class="dzc-sum-row">
            <span>{{ t('Delivery') }}</span>
            <strong>{{ t('Calculated at checkout') }}</strong>
          </div>
          <div v-if="account.user.value" id="cart-wallet-summary" class="dzc-wallet-option cart-wallet-option">
            <label class="dzc-wallet-label">
              <input v-model="useWalletFunds" type="checkbox" :aria-label="t('Use wallet funds')" :disabled="cart.subtotal.value === 0 || walletBalance === 0">
              <span>{{ t('Use wallet funds') }}</span>
              <StoreIcon name="wallet" :size="18" />
            </label>
            <p class="dzc-wallet-note">{{ money(walletBalance) }} {{ t('available') }}</p>
            <div v-if="useWalletFunds" class="dzc-sum-row">
              <span>{{ t('Wallet contribution') }}</span>
              <strong class="dzc-wallet-sub" dir="ltr">−{{ money(walletContribution) }}</strong>
            </div>
          </div>
          <Button v-else variant="outline" class="dzc-wallet-login" to="/login">
            {{ t('Sign in to use wallet funds') }} <StoreIcon name="arrow" :size="18" />
          </Button>
          <div class="dzc-summary-total summary-total">
            <span>{{ t('Remaining due') }}</span>
            <strong dir="ltr">{{ money(remainingAfterWallet) }}</strong>
          </div>
          <Button
            variant="primary"
            class="dzc-checkout checkout-button"
            size="lg"
            :disabled="cart.count.value === 0"
            @click="beginCheckout"
          >
            {{ t('Continue to checkout') }}
            <StoreIcon name="shield" :size="20" />
          </Button>
          <p v-if="checkoutMessage" class="dzc-checkout-message checkout-message" role="status">{{ t(checkoutMessage) }}</p>
          <p class="dzc-preview-note">
            {{ t('Preview only. Funds are not deducted until secure checkout is connected.') }}
          </p>
          <div class="dzc-trust">
            <StoreIcon name="shield" :size="26" />
            <div>
              <strong>{{ L('DropZone order preview', 'پیش‌نمایش سفارش در DropZone') }}</strong>
              <small>{{ L('No payment will be taken on this demo page.', 'این صفحه آزمایشی است و پرداختی انجام نمی‌شود.') }}</small>
            </div>
          </div>
          <div class="dzc-benefits">
            <div><StoreIcon name="cart" :size="25" />{{ L('Editable cart', 'سبد قابل ویرایش') }}</div>
            <div><StoreIcon name="wallet" :size="25" />{{ L('Wallet preview', 'نمایش کیف پول') }}</div>
            <div><StoreIcon name="help" :size="25" />{{ t('Support') }}</div>
          </div>
        </aside>
      </div>
    </div>
    <SiteFooter />
  </main>
</template>

<!-- Intentionally unscoped: existing selectors and RTL styling remain unchanged. -->
<style src="../assets/css/cart-premium.css"></style>
