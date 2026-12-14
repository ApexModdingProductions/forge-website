// Owner panel: FORGE Monitor (everything at once), one tab per Forge bot (the same layout
// for each), and File sharing. Bot owners and bot managers only; every action is checked again
// by the bot or the website.
import { h, clear, loading } from '../ui.js';
import { topnav } from '../botkit.js';

const TABS = [
  { id: 'monitor', label: 'FORGE Monitor', hash: '#/owner', title: 'FORGE Monitor',
    text: 'Every Forge bot and the website at a glance. Start, stop, restart or redeploy one bot or all of them, and restart the website.' },
  { id: 'utility', label: 'Forge Utility', hash: '#/owner/utility', title: 'Forge Utility',
    text: 'Forge Utility as a whole: controls, status, profile, servers, bot managers and saved data.' },
  { id: 'ai', label: 'Forge AI', hash: '#/owner/ai', title: 'Forge AI',
    text: 'Forge AI as a whole: controls, status, profile, servers and AI models.' },
  { id: 'games', label: 'Forge Games', hash: '#/owner/games', title: 'Forge Games',
    text: 'Forge Games as a whole: controls, status, profile, servers and the economy in numbers.' },
  { id: 'files', label: 'File sharing', hash: '#/owner/files', title: 'File sharing',
    text: 'Forge File Sharing: who can get in, the passcode, and which folders and drives are shared.' }
];

function tabBar(active) {
  return h('nav.owner-tabs', { 'aria-label': 'Owner panel sections' },
    TABS.map(t => h('a', { href: t.hash, 'aria-current': t.id === active ? 'page' : null }, t.label)));
}

/** helpers: { userBadge, legalLinks, doLogout } from main.js */
export async function render(app, helpers) {
  const sub = location.hash.replace(/^#\/owner\/?/, '').split(/[/?]/)[0];
  const tab = TABS.find(t => t.id === sub) || TABS[0];
  document.title = `Owner panel · ${tab.title}`;
  const body = h('div', loading());
  clear(app, h('main.center-page.wide.owner-page',
    topnav(null, helpers),
    h('div.page-head', h('div', h('h1', 'Owner panel'), h('p', tab.text))),
    tabBar(tab.id),
    body,
    helpers.legalLinks()));
  if (tab.id === 'monitor') return (await import('./ownermonitor.js')).render(body);
  if (tab.id === 'files') return (await import('./ownerfiles.js')).render(body);
  const tabs = await import('./ownertabs.js');
  return tabs[tab.id](body);
}
