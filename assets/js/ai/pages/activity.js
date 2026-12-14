import { aiBot } from '../../api.js';
import { h, add, clear, loading, errorBox, timeAgo, icon, emptyState } from '../../ui.js';
import { pageHead } from '../form.js';

const FILTERS = [
  ['', 'Everything'], ['chat', 'Chats'], ['action', 'Server changes'], ['test', 'Test chat'], ['learn', 'Knowledge'], ['settings', 'Settings'], ['error', 'Errors']
];
const TYPE_LABEL = { chat: 'Chat', action: 'Changes', test: 'Test chat', learn: 'Knowledge', settings: 'Settings', error: 'Error' };

export async function render(root) {
  let type = '';
  const tabs = h('div.tabs', { role: 'tablist' });
  const list = h('div');
  const drawTabs = () => clear(tabs, FILTERS.map(([k, label]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(type === k), onclick: () => { type = k; drawTabs(); load(); } }, label)));
  const load = async () => {
    clear(list, loading());
    try {
      const { events } = await aiBot('activity.list', { type: type || null, limit: 200 });
      if (!events.length) return clear(list, emptyState('Nothing yet', 'Chats, server changes and settings edits show up here.'));
      clear(list, events.map(e => h('div.item.activity',
        h('div.item-head',
          h('div', { style: { minWidth: '0' } },
            h('div.item-title', h('span.badge', TYPE_LABEL[e.type] || e.type), ' ', e.userTag || 'someone', e.channelName ? h('span.muted', ` in #${e.channelName}`) : null),
            h('div.small.muted', [timeAgo(e.at), new Date(e.at).toLocaleString(), e.model, e.ms ? `${(e.ms / 1000).toFixed(1)} s` : null, e.source !== 'discord' ? e.source : null].filter(Boolean).join(' · ')))),
        e.text ? h('p.act-q', e.text) : null,
        e.reply ? h('details.small', h('summary', 'Reply'), h('p.act-a', e.reply)) : null,
        e.actions?.length ? h('ul.act-list', e.actions.map(a => h(`li.${a.ok ? 'ok' : 'bad'}`, `${a.ok ? '✅' : '❌'} ${a.summary}`))) : null)));
    } catch (err) {
      clear(list, errorBox(err));
    }
  };
  add(root, pageHead('Activity', 'The last 500 things Forge AI did in this server.', h('button.btn', { type: 'button', onclick: load }, icon('logs'), 'Refresh')));
  add(root, tabs, list);
  drawTabs();
  await load();
}
