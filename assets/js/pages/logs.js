// Logs: read everything Forge has stored, without opening Discord.
import { canDo } from '../access.js';
import { bot, state } from '../api.js';
import { h, add, clear, textInput, loading, errorBox, emptyState, timeAgo, icon, busy } from '../ui.js';

const CASE_BADGE = { WARN: 'warn', TIMEOUT: 'warn', MUTE: 'warn', KICK: 'danger', BAN: 'danger', TEMPBAN: 'danger', UNBAN: 'ok', UNTIMEOUT: 'ok', PURGE: 'accent' };

export async function render(root) {
  const tabsEl = h('div.record-grid', { role: 'tablist', 'aria-label': 'Record types' });
  const body = h('div');
  const tabs = [
    { id: 'transcripts', label: 'Ticket logs', desc: 'Closed tickets: who was helped, who helped, and the transcript', icon: 'ticket', draw: drawTranscripts },
    { id: 'cases', label: 'Cases', desc: 'Warnings, timeouts, kicks and bans', icon: 'gavel', draw: drawCases },
    { id: 'deleted', label: 'Deleted messages', desc: 'What members deleted', icon: 'message', draw: (b) => drawMessages(b, 'deleted') },
    { id: 'edited', label: 'Edited messages', desc: 'Before and after each edit', icon: 'message', draw: (b) => drawMessages(b, 'edited') },
    { id: 'activity', label: 'Activity log', desc: 'Everything Forge logged', icon: 'logs', draw: (b) => drawActivity(b, 'audit') },
    { id: 'changes', label: 'Setting changes', desc: 'Who changed what, and when', icon: 'settings', draw: (b) => drawActivity(b, 'config') }
  ].filter(t => canDo(t.id === 'transcripts' ? 'tickets' : 'records'));
  const counts = {};
  const select = async (id) => {
    for (const b of tabsEl.children) b.setAttribute('aria-selected', String(b.dataset.id === id));
    clear(body, loading());
    try { await tabs.find(t => t.id === id).draw(body); } catch (err) { clear(body, errorBox(err)); }
  };
  for (const t of tabs) {
    counts[t.id] = h('span.record-count', '');
    add(tabsEl, h('button.record-tab', { type: 'button', role: 'tab', 'data-id': t.id, onclick: () => select(t.id) },
      h('span.record-icon', icon(t.icon)),
      h('span.record-text', h('span.record-label', t.label, counts[t.id]), h('span.record-desc', t.desc))));
  }
  add(root,
    h('div.page-head', h('div', h('h1', 'Records'), h('p', 'Everything Forge has saved for this server. Pick what you want to look through.'))),
    tabsEl, body);
  bot('logs.summary').then((s) => { for (const [k, el] of Object.entries(counts)) if (s[k] != null) el.textContent = String(s[k]); }).catch(() => {});
  await select(tabs[0].id);
}

/** A search box that redraws a list as you type. */
function searchBox(placeholder, onSearch) {
  const input = textInput('', { type: 'search', placeholder, 'aria-label': placeholder });
  let t;
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => onSearch(input.value.trim()), 300); });
  return h('div.log-search', input);
}

const when = (iso) => (iso ? h('span', { title: new Date(iso).toLocaleString() }, timeAgo(iso)) : h('span.muted', '—'));
const channelLabel = (id, name) => {
  const c = state.meta?.channels.find(x => x.id === id);
  return `#${c?.name || name || 'deleted channel'}`;
};

// ---------- transcripts ----------
async function drawTranscripts(body) {
  const list = h('div');
  const load = async (query = '') => {
    clear(list, loading());
    try {
      const rows = await bot('logs.transcripts', { query });
      if (!rows.length) { clear(list, h('div.card', emptyState('No ticket logs', query ? 'Nothing matches that search.' : 'Closed tickets show up here. Ticket logs are kept for 30 days.'))); return; }
      clear(list, h('div.card', h('div.table-wrap', h('table',
        h('thead', h('tr', h('th', '#'), h('th', 'Type'), h('th', 'Member helped'), h('th', 'Helped by'), h('th', 'Closed by'), h('th', 'Closed'), h('th', ''))),
        h('tbody', rows.map(r => h('tr',
          h('td', r.ticketNum ?? '—'),
          h('td', h(`span.badge.${r.confidential ? 'danger' : 'accent'}`, r.type || 'Ticket'), r.confidential ? h('div.small.muted', 'Confidential') : null),
          h('td', r.openerTag || '—'),
          h('td', r.claimedByTag ? h('span', h('strong', r.claimedByTag), h('div.small.muted', 'claimed')) : null,
            (r.helpers || []).filter(x => x.id !== r.claimedById).length ? h('div.small', (r.helpers || []).filter(x => x.id !== r.claimedById).map(x => x.tag).join(', ')) : (r.claimedByTag ? null : '—')),
          h('td', r.closedByTag || '—'),
          h('td.muted', when(r.closedAt)),
          h('td', h('button.btn.sm', { type: 'button', onclick: () => openTranscript(body, r.file) }, 'View')))))))));
    } catch (err) { clear(list, errorBox(err)); }
  };
  clear(body, searchBox('Search by type, member or ticket number', load), list);
  await load();
}

async function openTranscript(body, file) {
  clear(body, loading('Opening transcript…'));
  try {
    const t = await bot('logs.transcript', { file });
    const lines = t.text.split(/\r?\n/);
    const view = h('div.transcript');
    const draw = (q = '') => clear(view, lines.map(line => {
      const m = line.match(/^\[(\d{4}-\d\d-\d\dT[^\]]+)\] (.*?) \((\d{17,20})\): (.*)$/);
      const hit = q && line.toLowerCase().includes(q.toLowerCase());
      if (m) {
        return h(`div.tl-msg${hit ? '.hit' : ''}`,
          h('div.tl-meta', h('strong', m[2]), h('span.muted.small', new Date(m[1]).toLocaleString())),
          h('div.tl-text', m[4]));
      }
      const att = line.match(/^\s+\[attachment\] (.*?): (https?:\/\/\S+)$/);
      if (att) return h('div.tl-extra', 'Attachment: ', h('a', { href: att[2], target: '_blank', rel: 'noopener noreferrer' }, att[1]));
      if (/^\s+\[embed\]/.test(line)) return h('div.tl-extra.muted', line.trim().replace(/^\[embed\]\s*/, 'Embed: '));
      if (/^=+$/.test(line)) return h('hr.divider');
      return line.trim() ? h(`div.tl-head${hit ? '.hit' : ''}`, line) : null;
    }));
    const download = h('button.btn.sm', { type: 'button', onclick: () => {
      const a = h('a', { href: URL.createObjectURL(new Blob([t.text], { type: 'text/plain' })), download: t.file });
      document.body.append(a); a.click(); a.remove();
    } }, 'Download .txt');
    clear(body,
      h('div.row.between', { style: { marginBottom: '12px' } },
        h('button.btn.ghost', { type: 'button', onclick: () => drawTranscripts(body) }, icon('back'), 'All ticket logs'),
        download),
      h('div.card',
        h('div.card-head', h('div', h('h2', `Ticket #${t.ticketNum ?? '?'} · ${t.type || 'Ticket'}`),
          h('p.muted.small', { style: { margin: 0 } }, `Opened by ${t.openerTag || '?'} · closed by ${t.closedByTag || '?'} · ${t.closedAt ? new Date(t.closedAt).toLocaleString() : ''}`))),
        searchBox('Find in this transcript', draw),
        view));
    draw();
  } catch (err) {
    clear(body, h('button.btn.ghost', { type: 'button', onclick: () => drawTranscripts(body) }, icon('back'), 'All ticket logs'), errorBox(err));
  }
}

// ---------- cases ----------
async function drawCases(body) {
  const list = h('div');
  const load = async (query = '') => {
    clear(list, loading());
    try {
      const cases = await bot('cases.list', { query });
      if (!cases.length) { clear(list, h('div.card', emptyState('No cases', query ? 'Nothing matches that search.' : 'Warnings, timeouts, kicks and bans show up here.'))); return; }
      clear(list, h('div.card', h('div.table-wrap', h('table',
        h('thead', h('tr', h('th', '#'), h('th', 'Type'), h('th', 'Member'), h('th', 'Reason'), h('th', 'By'), h('th', 'When'))),
        h('tbody', cases.map(c => h('tr',
          h('td', c.id),
          h('td', h(`span.badge.${CASE_BADGE[c.type] || 'accent'}`, c.type)),
          h('td', c.targetTag || '', h('div.small.muted.mono', c.targetId)),
          h('td', { style: { maxWidth: '360px', whiteSpace: 'pre-wrap' } }, c.reason, c.duration ? h('div.small.muted', `Duration: ${c.duration}`) : null),
          h('td', c.modTag || ''),
          h('td.muted', when(c.timestamp)))))))),
        h('p.small.muted', 'To change or delete a case, use the Moderation page.'));
    } catch (err) { clear(list, errorBox(err)); }
  };
  clear(body, searchBox('Search by member, ID, reason or case number', load), list);
  await load();
}

// ---------- deleted / edited messages ----------
async function drawMessages(body, kind) {
  const list = h('div');
  const load = async (query = '') => {
    clear(list, loading());
    try {
      const rows = await bot('logs.messages', { kind, query });
      if (!rows.length) { clear(list, h('div.card', emptyState(`No ${kind} messages`, query ? 'Nothing matches that search.' : `Forge keeps each member's 25 most recent ${kind} messages.`))); return; }
      clear(list, h('div.stack', rows.map(r => h('div.item.msg-log',
        h('div.item-head',
          h('div', h('strong', r.userTag || r.userId), h('span.muted.small', ` in ${channelLabel(r.channelId, r.channelName)}`)),
          h('div.row', h('span.muted.small', when(r.at)), r.url ? h('a.btn.sm', { href: r.url, target: '_blank', rel: 'noopener noreferrer' }, 'Jump') : null)),
        kind === 'deleted'
          ? h('div.msg-text', r.content || h('span.muted', '(no text, e.g. only an image)'))
          : h('div.msg-diff',
            h('div', h('span.badge', 'Before'), h('div.msg-text', r.before || h('span.muted', '(empty)'))),
            h('div', h('span.badge.ok', 'After'), h('div.msg-text', r.after || h('span.muted', '(empty)'))))))));
    } catch (err) { clear(list, errorBox(err)); }
  };
  clear(body, searchBox('Search by member, channel or text', load), list);
  await load();
}

// ---------- activity log / setting changes ----------
async function drawActivity(body, file) {
  const list = h('div');
  const load = async (query = '') => {
    clear(list, loading());
    try {
      const lines = await bot('logs.activity', { file, query });
      if (!lines.length) { clear(list, h('div.card', emptyState('Nothing logged', query ? 'Nothing matches that search.' : 'Entries show up here as Forge works.'))); return; }
      clear(list, h('div.card', h('div.log-lines.tall', lines.map(l => {
        const m = l.match(/^\[([^\]]+)\] (.*)$/);
        return h('div', m ? [h('span.muted', new Date(m[1]).toLocaleString()), ' ', m[2]] : l);
      }))));
    } catch (err) { clear(list, errorBox(err)); }
  };
  clear(body,
    h('p.muted.small', file === 'config'
      ? 'Every settings change, including changes made on this website and who made them.'
      : 'A one-line summary of everything Forge posted to your log channels (newest first, up to 1,000 lines).'),
    searchBox('Search the log', load), list);
  await load();
}
