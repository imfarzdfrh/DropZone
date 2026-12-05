<script setup lang="ts">
const { t, locale } = useLocale();
const route = useRoute();
// Query-aware navigation: /shop?collection=featured must not activate both links.
const isFeaturedNavActive = computed(
  () => route.path === '/shop' && route.query.collection === 'featured',
);
const isShopNavActive = computed(
  () => route.path === '/shop' && !isFeaturedNavActive.value,
);
const search = ref(String(route.query.search || ''));
const megaOpen = ref(false);
const drawerOpen = ref(false);
const profileOpen = ref(false);
const logoutError = ref('');
const signingOut = ref(false);
const area = ref<HTMLElement | null>(null);
const menuTrigger = ref<{ focus: () => void } | null>(null);
const profileTrigger = ref<{ focus: () => void } | null>(null);
const cart = useCart();
const commerceCart = useCommerceCart();
const commerceEnabled = String(useRuntimeConfig().public.commerceCatalogEnabled) === 'true';
const account = useAccount();
const cartCount = computed(() => commerceEnabled ? commerceCart.count.value : cart.count.value);
function close() {
  megaOpen.value = false;
  drawerOpen.value = false;
  profileOpen.value = false;
}
function outside(event: PointerEvent) {
  if (!area.value?.contains(event.target as Node)) close();
}
function escape() {
  if (megaOpen.value) {
    megaOpen.value = false;
    menuTrigger.value?.focus();
  }
  if (profileOpen.value) {
    profileOpen.value = false;
    profileTrigger.value?.focus();
  }
}
function resize() {
  if (window.innerWidth >= 1100) drawerOpen.value = false;
  else megaOpen.value = false;
}
onMounted(() => {
  document.addEventListener('pointerdown', outside);
  window.addEventListener('resize', resize);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside);
  window.removeEventListener('resize', resize);
});
watch(
  () => route.fullPath,
  () => {
    close();
    search.value = String(route.query.search || '');
  },
);
async function searchShop() {
  close();
  await navigateTo({
    path: '/shop',
    query: search.value.trim() ? { search: search.value.trim() } : {},
  });
}
async function logout() {
  if (signingOut.value) return;
  signingOut.value = true;
  logoutError.value = '';
  try {
    await account.signOut();
    close();
    await navigateTo('/');
  } catch {
    logoutError.value = locale.value === 'fa'
      ? 'خروج از حساب انجام نشد. دوباره تلاش کنید.'
      : 'Sign out failed. Please try again.';
  } finally {
    signingOut.value = false;
  }
}
</script>
<template>
  <header ref="area" class="dz-header" @keydown.esc="escape">
    <div class="dz-header-main">
      <NuxtLink class="dz-logo" to="/" :aria-label="t('Dropzone home')"
        ><span class="dz-logo-mark">D<span /></span>DROPZONE<span class="dz-logo-dot"
          >.</span
        ></NuxtLink
      >
      <form class="dz-search" role="search" @submit.prevent="searchShop">
        <Input
          v-model="search"
          type="search"
          :aria-label="t('Search products')"
          :placeholder="t('Search games, gear & more…')"
        /><Button variant="ghost" size="icon" type="submit" :aria-label="t('Search')"
          ><StoreIcon name="search"
        /></Button>
      </form>
      <div class="dz-header-actions dz-header-actions-refined">
        <LocaleSwitcher />
        <Button
          v-if="!account.isAuthenticated.value"
          variant="ghost"
          to="/login"
          class="dz-signin dz-header-login-button"
          :aria-label="t('Sign in')"
          :title="t('Sign in')"
        >
          <StoreIcon name="user" :size="20" />
          <span class="sr-only">{{ t('Sign in') }}</span>
        </Button>
        <div v-else class="dz-profile">
          <Button
            ref="profileTrigger"
            variant="ghost"
            class="header-profile-trigger dz-profile-compact"
            :aria-label="account.displayName.value || t('Player')"
            :aria-expanded="profileOpen"
            aria-controls="account-menu"
            @click="
              profileOpen = !profileOpen;
              megaOpen = false;
            "
            ><UserAvatar
              :avatar="account.user.value?.avatar ?? null"
              :name="account.displayName.value || t('Player')"
              size="sm" /><span class="dz-account-summary"
              ><b>{{ account.user.value?.username || account.displayName.value || t('Player') }}</b></span
            ><StoreIcon name="chevron" :size="14"
          /></Button>
          <nav
            v-if="profileOpen"
            id="account-menu"
            class="dz-profile-menu"
            :aria-label="t('Account menu')"
          >
            <NuxtLink to="/account">{{ t('Account overview') }}</NuxtLink
            ><NuxtLink to="/account/profile">{{ t('Edit profile') }}</NuxtLink
            ><NuxtLink v-if="!account.isReal" to="/account/wallet">{{ t('Wallet') }}</NuxtLink
            ><NuxtLink to="/account/orders">{{ t('Orders') }}</NuxtLink
            ><NuxtLink to="/account/wishlist">{{ t('Wishlist') }}</NuxtLink
            ><NuxtLink to="/account/settings">{{ t('Settings') }}</NuxtLink
            ><p v-if="logoutError" role="alert">{{ logoutError }}</p><Button variant="danger" :disabled="signingOut" @click="logout"
              ><StoreIcon name="logout" :size="18" /> {{ t('Log out') }}</Button
            >
          </nav>
        </div>
        <span class="dz-header-cart-wrap">
          <Button
            variant="ghost"
            to="/cart"
            :aria-label="t('Shopping cart')"
            :title="t('Shopping cart')"
            class="dz-cart dz-header-cart-button"
          >
            <StoreIcon name="cart" :size="22" />
            <span class="sr-only">{{ t('Cart') }}</span>
          </Button>
          <b v-if="cartCount > 0" class="dz-header-cart-count" aria-hidden="true">{{ cartCount > 99 ? '99+' : cartCount }}</b>
        </span>
      </div>
    </div>
    <div class="dz-header-nav">
      <Button
        ref="menuTrigger"
        variant="ghost"
        class="dz-desktop-categories"
        :aria-expanded="megaOpen"
        aria-controls="category-mega"
        @click="
          megaOpen = !megaOpen;
          profileOpen = false;
        "
        ><StoreIcon name="grid" :size="20" />{{ t('Product categories')
        }}<StoreIcon name="chevron" :size="16"
      /></Button>
      <Button
        variant="ghost"
        class="dz-mobile-categories"
        :aria-expanded="drawerOpen"
        @click="drawerOpen = true"
        ><StoreIcon name="menu" />{{ t('Categories') }}</Button
      >
      <nav :aria-label="t('Main navigation')">
        <NuxtLink to="/shop" :aria-current="isShopNavActive ? 'page' : 'false'">{{
          t('Shop all')
        }}</NuxtLink
        ><NuxtLink
          to="/shop?collection=featured"
          :aria-current="isFeaturedNavActive ? 'page' : 'false'"
          >{{ t('Featured') }}</NuxtLink
        ><a
          href="/setup-builder"
          class="dz-nav-builder"
          :aria-current="route.path === '/setup-builder' ? 'page' : undefined"
          >{{ t('Build Setup') }}</a
        >
        <NuxtLink to="/support">{{ t('Support') }}</NuxtLink>
      </nav>
    </div>
    <div v-if="megaOpen" id="category-mega" class="dz-mega">
      <div class="dz-mega-title">
        <strong><StoreIcon name="menu" :size="20" />{{ t('Categories') }}</strong
        ><NuxtLink to="/shop"
          >{{ t('Explore all products') }} <StoreIcon name="arrow" :size="18"
        /></NuxtLink>
      </div>
      <CategoryNavigation mode="mega" @select="close" />
    </div>
    <Drawer :open="drawerOpen" :title="t('Product categories')" @close="drawerOpen = false"
      ><CategoryNavigation @select="close"
    /></Drawer>
  </header>
</template>

<style scoped>
/* Compact utility controls: no wallet noise, large language tabs or cart label. */
.dz-header .dz-header-actions-refined {
  gap: 14px;
  flex-shrink: 0;
}

.dz-header .dz-header-login-button.ui-button,
.dz-header .dz-header-cart-button.ui-button {
  position: relative;
  flex: none;
  width: 42px;
  min-width: 42px;
  height: 42px;
  min-height: 42px;
  padding: 0;
  border: 1px solid color-mix(in srgb, var(--color-info-shade-90) 22%, transparent);
  border-radius: 13px;
  color: var(--color-foreground);
  background: color-mix(in srgb, var(--color-raised) 55%, transparent);
  transition: border-color 180ms ease, color 180ms ease, background 180ms ease;
}

.dz-header .dz-header-login-button.ui-button:hover,
.dz-header .dz-header-cart-button.ui-button:hover {
  border-color: color-mix(in srgb, var(--color-info-tint-25) 56%, transparent);
  color: var(--color-white);
  background: color-mix(in srgb, var(--color-info-shade-15) 80%, transparent);
}

.dz-header .dz-header-login-button :deep(.ui-button-liquid),
.dz-header .dz-header-cart-button :deep(.ui-button-liquid) {
  display: none;
}

.dz-header .dz-header-cart-wrap {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
}

.dz-header .dz-header-cart-count {
  position: absolute;
  z-index: 3;
  top: -6px;
  inset-inline-end: -6px;
  pointer-events: none;
  display: grid;
  place-items: center;
  min-width: 19px;
  width: auto;
  height: 19px;
  padding: 0 4px;
  border: 2px solid var(--color-background);
  border-radius: 999px;
  color: var(--color-surface);
  background: var(--color-primary-tint-25);
  font: 800 10px/1 ui-sans-serif, system-ui, sans-serif;
}

.dz-header .dz-profile .dz-profile-compact.ui-button {
  min-height: 42px;
  padding: 4px 10px 4px 5px;
  border: 1px solid color-mix(in srgb, var(--color-info-shade-90) 20%, transparent);
  border-radius: 13px;
  color: var(--color-foreground);
  background: color-mix(in srgb, var(--color-raised) 42%, transparent);
  gap: 8px;
}

.dz-header .dz-profile .dz-profile-compact.ui-button:hover,
.dz-header .dz-profile .dz-profile-compact.ui-button[aria-expanded='true'] {
  border-color: color-mix(in srgb, var(--color-info-tint-25) 40%, transparent);
  background: color-mix(in srgb, var(--color-info-shade-15) 75%, transparent);
}

.dz-header .dz-profile-compact :deep(.ui-button-liquid) { display: none; }
.dz-header .dz-profile-compact .dz-account-summary {
  display: flex;
  align-items: center;
  min-width: 0;
}

.dz-header .dz-profile-compact .dz-account-summary b {
  display: block;
  max-width: 92px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-foreground);
  font-size: 12px;
  font-weight: 650;
}

.dz-header .dz-profile-compact > .store-icon { color: var(--color-info-shade-90); }

@media (max-width: 760px) {
  .dz-header .dz-header-actions-refined { gap: 9px; }
  .dz-header .dz-profile-compact .dz-account-summary { display: none; }
  .dz-header .dz-profile .dz-profile-compact.ui-button {
    padding: 4px;
    width: 42px;
    min-width: 42px;
    justify-content: center;
  }
}

@media (max-width: 370px) {
  /* Keep the logo and three controls on the same row at 320px. */
  .dz-header .dz-header-main { padding-inline: 12px; column-gap: 8px; }
  .dz-header .dz-header-actions-refined { gap: 7px; }
  .dz-header .dz-logo { font-size: 16px; gap: 4px; }
  .dz-header .dz-logo-mark { width: 24px; height: 28px; }
  .dz-header :deep(.dz-language-trigger) { min-width: 60px; padding-inline: 6px; gap: 4px; }
  .dz-header :deep(.dz-language-trigger .store-icon:last-child) { width: 10px; }
}

@media (prefers-reduced-motion: reduce) {
  .dz-header .dz-header-login-button.ui-button,
  .dz-header .dz-header-cart-button.ui-button { transition: none; }
}
</style>
