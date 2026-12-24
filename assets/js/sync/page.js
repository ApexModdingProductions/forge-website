// Forge Sync's own pages (#/files): the frame, the menu, and which page shows.
import { accountMenu, discordButton, withHomeUp } from '../account.js';
import { filesApi, state } from '../api.js';
import { ownerButton } from '../botkit.js';
import { siteUrl } from '../sites.js';
import { clear, errorBox, h, icon, loading, toast } from '../ui.js';
import { browser } from './browser.js';
import { connectPage, devPage } from './connect.js';
import { downloadSync, landing, landingSeen } from './download.js';
import { projectsPage } from './projects.js';
import { MODE_LABEL, fmtSize, visit } from './shared.js';
import { createCard, signIn } from './signin.js';

/** ctx: { parts: ['files', share?, ...path], legalLinks } */
export async function render(app, ctx) {
  const mine = ++visit.token;
  visit.landingDone = null;
  document.title = 'Forge Sync · Forge';
  const body = h('div.fs-page', loading('Checking…'));
  const lockBtn = h('button.btn.ghost.sm', { type: 'button', hidden: true }, icon('lock'), 'Lock');
  const who = h('span', { hidden: true });
  const side = sidebar(ctx.parts);
  clear(app, h('main.fs-shell',
    h('header.fs-top',
      h('button.fs-menu', { type: 'button', 'aria-label': 'Menu', onclick: () => side.classList.toggle('open') }, icon('menu')),
      // The logo goes to your folders (Forge Sync's home); the small button above it goes to the Forge home page.
      withHomeUp(h('a.brand', { href: '#/sync', title: 'Forge Sync home' }, h('img', { src: '/assets/forge-logo-128.webp', alt: '', width: 32, height: 32 }), 'Forge Sync')),
      h('div.fs-top-right', ownerButton(), discordButton(), lockBtn, who)),
    h('div.fs-body', side,
      h('div.fs-main', body, ctx.legalLinks()))));
  side.addEventListener('click', (e) => { if (e.target.closest('a')) side.classList.remove('open'); });
  if (!landingSeen() && ctx.parts[1] !== 'connect') { clear(body, landing(() => render(app, ctx))); return; }

  let status;
  try { status = await filesApi('status'); } catch (err) { clear(body, errorBox(err)); return; }
  if (mine !== visit.token) return;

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
  await browser(body, status, share, pathParts.join('/'), () => mine === visit.token, relock);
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
      item('about', '#/sync', 'sync', 'Forge Sync home'),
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
