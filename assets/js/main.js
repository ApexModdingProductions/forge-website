import { getSession, bot, state, loadMeta } from './api.js';
import { renderAccount, renderSignIn, accountMenu, signOut } from './account.js';
import { h, clear, icon, loading, errorBox, toast } from './ui.js';
import { BOTS, BOT_ORDER, botShell, markCurrent } from './botkit.js';
import { startEmojiPicker } from './emoji.js';
import { hostKind, siteUrl, movedUrl } from './sites.js';

const app = document.getElementById('app');

// Server pages: route -> { label, icon, module, section }
const PAGES = [
  // cap = what the page needs (Forge role groups; see FORGE/src/utils/access.js)
  { id: 'overview', label: 'Overview', icon: 'home', section: 'Server', cap: 'view' },
  { id: 'settings', label: 'Settings', icon: 'settings', section: 'Server', cap: 'settings' },
  { id: 'roles', label: 'Staff roles', icon: 'roles', section: 'Server', cap: 'settings' },
  { id: 'features', label: 'Features', icon: 'toggle', section: 'Server', cap: 'settings' },
  { id: 'automod', label: 'Auto-mod', icon: 'shield', section: 'Server', cap: 'settings' },
  { id: 'alts', label: 'Alt detection', icon: 'search', section: 'Server', cap: 'moderation' },
  { id: 'antinuke', label: 'Anti-nuke', icon: 'lock', section: 'Server', cap: 'settings' },
  { id: 'verification', label: 'Verification', icon: 'check', section: 'Community', cap: 'settings' },
  { id: 'tickets', label: 'Tickets', icon: 'ticket', section: 'Community', cap: 'tickets' },
  { id: 'applications', label: 'Applications', icon: 'form', section: 'Community', cap: 'community' },
  { id: 'welcome', label: 'Welcome', icon: 'wave', section: 'Community', cap: 'settings' },
  { id: 'suggestions', label: 'Suggestions', icon: 'bulb', section: 'Community', cap: 'community' },
  { id: 'panels', label: 'Other panels', icon: 'panel', section: 'Community', cap: 'community' },
  { id: 'roletools', label: 'Role tools', icon: 'roles', section: 'Community', cap: 'settings' },
  { id: 'invites', label: 'Invites', icon: 'link', section: 'Community', cap: 'settings' },
  { id: 'autoreplies', label: 'Auto replies', icon: 'message', section: 'Community', cap: 'community' },
  { id: 'tools', label: 'Tools', icon: 'bolt', section: 'Community', cap: 'community' },
  { id: 'members', label: 'Members', icon: 'user', section: 'Staff', cap: 'moderation' },
  { id: 'moderation', label: 'Moderation', icon: 'gavel', section: 'Staff', cap: 'moderation' },
  { id: 'messages', label: 'Send message', icon: 'message', section: 'Staff', cap: 'community' },
  { id: 'logs', label: 'Records', icon: 'logs', section: 'Staff', cap: 'tickets' },
  { id: 'commands', label: 'All commands', icon: 'terminal', section: 'Staff', cap: 'view' },
  { id: 'bot', label: 'Bot profile', icon: 'bot', section: 'Staff', cap: 'settings' }
];

function parseRoute() {
  const hash = location.hash.replace(/^#\/?/, '');
  const [pathPart, query = ''] = hash.split('?');
  const parts = pathPart.replace(/#.*$/, '').split('/').filter(Boolean); // #/sync#pricing: the page is sync, #pricing a spot on it
  return { parts, query: new URLSearchParams(query) };
}

export function go(path) {
  location.hash = `#/${path}`;
}

// Discord's logo mark, drawn inline (no external image).
function discordMark(size = 22) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('fill', 'currentColor');
  p.setAttribute('d', 'M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.4C.6 9 0 13.6.3 18.1a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.8-13.7zM8.3 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm7.4 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z');
  svg.appendChild(p);
  return svg;
}


// ---------- the places: Discord bots, Forge Sync, Forge Files, Forge Games Dashboard ----------
function hubCards() {
  const chips = (list) => h('div.hub-chips', list.map(t => h('span.hub-chip', t)));
  return h('div.hub',
    h('div.hub-grid',
      h('a.hub-card', { href: siteUrl('bots'), 'data-product': 'discord' },
        h('span.hub-ic.discord', discordMark(30)),
        h('h2', 'Discord bots'),
        h('p', 'Forge, Forge AI and Forge Games: set them up for your servers, change their settings and see what they do.'),
        chips(BOT_ORDER.map(k => BOTS[k].name)),
        h('span.hub-go', 'See the bots →')),
      h('a.hub-card', { href: siteUrl('sync'), 'data-product': 'files' },
        h('span.hub-ic', icon('sync')),
        h('h2', 'Forge Sync'),
        h('p', 'The app that keeps a project folder the same on every teammate\'s PC, live.'),
        chips(['Live sync', 'Teams', 'GitHub or Forge server', 'Game engines']),
        h('span.hub-go', 'Open Forge Sync →'))),
    h('a.hub-card.wide', { href: siteUrl('sync', '#/files'), 'data-product': 'files' },
      h('span.hub-ic', icon('folder')),
      h('div.grow', h('h2', 'Forge Files'), h('p', 'Online storage in your browser: upload your files, open them anywhere and share them with a link. No app needed.')),
      h('span.hub-go', 'Open →')),
    h('a.hub-card.wide', { href: siteUrl('games'), 'data-product': 'games-play' },
      h('span.hub-ic', icon('cards')),
      h('div.grow', h('h2', 'Forge Games Dashboard'), h('p', 'Your wallet and the games: blackjack, slots, roulette and more, the shop, leaderboards and giveaways.')),
      h('span.hub-go', 'Play →')));
}

// ---------- signed out: sign in to open the page you asked for ----------
function renderLanding(query) {
  const msg = query.get('login') === 'failed' ? 'Login did not complete. Please try again.'
    : query.get('login') === 'canceled' ? 'Login was canceled.' : null;
  document.title = 'Forge';
  // After login, go back to the page they were trying to open (or the home page).
  const want = location.hash && !location.hash.startsWith('#/?') && location.hash !== '#/' ? `/${location.hash}` : '/#/';
  if (hostKind() === 'bots') {
    // bots.forgedashboard.org: the bot dashboards need Discord, so only the Discord button.
    clear(app, h('main.landing',
      h('div.landing-box',
        h('img.logo', { src: '/assets/forge-logo.webp', alt: 'Forge Development Team logo', width: 160, height: 160 }),
        h('h1', 'Forge bots'),
        h('p', 'Sign in to set up Forge, Forge AI and Forge Games on your servers.'),
        msg ? h('div.notice.warn', msg) : null,
        // The bots are Discord bots: sign in with Discord only.
        h('div.login-buttons', h('a.btn.big.discord-login', { href: `/auth/login?next=${encodeURIComponent(want)}` }, discordMark(), 'Sign in with Discord')),
        h('p.small', h('a', { href: '#/bots' }, 'What the bots do'), ' · ', h('a', { href: '#/replace' }, 'Which of your bots can Forge replace?')),
        h('div.points.small',
          h('div', 'Forge only reads who you are (your Discord name and picture), never your password or messages.'),
          h('div', 'You can manage a server if you have the right staff role or Manage Server there.')),
        legalLinks())));
    return;
  }
  clear(app, h('main.landing',
    h('div.landing-box.wide',
      h('img.logo', { src: '/assets/forge-logo.webp', alt: 'Forge Development Team logo', width: 160, height: 160 }),
      h('h1', 'Forge'),
      h('p', 'Sign in with Discord to use Forge: the Forge Discord bots and Forge Sync. Forge Sync also needs Google, which you link on your Account page.'),
      msg ? h('div.notice.warn', msg) : null,
      h('div.login-buttons', h('a.btn.big.discord-login', { href: `/auth/login?next=${encodeURIComponent(want)}` }, discordMark(), 'Sign in with Discord')),
      h('p.small.muted.landing-or', 'Or go straight to:'),
      hubCards(),
      h('div.points.small',
        h('div', 'You log in with Discord. Forge only reads who you are (your Discord name and picture), never your password or messages.'),
        h('div', 'You can manage a server if you have the right staff role or Manage Server there.')
      ),
      legalLinks()
    )
  ));
}

// What the shared pages need from here.
const helpers = () => ({ userBadge, legalLinks, doLogout });

function legalLinks() {
  return h('nav.legal-links', { 'aria-label': 'About Forge' },
    h('a', { href: '/docs' }, 'Docs'), h('a', { href: '/privacy' }, 'Privacy Policy'), h('a', { href: '/terms' }, 'Terms of Service'));
}

// Your picture, top right: your account, switching accounts, adding one, signing out (account.js).
function userBadge() {
  return accountMenu(state.user);
}

function doLogout() {
  return signOut(false);
}

// Owner-only pages are hidden unless the logged-in user is the bot owner (the bot checks again).
// Pages this person's Forge role allows (older bots send no access info: show everything).
const canDo = (cap) => { const c = state.meta?.me?.access?.can; return !c || !cap || Boolean(c[cap]); };
const visiblePages = () => PAGES.filter(p => (!p.ownerOnly || state.meta?.me?.canControlBot) && canDo(p.cap));

// ---------- server shell ----------
let shellGuild = null;
let shellEls = null;

function buildShell() {
  const g = state.meta.guild;
  const viewOnly = state.meta.me?.viewOnly
    ? h('div.notice.warn.viewonly', h('strong', 'View only. '), 'You are not in this server, so you can look around (records, settings, cases) but not change anything. ', h('a', { href: '#/owner/utility' }, 'Back to the Owner panel'))
    : null;
  shellEls = botShell(app, 'utility', helpers(), {
    guild: g,
    pages: visiblePages(),
    href: id => `#/g/${state.guildId}/${id}`,
    access: state.meta.me?.access && !state.meta.me.viewOnly ? state.meta.me.access.levelName : null,
    notices: viewOnly ? [viewOnly] : []
  });
}

async function renderGuild(guildId, page) {
  if (state.guildId !== guildId) { state.guildId = guildId; state.meta = null; shellGuild = null; }
  if (shellGuild !== guildId) {
    clear(app, h('main.center-page', loading('Opening server…')));
    try {
      await loadMeta(true);
    } catch (err) {
      clear(app, h('main.center-page', h('p', h('a', { href: '#/servers' }, '← Back to servers')), errorBox(err)));
      return;
    }
    buildShell();
    shellGuild = guildId;
  }
  const def = visiblePages().find(p => p.id === page) || visiblePages()[0] || PAGES[0];
  markCurrent(shellEls.nav, def.id);
  document.title = `${def.label} · ${state.meta.guild.name} · Forge`;
  const root = shellEls.content;
  clear(root, loading());
  window.scrollTo(0, 0);
  try {
    const mod = await import(`./pages/${def.id}.js`);
    const token = Symbol('render');
    renderGuild.token = token;
    const out = h('div');
    await mod.render(out, { go, refreshMeta: () => loadMeta(true) });
    if (renderGuild.token === token) clear(root, out);
  } catch (err) {
    console.error(err);
    clear(root, errorBox(err));
  }
}

// ---------- router ----------
async function route() {
  const { parts, query } = parseRoute();
  // A page opened on the wrong address (an old link, say) moves to the address it belongs to.
  const moved = movedUrl(parts);
  if (moved) { location.replace(moved); return; }
  // Each address has one home page, #/. Old links to #/home (and to the bots' old home, #/discord) open it.
  if (parts[0] === 'home' && hostKind() !== 'sync') { location.replace('#/'); return; }
  if (parts[0] === 'discord') { location.replace(siteUrl('bots')); return; }
  // Public application form: #/apply/<serverId>/<applicationId>
  if (parts[0] === 'apply' && /^\d{17,20}$/.test(parts[1] || '') && parts[2]) {
    shellGuild = null;
    const mod = await import('./pages/apply.js');
    return mod.render(app, { guildId: parts[1], appId: decodeURIComponent(parts[2]), user: state.user, legalLinks });
  }
  // Alt detection: the account check members do when they press Verify: #/verify/<serverId>
  if (parts[0] === 'verify' && /^\d{17,20}$/.test(parts[1] || '')) {
    shellGuild = null;
    const mod = await import('./pages/verify.js');
    return mod.render(app, { guildId: parts[1], user: state.user, legalLinks });
  }
  // A content creator's own page: #/creator/<serverId>
  if (parts[0] === 'creator' && /^\d{17,20}$/.test(parts[1] || '')) {
    shellGuild = null;
    const mod = await import('./pages/creator.js');
    return mod.render(app, { guildId: parts[1], query, user: state.user, legalLinks });
  }
  // Share links (#/s/<token>) and file sharing work without a Discord login, so they are routed before the login check.
  if (parts[0] === 's' && /^[\w-]{10,64}$/.test(parts[1] || '')) {
    shellGuild = null;
    const mod = await import('./sync/links.js');
    return mod.renderLink(app, { token: parts[1], legalLinks });
  }
  if (parts[0] === 'files') {
    shellGuild = null;
    const mod = await import('./sync/page.js');
    return mod.render(app, { parts, legalLinks });
  }
  // Forge Sync's sales page: #/sync, and the home page of sync.forgedashboard.org (which only serves Forge Sync).
  if (parts[0] === 'sync' || (hostKind() === 'sync' && !['s', 'files', 'account', 'signin'].includes(parts[0]))) {
    shellGuild = null;
    const mod = await import('./sync/sales.js');
    return mod.renderSales(app, { legalLinks });
  }
  // "Which of your bots can Forge replace?": its own page (public, works signed in or not)
  if (parts[0] === 'replace') {
    shellGuild = null;
    const mod = await import('./pages/landing.js');
    return mod.renderReplace(app, { legalLinks });
  }
  // The Discord bots landing page: #/bots, and the home page of bots.forgedashboard.org
  if (parts[0] === 'bots' || (hostKind() === 'bots' && parts.length === 0)) {
    shellGuild = null;
    const mod = await import('./pages/landing.js');
    return mod.renderBotsLanding(app, { legalLinks });
  }
  // forgedashboard.org: the welcome page, for everyone (signed in or not)
  if (parts.length === 0) {
    shellGuild = null;
    const mod = await import('./pages/landing.js');
    return mod.renderWelcome(app, { query, legalLinks });
  }
  if (parts[0] === 'account') { shellGuild = null; return renderAccount(app, { query, legalLinks }); }
  if (parts[0] === 'signin') { shellGuild = null; return renderSignIn(app, { query, legalLinks }); }
  if (!state.user) { renderLanding(query); return; }
  if (parts[0] === 'g' && /^\d{17,20}$/.test(parts[1] || '')) return renderGuild(parts[1], parts[2] || 'overview');
  if (parts[0] === 'servers') {
    shellGuild = null;
    const mod = await import('./pages/servers.js');
    return mod.render(app, helpers());
  }
  if (parts[0] === 'ai') {
    // Forge AI has its own pages; it borrows state.meta for the channel/role pickers, so Forge reloads its own after.
    shellGuild = null;
    state.guildId = null;
    const mod = await import('./ai/main.js');
    return mod.render(app, { parts: parts.slice(1), ...helpers() });
  }
  if (parts[0] === 'games') {
    // Forge Games has its own pages; like Forge AI it borrows state.meta for the channel/role pickers.
    shellGuild = null;
    state.guildId = null;
    const mod = await import('./games/main.js');
    return mod.render(app, { parts: parts.slice(1), ...helpers() });
  }
  if (parts[0] === 'owner') {
    shellGuild = null;
    const mod = await import('./pages/owner.js');
    return mod.render(app, helpers());
  }
  go('servers');
}

async function boot() {
  try {
    state.user = await getSession();
  } catch (err) {
    clear(app, h('main.center-page', errorBox(err)));
    return;
  }
  if (state.user && location.hash.startsWith('#/?')) {
    go('');
    return; // hashchange will route
  }
  route();
}

window.addEventListener('hashchange', route);
startEmojiPicker();
window.addEventListener('unhandledrejection', e => toast(e.reason?.message || 'Something went wrong', 'error'));
boot();
