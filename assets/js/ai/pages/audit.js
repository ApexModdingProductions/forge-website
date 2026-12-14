// Audit log: every tool Forge AI ran in this server (who asked, what, the result), from its database.
import { aiBot } from '../../api.js';
import { h, add, clear, loading, errorBox, icon, emptyState, timeAgo } from '../../ui.js';
import { pageHead } from '../form.js';

const STATUS = [['', 'Everything'], ['ok', 'Worked'], ['error', 'Failed'], ['waiting', 'Waited for Confirm']];
const BADGE = { ok: 'badge.ok', error: 'badge.danger', waiting: 'badge.warn' };
const LABEL = { ok: 'worked', error: 'failed', waiting: 'needs Confirm' };

export async function render(root) {
  let status = '';
  const tabs = h('div.tabs', { role: 'tablist' });
  const list = h('div');
  const drawTabs = () => clear(tabs, STATUS.map(([k, label]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(status === k), onclick: () => { status = k; drawTabs(); load(); } }, label)));
  const load = async () => {
    clear(list, loading());
    try {
      const { rows, database } = await aiBot('audit.list', { status: status || null, limit: 300 });
      if (!rows.length) return clear(list, emptyState('Nothing logged yet', 'Every action Forge AI takes here (and every lookup) shows up in this list.'));
      clear(list,
        h('p.small.muted', `Newest first · stored in ${database}`),
        rows.map(r => h('div.item.activity',
          h('div.item-head',
            h('div', { style: { minWidth: '0' } },
              h('div.item-title', h(`span.${BADGE[r.status] || 'badge'}`, LABEL[r.status] || r.status), ' ', h('code', r.tool), ' ', h('span.muted', `by ${r.user_tag || (r.source === 'automation' ? 'an automation' : 'someone')}`)),
              h('div.small.muted', [timeAgo(r.at), new Date(r.at).toLocaleString(), r.source !== 'discord' ? r.source : null].filter(Boolean).join(' · ')))),
          r.result ? h('p.act-q.small', r.result) : null,
          r.input && r.input !== 'null' && r.input !== '{}' ? h('details.small', h('summary', 'Details'), h('pre.act-a', r.input)) : null)));
    } catch (err) {
      clear(list, errorBox(err));
    }
  };
  add(root, pageHead('Audit log', 'Every tool Forge AI ran in this server: who asked, what it did, and whether it worked.', h('button.btn', { type: 'button', onclick: load }, icon('logs'), 'Refresh')));
  add(root, tabs, list);
  drawTabs();
  await load();
}
