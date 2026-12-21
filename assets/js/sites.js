// Where each part of Forge lives. Every link between the parts goes through siteUrl(), so turning on a
// subdomain is one switch here (after its Cloudflare address and Discord sign-in link are set up).
//   forgedashboard.org         the welcome page: what Forge is and what we offer
//   bots.forgedashboard.org    the Discord bots: features, "what can Forge replace?", and the bot dashboard
//   games.forgedashboard.org   the Forge Games Dashboard for players
//   sync.forgedashboard.org    Forge Sync (already live)
export const SUBDOMAINS_LIVE = { bots: true, games: true, sync: true };

const ROOT = 'forgedashboard.org';
const onForge = () => location.hostname === ROOT || location.hostname.endsWith('.' + ROOT);

/** Which part this address is: 'bots', 'games', 'sync' or 'main'. */
export function hostKind() {
  const m = /^(bots|games|sync)\./i.exec(location.hostname);
  return m ? m[1].toLowerCase() : 'main';
}

/**
 * A link to one part of Forge. Stays on this address (a #/ page) until that part's subdomain is switched on,
 * and always on test and local copies of the site.
 *   siteUrl('bots')            the bots landing page
 *   siteUrl('bots', '#/servers')
 *   siteUrl('games')           the Forge Games Dashboard
 *   siteUrl('main')            the welcome page
 */
export function siteUrl(kind, hash = '') {
  const local = {
    main: '/#/', bots: '/#/bots', games: '/games', sync: '/#/sync'
  };
  const sub = kind === 'main' ? '' : kind;
  const live = kind === 'main' ? hostKind() !== 'main' : SUBDOMAINS_LIVE[kind];
  if (!onForge() || !live) return hash ? (kind === 'games' ? '/games' + hash : '/' + hash) : local[kind];
  const base = `https://${sub ? sub + '.' : ''}${ROOT}`;
  return base + (kind === 'games' && !hash ? '/' : '/') + (hash || '');
}
