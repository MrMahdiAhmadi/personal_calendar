/* =====================================================================
   Internationalization (i18n) Module: English & Persian Support
   ===================================================================== */

const I18N = {
  LANG_KEY: 'tb_lang_preference',
  currentLang: 'en', // 'en' | 'fa'

  translations: {
    en: {
      ui_short_title: "Planner",
      ui_block_count: "{count} blocks",
      ui_required_title: "Enter a task title.",
      ui_recovery_failed: "There is not enough browser storage to save the previous copy. Download a backup before retrying.",
      ui_close: "Close",
      ui_tag_color: "Category color",
      ui_session_ratio: "({done} of {total})",
      ui_edit: "Edit",
      ui_delete: "Delete",
      ui_category: "Category",
      ui_navigation: "Calendar navigation",
      ui_search_tasks: "Search tasks",
      ui_no_search_results: "No tasks match your search.",
      ui_task_title: "Task title",
      ui_destination: "Destination",
      ui_bank_destination: "Task bank · schedule later",
      ui_schedule_task: "Schedule task",
      ui_choose_block: "Choose a work block to schedule this task.",
      ui_unavailable_block: "The task or block is unavailable. Choose another block or save to the task bank.",
      ui_task_scheduled: "Task scheduled.",
      ui_reorder_task: "Reorder with ↑ and ↓, or drag",
      ui_display: "Calendar view",
      ui_week_tools: "Week tools",
      ui_next_block: "Next",
      ui_no_next: "No upcoming block",
      ui_empty_block: "Available",
      ui_past_blocks: "Earlier today",
      ui_done_blocks: "Work blocks done",
      ui_focus_start: "Start focus",
      ui_timer_details: "Open timer",
      block_type_work: "Work",
      block_type_break: "Break",
      edit_conflict: "This block or one of its tasks changed. Reopen the block to review the latest data.",
      ui_preview: "Preview restore",
      ui_restore_title: "Restore backup?",
      ui_restore_summary: "Browser calendar. Replace {currentWeeks} weeks, {currentTasks} tasks and {currentTemplates} templates with {weeks} weeks, {tasks} tasks and {templates} templates. The previous copy can be downloaded after restoring.",
      ui_restore_cloud: "Cloud sync will pause until you choose which copy to keep.",
      ui_recovery_download: "Download previous backup",
      ui_no_recovery: "No previous restore copy is available.",
      ui_invalid_json: "The backup is not valid JSON.",
      ui_clipboard_error: "Could not copy the backup.",
      ui_replace_week_title: "Replace this week’s plan?",
      ui_replace_week: "Destination: {week}. Replace {current} recorded blocks with {incoming} routine blocks. Current notes, assignments and timer records in that week will be replaced.",
      ui_paste_help: "Paste a JSON backup to see what will be restored.",
      ui_insights_no_data: "No elapsed planned blocks in this period.",
      ui_insights_no_tasks: "No assigned tasks in this period.",
      ui_insights_plan_total: "planned by category",
      ui_insights_period_week: "Selected week",
      ui_insights_period_month: "Selected week and 3 prior weeks",
      ui_insights_logged: "recorded with the timer",
      ui_insights_planned: "{time} planned",
      ui_insights_adherence_basis: "of {total} elapsed planned blocks",
      ui_tag_misc: "General",
      ui_tag_work: "Work & Projects",
      ui_tag_study: "Study & Learning",
      ui_tag_fitness: "Health & Fitness",
      ui_tag_leisure: "Rest & Leisure",
      app_title: "24-Hour Time Blocking Planner",
      app_subtitle: "Weekly ultradian cycle planner (90m work / 30m break) with shared task bank",
      tz_badge: "Timezone: {tz}",
      live_time_fetching: "Fetching current time...",
      cloud_local: "Local Storage",
      storage_ephemeral: "Browser storage is unavailable. Export a backup before closing this tab.",
      cloud_error: "Cloud sync failed. Unsent edits are kept on this device.",
      cloud_conflict: "Another device changed this block. Both copies are preserved.",
      cloud_restore_paused: "Cloud sync is paused. Choose what to do with this local copy in Cloud Sync.",
      settings_schedule_future: "Settings saved. Previously planned weeks keep their original times.",
      cloud_bad_config: "Enter an HTTPS project URL, a public key and a 64-character calendar device key.",
      cloud_setup_guide: "Set up your own Supabase project",
      cloud_device_key: "Calendar device key",
      cloud_device_hint: "Use the private key you generated for your own calendar database.",
      cloud_device_access: "This device key did not unlock the calendar. Check the key and the database setup.",
      cloud_use_server: "Keep cloud data and archive this copy",
      cloud_confirm_server: "Use the cloud copy? Your local copy and queued edits will be included under recovery in your next backup.",
      cloud_pending: "{count} pending edits",
      cloud_last_sync: "Last sync: {time}",
      backup_invalid: "The backup format is invalid. Your calendar was left intact.",
      backup_busy: "Wait for synchronization to finish before restoring.",
      today_add_task: "Add task today",
      today_no_work: "No work block remains today.",
      today_task_focus: "Enter your task in the checklist for this block.",
      cloud_connected: "Cloud (Connected)",
      cloud_syncing: "Syncing...",
      cloud_settings_title: "Supabase Cloud Database Settings",
      offline_badge: "Offline Mode",
      offline_tooltip: "No internet connection. Working fully offline from local cache.",
      tasks_hub_btn: "Task Bank",
      hide_breaks_btn: "Hide Breaks",
      show_breaks_btn: "Show Breaks",
      tags_btn: "Tags",
      backup_btn: "Backup & Restore",
      jump_active_btn: "Jump to Active Block",
      reset_btn: "Reset Data",
      theme_btn: "Toggle Theme",
      lang_switch_btn: "فارسی",
      settings_btn: "Settings",
      mobile_tools_btn: "Tools & Options",
      shortcuts_btn: "Keyboard Shortcuts (?)",

      // Shortcuts Modal
      shortcuts_modal_title: "Keyboard Shortcuts",
      shortcuts_view_weekly: "Weekly Matrix View",
      shortcuts_view_vert: "Daily Vertical View",
      shortcuts_view_horiz: "Daily Horizontal View",
      shortcuts_today: "Go to Today",
      shortcuts_jump: "Jump to Active Block",
      shortcuts_prev_next: "Prev / Next Week",
      shortcuts_bank: "Open Task Bank",
      shortcuts_close: "Close Modal",

      // Settings Modal
      settings_title: "Settings",
      settings_language: "Language",
      settings_calendar: "Calendar Type",
      settings_calendar_gregorian: "Gregorian",
      settings_calendar_persian: "Shamsi (Persian)",
      settings_block_durations: "Block Durations",
      settings_work_duration: "Work Block (min)",
      settings_break_duration: "Break Block (min)",
      settings_cycles_helper: "≈ {cycles} full cycles/day ({total} blocks, {hours} total)",
      settings_sleep_schedule: "Sleep & Wake Schedule",
      settings_bedtime: "Bedtime",
      settings_wake_time: "Wake-up Time",
      settings_sleep_helper: "{hours}h {mins}m sleep • {awake}h awake per day",
      settings_time_invalid: "Bedtime and wake-up time cannot be identical.",
      settings_work_invalid: "Work duration must be a multiple of 5 between 10 and 180 minutes.",
      settings_break_invalid: "Break duration must be a multiple of 5 between 5 and 60 minutes.",
      settings_timezone: "Timezone",
      settings_tz_system: "Use system timezone",
      settings_tz_custom: "Custom timezone",
      settings_tz_placeholder: "e.g. Asia/Tehran, America/New_York",
      settings_tz_invalid: "Invalid timezone identifier",
      settings_save: "Apply Settings",
      settings_tab_preferences: "Preferences",
      settings_tab_cloud: "Cloud Sync",
      settings_tab_backup: "Backup & Data",
      settings_tab_tags: "Category Tags",

      // Database Sync & Auto Sync
      sync_db_btn: "Sync Database",
      auto_sync_label: "Automatic Cloud Sync",
      auto_sync_desc: "Periodically sync schedule data with Supabase in the background. Default is 1 hour.",
      auto_sync_interval_label: "Interval:",
      auto_sync_disabled: "Disabled (Off)",
      auto_sync_mins: "{mins} minutes",
      auto_sync_hours: "{hours} hour(s)",
      toast_sync_manual_started: "Syncing database...",
      toast_sync_manual_success: "Database synced successfully ☁️",
      toast_sync_not_configured: "Supabase cloud database is not configured yet.",

      // Mobile Bottom Navigation
      nav_today: "Today",
      nav_week: "Week",
      nav_tasks: "Tasks",
      nav_insights: "Insights",

      // Time Insights
      insights_modal_title: "Time Insights & Analytics",
      insights_modal_sub: "Review deep work hours, category distribution, and schedule adherence",
      insights_period_week: "This Week",
      insights_period_month: "Last 4 Weeks",
      insights_deep_work: "Deep Work Completed",
      insights_hours_short: "hrs",
      insights_scheduled_total: "out of {hours} hrs planned work",
      insights_commitment: "Schedule Adherence",
      insights_blocks_ratio: "{done} of {total} awake blocks completed",
      insights_pomodoro_focus: "Pomodoro Focus",
      insights_pomodoro_mins: "{mins} active timer minutes logged",
      insights_tasks_done: "Tasks Completion",
      insights_tasks_ratio: "{done} of {total} assigned tasks completed",
      insights_overview_title: "Executive Summary",
      insights_overview_sub: "Key productivity and rhythm indicators",
      insights_distribution_title: "Time Distribution by Domain",
      insights_total_tracked: "total tracked",
      insights_cycles: "cycles",
      insights_completed_hours: "{hours} hrs completed",
      insights_no_data: "No categorized activity tracked for this period yet.",
      insights_tip_title: "Habit & Consistency Insight",
      insights_tip_high: "Outstanding momentum! You're completing over 70% of planned cycles. Keep this rhythm going.",
      insights_tip_encouragement: "Focus on closing 1-2 key deep work blocks each day to steadily raise your completion rate.",
      insights_btn: "Time Insights",

      // Week Controls
      prev_week: "Previous Week",
      next_week: "Next Week",
      current_week: "Current Week",
      this_week_btn: "This Week",
      weeks_later: "weeks later",
      weeks_ago: "weeks ago",
      copy_prev_week_btn: "Copy From Last Week",
      copy_prev_week_title: "Copy routine structure from previous week",
      templates_btn: "Templates",
      templates_btn_title: "Manage weekly routine templates",

      // Templates Modal
      templates_modal_title: "Weekly Routine Templates",
      templates_modal_sub: "Save and reuse full weekly structures for work, study, or travel",
      save_current_week_template_label: "Save Current Week as Template",
      template_name_ph: "e.g. Standard Work Week, Exam Prep...",
      save_template_btn: "Save Template",
      saved_templates_label: "Saved Templates",
      template_blocks_count: "{count} scheduled blocks",
      apply_template_btn: "Apply to Week",
      preview_template_btn: "Preview",
      delete_template_btn: "Delete",
      no_templates_msg: "No weekly templates saved yet. Customize a week and save it above!",
      template_created_at: "Created {date}",
      template_preview_title: "Template Preview: {name}",

      // View Modes
      view_weekly_matrix: "Weekly Matrix",
      view_daily_vertical: "Daily (Vertical)",
      view_daily_horizontal: "Daily (Horizontal)",

      // Active Banner
      active_block_label: "Active Block",
      active_now_badge: "NOW",
      calculating_time: "Calculating time...",
      completed_today: "Today:",
      completed_week: "This Week:",
      cycle_work: "Cycle {cycle}: Deep Work ({mins}m)",
      cycle_break: "Cycle {cycle}: Rest & Recharge ({mins}m)",
      block_type_sleep: "Sleep & Recovery",
      block_type_winddown: "Wind-down & Day Review",
      sleep_desc: "Night sleep & physiologic recovery",
      winddown_desc: "Evening wrap-up and preparing for sleep",
      sleep_tag_suffix: "Night Sleep",
      winddown_tag_suffix: "Wind-down",
      work_tag_suffix: "{mins}m Work",
      break_tag_suffix: "{mins}m Break",
      night_cycle_end: "End of night cycle",
      today_pill: "Today",
      time_col_header: "Time & Block",
      mins_short: "m",
      tasks_short: "tasks",

      // Status
      status_pending: "Planned",
      status_inprogress: "In Progress",
      status_completed: "Completed",
      status_skipped: "Skipped",
      quick_done: "Mark Done",
      quick_completed: "Done",

      // Block Modal
      modal_title_label: "Block Title / Focus Goal",
      modal_title_placeholder: "e.g., Feature development, reading sprint...",
      modal_tag_label: "Category Tag",
      modal_tag_config: "Configure Tags",
      modal_status_label: "Status",
      modal_opt_pending: "Planned ⚪",
      modal_opt_inprogress: "In Progress ⏳",
      modal_opt_completed: "Completed ✅",
      modal_opt_skipped: "Skipped ⛔",
      modal_shared_tasks_label: "Shared Tasks for this Tag",
      modal_shared_tasks_sub: "Check the tasks you want to tackle in this block",
      modal_manage_bank: "Manage Task Bank",
      modal_quick_task_ph: "Add new task for this tag...",
      modal_add_btn: "Add",
      modal_no_tasks_for_tag: "No tasks defined for this tag yet. Use the field above to add one!",
      modal_notes_label: "Notes & Output",
      modal_notes_placeholder: "Log key outcomes, links, or takeaways...",
      modal_cancel: "Cancel",
      modal_save: "Save Changes",
      modal_block_work_desc: "Cycle {cycle}: Deep Work Block ({mins} minutes)",
      modal_block_break_desc: "Cycle {cycle}: Rest & Recharge Block ({mins} minutes)",

      // Pomodoro Timer
      pomodoro_section_title: "Pomodoro Timer",
      pomodoro_focus: "Focus",
      pomodoro_short_break: "Short Break",
      pomodoro_long_break: "Long Break (Calendar)",
      pomodoro_start: "Start",
      pomodoro_pause: "Pause",
      pomodoro_resume: "Resume",
      pomodoro_reset: "Reset",
      pomodoro_session_done: "Focus session complete! Take a break 🎉",
      pomodoro_break_done: "Break over! Ready to focus? 💪",
      pomodoro_calendar_break_started: "Work block completed! Transitioning to calendar break: {title} ☕",
      pomodoro_calendar_break_desc: "Synchronized with next break block ({mins}m)",
      pomodoro_floating_open_block: "Open Block Details",
      pomodoro_notif_focus_title: "Focus Session Finished! 🍅",
      pomodoro_notif_focus_body: "Great job! Time to take a restful break.",
      pomodoro_notif_break_title: "Break Time Over! ⚡",
      pomodoro_notif_break_body: "Break is complete. Ready to dive into your next session?",
      pomodoro_active_other_block: "Timer running for block: {title}",
      pomodoro_switch_to_this_block: "Switch Timer to This Block",
      pomodoro_stats_label: "Focus in this block:",

      // Tasks Hub Modal
      hub_modal_title: "Shared Task Bank by Category",
      hub_modal_sub: "Tasks assigned to each category are accessible across all matching blocks",
      hub_all_tags: "Active Tasks",
      hub_archive_tab: "Archived / Done",
      hub_new_task_ph: "New task title for this category...",
      hub_add_task_btn: "Add Task",
      hub_summary_text: "Filtered Tasks",
      hub_summary_archive: "Archived Tasks",
      hub_restore_task: "Restore to Active",
      hub_completed_badge: "Completed",
      hub_empty_msg: "No tasks registered in this category yet. Add one using the form above.",
      hub_archive_empty_msg: "No completed or archived tasks yet.",
      hub_done_btn: "Done",
      toast_task_restored: "Task restored to active list.",
      toast_task_archived: "Task completed and archived.",

      // Tags Modal
      tags_modal_title: "Manage Custom Tags",
      tags_new_label: "Create New Tag:",
      tags_name_ph: "Tag name (e.g., Reading, Fitness, Project)",
      tags_save_btn: "Save",
      tags_existing_label: "Existing Tags:",
      tags_general_pill: "General",
      tags_done_btn: "Done",

      // Supabase Modal
      sb_modal_title: "Supabase Cloud Database",
      sb_modal_sub: "Store and sync your schedule in real-time across all your devices",
      sb_status_connected: "Connected & synced with Supabase cloud database",
      sb_status_syncing: "Syncing with cloud database...",
      sb_status_offline: "Offline / Waiting for Supabase Anon Key",
      sb_url_label: "Project Server URL (Project URL)",
      sb_key_label: "Project Public Key (Anon / Publishable Key)",
      sb_key_hint: "Found in your Supabase dashboard under Settings > API.",
      sb_migrate_card_title: "Migrate all current local data to Supabase",
      sb_migrate_card_sub: "Upload all your tags, tasks, and scheduled blocks to the cloud database in one click.",
      sb_migrate_btn: "Upload to Cloud",
      sb_close_btn: "Close",
      sb_save_btn: "Save & Connect",

      // Backup & Menu
      backup_export_json: "Download Backup (JSON)",
      backup_copy_json: "Copy Data to Clipboard",
      backup_import_json: "Upload Backup File (JSON)",
      backup_paste_json: "Paste Backup Text",
      reset_day_btn: "Clear Day's Schedule",
      reset_week_btn: "Clear Week's Schedule",
      clear_local_store_btn: "Clear Local Data Store",
      clear_local_store_desc: "Erase all cached blocks, tasks, tags and settings from this browser",
      clear_supabase_db_btn: "Clean Cloud Database (Supabase)",
      clear_supabase_db_desc: "Permanently delete all blocks, tasks, tags and templates from the remote cloud database",
      paste_modal_title: "Paste Backup (JSON)",
      paste_modal_sub: "Paste your exported JSON payload below to instantly restore all schedules and tasks:",
      paste_apply_btn: "Apply Data",

      // Confirmation Dialog
      confirm_dialog_title: "Confirm Action",
      confirm_dialog_msg: "Are you sure you want to proceed?",
      confirm_accept: "Confirm",
      confirm_cancel: "Cancel",
      confirm_reset_day_title: "Clear {day} Schedule",
      confirm_reset_day_msg: "Are you sure you want to reset all 24 time blocks for {day} to default?",
      confirm_reset_week_title: "Clear Full Week Schedule",
      confirm_reset_week_msg: "Notice: All blocks, tasks, and notes for all 7 days in this week will be reset. Proceed?",
      confirm_clear_local_store_title: "Clear All Local Data?",
      confirm_clear_local_store_msg: "⚠️ WARNING: This will permanently delete all your local time blocks, tasks, category tags, weekly templates, and custom settings from this device. Are you sure?",
      confirm_clear_supabase_db_title: "Clean Remote Cloud Database?",
      confirm_clear_supabase_db_msg: "⚠️ DANGER: This will permanently purge and wipe ALL data from your Supabase database (blocks, tasks, tags, templates, settings). This cannot be undone. Are you sure?",
      confirm_overwrite_copy_title: "Overwrite Current Week with Previous Week?",
      confirm_overwrite_copy_msg: "The current week already contains {count} scheduled blocks. Copying from previous week will replace them with a fresh, reset copy. Continue?",
      confirm_overwrite_template_title: "Apply Template to This Week?",
      confirm_overwrite_template_msg: "The current week already contains {count} scheduled blocks. Applying template '{name}' will overwrite them. Continue?",
      confirm_delete_template_title: "Delete Template?",
      confirm_delete_template_msg: "Are you sure you want to delete the template '{name}'?",

      // Toasts
      toast_block_saved: "Block changes saved.",
      toast_tag_added: "Tag '{name}' added.",
      toast_tag_deleted: "Tag deleted.",
      toast_task_added: "Task added to bank.",
      toast_task_deleted: "Task deleted.",
      toast_block_completed: "Block completed ✅",
      toast_block_reset: "Block reset.",
      toast_day_cleared: "Day's schedule cleared.",
      toast_week_cleared: "Week's schedule cleared.",
      toast_local_store_cleared: "Local data store completely cleared.",
      toast_supabase_db_cleared: "Cloud database completely cleaned.",
      toast_supabase_db_not_connected: "Supabase is not configured or offline.",
      toast_backup_downloaded: "Backup file downloaded.",
      toast_backup_copied: "Backup copied to clipboard.",
      toast_backup_restored: "Data restored successfully.",
      toast_cloud_synced: "Data synced with Supabase ☁️",
      toast_cloud_uploading: "Uploading local data to Supabase...",
      toast_cloud_upload_done: "All data successfully uploaded to Supabase! 🚀",
      toast_cloud_saved: "Settings saved. Connecting...",
      toast_cloud_offline: "Settings saved (offline mode).",
      toast_settings_saved: "Settings applied and saved.",
      toast_prev_week_copied: "Previous week routine copied successfully! 📋",
      toast_prev_week_empty: "Previous week has no scheduled blocks to copy.",
      toast_curr_week_empty: "Current week has no blocks to save as a template.",
      toast_template_saved: "Template '{name}' saved successfully! 💾",
      toast_template_applied: "Template '{name}' applied to current week! 🚀",
      toast_template_deleted: "Template deleted.",
      toast_template_name_required: "Please enter a template name."
    },

    fa: {
      ui_short_title: "تقویم",
      ui_block_count: "{count} بازه",
      ui_required_title: "عنوان کار را وارد کنید.",
      ui_recovery_failed: "فضای مرورگر برای نگه‌داشتن نسخهٔ قبلی کافی نیست. قبل از تلاش دوباره، بکاپ را دانلود کنید.",
      ui_close: "بستن",
      ui_tag_color: "رنگ دسته",
      ui_session_ratio: "({done} از {total})",
      ui_edit: "ویرایش",
      ui_delete: "حذف",
      ui_category: "دسته",
      ui_navigation: "ناوبری تقویم",
      ui_search_tasks: "جست‌وجوی کارها",
      ui_no_search_results: "کاری مطابق جست‌وجو پیدا نشد.",
      ui_task_title: "عنوان کار",
      ui_destination: "مقصد",
      ui_bank_destination: "بانک کارها · زمان‌بندی در آینده",
      ui_schedule_task: "زمان‌بندی کار",
      ui_choose_block: "برای زمان‌بندی کار، یک بازهٔ کاری انتخاب کنید.",
      ui_unavailable_block: "کار یا بازه در دسترس نیست. بازهٔ دیگری انتخاب کنید یا کار را در بانک ثبت کنید.",
      ui_task_scheduled: "کار زمان‌بندی شد.",
      ui_reorder_task: "جابه‌جایی با کلیدهای بالا و پایین یا کشیدن",
      ui_display: "نمای تقویم",
      ui_week_tools: "ابزارهای هفته",
      ui_next_block: "بعدی",
      ui_no_next: "بازهٔ دیگری در پیش نیست",
      ui_empty_block: "آزاد",
      ui_past_blocks: "بازه‌های گذشتهٔ امروز",
      ui_done_blocks: "بازه‌های کاری انجام‌شده",
      ui_focus_start: "شروع تمرکز",
      ui_timer_details: "باز کردن تایمر",
      block_type_work: "کار",
      block_type_break: "استراحت",
      edit_conflict: "این بازه یا یکی از کارهای آن تغییر کرده است. برای دیدن اطلاعات به‌روز، بازه را دوباره باز کنید.",
      ui_preview: "پیش‌نمایش بازیابی",
      ui_restore_title: "بکاپ بازیابی شود؟",
      ui_restore_summary: "تقویم این مرورگر. {currentWeeks} هفته، {currentTasks} کار و {currentTemplates} الگو با {weeks} هفته، {tasks} کار و {templates} الگوی بکاپ جایگزین می‌شوند. نسخهٔ قبلی بعد از بازیابی قابل دریافت است.",
      ui_restore_cloud: "همگام‌سازی ابری تا انتخاب نسخهٔ مورد نظر متوقف می‌شود.",
      ui_recovery_download: "دریافت بکاپ پیش از بازیابی",
      ui_no_recovery: "نسخه‌ای از پیش از بازیابی در دسترس نیست.",
      ui_invalid_json: "ساختار JSON بکاپ معتبر نیست.",
      ui_clipboard_error: "کپی بکاپ ناموفق بود.",
      ui_replace_week_title: "برنامهٔ این هفته جایگزین شود؟",
      ui_replace_week: "مقصد، {week} است. {current} بازهٔ ثبت‌شده با {incoming} بازهٔ الگو جایگزین می‌شوند. یادداشت‌ها، کارهای تخصیص‌یافته و زمان‌های تمرکز آن هفته جایگزین می‌شوند.",
      ui_paste_help: "برای دیدن پیش‌نمایش بازیابی، متن بکاپ JSON را جای‌گذاری کنید.",
      ui_insights_no_data: "در این دوره هنوز هیچ بازهٔ برنامه‌ریزی‌شده‌ای نگذشته است.",
      ui_insights_no_tasks: "در این دوره کاری به بازه‌ای اختصاص داده نشده است.",
      ui_insights_plan_total: "برنامه‌ریزی‌شده در دسته‌ها",
      ui_insights_period_week: "هفتهٔ انتخاب‌شده",
      ui_insights_period_month: "هفتهٔ انتخاب‌شده و ۳ هفتهٔ قبل",
      ui_insights_logged: "ثبت‌شده با تایمر",
      ui_insights_planned: "{time} برنامه‌ریزی‌شده",
      ui_insights_adherence_basis: "از {total} بازهٔ برنامه‌ریزی‌شدهٔ گذشته",
      ui_tag_misc: "عمومی",
      ui_tag_work: "کار و پروژه‌ها",
      ui_tag_study: "مطالعه و یادگیری",
      ui_tag_fitness: "سلامت و ورزش",
      ui_tag_leisure: "استراحت و تفریح",
      app_title: "پلنر هفتگی بلاک‌بندی ۲۴ ساعته",
      app_subtitle: "برنامه‌ریزی شنبه تا جمعه با بانک تسک مشترک بر اساس هر تگ",
      tz_badge: "منطقه زمانی: {tz}",
      live_time_fetching: "در حال دریافت زمان...",
      cloud_local: "محلی (لوکال)",
      storage_ephemeral: "ذخیرهٔ مرورگر در دسترس نیست. پیش از بستن این تب بکاپ بگیرید.",
      cloud_error: "همگام‌سازی ناموفق بود. تغییرات ارسال‌نشده روی این دستگاه باقی ماندند.",
      cloud_conflict: "این بلوک روی دستگاه دیگری تغییر کرده است. هر دو نسخه حفظ شده‌اند.",
      cloud_restore_paused: "همگام‌سازی متوقف شده است. در تنظیمات ابری مشخص کنید کدام نسخه را می‌خواهید.",
      settings_schedule_future: "تنظیمات ذخیره شد. ساعت هفته‌های برنامه‌ریزی‌شده حفظ می‌شود.",
      cloud_bad_config: "آدرس HTTPS پروژه، کلید عمومی و کلید ۶۴ کاراکتری تقویم را وارد کنید.",
      cloud_setup_guide: "راهنمای راه‌اندازی Supabase شخصی",
      cloud_device_key: "کلید اتصال تقویم",
      cloud_device_hint: "کلید خصوصی‌ای را وارد کنید که برای دیتابیس تقویم خودتان ساخته‌اید.",
      cloud_device_access: "دسترسی با این کلید برقرار نشد. کلید و راه‌اندازی دیتابیس را بررسی کنید.",
      cloud_use_server: "استفاده از نسخهٔ ابری و بایگانی این نسخه",
      cloud_confirm_server: "نسخهٔ ابری بارگیری شود؟ نسخهٔ محلی و تغییرات ارسال‌نشده در بخش بازیابی بکاپ بعدی می‌مانند.",
      cloud_pending: "{count} تغییر در انتظار ارسال",
      cloud_last_sync: "آخرین همگام‌سازی: {time}",
      backup_invalid: "ساختار فایل پشتیبان معتبر نیست. تقویم فعلی حفظ شد.",
      backup_busy: "پیش از بازیابی، صبر کنید همگام‌سازی تمام شود.",
      today_add_task: "افزودن کار برای امروز",
      today_no_work: "بلوک کاری دیگری برای امروز باقی نمانده است.",
      today_task_focus: "کار را در چک‌لیست همین بلوک وارد کنید.",
      cloud_connected: "ابری (متصل)",
      cloud_syncing: "همگام‌سازی...",
      cloud_settings_title: "تنظیمات پایگاه داده ابری سوپابیس",
      offline_badge: "حالت آفلاین",
      offline_tooltip: "عدم اتصال به اینترنت. برنامه به صورت کاملاً آفلاین اجرا می‌شود.",
      tasks_hub_btn: "بانک تسک‌ها",
      hide_breaks_btn: "مخفی‌سازی استراحت‌ها",
      show_breaks_btn: "نمایش مجدد استراحت‌ها",
      tags_btn: "برچسب‌ها",
      backup_btn: "پشتیبان‌گیری و انتقال داده",
      jump_active_btn: "پرش به بلاک فعال",
      reset_btn: "حذف و پاکسازی دیتا",
      theme_btn: "تغییر تم رنگی",
      lang_switch_btn: "English",
      settings_btn: "تنظیمات",
      mobile_tools_btn: "ابزارها و تنظیمات",
      shortcuts_btn: "کلیدهای میانبر کیبورد (?)",

      // Shortcuts Modal
      shortcuts_modal_title: "کلیدهای میانبر کیبورد",
      shortcuts_view_weekly: "نمای ماتریس هفتگی",
      shortcuts_view_vert: "نمای روزانه (عمودی)",
      shortcuts_view_horiz: "نمای روزانه (افقی)",
      shortcuts_today: "پرش به امروز",
      shortcuts_jump: "پرش به بلاک فعال در ایران",
      shortcuts_prev_next: "هفته قبل / هفته بعد",
      shortcuts_bank: "باز کردن بانک تسک‌ها",
      shortcuts_close: "بستن پنجره",

      // Settings Modal
      settings_title: "تنظیمات",
      settings_language: "زبان",
      settings_calendar: "نوع تقویم",
      settings_calendar_gregorian: "میلادی",
      settings_calendar_persian: "شمسی",
      settings_block_durations: "مدت زمان بلاک‌ها",
      settings_work_duration: "بلاک کار (دقیقه)",
      settings_break_duration: "بلاک استراحت (دقیقه)",
      settings_cycles_helper: "تقریباً {cycles} چرخه کامل در روز ({total} بلاک، مجموعاً {hours})",
      settings_sleep_schedule: "تنظیمات زمان خواب و بیداری",
      settings_bedtime: "ساعت خواب",
      settings_wake_time: "ساعت بیداری",
      settings_sleep_helper: "{hours} ساعت و {mins} دقیقه خواب • {awake} ساعت بیداری مفید در روز",
      settings_time_invalid: "ساعت خواب و بیداری نمی‌توانند یکسان باشند.",
      settings_work_invalid: "مدت زمان کار باید مضربی از ۵ بین ۱۰ تا ۱۸۰ دقیقه باشد.",
      settings_break_invalid: "مدت زمان استراحت باید مضربی از ۵ بین ۵ تا ۶۰ دقیقه باشد.",
      settings_timezone: "منطقه زمانی",
      settings_tz_system: "استفاده از تایم‌زون سیستم",
      settings_tz_custom: "تایم‌زون دلخواه",
      settings_tz_placeholder: "مثلاً Asia/Tehran یا America/New_York",
      settings_tz_invalid: "تایم‌زون نامعتبر",
      settings_save: "اعمال تنظیمات",
      settings_tab_preferences: "تنظیمات عمومی",
      settings_tab_cloud: "همگام‌سازی ابری",
      settings_tab_backup: "پشتیبان و پاکسازی",
      settings_tab_tags: "برچسب‌ها",

      // Database Sync & Auto Sync
      sync_db_btn: "همگام‌سازی دیتابیس",
      auto_sync_label: "همگام‌سازی خودکار دیتابیس",
      auto_sync_desc: "همگام‌سازی دوره‌ای و خودکار اطلاعات با سوپابیس در پس‌زمینه (پیش‌فرض: هر ۱ ساعت یک بار).",
      auto_sync_interval_label: "فاصله زمانی:",
      auto_sync_disabled: "غیرفعال (خاموش)",
      auto_sync_mins: "{mins} دقیقه",
      auto_sync_hours: "{hours} ساعت",
      toast_sync_manual_started: "در حال همگام‌سازی با دیتابیس...",
      toast_sync_manual_success: "دیتابیس با موفقیت همگام‌سازی شد ☁️",
      toast_sync_not_configured: "پایگاه داده ابری هنوز متصل نشده است.",

      // Mobile Bottom Navigation
      nav_today: "امروز",
      nav_week: "هفته",
      nav_tasks: "بانک تسک",
      nav_insights: "گزارش و تحلیل",

      // Time Insights
      insights_modal_title: "گزارش و تحلیل زمان (Time Insights)",
      insights_modal_sub: "تحلیل ساعت‌های کار عمیق، سهم حوزه‌ها و نرخ تعهد به برنامه",
      insights_period_week: "این هفته",
      insights_period_month: "۴ هفتهٔ اخیر",
      insights_deep_work: "کار عمیق انجام‌شده",
      insights_hours_short: "ساعت",
      insights_scheduled_total: "از مجموع {hours} ساعت کار برنامه‌ریزی‌شده",
      insights_commitment: "نرخ تعهد به برنامه",
      insights_blocks_ratio: "{done} از {total} بلاک فعال تکمیل شده",
      insights_pomodoro_focus: "تمرکز ثبت‌شده پومودورو",
      insights_pomodoro_mins: "{mins} دقیقه زمان متمرکز با تایمر",
      insights_tasks_done: "نرخ انجام تسک‌ها",
      insights_tasks_ratio: "{done} از {total} تسک انتساب‌داده شده",
      insights_overview_title: "خلاصه عملکرد",
      insights_overview_sub: "شاخص‌های کلیدی بهره‌وری و ریتم اولترادیان",
      insights_distribution_title: "توزیع زمان بر اساس حوزه‌ها (تگ‌ها)",
      insights_total_tracked: "کل زمان ثبت‌شده",
      insights_cycles: "چرخه",
      insights_completed_hours: "{hours} ساعت انجام‌شده",
      insights_no_data: "هنوز اطلاعاتی برای این دوره ثبت نشده است.",
      insights_tip_title: "تحلیل ریتم و پیوستگی",
      insights_tip_high: "فوق‌العاده! بیش از ۷۰٪ چرخه‌های برنامه‌ریزی‌شده را به سرانجام رسانده‌اید. این ریتم عالی را حفظ کنید.",
      insights_tip_encouragement: "تلاش کنید هر روز حداقل ۱ تا ۲ بلاک کار عمیق را به وضعیت تکمیل برسانید تا پیوستگی‌تان ارتقا یابد.",
      insights_btn: "گزارش و تحلیل",

      // Week Controls
      prev_week: "هفته قبل",
      next_week: "هفته بعد",
      current_week: "هفته جاری",
      this_week_btn: "پرش به هفته جاری",
      weeks_later: "هفته بعد",
      weeks_ago: "هفته قبل",
      copy_prev_week_btn: "کپی از هفته قبل",
      copy_prev_week_title: "کپی کردن ساختار و شالوده روتین از هفته قبل",
      templates_btn: "الگوهای روتین",
      templates_btn_title: "مدیریت و بارگذاری قالب‌های روتین هفتگی",

      // Templates Modal
      templates_modal_title: "سیستم الگوهای روتین هفتگی (Templates)",
      templates_modal_sub: "ذخیره و بارگذاری آسان ساختار هفته (هفته کاری، امتحانات، سفر و...)",
      save_current_week_template_label: "ذخیره ساختار این هفته به عنوان الگو",
      template_name_ph: "مثال: هفته عادی کاری، هفته امتحانات، هفته سفر...",
      save_template_btn: "ذخیره الگو",
      saved_templates_label: "الگوهای ذخیره‌شده",
      template_blocks_count: "{count} بلوک برنامه‌ریزی‌شده",
      apply_template_btn: "اعمال روی این هفته",
      preview_template_btn: "پیش‌نمایش",
      delete_template_btn: "حذف",
      no_templates_msg: "هنوز الگویی ذخیره نشده است. یک هفته را پر کنید و با فرم بالا ذخیره نمایید!",
      template_created_at: "ثبت در {date}",
      template_preview_title: "پیش‌نمایش الگو: {name}",

      // View Modes
      view_weekly_matrix: "ماتریس هفتگی",
      view_daily_vertical: "روزانه (عمودی)",
      view_daily_horizontal: "روزانه (افقی)",

      // Active Banner
      active_block_label: "بلاک فعال",
      active_now_badge: "اکنون",
      calculating_time: "در حال محاسبه زمان...",
      completed_today: "تکمیل شده امروز:",
      completed_week: "کل هفته:",
      cycle_work: "سیکل {cycle}: کار متمرکز ({mins} دقیقه)",
      cycle_break: "سیکل {cycle}: استراحت و تنفس ({mins} دقیقه)",
      block_type_sleep: "خواب و ریکاوری شبانه",
      block_type_winddown: "آرامش قبل از خواب و جمع‌بندی روز",
      sleep_desc: "بازه خواب شبانه و ریکاوری فیزیولوژیک",
      winddown_desc: "جمع‌بندی کارهای روز و آمادگی برای خواب آرام",
      sleep_tag_suffix: "خواب شبانه",
      winddown_tag_suffix: "آرامش شبانه",
      work_tag_suffix: "کار {mins} دقیقه",
      break_tag_suffix: "استراحت {mins} دقیقه",
      night_cycle_end: "پایان چرخه شبانه",
      today_pill: "امروز",
      time_col_header: "ساعت و بلاک",
      mins_short: "د",
      tasks_short: "تسک",

      // Status
      status_pending: "برنامه‌ریزی",
      status_inprogress: "درحال انجام",
      status_completed: "تکمیل",
      status_skipped: "رد شده",
      quick_done: "ثبت انجام",
      quick_completed: "انجام شد",

      // Block Modal
      modal_title_label: "عنوان / هدف اصلی بلاک",
      modal_title_placeholder: "مثال: پیگیری تسک‌های پروژه، ماژول فروش...",
      modal_tag_label: "برچسب حوزه (تگ)",
      modal_tag_config: "تنظیم تگ‌ها",
      modal_status_label: "وضعیت بلاک",
      modal_opt_pending: "برنامه‌ریزی شده ⚪",
      modal_opt_inprogress: "در حال انجام ⏳",
      modal_opt_completed: "تکمیل شده ✅",
      modal_opt_skipped: "صرف‌نظر شده ⛔",
      modal_shared_tasks_label: "تسک‌های مشترک این تگ",
      modal_shared_tasks_sub: "تسک‌هایی که می‌خواهید در این بلاک انجام شوند را تیک بزنید",
      modal_manage_bank: "مدیریت بانک تسک‌ها",
      modal_quick_task_ph: "تعریف تسک جدید برای این تگ...",
      modal_add_btn: "افزودن",
      modal_no_tasks_for_tag: "تسکی برای این تگ تعریف نشده است. می‌توانید با فیلد بالا یکی بسازید!",
      modal_notes_label: "یادداشت و خروجی این بازه",
      modal_notes_placeholder: "ثبت دستاوردها، لینک‌ها، یا نکات مهم این بلاک...",
      modal_cancel: "انصراف",
      modal_save: "ذخیره تغییرات",
      modal_block_work_desc: "سیکل {cycle}: بلوک تمرکز و کار عمیق ({mins} دقیقه)",
      modal_block_break_desc: "سیکل {cycle}: بلوک استراحت و تنفس ({mins} دقیقه)",

      // Pomodoro Timer
      pomodoro_section_title: "تایمر پومودورو",
      pomodoro_focus: "تمرکز",
      pomodoro_short_break: "استراحت کوتاه",
      pomodoro_long_break: "استراحت طولانی (تقویم)",
      pomodoro_start: "شروع",
      pomodoro_pause: "توقف",
      pomodoro_resume: "ادامه",
      pomodoro_reset: "ریست",
      pomodoro_session_done: "جلسه تمرکز تموم شد! بریم استراحت 🎉",
      pomodoro_break_done: "استراحت تموم شد! آماده‌ای؟ 💪",
      pomodoro_calendar_break_started: "سیکل کاری تمام شد! ورود به بلوک استراحت تقویم: {title} ☕",
      pomodoro_calendar_break_desc: "همگام با بلوک استراحت بعدی تقویم ({mins} دقیقه)",
      pomodoro_floating_open_block: "مشاهده جزئیات بلوک",
      pomodoro_notif_focus_title: "پایان بازه تمرکز! 🍅",
      pomodoro_notif_focus_body: "خسته نباشی! وقت استراحت و ریکاوری است.",
      pomodoro_notif_break_title: "پایان زمان استراحت! ⚡",
      pomodoro_notif_break_body: "استراحت تمام شد. آماده شروع چرخه بعدی تمرکز هستی؟",
      pomodoro_active_other_block: "تایمر برای بلوک دیگری فعال است: {title}",
      pomodoro_switch_to_this_block: "انتقال تایمر به این بلوک",
      pomodoro_stats_label: "تمرکز در این بلاک:",

      // Tasks Hub Modal
      hub_modal_title: "بانک تسک‌های مشترک حوزه‌ها",
      hub_modal_sub: "تسک‌های هر حوزه در تمام بلاک‌های دارای آن تگ در دسترس خواهند بود",
      hub_all_tags: "تسک‌های فعال",
      hub_archive_tab: "آرشیو شده‌ها / انجام‌شده",
      hub_new_task_ph: "عنوان تسک جدید برای این حوزه...",
      hub_add_task_btn: "افزودن تسک",
      hub_summary_text: "نمایش تسک‌های فیلترشده",
      hub_summary_archive: "تسک‌های آرشیو و تکمیل‌شده",
      hub_restore_task: "بازگردانی به تسک‌های فعال",
      hub_completed_badge: "انجام شد",
      hub_empty_msg: "تسکی در این حوزه ثبت نشده است. از فرم بالا تسک جدید اضافه کنید.",
      hub_archive_empty_msg: "هیچ تسک تکمیل یا آرشیو‌شده‌ای وجود ندارد.",
      hub_done_btn: "تأیید و بستن",
      toast_task_restored: "تسک به لیست کارهای فعال بازگردانده شد.",
      toast_task_archived: "تسک انجام و به آرشیو منتقل شد.",

      // Tags Modal
      tags_modal_title: "مدیریت برچسب‌های رنگی",
      tags_new_label: "تعریف برچسب جدید:",
      tags_name_ph: "عنوان برچسب (مثلا: پادکست، ورزش)",
      tags_save_btn: "ثبت",
      tags_existing_label: "برچسب‌های موجود:",
      tags_general_pill: "عمومی",
      tags_done_btn: "تأیید و بستن",

      // Supabase Modal
      sb_modal_title: "پایگاه داده ابری Supabase",
      sb_modal_sub: "ذخیره‌سازی و همگام‌سازی لحظه‌ای برنامه‌ها و تسک‌ها در فضای ابری",
      sb_status_connected: "متصل و همگام با دیتابیس سوپابیس",
      sb_status_syncing: "در حال همگام‌سازی...",
      sb_status_offline: "آفلاین / در انتظار تنظیم کلید Anon Key",
      sb_url_label: "آدرس سرور پروژه (Project URL)",
      sb_key_label: "کلید عمومی پروژه (Anon / Publishable Key)",
      sb_key_hint: "این کلید در داشبورد Supabase بخش Settings > API قابل مشاهده است.",
      sb_migrate_card_title: "انتقال تمام داده‌های محلی فعلی به سوپابیس",
      sb_migrate_card_sub: "تمام تگ‌ها، تسک‌ها و بلاک‌های ذخیره‌شده را یکجا به ابر منتقل کنید.",
      sb_migrate_btn: "انتقال به ابر",
      sb_close_btn: "بستن",
      sb_save_btn: "ذخیره و اتصال",

      // Backup & Menu
      backup_export_json: "دانلود فایل پشتیبان (JSON)",
      backup_copy_json: "کپی داده‌ها در کلیپ‌بورد",
      backup_import_json: "بارگذاری فایل پشتیبان (JSON)",
      backup_paste_json: "وارد کردن متن پشتیبان",
      reset_day_btn: "حذف برنامه این روز",
      reset_week_btn: "حذف برنامه کل هفته",
      clear_local_store_btn: "حذف کل دیتای لوکال اپلیکیشن",
      clear_local_store_desc: "پاک کردن کامل تمام بلاک‌ها، تسک‌ها، تگ‌ها و تنظیمات ذخیره شده روی این مرورگر",
      clear_supabase_db_btn: "پاکسازی کامل دیتابیس ابری (Supabase)",
      clear_supabase_db_desc: "حذف دائم تمام جداول و داده‌ها از پایگاه داده ابری Supabase",
      paste_modal_title: "وارد کردن متن پشتیبان (JSON)",
      paste_modal_sub: "متن خروجی ذخیره‌شده را در کادر زیر قرار دهید تا اطلاعات و تسک‌ها فوراً بازیابی شوند:",
      paste_apply_btn: "اعمال اطلاعات",

      // Confirmation Dialog
      confirm_dialog_title: "تأیید عملیات",
      confirm_dialog_msg: "آیا از انجام این عملیات اطمینان دارید؟",
      confirm_accept: "تأیید",
      confirm_cancel: "انصراف",
      confirm_reset_day_title: "حذف برنامه {day}",
      confirm_reset_day_msg: "آیا مطمئن هستید که می‌خواهید تمام ۲۴ بلاک زمانی روز «{day}» را به حالت پیش‌فرض و خالی بازنشانی کنید؟",
      confirm_reset_week_title: "حذف کل برنامه هفته",
      confirm_reset_week_msg: "توجه: با این کار تمام تسک‌ها، عناوین و وضعیت‌های هر ۷ روز در این هفته پاک خواهند شد. آیا ادامه می‌دهید؟",
      confirm_clear_local_store_title: "پاکسازی کل دیتای لوکال؟",
      confirm_clear_local_store_msg: "⚠️ هشدار: با این کار تمامی برنامه‌های ثبت‌شده، تسک‌ها، دسته‌بندی‌ها، الگوها و تنظیمات ذخیره‌شده در این مرورگر به طور کامل پاک می‌شوند. آیا اطمینان دارید؟",
      confirm_clear_supabase_db_title: "پاکسازی دیتابیس ابری Supabase؟",
      confirm_clear_supabase_db_msg: "⚠️ اخطار جدی: تمام داده‌های ثبت‌شده در پایگاه داده ابری Supabase شامل برنامه‌ها، تسک‌ها، تگ‌ها و الگوها برای همیشه حذف خواهند شد و قابل بازگشت نیستند. آیا ادامه می‌دهید؟",
      confirm_overwrite_copy_title: "جایگزینی با برنامه هفته قبل؟",
      confirm_overwrite_copy_msg: "هفته جاری دارای {count} بلوک دارای اطلاعات است. با کپی از هفته قبل، ساختار روتین هفته گذشته با وضعیت سفید جایگزین خواهد شد. آیا ادامه می‌دهید؟",
      confirm_overwrite_template_title: "بارگذاری الگو روی هفته جاری؟",
      confirm_overwrite_template_msg: "هفته جاری در حال حاضر دارای {count} بلوک دارای اطلاعات است. بارگذاری الگوی «{name}» اطلاعات جاری را بازنویسی می‌کند. آیا تأیید می‌کنید؟",
      confirm_delete_template_title: "حذف الگوی هفتگی؟",
      confirm_delete_template_msg: "آیا مطمئن هستید که می‌خواهید الگوی «{name}» را حذف کنید؟",

      // Toasts
      toast_block_saved: "اطلاعات بلاک ذخیره شد.",
      toast_tag_added: "برچسب «{name}» افزوده شد.",
      toast_tag_deleted: "برچسب حذف شد.",
      toast_task_added: "تسک جدید به بانک اضافه شد.",
      toast_task_deleted: "تسک حذف شد.",
      toast_block_completed: "بلاک تکمیل شد ✅",
      toast_block_reset: "وضعیت بازنشانی شد.",
      toast_day_cleared: "اطلاعات روز پاکسازی شد.",
      toast_week_cleared: "برنامه کل هفته پاکسازی شد.",
      toast_local_store_cleared: "کل داده‌های محلی برنامه با موفقیت پاک شد.",
      toast_supabase_db_cleared: "تمام اطلاعات دیتابیس ابری با موفقیت پاکسازی شد.",
      toast_supabase_db_not_connected: "اتصال با Supabase برقرار نیست یا تنظیم نشده است.",
      toast_backup_downloaded: "فایل پشتیبان دانلود شد.",
      toast_backup_copied: "متن پشتیبان در کلیپ‌بورد کپی شد.",
      toast_backup_restored: "اطلاعات با موفقیت بازیابی شد.",
      toast_cloud_synced: "داده‌ها با سوپابیس همگام شدند ☁️",
      toast_cloud_uploading: "در حال انتقال داده‌های محلی به سوپابیس...",
      toast_cloud_upload_done: "تمام اطلاعات با موفقیت به سوپابیس منتقل شدند! 🚀",
      toast_cloud_saved: "تنظیمات ذخیره شد. در حال اتصال...",
      toast_cloud_offline: "تنظیمات ذخیره شد (حالت آفلاین).",
      toast_settings_saved: "تنظیمات با موفقیت اعمال و ذخیره شد.",
      toast_prev_week_copied: "روتین هفته قبل با موفقیت کپی شد! 📋",
      toast_prev_week_empty: "هفته قبل فاقد اطلاعات یا بلوک زمان‌بندی‌شده برای کپی است.",
      toast_curr_week_empty: "در این هفته هیچ بلوک زمان‌بندی‌شده‌ای برای ذخیره به عنوان الگو وجود ندارد.",
      toast_template_saved: "الگوی «{name}» با موفقیت ذخیره شد! 💾",
      toast_template_applied: "الگوی «{name}» با موفقیت روی هفته جاری اعمال شد! 🚀",
      toast_template_deleted: "الگو حذف شد.",
      toast_template_name_required: "لطفاً عنوانی برای الگو وارد کنید."
    }
  },

  init() {
    let savedLang = null;
    if (typeof AppSettings !== 'undefined' && AppSettings.get) {
      savedLang = AppSettings.get('language');
    }
    if (!savedLang) {
      savedLang = localStorage.getItem(this.LANG_KEY);
    }
    if (savedLang && (savedLang === 'en' || savedLang === 'fa')) {
      this.currentLang = savedLang;
    } else {
      this.currentLang = 'en';
    }
    if (typeof AppSettings !== 'undefined' && AppSettings.set) {
      AppSettings.set('language', this.currentLang);
    }
    this.applyLanguage(this.currentLang);
  },

  t(key, params = {}) {
    const dict = this.translations[this.currentLang] || this.translations.en;
    let str = dict[key] || this.translations.en[key] || key;
    Object.keys(params).forEach(p => {
      str = str.replace(new RegExp(`\\{${p}\\}`, 'g'), () => typeof params[p] === 'number' ? this.digits(params[p]) : params[p]);
    });
    return str;
  },

  digits(value) {
    const text = String(value);
    return this.currentLang === 'fa' ? text.replace(/[0-9]/g, digit => '۰۱۲۳۴۵۶۷۸۹'[digit]) : text;
  },

  tagName(tag) {
    const original = DEFAULT_TAGS.find(entry => entry.id === tag.id);
    return original?.name === tag.name ? this.t('ui_tag_' + tag.id) : tag.name;
  },

  toggleLanguage() {
    // Kept as no-op or fallback
    const nextLang = this.currentLang === 'en' ? 'fa' : 'en';
    this.setLanguage(nextLang);
  },

  setLanguage(lang) {
    this.currentLang = lang;
    if (typeof AppSettings !== 'undefined' && AppSettings.set) {
      AppSettings.set('language', lang);
    }
    localStorage.setItem(this.LANG_KEY, lang);
    this.applyLanguage(lang);

    // Refresh dynamic views
    if (typeof populateTagsDropdowns === 'function') populateTagsDropdowns();
    if (typeof renderCustomTagsList === 'function') renderCustomTagsList();
    if (typeof renderTasksHubFilterTabs === 'function') renderTasksHubFilterTabs();
    if (typeof renderDayTabs === 'function') renderDayTabs();
    if (typeof renderCurrentView === 'function') renderCurrentView();
    if (typeof updateHideBreaksUI === 'function') updateHideBreaksUI();
    if (typeof updateLiveIranTicker === 'function') updateLiveIranTicker();
    if (typeof updateTimezoneBadge === 'function') updateTimezoneBadge();
  },

  applyLanguage(lang) {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = (lang === 'fa') ? 'rtl' : 'ltr';

    // Update static DOM elements with data-i18n
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      el.textContent = this.t(key);
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      el.placeholder = this.t(key);
    });

    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      el.title = this.t(key);
    });

    document.querySelectorAll('[data-i18n-label]').forEach(el => {
      el.setAttribute('aria-label', this.t(el.dataset.i18nLabel));
    });

    // Language switch button label
    const switchBtn = document.getElementById('langSwitchLabel');
    if (switchBtn) {
      switchBtn.textContent = lang === 'en' ? 'فارسی' : 'English';
    }

    // Update header timezone badge
    if (typeof updateTimezoneBadge === 'function') {
      updateTimezoneBadge();
    }
  }
};
