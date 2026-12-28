// Application submissions: read, accept, deny or ask for more info — the same
// as the buttons on the staff message in Discord (both stay in sync).
import { bot } from './api.js';
import { h, add, clear, busy, confirmDialog, toast, loading, errorBox, emptyState, when, whenText, avatar, icon, textArea } from './ui.js';

const STATUS = {
  pending: { label: 'Needs a decision', badge: 'accent' },
  waiting: { label: 'Waiting for answer', badge: 'warn' },
  accepted: { label: 'Accepted', badge: 'ok' },
  denied: { label: 'Denied', badge: 'danger' },
  answered: { label: 'Answered', badge: '' },
  closed: { label: 'Closed', badge: '' }
};
const FILTERS = [
  { id: 'open', label: 'Needs a decision', test: s => s.status === 'pending' || s.status === 'waiting' },
  { id: 'accepted', label: 'Accepted', test: s => s.status === 'accepted' },
  { id: 'denied', label: 'Denied', test: s => s.status === 'denied' },
  { id: 'all', label: 'All', test: () => true }
];
const HIDDEN_FIELDS = ['⏳ Waiting for more info', '📌 Decision', '↪️ Answered', '📄 More below'];

export function submissionsView() {
  const wrap = h('div');
  let all = [];
  let filter = 'open';
  const chips = h('div.seg', { role: 'radiogroup', 'aria-label': 'Show' });
  const list = h('div.stack');
  const refresh = h('button.btn.sm.ghost', { type: 'button' }, 'Refresh');

  const drawChips = () => clear(chips, FILTERS.map(f => {
    const n = all.filter(f.test).length;
    return h('button', { type: 'button', role: 'radio', 'aria-checked': String(filter === f.id), onclick: () => { filter = f.id; drawChips(); drawList(); } }, `${f.label} (${n})`);
  }));

  const drawList = () => {
    const rows = all.filter(FILTERS.find(f => f.id === filter).test);
    if (!rows.length) {
      clear(list, h('div.card', emptyState(filter === 'open' ? 'Nothing waiting' : 'Nothing here',
        filter === 'open' ? 'New applications show up here as soon as someone submits one.' : 'No applications in this group yet.')));
      return;
    }
    clear(list, rows.map(s => submissionCard(s, load)));
  };

  const load = async () => {
    clear(list, loading('Reading submissions…'));
    try {
      all = await bot('apps.submissions');
      drawChips(); drawList();
    } catch (err) {
      clear(list, /Unknown action/.test(err.message) ? h('div.notice.warn', 'Forge is running an older version. Run @Forge restart, then refresh.') : errorBox(err));
    }
  };
  refresh.addEventListener('click', () => busy(refresh, load));

  add(wrap,
    h('p.muted.small', 'The newest submissions in each application\'s staff channel. The buttons here do the same as the ones in Discord, and the Discord message updates too.'),
    h('div.row.between', { style: { marginBottom: 'var(--s4)' } }, chips, refresh),
    list);
  load();
  return wrap;
}

// Discord markdown in answers, made readable as plain text.
const cleanMd = (t) => String(t || '').replace(/<t:(\d+)(:[a-zA-Z])?>/g, (_, n) => whenText(Number(n) * 1000)).replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');

/** A signed (or declined) agreement: who, when, the fingerprint, and the full text behind a button. */
function ndaBlock(n, s, index) {
  const text = h('div.nda-text', { hidden: true }, n.text || '');
  const show = h('button.btn.sm', { type: 'button' }, 'Show agreement');
  show.addEventListener('click', () => { text.hidden = !text.hidden; show.textContent = text.hidden ? 'Show agreement' : 'Hide agreement'; });
  const check = h('div.small');
  const verify = h('button.btn.sm', { type: 'button' }, 'Verify');
  verify.addEventListener('click', () => busy(verify, async () => {
    try {
      const r = await bot('apps.signature', { submissionId: s.submissionId, index });
      clear(check, h('div.mt-sm', { role: 'status' },
        h(r.verify.intact ? 'strong.ok-text' : 'strong.danger-text', r.verify.intact ? 'Record intact' : 'Record does not match: it was changed after signing'),
        r.verify.checks.map(c => h(`div${c.ok ? '' : '.danger-text'}`, `${c.name}: ${c.ok ? 'yes' : 'no'}`)),
        r.verify.note ? h('div.muted', r.verify.note) : null));
    } catch (err) { clear(check, errorBox(err)); }
  }));
  const download = h('button.btn.sm.ghost', { type: 'button' }, icon('download'), 'Certificate');
  download.addEventListener('click', async () => {
    // The official certificate comes from Forge; older pages fall back to a simple copy.
    try {
      if (s.submissionId) {
        const r = await bot('apps.signature', { submissionId: s.submissionId, index });
        const a = h('a', { href: URL.createObjectURL(new Blob([r.file], { type: 'text/plain' })), download: `certificate-${String(n.name || s.userTag || 'signer').replace(/[^a-zA-Z0-9_-]+/g, '_')}.txt` });
        document.body.append(a); a.click(); a.remove();
        return;
      }
    } catch {}
    const lines = [n.title, n.kindName ? `(${n.kindName})` : '', '', n.text, '', '-'.repeat(60), n.signed ? 'SIGNED' : 'NOT SIGNED', `Typed full legal name: ${n.name || '(none)'}`,
      `Ticked "I have read and agree": ${n.signed ? 'yes' : 'no'}`, `Discord account: ${n.userTag || '?'} (ID ${n.userId || '?'})`, `Date and time (UTC): ${n.at}`,
      `Signed through: ${n.via}`, `SHA-256 of the agreement text above: ${n.sha256}`, `Application: ${s.appName}`];
    const a = h('a', { href: URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' })), download: `agreement-${String(n.name || s.userTag || 'applicant').replace(/[^a-zA-Z0-9_-]+/g, '_')}.txt` });
    document.body.append(a); a.click(); a.remove();
  });
  // The full text opens under the box, not inside it.
  return h('div', h('div.nda-card' + (n.signed ? '.ok' : '.warn'),
    h('div.row.between', h('div', h('strong', n.title), n.kindName ? h('div.small.muted', n.kindName) : null), h(`span.badge.${n.signed ? 'ok' : 'warn'}`, n.signed ? 'Signed' : 'Not signed')),
    n.signed ? h('div.small', 'Signed by ', h('strong', n.name), ' (typed full legal name), ', when(n.at), '.') : h('div.small', 'They did not tick "I agree" and type their name.'),
    n.signed && n.via ? h('div.small.muted', `Signed through: ${n.via}`) : null,
    h('div.small.muted', `Discord: ${n.userTag || ''} (${n.userId})`),
    n.ip ? h('div.small.muted', `IP address: ${n.ip}`) : null,
    h('div.small.muted', 'Agreement version: ', h('span.mono', `${String(n.sha256 || '').slice(0, 16)}…`)),
    n.signatureId ? h('div.small.muted', 'Signature ID: ', h('span.mono', `${n.signatureId.slice(0, 16)}…`)) : null,
    h('div.row.mt-sm', show, verify, download),
    check),
    text);
}

function submissionCard(s, reload) {
  const st = STATUS[s.status] || STATUS.closed;
  const open = s.status === 'pending' || s.status === 'waiting';
  const answers = s.fields.filter(f => !HIDDEN_FIELDS.includes(f.name));
  const waitingNote = s.fields.find(f => f.name === '⏳ Waiting for more info');

  const ndas = (s.ndas || []).map((n, i) => ndaBlock(n, s, i));
  const details = h('div.sub-answers', answers.map(f => h('div.sub-qa', h('div.sub-q', f.name), h('div.sub-a', cleanMd(f.value)))),
    ndas.length ? h('div.stack', ndas) : null,
    s.images.length ? h('div.sub-images', s.images.map(img => h('a', { href: img.url, target: '_blank', rel: 'noopener noreferrer' }, h('img', { src: img.url, alt: img.name, loading: 'lazy' })))) : null);

  const actions = h('div.row');
  const askBox = h('div');
  if (open) {
    const decide = (decision) => {
      const btn = h(`button.btn${decision === 'accept' ? '' : '.danger'}`, { type: 'button' }, icon(decision === 'accept' ? 'check' : 'x'), decision === 'accept' ? 'Accept' : 'Deny');
      btn.addEventListener('click', async () => {
        if (!await confirmDialog(`${decision === 'accept' ? 'Accept' : 'Deny'} ${s.userTag || 'this applicant'}?`,
          decision === 'accept' ? 'They get the application\'s roles and a DM saying they were accepted.' : 'They get a DM saying they were denied, and the deny roles are removed.',
          decision === 'accept' ? 'Accept' : 'Deny', decision !== 'accept')) return;
        busy(btn, async () => {
          try { await bot('apps.decide', { channelId: s.channelId, messageId: s.messageId, decision }); toast(decision === 'accept' ? 'Accepted' : 'Denied'); reload(); }
          catch (err) { toast(err.message, 'error'); }
        });
      });
      return btn;
    };
    const askBtn = h('button.btn', { type: 'button', title: 'Ask for more info' }, icon('message'), 'Ask a question');
    askBtn.addEventListener('click', () => {
      if (askBox.firstChild) { clear(askBox); return; }
      const q = textArea('', { rows: 3, maxlength: 1000, placeholder: 'e.g. Can you tell us more about your past staff experience?' });
      const send = h('button.btn.primary', { type: 'button' }, 'Send question');
      send.addEventListener('click', () => busy(send, async () => {
        if (!q.value.trim()) { toast('Write what you need to know', 'error'); return; }
        try { await bot('apps.ask', { channelId: s.channelId, messageId: s.messageId, question: q.value.trim() }); toast('Question sent by DM'); reload(); }
        catch (err) { toast(err.message, 'error'); }
      }));
      clear(askBox, h('div.stack.mt',
        h('p.small.muted', 'Forge DMs them this question. When they reply, the application is posted again with their answer.'), q, h('div.row', send)));
    });
    add(actions, decide('accept'), decide('deny'), askBtn);
  }
  add(actions, h('a.btn.ghost', { href: s.url, target: '_blank', rel: 'noopener' }, icon('external'), 'Open in Discord'));

  return h('div.card.sub-card',
    h('div.item-head',
      h('div.row', avatar(s.avatar, s.userTag || s.userId, 40),
        h('div', h('strong', s.userTag || s.userId), h('div.small.muted', `${s.appName}, sent `, when(s.createdAt)))),
      h(`span.badge${st.badge ? '.' + st.badge : ''}`, st.label)),
    s.decision ? h('p.small.muted', s.decision) : null,
    s.status === 'answered' ? h('p.small.muted', 'They answered. See their newer entry.') : null,
    waitingNote ? h('div.notice.warn.small', waitingNote.value) : null,
    details, actions, askBox);
}
