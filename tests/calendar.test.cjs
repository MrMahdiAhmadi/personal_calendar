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
