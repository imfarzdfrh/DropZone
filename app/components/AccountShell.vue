<script setup lang="ts">
const { t, locale } = useLocale();
const route = useRoute();
const account = useAccount();

onMounted(() => {
  watch(
    [account.isAuthenticated, account.initialized, account.loading],
    ([authenticated, initialized, loading]) => {
      if (initialized && !loading && !authenticated) void navigateTo('/login');
    },
    { immediate: true },
  );
});

const links = [
  { label: 'Overview', to: '/account', icon: '◫' },
  { label: 'Profile', to: '/account/profile', icon: '◎' },
  { label: 'Wallet', to: '/account/wallet', icon: '◈' },
  { label: 'Orders', to: '/account/orders', icon: '▤' },
  { label: 'Wishlist', to: '/account/wishlist', icon: '♡' },
  { label: 'Settings', to: '/account/settings', icon: '⚙' },
];
</script>

<template>
  <main class="storefront account-storefront">
    <SiteHeader />
    <section class="account-page">
      <div class="account-heading">
        <span class="eyebrow"><span /> {{ t('PLAYER HQ') }}</span>
        <h1>{{ locale === 'fa' ? 'حساب' : 'Your' }} <em>{{ t('account.') }}</em></h1>
        <p>{{ t('One place for your profile, wallet, and loadout history.') }}</p>
      </div>
      <div class="account-layout">
        <aside class="account-sidebar">
          <div class="account-identity">
            <UserAvatar
              :avatar="account.user.value?.avatar ?? null"
              :name="account.displayName.value || account.user.value?.username || t('Player')"
              size="lg"
            />
            <div>
              <strong>{{ account.displayName.value || account.user.value?.username }}</strong
              ><span>@{{ account.user.value?.username }}</span>
            </div>
          </div>
          <nav :aria-label="t('Account navigation')">
            <NuxtLink
              v-for="link in links.filter((item) => !account.isReal || item.to !== '/account/wallet')"
              :key="link.to"
              :to="link.to"
              :class="{ 'account-nav-active': route.path === link.to }"
            >
              <span aria-hidden="true">{{ link.icon }}</span
              >{{ t(link.label)
              }}<b v-if="link.to === '/account/wallet'"
                >${{ account.user.value?.walletBalance.toFixed(2) }}</b
              >
            </NuxtLink>
          </nav>
          <div class="account-sidebar-note">
            <span>{{ t('ACCOUNT PREFERENCES') }}</span>
            <p>{{ account.isReal ? (locale === 'fa' ? 'حساب با نشست امن سرور مدیریت می‌شود؛ پرداخت و کیف پول هنوز فعال نیست.' : 'Your session is server-managed. Wallet and payments are unavailable.') : t('Profile and wallet data are stored locally in this browser.') }}</p>
          </div>
        </aside>
        <div v-if="account.isAuthenticated.value" class="account-content"><slot /></div>
      </div>
    </section>
    <SiteFooter />
  </main>
</template>
