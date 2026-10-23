# DROPZONE — فاز اول زیرساخت فروشگاه واقعی

این بسته یک **افزونهٔ مستقل برای Nuxt 4** است. هیچ فایل موجود را بازنویسی نمی‌کند؛ آن را در **ریشهٔ پروژه** استخراج کنید. تا زمانی که وضعیت اتصال GitHub بررسی نشده، این بسته روی مخزن remote اعمال نشده است.

## در این مرحله واقعاً چه چیزی ساخته شده؟

- PostgreSQL با ساختار دسته‌بندی، برند، محصول، واریانت و موجودی
- مدل‌های دیتابیسی مشتری، سفارش، اقلام سفارش، پرداخت و مرسوله برای فازهای آینده
- API واقعی عمومی برای لیست و جزئیات محصولات، برندها و دسته‌بندی‌ها
- اتصال دیتابیس فقط در سمت سرور و queryهای پارامتری
- کنترل نمایش محصولات `active`، فیلتر دسته‌بندی و برند و صفحه‌بندی
- health check واقعی دیتابیس و smoke test

**هنوز وجود ندارد:** ثبت‌نام امن، پنل مدیریت، سفارش‌گذاری معتبر، رزرو اتمیک موجودی، درگاه/تأیید پرداخت، ارسال و فاکتور. جداول این موارد *فقط زیرساخت داده* هستند. اتصال سبد خرید دمو به API هم هنوز انجام نشده است.

## راه‌اندازی روی Ubuntu / Linux

از ریشهٔ پروژه Nuxt:

```bash
git switch -c feat/commerce-foundation
# فایل‌های این ZIP را در همین مسیر استخراج کنید.
npm install postgres
docker compose -f compose.commerce.local.yml up -d
docker compose -f compose.commerce.local.yml exec -T commerce-db \
  psql -U dropzone_dev -d dropzone_dev \
  < server/db/migrations/001_commerce_foundation.sql
docker compose -f compose.commerce.local.yml exec -T commerce-db \
  psql -U dropzone_dev -d dropzone_dev \
  < server/db/seeds/001_development_catalog.sql
```

خط زیر را **در فایل `.env` موجود پروژه** قرار دهید:

```dotenv
DATABASE_URL=postgres://dropzone_dev:dropzone_dev_local_only@127.0.0.1:5434/dropzone_dev
```

سپس:

```bash
npm run dev
```

در ترمینال دیگر:

```bash
node scripts/commerce-smoke.mjs
npm run typecheck
git status --short
git add server/api/v1 server/utils/commerce-db.ts server/db \
  compose.commerce.local.yml .env.commerce.example scripts/commerce-smoke.mjs \
  docs/COMMERCE_FOUNDATION.fa.md package.json package-lock.json
git commit -m "feat(commerce): scaffold PostgreSQL catalog and read-only APIs"
```

**نکتهٔ مهم:** اگر Nuxt روی کانتینر Docker اجرا شود، `127.0.0.1` از داخل کانتینر به دیتابیس اشاره نمی‌کند. در آن حالت هر دو سرویس را به یک شبکهٔ Compose مشترک متصل کنید و از hostname سرویس دیتابیس (`commerce-db:5432`) در `DATABASE_URL` کانتینر Nuxt استفاده کنید.

## مسیرهای API

- `GET /api/v1/health/ready`
- `GET /api/v1/categories`
- `GET /api/v1/brands`
- `GET /api/v1/products?q=&category=&brand=&page=1&limit=12`
- `GET /api/v1/products/:slug`

پاسخ قیمت به **تومان و به شکل رشته** است (`price_toman`). برای محاسبات مالی در سمت سرور از اعداد صحیح `bigint` استفاده کنید، نه float. تبدیل تومان/ریال هنگام اتصال به درگاه باید مطابق مستندات همان سرویس انجام شود.

## سیاست ایمنی و انتشار

- فایل `.env` و اطلاعات واقعی مشتریان را کامیت نکنید.
- مقادیر credential موجود در Compose فقط مخصوص توسعهٔ محلی هستند.
- API عمومی هیچ مسیر نوشتن محصول، تغییر موجودی یا تأیید پرداخت ندارد.
- تا زمان پیاده‌سازی authentication و RBAC واقعی، admin و order endpoints را عمومی نکنید.
- قیمت یا موجودیِ برگشتی از مرورگر را مبنای مبلغ سفارش قرار ندهید.
- بعداً سفارش باید در تراکنش دیتابیس و با قفل سطر موجودی ثبت شود؛ callback پرداخت هم باید از سمت سرور استعلام و idempotent شود.
- این migration نسخهٔ اولیه است؛ برای توسعهٔ بعدی migration دوم ایجاد کنید و نسخهٔ قبلی را بعد از اجرا روی دیتابیس واقعی دستکاری نکنید.
- برای محیط production نسخهٔ پایگاه داده، backup، migration runner، SSL و مدیریت secret باید جداگانه تنظیم شوند.

## قدم بعدی پس از تست این بسته

۱. اتصال صفحات فروشگاه، جزئیات محصول و سازندهٔ ستاپ به API کاتالوگ
۲. احراز هویت امن و نقش‌های customer/admin
۳. داشبورد مدیریت محصول، SKU و موجودی
۴. سفارش امن با انقضای رزرو موجودی و پرداخت استعلام‌شده
