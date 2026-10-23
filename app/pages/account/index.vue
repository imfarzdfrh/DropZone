<script setup lang="ts">
const { t, date } = useLocale();
const account = useAccount();
const user = computed(() => account.user.value);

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

      <section class="account-stat-grid" aria-label="Account statistics">
        <Card as="article" class="account-stat">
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
      <p class="account-demo-disclaimer">
        {{ t('DEMO ACCOUNT') }}
        <span
          >{{ t('Profile preferences are saved in this browser. This is not a secure sign-in session.') }}</span
        >
      </p>
    </div>
  </AccountShell>
</template>
