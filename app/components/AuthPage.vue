<script setup lang="ts">
const { t } = useLocale();
const props = defineProps<{
  mode: 'login' | 'signup';
}>();

const isLogin = computed(() => props.mode === 'login');
const showPassword = ref(false);
const passwordValue = ref('');
const statusMessage = ref('');
const submitting = ref(false);
const account = useAccount();

function togglePassword(event: MouseEvent) {
  // Read the live value before changing type, including browser autofill
  // that may not have dispatched an input event yet.
  const button = event.currentTarget as HTMLButtonElement;
  const field = button.form?.elements.namedItem('password');
  if (field instanceof HTMLInputElement) passwordValue.value = field.value;
  showPassword.value = !showPassword.value;
}

async function handleSubmit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement;
  const values = new FormData(form);
  const email = String(values.get('email') ?? '');
  const username = String(values.get('name') ?? '');
  const password = String(values.get('password') ?? '');
  if (submitting.value) return;
  if (account.isReal) {
    submitting.value = true;
    statusMessage.value = '';
    try {
      await account.submitCredentials(props.mode, email, password, username);
      await navigateTo('/account');
    } catch (error: unknown) {
      const status = (error as { statusCode?: number })?.statusCode;
      statusMessage.value = status === 429 ? 'Too many attempts. Please try again later.'
        : status === 401 ? 'Invalid email or password.'
          : status === 409 ? 'An account with this email may already exist.'
            : 'Unable to sign in. Check your account details and connection.';
    } finally {
      submitting.value = false;
    }
    return;
  }
  account.startDemoSession(email, username || undefined);
  statusMessage.value = 'Your account page is ready. Password verification is not available yet.';
  await navigateTo('/account');
}
</script>

<template>
  <main class="auth-page" :class="{ 'auth-page-signup': !isLogin }">
    <aside class="auth-visual">
      <div class="auth-visual-image" aria-hidden="true" />
      <div class="auth-visual-overlay" aria-hidden="true" />
      <a class="auth-brand" href="/" :aria-label="t('Dropzone home')">
        <span class="wordmark-mark">D</span>
        <span>DROPZONE<span class="wordmark-period">.</span></span>
      </a>

      <div class="auth-visual-copy">
        <span class="auth-kicker"><i /> {{ t('YOUR NEXT ROUND STARTS HERE') }}</span>
        <p>
          {{ t('Make every') }}<br >{{ t('match') }} <em>{{ t('yours.') }}</em>
        </p>
        <div class="auth-visual-bottom">
          <span>{{ t('THE RIGHT LOOK CHANGES EVERYTHING') }}</span>
        </div>
      </div>
    </aside>

    <section class="auth-main">
      <div class="auth-topbar">
        <NuxtLink to="/" class="auth-back">
          <span aria-hidden="true">←</span>
          {{ t('Back to shop') }}
        </NuxtLink>

        <LocaleSwitcher class="dz-auth-locale" />
      </div>
      <div class="auth-form-wrap">
        <div class="auth-mobile-brand">
          <span class="wordmark-mark">D</span>
          <span>DROPZONE<span class="wordmark-period">.</span></span>
        </div>
        <span class="auth-kicker auth-form-kicker">{{
          isLogin ? t('GOOD TO SEE YOU AGAIN') : t('JOIN THE DROP')
        }}</span>
        <h1 class="py-3">{{ isLogin ? t('Welcome back.') : t('Create your account.') }}</h1>
        <p v-if="!isLogin || !account.isReal" class="auth-status" role="note">
          {{ account.isReal
            ? (t('Customer sessions are secured. Verify your email from your account; purchases are not available yet.'))
            : t('Password verification is not available yet. Avoid entering a password you use elsewhere.') }}
        </p>
        <p class="auth-intro">
          {{
            isLogin
              ? t('Your loadout is waiting. Sign in to pick up where you left off.')
              : t('Keep your games, gear and saved picks in one place. It only takes a minute.')
          }}
        </p>

        <form class="auth-form" @submit.prevent="handleSubmit">
          <FormField
            v-if="!isLogin"
            label="Display name"
            input-id="display-name"
            required
            class="auth-field"
          >
            <Input
              id="display-name"
              type="text"
              name="name"
              autocomplete="name"
              placeholder="How players know you"
              required
            />
          </FormField>

          <FormField label="Email address" input-id="email" required class="auth-field">
            <Input
              id="email"
              type="email"
              name="email"
              autocomplete="email"
              placeholder="you@example.com"
              required
            />
          </FormField>

          <FormField label="Password" input-id="password" required class="auth-field">
            <span class="auth-password-wrap">
              <Input
                id="password"
                v-model="passwordValue"
                :type="showPassword ? 'text' : 'password'"
                name="password"
                :autocomplete="isLogin ? 'current-password' : 'new-password'"
                :placeholder="isLogin ? t('Enter your password') : (account.isReal ? 'At least 12 characters' : t('At least 8 characters'))"
                :minlength="isLogin ? undefined : (account.isReal ? 12 : 8)"
                required
              />
              <Button
                variant="ghost"
                size="sm"
                class="auth-password-toggle"
                type="button"
                :aria-label="showPassword ? t('Hide password') : t('Show password')"
                @click="togglePassword"
              >
                <StoreIcon :name="showPassword ? 'eye-off' : 'eye'" :size="20" />
              </Button>
            </span>
          </FormField>

          <div v-if="isLogin" class="auth-form-options py-3">
            <Label class="auth-checkbox">
              <Checkbox name="remember" />
              <span>{{ t('Keep me signed in') }}</span>
            </Label>
            <Button
              variant="ghost"
              size="sm"
              class="auth-forgot-password"
              @click.prevent="account.isReal ? navigateTo('/forgot-password') : (statusMessage = 'Password recovery is currently unavailable.')"
              >{{ t('Forgot password?') }}</Button
            >
          </div>
          <Label v-else class="auth-checkbox auth-terms">
            <Checkbox name="terms" required />
            <span>{{ t('I agree to the Terms of Service and Privacy Policy.') }}</span>
          </Label>

          <Button class="auth-submit" type="submit" variant="primary" :loading="submitting" :disabled="submitting" block>
            {{ isLogin ? t('Sign in') : t('Create account') }} <StoreIcon name="arrow" :size="18" />
          </Button>
          <p v-if="statusMessage" class="auth-status" role="status">{{ t(statusMessage) }}</p>
        </form>

        <p class="auth-switch">
          {{ isLogin ? t('New to Dropzone?') : t('Already have an account?') }}
          <NuxtLink :to="isLogin ? '/signup' : '/login'">
            {{ isLogin ? t('Create an account') : t('Sign in') }}
          </NuxtLink>
        </p>
      </div>

      <footer class="auth-footer">
        <span>© {{ new Date().getFullYear() }} DROPZONE</span>
      </footer>
    </section>
  </main>
</template>

<style scoped>
/* =====================================
   DROPZONE AUTH - FINAL LAYOUT FIX
   ===================================== */

/* Purple gaming background */
.auth-main {
  position: relative;
  isolation: isolate;

  background:
    radial-gradient(ellipse 120% 70% at 0% 0%, color-mix(in srgb, var(--color-primary-shade-30) 42%, transparent), transparent 68%),
    radial-gradient(ellipse 90% 70% at 100% 45%, color-mix(in srgb, var(--color-primary-shade-15) 22%, transparent), transparent 70%),
    radial-gradient(ellipse 80% 65% at 0% 100%, color-mix(in srgb, var(--color-info-shade-15) 24%, transparent), transparent 75%),
    linear-gradient(145deg, var(--color-background) 0%, var(--color-background) 48%, var(--color-background) 100%);
}

/* Subtle gaming lines */
.auth-main::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;

  background: repeating-linear-gradient(
    135deg,
    transparent 0 35px,
    color-mix(in srgb, var(--color-primary-shade-90) 8%, transparent) 35px 36px,
    transparent 36px 72px
  );

  opacity: 0.35;
}

/* Place navigation independently of form */
.auth-topbar {
  position: absolute;
  z-index: 30;
  top: 24px;
  left: 32px;
  right: 32px;

  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  direction: ltr;
}

/* Fix old absolute-positioned back button */
.auth-topbar .auth-back {
  position: static;
  inset: auto;
  transform: none;

  display: inline-flex;
  align-items: center;
  gap: 9px;
  flex-shrink: 0;

  color: var(--color-muted);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;

  transition: color 0.2s ease;
}

.auth-topbar .auth-back:hover {
  color: var(--color-primary-tint-25);
}

/* Override positioning from locale.css */
.auth-topbar :deep(.dz-auth-locale) {
  position: static;
  inset: auto;
  margin: 0;
  flex-shrink: 0;
}

/* Keep form in front of background */
.auth-form-wrap {
  position: relative;
  z-index: 2;
}

/* Footer remains visible */
.auth-footer {
  z-index: 2;
}

/* Responsive adjustments */
@media (max-width: 650px) {
  .auth-topbar {
    top: 14px;
    left: 18px;
    right: 18px;
    gap: 10px;
  }

  .auth-topbar .auth-back {
    font-size: 11px;
    gap: 6px;
  }

  .auth-main {
    padding-top: 88px;
  }
}

/* Artwork copy only. Preserve the existing headline size and page layout.
   --font-display already resolves to the locale's bundled display font. */
.auth-visual .auth-visual-copy > p {
  font-family: var(--font-display);
  font-weight: 700;
  text-shadow: 0 3px 14px color-mix(in srgb, var(--color-black) 65%, transparent);
}
.auth-visual .auth-visual-copy > p > em {
  font-weight: inherit;
  text-shadow: 0 3px 14px color-mix(in srgb, var(--color-black) 65%, transparent),
    0 0 14px color-mix(in srgb, var(--color-primary) 12%, transparent);
}
</style>
