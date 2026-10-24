<script setup lang="ts">
import type { Product } from '~/types/product';
import { discountedProducts } from '~/utils/discounts';

const props = defineProps<{ products: Product[]; demoCatalog?: boolean }>();
const { t } = useLocale();
const deals = computed(() => discountedProducts(props.products).slice(0, 4));
const dealsHref = computed(() => props.demoCatalog ? '/shop?catalog=demo&collection=deals' : '/shop?collection=deals');
</script>

<template>
  <section v-if="deals.length" class="dz-hot-deals dz-section" aria-labelledby="dz-hot-deals-title">
    <div class="dz-hot-deals-aura" aria-hidden="true" />
    <header class="dz-hot-deals-header">
      <div class="dz-hot-deals-copy">
        <p class="dz-hot-deals-kicker">
          <span class="dz-hot-deals-pulse" aria-hidden="true" />
          {{ t('HOT DEALS / SAMPLE OFFERS') }}
        </p>
        <h2 id="dz-hot-deals-title"><span aria-hidden="true">🔥</span> {{ t('Hot deals') }}</h2>
        <p>{{ t('Marked-down demo picks across the gaming store.') }}</p>
      </div>
      <Button variant="outline"  :to="dealsHref" class="dz-hot-deals-view-all">
        {{ t('View all deals') }}
        <StoreIcon name="arrow" :size="18" />
      </Button>
    </header>
    <p class="dz-hot-deals-demo-note">
      <StoreIcon name="help" :size="16" />
      {{ t('Demo discounts only — not live offers, and no limited-time claim.') }}
    </p>
    <div class="dz-product-grid home-products dz-hot-deals-grid">
      <ProductCard v-for="product in deals" :key="product.id" :product="product" />
    </div>
    <div class="dz-hot-deals-footer" aria-hidden="true">
      <span>{{ t('DROPZONE // OFFER SHOWCASE') }}</span>
      <span class="dz-hot-deals-footer-bar" />
      <span>01 / {{ String(deals.length).padStart(2, '0') }}</span>
    </div>
  </section>
</template>
