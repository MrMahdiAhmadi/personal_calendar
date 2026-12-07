/* =====================================================================
   Central Shared Task Bank & Block Checklist Engine (Bilingual)
   ===================================================================== */

/**
 * Universal Drag-and-Drop Handler supporting both Desktop Drag & Touch Events
 */
let currentDragSourceEl = null;

function focusTaskControl(containerId, taskId, selector) {
  const row = [...document.getElementById(containerId).children].find(item => item.dataset.taskId === taskId);
  (row?.querySelector(selector) || document.getElementById(containerId))?.focus({ preventScroll: true });
}

function setupDragAndDropItem(itemEl, containerEl, onDropCallback) {
  itemEl.setAttribute('draggable', 'true');

  // Desktop Drag & Drop
  itemEl.addEventListener('dragstart', (e) => {
    currentDragSourceEl = itemEl;
    itemEl.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', itemEl.getAttribute('data-task-id'));
  });

  itemEl.addEventListener('dragend', () => {
    itemEl.classList.remove('is-dragging');
    currentDragSourceEl = null;
    containerEl.querySelectorAll('.task-drag-item').forEach(el => {
      el.classList.remove('drag-over-top', 'drag-over-bottom');
    });
  });

  itemEl.addEventListener('dragover', (e) => {
    if (!currentDragSourceEl || currentDragSourceEl === itemEl) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    const rect = itemEl.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    if (e.clientY < midY) {
      itemEl.classList.add('drag-over-top');
      itemEl.classList.remove('drag-over-bottom');
    } else {
      itemEl.classList.add('drag-over-bottom');
      itemEl.classList.remove('drag-over-top');
    }
  });

  itemEl.addEventListener('dragleave', () => {
    itemEl.classList.remove('drag-over-top', 'drag-over-bottom');
  });

  itemEl.addEventListener('drop', (e) => {
    e.preventDefault();
    if (!currentDragSourceEl || currentDragSourceEl === itemEl) return;

    const sourceTaskId = currentDragSourceEl.getAttribute('data-task-id');
    const targetTaskId = itemEl.getAttribute('data-task-id');
    const insertBefore = itemEl.classList.contains('drag-over-top');

    itemEl.classList.remove('drag-over-top', 'drag-over-bottom');

    if (sourceTaskId && targetTaskId && sourceTaskId !== targetTaskId) {
      onDropCallback(sourceTaskId, targetTaskId, insertBefore);
    }
  });

  // Mobile Touch Drag & Drop via Drag Handle
  const handleEl = itemEl.querySelector('.task-drag-handle');
  if (handleEl) {
    handleEl.addEventListener('keydown', event => {
      if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const before = event.key === 'ArrowUp';
      const neighbor = before ? itemEl.previousElementSibling : itemEl.nextElementSibling;
      if (!neighbor?.dataset.taskId) return;
      onDropCallback(itemEl.dataset.taskId, neighbor.dataset.taskId, before);
      focusTaskControl(container.id, itemEl.dataset.taskId, '.task-drag-handle');
    });
    let touchStartY = 0;
    let isTouchDragging = false;
    let currentOverEl = null;
    let autoScrollInterval = null;

    handleEl.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      touchStartY = e.touches[0].clientY;
      currentDragSourceEl = itemEl;
      isTouchDragging = true;
      itemEl.classList.add('is-dragging');
    }, { passive: true });

    handleEl.addEventListener('touchmove', (e) => {
      if (!isTouchDragging || e.touches.length !== 1) return;
      const touchY = e.touches[0].clientY;
      const touchX = e.touches[0].clientX;

      // Prevent window scrolling while dragging the handle
      e.preventDefault();

      // Auto scroll container if near edges
      const containerRect = containerEl.getBoundingClientRect();
      if (touchY < containerRect.top + 30) {
        containerEl.scrollTop -= 6;
      } else if (touchY > containerRect.bottom - 30) {
        containerEl.scrollTop += 6;
      }

      // Find element underneath touch point
      containerEl.querySelectorAll('.task-drag-item').forEach(el => {
        el.classList.remove('drag-over-top', 'drag-over-bottom');
      });

      const elementUnder = document.elementFromPoint(touchX, touchY);
      const targetItem = elementUnder ? elementUnder.closest('.task-drag-item') : null;

      if (targetItem && targetItem !== itemEl && containerEl.contains(targetItem)) {
        currentOverEl = targetItem;
        const rect = targetItem.getBoundingClientRect();
        const midY = rect.top + rect.height / 2;
        if (touchY < midY) {
          targetItem.classList.add('drag-over-top');
        } else {
          targetItem.classList.add('drag-over-bottom');
        }
      } else {
        currentOverEl = null;
      }
    }, { passive: false });

    const handleTouchEnd = () => {
      if (!isTouchDragging) return;
      isTouchDragging = false;
      itemEl.classList.remove('is-dragging');

      if (currentOverEl && currentOverEl !== itemEl) {
        const sourceTaskId = itemEl.getAttribute('data-task-id');
        const targetTaskId = currentOverEl.getAttribute('data-task-id');
        const insertBefore = currentOverEl.classList.contains('drag-over-top');

        currentOverEl.classList.remove('drag-over-top', 'drag-over-bottom');
        currentOverEl = null;

        if (sourceTaskId && targetTaskId && sourceTaskId !== targetTaskId) {
          onDropCallback(sourceTaskId, targetTaskId, insertBefore);
        }
      }

      containerEl.querySelectorAll('.task-drag-item').forEach(el => {
        el.classList.remove('drag-over-top', 'drag-over-bottom');
      });
      currentDragSourceEl = null;
    };

    handleEl.addEventListener('touchend', handleTouchEnd);
    handleEl.addEventListener('touchcancel', handleTouchEnd);
  }
}

/**
 * Reorders task in sharedTasksBank and persists change
 */
function reorderSharedTasksBank(sourceId, targetId, insertBefore) {
  const sourceIndex = sharedTasksBank.findIndex(t => t.id === sourceId);
  const targetIndex = sharedTasksBank.findIndex(t => t.id === targetId);

  if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) return;

  const [movedTask] = sharedTasksBank.splice(sourceIndex, 1);

  // Recalculate targetIndex after removing movedTask
  const newTargetIndex = sharedTasksBank.findIndex(t => t.id === targetId);
  const insertIndex = insertBefore ? newTargetIndex : newTargetIndex + 1;

  sharedTasksBank.splice(insertIndex, 0, movedTask);

  saveTasksBank();
  renderTasksHubList();
}

function renderTasksHubFilterTabs() {
  const tabs = document.getElementById('tasksHubFilterTabs');
  if (!tabs) return;
  tabs.innerHTML = '';

  const isRtl = document.documentElement.dir === 'rtl';

  // All active tasks tab
  const allBtn = document.createElement('button');
  allBtn.className = `px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${activeHubFilterTag === 'all' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'}`;
  allBtn.textContent = I18N.t('hub_all_tags');
  allBtn.onclick = () => {
    activeHubFilterTag = 'all';
    renderTasksHubFilterTabs();
    renderTasksHubList();
  };
  tabs.appendChild(allBtn);

  // Specific tags tabs (active tasks only)
  customTags.forEach(t => {
    const btn = document.createElement('button');
    const isActive = activeHubFilterTag === t.id;
    btn.className = `flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${isActive ? 'text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'}`;
    if (isActive) {
      btn.style.backgroundColor = t.color;
    }
    btn.innerHTML = `
      <span class="w-2 h-2 rounded-full" style="background-color: ${t.color}"></span>
      <span>${escapeHtml(I18N.tagName(t))}</span>
    `;
    btn.onclick = () => {
      activeHubFilterTag = t.id;
      const targetSelect = document.getElementById('tasksHubTargetTagSelect');
      if (targetSelect) targetSelect.value = t.id;
      renderTasksHubFilterTabs();
      renderTasksHubList();
    };
    tabs.appendChild(btn);
  });

  // Archive / Completed tasks tab
  const archivedCount = sharedTasksBank.filter(t => !!t.completed).length;
  const archiveBtn = document.createElement('button');
  const isArchiveActive = activeHubFilterTag === 'archive';
  archiveBtn.className = `flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${isArchiveActive ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'}`;
  archiveBtn.innerHTML = `
    <i data-lucide="archive" class="w-3.5 h-3.5"></i>
    <span>${I18N.t('hub_archive_tab')}</span>
    <span class="px-1.5 py-0.2 rounded-full text-[10px] ${isArchiveActive ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'} font-mono">${archivedCount}</span>
  `;
  archiveBtn.onclick = () => {
    activeHubFilterTag = 'archive';
    renderTasksHubFilterTabs();
    renderTasksHubList();
  };
  tabs.appendChild(archiveBtn);

  if (window.lucide) window.lucide.createIcons();
}

function renderTasksHubList() {
  const container = document.getElementById('tasksHubListContainer');
  if (!container) return;
  container.innerHTML = '';

  const isRtl = document.documentElement.dir === 'rtl';

  let filtered = [];
  const isArchiveView = activeHubFilterTag === 'archive';

  if (isArchiveView) {
    filtered = sharedTasksBank.filter(t => !!t.completed);
  } else if (activeHubFilterTag === 'all') {
    filtered = sharedTasksBank.filter(t => !t.completed);
  } else {
    filtered = sharedTasksBank.filter(t => !t.completed && t.tagId === activeHubFilterTag);
  }

  const query = document.getElementById('tasksHubSearch')?.value.trim().toLocaleLowerCase() || '';
  if (query) filtered = filtered.filter(task => task.title.toLocaleLowerCase().includes(query));

  const summaryEl = document.getElementById('tasksHubListSummary');
  if (summaryEl) {
    summaryEl.textContent = isArchiveView ? I18N.t('hub_summary_archive') : I18N.t('hub_summary_text');
  }

  const totalCountEl = document.getElementById('tasksHubTotalCount');
  if (totalCountEl) totalCountEl.textContent = `${I18N.digits(filtered.length)} ${I18N.t('tasks_short')}`;

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="text-center py-8 text-xs text-slate-400">
        <i data-lucide="${isArchiveView ? 'archive' : 'inbox'}" class="w-8 h-8 mx-auto mb-2 opacity-50"></i>
        ${I18N.t(query ? 'ui_no_search_results' : isArchiveView ? 'hub_archive_empty_msg' : 'hub_empty_msg')}
      </div>
    `;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  filtered.forEach((task, index) => {
    const tag = getTagById(task.tagId);
    const item = document.createElement('div');
    item.className = 'task-drag-item flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 text-xs transition hover:shadow-sm';
    item.setAttribute('data-task-id', task.id);
    item.setAttribute('data-index', index);

    if (isRtl) {
      item.style.borderRight = `3px solid ${tag.color}`;
      item.style.borderLeft = 'none';
    } else {
      item.style.borderLeft = `3px solid ${tag.color}`;
      item.style.borderRight = 'none';
    }

    const dragHandleHtml = `
      <button type="button" class="task-drag-handle p-1 -m-1 text-slate-500 hover:text-slate-600 dark:hover:text-slate-200 flex-shrink-0" title="${I18N.t('ui_reorder_task')}">
        <i data-lucide="grip-vertical" class="w-3.5 h-3.5"></i>
      </button>
    `;

    if (task.completed) {
      item.innerHTML = `
        <div class="flex items-center gap-2 flex-1 min-w-0">
          ${dragHandleHtml}
          <span class="text-[10px] px-2 py-0.5 rounded-md font-semibold flex-shrink-0" style="background-color: ${tag.color}22; color: ${tag.color}">
            ${escapeHtml(I18N.tagName(tag))}
          </span>
          <span class="flex-1 truncate line-through text-slate-400 font-medium">
            ${escapeHtml(task.title)}
          </span>
          <span class="text-[10px] px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 font-semibold flex items-center gap-1 flex-shrink-0">
            <i data-lucide="check" class="w-3 h-3"></i>
            <span>${I18N.t('hub_completed_badge')}</span>
          </span>
        </div>
        <div class="flex items-center gap-1 flex-shrink-0">
          <button onclick="restoreSharedTaskFromArchive('${task.id}')" class="p-1.5 text-slate-500 hover:text-emerald-600 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition" title="${I18N.t('hub_restore_task')}">
            <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
          </button>
          <button onclick="deleteSharedTask('${task.id}')" class="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition" title="${I18N.t('ui_delete')}">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      `;
    } else {
      item.innerHTML = `
        <div class="flex items-center gap-2 flex-1 min-w-0">
          ${dragHandleHtml}
          <span class="text-[10px] px-2 py-0.5 rounded-md font-semibold flex-shrink-0" style="background-color: ${tag.color}22; color: ${tag.color}">
            ${escapeHtml(I18N.tagName(tag))}
          </span>
          <input type="text" dir="auto" aria-label="${I18N.t('ui_task_title')}" value="${escapeHtml(task.title)}" onchange="updateSharedTaskTitle('${task.id}', this.value)" class="min-w-0 flex-1 bg-transparent border-b border-transparent focus:border-indigo-500 focus:outline-none text-slate-900 dark:text-white py-0.5 font-medium">
        </div>
        <div class="flex items-center gap-1 flex-shrink-0">
          <button type="button" data-schedule-task class="planner-icon" title="${I18N.t('ui_schedule_task')}">
            <i data-lucide="calendar-plus" class="w-4 h-4"></i>
          </button>
          <button onclick="archiveSharedTaskDirectly('${task.id}')" class="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition" title="${I18N.t('quick_completed')}">
            <i data-lucide="check-circle" class="w-3.5 h-3.5"></i>
          </button>
          <button onclick="deleteSharedTask('${task.id}')" class="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition" title="${I18N.t('ui_delete')}">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      `;
    }

    item.querySelector('[data-schedule-task]')?.addEventListener('click', () => openQuickTask(task.id));
    setupDragAndDropItem(item, container, (sourceId, targetId, insertBefore) => {
      reorderSharedTasksBank(sourceId, targetId, insertBefore);
    });

    container.appendChild(item);
  });

  if (window.lucide) window.lucide.createIcons();
}

function getDeletedTaskIds() {
  try {
    const raw = SafeStorage.getItem(CONFIG.DELETED_TASKS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function recordDeletedTaskId(id) {
  try {
    const ids = getDeletedTaskIds();
    if (!ids.includes(id)) {
      ids.push(id);
      if (ids.length > 500) ids.splice(0, ids.length - 500);
      SafeStorage.setItem(CONFIG.DELETED_TASKS_KEY, JSON.stringify(ids));
    }
  } catch (e) {}
}

function clearDeletedTaskId(id) {
  try {
    let ids = getDeletedTaskIds();
    if (ids.includes(id)) {
      ids = ids.filter(i => i !== id);
      SafeStorage.setItem(CONFIG.DELETED_TASKS_KEY, JSON.stringify(ids));
    }
  } catch (e) {}
}

function addSharedTaskFromHub() {
  const tagId = document.getElementById('tasksHubTargetTagSelect').value;
  const titleInput = document.getElementById('tasksHubNewTaskTitle');
  const title = titleInput.value.trim();
  if (!title) return;

  const newTask = createBankTask(title, tagId);

  clearDeletedTaskId(newTask.id);
  sharedTasksBank.push(newTask);
  titleInput.value = '';
  saveTasksBank();

  PendingSyncManager.enqueue({
    type: 'upsert_task',
    key: newTask.id,
    data: newTask
  });

  showToast(I18N.t('toast_task_added'));
}

function updateSharedTaskTitle(id, newTitle) {
  const task = sharedTasksBank.find(t => t.id === id);
  if (task && newTitle.trim()) {
    task.title = newTitle.trim();
    saveTasksBank();
    PendingSyncManager.enqueue({
      type: 'upsert_task',
      key: task.id,
      data: task
    });
  }
}

function deleteSharedTask(id) {
  sharedTasksBank = sharedTasksBank.filter(t => t.id !== id);
  recordDeletedTaskId(id);
  saveTasksBank();
  PendingSyncManager.enqueue({
    type: 'delete_task',
    key: id,
    data: { id }
  });
  showToast(I18N.t('toast_task_deleted'));
}

function archiveSharedTaskDirectly(taskId) {
  const task = sharedTasksBank.find(t => t.id === taskId);
  if (task) {
    task.completed = true;
    task.completedAt = new Date().toISOString();
    saveTasksBank();
    PendingSyncManager.enqueue({
      type: 'upsert_task',
      key: task.id,
      data: task
    });
    renderTasksHubFilterTabs();
    renderTasksHubList();
    showToast(I18N.t('toast_task_archived'));
  }
}

function restoreSharedTaskFromArchive(taskId) {
  const task = sharedTasksBank.find(t => t.id === taskId);
  if (task) {
    clearDeletedTaskId(taskId);
    task.completed = false;
    task.completedAt = null;
    saveTasksBank();
    PendingSyncManager.enqueue({
      type: 'upsert_task',
      key: task.id,
      data: task
    });
    renderTasksHubFilterTabs();
    renderTasksHubList();
    showToast(I18N.t('toast_task_restored'));
  }
}

function calendarMinute(weekKey, dayId, minutes) {
  const day = DAYS_OF_WEEK.findIndex(entry => entry.id === dayId);
  return weekKey && day >= 0 ? Date.parse(weekKey) / 60000 + day * 1440 + minutes : NaN;
}

function blockEndMinute(weekKey, dayId, blockIndex) {
  const key = weekKeyForLegacyDay(weekKey, dayId);
  if (!key) return NaN;
  const schedule = getWeekSchedule(key);
  const meta = schedule[blockIndex];
  if (!meta) return NaN;
  return calendarMinute(key, dayId, blockScheduleStart(meta, schedule) + meta.durationMins);
}

function isBlockTimePassed(weekKey, dayId, blockIndex, time = getCurrentTime(), currentWeek = getWeekKey(0, time.now)) {
  return blockEndMinute(weekKey, dayId, blockIndex) <=
    calendarMinute(currentWeek, time.todayDayId, time.totalMinutesOfDay);
}

function getTasksAssignedToOtherActiveBlocks(target, time = getCurrentTime(), currentWeek = getWeekKey(0, time.now)) {
  const blocked = new Set();
  const now = calendarMinute(currentWeek, time.todayDayId, time.totalMinutesOfDay);

  for (const [weekKey, week] of Object.entries(weeksData)) {
    if (weekKey.startsWith('__')) continue;
    for (const [dayId, day] of Object.entries(week || {})) {
      for (const [index, block] of Object.entries(day || {})) {
        const blockIndex = Number(index);
        if (weekKey === target.weekKey && dayId === target.dayId && blockIndex === target.blockIndex) continue;
        const assignments = Object.entries(block?.blockTasks || {});
        if (!assignments.length || !(blockEndMinute(weekKey, dayId, blockIndex) > now)) continue;
        for (const [taskId, state] of assignments) {
          if (state?.assigned) blocked.add(taskId);
        }
      }
    }
  }
  return blocked;
}

let lastChecklistMinute;

function refreshOpenBlockChecklist(time, currentWeek) {
  if (!blockEditDraft) return;
  const minute = Math.floor(time.now.getTime() / 60000);
  if (lastChecklistMinute === minute) return;
  lastChecklistMinute = minute;

  const list = document.getElementById('modalTagTasksList');
  const tasks = getDraftChecklist(blockEditDraft.activeTagId, time, currentWeek);
  const rows = list.querySelectorAll('[data-task-id]');
  if (rows.length === tasks.length && tasks.every((task, index) => rows[index].dataset.taskId === task.id)) return;

  const focused = document.activeElement;
  const row = list.contains(focused) && focused.closest('[data-task-id]');
  renderModalBlockTasks(tasks);
  if (row) {
    const control = ['input', '[data-task-complete]', '.task-drag-handle'].find(selector => focused.matches(selector));
    if (control && tasks.some(task => task.id === row.dataset.taskId)) {
      focusTaskControl(list.id, row.dataset.taskId, control);
    } else {
      document.querySelector('#modalActivities [aria-pressed="true"]')?.focus();
    }
  }
}

/* Block Modal Task Checklist */
function renderModalBlockActivities(focusSelection = false) {
  if (!blockEditDraft) return;
  const { tagIds, activeTagId } = blockEditDraft;
  const group = document.getElementById('modalActivities');
  const add = document.getElementById('modalAddActivity');
  const heading = document.getElementById('modalActivityTasksHeading');
  if (!group || !add || !heading) return;

  group.replaceChildren();
  let selected;
  for (const tagId of tagIds) {
    const tag = getTagById(tagId);
    const name = I18N.tagName(tag);
    const active = tagId === activeTagId;
    const chip = document.createElement('span');
    chip.className = `inline-flex max-w-full items-center rounded-lg border ${active ? 'border-indigo-400 bg-indigo-50 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'}`;

    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'inline-flex min-w-0 items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold';
    pick.setAttribute('aria-pressed', String(active));
    pick.addEventListener('click', () => selectBlockActivity(tagId));
    const dot = document.createElement('span');
    dot.className = 'w-2 h-2 rounded-full shrink-0';
    dot.style.backgroundColor = tag.color;
    const label = document.createElement('span');
    label.className = 'truncate';
    label.dir = 'auto';
    label.textContent = name;
    pick.append(dot, label);
    chip.appendChild(pick);

    if (tagIds.length > 1 || tagId !== 'misc') {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'px-2 py-1 text-sm hover:text-rose-500';
      remove.textContent = '×';
      remove.title = I18N.t('modal_remove_activity', { name });
      remove.setAttribute('aria-label', remove.title);
      remove.addEventListener('click', () => removeBlockActivity(tagId));
      chip.appendChild(remove);
    }
    group.appendChild(chip);

    if (active) {
      selected = pick;
      heading.textContent = I18N.t('modal_activity_tasks', { name });
    }
  }

  const available = customTags.filter(tag => !tagIds.includes(tag.id));
  const placeholder = new Option(I18N.t('modal_add_activity'), '', true, true);
  placeholder.disabled = true;
  add.replaceChildren(placeholder, ...available.map(tag => new Option(I18N.tagName(tag), tag.id)));
  add.disabled = available.length === 0;
  if (focusSelection) selected?.focus();
}

function selectBlockActivity(tagId) {
  if (tagId !== blockEditDraft.activeTagId) addQuickTaskFromBlock(false);
  blockEditDraft.activeTagId = tagId;
  renderModalBlockActivities(true);
  renderModalBlockTasks();
}

function addBlockActivity(tagId) {
  const { tagIds, blockTasks } = blockEditDraft;
  if (!tagId || tagIds.includes(tagId)) return;
  const hasTasks = Object.values(blockTasks).some(task => task.assigned) ||
    document.getElementById('modalQuickNewTaskInput').value.trim();
  if (tagIds.length === 1 && tagIds[0] === 'misc' && !hasTasks) tagIds[0] = tagId;
  else tagIds.push(tagId);
  selectBlockActivity(tagId);
}

function getTaskActivity(task, tagIds) {
  return tagIds.includes(task.tagId) ? task.tagId : tagIds[0];
}

function removeBlockActivity(tagId) {
  const draft = blockEditDraft;
  for (const task of [...sharedTasksBank, ...draft.newTasks]) {
    const state = draft.blockTasks[task.id];
    if (state?.assigned && getTaskActivity(task, draft.tagIds) === tagId) state.assigned = false;
  }
  draft.tagIds = draft.tagIds.filter(id => id !== tagId);
  if (!draft.tagIds.length) draft.tagIds.push('misc');
  if (draft.activeTagId === tagId) {
    document.getElementById('modalQuickNewTaskInput').value = '';
    draft.activeTagId = draft.tagIds[0];
  }
  renderModalBlockActivities(true);
  renderModalBlockTasks();
}

function renderModalBlockTasks(tagTasks) {
  if (!blockEditDraft) return;
  const block = blockEditDraft;
  const listEl = document.getElementById('modalTagTasksList');
  if (!listEl) return;
  tagTasks ??= getDraftChecklist(block.activeTagId);
  const previousScroll = listEl.scrollTop;
  listEl.innerHTML = '';

  if (tagTasks.length === 0) {
    listEl.innerHTML = `<div class="text-[11px] text-slate-400 text-center py-3 italic">${I18N.t('modal_no_tasks_for_tag')}</div>`;
    return;
  }

  tagTasks.forEach(task => {
    const blockTaskState = (block.blockTasks && block.blockTasks[task.id]) || { assigned: false, completed: false };
    const row = document.createElement('div');
    row.className = `task-drag-item flex items-center justify-between gap-2 p-2 rounded-xl border text-xs transition ${blockTaskState.assigned ? 'bg-white dark:bg-slate-900 border-indigo-200 dark:border-indigo-900 shadow-xs' : 'bg-slate-100/60 dark:bg-slate-800/30 border-slate-200/50 dark:border-slate-800/60 opacity-60'}`;
    row.setAttribute('data-task-id', task.id);

    const dragHandleHtml = `
      <button type="button" class="task-drag-handle p-1 -m-1 text-slate-500 hover:text-slate-600 dark:hover:text-slate-200 flex-shrink-0" title="${I18N.t('ui_reorder_task')}">
        <i data-lucide="grip-vertical" class="w-3.5 h-3.5"></i>
      </button>
    `;

    row.innerHTML = `
      <div class="flex items-center gap-2 flex-1 min-w-0">
        ${dragHandleHtml}
        <label class="flex items-center gap-2 flex-1 cursor-pointer select-none min-w-0">
          <input type="checkbox" ${blockTaskState.assigned ? 'checked' : ''} class="rounded text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 flex-shrink-0">
          <span class="truncate ${blockTaskState.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200 font-medium'}">${escapeHtml(task.title)}</span>
        </label>
      </div>

      ${blockTaskState.assigned ? `
        <button type="button" data-task-complete aria-pressed="${blockTaskState.completed}" class="px-2 py-0.5 rounded-lg text-[10px] font-semibold flex items-center gap-1 transition flex-shrink-0 ${blockTaskState.completed ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}">
          <i data-lucide="${blockTaskState.completed ? 'check-circle' : 'circle'}" class="w-3 h-3"></i>
          <span>${blockTaskState.completed ? I18N.t('quick_completed') : I18N.t('status_pending')}</span>
        </button>
      ` : ''}
    `;

    row.querySelector('input').addEventListener('change', event => toggleBlockTaskAssigned(task.id, event.target.checked));
    row.querySelector('[data-task-complete]')?.addEventListener('click', () => toggleBlockTaskCompleted(task.id));
    setupDragAndDropItem(row, listEl, (sourceId, targetId, insertBefore) => {
      reorderBlockTasks(sourceId, targetId, insertBefore);
    });

    listEl.appendChild(row);
  });

  listEl.scrollTop = listEl.dataset.activity === block.activeTagId ? previousScroll : 0;
  listEl.dataset.activity = block.activeTagId;
  if (window.lucide) window.lucide.createIcons();
}

function getDraftChecklist(tagId, time, currentWeek) {
  const { blockTasks, taskOrder, tagIds, newTasks, base } = blockEditDraft;
  const blocked = getTasksAssignedToOtherActiveBlocks(activeModalTarget, time, currentWeek);
  const order = new Map(taskOrder.map((id, index) => [id, index]));
  return [...sharedTasksBank, ...newTasks].filter(task => {
    if (blockTasks[task.id]?.assigned) return getTaskActivity(task, tagIds) === tagId;
    if (task.tagId !== tagId || (task.completed && !base.blockTasks[task.id]?.assigned)) return false;
    return !blocked.has(task.id);
  }).sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity));
}

function reorderBlockTasks(sourceId, targetId, insertBefore) {
  if (!blockEditDraft || sourceId === targetId) return;
  const ids = getDraftChecklist(blockEditDraft.activeTagId).map(task => task.id);
  if (!ids.includes(sourceId) || !ids.includes(targetId)) return;
  ids.splice(ids.indexOf(sourceId), 1);
  ids.splice(ids.indexOf(targetId) + (insertBefore ? 0 : 1), 0, sourceId);
  const visible = new Set(ids);
  blockEditDraft.taskOrder = [...ids, ...blockEditDraft.taskOrder.filter(id => !visible.has(id))];
  renderModalBlockTasks();
}

function toggleBlockTaskAssigned(taskId, assigned) {
  if (!blockEditDraft) return;
  const previous = blockEditDraft.blockTasks[taskId];
  blockEditDraft.blockTasks[taskId] = { assigned, completed: previous?.completed ?? false };
  renderModalBlockTasks();
  focusTaskControl('modalTagTasksList', taskId, 'input');
}

function toggleBlockTaskCompleted(taskId) {
  const task = blockEditDraft?.blockTasks[taskId];
  if (!task?.assigned) return;
  task.completed = !task.completed;
  renderModalBlockTasks();
  focusTaskControl('modalTagTasksList', taskId, '[data-task-complete]');
}

function createBankTask(title, tagId) {
  return {
    id: 'tsk-' + (globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random()),
    tagId, title, completed: false, completedAt: null
  };
}

function addQuickTaskFromBlock(restoreFocus = true) {
  if (!blockEditDraft) return;
  const input = document.getElementById('modalQuickNewTaskInput');
  const title = input.value.trim();
  if (!title) return;
  const task = createBankTask(title, blockEditDraft.activeTagId);
  blockEditDraft.newTasks.push(task);
  blockEditDraft.blockTasks[task.id] = { assigned: true, completed: false };
  input.value = '';
  if (restoreFocus) {
    renderModalBlockTasks();
    input.focus();
  }
}
