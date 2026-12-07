/* =====================================================================
   View Rendering Module (Bilingual Support: EN / FA)
   ===================================================================== */

function renderDayTabs() {
  const container = document.getElementById('dayTabsContainer');
  if (!container) return;
  container.innerHTML = '';

  const currentTime = getCurrentTime();
  const isCurrentWeek = weekOffset === 0;
  const weekKey = getWeekKey(weekOffset);
  container.dataset.weekKey = weekKey;

  DAYS_OF_WEEK.forEach(day => {
    const isSelected = (day.id === selectedDayId) && (currentViewMode !== 'weekly');
    const isToday = isCurrentWeek && (day.id === currentTime.todayIranDayId);

    const btn = document.createElement('button');
    btn.className = `flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold transition flex-shrink-0 min-h-[38px] ${
      isSelected 
        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 ring-2 ring-indigo-500/20'
        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95'
    }`;

    btn.dataset.dayTab = day.id;
    btn.setAttribute('aria-pressed', String(isSelected));
    if (isToday) btn.setAttribute('aria-current', 'date');
    btn.innerHTML = `<span>${day.name}</span><span class="text-[11px] opacity-80">${formatCalendarDay(weekKey, day.id)}</span>`;

    btn.addEventListener('click', () => {
      selectedDayId = day.id;
      if (currentViewMode === 'weekly') {
        currentViewMode = 'daily-vertical';
        syncViewButtonsUI();
      }
      renderDayTabs();
      renderCurrentView();

      const selected = container.querySelector(`[data-day-tab="${day.id}"]`);
      selected?.focus({ preventScroll: true });
      selected?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    });

    container.appendChild(btn);
  });
}

function renderCurrentView() {
  const container = document.getElementById('blocksContainer');
  if (!container) return;
  const weekKey = getWeekKey(weekOffset);
  const keepPosition = container.dataset.viewKey === `${weekKey}:${currentViewMode}:${selectedDayId}`;
  const position = keepPosition ? [container.scrollLeft, container.scrollTop] : [0, 0];
  const openGroups = new Set(keepPosition ? [...container.querySelectorAll('details[open]')].map(item => item.dataset.group) : []);
  container.innerHTML = '';
  container.dataset.viewKey = `${weekKey}:${currentViewMode}:${selectedDayId}`;
  if (document.getElementById('dayTabsContainer').dataset.weekKey !== weekKey) renderDayTabs();
  ensureWeekStructure(weekKey);

  const weekLabel = document.getElementById('currentWeekLabel');
  if (weekLabel) weekLabel.textContent = formatWeekDates(weekKey);

  const isTodayView = weekOffset === 0 && selectedDayId === getCurrentTime().todayDayId && currentViewMode !== 'weekly';
  document.body.dataset.calendarPage = isTodayView ? 'today' : 'calendar';
  document.getElementById('mobileNavToday').setAttribute('aria-pressed', String(isTodayView));
  document.getElementById('mobileNavWeek').setAttribute('aria-pressed', String(currentViewMode === 'weekly'));
  syncViewButtonsUI();

  if (currentViewMode === 'weekly') {
    renderWeeklyMatrixView(container, weekKey);
  } else if (currentViewMode === 'daily-vertical') {
    renderDailyVerticalView(container, weekKey, selectedDayId);
  } else {
    renderDailyHorizontalView(container, weekKey, selectedDayId);
  }

  container.scrollLeft = position[0];
  container.scrollTop = position[1];
  container.querySelectorAll('details').forEach(item => { item.open = openGroups.has(item.dataset.group); });
  if (window.lucide) window.lucide.createIcons();
  updateLiveIranTicker();
  updateCompletionCounters();
}

/* 1. Weekly Matrix View */
function renderWeeklyMatrixView(container, weekKey) {
  container.className = 'weekly-scroll-container';
  const today = weekOffset === 0 ? getCurrentTime().todayDayId : null;
  const headers = DAYS_OF_WEEK.map(day => `
    <th scope="col" ${day.id === today ? 'aria-current="date"' : ''}>
      ${day.name}<span class="matrix-date">${formatCalendarDay(weekKey, day.id)}</span>
    </th>`).join('');
  const rows = getWeekSchedule(weekKey).filter(meta => !hideBreaks || meta.type !== 'break').map(meta => `
    <tr class="matrix-row matrix-row-${meta.type}">
      <th scope="row" class="sticky-time-col"><span dir="ltr">${formatTimeRange(meta)}</span>
        <span class="matrix-date">${I18N.t('block_type_' + meta.type)}</span>
      </th>
      ${DAYS_OF_WEEK.map(day => {
        const block = getBlockData(weekKey, day.id, meta.blockIndex);
        const tags = getBlockTagIds(block).map(getTagById);
        const assigned = Object.entries(block.blockTasks).filter(([, task]) => task.assigned);
        const title = getBlockDisplayTitle(block);
        const done = assigned.filter(([, task]) => task.completed).length;
        const status = I18N.t('status_' + (block.status || 'pending').replace('-', ''));
        const activities = tags.length > 1 ? tags.map(tag => I18N.tagName(tag)).join(' · ') : '';
        const subtitle = activities !== title ? activities : '';
        const label = [day.name, formatTimeRange(meta, true), title || getDefaultBlockTitle(meta), subtitle, status].filter(Boolean).join(', ');
        return `<td>
          <button type="button" id="edit-${day.id}-${meta.blockIndex}" data-day="${day.id}" data-index="${meta.blockIndex}" aria-label="${escapeHtml(label)}" class="block-element matrix-cell ${title ? 'matrix-filled' : ''}" style="--tag-color:${tags[0].color}">
            <span class="matrix-cell-text">
              <span class="matrix-cell-title" dir="auto">${escapeHtml(title) || I18N.t(meta.type === 'work' ? 'ui_empty_block' : 'block_type_' + meta.type)}</span>
              ${subtitle ? `<span class="matrix-cell-activities" dir="auto">${escapeHtml(subtitle)}</span>` : ''}
            </span>
            ${block.status === 'pending' ? '' : getStatusMiniIcon(block.status)}
            ${assigned.length ? `<span class="matrix-count" dir="ltr">${I18N.digits(`${done}/${assigned.length}`)}</span>` : ''}
          </button>
        </td>`;
      }).join('')}
    </tr>`).join('');
  container.innerHTML = `<table class="weekly-matrix" aria-label="${I18N.t('view_weekly_matrix')}">
    <thead><tr><th scope="col" class="sticky-time-col">${I18N.t('time_col_header')}</th>${headers}</tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
  container.querySelectorAll('.matrix-cell').forEach(button => {
    button.addEventListener('click', () => openEditModal(weekKey, button.dataset.day, Number(button.dataset.index)));
  });
}

function appendDailyCard(container, card, weekKey, dayId, meta, timing) {
  card.querySelector('[data-block-edit]')?.setAttribute('id', `edit-${dayId}-${meta.blockIndex}`);
  if (!timing) {
    container.append(card);
    return;
  }
  if (isBlockTimePassed(weekKey, dayId, meta.blockIndex, timing.time, weekKey)) {
    let group = container.querySelector('.past-blocks');
    if (!group) {
      group = document.createElement('details');
      group.className = 'past-blocks timeline-group';
      group.dataset.group = 'past';
      const summary = document.createElement('summary');
      summary.textContent = I18N.t('ui_past_blocks');
      group.append(summary);
      container.append(group);
    }
    group.append(card);
    return;
  }
  const active = timing.active;
  if (meta.type === 'break' && (active?.dayId !== dayId || active?.weekKey !== weekKey || active?.meta.blockIndex !== meta.blockIndex)) {
    const details = document.createElement('details');
    details.className = 'timeline-group';
    details.dataset.group = String(meta.blockIndex);
    const summary = document.createElement('summary');
    summary.textContent = `${I18N.t('block_type_break')} · ${formatTimeRange(meta, true)}`;
    details.append(summary, card);
    container.append(details);
    return;
  }
  container.append(card);
}

/* 2. Daily Vertical View */
function getTodayTiming(weekKey) {
  if (document.body.dataset.calendarPage !== 'today') return null;
  const time = getCurrentTime();
  return { time, active: getActiveCalendarBlock(time, weekKey) };
}

function renderDailyVerticalView(container, weekKey, dayId) {
  // Mobile-first clean vertical stack without misaligned fixed lines
  container.className = 'flex flex-col gap-3 relative';

  const dayObj = DAYS_OF_WEEK.find(d => d.id === dayId);

  const timing = getTodayTiming(weekKey);
  getWeekSchedule(weekKey).forEach(meta => {
    const isWork = meta.type === 'work';
    const isSleep = meta.type === 'sleep';
    const isWakeup = meta.type === 'wakeup';
    const isSleepRoutine = isWakeup || meta.type === 'winddown';
    const isBreak = meta.type === 'break';

    if (hideBreaks && isBreak) return;

    const block = getBlockData(weekKey, dayId, meta.blockIndex);
    const tagIds = getBlockTagIds(block);
    const tag = getTagById(tagIds[0]);
    const activityTags = renderBlockActivityTags(tagIds);

    const assignedTaskIds = Object.keys(block.blockTasks || {}).filter(k => block.blockTasks[k].assigned);
    const doneTaskIds = assignedTaskIds.filter(k => block.blockTasks[k].completed);
    const defaultTitle = getDefaultBlockTitle(meta);

    const card = document.createElement('div');
    card.setAttribute('data-day', dayId);
    card.setAttribute('data-index', meta.blockIndex);

    const isRtl = document.documentElement.dir === 'rtl';

    if (isSleep) {
      card.className = `block-element relative flex flex-col md:flex-row items-start md:items-center justify-between p-4 sm:p-5 rounded-2xl border border-indigo-900/40 dark:border-indigo-900/60 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-md gap-3 sm:gap-4`;
      if (isRtl) {
        card.style.borderRight = '5px solid #6366f1';
        card.style.borderLeft = 'none';
      } else {
        card.style.borderLeft = '5px solid #6366f1';
        card.style.borderRight = 'none';
      }

      card.innerHTML = `
        <div class="flex items-center gap-3 w-full md:w-auto">
          <div class="flex-shrink-0 w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 shadow-inner">
            <i data-lucide="moon" class="w-6 h-6 text-indigo-300"></i>
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-mono text-xs sm:text-sm font-bold text-indigo-100 dir-ltr inline-block">
                ${formatTimeRange(meta)}
              </span>
              <span class="text-[10px] px-2.5 py-0.5 rounded-full font-semibold bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                ${I18N.digits(Math.floor(meta.durationMins / 60))} ${I18N.t('insights_hours_short')} ${meta.durationMins % 60 > 0 ? (meta.durationMins % 60) + I18N.t('mins_short') : ''}
              </span>
            </div>
            <p class="text-[11px] text-indigo-300/80 mt-0.5 font-medium truncate">
              ${dayObj.name} • ${I18N.t('sleep_tag_suffix')}
            </p>
          </div>
        </div>

        <div class="flex-1 w-full md:px-4 cursor-pointer" onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})">
          <h4 class="text-sm md:text-base font-bold text-white leading-tight flex items-center gap-1.5">
            <span>${escapeHtml(getBlockDisplayTitle(block)) || defaultTitle}</span>
            <span class="text-[11px] font-normal text-indigo-300">💤</span>
          </h4>
          <p class="text-xs text-indigo-200/70 mt-1">
            ${escapeHtml(block.notes) || I18N.t('sleep_desc')}
          </p>
          ${tagIds.some(id => id !== 'misc') ? activityTags : ''}
        </div>

        <div class="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end border-t sm:border-t-0 border-indigo-900/40 pt-2 sm:pt-0">
          <button onclick="quickToggleBlockStatus('${weekKey}', '${dayId}', ${meta.blockIndex}, event)" class="flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl border border-indigo-500/30 hover:bg-indigo-900/50 text-xs font-medium text-indigo-200 transition flex items-center justify-center gap-1.5 min-h-[36px]">
            <i data-lucide="${block.status === 'completed' ? 'check-circle-2' : 'circle'}" class="w-4 h-4 ${block.status === 'completed' ? 'text-emerald-400' : 'text-indigo-400'}"></i>
            <span>${block.status === 'completed' ? I18N.t('quick_completed') : I18N.t('quick_done')}</span>
          </button>
          <button data-block-edit onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})" class="p-2 rounded-xl bg-indigo-900/60 hover:bg-indigo-800 text-indigo-200 transition min-w-[36px] min-h-[36px] flex items-center justify-center" title="${I18N.t('ui_edit')}">
            <i data-lucide="pencil" class="w-4 h-4"></i>
          </button>
        </div>
      `;
      appendDailyCard(container, card, weekKey, dayId, meta, timing);
      return;
    }

    if (isSleepRoutine) {
      card.className = `block-element relative flex flex-col md:flex-row items-start md:items-center justify-between p-3.5 sm:p-4 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 transition-all duration-200 hover:shadow-md gap-3 sm:gap-4`;
      if (isRtl) {
        card.style.borderRight = '4px solid #f59e0b';
        card.style.borderLeft = 'none';
      } else {
        card.style.borderLeft = '4px solid #f59e0b';
        card.style.borderRight = 'none';
      }

      card.innerHTML = `
        <div class="flex items-center gap-2.5 sm:gap-3 w-full md:w-auto">
          <div class="flex-shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center bg-amber-500 text-white shadow-sm font-bold">
            <i data-lucide="${isWakeup ? 'sunrise' : 'sunset'}" class="w-5 h-5"></i>
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span class="font-mono text-xs sm:text-sm font-bold text-slate-900 dark:text-white dir-ltr inline-block">
                ${formatTimeRange(meta)}
              </span>
              <span class="text-[10px] px-2 py-0.5 rounded-full font-medium bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                ${I18N.digits(meta.durationMins)} ${I18N.t('mins_short')}
              </span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium truncate">
              ${dayObj.name} • ${I18N.t(isWakeup ? 'wakeup_tag_suffix' : 'winddown_tag_suffix')}
            </p>
          </div>
        </div>

        <div class="flex-1 w-full md:px-4 cursor-pointer" onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})">
          <h4 class="text-sm md:text-base font-semibold text-slate-900 dark:text-white leading-tight">
            ${escapeHtml(block.title) || `<span class="text-amber-700 dark:text-amber-400 font-medium">${defaultTitle}</span>`}
          </h4>
          <div class="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            ${tagIds.some(id => id !== 'misc') ? activityTags : ''}
            ${getStatusBadge(block.status)}
            ${block.notes ? `
              <span class="flex items-center gap-1 text-slate-500 truncate max-w-xs text-[10px] sm:text-[11px]">
                <i data-lucide="file-text" class="w-3 h-3"></i>
                ${escapeHtml(block.notes)}
              </span>
            ` : `<span class="text-[11px] text-slate-400 italic">${I18N.t(isWakeup ? 'wakeup_desc' : 'winddown_desc')}</span>`}
          </div>
        </div>

        <div class="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end border-t sm:border-t-0 border-amber-200/50 dark:border-amber-900/40 pt-2 sm:pt-0">
          <button onclick="quickToggleBlockStatus('${weekKey}', '${dayId}', ${meta.blockIndex}, event)" class="flex-1 sm:flex-none px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition flex items-center justify-center gap-1.5 min-h-[36px]">
            <i data-lucide="${block.status === 'completed' ? 'check-circle-2' : 'circle'}" class="w-4 h-4 ${block.status === 'completed' ? 'text-emerald-500' : 'text-slate-400'}"></i>
            <span>${block.status === 'completed' ? I18N.t('quick_completed') : I18N.t('quick_done')}</span>
          </button>
          <button data-block-edit onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})" class="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition min-w-[36px] min-h-[36px] flex items-center justify-center" title="${I18N.t('ui_edit')}">
            <i data-lucide="pencil" class="w-4 h-4"></i>
          </button>
        </div>
      `;
      appendDailyCard(container, card, weekKey, dayId, meta, timing);
      return;
    }

    // Default: Work or Break block
    card.className = `block-element relative flex flex-col md:flex-row items-start md:items-center justify-between ${isWork ? 'p-3.5 sm:p-4 rounded-2xl' : 'py-2 px-3 sm:px-3.5 rounded-xl border-dashed opacity-85'} border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-all duration-200 hover:shadow-md gap-3 sm:gap-4`;

    // Direction-aware border highlight
    if (isRtl) {
      card.style.borderRight = `${isWork ? '4px' : '2px'} solid ${tag.color}`;
      card.style.borderLeft = 'none';
    } else {
      card.style.borderLeft = `${isWork ? '4px' : '2px'} solid ${tag.color}`;
      card.style.borderRight = 'none';
    }

    card.innerHTML = `
      <div class="flex items-center gap-2.5 sm:gap-3 w-full md:w-auto">
        <div class="flex-shrink-0 ${isWork ? 'w-10 h-10 sm:w-11 sm:h-11' : 'w-7 h-7 text-xs'} rounded-xl flex items-center justify-center font-mono font-bold shadow-sm" style="background-color: ${tag.color}; color: #ffffff;">
          <i data-lucide="${isWork ? 'briefcase' : 'coffee'}" class="${isWork ? 'w-4 h-4 sm:w-5 sm:h-5' : 'w-3.5 h-3.5'}"></i>
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <span class="font-mono ${isWork ? 'text-xs sm:text-sm font-bold' : 'text-xs font-semibold'} text-slate-900 dark:text-white dir-ltr inline-block">
              ${formatTimeRange(meta)}
            </span>
            <span class="text-[10px] px-2 py-0.5 rounded-full font-medium ${isWork ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300' : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'}">
              ${I18N.digits(meta.durationMins)} ${I18N.t('mins_short')}
            </span>
          </div>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium truncate">
            ${dayObj.name} • ${isWork ? I18N.t('work_tag_suffix', { mins: meta.durationMins }) : I18N.t('break_tag_suffix', { mins: meta.durationMins })}
          </p>
        </div>
      </div>

      <div class="flex-1 w-full md:px-4 cursor-pointer" onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})">
        <h4 class="${isWork ? 'text-sm md:text-base font-semibold' : 'text-xs font-medium text-slate-600 dark:text-slate-300'} text-slate-900 dark:text-white leading-tight">
          ${escapeHtml(block.title) || `<span class="text-slate-400 dark:text-slate-500 italic font-normal">${defaultTitle}</span>`}
        </h4>
        <div class="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          ${activityTags}
          ${getStatusBadge(block.status)}
          ${assignedTaskIds.length > 0 ? `
            <span class="flex items-center gap-1 font-mono text-[10px] sm:text-[11px] bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
              <i data-lucide="check-square" class="w-3.5 h-3.5 text-indigo-500"></i>
              ${I18N.digits(`${doneTaskIds.length}/${assignedTaskIds.length}`)} ${I18N.t('tasks_short')}
            </span>
          ` : ''}
          ${block.notes ? `
            <span class="flex items-center gap-1 text-slate-500 truncate max-w-xs text-[10px] sm:text-[11px]">
              <i data-lucide="file-text" class="w-3 h-3"></i>
              ${escapeHtml(block.notes)}
            </span>
          ` : ''}
        </div>
      </div>

      <div class="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end border-t sm:border-t-0 border-slate-100 dark:border-slate-800/80 pt-2 sm:pt-0">
        <button onclick="quickToggleBlockStatus('${weekKey}', '${dayId}', ${meta.blockIndex}, event)" class="flex-1 sm:flex-none px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition flex items-center justify-center gap-1.5 min-h-[36px]">
          <i data-lucide="${block.status === 'completed' ? 'check-circle-2' : 'circle'}" class="w-4 h-4 ${block.status === 'completed' ? 'text-emerald-500' : 'text-slate-400'}"></i>
          <span>${block.status === 'completed' ? I18N.t('quick_completed') : I18N.t('quick_done')}</span>
        </button>
        <button data-block-edit onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})" class="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition min-w-[36px] min-h-[36px] flex items-center justify-center" title="${I18N.t('ui_edit')}">
          <i data-lucide="pencil" class="w-4 h-4"></i>
        </button>
      </div>
    `;
    appendDailyCard(container, card, weekKey, dayId, meta, timing);
  });
}

/* 3. Daily Horizontal View */
function renderDailyHorizontalView(container, weekKey, dayId) {
  container.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5';

  const timing = getTodayTiming(weekKey);
  getWeekSchedule(weekKey).forEach(meta => {
    const isWork = meta.type === 'work';
    const isSleep = meta.type === 'sleep';
    const isWakeup = meta.type === 'wakeup';
    const isSleepRoutine = isWakeup || meta.type === 'winddown';
    const isBreak = meta.type === 'break';

    if (hideBreaks && isBreak) return;

    const block = getBlockData(weekKey, dayId, meta.blockIndex);
    const tagIds = getBlockTagIds(block);
    const tag = getTagById(tagIds[0]);
    const activityTags = renderBlockActivityTags(tagIds);

    const assignedTaskIds = Object.keys(block.blockTasks || {}).filter(k => block.blockTasks[k].assigned);
    const doneTaskIds = assignedTaskIds.filter(k => block.blockTasks[k].completed);
    const defaultTitle = getDefaultBlockTitle(meta);

    const card = document.createElement('div');
    card.setAttribute('data-day', dayId);
    card.setAttribute('data-index', meta.blockIndex);

    if (isSleep) {
      card.className = `block-element flex flex-col justify-between p-4 rounded-2xl border border-indigo-900/60 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white transition-all duration-200 hover:shadow-xl min-h-[195px]`;
      card.style.borderTop = `4px solid #6366f1`;
      card.innerHTML = `
        <div>
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-indigo-900/40">
            <div class="flex items-center gap-1.5">
              <span class="w-6 h-6 rounded-lg flex items-center justify-center text-xs bg-indigo-600/40 text-indigo-300">
                <i data-lucide="moon" class="w-3.5 h-3.5"></i>
              </span>
              <span class="font-mono text-xs font-bold text-indigo-100 dir-ltr inline-block">
                ${formatTimeRange(meta)}
              </span>
            </div>
            <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
              ${I18N.digits(Math.floor(meta.durationMins / 60))} ${I18N.t('insights_hours_short')} ${meta.durationMins % 60 > 0 ? (meta.durationMins % 60) + I18N.t('mins_short') : ''}
            </span>
          </div>

          <div class="mt-2.5 cursor-pointer" onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})">
            <span class="text-[10px] font-medium inline-block px-1.5 py-0.2 rounded mb-1 bg-indigo-900/50 text-indigo-300">
              ${I18N.t('sleep_tag_suffix')}
            </span>
            <h4 class="text-sm font-bold text-white line-clamp-2 leading-snug flex items-center gap-1">
              <span>${escapeHtml(getBlockDisplayTitle(block)) || defaultTitle}</span>
              <span>🌙</span>
            </h4>
            <p class="text-[11px] text-indigo-200/70 mt-1 line-clamp-2">
              ${escapeHtml(block.notes) || I18N.t('sleep_desc')}
            </p>
            ${tagIds.some(id => id !== 'misc') ? activityTags : ''}
          </div>
        </div>

        <div class="mt-4 pt-2 border-t border-indigo-900/40 flex items-center justify-between text-xs">
          <div class="flex items-center gap-1.5">
            ${getStatusBadge(block.status)}
          </div>
          <div class="flex items-center gap-1">
            <button onclick="quickToggleBlockStatus('${weekKey}', '${dayId}', ${meta.blockIndex}, event)" class="p-1.5 rounded-lg hover:bg-indigo-900/50 text-indigo-300" title="${I18N.t(block.status === 'completed' ? 'quick_completed' : 'quick_done')}">
              <i data-lucide="${block.status === 'completed' ? 'check-circle' : 'circle'}" class="w-3.5 h-3.5 ${block.status === 'completed' ? 'text-emerald-400' : ''}"></i>
            </button>
            <button data-block-edit onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})" class="p-1.5 rounded-lg hover:bg-indigo-900/50 text-indigo-300" title="${I18N.t('ui_edit')}">
              <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `;
    } else if (isSleepRoutine) {
      card.className = `block-element flex flex-col justify-between p-4 rounded-2xl border border-amber-300/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 transition-all duration-200 hover:shadow-lg min-h-[195px]`;
      card.style.borderTop = `4px solid #f59e0b`;
      card.innerHTML = `
        <div>
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-amber-200/50 dark:border-amber-900/40">
            <div class="flex items-center gap-1.5">
              <span class="w-6 h-6 rounded-lg flex items-center justify-center text-xs bg-amber-500 text-white">
                <i data-lucide="${isWakeup ? 'sunrise' : 'sunset'}" class="w-3.5 h-3.5"></i>
              </span>
              <span class="font-mono text-xs font-bold text-slate-800 dark:text-slate-100 dir-ltr inline-block">
                ${formatTimeRange(meta)}
              </span>
            </div>
            <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              ${meta.durationMins}${I18N.t('mins_short')}
            </span>
          </div>

          <div class="mt-2.5 cursor-pointer" onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})">
            <span class="text-[10px] font-medium inline-block px-1.5 py-0.2 rounded mb-1 bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
              ${I18N.t(isWakeup ? 'wakeup_tag_suffix' : 'winddown_tag_suffix')}
            </span>
            <h4 class="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
              ${escapeHtml(getBlockDisplayTitle(block)) || defaultTitle}
            </h4>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
              ${escapeHtml(block.notes) || I18N.t(isWakeup ? 'wakeup_desc' : 'winddown_desc')}
            </p>
            ${tagIds.some(id => id !== 'misc') ? activityTags : ''}
          </div>
        </div>

        <div class="mt-4 pt-2 border-t border-amber-200/50 dark:border-amber-900/40 flex items-center justify-between text-xs">
          <div class="flex items-center gap-1.5">
            ${getStatusBadge(block.status)}
          </div>
          <div class="flex items-center gap-1">
            <button onclick="quickToggleBlockStatus('${weekKey}', '${dayId}', ${meta.blockIndex}, event)" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500" title="${I18N.t(block.status === 'completed' ? 'quick_completed' : 'quick_done')}">
              <i data-lucide="${block.status === 'completed' ? 'check-circle' : 'circle'}" class="w-3.5 h-3.5 ${block.status === 'completed' ? 'text-emerald-500' : ''}"></i>
            </button>
            <button data-block-edit onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500" title="${I18N.t('ui_edit')}">
              <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `;
    } else if (isWork) {
      card.className = `block-element flex flex-col justify-between p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-all duration-200 hover:shadow-lg min-h-[195px]`;
      card.style.borderTop = `4px solid ${tag.color}`;
      card.innerHTML = `
        <div>
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800/80">
            <div class="flex items-center gap-1.5">
              <span class="w-6 h-6 rounded-lg flex items-center justify-center text-xs text-white" style="background-color: ${tag.color}">
                <i data-lucide="briefcase" class="w-3.5 h-3.5"></i>
              </span>
              <span class="font-mono text-xs font-bold text-slate-800 dark:text-slate-100 dir-ltr inline-block">
                ${formatTimeRange(meta)}
              </span>
            </div>
            <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              ${meta.durationMins}${I18N.t('mins_short')}
            </span>
          </div>

          <div class="mt-2.5 cursor-pointer" onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})">
            <div class="mb-1">${activityTags}</div>
            <h4 class="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
              ${escapeHtml(block.title) || `<span class="text-slate-400 dark:text-slate-500 italic font-normal text-xs">${defaultTitle}</span>`}
            </h4>
            ${block.notes ? `
              <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                ${escapeHtml(block.notes)}
              </p>
            ` : ''}
          </div>
        </div>

        <div class="mt-4 pt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-xs">
          <div class="flex items-center gap-1.5">
            ${getStatusBadge(block.status)}
            ${assignedTaskIds.length > 0 ? `
              <span class="text-[10px] font-mono text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                ${I18N.digits(`${doneTaskIds.length}/${assignedTaskIds.length}`)}
              </span>
            ` : ''}
          </div>
          <div class="flex items-center gap-1">
            <button onclick="quickToggleBlockStatus('${weekKey}', '${dayId}', ${meta.blockIndex}, event)" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500" title="${I18N.t(block.status === 'completed' ? 'quick_completed' : 'quick_done')}">
              <i data-lucide="${block.status === 'completed' ? 'check-circle' : 'circle'}" class="w-3.5 h-3.5 ${block.status === 'completed' ? 'text-emerald-500' : ''}"></i>
            </button>
            <button data-block-edit onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500" title="${I18N.t('ui_edit')}">
              <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `;
    } else {
      card.className = `block-element break-block-compact flex flex-col justify-between p-2.5 rounded-xl border border-dashed border-emerald-300/60 dark:border-emerald-800/40 bg-emerald-50/20 dark:bg-emerald-950/10 min-h-[90px]`;
      card.style.borderTop = `2px solid ${tag.color || '#10b981'}`;
      card.innerHTML = `
        <div class="flex items-center justify-between gap-1">
          <div class="flex items-center gap-1.5">
            <i data-lucide="coffee" class="w-3.5 h-3.5 text-emerald-500"></i>
            <span class="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 dir-ltr inline-block">
              ${formatTimeRange(meta)}
            </span>
          </div>
          <span class="text-[9px] px-1.5 py-0.5 rounded bg-emerald-100/70 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400">
            ${I18N.t('break_tag_suffix', { mins: meta.durationMins })}
          </span>
        </div>
        <div class="mt-1 cursor-pointer truncate" onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})">
          <span class="text-xs text-slate-500 dark:text-slate-400 italic">
            ${escapeHtml(getBlockDisplayTitle(block)) || defaultTitle}
          </span>
        </div>
        ${tagIds.some(id => id !== 'misc') ? activityTags : ''}
        <div class="flex justify-end mt-1">
          <button data-block-edit onclick="openEditModal('${weekKey}', '${dayId}', ${meta.blockIndex})" class="p-1 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600">
            <i data-lucide="pencil" class="w-3 h-3"></i>
          </button>
        </div>
      `;
    }

    appendDailyCard(container, card, weekKey, dayId, meta, timing);
  });
}

function renderBlockActivityTags(tagIds) {
  return `<span class="inline-flex flex-wrap gap-1">${tagIds.map(id => {
    const tag = getTagById(id);
    return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[10px] font-medium" dir="auto">
      <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color: ${tag.color}"></span>
      ${escapeHtml(I18N.tagName(tag))}
    </span>`;
  }).join('')}</span>`;
}

function getStatusBadge(status) {
  switch (status) {
    case 'completed':
      return `<span class="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md font-medium bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300"><i data-lucide="check" class="w-3 h-3"></i>${I18N.t('status_completed')}</span>`;
    case 'in-progress':
      return `<span class="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md font-medium bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300"><i data-lucide="play" class="w-3 h-3"></i>${I18N.t('status_inprogress')}</span>`;
    case 'skipped':
      return `<span class="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md font-medium bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300"><i data-lucide="x" class="w-3 h-3"></i>${I18N.t('status_skipped')}</span>`;
    default:
      return `<span class="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">${I18N.t('status_pending')}</span>`;
  }
}

function getStatusMiniIcon(status) {
  switch (status) {
    case 'completed':
      return `<i data-lucide="check-circle-2" class="w-3.5 h-3.5 text-emerald-500 flex-shrink-0"></i>`;
    case 'in-progress':
      return `<i data-lucide="clock" class="w-3.5 h-3.5 text-indigo-500 flex-shrink-0"></i>`;
    case 'skipped':
      return `<i data-lucide="x-circle" class="w-3.5 h-3.5 text-rose-400 flex-shrink-0"></i>`;
    default:
      return ``;
  }
}

function quickToggleBlockStatus(weekKey, dayId, blockIndex, event) {
  if (event) event.stopPropagation();
  const block = getBlockData(weekKey, dayId, blockIndex);
  block.status = block.status === 'completed' ? 'pending' : 'completed';
  saveAppData();

  queueBlock(weekKey, dayId, blockIndex, block);

  renderCurrentView();
  showToast(block.status === 'completed' ? I18N.t('toast_block_completed') : I18N.t('toast_block_reset'));
}

function syncViewButtonsUI() {
  document.getElementById('calendarViewSelect').value = currentViewMode;
}

function updateHideBreaksUI() {
  const btn = document.getElementById('toggleBreaksBtn');
  const label = document.getElementById('toggleBreaksLabel');
  document.getElementById('mobileBreaksBtn').textContent = I18N.t(hideBreaks ? 'show_breaks_btn' : 'hide_breaks_btn');
  const icon = document.getElementById('toggleBreaksIcon');
  if (!btn || !label || !icon) return;

  if (hideBreaks) {
    btn.classList.add('bg-emerald-100', 'text-emerald-800', 'border-emerald-300', 'dark:bg-emerald-950/70', 'dark:text-emerald-300');
    btn.classList.remove('bg-slate-100', 'dark:bg-slate-800', 'border-slate-200');
    label.textContent = I18N.t('show_breaks_btn');
    icon.setAttribute('data-lucide', 'eye');
  } else {
    btn.classList.remove('bg-emerald-100', 'text-emerald-800', 'border-emerald-300', 'dark:bg-emerald-950/70', 'dark:text-emerald-300');
    btn.classList.add('bg-slate-100', 'dark:bg-slate-800', 'border-slate-200');
    label.textContent = I18N.t('hide_breaks_btn');
    icon.setAttribute('data-lucide', 'coffee');
  }
  if (window.lucide) window.lucide.createIcons();
}
