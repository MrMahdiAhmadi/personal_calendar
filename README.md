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

[برنامه را باز کنید](https://mrmahdiahmadi.github.io/personal_calendar/) یا طبق [راهنمای اجرای محلی](#quick-start) آن را روی رایانهٔ خود اجرا کنید. ثبت‌نام لازم نیست و داده‌ها به‌صورت پیش‌فرض در همان مرورگر ذخیره می‌شوند. پیش از پاک‌کردن داده‌های مرورگر یا تعویض دستگاه، از بخش **تنظیمات ← پشتیبان و پاکسازی** نسخهٔ JSON بگیرید. برای اتصال چند دستگاه، [راهنمای همگام‌سازی با Supabase](#storage-and-optional-sync) را ببینید.

</div>

## Storage and optional sync

Use **Settings → Backup & Data** to export or restore a JSON backup. Export a copy before clearing browser storage or moving to a different browser or device.

### Set up Supabase

Each browser connects directly to your own Supabase project. Run the SQL scripts in your project's SQL Editor. Before upgrading an existing database, export and verify a backup. If migrations 001 and 002 are already in place, go straight to step 4.

1. For a new database, run [the base schema](supabase/schema.sql). Then apply [migration 001](supabase/migrations/001_calendar_data.sql) if it hasn't already been run.
2. Generate a private calendar device key and its SHA-256 hash. Save the device key in your password manager.

   ```sh
   device_key=$(openssl rand -hex 32)
   printf '%s\n' "$device_key"
   printf '%s' "$device_key" | shasum -a 256
   ```

3. Copy the hash from the first field of the last command's output. Fill it into the commented `set_config` statement at the top of [migration 002](supabase/migrations/002_calendar_device_access.sql), uncomment the statement, and run it together with the migration. The database stores the hash and requires the matching device key for calendar access. To rotate access, rerun migration 002 with the new hash and update each browser.
4. If the database was created with an older schema, apply [migration 003](supabase/migrations/003_block_activities.sql) to sync multiple activities per block. The current base schema already includes this field.
5. In each browser, enter your project URL, its **publishable** key, and your private calendar device key under **Settings → Cloud Sync**. Keep administrative keys in the Supabase dashboard. Connection settings are excluded from JSON backups.

### How sync handles edits and restores

- Edits queue locally and upload when you're online. The planner downloads changes at startup, on reconnect, or when you sync manually.
- A backup restores locally first. Open **Settings → Cloud Sync** to upload the restored copy explicitly or switch back to the cloud copy.
- If two devices edit the same block, the cloud copy and the queued local edit are preserved. Choosing the cloud copy places the previous local snapshot and its queued edits in the recovery section of the next JSON export.
- Older data without saved week schedules uses the settings available at migration time. Conflicting originals are kept for recovery.

## Tests

```sh
node --test tests/calendar.test.cjs
```
