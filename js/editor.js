import { state, supportsFSA, setStatus, markDirty } from './state.js';
import { render } from './render.js';
import { $ } from './utils.js';
import { cancelDrag } from './drag.js';

const btnNew    = $('btnNew');
const btnModify = $('btnModify');
const btnSort   = $('btnSort');
const floatArrow = $('floatArrow');

const modalOverlay = $('modalOverlay');
const modalTitle   = $('modalTitle');
const mGroup       = $('mGroup');
const mName        = $('mName');
const mUrl         = $('mUrl');
const mNote        = $('mNote');
const mIsBlocked   = $('mIsBlocked');
const modalCancelBtn = $('modalCancelBtn');
const modalSaveBtn   = $('modalSaveBtn');

const groupRenameOverlay = $('groupRenameOverlay');
const inpNewGroupName    = $('inpNewGroupName');
const groupRenameCancel  = $('groupRenameCancel');
const groupRenameSave    = $('groupRenameSave');

const searchInput = $('search');

/* ---------- 写入权限门槛 ---------- */

/** 是否允许进入编辑模式。返回 true 表示可以继续 */
function ensureWritable() {
  if (!supportsFSA) {
    alert('当前浏览器不支持文件写入，请使用 Chromium 内核浏览器（Chrome / Edge / Brave）');
    return false;
  }
  if (!state.fileHandle) {
    alert('不可写入，请先打开 bookmarks.json 文件');
    return false;
  }
  return true;
}

/* ---------- 模式切换 ---------- */

function updateModeButtons() {
  btnNew.classList.toggle('active', state.activeMode === 'new');
  btnModify.classList.toggle('active', state.activeMode === 'modify');
  btnSort.classList.toggle('active', state.activeMode === 'sort');
}

export function enterMode(mode) {
  if (!ensureWritable()) return;

  exitMode();

  if (mode === 'sort') {
    if (searchInput.value) searchInput.value = '';
    render('');
    searchInput.disabled = true;
  }

  state.activeMode = mode;
  document.body.classList.add('mode-' + mode);
  updateModeButtons();

  if (mode === 'new') {
    floatArrow.textContent = '➤';
    floatArrow.classList.remove('hidden');
    setStatus('【新建】点书签 → 插到它前面；点空白 → 追加到末尾；ESC 退出');
  } else if (mode === 'modify') {
    floatArrow.textContent = '✏';
    floatArrow.classList.remove('hidden');
    setStatus('【修改】点书签 → 编辑；点分组标题 → 重命名；ESC 退出');
  } else if (mode === 'sort') {
    floatArrow.classList.add('hidden');
    setStatus('【排序】拖拽卡片调整位置（可跨分组）；ESC 退出');
  }
}

export function exitMode() {
  cancelDrag();
  state.activeMode = null;
  document.body.classList.remove('mode-new', 'mode-modify', 'mode-sort');
  floatArrow.classList.add('hidden');
  document.querySelectorAll('.highlight').forEach(el => el.classList.remove('highlight'));
  searchInput.disabled = false;
  updateModeButtons();
  setStatus(state.dirty ? '有未保存的修改，记得点「保存回原文件」' : '只读模式');
}

/* ---------- 书签模态框 ---------- */

function openModalAdd(prefillGroup = '') {
  state.editingItem = null;
  modalTitle.textContent = '新增书签';
  mGroup.value = prefillGroup;
  mName.value = '';
  mUrl.value = '';
  mNote.value = '';            
  mIsBlocked.checked = false;
  modalOverlay.classList.remove('hidden');
  setTimeout(() => mName.focus(), 30);
}

function openModalEdit(item) {
  state.editingItem = item;
  const grp = state.bookmarks.find(g => g.items.includes(item));
  modalTitle.textContent = '修改书签';
  mGroup.value = grp ? grp.group : '';
  mName.value = item.name;
  mUrl.value = item.url;
  mNote.value = item.note || '';   
  mIsBlocked.checked = item.isBlocked === true;
  modalOverlay.classList.remove('hidden');
  setTimeout(() => mName.focus(), 30);
}

export function closeModal() {
  modalOverlay.classList.add('hidden');
  state.editingItem = null;
  state.insertBeforeItem = null;
}

function modalSave() {
  const g = mGroup.value.trim();
  const n = mName.value.trim();
  const u = mUrl.value.trim();
  const note = mNote.value.trim();
  const blocked = mIsBlocked.checked;

  if (!g || !n || !u) { alert('分组名称、书签名称、URL 均不能为空'); return; }

  if (state.editingItem === null) {
    /* 新增 */
    const newItem = { name: n, url: u };
    if (blocked) newItem.isBlocked = true;
    if (note)    newItem.note = note;

    let target = state.bookmarks.find(x => x.group === g);
    if (!target) {
      target = { group: g, items: [] };
      state.bookmarks.push(target);
    }

    const anchor = state.insertBeforeItem;
    const anchorGroup = anchor ? state.bookmarks.find(x => x.items.includes(anchor)) : null;

    if (anchor && anchorGroup === target) {
      target.items.splice(target.items.indexOf(anchor), 0, newItem);
    } else {
      target.items.push(newItem);
    }
    markDirty('已新增书签');
  } else {
    /* 修改 */
    const item = state.editingItem;
    const srcGroup = state.bookmarks.find(x => x.items.includes(item));

    item.name = n;
    item.url = u;
    if (blocked) item.isBlocked = true;
    else delete item.isBlocked;

    if (note) item.note = note;
    else delete item.note;

    if (srcGroup && srcGroup.group !== g) {
      srcGroup.items.splice(srcGroup.items.indexOf(item), 1);

      let target = state.bookmarks.find(x => x.group === g);
      if (!target) {
        target = { group: g, items: [] };
        state.bookmarks.push(target);
      }
      target.items.push(item);
      state.bookmarks = state.bookmarks.filter(gr => gr.items.length > 0);
    }
    markDirty('已修改书签');
  }

  closeModal();
  render(searchInput.value);
}

/* ---------- 分组重命名 ---------- */

function openGroupRenameModal(gIdx) {
  const grp = state.bookmarks[gIdx];
  if (!grp) return;
  state.renameGroupIdx = gIdx;
  inpNewGroupName.value = grp.group;
  groupRenameOverlay.classList.remove('hidden');
  setTimeout(() => inpNewGroupName.select(), 30);
}

export function closeGroupRenameModal() {
  groupRenameOverlay.classList.add('hidden');
  state.renameGroupIdx = -1;
}

function saveGroupRename() {
  const newName = inpNewGroupName.value.trim();
  if (!newName) { alert('分组名称不能为空'); return; }
  if (state.renameGroupIdx < 0 || !state.bookmarks[state.renameGroupIdx]) {
    closeGroupRenameModal();
    return;
  }
  state.bookmarks[state.renameGroupIdx].group = newName;
  closeGroupRenameModal();
  markDirty('分组已重命名');
  render(searchInput.value);
}

/* ---------- 鼠标跟随 ---------- */

let mouseRaf = null;
let lastMouse = null;

document.addEventListener('mousemove', e => {
  if (!state.activeMode || state.activeMode === 'sort') return;

  lastMouse = e;
  if (mouseRaf) return;

  mouseRaf = requestAnimationFrame(() => {
    mouseRaf = null;
    const ev = lastMouse;

    floatArrow.style.transform =
      `translate(${ev.clientX}px, ${ev.clientY}px) translate(-50%, -50%)`;

    const prev = document.querySelector('.highlight');
    if (prev) prev.classList.remove('highlight');

    const el = document.elementFromPoint(ev.clientX, ev.clientY);
    if (!el) return;

    const card = el.closest('a.link');
    const header = el.closest('.group-header');
    if (card) card.classList.add('highlight');
    else if (header) header.classList.add('highlight');
  });
});

/* ---------- 模式内点击 ---------- */

document.addEventListener('click', e => {
  if (!state.activeMode) return;
  if (e.target.closest('.btn-bar')) return;           // 按钮栏交给自己的监听器
  if (!e.target.closest('#main')) return;             // 只处理 main 内的点击

  if (state.activeMode === 'sort') {
    e.preventDefault();
    e.stopPropagation();
    return;
  }

  e.preventDefault();
  e.stopPropagation();

  const card = e.target.closest('a.link');
  const header = e.target.closest('.group-header');

  if (state.activeMode === 'new') {
    let prefill = '';
    if (card) {
      const item = state.itemRefs.get(card.dataset.id) || null;
      state.insertBeforeItem = item;
      const grp = item ? state.bookmarks.find(g => g.items.includes(item)) : null;
      prefill = grp ? grp.group : '';
    } else {
      state.insertBeforeItem = null;
    }
    exitMode();
    openModalAdd(prefill);
  } else if (state.activeMode === 'modify') {
    if (card) {
      const item = state.itemRefs.get(card.dataset.id);
      exitMode();
      if (item) openModalEdit(item);
    } else if (header) {
      const gIdx = Number(header.dataset.gidx);
      exitMode();
      openGroupRenameModal(gIdx);
    } else {
      exitMode();
    }
  }
});

/* ---------- 键盘 ---------- */

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (state.activeMode) { exitMode(); return; }
    if (!modalOverlay.classList.contains('hidden')) { closeModal(); return; }
    if (!groupRenameOverlay.classList.contains('hidden')) { closeGroupRenameModal(); return; }
    if (document.activeElement === searchInput && searchInput.value) {
      searchInput.value = '';
      render('');
      return;
    }
    if (document.activeElement === searchInput) searchInput.blur();
    return;
  }

  if (e.key === '/' && !state.activeMode &&
      document.activeElement !== searchInput &&
      document.activeElement.tagName !== 'INPUT') {
    e.preventDefault();
    searchInput.focus();
  }
});

/* ---------- 按钮绑定 ---------- */

btnNew.addEventListener('click', e => {
  e.stopPropagation();
  if (state.activeMode === 'new') exitMode();
  else enterMode('new');
});
btnModify.addEventListener('click', e => {
  e.stopPropagation();
  if (state.activeMode === 'modify') exitMode();
  else enterMode('modify');
});
btnSort.addEventListener('click', e => {
  e.stopPropagation();
  if (state.activeMode === 'sort') exitMode();
  else enterMode('sort');
});

modalCancelBtn.addEventListener('click', closeModal);
modalSaveBtn.addEventListener('click', modalSave);
groupRenameCancel.addEventListener('click', closeGroupRenameModal);
groupRenameSave.addEventListener('click', saveGroupRename);

[mGroup, mName, mUrl].forEach(inp =>
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') modalSave(); })
);
mNote.addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) modalSave();
});
inpNewGroupName.addEventListener('keydown', e => {
  if (e.key === 'Enter') saveGroupRename();
});

/* ---------- 搜索 ---------- */

let searchRaf = null;
searchInput.addEventListener('input', () => {
  if (searchRaf) cancelAnimationFrame(searchRaf);
  searchRaf = requestAnimationFrame(() => {
    searchRaf = null;
    render(searchInput.value);
  });
});