# بیلد امضاشده مایکت حضوریار

مسیر: `.github/workflows/build-android-myket.yml`. الگوبرداری از Workflow امضای مایکت خطیار با **شناسه، کلیدها و Artifact مستقل حضوریار**. نسخه کاندیدا روی شاخه `ci/android-candidate/*` ساخته می‌شود و **هیچ فایل APK به مایکت یا مخزن عمومی منتشر نمی‌شود**. این اقدام با انتشار خودکار وب در `main` تداخل ندارد.

## پیش‌نیازهای Secrets مخصوص مخزن حضوریار

در Settings → Secrets and variables → Actions مخزن `ali-yousefipour/hozoryar` موارد زیر لازم است:

- `HOZORYAR_API_BASE_URL`: آدرس ریشه HTTPS واقعی سرور حضوریار بدون `/api` و بدون اسلش پایانی، مثال `https://<domain>` (نه دامنه نمونه).
- `HOZORYAR_MYKET_KEYSTORE_BASE64`: محتوای فایل JKS مختص شناسه بسته حضوریار در قالب base64.
- `HOZORYAR_MYKET_STORE_PASSWORD`: رمز فایل keystore.
- `HOZORYAR_MYKET_KEY_ALIAS`: alias کلید معتبر انتشار.
- `HOZORYAR_MYKET_KEY_PASSWORD`: رمز همان alias.

**کلید و گذرواژه خطیار را در مخزن/کد/گزارش کپی نکنید.** برای نصب به‌روزرسانی روی دستگاه‌ها، همه نسخه‌های آینده حضوریار باید با **همان گواهی انتشار حضوریار** امضا شوند؛ گواهی را در مخزن امن با نسخه پشتیبان محافظت کنید.

## مسیر اجرا و کنترل‌ها

1. تست نسخه `mobile/package.json`، `mobile/app.json` و ریشه `mobile/package-lock.json`، شناسه `ir.hozoryar.app` و HTTPS واقعی.
2. `npm ci` طبق lockfile، `expo prebuild --clean` روی Linux و Java 17.
3. اعمال افزونه‌های امنیت Android شامل عدم پشتیبان‌گیری از داده حساس و ممنوعیت HTTP بدون TLS.
4. تزریق JKS از Secrets فقط در حافظه فایل موقت CI؛ Gradle `assembleRelease` با SigningConfig اختصاصی.
5. تأیید با `apksigner`، مقایسه SHA-256 گواهی APK و keystore، رد Debug key، تطبیق applicationId/versionName و وجود ABIهای ARM.
6. تحویل فایل APK و checksum در **GitHub Actions Artifacts خصوصی**؛ پاک‌سازی فایل موقت گواهی.

مسیر بررسی: Repository → Actions → Hozoryar Android - Myket signed candidate. امکان اجرای دستی workflow روی شاخه‌ای که فایل workflow را دارد فراهم است. بدون Secrets، اکشن عمداً در مرحله اعتبارسنجی اولیه متوقف می‌شود و **APK بدون امضا تولید نمی‌شود**.

## معیار نهایی پذیرش

خروجی موفق Actions به‌تنهایی تضمین‌کننده عملکرد GPS، پایش پس‌زمینه، اسکن وای‌فای یا ورود روی دستگاه واقعی نیست. باید روی حداقل دو گوشی ARM32/ARM64، قطع اینترنت/تکرار تردد، بسته‌شدن شیفت، مجوز موقعیت دقیق و پس‌زمینه، طول عمر سرویس، UI فارسی، و بازگشت از خطا آزمون شوند. قرارداد API PHP باید قبل از انتشار عمومی روی HTTPS واقعی برقرار و آزمون شده باشد.

**وضعیت فعلی:** راه‌اندازی CI کاندیدا درخواست شده است؛ تا مشاهده run موفق و دریافت Artifact، بیلد را «موفق» اعلام نکنید. مقصد مایکت خودکار نیست.
