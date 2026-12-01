import { state, markDirty } from './state.js';
import { render } from './render.js';

let drag = null;

function beginDrag() {
  const el = drag.el;
  const rect = el.getBoundingClientRect();

  const ghost = el.cloneNode(true);
  ghost.classList.add('drag-ghost');
  ghost.style.width = rect.width + 'px';
  ghost.style.height = rect.height + 'px';
  ghost.style.transform =
    `translate(${rect.left}px, ${rect.top}px) rotate(1.5deg) scale(1.02)`;
  document.body.appendChild(ghost);

  drag.ghost = ghost;
  drag.started = true;
  el.classList.add('dragging');
  document.body.classList.add('dragging-active');
}

function moveDraggedCard(x, y) {
  const main = document.getElementById('main');
  const el = drag.el;
  const grids = [...main.querySelectorAll('.grid')];
  if (!grids.length) return;

  let target = null;
  let best = Infinity;
  for (const g of grids) {
    const r = g.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
      target = g;
      break;
    }
    const dx = Math.max(r.left - x, 0, x - r.right);
    const dy = Math.max(r.top - y, 0, y - r.bottom);
    const d = Math.hypot(dx, dy);
    if (d < best) { best = d; target = g; }
  }
  if (!target) return;

  const cards = [...target.children].filter(
    c => c !== el && c.classList && c.classList.contains('link')
  );

  let ref = null;
  let minDist = Infinity;
  let after = false;

  for (const c of cards) {
    const r = c.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const d = Math.hypot(x - cx, y - cy);
    if (d < minDist) {
      minDist = d;
      ref = c;
      after = x > cx;
    }
  }

  if (!ref) {
    if (el.parentNode !== target) target.appendChild(el);
    return;
  }

  if (el.parentNode === target) {
    if (after && ref.nextSibling === el) return;
    if (!after && el.nextSibling === ref) return;
  }
  target.insertBefore(el, after ? ref.nextSibling : ref);
}

function rebuildOrderFromDom() {
  const main = document.getElementById('main');
  const result = [];

  main.querySelectorAll('section.group').forEach(sec => {
    const groupName = sec.dataset.group;
    const items = [];

    sec.querySelectorAll('.grid > a.link').forEach(a => {
      const item = state.itemRefs.get(a.dataset.id);
      if (item) items.push(item);
    });

    if (items.length > 0) result.push({ group: groupName, items });
  });

  state.bookmarks = result;
}

function endDrag() {
  if (!drag) return;
  const wasDragging = drag.started;

  if (drag.ghost) drag.ghost.remove();
  if (drag.el) drag.el.classList.remove('dragging');
  document.body.classList.remove('dragging-active');
  drag = null;

  if (wasDragging) {
    rebuildOrderFromDom();
    render('');
    markDirty('顺序已调整');
  }
}

export function cancelDrag() {
  if (!drag) return;
  if (drag.ghost) drag.ghost.remove();
  if (drag.el) drag.el.classList.remove('dragging');
  document.body.classList.remove('dragging-active');
  drag = null;
}

document.addEventListener('pointerdown', e => {
  if (state.activeMode !== 'sort' || drag) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;

  const card = e.target.closest('a.link');
  if (!card) return;

  e.preventDefault();
  const rect = card.getBoundingClientRect();
  drag = {
    el: card,
    startX: e.clientX,
    startY: e.clientY,
    offsetX: e.clientX - rect.left,
    offsetY: e.clientY - rect.top,
    started: false,
    ghost: null,
  };
});

document.addEventListener('pointermove', e => {
  if (!drag) return;
  if (!drag.started) {
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 5) return;
    beginDrag();
  }
  e.preventDefault();
  drag.ghost.style.transform =
    `translate(${e.clientX - drag.offsetX}px, ${e.clientY - drag.offsetY}px) ` +
    `rotate(1.5deg) scale(1.02)`;
  moveDraggedCard(e.clientX, e.clientY);
}, { passive: false });

document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);