<script setup lang="ts">
const { t, locale } = useLocale();
const route = useRoute();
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
      <div class="dz-header-actions">
        <LocaleSwitcher />
        <Button v-if="!account.isAuthenticated.value" variant="ghost" to="/login" class="dz-signin"
          ><StoreIcon name="user" /><span>{{ t('Sign in') }}</span></Button
        >
        <div v-else class="dz-profile">
          <Button
            ref="profileTrigger"
            variant="ghost"
            class="header-profile-trigger"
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
              ><b>{{ account.user.value?.username }}</b
              ><bdi v-if="!account.isReal">${{ account.user.value?.walletBalance.toFixed(2) }}</bdi></span
            ><StoreIcon name="chevron" :size="16"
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
        <Button variant="ghost" to="/cart" :aria-label="t('Shopping cart')" class="dz-cart"
          ><StoreIcon name="cart" /><span class="dz-cart-label">{{ t('Cart') }}</span
          ><b>{{ commerceEnabled ? commerceCart.count.value : cart.count.value }}</b></Button
        >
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
        <NuxtLink to="/shop" :aria-current="route.path === '/shop' ? 'page' : undefined">{{
          t('Shop all')
        }}</NuxtLink
        ><NuxtLink
          to="/shop?collection=featured"
          :aria-current="route.query.collection === 'featured' ? 'page' : 'false'"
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
