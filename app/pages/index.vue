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
        <HomeNeonHero :digital-to="demoShop({ category: 'digital' })" />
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
            <Button variant="ghost" :to="demoShop({ collection: 'featured' })"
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
            <Button variant="ghost" :to="demoShop({ collection: 'popular' })"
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
