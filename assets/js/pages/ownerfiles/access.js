// Who gets in: the passcode, people on the list, app tokens and the activity list.
import { filesAdmin } from '../../api.js';
import { busy, confirmDialog, field, h, icon, selectInput, switchInput, toast } from '../../ui.js';
import { spaceBar } from './shared.js';

// ---------- access ----------
export function accessCard(page) {
  const link = `${location.origin}/#/files`;
  const pass = h('input', { type: 'password', autocomplete: 'new-password', placeholder: page.data.passSet ? 'New temporary passcode (6+ characters)' : 'Temporary passcode (6+ characters, optional)', maxlength: 100, 'aria-label': 'Passcode' });
  const toggle = switchInput(page.data.enabled, async (on) => {
    try { await page.call('save', { enabled: on }); toast(on ? 'Forge Sync is open' : 'Forge Sync is closed'); page.draw(); } catch (err) { toast(err.message, 'error'); page.draw(); }
  }, page.data.enabled ? 'Site passcode ON: people who know it can get in' : 'Site passcode OFF (people you added by Forge ID and share links still work)');
  const setBtn = h('button.btn.primary', { type: 'button', onclick: () => busy(setBtn, async () => {
    await page.call('passcode', { code: pass.value });
    pass.value = '';
    toast('Passcode saved. Everyone was signed out.');
    page.draw(null);
  }) }, icon('key'), page.data.passSet ? 'Change passcode' : 'Set passcode');
  const genBtn = h('button.btn', { type: 'button', onclick: () => busy(genBtn, async () => {
    const code = await page.call('passcode', { generate: true });
    page.draw(h('div.notice', h('strong', 'New passcode: '), h('code.big-code', code),
      h('p.small.muted', 'This is the only time you will see it. Copy it now and give it to the people you trust. Everyone who was signed in has been signed out.'),
      h('button.btn.sm', { type: 'button', onclick: async (e) => { try { await navigator.clipboard.writeText(code); e.target.textContent = 'Copied'; } catch { toast('Copy failed, select it by hand', 'error'); } } }, 'Copy')));
  }) }, 'Generate a random one');
  const removeBtn = page.data.passSet ? h('button.btn.danger', { type: 'button', onclick: async (e) => {
    if (!await confirmDialog('Remove the passcode?', 'Anyone who got in with it is signed out and the passcode box disappears. People on your Discord list are not affected.', 'Remove')) return;
    await busy(e.currentTarget, async () => { await page.call('clearpass'); page.draw(null); }, 'Passcode removed');
  } }, 'Remove passcode') : null;
  return h('div.card',
    h('div.card-head', h('h2', 'Access'), h('span.badge' + (page.data.enabled ? '.ok' : ''), page.data.enabled ? 'Passcode on' : 'Passcode off')),
    h('p.muted', 'Everyone signs in with Discord first. People you add below get in with their account. The passcode is optional, for people you only want to let in for a while. It is stored scrambled, so not even this page can show it again, and changing it signs everyone out.'),
    toggle,
    !page.data.passSet ? h('div.notice', { style: { marginTop: '12px' } }, 'No passcode set: only the people on your list can get in. Set one if you want to give temporary access.') : null,
    h('div.row', { style: { marginTop: '14px' } }, pass, setBtn, genBtn, removeBtn),
    h('div.row', { style: { marginTop: '14px' } },
      h('span.small.muted', 'Link to share: '), h('code', link),
      h('span.small.muted', `· ${page.data.activeSessions} signed in now · ${page.data.lockedAddresses} address${page.data.lockedAddresses === 1 ? '' : 'es'} locked out`),
      h('button.btn.sm.danger', { type: 'button', onclick: async (e) => {
        if (!await confirmDialog('Sign everyone out?', 'Everyone currently inside will need the passcode again. Lock-outs are cleared too.', 'Sign out')) return;
        await busy(e.currentTarget, async () => { await page.call('signout'); page.draw(); }, 'Everyone signed out');
      } }, 'Sign everyone out')));
}

// ---------- people (Discord accounts) ----------
export function peopleCard(page) {
  const id = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'Discord or Forge ID, e.g. 123456789012345678', maxlength: 20, 'aria-label': 'Forge ID' });
  const label = h('input', { type: 'text', placeholder: 'Who is this? (optional)', maxlength: 40, 'aria-label': 'Label' });
  const addBtn = h('button.btn.primary', { type: 'button', onclick: () => busy(addBtn, async () => {
    await page.call('member', { id: id.value, label: label.value });
    toast('Added');
    page.draw();
  }) }, icon('plus'), 'Give access');
  const rows = page.data.members.map(m => h('tr',
    h('td', h('strong', m.label || m.name || 'Unknown'), m.name && m.label && m.name !== m.label ? h('div.small.muted', `Discord name: ${m.name}`) : null, h('div.small.muted.fs-path', m.id)),
    h('td', h('span.mob-label.small.muted', 'Role'), selectInput([{ value: 'member', label: 'Member' }, { value: 'manager', label: 'Manager' }], m.trusted ? 'manager' : 'member', {
      'aria-label': `Role of ${m.label || m.id}`,
      onchange: async (e) => {
        const on = e.target.value === 'manager';
        try { await page.call('member', { id: m.id, trusted: on }); toast(on ? 'Now a manager: they get their own folders and can share them' : 'Now a member'); page.draw(); page.loadUsage(); } catch (err) { toast(err.message, 'error'); page.draw(); }
      }
    })),
    h('td', m.trusted ? h('div.stack', { style: { gap: '6px' } },
      page.usage?.people?.[m.id] ? spaceBar(page.usage.people[m.id].usedBytes, page.usage.people[m.id].quotaMB) : h('div.small.muted', page.usage ? 'Nothing stored yet' : 'Measuring…'),
      h('label.row.nowrap.small', h('span.muted', 'Limit (MB)'), h('input.fs-quota', { type: 'number', min: 1, max: 102400, step: 1, value: m.quotaMB || '', placeholder: `${page.data.homeQuotaMB} (default)`, title: 'Space limit in MB for this person. Empty = the default.', 'aria-label': `Space limit in MB for ${m.label || m.id}`, onchange: async (e) => {
        try { await page.call('member', { id: m.id, quotaMB: e.target.value === '' ? null : e.target.value }); toast('Space limit saved'); page.draw(); page.loadUsage(); } catch (err) { toast(err.message, 'error'); page.draw(); }
      } }))) : h('span.small.muted', 'No own space')),
    h('td.small.muted', m.seen ? `Last in ${new Date(m.seen).toLocaleDateString()}` : 'Has not signed in yet'),
    h('td', h('button.btn.sm.danger', { type: 'button', 'aria-label': `Remove ${m.label || m.id}`, onclick: async () => {
      if (!await confirmDialog('Remove access?', `${m.label || m.name || m.id} will no longer get into Forge Sync with their Discord account.`, 'Remove')) return;
      try { await page.call('unmember', { id: m.id }); toast('Removed'); page.draw(); } catch (err) { toast(err.message, 'error'); }
    } }, icon('trash')))));
  return h('div.card',
    h('h2', 'People'),
    h('p.muted', 'These people sign in with Discord and get straight in, no passcode. You (the owner) always can.'),
    h('ul.role-list.small',
      h('li', h('strong', 'Member: '), 'opens the spaces you allow (Uploads and your shared folders, see their "Who can open it" settings) and any folder a manager shares with them.'),
      h('li', h('strong', 'Manager: '), 'everything a member can, plus their own space ("My folders") up to their storage limit. They create and manage folders there, share any folder with the people they pick, and can give each folder its own link with its own passcode. Nobody else gets into their folders unless they share them.')),
    h('p.small.muted', 'To get a person ID: in Discord turn on Developer Mode (Settings, Advanced), then right-click them and choose Copy User ID.'),
    page.usage?.me ? h('div.row.small', h('strong', 'Your own space: '), spaceBar(page.usage.me.usedBytes, page.usage.me.quotaMB)) : null,
    rows.length ? h('div.table-wrap.stack', h('table', h('thead', h('tr', h('th', 'Person'), h('th', 'Role'), h('th', 'Storage'), h('th', ''), h('th', ''))), h('tbody', rows))) : h('p.muted', 'Nobody added yet.'),
    h('div.grid.grid-2', { style: { marginTop: '14px' } }, field('Discord or Forge ID', id), field('Name', label)),
    h('div.row.end', addBtn));
}

// ---------- Forge Sync access tokens (everyone's) ----------
export function tokensCard(page) {
  const list = page.data.tokens || [];
  return h('div.card',
    h('h2', `Forge Sync access tokens (${list.length})`),
    h('p.muted', 'People make these on the website to connect the Forge Sync app. A token gets the same access as its person. Revoke one and that app is signed out at once.'),
    list.length ? h('div.table-wrap.stack', h('table',
      h('thead', h('tr', h('th', 'Person'), h('th', 'Token'), h('th', 'Last used'), h('th', ''))),
      h('tbody', list.map(t => h('tr',
        h('td', h('strong', t.userName || t.userId), h('div.small.muted.fs-path', t.userId)),
        h('td', t.label, h('div.small.muted', `Made ${new Date(t.created).toLocaleDateString()}`)),
        h('td.small.muted', t.lastUsed ? `${new Date(t.lastUsed).toLocaleString()}${t.lastIp ? ` · ${t.lastIp}` : ''}` : 'Never'),
        h('td', h('button.btn.sm.danger', { type: 'button', onclick: async () => {
          if (!await confirmDialog('Revoke this token?', `"${t.label}" of ${t.userName || t.userId} stops working right away.`, 'Revoke')) return;
          try { await page.call('tokenrevoke', { id: t.id }); toast('Revoked'); page.draw(); } catch (err) { toast(err.message, 'error'); }
        } }, 'Revoke'))))))) : h('p.muted', 'Nobody has made one yet.'));
}

// ---------- activity ----------
export function logCard(page) {
  const rows = (page.data.log || []).map(l => h('tr', h('td.small.muted', new Date(l.t).toLocaleString()), h('td.small', l.who), h('td.small', h('strong', l.what), l.detail ? ` · ${l.detail}` : '')));
  return h('div.card',
    h('div.card-head', h('h2', 'Recent activity'), h('button.btn.sm', { type: 'button', onclick: (e) => busy(e.currentTarget, async () => { page.data = { ...page.data, log: (await filesAdmin('get')).log }; page.draw(); }) }, 'Refresh')),
    rows.length ? h('div.table-wrap.fs-log.stack', h('table', h('tbody', rows))) : h('p.muted', 'Nothing yet. Unlocks, wrong passcodes, uploads, downloads and changes show up here.'));
}
