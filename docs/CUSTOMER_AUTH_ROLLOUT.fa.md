# DropZone — حساب واقعی مشتری (DZ-GL-02)

شاخه: `feat/customer-auth-secure-foundation`. حساب واقعی در محیط فعلی **پیش‌فرض غیرفعال** است.

## فعال‌سازی کنترل‌شده در محیط توسعه
1. ابتدا `001_commerce_foundation.sql` و `004_live_carts.sql` اعمال شده باشند.
2. روی دیتابیس توسعه (نه تست production) `server/db/migrations/005_customer_auth.sql` را **یک بار** اجرا کنید. دستکاری غیرمجاز اطلاعات حساب ممنوع.
3. متغیر `NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED=true` و `NUXT_PUBLIC_CUSTOMER_AUTH_ENABLED=true`، به‌علاوه `DATABASE_URL` معتبر و `DROPZONE_ADMIN_ORIGIN` تنظیم شود.
4. از طریق `/signup` و `/login` تست کنید. حساب دمو از مسیر واقعی قابل ورود نیست؛ نشست سرور HttpOnly و قابل لغو است.

## محدودیت مهم
- ایمیل **هنوز تأیید نشده** است. ساخت حساب یا ورود به معنای اثبات مالکیت ایمیل نیست.
- بازیابی رمز عبور / تأیید ایمیل / تغییر پروفایل سمت سرور هنوز متصل نیست و قبل از انتشار عمومی لازم است.
- کیف پول واقعی، ثبت سفارش و پرداخت فعال نشده‌اند؛ `can_checkout:false` باقی می‌ماند.
- رمزها با scrypt و salt تصادفی ذخیره می‌شوند. کوکی session با HttpOnly/SameSite Strict، origin guard و تلاش ورود محدودشده در PostgreSQL است.
- یک سبد مهمان بعد از ورود یا ثبت‌نام به مشتری منتقل می‌شود؛ کوکی سبد مهمان دیگر مجوز مشاهده سبد مالک نیست.
- auth در حالت remote API باید از یک API سازگار و یک تنظیم cookie معتبر same-site استفاده کند؛ تنظیمات CORS و HTTPS در انتشار واقعی نیازمند بررسی جداگانه‌اند.

## اعتبارسنجی CI
`npm run lint`, `npm run typecheck`, `npm test`, `npm run build` و روی دیتابیس **موقت** با مسیر `/dropzone_ci`:
`DROPZONE_TEST_DATABASE_URL=postgres://.../dropzone_ci node tests/customer-auth.integration.mjs`.

## ادامه کار قبل از launch
تأیید ایمیل واقعی، سرویس بازیابی رمز امن و عدم افشای وجود حساب، hardening rate limit پشت پراکسی مورد اعتماد، تست بار/رقابت سبدها، به‌روزرسانی پروفایل با کنترل مالکیت، سازوکار دستگاه‌ها و تغییر رمز، ثبت سفارش امن، پرداخت sandbox و تست‌های UAT مالک.
