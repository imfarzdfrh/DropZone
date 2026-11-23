<script setup lang="ts">
import '~/assets/css/account-dashboard.css';

const { locale } = useLocale();
const route = useRoute();
const account = useAccount();
const logoutError = ref('');
const signingOut = ref(false);
const L = (en: string, fa: string) => (locale.value === 'fa' ? fa : en);

const links = computed(() => [
  { label: L('Dashboard', 'داشبورد'), to: '/account', icon: 'grid' },
  { label: L('My orders', 'سفارش‌های من'), to: '/account/orders', icon: 'package' },
  { label: L('Saved items', 'علاقه‌مندی‌ها'), to: '/account/wishlist', icon: 'heart' },
  ...(account.isReal ? [] : [{ label: L('Wallet', 'کیف پول'), to: '/account/wallet', icon: 'wallet' }]),
  { label: L('Profile details', 'اطلاعات حساب'), to: '/account/profile', icon: 'user' },
  { label: L('Settings', 'تنظیمات'), to: '/account/settings', icon: 'settings' },
]);

onMounted(() => {
  watch(
    [account.isAuthenticated, account.initialized, account.loading],
    ([authenticated, initialized, loading]) => {
      if (initialized && !loading && !authenticated) void navigateTo('/login');
    },
    { immediate: true },
  );
});

async function signOut() {
  if (signingOut.value) return;
  signingOut.value = true;
  logoutError.value = '';
  try {
    await account.signOut();
    await navigateTo('/');
  } catch {
    logoutError.value = L('Sign out failed. Please try again.', 'خروج از حساب انجام نشد. دوباره تلاش کنید.');
  } finally {
    signingOut.value = false;
  }
}
</script>

<template>
  <div class="storefront account-storefront" :dir="locale === 'fa' ? 'rtl' : 'ltr'">
    <SiteHeader />
    <main class="account-page">
      <div class="account-heading">
        <div>
          <span class="dz-account-kicker"><span class="dz-account-kicker-dot" />DROPZONE / {{ L('PLAYER SPACE', 'پنل کاربری') }}</span>
          <h1>{{ L('My', 'حساب') }} <em>{{ L('account', 'کاربری') }}</em></h1>
          <p>{{ L('Everything about your purchases and profile in one place.', 'سفارش‌ها، خریدها و اطلاعات حسابت همه در یک جا.') }}</p>
        </div>
        <NuxtLink class="dz-account-back-shop" to="/shop">
          <StoreIcon name="gamepad" :size="19" />
          {{ L('Explore store', 'رفتن به فروشگاه') }}
          <StoreIcon name="arrow" :size="16" />
        </NuxtLink>
      </div>

      <div class="account-layout">
        <aside class="account-sidebar pt-4 pr-3 pb-4 pl-3" :aria-label="L('Account navigation', 'منوی حساب کاربری')">
          <div class="account-identity">
            <UserAvatar
              :avatar="account.user.value?.avatar ?? null"
              :name="account.displayName.value || account.user.value?.username || L('Player', 'کاربر')"
              size="lg"
            />
            <div class="account-identity-copy">
              <small>{{ L('PLAYER ACCOUNT', 'حساب کاربری') }}</small>
              <strong>{{ account.displayName.value || account.user.value?.username || L('Player', 'کاربر') }}</strong>
              <span v-if="account.user.value?.username" dir="ltr">@{{ account.user.value.username }}</span>
            </div>
          </div>
          <span class="account-sidebar-caption pt-4 pr-3 pb-4 pl-3">{{ L('YOUR SPACE', 'فضای شخصی') }}</span>
          <nav :aria-label="L('Account sections', 'بخش‌های حساب')">
            <NuxtLink
              v-for="link in links"
              :key="link.to"
              :to="link.to"
              :class="{ 'account-nav-active': route.path === link.to }"
              :aria-current="route.path === link.to ? 'page' : undefined"
            >
              <StoreIcon :name="link.icon" :size="19" />
              <span>{{ link.label }}</span>
              <StoreIcon class="account-nav-chevron" name="arrow" :size="14" />
            </NuxtLink>
          </nav>
          <div class="account-sidebar-bottom pt-4 pr-3 pb-4 pl-3">
            <div class="account-sidebar-note pt-4 pr-3 pb-4 pl-3">
              <StoreIcon name="shield" :size="19" />
              <p>{{ account.isReal
                ? L('Your session is secured by the server. Order history is read-only; new orders, payments and wallet remain unavailable.', 'نشست حساب توسط سرور مدیریت می‌شود. تاریخچه سفارش‌ها فقط خواندنی است و ثبت سفارش جدید، پرداخت و کیف پول هنوز فعال نیستند.')
                : L('Account data is currently saved on this device. Secure customer accounts and real purchases are not enabled yet.', 'اطلاعات حساب فعلاً فقط در همین مرورگر ذخیره می‌شود. حساب امن مشتری و خرید واقعی هنوز فعال نشده‌اند.') }}</p>
            </div>
            <p v-if="logoutError" class="account-form-message account-error" role="alert">{{ logoutError }}</p>
            <button type="button" class="account-signout" :disabled="signingOut" @click="signOut">
              <StoreIcon name="logout" :size="18" />
              {{ L('Sign out', 'خروج از حساب') }}
            </button>
          </div>
        </aside>
        <div v-if="account.isAuthenticated.value" class="account-content min-w-0"><slot /></div>
        <div v-else class="account-content account-loading min-w-0" role="status">{{ L('Opening your account…', 'در حال باز کردن حساب کاربری…') }}</div>
      </div>
    </main>
    <SiteFooter />
  </div>
</template>
