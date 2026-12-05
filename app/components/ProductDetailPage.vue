<script setup lang="ts">
import type { Product } from '~/types/product';
import type { ProductLanguage } from '~/utils/productRoutes';
import { productHref } from '~/utils/productRoutes';
import { productDisplayName, productDescription, productSpecifications } from '~/data/productContent';
import { products } from '~/data/catalog';
import { storeCategories } from '~/data/categories';
import { faTranslations } from '~/i18n/fa';

const props = defineProps<{ product: Product; language: ProductLanguage }>();
const fa = computed(() => props.language === 'fa');
const txt = (en: string, persian: string) => fa.value ? persian : en;
const name = computed(() => productDisplayName(props.product, props.language));
const description = computed(() => productDescription(props.product, props.language));
const specs = computed(() => productSpecifications(props.product, props.language));
const category = computed(() => storeCategories.find((c) => c.id === props.product.category));
const categoryName = computed(() => {
  const label = category.value?.label || 'Gaming';
  return fa.value ? faTranslations[label] || label : label;
});
// Demo product links must remain within the sample catalog even if PostgreSQL is active.
const demoShop = (query: Record<string, string> = {}) => ({
  path: '/shop', query: { catalog: 'demo', ...query },
});
const related = computed(() => [...products.filter((p) => p.id !== props.product.id && p.category === props.product.category), ...products.filter((p) => p.id !== props.product.id && p.category !== props.product.category)].slice(0, 4));
const cart = useCart();
const { favorites, toggleFavorite } = useWishlist();

const config = useRuntimeConfig();
const base = computed(() => {
  try {
    const origin = new URL(String(config.public.siteUrl || ''));
    return ['http:', 'https:'].includes(origin.protocol) ? origin.origin : '';
  } catch { return ''; }
});
const canonical = computed(() => base.value ? base.value + productHref(props.product, props.language) : '');
useSeoMeta({
  title: () => name.value + ' | ' + txt('Dropzone', 'دراپ‌زون'),
  description,
  ogTitle: () => name.value + ' | Dropzone',
  ogDescription: description,
  ogImage: () => base.value ? base.value + props.product.image : undefined,
  twitterCard: 'summary_large_image',
  robots: 'noindex,follow',
});
useHead(() => {
  const links = base.value ? [
    { rel: 'canonical' as const, href: canonical.value },
    { rel: 'alternate' as const, hreflang: 'fa', href: base.value + productHref(props.product, 'fa') },
    { rel: 'alternate' as const, hreflang: 'en', href: base.value + productHref(props.product, 'en') },
    { rel: 'alternate' as const, hreflang: 'x-default', href: base.value + productHref(props.product, 'en') },
  ] : [];
  const schema = base.value ? [
    { '@context': 'https://schema.org', '@type': 'Product', name: name.value,
      description: description.value, image: [base.value + props.product.image], url: canonical.value },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: txt('Home','خانه'), item: base.value + '/' },
      { '@type': 'ListItem', position: 2, name: txt('Shop','فروشگاه'), item: base.value + '/shop' },
      { '@type': 'ListItem', position: 3, name: name.value, item: canonical.value },
    ] },
  ] : [];
  return {
    htmlAttrs: { lang: props.language, dir: fa.value ? 'rtl' : 'ltr' },
    link: links,
    script: schema.map((item) => ({ type: 'application/ld+json', innerHTML: JSON.stringify(item).replace(/</g, '\\u003c') })),
  };
});
</script>

<template>
  <div class="storefront dz-store dz-product-page" :lang="language" :dir="fa ? 'rtl' : 'ltr'">
    <SiteHeader />
    <main class="dz-pdp-container">
      <nav class="dz-pdp-breadcrumb" :aria-label="txt('Breadcrumb','مسیر صفحه')">
        <NuxtLink to="/">{{ txt('Home','خانه') }}</NuxtLink> /
        <NuxtLink  :to="demoShop()">{{ txt('Shop','فروشگاه') }}</NuxtLink> /
        <NuxtLink :to="demoShop({ category: product.category })">{{ categoryName }}</NuxtLink> /
        <span aria-current="page">{{ name }}</span>
      </nav>
      <div class="dz-pdp-hero">
        <section class="dz-pdp-image" :aria-label="txt('Product image','تصویر محصول')">
          <span class="dz-pdp-label">{{ txt('PRODUCT IMAGE','تصویر محصول') }}</span>
          <img :src="product.image" :alt="txt('Image of ','تصویر ') + name" width="720" height="540" fetchpriority="high">

        </section>
        <section class="dz-pdp-overview">
          <span class="dz-pdp-kicker">{{ categoryName }} / {{ product.platform }}</span>
          <h1>{{ name }}</h1>
          <p class="dz-pdp-lead">{{ fa ? description : product.summary }}</p>
          <div class="dz-pdp-tags">
            <span><StoreIcon name="package" :size="17" />{{ product.kind === 'physical' ? txt('Physical','فیزیکی') : txt('Digital','دیجیتال') }}</span>

          </div>
          <div class="dz-pdp-order">
            <div class="dz-pdp-price">
              <div><small>{{ txt('Indicative price (USD)','قیمت تقریبی (دلار)') }}</small><strong dir="ltr">USD {{ product.price.toFixed(2) }}</strong></div>
              <span>{{ txt('NOT FOR SALE','فروش غیرفعال') }}</span>
            </div>
            <p>{{ txt('Ordering is currently unavailable for this item.', 'این محصول فعلاً قابل سفارش نیست.') }}</p>
            <div class="dz-pdp-actions">
              <AddToCartMotionButton
                block
                tone="primary"
                size="lg"
                :action="() => cart.addToCart(product.id)"
                :label="txt('Add to cart', 'افزودن به سبد خرید')"
                :success-label="txt('Added to cart', 'به سبد اضافه شد')"
                :error-label="txt('Could not add', 'افزودن ناموفق بود')"
              />
              <Button variant="outline" size="icon" :aria-label="favorites.includes(product.id) ? txt('Remove favorite','حذف از علاقه‌مندی‌ها') : txt('Add favorite','افزودن به علاقه‌مندی‌ها')" :aria-pressed="favorites.includes(product.id)" @click="toggleFavorite(product.id)"><StoreIcon name="heart" :size="20" /></Button>
            </div>
          </div>
          <p class="dz-pdp-notice"><StoreIcon name="shield" :size="19" />{{ txt('Specifications must be confirmed with suppliers before launch.', 'مشخصات قبل از فروش باید توسط تأمین‌کننده تأیید شوند.') }}</p>
        </section>
      </div>

      <div class="dz-pdp-content">
        <section id="specifications" class="dz-pdp-panel">
          <span class="dz-pdp-kicker">{{ txt('PRODUCT DETAILS','معرفی محصول') }}</span>
          <h2>{{ txt('Features & specifications','ویژگی‌ها و مشخصات فنی') }}</h2>
          <p>{{ description }}</p>
          <dl class="dz-pdp-specs"><div v-for="item in specs" :key="item.label"><dt>{{ item.label }}</dt><dd>{{ item.value }}</dd></div></dl>
        </section>
        <section id="reviews" class="dz-pdp-panel">
          <span class="dz-pdp-kicker">{{ txt('COMMUNITY','تجربه خریداران') }}</span>
          <h2>{{ txt('Customer reviews','نظرات کاربران') }}</h2>
          <div class="dz-pdp-no-reviews"><StoreIcon name="help" :size="32" /><h3>{{ txt('No verified reviews yet','هنوز نظر تأییدشده‌ای وجود ندارد') }}</h3>
            <p>{{ txt('Reviews from verified orders and moderation will be enabled when the backend is ready.','ثبت نظر خریدهای واقعی و مدیریت نظرات پس از آماده شدن بک‌اند فعال می‌شود.') }}</p>
          </div>
        </section>
      </div>
      <section class="dz-pdp-related">
        <div class="dz-pdp-related-heading"><div><span class="dz-pdp-kicker">{{ txt('DISCOVER MORE','محصولات بیشتر') }}</span><h2>{{ txt('Related products','محصولات مرتبط') }}</h2></div>
          <NuxtLink :to="demoShop({ category: product.category })">{{ txt('Browse category','مشاهده دسته‌بندی') }} <StoreIcon name="arrow" :size="17" /></NuxtLink>
        </div>
        <div class="dz-product-grid catalog-grid"><ProductCard v-for="item in related" :key="item.id" :product="item" /></div>
      </section>
    </main>
    <SiteFooter />
  </div>
</template>

<style scoped>
.dz-product-page { min-height:100vh; background:var(--color-background); color:var(--color-foreground); }
.dz-pdp-container { max-width:1500px; margin:auto; padding:26px clamp(16px,3vw,45px) 90px; }
.dz-pdp-breadcrumb { display:flex; flex-wrap:wrap; gap:10px; margin-bottom:24px; color:var(--color-muted); font-size:13px; }
.dz-pdp-breadcrumb a:hover,.dz-pdp-related-heading a:hover { color:var(--color-primary-tint-25); }
.dz-pdp-breadcrumb [aria-current] { color:var(--color-foreground); }
.dz-pdp-hero { display:grid; grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr); align-items:start; gap:clamp(20px,3vw,46px); }
.dz-pdp-image { position:relative; min-height:520px; padding:65px 20px 24px; border:1px solid var(--color-info-shade-30); border-radius:18px; background:radial-gradient(ellipse at 50% 40%,var(--color-info-shade-30),var(--color-raised) 55%,var(--color-primary-foreground) 90%); display:flex; flex-direction:column; align-items:center; justify-content:center; }
.dz-pdp-image img { width:min(100%,640px); height:auto; aspect-ratio:4/3; max-height:460px; object-fit:contain; filter:drop-shadow(0 24px 28px color-mix(in srgb, var(--color-background) 73.33%, transparent)); }
.dz-pdp-image small { font-size:12px; color:var(--color-muted); margin-top:auto; text-align:center; }
.dz-pdp-label { position:absolute; inset-inline-start:18px; top:18px; border:1px solid var(--color-info-shade-60); border-radius:6px; padding:8px 10px; font-size:11px; font-weight:750; }
.dz-pdp-overview { padding:10px 0; }
.dz-pdp-kicker { font-size:12px; letter-spacing:.05em; color:var(--color-primary-tint-25); font-weight:800; }
.dz-pdp-overview h1 { font-weight:800; line-height:1.2; font-size:clamp(30px,3.1vw,48px); margin:22px 0 17px; }
.dz-pdp-lead { color:var(--color-muted); font-size:16px; line-height:1.9; }
.dz-pdp-tags { display:flex; flex-wrap:wrap; gap:10px; margin:20px 0; }
.dz-pdp-tags span { display:inline-flex; align-items:center; gap:7px; background:var(--color-raised); border:1px solid var(--color-info-shade-30); padding:9px 11px; border-radius:7px; color:var(--color-foreground); font-size:13px; }
.dz-pdp-order { background:linear-gradient(140deg,var(--color-info-shade-15),var(--color-surface)); border:1px solid var(--color-neutral-20); padding:26px; margin-top:24px; border-radius:14px; }
.dz-pdp-price { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; }
.dz-pdp-price > div { display:flex; flex-direction:column; }
.dz-pdp-price small { color:var(--color-muted); font-size:12px; }
.dz-pdp-price strong { color:var(--color-primary-tint-25); font-size:clamp(27px,2.7vw,39px); font-weight:850; }
.dz-pdp-price > span { border:1px solid var(--color-primary-shade-60); border-radius:7px; color:var(--color-primary-tint-50); padding:7px 9px; font-size:11px; font-weight:750; }
.dz-pdp-order p { line-height:1.8; font-size:13px; margin:16px 0 20px; }
.dz-pdp-actions { display:flex; gap:10px; }
.dz-pdp-actions .ui-button:first-child { flex:1; }
.dz-pdp-actions .dz-cart-motion { flex: 1; min-width: 0; }
.dz-pdp-notice { display:flex; gap:10px; align-items:start; font-size:13px; margin-top:22px; line-height:1.7; }
.dz-pdp-notice svg { flex-shrink:0; color:var(--color-primary-tint-25); }
.dz-pdp-content { display:grid; grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr); align-items:start; gap:22px; margin-top:38px; }
.dz-pdp-panel { background:var(--color-surface); border:1px solid var(--color-info-shade-30); border-radius:15px; padding:clamp(20px,2.6vw,30px); }
.dz-pdp-panel h2,.dz-pdp-related h2 { font-size:clamp(23px,2.2vw,30px); font-weight:750; margin:12px 0 19px; }
.dz-pdp-panel p { line-height:1.85; }
.dz-pdp-specs { margin-top:20px; border:1px solid var(--color-info-shade-30); border-radius:10px; overflow:hidden; }
.dz-pdp-specs > div { display:grid; grid-template-columns:40% 60%; border-bottom:1px solid var(--color-info-shade-30); }
.dz-pdp-specs > div:last-child { border-bottom:none; }
.dz-pdp-specs dt,.dz-pdp-specs dd { padding:13px 15px; margin:0; font-size:14px; overflow-wrap:anywhere; }
.dz-pdp-specs dt { background:var(--color-info-shade-15); color:var(--color-muted); }
.dz-pdp-no-reviews { background:var(--color-info-shade-15); border-radius:12px; padding:30px 20px; text-align:center; }
.dz-pdp-no-reviews svg { margin-inline:auto; color:var(--color-primary-tint-25); }
.dz-pdp-no-reviews h3 { font-size:18px; font-weight:750; margin:16px 0; }
.dz-pdp-no-reviews p { font-size:14px; }
.dz-pdp-related { margin-top:55px; }
.dz-pdp-related-heading { display:flex; align-items:end; justify-content:space-between; margin-bottom:24px; gap:14px; }
.dz-pdp-related-heading a { font-weight:700; color:var(--color-primary-tint-25); }
@media(max-width:980px) { .dz-pdp-hero,.dz-pdp-content { grid-template-columns:minmax(0,1fr); } .dz-pdp-image { min-height:410px; } }
@media(max-width:600px) { .dz-pdp-container { padding:16px 15px 60px; } .dz-pdp-image { min-height:300px; padding:55px 14px 15px; } .dz-pdp-image img { max-height:290px; } .dz-pdp-order { padding:18px; } .dz-pdp-related-heading { flex-direction:column; align-items:start; } }
</style>

<!-- Shared by localized demo product routes; keep selectors unscoped. -->
<style src="../assets/css/product-detail.css"></style>
