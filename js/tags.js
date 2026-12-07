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
  // 1. In Block Modal
  const modalSelect = document.getElementById('modalTagSelect');
  if (modalSelect) {
    modalSelect.innerHTML = '';
    customTags.forEach(t => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = I18N.tagName(t);
      modalSelect.appendChild(opt);
    });
  }

  // 2. In Tasks Hub Add Form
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

  const deletedId = tag.id;

  // Reassign blocks using this tag to 'misc' and sync updated blocks to Supabase
  const blocksToUpdate = [];
  Object.keys(weeksData).forEach(wKey => {
    DAYS_OF_WEEK.forEach(day => {
      const scheduleLen = typeof SCHEDULE_METADATA !== 'undefined' ? SCHEDULE_METADATA.length : 24;
      for (let i = 0; i < scheduleLen; i++) {
        if (weeksData[wKey][day.id] && weeksData[wKey][day.id][i] && weeksData[wKey][day.id][i].tagId === tag.id) {
          weeksData[wKey][day.id][i].tagId = 'misc';
          blocksToUpdate.push({
            weekKey: wKey,
            dayId: day.id,
            blockIndex: i,
            blockData: weeksData[wKey][day.id][i]
          });
        }
      }
    });
  });

  // Reassign tasks in bank with this tag to 'misc' and sync them to Supabase
  const tasksToUpdate = [];
  sharedTasksBank.forEach(t => {
    if (t.tagId === tag.id) {
      t.tagId = 'misc';
      tasksToUpdate.push(t);
    }
  });

  customTags.splice(idx, 1);
  saveAppData();
  saveTasksBank();
  saveTagsData();

  blocksToUpdate.forEach(b => {
    PendingSyncManager.enqueue({
      type: 'upsert_block',
      key: `${b.weekKey}-${b.dayId}-${b.blockIndex}`,
      data: { weekKey: b.weekKey, dayId: b.dayId, blockIndex: b.blockIndex, block: b.blockData }
    });
  });
  tasksToUpdate.forEach(t => {
    PendingSyncManager.enqueue({
      type: 'upsert_task',
      key: t.id,
      data: t
    });
  });
  PendingSyncManager.enqueue({
    type: 'delete_tag',
    key: deletedId,
    data: { id: deletedId }
  });

  showToast(I18N.t('toast_tag_deleted'));
}
