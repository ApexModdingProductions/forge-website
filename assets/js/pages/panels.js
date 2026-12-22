import { state } from '../api.js';
import { h, add, channelSelect, CHANNEL_KINDS, busy } from '../ui.js';
import { runQuick, renderResult } from '../cmdform.js';

export async function render(root) {
  add(root, h('div.page-head', h('div', h('h1', 'Other panels'),
    h('p', 'Forge\'s ready-made button panels. Ticket panels and application panels have their own pages.'))));

  const ch = channelSelect('', CHANNEL_KINDS.text, { empty: '— Choose a channel —' });
  const out = h('div');
  const post = h('button.btn.primary', { type: 'button' }, 'Post');
  post.addEventListener('click', () => busy(post, async () => {
    if (!ch.value) throw new Error('Choose a channel');
    renderResult(out, await runQuick('panel', { sub: 'info', channelId: ch.value, options: {} }));
  }));

  add(root,
    h('div.card', h('h2', 'Info hub'),
      h('p.muted.small', 'Open Ticket, Report Bug, Suggest and Server Status buttons in one message.'),
      h('div.row', h('div', { style: { flex: '1', minWidth: '220px' } }, ch), post), out),
    h('div.card', h('h2', 'Looking for the Verify button?'),
      h('p', 'Everything about verification is in the Verification section at the top of ', h('a', { href: `#/g/${state.guildId}/settings` }, 'Settings'), '.')));
}
