const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

function loadCalendar() {
  const values = new Map();
  const localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
  const context = vm.createContext({
    window: { localStorage },
    localStorage,
    navigator: { onLine: true },
    document: { getElementById: () => null },
    crypto: globalThis.crypto,
    atob,
    console: { warn() {} },
    setTimeout: () => 1,
    queueMicrotask
  });
  const run = source => vm.runInContext(source, context);
  for (const name of ['i18n', 'config', 'supabaseClient', 'storage', 'timeEngine', 'tasksBank', 'modals', 'insights']) {
    const file = path.join(__dirname, '..', 'js', name + '.js');
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }
  run(`
    AppSettings.set('timezone', 'America/Toronto');
    globalThis.showToast = () => {};
    for (const name of ['renderDayTabs', 'renderCurrentView', 'updateLiveIranTicker',
      'updateCompletionCounters', 'populateTagsDropdowns', 'renderCustomTagsList',
      'renderTasksHubFilterTabs', 'renderTemplatesList', 'renderTasksHubList']) {
      globalThis[name] = () => {};
    }
  `);
  return run;
}

test('Saturday week boundaries in Toronto survive DST and New Year', () => {
  const run = loadCalendar();
  const key = instant => run(`getWeekKey(0, new Date('${instant}'))`);
  assert.equal(key('2026-12-05T04:59:00Z'), '2026-11-28');
  assert.equal(key('2026-12-05T05:00:00Z'), '2026-12-05');
  assert.equal(key('2027-01-01T17:00:00Z'), '2026-12-26');
  assert.equal(key('2027-01-02T17:00:00Z'), '2027-01-02');
  assert.equal(run("getWeekKey(-1, new Date('2026-03-14T04:15:00Z'))"), '2026-03-07');
  assert.match(run("formatWeekDates('2026-12-05')"), /Dec/);
});

test('legacy Friday and Saturday move to separate weeks without overwriting existing blocks', () => {
  const run = loadCalendar();
  const data = JSON.parse(run(`JSON.stringify(convertLegacyWeeks({
    'w-2026-49': { fri: { 0: { title: 'Friday' } }, sat: { 0: { title: 'Legacy Saturday' } } },
    '2026-12-05': { sat: { 0: { title: 'Existing Saturday' } } }
  }, currentScheduleSettings()))`));
  assert.equal(data.calendar['2026-11-28'].fri[0].title, 'Friday');
  assert.equal(data.calendar['2026-12-05'].sat[0].title, 'Existing Saturday');
  assert.equal(data.recovery[0].block.title, 'Legacy Saturday');
});

test('saving new preferences preserves timings in the populated week and its backup', () => {
  const run = loadCalendar();
  run(`
    getBlockData('2026-12-05', 'mon', 2).title = 'Focus';
    saveAppData();
    AppSettings.set('workBlockMins', 60);
    SCHEDULE_METADATA = generateScheduleDefinition();
  `);
  assert.equal(run("getWeekSchedule('2026-12-05')[2].startTimeStr"), '09:30');
  assert.equal(run("getWeekSchedule('2026-12-12')[2].startTimeStr"), '09:00');
  assert.equal(run("validateCalendarBackup(getFullBackupPayload()).workBlockMins"), 60);
  assert.equal(run("getFullBackupPayload().weekSchedules['2026-12-05'].workBlockMins"), 90);
});

test('rejected queue head survives reload and later edits are sent in order', async () => {
  const run = loadCalendar();
  run(`
    SupabaseSync.isConfigured = true;
    SupabaseSync.checkAccess = async () => {};
    SupabaseSync.upsertTag = async () => { throw new Error('network error'); };
    PendingSyncManager.enqueue({ type: 'upsert_tag', key: 'work', data: { id: 'work' } });
    PendingSyncManager.enqueue({ type: 'upsert_tag', key: 'study', data: { id: 'study' } });
  `);
  assert.equal(await run('triggerDatabaseSync(false, false)'), false);
  assert.equal(run('PendingSyncManager.getQueue().length'), 2);
  assert.equal(run('SupabaseSync.status'), 'error');
  await run(`(async () => {
    globalThis.writes = [];
    SupabaseSync.upsertTag = async tag => {
      writes.push(tag.id);
      if (tag.id === 'work') PendingSyncManager.enqueue({ type: 'upsert_tag', key: 'misc', data: { id: 'misc' } });
    };
    await triggerDatabaseSync(false, false);
  })()`);
  assert.equal(run('writes.join()'), 'work,study,misc');
  assert.equal(run('PendingSyncManager.getQueue().length'), 0);
});

test('cloud download in flight cannot overwrite a new local edit', async () => {
  const run = loadCalendar();
  const result = await run(`(async () => {
    SupabaseSync.isConfigured = true;
    SupabaseSync.fetchTags = async () => [];
    SupabaseSync.fetchTasks = async () => [];
    SupabaseSync.fetchTemplates = async () => [];
    SupabaseSync.fetchSettings = async () => ({});
    SupabaseSync.fetchAllBlocks = async () => {
      getBlockData('2026-12-05', 'mon', 0).title = 'Local edit';
      queueBlock('2026-12-05', 'mon', 0, weeksData['2026-12-05'].mon[0]);
      return {};
    };
    return syncFromSupabase();
  })()`);
  assert.equal(result, false);
  assert.equal(run("weeksData['2026-12-05'].mon[0].title"), 'Local edit');
});

test('block conflicts keep the queued edit and accept retries already seen by the server', async () => {
  const run = loadCalendar();
  await run(`(async () => {
    const current = { updated_at: 'revision-2', mutation_id: 'other-edit' };
    const query = { select() { return this; }, match() { return this; }, maybeSingle() {
      return { data: current, error: null };
    }};
    SupabaseSync.client = { from() { return query; } };
    SupabaseSync.isConfigured = true;
    SupabaseSync.checkAccess = async () => {};
    queueBlock('2026-12-05', 'mon', 0, { updatedAt: 'revision-1', title: 'Local edit' });
    await triggerDatabaseSync(false, false);
    current.mutation_id = PendingSyncManager.getQueue()[0].id;
  })()`);
  assert.equal(run('SupabaseSync.status'), 'conflict');
  assert.equal(run('PendingSyncManager.getQueue().length'), 1);
  assert.equal(await run('triggerDatabaseSync(false, false)'), true);
  assert.equal(run('PendingSyncManager.getQueue().length'), 0);
});

test('invalid backups leave existing data intact and valid backups restore local work', () => {
  const run = loadCalendar();
  run("getBlockData('2026-12-05', 'mon', 0).title = 'Before restore'");
  assert.equal(run("applyFullBackupPayload({ weeksData: { '2026-12-05': { mon: null } } })"), false);
  assert.equal(run("weeksData['2026-12-05'].mon[0].title"), 'Before restore');
  assert.equal(run(`applyFullBackupPayload({ weeksData: {
    '2026-12-05': { mon: { 0: { title: 'Recovered', status: 'pending' } } }
  }})`), true);
  assert.equal(run("weeksData['2026-12-05'].mon[0].title"), 'Recovered');
  assert.equal(run("readRecovery()[0].snapshot.weeksData['2026-12-05'].mon[0].title"), 'Before restore');
});

test('the browser accepts publishable and legacy anon keys only', () => {
  const run = loadCalendar();
  const jwt = role => 'header.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.signature';
  assert.equal(run("isSupabasePublicKey('sb_publishable_example')"), true);
  assert.equal(run(`isSupabasePublicKey('${jwt('anon')}')`), true);
  assert.equal(run(`isSupabasePublicKey('${jwt('service_role')}')`), false);
});

test('overnight Saturday activity stays on Friday in the prior week', () => {
  const run = loadCalendar();
  run(`
    AppSettings.set('wakeTime', '12:00');
    AppSettings.set('bedtime', '04:00');
    weekSchedules['2026-11-28'] = currentScheduleSettings();
  `);
  const target = JSON.parse(run("JSON.stringify(getActiveCalendarBlock({ todayDayId: 'sat', totalMinutesOfDay: 120 }, '2026-12-05'))"));
  assert.equal(target.weekKey, '2026-11-28');
  assert.equal(target.dayId, 'fri');
  assert.equal(target.meta.type, 'work');
});

test('a failed download cannot show the success state', async () => {
  const run = loadCalendar();
  await run(`(async () => {
    SupabaseSync.isConfigured = true;
    SupabaseSync.checkAccess = async () => {};
    SupabaseSync.fetchTags = async () => { throw new Error('network error'); };
    SupabaseSync.fetchTasks = SupabaseSync.fetchSettings = SupabaseSync.fetchTemplates =
      SupabaseSync.fetchAllBlocks = async () => [];
    globalThis.messages = [];
    globalThis.showToast = value => messages.push(value);
    await triggerDatabaseSync(true);
  })()`);
  assert.equal(run('SupabaseSync.status'), 'error');
  assert.equal(run("messages.includes(I18N.t('toast_sync_manual_success'))"), false);
});

test('device access requires a dedicated 64-character hexadecimal key', () => {
  const run = loadCalendar();
  assert.equal(run("isCalendarDeviceKey('a'.repeat(64))"), true);
  assert.equal(run("isCalendarDeviceKey('a'.repeat(63))"), false);
  assert.equal(run("isCalendarDeviceKey('G'.repeat(64))"), false);
  assert.equal(run("isCalendarDeviceKey('sb_publishable_example')"), false);
});

test('cancel discards draft completion and new tasks; Save preserves live timer stats and survives reload', () => {
  const run = loadCalendar();
  run(`
    document.documentElement = { classList: { add() {}, remove() {} } };
    navigator.onLine = false;
    loadAppData();
    const target = { weekKey: getWeekKey(), dayId: 'sat', blockIndex: 0 };
    const block = getBlockData(target.weekKey, target.dayId, target.blockIndex);
    const meta = getWeekSchedule(target.weekKey)[target.blockIndex];
    block.blockTasks['tsk-6'] = { assigned: true, completed: false };
    saveAppData();
    activeModalTarget = target;
    blockEditDraft = makeBlockEditDraft(block, meta);
    blockEditDraft.blockTasks['tsk-6'].completed = true;
    blockEditDraft.newTasks.push(createBankTask('Draft only', 'misc'));
    closeEditModal();
  `);
  assert.equal(run("block.blockTasks['tsk-6'].completed"), false);
  assert.equal(run("sharedTasksBank.find(task => task.id === 'tsk-6').completed"), false);
  assert.equal(run("sharedTasksBank.some(task => task.title === 'Draft only')"), false);
  assert.equal(run("PendingSyncManager.getQueue().some(item => item.type === 'upsert_task')"), false);
  run(`
    const committed = makeBlockEditDraft(block, meta);
    const newTask = createBankTask('Saved new task', 'misc');
    committed.newTasks.push(newTask);
    committed.blockTasks[newTask.id] = { assigned: true, completed: false };
    committed.blockTasks['tsk-6'].completed = true;
    block.pomodoro = { sessions: 1, totalFocusMinutes: 25 };
  `);
  assert.equal(run("saveBlockEdits(target, committed, { title: 'Saved' })"), true);
  run("weeksData = {}; sharedTasksBank = []; loadAppData();");
  assert.equal(run("getBlockData(target.weekKey, target.dayId, 0).title"), 'Saved');
  assert.equal(run("getBlockData(target.weekKey, target.dayId, 0).pomodoro.totalFocusMinutes"), 25);
  assert.equal(run("getBlockData(target.weekKey, target.dayId, 0).blockTasks[newTask.id].assigned"), true);
  assert.equal(run("sharedTasksBank.find(task => task.id === 'tsk-6').completed"), true);
  assert.equal(run("PendingSyncManager.getQueue().findIndex(item => item.key === newTask.id) < PendingSyncManager.getQueue().findIndex(item => item.type === 'upsert_block')"), true);
});

test('block edits detect a concurrently changed field without writing the draft', () => {
  const run = loadCalendar();
  assert.equal(run(`
    {
      const target = { weekKey: getWeekKey(), dayId: 'sat', blockIndex: 0 };
      const block = getBlockData(target.weekKey, target.dayId, 0);
      const draft = makeBlockEditDraft(block, getWeekSchedule(target.weekKey)[0]);
      block.title = 'Other device';
      !saveBlockEdits(target, draft, { title: 'This draft' }) &&
        block.title === 'Other device' && !PendingSyncManager.getQueue().length;
    }
  `), true);
});

test('quick capture still saves to the bank after the final block and schedules only with a destination', () => {
  const run = loadCalendar();
  run(`
    const week = getWeekKey();
    const time = getCurrentTime();
    const afterHours = { ...time, totalMinutesOfDay: 23 * 60 + 59 };
    globalThis.getCurrentTime = () => afterHours;
  `);
  assert.equal(run('getTaskDestinations(afterHours, week).length'), 0);
  assert.equal(run("saveQuickTask('Bank only', null, undefined)"), 'saved');
  assert.equal(run("PendingSyncManager.getQueue().some(item => item.type === 'upsert_block')"), false);
  run(`
    const destination = getTaskDestinations(afterHours, week, 2)[0];
    const bankTask = sharedTasksBank.find(task => task.title === 'Bank only');
  `);
  assert.equal(run("saveQuickTask('', bankTask.id, undefined)"), 'choose');
  assert.equal(run("saveQuickTask('', bankTask.id, destination)"), 'saved');
  assert.equal(run('getBlockData(destination.weekKey, destination.dayId, destination.meta.blockIndex).blockTasks[bankTask.id].assigned'), true);
});

test('insights distinguish planned work, recorded focus, and adherence without elapsed blocks', () => {
  const run = loadCalendar();
  run(`
    const week = getWeekKey();
    const time = { todayDayId: 'sat', totalMinutesOfDay: 1 };
    globalThis.getCurrentTime = () => time;
    const block = getBlockData(week, 'sat', 0);
    block.title = 'One planned block';
  `);
  assert.equal(run('TimeInsights.getStats().scheduledWorkMinutes'), 90);
  assert.equal(run('TimeInsights.getStats().completedWorkMinutes'), 0);
  assert.equal(run('TimeInsights.getStats().loggedPomodoroMinutes'), 0);
  assert.equal(run('TimeInsights.getStats().adherenceRate'), null);
  run("time.totalMinutesOfDay = 9 * 60 + 1; block.status = 'completed';");
  assert.equal(run('TimeInsights.getStats().adherenceRate'), 100);
  assert.equal(run('TimeInsights.getStats().loggedPomodoroMinutes'), 0);
});

test('sleep settings reserve both exact periods across midnight and preserve older week schedules', () => {
  const run = loadCalendar();
  run(`
    const options = {
      ...currentScheduleSettings(), bedtime: '01:00', wakeTime: '08:00',
      beforeSleepMins: 45, afterWakeMins: 20
    };
    const { beforeSleepMins, afterWakeMins, ...legacyOptions } = options;
    weekSchedules['2026-12-05'] = legacyOptions;
    Object.assign(AppSettings._data, options);
    SCHEDULE_METADATA = generateScheduleDefinition();
    const schedule = getWeekSchedule('2026-12-12');
    const blockRange = type => {
      const { startTimeStr, endTimeStr } = schedule.find(block => block.type === type);
      return startTimeStr + '-' + endTimeStr;
    };
  `);
  assert.equal(run("blockRange('wakeup')"), '08:00-08:20');
  assert.equal(run("blockRange('winddown')"), '00:15-01:00');
  assert.equal(run("blockRange('sleep')"), '01:00-08:00');
  assert.equal(run("schedule.reduce((total, block) => total + block.durationMins, 0)"), 1440);
  assert.equal(run("schedule.every((block, i) => block.endMin === schedule[(i + 1) % schedule.length].startMin)"), true);
  assert.equal(run("getWeekSchedule('2026-12-05')[0].type"), 'work');
  assert.equal(run("generateScheduleDefinition({ ...options, beforeSleepMins: 0, afterWakeMins: 0 }).some(block => ['wakeup', 'winddown'].includes(block.type))"), false);
  assert.equal(run("validateCalendarBackup(getFullBackupPayload()).beforeSleepMins"), 45);
  assert.equal(run("validateCalendarBackup(getFullBackupPayload()).afterWakeMins"), 20);
  assert.equal(run("normalizeScheduleSettings({ ...options, afterWakeMins: 1020 })"), null);
  assert.equal(run("validateCalendarBackup({ weeksData: {}, settings: legacyOptions }).beforeSleepMins"), null);
});

test('an open block picker releases a pending task at the scheduled end and can save the new assignment', () => {
  const run = loadCalendar();
  run(`
    navigator.onLine = false;
    sharedTasksBank = [...DEFAULT_TASK_BANK];
    const week = '2026-12-05';
    const previous = getBlockData(week, 'sat', 0);
    const taskId = 'tsk-6';
    previous.blockTasks[taskId] = { assigned: true, completed: false };
    getBlockData(week, 'sat', 999).blockTasks[taskId] = { assigned: true, completed: false };
    activeModalTarget = { weekKey: week, dayId: 'sat', blockIndex: 2 };
    const destination = getBlockData(week, 'sat', 2);
    blockEditDraft = makeBlockEditDraft(destination, getWeekSchedule(week)[2]);
    const beforeEnd = getCurrentTime(new Date('2026-12-05T13:59:59Z'));
    const atEnd = getCurrentTime(new Date('2026-12-05T14:00:00Z'));
    globalThis.getCurrentTime = () => beforeEnd;
    const draftSelection = { assigned: true, completed: false };
    blockEditDraft.blockTasks[taskId] = draftSelection;
  `);
  assert.equal(run('saveBlockEdits(activeModalTarget, blockEditDraft, {})'), false);
  run(`
    delete blockEditDraft.blockTasks[taskId];
    let visibleTasks = [];
    document.getElementById = () => ({
      querySelectorAll: () => visibleTasks.map(task => ({ dataset: { taskId: task.id } })),
      contains: () => false
    });
    globalThis.renderModalBlockTasks = tasks => { visibleTasks = tasks; };
    refreshOpenBlockChecklist(beforeEnd, week);
  `);
  assert.equal(run('visibleTasks.some(task => task.id === taskId)'), false);
  run('refreshOpenBlockChecklist(atEnd, week)');
  assert.equal(run('visibleTasks.some(task => task.id === taskId)'), true);
  run(`
    globalThis.getCurrentTime = () => atEnd;
    blockEditDraft.blockTasks[taskId] = draftSelection;
  `);
  assert.equal(run('saveBlockEdits(activeModalTarget, blockEditDraft, {})'), true);
  assert.equal(run('previous.blockTasks[taskId].assigned && destination.blockTasks[taskId].assigned'), true);
});

test('a block keeps separate activity checklists through Save, reload, and a copied routine', () => {
  const run = loadCalendar();
  run(`
    document.documentElement = { classList: { add() {}, remove() {} } };
    navigator.onLine = false;
    loadAppData();
    globalThis.renderModalBlockTasks = () => {};
    const input = { value: '' };
    const fields = {
      modalQuickNewTaskInput: input, modalTitleInput: { value: 'Parallel work' },
      modalNotesInput: { value: '' }, modalStatusSelect: { value: 'pending' }
    };
    document.getElementById = id => fields[id];
    const target = { weekKey: getWeekKey(), dayId: 'sat', blockIndex: 0 };
    const source = getBlockData(target.weekKey, target.dayId, target.blockIndex);
    const meta = getWeekSchedule(target.weekKey)[target.blockIndex];
    activeModalTarget = target;
    blockEditDraft = makeBlockEditDraft(source, meta);
    addBlockActivity('work');
    blockEditDraft.blockTasks['tsk-1'] = { assigned: true, completed: true };
    input.value = 'Run implementation';
    addBlockActivity('study');
    blockEditDraft.blockTasks['tsk-3'] = { assigned: true, completed: false };
    blockEditDraft.blockTasks['tsk-4'] = { assigned: true, completed: false };
  `);
  assert.equal(run("getDraftChecklist('work').map(task => task.tagId).join()"), 'work,work,work');
  assert.equal(run("getDraftChecklist('study').map(task => task.id).join()"), 'tsk-3,tsk-4');
  run('saveBlockModalChanges(); weeksData = {}; sharedTasksBank = []; loadAppData();');
  assert.equal(run('getBlockTagIds(getBlockData(target.weekKey, target.dayId, 0)).join()'), 'work,study');
  assert.equal(run("sharedTasksBank.find(task => task.title === 'Run implementation').tagId"), 'work');
  assert.equal(run("getBlockData(target.weekKey, target.dayId, 0).blockTasks['tsk-1'].completed"), true);
  run(`
    const backup = getFullBackupPayload();
    const routine = extractRoutineFromWeek(target.weekKey);
    const copyWeek = getWeekKey(1);
    applyRoutineToWeek(copyWeek, routine.blocksData);
    const copy = getBlockData(copyWeek, 'sat', 0);
  `);
  assert.notEqual(run('validateCalendarBackup(backup)'), null);
  assert.equal(run('routine.tagIds.join()'), 'work,study');
  assert.equal(run('getBlockTagIds(copy).join()'), 'work,study');
  assert.equal(run("copy.blockTasks['tsk-1'].completed"), false);
  assert.equal(run("copy.blockTasks['tsk-4'].assigned"), true);

  run(`
    activeModalTarget = target;
    blockEditDraft = makeBlockEditDraft(getBlockData(target.weekKey, target.dayId, 0), meta);
    removeBlockActivity('study');
    closeEditModal();
  `);
  assert.equal(run("getBlockData(target.weekKey, target.dayId, 0).blockTasks['tsk-4'].assigned"), true);
  run(`
    activeModalTarget = target;
    blockEditDraft = makeBlockEditDraft(getBlockData(target.weekKey, target.dayId, 0), meta);
    removeBlockActivity('study');
    saveBlockModalChanges();
  `);
  assert.equal(run('getBlockTagIds(getBlockData(target.weekKey, target.dayId, 0)).join()'), 'work');
  assert.equal(run("getBlockData(target.weekKey, target.dayId, 0).blockTasks['tsk-4'].assigned"), false);
  assert.equal(run("sharedTasksBank.some(task => task.id === 'tsk-4')"), true);
});

test('shared blocks count their time once and sync added and removed activities', async () => {
  const run = loadCalendar();
  await run(`(async () => {
    customTags = [...DEFAULT_TAGS];
    const week = getWeekKey();
    const block = getBlockData(week, 'sat', 0);
    block.tagId = 'work';
    block.additionalTagIds = ['study'];
    globalThis.stats = TimeInsights.getStats();

    let remote = null;
    let write;
    globalThis.writes = [];
    SupabaseSync.client = { from() { return {
      select() { return this; }, match() { return this; }, eq() { return this; },
      insert(row) { write = row; return this; }, update(row) { write = row; return this; },
      maybeSingle() {
        if (write) {
          writes.push(write);
          remote = { ...remote, ...write, updated_at: String(writes.length) };
          write = null;
        }
        return { data: remote, error: null };
      }
    }; }};
    block.updatedAt = await SupabaseSync.upsertBlock(week, 'sat', 0, block, 'add-activity');
    SupabaseSync.fetchRows = async () => [remote];
    globalThis.downloaded = (await SupabaseSync.fetchAllBlocks())[week].sat[0];
    block.additionalTagIds = [];
    await SupabaseSync.upsertBlock(week, 'sat', 0, block, 'remove-activity');
    remote = null;
    await SupabaseSync.upsertBlock(week, 'sat', 0, { tagId: 'work' }, 'single-activity');
  })()`);
  assert.equal(run('stats.totalTaggedMinutes'), 90);
  assert.equal(run('stats.scheduledWorkMinutes'), 90);
  assert.equal(run('stats.tagBreakdown.map(item => item.minutes).join()'), '45,45');
  assert.equal(run('getBlockTagIds(downloaded).join()'), 'work,study');
  assert.equal(run('writes[0].additional_tag_ids.join()'), 'study');
  assert.equal(run('writes[1].additional_tag_ids.length'), 0);
  assert.equal(run("Object.hasOwn(writes[2], 'additional_tag_ids')"), false);
});

test('overnight assignments remain blocked until the next calendar date reaches their end', () => {
  const run = loadCalendar();
  run(`
    const previousWeek = '2026-11-28';
    const currentWeek = '2026-12-05';
    weekSchedules[previousWeek] = { ...currentScheduleSettings(), wakeTime: '12:00', bedtime: '04:00' };
    const source = getWeekSchedule(previousWeek).find(block => block.endTimeStr === '01:30');
    getBlockData(previousWeek, 'fri', source.blockIndex).blockTasks['tsk-6'] = { assigned: true, completed: false };
    const target = { weekKey: currentWeek, dayId: 'sat', blockIndex: 0 };
  `);
  assert.equal(run("getTasksAssignedToOtherActiveBlocks(target, { todayDayId: 'sat', totalMinutesOfDay: 89 }, currentWeek).has('tsk-6')"), true);
  assert.equal(run("getTasksAssignedToOtherActiveBlocks(target, { todayDayId: 'sat', totalMinutesOfDay: 90 }, currentWeek).has('tsk-6')"), false);
});

test('saving sleep settings validates both inputs and persists them through the preferences entry point', () => {
  const run = loadCalendar();
  run(`
    navigator.onLine = false;
    const fields = Object.fromEntries(Object.entries({
      settingsBeforeSleepInput: '40', settingsAfterWakeInput: '1000',
      settingsWorkBlockInput: '90', settingsBreakBlockInput: '30',
      settingsBedtimeInput: '23:30', settingsWakeTimeInput: '07:30'
    }).map(([id, value]) => [id, { value, validity: { badInput: false } }]));
    document.getElementById = id => fields[id] || null;
    document.querySelector = () => null;
  `);
  assert.equal(run('saveSettingsModalChanges()'), false);
  assert.equal(run("AppSettings.get('afterWakeMins')"), 0);
  run("fields.settingsAfterWakeInput.value = '25'");
  assert.equal(run('saveSettingsModalChanges()'), true);
  assert.equal(run('SCHEDULE_METADATA[0].durationMins'), 25);
  assert.equal(run("SCHEDULE_METADATA.find(block => block.type === 'winddown').durationMins"), 40);
  assert.equal(run("JSON.parse(localStorage.getItem(CONFIG.SETTINGS_KEY)).beforeSleepMins"), 40);
  assert.equal(run("PendingSyncManager.getQueue().find(action => action.type === 'upsert_settings').data.afterWakeMins"), 25);
});
