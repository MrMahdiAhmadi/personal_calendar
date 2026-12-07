/* =====================================================================
   Time Engine & Live Clock (Configurable Timezone & Calendar)
   ===================================================================== */

function getCurrentTime() {
  const now = new Date();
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
  const isPersian = typeof AppSettings !== 'undefined' && AppSettings.get('calendarType') === 'persian';

  // Ensure header timezone badge is updated with the active timezone
  updateTimezoneBadge();

  if (timeEl) timeEl.textContent = currentTime.timeString;
  if (dateEl) dateEl.textContent = isPersian ? currentTime.persianDateStr : currentTime.gregorianDateStr;

  const activeTarget = getActiveCalendarBlock(currentTime);
  const activeIndex = activeTarget?.meta.blockIndex ?? -1;
  const activeBadge = document.getElementById('activeBlockBadge');
  if (activeBadge) {
    if (activeIndex !== -1) {
      const meta = activeTarget.meta;
      const isWork = meta.type === 'work';
      const isSleep = meta.type === 'sleep';
      const isWinddown = meta.type === 'winddown';
      const todayDayObj = DAYS_OF_WEEK.find(d => d.id === activeTarget.dayId);

      const curWeekKey = activeTarget.weekKey;
      const dayData = (weeksData[curWeekKey] && weeksData[curWeekKey][activeTarget.dayId]) || {};
      const blockData = dayData[activeIndex] || {};
      const title = blockData.title || getDefaultBlockTitle(meta);

      let tagSuffix = '';
      let badgeStyle = 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-300';
      let iconHtml = '';

      if (isSleep) {
        tagSuffix = I18N.t('sleep_tag_suffix');
        badgeStyle = 'bg-slate-800 text-indigo-200 border border-indigo-700/50';
        iconHtml = '<i data-lucide="moon" class="w-3 h-3 text-indigo-300"></i>';
      } else if (isWinddown) {
        tagSuffix = I18N.t('winddown_tag_suffix');
        badgeStyle = 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300';
        iconHtml = '<i data-lucide="sunset" class="w-3 h-3 text-amber-500"></i>';
      } else if (isWork) {
        tagSuffix = I18N.t('work_tag_suffix', { mins: meta.durationMins });
        badgeStyle = 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-300';
        iconHtml = '<i data-lucide="briefcase" class="w-3 h-3 text-indigo-500"></i>';
      } else {
        tagSuffix = I18N.t('break_tag_suffix', { mins: meta.durationMins });
        badgeStyle = 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300';
        iconHtml = '<i data-lucide="coffee" class="w-3 h-3 text-emerald-500"></i>';
      }

      activeBadge.innerHTML = `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${badgeStyle}">
          ${iconHtml}
          <span>${todayDayObj.name} | ${meta.startTimeStr} - ${meta.endTimeStr}</span>
        </span>
        <span class="truncate max-w-[220px] font-semibold">${escapeHtml(title)}</span>
        <span class="text-xs text-slate-400 font-normal">(${tagSuffix})</span>
      `;
    } else {
      activeBadge.innerHTML = `<span class="text-slate-400 font-normal">${I18N.t('night_cycle_end')}</span>`;
    }
  }

  refreshActiveRingInViews(activeTarget?.dayId, activeIndex, activeTarget?.weekKey);
}

function refreshActiveRingInViews(todayDayId, activeIndex, activeWeek) {
  const isCurrentWeek = getWeekKey(weekOffset) === activeWeek;

  document.querySelectorAll('.block-element').forEach(el => {
    el.classList.remove('active-block-current', 'ring-4', 'ring-indigo-500/80', 'pulse-ring', 'border-indigo-500');
    const existingBadge = el.querySelector('.active-now-badge-container');
    if (existingBadge) {
      existingBadge.remove();
    }

    if (isCurrentWeek) {
      const elDay = el.getAttribute('data-day');
      const elIdx = parseInt(el.getAttribute('data-index'), 10);
      if (elDay === todayDayId && elIdx === activeIndex) {
        el.classList.add('active-block-current');

        const badgeContainer = document.createElement('div');
        badgeContainer.className = 'active-now-badge-container flex items-center justify-end';
        const badgeText = (typeof I18N !== 'undefined' && I18N.t) ? I18N.t('active_now_badge') : 'NOW';
        badgeContainer.innerHTML = `
          <span class="active-now-badge">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-300"></span>
            <span>${badgeText}</span>
          </span>
        `;

        const topRow = el.querySelector('.flex.items-center.justify-between') ||
                       el.querySelector('.flex.items-start.justify-between') ||
                       el.firstElementChild;
        if (topRow) {
          topRow.appendChild(badgeContainer);
        } else {
          el.prepend(badgeContainer);
        }
      }
    }
  });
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
