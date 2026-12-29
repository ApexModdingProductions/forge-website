// Alt detection (same as /alts): settings, alerts waiting for staff, and looking up one account.
import { bot, state } from '../api.js';
import { h, add, clear, busy, toast, field, switchInput, selectInput, channelSelect, confirmDialog, errorBox, emptyState, when } from '../ui.js';
import { canDo } from '../access.js';

const HINT = {
  alert: 'Nobody is stopped by mistake. Staff decide with the buttons under the alert.',
  hold: 'A likely alt does not get the verified roles until staff press Allow.',
  quarantine: 'A likely alt can read the server but not talk until staff release them.',
  banevaders: 'Only for a clear match (same browser, or same device type and network) with an account that is banned here.'
};
const LEVELS = [{ value: 'low', label: 'Low: only clear matches' }, { value: 'normal', label: 'Normal' }, { value: 'high', label: 'High: also a shared network alone' }];

export async function render(root) {
  let d;
  try { d = await bot('alts.get'); } catch (err) {
    add(root, /Unknown action/.test(err.message) ? h('div.notice.warn', 'Forge is running an older version. Run @Forge restart, then refresh.') : errorBox(err));
    return;
  }
  const editable = canDo('settings');
  const settings = h('div'), alerts = h('div'), result = h('div');
  const pageLink = (id, text) => h('a', { href: `#/g/${state.guildId}/${id}` }, text);

  function drawSettings() {
    const s = { ...d.settings };
    const hint = h('span.hint', HINT[s.action]);
    const lock = { disabled: !editable };
    const sw = switchInput(d.on, async (on) => {
      try { const r = await bot('alts.set', { on, changes: {} }); d.on = r.on; toast(`Alt detection ${on ? 'on' : 'off'}`); } catch (err) { toast(err.message, 'error'); }
      drawSettings();
    });
    const web = switchInput(s.webCheck, v => { s.webCheck = v; }, 'Website check');
    if (!editable) for (const x of [sw, web]) x.querySelector('input').disabled = true;
    const channel = channelSelect(s.channelId || '', undefined, { empty: 'Verification log (or case log)', onchange: v => { s.channelId = v; } });
    channel.disabled = !editable;
    const save = h('button.btn.primary', { type: 'button' }, 'Save');
    save.addEventListener('click', () => busy(save, async () => { d.settings = (await bot('alts.set', { changes: s })).settings; drawSettings(); }, 'Saved'));
    clear(settings, h('div.card',
      h('div.card-head', h('h2', 'Settings'), sw),
      d.on && s.webCheck && !d.verifyReady ? h('div.notice.warn', 'Nobody does the website check yet: verification is off or has no verified role. Check ', pageLink('verification', 'Verification'), ' and ', pageLink('roles', 'Roles'), '.') : null,
      d.on && !d.canBan ? h('div.notice.warn', 'Forge needs the Ban Members permission to see who is banned.') : null,
      d.on && s.action === 'quarantine' && !d.quarantineReady ? h('div.notice', 'Forge makes the quarantine role the first time it is needed. You can pick it yourself on ', pageLink('roles', 'Roles'), '.') : null,
      web,
      h('p.muted.small', 'Members confirm their account on the Forge website when they verify. When this is off, Forge only uses clues, like a new account or a name close to a banned member\'s. That is much less accurate.'),
      h('div.form-grid',
        h('label.field', h('span.lbl', 'When it finds a likely alt'), selectInput(Object.entries(d.actions).map(([value, label]) => ({ value, label })), s.action, { ...lock, onchange: e => { s.action = e.target.value; hint.textContent = HINT[s.action]; } }), hint),
        field('Sensitivity', selectInput(LEVELS, s.sensitivity, { ...lock, onchange: e => { s.sensitivity = e.target.value; } })),
        field('Alert channel', channel),
        field('Delete stored data after (days)', h('input', { type: 'number', min: 7, max: 365, value: s.keepDays, ...lock, oninput: e => { s.keepDays = e.target.value; } }))),
      editable ? h('div.row.end', save) : h('p.small.muted', 'You need the Senior or Owner role to change this.')));
  }

  const matchLines = (list) => h('ul.small', list.map(m => h('li', h('strong', m.tag), ` (${m.userId}) `, m.banned ? h('span.badge.danger', 'Banned') : null, ` ${m.why}`)));
  const clueLines = (list) => (list.length ? h('p.small.muted', `Clues: ${list.map(c => c.why).join(', ')}`) : null);

  function drawAlerts() {
    clear(alerts, h('div.card', h('h2', 'Alerts'),
      d.flags.length ? d.flags.map(f => {
        const open = f.status === 'open';
        const ok = open ? h('button.btn.sm', { type: 'button', title: f.act === 'hold' ? 'Allow this account and give it the verified roles' : 'Mark this account as fine' }, f.act === 'hold' ? 'Let in' : 'Allow') : null;
        ok?.addEventListener('click', () => busy(ok, async () => {
          const r = await bot('alts.allow', { memberId: f.userId });
          if (r.problem) toast(`Allowed, but the roles could not be given: ${r.problem}`, 'error'); else toast(r.letIn ? 'Allowed and let in' : 'Allowed');
          d = await bot('alts.get'); drawAlerts();
        }));
        return h('div.alt-row',
          h('div.row.between',
            h('div', h('strong', f.name || f.tag),
              h('div.small.muted', `${f.tag}, ID `, h('span.mono', f.userId)),
              h('div.small.muted', 'Flagged ', when(f.at), f.inServer ? '.' : '. Not in the server.')),
            h('div.row', h(`span.badge.${f.score >= 85 ? 'danger' : 'warn'}`, `${f.score} of 100`), h(`span.badge${open ? '.accent' : ''}`, open ? { hold: 'Held', quarantine: 'Quarantined' }[f.act] || 'Waiting' : `${f.status}${f.by ? ` by ${f.by}` : ''}`), ok)),
          f.matches.length ? matchLines(f.matches) : null, clueLines(f.clues));
      }) : emptyState('No alerts yet', d.on ? 'When someone looks like an alt, they show up here and in your alert channel.' : 'Turn alt detection on to start.'),
      d.flags.some(f => f.status === 'open') ? h('p.small.muted', 'To kick, ban or quarantine someone, use the buttons under the alert in Discord or the ', pageLink('members', 'Members page'), '.') : null));
  }

  const id = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'Discord user ID', 'aria-label': 'Discord user ID' });
  const look = h('button.btn', { type: 'button' }, 'Check');
  const doLook = () => busy(look, async () => {
    const memberId = id.value.trim();
    const r = await bot('alts.look', { memberId });
    const del = d.canForget && (r.checkedAt || r.flag) ? h('button.btn.sm.danger', { type: 'button', title: 'Delete everything Forge stored about this account' }, 'Delete data') : null;
    del?.addEventListener('click', async () => {
      if (!await confirmDialog('Delete stored data?', 'Forge forgets their checks and alerts, so it can no longer match them until they verify again.', 'Delete')) return;
      await busy(del, async () => { await bot('alts.forget', { memberId }); d = await bot('alts.get'); drawAlerts(); clear(result); }, 'Deleted');
    });
    clear(result, h('h3', r.tag),
      h('p.small.muted', r.checkedAt ? ['Last website check ', when(r.checkedAt), '.'] : 'They have not done the website check, so only clues are known.'),
      r.matches.length ? matchLines(r.matches) : h('p', 'No matching accounts found.'), clueLines(r.clues), del);
  });
  look.addEventListener('click', doLook);
  id.addEventListener('keydown', e => { if (e.key === 'Enter') doLook(); });

  drawSettings(); drawAlerts();
  add(root,
    h('div.page-head', h('div', h('h1', 'Alt detection'), h('p', 'Finds second accounts and people coming back after a ban. A match is a hint, not proof: family members and shared computers match too.'))),
    settings, alerts,
    h('div.card', h('h2', 'Check one account'), h('p.muted.small', 'Works for people who left or are banned too.'), h('div.row', id, look), result));
}
