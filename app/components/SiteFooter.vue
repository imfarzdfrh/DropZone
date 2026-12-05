<script setup lang="ts">
const { t } = useLocale();

// Only actual configured DropZone profiles are clickable; platform home pages
// must never masquerade as official store accounts.
const publicConfig = useRuntimeConfig().public;
function officialLink(value: string, validHosts: string[]): string {
  if (!value) return '';
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (
      url.protocol !== 'https:' || url.username || url.password ||
      url.port || url.pathname === '/' ||
      !validHosts.some((domain) => host === domain || host === 'www.' + domain)
    ) return '';
    return url.href;
  } catch {
    return '';
  }
}
const socialLinks = [
  { id: 'instagram', label: 'Instagram', href: officialLink(String(publicConfig.socialInstagramUrl || ''), ['instagram.com']) },
  { id: 'telegram', label: 'Telegram', href: officialLink(String(publicConfig.socialTelegramUrl || ''), ['t.me']) },
  { id: 'youtube', label: 'YouTube', href: officialLink(String(publicConfig.socialYoutubeUrl || ''), ['youtube.com', 'youtu.be']) },
  { id: 'discord', label: 'Discord', href: officialLink(String(publicConfig.socialDiscordUrl || ''), ['discord.com', 'discord.gg']) },
  { id: 'twitch', label: 'Twitch', href: officialLink(String(publicConfig.socialTwitchUrl || ''), ['twitch.tv']) },
] as const;
</script>

<template>
  <footer class="dz-footer">
    <div class="dz-footer-brand">
      <NuxtLink class="dz-logo" to="/">DROPZONE<span class="dz-logo-dot">.</span></NuxtLink>
      <p>{{ t('Your game. Your setup. Your next level.') }}</p>
    </div>

    <nav aria-label="Footer navigation">
      <NuxtLink to="/shop">{{ t('Shop all') }}</NuxtLink>
      <NuxtLink to="/how-it-works">{{ t('How it works') }}</NuxtLink>
      <NuxtLink to="/support">{{ t('Support') }}</NuxtLink>
    </nav>

    <div class="dz-footer-social">
      <span id="dz-footer-social-heading" class="dz-footer-social-heading">
        {{ t('Social media') }}
      </span>
      <div class="dz-footer-social-links" role="group" aria-labelledby="dz-footer-social-heading">
        <component
          :is="social.href ? 'a' : 'span'"
          v-for="social in socialLinks"
          :key="social.id"
          :href="social.href || undefined"
          :class="['dz-social-link', 'dz-social-link--' + social.id]"
          :aria-label="social.href ? social.label : t(social.label + ' — official link coming soon')"
          :aria-disabled="social.href ? undefined : 'true'"
          :role="social.href ? undefined : 'img'"
          :title="social.href ? social.label : t('Official account link not configured yet')"
          :target="social.href ? '_blank' : undefined"
          :rel="social.href ? 'noopener noreferrer' : undefined"
        >
          <svg
            v-if="social.id === 'instagram'"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.85"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="18" height="18" rx="5.5" />
            <circle cx="12" cy="12" r="4.1" />
            <circle cx="17.5" cy="6.6" r="1" fill="currentColor" stroke="none" />
          </svg>

          <svg
            v-else-if="social.id === 'telegram'"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.65"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M21.7 3.6 18.4 20.2 12 15.8l-3.1 2.8.5-4.6 12.3-10.4Z" />
            <path d="m9.4 14 12.3-10.4L2.8 10.9a.8.8 0 0 0 .1 1.5L9.4 14Z" />
            <path d="m12 15.8-2.6-1.8" />
          </svg>

          <svg
            v-else-if="social.id === 'youtube'"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.85"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <rect x="2" y="5.2" width="20" height="13.6" rx="4.3" />
            <path d="m10 9 5.6 3-5.6 3V9Z" fill="currentColor" stroke="none" />
          </svg>

          <svg
            v-else-if="social.id === 'discord'"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M19.3 5.2a16 16 0 0 0-3.6-1.1l-.5 1.1a13 13 0 0 0-6.4 0l-.5-1.1a16 16 0 0 0-3.6 1.1C2.5 8.2 1.9 11.6 2.3 15a15 15 0 0 0 4.6 2.3l1-1.6-1.5-.7.4-.3c3.2 1.5 7.2 1.5 10.4 0l.4.3-1.5.7 1 1.6a15 15 0 0 0 4.6-2.3c.4-3.4-.2-6.8-2.4-9.8ZM9.1 13.5c-.9 0-1.5-.8-1.5-1.8s.6-1.8 1.5-1.8 1.5.8 1.5 1.8-.6 1.8-1.5 1.8Zm5.8 0c-.9 0-1.5-.8-1.5-1.8s.6-1.8 1.5-1.8 1.5.8 1.5 1.8-.6 1.8-1.5 1.8Z" />
          </svg>

          <svg
            v-else
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path fill-rule="evenodd" d="M3 2h19v13l-5 5h-5l-3 3v-3H3V2Zm3 3v12h5v2l2-2h3l3-3V5H6Z" />
            <path d="M10 8v5M15 8v5" fill="none" stroke="currentColor" stroke-width="2" />
          </svg>
        </component>
      </div>
    </div>

    <span class="dz-footer-legal">
      © {{ new Date().getFullYear() }} Dropzone
    </span>
  </footer>
</template>

<style scoped>
.dz-footer {
  flex-wrap: wrap;
  gap: 24px 36px;
}

.dz-footer-brand {
  max-width: 270px;
}

.dz-footer-social {
  display: grid;
  gap: 12px;
}

.dz-footer-social-heading {
  color: var(--color-muted);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.09em;
}

.dz-footer-social-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.dz-social-link {
  position: relative;
  isolation: isolate;
  display: inline-grid !important;
  place-items: center;
  flex: 0 0 48px;
  width: 48px;
  min-width: 48px;
  min-height: 48px;
  height: 48px;
  overflow: hidden;
  color: var(--color-foreground);
  background: linear-gradient(145deg, var(--color-raised), var(--color-primary-foreground));
  border: 1px solid var(--color-neutral-20);
  border-radius: 14px;
  box-shadow: inset 0 1px 0 color-mix(in srgb, var(--color-white) 6%, transparent);
  transform: translateY(0) scale(1);
  transition:
    transform 300ms cubic-bezier(0.2, 0.8, 0.2, 1.15),
    border-color 250ms ease,
    box-shadow 300ms ease;
}

.dz-social-link::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0;
  border-radius: inherit;
  background: var(--dz-social-brand);
  opacity: 0;
  transform: scale(0.78) rotate(-9deg);
  transition:
    opacity 270ms ease,
    transform 350ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.dz-social-link svg {
  position: relative;
  z-index: 1;
  width: 23px;
  height: 23px;
  transition: transform 300ms cubic-bezier(0.2, 0.8, 0.2, 1.15);
}

.dz-social-link:hover,
.dz-social-link:focus-visible {
  color: var(--color-white);
  border-color: color-mix(in srgb, var(--color-white) 30%, transparent);
  box-shadow:
    0 10px 26px var(--dz-social-glow),
    inset 0 1px 0 color-mix(in srgb, var(--color-white) 18%, transparent);
  transform: translateY(-4px) scale(1.07);
}

.dz-social-link:hover::before,
.dz-social-link:focus-visible::before {
  opacity: 1;
  transform: scale(1) rotate(0);
}

.dz-social-link:hover svg,
.dz-social-link:focus-visible svg {
  transform: scale(1.13) rotate(-4deg);
}

.dz-social-link:focus-visible {
  outline: 2px solid var(--color-white);
  outline-offset: 4px;
}

.dz-social-link--instagram {
  --dz-social-brand: radial-gradient(circle at 25% 110%, var(--color-primary-tint-75) 0%, var(--color-primary-shade-90) 29%, var(--color-danger-shade-45) 58%, var(--color-primary-shade-45) 81%, var(--color-info-shade-45) 100%);
  --dz-social-glow: color-mix(in srgb, var(--color-danger-shade-45) 42%, transparent);
}

.dz-social-link--telegram {
  --dz-social-brand: linear-gradient(135deg, var(--color-info-shade-90), var(--color-info-shade-60));
  --dz-social-glow: color-mix(in srgb, var(--color-info-shade-75) 42%, transparent);
}

.dz-social-link--youtube {
  --dz-social-brand: linear-gradient(135deg, var(--color-danger-shade-60), var(--color-danger-shade-30));
  --dz-social-glow: color-mix(in srgb, var(--color-danger-shade-30) 40%, transparent);
}

.dz-social-link--discord {
  --dz-social-brand: linear-gradient(135deg, var(--color-info-shade-75), var(--color-info-shade-60));
  --dz-social-glow: color-mix(in srgb, var(--color-info-shade-60) 43%, transparent);
}

.dz-social-link--twitch {
  --dz-social-brand: linear-gradient(135deg, var(--color-primary-shade-75), var(--color-primary-shade-60));
  --dz-social-glow: color-mix(in srgb, var(--color-primary-shade-60) 43%, transparent);
}

/* Unconfigured profiles are non-clickable spans, but keep the original
 * monochrome-to-brand neon preview when hovered. */
.dz-social-link[aria-disabled='true'] {
  cursor: default;
}
@media (max-width: 760px) {
  .dz-footer-social-links {
    gap: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dz-social-link,
  .dz-social-link::before,
  .dz-social-link svg {
    transition: none;
  }

  .dz-social-link:hover,
  .dz-social-link:focus-visible,
  .dz-social-link:hover svg,
  .dz-social-link:focus-visible svg {
    transform: none;
  }
}
</style>
