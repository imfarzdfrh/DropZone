# سبد خرید واقعی DropZone — راه‌اندازی و عیب‌یابی

## هدف و رفتار فعلی

سبد خرید محصولات واقعی با PostgreSQL و قیمت‌های تومانی، جدا از سبد نمایشی USD.

- افزودن مدل مشخص (SKU/variant) از صفحه `/products/:slug`
- نمایش اقلام، تغییر تعداد و حذف در `/cart`
- نمایش تعداد زنده در هدر
- دریافت دوباره قیمت و موجودی از دیتابیس در هر درخواست
- کنترل موجودی پیش از افزودن/تغییر تعداد (حداکثر ۲۰ عدد از هر مدل و ۳۰ مدل متفاوت)
- محاسبه قیمت با رشته صحیح و BigInt، بدون محاسبه پول با float
- سبد مهمان با کوکی تصادفی `HttpOnly; SameSite=Strict` و مهلت ۳۰ روز؛ فقط هش توکن در دیتابیس
- پس از ورود/ثبت‌نام، سبد مهمان به سبد حساب کاربر منتقل/ادغام می‌شود؛ سبد مشتریان از هم جداست
- محافظت Origin روی درخواست‌های تغییردهنده
- سبد نمایشی USD با دیتابیس واقعی ترکیب نمی‌شود

**مرز خرید:** صفحه `/checkout` در حالت عادی فقط پیش‌نمایش قیمت و موجودی است. ثبت سفارش آزمایشی فقط با فلگ‌های Sandbox و دیتابیس دورریختنی مستقل فعال می‌شود. درگاه بانکی، دریافت اطلاعات کارت، ارسال واقعی و برداشت وجه فعال نیستند.

## Migrationهای لازم روی Ubuntu

روی دیتابیس محلی موجود اجرا کن؛ **هیچ دستور DROP، RESET یا حذف volume لازم نیست.** Migration شماره ۰۰۵ برای سبد خرید هم لازم است، حتی اگر ورود مشتری فعلاً غیرفعال باشد؛ چون کد سبد باید سبد مهمان را از سبدهای متعلق به حساب مشتری جدا کند.

از ریشه مخزن:

```bash
cd ~/Desktop/dev/DropZone

# اگر قبلاً اجرا نشده، ساختار پایه سبد خرید
sudo docker compose -f compose.commerce.local.yml exec -T commerce-db \
  psql -v ON_ERROR_STOP=1 -U dropzone_dev -d dropzone_dev \
  < server/db/migrations/004_live_carts.sql

# ضروری: افزودن customer_id و جداول نشست/حساب مشتری
sudo docker compose -f compose.commerce.local.yml exec -T commerce-db \
  psql -v ON_ERROR_STOP=1 -U dropzone_dev -d dropzone_dev \
  < server/db/migrations/005_customer_auth.sql
```

هر دو migration برای اجرای مجدد طراحی شده‌اند. Migration شماره ۰۰۵ ستون `customer_id` را به `commerce_cart_sessions` اضافه می‌کند و جداول احراز هویت مشتری را ایجاد می‌کند؛ سبدها و اقلام موجود را پاک نمی‌کند.

اگر احراز هویت و پروفایل واقعی مشتری را فعال کرده‌ای و migrationهای آن‌ها هنوز اجرا نشده‌اند، به‌ترتیب این دو مورد را هم اجرا کن:

```bash
sudo docker compose -f compose.commerce.local.yml exec -T commerce-db \
  psql -v ON_ERROR_STOP=1 -U dropzone_dev -d dropzone_dev \
  < server/db/migrations/006_customer_recovery.sql

sudo docker compose -f compose.commerce.local.yml exec -T commerce-db \
  psql -v ON_ERROR_STOP=1 -U dropzone_dev -d dropzone_dev \
  < server/db/migrations/007_customer_profile.sql
```

**Migration شماره ۰۰۸ را روی `dropzone_dev` اجرا نکن.** آن migration فقط برای دیتابیس‌های Sandbox دورریختنی است.

## بررسی ساختار و داده‌ها

بعد از اجرای ۰۰۵، این کوئری باید ستون `customer_id` را نشان دهد:

```sql
SELECT column_name, is_nullable
FROM information_schema.columns
WHERE table_name = 'commerce_cart_sessions'
  AND column_name = 'customer_id';
```

سپس وضعیت سبدها را بدون نمایش توکن‌ها بررسی کن:

```sql
SELECT count(*) AS cart_sessions FROM commerce_cart_sessions;
SELECT count(*) AS cart_items FROM commerce_cart_items;
SELECT count(*) AS customer_owned_carts
FROM commerce_cart_sessions
WHERE customer_id IS NOT NULL;
```

برای اجرای محلی:

```bash
npm run dev -- --port 3010
```

محصول باید منتشرشده، دسته‌بندی فعال، مدل فعال و موجودی کافی داشته باشد. پس از اجرای migrationها، صفحه محصول را باز کن و افزودن، تغییر تعداد، حذف و بازیابی سبد را بررسی کن.

## عیب‌یابی خطای customer_id

اگر لاگ شامل `column "customer_id" does not exist` بود، معمولاً migration شماره ۰۰۵ روی همان دیتابیسی که Nuxt به آن وصل است اجرا نشده است. کد فعلی خطا را به پاسخ ۵۰۳ با راهنمای اجرای migration تبدیل می‌کند؛ این خطا با پاک‌کردن سبد یا Reset دیتابیس حل نمی‌شود.

## تست CI و محدودیت انتشار

تست‌های یکپارچه روی PostgreSQL موقت `dropzone_ci` اجرا می‌شوند و نبودن migration ۰۰۵، اجرای امن آن، حفظ سبد مهمان، تغییر تعداد، قیمت، موجودی، جداسازی مشتریان و انتقال سبد مهمان به حساب را بررسی می‌کنند. این تست‌ها به دیتابیس شخصی یا عملیاتی وصل نمی‌شوند.

پرداخت واقعی، هزینه ارسال نهایی، تأیید بانکی سمت سرور، انقضای خودکار رزروها و فرایند ارسال هنوز دروازه‌های جداگانه پیش از عرضه هستند.
