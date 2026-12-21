// What the Forge Sync pages share: sizes, dates, paths and small helpers.
import { h } from '../ui.js';

/** Which page is on screen: a new number each time one opens, so a slow answer for an old page is dropped. landingDone closes the welcome page. */
export const visit = { token: 0, landingDone: null };

export const MODE_LABEL = { read: 'Read only', write: 'Upload allowed', full: 'Full access' };
export const TEXT_EXT = /\.(txt|md|json|js|mjs|ts|css|html?|xml|ya?ml|log|ini|cfg|conf|csv|py|c|h|cpp|cs|java|lua|bat|ps1|sh|toml|sql|enfusion|c4d)$/i;

export const fmtSize = (n) => {
  if (!n) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${u[i]}`;
};

export const fmtDate = (ms) => new Date(ms).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
export const joinPath = (a, b) => [a, b].filter(Boolean).join('/');
export const encPath = (p) => p.split('/').filter(Boolean).map(encodeURIComponent).join('/');

export function promptName(title, label, value) {
  return new Promise(resolve => {
    const input = h('input', { type: 'text', value, maxlength: 180, 'aria-label': label });
    const finish = (v) => { if (dlg.open) dlg.close(); dlg.remove(); resolve(v); };
    const dlg = h('dialog',
      h('h2', title),
      h('form', { onsubmit: (e) => { e.preventDefault(); finish(input.value.trim() || null); } },
        h('label.field', h('span.lbl', label), input),
        h('div.row.end', h('button.btn', { type: 'button', onclick: () => finish(null) }, 'Cancel'), h('button.btn.primary', { type: 'submit' }, 'OK'))));
    dlg.addEventListener('close', () => finish(null));
    document.body.append(dlg);
    dlg.showModal();
    input.focus(); input.select();
  });
}

// ---------- ask the owner for more space ----------
export const gbText = (mb) => `${Math.round(mb / 102.4) / 10} GB`;
// Discord or Google (Forge Sync needs both linked)
export const money = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
