# DROPZONE — فهرست ۱۲۲ محصول شناخته‌شده گیمینگ

## مرزبندی
این Seed شامل نام مدل‌های واقعی بازار است، نه تأیید موجودی فروشگاه. فقط نام مدل و گروه کالایی وارد می‌شود؛ قیمت، نسخه دقیق، وضعیت گارانتی و تصویر محصول باید بعداً توسط مدیر تأیید شوند.

- ۱۲۲ مدل در ۸ گروه: کنسول، مانیتور، کامپیوتر، لوازم جانبی، بازی، دیجیتال، مبلمان و VR.
- همگی روی status=active قرار می‌گیرند تا در فروشگاه با **ناموجود** نمایش داده شوند.
- برای کالاهای جدید stock_on_hand=0 و price_toman=0 است. این صفر «قیمت رایگان» نیست: در UI عبارت «قیمت نامشخص» نشان داده می‌شود و API سبد خرید از افزودن کالا با قیمت صفر جلوگیری می‌کند.
- برای مدل‌هایی که عکس واقعی هنوز ندارند، SVG عمومی دسته نشان داده می‌شود؛ نباید به‌عنوان عکس همان مدل معرفی شود.
- مشخصات دقیق (مثلاً مدل کارت گرافیک برند سازنده، کانفیگ لپ‌تاپ، ریجن بازی و نوع گیفت‌کارت) را مدیر بعد از کنترل SKU تکمیل کند.
- Seed فقط INSERT / ON CONFLICT DO NOTHING دارد و به محصولات، سفارش‌ها یا سبدهای موجود دست نمی‌زند. اجرای دوباره رکورد تکراری نمی‌سازد.
- دسته‌بندی‌ها و برندها نیز فقط در صورت نبودن اضافه می‌شوند.
- برای محصولات دیجیتال قبل از عرضه، منبع قانونی تأمین، ریجن و شرایط فعال‌سازی باید تأیید شود؛ تا آن زمان ناموجود می‌مانند.
- این تغییر، پرداخت واقعی را فعال نمی‌کند.

## اجرای کاتالوگ روی PostgreSQL محلی

بعد از بررسی مهاجرت‌ها و گرفتن نسخه پشتیبان از دیتابیس، در سیستم خودت:

```bash
cd ~/Desktop/dev/DropZone
git fetch origin
git switch feat/real-inventory-catalog-20261102
git pull --ff-only origin feat/real-inventory-catalog-20261102

sudo docker compose -f compose.commerce.local.yml up -d
# قبل از ورود اطلاعات، از دیتابیس خود بکاپ بگیر؛ این دستور فقط نمونه است:
sudo docker compose -f compose.commerce.local.yml exec -T commerce-db \
  pg_dump -U dropzone_dev -d dropzone_dev -Fc \
  > "$HOME/dropzone-before-catalog-$(date +%Y%m%d-%H%M).dump"

sudo docker compose -f compose.commerce.local.yml exec -T commerce-db \
  psql -v ON_ERROR_STOP=1 -U dropzone_dev -d dropzone_dev \
  < server/db/seeds/002_curated_gaming_catalog.sql
```

در فایل `.env` برای اتصال کاتالوگ زنده به سرور Nuxt مقدار `NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED=true` را همراه با DATABASE_URL صحیح دیتابیس خودت داشته باش و Nuxt را ری‌استارت کن. فایل .env یا رمزها را در گیت کامیت نکن.

**توجه:** دستور Seed را در production به‌صورت خودکار اجرا نکن. این SQL روی ساختار Commerce ایجادشده توسط migrationهای پروژه اجرا می‌شود، نه روی دیتابیس خالی.

## کنترل بعد از وارد کردن

```bash
sudo docker compose -f compose.commerce.local.yml exec -T commerce-db \
  psql -U dropzone_dev -d dropzone_dev -c \
  "SELECT COUNT(*) AS imported FROM commerce_product_variants WHERE sku LIKE 'DZ-CAT-%';"

npm run typecheck
npm run lint
node --test tests/curated-catalog.test.mjs
```

پس از اجرای Nuxt، صفحات `/shop`، `/products/sony-playstation-5-pro` و `/admin/products` را بررسی کن. برای محصولات با موجودی ۰، برچسب **ناموجود** و برای قیمت placeholder عبارت **قیمت نامشخص** باید نمایش داده شود.

برای آغاز فروش هر مدل، در ادمین `/admin/products` قیمت واقعی به تومان، موجودی واقعی، تصویر مجاز، مشخصات مدل، گارانتی و در صورت لزوم ریجن را وارد کن. ابتدا سناریوی افزودن به سبد، تغییر موجودی و حذف را تست کن.

## محدودیت‌ها

- در این PR مدل‌های واقعی به‌صورت دیتابیس محلی **تعریف** می‌شوند؛ تا اجرا روی محیط واقعی، چیزی به دیتابیس تو اضافه نمی‌شود.
- تصاویر رسمی مدل‌ها، موجودی واقعی و قیمت‌ها هنوز ثبت نشده‌اند.
- دسته‌های اصلی live از PostgreSQL می‌آیند؛ زیرگروه‌های قدیمی دمو هنوز به طبقه‌بندی واقعی محصول متصل نشده‌اند.
- بدون تست عملکردی UI، DB، سبد و صحت کانفیگ نباید به main مرج یا به production منتشر شود.
