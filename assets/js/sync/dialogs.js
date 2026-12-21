// The popups on the files page: space, sharing a folder or a file, and older versions.
import { filesApi } from '../api.js';
import { clear, confirmDialog, errorBox, h, icon, loading, selectInput, switchInput, toast } from '../ui.js';
import { fmtDate, gbText } from './shared.js';

const STATUS_TEXT = { pending: 'Waiting for the owner', approved: 'Approved', denied: 'Not approved', cancelled: 'Cancelled' };

export async function spaceDialog() {
  let info;
  try { info = await filesApi('reqget'); } catch (err) { toast(err.message, 'error'); return; }
  const dlg = h('dialog');
  const close = () => { if (dlg.open) dlg.close(); dlg.remove(); };
  dlg.addEventListener('close', () => dlg.remove());
  function draw() {
    const pending = info.requests.find(r => r.status === 'pending');
    const gb = h('input', { type: 'number', min: Math.floor(info.quotaMB / 1024) + 1, max: Math.floor(info.maxMB / 1024), step: 1, value: Math.floor(info.quotaMB / 1024) + 5, 'aria-label': 'Total space you need in GB' });
    const reason = h('textarea', { rows: 3, maxlength: 500, placeholder: 'What do you need the space for?', 'aria-label': 'Reason' });
    const send = h('button.btn.primary', { type: 'submit' }, 'Send request');
    const history = info.requests.length ? h('div.stack', { style: { marginTop: '12px', gap: '6px' } },
      h('strong.small', 'Your requests'),
      ...info.requests.map(r => h('div.small',
        h('span.badge' + (r.status === 'approved' ? '.ok' : r.status === 'pending' ? '.accent' : ''), STATUS_TEXT[r.status] || r.status), ' ',
        `${gbText(r.requestedMB)} asked on ${new Date(r.created).toLocaleDateString()}`,
        r.status === 'approved' && r.grantedMB ? `, you got ${gbText(r.grantedMB)}` : '',
        r.note ? h('div.muted', `Owner's note: ${r.note}`) : null))) : null;
    clear(dlg,
      h('h2', 'More space'),
      h('p.muted', `You have ${gbText(info.quotaMB)} now. The owner sees your request with your Discord name and ID, and can give you more.`),
      pending
        ? h('div.notice', `Your request for ${gbText(pending.requestedMB)} is waiting for the owner.`,
            h('div.row', { style: { marginTop: '8px' } }, h('button.btn.sm.danger', { type: 'button', onclick: async (e) => {
              e.currentTarget.disabled = true;
              try { info = await filesApi('reqcancel'); toast('Request cancelled'); draw(); } catch (err) { toast(err.message, 'error'); e.currentTarget.disabled = false; }
            } }, 'Cancel request')))
        : h('form', { onsubmit: async (e) => {
            e.preventDefault();
            send.disabled = true;
            try { info = await filesApi('reqsend', { gb: Number(gb.value), reason: reason.value }); toast('Request sent to the owner'); draw(); } catch (err) { toast(err.message, 'error'); send.disabled = false; }
          } },
          h('label.field', h('span.lbl', 'Total space you need (GB)'), gb),
          h('label.field', h('span.lbl', 'Why'), reason),
          h('div.row.end', send)),
      history,
      h('div.row.end', { style: { marginTop: '12px' } }, h('button.btn', { type: 'button', onclick: close }, 'Close')));
  }
  draw();
  document.body.append(dlg);
  dlg.showModal();
}

// ---------- share one folder (people by Discord or Forge ID, or a link with an optional passcode) ----------
export async function shareDialog(share, dirPath, status) {
  let info;
  try { info = await filesApi('shareget', { share: share.id, path: dirPath }); } catch (err) { toast(err.message, 'error'); return; }
  const name = dirPath.split('/').pop();
  let f = info.share, shown = null, passOn = false;
  const makePasscode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; const b = crypto.getRandomValues(new Uint8Array(10)); const c = [...b].map(x => A[x % A.length]).join(''); return `${c.slice(0, 5)}-${c.slice(5)}`; };
  const copyText = async (text, what) => { try { await navigator.clipboard.writeText(text); toast(`${what} copied`); } catch { toast('Copy failed, select it by hand', 'error'); } };
  const dlg = h('dialog.fs-share');
  const body = h('div');
  dlg.append(body);
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  draw();

  async function save(change, okText = 'Saved') {
    try { const r = await filesApi('sharesave', { share: share.id, path: dirPath, ...change }); f = r.share; if (r.shown) shown = r.shown; else if (change.link === false) shown = null; if (change.link === false) passOn = false; toast(okText); draw(); }
    catch (err) { toast(err.message, 'error'); draw(); }
  }

  function draw() {
    const editable = !f || f.canEdit;
    const linkUrl = f?.link ? `${location.origin}/#/s/${f.link.token}` : '';
    const idBox = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'Discord or Forge ID', maxlength: 20, 'aria-label': 'Discord or Forge ID' });
    const nameBox = h('input', { type: 'text', placeholder: 'Name (optional)', maxlength: 40, 'aria-label': 'Name' });
    const passBox = h('input', { type: 'text', autocomplete: 'off', placeholder: 'Type your own passcode', maxlength: 100, 'aria-label': 'Link passcode' });
    clear(body,
      h('h2', `Share "${name}"`),
      info.inside ? h('div.notice', `This folder is already inside "${info.inside.path}", which is shared${info.inside.by ? ' by ' + info.inside.by : ''}.`) : null,
      !editable ? h('div.notice.warn', `${f.by || 'Someone else'} shared this folder. Only they (or the owner) can change it.`) : null,
      h('p.small.muted', 'People you share with only ever see this folder and what is inside it.'),
      h('label.field', h('span.lbl', 'What can they do?'),
        selectInput([{ value: 'read', label: 'View and download' }, { value: 'write', label: 'View, download and upload' }, { value: 'full', label: 'Full: also rename and delete' }], f?.mode || 'read', { disabled: !editable, onchange: (e) => save({ mode: e.target.value }) })),
      h('h3', 'Public link'),
      h('p.small.muted', 'Anyone who has the link can open this folder, no passcode and no sign-in. Good for things you post openly.'),
      editable ? switchInput(Boolean(f?.link?.public), (on) => save(on ? { link: true, public: true } : { link: false }, on ? 'Public link made. Copy it below.' : 'Public link turned off'), 'Anyone with the link can open it') : null,
      f?.link?.public ? h('div.row.nowrap', h('input', { type: 'text', readOnly: true, value: linkUrl, 'aria-label': 'Public link', onfocus: (e) => e.target.select() }),
        h('button.btn', { type: 'button', onclick: () => copyText(linkUrl, 'Link') }, 'Copy link')) : null,
      h('h3', 'Private: share with a passcode'),
      h('p.small.muted', 'Give someone the link and a passcode you choose. They type it in and can open everything in this folder, including its subfolders. No Discord needed.'),
      editable ? switchInput(passOn || Boolean(f?.link), (on) => {
        if (on) { passOn = true; draw(); return; }
        passOn = false;
        if (f?.link) save({ link: false }, 'Passcode sharing turned off'); else draw();
      }, 'Share this folder with a passcode') : null,
      (passOn || (f?.link && !f.link.public)) ? h('div.fs-linkbox',
        f?.link ? h('div.row.nowrap', h('input', { type: 'text', readOnly: true, value: linkUrl, 'aria-label': 'Share link', onfocus: (e) => e.target.select() }),
          h('button.btn', { type: 'button', onclick: () => copyText(linkUrl, 'Link') }, 'Copy link')) : null,
        f?.link && !f.link.hasPass && !f.link.public ? h('div.notice.warn', 'This old link has no passcode, so anyone with it gets in. Set a passcode now.') : null,
        editable ? h('label.field', h('span.lbl', f?.link ? 'Change the passcode' : 'Choose a passcode (4 or more characters)'),
          h('div.row.nowrap', passBox, h('button.btn', { type: 'button', onclick: () => { passBox.value = makePasscode(); passBox.select(); } }, icon('key'), 'Generate'))) : null,
        editable ? h('div.row', h('button.btn.primary', { type: 'button', onclick: () => {
          const code = passBox.value.trim();
          if (code.length < 4) return toast('Type a passcode of 4 or more characters, or press Generate', 'error');
          save(f?.link ? { linkPass: code } : { link: true, linkPass: code }, f?.link ? 'Passcode changed. The old one stopped working.' : 'Shared. Send them the link and the passcode.');
        } }, f?.link ? 'Change passcode' : 'Share with passcode')) : null,
        f?.link ? h('p.small.muted', 'Passcodes are stored scrambled, so the current one can not be shown again. Changing it works straight away: the old one stops working and people already in are signed out. Copy the link and send the passcode yourself.') : null) : null,
      h('h3', 'Private: share with specific people'),
      f && f.people.length ? h('div.table-wrap.stack', h('table', h('tbody', f.people.map(p => h('tr',
        h('td', p.label || '', h('div.small.muted.fs-path', p.id)),
        h('td', editable ? h('button.btn.sm.danger', { type: 'button', 'aria-label': `Remove ${p.label || p.id}`, onclick: () => save({ people: f.people.filter(x => x.id !== p.id) }, 'Removed') }, icon('trash')) : null)))))) : h('p.small.muted', 'Nobody yet.'),
      editable ? h('div.row.nowrap', idBox, nameBox, h('button.btn.primary', { type: 'button', onclick: () => {
        if (!idBox.value.trim()) return;
        save({ people: [...(f?.people || []), { id: idBox.value.trim(), label: nameBox.value.trim() }] }, 'Added');
      } }, 'Add')) : null,
      h('p.small.muted', 'Type their Forge ID (on their Account page) or Discord ID (Developer Mode on, right-click them, Copy User ID). They sign in and the folder shows up under "Shared with you".'),
      h('div.row.end', { style: { marginTop: '16px' } },
        f && editable ? h('button.btn.danger', { type: 'button', onclick: async () => {
          if (!await confirmDialog('Stop sharing this folder?', 'Nobody will be able to open it through sharing any more. The files stay where they are.', 'Stop sharing')) return;
          try { await filesApi('shareoff', { share: share.id, path: dirPath }); toast('Stopped sharing'); dlg.close(); } catch (err) { toast(err.message, 'error'); }
        } }, 'Stop sharing') : null,
        h('button.btn.primary', { type: 'button', onclick: () => dlg.close() }, 'Done')));
  }
}

// ---------- share one file by link, with a typed or generated passcode ----------
export async function fileShareDialog(share, filePath) {
  let info;
  try { info = await filesApi('flget', { share: share.id, path: filePath }); } catch (err) { toast(err.message, 'error'); return; }
  const name = filePath.split('/').pop();
  let L = info.link, shown = null;
  const dlg = h('dialog.fs-share');
  const body = h('div');
  dlg.append(body);
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  draw();
  const copy = async (text, what) => { try { await navigator.clipboard.writeText(text); toast(`${what} copied`); } catch { toast('Copy failed, select it by hand', 'error'); } };
  async function save(change, okText = 'Saved') {
    try { const r = await filesApi('flsave', { share: share.id, path: filePath, ...change }); L = r.link; if (r.shown) shown = r.shown; toast(okText); }
    catch (err) { toast(err.message, 'error'); }
    draw();
  }
  function draw() {
    const url = L ? `${location.origin}/#/s/${L.token}` : '';
    const passBox = h('input', { type: 'text', autocomplete: 'off', placeholder: L?.hasPass ? 'Type a new passcode' : 'Type your own passcode', maxlength: 100, 'aria-label': 'Passcode' });
    const maxBox = h('input', { type: 'number', min: 0, max: 100000, value: L?.maxDownloads || 0, 'aria-label': 'Download limit' });
    const exp = L?.expires ? `Expires ${new Date(L.expires).toLocaleString()}` : 'Never expires';
    clear(body,
      h('h2', `Share "${name}"`),
      h('p.small.muted', 'Anyone with the link can download just this one file. Add a passcode so only people you tell can open it.'),
      switchInput(Boolean(L), async (on) => {
        if (on) await save({}, 'Link created');
        else { try { await filesApi('floff', { share: share.id, path: filePath }); L = null; shown = null; toast('Link turned off'); } catch (err) { toast(err.message, 'error'); } draw(); }
      }, 'Share this file by link'),
      L ? h('div.fs-linkbox',
        h('div.row.nowrap', h('input', { type: 'text', readOnly: true, value: url, 'aria-label': 'Share link', onfocus: (e) => e.target.select() }),
          h('button.btn', { type: 'button', onclick: () => copy(url, 'Link') }, 'Copy')),
        h('h3', 'Passcode'),
        shown ? h('div.notice', h('strong', 'Passcode: '), h('code', shown), ' ',
          h('button.btn.sm', { type: 'button', onclick: () => copy(shown, 'Passcode') }, 'Copy'),
          h('div.small.muted', 'Shown only now. Write it down or copy it, it can not be looked up later (you can always make a new one).')) : null,
        h('p.small.muted', L.hasPass ? 'This link needs a passcode.' : 'No passcode: anyone who has the link can download it.'),
        h('div.row.nowrap', passBox, h('button.btn', { type: 'button', onclick: () => { if (!passBox.value.trim()) return toast('Type a passcode first (4 characters or more)', 'error'); shown = null; save({ pass: passBox.value }, 'Passcode set'); } }, 'Set my passcode')),
        h('div.row', h('button.btn.primary', { type: 'button', onclick: () => save({ generate: true }, 'New passcode made') }, icon('key'), 'Generate a passcode'),
          L.hasPass ? h('button.btn', { type: 'button', onclick: () => { shown = null; save({ pass: '' }, 'Passcode removed'); } }, 'Remove passcode') : null),
        h('div.row', h('button.btn', { type: 'button', onclick: () => save({ maxDownloads: 1, reset: true }, 'One-time link: it stops working after one download') }, icon('download'), 'Make it a one-time download'),
          L.maxDownloads === 1 ? h('span.badge.accent', L.downloads ? 'Used' : 'One-time') : null),
        h('h3', 'Limits'),
        h('label.field', h('span.lbl', `Expiry (${exp})`), selectInput([
          { value: '', label: 'Keep as it is' }, { value: '0', label: 'Never expires' }, { value: '1', label: 'In 1 hour' }, { value: '24', label: 'In 1 day' }, { value: '168', label: 'In 7 days' }, { value: '720', label: 'In 30 days' }
        ], '', { onchange: (e) => { if (e.target.value !== '') save({ hours: Number(e.target.value) }, 'Expiry saved'); } })),
        h('label.field', h('span.lbl', `Download limit (0 = unlimited, used ${L.downloads})`), h('div.row.nowrap', maxBox, h('button.btn', { type: 'button', onclick: () => save({ maxDownloads: Number(maxBox.value) || 0 }, 'Limit saved') }, 'Save')))) : null,
      h('div.row.end', { style: { marginTop: '16px' } }, h('button.btn.primary', { type: 'button', onclick: () => dlg.close() }, 'Done')));
  }
}

// ---------- version history of one file ----------
export async function historyDialog(share, filePath, name, refresh, relock) {
  const dl = (n) => `/files/dl?share=${encodeURIComponent(share.id)}&path=${encodeURIComponent(filePath)}&version=${n}`;
  const fmtS = (n) => { if (!n) return '0 B'; const u = ['B', 'KB', 'MB', 'GB', 'TB']; const i = Math.min(4, Math.floor(Math.log(n) / Math.log(1024))); return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${u[i]}`; };
  const dlg = h('dialog.fs-history');
  const body = h('div', loading());
  dlg.append(body);
  dlg.addEventListener('close', () => { dlg.remove(); refresh(); });
  document.body.append(dlg);
  dlg.showModal();
  await load();

  async function load() {
    let d;
    try { d = await filesApi('versions', { share: share.id, path: filePath }); }
    catch (err) { if (err.status === 401) { dlg.close(); return relock(); } clear(body, errorBox(err)); return; }
    const rows = d.versions.map(x => {
      const note = h('input', { type: 'text', value: x.note, placeholder: d.canWrite ? 'Add a note (what changed?)' : '', maxlength: 200, readOnly: !d.canWrite, 'aria-label': `Note for version ${x.n}` });
      if (d.canWrite) note.addEventListener('change', async () => { try { await filesApi('vnote', { share: share.id, path: filePath, n: x.n, note: note.value }); toast('Note saved'); } catch (err) { toast(err.message, 'error'); } });
      const sha = x.sha ? h('button.fs-sha', { type: 'button', title: `SHA-256 ${x.sha} (click to copy)`, onclick: async () => { try { await navigator.clipboard.writeText(x.sha); toast('SHA-256 copied'); } catch { toast(x.sha); } } }, x.sha.slice(0, 10)) : h('span.small.muted', 'no hash');
      return h('div.fs-ver' + (x.current ? '.current' : ''),
        h('div.row.between',
          h('div', h('strong', `v${x.n}`), x.current ? h('span.badge.ok', { style: { marginLeft: '8px' } }, 'current') : null, !x.kept ? h('span.badge.warn', { style: { marginLeft: '8px' } }, 'cleaned up') : null),
          h('span.small.muted', `${fmtS(x.size)} · ${fmtDate(x.at)}${x.by ? ' · ' + x.by : ''}`)),
        h('div.row.nowrap', note, sha),
        h('div.row.fs-vact',
          x.kept ? h('a.btn.sm', { href: dl(x.n) }, icon('download'), 'Download') : null,
          !x.current && x.kept && d.canWrite ? h('button.btn.sm', { type: 'button', onclick: async (e) => {
            if (!await confirmDialog('Restore this version?', `v${x.n} becomes the newest version. What is there now stays in the history.`, 'Restore', false)) return;
            try { const r = await filesApi('restore', { share: share.id, path: filePath, n: x.n }); toast(`Restored as v${r.version}`); await load(); } catch (err) { toast(err.message, 'error'); }
          } }, icon('restore'), 'Restore') : null,
          !x.current && d.canDelete ? h('button.btn.sm.danger', { type: 'button', 'aria-label': `Delete version ${x.n}`, onclick: async () => {
            if (!await confirmDialog('Delete this version?', `v${x.n} of "${name}" is removed for good.`, 'Delete')) return;
            try { await filesApi('vdelete', { share: share.id, path: filePath, n: x.n }); toast('Version deleted'); await load(); } catch (err) { toast(err.message, 'error'); }
          } }, icon('trash')) : null));
    });
    clear(body,
      h('h2', `History of "${name}"`),
      h('p.small.muted', d.versioning
        ? `Uploading a file with the same name adds a new version. The last ${d.keep} older versions are kept${d.keep !== d.keepBig ? `, or only ${d.keepBig} when the file is over ${d.bigMB >= 1024 ? d.bigMB / 1024 + ' GB' : d.bigMB + ' MB'}` : ''}. Older ones are cleaned up to save space.`
        : 'Versioning is switched off, so nothing new is being kept.'),
      h('div.fs-vers', rows),
      h('div.row.end', h('button.btn.primary', { type: 'button', onclick: () => dlg.close() }, 'Done')));
  }
}
