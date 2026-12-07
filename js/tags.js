/* =====================================================================
   Custom Tags Management Module (Bilingual)
   ===================================================================== */

function renderCustomTagsList() {
  const listEl = document.getElementById('tagsListContainer');
  if (!listEl) return;
  listEl.innerHTML = '';

  customTags.forEach((tag, idx) => {
    const item = document.createElement('div');
    item.className = 'flex items-center justify-between p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60 text-xs';
    const isProtected = tag.id === 'misc';

    item.innerHTML = `
      <div class="flex items-center gap-2">
        <span class="w-4 h-4 rounded-full border border-black/20" style="background-color: ${tag.color};"></span>
        <span class="font-semibold text-slate-800 dark:text-slate-200">${escapeHtml(I18N.tagName(tag))}</span>
      </div>
      <div class="flex items-center gap-1">
        <input type="color" value="${tag.color}" onchange="updateTagColor(${idx}, this.value)" class="w-6 h-6 rounded cursor-pointer border-0 p-0 bg-transparent" title="${I18N.t('ui_tag_color')}">
        ${!isProtected ? `
          <button onclick="deleteCustomTag(${idx})" class="p-1 text-slate-400 hover:text-rose-500 rounded" title="${I18N.t('ui_delete')}">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        ` : `<span class="text-[10px] text-slate-400">${I18N.t('tags_general_pill')}</span>`}
      </div>
    `;
    listEl.appendChild(item);
  });

  if (window.lucide) window.lucide.createIcons();
}

function populateTagsDropdowns() {
  renderModalBlockActivities();
  const hubSelect = document.getElementById('tasksHubTargetTagSelect');
  if (hubSelect) {
    hubSelect.innerHTML = '';
    customTags.forEach(t => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = I18N.tagName(t);
      hubSelect.appendChild(opt);
    });
  }
}

function addNewCustomTag() {
  const nameInput = document.getElementById('newTagNameInput');
  const colorInput = document.getElementById('newTagColorPicker');
  const name = nameInput.value.trim();
  const color = colorInput.value;
  if (!name) return;

  const newTag = { id: 'tag-' + Date.now(), name, color };
  customTags.push(newTag);
  nameInput.value = '';
  saveTagsData();

  PendingSyncManager.enqueue({
    type: 'upsert_tag',
    key: newTag.id,
    data: newTag
  });

  showToast(I18N.t('toast_tag_added', { name }));
}

function updateTagColor(idx, newColor) {
  if (customTags[idx]) {
    customTags[idx].color = newColor;
    saveTagsData();
    PendingSyncManager.enqueue({
      type: 'upsert_tag',
      key: customTags[idx].id,
      data: customTags[idx]
    });
  }
}

function deleteCustomTag(idx) {
  const tag = customTags[idx];
  if (!tag || tag.id === 'misc') return;

  const blocksToUpdate = [];
  const replaceTag = ids => [...new Set(ids.map(id => id === tag.id ? 'misc' : id))];
  function replaceBlockTag(block) {
    const ids = getBlockTagIds(block);
    if (!ids.includes(tag.id)) return false;
    const [tagId, ...additionalTagIds] = replaceTag(ids);
    Object.assign(block, { tagId, additionalTagIds });
    return true;
  }

  for (const [weekKey, week] of Object.entries(weeksData)) {
    for (const [dayId, day] of Object.entries(week)) {
      for (const [index, block] of Object.entries(day)) {
        if (!replaceBlockTag(block)) continue;
        const blockIndex = Number(index);
        blocksToUpdate.push({
          type: 'upsert_block', key: `${weekKey}-${dayId}-${blockIndex}`,
          data: { weekKey, dayId, blockIndex, block }
        });
      }
    }
  }

  const templatesToUpdate = [];
  for (const template of weeklyTemplates) {
    let changed = template.tagIds?.includes(tag.id);
    const tagIds = new Set();
    for (const day of Object.values(template.blocksData || {})) {
      for (const block of Object.values(day)) {
        if (replaceBlockTag(block)) changed = true;
        getBlockTagIds(block).forEach(id => tagIds.add(id));
      }
    }
    if (!changed) continue;
    template.tagIds = [...tagIds];
    templatesToUpdate.push({ type: 'upsert_template', key: template.id, data: template });
  }

  const tasksToUpdate = [];
  sharedTasksBank.forEach(t => {
    if (t.tagId === tag.id) {
      t.tagId = 'misc';
      tasksToUpdate.push({ type: 'upsert_task', key: t.id, data: t });
    }
  });

  if (blockEditDraft) {
    replaceBlockTag(blockEditDraft.base);
    blockEditDraft.tagIds = replaceTag(blockEditDraft.tagIds);
    if (blockEditDraft.activeTagId === tag.id) blockEditDraft.activeTagId = 'misc';
    for (const task of blockEditDraft.newTasks) {
      if (task.tagId === tag.id) task.tagId = 'misc';
    }
  }

  customTags.splice(idx, 1);
  saveAppData();
  if (templatesToUpdate.length) saveTemplatesData();
  saveTasksBank();
  saveTagsData();

  PendingSyncManager.enqueueAll([...blocksToUpdate, ...tasksToUpdate, ...templatesToUpdate,
    { type: 'delete_tag', key: tag.id, data: { id: tag.id } }]);

  showToast(I18N.t('toast_tag_deleted'));
}
