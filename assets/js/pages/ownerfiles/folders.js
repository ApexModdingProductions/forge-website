// Shared folders, the Uploads folder and the limits.
import { busy, confirmDialog, field, h, icon, selectInput, switchInput, toast } from '../../ui.js';
import { pickFolder } from './drives.js';
import { MODES, MODE_NAME, WHO, peoplePicker, spaceBar } from './shared.js';

// ---------- folders people shared from the drop box ----------
export function folderSharesCard(page) {
  const nameOf = (id) => { const m = page.data.members.find(x => x.id === id); return m ? (m.label || m.name || id) : id; };
  const rows = (page.data.folderShares || []).map(f => h('tr',
    h('td', h('strong', f.path), h('div.small.muted', `${f.base === 'home' ? `In ${f.by || nameOf(f.byId)}'s own folders` : 'In Uploads'} · shared by ${f.by || 'unknown'}`)),
    h('td.small', f.mode === 'write' ? 'Upload allowed' : 'Read only'),
    h('td.small', (f.peopleList || []).length ? (f.peopleList || []).map(p => p.label || nameOf(p.id)).join(', ') : h('span.muted', 'No people'),
      f.link ? h('div.small.muted', f.linkPass ? 'Link with its own passcode' : 'Open link (no passcode)') : null),
    h('td', h('button.btn.sm.danger', { type: 'button', onclick: async () => {
      if (!await confirmDialog('Stop sharing this folder?', `"${f.path}" stops being shared with everyone, and its link stops working. The files stay where they are.`, 'Stop sharing')) return;
      try { await page.call('fshareoff', { id: f.id }); toast('Stopped'); page.draw(); } catch (err) { toast(err.message, 'error'); }
    } }, 'Stop'))));
  return h('div.card',
    h('h2', 'Folders managers shared'),
    h('p.muted', 'Managers open a folder (in their own space or in Uploads) and press "Share this folder" to give the people they pick, or anyone with a link and its passcode, access to just that folder. Only those people get in. You see and can stop every one here.'),
    rows.length ? h('div.table-wrap.stack', h('table', h('thead', h('tr', h('th', 'Folder'), h('th', 'Access'), h('th', 'Who'), h('th', ''))), h('tbody', rows))) : h('p.muted', 'Nothing shared yet.'));
}

// ---------- limits ----------
export function limitsCard(page) {
  const num = (v, min, max) => h('input', { type: 'number', value: v, min, max, step: 1 });
  const keep = num(page.data.versionKeep, 0, 50), keepBig = num(page.data.versionKeepBig, 0, 50), bigMB = num(page.data.versionBigMB, 1, 102400), vOn = page.data.versioning, quota = num(page.data.homeQuotaMB, 1, 102400), hours = num(page.data.accessHours, 1, 720), mb = num(page.data.maxUploadMB, 1, 102400), tries = num(page.data.maxAttempts, 1, 50), lock = num(page.data.lockMinutes, 1, 1440);
  const welcome = h('input', { type: 'text', value: page.data.welcome, maxlength: 400, placeholder: 'Shown above the passcode box (optional)' });
  const btn = h('button.btn.primary', { type: 'button', onclick: () => busy(btn, async () => {
    await page.call('save', { versionKeep: keep.value, versionKeepBig: keepBig.value, versionBigMB: bigMB.value, homeQuotaMB: quota.value, accessHours: hours.value, maxUploadMB: mb.value, maxAttempts: tries.value, lockMinutes: lock.value, welcome: welcome.value });
    page.draw();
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
    switchInput(page.data.versioning, async (on) => { try { await page.call('save', { versioning: on }); toast(on ? 'Versioning on' : 'Versioning off: same names get a number added'); page.draw(); } catch (err) { toast(err.message, 'error'); } }, 'Keep versions when a file with the same name is uploaded'),
    h('div.grid.grid-2', { style: { marginTop: '10px' } },
      field('Old versions to keep per file', keep, 'Default 5.'),
      field('...for big files', keepBig, 'Default 2.'),
      field('A file counts as big above (MB)', bigMB, 'Default 1024 (1 GB).')),
    field('Welcome text', welcome),
    h('div.row.end', btn));
}

// ---------- drop box ----------
export function dropboxCard(page) {
  const sel = selectInput(MODES, page.data.storageMode, { onchange: async () => {
    try { await page.call('save', { storageMode: sel.value }); toast('Saved'); page.draw(); } catch (err) { toast(err.message, 'error'); }
  } });
  let people = page.data.storagePeople || [];
  const who = selectInput([{ value: 'signedin', label: 'Everyone who signs in' }, ...WHO, { value: 'off', label: 'Nobody (only you)' }], page.data.storageAccess || 'signedin', { onchange: async () => {
    try { await page.call('save', { storageAccess: who.value }); toast('Saved'); page.draw(); } catch (err) { toast(err.message, 'error'); }
  } });
  const savePeople = h('button.btn.sm.primary', { type: 'button', onclick: () => busy(savePeople, async () => { await page.call('save', { storagePeople: people }); page.draw(); }, 'Saved') }, 'Save people');
  const cap = h('input', { type: 'number', min: 1, step: 1, value: page.data.storageQuotaMB || '', placeholder: 'No limit', 'aria-label': 'Total space for Uploads in MB' });
  const saveCap = h('button.btn.sm', { type: 'button', onclick: () => busy(saveCap, async () => { await page.call('save', { storageQuotaMB: cap.value === '' ? null : cap.value }); page.draw(); page.loadUsage(); }, 'Saved') }, 'Save limit');
  return h('div.card',
    h('h2', 'Drop box (Uploads)'),
    h('p.muted', `A shared folder for files people send you and files you leave for them. Forge creates a subfolder called "${page.data.subdir}" and keeps every Uploads file inside it. Nothing else on this computer is touched by it.`),
    h('div.grid.grid-2', field('Who can open it', who), field('What they can do here', sel)),
    (page.data.storageAccess || 'everyone') === 'people' ? h('div.choice-box', h('div.lbl-sm', 'People who can open Uploads'), peoplePicker(page.data.members, people, (list) => { people = list; }), h('div.row', { style: { marginTop: '8px' } }, savePeople)) : null,
    field('Total space for Uploads (MB)', h('div.row.nowrap', cap, saveCap), 'Empty = no limit. Uploads stop when it is full.'),
    page.usage?.uploads ? spaceBar(page.usage.uploads.usedBytes, page.usage.uploads.quotaMB) : null,
    page.data.storagePath ? h('p.small.muted', 'Files are stored in: ', h('code', page.data.storagePath)) : null);
}

// ---------- shared folders and drives ----------
export function sharesCard(page) {
  if (page.data.hostFolders === false) return h('span'); // only the main owner shares folders of the host PC
  const rows = page.data.shares.map(s => {
    let people = s.people || [];
    const name = h('input', { type: 'text', value: s.name, maxlength: 40, 'aria-label': 'Share name' });
    const mode = selectInput(MODES.map(m => ({ value: m.value, label: MODE_NAME[m.value] })), s.mode, { 'aria-label': 'What they can do' });
    const pickBox = h('div.choice-box', { hidden: (s.access || 'everyone') !== 'people' }, h('div.lbl-sm', 'People who can open it'), peoplePicker(page.data.members, people, (list) => { people = list; }));
    const who = selectInput(WHO, s.access || 'everyone', { 'aria-label': 'Who can open it', onchange: () => { pickBox.hidden = who.value !== 'people'; } });
    const on = h('input', { type: 'checkbox', checked: s.enabled, 'aria-label': 'Visible' });
    const save = h('button.btn.sm.primary', { type: 'button', onclick: () => busy(save, async () => { await page.call('share', { id: s.id, name: name.value, mode: mode.value, enabled: on.checked, access: who.value, people }); page.draw(); }, 'Saved') }, 'Save');
    const rm = h('button.btn.sm.danger', { type: 'button', 'aria-label': `Stop sharing ${s.name}`, onclick: async () => {
      if (!await confirmDialog('Stop sharing?', `"${s.name}" will disappear from the site. Nothing on the computer is deleted.`, 'Stop sharing')) return;
      try { await page.call('unshare', { id: s.id }); toast('Stopped sharing'); page.draw(); } catch (err) { toast(err.message, 'error'); }
    } }, icon('trash'));
    return h('div.item.share-item',
      h('div.grid.grid-2', field('Name', name, s.path), field('Who can open it', who)),
      pickBox,
      h('div.row', { style: { marginTop: '8px' } }, field('What they can do', mode), h('label.row', on, h('span.small', 'Visible')), save, rm));
  });

  const path = h('input', { type: 'text', placeholder: 'Pick a folder, e.g. D:\\Shared', 'aria-label': 'Folder on this computer' });
  const name = h('input', { type: 'text', placeholder: 'Name people will see', maxlength: 40, 'aria-label': 'Share name' });
  const mode = selectInput(MODES, 'read');
  let newPeople = [];
  const newPick = h('div.choice-box', { hidden: true }, h('div.lbl-sm', 'People who can open it'), peoplePicker(page.data.members, [], (list) => { newPeople = list; }));
  const newWho = selectInput(WHO, 'people', { 'aria-label': 'Who can open it', onchange: () => { newPick.hidden = newWho.value !== 'people'; } });
  newPick.hidden = false;
  const browse = h('button.btn', { type: 'button', onclick: () => pickFolder(path.value).then(p => { if (p) { path.value = p; if (!name.value) name.value = p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || p; } }) }, icon('folder'), 'Browse…');
  const addBtn = h('button.btn.primary', { type: 'button', onclick: () => busy(addBtn, async () => {
    await page.call('share', { name: name.value, path: path.value, mode: mode.value, access: newWho.value, people: newPeople });
    toast('Now shared');
    page.draw();
  }) }, icon('plus'), 'Share it');

  return h('div.card',
    h('h2', 'Shared folders'),
    h('p.muted', 'Share a folder from this computer. Visitors browse it like a repository: folders, downloads, a .zip of any folder. They never see where it really is. Start with Read only; only turn on upload or delete for folders you are happy to have changed.'),
    h('div.notice.warn', h('strong', 'Careful: '), 'everyone who can open a shared folder sees everything inside it, and "Everyone on your list" includes people who got in with the temporary passcode. Use "Only people I pick" for anything private. Whole drives, Windows folders, saved logins and the bots\' folder can not be shared.'),
    page.data.shares.length ? h('div.stack', rows) : h('p.muted', 'Nothing shared yet.'),
    h('h3', { style: { marginTop: '18px' } }, 'Share something new'),
    h('div.grid.grid-2', field('Folder', h('div.row.nowrap', path, browse)), field('Name', name)),
    h('div.grid.grid-2', field('Who can open it', newWho, 'New shares start private: only the people you tick (and you).'), field('What they can do', mode)),
    newPick,
    h('div.row.end', addBtn));
}
