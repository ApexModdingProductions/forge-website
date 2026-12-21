// The Projects page: every project you are on.
import { filesApi } from '../api.js';
import { clear, errorBox, h, icon, loading } from '../ui.js';
import { encPath, fmtSize } from './shared.js';

// ---------- Projects: every project of every team I am on, and my own backups ----------
export async function projectsPage(body, status) {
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
