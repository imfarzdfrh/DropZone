<script setup lang="ts">
const { t, date } = useLocale();
const account = useAccount();
const user = computed(() => account.user.value);
const { locale } = useLocale();
const verificationStatus = ref('');
const verificationPending = ref(false);
async function resendVerification() {
  if (verificationPending.value) return;
  verificationPending.value = true;
  verificationStatus.value = '';
  try {
    await account.sendVerification();
    verificationStatus.value = locale.value === 'fa' ? 'لینک تأیید ایمیل ارسال شد.' : 'Verification link sent. Check your inbox.';
  } catch {
    verificationStatus.value = locale.value === 'fa' ? 'ارسال ایمیل در حال حاضر در دسترس نیست.' : 'Email delivery is not configured or temporarily unavailable.';
  } finally { verificationPending.value = false; }
}

useSeoMeta({
  title: () => t('Player HQ | Dropzone'),
  description: () => t('Your Dropzone player profile and account overview.'),
});
</script>

<template>
  <AccountShell>
    <div v-if="user" class="account-overview">
      <Card as="section" class="account-welcome account-panel">
        <div class="account-welcome-profile">
          <UserAvatar
            :avatar="user.avatar"
            :name="account.displayName.value || user.username"
            size="xl"
          />
          <div>
            <span class="account-overline">{{ t('PLAYER PROFILE') }}</span>
            <h2>{{ account.displayName.value || user.username }}</h2>
            <p>
              @{{ user.username }} <i /> {{ t('Member since') }}
              {{
                date(user.createdAt, { month: 'short', year: 'numeric' })
              }}
            </p>
          </div>
        </div>
        <Button variant="ghost" class="account-edit-link" to="/account/profile"
          >{{ t('Edit profile') }} <StoreIcon name="arrow" :size="18" /></Button
        >
      </Card>

      <Card v-if="account.isReal && !account.emailVerified.value" as="section" class="account-panel" style="padding: 24px; display: grid; gap: 12px;">
        <h2>{{ locale === 'fa' ? 'تأیید ایمیل حساب' : 'Verify your email address' }}</h2>
        <p>{{ locale === 'fa' ? 'برای محافظت از حساب، مالکیت ایمیل خود را تأیید کنید. خرید واقعی هنوز فعال نیست.' : 'Confirm your email to secure your account. Purchases are not available yet.' }}</p>
        <Button type="button" :disabled="verificationPending" @click="resendVerification">
          {{ locale === 'fa' ? 'ارسال لینک تأیید' : 'Send verification link' }}
        </Button>
        <p v-if="verificationStatus" role="status">{{ verificationStatus }}</p>
      </Card>
      <section class="account-stat-grid" aria-label="Account statistics">
        <Card v-if="!account.isReal" as="article" class="account-stat">
          <span>{{ t('WALLET BALANCE') }}</span><strong>${{ user.walletBalance.toFixed(2) }}</strong
          ><NuxtLink to="/account/wallet">{{ t('View wallet') }} <StoreIcon name="arrow" :size="16" /></NuxtLink>
        </Card>
        <Card as="article" class="account-stat">
          <span>{{ t('ORDERS') }}</span
          ><strong>{{ account.orderCount.value.toString().padStart(2, '0') }}</strong
          ><NuxtLink to="/account/orders">{{ t('Order history') }} <StoreIcon name="arrow" :size="16" /></NuxtLink>
        </Card>
        <Card as="article" class="account-stat">
          <span>{{ t('WISHLIST') }}</span
          ><strong>{{ account.wishlistCount.value.toString().padStart(2, '0') }}</strong
          ><NuxtLink to="/account/wishlist">{{ t('Saved items') }} <StoreIcon name="arrow" :size="16" /></NuxtLink>
        </Card>
      </section>

      <Card as="section" class="account-panel account-info-panel">
        <CardHeader class="account-section-heading">
          <div>
            <span class="account-overline">{{ t('ACCOUNT DETAILS') }}</span>
            <h2>{{ t('Player information') }}</h2>
          </div>
          <NuxtLink to="/account/profile">{{ t('Edit details') }} <StoreIcon name="arrow" :size="16" /></NuxtLink>
        </CardHeader>
        <dl class="profile-details">
          <div>
            <dt>{{ t('Username') }}</dt>
            <dd>{{ user.username }}</dd>
          </div>
          <div>
            <dt>{{ t('Full name') }}</dt>
            <dd>{{ account.displayName.value || t('Not added yet') }}</dd>
          </div>
          <div>
            <dt>{{ t('Email address') }}</dt>
            <dd>{{ user.email }}</dd>
          </div>
          <div>
            <dt>{{ t('Phone number') }}</dt>
            <dd>{{ user.phone || t('Not added yet') }}</dd>
          </div>
          <div class="profile-details-wide">
            <dt>{{ t('About me') }}</dt>
            <dd>{{ user.bio || t('Add a little about yourself to your profile.') }}</dd>
          </div>
        </dl>
      </Card>
      <p v-if="!account.isReal" class="account-demo-disclaimer">{{ t('Profile preferences are saved in this browser. This is not a secure sign-in session.') }}</p>
      <p v-else class="account-demo-disclaimer">{{ locale === 'fa' ? 'نشست حساب توسط سرور مدیریت می‌شود. امکان خرید و کیف پول واقعی هنوز فعال نیست.' : 'Your session is managed by the server. Real purchases and wallet remain unavailable.' }}</p>
    </div>
  </AccountShell>
</template>
