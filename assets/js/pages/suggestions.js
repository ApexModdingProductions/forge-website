import { bot } from '../api.js';
import { h, add, clear, selectInput, textInput, busy, emptyState, when, channelSelect, CHANNEL_KINDS, field } from '../ui.js';
import { runQuick, renderResult } from '../cmdform.js';

const STATUSES = ['Under Review', 'Planned', 'Accepted', 'Declined', 'Needs More Information'];
const BADGE = { 'Under Review': 'accent', Planned: 'warn', Accepted: 'ok', Declined: 'danger', 'Needs More Information': 'warn' };

export async function render(root) {
  const [items, settings] = await Promise.all([bot('suggestions.list'), bot('config.get')]);
  let filter = 'all';
  const list = h('div');

  const draw = () => {
    const shown = items.filter(s => filter === 'all' || s.status === filter);
    if (!shown.length) { clear(list, h('div.card', emptyState('Nothing here', 'Suggestions members send show up here.'))); return; }
    clear(list, shown.map(s => {
      const status = selectInput(STATUSES.map(x => ({ value: x, label: x })), s.status);
      const notes = textInput('', { placeholder: 'Note to the member (optional)', maxlength: 1000 });
      const out = h('div');
      const upd = h('button.btn', { type: 'button' }, 'Update');
      upd.addEventListener('click', () => busy(upd, async () => {
        const res = await runQuick('suggestion', { sub: 'status', options: { id: s.id, status: status.value, ...(notes.value.trim() ? { notes: notes.value.trim() } : {}) } });
        if (res.ok) { s.status = status.value; badge.textContent = s.status; badge.className = `badge ${BADGE[s.status] || ''}`; }
        renderResult(out, res);
      }));
      const badge = h(`span.badge.${BADGE[s.status] || 'accent'}`, s.status);
      return h('div.item',
        h('div.item-head', h('div', h('div.item-title', `#${s.id} ${s.title || ''}`), h('div.small.muted', `From ${s.authorTag || s.authorId}, `, when(s.timestamp))), badge),
        s.description ? h('p', { style: { margin: 'var(--s2) 0 var(--s3)', whiteSpace: 'pre-wrap' } }, s.description) : null,
        h('div.row', h('div', { style: { minWidth: '200px' } }, status), h('div', { style: { flex: '1', minWidth: '200px' } }, notes), upd),
        out);
    }));
  };

  const ch = channelSelect(settings['suggestion-channel'], CHANNEL_KINDS.text);
  const save = h('button.btn', { type: 'button' }, 'Save');
  save.addEventListener('click', () => busy(save, () => bot('config.set', { changes: { 'suggestion-channel': ch.value || null } }), 'Saved'));
  const panelOut = h('div');
  const panelCh = channelSelect('', CHANNEL_KINDS.text, { empty: 'Choose a channel' });
  const post = h('button.btn', { type: 'button' }, 'Post');
  post.addEventListener('click', () => busy(post, async () => {
    if (!panelCh.value) throw new Error('Choose a channel');
    renderResult(panelOut, await runQuick('panel', { sub: 'suggestion', options: { channel: panelCh.value }, channelId: panelCh.value }));
  }));

  add(root, 
    h('div.page-head', h('div', h('h1', 'Suggestions'), h('p', 'Review ideas from members. A new status changes the post in Discord and lets the member know.'))),
    h('div.grid.grid-2',
      h('div.card', field('Suggestion channel', h('div.row', h('div', { style: { flex: '1' } }, ch), save), 'New suggestions are posted here.')),
      h('div.card', field('Suggestion panel', h('div.row', h('div', { style: { flex: '1' } }, panelCh), post), 'Posts a message with the "Suggest" button in that channel.'), panelOut)),
    h('div.row', { style: { margin: 'var(--s4) 0' } },
      selectInput([{ value: 'all', label: `All (${items.length})` }, ...STATUSES.map(x => ({ value: x, label: `${x} (${items.filter(s => s.status === x).length})` }))], 'all', { onchange: e => { filter = e.target.value; draw(); } })),
    list
  );
  draw();
}
