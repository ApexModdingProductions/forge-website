// Where files are stored: the drives, moving the main one, and the folder picker (only the owner).
import { filesAdmin } from '../../api.js';
import { busy, clear, confirmDialog, errorBox, field, h, icon, loading, selectInput, toast } from '../../ui.js';
import { spaceBar } from './shared.js';

// ---------- folder picker ----------
export function pickFolder(start) {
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

/** Several drives: where people's files live, and drives that keep a second copy of everything. */
export function drivesCard(page) {
  if (!page.data.canMoveStorage) return h('span');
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

/** Virus check, no-run lock and guard of the file storage. */
export function safetyCard(page) {
  const s = page.data.safety;
  if (!s || !s.windows) return h('span');
  const row = (ok, name, text) => h('p', h('strong', `${ok ? 'On' : 'NOT WORKING'}: `), `${name}. `, h('span.muted', text));
  const scanOk = s.scan.installed && s.scan.working !== false;
  return h('div.card',
    h('h2', 'File safety'),
    row(scanOk, 'Virus check', scanOk ? `Windows Defender checks every upload before it is saved, and everything stored once a day. ${s.scan.checked} checked, ${s.scan.stopped} stopped since the website started.`
      : 'Windows Defender does not answer. Programs, scripts and archives can not be uploaded until it does.'),
    row(s.locked, 'No-run lock', 'Windows refuses to start programs from the storage folders.'),
    row(s.guard, 'Guard', `Anything that still starts from there is shut down and deleted at once. ${s.stopped} stopped since the website started.`));
}

/** Lock the hosting PC (only its owner; only locking: the lock comes off on that PC alone). */
export function lockCard(page) {
  if (!page.data.pcLock) return h('span');
  const box = h('div');
  const card = h('div.card', h('h2', 'Lock the hosting PC'), box);
  const again = () => setTimeout(async () => {
    if (!card.isConnected) return;
    let v = null;
    try { v = await filesAdmin('pclock'); } catch {} // the website is off while it locks
    if (v) { page.data.pcLock = v; paint(v); } else { paint(null); }
  }, 4000);
  const problem = (last) => h('div.notice.warn', h('strong', last.state === 'refused' ? 'Not locked. ' : 'The lock did not work. '), last.text);
  function paint(v) {
    if (v && v.locked) {
      const note = v.last && v.last.state === 'done' && v.last.text;
      clear(box, h('p', h('strong', 'On: '), 'the website is locked in. It can open its own data and the file storage, and nothing else on that PC or in your network.'),
        note ? h('div.notice.warn', note) : null,
        h('p.small.muted', 'Start and Stop for the bots keep working. To take the lock off, run UNLOCK.bat in the FORGE website\\lockdown folder on that PC. That can not be done from here, so nobody else can do it either.'));
      return;
    }
    const busyNow = page.lockSince && Date.now() - page.lockSince < 15 * 60_000 && !(v && v.last && ['refused', 'failed'].includes(v.last.state));
    if (busyNow) {
      clear(box, v && v.last && v.last.state === 'asking'
        ? h('div.notice', h('strong', 'Now click Yes on the hosting PC. '), 'Windows asks there whether PowerShell may make changes. If you do not see it, click the flashing shield in the taskbar.')
        : h('div.notice', h('strong', 'Locking. '), 'The website goes off for a few minutes. Leave this page open: it shows when it is done.'));
      again();
      return;
    }
    const go = h('button.btn.primary', { type: 'button', onclick: async () => {
      if (!await confirmDialog('Lock the hosting PC?', 'The website goes off for a few minutes. Someone has to click Yes on the screen of the hosting PC. Remote Desktop is turned off there. Move the storage to its final drive first: a new drive needs the lock again.', 'Lock it', false)) return;
      go.disabled = true;
      try { const v = await filesAdmin('pclockstart'); page.data.pcLock = v; page.lockSince = Date.now(); paint(v); } catch (e) { go.disabled = false; toast(e.message, 'error'); }
    } }, icon('lock'), 'Lock the PC');
    clear(box, v && v.last && ['refused', 'failed'].includes(v.last.state) ? problem(v.last) : null,
      h('p', h('strong', 'Off. '), 'With the lock on, the website runs in its own closed Windows account. Even if someone broke into it, they could not reach your other files, the bots or your network.'),
      h('p.small.muted', 'You need to be able to click Yes on that PC. If anything goes wrong, everything is put back.'),
      h('div.row.end', go));
  }
  paint(page.data.pcLock);
  return card;
}

export function storageCard(page) {
  if (!page.data.canMoveStorage) return h('span'); // only the main owner chooses folders and sees where they are
  const GB = (b) => (b / 1073741824).toFixed(b >= 10737418240 ? 0 : 1) + ' GB';
  const card = h('div.card', h('h2', 'Move the main drive'));
  const m = page.data.move || {};
  card.append(h('p.muted', 'Where the host PC keeps every file: Uploads, member folders, old versions and Forge Sync backups. This moves the whole main drive to another place; to add more drives, use Storage drives above.'),
    h('p.small', 'Now stored in: ', h('code', m.current || page.data.storageParent || 'the website data folder')));
  const box = h('div');
  const paint = (st) => {
    clear(box);
    if (st.running) {
      const pct = st.total ? Math.round((st.copied / st.total) * 100) : 0;
      box.append(h('p', `Moving to ${st.to}: ${st.filesDone} of ${st.files} files, ${GB(st.copied)} of ${GB(st.total)} (${pct}%)`),
        h('div', { style: { height: '8px', background: 'var(--line, #333)', borderRadius: '99px', overflow: 'hidden' } }, h('div', { style: { width: pct + '%', height: '100%', background: '#e5432e', transition: 'width .4s' } })),
        h('p.small.muted', 'Changes to files are paused until it finishes. Downloads keep working. If the website restarts, the move goes on by itself.'));
      setTimeout(() => filesAdmin('storagemovestatus').then(paint).catch(() => setTimeout(() => paint(st), 3000)), 1000);
      return;
    }
    if (st.error) box.append(h('p', { style: { color: '#ff6b8f' } }, 'The last move stopped: ' + st.error + ' Nothing was switched; the files are still in ' + st.from + '.'));
    if (st.leftovers) box.append(h('p.small.muted', 'Files an earlier, unfinished move had left there were put aside in ', h('code', st.leftovers), '. Forge does not use them; you can delete that folder.'));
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
