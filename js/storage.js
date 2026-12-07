/* =====================================================================
   Safe Storage Engine & App State Manager
   ===================================================================== */

const SafeStorage = {
  memoryStore: {},
  getItem(key) {
    if (Object.hasOwn(this.memoryStore, key)) return this.memoryStore[key];
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key, value) {
    try {
      window.localStorage.setItem(key, value);
      delete this.memoryStore[key];
      return true;
    } catch {
      this.memoryStore[key] = String(value);
      return false;
    }
  }
};

const AppSettings = {
  _data: { ...DEFAULT_SETTINGS },

  load() {
    try {
      const saved = localStorage.getItem(CONFIG.SETTINGS_KEY);
      if (saved) this._data = { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
    } catch(e) {}
    return this;
  },

  save() {
    try {
      localStorage.setItem(CONFIG.SETTINGS_KEY, JSON.stringify(this._data));
    } catch(e) {}
  },

  get(key) { return this._data[key]; },

  set(key, value) {
    this._data[key] = value;
    this.save();
  },

  getTimezone() {
    const tz = this._data.timezone;
    if (!tz || tz === 'system') {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      } catch (e) {
        return 'UTC';
      }
    }
    return tz;
  }
};

/* Application State */
let customTags = [];
let sharedTasksBank = []; // Array of { id, tagId, title, completed, completedAt }
let weeklyTemplates = []; // Array of { id, name, createdAt, blocksData }
let weekOffset = 0;
let selectedDayId = 'sat';
let currentViewMode = 'weekly';
let hideBreaks = false;
let activeHubFilterTag = 'all';

// Blocks store the first category as tagId so existing blocks still open as before.
let weeksData = {};

let weekSchedules = {};
let scheduleCache = new Map();

function currentScheduleSettings() {
  return {
    workBlockMins: AppSettings.get('workBlockMins'),
    breakBlockMins: AppSettings.get('breakBlockMins'),
    bedtime: AppSettings.get('bedtime'),
    wakeTime: AppSettings.get('wakeTime'),
    beforeSleepMins: AppSettings.get('beforeSleepMins'),
    afterWakeMins: AppSettings.get('afterWakeMins')
  };
}

function normalizeScheduleSettings(value) {
  if (!value || typeof value !== 'object') return null;
  const { workBlockMins, breakBlockMins, bedtime, wakeTime,
    beforeSleepMins = DEFAULT_SETTINGS.beforeSleepMins,
    afterWakeMins = DEFAULT_SETTINGS.afterWakeMins } = value;
  const validTime = time => typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
  if (!Number.isInteger(workBlockMins) || workBlockMins < 10 || workBlockMins > 180 ||
      !Number.isInteger(breakBlockMins) || breakBlockMins < 5 || breakBlockMins > 60 ||
      !validTime(bedtime) || !validTime(wakeTime) || bedtime === wakeTime ||
      !validSleepBuffers(beforeSleepMins, afterWakeMins, minutesAwake(bedtime, wakeTime))) return null;
  return { workBlockMins, breakBlockMins, bedtime, wakeTime, beforeSleepMins, afterWakeMins };
}

function getWeekSchedule(weekKey) {
  const config = weekSchedules[weekKey];
  if (!config) return SCHEDULE_METADATA;
  const signature = JSON.stringify(config);
  if (!scheduleCache.has(signature)) {
    scheduleCache.set(signature, generateScheduleDefinition(config));
  }
  return scheduleCache.get(signature);
}

function saveWeekSchedules() {
  SafeStorage.setItem(CONFIG.WEEK_SCHEDULES_KEY, JSON.stringify(weekSchedules));
}

function getBlockTagIds(block) {
  const additional = Array.isArray(block?.additionalTagIds) ? block.additionalTagIds : [];
  return [...new Set([block?.tagId || 'misc', ...additional])];
}

function hasBlockPlan(block) {
  return !!block && (Boolean(block.title?.trim() || block.notes?.trim()) ||
    getBlockTagIds(block).some(id => id !== 'misc') ||
    Object.values(block.blockTasks || {}).some(task => task.assigned));
}

function isRecordedBlock(block) {
  return !!(block?.title || block?.notes || block?.updatedAt ||
    (block?.status && block.status !== 'pending') || getBlockTagIds(block).some(id => id !== 'misc') ||
    Object.keys(block?.blockTasks || {}).length || block?.pomodoro?.sessions || block?.pomodoro?.totalFocusMinutes);
}

function recordWeekSchedule(weekKey) {
  if (!isCalendarWeekKey(weekKey) || weekSchedules[weekKey]) return;
  weekSchedules[weekKey] = currentScheduleSettings();
  saveWeekSchedules();
  PendingSyncManager.enqueue({
    type: 'save_week_schedule', key: weekKey, data: weekSchedules[weekKey]
  });
}

function convertLegacyWeeks(source, fallbackSchedule) {
  const calendar = {};
  const recovery = [];
  const schedule = {};
  for (const key of Object.keys(source).sort((a, b) => Number(isCalendarWeekKey(b)) - Number(isCalendarWeekKey(a)))) {
    for (const [day, blocks] of Object.entries(source[key])) {
      const target = weekKeyForLegacyDay(key, day);
      for (const [index, block] of Object.entries(blocks)) {
        if (!isRecordedBlock(block)) continue;
        if (!target || calendar[target]?.[day]?.[index]) {
          recovery.push({ weekKey: key, dayId: day, blockIndex: index, block });
          continue;
        }
        ((calendar[target] ??= {})[day] ??= {})[index] = block;
        schedule[target] = weekSchedules[target] || fallbackSchedule;
      }
    }
  }
  return { calendar, recovery, schedule };
}

function readRecovery() {
  try { return JSON.parse(SafeStorage.getItem(CONFIG.RECOVERY_KEY) || '[]'); }
  catch { return []; }
}

function recordRecovery(entry) {
  const previous = readRecovery();
  const entries = entry.reason === 'before-cloud-download'
    ? previous.filter(item => item.reason !== entry.reason) : previous;
  return SafeStorage.setItem(CONFIG.RECOVERY_KEY, JSON.stringify([...entries, entry]));
}

function restorePausesCloud() {
  return SafeStorage.getItem(CONFIG.RESTORE_PAUSED_KEY) === 'yes';
}

let activeModalTarget = null; // { weekKey, dayId, blockIndex }
let pendingConfirmAction = null;

function loadAppData() {
  // 1. Tags
  try {
    const storedTags = SafeStorage.getItem(CONFIG.TAGS_KEY);
    customTags = storedTags ? JSON.parse(storedTags) : [...DEFAULT_TAGS];
  } catch (e) {
    customTags = [...DEFAULT_TAGS];
  }

  // 2. Shared Tasks Bank
  try {
    const storedTasks = SafeStorage.getItem(CONFIG.TASKS_BANK_KEY);
    const parsedTasks = storedTasks ? JSON.parse(storedTasks) : [...DEFAULT_TASK_BANK];
    sharedTasksBank = parsedTasks.map(t => ({
      ...t,
      completed: !!t.completed,
      completedAt: t.completedAt || null
    }));
  } catch (e) {
    sharedTasksBank = [...DEFAULT_TASK_BANK];
  }

  // 3. Master blocks data
  try {
    const storedData = SafeStorage.getItem(CONFIG.STORAGE_KEY);
    weeksData = storedData ? JSON.parse(storedData) : {};
    weekSchedules = JSON.parse(SafeStorage.getItem(CONFIG.WEEK_SCHEDULES_KEY) || '{}');
    const converted = convertLegacyWeeks(weeksData, currentScheduleSettings());
    weeksData = converted.calendar;
    weekSchedules = { ...weekSchedules, ...converted.schedule };
    if (converted.recovery.length) recordRecovery({ reason: 'legacy-week-collision', entries: converted.recovery });
    SafeStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(weeksData));
    saveWeekSchedules();
    convertLegacyQueue();
  } catch (e) {
    weeksData = {};
  }

  // 3.5 Weekly Templates
  try {
    const storedTemplates = SafeStorage.getItem(CONFIG.TEMPLATES_KEY);
    weeklyTemplates = storedTemplates ? JSON.parse(storedTemplates) : [];
  } catch (e) {
    weeklyTemplates = [];
  }

  // 4. Preferences
  hideBreaks = SafeStorage.getItem(CONFIG.HIDE_BREAKS_KEY) === 'true';
  const savedView = SafeStorage.getItem(CONFIG.VIEW_KEY);
  if (savedView && ['weekly', 'daily-vertical', 'daily-horizontal'].includes(savedView)) {
    currentViewMode = savedView;
  } else if (window.innerWidth < 768) {
    // Default to daily vertical on mobile screens for a vastly better touch experience
    currentViewMode = 'daily-vertical';
  }

  const savedTheme = SafeStorage.getItem(CONFIG.THEME_KEY);
  if (savedTheme === 'light') {
    document.documentElement.classList.remove('dark');
  } else {
    document.documentElement.classList.add('dark');
  }

  const currentTime = typeof getCurrentTime === 'function' ? getCurrentTime() : getIranTime();
  selectedDayId = currentTime.todayIranDayId;
  ensureWeekStructure(getWeekKey(weekOffset));


}

/* =====================================================================
   Pending Offline Sync Manager
   Ensures that only intentional, unsent offline modifications get pushed
   to Supabase, preventing old local cache from resurrecting ghost items.
   ===================================================================== */
const PendingSyncManager = {
  generation: 0,
  timer: null,
  syncing: false,
  lastSuccess: null,

  getQueue() {
    try {
      const raw = JSON.parse(SafeStorage.getItem(CONFIG.PENDING_SYNC_QUEUE_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  },

  saveQueue(queue) {
    const saved = SafeStorage.setItem(CONFIG.PENDING_SYNC_QUEUE_KEY, JSON.stringify(queue));
    if (!saved && queue.length && !this.warnedAboutStorage) {
      this.warnedAboutStorage = true;
      if (typeof showToast === 'function') showToast(I18N.t('storage_ephemeral'));
    } else if (saved) {
      this.warnedAboutStorage = false;
    }
  },

  enqueue(action) {
    this.enqueueAll([action]);
  },

  enqueueAll(actions) {
    this.generation++;
    const queue = this.getQueue();
    this.saveQueue([...queue, ...actions.map(action => ({
      ...action,
      id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`
    }))]);
    if (SupabaseSync.isConfigured && navigator.onLine && this.timer === null) {
      this.timer = setTimeout(() => {
        this.timer = null;
        triggerDatabaseSync(false, false);
      }, 300);
    }
  },

  clear() {
    this.generation++;
    this.saveQueue([]);
  },

  async flush() {
    // Assign IDs to legacy queue entries before awaiting a network response.
    if (this.getQueue().some(action => !action.id)) {
      this.saveQueue(this.getQueue().map(action => ({
        ...action,
        id: action.id || (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`)
      })));
    }
    while (this.getQueue().length) {
      const action = this.getQueue()[0];
      const data = action.data;
      switch (action.type) {
        case 'upsert_tag': await SupabaseSync.upsertTag(data); break;
        case 'delete_tag': await SupabaseSync.deleteTag(data.id); break;
        case 'upsert_task': await SupabaseSync.upsertTask(data); break;
        case 'delete_task': await SupabaseSync.deleteTask(data.id); break;
        case 'upsert_block': {
          const updatedAt = await SupabaseSync.upsertBlock(data.weekKey, data.dayId, data.blockIndex, data.block, action.id);
          const local = weeksData[data.weekKey]?.[data.dayId]?.[data.blockIndex];
          if (local && updatedAt) {
            local.updatedAt = updatedAt;
            SafeStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(weeksData));
          }
          const following = this.getQueue().filter(item => item.id !== action.id);
          for (const item of following) {
            if (['upsert_block', 'delete_block'].includes(item.type) && item.key === action.key && updatedAt) {
              if (item.type === 'delete_block') item.data.updatedAt = updatedAt;
              else item.data.block.updatedAt = updatedAt;
            }
          }
          this.saveQueue(following);
          continue;
        }
        case 'upsert_template': await SupabaseSync.upsertTemplate(data); break;
        case 'delete_template': await SupabaseSync.deleteTemplate(data.id); break;
        case 'upsert_settings': await SupabaseSync.upsertSettings(data); break;
        case 'save_week_schedule': await SupabaseSync.saveWeekSchedule(action.key, data); break;
        case 'delete_block': await SupabaseSync.deleteBlock(data); break;
        default: throw new Error('Unsupported pending edit');
      }
      // Preserve edits added while the request was in flight.
      this.saveQueue(this.getQueue().filter(item => item.id !== action.id));
    }
  }
};

function convertLegacyQueue() {
  const mapped = [];
  for (const action of PendingSyncManager.getQueue()) {
    const { data } = action;
    if (!data?.weekKey || isCalendarWeekKey(data.weekKey)) {
      mapped.push(action);
      continue;
    }
    if (action.type === 'upsert_block' || action.type === 'delete_block') {
      const weekKey = weekKeyForLegacyDay(data.weekKey, data.dayId);
      if (weekKey) {
        mapped.push({ ...action, key: `${weekKey}-${data.dayId}-${data.blockIndex}`, data: { ...data, weekKey } });
        continue;
      }
    }
    // Legacy resets spanned a Sunday-first week. Archive their intent instead of deleting
    // records from a different collection of days when connecting to the new schema.
    recordRecovery({ reason: 'legacy-pending-action', action });
  }
  PendingSyncManager.saveQueue(mapped);
}

function queueBlock(weekKey, dayId, blockIndex, block) {
  PendingSyncManager.enqueue({
    type: 'upsert_block',
    key: `${weekKey}-${dayId}-${blockIndex}`,
    data: { weekKey, dayId, blockIndex, block }
  });
}

function blockRemovalAction(weekKey, dayId, blockIndex, block) {
  return {
    type: 'delete_block', key: `${weekKey}-${dayId}-${blockIndex}`,
    data: { weekKey, dayId, blockIndex: Number(blockIndex), updatedAt: block.updatedAt || null }
  };
}

function queueRemovedBlocks(weekKey, previousWeek, replacement = {}) {
  const actions = [];
  for (const [dayId, blocks] of Object.entries(previousWeek)) {
    for (const [index, block] of Object.entries(blocks)) {
      if (isRecordedBlock(block) && !replacement[dayId]?.[index]) {
        actions.push(blockRemovalAction(weekKey, dayId, index, block));
      }
    }
  }
  if (actions.length) PendingSyncManager.enqueueAll(actions);
}

async function triggerDatabaseSync(interactive = false, pull = true, acceptEmpty = false) {
  if (PendingSyncManager.syncing) return false;
  if (restorePausesCloud()) {
    if (interactive) showToast(I18N.t('cloud_restore_paused'));
    SupabaseSync.setStatus('paused');
    return false;
  }
  if (!SupabaseSync.isConfigured || !navigator.onLine) {
    if (interactive) showToast(I18N.t(navigator.onLine ? 'toast_sync_not_configured' : 'offline_tooltip'));
    return false;
  }

  PendingSyncManager.syncing = true;
  setManualSyncBtnSpinning(true);
  SupabaseSync.setStatus('syncing');
  try {
    await SupabaseSync.checkAccess();
    await PendingSyncManager.flush();
    if (pull) {
      let downloaded = await syncFromSupabase(acceptEmpty);
      // Retry once when a user edit arrived during the read. A second interrupted
      // download can be retried manually without misreporting success.
      if (!downloaded && PendingSyncManager.getQueue().length) {
        await PendingSyncManager.flush();
        downloaded = await syncFromSupabase(acceptEmpty);
      }
      if (!downloaded) {
        if (restorePausesCloud()) {
          SupabaseSync.setStatus('paused');
          return false;
        }
        throw new Error('Cloud download did not complete');
      }
    }
    PendingSyncManager.lastSuccess = new Date();
    SupabaseSync.setStatus('connected');
    if (interactive) showToast(I18N.t('toast_sync_manual_success'));
    return true;
  } catch (error) {
    const status = {
      calendar_conflict: 'conflict', calendar_device_access: 'device-access', calendar_activity_schema: 'activity-schema'
    }[error.code] || 'error';
    SupabaseSync.setStatus(status);
    if (interactive) {
      const key = {
        conflict: 'cloud_conflict', 'device-access': 'cloud_device_access', 'activity-schema': 'cloud_activity_schema'
      }[status] || 'cloud_error';
      showToast(I18N.t(key));
    }
    return false;
  } finally {
    PendingSyncManager.syncing = false;
    setManualSyncBtnSpinning(false);
    // A timer fired during an active download may have skipped a new edit.
    if (SupabaseSync.status === 'connected' && PendingSyncManager.getQueue().length) {
      queueMicrotask(() => triggerDatabaseSync(false, false));
    }
  }
}

function setManualSyncBtnSpinning(isSpinning) {
  const syncBtn = document.getElementById('manualSyncBtn');
  const syncIcon = document.getElementById('manualSyncIcon');
  if (syncBtn) {
    if (isSpinning) {
      syncBtn.classList.add('pointer-events-none', 'opacity-70');
    } else {
      syncBtn.classList.remove('pointer-events-none', 'opacity-70');
    }
  }
  if (syncIcon) {
    if (isSpinning) {
      syncIcon.classList.add('animate-spin');
    } else {
      syncIcon.classList.remove('animate-spin');
    }
  }
}

/**
 * Fetches authoritative cloud state from Supabase and overwrites local storage.
 * Never re-uploads old local records; Supabase is the sole source of truth.
 */
async function syncFromSupabase(acceptEmpty = false) {
  if (!SupabaseSync.isConfigured || !navigator.onLine) return false;

  try {
    const generation = PendingSyncManager.generation;
    const [cloudTags, cloudTasks, cloudBlocks, cloudSettings, cloudTemplates] = await Promise.all([
      SupabaseSync.fetchTags(),
      SupabaseSync.fetchTasks(),
      SupabaseSync.fetchAllBlocks(),
      SupabaseSync.fetchSettings ? SupabaseSync.fetchSettings() : Promise.resolve(null),
      SupabaseSync.fetchTemplates ? SupabaseSync.fetchTemplates() : Promise.resolve(null)
    ]);

    if ([cloudTags, cloudTasks, cloudBlocks, cloudSettings, cloudTemplates].some(value => value === null)) return false;
    if (generation !== PendingSyncManager.generation || PendingSyncManager.getQueue().length) return false;
    const oldSnapshot = getFullBackupPayload(false);
    const hasLocalData = Object.values(weeksData).some(week =>
      Object.values(week).some(day => Object.values(day).some(isRecordedBlock))) ||
      sharedTasksBank.some(task => !DEFAULT_TASK_BANK.some(example => example.id === task.id && example.title === task.title && !task.completed)) ||
      weeklyTemplates.length > 0;
    const hasCloudData = Object.keys(cloudBlocks).length > 0 || cloudTasks.length > 0 || cloudTemplates.length > 0;
    if (!acceptEmpty && hasLocalData && !hasCloudData) {
      SafeStorage.setItem(CONFIG.RESTORE_PAUSED_KEY, 'yes');
      return false;
    }
    let changed = false;

    // 1. App Settings: Overwrite from cloud
    if (cloudSettings && typeof cloudSettings === 'object' && Object.keys(cloudSettings).length > 0) {
      let scheduleNeedsRebuild = false;
      const rawWork = cloudSettings.workBlockMins;
      const rawBreak = cloudSettings.breakBlockMins;
      const rawBed = cloudSettings.bedtime;
      const rawWake = cloudSettings.wakeTime;
      const validTime = value => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
      const rawTz = cloudSettings.timezone;
      const rawCal = cloudSettings.calendarType;
      const rawLang = cloudSettings.language;

      const cloudWork = rawWork !== undefined ? parseInt(rawWork, 10) : NaN;
      const cloudBreak = rawBreak !== undefined ? parseInt(rawBreak, 10) : NaN;

      if (!isNaN(cloudWork) && cloudWork >= 10 && cloudWork <= 180 && cloudWork !== AppSettings.get('workBlockMins')) {
        AppSettings.set('workBlockMins', cloudWork);
        scheduleNeedsRebuild = true;
      }
      if (!isNaN(cloudBreak) && cloudBreak >= 5 && cloudBreak <= 60 && cloudBreak !== AppSettings.get('breakBlockMins')) {
        AppSettings.set('breakBlockMins', cloudBreak);
        scheduleNeedsRebuild = true;
      }
      if (validTime(rawBed) && rawBed !== AppSettings.get('bedtime')) {
        AppSettings.set('bedtime', rawBed);
        scheduleNeedsRebuild = true;
      }
      if (validTime(rawWake) && rawWake !== AppSettings.get('wakeTime')) {
        AppSettings.set('wakeTime', rawWake);
        scheduleNeedsRebuild = true;
      }
      const awakeMins = minutesAwake(AppSettings.get('bedtime'), AppSettings.get('wakeTime'));
      let { beforeSleepMins = AppSettings.get('beforeSleepMins'),
        afterWakeMins = AppSettings.get('afterWakeMins') } = cloudSettings;
      if (!validSleepBuffers(beforeSleepMins, afterWakeMins, awakeMins)) {
        ({ beforeSleepMins, afterWakeMins } = currentScheduleSettings());
        if (!validSleepBuffers(beforeSleepMins, afterWakeMins, awakeMins)) {
          ({ beforeSleepMins, afterWakeMins } = DEFAULT_SETTINGS);
        }
      }
      for (const [name, value] of Object.entries({ beforeSleepMins, afterWakeMins })) {
        if (AppSettings.get(name) === value) continue;
        AppSettings.set(name, value);
        scheduleNeedsRebuild = true;
      }
      if (typeof rawTz === 'string' && (rawTz === 'system' || validateTimezoneIdentifier(rawTz)) && rawTz !== AppSettings.get('timezone')) {
        AppSettings.set('timezone', rawTz);
        changed = true;
      }
      if (['gregorian', 'persian'].includes(rawCal) && rawCal !== AppSettings.get('calendarType')) {
        AppSettings.set('calendarType', rawCal);
        changed = true;
      }
      if (['en', 'fa'].includes(rawLang) && rawLang !== AppSettings.get('language')) {
        AppSettings.set('language', rawLang);
        if (typeof I18N !== 'undefined' && I18N.setLanguage && I18N.currentLang !== rawLang) {
          I18N.setLanguage(rawLang);
        }
        changed = true;
      }

      for (const [key, value] of Object.entries(cloudSettings)) {
        if (key.startsWith('week_schedule:')) {
          const weekKey = key.slice('week_schedule:'.length);
          const config = normalizeScheduleSettings(value);
          if (isCalendarWeekKey(weekKey) && config &&
              JSON.stringify(config) !== JSON.stringify(weekSchedules[weekKey])) {
            weekSchedules[weekKey] = config;
            changed = true;
          }
        }
      }
      saveWeekSchedules();

      if (scheduleNeedsRebuild && typeof generateScheduleDefinition === 'function') {
        SCHEDULE_METADATA = generateScheduleDefinition();
        changed = true;

        const workInput = document.getElementById('settingsWorkBlockInput');
        const breakInput = document.getElementById('settingsBreakBlockInput');
        const bedInput = document.getElementById('settingsBedtimeInput');
        const wakeInput = document.getElementById('settingsWakeTimeInput');
        if (workInput) workInput.value = AppSettings.get('workBlockMins');
        if (breakInput) breakInput.value = AppSettings.get('breakBlockMins');
        if (bedInput) bedInput.value = AppSettings.get('bedtime');
        if (wakeInput) wakeInput.value = AppSettings.get('wakeTime');
        populateSleepBufferInputs();
        if (typeof updateSettingsCyclesHelper === 'function') updateSettingsCyclesHelper();
      }
    }

    // 2. Custom Tags: Supabase is Authoritative Source of Truth.
    // Overwrite local customTags completely with cloudTags if available.
    if (cloudTags && Array.isArray(cloudTags)) {
      const cloudTagsClean = cloudTags.map(t => ({ id: t.id, name: t.name, color: t.color }));
      if (JSON.stringify(cloudTagsClean) !== JSON.stringify(customTags)) {
        customTags = cloudTagsClean;
        SafeStorage.setItem(CONFIG.TAGS_KEY, JSON.stringify(customTags));
        if (typeof populateTagsDropdowns === 'function') populateTagsDropdowns();
        if (typeof renderCustomTagsList === 'function') renderCustomTagsList();
        if (typeof renderTasksHubFilterTabs === 'function') renderTasksHubFilterTabs();
        changed = true;
      }
    }

    // 3. Task Bank: Supabase is Authoritative Source of Truth.
    // Overwrite local sharedTasksBank completely with cloudTasks.
    // Never re-upload existing local tasks to the cloud.
    if (cloudTasks && Array.isArray(cloudTasks)) {
      const cloudTasksClean = cloudTasks.map(t => ({
        id: t.id,
        tagId: t.tagId,
        title: t.title,
        completed: !!t.completed,
        completedAt: t.completedAt || null
      }));

      if (JSON.stringify(cloudTasksClean) !== JSON.stringify(sharedTasksBank)) {
        sharedTasksBank = cloudTasksClean;
        SafeStorage.setItem(CONFIG.TASKS_BANK_KEY, JSON.stringify(sharedTasksBank));
        if (typeof renderTasksHubList === 'function') renderTasksHubList();
        if (typeof activeModalTarget !== 'undefined' && activeModalTarget && typeof renderModalBlockTasks === 'function') {
          renderModalBlockTasks();
        }
        changed = true;
      }
    }

    // 4. Scheduled Blocks: Supabase is Authoritative Source of Truth.
    // Overwrite local weeksData completely with cloudBlocks.
    // Never re-upload missing blocks to the cloud.
    if (cloudBlocks && typeof cloudBlocks === 'object') {
      const curStr = JSON.stringify(convertLegacyWeeks(weeksData, currentScheduleSettings()).calendar);
      const cloudStr = JSON.stringify(cloudBlocks);

      if (curStr !== cloudStr) {
        weeksData = cloudBlocks;
        const curWeekKey = getWeekKey(weekOffset);
        ensureWeekStructure(curWeekKey);
        SafeStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(weeksData));
        changed = true;
      }
    }

    // 5. Weekly Templates: Supabase is Authoritative Source of Truth.
    if (cloudTemplates && Array.isArray(cloudTemplates)) {
      if (JSON.stringify(cloudTemplates) !== JSON.stringify(weeklyTemplates)) {
        weeklyTemplates = cloudTemplates;
        SafeStorage.setItem(CONFIG.TEMPLATES_KEY, JSON.stringify(weeklyTemplates));
        if (typeof renderTemplatesList === 'function') renderTemplatesList();
        changed = true;
      }
    }

    if (changed) {
      if (hasLocalData) recordRecovery({ reason: 'before-cloud-download', snapshot: oldSnapshot });
      if (typeof renderDayTabs === 'function') renderDayTabs();
      renderCurrentView();
      updateCompletionCounters();
      if (typeof updateLiveIranTicker === 'function') updateLiveIranTicker();
    }

    return true;
  } catch (e) {
    console.warn('[Sync] syncFromSupabase error:', e);
    return false;
  }
}

function saveAppData() {
  for (const [key, week] of Object.entries(weeksData)) {
    if (Object.values(week).some(day => Object.values(day).some(isRecordedBlock))) recordWeekSchedule(key);
  }
  SafeStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(weeksData));
  updateCompletionCounters();
}

function saveTagsData() {
  SafeStorage.setItem(CONFIG.TAGS_KEY, JSON.stringify(customTags));
  populateTagsDropdowns();
  renderCustomTagsList();
  renderTasksHubFilterTabs();
  renderCurrentView();
}

function saveTasksBank() {
  SafeStorage.setItem(CONFIG.TASKS_BANK_KEY, JSON.stringify(sharedTasksBank));
  renderTasksHubList();
  if (activeModalTarget) {
    renderModalBlockTasks();
  }
  renderCurrentView();
}

function saveTemplatesData(templateToSync = null) {
  SafeStorage.setItem(CONFIG.TEMPLATES_KEY, JSON.stringify(weeklyTemplates));
  if (templateToSync) {
    PendingSyncManager.enqueue({ type: 'upsert_template', key: templateToSync.id, data: templateToSync });
  }
}

function getWeekDataSummary(weekKey) {
  let count = 0;
  const tags = new Set();
  for (const day of Object.values(weeksData[weekKey] || {})) {
    for (const block of Object.values(day)) {
      if (!hasBlockPlan(block)) continue;
      count++;
      getBlockTagIds(block).forEach(id => tags.add(id));
    }
  }
  return { count, tagIds: [...tags] };
}

function hasWeekData(weekKey) {
  return getWeekDataSummary(weekKey).count > 0;
}

// Extract sanitized routine structure from a source week:
// resets status to 'pending', task items completed to false, pomodoro counters reset
function extractRoutineFromWeek(sourceWeekKey) {
  const sourceWeek = weeksData[sourceWeekKey];
  if (!sourceWeek) return null;

  const routine = {};
  let totalBlocks = 0;
  const tagSet = new Set();

  DAYS_OF_WEEK.forEach(day => {
    routine[day.id] = {};
    const dayData = sourceWeek[day.id] || {};
    Object.keys(dayData).forEach(bIdx => {
      const blk = dayData[bIdx];
      if (hasBlockPlan(blk)) {
        const tagIds = getBlockTagIds(blk);
        totalBlocks++;
        tagIds.forEach(id => tagSet.add(id));

        // Sanitize block tasks: keep assigned flag, set completed to false
        const cleanTasks = {};
        if (blk.blockTasks) {
          Object.keys(blk.blockTasks).forEach(tid => {
            if (blk.blockTasks[tid].assigned) {
              cleanTasks[tid] = {
                assigned: true,
                completed: false
              };
            }
          });
        }

        routine[day.id][bIdx] = {
          title: blk.title || '',
          status: 'pending', // always start fresh!
          tagId: tagIds[0],
          additionalTagIds: tagIds.slice(1),
          notes: blk.notes || '',
          blockTasks: cleanTasks,
          taskOrder: Array.isArray(blk.taskOrder) ? [...blk.taskOrder] : [],
          pomodoro: { sessions: 0, totalFocusMinutes: 0 }
        };
      }
    });
  });

  if (totalBlocks === 0) return null;
  return {
    blocksData: routine,
    totalBlocks,
    tagIds: Array.from(tagSet)
  };
}

// Apply sanitized routine blocks to a target week
function applyRoutineToWeek(targetWeekKey, routineBlocksData) {
  ensureWeekStructure(targetWeekKey);

  const previousWeek = weeksData[targetWeekKey];
  weeksData[targetWeekKey] = {};
  ensureWeekStructure(targetWeekKey);

  const blocksToSync = [];

  DAYS_OF_WEEK.forEach(day => {
    const dayRoutine = (routineBlocksData && routineBlocksData[day.id]) || {};
    Object.keys(dayRoutine).forEach(bIdx => {
      const blk = dayRoutine[bIdx];
      const parsedIdx = parseInt(bIdx, 10);
      // Clone deeply to avoid reference mutations
      const [tagId, ...additionalTagIds] = getBlockTagIds(blk);
      const blockObj = {
        title: blk.title || '',
        status: 'pending',
        tagId,
        additionalTagIds,
        notes: blk.notes || '',
        blockTasks: JSON.parse(JSON.stringify(blk.blockTasks || {})),
        taskOrder: Array.isArray(blk.taskOrder) ? [...blk.taskOrder] : [],
        pomodoro: { sessions: 0, totalFocusMinutes: 0 }
      };
      const previousRevision = previousWeek[day.id]?.[parsedIdx]?.updatedAt;
      if (previousRevision) blockObj.updatedAt = previousRevision;
      weeksData[targetWeekKey][day.id][parsedIdx] = blockObj;

      blocksToSync.push({
        weekKey: targetWeekKey,
        dayId: day.id,
        blockIndex: parsedIdx,
        blockData: blockObj
      });
    });
  });

  saveAppData();

  queueRemovedBlocks(targetWeekKey, previousWeek, weeksData[targetWeekKey]);
  PendingSyncManager.enqueueAll([
    ...blocksToSync.map(({ weekKey, dayId, blockIndex, blockData }) => ({
      type: 'upsert_block',
      key: `${weekKey}-${dayId}-${blockIndex}`,
      data: { weekKey, dayId, blockIndex, block: blockData }
    }))
  ]);
}

function ensureWeekStructure(weekKey) {
  if (!weeksData[weekKey]) {
    weeksData[weekKey] = {};
  }
  DAYS_OF_WEEK.forEach(day => {
    if (!weeksData[weekKey][day.id]) {
      weeksData[weekKey][day.id] = {};
    }
  });
}

function getBlockData(weekKey, dayId, blockIndex) {
  ensureWeekStructure(weekKey);
  if (!weeksData[weekKey][dayId][blockIndex]) {
    weeksData[weekKey][dayId][blockIndex] = {
      title: '',
      status: 'pending',
      tagId: 'misc',
      notes: '',
      blockTasks: {},
      taskOrder: [],
      pomodoro: {
        sessions: 0,
        totalFocusMinutes: 0
      }
    };
  }
  if (!weeksData[weekKey][dayId][blockIndex].blockTasks) {
    weeksData[weekKey][dayId][blockIndex].blockTasks = {};
  }
  if (!Array.isArray(weeksData[weekKey][dayId][blockIndex].taskOrder)) {
    weeksData[weekKey][dayId][blockIndex].taskOrder = [];
  }
  if (!weeksData[weekKey][dayId][blockIndex].pomodoro) {
    weeksData[weekKey][dayId][blockIndex].pomodoro = {
      sessions: 0,
      totalFocusMinutes: 0
    };
  }
  return weeksData[weekKey][dayId][blockIndex];
}

function updateCompletionCounters() {
  const current = getCurrentTime();
  const weekKey = getWeekKey();
  const workBlocks = getWeekSchedule(weekKey).filter(meta => meta.type === 'work');
  const weekData = weeksData[weekKey] || {};
  const completed = dayId => workBlocks.filter(meta => weekData[dayId]?.[meta.blockIndex]?.status === 'completed').length;
  const dayCounter = document.getElementById('dayCompletedCounter');
  const weekCounter = document.getElementById('weekCompletedCounter');
  if (dayCounter) dayCounter.textContent = I18N.digits(`${completed(current.todayDayId)} / ${workBlocks.length}`);
  if (weekCounter) {
    const weekCompleted = DAYS_OF_WEEK.reduce((sum, day) => sum + completed(day.id), 0);
    weekCounter.textContent = I18N.digits(`${weekCompleted} / ${workBlocks.length * 7}`);
  }
}

function getTagById(tagId) {
  return customTags.find(t => t.id === tagId) ||
         customTags.find(t => t.id === 'misc') ||
         customTags[0] ||
         { name: 'متفرقه', color: '#64748b' };
}
