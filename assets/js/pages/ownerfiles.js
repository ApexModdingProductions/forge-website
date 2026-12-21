// Owner panel → File sharing: passcode, on/off, limits, shared folders and drives, activity log.
// Everything here is checked on the server (Discord login + the Forge bot confirming you are an owner).
import { filesAdmin } from '../api.js';
import { h, clear, icon, busy, toast, confirmDialog, field, switchInput, selectInput, errorBox, loading } from '../ui.js';

const MODES = [
  { value: 'read', label: 'Read only (browse and download)' },
  { value: 'write', label: 'Upload allowed (also new folders)' },
  { value: 'full', label: 'Full access (also rename and delete)' }
];
const MODE_NAME = { read: 'Read only', write: 'Upload allowed', full: 'Full access' };
// Who can open a space (Uploads, or a folder or drive you share).
const WHO = [
  { value: 'everyone', label: 'Everyone on your list' },
  { value: 'managers', label: 'Managers only' },
  { value: 'people', label: 'Only people I pick' }
];
const mb = (bytes) => bytes / 1048576;
const size = (megs) => (megs >= 1024 ? `${(megs / 1024).toFixed(megs >= 10240 ? 0 : 1)} GB` : `${Math.round(megs)} MB`);

const gb = (megs) => `${Math.round(megs / 102.4) / 10} GB`;
const whoIs = (x) => h('div',
  h('strong', x.name || x.username || 'Unknown'),
  x.username && x.username !== x.name ? h('span.small.muted', ` @${x.username}`) : null,
  h('div.small.muted.fs-path', `ID ${x.userId || x.id}`));

/** Used of limit, as a bar. */
function spaceBar(usedBytes, quotaMB) {
  const used = mb(usedBytes || 0);
  const pct = quotaMB ? Math.min(100, Math.round((used / quotaMB) * 100)) : 0;
  const bar = h('div.progress', h('div.progress-fill'));
  bar.firstChild.style.width = `${pct}%`;
  if (pct >= 90) bar.classList.add('full');
  return h('div.space', h('div.small', quotaMB ? `${size(used)} of ${size(quotaMB)}` : `${size(used)} used, no limit`), quotaMB ? bar : null);
}

/** Tick the people (from your list) who may open something. */
function peoplePicker(members, selected, onChange) {
  const chosen = new Set(selected || []);
  if (!members.length) return h('p.small.muted', 'Add people to your list first (People card above).');
  return h('div.people-pick', members.map(m => h('label.opt-row',
    h('input', { type: 'checkbox', checked: chosen.has(m.id), onchange: (e) => { if (e.target.checked) chosen.add(m.id); else chosen.delete(m.id); onChange([...chosen]); } }),
    h('span', m.label || m.name || m.id, m.trusted ? h('span.badge.accent', { style: { marginLeft: '6px' } }, 'Manager') : null))));
}

export async function render(body) {
  let lookQ = '', lookR = null, lookOpen = ''; // account lookup: kept across redraws (declared first: draw() runs early)
  clear(body, loading('Loading Forge Sync…'));
  let banner = null; // a freshly generated passcode stays on screen until you leave or change it again
  let d;
  let usage = null; // space used, loaded after the page shows (big folders take a moment to measure)
  try { d = await filesAdmin('get'); } catch (err) { clear(body, errorBox(err)); return; }
  draw();
  const loadUsage = () => filesAdmin('usage').then(u => { usage = u; draw(); }).catch(() => {});
  loadUsage();

  // ---------- look up an account: by Forge ID, name, Discord username or Google email ----------
  async function lookup(q) {
    lookQ = q;
    try { lookR = (await filesAdmin('lookup', { q })).results; if (lookR.length === 1) lookOpen = lookR[0].forgeId; }
    catch (e) { toast(e.message, 'error'); lookR = null; }
    draw();
  }
  function lookupCard() {
    const input = h('input', { type: 'search', value: lookQ, placeholder: 'Discord or Forge ID, name, Discord username or Google email', style: { flex: '1 1 320px' }, 'aria-label': 'Find an account' });
    const go = h('button.btn.primary.sm', { type: 'submit' }, 'Look up');
    const form = h('form.row', { style: { gap: '8px', flexWrap: 'wrap' }, onsubmit: (e) => { e.preventDefault(); busy(go, () => lookup(input.value.trim())); } }, input, go);
    const when = (ms) => ms ? new Date(ms).toLocaleDateString() : '';
    const one = (a) => {
      const isOpen = lookOpen === a.forgeId;
      const head = h('div.row', { style: { gap: '10px', alignItems: 'center', flexWrap: 'wrap', cursor: 'pointer' }, onclick: () => { lookOpen = isOpen ? '' : a.forgeId; draw(); } },
        h('div', { style: { flex: '1 1 240px', minWidth: 0 } }, h('strong', a.name || 'Unnamed account'),
          h('div.small.muted', [a.signIn.discord && a.signIn.discord.username ? 'Discord @' + a.signIn.discord.username : null, a.email || (a.signIn.google && a.signIn.google.email) || null].filter(Boolean).join(' · ') || 'No sign-in details yet')),
        h('code.small', a.forgeId),
        a.staff ? h('span.badge', a.staff) : null,
        h('span.badge' + (a.status === 'suspended' ? '.danger' : '.ok'), a.status === 'suspended' ? 'Suspended' : 'Active'),
        h('button.btn.sm', { type: 'button' }, isOpen ? 'Close' : 'Manage'));
      if (!isOpen) return h('div.choice-box', { style: { marginTop: '8px' } }, head);
      const gb = h('input', { type: 'number', min: 1, max: 100000, value: a.personal.quotaMB ? Math.round(a.personal.quotaMB / 102.4) / 10 : '', style: { width: '90px' }, 'aria-label': 'Own space in GB' });
      const saveGb = h('button.btn.sm', { type: 'button' }, 'Set');
      saveGb.onclick = () => busy(saveGb, async () => { await call('person', { id: a.forgeId, quotaMB: gb.value === '' ? null : Math.round(Number(gb.value) * 1024) }); await lookup(lookQ); }, 'Saved');
      const reason = h('input', { type: 'text', maxlength: 200, placeholder: 'Reason (they see it on their Account page)', style: { flex: '1 1 260px' }, 'aria-label': 'Reason' });
      const block = h('button.btn.sm.danger', { type: 'button' }, 'Suspend');
      block.onclick = async () => {
        if (!await confirmDialog(`Suspend ${a.name || a.forgeId}?`, 'They can no longer use Forge Sync, the Forge server or shared files. Their files and teams are kept. You can lift it any time.', 'Suspend')) return;
        busy(block, async () => { await call('person', { id: a.forgeId, blocked: true, reason: reason.value }); await lookup(lookQ); }, 'Suspended');
      };
      const unblock = h('button.btn.sm', { type: 'button' }, 'Lift suspension');
      unblock.onclick = () => busy(unblock, async () => { await call('person', { id: a.forgeId, blocked: false }); await lookup(lookQ); }, 'Suspension lifted');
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
          h('td', t.owner ? h('button.btn.sm', { type: 'button', onclick: () => window.__forgePlanFind && window.__forgePlanFind(t.name) }, 'Plan and storage') : null)))))) : h('p.small.muted', 'Not on any team.'));
    };
    return h('div.card',
      h('h2', 'Look up an account'),
      h('p.muted', 'Every person has a Forge ID: their Discord ID, or an ID made for them when they signed up with Google. They can find it on their Account page. Look someone up to see their plan, storage and teams, give them more space, or suspend them.'),
      form,
      lookR === null ? null : lookR.length ? h('div', lookR.map(one)) : h('p.muted', { style: { marginTop: '10px' } }, 'No account matches that.'));
  }

  async function call(action, payload = {}) {
    const next = await filesAdmin(action, payload);
    const generated = next.generated;
    const log = (await filesAdmin('get')).log;
    d = { ...next, log };
    return generated;
  }

  function draw(extra) {
    if (extra !== undefined) banner = extra;
    clear(body,
      banner,
      lookupCard(),
      requestsCard(),
      publicCard(),
      accessCard(),
      peopleCard(),
      folderSharesCard(),
      dropboxCard(),
      drivesCard(),
      storageCard(),
      promoCard(),
      plansAdminCard(),
      sharesCard(),
      limitsCard(),
      tokensCard(),
      logCard());
  }

  // ---------- requests for more space ----------
  function requestsCard() {
    const list = d.storageRequests || [];
    const pending = list.filter(r => r.status === 'pending');
    const done = list.filter(r => r.status !== 'pending').slice(0, 30);
    const decide = (r, approve, give, note, btn) => busy(btn, async () => {
      await call('reqdecide', { id: r.id, approve, quotaMB: give ? Math.round(Number(give) * 1024) : undefined, note });
      draw(); loadUsage();
    }, approve ? 'Approved: their new limit is active' : 'Request denied');
    const pendingRow = (r) => {
      const give = h('input.fs-quota', { type: 'number', min: 1, max: 100, step: 1, value: Math.round(r.requestedMB / 1024), 'aria-label': `GB to give ${r.name || r.userId}` });
      const note = h('input', { type: 'text', maxlength: 500, placeholder: 'Note to them (optional)', 'aria-label': 'Note' });
      const yes = h('button.btn.sm.primary', { type: 'button', onclick: () => decide(r, true, give.value, note.value, yes) }, 'Approve');
      const no = h('button.btn.sm.danger', { type: 'button', onclick: () => decide(r, false, null, note.value, no) }, 'Deny');
      return h('tr',
        h('td', whoIs(r), h('div.small.muted', new Date(r.created).toLocaleString())),
        h('td.small', `Has ${gb(r.currentMB)}, asks for ${gb(r.requestedMB)}`, usage?.people?.[r.userId] ? spaceBar(usage.people[r.userId].usedBytes, usage.people[r.userId].quotaMB) : null),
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
          await busy(e.currentTarget, async () => { await call('reqdelete', { id: r.id }); draw(); }, 'Deleted');
        } }, icon('trash')))));
    return h('div.card',
      h('div.card-head', h('h2', 'Requests for more space'), pending.length ? h('span.badge.warn', `${pending.length} waiting`) : h('span.badge', 'None waiting')),
      h('p.muted', 'People ask from their own folder ("Ask for more space"). You see their name, username and Forge ID. Approving sets their new limit right away; you can change it again here or in the card below.'),
      pending.length ? h('div.table-wrap.stack', h('table', h('thead', h('tr', h('th', 'Person'), h('th', 'Space'), h('th', 'Why'), h('th', 'Decide'))), h('tbody', pending.map(pendingRow)))) : h('p.muted', 'No requests waiting.'),
      done.length ? h('details', { style: { marginTop: '12px' } }, h('summary', `Answered requests (${done.length})`),
        h('div.table-wrap.stack', h('table', h('thead', h('tr', h('th', 'Person'), h('th', 'Result'), h('th', 'Why'), h('th', ''))), h('tbody', done.map(doneRow))))) : null);
  }

  // ---------- everyone's own folder (public file sharing) ----------
  function publicCard() {
    const def = h('input', { type: 'number', min: 1, max: 100, step: 1, value: Math.round(d.publicQuotaMB / 1024), 'aria-label': 'Default space per person in GB' });
    const saveDef = h('button.btn.sm.primary', { type: 'button', onclick: () => busy(saveDef, async () => { await call('save', { publicQuotaMB: Math.round(Number(def.value) * 1024) }); draw(); loadUsage(); }, 'Default saved') }, 'Save');
    const addId = h('input', { type: 'text', inputmode: 'numeric', maxlength: 20, placeholder: 'Discord or Forge ID', 'aria-label': 'Discord or Forge ID' });
    const addGb = h('input.fs-quota', { type: 'number', min: 1, max: 100, step: 1, placeholder: 'GB', 'aria-label': 'Limit in GB' });
    const addBtn = h('button.btn.sm', { type: 'button', onclick: () => busy(addBtn, async () => {
      await call('person', { id: addId.value.trim(), quotaMB: addGb.value === '' ? null : Math.round(Number(addGb.value) * 1024) }); draw(); loadUsage();
    }, 'Saved') }, 'Set limit');
    const blockId = h('input', { type: 'text', inputmode: 'numeric', maxlength: 20, placeholder: 'Discord or Forge ID', 'aria-label': 'Discord or Forge ID to block' });
    const blockBtn = h('button.btn.sm.danger', { type: 'button', onclick: async () => {
      if (!await confirmDialog('Blacklist this account?', 'They can not use Forge Sync at all (their own folder, member access and folders shared with them). Their files stay on the PC. Unblock any time.', 'Blacklist')) return;
      await busy(blockBtn, async () => { await call('person', { id: blockId.value.trim(), blocked: true }); draw(); }, 'Blacklisted');
    } }, 'Blacklist');
    const people = (d.people || []).slice().sort((a, b) => (b.seen || 0) - (a.seen || 0));
    const rows = people.map(p => h('tr',
      h('td', whoIs(p), p.blocked ? h('span.badge.warn', 'Blocked') : null, p.member ? h('span.badge', 'On your member list') : null, !p.created && !p.blocked ? h('div.small.muted', 'Has not created storage yet') : null),
      h('td', usage?.people?.[p.id] ? spaceBar(usage.people[p.id].usedBytes, usage.people[p.id].quotaMB) : h('div.small.muted', usage ? 'Nothing stored yet' : 'Measuring…')),
      h('td', h('label.row.nowrap.small', h('span.muted', 'Limit (GB)'), h('input.fs-quota', { type: 'number', min: 1, max: 100, step: 1, value: p.quotaMB ? Math.round(p.quotaMB / 102.4) / 10 : '', placeholder: `${Math.round(d.publicQuotaMB / 1024)} (default)`, 'aria-label': `Space limit in GB for ${p.name || p.id}`, onchange: async (e) => {
        try { await call('person', { id: p.id, quotaMB: e.target.value === '' ? null : Math.round(Number(e.target.value) * 1024) }); toast('Space limit saved'); draw(); loadUsage(); } catch (err) { toast(err.message, 'error'); draw(); }
      } }))),
      h('td.small.muted', p.seen ? `Last in ${new Date(p.seen).toLocaleDateString()}` : 'Not signed in yet'),
      h('td', h('div.row.nowrap',
        h('button.btn.sm' + (p.blocked ? '' : '.danger'), { type: 'button', onclick: async (e) => {
          if (!p.blocked && !await confirmDialog('Block this person?', `${p.name || p.id} can no longer use Forge Sync at all. Their files stay on the PC; unblock to give access back.`, 'Block')) return;
          await busy(e.currentTarget, async () => { await call('person', { id: p.id, blocked: !p.blocked }); draw(); }, p.blocked ? 'Unblocked' : 'Blocked');
        } }, p.blocked ? 'Unblock' : 'Block'),
        h('button.btn.sm.ghost', { type: 'button', 'aria-label': `Forget ${p.name || p.id}`, title: 'Take them off this list (their files and folder stay; they come back on their next visit)', onclick: async (e) => {
          if (!await confirmDialog('Take them off the list?', 'Their files stay. If they sign in again they get their folder back with the default limit. To keep someone out, use Block instead.', 'Remove')) return;
          await busy(e.currentTarget, async () => { await call('personremove', { id: p.id }); draw(); }, 'Removed');
        } }, icon('trash'))))));
    const syncCard = h('div.card',
      h('div.card-head', h('h2', 'Forge Sync for everyone'), h('span.badge' + (d.syncOpen ? '.ok' : ''), d.syncOpen ? 'Open to everyone' : 'Managers only')),
      h('p.muted', 'On: everyone who signs in (website or the Forge Sync app) gets their own folder right away, can make Forge server team projects, and can share their folders and files like Google Drive. Their plan\'s storage limits still apply. Off (locked): only you and managers can make Forge server projects or share; everything already shared keeps working.'),
      switchInput(d.syncOpen, async (on) => {
        if (!on && !await confirmDialog('Lock Forge Sync to managers?', 'People who are not managers can no longer make new Forge server projects or share folders. Nothing is deleted and existing projects keep syncing.', 'Lock it')) { draw(); return; }
        try { await call('save', { syncOpen: on }); toast(on ? 'Forge Sync is open to everyone' : 'Forge Sync is locked to managers'); draw(); } catch (err) { toast(err.message, 'error'); draw(); }
      }, 'Everyone who signs in can use Forge Sync'),
      h('div', { style: { borderTop: '1px solid var(--line)', marginTop: '14px', paddingTop: '14px' } },
        h('p.muted', { style: { marginTop: 0 } }, 'Needs Google: people must link a Google account (Account page) before they get their own storage, teams or the Forge Sync app. Discord-only accounts can still open share links, passcode links and folders shared with them. You, Forge staff and people on your People list are exempt.'),
        switchInput(d.syncNeedsGoogle !== false, async (on) => {
          try { await call('save', { syncNeedsGoogle: on }); toast(on ? 'Forge Sync now needs a Google account' : 'Discord-only accounts can use Forge Sync again'); draw(); } catch (err) { toast(err.message, 'error'); draw(); }
        }, 'Forge Sync needs a Google account')));
    return h('div', syncCard, h('div.card',
      h('div.card-head', h('h2', 'Everyone\'s own folder'), h('span.badge' + (d.publicHomes ? '.ok' : ''), d.publicHomes ? 'Open to everyone' : 'Off')),
      h('p.muted', 'Anyone who signs in can press "Create my storage" to get a private folder ("My folders") that only they (and you) can open. They can not see Uploads, your shared drives or anyone else\'s files unless someone shares a folder with them.'),
      switchInput(d.publicHomes, async (on) => { try { await call('save', { publicHomes: on }); toast(on ? 'Everyone gets their own folder' : 'Only people on your list get in now'); draw(); } catch (err) { toast(err.message, 'error'); draw(); } }, 'Give everyone who signs in their own folder'),
      h('div.row', { style: { marginTop: '12px' } }, h('span.small.muted', 'Default space per person (GB)'), def, saveDef),
      h('h3', { style: { marginTop: '16px' } }, `People (${people.length})`),
      rows.length ? h('div.table-wrap.stack', h('table', h('thead', h('tr', h('th', 'Person'), h('th', 'Used'), h('th', 'Limit'), h('th', ''), h('th', ''))), h('tbody', rows))) : h('p.muted', 'Nobody has used it yet.'),
      h('div.row', { style: { marginTop: '12px' } }, h('span.small.muted', 'Set someone\'s limit ahead of time:'), addId, addGb, addBtn),
      h('div.row', { style: { marginTop: '8px' } }, h('span.small.muted', 'Blacklist someone (members too):'), blockId, blockBtn)));
  }

  // ---------- access ----------
  function accessCard() {
    const link = `${location.origin}/#/files`;
    const pass = h('input', { type: 'password', autocomplete: 'new-password', placeholder: d.passSet ? 'New temporary passcode (6+ characters)' : 'Temporary passcode (6+ characters, optional)', maxlength: 100, 'aria-label': 'Passcode' });
    const toggle = switchInput(d.enabled, async (on) => {
      try { await call('save', { enabled: on }); toast(on ? 'Forge Sync is open' : 'Forge Sync is closed'); draw(); } catch (err) { toast(err.message, 'error'); draw(); }
    }, d.enabled ? 'Site passcode ON: people who know it can get in' : 'Site passcode OFF (people you added by Forge ID and share links still work)');
    const setBtn = h('button.btn.primary', { type: 'button', onclick: () => busy(setBtn, async () => {
      await call('passcode', { code: pass.value });
      pass.value = '';
      toast('Passcode saved. Everyone was signed out.');
      draw(null);
    }) }, icon('key'), d.passSet ? 'Change passcode' : 'Set passcode');
    const genBtn = h('button.btn', { type: 'button', onclick: () => busy(genBtn, async () => {
      const code = await call('passcode', { generate: true });
      draw(h('div.notice', h('strong', 'New passcode: '), h('code.big-code', code),
        h('p.small.muted', 'This is the only time you will see it. Copy it now and give it to the people you trust. Everyone who was signed in has been signed out.'),
        h('button.btn.sm', { type: 'button', onclick: async (e) => { try { await navigator.clipboard.writeText(code); e.target.textContent = 'Copied'; } catch { toast('Copy failed, select it by hand', 'error'); } } }, 'Copy')));
    }) }, 'Generate a random one');
    const removeBtn = d.passSet ? h('button.btn.danger', { type: 'button', onclick: async (e) => {
      if (!await confirmDialog('Remove the passcode?', 'Anyone who got in with it is signed out and the passcode box disappears. People on your Discord list are not affected.', 'Remove')) return;
      await busy(e.currentTarget, async () => { await call('clearpass'); draw(null); }, 'Passcode removed');
    } }, 'Remove passcode') : null;
    return h('div.card',
      h('div.card-head', h('h2', 'Access'), h('span.badge' + (d.enabled ? '.ok' : ''), d.enabled ? 'Passcode on' : 'Passcode off')),
      h('p.muted', 'Everyone signs in with Discord first. People you add below get in with their account. The passcode is optional, for people you only want to let in for a while. It is stored scrambled, so not even this page can show it again, and changing it signs everyone out.'),
      toggle,
      !d.passSet ? h('div.notice', { style: { marginTop: '12px' } }, 'No passcode set: only the people on your list can get in. Set one if you want to give temporary access.') : null,
      h('div.row', { style: { marginTop: '14px' } }, pass, setBtn, genBtn, removeBtn),
      h('div.row', { style: { marginTop: '14px' } },
        h('span.small.muted', 'Link to share: '), h('code', link),
        h('span.small.muted', `· ${d.activeSessions} signed in now · ${d.lockedAddresses} address${d.lockedAddresses === 1 ? '' : 'es'} locked out`),
        h('button.btn.sm.danger', { type: 'button', onclick: async (e) => {
          if (!await confirmDialog('Sign everyone out?', 'Everyone currently inside will need the passcode again. Lock-outs are cleared too.', 'Sign out')) return;
          await busy(e.currentTarget, async () => { await call('signout'); draw(); }, 'Everyone signed out');
        } }, 'Sign everyone out')));
  }

  // ---------- people (Discord accounts) ----------
  function peopleCard() {
    const id = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'Discord or Forge ID, e.g. 123456789012345678', maxlength: 20, 'aria-label': 'Forge ID' });
    const label = h('input', { type: 'text', placeholder: 'Who is this? (optional)', maxlength: 40, 'aria-label': 'Label' });
    const addBtn = h('button.btn.primary', { type: 'button', onclick: () => busy(addBtn, async () => {
      await call('member', { id: id.value, label: label.value });
      toast('Added');
      draw();
    }) }, icon('plus'), 'Give access');
    const rows = d.members.map(m => h('tr',
      h('td', h('strong', m.label || m.name || 'Unknown'), m.name && m.label && m.name !== m.label ? h('div.small.muted', `Discord name: ${m.name}`) : null, h('div.small.muted.fs-path', m.id)),
      h('td', h('span.mob-label.small.muted', 'Role'), selectInput([{ value: 'member', label: 'Member' }, { value: 'manager', label: 'Manager' }], m.trusted ? 'manager' : 'member', {
        'aria-label': `Role of ${m.label || m.id}`,
        onchange: async (e) => {
          const on = e.target.value === 'manager';
          try { await call('member', { id: m.id, trusted: on }); toast(on ? 'Now a manager: they get their own folders and can share them' : 'Now a member'); draw(); loadUsage(); } catch (err) { toast(err.message, 'error'); draw(); }
        }
      })),
      h('td', m.trusted ? h('div.stack', { style: { gap: '6px' } },
        usage?.people?.[m.id] ? spaceBar(usage.people[m.id].usedBytes, usage.people[m.id].quotaMB) : h('div.small.muted', usage ? 'Nothing stored yet' : 'Measuring…'),
        h('label.row.nowrap.small', h('span.muted', 'Limit (MB)'), h('input.fs-quota', { type: 'number', min: 1, max: 102400, step: 1, value: m.quotaMB || '', placeholder: `${d.homeQuotaMB} (default)`, title: 'Space limit in MB for this person. Empty = the default.', 'aria-label': `Space limit in MB for ${m.label || m.id}`, onchange: async (e) => {
          try { await call('member', { id: m.id, quotaMB: e.target.value === '' ? null : e.target.value }); toast('Space limit saved'); draw(); loadUsage(); } catch (err) { toast(err.message, 'error'); draw(); }
        } }))) : h('span.small.muted', 'No own space')),
      h('td.small.muted', m.seen ? `Last in ${new Date(m.seen).toLocaleDateString()}` : 'Has not signed in yet'),
      h('td', h('button.btn.sm.danger', { type: 'button', 'aria-label': `Remove ${m.label || m.id}`, onclick: async () => {
        if (!await confirmDialog('Remove access?', `${m.label || m.name || m.id} will no longer get into Forge Sync with their Discord account.`, 'Remove')) return;
        try { await call('unmember', { id: m.id }); toast('Removed'); draw(); } catch (err) { toast(err.message, 'error'); }
      } }, icon('trash')))));
    return h('div.card',
      h('h2', 'People'),
      h('p.muted', 'These people sign in with Discord and get straight in, no passcode. You (the owner) always can.'),
      h('ul.role-list.small',
        h('li', h('strong', 'Member: '), 'opens the spaces you allow (Uploads and your shared folders, see their "Who can open it" settings) and any folder a manager shares with them.'),
        h('li', h('strong', 'Manager: '), 'everything a member can, plus their own space ("My folders") up to their storage limit. They create and manage folders there, share any folder with the people they pick, and can give each folder its own link with its own passcode. Nobody else gets into their folders unless they share them.')),
      h('p.small.muted', 'To get a person ID: in Discord turn on Developer Mode (Settings, Advanced), then right-click them and choose Copy User ID.'),
      usage?.me ? h('div.row.small', h('strong', 'Your own space: '), spaceBar(usage.me.usedBytes, usage.me.quotaMB)) : null,
      rows.length ? h('div.table-wrap.stack', h('table', h('thead', h('tr', h('th', 'Person'), h('th', 'Role'), h('th', 'Storage'), h('th', ''), h('th', ''))), h('tbody', rows))) : h('p.muted', 'Nobody added yet.'),
      h('div.grid.grid-2', { style: { marginTop: '14px' } }, field('Discord or Forge ID', id), field('Name', label)),
      h('div.row.end', addBtn));
  }

  // ---------- folders people shared from the drop box ----------
  function folderSharesCard() {
    const nameOf = (id) => { const m = d.members.find(x => x.id === id); return m ? (m.label || m.name || id) : id; };
    const rows = (d.folderShares || []).map(f => h('tr',
      h('td', h('strong', f.path), h('div.small.muted', `${f.base === 'home' ? `In ${f.by || nameOf(f.byId)}'s own folders` : 'In Uploads'} · shared by ${f.by || 'unknown'}`)),
      h('td.small', f.mode === 'write' ? 'Upload allowed' : 'Read only'),
      h('td.small', (f.peopleList || []).length ? (f.peopleList || []).map(p => p.label || nameOf(p.id)).join(', ') : h('span.muted', 'No people'),
        f.link ? h('div.small.muted', f.linkPass ? 'Link with its own passcode' : 'Open link (no passcode)') : null),
      h('td', h('button.btn.sm.danger', { type: 'button', onclick: async () => {
        if (!await confirmDialog('Stop sharing this folder?', `"${f.path}" stops being shared with everyone, and its link stops working. The files stay where they are.`, 'Stop sharing')) return;
        try { await call('fshareoff', { id: f.id }); toast('Stopped'); draw(); } catch (err) { toast(err.message, 'error'); }
      } }, 'Stop'))));
    return h('div.card',
      h('h2', 'Folders managers shared'),
      h('p.muted', 'Managers open a folder (in their own space or in Uploads) and press "Share this folder" to give the people they pick, or anyone with a link and its passcode, access to just that folder. Only those people get in. You see and can stop every one here.'),
      rows.length ? h('div.table-wrap.stack', h('table', h('thead', h('tr', h('th', 'Folder'), h('th', 'Access'), h('th', 'Who'), h('th', ''))), h('tbody', rows))) : h('p.muted', 'Nothing shared yet.'));
  }

  // ---------- limits ----------
  function limitsCard() {
    const num = (v, min, max) => h('input', { type: 'number', value: v, min, max, step: 1 });
    const keep = num(d.versionKeep, 0, 50), keepBig = num(d.versionKeepBig, 0, 50), bigMB = num(d.versionBigMB, 1, 102400), vOn = d.versioning, quota = num(d.homeQuotaMB, 1, 102400), hours = num(d.accessHours, 1, 720), mb = num(d.maxUploadMB, 1, 102400), tries = num(d.maxAttempts, 1, 50), lock = num(d.lockMinutes, 1, 1440);
    const welcome = h('input', { type: 'text', value: d.welcome, maxlength: 400, placeholder: 'Shown above the passcode box (optional)' });
    const btn = h('button.btn.primary', { type: 'button', onclick: () => busy(btn, async () => {
      await call('save', { versionKeep: keep.value, versionKeepBig: keepBig.value, versionBigMB: bigMB.value, homeQuotaMB: quota.value, accessHours: hours.value, maxUploadMB: mb.value, maxAttempts: tries.value, lockMinutes: lock.value, welcome: welcome.value });
      draw();
    }, 'Saved') }, 'Save limits');
    return h('div.card',
      h('h2', 'Limits and safety'),
      h('div.grid.grid-2',
        field('Stay signed in for (hours)', hours, 'After a correct passcode.'),
        field('Biggest upload (MB)', mb, 'Per file.'),
        field('Default space per manager (MB)', quota, 'Up to 102400 (100 GB). Give one person a different limit in the People card.'),
        field('Wrong passcodes allowed', tries, 'Then that address is locked out.'),
        field('Lock-out time (minutes)', lock)),
      h('h3', { style: { marginTop: '16px' } }, 'Versions'),
      h('p.muted', 'Uploading a file with the same name as one that is already there saves it as a new version and keeps the old one, like a drive with history. Old versions beyond these limits are cleaned up to save space.'),
      switchInput(d.versioning, async (on) => { try { await call('save', { versioning: on }); toast(on ? 'Versioning on' : 'Versioning off: same names get a number added'); draw(); } catch (err) { toast(err.message, 'error'); } }, 'Keep versions when a file with the same name is uploaded'),
      h('div.grid.grid-2', { style: { marginTop: '10px' } },
        field('Old versions to keep per file', keep, 'Default 5.'),
        field('...for big files', keepBig, 'Default 2.'),
        field('A file counts as big above (MB)', bigMB, 'Default 1024 (1 GB).')),
      field('Welcome text', welcome),
      h('div.row.end', btn));
  }

  // ---------- drop box ----------
  function dropboxCard() {
    const sel = selectInput(MODES, d.storageMode, { onchange: async () => {
      try { await call('save', { storageMode: sel.value }); toast('Saved'); draw(); } catch (err) { toast(err.message, 'error'); }
    } });
    let people = d.storagePeople || [];
    const who = selectInput([{ value: 'signedin', label: 'Everyone who signs in' }, ...WHO, { value: 'off', label: 'Nobody (only you)' }], d.storageAccess || 'signedin', { onchange: async () => {
      try { await call('save', { storageAccess: who.value }); toast('Saved'); draw(); } catch (err) { toast(err.message, 'error'); }
    } });
    const savePeople = h('button.btn.sm.primary', { type: 'button', onclick: () => busy(savePeople, async () => { await call('save', { storagePeople: people }); draw(); }, 'Saved') }, 'Save people');
    const cap = h('input', { type: 'number', min: 1, step: 1, value: d.storageQuotaMB || '', placeholder: 'No limit', 'aria-label': 'Total space for Uploads in MB' });
    const saveCap = h('button.btn.sm', { type: 'button', onclick: () => busy(saveCap, async () => { await call('save', { storageQuotaMB: cap.value === '' ? null : cap.value }); draw(); loadUsage(); }, 'Saved') }, 'Save limit');
    return h('div.card',
      h('h2', 'Drop box (Uploads)'),
      h('p.muted', `A shared folder for files people send you and files you leave for them. Forge creates a subfolder called "${d.subdir}" and keeps every Uploads file inside it. Nothing else on this computer is touched by it.`),
      h('div.grid.grid-2', field('Who can open it', who), field('What they can do here', sel)),
      (d.storageAccess || 'everyone') === 'people' ? h('div.choice-box', h('div.lbl-sm', 'People who can open Uploads'), peoplePicker(d.members, people, (list) => { people = list; }), h('div.row', { style: { marginTop: '8px' } }, savePeople)) : null,
      field('Total space for Uploads (MB)', h('div.row.nowrap', cap, saveCap), 'Empty = no limit. Uploads stop when it is full.'),
      usage?.uploads ? spaceBar(usage.uploads.usedBytes, usage.uploads.quotaMB) : null,
      h('p.small.muted', 'Files are stored in: ', h('code', d.storagePath)));
  }

  // ---------- where everything is stored (the real owner only) ----------
  /** Forge Sync plans: every team's plan, what it paid with Stripe, and changing it by hand. Only the owner sees this (it is money). */
  function plansAdminCard() {
    if (!d.canMoveStorage) return h('span');
    const card = h('div.card', h('h2', 'Forge Sync plans'));
    const status = h('div');
    const list = h('div', loading());
    const find = h('input', { type: 'search', placeholder: 'Find a team, owner, Discord or Forge ID', 'aria-label': 'Find a team' });
    let R = null; let open = '';
    const money = (cents) => '$' + (cents / 100).toFixed(2);
    const when = (ms) => ms ? new Date(ms).toLocaleDateString() : '';
    const gb = (bytes) => (bytes / 1073741824).toFixed(bytes >= 10737418240 ? 0 : 1) + ' GB';
    const storageText = (p) => p.storageGB == null ? gb(p.storageUsed || 0) + ' · unlimited' : `${gb(p.storageUsed || 0)} of ${p.storageGB} GB`;
    const call = async (btn, body) => {
      btn.disabled = true;
      try { R = await filesAdmin('plangrant', body); toast('Saved'); paint(); } catch (e) { toast(e.message, 'error'); }
      btn.disabled = false;
    };
    function edit(p) {
      const c = R.catalog;
      const note = h('input', { type: 'text', placeholder: 'Note (optional), e.g. gift, refund, PayPal', maxlength: 120, 'aria-label': 'Note' });
      const num = (v, label) => h('input', { type: 'number', min: 0, max: 10000, value: v || 0, style: { width: '80px' }, 'aria-label': label });
      const tier = h('select', { 'aria-label': 'Plan' }, h('option', { value: '' }, `Free (${c.free.storageGB} GB, ${c.free.seats} seats)`),
        c.tiers.map((x) => h('option', { value: x.id, selected: p.tier === x.id }, `${x.name} ($${x.month}/mo, ${x.storageGB} GB, ${x.seats} seats)`)),
        (c.legacy || []).filter((x) => x.id === p.tier).map((x) => h('option', { value: x.id, selected: true }, `${x.name} (old plan, ${x.storageGB} GB, ${x.seats} seats)`)));
      const fus = h('select', { 'aria-label': 'AI Fusion add-on' }, ['', 'monthly', 'lifetime'].map((v) => h('option', { value: v, selected: (p.fusionAddon || '') === v }, v ? 'AI Fusion ' + v : 'No AI Fusion add-on')));
      const seats = num(p.tierSeats, 'Extra seats on Ultimate'); const packs = num(p.packs, 'Seat packs'); const extra = num(p.extra, 'Seats given by hand');
      const storeGB = h('input', { type: 'number', min: 0, max: 100000, value: p.storageOverride || 0, style: { width: '90px' }, 'aria-label': 'Storage limit in GB' });
      const blocks = num(p.storagePacks, `Extra ${c.storage.gb} GB blocks`);
      const trialDays = h('input', { type: 'number', min: 0, max: 365, value: 7, style: { width: '70px' }, 'aria-label': 'Trial days' });
      const trialTier = h('select', { 'aria-label': 'Trial plan', style: { width: 'auto' } }, c.tiers.map((x) => h('option', { value: x.id, selected: x.id === (p.trialTier || 'starter') }, x.name)));
      const dcode = h('input', { type: 'text', placeholder: 'Code, e.g. XMAS25', maxlength: 30, style: { width: '140px', textTransform: 'uppercase' }, 'aria-label': 'Discount code' });
      const discount = (b, code) => async () => {
        b.disabled = true;
        try { await filesAdmin('teamdiscount', { team: p.team_id, code }); toast(code ? 'Discount applied' : 'Discount removed'); R = await filesAdmin('plans'); paint(); } catch (e) { toast(e.message, 'error'); }
        b.disabled = false;
      };
      const applyD = h('button.btn.sm', { type: 'button' }, 'Apply'); applyD.onclick = () => discount(applyD, dcode.value.trim())();
      const dropD = h('button.btn.sm', { type: 'button' }, 'Remove discount'); dropD.onclick = () => discount(dropD, '')();
      const btn = (label, body) => { const b = h('button.btn.sm', { type: 'button', onclick: () => call(b, { team: p.team_id, note: note.value, ...body() }) }, label); return b; };
      const row = (label, ...x) => h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap', margin: '6px 0' } }, h('span', { style: { minWidth: '190px' } }, label), ...x);
      const subs = Object.entries(p.subs || {});
      const dash = (R.payments.test ? 'https://dashboard.stripe.com/test/' : 'https://dashboard.stripe.com/');
      const toFree = h('button.btn.sm.danger', { type: 'button', onclick: async () => {
        if (!await confirmDialog('Put this team back on Free?', `It drops to ${c.free.seats} seats and ${c.free.storageGB} GB of storage, and loses AI Fusion. Nothing is deleted: while it is over, nobody new can join and new files can't be added to its Forge server projects. Stripe subscriptions keep billing until you cancel them in Stripe.`, 'Back to Free')) return;
        call(toFree, { team: p.team_id, kind: 'remove', note: note.value });
      } }, 'Back to Free');
      return h('div.choice-box', { style: { marginTop: '8px' } },
        p.freeForEveryone ? h('p.small', { style: { color: 'var(--accent)' } }, 'This team has its plan through "Everyone gets a plan for free".') : null,
        h('p.small.muted', 'Changes here apply at once and do not charge anyone. Use them for gifts, payments made another way, or fixing a plan. A Stripe subscription can still change it later when it renews or ends.'),
        h('div.notice', { style: { margin: '8px 0' } }, h('strong', 'Storage: '), storageText(p), ` · ${p.projects || 0} Forge server project(s)`,
          h('div', { style: { marginTop: '6px' } }, spaceBar(p.storageUsed || 0, (p.storageGB || 0) * 1024))),
        p.trialUntil ? h('p.small', { style: { color: 'var(--accent)' } }, `On a free ${p.trialTier} trial until ${when(p.trialUntil)}. It goes back to Free after that unless they buy a plan.`) : null,
        row('Plan', tier, btn('Set', () => ({ kind: 'tier', tier: tier.value }))),
        row('Free trial (no credit card)', trialTier, trialDays, h('span.small.muted', 'days'), btn('Start', () => ({ kind: 'trial', tier: trialTier.value, count: Number(trialDays.value) || 0 })),
          p.trialUntil ? btn('End trial', () => ({ kind: 'trial', count: 0 })) : null),
        subs.tier ? row('Discount on its Stripe plan', dcode, applyD, dropD) : null,
        row('Storage limit (GB)', storeGB, btn('Set', () => ({ kind: 'storageGB', count: Number(storeGB.value) || 0 })),
          h('span.small.muted', `0 = what the plan gives (${p.planGB} GB). Any other number replaces it.`)),
        row(`Extra ${c.storage.gb} GB blocks`, blocks, btn('Set', () => ({ kind: 'storagePacks', count: Number(blocks.value) || 0 })),
          h('span.small.muted', `$${c.storage.month}/mo each when bought`)),
        row('Seats given by hand', extra, btn('Set', () => ({ kind: 'extra', count: Number(extra.value) || 0 }))),
        p.teamPlan ? row('Old one-time Team plan', switchInput(p.teamPlan, (on) => call({ disabled: false }, { team: p.team_id, kind: 'team', on, note: note.value }))) : null,
        p.tierSeats ? row('Old extra seats (Ultimate)', seats, btn('Set', () => ({ kind: 'tierSeats', count: Number(seats.value) || 0 }))) : null,
        p.packs ? row('Old 5-seat packs', packs, btn('Set', () => ({ kind: 'packs', count: Number(packs.value) || 0 }))) : null,
        row('AI Fusion add-on', fus, btn('Set', () => ({ kind: 'fusion', value: fus.value }))),
        row('Note for the history', note),
        h('div.row', { style: { gap: '8px', marginTop: '8px' } }, toFree,
          p.customer ? h('a.btn.sm', { href: dash + 'customers/' + encodeURIComponent(p.customer), target: '_blank', rel: 'noopener' }, icon('external'), 'Open in Stripe (refund, cancel)') : null),
        subs.length ? h('div.small', { style: { marginTop: '8px' } }, h('strong', 'Stripe subscriptions: '), subs.map(([k, x]) => `${k} ${x.status}${x.cancelAtEnd ? ', ends' : ', renews'} ${when(x.end)}`).join(' · ')) : null,
        p.payments && p.payments.length ? h('div.small', h('strong', 'One-time payments: '), p.payments.map((x) => `${x.kind} ${money(x.amount || 0)} ${when(x.at)}${x.refunded ? ' (refunded)' : ''}`).join(' · ')) : null,
        p.history && p.history.length ? h('div.small.muted', { style: { marginTop: '6px' } }, 'History: ', p.history.slice().reverse().map((x) => `${when(x.at)} ${x.kind}${x.note ? ' (' + x.note + ')' : ''}`).join(' · ')) : null);
    }
    function paint() {
      if (!R) return;
      const d0 = R.disk;
      const over = d0 && R.promisedGB * 1073741824 > d0.freeBytes + (R.usedBytes || 0);
      const diskLine = d0 ? h('div.notice', { style: { margin: '0 0 10px' } },
        h('strong', 'Forge PC disk: '), `${gb(d0.freeBytes)} free of ${gb(d0.totalBytes)}. Teams use ${gb(R.usedBytes || 0)} and their plans allow ${R.promisedGB} GB in total.`,
        h('div.small.muted', { style: { marginTop: '4px' } }, over
          ? 'Plans now allow more than the disk can hold. That is normal (most teams use a small part of theirs), but keep an eye on "free": add a disk before it gets low.'
          : 'The disk can hold every plan\'s full storage right now.'),
        h('div.small.muted', `Plus each person's own space (outside teams): ${R.personalGB} GB. Change it under the member folders settings.`)) : null;
      clear(status, diskLine, R.payments.ready
        ? h('p.small', R.payments.test ? 'Stripe is connected in test mode: no real money moves.' : 'Stripe is connected (live payments).')
        : h('p.small.muted', 'Stripe is not connected yet (connect it in "Payments" above). Until then, set plans by hand here.'));
      const q = find.value.trim().toLowerCase();
      const rows = R.plans.filter((p) => !q || [p.teamName, p.name, p.id].some((x) => String(x || '').toLowerCase().includes(q)));
      clear(list, rows.length ? h('div.table-wrap', h('table', h('tbody', rows.map((p) => [
        h('tr', { style: { cursor: p.team_id ? 'pointer' : '' }, onclick: () => { if (!p.team_id || p.plan === 'staff') return; open = open === p.team_id ? '' : p.team_id; paint(); } },
          h('td', h('strong', p.teamName || ''), h('div.small.muted', (p.name || p.id) + ' · ' + p.id)),
          h('td', p.label || p.plan, p.fusion && p.plan !== 'staff' ? h('div.small.muted', 'AI Fusion') : null),
          h('td.small.muted', p.limit === null ? `${p.used} people · unlimited` : `${p.used} of ${p.limit} seats`),
          h('td.small.muted', storageText(p)),
          h('td.small.muted', Object.keys(p.subs || {}).length ? 'Stripe' : (p.history[p.history.length - 1] || {}).note || ''),
          h('td', p.team_id && p.plan !== 'staff' ? h('button.btn.sm', { type: 'button' }, open === p.team_id ? 'Close' : 'Manage') : null)),
        open === p.team_id ? h('tr', h('td', { colspan: 6 }, edit(p))) : null])))) : h('p.muted', 'No teams found.'));
    }
    find.addEventListener('input', paint);
    window.__forgePlanFind = (name) => { find.value = name; const m = R && R.plans.filter((x) => x.teamName === name); if (m && m.length === 1) open = m[0].team_id; paint(); card.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    filesAdmin('plans').then((r) => { R = r; paint(); }).catch((e) => clear(list, errorBox(e)));
    card.append(h('p.muted', 'Every Forge Sync team, its plan and its storage on the Forge PC. Plans are sold by storage, $1 a month per 10 GB, yearly 20% off: Free 5 GB (5 seats, Forge server only), Starter $5/mo or $48/yr 50 GB (15 seats), Pro $15/mo or $144/yr 150 GB (50 seats + AI Fusion), Studio $40/mo or $384/yr 400 GB (250 seats + AI Fusion). GitHub and Google Drive come with Starter and up. Storage expansion on Studio: $1/mo per 10 GB, as much as they need. AI Fusion add-on: $4/mo. Personal plans (every person\'s own space for backups and My folders, 10 GB free): Backup 50 GB $5/mo, 200 GB $20/mo, 500 GB $50/mo. Website staff are unlimited. Click a team to manage it, including setting its storage by hand.'),
      status, find, list);
    return card;
  }

  /** Payments and promotions: connecting Stripe, "everyone gets Starter", the two free trials, discount codes. Only the owner. */
  function promoCard() {
    if (!d.canMoveStorage) return h('span');
    const card = h('div.card', h('h2', 'Forge Sync payments, promotions and discounts'));
    const body = h('div', loading());
    const when = (ms) => ms ? new Date(ms).toLocaleDateString() : '';
    let R = null;
    const run = async (btn, action, payload, msg) => {
      btn.disabled = true;
      try { R = await filesAdmin(action, payload); toast(msg || 'Saved'); paint(); } catch (e) { toast(e.message, 'error'); }
      btn.disabled = false;
    };
    function paint() {
      const P = R.promo, tiers = R.tiers.map((x) => ({ value: x.id, label: x.name }));
      const num = (v, label, max = 90) => h('input', { type: 'number', min: 1, max, value: v, style: { width: '70px' }, 'aria-label': label });
      // sign-up trial
      let sOn = P.signup.on, cOn = P.card.on;
      const sTier = selectInput(tiers, P.signup.tier, { 'aria-label': 'Credit-card-less trial plan', style: { width: 'auto' } });
      const sDays = num(P.signup.days, 'Sign-up trial days');
      const sFrom = h('input', { type: 'date', value: P.signup.from || '', 'aria-label': 'Starts' });
      const sTo = h('input', { type: 'date', value: P.signup.to || '', 'aria-label': 'Ends' });
      const sBanner = h('input', { type: 'text', value: P.signup.banner || '', maxlength: 160, style: { flex: '1 1 320px' }, 'aria-label': 'Banner on the sales page' });
      const cTier = selectInput(tiers, P.card.tier, { 'aria-label': 'Credit card trial plan', style: { width: 'auto' } });
      const cDays = num(P.card.days, 'Card trial days');
      const row = (label, ...x) => h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap', margin: '6px 0' } }, h('span', { style: { minWidth: '150px' } }, label), ...x);
      // payments: connect Stripe with just the secret key
      const st = R.stripe || {};
      const keyIn = h('input', { type: 'password', placeholder: 'sk_test_… or sk_live_…', autocomplete: 'off', spellcheck: false, style: { flex: '1 1 300px' }, 'aria-label': 'Stripe secret key' });
      const connectBtn = h('button.btn.primary.sm', { type: 'button' }, st.connected ? 'Replace key' : 'Connect Stripe');
      connectBtn.onclick = async () => { const key = keyIn.value.trim(); keyIn.value = ''; await run(connectBtn, 'stripeconnect', { key }, 'Stripe connected'); };
      const dropBtn = h('button.btn.sm.danger', { type: 'button' }, 'Disconnect');
      dropBtn.onclick = async () => {
        if (!await confirmDialog('Disconnect Stripe?', 'Nobody can buy a plan until you connect it again. Plans people already pay for keep running in Stripe; their changes reach Forge again once you reconnect.', 'Disconnect')) return;
        run(dropBtn, 'stripedisconnect', {}, 'Stripe disconnected');
      };
      const payBox = h('div.choice-box',
        h('h3', { style: { margin: '0 0 4px' } }, 'Payments (Stripe)'),
        st.connected
          ? h('p.small', h('strong', { style: { color: 'var(--accent)' } }, st.test ? 'Connected in test mode. ' : 'Connected: live payments. '),
            `Key ending ${st.ending}${st.source === 'env' ? ' (from the website .env)' : ''}.`, st.test ? ' No real money moves. Test card: 4242 4242 4242 4242, any future date, any CVC.' : '',
            st.webhookUrl ? h('div.small.muted', 'Payment notices go to ' + st.webhookUrl) : null,
            (st.notes || []).length ? h('div.small.muted', st.notes.join(' ')) : null)
          : h('p.small.muted', 'Not connected. In Stripe open Developers → API keys, reveal the Secret key, and paste it here. Forge sets up the rest by itself: the payment notices, the Manage billing page and the plan prices. Start with the test key (sk_test_) to try it; switch to the live key (sk_live_) when you are ready to take real money.'),
        st.source === 'env' ? null : h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, keyIn, connectBtn, st.connected ? dropBtn : null),
        h('p.small.muted', { style: { margin: '6px 0 0' } }, 'The key is kept on the Forge PC only (website data folder) and is never shown again, here or anywhere else.'));
      // everyone gets a plan for free
      let eOn = P.everyone.on;
      const eTier = selectInput(tiers, P.everyone.tier, { 'aria-label': 'Plan everyone gets', style: { width: 'auto' } });
      const eSave = h('button.btn.sm', { type: 'button' }, 'Save');
      eSave.onclick = () => run(eSave, 'everyone', { on: eOn, tier: eTier.value });
      const everyoneBox = h('div.choice-box', { style: { marginTop: '10px', borderColor: P.everyone.on ? 'var(--accent)' : '' } },
        h('h3', { style: { margin: '0 0 4px' } }, 'Everyone gets a plan for free'),
        h('p.small.muted', 'While this is on, every team without a paid plan gets this plan free: its storage, seats, GitHub and Google Drive. Turn it off once payments are running; teams then drop to Free (nothing is deleted) unless they buy a plan.'),
        row('On', switchInput(eOn, (v) => { eOn = v; run(eSave, 'everyone', { on: v, tier: eTier.value }, v ? 'Everyone has it now' : 'Switched off'); })),
        row('Plan', eTier, eSave));
      // GitHub free for everyone (on until the owner turns it off; then GitHub is Starter and up, like Google Drive)
      const ghTag = h('span.badge' + (R.freeGithub ? '.accent' : ''), R.freeGithub ? 'Free for everyone' : 'Paid: Starter and up');
      const githubBox = h('div.choice-box', { style: { marginTop: '10px', borderColor: R.freeGithub ? 'var(--accent)' : '' } },
        h('h3', { style: { margin: '0 0 4px', display: 'flex', gap: '8px', alignItems: 'center' } }, 'Free GitHub projects', ghTag),
        h('p.small.muted', 'On: every team can sync GitHub projects, Free plan included, and the app shows GitHub as "Free for now". Off: GitHub needs Starter or up, and the app and sales page show it as paid. Projects already on GitHub keep syncing either way; teams on Free just can\'t add new ones or new people to them.'),
        row('On', switchInput(Boolean(R.freeGithub), (v) => run(ghTag, 'freegithub', { on: v }, v ? 'GitHub is free for everyone' : 'GitHub is a paid feature again (Starter and up)'))));
      const save = h('button.btn.primary.sm', { type: 'button' }, 'Save trials');
      save.onclick = () => run(save, 'promosave', { everyone: { on: eOn, tier: eTier.value },
        signup: { on: sOn, tier: sTier.value, days: Number(sDays.value), from: sFrom.value, to: sTo.value, banner: sBanner.value },
        card: { on: cOn, tier: cTier.value, days: Number(cDays.value) } });
      // discount codes
      const code = h('input', { type: 'text', placeholder: 'XMAS25', maxlength: 30, style: { width: '120px', textTransform: 'uppercase' }, 'aria-label': 'Code' });
      const kind = selectInput([{ value: 'percent', label: '% off' }, { value: 'amount', label: '$ off' }], 'percent', { 'aria-label': 'Percent or dollars', style: { width: 'auto' } });
      const howMuch = h('input', { type: 'number', min: 1, max: 100, value: 25, style: { width: '70px' }, 'aria-label': 'How much off' });
      const dur = selectInput([{ value: 'once', label: 'First month only' }, { value: 'repeating', label: 'For some months' }, { value: 'forever', label: 'Every month' }], 'once', { 'aria-label': 'How long', style: { width: 'auto' } });
      const months = h('input', { type: 'number', min: 1, max: 36, value: 3, style: { width: '64px' }, 'aria-label': 'Months' });
      const maxUses = h('input', { type: 'number', min: 0, value: '', placeholder: 'No limit', style: { width: '90px' }, 'aria-label': 'Most uses' });
      const expires = h('input', { type: 'date', 'aria-label': 'Last day' });
      let firstTime = false;
      const make = h('button.btn.primary.sm', { type: 'button' }, icon('plus'), 'Make code');
      make.onclick = () => run(make, 'codecreate', { code: code.value, [kind.value]: Number(howMuch.value), duration: dur.value, months: Number(months.value), maxUses: Number(maxUses.value) || 0, expires: expires.value, firstTime }, 'Code made');
      const off = (x) => { const b = h('button.btn.sm.danger', { type: 'button' }, 'Stop'); b.onclick = async () => {
        if (!await confirmDialog(`Stop the code ${x.code}?`, 'Nobody can use it any more. Teams that already used it keep their discount.', 'Stop code')) return;
        run(b, 'codeoff', { id: x.id, code: x.code }, 'Code stopped'); }; return b; };
      const what = (x) => (x.percent ? `${x.percent}% off` : `$${x.amount} off`) + ' · ' + (x.duration === 'once' ? 'first month' : x.duration === 'forever' ? 'every month' : `${x.months} months`);
      clear(body,
        payBox, everyoneBox, githubBox,
        h('h3', { style: { marginTop: '18px' } }, 'Free trials'),
        h('p.small', R.signupActive ? h('strong', { style: { color: 'var(--accent)' } }, 'The credit-card-less trial is running now. ') : h('span.muted', 'The credit-card-less trial is not running today. '),
          `${R.onTrial} team(s) on a free trial right now · ${R.trials} people have used their one free trial.`),
        h('div.choice-box',
          h('h3', { style: { margin: '0 0 4px' } }, 'Credit-card-less trial'),
          h('p.small.muted', 'Every new team gets this plan free while the dates are on, with no credit card. When it ends the team goes back to Free unless it buys a plan. One free trial per person. While "Everyone gets a plan for free" is on, new teams keep their trial for later.'),
          row('On', switchInput(sOn, (v) => { sOn = v; })),
          row('Plan and length', sTier, sDays, h('span.small.muted', 'days')),
          row('Runs from', sFrom, h('span.small.muted', 'to'), sTo, h('span.small.muted', '(both days included; empty = no limit)')),
          row('Banner on the sales page', sBanner)),
        h('div.choice-box', { style: { marginTop: '10px' } },
          h('h3', { style: { margin: '0 0 4px' } }, 'Credit card trial'),
          h('p.small.muted', 'Buying this plan on the website starts with free days. They enter a credit card, and it is charged only when the trial ends, unless they cancel first. Only for people who have not had a free trial.'),
          row('On', switchInput(cOn, (v) => { cOn = v; })),
          row('Plan and length', cTier, cDays, h('span.small.muted', 'days'))),
        h('div.row', { style: { marginTop: '10px' } }, save),
        h('h3', { style: { marginTop: '18px' } }, 'Discount codes'),
        R.codesError ? h('p.small.muted', 'Discount codes live in Stripe. ' + (R.codesError.includes('not set up') ? 'Connect Stripe above to make them.' : R.codesError))
          : h('div',
            h('p.small.muted', 'People type the code on the Stripe payment page. You can also put a code on one team\'s plan under "Forge Sync plans" below.'),
            h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, code, howMuch, kind, dur, months, h('span.small.muted', 'months'),
              h('span.small.muted', 'Most uses'), maxUses, h('span.small.muted', 'Last day'), expires,
              switchInput(false, (v) => { firstTime = v; }, 'New customers only'), make),
            R.codes.length ? h('div.table-wrap', { style: { marginTop: '10px' } }, h('table', h('tbody', R.codes.map((x) => h('tr',
              h('td', h('strong', x.code), x.active ? null : h('span.small.muted', ' (stopped)')),
              h('td.small.muted', what(x) + (x.firstTime ? ' · new customers' : '')),
              h('td.small.muted', `${x.used}${x.max ? ' of ' + x.max : ''} used${x.expires ? ' · until ' + when(x.expires) : ''}`),
              h('td', x.active ? off(x) : null)))))) : h('p.small.muted', 'No codes yet.')));
    }
    filesAdmin('promos').then((r) => { R = r; paint(); }).catch((e) => clear(body, errorBox(e)));
    card.append(body);
    return card;
  }

  /** Several drives: where people's files live, and drives that keep a second copy of everything. */
  function drivesCard() {
    if (!d.canMoveStorage) return h('span');
    const GB = (b) => b == null ? '?' : b >= 1099511627776 ? (b / 1099511627776).toFixed(1) + ' TB' : (b / 1073741824).toFixed(b >= 10737418240 ? 0 : 1) + ' GB';
    const card = h('div.card', h('h2', 'Storage drives'));
    const box = h('div', loading()); let R = null, openId = '', timer = null;
    const run = async (btn, action, payload, msg) => { btn.disabled = true; try { R = await filesAdmin(action, payload); if (msg) toast(msg); paint(); } catch (e) { toast(e.message, 'error'); } btn.disabled = false; };
    const button = (text, action, payload, msg, cls = '') => { const b = h('button.btn.sm' + cls, { type: 'button', onclick: async () => { const p = typeof payload === 'function' ? await payload() : payload; if (p) run(b, action, p, msg); } }, text); return b; };
    const adder = (label, action, hint, btnText) => {
      const p = h('input', { type: 'text', placeholder: 'e.g. E:\\Forge', 'aria-label': label }), n = h('input', { type: 'text', placeholder: 'Name (optional)', maxlength: 40, style: { maxWidth: '170px' }, 'aria-label': 'Drive name' });
      const pick = h('button.btn', { type: 'button', onclick: () => pickFolder(p.value).then(x => { if (x) p.value = x; }) }, icon('folder'), 'Browse…');
      return field(label, h('div.row', { style: { flexWrap: 'wrap' } }, p, pick, n, button(btnText, action, () => { if (!p.value.trim()) { toast('Pick a folder first', 'error'); return null; } return { path: p.value.trim(), name: n.value }; }, 'Drive added', '.primary')), hint);
    };
    const bar = (s) => s.totalBytes ? h('div', { style: { minWidth: '160px' } }, spaceBar(s.totalBytes - s.freeBytes, s.totalBytes / 1048576)) : null;
    const nameCell = (s) => h('td', h('strong', s.name), h('div.small.muted', { style: { overflowWrap: 'anywhere' } }, s.path), s.connected ? null : h('div.small', { style: { color: '#ff6b8f' } }, 'Not connected'));
    const lost = (s, copy) => h('div.row', { style: { flexWrap: 'wrap', gap: '6px' } },
      copy ? null : button('Bring it back from the copy', 'driverestore', async () => { const p = await pickFolder(''); return p && await confirmDialog('Bring this drive back?', `The second copy of everything on ${s.name} is put in ${p}, and Forge uses that from now on. Changes made after the last copy are not in it.`, 'Bring it back', false) ? { id: s.id, path: p } : null; }, 'Started'),
      button('This is the right drive', 'drivetrust', async () => await confirmDialog('Use this folder?', `Only do this when ${s.path} really is ${s.name} with its files on it. If the drive is new or empty, bring it back from the copy instead.`, 'It is the right drive') ? { id: s.id } : null, 'Checked'));
    function storeRow(s) {
      const others = R.stores.filter(x => x.id !== s.id && x.connected);
      const main = s.id === 'main';
      const boxes = s.people.map(p => { const c = h('input', { type: 'checkbox', value: p.id }); return [c, h('label.row.nowrap.small', c, p.name)]; });
      const to = others.length ? selectInput(others.map(x => ({ value: x.id, label: `${x.name} (${GB(x.freeBytes)} free)` })), others[0].id) : null;
      return [h('tr', nameCell(s), h('td', bar(s), h('div.small.muted', `${GB(s.freeBytes)} free of ${GB(s.totalBytes)}`)), h('td.small', `${s.people.length} ${s.people.length === 1 ? 'person' : 'people'}${main ? ' + Uploads' : ''}`),
        h('td', h('div.row', { style: { flexWrap: 'wrap', gap: '6px' } }, !s.connected ? lost(s) : [
          s.people.length && others.length ? h('button.btn.sm', { type: 'button', onclick: () => { openId = openId === s.id ? '' : s.id; paint(); } }, openId === s.id ? 'Close' : 'Move people') : null,
          !main && s.people.length ? button('Move everyone off', 'driveempty', async () => await confirmDialog('Move everyone off this drive?', `Everyone on ${s.name} moves to the drives with the most room. Each file is checked after copying. People can keep working.`, 'Move everyone', false) ? { id: s.id } : null, 'Started') : null,
          !main && !s.people.length ? button('Remove', 'driveremove', { id: s.id }, 'Drive removed') : null]))),
      openId === s.id && to ? h('tr', h('td', { colspan: 4 }, h('div.row', { style: { flexWrap: 'wrap', gap: '10px' } }, boxes.map(x => x[1])), h('div.row', { style: { marginTop: '8px' } }, h('span.small', 'Move to'), to,
        button('Move', 'drivemove', () => { const people = boxes.filter(x => x[0].checked).map(x => x[0].value); if (!people.length) { toast('Tick who to move', 'error'); return null; } openId = ''; return { people, to: to.value }; }, 'Started', '.primary')))) : null];
    }
    function paint() {
      clearTimeout(timer);
      if (R.job.running || R.copying.running) timer = setTimeout(async () => { if (!card.isConnected) return; try { R = await filesAdmin('drives'); if (!card.contains(document.activeElement) || !/INPUT|SELECT/.test(document.activeElement.tagName)) paint(); else paintSoon(); } catch { paintSoon(); } }, 2000);
      const pct = h('input', { type: 'number', min: 1, max: 100, value: R.capPct, style: { width: '80px' }, 'aria-label': 'Most storage one person can have, in percent' }), days = h('input', { type: 'number', min: 1, max: 90, value: R.copyKeepDays, style: { width: '80px' }, 'aria-label': 'Days to keep deleted files' });
      const j = R.job, L = R.copyLast;
      clear(box,
        h('p', `${GB(R.totalBytes)} in total, ${GB(R.freeBytes)} free to use (5 GB on every drive is left alone).`),
        j.running ? h('div.notice', h('strong', 'Working: '), `${j.what}. ${j.peopleDone} of ${j.people} done, ${GB(j.copied)} copied. People can keep working.`)
          : j.error ? h('div.notice', h('strong', 'Stopped: '), `${j.what}. ${j.error}`) : null,
        h('div.table-wrap', h('table', h('thead', h('tr', h('th', 'Drive'), h('th', 'Space'), h('th', 'Holds'), h('th', ''))), h('tbody', R.stores.map(storeRow)))),
        adder('Add a storage drive', 'driveadd', 'A folder on another drive in the host PC. New people go to the drive with the most room. Move people any time.', 'Add drive'),
        h('h3', { style: { marginTop: '18px' } }, 'Second copy'),
        h('p.small.muted', 'With a copy drive, every file is always on two different drives. New and changed files are copied within about 10 minutes, and deleted files stay in the copy for a while. If a drive breaks, bring it back from the copy. Folders you share from other places on this PC are not copied.'),
        R.copies.length ? [h('div.table-wrap', h('table', h('tbody', R.copies.map(c => h('tr', nameCell(c), h('td', bar(c), h('div.small.muted', `${GB(c.freeBytes)} free of ${GB(c.totalBytes)}`)),
          h('td', h('div.row', { style: { flexWrap: 'wrap', gap: '6px' } }, c.connected ? null : lost(c, true), button('Stop using', 'copyremove', async () => await confirmDialog('Stop using this copy drive?', `Forge stops copying to ${c.name}. The files already on it stay there.`, 'Stop using') ? { id: c.id } : null, 'Copy drive removed')))))))),
          h('p.small', R.copying.running ? `Copying now: ${R.copying.unitsDone} of ${R.copying.units} folders checked, ${GB(R.copying.bytes)} copied.` : L ? `Last checked ${new Date(L.at).toLocaleString()}: ${L.ok ? 'everything has a second copy.' : 'some files have no up-to-date copy.'}` : 'Not copied yet.'),
          L && !L.ok ? h('ul.small', { style: { color: '#ff6b8f' } }, L.problems.map(x => h('li', x))) : null,
          h('div.row', button('Copy now', 'copynow', {}, 'Copying'))] : h('p.small', h('strong', 'Off. '), 'Every file is on one drive only. Add a copy drive to turn it on.'),
        adder('Add a copy drive', 'copyadd', 'A folder on a different drive than your files. A drive can hold files for some people and copies for others.', 'Add copy drive'),
        h('h3', { style: { marginTop: '18px' } }, 'Limits'),
        h('div.row', { style: { flexWrap: 'wrap', gap: '8px' } }, h('span.small', 'One person can have at most'), pct, h('span.small', `% of all storage (now ${GB(R.capBytes)}, own space and teams together; Forge staff have no limit).`)),
        h('div.row', { style: { flexWrap: 'wrap', gap: '8px', marginTop: '6px' } }, h('span.small', 'Keep deleted files in the second copy for'), days, h('span.small', 'days'), button('Save', 'driveset', () => ({ capPct: pct.value, copyKeepDays: days.value }), 'Saved', '.primary')));
    }
    const paintSoon = () => { clearTimeout(timer); timer = setTimeout(paint, 3000); };
    filesAdmin('drives').then(r => { R = r; paint(); }).catch(e => clear(box, errorBox(e)));
    card.append(box);
    return card;
  }

  function storageCard() {
    const GB = (b) => (b / 1073741824).toFixed(b >= 10737418240 ? 0 : 1) + ' GB';
    const card = h('div.card', h('h2', 'Move the main drive'));
    const m = d.move || {};
    card.append(h('p.muted', 'Where the host PC keeps every file: Uploads, member folders, old versions and Forge Sync backups. This moves the whole main drive to another place; to add more drives, use Storage drives above.'),
      h('p.small', 'Now stored in: ', h('code', m.current || d.storageParent || 'the website data folder')));
    if (!d.canMoveStorage) { card.append(h('p.small.muted', 'Only the owner can change where the files are stored.')); return card; }
    const box = h('div');
    const paint = (st) => {
      clear(box);
      if (st.running) {
        const pct = st.total ? Math.round((st.copied / st.total) * 100) : 0;
        box.append(h('p', `Moving to ${st.to}: ${st.filesDone} of ${st.files} files, ${GB(st.copied)} of ${GB(st.total)} (${pct}%)`),
          h('div', { style: { height: '8px', background: 'var(--line, #333)', borderRadius: '99px', overflow: 'hidden' } }, h('div', { style: { width: pct + '%', height: '100%', background: '#e5432e', transition: 'width .4s' } })),
          h('p.small.muted', 'Changes to files are paused until it finishes. Downloads keep working.'));
        setTimeout(() => filesAdmin('storagemovestatus').then(paint).catch(() => setTimeout(() => paint(st), 3000)), 1000);
        return;
      }
      if (st.error) box.append(h('p', { style: { color: '#ff6b8f' } }, 'The last move stopped: ' + st.error + ' Nothing was switched; the files are still in ' + st.from + '.'));
      if (st.done && !st.oldRemoved && st.from) {
        const clean = h('button.btn.danger', { type: 'button', onclick: async () => {
          if (!(await confirmDialog('Delete the old copy?', `This permanently deletes the old copy of every file in ${st.from} (Forge Files, member folders, versions and backups). The new copy in ${st.to} is the one in use. This cannot be undone.`, 'Delete old copy'))) return;
          busy(clean, async () => { paint(await filesAdmin('storageoldclean')); }, 'Old copy deleted');
        } }, icon('trash'), 'Delete the old copy');
        box.append(h('p', `Moved. Everything is now in ${st.to}. The old copy is still in ${st.from} until you delete it.`), h('div.row', clean));
      }
      const to = h('input', { type: 'text', placeholder: 'e.g. E:\\Forge Storage', 'aria-label': 'New storage folder on the host PC' });
      const pick = h('button.btn', { type: 'button', onclick: () => pickFolder(to.value).then(p => { if (p) to.value = p; }) }, icon('folder'), 'Browse…');
      const go = h('button.btn.primary', { type: 'button', onclick: async () => {
        if (!to.value.trim()) return toast('Pick the new folder first', 'error');
        if (!(await confirmDialog('Move all files?', `Every stored file is copied to ${to.value.trim()} and checked, then Forge switches over. Changes are paused while it copies (downloads keep working). The old copy stays where it is until you delete it.`, 'Move files', false))) return;
        busy(go, async () => { paint(await filesAdmin('storagemove', { to: to.value.trim() })); }, 'Moving started');
      } }, 'Move files here');
      box.append(field('New location on the host PC', h('div.row.nowrap', to, pick), 'Pick a folder or a whole new drive. A folder that does not exist yet is created.'), h('div.row.end', go));
    };
    paint(m);
    card.append(box);
    return card;
  }

  // ---------- shared folders and drives ----------
  function sharesCard() {
    const rows = d.shares.map(s => {
      let people = s.people || [];
      const name = h('input', { type: 'text', value: s.name, maxlength: 40, 'aria-label': 'Share name' });
      const mode = selectInput(MODES.map(m => ({ value: m.value, label: MODE_NAME[m.value] })), s.mode, { 'aria-label': 'What they can do' });
      const pickBox = h('div.choice-box', { hidden: (s.access || 'everyone') !== 'people' }, h('div.lbl-sm', 'People who can open it'), peoplePicker(d.members, people, (list) => { people = list; }));
      const who = selectInput(WHO, s.access || 'everyone', { 'aria-label': 'Who can open it', onchange: () => { pickBox.hidden = who.value !== 'people'; } });
      const on = h('input', { type: 'checkbox', checked: s.enabled, 'aria-label': 'Visible' });
      const save = h('button.btn.sm.primary', { type: 'button', onclick: () => busy(save, async () => { await call('share', { id: s.id, name: name.value, mode: mode.value, enabled: on.checked, access: who.value, people }); draw(); }, 'Saved') }, 'Save');
      const rm = h('button.btn.sm.danger', { type: 'button', 'aria-label': `Stop sharing ${s.name}`, onclick: async () => {
        if (!await confirmDialog('Stop sharing?', `"${s.name}" will disappear from the site. Nothing on the computer is deleted.`, 'Stop sharing')) return;
        try { await call('unshare', { id: s.id }); toast('Stopped sharing'); draw(); } catch (err) { toast(err.message, 'error'); }
      } }, icon('trash'));
      return h('div.item.share-item',
        h('div.grid.grid-2', field('Name', name, s.path), field('Who can open it', who)),
        pickBox,
        h('div.row', { style: { marginTop: '8px' } }, field('What they can do', mode), h('label.row', on, h('span.small', 'Visible')), save, rm));
    });

    const path = h('input', { type: 'text', placeholder: 'Pick a folder or a whole drive, e.g. D:\\', 'aria-label': 'Folder on this computer' });
    const name = h('input', { type: 'text', placeholder: 'Name people will see', maxlength: 40, 'aria-label': 'Share name' });
    const mode = selectInput(MODES, 'read');
    let newPeople = [];
    const newPick = h('div.choice-box', { hidden: true }, h('div.lbl-sm', 'People who can open it'), peoplePicker(d.members, [], (list) => { newPeople = list; }));
    const newWho = selectInput(WHO, 'people', { 'aria-label': 'Who can open it', onchange: () => { newPick.hidden = newWho.value !== 'people'; } });
    newPick.hidden = false;
    const browse = h('button.btn', { type: 'button', onclick: () => pickFolder(path.value).then(p => { if (p) { path.value = p; if (!name.value) name.value = p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || p; } }) }, icon('folder'), 'Browse…');
    const addBtn = h('button.btn.primary', { type: 'button', onclick: () => busy(addBtn, async () => {
      await call('share', { name: name.value, path: path.value, mode: mode.value, access: newWho.value, people: newPeople });
      toast('Now shared');
      draw();
    }) }, icon('plus'), 'Share it');

    return h('div.card',
      h('h2', 'Shared folders and drives'),
      h('p.muted', 'Share any folder, or a whole drive, from this computer. Visitors browse it like a repository: folders, downloads, a .zip of any folder. They never see where it really is. Start with Read only; only turn on upload or delete for folders you are happy to have changed.'),
      h('div.notice.warn', h('strong', 'Careful: '), 'everyone who can open a shared folder sees everything inside it, and "Everyone on your list" includes people who got in with the temporary passcode. Sharing a whole drive shares all of it. Use "Only people I pick" for anything private. Files named .env and the website\'s own folder are always hidden.'),
      d.shares.length ? h('div.stack', rows) : h('p.muted', 'Nothing shared yet.'),
      h('h3', { style: { marginTop: '18px' } }, 'Share something new'),
      h('div.grid.grid-2', field('Folder or drive', h('div.row.nowrap', path, browse)), field('Name', name)),
      h('div.grid.grid-2', field('Who can open it', newWho, 'New shares start private: only the people you tick (and you).'), field('What they can do', mode)),
      newPick,
      h('div.row.end', addBtn));
  }

  // ---------- Forge Sync access tokens (everyone's) ----------
  function tokensCard() {
    const list = d.tokens || [];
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
            try { await call('tokenrevoke', { id: t.id }); toast('Revoked'); draw(); } catch (err) { toast(err.message, 'error'); }
          } }, 'Revoke'))))))) : h('p.muted', 'Nobody has made one yet.'));
  }

  // ---------- activity ----------
  function logCard() {
    const rows = (d.log || []).map(l => h('tr', h('td.small.muted', new Date(l.t).toLocaleString()), h('td.small', l.who), h('td.small', h('strong', l.what), l.detail ? ` · ${l.detail}` : '')));
    return h('div.card',
      h('div.card-head', h('h2', 'Recent activity'), h('button.btn.sm', { type: 'button', onclick: (e) => busy(e.currentTarget, async () => { d = { ...d, log: (await filesAdmin('get')).log }; draw(); }) }, 'Refresh')),
      rows.length ? h('div.table-wrap.fs-log.stack', h('table', h('tbody', rows))) : h('p.muted', 'Nothing yet. Unlocks, wrong passcodes, uploads, downloads and changes show up here.'));
  }
}

// ---------- folder picker ----------
function pickFolder(start) {
  return new Promise(resolve => {
    const list = h('div.fs-pick');
    const where = h('div.small.muted', 'Choose a drive');
    const choose = h('button.btn.primary', { type: 'button', disabled: true }, 'Use this folder');
    let current = '';
    const finish = (v) => { if (dlg.open) dlg.close(); dlg.remove(); resolve(v); };
    const dlg = h('dialog.fs-picker',
      h('h2', 'Pick a folder or drive'),
      where, list,
      h('div.row.end', h('button.btn', { type: 'button', onclick: () => finish(null) }, 'Cancel'), choose));
    choose.onclick = () => finish(current || null);
    dlg.addEventListener('close', () => finish(null));
    document.body.append(dlg);
    dlg.showModal();

    async function open(p) {
      clear(list, loading());
      try {
        const r = await filesAdmin('browse', { path: p });
        current = r.path;
        choose.disabled = !current;
        where.textContent = current || 'Choose a drive';
        clear(list,
          current ? h('button.fs-pick-item', { type: 'button', onclick: () => open(r.parent) }, icon('back'), r.parent ? '.. (up)' : '.. (all drives)') : null,
          r.dirs.length ? r.dirs.map(x => h('button.fs-pick-item', { type: 'button', onclick: () => open(x.path) }, icon(current ? 'folder' : 'drive'), x.name)) : h('p.small.muted', 'No folders in here.'));
      } catch (err) {
        clear(list, h('p.small', err.message), h('button.fs-pick-item', { type: 'button', onclick: () => open('') }, icon('back'), 'Back to drives'));
      }
    }
    open(/^[A-Za-z]:\\|^\//.test(start || '') ? start : '');
  }).catch(() => null);
}
