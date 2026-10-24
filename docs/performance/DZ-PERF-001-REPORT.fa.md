# DZ-PERF-001 — گزارش ممیزی و اصلاح کارایی DropZone

**وضعیت:** پیاده‌سازی و بررسی چندمرحله‌ای روی برنچ اختصاصی؛ `main` تغییر داده نشده؛ PR #29 هنوز Draft است.  
**مبنای طراحی فعلی:** `main@3a369fe88daf00bb6e8f6723fdc23e7a0c8d9f37` (شامل آخرین تغییر مالک به Hero و حذف footer تخفیف‌های زنده). مبنای آزمایش اول `e07da45` بود و اجرای بعدی با `3a369fe` سنجیده می‌شود.  
**محدوده:** Nuxt 4 / Vue 3، بارگذاری CSS، اسکن DOM، انیمیشن‌های Hero، آزمون‌های مرورگر، فروشگاه متصل به PostgreSQL.

## مشکلات ریشه‌ای و شواهد

| اولویت | مشاهده در کد/آزمون | اقدام |
| --- | --- | --- |
| بالا | `motion.client.ts` برای هر child-list mutation کل DOM را `querySelectorAll` می‌کرد | اسکن اولیه و پس از تکمیل route؛ در سایر موارد فقط زیر‌درخت‌های تازه، با صف rAF؛ پاک‌سازی observer عناصر جداشده |
| بالا | هنگام حرکت ماوس روی هر کارت `getBoundingClientRect()` در هر فریم فراخوانی می‌شد | کش کردن bounding box تا تغییر هدف یا scroll/resize؛ حذف کار بی‌استفاده Pointer در Hero جدید |
| بالا | `motion.css` برای **تمام تصاویر مستقیم Hero** `will-change: transform` می‌گذاشت، حتی تصاویر ثابت در `dz-showcase-art` | Override `will-change:auto` برای تصاویر ثابت؛ compositor hint بی‌مورد برداشته شد |
| متوسط | حرکت بی‌پایان جزیره و تجهیزات Hero حتی پس از خروج کامل از صفحه ادامه داشت | `IntersectionObserver` با حاشیهٔ ۸۰px و `animation-play-state:paused` فقط در حالت خارج از دید |
| متوسط | شش فایل CSS صفحه‌محور در `nuxt.config.ts` سراسری بودند | جابه‌جایی به استایل route-local با حفظ selectorهای بدون scope؛ برای صفحه اصلی، Cart و Studio |
| پایین | `app/assets/css/setup-builder.css` قدیمی ۲۱٬۸۰۰ بایتی بدون واردکننده در اپ باقی مانده بود | حذف فایل و اصلاح سند `SETUP_BUILDER.md`؛ فایل در Nuxt config و کامپوننت‌ها import نشده بود |
| تست | `tests/motion-browser.mjs` ساختار Hero قدیمی (`dz-hero-hud`) را انتظار داشت | آزمایش Hero جدید، تصاویر SVG و reduced-motion، بدون حذف تست‌های واقعی |

## واقعیت اندازه فایل‌ها

- در آخرین Tree بررسی‌شده، مجموع *source* فایل‌های CSS برابر حدود ۲۷۹٬۰۴۷ بایت بود (شامل دو فایل Admin و Legacy که global نیستند). این عدد اندازهٔ انتقال HTTP/Brotli نیست.
- شش CSS که از **global registration** خارج شدند روی هم **۷۹٬۵۴۳ بایت متن سورس** داشتند: `setup-studio` (۲۴٬۷۱۳)، `setup-product-focus` (۱۰٬۱۸۰)، `setup-brand-filter` (۳٬۵۵۴)، `home-showcase-hero` (۱۷٬۹۹۲)، `cart-premium` (۱۶٬۲۰۱)، `hot-deals` (۶٬۹۰۳).
- این فایل‌ها حذف نشده‌اند و برای route مربوطه کماکان لود می‌شوند. کاهش واقعی Network باید از فایل `metrics.json` در مرورگر خوانده شود، نه از جمع سورس.
- خروجی قابل‌مشاهده، ساختار Hero، Sidecar، بخش‌های فروشگاه، کنترل‌های سبد خرید و RTL/LTR عمداً حفظ شده‌اند.

## نتیجه ساخت CSS در محیط Production

در اجرای GitHub Actions `40105546249` که همان Runner نسخه پایه و کاندید را ساخت، خروجی client Vite نشان داد:

| فایل تولیدی | پایه | کاندید |
| --- | ---: | ---: |
| `entry.*.css` (minified) | 224.88 KB | 158.09 KB |
| `entry.*.css` (Gzip) | 47.13 KB | 32.86 KB |
| تغییر Gzip فایل entry | — | **۱۴.۲۷ KB کمتر (~۳۰.۳٪)** |

CSSهای مخصوص Route مثل `cart.*.css`، `setup-builder.*.css` و `pages.*.css` در کاندید جدا تولید شده‌اند. این کاهش مربوط به *فایل اصلی* است، نه کل انتقال Network برای همه صفحات. نتایج ردیابی HTTP بعضاً هم‌حجم‌اند، بنابراین نباید «۳۰٪ سرعت بیشتر» ادعا شود.

## نمونه سنجش Headless (غیرقطعی)

اجرای مقایسه‌ای `40105546249`، یک نمونه از هر حالت با Chromium Headless و شرایط یک Runner:

| حالت Home | P95 پایه | P95 کاندید | تفسیر |
| --- | ---: | ---: | --- |
| دسکتاپ انگلیسی | 83.4ms | 116.7ms | بدتر در این نوبت |
| دسکتاپ فارسی | 83.4ms | 33.4ms | بهتر در این نوبت؛ تعداد فریم‌های کند متناقض است |
| موبایل انگلیسی | 33.4ms | 16.7ms | بهتر در این نوبت |
| موبایل فارسی | 33.4ms | 16.8ms | بهتر در این نوبت |

این نتایج **اثبات افزایش FPS در دنیای واقعی نیستند** و نوسان Runner/Headless، گرما و وضعیت GPU را حذف نمی‌کنند. برای تأیید ادغام باید چند اجرا و Performance trace روی سیستم/مرورگر واقعی انجام شود.

## تست‌های واقعی انجام‌شده

- GitHub Actions / `Live storefront validation`: Lint، Typecheck، Unit Test، PostgreSQL JSONB، Production Build، SEO SSR، PostgreSQL Home/Cart integration: **PASS** در اجرای مربوط به کامیت `12154ba`، Job `40105042562`.
- GitHub Actions / `DZ-PERF-001 browser and visual smoke`: Build و `node tests/motion-browser.mjs` **PASS**؛ تست‌های منوی کیبورد، تصویر Hero، Reduced Motion و اسکرول موبایل. Job `40105042661`.
- مرورگر Chromium Headless در CI: **۱۶ حالت** (صفحه Home/Shop/Studio/Cart × دسکتاپ ۱۴۴۰×۹۰۰/موبایل ۳۹۰×۸۴۴ × انگلیسی/فارسی) با HTTP 200 و بدون خطای JS. Screenshot و `metrics.json` در Artifacts همان run ثبت شده‌اند.
- در همان نمونهٔ **قبل از اصلاح نهایی pause/will-change**، p95 فاصله فریم در Home Desktop EN برابر **۱۱۶.۷ms** و FA برابر **۸۳.۴ms** بوده؛ این عدد مهم و نشان‌دهندهٔ نیاز به تکرار آزمون است، ولی به‌تنهایی FPS کاربر واقعی یا مقایسه با baseline نیست. Shop و Setup/Cart عمدتاً بهتر بودند. داده‌های کامل در artifact موجودند.
- برای سنجش baseline مقایسه‌ای، workflow جدید `performance-visual.yml` از **همان Runner** در `e07da45` و کاندید کارایی screenshot و زمان‌بندی را می‌گیرد و `scripts/compare-performance.mjs` اختلاف‌ها را گزارش می‌کند. نتایج جدید باید پس از اتمام run مستقل ثبت شوند؛ درصد سرعت ساختگی گزارش نشده است.

## ریسک‌ها و مواردی که عمداً حذف نشد

- `main.css` حاوی استایل‌های قدیمی (`.hero-headset`, `.hero-floating`, `.site-header`, `.tactical-emblem` و ...)، اما ده‌ها صفحه/ریسپانسیو/استثنا به همین CSS متکی‌اند. حذف گستردهٔ آن‌ها بدون Coverage و مقایسه تصویری ممکن است UI را خراب کند. به‌جز CSS واقعاً importنشدهٔ Setup، mass-delete انجام نشده است.
- برخی چندبارتعریفی‌ها override عمدی برای breakpoint، جهت RTL و تم نئونی هستند؛ برابر دانستنشان با code duplication خطرناک است.
- هزینهٔ `backdrop-filter` هدر، `drop-shadow` بزرگ جزیره و `conic-gradient` فوکوس هنوز کاندید پروفایل GPU است؛ بدون مقایسهٔ تصویری مستقیم تغییر داده نشده‌اند.
- کارایی Backend/PostgreSQL با کارایی فریم‌های مرورگر متفاوت است؛ CI یکپارچگی را پاس کرده اما EXPLAIN ANALYZE/تست با دیتای حجیم اجرا نشده است.
- مقایسه Screenshot خودکار به‌تنهایی تطابق Pixel-perfect را ثابت نمی‌کند. مالک باید هدر/منو، Hover، کارت‌ها و صفحه‌های فارسی/انگلیسی را چشمی بررسی کند؛ CI فقط حضور عناصر و خطاهای عمومی را پوشش داده است.

## بازتولید و اجرای مالک

```bash
cd ~/Desktop/dev/DropZone
git fetch origin
git switch work/performance-deep-audit-20261024
git pull --ff-only origin work/performance-deep-audit-20261024
npm ci
npm run lint
npm run typecheck
npm test
npm run build
CHROMIUM_EXECUTABLE="$(command -v chromium)" node tests/motion-browser.mjs
```

بعد در یک ترمینال دیگر نسخه Production را روی پورت ۳۰۲۰ اجرا کن:

```bash
npm run preview -- --port 3020
```

و در ترمینال دوم:

```bash
CHROMIUM_EXECUTABLE="$(command -v chromium)" \
node scripts/profile-performance.mjs http://127.0.0.1:3020 .perf-results/local
```

اگر Chromium به‌شکل پیش‌فرض نصب نیست، Playwright browser را نصب کن و `CHROMIUM_EXECUTABLE` را حذف کن. گزارش در `.perf-results/local/metrics.json` و ۱۶ تصویر `.png` ساخته می‌شود. این داده‌ها توسعه‌ای‌اند و نباید شامل اطلاعات واقعی مشتری باشند.

**مقایسهٔ دو نسخه:** سرور baseline را از Worktree مستقلِ `e07da45` اجرا کن و با همان دستور profiler و یک دایرکتوری `.perf-results/before` اندازه بگیر. سپس:

```bash
node scripts/compare-performance.mjs \
  .perf-results/before/metrics.json \
  .perf-results/local/metrics.json
```

به‌خصوص برابری داده‌ها، همان نسخهٔ Chromium، تنظیمات GPU و حجم viewport الزامی است.

## معیار ادغام

PR #29 به `main` **نباید خودکار merge شود**. برای ادغام: آخرین CI سبز، بررسی تصاویر قبل/بعد در Home/Shop/Studio/Cart و RTL/LTR، مرور Hero واقعی و اجرای دستی مسیرهای Commerce/Admin در محیط مالک. هر خطا با SHA دقیق ثبت شود.


## آخرین تأیید (CI روی UI جدید)

- `main@3a369fe` به صورت Merge Commit مستقل به برنچ توسعه وارد شد؛ نسخهٔ جدید HomeHotDeals و حذف متن تزیینی Hero به نسخهٔ قدیمی برنگشته‌اند.
- اجرای `Live storefront validation` به شماره `40106055765` **PASS**.
- اجرای `DZ-PERF-001 browser and visual smoke` به شماره `40106055763` **PASS** (شامل تست اضافه‌شده توقف/ادامه حرکت Hero، ۱۶ حالت صفحه/زبان/viewport و مقایسه baseline/candidate).
- در یک نمونهٔ همان Runner، **p95 اسکرول Home**: دسکتاپ EN از 133.3ms به 83.3ms، دسکتاپ FA از 83.4ms به 50.0ms، موبایل EN و FA از 33.4ms به 16.7ms رسید. با این وجود تعداد فریم‌های کند دسکتاپ در بعضی حالت‌ها افزایش یافت و LCP دسکتاپ EN از 1268ms به 1948ms بدتر شد؛ **نتایج متناقض‌اند و تضمین افزایش FPS در مرورگر کاربر نیستند**.
- مقادیر Network `transferSize` در صفحه Home تقریباً مشابه/کمی بیشتر ثبت شدند؛ تغییر CSS entry قابل مشاهده در Build جدا از کل درخواست‌های شبکه است.
- اطلاعات و تصاویر هر دو نسخه در Artifacts اجرای `40106055763` قرار دارند و نیازمند بررسی بصری مالک هستند.
