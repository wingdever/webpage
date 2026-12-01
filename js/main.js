import { state } from './state.js';
import './editor.js';
import './drag.js';
import { loadInitialData } from './storage.js';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(regs => {
    for (const r of regs) {
      if (r.scope.startsWith('http://127.0.0.1:8080/')) r.unregister();
    }
  }).catch(() => {});
}

window.addEventListener('beforeunload', e => {
  if (!state.dirty) return;
  e.preventDefault();
  e.returnValue = '';
});

loadInitialData();