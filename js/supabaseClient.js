/* Optional user-managed Supabase connection. Device keys are configured locally. */

function isSupabasePublicKey(key) {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
  try {
    const payload = key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).role === 'anon';
  } catch {
    return false;
  }
}

function isCalendarDeviceKey(key) {
  return typeof key === 'string' && /^[0-9a-f]{64}$/.test(key);
}

const SupabaseSync = {
  client: null,
  isConfigured: false,
  status: 'offline',
  statusListeners: [],

  getConfig() {
    try {
      const value = JSON.parse(localStorage.getItem(CONFIG.SUPABASE_CONFIG_KEY));
      if (value && isSupabasePublicKey(value.key)) return value;
    } catch {}
    return { url: '', key: '', deviceKey: '' };
  },

  saveConfig(url, key, deviceKey) {
    if (PendingSyncManager.syncing) throw new Error('Wait for synchronization to finish');
    if (!url && !key && !deviceKey) {
      localStorage.removeItem(CONFIG.SUPABASE_CONFIG_KEY);
      this.init();
      this.setStatus('offline');
      return;
    }
    const endpoint = new URL(url);
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password ||
        endpoint.pathname !== '/' || endpoint.search || endpoint.hash ||
        !isSupabasePublicKey(key) || !isCalendarDeviceKey(deviceKey)) {
      throw new Error('Invalid endpoint or public key');
    }
    const current = this.getConfig();
    if (current.url === endpoint.origin && current.key === key && current.deviceKey === deviceKey && this.client) return;
    if (current.url && current.url !== endpoint.origin && PendingSyncManager.getQueue().length) {
      throw new Error('Pending edits belong to the current project');
    }
    localStorage.setItem(CONFIG.SUPABASE_CONFIG_KEY, JSON.stringify({ url: endpoint.origin, key, deviceKey }));
    this.init();
  },

  init() {
    const { url, key, deviceKey } = this.getConfig();
    this.client = null;
    this.isConfigured = false;
    if (!window.supabase || !url || !key || !isCalendarDeviceKey(deviceKey)) return;
    try {
      this.client = window.supabase.createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: {
          headers: { 'x-calendar-device-key': deviceKey },
          fetch: (input, init) => fetch(input, { ...init, redirect: 'error', credentials: 'omit', cache: 'no-store' })
        }
      });
      this.isConfigured = true;
    } catch {
      this.setStatus('error');
    }
  },

  onStatusChange(listener) { this.statusListeners.push(listener); },
  setStatus(status) {
    this.status = status;
    this.statusListeners.forEach(listener => listener(status));
  },

  async result(query) {
    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  async checkAccess() {
    const ready = await this.result(this.client.rpc('calendar_sync_ready'));
    if (ready !== true) {
      throw Object.assign(new Error('Calendar device access is required'), { code: 'calendar_device_access' });
    }
  },

  async fetchRows(table, orderedBy) {
    const rows = [];
    // Stop on an empty page to allow for server-side limits below the requested size.
    while (true) {
      let query = this.client.from(table).select('*', { count: 'exact' });
      for (const column of orderedBy) query = query.order(column, { ascending: true });
      const { data: page, count, error } = await query.range(rows.length, rows.length + 499);
      if (error) throw error;
      if (!Array.isArray(page) || !Number.isInteger(count)) throw new Error('Invalid cloud response');
      rows.push(...page);
      if (!page.length || rows.length >= count) return rows;
    }
  },

  fetchTags() { return this.fetchRows('planner_tags', ['created_at', 'id']); },
  upsertTag(tag) {
    return this.result(this.client.from('planner_tags').upsert({ id: tag.id, name: tag.name, color: tag.color }));
  },
  deleteTag(id) { return this.result(this.client.from('planner_tags').delete().eq('id', id)); },

  async fetchTasks() {
    const rows = await this.fetchRows('planner_tasks', ['created_at', 'id']);
    return rows.map(row => ({
      id: row.id, tagId: row.tag_id || 'misc', title: row.title,
      completed: row.completed, completedAt: row.completed_at
    }));
  },
  async upsertTask(task) {
    const tag = customTags.find(item => item.id === task.tagId);
    const row = {
      id: task.id, tag_id: tag?.id || null, title: task.title,
      completed: !!task.completed, completed_at: task.completedAt || null
    };
    const save = () => this.result(this.client.from('planner_tasks').upsert(row));
    try {
      await save();
    } catch (error) {
      if (error.code !== '23503' || !tag) throw error;
      await this.result(this.client.from('planner_tags').upsert(
        { id: tag.id, name: tag.name, color: tag.color }, { ignoreDuplicates: true }
      ));
      await save();
    }
  },
  deleteTask(id) { return this.result(this.client.from('planner_tasks').delete().eq('id', id)); },

  async fetchTemplates() {
    const rows = await this.fetchRows('planner_templates', ['created_at', 'id']);
    return rows.reverse().map(row => ({
      id: row.id, name: row.name, createdAt: row.created_at, totalBlocks: row.total_blocks,
      tagIds: row.tag_ids, blocksData: row.blocks_data
    }));
  },
  upsertTemplate(template) {
    return this.result(this.client.from('planner_templates').upsert({
      id: template.id, name: template.name, created_at: template.createdAt || new Date().toISOString(),
      total_blocks: template.totalBlocks || 0, tag_ids: template.tagIds || [],
      blocks_data: template.blocksData || {}, updated_at: new Date().toISOString()
    }));
  },
  deleteTemplate(id) { return this.result(this.client.from('planner_templates').delete().eq('id', id)); },

  async fetchAllBlocks() {
    const rows = await this.fetchRows('planner_blocks', ['week_key', 'day_id', 'block_index']);
    const result = {};
    for (const row of rows) {
      if (!isCalendarWeekKey(row.week_key) || !DAYS_OF_WEEK.some(day => day.id === row.day_id)) continue;
      (result[row.week_key] ??= {});
      (result[row.week_key][row.day_id] ??= {})[row.block_index] = {
        title: row.title, status: row.status, tagId: row.tag_id || 'misc',
        additionalTagIds: row.additional_tag_ids || [], notes: row.notes,
        blockTasks: row.block_tasks, taskOrder: row.task_order, pomodoro: row.pomodoro,
        updatedAt: row.updated_at
      };
    }
    return result;
  },

  async upsertBlock(weekKey, dayId, blockIndex, block, actionId) {
    const match = { week_key: weekKey, day_id: dayId, block_index: blockIndex };
    const table = () => this.client.from('planner_blocks');
    const existing = await this.result(table().select('*').match(match).maybeSingle());
    if (existing?.mutation_id === actionId) return existing.updated_at;
    const conflict = () => Object.assign(new Error('A different device changed this block'), { code: 'calendar_conflict' });
    if ((existing?.updated_at || null) !== (block.updatedAt || null)) throw conflict();

    const [tagId, ...additionalTagIds] = getBlockTagIds(block);
    const row = {
      ...match, title: block.title || '', status: block.status || 'pending', tag_id: tagId,
      notes: block.notes || '', block_tasks: block.blockTasks || {}, task_order: block.taskOrder || [],
      pomodoro: block.pomodoro || { sessions: 0, totalFocusMinutes: 0 }, mutation_id: actionId
    };
    if (additionalTagIds.length || existing?.additional_tag_ids?.length) {
      row.additional_tag_ids = additionalTagIds;
    }
    let saved;
    try {
      const query = existing
        ? table().update(row).match(match).eq('updated_at', existing.updated_at)
        : table().insert(row);
      saved = await this.result(query.select('updated_at').maybeSingle());
    } catch (error) {
      if (error.code === '23505') throw conflict();
      if (error.code === 'PGRST204' && error.message?.includes('additional_tag_ids')) {
        throw Object.assign(new Error('Block activity migration required'), { code: 'calendar_activity_schema' });
      }
      throw error;
    }
    if (!saved) throw conflict();
    return saved.updated_at;
  },

  async deleteBlock({ weekKey, dayId, blockIndex, updatedAt }) {
    const match = { week_key: weekKey, day_id: dayId, block_index: blockIndex };
    const table = () => this.client.from('planner_blocks');
    const existing = await this.result(table().select('updated_at').match(match).maybeSingle());
    if (!existing) return;
    const conflict = () => Object.assign(new Error('A different device changed this block'), { code: 'calendar_conflict' });
    if (existing.updated_at !== updatedAt) throw conflict();
    const deleted = await this.result(table().delete().match(match).eq('updated_at', updatedAt)
      .select('updated_at').maybeSingle());
    if (!deleted) throw conflict();
  },

  async saveWeekSchedule(weekKey, schedule) {
    const table = () => this.client.from('planner_settings');
    const key = `week_schedule:${weekKey}`;
    await this.result(table().upsert({ key, value: schedule }, { onConflict: 'key', ignoreDuplicates: true }));
    const saved = await this.result(table().select('value').eq('key', key).single());
    if (JSON.stringify(normalizeScheduleSettings(saved.value)) !== JSON.stringify(normalizeScheduleSettings(schedule))) {
      throw Object.assign(new Error('This week has a schedule from another device'), { code: 'calendar_conflict' });
    }
  },

  async clearAllCloudData() {
    await this.checkAccess();
    for (const [table, column] of [
      ['planner_blocks', 'week_key'], ['planner_tasks', 'id'], ['planner_templates', 'id'],
      ['planner_settings', 'key'], ['planner_tags', 'id']
    ]) {
      await this.result(this.client.from(table).delete().not(column, 'is', null));
    }
  },

  async fetchSettings() {
    const rows = await this.fetchRows('planner_settings', ['key']);
    return Object.fromEntries(rows.map(row => [row.key, row.value]));
  },

  upsertSettings(settings) {
    const rows = Object.entries(settings).map(([key, value]) => ({
      key, value, updated_at: new Date().toISOString()
    }));
    if (rows.length) return this.result(this.client.from('planner_settings').upsert(rows, { onConflict: 'key' }));
  }
};
