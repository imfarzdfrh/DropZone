<script setup lang="ts">
import { products } from '~/data/catalog';
import { resolveCategory, categoryRoute } from '~/data/categories';
import { filterProducts } from '~/utils/catalog';
import { canIndexStorefront, verifiedStorefrontOrigin } from '~/utils/storefrontSeo';
const { t, locale } = useLocale();
const route = useRoute();
const publicConfig = useRuntimeConfig().public;
const storefrontOrigin = verifiedStorefrontOrigin(publicConfig.siteUrl);
// Facet/search/demo pages are not canonical product catalogs.
const faceted = computed(() => Object.keys(route.query).length > 0);
const indexable = computed(() => canIndexStorefront({
  siteUrl: publicConfig.siteUrl,
  seoIndexEnabled: publicConfig.seoIndexEnabled,
  liveCatalog: String(publicConfig.commerceCatalogEnabled) === 'true',
  faceted: faceted.value,
}));
useHead(() => ({
  link: storefrontOrigin && !faceted.value
    ? [{ rel: 'canonical', href: storefrontOrigin + '/shop' }] : [],
}));
// The real catalog switch cannot be bypassed by a public query parameter.
// Sample data remains available only when the local demo mode is explicitly enabled.
const commerceEnabled = computed(() =>
  String(useRuntimeConfig().public.commerceCatalogEnabled) === 'true',
);
const router = useRouter();
const getQuery = (key: string) =>
  typeof route.query[key] === 'string' ? (route.query[key] as string) : '';
const selected = computed(() => resolveCategory(getQuery('category'), getQuery('subcategory')));
const legacyCategory = computed(() =>
  ['Rifles', 'Knives', 'Pistols', 'Gloves'].includes(getQuery('category'))
    ? getQuery('category')
    : '',
);
const title = computed(
  () =>
    t(selected.value.subcategory?.label) ||
    t(selected.value.category?.label) ||
    t(legacyCategory.value) ||
    (getQuery('collection') === 'featured'
      ? t('Featured products')
      : getQuery('collection') === 'popular'
        ? t('Selected products')
        : getQuery('collection') === 'deals'
          ? t('Hot deals')
          : t('The gaming store')),
);
// Merge in-flight filter edits so quick consecutive selections cannot overwrite each other.
let pendingFilters: Record<string, string | undefined> = {};
let filterChange = 0;
function update(key: string, value: string) {
  pendingFilters[key] = value || undefined;
  const change = ++filterChange;
  void router
    .replace({ path: '/shop', query: { ...route.query, ...pendingFilters } })
    .finally(() => {
      if (change === filterChange) pendingFilters = {};
    });
}
const sortBy = computed({
  get: () => getQuery('sort') || 'featured',
  set: (value: string) => update('sort', value),
});
const kind = computed({
  get: () => getQuery('kind'),
  set: (value: string) => update('kind', value),
});
const platform = computed({
  get: () => getQuery('platform'),
  set: (value: string) => update('platform', value),
});
const budget = computed({
  get: () => getQuery('budget'),
  set: (value: string) => update('budget', value),
});
const visibleProducts = computed(() =>
  filterProducts(products, {
    category: selected.value.category?.id || legacyCategory.value,
    subcategory: selected.value.subcategory?.id,
    search: getQuery('search'),
    kind: kind.value,
    platform: platform.value,
    budget: budget.value,
    sort: sortBy.value,
    collection: getQuery('collection'),
    searchIndex: (product) => `${t(product.name)} ${t(product.summary)} ${t(product.platform)}`,
    nameForSort: (product) => t(product.name),
    locale: locale.value,
  }),
);
const hasFilters = computed(
  () => !!(getQuery('search') || kind.value || platform.value || budget.value),
);
function clearFilters() {
  void router.replace({
    path: '/shop',
    query: { category: selected.value.category?.id, subcategory: selected.value.subcategory?.id },
  });
}
useSeoMeta({
  title: () => `${title.value} | Dropzone`,
  description: () => t('Browse games, accounts, digital essentials, gaming gear and complete setups.'),
  robots: () => indexable.value ? 'index,follow' : 'noindex,follow',
  ogUrl: () => storefrontOrigin && !faceted.value ? storefrontOrigin + '/shop' : undefined,
});
</script>
<template>
  <div class="storefront dz-store">
    <SiteHeader />
    <main>
      <StoreLayout>
        <CommerceDealsCatalog v-if="commerceEnabled && getQuery('collection') === 'deals'" />
        <CommerceCatalog v-else-if="commerceEnabled" />
        <template v-else>
        <nav class="dz-breadcrumb" :aria-label="t('Breadcrumb')">
          <NuxtLink to="/">{{ t('Home') }}</NuxtLink><StoreIcon name="next" :size="14" /><NuxtLink to="/shop"
            >{{ t('Shop') }}</NuxtLink
          ><template v-if="selected.category"
            ><StoreIcon name="next" :size="14" /><NuxtLink
              :to="categoryRoute(selected.category.id)"
              >{{ t(selected.category.label) }}</NuxtLink
            ></template
          ><template v-if="selected.subcategory"
            ><StoreIcon name="next" :size="14" /><span aria-current="page">{{ t(selected.subcategory.label) }}</span></template
          >
        </nav>
        <section class="dz-catalog-heading">
          <span class="section-kicker">{{ t('GEAR UP FOR WHAT\'S NEXT') }}</span>
          <h1>{{ title }}</h1>
          <p>
            {{
              t(selected.category?.description) ||
              (getQuery('collection') === 'deals'
                ? t('Explore selected products and prices.')
                : t('Games, gear and digital essentials. All in your corner.'))
            }}
          </p>
          <div v-if="selected.category" class="dz-subcategory-chips flex flex-wrap gap-2 mt-6">
            <NuxtLink
              :to="categoryRoute(selected.category.id)"
              :class="{ active: !selected.subcategory }"
              >{{ t('All') }} {{ t(selected.category.label) }}</NuxtLink
            ><NuxtLink
              v-for="child in selected.category.children"
              :key="child.id"
              :to="categoryRoute(selected.category.id, child.id)"
              :class="{ active: selected.subcategory?.id === child.id }"
              >{{ t(child.label) }}</NuxtLink
            >
          </div>
        </section>
        <div class="dz-catalog-toolbar">
          <span aria-live="polite"
            ><strong>{{ visibleProducts.length }}</strong> {{ t('products') }}<span v-if="getQuery('search')">
              {{ t('for') }} “{{ getQuery('search') }}”</span
            ></span
          ><FormField label="Sort by" input-id="catalog-sort"
            ><Select
              id="catalog-sort"
              v-model="sortBy"
              placeholder=""
              :options="[
                { label: 'Featured', value: 'featured' },
                { label: 'Price: low to high', value: 'price-low' },
                { label: 'Price: high to low', value: 'price-high' },
                { label: 'Name: A–Z', value: 'name' },
              ]"
          /></FormField>
        </div>
        <Card class="dz-filters"
          ><StoreIcon name="filter" /><FormField label="Product type" input-id="filter-kind"
            ><Select
              id="filter-kind"
              v-model="kind"
              placeholder=""
              :options="[
                { label: 'All types', value: '' },
                { label: 'Physical', value: 'physical' },
                { label: 'Digital', value: 'digital' },
              ]" /></FormField
          ><FormField label="Platform" input-id="filter-platform"
            ><Select
              id="filter-platform"
              v-model="platform"
              placeholder=""
              :options="[
                { label: 'All platforms', value: '' },
                ...['PC', 'Console', 'Steam', 'FACEIT', 'Setup', 'CS2', 'VALORANT'].map(
                  (value) => ({ label: value, value }),
                ),
              ]" /></FormField
          ><FormField label="Price range" input-id="filter-budget"
            ><Select
              id="filter-budget"
              v-model="budget"
              placeholder=""
              :options="[
                { label: 'Any price', value: '' },
                { label: 'Under $50', value: '50' },
                { label: 'Under $100', value: '100' },
                { label: 'Under $500', value: '500' },
              ]" /></FormField
          ><Button v-if="hasFilters" variant="ghost" @click="clearFilters"
            >{{ t('Clear filters') }}<StoreIcon name="close" :size="16" /></Button
        ></Card>
        <p class="dz-demo-note">
          {{ t('Items shown here are for browsing and are not available for purchase.') }}
        </p>
        <div v-if="visibleProducts.length" class="dz-product-grid catalog-grid">
          <ProductCard v-for="product in visibleProducts" :key="product.id" :product="product" />
        </div>
        <Card v-else class="dz-empty"
          ><StoreIcon name="search" :size="36" />
          <h2>{{ t('No products found') }}</h2>
          <p>{{ t('Try another search, category or price range.') }}</p>
          <Button variant="outline" @click="clearFilters">{{ t('Reset filters') }}</Button
          ><Button variant="ghost" to="/shop">{{ t('Browse all products') }}</Button></Card
        >
        </template>
      </StoreLayout>
    </main>
    <SiteFooter />
  </div>
</template>
