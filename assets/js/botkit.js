// One layout for every Forge bot on the website: the same top bar, bot switch and sidebar.
// Forge, Forge AI and Forge Games only differ in their own menu and their own extras.
import { bot, aiBot, gamesBot, state, site } from './api.js';
import { h, add, clear, icon, guildIcon } from './ui.js';
import { discordButton, withHomeUp } from './account.js';
import { hostKind, siteUrl } from './sites.js';

export const BOT_ORDER = ['utility', 'ai', 'games'];
export const BOTS = {
  utility: {
    key: 'utility', name: 'Forge', short: 'Forge', icon: 'shield', call: bot, stateKey: 'bot',
    home: (id) => `#/g/${id}/overview`, owner: '#/owner/utility'
  },
  ai: {
    key: 'ai', name: 'Forge AI', short: 'AI', icon: 'bot', call: aiBot, stateKey: 'aiBot',
    home: (id) => `#/ai/g/${id}/overview`, owner: '#/owner/ai'
  },
  games: {
    key: 'games', name: 'Forge Games', short: 'Games', icon: 'game', call: gamesBot, stateKey: 'gamesBot',
    home: (id) => `#/games/g/${id}/overview`, owner: '#/owner/games'
  }
};

/** bot.info for one bot (cached for the visit). Never throws: null when the bot is offline. */
export async function botInfo(key) {
  const b = BOTS[key];
  if (state[b.stateKey]) return state[b.stateKey];
  try { state[b.stateKey] = await b.call('bot.info', { guildId: null }); } catch { return null; }
  return state[b.stateKey];
}

/** The "add this bot" link from its bot.info, for one server when given. null when there is none. */
export function inviteFor(info, guildId = null) {
  const url = info?.inviteUrl || '';
  if (!/^https:\/\/(discord\.com|discordapp\.com)\//.test(url)) return null;
  return guildId ? `${url}&guild_id=${guildId}` : url;
}

/** True when the signed-in person owns (or manages) any Forge bot. */
export async function isAnyOwner() {
  try { const me = await site('me'); if (me && me.role) return true; } catch {}
  const infos = await Promise.all(BOT_ORDER.map(botInfo));
  return infos.some(i => i?.isOwner);
}

/**
 * The "Owner panel" button, top right on every page: hidden until we know you own a bot or have a Forge staff role.
 * The check runs once per page load and is shared by every top bar. Elsewhere than the bots' pages it opens the
 * Owner panel on bots.forgedashboard.org.
 */
let ownerCheck = null;
export function ownerButton(href = siteUrl('bots', '#/owner')) {
  const a = h('a.btn.sm.owner-link', { href, hidden: true, title: 'Owner panel', 'aria-label': 'Owner panel' }, icon('crown'), h('span.ol-text', 'Owner panel'));
  if (state.user) (ownerCheck || (ownerCheck = isAnyOwner().catch(() => false))).then((yes) => { a.hidden = !yes; });
  return a;
}

/**
 * Home (My servers), Forge, AI, Games: at the top inside a server, to switch between the bots of that server.
 * A bot that isn't in the server gets a + and opens Discord's "add to server" page instead.
 */
function productSwitch(current, guildId) {
  const link = (k) => {
    const b = BOTS[k];
    const a = h('a', { href: b.home(guildId), 'aria-current': current === k ? 'page' : null }, icon(b.icon), h('span', b.short));
    if (k !== current) b.call('guild.presence', { guildId }).then(async (r) => {
      if (!r || r.present) return;
      a.href = inviteFor(await botInfo(k), guildId) || siteUrl('bots');
      a.target = '_blank'; a.rel = 'noopener';
      a.title = `${b.name} isn't in this server yet. Click to add it.`;
      a.classList.add('absent');
      add(a, icon('plus'));
    }).catch(() => {});
    return a;
  };
  return h('nav.product-switch', { 'aria-label': 'Switch bot' },
    h('a.ps-home', { href: '#/servers', title: 'My servers' }, icon('home'), h('span', 'Home')),
    BOT_ORDER.map(link));
}

/** The top bar on My servers and the Owner panel: logo on the left, the bots homepage in the middle; Owner panel, Discord and you on the right. */
export function topnav(helpers) {
  const support = discordButton(); // the Forge server, or the link the owner set
  botInfo('utility').then(info => {
    if (/^https:\/\/(discord\.gg|(www\.)?discord\.com)\//.test(info?.supportUrl || '')) support.href = info.supportUrl;
  });
  // The logo goes to this address's own home; the small button above it goes to the Forge home page.
  const home = hostKind() === 'main' ? siteUrl('main') : siteUrl('bots');
  return h('header.topnav',
    withHomeUp(h('a.brand', { href: home }, h('img', { src: '/assets/forge-logo-128.webp', alt: '', width: 34, height: 34 }), 'Forge')),
    h('nav.product-switch', { 'aria-label': 'Bots homepage' }, h('a.ps-home', { href: siteUrl('bots') }, icon('home'), h('span', 'Bots home'))),
    h('div.row.topnav-links', ownerButton('#/owner'), support, helpers.userBadge()));
}

/**
 * The sidebar + content frame inside a server, the same for every bot.
 * opts: {
 *   guild, pages: [{ id, label, icon, section }], href(id),
 *   access: level name or null, sideExtra: node (under the server name), notices: [nodes]
 * }
 * Returns { nav, content }.
 */
export function botShell(app, key, helpers, opts) {
  const b = BOTS[key];
  const g = opts.guild;
  const nav = h('nav.nav', { 'aria-label': `${b.name} pages` });
  let last = null;
  for (const p of opts.pages) {
    if (p.section !== last) { add(nav, h('div.nav-sep', p.section)); last = p.section; }
    add(nav, h('a', { href: opts.href(p.id), 'data-page': p.id }, icon(p.icon), p.label));
  }
  const side = h('aside.side',
    h('div.side-brand',
      withHomeUp(h('a.side-brand-link', { href: siteUrl('bots'), title: 'Bots home' }, h('img', { src: '/assets/forge-logo-128.webp', alt: '', width: 28, height: 28 }), h('span', b.name)))),
    h('div.side-head', guildIcon(g, 36), h('div', { style: { minWidth: '0' } }, h('div.gname', g.name), h('a', { href: '#/servers' }, 'Switch server'))),
    opts.sideExtra || null,
    opts.access ? h('div.access-line', 'Your access: ', h('strong', opts.access)) : null,
    nav,
    h('div.nav.nav-tail', h('a', { href: '/docs', target: '_blank', rel: 'noopener' }, icon('form'), 'Docs')),
    h('div.side-foot', h('img', { src: state.user.avatar, alt: '' }), h('div.who', state.user.name),
      h('button.btn.ghost.icon-btn', { type: 'button', title: 'Log out', 'aria-label': 'Log out', onclick: helpers.doLogout }, icon('logout'))));
  const content = h('div.content');
  const shell = h(`div.shell.bot-${key}`);
  const scrim = h('div.scrim', { hidden: true, onclick: () => toggle(false) });
  const toggle = (open) => { shell.classList.toggle('nav-open', open); scrim.hidden = !open; };
  // The bar across the top inside a server: where you are on the left, the bot switch in the middle.
  // On phones the switch gets its own row under it.
  const topbar = h('header.appbar',
    h('div.ab-left',
      h('button.btn.ghost.icon-btn.ab-menu', { type: 'button', 'aria-label': 'Open menu', onclick: () => toggle(true) }, icon('menu')),
      h('nav.ab-trail', { 'aria-label': 'You are here' },
        h('span.ab-guild', g.name), h('span.ab-sep', { 'aria-hidden': 'true' }, '›'), h('span.ab-page'))),
    productSwitch(key, g.id),
    h('div.ab-right', ownerButton(b.owner)));
  nav.addEventListener('click', e => { if (e.target.closest('a')) toggle(false); });
  add(shell, side, h('main.main', topbar, opts.notices || [], content), scrim);
  clear(app, shell);
  return { nav, content };
}

/** Highlight the open page in a sidebar, and name it in the top bar. */
export function markCurrent(nav, id) {
  let label = '';
  for (const a of nav.querySelectorAll('a')) {
    if (a.dataset.page === id) { a.setAttribute('aria-current', 'page'); label = a.textContent; } else a.removeAttribute('aria-current');
  }
  const page = document.querySelector('.appbar .ab-page');
  if (page) page.textContent = label;
}
