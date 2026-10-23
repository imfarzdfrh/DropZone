<script setup lang="ts">
import { products as skins } from '~/data/catalog';
const { t } = useLocale();
const commerceEnabled = String(useRuntimeConfig().public.commerceCatalogEnabled) === 'true';

useSeoMeta({
  title: () => t('Your cart | Dropzone'),
  description: () => t('Review your Dropzone products before checkout.'),
});

const cart = useCart();
const account = useAccount();
const checkoutMessage = ref('');
const useWalletFunds = ref(false);

const cartLines = computed(() =>
  Object.entries(cart.items.value)
    .map(([id, quantity]) => {
      const skin = skins.find((item) => item.id === Number(id));
      return skin ? { ...skin, quantity } : null;
    })
    .filter((line) => line !== null),
);

const walletContribution = computed(() =>
  useWalletFunds.value && account.user.value
    ? Math.min(cart.subtotal.value, account.user.value.walletBalance)
    : 0,
);
const remainingAfterWallet = computed(() =>
  Math.max(0, cart.subtotal.value - walletContribution.value),
);

function beginCheckout() {
  checkoutMessage.value = walletContribution.value
    ? 'Checkout is not connected. Wallet funds have not been charged.'
    : 'Checkout is not connected yet. Your cart is saved while you browse.';
}
</script>

<template>
  <CommerceCart v-if="commerceEnabled" />
  <main v-else class="storefront">
    <SiteHeader />
    <section class="standard-hero cart-page-hero">
      <span class="eyebrow"><span /> {{ t('YOUR PICKS, ALL IN ONE PLACE') }}</span>
      <h1>{{ t('Your') }} <em>{{ t('cart.') }}</em></h1>
      <p>{{ t('One last look before your next loadout gets real.') }}</p>
    </section>

    <section class="cart-section">
      <div v-if="cartLines.length" class="cart-layout">
        <div class="cart-items">
          <div class="cart-list-heading">
            <span>{{ t('ITEM') }}</span><span>{{ t('QUANTITY') }}</span><span>{{ t('PRICE') }}</span>
          </div>
          <article v-for="line in cartLines" :key="line.id" class="cart-line">
            <div class="cart-product">
              <div
                class="cart-thumb"
                :style="{
                  backgroundImage: `linear-gradient(180deg, transparent, rgba(10, 13, 13, .35)), url('${line.image}')`,
                }"
              />
              <div>
                <span class="cart-product-game">{{ t(line.platform) }} / {{ t(line.category) }}</span>
                <h2>{{ t(line.name) }}</h2>
                <span class="cart-stock"
                  >{{ line.kind === 'digital' ? t('Digital item') : t('Physical item') }} · {{ t('Demo') }} {{ t('product') }}</span
                >
              </div>
            </div>
            <div class="quantity-control">
              <Button
                variant="outline"
                size="icon"
                :aria-label="`${t('Remove one')} ${t(line.name)}`"
                @click="cart.setQuantity(line.id, line.quantity - 1)"
              >
                −
              </Button>
              <span>{{ line.quantity }}</span>
              <Button
                variant="outline"
                size="icon"
                :aria-label="`${t('Add one')} ${t(line.name)}`"
                @click="cart.setQuantity(line.id, line.quantity + 1)"
              >
                +
              </Button>
            </div>
            <div class="cart-line-price">
              <strong>${{ (line.price * line.quantity).toFixed(2) }}</strong
              ><Button variant="danger" size="sm" @click="cart.removeFromCart(line.id)"
                >{{ t('Remove') }}</Button
              >
            </div>
          </article>
          <Button variant="ghost" class="continue-shopping" to="/shop"
            ><span>←</span> {{ t('Keep browsing') }}</Button
          >
        </div>

        <aside class="order-summary">
          <span class="eyebrow"><span /> {{ t('THE BREAKDOWN') }}</span>
          <h2>{{ t('Order summary') }}</h2>
          <div class="summary-row">
            <span
              >{{ t('Items') }} <i>({{ cart.count.value }})</i></span
            ><strong>${{ cart.subtotal.value.toFixed(2) }}</strong>
          </div>
          <div class="summary-row">
            <span>{{ t('Delivery') }}</span><strong>{{ t('Calculated at checkout') }}</strong>
          </div>
          <div v-if="account.user.value" class="cart-wallet-option">
            <Label
              ><Checkbox v-model="useWalletFunds" /><span>{{ t('Use wallet funds') }}</span
              ><strong>${{ account.user.value.walletBalance.toFixed(2) }} {{ t('available') }}</strong></Label
            >
            <div v-if="useWalletFunds" class="cart-wallet-breakdown">
              <span>{{ t('Wallet contribution') }}</span><strong>−${{ walletContribution.toFixed(2) }}</strong>
              <span>{{ t('Remaining at checkout') }}</span
              ><strong>${{ remainingAfterWallet.toFixed(2) }}</strong>
            </div>
            <small>{{ t('Preview only. Funds are not deducted until secure checkout is connected.') }}</small>
          </div>
          <Button v-else variant="ghost" class="cart-wallet-signin" to="/login"
            >{{ t('Sign in to use wallet funds') }} <StoreIcon name="arrow" :size="18" /></Button
          >
          <div class="summary-total">
            <span>{{ useWalletFunds ? t('Remaining due') : t('Estimated total') }}</span
            ><strong
              >${{
                useWalletFunds ? remainingAfterWallet.toFixed(2) : cart.subtotal.value.toFixed(2)
              }}</strong
            >
          </div>
          <Button variant="primary" size="lg" class="checkout-button" @click="beginCheckout">
            {{ t('Continue to checkout') }} <StoreIcon name="arrow" :size="18" />
          </Button>
          <p v-if="checkoutMessage" class="checkout-message" role="status">{{ t(checkoutMessage) }}</p>
          <p class="secure-note"><span>◈</span> {{ t('Your order details stay private.') }}</p>
        </aside>
      </div>
      <div v-else class="cart-empty">
        <span class="empty-cart-mark">＋</span>
        <span class="eyebrow"><span /> {{ t('NOTHING IN THE DROP ZONE') }}</span>
        <h2>{{ t('Your cart is taking a breather.') }}</h2>
        <p>{{ t('There are plenty of good looks still waiting to be found.') }}</p>
        <Button variant="primary" class="button-primary" to="/shop"
          >{{ t('Explore the shop') }} <StoreIcon name="arrow" :size="18" /></Button
        >
      </div>
    </section>
    <SiteFooter />
  </main>
</template>
