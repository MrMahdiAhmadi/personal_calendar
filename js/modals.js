/* =====================================================================
   Modals, Dialogs & Backup Operations (Bilingual Support)
   ===================================================================== */

const dialogStack = [];
let blockEditDraft = null;

function openPlannerDialog(id, onClose, focusId) {
  const dialog = document.getElementById(id);
  if (dialogStack.some(entry => entry.dialog === dialog)) return;
  const opener = document.activeElement;
  dialogStack.push({ dialog, onClose, opener });
  dialog.classList.remove('hidden', 'opacity-0');
  dialog.style.zIndex = String(60 + dialogStack.length);
  const box = dialog.firstElementChild;
  box.classList.remove('scale-95', 'translate-y-6');
  box.classList.add('scale-100', 'translate-y-0');
  updateDialogAccessibility();
  (document.getElementById(focusId) || dialog).focus({ preventScroll: true });
}

function closePlannerDialog(id) {
  const index = dialogStack.findIndex(entry => entry.dialog.id === id);
  if (index < 0) return;
  const [{ dialog, opener, returnFocus }] = dialogStack.splice(index, 1);
  dialog.classList.add('hidden', 'opacity-0');
  dialog.style.removeProperty('z-index');
  updateDialogAccessibility();
  if (index !== dialogStack.length) return;
  const target = opener?.isConnected && opener.getClientRects().length ? opener : returnFocus?.();
  (target?.getClientRects().length ? target : dialogStack.at(-1)?.dialog || document.getElementById('quickTodayTaskBtn'))?.focus({ preventScroll: true });
}

function updateDialogAccessibility() {
  const top = dialogStack.at(-1)?.dialog;
  document.body.classList.toggle('dialog-open', !!top);
  for (const element of document.body.children) {
    if (!element.matches('script, #toast')) {
      element.inert = (!!top && element !== top) || (element.id === 'pomodoroFloatingBar' && element.classList.contains('opacity-0'));
    }
    if (element.hasAttribute('role') && element.getAttribute('role') === 'dialog') {
      element.setAttribute('aria-modal', String(element === top));
    }
  }
}

function handlePlannerDialogKey(event) {
  const top = dialogStack.at(-1);
  if (!top) return false;
  if (event.key === 'Escape') {
    event.preventDefault();
    top.onClose();
  }
  if (event.key === 'Tab') {
    const controls = [...top.dialog.querySelectorAll('button, input, textarea, select, a[href], summary, [tabindex]')]
      .filter(element => element.tabIndex >= 0 && !element.disabled && element.getClientRects().length &&
        (element.type !== 'radio' || element.checked || !top.dialog.querySelector(`input[name="${element.name}"]:checked`)));
    const current = controls.indexOf(document.activeElement);
    if (!controls.length || current < 0 || (event.shiftKey ? current === 0 : current === controls.length - 1)) {
      event.preventDefault();
      (controls[event.shiftKey ? controls.length - 1 : 0] || top.dialog).focus();
    }
  }
  return true;
}

function makeBlockEditDraft(block, meta) {
  const tagIds = getBlockTagIds(block);
  return {
    base: JSON.parse(JSON.stringify(block)),
    meta: { type: meta.type, startMin: meta.startMin, endMin: meta.endMin },
    tagIds,
    activeTagId: tagIds[0],
    blockTasks: JSON.parse(JSON.stringify(block.blockTasks)),
    taskOrder: [...block.taskOrder],
    newTasks: [],
    bankCompletion: new Map(sharedTasksBank.map(task => [task.id, !!task.completed]))
  };
}

/* 1. Block Edit Modal */
function openEditModal(weekKey, dayId, blockIndex) {
  activeModalTarget = { weekKey, dayId, blockIndex };
  const meta = getWeekSchedule(weekKey)[blockIndex];
  const block = getBlockData(weekKey, dayId, blockIndex);
  blockEditDraft = makeBlockEditDraft(block, meta);
  const dayObj = DAYS_OF_WEEK.find(d => d.id === dayId);

  document.getElementById('modalTimeRange').textContent = formatTimeRange(meta);
  document.getElementById('modalDayPill').textContent = dayObj.name;

  if (meta.type === 'work') {
    document.getElementById('modalBlockType').textContent = I18N.t('modal_block_work_desc', { cycle: meta.cycleNumber, mins: meta.durationMins });
  } else if (meta.type === 'break') {
    document.getElementById('modalBlockType').textContent = I18N.t('modal_block_break_desc', { cycle: meta.cycleNumber, mins: meta.durationMins });
  } else {
    document.getElementById('modalBlockType').textContent = I18N.t('block_type_' + meta.type);
  }

  document.getElementById('modalTitleInput').value = block.title || '';
  document.getElementById('modalStatusSelect').value = block.status || 'pending';
  document.getElementById('modalNotesInput').value = block.notes || '';
  document.getElementById('modalQuickNewTaskInput').value = '';

  renderModalBlockActivities();
  renderModalBlockTasks();

  openPlannerDialog('blockModal', closeEditModal);
  document.getElementById('modalBox').scrollTop = 0;
  const opener = dialogStack.at(-1);
  if (opener?.dialog.id === 'blockModal') {
    opener.returnFocus = () => document.getElementById(`edit-${dayId}-${blockIndex}`);
  }

  if (window.lucide) window.lucide.createIcons();

  if (typeof pomodoroInit === 'function') {
    pomodoroInit();
  }
}

function closeEditModal() {
  if (!activeModalTarget) return;
  activeModalTarget = null;
  blockEditDraft = null;
  closePlannerDialog('blockModal');
  if (typeof pomodoroCleanup === 'function') pomodoroCleanup();
}

function saveBlockEdits(target, draft, fields) {
  const { weekKey, dayId, blockIndex } = target;
  const meta = getWeekSchedule(weekKey)[blockIndex];
  if (!meta || Object.entries(draft.meta).some(([key, value]) => meta[key] !== value)) return false;
  const block = getBlockData(weekKey, dayId, blockIndex);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const updates = {};
  for (const [key, value] of Object.entries({ ...fields, taskOrder: draft.taskOrder })) {
    if (same(value, draft.base[key])) continue;
    if (!same(block[key], draft.base[key]) && !same(block[key], value)) return false;
    updates[key] = value;
  }

  const baseTagIds = getBlockTagIds(draft.base);
  const currentTagIds = getBlockTagIds(block);
  const changesActivities = !same(draft.tagIds, baseTagIds);
  const changesTasks = !same(draft.blockTasks, draft.base.blockTasks) || !same(draft.taskOrder, draft.base.taskOrder);
  if (!same(currentTagIds, baseTagIds) && !same(currentTagIds, draft.tagIds) &&
      (changesActivities || changesTasks)) return false;
  if (changesActivities) {
    if (!same(block.blockTasks, draft.base.blockTasks) && !same(block.blockTasks, draft.blockTasks)) return false;
    const [tagId, ...additionalTagIds] = draft.tagIds;
    Object.assign(updates, { tagId, additionalTagIds });
  }

  const checklist = { ...block.blockTasks };
  const newTasks = new Map(draft.newTasks.map(task => [task.id, task]));
  const changedBankTasks = new Map(newTasks);
  let blockedTasks;
  for (const [id, value] of Object.entries(draft.blockTasks)) {
    const base = draft.base.blockTasks[id] || { assigned: false, completed: false };
    const current = checklist[id] || { assigned: false, completed: false };
    if (same(value, base)) continue;
    if (!same(current, base) && !same(current, value)) return false;
    const bankTask = newTasks.get(id) || sharedTasksBank.find(task => task.id === id);
    if (!bankTask) return false;
    if (value.assigned && !base.assigned) {
      blockedTasks ??= getTasksAssignedToOtherActiveBlocks(target);
      if (bankTask.completed || blockedTasks.has(id)) return false;
    }
    if (value.completed !== base.completed) {
      const wasCompleted = draft.bankCompletion.get(id) ?? false;
      if (!!bankTask.completed !== wasCompleted && !!bankTask.completed !== value.completed) return false;
      changedBankTasks.set(id, { ...bankTask, completed: value.completed, completedAt: value.completed ? new Date().toISOString() : null });
    }
    checklist[id] = value;
  }

  const blockChanged = Object.keys(updates).length > 0 || !same(checklist, block.blockTasks);
  if (!blockChanged && !changedBankTasks.size) return true;
  Object.assign(block, updates, { blockTasks: checklist });
  for (const [id, task] of changedBankTasks) {
    const index = sharedTasksBank.findIndex(entry => entry.id === id);
    if (index < 0) sharedTasksBank.push(task);
    else sharedTasksBank[index] = task;
  }
  if (blockChanged && isRecordedBlock(block)) recordWeekSchedule(weekKey);
  const actions = [...changedBankTasks.values()].map(task => ({ type: 'upsert_task', key: task.id, data: task }));
  if (blockChanged) actions.push({ type: 'upsert_block', key: `${weekKey}-${dayId}-${blockIndex}`, data: { ...target, block } });
  PendingSyncManager.enqueueAll(actions);
  if (blockChanged) saveAppData();
  if (changedBankTasks.size) saveTasksBank();
  return true;
}

function saveBlockModalChanges() {
  if (!blockEditDraft) return;
  addQuickTaskFromBlock(false);
  const fields = {
    title: document.getElementById('modalTitleInput').value.trim(),
    status: document.getElementById('modalStatusSelect').value,
    notes: document.getElementById('modalNotesInput').value.trim()
  };
  if (!saveBlockEdits(activeModalTarget, blockEditDraft, fields)) {
    showToast(I18N.t('edit_conflict'));
    return;
  }
  renderCurrentView();
  closeEditModal();
  showToast(I18N.t('toast_block_saved'));
}

let quickTaskContext = null;

function openQuickTask(taskId = null) {
  const existing = taskId && sharedTasksBank.find(task => task.id === taskId && !task.completed);
  if (taskId && !existing) return;

  const today = getCurrentTime();
  const week = getWeekKey();
  const destinations = getTaskDestinations(today, week, existing ? 7 : 1);
  const select = document.getElementById('quickTaskDestination');
  select.replaceChildren(new Option(I18N.t('ui_bank_destination'), 'bank', true, true));
  destinations.forEach(({ weekKey, dayId, meta }, index) => {
    const day = DAYS_OF_WEEK.find(entry => entry.id === dayId);
    const title = weeksData[weekKey]?.[dayId]?.[meta.blockIndex]?.title;
    const label = `${day.name} ${formatCalendarDay(weekKey, dayId)} · ${formatTimeRange(meta, true)}`;
    select.add(new Option(title ? `${label} · ${title}` : label, String(index)));
  });
  quickTaskContext = { taskId, destinations };
  const titleInput = document.getElementById('quickTaskTitle');
  const existingName = document.getElementById('quickTaskExistingName');
  titleInput.value = '';
  titleInput.required = !existing;
  titleInput.disabled = !!existing;
  document.getElementById('quickTaskTitleField').classList.toggle('hidden', !!existing);
  existingName.textContent = existing?.title || '';
  existingName.classList.toggle('hidden', !existing);
  document.getElementById('quickTaskHeading').textContent = I18N.t(existing ? 'ui_schedule_task' : 'today_add_task');
  document.getElementById('quickTaskSubmit').textContent = I18N.t(existing ? 'ui_schedule_task' : 'hub_add_task_btn');
  document.getElementById('quickTaskError').classList.add('hidden');
  openPlannerDialog('quickTaskModal', closeQuickTask, existing ? 'quickTaskDestination' : 'quickTaskTitle');
  if (existing) dialogStack.at(-1).returnFocus = () => {
    const row = [...document.getElementById('tasksHubListContainer').children].find(item => item.dataset.taskId === taskId);
    return row?.querySelector('[data-schedule-task]') || document.getElementById('tasksHubSearch');
  };
}

function closeQuickTask() {
  quickTaskContext = null;
  closePlannerDialog('quickTaskModal');
}

function submitQuickTask(event) {
  event.preventDefault();
  if (!quickTaskContext) return;
  const { taskId, destinations } = quickTaskContext;
  const value = document.getElementById('quickTaskDestination').value;
  const title = document.getElementById('quickTaskTitle').value.trim();
  if (!taskId && !title) {
    const titleInput = document.getElementById('quickTaskTitle');
    const error = document.getElementById('quickTaskError');
    error.textContent = I18N.t('ui_required_title');
    error.classList.remove('hidden');
    titleInput.focus();
    return;
  }
  const target = destinations[value];
  const result = saveQuickTask(title, taskId, target);
  if (result !== 'saved') {
    const error = document.getElementById('quickTaskError');
    error.textContent = I18N.t(result === 'choose' ? 'ui_choose_block' : 'ui_unavailable_block');
    error.classList.remove('hidden');
    return;
  }
  closeQuickTask();
  showToast(I18N.t(target ? 'ui_task_scheduled' : 'toast_task_added'));
}

function saveQuickTask(title, taskId, destination) {
  const existing = taskId && sharedTasksBank.find(task => task.id === taskId && !task.completed);
  if (taskId && !existing) return 'unavailable';
  if (!destination) {
    if (taskId) return 'choose';
    const task = createBankTask(title, 'misc');
    sharedTasksBank.push(task);
    PendingSyncManager.enqueue({ type: 'upsert_task', key: task.id, data: task });
    saveTasksBank();
    return 'saved';
  }
  const { weekKey, dayId, meta } = destination;
  const target = { weekKey, dayId, blockIndex: meta.blockIndex };
  if (isBlockTimePassed(weekKey, dayId, meta.blockIndex)) return 'unavailable';
  const block = getBlockData(weekKey, dayId, meta.blockIndex);
  const draft = makeBlockEditDraft(block, meta);
  const task = existing || createBankTask(title, draft.activeTagId);
  if (!draft.tagIds.includes(task.tagId)) {
    if (!isRecordedBlock(block)) draft.tagIds = [task.tagId];
    else draft.tagIds.push(task.tagId);
  }
  if (!existing) draft.newTasks.push(task);
  draft.blockTasks[task.id] = { assigned: true, completed: false };
  if (!saveBlockEdits(target, draft, {})) return 'unavailable';
  renderCurrentView();
  return 'saved';
}

/* 1.5 Weekly Routine Repetition & Templates Modal Operations */
function confirmWeekReplacement(weekKey, incoming, onAccept) {
  const current = Object.values(weeksData[weekKey] || {}).reduce((count, day) =>
    count + Object.values(day).filter(isRecordedBlock).length, 0);
  showConfirmDialog(I18N.t('ui_replace_week_title'), I18N.t('ui_replace_week', {
    week: formatWeekDates(weekKey), current, incoming
  }), onAccept);
}

function copyPreviousWeekRoutine() {
  const currentWeekKey = getWeekKey(weekOffset);
  const prevWeekKey = getWeekKey(weekOffset - 1);

  const prevRoutine = extractRoutineFromWeek(prevWeekKey);
  if (!prevRoutine || prevRoutine.totalBlocks === 0) {
    showToast(I18N.t('toast_prev_week_empty'));
    return;
  }

  confirmWeekReplacement(currentWeekKey, prevRoutine.totalBlocks, () => {
    applyRoutineToWeek(currentWeekKey, prevRoutine.blocksData);
    renderCurrentView();
    showToast(I18N.t('toast_prev_week_copied'));
  });
}

function openTemplatesModal() {
  const currentWeekKey = getWeekKey(weekOffset);
  const currentSummary = getWeekDataSummary(currentWeekKey);
  const metaEl = document.getElementById('currentWeekTemplateMeta');
  if (metaEl) {
    metaEl.textContent = I18N.t('ui_block_count', { count: currentSummary.count });
  }
  const inputEl = document.getElementById('newTemplateNameInput');
  if (inputEl) inputEl.value = '';

  renderTemplatesList();

  openPlannerDialog('templatesModal', closeTemplatesModal);
  if (window.lucide) window.lucide.createIcons();
}

function closeTemplatesModal() {
  closePlannerDialog('templatesModal');
}

function saveCurrentWeekAsTemplate() {
  const inputEl = document.getElementById('newTemplateNameInput');
  const name = inputEl ? inputEl.value.trim() : '';

  if (!name) {
    showToast(I18N.t('toast_template_name_required'));
    return;
  }

  const currentWeekKey = getWeekKey(weekOffset);
  const routine = extractRoutineFromWeek(currentWeekKey);

  if (!routine || routine.totalBlocks === 0) {
    showToast(I18N.t('toast_curr_week_empty'));
    return;
  }

  const newTemplate = {
    id: 'tmpl-' + Date.now(),
    name: name,
    createdAt: new Date().toISOString(),
    totalBlocks: routine.totalBlocks,
    tagIds: routine.tagIds,
    blocksData: routine.blocksData
  };

  weeklyTemplates.unshift(newTemplate);
  saveTemplatesData();

  if (inputEl) inputEl.value = '';
  renderTemplatesList();
  showToast(I18N.t('toast_template_saved', { name: escapeHtml(name) }));
}

function applyTemplateToCurrentWeek(templateId) {
  const template = weeklyTemplates.find(t => t.id === templateId);
  if (!template) return;

  const currentWeekKey = getWeekKey(weekOffset);
  const blocks = Object.values(template.blocksData).reduce((count, day) => count + Object.keys(day).length, 0);
  confirmWeekReplacement(currentWeekKey, blocks, () => {
    applyRoutineToWeek(currentWeekKey, template.blocksData);
    renderCurrentView();
    closeTemplatesModal();
    showToast(I18N.t('toast_template_applied', { name: template.name }));
  });
}

function promptDeleteTemplate(templateId) {
  const template = weeklyTemplates.find(t => t.id === templateId);
  if (!template) return;

  showConfirmDialog(
    I18N.t('confirm_delete_template_title'),
    I18N.t('confirm_delete_template_msg', { name: escapeHtml(template.name) }),
    () => {
      weeklyTemplates = weeklyTemplates.filter(t => t.id !== templateId);
      saveTemplatesData();
      PendingSyncManager.enqueue({
        type: 'delete_template',
        key: templateId,
        data: { id: templateId }
      });
      renderTemplatesList();
      showToast(I18N.t('toast_template_deleted'));
    }
  );
}

function promptClearLocalStore() {
  showConfirmDialog(
    I18N.t('confirm_clear_local_store_title'),
    I18N.t('confirm_clear_local_store_msg'),
    () => {
      // 1. Remove all planner keys from localStorage
      const plannerKeys = [
        CONFIG.STORAGE_KEY,
        CONFIG.TAGS_KEY,
        CONFIG.TASKS_BANK_KEY,
        CONFIG.TEMPLATES_KEY,
        CONFIG.DELETED_TASKS_KEY,
        CONFIG.SETTINGS_KEY,
        CONFIG.HIDE_BREAKS_KEY,
        CONFIG.VIEW_KEY,
        CONFIG.THEME_KEY
      ];

      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          plannerKeys.forEach(k => {
            if (k) window.localStorage.removeItem(k);
          });
        }
      } catch (e) {
        console.warn('localStorage clear error:', e);
      }

      // Clear memory store in SafeStorage
      if (typeof SafeStorage !== 'undefined' && SafeStorage.memoryStore) {
        SafeStorage.memoryStore = {};
      }

      // 2. Reset in-memory state variables to defaults
      weeksData = {};
      weekSchedules = {};
      PendingSyncManager.clear();
      saveWeekSchedules();
      customTags = (typeof DEFAULT_TAGS !== 'undefined') ? JSON.parse(JSON.stringify(DEFAULT_TAGS)) : [];
      sharedTasksBank = (typeof DEFAULT_TASK_BANK !== 'undefined') ? JSON.parse(JSON.stringify(DEFAULT_TASK_BANK)) : [];
      weeklyTemplates = [];
      hideBreaks = false;

      // 3. Reset AppSettings to default settings
      if (typeof AppSettings !== 'undefined' && typeof DEFAULT_SETTINGS !== 'undefined') {
        AppSettings._data = { ...DEFAULT_SETTINGS };
      }

      // 4. Rebuild schedule metadata
      if (typeof generateScheduleDefinition === 'function') {
        SCHEDULE_METADATA = generateScheduleDefinition(DEFAULT_SETTINGS);
      }

      // 5. Ensure current week structure and re-render everything
      const curWeekKey = getWeekKey(weekOffset);
      ensureWeekStructure(curWeekKey);

      if (typeof renderDayTabs === 'function') renderDayTabs();
      if (typeof populateTagsDropdowns === 'function') populateTagsDropdowns();
      if (typeof renderCustomTagsList === 'function') renderCustomTagsList();
      if (typeof renderTasksHubFilterTabs === 'function') renderTasksHubFilterTabs();
      if (typeof renderTasksHubList === 'function') renderTasksHubList();
      if (typeof renderTemplatesList === 'function') renderTemplatesList();
      if (typeof renderCurrentView === 'function') renderCurrentView();
      if (typeof updateCompletionCounters === 'function') updateCompletionCounters();
      if (typeof updateLiveIranTicker === 'function') updateLiveIranTicker();

      closeSettingsModal();
      showToast(I18N.t('toast_local_store_cleared'));
    }
  );
}

function promptClearCloudDatabase() {
  if (!SupabaseSync.isConfigured) {
    showToast(I18N.t('toast_supabase_db_not_connected'));
    return;
  }

  showConfirmDialog(
    I18N.t('confirm_clear_supabase_db_title'),
    I18N.t('confirm_clear_supabase_db_msg'),
    async () => {
      try {
        showToast(I18N.t('toast_cloud_uploading'));
        if (PendingSyncManager.syncing) throw new Error('Wait for synchronization to finish');
        recordRecovery({ reason: 'before-cloud-clear', snapshot: getFullBackupPayload(false) });
        const generation = PendingSyncManager.generation;
        PendingSyncManager.syncing = true;
        try {
          await SupabaseSync.clearAllCloudData();
        } finally {
          PendingSyncManager.syncing = false;
        }
        if (generation === PendingSyncManager.generation) PendingSyncManager.clear();
        SafeStorage.setItem(CONFIG.RESTORE_PAUSED_KEY, 'no');
        await triggerDatabaseSync(false, true, true);
        showToast(I18N.t('toast_supabase_db_cleared'));
      } catch (err) {
        console.error('Failed to clean cloud database:', err);
        showToast('Error cleaning cloud database: ' + (err.message || 'Unknown error'));
      }
    }
  );
}

function renderTemplatesList() {
  const container = document.getElementById('templatesListContainer');
  const countEl = document.getElementById('savedTemplatesCount');
  if (!container) return;

  container.innerHTML = '';
  if (countEl) {
    countEl.textContent = `${I18N.digits(weeklyTemplates.length)} ${I18N.t('templates_btn')}`;
  }

  if (weeklyTemplates.length === 0) {
    container.innerHTML = `
      <div class="p-6 text-center text-slate-400 dark:text-slate-500 bg-slate-50/50 dark:bg-slate-800/20 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
        <i data-lucide="layers" class="w-8 h-8 mx-auto mb-2 opacity-50 text-violet-400"></i>
        <p class="text-xs">${I18N.t('no_templates_msg')}</p>
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  weeklyTemplates.forEach(tmpl => {
    const card = document.createElement('div');
    card.className = 'p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 shadow-xs flex flex-col gap-2.5 transition hover:border-violet-300 dark:hover:border-violet-800';

    const dateStr = tmpl.createdAt ? tmpl.createdAt.slice(0, 10) : '';

    // Render tag chips
    let tagsHtml = '';
    if (Array.isArray(tmpl.tagIds)) {
      tmpl.tagIds.slice(0, 4).forEach(tid => {
        const tag = getTagById(tid);
        tagsHtml += `
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium" style="background-color: ${tag.color}1a; color: ${tag.color};">
            <span class="w-1.5 h-1.5 rounded-full" style="background-color: ${tag.color}"></span>
            <span>${escapeHtml(I18N.tagName(tag))}</span>
          </span>
        `;
      });
      if (tmpl.tagIds.length > 4) {
        tagsHtml += `<span class="text-[10px] text-slate-400 self-center">+${tmpl.tagIds.length - 4}</span>`;
      }
    }

    card.innerHTML = `
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0 flex-1">
          <h4 class="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
            <i data-lucide="bookmark" class="w-3.5 h-3.5 text-violet-500 flex-shrink-0"></i>
            <span>${escapeHtml(tmpl.name)}</span>
          </h4>
          <div class="flex items-center gap-2 mt-1 text-[11px] text-slate-400">
            <span>${I18N.t('template_blocks_count', { count: tmpl.totalBlocks || 0 })}</span>
            <span>•</span>
            <span>${I18N.t('template_created_at', { date: dateStr })}</span>
          </div>
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          <button onclick="promptDeleteTemplate('${tmpl.id}')" class="p-1.5 rounded-lg hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 text-slate-400 transition" title="${I18N.t('delete_template_btn')}">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
          <button onclick="applyTemplateToCurrentWeek('${tmpl.id}')" class="flex items-center gap-1 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-semibold shadow-sm transition">
            <i data-lucide="arrow-down-circle" class="w-3.5 h-3.5"></i>
            <span>${I18N.t('apply_template_btn')}</span>
          </button>
        </div>
      </div>
      ${tagsHtml ? `<div class="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-100 dark:border-slate-800/60">${tagsHtml}</div>` : ''}
    `;

    container.appendChild(card);
  });

  if (window.lucide) window.lucide.createIcons();
}

/* 2. Central Tasks Hub Modal */
function openTasksHubModal() {
  renderTasksHubFilterTabs();
  renderTasksHubList();
  openPlannerDialog('tasksHubModal', closeTasksHubModal);
  if (window.lucide) window.lucide.createIcons();
}

function closeTasksHubModal() {
  closePlannerDialog('tasksHubModal');
  if (activeModalTarget) {
    renderModalBlockTasks();
  }
  renderCurrentView();
}

/* 3. Custom Tags Modal (Delegates to Settings Modal Tags Tab) */
function openTagsModal() {
  openSettingsModal('tags');
}

function closeTagsModal() {
  closeSettingsModal();
}

/* 3.5 Keyboard Shortcuts Modal */
function openShortcutsModal() {
  openPlannerDialog('shortcutsModal', closeShortcutsModal);
  if (window.lucide) window.lucide.createIcons();
}

function closeShortcutsModal() {
  closePlannerDialog('shortcutsModal');
}

/* 4. Settings Modal */
function populateSleepBufferInputs() {
  const beforeInput = document.getElementById('settingsBeforeSleepInput');
  const afterInput = document.getElementById('settingsAfterWakeInput');
  if (beforeInput) beforeInput.value = AppSettings.get('beforeSleepMins') ?? '';
  if (afterInput) afterInput.value = AppSettings.get('afterWakeMins');
}

function readSleepBufferInputs() {
  const beforeInput = document.getElementById('settingsBeforeSleepInput');
  const afterInput = document.getElementById('settingsAfterWakeInput');
  if (beforeInput?.validity.badInput || afterInput?.validity.badInput) {
    return { beforeSleepMins: NaN, afterWakeMins: NaN };
  }
  return {
    beforeSleepMins: beforeInput?.value ? Number(beforeInput.value) : null,
    afterWakeMins: Number(afterInput?.value || 0)
  };
}

function updateSettingsCyclesHelper() {
  const workInput = document.getElementById('settingsWorkBlockInput');
  const breakInput = document.getElementById('settingsBreakBlockInput');
  const bedInput = document.getElementById('settingsBedtimeInput');
  const wakeInput = document.getElementById('settingsWakeTimeInput');
  const helper = document.getElementById('settingsCyclesHelper');
  const sleepHelper = document.getElementById('settingsSleepHelper');

  const bedVal = bedInput ? bedInput.value : (AppSettings.get('bedtime') || '23:30');
  const wakeVal = wakeInput ? wakeInput.value : (AppSettings.get('wakeTime') || '07:30');

  const awakeMins = minutesAwake(bedVal, wakeVal);
  const sleepMins = 1440 - awakeMins;

  if (sleepHelper) {
    const sH = Math.floor(sleepMins / 60);
    const sM = sleepMins % 60;
    const aH = (awakeMins / 60).toFixed(1).replace('.0', '');
    if (typeof I18N !== 'undefined' && I18N.t) {
      sleepHelper.textContent = I18N.t('settings_sleep_helper', {
        hours: sH,
        mins: sM,
        awake: aH
      });
    } else {
      sleepHelper.textContent = `${sH}h ${sM}m sleep • ${aH}h awake per day`;
    }
  }

  if (!workInput || !breakInput || !helper) return;

  const work = parseInt(workInput.value, 10);
  const rest = parseInt(breakInput.value, 10);

  const { beforeSleepMins, afterWakeMins } = readSleepBufferInputs();
  if (work > 0 && rest > 0 && validSleepBuffers(beforeSleepMins, afterWakeMins, awakeMins)) {
    const cycleMins = work + rest;
    const cycles = Math.floor((awakeMins - (beforeSleepMins ?? 0) - afterWakeMins) / cycleMins);
    const totalMinutesCovered = cycles * cycleMins;
    const hours = Math.floor(totalMinutesCovered / 60);
    const mins = totalMinutesCovered % 60;
    const hoursText = mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;

    if (typeof I18N !== 'undefined' && I18N.t) {
      helper.textContent = I18N.t('settings_cycles_helper', {
        cycles: cycles,
        total: cycles * 2,
        hours: hoursText
      });
    } else {
      helper.textContent = `≈ ${cycles} full cycles in awake hours (${cycles * 2} blocks, ${hoursText} total)`;
    }
  } else {
    helper.textContent = '';
  }
}

function switchSettingsTab(tabName = 'preferences') {
  const tabs = ['preferences', 'cloud', 'backup', 'tags'];
  tabs.forEach(t => {
    const tabBtn = document.getElementById(`settingsTabBtn-${t}`);
    const tabPane = document.getElementById(`settingsTabPane-${t}`);
    if (tabBtn) {
      if (t === tabName) {
        tabBtn.className = 'flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white shadow-sm transition whitespace-nowrap';
      } else {
        tabBtn.className = 'flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap';
      }
    }
    if (tabPane) {
      if (t === tabName) {
        tabPane.classList.remove('hidden');
      } else {
        tabPane.classList.add('hidden');
      }
    }
  });

  if (tabName === 'cloud') {
    updateSupabaseModalStatus();
  } else if (tabName === 'tags') {
    renderCustomTagsList();
  }

  if (window.lucide && lucide.createIcons) lucide.createIcons();
}

function openSettingsModal(defaultTab = 'preferences') {
  switchSettingsTab(defaultTab);
  updateBackupRecoveryButton();
  const currentLang = (typeof AppSettings !== 'undefined') ? AppSettings.get('language') : I18N.currentLang;
  const currentCal = (typeof AppSettings !== 'undefined') ? AppSettings.get('calendarType') : 'gregorian';
  const currentTz = (typeof AppSettings !== 'undefined') ? AppSettings.get('timezone') : 'system';
  const currentWork = (typeof AppSettings !== 'undefined') ? (AppSettings.get('workBlockMins') || 90) : 90;
  const currentBreak = (typeof AppSettings !== 'undefined') ? (AppSettings.get('breakBlockMins') || 30) : 30;
  const currentBedtime = (typeof AppSettings !== 'undefined') ? (AppSettings.get('bedtime') || '23:30') : '23:30';
  const currentWakeTime = (typeof AppSettings !== 'undefined') ? (AppSettings.get('wakeTime') || '07:30') : '07:30';

  // Language radio
  const langRadio = document.querySelector(`input[name="settingsLanguage"][value="${currentLang}"]`);
  if (langRadio) langRadio.checked = true;

  // Calendar radio
  const calRadio = document.querySelector(`input[name="settingsCalendar"][value="${currentCal}"]`);
  if (calRadio) calRadio.checked = true;

  // Sleep / Wake times
  const bedtimeInput = document.getElementById('settingsBedtimeInput');
  const wakeTimeInput = document.getElementById('settingsWakeTimeInput');
  const sleepError = document.getElementById('settingsSleepError');

  if (bedtimeInput) bedtimeInput.value = currentBedtime;
  if (wakeTimeInput) wakeTimeInput.value = currentWakeTime;
  populateSleepBufferInputs();
  if (sleepError) {
    sleepError.textContent = '';
    sleepError.classList.add('hidden');
  }

  // Block durations
  const workInput = document.getElementById('settingsWorkBlockInput');
  const breakInput = document.getElementById('settingsBreakBlockInput');
  const durationError = document.getElementById('settingsDurationError');

  if (workInput) workInput.value = currentWork;
  if (breakInput) breakInput.value = currentBreak;
  if (durationError) {
    durationError.textContent = '';
    durationError.classList.add('hidden');
  }
  updateSettingsCyclesHelper();

  // Timezone radio & input
  const isCustomTz = currentTz !== 'system';
  const tzRadio = document.querySelector(`input[name="settingsTimezoneType"][value="${isCustomTz ? 'custom' : 'system'}"]`);
  if (tzRadio) tzRadio.checked = true;

  const customTzContainer = document.getElementById('settingsCustomTzContainer');
  const customTzInput = document.getElementById('settingsCustomTzInput');
  const tzError = document.getElementById('settingsTzError');

  if (customTzContainer) {
    if (isCustomTz) {
      customTzContainer.classList.remove('hidden');
    } else {
      customTzContainer.classList.add('hidden');
    }
  }

  if (customTzInput) {
    customTzInput.value = isCustomTz ? currentTz : ((typeof AppSettings !== 'undefined' && AppSettings.getTimezone) ? AppSettings.getTimezone() : 'UTC');
  }

  if (tzError) {
    tzError.classList.add('hidden');
  }

  // Populate Cloud Inputs if fields exist
  if (typeof SupabaseSync !== 'undefined' && SupabaseSync.getConfig) {
    const cfg = SupabaseSync.getConfig();
    const sbUrlEl = document.getElementById('sbUrlInput');
    const sbKeyEl = document.getElementById('sbKeyInput');
    if (sbUrlEl) sbUrlEl.value = cfg.url || '';
    if (sbKeyEl) sbKeyEl.value = cfg.key || '';
    document.getElementById('sbDeviceKey').value = cfg.deviceKey || '';
    updateSupabaseModalStatus();
  }

  renderCustomTagsList();

  openPlannerDialog('settingsModal', closeSettingsModal);

  if (window.lucide) window.lucide.createIcons();
}

function closeSettingsModal() {
  closePlannerDialog('settingsModal');
}

function validateTimezoneIdentifier(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch (e) {
    return false;
  }
}

function saveSettingsModalChanges() {
  const langRadio = document.querySelector('input[name="settingsLanguage"]:checked');
  const calRadio = document.querySelector('input[name="settingsCalendar"]:checked');
  const tzRadio = document.querySelector('input[name="settingsTimezoneType"]:checked');
  const customTzInput = document.getElementById('settingsCustomTzInput');
  const tzError = document.getElementById('settingsTzError');
  const workInput = document.getElementById('settingsWorkBlockInput');
  const breakInput = document.getElementById('settingsBreakBlockInput');
  const durationError = document.getElementById('settingsDurationError');
  const bedtimeInput = document.getElementById('settingsBedtimeInput');
  const wakeTimeInput = document.getElementById('settingsWakeTimeInput');
  const sleepError = document.getElementById('settingsSleepError');

  const newLang = langRadio ? langRadio.value : 'en';
  const newCal = calRadio ? calRadio.value : 'gregorian';
  const isCustomTz = tzRadio ? tzRadio.value === 'custom' : false;

  const newBedtime = bedtimeInput ? bedtimeInput.value.trim() : DEFAULT_SETTINGS.bedtime;
  const newWakeTime = wakeTimeInput ? wakeTimeInput.value.trim() : DEFAULT_SETTINGS.wakeTime;
  const { beforeSleepMins, afterWakeMins } = readSleepBufferInputs();

  let sleepErrorKey = '';
  if (!newBedtime || !newWakeTime || newBedtime === newWakeTime) {
    sleepErrorKey = 'settings_time_invalid';
  } else if (!validSleepBuffers(beforeSleepMins, afterWakeMins, minutesAwake(newBedtime, newWakeTime))) {
    sleepErrorKey = 'settings_sleep_buffer_invalid';
  }
  if (sleepErrorKey) {
    if (sleepError) {
      sleepError.textContent = I18N.t(sleepErrorKey);
      sleepError.classList.remove('hidden');
    }
    return false;
  }
  if (sleepError) {
    sleepError.textContent = '';
    sleepError.classList.add('hidden');
  }

  // Validate block durations
  const rawWork = workInput ? String(workInput.value).trim() : '';
  const rawBreak = breakInput ? String(breakInput.value).trim() : '';
  const workMins = parseInt(rawWork, 10);
  const breakMins = parseInt(rawBreak, 10);

  let durationErrorMessage = '';
  if (isNaN(workMins) || workMins < 10 || workMins > 180 || workMins % 5 !== 0) {
    durationErrorMessage = typeof I18N !== 'undefined'
      ? I18N.t('settings_work_invalid')
      : 'Work duration must be a multiple of 5 between 10 and 180 minutes.';
  } else if (isNaN(breakMins) || breakMins < 5 || breakMins > 60 || breakMins % 5 !== 0) {
    durationErrorMessage = typeof I18N !== 'undefined'
      ? I18N.t('settings_break_invalid')
      : 'Break duration must be a multiple of 5 between 5 and 60 minutes.';
  }

  if (durationErrorMessage) {
    if (durationError) {
      durationError.textContent = durationErrorMessage;
      durationError.classList.remove('hidden');
    }
    return false;
  }
  if (durationError) {
    durationError.textContent = '';
    durationError.classList.add('hidden');
  }

  let newTz = 'system';
  if (isCustomTz) {
    const tzVal = (customTzInput ? customTzInput.value : '').trim();
    if (!validateTimezoneIdentifier(tzVal)) {
      if (tzError) {
        tzError.classList.remove('hidden');
      }
      return false;
    }
    newTz = tzVal;
  }

  if (tzError) tzError.classList.add('hidden');

  const currentWeekIsLocked = !!weekSchedules[getWeekKey()];
  const oldSchedule = currentScheduleSettings();
  AppSettings.set('workBlockMins', workMins);
  AppSettings.set('breakBlockMins', breakMins);
  AppSettings.set('bedtime', newBedtime);
  AppSettings.set('wakeTime', newWakeTime);
  AppSettings.set('beforeSleepMins', beforeSleepMins);
  AppSettings.set('afterWakeMins', afterWakeMins);
  AppSettings.set('timezone', newTz);
  AppSettings.set('calendarType', newCal);
  AppSettings.set('language', newLang);

  const settingsObj = {
    ...currentScheduleSettings(),
    timezone: newTz,
    calendarType: newCal,
    language: newLang
  };

  PendingSyncManager.enqueue({
    type: 'upsert_settings',
    key: 'app_settings',
    data: settingsObj
  });

  if (typeof generateScheduleDefinition === 'function') {
    SCHEDULE_METADATA = generateScheduleDefinition();
  }

  if (I18N.currentLang !== newLang) {
    I18N.setLanguage(newLang);
  } else {
    updateLiveIranTicker();
    renderDayTabs();
    renderCurrentView();
  }

  closeSettingsModal();
  const scheduleChanged = JSON.stringify(currentScheduleSettings()) !== JSON.stringify(oldSchedule);
  showToast(I18N.t(scheduleChanged && currentWeekIsLocked ? 'settings_schedule_future' : 'toast_settings_saved'));
  return true;
}

/* 4. Supabase Cloud Settings Modal (Deep links into Settings Modal Cloud tab) */
function openSupabaseModal() {
  openSettingsModal('cloud');
}

function closeSupabaseModal() {
  closeSettingsModal();
}

function updateSupabaseModalStatus() {
  const status = SupabaseSync.status;
  const message = {
    connected: 'sb_status_connected', syncing: 'sb_status_syncing',
    error: 'cloud_error', conflict: 'cloud_conflict', paused: 'cloud_restore_paused',
    'device-access': 'cloud_device_access', 'activity-schema': 'cloud_activity_schema'
  }[status] || 'sb_status_offline';
  document.getElementById('sbConnectionStatus').textContent = I18N.t(message);
  const pending = PendingSyncManager.getQueue().length;
  const last = PendingSyncManager.lastSuccess;
  document.getElementById('sbStatusDetails').textContent = [
    pending ? I18N.t('cloud_pending', { count: pending }) : '',
    last ? I18N.t('cloud_last_sync', { time: last.toLocaleString(I18N.currentLang) }) : ''
  ].filter(Boolean).join(' · ');
  document.getElementById('sbUseCloud').classList.toggle('hidden', status !== 'conflict' && status !== 'paused');
}

async function saveSupabaseSettings() {
  try {
    SupabaseSync.saveConfig(
      document.getElementById('sbUrlInput').value.trim(),
      document.getElementById('sbKeyInput').value.trim(),
      document.getElementById('sbDeviceKey').value.trim()
    );
    await triggerDatabaseSync(false);
  } catch {
    showToast(I18N.t('cloud_bad_config'));
  }
  updateSupabaseModalStatus();
}

async function useCloudCalendar() {
  if (PendingSyncManager.syncing || !SupabaseSync.isConfigured) return;
  showConfirmDialog(I18N.t('cloud_use_server'), I18N.t('cloud_confirm_server'), async () => {
    try {
      await SupabaseSync.checkAccess();
      recordRecovery({ reason: 'before-using-cloud', snapshot: getFullBackupPayload(false) });
      PendingSyncManager.clear();
      SafeStorage.setItem(CONFIG.RESTORE_PAUSED_KEY, 'no');
      await triggerDatabaseSync(true, true, true);
    } catch {
      showToast(I18N.t('cloud_error'));
    }
  });
}

async function uploadLocalDataToSupabase() {
  if (!SupabaseSync.isConfigured || PendingSyncManager.syncing) {
    showToast(I18N.t('sb_status_offline'));
    return;
  }
  try {
    await SupabaseSync.checkAccess();
    const actions = [
      ...customTags.map(data => ({ type: 'upsert_tag', key: data.id, data })),
      ...sharedTasksBank.map(data => ({ type: 'upsert_task', key: data.id, data })),
      ...weeklyTemplates.map(data => ({ type: 'upsert_template', key: data.id, data })),
      ...Object.entries(weekSchedules).map(([key, data]) => ({ type: 'save_week_schedule', key, data })),
      { type: 'upsert_settings', key: 'app_settings', data: getFullBackupPayload(false).settings }
    ];
    for (const [weekKey, week] of Object.entries(weeksData)) {
      for (const [dayId, day] of Object.entries(week)) {
        for (const [blockIndex, block] of Object.entries(day)) {
          if (!isRecordedBlock(block)) continue;
          actions.push({
            type: 'upsert_block', key: `${weekKey}-${dayId}-${blockIndex}`,
            data: { weekKey, dayId, blockIndex: Number(blockIndex), block }
          });
        }
      }
    }
    PendingSyncManager.enqueueAll(actions);
    SafeStorage.setItem(CONFIG.RESTORE_PAUSED_KEY, 'no');
    await triggerDatabaseSync(true);
  } catch {
    showToast(I18N.t('cloud_error'));
  }
}

/* 5. Reset & Deletion Operations */
function promptResetDay() {
  const dayObj = DAYS_OF_WEEK.find(d => d.id === selectedDayId);
  showConfirmDialog(
    I18N.t('confirm_reset_day_title', { day: dayObj.name }),
    I18N.t('confirm_reset_day_msg', { day: dayObj.name }),
    () => {
      const curWeekKey = getWeekKey(weekOffset);
      if (weeksData[curWeekKey] && weeksData[curWeekKey][selectedDayId]) {
        const previousDay = weeksData[curWeekKey][selectedDayId];
        weeksData[curWeekKey][selectedDayId] = {};
        saveAppData();
        queueRemovedBlocks(curWeekKey, { [selectedDayId]: previousDay });

        renderCurrentView();
        showToast(I18N.t('toast_day_cleared'));
      }
    }
  );
}

function promptResetWeek() {
  showConfirmDialog(
    I18N.t('confirm_reset_week_title'),
    I18N.t('confirm_reset_week_msg'),
    () => {
      const curWeekKey = getWeekKey(weekOffset);
      const previousWeek = weeksData[curWeekKey] || {};
      weeksData[curWeekKey] = {};
      ensureWeekStructure(curWeekKey);
      saveAppData();
      queueRemovedBlocks(curWeekKey, previousWeek);

      renderCurrentView();
      showToast(I18N.t('toast_week_cleared'));
    }
  );
}

function showConfirmDialog(title, message, onAccept) {
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  pendingConfirmAction = onAccept;

  openPlannerDialog('confirmDialog', closeConfirmDialog, 'confirmCancelBtn');
}

function closeConfirmDialog() {
  pendingConfirmAction = null;
  closePlannerDialog('confirmDialog');
}

/* 6. Backup, Export & Import */
function getFullBackupPayload(includeRecovery = true) {
  const payload = {
    version: '4.0',
    exportedAt: new Date().toISOString(),
    settings: {
      ...currentScheduleSettings(), timezone: AppSettings.get('timezone'),
      calendarType: AppSettings.get('calendarType'), language: I18N.currentLang
    },
    customTags, sharedTasksBank, weeklyTemplates, weeksData, weekSchedules,
    pendingEdits: PendingSyncManager.getQueue()
  };
  if (includeRecovery) payload.recovery = readRecovery();
  return JSON.parse(JSON.stringify(payload));
}

function validateCalendarBackup(parsed) {
  const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const id = value => typeof value === 'string' && /^[A-Za-z0-9_-]+$/.test(value) &&
    !['__proto__', 'constructor', 'prototype'].includes(value);
  const optionalText = value => value === undefined || typeof value === 'string';
  const status = value => value === undefined || ['pending', 'completed', 'in-progress', 'skipped'].includes(value);
  const record = (value, test) => object(value) && Object.entries(value).every(([key, item]) => test(key, item));
  const tag = value => object(value) && id(value.id) && typeof value.name === 'string' &&
    /^#[0-9a-f]{6}$/i.test(value.color);
  const task = value => object(value) && id(value.id) && id(value.tagId) && typeof value.title === 'string' &&
    (value.completed === undefined || typeof value.completed === 'boolean') &&
    (value.completedAt == null || typeof value.completedAt === 'string');
  const block = value => object(value) && optionalText(value.title) && optionalText(value.notes) &&
    (value.updatedAt == null || optionalText(value.updatedAt)) && status(value.status) && (value.tagId === undefined || id(value.tagId)) &&
    (value.additionalTagIds === undefined || Array.isArray(value.additionalTagIds) && value.additionalTagIds.every(id)) &&
    (value.blockTasks === undefined || record(value.blockTasks, (key, entry) =>
      id(key) && object(entry) && typeof entry.assigned === 'boolean' && typeof entry.completed === 'boolean')) &&
    (value.taskOrder === undefined || Array.isArray(value.taskOrder) && value.taskOrder.every(id)) &&
    (value.pomodoro === undefined || object(value.pomodoro) && ['sessions', 'totalFocusMinutes'].every(key =>
      Number.isFinite(value.pomodoro[key]) && value.pomodoro[key] >= 0));
  const week = value => record(value, (day, entries) =>
    DAYS_OF_WEEK.some(entry => entry.id === day) &&
    record(entries, (index, item) => /^(0|[1-9]\d{0,2})$/.test(index) && block(item)));
  const template = value => object(value) && id(value.id) && typeof value.name === 'string' &&
    (value.tagIds === undefined || Array.isArray(value.tagIds) && value.tagIds.every(id)) && week(value.blocksData);
  const key = value => isCalendarWeekKey(value) || !!legacyWeekDate(value, 'sat');
  const list = (value, test) => value === undefined || Array.isArray(value) && value.every(test);
  const normalizeSettings = source => normalizeScheduleSettings({
    ...currentScheduleSettings(),
    beforeSleepMins: DEFAULT_SETTINGS.beforeSleepMins,
    afterWakeMins: DEFAULT_SETTINGS.afterWakeMins,
    ...Object.fromEntries(Object.keys(currentScheduleSettings()).filter(name => name in source).map(name => [name, source[name]]))
  });
  if (!object(parsed) || !record(parsed.weeksData, (date, value) => key(date) && week(value)) ||
      !list(parsed.customTags, tag) || !list(parsed.sharedTasksBank, task) || !list(parsed.weeklyTemplates, template) ||
      (parsed.weekSchedules !== undefined && !record(parsed.weekSchedules, (date, config) =>
        isCalendarWeekKey(date) && !!normalizeScheduleSettings(config))) ||
      (parsed.settings !== undefined && !object(parsed.settings))) return null;
  const settings = normalizeSettings(parsed.settings || {});
  if (!settings) return null;
  const { timezone, calendarType, language } = parsed.settings || {};
  if (timezone !== undefined) {
    if (timezone !== 'system' && !validateTimezoneIdentifier(timezone)) return null;
    settings.timezone = timezone;
  }
  if (calendarType !== undefined) {
    if (!['gregorian', 'persian'].includes(calendarType)) return null;
    settings.calendarType = calendarType;
  }
  if (language !== undefined) {
    if (!['en', 'fa'].includes(language)) return null;
    settings.language = language;
  }
  const action = value => {
    if (!object(value) || typeof value.key !== 'string' || !object(value.data)) return false;
    const { data, type } = value;
    switch (type) {
      case 'upsert_tag': return tag(data);
      case 'upsert_task': return task(data);
      case 'upsert_template': return template(data);
      case 'delete_tag': case 'delete_task': case 'delete_template': return id(data.id);
      case 'upsert_block': return key(data.weekKey) && DAYS_OF_WEEK.some(day => day.id === data.dayId) &&
        Number.isInteger(data.blockIndex) && data.blockIndex >= 0 && block(data.block);
      case 'delete_block': return key(data.weekKey) && DAYS_OF_WEEK.some(day => day.id === data.dayId) &&
        Number.isInteger(data.blockIndex) && data.blockIndex >= 0 && (data.updatedAt === null || optionalText(data.updatedAt));
      case 'delete_day_blocks': case 'delete_week_blocks':
        return !isCalendarWeekKey(data.weekKey) && key(data.weekKey);
      case 'save_week_schedule': return isCalendarWeekKey(value.key) && !!normalizeScheduleSettings(data);
      case 'upsert_settings': return Object.keys(data).every(name => name in settings) && !!normalizeSettings(data);
      default: return false;
    }
  };
  if (!list(parsed.pendingEdits, action)) return null;
  return settings;
}

function applyFullBackupPayload(parsed) {
  if (PendingSyncManager.syncing) {
    showToast(I18N.t('backup_busy'));
    return false;
  }
  const settings = validateCalendarBackup(parsed);
  if (!settings) {
    showToast(I18N.t('backup_invalid'));
    return false;
  }
  if (!recordRecovery({ reason: 'before-backup-restore', snapshot: getFullBackupPayload(false) })) {
    showToast(I18N.t('ui_recovery_failed'));
    return false;
  }
  if (Array.isArray(parsed.recovery) && parsed.recovery.length) {
    recordRecovery({ reason: 'imported-recovery', entries: parsed.recovery });
  }
  SafeStorage.setItem(CONFIG.RESTORE_PAUSED_KEY, SupabaseSync.getConfig().url ? 'yes' : 'no');
  PendingSyncManager.clear();
  PendingSyncManager.saveQueue(parsed.pendingEdits || []);

  Object.assign(AppSettings._data, settings);
  AppSettings.save();
  SCHEDULE_METADATA = generateScheduleDefinition();
  weekSchedules = parsed.weekSchedules || {};
  const converted = convertLegacyWeeks(parsed.weeksData, currentScheduleSettings());
  weeksData = converted.calendar;
  weekSchedules = { ...weekSchedules, ...converted.schedule };
  if (converted.recovery.length) recordRecovery({ reason: 'legacy-week-collision', entries: converted.recovery });
  if (parsed.customTags) customTags = parsed.customTags;
  if (parsed.sharedTasksBank) sharedTasksBank = parsed.sharedTasksBank;
  if (parsed.weeklyTemplates) weeklyTemplates = parsed.weeklyTemplates;

  convertLegacyQueue();
  saveWeekSchedules();
  saveAppData();
  saveTagsData();
  saveTasksBank();
  saveTemplatesData();
  if (settings.language) I18N.setLanguage(settings.language);
  renderDayTabs();
  renderCurrentView();
  updateLiveIranTicker();
  updateBackupRecoveryButton();
  showToast(I18N.t('toast_backup_restored'));
  return true;
}

function downloadBackup(payload, filename) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(I18N.t('toast_backup_downloaded'));
}

function exportToJson() {
  downloadBackup(getFullBackupPayload(), `timeblocking-weekly-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

function readPreviousBackup() {
  return readRecovery().findLast(entry => entry.reason === 'before-backup-restore' && entry.snapshot)?.snapshot;
}

function updateBackupRecoveryButton() {
  const button = document.getElementById('downloadPreviousBackupBtn');
  if (button) button.hidden = !readPreviousBackup();
}

function downloadPreviousBackup() {
  const snapshot = readPreviousBackup();
  if (!snapshot) {
    showToast(I18N.t('ui_no_recovery'));
    return;
  }
  downloadBackup(snapshot, 'timeblocking-before-restore.json');
}

function previewBackupRestore(parsed, onRestore) {
  if (!validateCalendarBackup(parsed)) {
    showToast(I18N.t('backup_invalid'));
    return false;
  }
  const countWeeks = data => Object.values(data).filter(week =>
    Object.values(week).some(day => Object.values(day).some(isRecordedBlock))).length;
  const summary = I18N.t('ui_restore_summary', {
    currentWeeks: countWeeks(weeksData),
    currentTasks: sharedTasksBank.length,
    currentTemplates: weeklyTemplates.length,
    weeks: countWeeks(parsed.weeksData),
    tasks: (parsed.sharedTasksBank || sharedTasksBank).length,
    templates: (parsed.weeklyTemplates || weeklyTemplates).length
  });
  const connection = SupabaseSync.isConfigured ? ' ' + I18N.t('ui_restore_cloud') : '';
  showConfirmDialog(I18N.t('ui_restore_title'), summary + connection, () => {
    if (applyFullBackupPayload(parsed)) onRestore?.();
  });
  return true;
}

function copyJsonToClipboard() {
  const payload = getFullBackupPayload();
  const jsonStr = JSON.stringify(payload);
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(jsonStr).then(() => showToast(I18N.t('toast_backup_copied'))).catch(() => copyBackupFallback(jsonStr));
    return;
  }
  copyBackupFallback(jsonStr);
}

function copyBackupFallback(jsonStr) {
  const el = document.createElement('textarea');
  el.value = jsonStr;
  (dialogStack.at(-1)?.dialog || document.body).appendChild(el);
  el.select();
  try {
    if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
    showToast(I18N.t('toast_backup_copied'));
  } catch (e) {
    showToast(I18N.t('ui_clipboard_error'));
  }
  el.remove();
}

function importFromJson(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const parsed = JSON.parse(event.target.result);
      previewBackupRestore(parsed);
    } catch (err) {
      showToast(I18N.t('ui_invalid_json'));
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

function openPasteBackupModal() {
  document.getElementById('pasteBackupTextarea').value = '';
  openPlannerDialog('pasteBackupModal', closePasteBackupModal);
}

function closePasteBackupModal() {
  closePlannerDialog('pasteBackupModal');
}

function applyPastedBackup() {
  const text = document.getElementById('pasteBackupTextarea').value.trim();
  if (!text) return;
  try {
    const parsed = JSON.parse(text);
    previewBackupRestore(parsed, closePasteBackupModal);
  } catch (e) {
    showToast(I18N.t('ui_invalid_json'));
  }
}

/* 7. Utilities & Toast */
let toastTimeout;

function showToast(msg) {
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMsg');
  if (!toast || !toastMsg) return;
  toastMsg.textContent = msg;
  toast.classList.remove('opacity-0', 'translate-y-12', 'pointer-events-none');
  toast.classList.add('opacity-100', 'translate-y-0');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-12', 'pointer-events-none');
    toast.classList.remove('opacity-100', 'translate-y-0');
    toastMsg.textContent = '';
  }, 2500);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
