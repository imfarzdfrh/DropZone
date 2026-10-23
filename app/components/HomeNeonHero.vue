<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

defineProps<{ digitalTo: RouteLocationRaw }>();

const { t, direction } = useLocale();

// The locally supplied image is a crop of the approved gaming artwork only:
// the headline, buttons and all HUD details are actual HTML/CSS, not baked text.
const artSrc = ref('/images/hero/dropzone-neon-battlestation.webp');

function useFallbackArtwork() {
  if (artSrc.value.startsWith('/images/hero/')) {
    artSrc.value =
      'https://images.unsplash.com/photo-1636489953081-c4ebbd50fa3a?auto=format&fit=crop&w=1500&q=85';
  } else if (artSrc.value.startsWith('https://')) {
    artSrc.value = '/images/catalog/setup.svg';
  }
}
</script>

<template>
  <section class="dz-neo-hero" :dir="direction" aria-labelledby="dz-neo-title">
    <div class="dz-neo-grid" aria-hidden="true" />
    <span class="dz-neo-corner dz-neo-corner-start" aria-hidden="true" />
    <span class="dz-neo-corner dz-neo-corner-end" aria-hidden="true" />

    <div class="dz-neo-scene">
      <img
        class="dz-neo-scene-photo"
        :src="artSrc"
        :alt="t('A glowing gaming desk with PC, monitor, keyboard and headset')"
        width="1200"
        height="900"
        fetchpriority="high"
        decoding="async"
        @error="useFallbackArtwork"
      />
      <div class="dz-neo-scene-tint" aria-hidden="true" />
      <div class="dz-neo-scene-flare" aria-hidden="true" />
      <span class="dz-neo-scene-line dz-neo-scene-line-top" aria-hidden="true" />
      <span class="dz-neo-scene-line dz-neo-scene-line-bottom" aria-hidden="true" />
      <div class="dz-neo-scene-meta" aria-hidden="true">
        <span class="dz-neo-led" />
        DROPZONE / RGB READY
      </div>
    </div>

    <div class="dz-neo-copy">
      <div class="dz-neo-panel-grid" aria-hidden="true" />
      <div class="dz-neo-hud-wheel" aria-hidden="true"><span /></div>
      <div class="dz-neo-hud-diagram" aria-hidden="true">
        <i /><i /><i /><i /><i />
      </div>
      <div class="dz-neo-hud-tracks" aria-hidden="true">
        <span /><span /><span />
      </div>
      <div class="dz-neo-divider" aria-hidden="true" />

      <p class="dz-neo-eyebrow">
        <span class="dz-neo-eyebrow-line" aria-hidden="true" />
        {{ t('NEXT LEVEL OF EXCITEMENT') }}
      </p>

      <h1 id="dz-neo-title" class="dz-neo-title">
        <span>{{ t('Your game') }}</span>
        <span>{{ t('Your rules') }}</span>
        <em>{{ t('Your setup') }}</em>
      </h1>

      <p class="dz-neo-description">
        {{ t('From your first login to your final upgrade.') }}
        {{ t('Find the games, gear and essentials that make it yours.') }}
      </p>

      <div class="dz-neo-actions">
        <NuxtLink to="/shop" class="dz-neo-cta">
          <span>{{ t('Explore the store') }}</span>
          <StoreIcon :name="direction === 'rtl' ? 'left' : 'right'" :size="20" />
        </NuxtLink>
        <NuxtLink :to="digitalTo" class="dz-neo-secondary">
          <span>{{ t('Go digital') }}</span>
          <StoreIcon :name="direction === 'rtl' ? 'left' : 'right'" :size="18" />
        </NuxtLink>
      </div>

      <div class="dz-neo-footnote" aria-hidden="true">
        <span class="dz-neo-footnote-line" />
        DROPZONE <span class="dz-neo-footnote-dim">/ NEXT LEVEL</span>
      </div>
    </div>
  </section>
</template>
