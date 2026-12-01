import { state, supportsFSA, setStatus } from './state.js';
import { render } from './render.js';
import { $ } from './utils.js';

const openFileBtn   = $('openFileBtn');
const saveOriginBtn = $('saveOriginBtn');
const exportBtn     = $('exportBtn');
const searchInput   = $('search');

export function loadInitialData() {
  const main = document.getElementById('main');

  fetch('./bookmarks.json', { cache: 'reload' })
    .then(r => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(data => {
      if (!Array.isArray(data)) throw new Error('顶层必须是数组');
      state.bookmarks = data;
      render('');
      setStatus('只读模式');
    })
    .catch(err => {
      main.innerHTML =
        `<div class="empty">加载 bookmarks.json 失败：${err.message}<br>` +
        `请确认文件与 index.html 同目录，且 JSON 语法正确</div>`;
      setStatus('加载失败');
    });
}

openFileBtn.addEventListener('click', async () => {
  if (!supportsFSA) {
    alert('当前浏览器不支持 File-System-Access，请使用 Chromium 内核浏览器');
    return;
  }
  try {
    const [handle] = await window.showOpenFilePicker({
      id: 'bookmark_json_picker',
      types: [{ description: '书签 JSON', accept: { 'application/json': ['.json'] } }],
    });
    const file = await handle.getFile();
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) throw new Error('顶层必须是数组');

    state.fileHandle = handle;
    state.bookmarks = parsed;
    state.dirty = false;
    render('');
    saveOriginBtn.classList.remove('hidden');
    setStatus('已绑定本地 bookmarks.json，可开始编辑');
  } catch (err) {
    if (err && err.name === 'AbortError') { setStatus('已取消打开'); return; }
    alert('打开失败：' + err.message);
    setStatus('打开失败');
  }
});

saveOriginBtn.addEventListener('click', async () => {
  if (!state.fileHandle) { alert('请先打开 bookmarks.json'); return; }
  try {
    let perm = await state.fileHandle.queryPermission({ mode: 'readwrite' });
    if (perm !== 'granted') perm = await state.fileHandle.requestPermission({ mode: 'readwrite' });
    if (perm !== 'granted') throw new Error('未获得写权限');

    const writable = await state.fileHandle.createWritable();
    await writable.write(JSON.stringify(state.bookmarks, null, 2));
    await writable.close();

    state.dirty = false;
    setStatus('✅ 已写入磁盘，刷新页面可查看');
  } catch (e) {
    alert('保存失败：' + e.message);
  }
});

exportBtn.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state.bookmarks, null, 2)],
                        { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'bookmarks-backup.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

if (!supportsFSA) {
  saveOriginBtn.classList.add('hidden');
  openFileBtn.title = '当前浏览器不支持 File-System-Access';
}