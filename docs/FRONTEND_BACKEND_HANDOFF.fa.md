# DROPZONE — قرارداد تحویل فرانت‌اند و اتصال بک‌اند مستقل

> محدوده: فقط `app/`، تنظیمات فرانت‌اند، تست و مستندات. این بسته هیچ فایل `server/`، دیتابیس، مایگریشن یا Docker را تغییر نمی‌دهد.

## ۱. راه‌اندازی بدون بک‌اند

در `.env` موجود این مقدار را تنظیم کنید (اگر فایل دارید آن را overwrite نکنید):

```dotenv
NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED=false
NUXT_PUBLIC_COMMERCE_API_BASE_URL=
```

سپس:

```bash
npm install
npm run dev
```

صفحه اصلی، کاتالوگ آزمایشی، جزئیات محصولات نمونه، علاقه‌مندی‌ها، سبد، پیش‌نمایش تسویه‌حساب، حساب و تنظیمات نمایشی از داده‌های موجود فرانت‌اند استفاده می‌کنند؛ برای این مسیرها **DATABASE_URL لازم نیست**. نمونه‌های قیمت و سفارش، معامله یا موجودی واقعی نیستند. پنل مدیریت واقعی به سرویس امن مدیر نیاز دارد و بدون آن نباید ورود یا عملیات ساخت محصول را شبیه‌سازی‌شده و موفق اعلام کند.

برای جلوگیری از نمایش کاذب خرید موفق، دکمه پرداخت در `/checkout` غیرفعال است، سفارش و تراکنشی تولید نمی‌شود، و اطلاعات فرم checkout صرفاً در حافظه همان صفحه قرار می‌گیرد.

## ۲. اتصال به یک بک‌اند جدا در آینده

وقتی سرویس آماده و قرارداد آن تأیید شد:

```dotenv
NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED=true
NUXT_PUBLIC_COMMERCE_API_BASE_URL=https://api.example.com
```

یا بهتر، با reverse proxy هم‌مبدأ:

```dotenv
NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED=true
NUXT_PUBLIC_COMMERCE_API_BASE_URL=/commerce
```

`/commerce/api/v1/products` باید در پروکسی به بک‌اند واقعی هدایت شود. `NUXT_PUBLIC_COMMERCE_API_BASE_URL` صرفاً **origin/prefix** است؛ `/api/v1` را داخل آن تکرار نکنید.

- `nuxt.config.ts`: حالت API فقط با opt-in فعال می‌شود؛ `DATABASE_URL` تأثیری روی روشن‌شدن ویترین ندارد.
- `app/utils/commerceApiUrl.ts`: ساخت و اعتبارسنجی مسیرهای v1 و جایگزینی میزبان تصاویر API.
- `app/composables/useCommerceApi.ts`: نقطه مشترک URLها و درخواست‌های fetch (با `credentials: 'include'` برای auth cookie).
- `app/types/commerce.ts`: قرارداد داده‌ای موجود فرانت‌اند؛ همه پول‌های API به **تومان** و به‌صورت integer string هستند. قیمت‌های دلاری داده‌های demo، **نباید** با موجودی واقعی ادغام شوند.

اگر بک‌اند جدید قرارداد دیگری دارد، mapper/adapter داده به این لایه اضافه شود و شکل خروجی به `CommerceProduct`/`CommerceCartResponse` تبدیل شود؛ UI نباید مستقیم به شکل خام دیتابیس یا ORM متصل گردد.

## ۳. مسیرهای API مورد انتظار فرانت‌اند

| مسیر | متد | استفاده |
|---|---|---|
| `/api/v1/products?page=&limit=&category=&brand=&q=` | GET | کاتالوگ + صفحه‌بندی |
| `/api/v1/products/deals?page=&limit=` | GET | تخفیف‌ها |
| `/api/v1/products/:slug` | GET | جزئیات + واریانت‌های محصول |
| `/api/v1/categories` | GET | دسته‌بندی‌ها |
| `/api/v1/brands` | GET | برندها |
| `/api/v1/product-media/:name` | GET | تصاویر سرور (در صورت استفاده) |
| `/api/v1/cart` | GET | سبد واقعی |
| `/api/v1/cart/items` | POST | افزودن واریانت با `{variant_id, quantity}` |
| `/api/v1/cart/items/:id` | PUT | تغییر تعداد با `{quantity}` |
| `/api/v1/admin/auth/login` | POST | لاگین مدیر |
| `/api/v1/admin/auth/session` | GET | اعتبار نشست مدیر |
| `/api/v1/admin/auth/logout` | POST | خروج مدیر |
| `/api/v1/admin/overview` | GET | آمار مدیریت |
| `/api/v1/admin/products`, `/api/v1/admin/products/:id` | GET/POST/PUT | فهرست، ایجاد و ویرایش محصول |
| `/api/v1/admin/products/:id/variants`, `/api/v1/admin/variants/:id` | POST/PUT | واریانت‌ها |
| `/api/v1/admin/categories`, `/api/v1/admin/brands` | POST | دسته و برند |
| `/api/v1/admin/media` | POST | آپلود رسانه |

فرمت response اصلی:
- لیست‌ها: `{data: [...], pagination: {page, limit, total, totalPages}, currency: "IRT", amountUnit: "toman"}`.
- جزئیات: `{data: CommerceProductDetail, currency: "IRT", amountUnit: "toman"}`.
- سبد: `{data: {items, count, subtotal_toman, has_inventory_issues, can_checkout: false}, currency: "IRT", amountUnit: "toman"}`.
- `CommerceProduct` و `CommerceVariant` در `app/types/commerce.ts` مرجع نام فیلدهای دقیق هستند؛ قیمت‌ها رشته صحیح‌اند نه عدد اعشاری.

## ۴. الزامات بک‌اند مستقل

1. دامنه backend باید TLS معتبر داشته باشد. برای درخواست‌های مرورگر به دامنه مستقل، CORS فقط مبدأ مجاز را اجازه دهد؛ در صورت auth cookie تنظیم `Access-Control-Allow-Credentials: true`، `SameSite=None; Secure` و `credentials: include` ضروری است. **بهتر:** same-origin reverse proxy تا مشکل cookie، CORS و SEO کمتر شود.
2. محصولات، موجودی، قیمت، واریانت و تخفیف واقعی فقط از بک‌اند خوانده شوند؛ قیمت نمایشی نباید fallback پاسخ خطای API باشد.
3. خطاهای 401/403/404/409/429 و قطع شبکه با شکل خطای مستند و بدون تغییر کاذب موفقیت برگردند.
4. موجودی، جمع سفارش، مالیات، ارسال و پرداخت در نهایت باید **روی سرور** اعتبارسنجی شوند؛ محاسبات preview مرورگر قابل‌اعتماد برای تراکنش نیستند.
5. API نهایی سفارش/پرداخت/بازپرداخت، هویت واقعی کاربر، پیگیری سفارش و آدرس‌ها **هنوز قرارداد توافق‌شده ندارند**. بدون طراحی امنیت، idempotency و تأیید پرداخت، دکمه پرداخت فعال نشود.
6. آدرس عمومی API در `NUXT_PUBLIC_*` مجاز است، ولی token خصوصی، رمز، کلید درگاه و DATABASE_URL هرگز در متغیر public یا کد client قرار نگیرند.

## ۵. وضعیت قابلیت‌ها و گیت انتشار

| قابلیت | حالت بدون بک‌اند | برای انتشار واقعی |
|---|---|---|
| Home، Shop، جزئیات کالا، Setup Builder | داده آزمایشی/نمایشی | داده و موجودی واقعی، تست SEO و UI |
| سبد و علاقه‌مندی‌ها | ذخیره محلی مرورگر | همگام‌سازی سمت سرور و چنددستگاهی |
| Checkout | فرم و بازبینی؛ بدون ثبت سفارش | آدرس، ارسال، سفارش، پرداخت، امنیت |
| حساب، پروفایل، کیف پول | session و عملیات نمایشی | auth واقعی، حساب امن، تراکنش معتبر |
| تاریخچه سفارش | حالت خالی صادقانه + نمونه اختیاری UI | order history، وضعیت، مرجوعی |
| تنظیمات | زبان + کاهش انیمیشن (واقعاً کار می‌کند) | تنظیمات حساب/امنیت و همگام‌سازی |
| Admin | UI فعلی وجود دارد، اما نیازمند API است | auth و کنترل دسترسی server-side و API |
| فروش واقعی | **غیرفعال** | UAT کامل + بررسی امنیت + درگاه تأییدشده |

## ۶. بررسی قبل از مرج

```bash
npm run typecheck
npm run lint -- --quiet
npm test
npm run build
```

سناریوهای مرورگر: در حالت `false` بدون DATABASE_URL، Home → Shop (جست‌وجو/فیلتر) → Product → افزودن به سبد → Cart → Checkout Preview → Review باید بدون درخواست بک‌اند انجام شود. در `/account/settings` تغییر FA/EN و Reduce Motion باید قابل مشاهده و پس از refresh پایدار باشد. `/account/orders` در حالت عادی `0 REAL ORDERS` نشان می‌دهد و مثال‌ها تنها با کلیک کاربر نمایش داده می‌شوند.

در حالت `true`، خطاهای API باید در UI قابل مشاهده باشند، نه اینکه محصول و مبلغ آزمایشی جایگزین شود. تست نهایی با سرویس واقعی هنوز انجام نشده است.


## ۷. سخت‌سازی Frontend و تست مرورگری (مرحله دوم)

در همین برنچ:

- وضعیت‌های `Loading / Error / Empty` برای کاتالوگ آنلاین، تخفیف‌ها، محصولات جدید و صفحه جزئیات تفکیک شده‌اند. Skeleton به‌صورت CSS خالص، سبک، ریسپانسیو و سازگار با Reduce Motion پیاده‌سازی شده است.
- سبد آنلاین و سبد آزمایشی پیش از بازیابی وضعیت، به‌اشتباه «خالی» نشان داده نمی‌شوند؛ صفحه Checkout دمو نیز منتظر مقدار ذخیره‌شده در مرورگر می‌ماند.
- فوکوس کیبورد، اندازه هدف دکمه‌های تعداد، شکست خطوط طولانی و نمای موبایل ۳۲۰ تا ۴۸۰ پیکسل بهبود یافته‌اند؛ سوییچ Reduce Motion در RTL هم اصلاح شده است.
- صفحه خطای عمومی `app/error.vue` برای 404 و خطای سرور، لینک امن بازگشت به فروشگاه و دکمه retry دارد؛ متن خطای خام داخلی در UI افشا نمی‌شود.
- `tests/frontend-readiness-browser.mjs` یک سناریوی Chromium واقعی را اجرا می‌کند: انتخاب محصول، سبد، فرم و بازبینی Checkout بدون پرداخت، حساب نمونه، تنظیمات، تغییر FA/EN، تاریخچه نمونه و نبود اسکرول افقی در عرض‌های 320/390/768/1440.
- `.github/workflows/frontend-readiness.yml` مرورگر را با `DATABASE_URL` خالی اجرا می‌کند و از طریق Pull Request فعال می‌شود.

برای اجرای محلی (Chromium نصب باشد):

```bash
npm run build
npx playwright install chromium
npm run test:frontend:readiness
```

**نکته:** تست مرورگری صرفاً اجرای بدون‌بک‌اند را می‌سنجد؛ برای ادعای آماده‌بودن فروش واقعی، کنترل امنیت، API واقعی و UAT پذیرش صاحب پروژه هنوز لازم است.
