import { state } from './state.js';
import { escapeHtml, hostOf, fallbackColor } from './utils.js';

function buildCard(item, cardId) {
  const a = document.createElement('a');
  a.className = 'link';
  a.href = item.url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.draggable = false;
  a.dataset.id = cardId;

  if (item.isBlocked === true) {
    const dot = document.createElement('span');
    dot.className = 'badge-blocked';
    dot.title = '需代理访问';
    a.appendChild(dot);
  }

  const base  = fallbackColor(item.name);
  const base2 = fallbackColor(item.name + '·x');
  const fav = document.createElement('span');
  fav.className = 'favicon';
  fav.style.background = `linear-gradient(135deg, ${base} 0%, ${base2} 100%)`;
  fav.textContent = (item.name.trim().charAt(0) || '?').toUpperCase();

  const txt = document.createElement('span');
  txt.className = 'link-text';
  txt.innerHTML =
    `<div class="link-name">${escapeHtml(item.name)}</div>` +
    `<div class="link-host">${escapeHtml(hostOf(item.url))}</div>`;

  if (item.note) {
    const noteEl = document.createElement('div');
    noteEl.className = 'link-note';
    noteEl.textContent = item.note;
    txt.appendChild(noteEl);

    // 悬浮卡片时显示完整备注
    a.title = item.note;
  }

  a.appendChild(fav);
  a.appendChild(txt);
  return a;
}

export function render(keyword = '') {
  const kw = keyword.trim().toLowerCase();
  const main = document.getElementById('main');
  const meta = document.getElementById('meta');

  state.itemRefs.clear();
  state.uid = 0;

  const frag = document.createDocumentFragment();
  let total = 0;
  let shown = 0;

  state.bookmarks.forEach((group, gIdx) => {
    total += group.items.length;

    const items = kw
      ? group.items.filter(it =>
          it.name.toLowerCase().includes(kw) || 
          it.url.toLowerCase().includes(kw) ||
          (it.note && it.note.toLowerCase().includes(kw)))
      : group.items;

    if (items.length === 0) return;
    shown += items.length;

    const sec = document.createElement('section');
    sec.className = 'group';
    sec.dataset.group = group.group;

    const h2 = document.createElement('h2');
    h2.className = 'group-header';
    h2.dataset.gidx = String(gIdx);
    h2.innerHTML = `${escapeHtml(group.group)} <span class="count">${items.length}</span>`;

    const grid = document.createElement('div');
    grid.className = 'grid';

    for (const it of items) {
      const cardId = 'bm' + (state.uid++);
      state.itemRefs.set(cardId, it);
      grid.appendChild(buildCard(it, cardId));
    }

    sec.appendChild(h2);
    sec.appendChild(grid);
    frag.appendChild(sec);
  });

  main.innerHTML = '';
  if (shown === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = state.bookmarks.length === 0
      ? '暂无书签数据' : '没有匹配的书签';
    main.appendChild(empty);
  } else {
    main.appendChild(frag);
  }

  meta.textContent = kw
    ? `筛选 ${shown} / ${total} 条书签`
    : `共 ${total} 条书签 · ${state.bookmarks.length} 个分组`;
}