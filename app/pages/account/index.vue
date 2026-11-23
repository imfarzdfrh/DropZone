<script setup lang="ts">
const { locale, date } = useLocale();
const account = useAccount();
const orders = useCustomerOrders();
// The shared history may still be loading an older page after navigation.
// Only the dashboard needs page one; the full history keeps its own pagination.
onMounted(() => {
  watch(
    [() => orders.data.value?.pagination.page, orders.loading, account.initialized, account.loading],
    ([page, isLoading, initialized, accountLoading]) => {
      if (account.isReal && initialized && !accountLoading && !isLoading && page && page !== 1)
        void orders.refresh(1);
    },
    { immediate: true },
  );
});
function amount(value: string) {
  try { return BigInt(value).toLocaleString(locale.value === 'fa' ? 'fa-IR' : 'en-US'); }
  catch { return '—'; }
}
function orderStatus(value: string) {
  const labels: Record<string, [string, string]> = {
    pending_payment: ['Awaiting payment', 'در انتظار پرداخت'],
    paid: ['Paid', 'پرداخت‌شده'],
    fulfilling: ['Preparing', 'در حال آماده‌سازی'],
    shipped: ['Shipped', 'ارسال‌شده'],
    delivered: ['Delivered', 'تحویل‌شده'],
    cancelled: ['Cancelled', 'لغوشده'],
    refunded: ['Refunded', 'بازپرداخت‌شده'],
  };
  return (labels[value] ?? ['Unknown', 'نامشخص'])[locale.value === 'fa' ? 1 : 0];
}
const { favorites } = useWishlist();
const { items: commerceFavorites } = useCommerceWishlist();
const L = (en: string, fa: string) => (locale.value === 'fa' ? fa : en);

const user = computed(() => account.user.value);
const savedCount = computed(() => favorites.value.length + commerceFavorites.value.length);
const pendingRequests = computed(() =>
  account.transactions.value.filter((item) => item.status === 'Pending').length,
);
const recentActivity = computed(() => account.transactions.value.slice(0, 3));
const completion = computed(() => {
  if (!user.value) return 0;
  const fields = [
    user.value.firstName,
    user.value.lastName,
    user.value.email,
    user.value.phone,
    user.value.bio,
  ];
  return Math.round((fields.filter((field) => field.trim().length > 0).length / fields.length) * 100);
});
const memberSince = computed(() =>
  user.value ? date(user.value.createdAt, { month: 'long', year: 'numeric' }) : '',
);

const verificationStatus = ref('');
const verificationPending = ref(false);
async function resendVerification() {
  if (verificationPending.value) return;
  verificationPending.value = true;
  verificationStatus.value = '';
  try {
    await account.sendVerification();
    verificationStatus.value = L('Verification email requested. Check your inbox.', 'درخواست ارسال لینک تأیید ثبت شد. ایمیلت را بررسی کن.');
  } catch {
    verificationStatus.value = L('Email verification is unavailable right now.', 'ارسال ایمیل تأیید فعلاً در دسترس نیست.');
  } finally {
    verificationPending.value = false;
  }
}

useSeoMeta({
  title: () => L('My dashboard | DropZone', 'داشبورد من | دراپ‌زون'),
  description: () => L('View your account, saved products and order information.', 'مدیریت حساب کاربری، علاقه‌مندی‌ها و سفارش‌ها در دراپ‌زون.'),
  robots: 'noindex,nofollow',
});
</script>

<template>
  <AccountShell>
    <div v-if="user" class="dz-dashboard">
      <section class="dz-dash-welcome dz-dash-card" :aria-label="L('Welcome', 'خوش‌آمدگویی')">
        <div class="dz-dash-welcome-body flex items-center gap-5 min-w-0">
          <UserAvatar
            :avatar="user.avatar"
            :name="account.displayName.value || user.username"
            size="xl"
          />
          <div class="dz-dash-welcome-copy min-w-0">
            <span class="dz-dash-overline"><StoreIcon name="gamepad" :size="16" /> {{ L('PLAYER DASHBOARD', 'داشبورد کاربری') }}</span>
            <h2>{{ L('Welcome back,', 'خوش برگشتی،') }} {{ account.displayName.value || user.username }}</h2>
            <p>
              {{ L('Your personal DropZone space', 'فضای شخصی تو در دراپ‌زون') }} ·
              {{ L('Member since', 'عضو از') }} <time :datetime="user.createdAt">{{ memberSince }}</time>
            </p>
          </div>
        </div>
        <div class="dz-dash-welcome-actions">
          <NuxtLink class="dz-dash-primary" to="/account/profile">
            <StoreIcon name="user" :size="17" /> {{ L('Edit profile', 'ویرایش پروفایل') }}
          </NuxtLink>
          <NuxtLink class="dz-dash-secondary" to="/account/orders">
            <StoreIcon name="package" :size="17" /> {{ L('My orders', 'سفارش‌های من') }}
          </NuxtLink>
        </div>
      </section>

      <section v-if="account.isReal && !account.emailVerified.value" class="dz-dash-card dz-dash-panel" aria-labelledby="dz-verify-email-heading">
        <header class="dz-dash-panel-header">
          <div>
            <span class="dz-dash-overline"><StoreIcon name="shield" :size="17" /> {{ L('ACCOUNT SECURITY', 'امنیت حساب') }}</span>
            <h3 id="dz-verify-email-heading">{{ L('Verify your email', 'ایمیل حسابت را تأیید کن') }}</h3>
          </div>
        </header>
        <p>{{ L('Verify email ownership to protect your account. Purchases will remain unavailable until checkout is activated.', 'برای امنیت حساب، مالکیت ایمیل خودت را تأیید کن. خرید واقعی تا فعال‌شدن سیستم سفارش غیرفعال می‌ماند.') }}</p>
        <button type="button" class="dz-dash-primary" :disabled="verificationPending" @click="resendVerification">
          <StoreIcon name="mail" :size="17" />
          {{ verificationPending ? L('Sending…', 'در حال ارسال…') : L('Send verification link', 'ارسال لینک تأیید') }}
        </button>
        <p v-if="verificationStatus" role="status">{{ verificationStatus }}</p>
      </section>

      <section class="dz-dash-stats" :class="{ 'dz-dash-stats-real': account.isReal }" :aria-label="L('Account at a glance', 'خلاصه حساب')">
        <article class="dz-dash-stat dz-dash-card">
          <div class="dz-dash-stat-top flex justify-between items-center gap-2.5">
            <span>{{ L('Your orders', 'سفارش‌های شما') }}</span>
            <span class="dz-dash-stat-icon"><StoreIcon name="package" :size="21" /></span>
          </div>
          <strong>{{ account.isReal
            ? (orders.data.value?.summary.total.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US') ?? (orders.loading.value ? '…' : '—'))
            : account.orderCount.value.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US') }}</strong>
          <NuxtLink to="/account/orders">{{ L('View history', 'مشاهده تاریخچه') }} <StoreIcon name="arrow" :size="14" /></NuxtLink>
        </article>
        <article class="dz-dash-stat dz-dash-card">
          <div class="dz-dash-stat-top flex justify-between items-center gap-2.5">
            <span>{{ L('Saved products', 'کالاهای ذخیره‌شده') }}</span>
            <span class="dz-dash-stat-icon"><StoreIcon name="heart" :size="21" /></span>
          </div>
          <strong>{{ savedCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US') }}</strong>
          <NuxtLink to="/account/wishlist">{{ L('See wishlist', 'لیست علاقه‌مندی‌ها') }} <StoreIcon name="arrow" :size="14" /></NuxtLink>
        </article>
        <article v-if="!account.isReal" class="dz-dash-stat dz-dash-card">
          <div class="dz-dash-stat-top flex justify-between items-center gap-2.5">
            <span>{{ L('Demo wallet balance', 'موجودی نمایشی کیف پول') }}</span>
            <span class="dz-dash-stat-icon"><StoreIcon name="wallet" :size="21" /></span>
          </div>
          <strong dir="ltr">${{ user.walletBalance.toFixed(2) }}</strong>
          <NuxtLink to="/account/wallet">{{ L('Wallet details', 'جزئیات کیف پول') }} <StoreIcon name="arrow" :size="14" /></NuxtLink>
        </article>
        <article v-if="!account.isReal" class="dz-dash-stat dz-dash-card">
          <div class="dz-dash-stat-top flex justify-between items-center gap-2.5">
            <span>{{ L('Pending top-up requests', 'درخواست‌های افزایش موجودی') }}</span>
            <span class="dz-dash-stat-icon"><StoreIcon name="card" :size="21" /></span>
          </div>
          <strong>{{ pendingRequests.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US') }}</strong>
          <small>{{ L('Requests only · no payment made', 'صرفاً درخواست · بدون پرداخت') }}</small>
        </article>
      </section>

      <div class="dz-dash-grid">
        <section class="dz-dash-card dz-dash-panel">
          <header class="dz-dash-panel-header">
            <div>
              <span class="dz-dash-overline">{{ L('PURCHASE CENTER', 'مرکز خریدهای من') }}</span>
              <h3>{{ L('Recent orders', 'سفارش‌های اخیر') }}</h3>
            </div>
            <NuxtLink to="/account/orders">{{ L('All orders', 'همه سفارش‌ها') }} <StoreIcon name="arrow" :size="16" /></NuxtLink>
          </header>
          <div
            v-if="account.isReal && orders.loading.value && !orders.data.value"
            class="dz-dash-orders-empty" role="status">
            <span class="dz-dash-empty-icon"><StoreIcon name="package" :size="32" /></span>
            <h4>{{ L('Loading your order history…', 'در حال دریافت سفارش‌ها…') }}</h4>
          </div>
          <div
            v-else-if="account.isReal && orders.error.value"
            class="dz-dash-orders-empty" role="alert">
            <span class="dz-dash-empty-icon"><StoreIcon name="shield" :size="32" /></span>
            <h4>{{ L('Order history is unavailable', 'تاریخچه سفارش‌ها در دسترس نیست') }}</h4>
            <button class="dz-dash-primary" type="button" @click="orders.refresh(1)">
              {{ L('Try again', 'تلاش دوباره') }}
            </button>
          </div>
          <div v-else-if="account.isReal && orders.data.value?.data.length" class="dz-dash-recent-orders">
            <NuxtLink
              v-for="order in orders.data.value.data.slice(0, 3)" :key="order.id"
              to="/account/orders" class="dz-dash-recent-order">
              <div>
                <strong>{{ L('Order #', 'سفارش شماره ') }}{{ order.order_number }}</strong>
                <small>{{ orderStatus(order.status) }} · {{ date(order.created_at, { year: 'numeric', month: 'short', day: 'numeric' }) }}</small>
              </div>
              <b dir="ltr">{{ amount(order.total_toman) }} {{ L('toman', 'تومان') }}</b>
            </NuxtLink>
            <p class="dz-dash-recent-note">{{ L('Displayed from your secure account. Checkout is not active yet.', 'این اطلاعات از حساب امن شما دریافت شده؛ پرداخت آنلاین هنوز فعال نیست.') }}</p>
          </div>
          <div v-else class="dz-dash-orders-empty">
            <span class="dz-dash-empty-icon"><StoreIcon name="package" :size="32" /></span>
            <h4>{{ L('No orders to show yet', 'هنوز سفارشی ثبت نشده') }}</h4>
            <p>{{ account.isReal
              ? L('There are no orders recorded for your account. Checkout is still disabled.', 'هنوز سفارشی برای حساب شما ثبت نشده و پرداخت آنلاین همچنان غیرفعال است.')
              : L('Checkout and verified orders are not enabled yet. Your real purchases will appear here after order management is connected.', 'ثبت سفارش و پرداخت واقعی هنوز فعال نیست. بعد از اتصال سیستم سفارش‌ها، خریدهای واقعی‌ات اینجا نمایش داده می‌شن.') }}</p>
            <NuxtLink to="/shop" class="dz-dash-primary">
              <StoreIcon name="cart" :size="17" /> {{ L('Browse products', 'مشاهده محصولات') }}
            </NuxtLink>
          </div>
        </section>

        <section class="dz-dash-card dz-dash-panel">
          <header class="dz-dash-panel-header">
            <div>
              <span class="dz-dash-overline">{{ L('SHORTCUTS', 'دسترسی سریع') }}</span>
              <h3>{{ L('What would you like to do?', 'می‌خوای چیکار کنی؟') }}</h3>
            </div>
          </header>
          <div class="dz-dash-action-list">
            <NuxtLink to="/account/profile">
              <span class="dz-dash-action-symbol"><StoreIcon name="user" :size="20" /></span>
              <span class="dz-dash-action-text">
                <strong>{{ L('My information', 'اطلاعات شخصی') }}</strong>
                <small>{{ account.isReal
                    ? L('Edit your name, phone and bio', 'ویرایش نام، تلفن و توضیحات')
                    : L('Edit your name, contact and photo', 'ویرایش نام، شماره تماس و عکس پروفایل') }}</small>
              </span>
              <StoreIcon name="arrow" :size="16" />
            </NuxtLink>
            <NuxtLink to="/account/wishlist">
              <span class="dz-dash-action-symbol"><StoreIcon name="heart" :size="20" /></span>
              <span class="dz-dash-action-text">
                <strong>{{ L('My wishlist', 'علاقه‌مندی‌های من') }}</strong>
                <small>{{ L('Return to the products you liked', 'محصولات محبوبت رو دوباره ببین') }}</small>
              </span>
              <StoreIcon name="arrow" :size="16" />
            </NuxtLink>
            <NuxtLink to="/account/settings">
              <span class="dz-dash-action-symbol"><StoreIcon name="settings" :size="20" /></span>
              <span class="dz-dash-action-text">
                <strong>{{ L('Preferences', 'تنظیمات حساب') }}</strong>
                <small>{{ L('Language and motion preferences', 'زبان و تنظیمات نمایش سایت') }}</small>
              </span>
              <StoreIcon name="arrow" :size="16" />
            </NuxtLink>
            <NuxtLink to="/support">
              <span class="dz-dash-action-symbol"><StoreIcon name="help" :size="20" /></span>
              <span class="dz-dash-action-text">
                <strong>{{ L('Support', 'پشتیبانی') }}</strong>
                <small>{{ L('Find answers and contact options', 'راهنمای خرید و راه‌های ارتباط') }}</small>
              </span>
              <StoreIcon name="arrow" :size="16" />
            </NuxtLink>
          </div>
        </section>
      </div>

      <div class="dz-dash-grid">
        <section class="dz-dash-card dz-dash-panel">
          <header class="dz-dash-panel-header">
            <div>
              <span class="dz-dash-overline">{{ L('PERSONAL DETAILS', 'مشخصات کاربری') }}</span>
              <h3>{{ L('Your information', 'اطلاعات شما') }}</h3>
            </div>
            <NuxtLink to="/account/profile">{{ L('Edit details', 'ویرایش اطلاعات') }} <StoreIcon name="arrow" :size="16" /></NuxtLink>
          </header>
          <dl class="dz-dash-details dz-dash-personal-details" :dir="locale === 'fa' ? 'rtl' : 'ltr'">
            <div><dt>{{ L('Full name', 'نام و نام خانوادگی') }}</dt><dd>{{ [user.firstName, user.lastName].filter(Boolean).join(' ') || L('Not provided', 'ثبت نشده') }}</dd></div>
            <div><dt>{{ L('Username', 'نام کاربری') }}</dt><dd><bdi dir="ltr">@{{ user.username }}</bdi></dd></div>
            <div><dt>{{ L('Email address', 'ایمیل') }}</dt><dd><bdi dir="ltr">{{ user.email }}</bdi></dd></div>
            <div><dt>{{ L('Phone number', 'شماره تماس') }}</dt><dd><bdi v-if="user.phone" dir="ltr">{{ user.phone }}</bdi><template v-else>{{ L('Not provided', 'ثبت نشده') }}</template></dd></div>
          </dl>
          <div v-if="!account.isReal" class="dz-dash-profile-progress">
            <div><span>{{ L('Profile completeness', 'تکمیل پروفایل') }}</span><strong>{{ completion }}%</strong></div>
            <div class="dz-dash-progress-track" :aria-label="L('Profile completion', 'درصد تکمیل پروفایل')" role="progressbar" :aria-valuenow="completion" aria-valuemin="0" aria-valuemax="100">
              <span :style="{ width: completion + '%' }" />
            </div>
          </div>
        </section>

        <section v-if="!account.isReal" class="dz-dash-card dz-dash-panel">
          <header class="dz-dash-panel-header">
            <div>
              <span class="dz-dash-overline">{{ L('RECENT ACTIVITY', 'فعالیت‌های اخیر') }}</span>
              <h3>{{ L('Wallet requests', 'درخواست‌های کیف پول') }}</h3>
            </div>
            <NuxtLink to="/account/wallet">{{ L('See all', 'مشاهده همه') }} <StoreIcon name="arrow" :size="16" /></NuxtLink>
          </header>
          <div v-if="recentActivity.length" class="dz-dash-activity-list grid gap-2">
            <div v-for="item in recentActivity" :key="item.id" class="dz-dash-activity-row">
              <span class="dz-dash-action-symbol"><StoreIcon name="wallet" :size="17" /></span>
              <div>
                <strong>{{ L('Wallet request', 'درخواست کیف پول') }} · {{ item.status === 'Pending' ? L('Pending', 'در انتظار') : item.status }}</strong>
                <small>{{ date(item.date, { year: 'numeric', month: 'short', day: 'numeric' }) }}</small>
              </div>
              <b dir="ltr">${{ Math.abs(item.amount).toFixed(2) }}</b>
            </div>
          </div>
          <div v-else class="dz-dash-activity-empty">
            <StoreIcon name="wallet" :size="23" />
            {{ L('No wallet requests recorded on this device.', 'هنوز درخواستی برای کیف پول در این مرورگر ثبت نشده.') }}
          </div>
        </section>
        <section v-else class="dz-dash-card dz-dash-panel">
          <header class="dz-dash-panel-header">
            <div>
              <span class="dz-dash-overline">{{ L('ACCOUNT SECURITY', 'امنیت حساب') }}</span>
              <h3>{{ L('Secure customer session', 'نشست امن کاربری') }}</h3>
            </div>
            <StoreIcon name="shield" :size="23" />
          </header>
          <div class="dz-dash-activity-empty">
            <StoreIcon :name="account.emailVerified.value ? 'check' : 'mail'" :size="23" />
            {{ account.emailVerified.value
              ? L('Your email is verified.', 'ایمیل حسابت تأیید شده است.')
              : L('Email verification is pending.', 'ایمیل حسابت هنوز تأیید نشده است.') }}
          </div>
          <p>{{ L('Payments and wallet are not available yet. Your profile is securely linked to this account.', 'پرداخت و کیف پول هنوز فعال نیستند. این پروفایل به حساب کاربری سروری متصل است.') }}</p>
        </section>
      </div>

      <div class="dz-dash-notice" role="note">
        <StoreIcon name="shield" :size="20" />
        <p>{{ account.isReal
          ? L('Your profile and read-only order history come from the secure server. Email changes, avatar uploads, checkout and wallet remain unavailable.', 'اطلاعات پروفایل و تاریخچه سفارش‌ها از سرور امن دریافت می‌شوند. تغییر ایمیل، آپلود عکس، پرداخت و کیف پول همچنان غیرفعال هستند.')
          : L('Important: This is a local preview account. Profile changes and wallet requests are saved only in this browser; there is no secure customer session, actual wallet money or completed purchase history yet.', 'توجه: این حساب فعلاً آزمایشی است. ویرایش پروفایل و درخواست‌های کیف پول فقط در همین مرورگر ذخیره می‌شوند؛ هنوز حساب امن مشتری، موجودی واقعی یا تاریخچه خرید تأییدشده وجود ندارد.') }}</p>
      </div>
    </div>
  </AccountShell>
</template>

<style scoped>
.dz-dash-personal-details > div { text-align: start; }
.dz-dash-personal-details dt,
.dz-dash-personal-details dd { text-align: inherit; }
.dz-dash-personal-details bdi { unicode-bidi: isolate; }
.dz-dash-stats-real { grid-template-columns: repeat(2, minmax(0, 1fr)); }
@media (max-width: 640px) { .dz-dash-stats-real { grid-template-columns: 1fr; } }
.dz-dash-profile-progress { margin-top: 25px; padding-top: 20px; border-top: 1px solid #334558; }
.dz-dash-profile-progress > div:first-child { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; font-size: 12px; color: #afbed0; }
.dz-dash-profile-progress strong { color: #ffbf8c; font-size: 13px; }
.dz-dash-progress-track { height: 7px; border-radius: 12px; background: #34445a; overflow: hidden; }
.dz-dash-progress-track > span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #ed8544, #ffc180); }

.dz-dash-recent-orders { display: grid; gap: 10px; }
.dz-dash-recent-order { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; border: 1px solid #30445a; border-radius: 12px; background: #142336; padding: 16px; text-decoration: none; }
.dz-dash-recent-order:hover, .dz-dash-recent-order:focus-visible { border-color: #ba8358; }
.dz-dash-recent-order > div { display: grid; gap: 6px; }
.dz-dash-recent-order strong { font-size: 14px; color: #eef5ff; }
.dz-dash-recent-order small, .dz-dash-recent-note { font-size: 12px; color: #a9bbd0; }
.dz-dash-recent-order b { font-size: 13px; color: #ffcc99; }
.dz-dash-recent-note { margin: 6px 0 0; }
</style>
