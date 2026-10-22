# DROPZONE — فاز دوم: پنل مدیریت واقعی (Commerce Admin)

این بسته ادامهٔ **Commerce Foundation v1** است و فقط فایل‌های جدید اضافه می‌کند. از ریشهٔ پروژهٔ Nuxt 4 استفاده کنید؛ همهٔ مسیرها مانند `app/pages` و `server/api` نسبت به همان ریشه‌اند.

## قابلیت‌های پیاده‌سازی‌شده

- صفحه ورود واقعی مدیر `/admin/login` با رمز هش‌شده توسط scrypt، نشست تصادفی ۸ساعته در کوکی `httpOnly` و قابلیت خروج
- APIهای محافظت‌شده در سمت سرور؛ کنترل Origin برای تمام عملیات تغییر‌دهنده، جلوگیری پایه‌ای از brute-force با ثبت تلاش‌های ناموفق در دیتابیس
- `/admin` داشبورد آمار واقعی دیتابیس
- `/admin/products` لیست، جستجو و فیلتر وضعیت محصولات
- `/admin/products/new` ایجاد محصول **به همراه اولین SKU** به صورت تراکنش دیتابیس
- `/admin/products/:id` ویرایش نام، مشخصات، تصویر، وضعیت انتشار، مدل‌ها، SKU، قیمت، تخفیف و موجودی
- `/admin/catalog` ایجاد و مشاهدهٔ برند و دسته‌بندی
- قیمت با مقدار صحیح `BIGINT` بر حسب **تومان**، ارسال در API به شکل رشته برای جلوگیری از از دست دادن دقت

این مرحله **هنوز فروشگاه آمادهٔ ثبت سفارش نیست**. پرداخت واقعی، موجودی رزروشده در checkout، سامانه ارسال و پنل سفارش‌ها باید در مراحل بعدی پیاده شوند. صفحات عمومی فروشگاه فعلی نیز تا اتصال جداگانه به API کاتالوگ ممکن است همچنان محصولات آزمایشی نمایش دهند.

## ترتیب نصب

اگر فاز اول هنوز نصب نشده:

1. ZIP فاز اول یا بستهٔ تجمیعی ۱+۲ را در ریشهٔ پروژه استخراج کنید.
2. `npm install postgres`
3. `docker compose -f compose.commerce.local.yml up -d`
4. Migration شماره ۰۰۱ را اجرا کنید، سپس migration شماره ۰۰۲ را اجرا کنید.

اگر فاز اول را نصب کرده‌اید، فقط فایل‌های مرحلهٔ دوم را در ریشه استخراج کنید و migration شماره ۰۰۲ را اجرا کنید.

```bash
git switch -c feat/commerce-admin
# پس از استخراج فایل‌های ZIP در ریشهٔ ریپو

docker compose -f compose.commerce.local.yml up -d

docker compose -f compose.commerce.local.yml exec -T commerce-db \
  psql -U dropzone_dev -d dropzone_dev \
  < server/db/migrations/002_commerce_admin.sql
```

اگر هنوز migration مرحله قبل را اجرا نکرده‌اید، **قبل از دستور فوق** این را یک بار اجرا کنید:

```bash
docker compose -f compose.commerce.local.yml exec -T commerce-db \
  psql -U dropzone_dev -d dropzone_dev \
  < server/db/migrations/001_commerce_foundation.sql
```

**متغیرهای محیطی** که به `.env` موجود Nuxt در ریشهٔ پروژه اضافه می‌شوند (اسکریپت خط فرمان هم با `node --env-file=.env` آن‌ها را می‌خواند):

```dotenv
DATABASE_URL=postgres://dropzone_dev:dropzone_dev_local_only@127.0.0.1:5434/dropzone_dev
DROPZONE_ADMIN_ORIGIN=http://localhost:3000
```

اگر سایت را روی `http://localhost:3002` می‌بینید، به‌جای ۳۰۰۰، همان ۳۰۰۲ را تنظیم کنید؛ Origin باید دقیقاً **همانی باشد که در آدرس‌بار مرورگر باز می‌کنید**. اگر Nuxt در کانتینر Docker است، `DATABASE_URL` باید از hostname شبکهٔ Compose (مثلاً `commerce-db:5432`) استفاده کند، نه `127.0.0.1:5434`.

## ایجاد اولین مدیر، بدون رمز پیش‌فرض

**تنها از ترمینال محلی در یک محیط امن** استفاده کنید؛ رمز را به دستور CLI، کامیت گیت یا فایل `.env` اضافه نکنید. این اسکریپت تنها یک حساب جدید می‌سازد و رمز حساب موجود را تغییر نمی‌دهد.

```bash
export DROPZONE_ADMIN_EMAIL="you@example.com"
read -rsp 'Admin password (12+ chars): ' DROPZONE_ADMIN_PASSWORD; echo
export DROPZONE_ADMIN_PASSWORD
node --env-file=.env scripts/commerce-admin-create.mjs
unset DROPZONE_ADMIN_PASSWORD DROPZONE_ADMIN_EMAIL
```

سپس:

```bash
npm run dev
# ترمینال دوم
node scripts/commerce-smoke.mjs
node scripts/admin-smoke.mjs
npm run typecheck
```

آدرس ورود: `http://localhost:3000/admin/login` (یا پورتی که واقعاً Nuxt روی آن اجراست).

بعد از موفقیت تست‌ها و مرور ظاهر:

```bash
git status --short
git add app/assets/css/dropzone-admin.css app/components/admin app/middleware/commerce-admin.ts \
  app/pages/admin server/api/v1/admin server/utils/admin-guard.ts \
  server/utils/admin-validation.ts server/db/migrations/002_commerce_admin.sql \
  scripts/commerce-admin-create.mjs scripts/admin-smoke.mjs docs/DROPZONE_ADMIN_STAGE2.fa.md
git commit -m "feat(admin): add secure commerce control center and catalog management"
```

**قبل از اجرای دستورات Node مطمئن شوید نسخهٔ Node حداقل ۲۰.۶ است** (برای پشتیبانی از `--env-file`)، و بعد از اجرای موفق تست‌ها و بررسی ظاهری اقدام به مرج کنید. **تا اجرای موفق تست‌ها، به `main` مرج نکنید.** اتصال مستقیم GitHub در ساخت این بسته در دسترس نبود؛ هیچ commit یا PR خودکاری انجام نشده است.

## APIهای اضافه‌شده

| Method | Path | Access |
|---|---|---|
| POST | `/api/v1/admin/auth/login` | Public + same Origin |
| GET | `/api/v1/admin/auth/session` | Admin session |
| POST | `/api/v1/admin/auth/logout` | Same Origin |
| GET | `/api/v1/admin/overview` | Admin |
| GET | `/api/v1/admin/products` | Admin |
| POST | `/api/v1/admin/products` | Admin |
| GET | `/api/v1/admin/products/:id` | Admin |
| PUT | `/api/v1/admin/products/:id` | Admin |
| POST | `/api/v1/admin/products/:id/variants` | Admin |
| PUT | `/api/v1/admin/variants/:id` | Admin |
| POST | `/api/v1/admin/brands` | Admin |
| POST | `/api/v1/admin/categories` | Admin |

## نکات امنیت و آماده‌سازی پروداکشن

- حساب‌های `localStorage` نمونهٔ سایت **هیچ دسترسی مدیریتی ندارند**. فقط جدول `commerce_admins` و نشست سمت سرور اعتبار دارند.
- برای محیط واقعی، `DROPZONE_ADMIN_ORIGIN` باید URL HTTPS اصلی باشد و کوکی Secure فعال می‌شود.
- از Credentialهای دیتابیس محلی در production استفاده نکنید؛ TLS، backup دوره‌ای و secret management لازم است.
- محدودکنندهٔ تلاش‌های ورود مبتنی بر دیتابیس یک حفاظت اولیه است؛ در محیط واقعی WAF / rate-limit پروکسی، محدودیت‌های لایه شبکه و نظارت تکمیلی لازم است.
- جدول `commerce_admin_login_attempts` باید با job دوره‌ای (مثلاً حذف ردیف‌های قدیمی‌تر از ۳۰ روز) پاک‌سازی شود.
- تغییر قیمت، SKU و موجودی در سمت سرور اعتبارسنجی شده است، اما هنوز آزمون یکپارچه با دیتابیس و مرورگر روی محیط کاربر انجام نشده است.
- در استقرار پروداکشن URL تصویرها و نوع فایل آپلود باید با storage/CDN امن و policy کنترل شود؛ فیلد فعلی فقط URL ذخیره می‌کند.
- در Nuxt 4، حفاظت اصلی روی API اعمال می‌شود؛ middleware مرورگر صرفاً هدایت کاربر به صفحه ورود است.
- پیش از فعال کردن checkout، تکمیل مدل سفارش، محاسبات سرور، رزرو تراکنشی موجودی، تطبیق استعلام پرداخت با سفارش و مسیرهای لغو/مرجوعی لازم است.
