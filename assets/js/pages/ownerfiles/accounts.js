// Finding an account, requests for more space, and everyone's own folder.
import { filesAdmin } from '../../api.js';
import { busy, confirmDialog, h, icon, switchInput, toast } from '../../ui.js';
import { gb, spaceBar, whoIs } from './shared.js';

// ---------- look up an account: by Forge ID, name, Discord username or Google email ----------
async function lookup(page, q) {
  page.lookQ = q;
  try { page.lookR = (await filesAdmin('lookup', { q })).results; if (page.lookR.length === 1) page.lookOpen = page.lookR[0].forgeId; }
  catch (e) { toast(e.message, 'error'); page.lookR = null; }
  page.draw();
}

export function lookupCard(page) {
  const input = h('input', { type: 'search', value: page.lookQ, placeholder: 'Discord or Forge ID, name, Discord username or Google email', style: { flex: '1 1 320px' }, 'aria-label': 'Find an account' });
  const go = h('button.btn.primary.sm', { type: 'submit' }, 'Look up');
  const form = h('form.row', { style: { gap: '8px', flexWrap: 'wrap' }, onsubmit: (e) => { e.preventDefault(); busy(go, () => lookup(page, input.value.trim())); } }, input, go);
  const when = (ms) => ms ? new Date(ms).toLocaleDateString() : '';
  const one = (a) => {
    const isOpen = page.lookOpen === a.forgeId;
    const head = h('div.row', { style: { gap: '10px', alignItems: 'center', flexWrap: 'wrap', cursor: 'pointer' }, onclick: () => { page.lookOpen = isOpen ? '' : a.forgeId; page.draw(); } },
      h('div', { style: { flex: '1 1 240px', minWidth: 0 } }, h('strong', a.name || 'Unnamed account'),
        h('div.small.muted', [a.signIn.discord && a.signIn.discord.username ? 'Discord @' + a.signIn.discord.username : null, a.email || (a.signIn.google && a.signIn.google.email) || null].filter(Boolean).join(' · ') || 'No sign-in details yet')),
      h('code.small', a.forgeId),
      a.staff ? h('span.badge', a.staff) : null,
      h('span.badge' + (a.status === 'suspended' ? '.danger' : '.ok'), a.status === 'suspended' ? 'Suspended' : 'Active'),
      h('button.btn.sm', { type: 'button' }, isOpen ? 'Close' : 'Manage'));
    if (!isOpen) return h('div.choice-box', { style: { marginTop: '8px' } }, head);
    const gb = h('input', { type: 'number', min: 1, max: 100000, value: a.personal.quotaMB ? Math.round(a.personal.quotaMB / 102.4) / 10 : '', style: { width: '90px' }, 'aria-label': 'Own space in GB' });
    const saveGb = h('button.btn.sm', { type: 'button' }, 'Set');
    saveGb.onclick = () => busy(saveGb, async () => { await page.call('person', { id: a.forgeId, quotaMB: gb.value === '' ? null : Math.round(Number(gb.value) * 1024) }); await lookup(page, page.lookQ); }, 'Saved');
    const reason = h('input', { type: 'text', maxlength: 200, placeholder: 'Reason (they see it on their Account page)', style: { flex: '1 1 260px' }, 'aria-label': 'Reason' });
    const block = h('button.btn.sm.danger', { type: 'button' }, 'Suspend');
    block.onclick = async () => {
      if (!await confirmDialog(`Suspend ${a.name || a.forgeId}?`, 'They can no longer use Forge Sync, the Forge server or shared files. Their files and teams are kept. You can lift it any time.', 'Suspend')) return;
      busy(block, async () => { await page.call('person', { id: a.forgeId, blocked: true, reason: reason.value }); await lookup(page, page.lookQ); }, 'Suspended');
    };
    const unblock = h('button.btn.sm', { type: 'button' }, 'Lift suspension');
    unblock.onclick = () => busy(unblock, async () => { await page.call('person', { id: a.forgeId, blocked: false }); await lookup(page, page.lookQ); }, 'Suspension lifted');
    const row = (label, ...x) => h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap', margin: '6px 0' } }, h('span', { style: { minWidth: '150px' } }, label), ...x);
    return h('div.choice-box', { style: { marginTop: '8px', borderColor: 'var(--accent)' } }, head,
      h('div.small.muted', { style: { margin: '8px 0' } }, [a.created ? 'Member since ' + when(a.created) : null, a.lastSeen ? 'last seen ' + when(a.lastSeen) : null,
        a.signIn.discord ? 'signs in with Discord' : null, a.signIn.google ? 'signs in with Google' : null].filter(Boolean).join(' · ')),
      a.status === 'suspended' ? h('div.notice.danger', 'Suspended' + (a.blockedAt ? ' since ' + when(a.blockedAt) : '') + (a.blockReason ? ': ' + a.blockReason : '')) : null,
      h('div.lbl-sm', { style: { marginTop: '8px' } }, 'Their own space (folders and Forge Sync backups)'), spaceBar(a.personal.usedBytes, a.personal.quotaMB),
      a.staff ? null : row('Own space (GB)', gb, saveGb, h('span.small.muted', 'Empty = the default for everyone')),
      a.staff ? h('p.small.muted', 'Forge staff can not be suspended here.') : a.status === 'suspended' ? row('Suspension', unblock) : row('Suspend', reason, block),
      h('div.lbl-sm', { style: { marginTop: '10px' } }, `Teams (${a.teams.length})`),
      a.teams.length ? h('div.table-wrap', h('table', h('tbody', a.teams.map((t) => h('tr',
        h('td', h('strong', t.name), h('div.small.muted', t.owner ? 'Their team' : `On ${t.ownerName || 'someone'}'s team · ${t.role}${t.pending ? ' (invite waiting)' : ''}`)),
        h('td.small', t.plan),
        h('td.small.muted', t.owner ? `${(t.storageUsed / 1073741824).toFixed(1)} of ${t.storageGB || '∞'} GB · ${t.seatsUsed} of ${t.seats ?? '∞'} seats` : ''),
        h('td', t.owner ? h('button.btn.sm', { type: 'button', onclick: () => page.findPlan && page.findPlan(t.name) }, 'Plan and storage') : null)))))) : h('p.small.muted', 'Not on any team.'));
  };
  return h('div.card',
    h('h2', 'Look up an account'),
    h('p.muted', 'Every person has a Forge ID: their Discord ID, or an ID made for them when they signed up with Google. They can find it on their Account page. Look someone up to see their plan, storage and teams, give them more space, or suspend them.'),
    form,
    page.lookR === null ? null : page.lookR.length ? h('div', page.lookR.map(one)) : h('p.muted', { style: { marginTop: '10px' } }, 'No account matches that.'));
}

// ---------- requests for more space ----------
export function requestsCard(page) {
  const list = page.data.storageRequests || [];
  const pending = list.filter(r => r.status === 'pending');
  const done = list.filter(r => r.status !== 'pending').slice(0, 30);
  const decide = (r, approve, give, note, btn) => busy(btn, async () => {
    await page.call('reqdecide', { id: r.id, approve, quotaMB: give ? Math.round(Number(give) * 1024) : undefined, note });
    page.draw(); page.loadUsage();
  }, approve ? 'Approved: their new limit is active' : 'Request denied');
  const pendingRow = (r) => {
    const give = h('input.fs-quota', { type: 'number', min: 1, max: 100, step: 1, value: Math.round(r.requestedMB / 1024), 'aria-label': `GB to give ${r.name || r.userId}` });
    const note = h('input', { type: 'text', maxlength: 500, placeholder: 'Note to them (optional)', 'aria-label': 'Note' });
    const yes = h('button.btn.sm.primary', { type: 'button', onclick: () => decide(r, true, give.value, note.value, yes) }, 'Approve');
    const no = h('button.btn.sm.danger', { type: 'button', onclick: () => decide(r, false, null, note.value, no) }, 'Deny');
    return h('tr',
      h('td', whoIs(r), h('div.small.muted', new Date(r.created).toLocaleString())),
      h('td.small', `Has ${gb(r.currentMB)}, asks for ${gb(r.requestedMB)}`, page.usage?.people?.[r.userId] ? spaceBar(page.usage.people[r.userId].usedBytes, page.usage.people[r.userId].quotaMB) : null),
      h('td.small', r.reason),
      h('td', h('div.stack', { style: { gap: '6px' } }, h('label.row.nowrap.small', h('span.muted', 'Give (GB)'), give), note, h('div.row', yes, no))));
  };
  const doneRow = (r) => h('tr',
    h('td', whoIs(r)),
    h('td.small', h('span.badge' + (r.status === 'approved' ? '.ok' : ''), r.status === 'approved' ? 'Approved' : r.status === 'denied' ? 'Denied' : 'Cancelled by them'),
      ` asked ${gb(r.requestedMB)}`, r.grantedMB ? `, gave ${gb(r.grantedMB)}` : '', r.decided ? h('div.muted', new Date(r.decided).toLocaleDateString()) : null),
    h('td.small', r.reason, r.note ? h('div.muted', `Your note: ${r.note}`) : null),
    h('td', h('div.row',
      r.status !== 'cancelled' ? h('button.btn.sm', { type: 'button', onclick: async (e) => {
        const v = prompt(r.status === 'approved' ? 'Change their limit to how many GB? (0 = deny instead)' : 'Approve after all with how many GB?', String(Math.round((r.grantedMB || r.requestedMB) / 1024)));
        if (v === null) return;
        const n = Number(v);
        if (!Number.isFinite(n) || n < 0) { toast('Enter a number of GB', 'error'); return; }
        await decide(r, n > 0, n > 0 ? n : null, r.note, e.currentTarget);
      } }, 'Change') : null,
      h('button.btn.sm.ghost', { type: 'button', 'aria-label': 'Delete this request', onclick: async (e) => {
        await busy(e.currentTarget, async () => { await page.call('reqdelete', { id: r.id }); page.draw(); }, 'Deleted');
      } }, icon('trash')))));
  return h('div.card',
    h('div.card-head', h('h2', 'Requests for more space'), pending.length ? h('span.badge.warn', `${pending.length} waiting`) : h('span.badge', 'None waiting')),
    h('p.muted', 'People ask from their own folder ("Ask for more space"). You see their name, username and Forge ID. Approving sets their new limit right away; you can change it again here or in the card below.'),
    pending.length ? h('div.table-wrap.stack', h('table', h('thead', h('tr', h('th', 'Person'), h('th', 'Space'), h('th', 'Why'), h('th', 'Decide'))), h('tbody', pending.map(pendingRow)))) : h('p.muted', 'No requests waiting.'),
    done.length ? h('details', { style: { marginTop: '12px' } }, h('summary', `Answered requests (${done.length})`),
      h('div.table-wrap.stack', h('table', h('thead', h('tr', h('th', 'Person'), h('th', 'Result'), h('th', 'Why'), h('th', ''))), h('tbody', done.map(doneRow))))) : null);
}

// ---------- everyone's own folder (public file sharing) ----------
export function publicCard(page) {
  const def = h('input', { type: 'number', min: 1, max: 100, step: 1, value: Math.round(page.data.publicQuotaMB / 1024), 'aria-label': 'Default space per person in GB' });
  const saveDef = h('button.btn.sm.primary', { type: 'button', onclick: () => busy(saveDef, async () => { await page.call('save', { publicQuotaMB: Math.round(Number(def.value) * 1024) }); page.draw(); page.loadUsage(); }, 'Default saved') }, 'Save');
  const addId = h('input', { type: 'text', inputmode: 'numeric', maxlength: 20, placeholder: 'Discord or Forge ID', 'aria-label': 'Discord or Forge ID' });
  const addGb = h('input.fs-quota', { type: 'number', min: 1, max: 100, step: 1, placeholder: 'GB', 'aria-label': 'Limit in GB' });
  const addBtn = h('button.btn.sm', { type: 'button', onclick: () => busy(addBtn, async () => {
    await page.call('person', { id: addId.value.trim(), quotaMB: addGb.value === '' ? null : Math.round(Number(addGb.value) * 1024) }); page.draw(); page.loadUsage();
  }, 'Saved') }, 'Set limit');
  const blockId = h('input', { type: 'text', inputmode: 'numeric', maxlength: 20, placeholder: 'Discord or Forge ID', 'aria-label': 'Discord or Forge ID to block' });
  const blockBtn = h('button.btn.sm.danger', { type: 'button', onclick: async () => {
    if (!await confirmDialog('Blacklist this account?', 'They can not use Forge Sync at all (their own folder, member access and folders shared with them). Their files stay on the PC. Unblock any time.', 'Blacklist')) return;
    await busy(blockBtn, async () => { await page.call('person', { id: blockId.value.trim(), blocked: true }); page.draw(); }, 'Blacklisted');
  } }, 'Blacklist');
  const people = (page.data.people || []).slice().sort((a, b) => (b.seen || 0) - (a.seen || 0));
  const rows = people.map(p => h('tr',
    h('td', whoIs(p), p.blocked ? h('span.badge.warn', 'Blocked') : null, p.member ? h('span.badge', 'On your member list') : null, !p.created && !p.blocked ? h('div.small.muted', 'Has not created storage yet') : null),
    h('td', page.usage?.people?.[p.id] ? spaceBar(page.usage.people[p.id].usedBytes, page.usage.people[p.id].quotaMB) : h('div.small.muted', page.usage ? 'Nothing stored yet' : 'Measuring…')),
    h('td', h('label.row.nowrap.small', h('span.muted', 'Limit (GB)'), h('input.fs-quota', { type: 'number', min: 1, max: 100, step: 1, value: p.quotaMB ? Math.round(p.quotaMB / 102.4) / 10 : '', placeholder: `${Math.round(page.data.publicQuotaMB / 1024)} (default)`, 'aria-label': `Space limit in GB for ${p.name || p.id}`, onchange: async (e) => {
      try { await page.call('person', { id: p.id, quotaMB: e.target.value === '' ? null : Math.round(Number(e.target.value) * 1024) }); toast('Space limit saved'); page.draw(); page.loadUsage(); } catch (err) { toast(err.message, 'error'); page.draw(); }
    } }))),
    h('td.small.muted', p.seen ? `Last in ${new Date(p.seen).toLocaleDateString()}` : 'Not signed in yet'),
    h('td', h('div.row.nowrap',
      h('button.btn.sm' + (p.blocked ? '' : '.danger'), { type: 'button', onclick: async (e) => {
        if (!p.blocked && !await confirmDialog('Block this person?', `${p.name || p.id} can no longer use Forge Sync at all. Their files stay on the PC; unblock to give access back.`, 'Block')) return;
        await busy(e.currentTarget, async () => { await page.call('person', { id: p.id, blocked: !p.blocked }); page.draw(); }, p.blocked ? 'Unblocked' : 'Blocked');
      } }, p.blocked ? 'Unblock' : 'Block'),
      h('button.btn.sm.ghost', { type: 'button', 'aria-label': `Forget ${p.name || p.id}`, title: 'Take them off this list (their files and folder stay; they come back on their next visit)', onclick: async (e) => {
        if (!await confirmDialog('Take them off the list?', 'Their files stay. If they sign in again they get their folder back with the default limit. To keep someone out, use Block instead.', 'Remove')) return;
        await busy(e.currentTarget, async () => { await page.call('personremove', { id: p.id }); page.draw(); }, 'Removed');
      } }, icon('trash'))))));
  const syncCard = h('div.card',
    h('div.card-head', h('h2', 'Forge Sync for everyone'), h('span.badge' + (page.data.syncOpen ? '.ok' : ''), page.data.syncOpen ? 'Open to everyone' : 'Managers only')),
    h('p.muted', 'On: everyone who signs in (website or the Forge Sync app) gets their own folder right away, can make Forge server team projects, and can share their folders and files like Google Drive. Their plan\'s storage limits still apply. Off (locked): only you and managers can make Forge server projects or share; everything already shared keeps working.'),
    switchInput(page.data.syncOpen, async (on) => {
      if (!on && !await confirmDialog('Lock Forge Sync to managers?', 'People who are not managers can no longer make new Forge server projects or share folders. Nothing is deleted and existing projects keep syncing.', 'Lock it')) { page.draw(); return; }
      try { await page.call('save', { syncOpen: on }); toast(on ? 'Forge Sync is open to everyone' : 'Forge Sync is locked to managers'); page.draw(); } catch (err) { toast(err.message, 'error'); page.draw(); }
    }, 'Everyone who signs in can use Forge Sync'),
    h('div', { style: { borderTop: '1px solid var(--line)', marginTop: '14px', paddingTop: '14px' } },
      h('p.muted', { style: { marginTop: 0 } }, 'Needs Google: people must link a Google account (Account page) before they get their own storage, teams or the Forge Sync app. Discord-only accounts can still open share links, passcode links and folders shared with them. You, Forge staff and people on your People list are exempt.'),
      switchInput(page.data.syncNeedsGoogle !== false, async (on) => {
        try { await page.call('save', { syncNeedsGoogle: on }); toast(on ? 'Forge Sync now needs a Google account' : 'Discord-only accounts can use Forge Sync again'); page.draw(); } catch (err) { toast(err.message, 'error'); page.draw(); }
      }, 'Forge Sync needs a Google account')));
  return h('div', syncCard, h('div.card',
    h('div.card-head', h('h2', 'Everyone\'s own folder'), h('span.badge' + (page.data.publicHomes ? '.ok' : ''), page.data.publicHomes ? 'Open to everyone' : 'Off')),
    h('p.muted', 'Anyone who signs in can press "Create my storage" to get a private folder ("My folders") that only they (and you) can open. They can not see Uploads, your shared drives or anyone else\'s files unless someone shares a folder with them.'),
    switchInput(page.data.publicHomes, async (on) => { try { await page.call('save', { publicHomes: on }); toast(on ? 'Everyone gets their own folder' : 'Only people on your list get in now'); page.draw(); } catch (err) { toast(err.message, 'error'); page.draw(); } }, 'Give everyone who signs in their own folder'),
    h('div.row', { style: { marginTop: '12px' } }, h('span.small.muted', 'Default space per person (GB)'), def, saveDef),
    h('h3', { style: { marginTop: '16px' } }, `People (${people.length})`),
    rows.length ? h('div.table-wrap.stack', h('table', h('thead', h('tr', h('th', 'Person'), h('th', 'Used'), h('th', 'Limit'), h('th', ''), h('th', ''))), h('tbody', rows))) : h('p.muted', 'Nobody has used it yet.'),
    h('div.row', { style: { marginTop: '12px' } }, h('span.small.muted', 'Set someone\'s limit ahead of time:'), addId, addGb, addBtn),
    h('div.row', { style: { marginTop: '8px' } }, h('span.small.muted', 'Blacklist someone (members too):'), blockId, blockBtn)));
}
