<p align="center">
  <img src="icons/icon-192.png" width="64" height="64" alt="">
</p>

<h1 align="center">Personal Calendar</h1>

<p align="center">
  A 24-hour weekly planner for time blocks, tasks, and focus sessions.
</p>

<p align="center">
  <strong><a href="https://mrmahdiahmadi.github.io/personal_calendar/">Open the planner ↗</a></strong>
  · <a href="#quick-start">Quick start</a>
  · <a href="#storage-and-optional-sync">Storage &amp; sync</a>
  · <a href="#فارسی" lang="fa">فارسی</a>
</p>

![Weekly planner in dark mode, showing today's active block and a week of sample tasks](docs/images/weekly-planner.webp)

## Plan your week

- **Schedule your time.** Switch between a Saturday–Friday week grid and daily views. Set work and break lengths (90 and 30 minutes by default), bedtime, wake time, and buffers before bed and after waking.
- **Turn plans into checklists.** Organize tasks by category in the Task Bank. Add several activities to one block and give each activity its own checklist.
- **Focus and review.** Start a Pomodoro from a block, then use Time Insights to compare scheduled work, recorded focus time, and completed blocks.
- **Reuse your routine.** Copy last week's plan or save a weekly template. Weeks with saved plans retain the schedule they were created with.

The planner supports English and Persian (RTL), Gregorian and Solar Hijri dates, and light and dark themes. It can be installed as a web app and works offline after the initial online load.

## Quick start

Open the hosted planner and start scheduling. Your data is saved in the current browser by default, with no sign-up required. To run it locally, serve the repository from its root with Python 3.

```sh
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000).

## فارسی

<div dir="rtl" lang="fa">

**تقویم شخصی** یک برنامه‌ریز هفتگی ۲۴ ساعته برای زمان‌بندی کارها، ساخت چک‌لیست و ثبت زمان تمرکز است.

- **برنامه‌ریزی روز و هفته.** بین نمای روزانه و جدول شنبه تا جمعه جابه‌جا شوید. مدت کار و استراحت (پیش‌فرض ۹۰ و ۳۰ دقیقه)، زمان خواب و بیداری و بازه‌های قبل و بعد از خواب قابل تنظیم‌اند.
- **چند فعالیت در یک بازه.** کارها را در بانک کارها دسته‌بندی کنید و برای هر فعالیت در یک بازه، چک‌لیست جداگانه بسازید.
- **تمرکز و مرور.** تایمر پومودورو را از داخل یک بازه شروع کنید و در گزارش زمان، برنامهٔ کاری، زمان تمرکز ثبت‌شده و بازه‌های تکمیل‌شده را ببینید.
- **استفادهٔ دوباره از برنامه.** برنامهٔ هفتهٔ قبل را کپی کنید یا آن را به‌عنوان الگو ذخیره کنید. ساعت‌بندی هفته‌هایی که قبلاً ذخیره شده‌اند حفظ می‌شود.

برنامه از رابط فارسی راست‌چین و انگلیسی، تقویم شمسی و میلادی و حالت روشن و تاریک پشتیبانی می‌کند. می‌توانید آن را به‌صورت وب‌اپ نصب کنید و پس از اولین بارگذاری آنلاین، آفلاین از آن استفاده کنید.

[برنامه را باز کنید](https://mrmahdiahmadi.github.io/personal_calendar/) یا طبق [راهنمای اجرای محلی](#quick-start) آن را روی رایانهٔ خود اجرا کنید. ثبت‌نام لازم نیست و داده‌ها به‌صورت پیش‌فرض در همان مرورگر ذخیره می‌شوند. پیش از پاک‌کردن داده‌های مرورگر یا تعویض دستگاه، از بخش **تنظیمات ← پشتیبان و پاکسازی** نسخهٔ JSON بگیرید.

### اتصال به Supabase

اگر می‌خواهید تقویم روی چند دستگاه همگام شود، این سه مرحله را انجام دهید.

اگر از قبل در مرورگر برنامه‌ای ثبت کرده‌اید و می‌خواهید آن را به یک پروژهٔ تازه منتقل کنید، پیش از اتصال از **تنظیمات ← پشتیبان و پاکسازی** خروجی JSON بگیرید. پس از اتصال، همان فایل را بازیابی کنید و در **همگام‌سازی ابری** روی **انتقال به ابر** بزنید.

1. در [داشبورد Supabase](https://supabase.com/dashboard) یک **New project** بسازید و صبر کنید تا آماده شود.
2. [فایل SQL راه‌اندازی](supabase/schema.sql) را باز کنید و از دکمهٔ **Raw** یا **Copy raw file** متن کامل را بردارید. در داشبورد پروژه، وارد **SQL Editor → New query** شوید، متن را بچسبانید و **Run** را بزنید. مقدار ستون `calendar_device_key` را از **Results** کپی و در جای امن ذخیره کنید. همین کلید را روی دستگاه‌های دیگر هم وارد می‌کنید.
3. در داشبورد پروژه روی **Connect** بزنید و **Project URL** و **Publishable key** (با پیشوند `sb_publishable_`) را بردارید. در [تقویم](https://mrmahdiahmadi.github.io/personal_calendar/) به **تنظیمات ← همگام‌سازی ابری** بروید، این دو مقدار و کلید مرحلهٔ ۲ را وارد کنید و **ذخیره و اتصال** را بزنید.

اگر قبلاً تقویم را به یک پروژهٔ Supabase متصل کرده‌اید، برای به‌روزرسانی ابتدا از داده‌ها نسخهٔ پشتیبان بگیرید و همان فایل SQL را در پروژهٔ فعلی اجرا کنید. کلید قبلی معتبر می‌ماند. کلیدهای مدیریتی Supabase را فقط در داشبورد نگه دارید.

</div>

## Storage and optional sync

Use **Settings → Backup & Data** to export or restore a JSON backup. Export a copy before clearing browser storage or moving to a different browser or device.

### Set up Supabase

Each browser connects to your own Supabase project. [راهنمای فارسی](#اتصال-به-supabase)

To move an existing browser calendar to a new Supabase project, export a JSON backup from **Settings → Backup & Data** before connecting. After connecting, restore the backup and choose **Upload to Cloud** in **Cloud Sync**.

1. In the [Supabase Dashboard](https://supabase.com/dashboard), choose **New project** and wait for it to be ready.
2. Open the [setup SQL file](supabase/schema.sql) and use **Raw** or **Copy raw file** to copy the entire file. In your project dashboard, open **SQL Editor → New query**, paste it, and click **Run**. In **Results**, copy the value in the `calendar_device_key` column and save it in your password manager. Use the same key on each device.
3. In your project dashboard, open **Connect** and copy the **Project URL** and **Publishable key** (starting with `sb_publishable_`). In the [planner](https://mrmahdiahmadi.github.io/personal_calendar/), open **Settings → Cloud Sync**, enter those two values and the calendar device key from step 2, then click **Save & Connect**.

To upgrade an existing calendar database, export and verify a backup, then run the same setup SQL in your current project. If you already have a calendar device key, keep using it. Keep administrative keys in the Supabase dashboard. JSON backups exclude connection settings.

### How sync handles edits and restores

- Edits queue locally and upload when you're online. The planner downloads changes at startup, on reconnect, or when you sync manually.
- A backup restores locally first. Open **Settings → Cloud Sync** to upload the restored copy explicitly or switch back to the cloud copy.
- If two devices edit the same block, the cloud copy and the queued local edit are preserved. Choosing the cloud copy places the previous local snapshot and its queued edits in the recovery section of the next JSON export.
- Older data without saved week schedules uses the settings available at migration time. Conflicting originals are kept for recovery.

## Tests

```sh
node --test tests/calendar.test.cjs
```
