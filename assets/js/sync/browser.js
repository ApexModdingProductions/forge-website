// Browsing one shared folder: open, upload, rename, delete.
import { filesApi } from '../api.js';
import { add, clear, confirmDialog, errorBox, h, icon, toast } from '../ui.js';
import { fileShareDialog, historyDialog, shareDialog, spaceDialog } from './dialogs.js';
import { MODE_LABEL, TEXT_EXT, encPath, fmtDate, fmtSize, joinPath, promptName } from './shared.js';
import { collectEntries, uploadFile } from './upload.js';

// ---------- browser ----------
export async function browser(body, status, share, dirPath, current, relock) {
  const canWrite = share.mode === 'write' || share.mode === 'full';
  const canFull = share.mode === 'full';
  const here = (p) => `#/files/${encodeURIComponent(share.id)}${p ? '/' + encPath(p) : ''}`;
  const dl = (p) => `/files/dl?share=${encodeURIComponent(share.id)}&path=${encodeURIComponent(p)}`;
  const fail = (err) => { if (err.status === 401) relock(); else toast(err.message, 'error'); };

  let data;
  try { data = await filesApi('list', { share: share.id, path: dirPath }); } catch (err) {
    if (err.status === 401) return relock();
    clear(body, errorBox(err));
    return;
  }
  if (!current()) return;
  if (data.share) Object.assign(share, { name: data.share.name, mode: data.share.mode });

  const segs = data.path ? data.path.split('/') : [];
  const crumbs = h('nav.fs-crumbs', { 'aria-label': 'Folder path' },
    h('a', { href: '#/files' }, 'All files'), ' / ',
    h('a', { href: here('') }, share.name),
    segs.map((s, i) => [' / ', h('a', { href: here(segs.slice(0, i + 1).join('/')) }, s)]));

  const refresh = () => browser(body, status, share, dirPath, current, relock);

  const progress = h('div.fs-progress', { hidden: true });
  const asItems = (files) => files.map(f => ({ file: f, rel: f.webkitRelativePath || f.name }));
  const fileInput = h('input', { type: 'file', multiple: true, hidden: true, onchange: () => { startUploads(asItems([...fileInput.files])); fileInput.value = ''; } });
  const folderInput = h('input', { type: 'file', multiple: true, hidden: true, webkitdirectory: true, onchange: () => { startUploads(asItems([...folderInput.files])); folderInput.value = ''; } });

  async function startUploads(files) { // files: [{ file, rel }], rel = path inside what was dropped, e.g. "My folder/src/a.js"
    if (!files.length) return;
    progress.hidden = false;
    let okCount = 0, versioned = 0;
    for (const { file: f, rel } of files) {
      const relSegs = String(rel || f.name).split('/').filter(Boolean);
      relSegs.pop();
      const target = joinPath(data.path, relSegs.join('/'));
      const bar = h('div.fs-bar', h('span'));
      const row = h('div.fs-prog-row', h('span.small', `${relSegs.length ? relSegs.join('/') + '/' : ''}${f.name} (${fmtSize(f.size)})`), bar);
      add(progress, row);
      try {
        const r = await uploadFile(f, share.id, target, (pct) => { bar.firstChild.style.width = `${pct}%`; });
        bar.firstChild.style.width = '100%'; row.classList.add('done'); okCount++;
        if (r.replaced) { versioned++; row.append(h('span.small.muted', `Saved as version ${r.version} (the older one is kept)`)); }
      } catch (err) {
        row.classList.add('bad'); row.append(h('span.small', err.message));
        if (err.status === 401) return relock();
      }
    }
    if (okCount) toast(`Uploaded ${okCount} file${okCount === 1 ? '' : 's'}${versioned ? `, ${versioned} as a new version` : ''}`);
    setTimeout(refresh, okCount === files.length ? 600 : 2500);
  }

  const usage = h('span.badge', 'Space: …');
  if (share.id === 'home') filesApi('usage').then(u => { usage.textContent = !u.quotaMB ? `Space: ${fmtSize(u.usedBytes)} · no limit` : `Space: ${fmtSize(u.usedBytes)} of ${u.quotaMB >= 1024 ? (u.quotaMB / 1024).toFixed(u.quotaMB % 1024 ? 1 : 0) + ' GB' : u.quotaMB + ' MB'}`; }).catch(() => { usage.hidden = true; });
  const toolbar = h('div.row.fs-tools',
    canWrite ? h('button.btn.primary', { type: 'button', onclick: () => fileInput.click() }, icon('upload'), 'Upload files') : null,
    canWrite ? h('button.btn', { type: 'button', title: 'Upload a whole folder, keeping its structure', onclick: () => folderInput.click() }, icon('upload'), 'Upload folder') : null,
    canWrite ? h('button.btn', { type: 'button', onclick: newFolder }, icon('plus'), 'New folder') : null,
    h('a.btn', { href: dl(data.path), title: 'Download this whole folder as a .zip' }, icon('download'), 'Download folder (.zip)'),
    status.canShare && (share.id === 'storage' || share.id === 'home') && data.path ? h('button.btn', { type: 'button', onclick: () => shareDialog(share, data.path, status) }, icon('link'), 'Share this folder') : null,
    share.id === 'home' ? usage : null,
    share.id === 'home' && status.canAsk ? h('button.btn.sm', { type: 'button', onclick: () => spaceDialog() }, icon('plus'), 'Ask for more space') : null,
    h('span.badge' + (canFull ? '.warn' : canWrite ? '.accent' : ''), MODE_LABEL[share.mode]));

  async function newFolder() {
    const name = await promptName('New folder', 'Folder name', '');
    if (!name) return;
    try { await filesApi('mkdir', { share: share.id, path: data.path, name }); toast('Folder created'); refresh(); } catch (err) { fail(err); }
  }

  // Share from my own folders, the drop box, my Backups (not the locked encrypted ones), or a team project I may edit.
  const lockedBackup = share.id === 'backup' && data.entries.some(e => e.name === 'forge-backup.json');
  const canShareHere = !lockedBackup && (status.canShare && (share.id === 'storage' || share.id === 'home') || share.id === 'backup' || (share.scoped && share.mode === 'full'));
  const rows = data.entries.map(e => {
    const full = joinPath(data.path, e.name);
    const name = e.dir
      ? h('a.fs-name', { href: here(full) }, icon('folder'), e.name)
      : h('span.fs-name', icon('file'), e.name, e.v ? h('span.badge.accent.fs-vbadge', { title: `${e.vcount} versions` }, `v${e.v}`) : null);
    const actions = h('div.row.fs-actions',
      !e.dir && TEXT_EXT.test(e.name) && e.size < 20 * 1024 * 1024 ? h('button.btn.ghost.sm', { type: 'button', onclick: () => view(full, e) }, 'View') : null,
      !e.dir ? h('button.btn.ghost.sm', { type: 'button', title: 'Version history', 'aria-label': `History of ${e.name}`, onclick: () => historyDialog(share, full, e.name, refresh, relock) }, icon('clock'), e.vcount ? `History (${e.vcount})` : 'History') : null,
      e.dir && canShareHere ? h('button.btn.ghost.sm', { type: 'button', title: 'Share this folder with people or a link', 'aria-label': `Share ${e.name}`, onclick: () => shareDialog(share, full, status) }, icon('link'), 'Share') : null,
      !e.dir && canShareHere ? h('button.btn.ghost.sm', { type: 'button', title: 'Share this file with a link and passcode', 'aria-label': `Share ${e.name}`, onclick: () => fileShareDialog(share, full) }, icon('link'), 'Share') : null,
      h('a.btn.ghost.sm', { href: dl(full), title: e.dir ? 'Download as .zip' : 'Download', 'aria-label': `Download ${e.name}` }, icon('download'), e.dir ? '.zip' : null),
      canFull ? h('button.btn.ghost.sm', { type: 'button', title: 'Rename', 'aria-label': `Rename ${e.name}`, onclick: async () => {
        const n = await promptName('Rename', 'New name', e.name);
        if (!n || n === e.name) return;
        try { await filesApi('rename', { share: share.id, path: full, name: n }); toast('Renamed'); refresh(); } catch (err) { fail(err); }
      } }, icon('edit')) : null,
      canFull ? h('button.btn.ghost.sm.danger', { type: 'button', title: 'Delete', 'aria-label': `Delete ${e.name}`, onclick: async () => {
        if (!await confirmDialog(`Delete ${e.dir ? 'folder' : 'file'}?`, `"${e.name}"${e.dir ? ' and everything inside it' : ''} will be deleted from the owner's computer. This cannot be undone.`, 'Delete')) return;
        try { await filesApi('delete', { share: share.id, path: full }); toast('Deleted'); refresh(); } catch (err) { fail(err); }
      } }, icon('trash')) : null);
    return h('tr', h('td', name), h('td.fs-num', e.dir ? '' : fmtSize(e.size)), h('td.fs-date', fmtDate(e.mtime)), h('td', actions));
  });

  async function view(full, e) {
    try {
      const r = await filesApi('read', { share: share.id, path: full });
      const dlg = h('dialog.fs-view',
        h('h2', e.name),
        r.binary ? h('p.muted', 'This file is not plain text. Download it to open it.') : h('pre', r.text),
        r.truncated ? h('p.small.muted', `Showing the first 256 KB of ${fmtSize(r.size)}.`) : null,
        h('div.row.end', h('a.btn', { href: dl(full) }, icon('download'), 'Download'), h('button.btn.primary', { type: 'button', onclick: () => dlg.close() }, 'Close')));
      dlg.addEventListener('close', () => dlg.remove());
      document.body.append(dlg);
      dlg.showModal();
    } catch (err) { fail(err); }
  }

  const drop = h('div.fs-drop', { hidden: !canWrite }, icon('upload'), 'Drop files or whole folders here to upload',
    h('span.small.muted', `Up to ${status.maxUploadMB} MB each. A file with the same name becomes a new version and the older one is kept.`));
  // Properties (not addEventListener) so a refresh replaces the handlers instead of stacking them.
  const over = (on) => drop.classList.toggle('over', on);
  body.ondragenter = body.ondragover = canWrite ? (e) => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); over(true); } } : null;
  body.ondragleave = canWrite ? (e) => { if (!body.contains(e.relatedTarget)) over(false); } : null;
  body.ondrop = canWrite ? (e) => {
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault(); over(false);
    // Entries must be grabbed right now (they are gone after this event); folders are then walked.
    const entries = [...(e.dataTransfer.items || [])].map(i => (i.kind === 'file' && i.webkitGetAsEntry ? i.webkitGetAsEntry() : null)).filter(Boolean);
    const plain = [...e.dataTransfer.files];
    if (!entries.length) return startUploads(asItems(plain));
    collectEntries(entries).then(list => startUploads(list)).catch(() => startUploads(asItems(plain)));
  } : null;

  clear(body,
    h('div.page-head', h('div', h('h1', share.name), crumbs)),
    toolbar, fileInput, folderInput, progress,
    h('div.card.fs-list',
      rows.length
        ? h('div.table-wrap.stack', h('table', h('thead', h('tr', h('th', 'Name'), h('th.fs-num', 'Size'), h('th', 'Modified'), h('th', ''))), h('tbody', rows)))
        : h('div.empty', h('h3', 'This folder is empty'), canWrite ? h('p', 'Upload something with the button above, or drop files here.') : null,
          status.canShare && (share.id === 'storage' || share.id === 'home') && !data.path ? h('p.small.muted', share.id === 'home' ? 'This is your own space. Create folders here, upload into them, and press "Share this folder" inside one to give people or a link access to just that folder.' : 'Tip: create a folder, open it, then press "Share this folder" to give people or a link access to just that folder.') : null),
      data.truncated ? h('p.small.muted', 'Only the first 5,000 items are shown.') : null),
    drop);
}
