undefined
## بسته پنجم — Dead Code Cleanup
- GitHub code search روی main: SetupStudioScene فقط در مستند تاریخی؛ AccountSectionPage بدون مصرف‌کننده؛ catalogFallbackImage و analyzeSetup فقط در تعریف. تست مرورگر موجود صراحتاً نبود scene-art و hotspot را بررسی می‌کند.
- حذف سه فایل قدیمی، wrapper بلااستفاده analyzeSetup و قوانین CSS انحصاری scene/hotspot؛ حفظ reduced-motion کامپوننت‌های فعال و placeholder خالی toolbar (ممکن است روی layout اثر بگذارد). مستند تاریخی با یادداشت superseded حفظ شده است.
- دو تست جدید: اسکن runtime source در app/server/scripts/config روی کاندید و حفظ کنترل‌های فعلی. جست‌وجوی index به تنهایی اثبات کامل نیست؛ CI و بازبینی مرورگر لازم است. clone محلی در محیط فعلی به علت عدم دسترسی DNS به GitHub ممکن نبود.
