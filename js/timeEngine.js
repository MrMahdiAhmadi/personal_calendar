/* =====================================================================
   Time Engine & Live Clock (Configurable Timezone & Calendar)
   ===================================================================== */

function getCurrentTime(now = new Date()) {
  const timeZone = (typeof AppSettings !== 'undefined' && AppSettings.getTimezone)
    ? AppSettings.getTimezone()
    : (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric'
  });

  const parts = formatter.formatToParts(now);
  const vals = {};
  parts.forEach(p => vals[p.type] = p.value);

  const hours = parseInt(vals.hour, 10);
  const minutes = parseInt(vals.minute, 10);
  const seconds = parseInt(vals.second, 10);
  const totalMinutesOfDay = (hours * 60) + minutes;

  const mapWeekDay = {
    'Sat': 'sat', 'Sun': 'sun', 'Mon': 'mon',
    'Tue': 'tue', 'Wed': 'wed', 'Thu': 'thu', 'Fri': 'fri'
  };
  const todayDayId = mapWeekDay[vals.weekday] || 'sat';
  const todayIranDayId = todayDayId; // alias for backwards compatibility

  const persianFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  const gregorianFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const persianDateStr = persianFormatter.format(now);
  const gregorianDateStr = gregorianFormatter.format(now);

  return {
    now,
    hours,
    minutes,
    seconds,
    totalMinutesOfDay,
    timeString: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
    persianDateStr,
    gregorianDateStr,
    englishDateStr: gregorianDateStr, // alias for backwards compatibility
    todayDayId,
    todayIranDayId,
    timeZone
  };
}

// Backward compatibility alias
function getIranTime() {
  return getCurrentTime();
}

function updateTimezoneBadge() {
  const badge = document.getElementById('headerTimezoneBadge');
  if (!badge) return;

  const activeTz = (typeof AppSettings !== 'undefined' && AppSettings.getTimezone)
    ? AppSettings.getTimezone()
    : (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');

  if (typeof I18N !== 'undefined' && I18N.t) {
    badge.textContent = I18N.t('tz_badge', { tz: activeTz });
  } else {
    badge.textContent = `Timezone: ${activeTz}`;
  }
}

const DAY_MILLISECONDS = 86400000;

function isCalendarWeekKey(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const date = new Date(`${key}T00:00:00Z`);
  return date.getUTCDay() === 6 && date.toISOString().slice(0, 10) === key;
}

function getWeekKey(offset = 0, now = new Date()) {
  const timeZone = AppSettings.getTimezone();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: 'numeric', day: 'numeric'
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const wallDate = new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)));
  wallDate.setUTCDate(wallDate.getUTCDate() - (wallDate.getUTCDay() + 1) % 7 + offset * 7);
  return wallDate.toISOString().slice(0, 10);
}

function legacyWeekDate(key, dayId) {
  const match = /^w-(\d{4})-(\d{1,2})$/.exec(key);
  const day = DAYS_OF_WEEK.findIndex(entry => entry.id === dayId);
  if (!match || day < 0 || Number(match[2]) < 1 || Number(match[2]) > 54) return null;
  const date = new Date(Date.UTC(Number(match[1]), 0, 1));
  date.setUTCDate(1 - date.getUTCDay() + (Number(match[2]) - 1) * 7 + (day + 6) % 7);
  return date;
}

function weekKeyForLegacyDay(key, dayId) {
  if (isCalendarWeekKey(key)) return key;
  const date = legacyWeekDate(key, dayId);
  if (!date) return null;
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 1) % 7);
  return date.toISOString().slice(0, 10);
}

function formatWeekDates(weekKey) {
  const start = new Date(`${weekKey}T00:00:00Z`);
  const end = new Date(start.getTime() + 6 * DAY_MILLISECONDS);
  const formatter = new Intl.DateTimeFormat(I18N.currentLang === 'fa' ? 'fa-IR' : 'en-CA', {
    timeZone: 'UTC', calendar: AppSettings.get('calendarType') === 'persian' ? 'persian' : 'gregory', dateStyle: 'medium'
  });
  return typeof formatter.formatRange === 'function'
    ? formatter.formatRange(start, end)
    : `${formatter.format(start)} – ${formatter.format(end)}`;
}

function formatCalendarDay(weekKey, dayId) {
  const offset = DAYS_OF_WEEK.findIndex(day => day.id === dayId);
  const date = new Date(Date.parse(weekKey) + offset * DAY_MILLISECONDS);
  return new Intl.DateTimeFormat(I18N.currentLang === 'fa' ? 'fa-IR' : 'en-CA', {
    timeZone: 'UTC', calendar: AppSettings.get('calendarType') === 'persian' ? 'persian' : 'gregory',
    month: 'short', day: 'numeric'
  }).format(date);
}

function formatTimeRange(meta, isolate = false) {
  const range = I18N.digits(`${meta.startTimeStr} – ${meta.endTimeStr}`);
  return isolate ? '\u2066' + range + '\u2069' : range;
}

function getTaskDestinations(time, weekKey, days = 1) {
  const dayIndex = DAYS_OF_WEEK.findIndex(day => day.id === time.todayDayId);
  return Array.from({ length: days }, (_, offset) => {
    const index = dayIndex + offset;
    const targetWeek = index < 7 ? weekKey : new Date(Date.parse(weekKey) + 7 * DAY_MILLISECONDS).toISOString().slice(0, 10);
    const dayId = DAYS_OF_WEEK[index % 7].id;
    const schedule = getWeekSchedule(targetWeek);
    return schedule.filter(meta => meta.type === 'work' &&
      (offset > 0 || (blockScheduleStart(meta, schedule) < 1440 &&
        blockScheduleStart(meta, schedule) + meta.durationMins > time.totalMinutesOfDay)))
      .map(meta => ({ weekKey: targetWeek, dayId, meta }));
  }).flat();
}

function blockScheduleStart(meta, schedule) {
  return meta.startMin + (meta.startMin < schedule[0].startMin ? 1440 : 0);
}

function getActiveCalendarBlock(time = getCurrentTime(), currentWeek = getWeekKey()) {
  const today = DAYS_OF_WEEK.findIndex(day => day.id === time.todayDayId);
  if (today < 0) return null;
  for (const daysAgo of [1, 0]) {
    const dayId = DAYS_OF_WEEK[(today - daysAgo + 7) % 7].id;
    const weekKey = today === 0 && daysAgo
      ? new Date(Date.parse(currentWeek) - 7 * DAY_MILLISECONDS).toISOString().slice(0, 10)
      : currentWeek;
    const schedule = getWeekSchedule(weekKey);
    const minutes = daysAgo * 1440 + time.totalMinutesOfDay;
    const meta = schedule.find(block => {
      const start = blockScheduleStart(block, schedule);
      return start <= minutes && minutes < start + block.durationMins;
    });
    if (meta) return { weekKey, dayId, meta };
  }
  return null;
}

function updateLiveIranTicker() {
  const currentTime = getCurrentTime();
  const timeEl = document.getElementById('iranLiveTime');
  const dateEl = document.getElementById('iranLiveDate');
  const persianCalendar = AppSettings.get('calendarType') === 'persian';
  updateTimezoneBadge();

  if (timeEl) timeEl.textContent = I18N.digits(currentTime.timeString);
  if (dateEl) dateEl.textContent = persianCalendar ? currentTime.persianDateStr : currentTime.gregorianDateStr;

  const currentWeek = getWeekKey(0, currentTime.now);
  const active = getActiveCalendarBlock(currentTime, currentWeek);
  renderOverviewBlock(document.getElementById('activeBlockBadge'), active);
  const schedule = getWeekSchedule(currentWeek);
  const nextMeta = schedule.find(block => {
    const start = blockScheduleStart(block, schedule);
    return start > currentTime.totalMinutesOfDay;
  });
  const next = nextMeta ? { weekKey: currentWeek, dayId: currentTime.todayDayId, meta: nextMeta }
    : getTaskDestinations(currentTime, currentWeek, 2).find(target => target.dayId !== currentTime.todayDayId);
  renderOverviewBlock(document.getElementById('nextBlockBadge'), next);

  const action = document.getElementById('todayActiveAction');
  if (action) {
    action.hidden = !active;
    const timerIsActive = typeof pomodoroState !== 'undefined' && (pomodoroState.isRunning || pomodoroState.isPaused);
    action.textContent = I18N.t(active?.meta.type === 'work' ? (timerIsActive ? 'ui_timer_details' : 'ui_focus_start') : 'ui_edit');
  }
  refreshActiveRingInViews(active);
  refreshOpenBlockChecklist(currentTime, currentWeek);
}

function getBlockDisplayTitle(block) {
  if (block?.title) return block.title;
  const checklist = block?.blockTasks || {};
  const ids = new Set([...(block?.taskOrder || []), ...Object.keys(checklist)]);
  for (const id of ids) {
    if (!checklist[id]?.assigned || checklist[id].completed) continue;
    const task = sharedTasksBank.find(entry => entry.id === id);
    if (task) return task.title;
  }
  return getBlockTagIds(block).filter(id => id !== 'misc').map(id => I18N.tagName(getTagById(id))).join(' · ');
}

function renderOverviewBlock(element, target) {
  if (!element) return;
  let label = I18N.t('ui_no_next');
  let time = '';
  if (target) {
    const { weekKey, dayId, meta } = target;
    label = getBlockDisplayTitle(weeksData[weekKey]?.[dayId]?.[meta.blockIndex]) || I18N.t('block_type_' + meta.type);
    time = formatTimeRange(meta);
  }
  const content = `<span class="overview-title" dir="auto">${escapeHtml(label)}</span>` +
    (time ? `<span class="overview-time" dir="ltr">${time}</span>` : '');
  if (element.dataset.rendered === content) return;
  element.dataset.rendered = content;
  element.innerHTML = content;
}

function refreshActiveRingInViews(target) {
  const old = document.querySelector('.active-block-current');
  const next = target && getWeekKey(weekOffset) === target.weekKey
    ? document.querySelector(`.block-element[data-day="${target.dayId}"][data-index="${target.meta.blockIndex}"]`) : null;
  if (old === next) return;
  old?.classList.remove('active-block-current');
  old?.removeAttribute('aria-current');
  next?.classList.add('active-block-current');
  next?.setAttribute('aria-current', 'time');
}
function scrollToCurrentBlock() {
  const currentTime = getCurrentTime();
  if (weekOffset !== 0) {
    weekOffset = 0;
    selectedDayId = currentTime.todayIranDayId;
    renderDayTabs();
    renderCurrentView();
  }

  setTimeout(() => {
    const active = document.querySelector('.active-block-current');
    if (active) {
      active.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      showToast(I18N.t('night_cycle_end'));
    }
  }, 100);
}
