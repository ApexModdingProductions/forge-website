// What the file sharing cards share: names for access levels, sizes, the space bar and the people picker.
import { h } from '../../ui.js';

export const MODES = [
  { value: 'read', label: 'View only (browse and download)' },
  { value: 'write', label: 'Can upload (also new folders)' },
  { value: 'full', label: 'Full access (also rename and delete)' }
];

export const MODE_NAME = { read: 'View only', write: 'Can upload', full: 'Full access' };

// Who can open a space (Uploads, or a folder or drive you share).
export const WHO = [
  { value: 'everyone', label: 'Everyone on your list' },
  { value: 'managers', label: 'Managers only' },
  { value: 'people', label: 'Only people I pick' }
];

const mb = (bytes) => bytes / 1048576;
const size = (megs) => (megs >= 1024 ? `${(megs / 1024).toFixed(megs >= 10240 ? 0 : 1)} GB` : `${Math.round(megs)} MB`);
export const gb = (megs) => `${Math.round(megs / 102.4) / 10} GB`;

export const whoIs = (x) => h('div',
  h('strong', x.name || x.username || 'Unknown'),
  x.username && x.username !== x.name ? h('span.small.muted', ` @${x.username}`) : null,
  h('div.small.muted.fs-path', `ID ${x.userId || x.id}`));

/** A name on the left, its controls on the right. */
export const formRow = (label, ...controls) => h('div.form-row', h('span', label), h('div.row', ...controls));

/** Used of limit, as a bar. */
export function spaceBar(usedBytes, quotaMB) {
  const used = mb(usedBytes || 0);
  const pct = quotaMB ? Math.min(100, Math.round((used / quotaMB) * 100)) : 0;
  const bar = h('div.progress', h('div.progress-fill'));
  bar.firstChild.style.width = `${pct}%`;
  if (pct >= 90) bar.classList.add('full');
  return h('div.space', h('div.small', quotaMB ? `${size(used)} of ${size(quotaMB)}` : `${size(used)} used, no limit`), quotaMB ? bar : null);
}

/** Tick the people (from your list) who may open something. */
export function peoplePicker(members, selected, onChange) {
  const chosen = new Set(selected || []);
  if (!members.length) return h('p.small.muted', 'Add people to your list first (People card on the Forge Sync tab).');
  return h('div.people-pick', members.map(m => h('label.opt-row',
    h('input', { type: 'checkbox', checked: chosen.has(m.id), onchange: (e) => { if (e.target.checked) chosen.add(m.id); else chosen.delete(m.id); onChange([...chosen]); } }),
    h('span', m.label || m.name || m.id, ' ', m.trusted ? h('span.badge.accent', 'Manager') : null))));
}
