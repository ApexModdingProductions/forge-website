// Forge File Sharing: the public page. Passcode first, then browse / upload / download shared folders.
import { filesApi, state } from './api.js';
import { siteUrl } from './sites.js';
import { addGoogle, googleButton, isGoogleAccount, discordButton, accountMenu, discordMark, withHomeUp } from './account.js';
import { h, add, clear, icon, loading, toast, confirmDialog, errorBox, switchInput, selectInput } from './ui.js';
import { ownerButton } from './botkit.js';

/** Before the Forge Sync installer downloads: tell people about the Windows SmartScreen screen (the installer is not code-signed yet). */
function downloadSync(e) {
  if (e) e.preventDefault();
  const start = () => {
    const a = h('a', { href: '/downloads/ForgeSyncSetup.exe', download: 'Forge Sync Setup.exe' }); document.body.append(a); a.click(); a.remove();
    // They downloaded the app: the big welcome page is done for good.
    markLandingSeen(); if (landingDone) { const d = landingDone; landingDone = null; d(); }
  };
  const step = (n, title, text) => h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start', margin: '10px 0' } },
    h('b', { style: { flex: 'none', width: '26px', height: '26px', borderRadius: '50%', background: '#e5432e', color: '#fff', display: 'grid', placeItems: 'center', fontSize: '13px' } }, String(n)),
    h('div', h('b', title), h('div.muted', { style: { fontSize: '13px' } }, text)));
  const fake = h('div', { style: { background: '#0b5394', color: '#fff', borderRadius: '8px', padding: '14px 16px', margin: '12px 0', fontFamily: 'Segoe UI, sans-serif' } },
    h('div', { style: { fontSize: '18px', marginBottom: '6px' } }, 'Windows protected your PC'),
    h('div', { style: { fontSize: '12px', opacity: '.85' } }, 'Microsoft Defender SmartScreen prevented an unrecognized app from starting…'),
    h('div', { style: { fontSize: '12px', textDecoration: 'underline', marginTop: '6px' } }, 'More info'),
    h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px' } },
      h('span', { style: { border: '2px solid #fff', padding: '4px 14px', fontSize: '12px' } }, 'Run anyway'),
      h('span', { style: { border: '1px solid #ffffff88', padding: '4px 14px', fontSize: '12px', opacity: '.7' } }, 'Don\'t run')));
  const dlg = h('dialog', { style: { maxWidth: '520px' } },
    h('h2', 'Heads up: Windows will show a warning'),
    h('p.muted', 'When you open the installer, Windows shows a blue "Windows protected your PC" screen. That is only because we have not paid for a code-signing certificate yet. The app is safe, and it comes straight from this website.'),
    fake,
    step(1, 'Click "More info"', 'The small underlined link under the message.'),
    step(2, 'Click "Run anyway"', 'The button appears after step 1. You only do this once: updates inside the app never show it.'),
    h('p.muted', { style: { fontSize: '13px' } }, 'Rather skip the warning completely? Use the one-line PowerShell install shown on the Forge Sync page.'),
    h('div.row.end',
      h('button.btn', { type: 'button', onclick: () => dlg.close() }, 'Cancel'),
      h('button.btn.primary', { type: 'button', onclick: () => { dlg.close(); start(); } }, icon('download'), 'Got it, download')));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg); dlg.showModal();
}

const MODE_LABEL = { read: 'Read only', write: 'Upload allowed', full: 'Full access' };
const TEXT_EXT = /\.(txt|md|json|js|mjs|ts|css|html?|xml|ya?ml|log|ini|cfg|conf|csv|py|c|h|cpp|cs|java|lua|bat|ps1|sh|toml|sql|enfusion|c4d)$/i;

const fmtSize = (n) => {
  if (!n) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${u[i]}`;
};
const fmtDate = (ms) => new Date(ms).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const joinPath = (a, b) => [a, b].filter(Boolean).join('/');
const encPath = (p) => p.split('/').filter(Boolean).map(encodeURIComponent).join('/');

let token = 0;

// ---------- first visit: a big "download the app" welcome, shown until they download (or skip) once ----------
const LANDING_KEY = 'forge.syncLanding.v1';
const landingSeen = () => { try { return localStorage.getItem(LANDING_KEY) === '1'; } catch { return true; } };
const markLandingSeen = () => { try { localStorage.setItem(LANDING_KEY, '1'); } catch {} };
let landingDone = null; // set while the welcome page is on screen
function landing(done) {
  const feat = (ic, title, text) => h('div.sl-feat', h('span.sl-ic', icon(ic)), h('div', h('b', title), h('p', text)));
  landingDone = done; // closes once the download really starts ("Got it, download" in the popup)
  const go = (e) => downloadSync(e);
  return h('section.sync-landing',
    h('img.sl-logo', { src: '/assets/forge-logo-128.webp', alt: '', width: 96, height: 96 }),
    h('div.sl-eyebrow', 'FORGE SYNC FOR WINDOWS'),
    h('h1', 'Your projects, synced live with your team.'),
    h('p.sl-lead', 'Pick a folder, invite your team by Forge ID or email, and every save shows up on their PC in under a second. Store it on the Forge server, in your own GitHub repositories, or both.'),
    h('div.sl-cta',
      h('a.btn.primary.big', { href: '/downloads/ForgeSyncSetup.exe', onclick: go }, icon('download'), 'Download Forge Sync')),
    h('p.small.muted', 'Free, about 4 MB. Updates itself. Or install from PowerShell with no Windows warning:'),
    h('pre.fs-code.sl-cmd', 'irm https://forgedashboard.org/downloads/install.ps1 | iex'),
    h('div.sl-feats',
      feat('bolt', 'Live sync', 'Saves go up within a second and come down on your teammates\' PCs straight away.'),
      feat('roles', 'Your team', 'Invite people by Forge ID, Discord ID or email as owner, developer or viewer. They accept in their app.'),
      feat('folder', 'GitHub or Forge', 'Full Git history with file locks on GitHub, or simple storage on the Forge server.'),
      feat('game', 'Game engines', 'Add-ons for Enfusion, Unity, Unreal Engine and Godot: the right files ignored and locked.')));
}

/** ctx: { parts: ['files', share?, ...path], legalLinks } */
export async function render(app, ctx) {
  const mine = ++token;
  landingDone = null;
  document.title = 'Forge Sync · Forge';
  const body = h('div.fs-page', loading('Checking…'));
  const lockBtn = h('button.btn.ghost.sm', { type: 'button', hidden: true }, icon('lock'), 'Lock');
  const who = h('span', { hidden: true });
  const side = sidebar(ctx.parts);
  clear(app, h('main.fs-shell',
    h('header.fs-top',
      h('button.fs-menu', { type: 'button', 'aria-label': 'Menu', onclick: () => side.classList.toggle('open') }, icon('menu')),
      // The logo goes to your folders (Forge Sync's home); the small button above it goes to the Forge home page.
      withHomeUp(h('a.brand', { href: '#/files', title: 'Your folders' }, h('img', { src: '/assets/forge-logo-128.webp', alt: '', width: 32, height: 32 }), 'Forge Sync')),
      h('div.fs-top-right', ownerButton(), discordButton(), lockBtn, who)),
    h('div.fs-body', side,
      h('div.fs-main', body, ctx.legalLinks()))));
  side.addEventListener('click', (e) => { if (e.target.closest('a')) side.classList.remove('open'); });
  if (!landingSeen() && ctx.parts[1] !== 'connect') { clear(body, landing(() => render(app, ctx))); return; }

  let status;
  try { status = await filesApi('status'); } catch (err) { clear(body, errorBox(err)); return; }
  if (mine !== token) return;

  if (!status.unlocked) {
    return signIn(body, status, () => render(app, ctx));
  }
  const again = () => render(app, ctx);

  if (status.via === 'passcode') {
    lockBtn.hidden = false;
    lockBtn.onclick = async () => { try { await filesApi('lock'); } catch {} render(app, ctx); };
  } else if (status.user) { clear(who, accountMenu(state.user || status.user)); who.hidden = false; }
  if (status.via !== 'discord') side.querySelectorAll('[data-signed-in]').forEach(a => { a.hidden = true; });
  else storageMeter(side.querySelector('.fs-storage'));
  const relock = () => { toast('Your access ran out. Sign in or enter the passcode again.', 'error'); render(app, ctx); };
  const [shareId, ...pathParts] = ctx.parts.slice(1).map(decodeURIComponent);
  let share = status.shares.find(s => s.id === shareId);
  // a team project (or a folder of my own Backups) opened from the Projects page: the server checks access when listing
  if (!share && status.via === 'discord' && /^(fs_[0-9a-f]+|backup)$/.test(shareId || '')) share = { id: shareId, name: shareId === 'backup' ? 'Backups' : 'Project', mode: 'read', scoped: shareId !== 'backup', fromProjects: true };
  if (shareId === 'projects') return projectsPage(body, status);
  if (shareId === 'dev') return devPage(body, status);
  if (shareId === 'connect') return connectPage(body, pathParts[0] || '');
  if (!share) return shareList(body, status, again);
  await browser(body, status, share, pathParts.join('/'), () => mine === token, relock);
}

// ---------- sign in: Discord first, passcode for temporary guests ----------
function signIn(body, status, done) {
  const here = `/auth/login?next=${encodeURIComponent(location.hash && location.hash.length > 2 ? '/' + location.hash : '/#/files')}`;
  const blocks = [];
  if (status.needsGoogle && !status.blocked) {
    const what = status.needsDiscord ? 'Discord' : 'Google';
    blocks.push(h('div.card.passcode', h('h2', `Link ${what} to use Forge Sync`),
      h('p', `Forge Sync (your own storage, teams and the desktop app) needs both Discord and Google linked to your Forge account. You have ${status.needsDiscord ? 'Google' : 'Discord'}; link ${what} and you're set. It takes a few seconds.`),
      h('p.muted', 'You can still open and download anything someone shares with you by link or passcode.'),
      h('a.btn.primary', { href: '#/account' }, `Link ${what} on your Account page`)));
  } else if (status.blocked) {
    blocks.push(h('div.card.passcode', h('h2', 'Your account is suspended'), h('p', 'You can not use Forge Sync or the Forge server while it is suspended.'), h('a.btn', { href: '#/account' }, 'See why on your Account page')));
  } else if (status.canCreate) {
    blocks.push(createCard(status, done));
  } else if (status.user) {
    blocks.push(h('div.card.passcode', h('h2', 'You are not on the list'),
      h('p', `You are signed in as ${status.user.name}, but the owner has not given this account file access.`),
      h('p.muted', `Send the owner your Forge ID (${status.user.id}) and ask to be added.${status.passcode ? ' Or use a temporary passcode below.' : ''}`)));
  } else {
    blocks.push(h('div.card.passcode', h('h2', 'Sign in'),
      h('p.muted', 'Forge Sync needs both Discord and Google on your Forge account. Sign in with either one.'),
      addGoogle(h('div.login-buttons', h('a.btn.big.discord-login', { href: here }, discordMark(), 'Sign in with Discord')), decodeURIComponent(here.split('next=')[1] || '%2F%23%2Ffiles'))));
  }
  if (status.passcode) blocks.push(passcodeCard(status, done));
  clear(body, h('div.passcode-wrap.stack', blocks));
}

function passcodeCard(status, done) {
  const input = h('input', { type: 'password', autocomplete: 'off', placeholder: 'Passcode', 'aria-label': 'Passcode', maxlength: 100 });
  const msg = h('div.notice.danger', { hidden: true, role: 'alert' });
  const btn = h('button.btn.primary.big', { type: 'submit' }, icon('key'), 'Unlock');
  return h('form.card.passcode', {
    onsubmit: async (e) => {
      e.preventDefault();
      msg.hidden = true;
      btn.disabled = true;
      try { await filesApi('unlock', { code: input.value }); input.value = ''; done(); return; }
      catch (err) { msg.textContent = err.message; msg.hidden = false; input.select(); }
      btn.disabled = false;
    }
  },
  h('h2', 'Temporary access'),
  status.welcome ? h('p', status.welcome) : h('p.muted', 'Have a passcode from the owner? Enter it here.'),
  msg, input, btn);
}


// ---------- share list ----------
/** "Create my storage": makes the person's private folder and reserves their space. */
function createCard(status, done) {
  const gbs = status.unlimited ? 'no limit on' : `${Math.round((status.quotaMB || status.publicQuotaMB) / 102.4) / 10} GB of`;
  const btn = h('button.btn.primary.big', { type: 'button', onclick: async () => {
    btn.disabled = true;
    try { await filesApi('create'); toast('Your storage is ready'); done(); } catch (err) { toast(err.message, 'error'); btn.disabled = false; }
  } }, icon('plus'), 'Create my storage');
  return h('div.card.passcode', h('h2', 'Get your own storage'),
    h('p', `Signed in as ${status.user ? status.user.name : 'you'}. Create your private folder with ${gbs} space. Only you can see what you put in it.`),
    status.unlimited ? null : h('p.small.muted', 'Need more later? Ask from inside your folder.'),
    btn);
}

function shareList(body, status, again) {
  clear(body,
    status.canCreate ? h('div.passcode-wrap', createCard(status, again)) : null,
    status.needsGoogle ? h('div.notice', 'You can open the folders shared with you. To get your own storage, teams and the Forge Sync app, ', h('a', { href: '#/account' }, status.needsDiscord ? 'link Discord on your Account page' : 'link Google on your Account page'), ' (Forge Sync needs both).') : null,
    h('div.page-head', h('div', h('h1', status.user ? `Welcome back, ${status.user.name}` : 'Shared folders'), h('p', 'Your folders and the ones shared with you. Open one to browse, download from or upload to it.'))),
    h('h2.fs-h2', 'Folders'),
    h('div.servers.fs-grid', status.shares.map(s => h('a.server', { href: `#/files/${encodeURIComponent(s.id)}` },
      h('span.fs-icon', icon(s.scoped || s.home || s.members ? 'folder' : s.builtin ? 'upload' : 'drive')),
      h('div', { style: { minWidth: '0' } }, h('div.sname', s.name), h('div.small.muted', s.home ? 'Your own folders: create, manage and share them · Full access' : s.members ? 'Owner view of every manager\'s own folders · Full access' : s.scoped ? `Shared with you${s.from ? ' by ' + s.from : ''} · ${MODE_LABEL[s.mode]}` : s.builtin ? `Drop box · ${MODE_LABEL[s.mode]}` : MODE_LABEL[s.mode]))))),
    status.via === 'discord' ? [
      h('h2.fs-h2', 'Get more from Forge Sync'),
      h('div.fs-tiles',
        tile('download', 'Get the app', 'Sync a folder on your PC live with your team. Windows 10 and 11, about 4 MB.', 'Download Forge Sync', { href: '/downloads/ForgeSyncSetup.exe', onclick: downloadSync }),
        tile('drive', 'Projects and backups', 'Every project of every team you are on, and the folders you back up with the app.', 'Open projects', { href: '#/files/projects' }),
        tile('star', 'Plans and pricing', 'More team storage, more seats and AI Fusion. Pay for storage, not for people.', 'See plans', { href: '#/sync/pricing' }))] : null);
}
function tile(ic, title, text, go, attrs) {
  return h('a.fs-tile', attrs, h('span.fs-icon', icon(ic)), h('b', title), h('p', text), h('span.fs-tile-go', go, ' →'));
}

// ---------- the Forge Sync sidebar (like Dropbox or Google Drive): the sections, the app, storage and the plans ----------
function sidebar(parts) {
  const id = parts[1] || '';
  const at = id === 'projects' || id === 'backup' || /^fs_/.test(id) ? 'projects' : id === 'dev' ? 'dev' : id === 'connect' ? '' : 'files';
  const item = (key, href, ic, label, signedIn) => h('a.fs-nav' + (key === at ? '.on' : ''), { href, 'aria-current': key === at ? 'page' : null, 'data-signed-in': signedIn ? '1' : null }, icon(ic), h('span', label));
  return h('aside.fs-side',
    h('a.btn.primary.fs-get', { href: '/downloads/ForgeSyncSetup.exe', onclick: downloadSync, title: 'Download the Forge Sync app for Windows' }, icon('download'), 'Download the app'),
    h('nav.fs-navs', { 'aria-label': 'Forge Sync' },
      item('files', '#/files', 'folder', 'Folders'),
      item('projects', '#/files/projects', 'drive', 'Projects and backups', true),
      item('dev', '#/files/dev', 'terminal', 'Command line and tokens', true)),
    h('div.fs-side-label', 'Forge Sync'),
    h('nav.fs-navs',
      item('about', '#/sync', 'sync', 'About Forge Sync'),
      item('plans', '#/sync/pricing', 'star', 'Plans and pricing'),
      item('account', '#/account', 'people', 'Your account', true)),
    h('div.fs-side-label', 'More from Forge'),
    h('nav.fs-navs',
      item('home', siteUrl('main'), 'home', 'Forge home'),
      item('bots', siteUrl('bots'), 'bot', 'Discord bots')),
    h('div.fs-storage', { hidden: true }));
}
async function storageMeter(box) {
  if (!box) return;
  try {
    const u = await filesApi('usage');
    if (!u) return;
    if (!u.quotaMB) { // Forge staff: no limit
      clear(box, h('div.small', h('b', 'Your storage')), h('div.small.muted', `${fmtSize(u.usedBytes || 0)} used · no limit`));
      box.hidden = false;
      return;
    }
    const pct = Math.min(100, Math.round((u.usedBytes || 0) / (u.quotaMB * 1048576) * 100));
    const gb = u.quotaMB >= 1024 ? (u.quotaMB / 1024).toFixed(u.quotaMB % 1024 ? 1 : 0) + ' GB' : u.quotaMB + ' MB';
    clear(box, h('div.small', h('b', 'Your storage')), h('div.fs-meter', h('span', { style: { width: pct + '%' } })),
      h('div.small.muted', `${fmtSize(u.usedBytes || 0)} of ${gb} used`), h('a.small', { href: '#/sync/pricing' }, 'Get more space'));
    box.hidden = false;
  } catch {}
}

// ---------- Projects: every project of every team I am on, and my own backups ----------
async function projectsPage(body, status) {
  document.title = 'Projects · Forge Sync';
  clear(body, loading('Loading your projects…'));
  let d;
  try { d = await filesApi('myprojects'); } catch (err) { clear(body, errorBox(err)); return; }
  const KIND = { forge: 'Forge server', github: 'GitHub', drive: 'Google Drive' };
  const card = (p) => {
    const open = p.kind === 'forge' ? `#/files/${encodeURIComponent(p.id)}` : p.kind === 'github' ? `https://github.com/${p.repo}` : `https://drive.google.com/drive/folders/${encodeURIComponent(p.folder)}`;
    return h('a.server', p.kind === 'forge' ? { href: open } : { href: open, target: '_blank', rel: 'noopener' },
      h('span.fs-icon', icon(p.kind === 'forge' ? 'folder' : 'drive')),
      h('div', { style: { minWidth: '0' } }, h('div.sname', p.name),
        h('div.small.muted', `${KIND[p.kind]} · ${p.role === 'owner' ? 'You own this team' : p.role === 'viewer' ? 'You can view' : 'You can edit'}${p.size ? ' · ' + fmtSize(p.size) : ''}${p.by && !p.mine ? ' · added by ' + p.by : ''}`)));
  };
  const byTeam = new Map(d.teams.map(t => [t.id, { t, list: [] }]));
  for (const p of d.projects) (byTeam.get(p.teamId) || { list: [] }).list.push(p);
  clear(body,
    h('div.page-head', h('div', h('h1', 'Projects'), h('p', 'Every project of every team you are on. Everyone on a team sees the same list. Open a Forge server project to browse it, download from it, or share files and folders: with a public link, a one-time download link, a passcode, or people by Forge ID or Discord ID.'))),
    d.teams.length ? [...byTeam.values()].map(({ t, list }) => [
      h('h2', t.name, t.mine ? h('span.badge.accent', { style: { marginLeft: '8px' } }, 'Your team') : null),
      list.length ? h('div.servers', list.map(card)) : h('p.small.muted', 'No projects in this team yet. Add one in the Forge Sync app.')])
      : h('div.card.empty', h('h3', 'You are not on a team yet'), h('p', 'Make a team in the Forge Sync app, or ask a team owner to add you by your Forge ID.')),
    h('h2', { style: { marginTop: '28px' } }, 'Your backups'),
    h('p.small.muted', 'Only you can see these. Back folders up with the Forge Sync app (Backups). Encrypted backups are locked on your PC before upload, so the website can only show that they exist.'),
    d.backups.length ? h('div.servers', d.backups.map(b => h(b.encrypted ? 'div.server' : 'a.server', b.encrypted ? {} : { href: `#/files/backup/${encPath(b.name)}` },
      h('span.fs-icon', icon(b.encrypted ? 'lock' : 'folder')),
      h('div', { style: { minWidth: '0' } }, h('div.sname', b.name), h('div.small.muted', (b.encrypted ? 'End-to-end encrypted · restore it with the app' : 'Open to browse, download or share') + (b.size ? ' · ' + fmtSize(b.size) : ''))))))
      : h('p.small.muted', 'No backups yet.'));
}

// ---------- browser ----------
async function browser(body, status, share, dirPath, current, relock) {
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
    h('a', { href: '#/files' }, 'Folders'), ' / ',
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

/** Walk dropped files and folders. Returns [{ file, rel }] with rel = path inside the drop, e.g. "proj/src/a.js". */
async function collectEntries(entries) {
  const out = [];
  const readAll = (reader) => new Promise((resolve, reject) => {
    const all = [];
    const next = () => reader.readEntries((batch) => { if (!batch.length) resolve(all); else { all.push(...batch); next(); } }, reject);
    next();
  });
  async function walk(entry, prefix) {
    if (entry.isFile) {
      const file = await new Promise((res, rej) => entry.file(res, rej));
      out.push({ file, rel: prefix + entry.name });
    } else if (entry.isDirectory) {
      const kids = await readAll(entry.createReader());
      for (const k of kids) await walk(k, `${prefix}${entry.name}/`);
    }
  }
  for (const e of entries) await walk(e, '');
  return out;
}

// Files bigger than this go up in pieces (Cloudflare takes at most 100 MB per request).
const PIECE = 90 * 1024 * 1024;

async function uploadFile(file, shareId, dirPath, onProgress) {
  const base = `/api/files/upload?share=${encodeURIComponent(shareId)}&path=${encodeURIComponent(dirPath)}&name=${encodeURIComponent(file.name)}&mkdirs=1`;
  if (file.size <= PIECE) return sendPiece(base, file, (p) => onProgress(Math.round(p * 100)));
  const parts = Math.ceil(file.size / PIECE);
  const uid = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
  let last = null;
  for (let i = 0; i < parts; i++) {
    const start = i * PIECE, blob = file.slice(start, Math.min(file.size, start + PIECE));
    const url = `${base}&uid=${uid}&part=${i}&parts=${parts}&total=${file.size}&offset=${start}`;
    // A piece that fails on a bad connection is tried again a few times before giving up.
    for (let attempt = 1; ; attempt++) {
      try { last = await sendPiece(url, blob, (p) => onProgress(Math.round(((start + p * blob.size) / file.size) * 100))); break; }
      catch (e) { if (attempt >= 4 || (e.status && e.status < 500 && e.status !== 408)) throw e; await new Promise(r => setTimeout(r, 2000 * attempt)); }
    }
  }
  return last;
}

/** One request; progress is 0..1 of this request. */
function sendPiece(url, body, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', url);
    x.setRequestHeader('X-Forge', '1');
    x.setRequestHeader('Content-Type', 'application/octet-stream');
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    x.onload = () => {
      let j = {};
      try { j = JSON.parse(x.responseText); } catch {}
      if (x.status >= 200 && x.status < 300) resolve(j);
      else reject(Object.assign(new Error(j.error || `Upload failed (${x.status})`), { status: x.status }));
    };
    x.onerror = () => reject(new Error('Upload failed (connection lost)'));
    x.send(body);
  });
}

function promptName(title, label, value) {
  return new Promise(resolve => {
    const input = h('input', { type: 'text', value, maxlength: 180, 'aria-label': label });
    const finish = (v) => { if (dlg.open) dlg.close(); dlg.remove(); resolve(v); };
    const dlg = h('dialog',
      h('h2', title),
      h('form', { onsubmit: (e) => { e.preventDefault(); finish(input.value.trim() || null); } },
        h('label.field', h('span.lbl', label), input),
        h('div.row.end', h('button.btn', { type: 'button', onclick: () => finish(null) }, 'Cancel'), h('button.btn.primary', { type: 'submit' }, 'OK'))));
    dlg.addEventListener('close', () => finish(null));
    document.body.append(dlg);
    dlg.showModal();
    input.focus(); input.select();
  });
}

// ---------- ask the owner for more space ----------
const gbText = (mb) => `${Math.round(mb / 102.4) / 10} GB`;
const STATUS_TEXT = { pending: 'Waiting for the owner', approved: 'Approved', denied: 'Not approved', cancelled: 'Cancelled' };
async function spaceDialog() {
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
async function shareDialog(share, dirPath, status) {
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
async function fileShareDialog(share, filePath) {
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

// A link to one file: shows the file, asks for the passcode if needed, then offers the download.
async function renderFileLink(body, token, info) {
  const dlHref = `/files/f/${encodeURIComponent(token)}`;
  const size = fmtSize(info.size);
  const card = (unlocked) => {
    const input = h('input', { type: 'text', autocomplete: 'off', placeholder: 'Passcode', 'aria-label': 'Passcode', maxlength: 100 });
    const msg = h('div.notice.danger', { hidden: true, role: 'alert' });
    const btn = h('button.btn.primary.big', { type: 'submit' }, icon('key'), 'Unlock');
    if (unlocked) return h('div.card.passcode', h('h2', info.name), h('p.muted', `${size}${info.by ? ' · shared by ' + info.by : ''}${info.expires ? ' · expires ' + new Date(info.expires).toLocaleString() : ''}`),
      h('a.btn.primary.big', { href: dlHref }, icon('download'), 'Download'));
    return h('form.card.passcode', {
      onsubmit: async (e) => {
        e.preventDefault(); msg.hidden = true; btn.disabled = true;
        try { await filesApi('flinkunlock', { token, code: input.value }); clear(body, h('div.passcode-wrap', card(true))); return; } catch (err) { msg.textContent = err.message; msg.hidden = false; input.select(); }
        btn.disabled = false;
      }
    }, h('h2', `"${info.name}" is shared with you`), h('p.muted', `${size}${info.by ? ' · shared by ' + info.by : ''}. Enter the passcode they gave you.`), msg, input, btn);
  };
  clear(body, h('div.passcode-wrap', card(info.unlocked)));
}

// ---------- a share link: #/s/<token> ----------
export async function renderLink(app, ctx) {
  const token = ctx.token;
  document.title = 'Shared with you · Forge';
  const body = h('div', loading('Opening the link…'));
  // Same top bar as the rest of Forge Sync. Someone opening a link may not have an account, so it offers the Forge Sync page.
  clear(app, h('main.fs-shell.fs-link',
    h('header.fs-top',
      withHomeUp(h('a.brand', { href: '#/sync' }, h('img', { src: '/assets/forge-logo-128.webp', alt: '', width: 32, height: 32 }), 'Forge Sync')),
      h('div.fs-top-right', ownerButton(), discordButton(), h('a.btn.sm', { href: '#/sync' }, 'What is Forge Sync?'))),
    h('div.fs-main', h('div.fs-page', body), ctx.legalLinks())));
  let info;
  try { info = await filesApi('linkinfo', { token }); } catch (err) {
    if (err.status === 404) {
      try { return renderFileLink(body, token, await filesApi('flinkinfo', { token })); } catch (e2) { if (e2.status !== 404) err = e2; }
    }
    clear(body, h('div.passcode-wrap', h('div.card.empty.link-dead', h('span.product-icon', icon('lock')), h('h3', 'This link does not work'), h('p', err.message),
      h('p.small.muted', 'Ask the person who sent it for a new link.'))));
    return;
  }
  const open = () => { location.hash = `#/files/${encodeURIComponent(info.shareId)}`; };
  if (info.unlocked) return open();
  const go = async (code) => { await filesApi('linkunlock', { token, code }); open(); };
  if (!info.needsPass) { try { await go(''); } catch (err) { clear(body, errorBox(err)); } return; }
  const input = h('input', { type: 'password', autocomplete: 'off', placeholder: 'Passcode', 'aria-label': 'Passcode', maxlength: 100 });
  const msg = h('div.notice.danger', { hidden: true, role: 'alert' });
  const btn = h('button.btn.primary.big', { type: 'submit' }, icon('key'), 'Open');
  clear(body, h('div.passcode-wrap', h('form.card.passcode', {
    onsubmit: async (e) => {
      e.preventDefault(); msg.hidden = true; btn.disabled = true;
      try { await go(input.value); return; } catch (err) { msg.textContent = err.message; msg.hidden = false; input.select(); }
      btn.disabled = false;
    }
  }, h('h2', `"${info.name}" is shared with you`), h('p.muted', `${info.by ? 'Shared by ' + info.by + '. ' : ''}Enter the passcode they gave you.`), msg, input, btn)));
  input.focus();
}

// ---------- version history of one file ----------
async function historyDialog(share, filePath, name, refresh, relock) {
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

// ---------- sign in the Forge Sync app (the app opened this page with a code) ----------
async function connectPage(body, code) {
  let info;
  // always centered on the page, like every other sign-in card (div.passcode-wrap)
  const page = (...kids) => clear(body, h('div.passcode-wrap', h('div.card.passcode', ...kids)));
  try { info = await filesApi('applinkinfo', { code }); } catch (e) { page(h('h2', 'Sign in to Forge Sync'), errorBox(e)); return; }
  const other = async () => {
    try { await fetch('/auth/logout', { method: 'POST', headers: { 'X-Forge': '1' } }); } catch {}
    location.href = '/auth/login?switch=1&next=' + encodeURIComponent('/#/files/connect/' + code);
  };
  const ok = h('button.btn.primary.big', { type: 'button', onclick: async () => {
    ok.disabled = true;
    try { await filesApi('applinkok', { code }); page(h('h2', 'You are signed in'), h('p', `Forge Sync is signed in as ${info.user.name}. You can close this tab and go back to the app.`)); }
    catch (e) { ok.disabled = false; toast(e.message, 'error'); }
  } }, 'Sign in to Forge Sync');
  page(h('h2', 'Sign in to Forge Sync'),
    // who is signing in: a small profile box, centered
    h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', justifyContent: 'center', padding: '12px 14px', border: '1px solid var(--line)', borderRadius: 'var(--radius-sm)', textAlign: 'left' } },
      info.user.avatar ? h('img', { src: info.user.avatar, alt: '', width: 44, height: 44, style: { borderRadius: '50%', flex: '0 0 auto' } }) : h('span.fs-icon', icon('user')),
      h('div', { style: { minWidth: '0' } }, h('strong', { style: { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, info.user.name),
        h('div.small.muted', isGoogleAccount(info.user.id) ? 'Google account' : 'Discord account'))),
    h('p', { style: { margin: '4px 0 0' } }, 'Check that the Forge Sync app shows this code:'),
    h('div', { style: { fontSize: '26px', fontWeight: '700', letterSpacing: '3px', fontFamily: 'ui-monospace, monospace' } }, code),
    h('p.small.muted', { style: { margin: '0' } }, 'Only press Sign in if you just pressed Sign in in your own Forge Sync app. Never do this for a link someone sent you.'),
    ok,
    addGoogle(h('div.row', { style: { gap: '8px', flexWrap: 'wrap', justifyContent: 'center' } }, h('button.btn', { type: 'button', onclick: other }, 'Use a different Discord account')), '/#/files/connect/' + code, { big: false, label: 'Use a Google account' }));
}

// ---------- my own space (backups + my folders) and my personal plan ----------
function personalCard() {
  const box = h('div', loading());
  const money = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
  let yearly = false; let P = null;
  const go = async (btn, action, body) => {
    btn.disabled = true;
    try { const r = await filesApi(action, body); if (r.url) { location.href = r.url; return; } } catch (e) { toast(e.message, 'error'); }
    btn.disabled = false;
  };
  function draw() {
    const me = P.personal || {}; const c = P.catalog.personal || FALLBACK.personal;
    const gb = (b) => (b / 1073741824).toFixed(1);
    if (me.unlimited) {
      clear(box, h('div.notice', h('strong', `${gb(me.usedBytes || 0)} GB used · no limit`), ` · ${me.name}`,
        me.tier ? h('div', { style: { marginTop: '8px' } }, (() => { const b = h('button.btn.sm', { type: 'button', onclick: () => go(b, 'billpersonalportal', {}) }, icon('external'), 'Manage billing (card, receipts, cancel)'); return b; })()) : null));
      return;
    }
    const quotaGB = Math.round((me.quotaMB || 10240) / 1024);
    const pct = Math.min(100, Math.round(((me.usedBytes || 0) / ((me.quotaMB || 10240) * 1048576)) * 100));
    const plans = c.plans.map((x) => {
      const on = me.tier === x.id;
      const b = h(on ? 'button.btn.sm' : 'button.btn.primary.sm', { type: 'button', disabled: on || Boolean(me.tier) || !P.payments.ready, onclick: () => go(b, 'billpersonal', { item: x.id, yearly }) }, on ? 'Your plan' : 'Choose ' + x.name);
      return h('div.card', { style: { margin: '0', flex: '1 1 160px', borderColor: on ? 'var(--accent)' : '' } },
        h('h3', { style: { margin: '0 0 4px' } }, x.name), h('div', { style: { fontSize: '20px', fontWeight: '700' } }, yearly ? money(x.year) + '/yr' : money(x.month) + '/mo'),
        h('div.small.muted', { style: { margin: '4px 0 10px' } }, `${x.gb} GB of your own`), b);
    });
    clear(box,
      h('div.notice', h('strong', `${gb(me.usedBytes || 0)} of ${quotaGB} GB used`), ` · ${me.name || 'Free'}${me.tier ? (me.yearly ? ', yearly' : ', monthly') : ''}`,
        h('div', { style: { height: '6px', background: 'var(--line, #333)', borderRadius: '3px', marginTop: '8px', overflow: 'hidden' } }, h('div', { style: { width: pct + '%', height: '100%', background: pct > 90 ? '#e5432e' : 'var(--accent)' } })),
        me.renews ? h('div.small.muted', { style: { marginTop: '6px' } }, `${me.cancelAtEnd ? 'Ends' : 'Renews'} ${new Date(me.renews).toLocaleDateString()}`) : null,
        me.tier ? h('div', { style: { marginTop: '8px' } }, (() => { const b = h('button.btn.sm', { type: 'button', onclick: () => go(b, 'billpersonalportal', {}) }, icon('external'), 'Manage billing (card, receipts, cancel)'); return b; })()) : null),
      h('div.row', { style: { justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginTop: '10px' } }, h('h3', { style: { margin: '0' } }, 'More room'), periodTabs(yearly, (y) => { yearly = y; draw(); })),
      h('div.row', { style: { gap: '12px', flexWrap: 'wrap', alignItems: 'stretch', marginTop: '10px' } }, plans),
      me.tier ? h('p.small.muted', 'To change size, cancel this plan in Manage billing (it keeps working to the end of what you paid for), then pick the new one.') : null);
  }
  filesApi('myplan').then((r) => { P = r; draw(); }).catch((e) => clear(box, errorBox(e)));
  return h('div.card', h('h2', 'Your own space'),
    h('p.muted', 'Your Forge Sync backups and your own folders share this space on the Forge server. It is yours alone and separate from any team\'s storage. Everyone gets 10 GB free.'), box);
}

// ---------- Forge Sync plans (seats on your team, AI Fusion, paying with Stripe) ----------
function plansCard() {
  const mine = h('div', loading());
  const money = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
  const when = (ms) => ms ? new Date(ms).toLocaleDateString() : '';
  let P = null; let pick = null;
  const go = async (btn, action, body) => {
    btn.disabled = true;
    try {
      const r = await filesApi(action, { team: pick.id, ...body });
      if (r.url) { location.href = r.url; return; }
      toast('Saved'); await load();
    } catch (e) { toast(e.message, 'error'); }
    btn.disabled = false;
  };
  const buy = (label, item, extra = {}, primary = false) => {
    const b = h(primary ? 'button.btn.primary.sm' : 'button.btn.sm', { type: 'button', onclick: () => go(b, 'billcheckout', { item, ...extra }) }, label);
    if (!P.payments.ready) b.disabled = true;
    return b;
  };
  const card = (name, price, lines, on, action) => h('div.card', { style: { margin: '0', flex: '1 1 190px', borderColor: on ? 'var(--accent)' : '' } },
    h('h3', { style: { margin: '0 0 4px' } }, name, on ? h('span.small', { style: { marginLeft: '8px', color: 'var(--accent)' } }, 'Your plan') : null),
    h('div', { style: { fontSize: '22px', fontWeight: '700' } }, price),
    h('ul.small.muted', { style: { margin: '6px 0 10px', paddingLeft: '18px' } }, lines.map((l) => h('li', l))),
    action || null);

  let yearly = false;
  function draw() {
    const c = P.catalog; const t = pick;
    const staff = t.plan === 'staff';
    const subs = t.subs || {};
    const gbUsed = ((t.storageUsed || 0) / 1073741824).toFixed(1);
    const offer = P.trialOffer;
    const tierCards = c.tiers.map((x) => card(x.name, yearly ? money(x.year) + '/yr' : money(x.month) + '/mo',
      [`${x.storageGB} GB team storage on the Forge server`, `${x.seats} seats`, 'GitHub and Google Drive projects', x.fusion ? 'AI Fusion included' : 'AI Fusion as an add-on'],
      (t.tier || t.trialTier) === x.id,
      staff || t.tier === x.id || subs.tier ? null : buy(offer && offer.tier === x.id ? `Start ${offer.days}-day free trial` : 'Choose ' + x.name, x.id, { yearly }, x.id === (offer ? offer.tier : 'pro'))));
    const extras = [];
    // Storage expansion: any amount in steps of 10 GB, for teams on Studio (or teams that already have one).
    const step = c.storage.gb;
    const amount = (gb0) => {
      const n = h('input', { type: 'number', min: step, step, value: gb0, style: { width: '96px' }, 'aria-label': 'Extra storage in GB' });
      const cost = h('strong');
      n.blocks = () => Math.max(1, Math.ceil((Number(n.value) || step) / step));
      const show = () => { cost.textContent = `${n.blocks() * step} GB = ${money(n.blocks() * c.storage.month)}/mo`; };
      n.addEventListener('input', show); show();
      return [n, cost];
    };
    if (!staff && t.tier && (t.tier === c.storage.tier || subs.storage)) {
      if (subs.storage) {
        const [n, cost] = amount((t.storagePacks || 1) * step);
        const b = h('button.btn.sm', { type: 'button', onclick: () => go(b, 'billseats', { what: 'storage', count: n.blocks() }) }, 'Change');
        extras.push(h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, h('span', 'Storage expansion (GB):'), n, cost, b));
      } else {
        const [n, cost] = amount(100);
        extras.push(h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, h('span', `Storage expansion, ${money(c.storage.month)} a month per ${step} GB, as much as you need (GB):`), n, cost, buy('Add storage', 'storage', { get count() { return n.blocks(); } })));
      }
    } else if (!staff && t.tier) extras.push(h('p.small.muted', { style: { margin: '0' } }, `Need more than Studio's storage? Studio teams can add as much as they need for ${money(c.storage.month)} a month per ${step} GB.`));
    if (!staff && c.maxGB) extras.push(h('p.small.muted', { style: { margin: '0' } }, `One person can have up to ${c.maxGB} GB on the Forge server, their own space and teams together. This grows when we add drives.`));
    const kindName = { tier: 'Plan', storage: 'Storage expansion', fusion: 'AI Fusion', packs: 'Seat packs' };
    const subLine = Object.entries(subs).map(([k, x]) => `${kindName[k] || k}: ${x.cancelAtEnd ? 'ends' : x.status === 'trialing' ? 'free trial, first charge on' : x.status === 'past_due' ? 'payment failed, retrying, renews' : 'renews'} ${when(x.end)}`);
    clear(mine,
      P.teams.length > 1 ? h('div.row', { style: { gap: '8px', alignItems: 'center', marginBottom: '10px' } }, h('span.muted', 'Team:'),
        selectInput(P.teams.map((x) => ({ value: x.id, label: x.name })), t.id, { onchange: (e) => { pick = P.teams.find((x) => x.id === e.target.value); draw(); } })) : null,
      h('div.notice', h('strong', t.name + ': '), staff ? 'Forge staff · unlimited seats and storage · AI Fusion'
        : `${t.label} · ${t.used} of ${t.limit} seats · ${gbUsed} of ${t.storageGB} GB team storage · AI Fusion ${t.fusion ? 'included' : 'not included'}`,
        t.legacy ? h('div.small.muted', 'This is an older plan. It keeps working as it is; you can move to a new plan any time.') : null,
        t.trialUntil ? h('div.small', { style: { color: 'var(--accent)', marginTop: '4px' } }, `Free trial until ${when(t.trialUntil)}. After that the team goes back to Free (5 GB, Forge server only) unless you pick a plan. Nothing is deleted.`) : null,
        subLine.length ? h('div.small.muted', subLine.join(' · ')) : null,
        t.canManageBilling ? h('div', { style: { marginTop: '8px' } }, (() => { const b = h('button.btn.sm', { type: 'button', onclick: () => go(b, 'billportal', {}) }, icon('external'), 'Manage billing (card, receipts, cancel)'); return b; })()) : null),
      P.payments.ready ? (P.payments.test ? h('p.small', { style: { color: 'var(--accent)' } }, 'Test mode: no real money is charged. Use card 4242 4242 4242 4242.') : null)
        : h('p.small.muted', 'Online payment is coming soon. To upgrade now, message the Forge owner on Discord with the name of your team.'),
      staff ? null : h('div', [
        h('div.row', { style: { justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' } }, h('h3', { style: { margin: '0' } }, 'Plans'),
          periodTabs(yearly, (y) => { yearly = y; draw(); })),
        t.freeForEveryone ? h('p.small', { style: { color: 'var(--accent)' } }, `Right now every team gets ${t.label.split(' (')[0]} free. You can still pick a plan to keep it when that ends.`) : null,
        offer ? h('p.small.muted', `${c.tiers.find((x) => x.id === offer.tier).name} starts with ${offer.days} days free. You enter a credit card, and it is only charged when the trial ends; cancel before then and you pay nothing.`) : null,
        h('div.row', { style: { gap: '12px', flexWrap: 'wrap', alignItems: 'stretch', marginTop: '10px' } },
          card('Free', '$0', [`${c.free.storageGB} GB team storage`, `${c.free.seats} seats`, (c.promo || {}).freeGithub ? 'Forge server and GitHub projects (GitHub free for now)' : 'Forge server projects only', 'AI Fusion as an add-on'], t.plan === 'free'), tierCards),
        h('p.small.muted', (c.promo || {}).freeGithub ? 'GitHub is free for every team right now. Google Drive projects come with Starter and up. Both use your own GitHub or Google space, never your team storage.' : 'GitHub and Google Drive projects come with Starter and up. They use your own GitHub or Google space, never your team storage.'),
        subs.tier ? h('p.small.muted', 'To switch plans, cancel this one in Manage billing (it keeps working to the end of what you paid for), then pick the new one.') : null,
        extras.length ? h('div', { style: { marginTop: '14px', display: 'grid', gap: '8px' } }, extras) : null,
        t.fusion ? null : h('div', h('h3', { style: { marginTop: '16px' } }, 'AI Fusion add-on'),
          h('p.small.muted', 'For the whole team, on Free or Starter. Pro and Studio already include it.'),
          h('div.row', { style: { gap: '8px' } }, buy(`${money(c.fusion.month)}/month`, 'fusion'))),
      ]));
  }
  async function load() {
    P = await filesApi('myplan');
    P.teams = P.teams && P.teams.length ? P.teams : [{ id: '', name: 'Your team', ...P }];
    pick = (pick && P.teams.find((x) => x.id === pick.id)) || P.teams[0];
    if (!pick.id) { clear(mine, h('p.muted', 'Make a team in the Forge Sync app first (Teams tab › New team). Each team has its own plan.')); return; }
    draw();
  }
  if (/[?&]paid=1/.test(location.hash)) toast('Thanks! Your plan switches on as soon as Stripe confirms the payment (usually a few seconds).');
  load().catch((e) => clear(mine, errorBox(e)));
  return h('div.card', h('h2', 'Your team\'s plan'),
    h('p.muted', 'Each team has its own plan. Plans give your team storage on the Forge server; a seat is one person on the team besides you. Payments are handled by Stripe: Forge never sees your card.'), mine);
}

// ---------- Forge Sync: the sales page (sync.forgedashboard.org, and #/sync on the main site) ----------
const SIGN_IN = () => '/#/signin?next=' + encodeURIComponent('/#/sync'); // Discord or Google (Forge Sync needs both linked)
const money = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
const FALLBACK = { free: { name: 'Free', seats: 5, storageGB: 5 }, storage: { gb: 50, month: 5 }, fusion: { month: 4 }, promo: { signup: null, card: { tier: 'starter', days: 7 } }, yearlyOff: 20,
  tiers: [{ id: 'starter', name: 'Starter', seats: 15, storageGB: 50, month: 5, year: 48, fusion: false },
    { id: 'pro', name: 'Pro', seats: 50, storageGB: 150, month: 15, year: 144, fusion: true },
    { id: 'studio', name: 'Studio', seats: 250, storageGB: 400, month: 40, year: 384, fusion: true }],
  personal: { freeGB: 10, plans: [{ id: 'backup50', name: 'Backup 50', gb: 50, month: 5, year: 48 }, { id: 'backup200', name: 'Backup 200', gb: 200, month: 20, year: 192 }, { id: 'backup500', name: 'Backup 500', gb: 500, month: 50, year: 480 }] } };

/** ctx: { legalLinks } */
export async function renderSales(app, ctx) {
  ++token;
  landingDone = null;
  document.title = 'Forge Sync · Live project sync for game and video teams';
  const userBox = h('div.row', { style: { gap: '8px', alignItems: 'center' } });
  const priceBox = h('div', loading());
  const devBox = h('div');
  const jump = (id) => (e) => { e.preventDefault(); const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const feat = (ic, title, text) => h('div.sp-feat', h('span.sl-ic', icon(ic)), h('h3', title), h('p', text));
  const step = (n, title, text) => h('div.sp-step', h('b.sp-num', String(n)), h('div', h('h3', title), h('p', text)));
  const faq = (q, a) => h('details.sp-faq', h('summary', q), h('p', a));

  clear(app, h('main.sales-page',
    h('header.sp-nav',
      withHomeUp(h('a.brand', { href: '#/sync' }, h('img', { src: '/assets/forge-logo-128.webp', alt: '', width: 34, height: 34 }), 'Forge Sync')),
      h('nav.sp-links', h('a', { href: '#why', onclick: jump('why') }, 'Why Forge'), h('a', { href: '#video', onclick: jump('video') }, 'Video'), h('a', { href: '#features', onclick: jump('features') }, 'Features'),
        h('a', { href: '#pricing', onclick: jump('pricing') }, 'Pricing'), h('a', { href: '#faq', onclick: jump('faq') }, 'FAQ')),
      ownerButton(), discordButton(), userBox),

    h('section.sp-hero',
      h('div.sl-eyebrow', 'FORGE SYNC FOR WINDOWS'),
      h('h1', 'Your whole team on the same version of the project. Always.'),
      h('p.sp-lead', 'Forge Sync keeps a project folder identical on every teammate\'s PC, whether it is a game, a film edit or a motion graphics job. Someone saves, and a second later it is on everyone else\'s machine. No zip files in Discord, no "which one is the latest?", no overwriting a day of someone\'s work.'),
      h('p.sp-for-who', 'For game developers, modders, video editors, filmmakers, motion designers and animators.'),
      h('div.sl-cta',
        h('a.btn.primary.big', { href: '/downloads/ForgeSyncSetup.exe', onclick: downloadSync }, icon('download'), 'Download free'),
        h('a.btn.big', { href: '#pricing', onclick: jump('pricing') }, 'See pricing')),
      h('p.small.muted', 'Free for you and 2 teammates. Windows 10 and 11. About 4 MB, and it keeps itself up to date.')),

    h('section.sp-section#why',
      h('div.sp-why',
        h('div',
          h('div.sl-eyebrow', 'WHY FORGE'),
          h('h2', 'Made for projects that general cloud drives choke on'),
          h('p', 'Forge comes out of game modding, where a project is a few thousand files, half of them huge binaries, and the "team" is a handful of people spread across time zones who talk on Discord. Regular cloud drives were never built for that. They sync slowly, they create "conflicted copy" files you find a week later, and two people can open the same model and both save over each other.'),
          h('p', 'Video teams run into the same wall, only heavier. There is one project file that only one editor should touch at a time, gigabytes of footage, and caches and previews that should never leave the PC that made them.'),
          h('p', 'So we built the tool we wanted ourselves. It is fast, it understands big files, and it lets one person edit a file at a time when that matters. It also never quietly throws anyone\'s work away. If two people really did change the same file, both versions are kept, side by side, with names on them.')),
        h('ul.sp-checks',
          ['Changes land on teammates\' PCs in about a second', 'Big binary files handled properly, with Git LFS on GitHub', 'File locks, so two people never edit the same model or timeline', 'Video caches, previews and auto-saves left out for you', 'Nothing is ever silently overwritten', 'Your team signs in with Discord and Google', 'Your files stay in your GitHub or on the Forge server: your choice'].map((t) => h('li', icon('bolt'), t))))),

    h('section.sp-section#features',
      h('div.sl-eyebrow', 'FEATURES'),
      h('h2', 'Everything a small studio needs. Nothing it doesn\'t.'),
      h('div.sp-feats',
        feat('bolt', 'Live sync', 'Turn on Live sync and every save goes up straight away. Teammates get it on their PC without pressing anything.'),
        feat('roles', 'Teams in one click', 'Invite people by Forge ID, Discord ID or email address as owner, developer or viewer. They accept inside the app.'),
        feat('folder', 'GitHub or Forge', 'Keep full Git history in your own GitHub repositories, or use simple storage on the Forge server. Or both, as a backup.'),
        feat('lock', 'File locking', 'Lock a model or a scene while you work on it. Everyone else sees it is yours until you let go.'),
        feat('game', 'Game engine aware', 'Ready-made setups for Enfusion, Unity, Unreal Engine and Godot: the right files ignored, the right ones locked.'),
        feat('film', 'Video tool aware', 'Ready-made setups for Premiere Pro, After Effects, DaVinci Resolve, Vegas Pro and Blender: caches and previews left out, project files locked.'),
        feat('bot', 'AI Fusion', 'Your team\'s own AI tools in one shared chat. Ask for something and it goes to whichever AI fits the job, working in your project.'))),

    h('section.sp-section#video',
      h('div.sl-eyebrow', 'FOR VIDEO, FILM AND ANIMATION'),
      h('h2', 'Not just for game developers'),
      h('p.sp-sub', 'Editors, colorists, motion designers and animators have the same problem game teams do: one project, many people, huge files. Turn on the add-on for your tool and Forge Sync knows which files to share, which to lock and which to leave alone.'),
      h('div.sp-feats',
        feat('lock', 'One editor per timeline', 'Premiere, After Effects, Resolve and Vegas project files cannot be merged. Lock the project while you work on it and everyone else sees it is yours, so nobody cuts over a colleague\'s edit.'),
        feat('folder', 'Caches stay home', 'Media cache, render previews, peak files, optimized media and auto-saves are made per PC. Forge leaves them out, so only the work itself travels.'),
        feat('clock', 'Hold changes while you cut', 'Optionally keep teammates\' changes waiting until you close your editor, so nothing shifts under you mid-edit. Yours still go up live.'),
        feat('restore', 'Earlier versions kept', 'Go back to an earlier cut: full Git history on GitHub, or saved versions on the Forge server.'),
        feat('drive', 'Footage where it fits', 'Project files, graphics, music and proxies sync in moments. For camera originals, choose GitHub with Git LFS (up to 2 GB per file) or the Forge server, and plan the space.'),
        feat('film', 'Your tools, found for you', 'Forge finds your Premiere Pro, After Effects, DaVinci Resolve, Vegas Pro and Blender projects on your PC. Share one and it syncs live.'))),

    h('section.sp-section#how',
      h('div.sl-eyebrow', 'GETTING STARTED'),
      h('h2', 'Up and running in about five minutes'),
      h('div.sp-steps',
        step(1, 'Download and sign in', 'Install the app and sign in. Forge Sync needs Discord and Google linked to your Forge account. Connect GitHub too if you want your projects in your own repositories.'),
        step(2, 'Make your team', 'Name your team and invite people by Forge ID, Discord ID or email address. Add a project folder and everyone on the team gets it.'),
        step(3, 'Pick a plan when you need it', 'Start free. When your team grows, choose a plan below. It switches on for your team by itself a few seconds after you pay. There are no license keys to copy and paste.'))),

    h('section.sp-section#pricing',
      h('div.sl-eyebrow', 'PRICING'),
      h('h2', 'Pay for storage, not for people.'),
      h('p.sp-sub', 'Every plan is per team and gives your team its own storage on the Forge server. Bring the whole crew: a seat is one person besides you, and every plan has plenty. Payments go through Stripe, so Forge never sees your card.'),
      priceBox),

    h('section.sp-section#faq',
      h('div.sl-eyebrow', 'QUESTIONS'),
      h('h2', 'Good to know'),
      h('div.sp-faqs',
        faq('Is there really a free plan?', 'Yes. Five teammates and 5 GB of team storage on the Forge server, with every sync feature and no time limit. Google Drive projects start at Starter. GitHub projects do too, except while GitHub is free for everyone (the pricing above says when it is).'),
        faq('Is there a free trial?', 'Yes. Starter starts with a free week: you enter a credit card, and it is only charged when the week is over. Cancel before then and you pay nothing. While a promotion is running, new teams get the free week with no credit card at all. One free trial per person.'),
        faq('Monthly or yearly?', 'Either. Yearly saves 20% on every plan, for example Starter is $48 a year instead of $60. Storage expansion and the AI Fusion add-on are always monthly.'),
        faq('How do I activate what I bought?', 'You don\'t have to do anything. Sign in on this page, pick your team and pay. Stripe tells Forge the payment went through and the plan switches on for that team within seconds. Your app shows the new storage right away.'),
        faq('What counts toward team storage?', 'Only projects your team keeps on the Forge server, with their older versions. Projects in Google Drive or GitHub use your own Google or GitHub space and never count. The app shows how much your team has used.'),
        faq('Why pay for storage instead of per person?', 'Because people are not what costs money to run; storage is. So you can bring your whole crew without paying more each time someone joins.'),
        faq('What happens if we run out of storage?', 'Nothing is deleted. New files just can\'t be added to your Forge server projects until you free up space, add storage on Studio, or move to a bigger plan.'),
        faq('What happens if I cancel, or my trial ends?', 'Your plan keeps working until the end of what you already paid for (or the end of the trial). After that the team goes back to Free. Nobody is removed and no files are deleted, but GitHub and Google Drive projects stop syncing, you can\'t add files to Forge server projects while you are over 5 GB, and you can\'t invite new people while you are over 5 seats.'),
        faq('Where are my files stored?', 'Wherever you choose: in your own GitHub repositories, your own Google Drive, or on the Forge server. A copy of every project also stays on each teammate\'s PC.'),
        faq('Can I change plans later?', 'Any time. On Studio you can add or lower storage from this page and Stripe only charges the difference. To switch plans, cancel the current one under Manage billing and pick the new one.'),
        faq('Is it only for game developers?', 'No. It started in game modding, but it works for any project folder. There are ready-made add-ons for Premiere Pro, After Effects, DaVinci Resolve, Vegas Pro and Blender, so video, film and animation teams get the right files locked and the caches left out from the start.'),
        faq('Can it handle big video files?', 'Yes, with some planning. On GitHub, big files go through Git LFS: up to 2 GB per file, and GitHub counts storage and downloads against your GitHub plan. The Forge server has no per-file limit; footage counts toward your team storage. Google Drive is often the easiest home for big footage. Most teams sync the project file, graphics, music and proxies, and share camera originals once.'),
        faq('Is it Windows only?', 'The app is for Windows 10 and 11. There is also a command-line tool for Mac and Linux.'))),

    h('section.sp-final',
      h('h2', 'Give your team one project, not ten copies of it.'),
      h('div.sl-cta', h('a.btn.primary.big', { href: '/downloads/ForgeSyncSetup.exe', onclick: downloadSync }, icon('download'), 'Download Forge Sync'),
        h('a.btn.big', { href: '#pricing', onclick: jump('pricing') }, 'Choose a plan'))),

    devBox,
    ctx.legalLinks ? ctx.legalLinks() : null));

  // Signed in? Show who, their teams' plans with buy buttons, and the developer tools. Otherwise the public prices.
  let status = null;
  try { status = await filesApi('status'); } catch {}
  const user = status && status.user;
  const ready = Boolean(user && status.unlocked && status.via === 'discord'); // signed in and set up: can buy here
  if (user) clear(userBox, accountMenu(state.user || user), h('a.btn.primary.sm', { href: '#/files' }, icon('folder'), 'Open Forge Sync'));
  else clear(userBox, h('a.btn.ghost.sm', { href: SIGN_IN() }, 'Sign in'), h('a.btn.primary.sm', { href: '/downloads/ForgeSyncSetup.exe', onclick: downloadSync }, icon('download'), 'Download'));
  let c = FALLBACK;
  try { c = (await filesApi('plancatalog')).catalog || FALLBACK; } catch {}
  const mineBox = h('div#myplan.sp-mine');
  clear(priceBox, publicPrices(c, user, ready, () => mineBox.scrollIntoView({ behavior: 'smooth', block: 'start' })), mineBox);
  if (ready) { clear(mineBox, personalCard(), plansCard()); devPage(devBox, status); }
  else if (user) clear(mineBox, h('div.card', h('h2', 'Almost there'), h('p.muted', 'Install the Forge Sync app and sign in to Forge in it once (Forge server tab). That sets up your account and your first team. Then come back here to pick a plan.')));
  if (/[?&]paid=1/.test(location.hash) || /#myplan/.test(location.hash)) setTimeout(() => mineBox.scrollIntoView({ block: 'start' }), 300);
  // "Plans and pricing" links (#/sync/pricing) open the page at the prices.
  else if (/^#\/(sync\/)?pricing\b/.test(location.hash)) setTimeout(() => { const el = document.getElementById('pricing'); if (el) el.scrollIntoView({ block: 'start' }); }, 300);
}

/** Monthly / Yearly tabs. Monthly is always first and picked by default. */
function periodTabs(yearly, pick) {
  return h('div.sp-period-row', h('div.sp-period', { role: 'tablist', 'aria-label': 'Billing period' },
    h('button' + (yearly ? '' : '.on'), { type: 'button', role: 'tab', 'aria-selected': String(!yearly), onclick: () => pick(false) }, 'Monthly'),
    h('button' + (yearly ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': String(yearly), onclick: () => pick(true) }, 'Yearly', h('span', 'Save 20%'))));
}

/** The price cards (everyone sees them; buying happens in "Your team's plan" below, after signing in). */
function publicPrices(c, user, ready, toMine) {
  const cta = (label, primary) => user
    ? h(primary ? 'button.btn.primary' : 'button.btn', { type: 'button', onclick: toMine }, ready ? label : 'Set up first')
    : h(primary ? 'a.btn.primary' : 'a.btn', { href: SIGN_IN() }, label);
  const box = h('div');
  const promo = c.promo || {};
  const card = (o) => h('div.sp-plan' + (o.best ? '.best' : ''),
    o.best ? h('div.sp-badge', 'Most popular') : null,
    h('h3', o.name), h('div.sp-price', o.price, o.per ? h('span', o.per) : null), o.note2 ? h('div.sp-price-sub', o.note2) : null, o.note ? h('div.sp-price-note', o.note) : null, h('p.sp-for', o.for),
    h('ul', o.lines.map((l) => h('li', icon('bolt'), l))), cta(o.button || 'Get ' + o.name, o.best));
  const t = Object.fromEntries(c.tiers.map((x) => [x.id, x]));
  let yearly = false;
  const price = (x) => yearly ? { price: money(x.year), per: '/yr', note2: money(Math.round((x.year / 12) * 100) / 100) + ' a month, billed yearly' } : { price: money(x.month), per: '/mo' };
  const trialNote = (id) => promo.everyone && promo.everyone.tier === id ? 'Free for everyone right now'
    : promo.signup && promo.signup.tier === id ? `${promo.signup.days} days free when you sign up. No credit card.`
    : promo.card && promo.card.tier === id ? `Try it free for ${promo.card.days} days` : '';
  const endDay = promo.signup && promo.signup.to ? new Date(promo.signup.to + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) : '';
  const tierName = (id) => (c.tiers.find((x) => x.id === id) || {}).name || id;
  const draw = () => clear(box,
    periodTabs(yearly, (y) => { yearly = y; draw(); }),
    promo.everyone ? h('div.sp-promo', icon('bolt'), h('div', h('strong', `${tierName(promo.everyone.tier)} is free for every team right now.`), h('span', ' Sign up and start syncing: no credit card, nothing to pay.')))
    : promo.signup ? h('div.sp-promo', icon('bolt'), h('div', h('strong', promo.signup.banner || 'Try it free, no credit card needed.'), endDay ? h('span', ` Sign up by ${endDay}.`) : null)) : null,
    h('div.sp-plans',
      card({ name: 'Free', price: '$0', per: '', for: 'Trying it out with a small team on the Forge server.', lines: [`${c.free.storageGB} GB team storage on the Forge server`, `${c.free.seats} seats`, ...(promo.freeGithub ? ['GitHub projects, free for now'] : []), 'Every sync feature'], button: user ? 'Your teams' : 'Start free' }),
      card({ name: t.starter.name, ...price(t.starter), note: trialNote('starter'), for: 'Small teams that sync with GitHub, Google Drive or the Forge server.', lines: [`${t.starter.storageGB} GB team storage`, `${t.starter.seats} seats`, 'GitHub and Google Drive projects', `AI Fusion add-on: ${money(c.fusion.month)}/mo`], button: promo.everyone && promo.everyone.tier === 'starter' ? 'Start free' : trialNote('starter') ? 'Start free trial' : 'Get Starter' }),
      card({ name: t.pro.name, ...price(t.pro), note: trialNote('pro'), for: 'Most teams: modding groups, studios and video crews of 20 to 50.', lines: [`${t.pro.storageGB} GB team storage`, `${t.pro.seats} seats`, 'GitHub and Google Drive projects', 'AI Fusion included'], best: true }),
      card({ name: t.studio.name, ...price(t.studio), note: trialNote('studio'), for: 'Big groups and heavy footage.', lines: [`${t.studio.storageGB} GB team storage`, `${t.studio.seats} seats`, 'GitHub and Google Drive projects', 'AI Fusion included'] })),
    h('h3.sp-sub', { style: { margin: '28px 0 6px' } }, 'Your own space: backups and your own folders'),
    h('p.muted', { style: { margin: '0 0 12px' } }, `Everyone gets ${(c.personal || FALLBACK.personal).freeGB} GB of their own on the Forge server, free. It holds your Forge Sync backups and your own folders, and it is separate from your team's storage. Need more? Pick a personal plan. Same rule as every plan: $1 a month per 10 GB.`),
    h('div.sp-plans',
      card({ name: 'Free', price: '$0', per: '', for: 'Backing up your own work.', lines: [`${(c.personal || FALLBACK.personal).freeGB} GB of your own`, 'Back up any folder from the app', 'Share files and folders from the website'], button: user ? 'Your space' : 'Start free' }),
      (c.personal || FALLBACK.personal).plans.map((x) => card({ name: x.name, ...price(x), for: x.gb >= 500 ? 'Big asset libraries and footage.' : x.gb >= 200 ? 'Whole game projects and their history.' : 'A few projects, kept safe.', lines: [`${x.gb} GB of your own`, 'Backups to the Forge server or GitHub', 'Older versions of every file kept'], button: 'Get ' + x.name }))),
    h('div.sp-addons',
      h('div', h('strong', 'Need more room? '), `On Studio you can add as much storage as you need: ${money(c.storage.month)} a month per ${c.storage.gb} GB.`, c.maxGB ? ` One person can have up to ${c.maxGB} GB right now.` : null),
      promo.freeGithub ? h('div', h('strong', 'GitHub is free on every plan right now, Free included. '), 'Google Drive comes with Starter and up. Projects on GitHub or Google Drive use your own space there, so they never use your team storage.')
        : h('div', h('strong', 'GitHub and Google Drive come with Starter and up. '), 'Projects there use your own GitHub or Google space, so they never use your team storage.')),
    h('p.sp-note', user ? 'Pick your team and buy in "Your team\'s plan" just below. It switches on for that team by itself.' : 'Buying is quick: sign in, pick your team, and pay with Stripe. The plan switches on for your team by itself.'));
  draw();
  return box;
}

// ---------- developers: Forge Sync app + access tokens ----------
async function devPage(body, status) {
  const server = location.origin;
  const tokensBox = h('div');
  const created = h('div');
  const label = h('input', { type: 'text', placeholder: 'Name, e.g. My laptop', maxlength: 40, 'aria-label': 'Token name' });
  const code = (t) => h('pre.fs-code', t);
  const copy = async (text) => { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Copy failed, select it by hand', 'error'); } };

  async function loadTokens() {
    try {
      const r = await filesApi('tokenlist');
      clear(tokensBox, r.tokens.length
        ? h('div.table-wrap.stack', h('table', h('tbody', r.tokens.map(t => h('tr',
          h('td', h('strong', t.label), h('div.small.muted', `Made ${fmtDate(t.created)}`)),
          h('td.small.muted', t.lastUsed ? `Last used ${fmtDate(t.lastUsed)}${t.lastIp ? ' from ' + t.lastIp : ''}` : 'Never used'),
          h('td', h('button.btn.sm.danger', { type: 'button', onclick: async () => {
            if (!await confirmDialog('Revoke this token?', `"${t.label}" stops working right away. Computers using it will need a new token.`, 'Revoke')) return;
            try { await filesApi('tokenrevoke', { id: t.id }); toast('Revoked'); loadTokens(); } catch (err) { toast(err.message, 'error'); }
          } }, icon('trash'), 'Revoke')))))))
        : h('p.muted', 'No tokens yet.'));
    } catch (err) { clear(tokensBox, errorBox(err)); }
  }

  const make = h('button.btn.primary', { type: 'button', onclick: async () => {
    make.disabled = true;
    try {
      const r = await filesApi('tokencreate', { label: label.value });
      label.value = '';
      const cmd = `forge login ${server} ${r.token}`;
      clear(created, h('div.notice', h('strong', 'Your new token (shown once): '), h('code.big-code', r.token),
        h('p.small.muted', 'Copy it now. It works like a password for everything you can access here. Run this on your computer:'),
        code(cmd), h('button.btn.sm', { type: 'button', onclick: () => copy(cmd) }, 'Copy login command')));
      loadTokens();
    } catch (err) { toast(err.message, 'error'); }
    make.disabled = false;
  } }, icon('key'), 'Create token');

  clear(body, h('section.sp-section.sp-dev', h('div.sl-eyebrow', 'FOR DEVELOPERS'), h('h2', 'Command line and access tokens'),
    h('p.sp-sub', 'The app is all most people need. If you want to script things or sync from Mac or Linux, make a token here and use the forge command-line tool.'),
    h('div.card', h('h2', 'Make an access token'),
      h('p.muted', 'A token lets the app act as you, with only the access you already have. You can revoke it any time.'),
      h('div.row.nowrap', label, make), created,
      h('h3', { style: { marginTop: '14px' } }, 'Your tokens'), tokensBox),
    h('div.card', h('h2', 'Use the command line'),
      h('div.row', h('a.btn.sm', { href: '/downloads/forge.exe', download: 'forge.exe' }, icon('terminal'), 'forge.exe (Windows)'), h('a.btn.sm', { href: '/downloads/forge.js', download: 'forge.js' }, icon('download'), 'forge.js (Mac / Linux)')),
      code(`forge login ${server} <token>
forge spaces                    # where you can sync to
cd my-project
forge init home:my-project      # link this folder
forge push -m "first upload"    # upload (each change = a new version)
forge status                    # what changed here / there
forge pull                      # download what others changed
forge sync                      # pull then push
forge watch                     # keep syncing while you work
forge log src/app.js            # history of a file
forge restore src/app.js 3      # bring back version 3`),
      h('p.small.muted', 'Put files you never want synced in a .forgeignore file (like .gitignore). If the same file changed here and on the cloud, forge stops and tells you instead of overwriting anything; --force overrides, and nothing is lost because the overwritten version stays in the history.'))));
  loadTokens();
}
