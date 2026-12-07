/* =====================================================================
   Application Configuration & Constants (Bilingual Support)
   ===================================================================== */

const CONFIG = {
  // Local Storage Keys
  STORAGE_KEY: 'tb_weekly_planner_iran_v3',
  TAGS_KEY: 'tb_custom_tags_v4',
  TASKS_BANK_KEY: 'tb_shared_tasks_bank_v1',
  VIEW_KEY: 'tb_active_view_mode',
  THEME_KEY: 'tb_theme_preference',
  HIDE_BREAKS_KEY: 'tb_hide_breaks_preference',
  SUPABASE_CONFIG_KEY: 'tb_supabase_config',
  SETTINGS_KEY: 'tb_app_settings_v1',
  TEMPLATES_KEY: 'tb_weekly_templates_v1',
  DELETED_TASKS_KEY: 'tb_deleted_tasks_bank_v1',
  PENDING_SYNC_QUEUE_KEY: 'tb_pending_sync_queue_v1',
  WEEK_SCHEDULES_KEY: 'tb_week_schedules_v1',
  RECOVERY_KEY: 'tb_calendar_recovery_v1',
  RESTORE_PAUSED_KEY: 'tb_cloud_restore_paused_v1'
};

const DEFAULT_SETTINGS = {
  timezone: 'system',       // 'system' | any valid IANA tz string e.g. 'Asia/Tehran'
  calendarType: 'gregorian', // 'gregorian' | 'persian'
  language: 'en',           // 'en' | 'fa'
  workBlockMins: 90,        // valid range 10-180, step 5
  breakBlockMins: 30,       // valid range 5-60, step 5
  bedtime: '23:30',         // 'HH:mm' format
  wakeTime: '07:30',         // 'HH:mm' format
  beforeSleepMins: null,    // null uses the time left after work cycles
  afterWakeMins: 0
};

const DAYS_OF_WEEK = [
  { id: 'sat', nameEn: 'Saturday',  nameFa: 'شنبه',     shortEn: 'Sat', shortFa: 'ش' },
  { id: 'sun', nameEn: 'Sunday',    nameFa: 'یکشنبه',   shortEn: 'Sun', shortFa: 'ی' },
  { id: 'mon', nameEn: 'Monday',    nameFa: 'دوشنبه',   shortEn: 'Mon', shortFa: 'د' },
  { id: 'tue', nameEn: 'Tuesday',   nameFa: 'سه‌شنبه',  shortEn: 'Tue', shortFa: 'س' },
  { id: 'wed', nameEn: 'Wednesday', nameFa: 'چهارشنبه', shortEn: 'Wed', shortFa: 'چ' },
  { id: 'thu', nameEn: 'Thursday',  nameFa: 'پنج‌شنبه', shortEn: 'Thu', shortFa: 'پ' },
  { id: 'fri', nameEn: 'Friday',    nameFa: 'جمعه',     shortEn: 'Fri', shortFa: 'ج' },
];

// Helper to get localized day name
function getDayName(day) {
  if (!day) return '';
  return (typeof I18N !== 'undefined' && I18N.currentLang === 'fa') ? day.nameFa : day.nameEn;
}

// Add backward compatible .name getter
DAYS_OF_WEEK.forEach(d => {
  Object.defineProperty(d, 'name', {
    get() {
      return getDayName(this);
    }
  });
});

const DEFAULT_TAGS = [
  { id: 'misc',     name: 'General',            color: '#64748b' },
  { id: 'work',     name: 'Work & Projects',    color: '#2563eb' },
  { id: 'study',    name: 'Study & Learning',   color: '#059669' },
  { id: 'fitness',  name: 'Health & Fitness',   color: '#d97706' },
  { id: 'leisure',  name: 'Rest & Leisure',     color: '#9333ea' }
];

const DEFAULT_TASK_BANK = [
  { id: 'tsk-1', tagId: 'work',     title: 'Plan daily priorities & review action items', completed: false, completedAt: null },
  { id: 'tsk-2', tagId: 'work',     title: 'Deep focus on core task deliverables', completed: false, completedAt: null },
  { id: 'tsk-3', tagId: 'study',    title: 'Read chapter / learn new concept', completed: false, completedAt: null },
  { id: 'tsk-4', tagId: 'study',    title: 'Review notes & summarize key takeaways', completed: false, completedAt: null },
  { id: 'tsk-5', tagId: 'fitness',  title: 'Light walk, stretch or workout', completed: false, completedAt: null },
  { id: 'tsk-6', tagId: 'misc',     title: 'Clear inbox and organize workspace', completed: false, completedAt: null }
];

function formatMinutes(mins) {
  const normalized = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function parseTimeToMinutes(timeStr, defaultMins = 0) {
  if (typeof timeStr !== 'string') return defaultMins;
  const parts = timeStr.trim().split(':');
  if (parts.length < 2) return defaultMins;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (isNaN(h) || isNaN(m)) return defaultMins;
  return (((h * 60 + m) % 1440) + 1440) % 1440;
}

function minutesAwake(bedtime, wakeTime) {
  return (parseTimeToMinutes(bedtime) - parseTimeToMinutes(wakeTime) + 1440) % 1440;
}

function validSleepBuffers(beforeSleepMins, afterWakeMins, awakeMins) {
  const before = beforeSleepMins === null ? 0 : beforeSleepMins;
  return Number.isInteger(before) && before >= 0 &&
    Number.isInteger(afterWakeMins) && afterWakeMins >= 0 &&
    before + afterWakeMins <= awakeMins;
}

function generateScheduleDefinition(settings = typeof AppSettings === 'undefined' ? DEFAULT_SETTINGS : currentScheduleSettings()) {
  const { bedtime, wakeTime } = settings;
  const work = Number(settings.workBlockMins) > 0 ? Number(settings.workBlockMins) : DEFAULT_SETTINGS.workBlockMins;
  const rest = Number(settings.breakBlockMins) > 0 ? Number(settings.breakBlockMins) : DEFAULT_SETTINGS.breakBlockMins;
  const awakeDuration = minutesAwake(bedtime, wakeTime);
  const wakeMin = parseTimeToMinutes(wakeTime);
  let { beforeSleepMins = null, afterWakeMins = 0 } = settings;
  if (!validSleepBuffers(beforeSleepMins, afterWakeMins, awakeDuration)) {
    beforeSleepMins = null;
    afterWakeMins = 0;
  }

  const cycleEnd = awakeDuration - (beforeSleepMins ?? 0);
  const schedule = [];
  let offset = 0;
  let cycle = 1;

  function addBlock(type, durationMins, cycleNumber = null) {
    if (durationMins <= 0) return;
    const startMin = (wakeMin + offset) % 1440;
    offset += durationMins;
    const endMin = (wakeMin + offset) % 1440;
    schedule.push({
      blockIndex: schedule.length,
      type,
      cycleNumber,
      startMin,
      endMin,
      startTimeStr: formatMinutes(startMin),
      endTimeStr: formatMinutes(endMin),
      durationMins
    });
  }

  addBlock('wakeup', afterWakeMins);
  while (cycleEnd - offset >= work + rest) {
    addBlock('work', work, cycle);
    addBlock('break', rest, cycle);
    cycle++;
  }

  const remainder = cycleEnd - offset;
  if (beforeSleepMins === null) {
    if (remainder >= work) addBlock('work', work, cycle);
  } else {
    addBlock('work', Math.min(work, remainder), cycle);
    addBlock('break', cycleEnd - offset, cycle);
  }
  addBlock('winddown', awakeDuration - offset);
  addBlock('sleep', 1440 - awakeDuration);
  return schedule;
}

let SCHEDULE_METADATA = generateScheduleDefinition();

function getDefaultBlockTitle(meta) {
  if (typeof I18N !== 'undefined') {
    if (meta.type === 'work') {
      return I18N.t('cycle_work', { cycle: meta.cycleNumber, mins: meta.durationMins });
    } else if (meta.type === 'break') {
      return I18N.t('cycle_break', { cycle: meta.cycleNumber, mins: meta.durationMins });
    } else {
      return I18N.t('block_type_' + meta.type);
    }
  }
  if (meta.type === 'work') return `Cycle ${meta.cycleNumber}: Deep Work`;
  if (meta.type === 'break') return `Cycle ${meta.cycleNumber}: Rest & Recharge`;
  if (meta.type === 'wakeup') return 'After Waking';
  if (meta.type === 'winddown') return 'Wind-down & Day Review';
  if (meta.type === 'sleep') return 'Sleep & Recovery';
  return 'Block';
}
