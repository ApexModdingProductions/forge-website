// Where each part of Forge lives. Every link between the parts goes through siteUrl(), and a page opened on the
// wrong address moves to the right one (so old links, like the ones the bots post in Discord, keep working).
//   forgedashboard.org         the home page (what Forge is) and your account
//   bots.forgedashboard.org    the Discord bots: features, "what can Forge replace?", My servers, server dashboards, Owner panel
//   games.forgedashboard.org   the Forge Games Dashboard for players (/games)
//   sync.forgedashboard.org    Forge Sync: its page, your files and projects, share links
const SUBDOMAINS_LIVE = { bots: true, games: true, sync: true };

const ROOT = 'forgedashboard.org';
const onForge = () => location.hostname === ROOT || location.hostname.endsWith('.' + ROOT);
// Test copies (localhost) can act as one address with ?as=bots|games|sync, to check each one's pages.
const testAs = () => (!onForge() ? (/^(bots|games|sync)$/.exec(new URLSearchParams(location.search).get('as') || '') || [])[0] : null);
// Test copies only: with ?real=1, links to another part show the real forgedashboard.org address, to check them.
const testReal = () => !onForge() && new URLSearchParams(location.search).has('real');

/** Which part this address is: 'bots', 'games', 'sync' or 'main'. */
export function hostKind() {
  const t = testAs();
  if (t) return t;
  const m = /^(bots|games|sync)\./i.exec(location.hostname);
  return m ? m[1].toLowerCase() : 'main';
}

/** The logo of this address (see logo() in ui.js): the games are one of the bots. */
export const brandKind = () => ({ bots: 'bots', games: 'bots', sync: 'sync' }[hostKind()] || 'development');
export const BRAND_NAMES = { development: 'Forge Development', bots: 'Forge Bots', sync: 'Forge Sync' };

/** The browser tab's icon for this address (a page file made for one address already has the right one). */
export function brandTab() {
  const kind = brandKind();
  if (kind === 'development') return;
  for (const [rel, file] of [['icon', 'favicon.ico'], ['apple-touch-icon', 'apple-touch-icon.png']]) {
    document.querySelectorAll(`link[rel="${rel}"]`).forEach((l) => l.remove());
    document.head.append(Object.assign(document.createElement('link'), { rel, href: `/assets/${kind}/${file}` }));
  }
}

/**
 * A link to one part of Forge, with an optional #/ page:
 *   siteUrl('bots')                all about the bots           siteUrl('bots', '#/servers')
 *   siteUrl('games')               the Forge Games Dashboard    siteUrl('games', '#/<serverId>/wallet')
 *   siteUrl('sync')                the Forge Sync page          siteUrl('sync', '#/files')
 *   siteUrl('main')                the home page                siteUrl('main', '#/account')
 * On test copies, and for a part whose address isn't switched on, it stays on this address.
 */
export function siteUrl(kind, hash = '') {
  const games = kind === 'games';
  // The Forge Games Dashboard is its own page (/games): from there, #/ links are its own pages, not this part's.
  const onGamesPage = /^\/games(\.html)?(\/|$)/.test(location.pathname || '/');
  const here = hostKind() === kind && (games || !onGamesPage);
  const live = kind === 'main' ? true : SUBDOMAINS_LIVE[kind];
  if ((!onForge() && !testReal()) || !live || here) {
    if (games) return '/games' + (hash || '');
    if (hash) return (here ? '' : '/') + hash;
    return here ? '#/' : { main: '/#/', bots: '/#/bots', sync: '/#/sync' }[kind];
  }
  const base = `https://${kind === 'main' ? '' : kind + '.'}${ROOT}`;
  return games ? `${base}/games${hash || ''}` : `${base}/${hash || ''}`;
}

// Which address each #/ page belongs to. Pages not listed (account, sign-in, owner panel) work on every address.
const PAGE_HOME = {
  bots: 'bots', replace: 'bots', discord: 'bots', servers: 'bots', g: 'bots', ai: 'bots', games: 'bots', apply: 'bots', creator: 'bots',
  sync: 'sync', files: 'sync', s: 'sync'
};

/**
 * Where this page should really be, or null when it's in the right place.
 * games.forgedashboard.org only has the Forge Games Dashboard (/games), so its other #/ pages go to /games
 * unless they belong to another address.
 */
export function movedUrl(parts, hash = location.hash) {
  if (!onForge()) return null;
  const here = hostKind();
  const owner = PAGE_HOME[parts[0]];
  if (owner && owner !== here && SUBDOMAINS_LIVE[owner]) return siteUrl(owner, hash);
  if (here === 'games' && !owner) return parts[0] === 'home' ? siteUrl('main') : '/games' + (parts.length ? hash : '');
  return null;
}
