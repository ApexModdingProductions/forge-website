// Owner panel: FORGE Monitor (everything at once), one tab per Forge bot (the same layout
// for each), and File sharing. Bot owners and bot managers only; every action is checked again
// by the bot or the website.
import { h, clear, loading } from '../ui.js';
import { topnav } from '../botkit.js';
import { site } from '../api.js';

const TABS = [
  { id: 'monitor', label: 'FORGE Monitor', hash: '#/owner', title: 'FORGE Monitor',
    text: 'Every Forge bot and the website at a glance. Start, stop, restart or redeploy one bot or all of them, and restart the website.' },
  { id: 'utility', label: 'Forge', hash: '#/owner/utility', title: 'Forge',
    text: 'Forge as a whole: controls, status, profile, servers, bot managers and saved data.' },
  { id: 'ai', label: 'Forge AI', hash: '#/owner/ai', title: 'Forge AI',
    text: 'Forge AI as a whole: controls, status, profile, servers and AI models.' },
  { id: 'games', label: 'Forge Games', hash: '#/owner/games', title: 'Forge Games',
    text: 'Forge Games as a whole: controls, status, profile, servers and the economy in numbers.' },
  { id: 'files', label: 'Forge Sync', hash: '#/owner/files', title: 'Forge Sync',
    text: 'Forge Sync: who can get in, storage requests, the blacklist, promotions, discount codes and plans.' },
  { id: 'pc', label: 'Forge PC', hash: '#/owner/pc', title: 'Forge PC', main: true,
    text: 'Only you see this tab. Where Forge keeps every file on the hosting PC, its drives and second copies, folders you share from it, and the lock.' },
  { id: 'team', label: 'Team', hash: '#/owner/team', title: 'Team',
    text: 'Co-owners, administrators and developers: who helps run Forge and what each can do.' }
];
// Which tabs each role sees (the website and the bots check every action again).
const ROLE_TABS = {
  owner: ['monitor', 'utility', 'ai', 'games', 'files', 'team'],
  coowner: ['monitor', 'utility', 'ai', 'games', 'files', 'team'],
  dev: ['monitor', 'utility', 'ai', 'games', 'files'],
  admin: ['files']
};

function tabBar(active, tabs) {
  return h('nav.owner-tabs', { 'aria-label': 'Owner panel sections' },
    tabs.map(t => h('a', { href: t.hash, 'aria-current': t.id === active ? 'page' : null }, t.label)));
}

/** helpers: { userBadge, legalLinks, doLogout } from main.js */
export async function render(app, helpers) {
  const sub = location.hash.replace(/^#\/owner\/?/, '').split(/[/?]/)[0];
  let me = null;
  try { me = await site('me'); } catch {}
  // Older website or no role: show the owner layout (each action is still refused if not allowed).
  // main: only for the one account that owns the hosting PC.
  const allowed = TABS.filter(t => t.main ? me?.main === true : (ROLE_TABS[me?.role] || ROLE_TABS.owner).includes(t.id));
  const tab = allowed.find(t => t.id === sub) || allowed[0];
  document.title = `Owner panel · ${tab.title}`;
  const body = h('div', loading());
  clear(app, h('main.center-page.wide.owner-page',
    topnav(null, helpers),
    h('div.page-head', h('div', h('h1', 'Owner panel', me?.roleName && me.role !== 'owner' ? h('span.badge.accent', { style: { marginLeft: '10px', verticalAlign: 'middle' } }, me.roleName) : null), h('p', tab.text))),
    tabBar(tab.id, allowed),
    body,
    helpers.legalLinks()));
  if (tab.id === 'monitor') return (await import('./ownermonitor.js')).render(body);
  if (tab.id === 'files') return (await import('./ownerfiles.js')).render(body);
  if (tab.id === 'pc') return (await import('./ownerfiles.js')).renderPc(body);
  if (tab.id === 'team') return (await import('./ownerteam.js')).render(body);
  const tabs = await import('./ownertabs.js');
  return tabs[tab.id](body);
}
