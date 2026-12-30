# انتقال امن SQLite به MySQL و بازیابی حضوریار

**محیط هدف:** PHP 8.3+، PDO MySQL، MySQL/MariaDB، هاست اشتراکی مشابه خطیار. ابزارها فقط از خط فرمان اجرا می‌شوند. خروجی شامل اطلاعات محرمانه پرسنل و کلیدهای خدمات است: در پوشه `public_html` یا مخزن Git قرار ندهید؛ در ذخیره‌سازی امن و رمزنگاری‌شده نگهداری کنید.

## ترتیب اجرای انتقال (با توقف ثبت جدید)

1. پیش از هر تغییر، نسخه کامل SQLite و تمام فایل‌های جانبی و فایل‌های پشتیبان فعلی را در محل امن نگهداری و صحت‌سنجی کنید. ثبت‌های جدید را متوقف کنید.
2. روی پایگاه **آزمایشی و خالی** MySQL تمام migrationهای موجود `php/db` را به ترتیب اعمال کنید. قبل از ادامه، صحت ارتباط PDO و تفاوت نسخه SQL را بررسی کنید.
3. از SQLite موجود روی یک سیستم دارای Node.js 22.13+ (نه الزاماً هاست) خروجی بگیرید:

```bash
node scripts/export-legacy-sqlite.mjs /absolute/old/hozoryar.sqlite /absolute/private/legacy.jsonl.gz --sensitive-export-confirm
php php/cli/mysql-backup.php verify /absolute/private/legacy.jsonl.gz
```

4. در MySQL خالی و مهاجرت‌داده‌شده، **بدون تردد و کاربر فعال** و بعد از هماهنگی توقف سرویس، داده را بازیابی کنید:

```bash
php php/cli/mysql-backup.php restore /absolute/private/legacy.jsonl.gz --offline-confirm
```

5. داده‌ها و تعداد رکوردهای هر شرکت را عددبه‌عدد بررسی کنید؛ سپس برای هر حساب رمز جدید تعریف کنید. هش scrypt نسخه Node به فرمت PHP منتقل نمی‌شود؛ نشانه `RESET_REQUIRED` تا بازنشانی مسدود است. نشست‌های قدیمی منتقل نمی‌شوند.

```bash
HOZORYAR_RESET_COMPANY=company-slug HOZORYAR_RESET_USERNAME=account-name HOZORYAR_RESET_PASSWORD='NEW-STRONG-SECRET' php php/cli/reset-migrated-password.php
```

مدیر کل باید جداگانه با `php/cli/reset-platform-password.php` فعال شود و نشست‌های او نیز با تغییر رمز باطل می‌شوند. رمزها را در لاگ، مستندات یا فایل مخزن نگهداری نکنید.

6. پیش از جابه‌جایی دامنه، روی نشانی آزمایشی HTTPS، ورود هر نقش، جداسازی شرکت‌ها، تردد، گزارش ماهانه، درخواست‌های پرسنلی، نقش‌های مدیر و برگشت/تلاش مجدد شبکه را آزمایش کنید. تنها بعد از تأیید عملیاتی، ترافیک را منتقل کنید.

## بکاپ و بازیابی MySQL

```bash
php php/cli/mysql-backup.php create /absolute/private/backup.jsonl.gz
php php/cli/mysql-backup.php verify /absolute/private/backup.jsonl.gz
php php/cli/mysql-backup.php restore /absolute/private/backup.jsonl.gz --offline-confirm
```

- بکاپ snapshot منطقی با SHA-256 و شمارش رکورد است؛ **نشست‌ها و توکن‌های ورود** در آن نیستند.
- بازیابی پس از بررسی کامل فایل، فقط روی دیتابیس کاملاً **خالی و migrate‌شده** مجاز است؛ راهکار restore-in-place یا overwrite فعال وجود ندارد.
- آزمون restore باید روی دیتابیس/هاست آزمایشی مستقل انجام شود. در استقرار اصلی، قطع نگارش، ایجاد پشتیبانِ پیش از تغییر و مسیر برگشت الزامی است.
- بکاپ منطقی برای حجم‌های بسیار بزرگ یا جدول‌های خارج از allowlist کافی نیست؛ برای تولید واقعی، سیاست `mysqldump` یا پشتیبان میزبان، نگهداری رمزنگاری‌شده و مانور بازیابی مستقل نیز ضروری است.
- اتصال عملی نشان، کاوه‌نگار و آزمون اندروید روی دستگاه واقعی همچنان معیارهای جداگانه پذیرش‌اند.

**وضعیت آزمون:** با داده ساختگی، SQLite به فایل gzip سپس MySQL خالی منتقل و پس از بازیابی مجدد بررسی شد؛ آزمون رگرسیون محلی ۷۲/۷۲ موفق. استقرار روی هاست واقعی و مهاجرت اطلاعات واقعی انجام نشده است.
