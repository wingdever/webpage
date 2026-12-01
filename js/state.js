export const state = {
  bookmarks: [],
  fileHandle: null,
  dirty: false,
  activeMode: null,       // null | 'new' | 'modify' | 'sort'
  editingItem: null,      // 正在编辑的书签对象（引用）
  insertBeforeItem: null, // 新建时的插入锚点对象（引用）
  renameGroupIdx: -1,     // 重命名中的分组索引
  itemRefs: new Map(),    // cardId -> item 引用
  uid: 0,
};

export const supportsFSA = typeof window.showOpenFilePicker === 'function';

export function setStatus(msg) {
  const el = document.getElementById('statusText');
  if (el) el.textContent = msg;
}

export function markDirty(msg) {
  state.dirty = true;
  setStatus(msg + '（未保存到磁盘）');
}