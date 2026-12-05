<script setup lang="ts">
import { products } from '~/data/catalog';
import type { CommerceProductsResponse } from '~/types/commerce';
import { storeCategories } from '~/data/categories';
import { productHref } from '~/utils/productRoutes';
import { canIndexStorefront, verifiedStorefrontOrigin } from '~/utils/storefrontSeo';
const { t, locale } = useLocale();
const publicConfig = useRuntimeConfig().public;
const storefrontOrigin = verifiedStorefrontOrigin(publicConfig.siteUrl);
const indexable = canIndexStorefront({
  siteUrl: publicConfig.siteUrl,
  seoIndexEnabled: publicConfig.seoIndexEnabled,
  liveCatalog: String(publicConfig.commerceCatalogEnabled) === 'true',
});
useHead(() => ({
  link: storefrontOrigin ? [{ rel: 'canonical', href: storefrontOrigin + '/' }] : [],
}));
// Link category and collection tiles to the active catalog. Never force a
// demo product preview from the real storefront.
const shopLink = (query: Record<string, string> = {}) => ({
  path: '/shop',
  query,
});
const commerceEnabled = String(useRuntimeConfig().public.commerceCatalogEnabled) === 'true';
const api = useCommerceApi();
// One page-owned SSR snapshot for both live product sections; no persistent stock cache.
const { data: homeProducts, error: homeProductsError, status: homeProductsStatus, refresh: refreshHomeProducts } =
  await useFetch<CommerceProductsResponse>(api.endpoint('/api/v1/products'), {
    query: { limit: 8, page: 1 },
    immediate: commerceEnabled,
    watch: false,
    dedupe: 'defer',
  });
const featured = products.filter((product) => product.featured);
const popular = products.filter((product) => product.demoPopular);
useSeoMeta({
  title: () => t('Dropzone — Your game. Your setup.'),
  description: () =>
    t('Explore gaming gear, digital essentials, games, PCs and more at DropZone.'),
  robots: indexable ? 'index,follow' : 'noindex,follow',
  ogUrl: storefrontOrigin ? storefrontOrigin + '/' : undefined,
});
const heroShortcuts = [
  {
    id: 'faceit',
    label: 'FACEIT Premium',
    caption: 'FACEIT membership',
    icon: '/images/brands/faceit.svg',
    demoProductId: 106,
    liveSlug: 'faceit-faceit-premium-1-month',
  },
  {
    id: 'psplus',
    label: 'PlayStation Plus',
    caption: 'PlayStation Plus plans',
    icon: '/images/brands/playstation-plus.svg',
    demoProductId: 125,
    liveSlug: 'sony-playstation-plus-essential-1-month',
  },
  {
    id: 'steam',
    label: 'Steam',
    caption: 'Steam Wallet cards',
    icon: '/images/brands/steam.svg',
    demoProductId: 103,
    liveSlug: 'valve-steam-wallet-gift-card-usd-20',
  },
];

// Link directly to a real product in the active catalog. Demo mode has separate,
// explicitly illustrative product routes and must never use the PostgreSQL page.
const heroShortcutHref = (item: (typeof heroShortcuts)[number]) => {
  if (commerceEnabled) return `/products/${item.liveSlug}`;
  const product = products.find((candidate) => candidate.id === item.demoProductId);
  return product
    ? productHref(product, locale.value)
    : shopLink({ category: 'digital', search: item.label });
};

const categoryArtwork: Record<string, string> = {
  consoles: '/images/catalog/console.svg',
  accounts: '/images/home/categories/steam-badge.webp',
  digital: '/images/home/categories/playstation-plus.webp',
  games: '/images/home/categories/game-covers.webp',
  computers: '/images/home/categories/rgb-gaming-pc.webp',
  monitors: '/images/home/categories/curved-gaming-monitor.webp',
  peripherals: '/images/home/categories/gaming-headset.webp',
};

const homeCategoryOrder = commerceEnabled
  ? ['consoles', 'digital', 'games', 'computers', 'monitors', 'peripherals']
  : ['accounts', 'digital', 'games', 'computers', 'monitors', 'peripherals'];
const homepageCategories = homeCategoryOrder.flatMap((id) => {
  const category = storeCategories.find((item) => item.id === id);
  return category ? [category] : [];
});
</script>
<template>
  <div class="storefront dz-store">
    <SiteHeader />
    <main class="dz-home-main">
      <section class="dz-hero dz-showcase-hero" aria-labelledby="dz-showcase-title">
        <div class="dz-hero-copy">
          <span class="dz-showcase-eyebrow">
            <StoreIcon name="gamepad" :size="18" />
            {{ t('THE DROPZONE GAMING UNIVERSE') }}
            <span class="dz-showcase-eyebrow-dot" aria-hidden="true" />
          </span>
          <h1 id="dz-showcase-title">
            <span>{{ t('Gear up.') }}</span
            ><br >
            <em>{{ t('Game on.') }}</em>
          </h1>
          <p>
            {{
              t(
                'Games, gear, consoles and digital essentials. Everything you need to build your perfect gaming world, all in one place.',
              )
            }}
          </p>
          <div class="dz-hero-actions dz-showcase-actions">
            <Button size="lg" to="/shop">
              {{ t('Explore the store') }}
              <StoreIcon name="arrow" :size="20" />
            </Button>
            <Button size="lg" variant="outline" to="/setup-builder">
              <StoreIcon name="cpu" :size="19" />
              {{ t('Build your setup') }}
            </Button>
          </div>
          <div class="dz-showcase-browse">
            <span>{{ t('Explore your next upgrade') }}</span>
            <div class="dz-showcase-chips">
              <NuxtLink
                v-for="category in (commerceEnabled ? homepageCategories : storeCategories.slice(0, 6))"
                :key="category.id"
                :to="shopLink({ category: category.id })"
              >
                <StoreIcon :name="category.icon" :size="16" />
                {{ t(category.label) }}
              </NuxtLink>
            </div>
          </div>
        </div>
        <div class="dz-hero-art dz-showcase-art" aria-hidden="true">
          <div class="dz-showcase-glow" />
          <div class="dz-showcase-orbit dz-showcase-orbit-one" />
          <div class="dz-showcase-orbit dz-showcase-orbit-two" />
          <div class="dz-showcase-spark dz-showcase-spark-one" />
          <div class="dz-showcase-spark dz-showcase-spark-two" />
          <div class="dz-showcase-spark dz-showcase-spark-three" />
          <div class="dz-showcase-island">
            <div class="dz-showcase-island-top" />
            <div class="dz-showcase-island-edge" />
            <div class="dz-showcase-island-core" />
            <div class="dz-showcase-island-light" />
          </div>
          <img
            class="dz-showcase-product dz-showcase-pc"
            src="/images/catalog/pc.svg"
            alt=""
            width="480"
            height="360"
            fetchpriority="high"
            decoding="async"
          >
          <img
            class="dz-showcase-product dz-showcase-monitor"
            src="/images/catalog/monitor.svg"
            alt=""
            width="480"
            height="360"
            loading="eager"
            decoding="async"
          >
          <img
            class="dz-showcase-product dz-showcase-keyboard"
            src="/images/catalog/keyboard.svg"
            alt=""
            width="480"
            height="360"
            loading="lazy"
            decoding="async"
          >
          <img
            class="dz-showcase-product dz-showcase-controller"
            src="/images/catalog/controller.svg"
            alt=""
            width="480"
            height="360"
            loading="lazy"
            decoding="async"
          >
          <img
            class="dz-showcase-product dz-showcase-headset"
            src="/images/catalog/headset.svg"
            alt=""
            width="480"
            height="360"
            loading="lazy"
            decoding="async"
          >

        </div>
      </section>
      <!-- Outside hero: does not affect the original hero width or height. -->
      <aside class="dz-home-sidecar" :aria-label="t('Quick shortcuts')">
        <NuxtLink
          v-for="item in heroShortcuts"
          :key="item.id"
          :to="heroShortcutHref(item)"
          class="dz-home-sidecar-item"
          :class="'dz-home-sidecar-' + item.id"
        >
          <span class="dz-home-sidecar-logo" aria-hidden="true">
            <span v-if="item.id !== 'faceit'" class="dz-home-sidecar-letter">{{
              item.id === 'psplus' ? '+' : 'S'
            }}</span>
            <img :src="item.icon" alt="" width="30" height="30" loading="lazy" >
          </span>
          <span class="dz-home-sidecar-copy">
            <strong>{{ t(item.label) }}</strong>
            <small>{{ t(item.caption) }}</small>
          </span>
        </NuxtLink>
      </aside>
      <StoreLayout>
        <div class="dz-service-strip">
          <div>
            <StoreIcon name="gamepad" /><span
              ><strong>{{ t('Every way to play') }}</strong
              ><small>{{ t('PC, console & digital') }}</small></span
            >
          </div>
          <div>
            <StoreIcon name="headphones" /><span
              ><strong>{{ t('Complete your setup') }}</strong
              ><small>{{ t('Gear, furniture & more') }}</small></span
            >
          </div>
          <div>
            <StoreIcon name="help" /><span
              ><strong>{{ t('Find your fit') }}</strong
              ><small
                ><NuxtLink to="/support">{{ t('Explore the help centre') }}</NuxtLink></small
              ></span
            >
          </div>
        </div>
        <section class="dz-section dz-home-categories-section">
          <div class="dz-section-heading dz-home-categories-heading">
            <div>
              <span class="section-kicker">{{
                locale === 'fa' ? 'دسته‌بندی‌های محبوب' : 'DISCOVER BY CATEGORY'
              }}</span>
              <h2>{{ locale === 'fa' ? 'دسته‌بندی محصولات' : 'Shop by category' }}</h2>
            </div>
            <NuxtLink class="dz-home-category-all" :to="shopLink()">
              {{ locale === 'fa' ? 'مشاهده همه' : 'View all' }}
              <StoreIcon name="arrow" :size="17" />
            </NuxtLink>
          </div>
          <div class="dz-category-tiles dz-home-category-tiles">
            <NuxtLink
              v-for="category in homepageCategories"
              :key="category.id"
              :to="shopLink({ category: category.id })"
              class="dz-home-category-card"
            >
              <span class="dz-home-category-art" aria-hidden="true">
                <span class="dz-home-category-glow" />
                <img
                  :src="categoryArtwork[category.id] ?? '/images/catalog/setup.svg'"
                  alt=""
                  width="640"
                  height="360"
                  loading="lazy"
                  decoding="async"
                >
              </span>
              <span class="dz-home-category-meta">
                <strong>{{ t(category.label) }}</strong>
                <StoreIcon name="arrow" :size="17" />
              </span>
            </NuxtLink>
          </div>
        </section>
        <HomeProductSpotlight
          :demo-products="featured"
          :commerce-enabled="commerceEnabled"
          :data="homeProducts"
          :error="!!homeProductsError"
          :status="homeProductsStatus"
          @refresh="refreshHomeProducts()"
        />
        <CommerceHotDeals v-if="commerceEnabled" />
        <HomeHotDeals v-else :products="products" />
        <CommerceHome
          v-if="commerceEnabled"
          :data="homeProducts"
          :error="!!homeProductsError"
          :status="homeProductsStatus"
          @refresh="refreshHomeProducts()"
        />
        <section v-if="!commerceEnabled" class="dz-section">
          <div class="dz-section-heading">
            <div>
              <span class="section-kicker">{{ t('THE EDIT') }}</span>
              <h2>{{ t('Upgrade your everyday.') }}</h2>
            </div>
            <Button variant="ghost" :to="shopLink({ collection: 'featured' })"
              >{{ t('All featured') }} <StoreIcon name="arrow" :size="18"
            /></Button>
          </div>
          <div class="dz-product-grid home-products">
            <ProductCard v-for="product in featured" :key="product.id" :product="product" />
          </div>
        </section>
        <section class="dz-digital-banner">
          <div>
            <span class="section-kicker">{{ t('LESS WAITING. MORE PLAYING.') }}</span>
            <h2>{{ t('Your next adventure,') }}<br >{{ t('one top-up away.') }}</h2>
            <p>{{ t('Wallet credit, game subscriptions and digital editions.') }}</p>
            <Button variant="secondary" to="/shop?category=digital"
              >{{ t('Explore digital essentials') }} <StoreIcon name="arrow"
            /></Button>
          </div>
          <img
            src="/images/catalog/wallet.svg"
            :alt="t('Illustrative digital wallet card')"
            width="480"
            height="360"
            loading="lazy"
          >
        </section>
        <section v-if="!commerceEnabled" class="dz-section">
          <div class="dz-section-heading">
            <div>
              <span class="section-kicker">{{ t('DISCOVER MORE') }}</span>
              <h2>
                {{ t('Selected products') }}
              </h2>
            </div>
            <Button variant="ghost" :to="shopLink({ collection: 'popular' })"
              >{{ t('View selection') }} <StoreIcon name="arrow" :size="18"
            /></Button>
          </div>
          <div class="dz-product-grid home-products">
            <ProductCard v-for="product in popular" :key="product.id" :product="product" />
          </div>
        </section>
      </StoreLayout>
    </main>
    <SiteFooter />
  </div>
</template>

<!-- Intentionally unscoped: existing selectors and RTL styling remain unchanged. -->
<style src="../assets/css/hot-deals.css"></style>
<style src="../assets/css/home-product-spotlight.css"></style>
