import { defineEventHandler, setHeader } from 'h3'
import { requireAdmin } from '../../../../utils/admin-guard'
import { dbError } from '../../../../utils/admin-validation'
import { useCommerceDb } from '../../../../utils/commerce-db'
import { livePaymentCapabilities } from '../../../../utils/payment-provider-contract'

function configuredOrigin(value: string | undefined, mustBeHttps: boolean): boolean {
  if (!value) return false
  try {
    const url = new URL(value)
    return url.origin === value.replace(/\/$/, '') &&
      (mustBeHttps ? url.protocol === 'https:' : ['http:', 'https:'].includes(url.protocol))
  } catch {
    return false
  }
}

/**
 * Authenticated operational checklist, not a public health endpoint.
 * The checkout, payment and fulfillment checks intentionally fail closed until
 * those capabilities exist and are separately verified end-to-end.
 */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'private, no-store')
  try {
    const sql = useCommerceDb()
    const [counts] = await sql`
      SELECT
        (SELECT COUNT(*)::integer FROM commerce_categories WHERE is_active = true) AS categories,
        (SELECT COUNT(*)::integer FROM commerce_products p
          JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true
          WHERE p.status = 'active') AS published_products,
        (SELECT COUNT(DISTINCT p.id)::integer FROM commerce_products p
          JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true
          JOIN commerce_product_variants v ON v.product_id = p.id
          WHERE p.status = 'active' AND v.is_active = true
            AND v.stock_on_hand > v.stock_reserved) AS in_stock_products,
        (SELECT COUNT(DISTINCT p.id)::integer FROM commerce_products p
          JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true
          JOIN commerce_product_variants v ON v.product_id = p.id
          WHERE p.status = 'active' AND v.is_active = true
            AND v.stock_on_hand > v.stock_reserved
            AND COALESCE(v.sale_price_toman, v.price_toman) > 0
        ) AS priced_in_stock_products,
        (SELECT COUNT(DISTINCT p.id)::integer FROM commerce_products p
          JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true
          JOIN commerce_product_variants v ON v.product_id = p.id
          WHERE p.status = 'active' AND v.is_active = true
            AND v.stock_on_hand > v.stock_reserved
            AND COALESCE(v.sale_price_toman, v.price_toman) = 0
        ) AS unpriced_in_stock_products,
        (SELECT COUNT(DISTINCT p.id)::integer FROM commerce_products p
          JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true
          JOIN commerce_product_variants v ON v.product_id = p.id
          WHERE p.status = 'active' AND v.is_active = true
            AND v.stock_on_hand > v.stock_reserved
            AND COALESCE(v.sale_price_toman, v.price_toman) > 0
            AND NULLIF(TRIM(COALESCE(p.image_url, '')), '') IS NOT NULL
        ) AS catalog_candidates,
        (SELECT COUNT(*)::integer FROM commerce_products p
          JOIN commerce_categories c ON c.id = p.category_id AND c.is_active = true
          WHERE p.status = 'active' AND NULLIF(TRIM(COALESCE(p.image_url, '')), '') IS NULL
        ) AS products_without_cover
    `
    // A stocked item with a zero/placeholder price or no real cover is not launch-ready.
    // This is an operational candidate count, NOT approval of price, images or delivery.
    const catalogCandidateReady = Number(counts?.catalog_candidates || 0) > 0
    const publicOriginReady = configuredOrigin(process.env.NUXT_PUBLIC_SITE_URL, true)
    const adminOriginReady = configuredOrigin(process.env.DROPZONE_ADMIN_ORIGIN, process.env.NODE_ENV === 'production')
    const catalogEnabled = Boolean(process.env.DATABASE_URL) &&
      process.env.NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED === 'true'
    const checks = [
      { key: 'database', label: 'اتصال دیتابیس', ready: true },
      { key: 'catalog', label: 'کاتالوگ واقعی و فعال', ready: catalogEnabled && catalogCandidateReady },
      { key: 'public_origin', label: 'آدرس عمومی HTTPS', ready: publicOriginReady },
      { key: 'admin_origin', label: 'Origin امن پنل مدیریت', ready: adminOriginReady },
      { key: 'media_storage', label: 'فضای دائمی تصاویر محصول', ready: Boolean(process.env.DROPZONE_UPLOAD_DIR) },
      { key: 'support', label: 'ایمیل واقعی پشتیبانی', ready: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.NUXT_PUBLIC_SUPPORT_EMAIL || '') },
      { key: 'customer_auth', label: 'حساب واقعی مشتری', ready: false },
      { key: 'order_placement', label: 'ثبت اتمیک سفارش و کنترل موجودی', ready: false },
      { key: 'verified_payment', label: 'درگاه و تأیید سمت سرور پرداخت', ready: false },
      { key: 'fulfillment', label: 'مدیریت ارسال و تحویل سفارش', ready: false },
    ]
    return {
      data: {
        launch_ready: checks.every((check) => check.ready),
        live_payment_capabilities: livePaymentCapabilities,
        checks,
        catalog: {
          active_categories: Number(counts?.categories || 0),
          published_products: Number(counts?.published_products || 0),
          in_stock_products: Number(counts?.in_stock_products || 0),
          priced_in_stock_products: Number(counts?.priced_in_stock_products || 0),
          unpriced_in_stock_products: Number(counts?.unpriced_in_stock_products || 0),
          catalog_candidates: Number(counts?.catalog_candidates || 0),
          products_without_cover: Number(counts?.products_without_cover || 0),
        },
        note: 'این چک‌لیست جایگزین تست پرداخت، امنیت، بکاپ و تأیید مالک نیست.',
      },
    }
  } catch (error) {
    dbError(error)
  }
})
