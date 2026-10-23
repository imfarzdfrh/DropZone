<script setup lang="ts">
import { products } from '~/data/catalog';
import { storeCategories } from '~/data/categories';
const { t } = useLocale();
// Keep existing homepage showcases when the real catalog is connected.
// Demo tiles link to an explicitly labeled preview, never a live checkout.
const demoShop = (query: Record<string, string> = {}) => ({
  path: '/shop',
  query: { ...(commerceEnabled ? { catalog: 'demo' } : {}), ...query },
});
const commerceEnabled = String(useRuntimeConfig().public.commerceCatalogEnabled) === 'true';
const featured = products.filter((product) => product.featured);
const popular = products.filter((product) => product.demoPopular);
useSeoMeta({
  title: () => t('Dropzone — Your game. Your setup.'),
  description: () =>
    t('Explore gaming gear, digital essentials, games, PCs and more in the Dropzone demo store.'),
});
</script>
<template>
  <div class="storefront dz-store">
    <SiteHeader />
    <main>
      <StoreLayout>
        <section class="dz-hero">
          <div class="dz-hero-copy">
            <span class="section-kicker"
              ><span class="accent-dash" /> {{ t('THE NEXT LEVEL STARTS HERE') }}</span
            >
            <h1>
              {{ t('Your game.') }}<br />{{ t('Your rules.') }}<br /><em>{{ t('Your setup.') }}</em>
            </h1>
            <p>
              {{ t('From your first login to your final upgrade.') }}<br />{{
                t('Find the games, gear and essentials that make it yours.')
              }}
            </p>
            <div class="dz-hero-actions">
              <Button size="lg" to="/shop"
                >{{ t('Explore the store') }} <StoreIcon name="arrow" /></Button
              ><Button variant="ghost"  :to="demoShop({ category: 'digital' })"
                >{{ t('Go digital') }} <StoreIcon name="right" :size="18"
              /></Button>
            </div>
            <div class="dz-hero-foot">
              <span>{{ t('01 / THE SETUP COLLECTION') }}</span
              ><span>{{ t('PLAY YOUR WAY') }}</span>
            </div>
          </div>
          <div class="dz-hero-art">
            <img
              src="/images/catalog/setup.svg"
              :alt="
                t(
                  'Illustration of a gaming monitor, desktop, keyboard and headset in a warm amber setup',
                )
              "
              width="700"
              height="620"
              fetchpriority="high"
            />
            <div class="dz-art-label">
              <span>{{ t('BUILD YOUR BATTLESTATION') }}</span
              ><strong>{{ t('Made for your') }}<br />{{ t('next great game.') }}</strong>
            </div>
            <div class="dz-hero-hud" aria-hidden="true">
              <span class="dz-hero-hud-dot" />
              <span>{{ t('DROPZONE // SYSTEM ONLINE') }}</span>
              <span class="dz-hero-hud-bar" />
            </div>
          </div>
        </section>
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
        <section class="dz-section">
          <div class="dz-section-heading">
            <div>
              <span class="section-kicker">{{ t('PICK YOUR NEXT UPGRADE') }}</span>
              <h2>{{ t('One store. Every side of gaming.') }}</h2>
            </div>
          </div>
          <div class="dz-category-tiles">
            <NuxtLink
              v-for="category in storeCategories"
              :key="category.id"
               :to="demoShop({ category: category.id })"
              ><StoreIcon :name="category.icon" :size="28" /><strong>{{ t(category.label) }}</strong
              ><StoreIcon name="arrow" :size="18"
            /></NuxtLink>
          </div>
        </section>
        <CommerceHotDeals v-if="commerceEnabled" />
        <HomeHotDeals v-else :products="products" />
        <CommerceHome v-if="commerceEnabled" />
        <section class="dz-section">
          <div class="dz-section-heading">
            <div>
              <span class="section-kicker">{{ t('THE EDIT') }}</span>
              <h2>{{ t('Upgrade your everyday.') }}</h2>
            </div>
            <Button variant="ghost"  :to="demoShop({ collection: 'featured' })"
              >{{ t('All featured') }} <StoreIcon name="arrow" :size="18"
            /></Button>
          </div>
          <p class="dz-demo-note">
            {{
              t(
                'Explore our sample catalog. Products, illustrations and prices are for demonstration.',
              )
            }}
          </p>
          <div class="dz-product-grid home-products">
            <ProductCard v-for="product in featured" :key="product.id" :product="product" />
          </div>
        </section>
        <section class="dz-digital-banner">
          <div>
            <span class="section-kicker">{{ t('LESS WAITING. MORE PLAYING.') }}</span>
            <h2>{{ t('Your next adventure,') }}<br />{{ t('one top-up away.') }}</h2>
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
          />
        </section>
        <section class="dz-section">
          <div class="dz-section-heading">
            <div>
              <span class="section-kicker">{{ t('DISCOVER MORE') }}</span>
              <h2>
                {{ t('Bestsellers') }} <span class="dz-demo-badge">{{ t('Demo selection') }}</span>
              </h2>
            </div>
            <Button variant="ghost"  :to="demoShop({ collection: 'popular' })"
              >{{ t('View selection') }} <StoreIcon name="arrow" :size="18"
            /></Button>
          </div>
          <p class="dz-demo-note">
            {{
              t(
                'A curated preview of this section. No sales ranking or customer ratings are claimed.',
              )
            }}
          </p>
          <div class="dz-product-grid home-products">
            <ProductCard v-for="product in popular" :key="product.id" :product="product" />
          </div>
        </section>
      </StoreLayout>
    </main>
    <SiteFooter />
  </div>
</template>
