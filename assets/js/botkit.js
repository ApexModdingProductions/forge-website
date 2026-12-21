// One layout for every Forge bot on the website: the same top bar, server picker and sidebar.
// Forge, Forge AI and Forge Games only differ in their own menu and their own extras.
import { bot, aiBot, gamesBot, state, site } from './api.js';
import { h, add, clear, icon, loading, errorBox, guildIcon } from './ui.js';
import { discordButton, withHomeUp } from './account.js';
import { hostKind, siteUrl } from './sites.js';

export const BOT_ORDER = ['utility', 'ai', 'games'];
export const BOTS = {
  utility: {
    key: 'utility', name: 'Forge', short: 'Forge', icon: 'shield', call: bot, stateKey: 'bot',
    list: '#/servers', home: (id) => `#/g/${id}/overview`, owner: '#/owner/utility',
    blurb: 'Tickets, applications, moderation, welcome cards, logging, role tools and every slash command.'
  },
  ai: {
    key: 'ai', name: 'Forge AI', short: 'AI', icon: 'bot', call: aiBot, stateKey: 'aiBot',
    list: '#/ai', home: (id) => `#/ai/g/${id}/overview`, owner: '#/owner/ai',
    blurb: 'An AI that knows your server. Give it a goal, a personality and your server\'s info, and it answers members and builds channels and roles for you.'
  },
  games: {
    key: 'games', name: 'Forge Games', short: 'Games', icon: 'game', call: gamesBot, stateKey: 'gamesBot',
    list: '#/games', home: (id) => `#/games/g/${id}/overview`, owner: '#/owner/games',
    blurb: 'Staff controls for the economy and games: features, bank, items, jobs, giveaways and money tools. Players use the Forge Games Dashboard.'
  }
};

/** bot.info for one bot (cached for the visit). Never throws: null when the bot is offline. */
export async function botInfo(key) {
  const b = BOTS[key];
  if (state[b.stateKey]) return state[b.stateKey];
  try { state[b.stateKey] = await b.call('bot.info', { guildId: null }); } catch { return null; }
  return state[b.stateKey];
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

/** Home + the Utility / AI / Games switch: the same row at the top of every page. */
function productSwitch(current) {
  return h('nav.product-switch', { 'aria-label': 'Where to go' },
    // siteUrl: these are the bots' pages, so from the Owner panel on another address they go to bots.forgedashboard.org.
    h('a.ps-home', { href: siteUrl('bots', '#/home'), 'aria-current': current === 'home' ? 'page' : null }, icon('home'), h('span', 'Home')),
    BOT_ORDER.map(k => h('a', { href: siteUrl('bots', BOTS[k].list), 'aria-current': current === k ? 'page' : null }, icon(BOTS[k].icon), h('span', BOTS[k].short))));
}

/**
 * The top bar on every page outside a server: logo, the bot switch, then Owner panel,
 * Discord, Install (for the bot you're on) and you.
 * current = 'home' | 'utility' | 'ai' | 'games' | null
 */
export function topnav(current, helpers) {
  const bot = BOTS[current] || null; // null on Home and the Owner panel
  const owner = ownerButton(bot ? bot.owner : '#/owner');
  const support = discordButton(); // always shown: the Forge server, or the bot's own Discord link when the owner set one
  const install = bot ? h('a.btn.sm.primary', { target: '_blank', rel: 'noopener', hidden: true }, `Install ${bot.name}`) : null;
  botInfo(bot ? current : 'utility').then(info => {
    if (!info) return;
    if (/^https:\/\/(discord\.gg|(www\.)?discord\.com)\//.test(info.supportUrl || '')) support.href = info.supportUrl;
    if (install && info.inviteUrl) { install.href = info.inviteUrl; install.hidden = false; }
  });
  return h('header.topnav',
    // The logo goes to this section's home (your bots); the small button above it goes to the Forge home page.
    withHomeUp(h('a.brand', { href: hostKind() === 'main' ? '#/home' : siteUrl('bots', '#/home'), title: 'Your bots' }, h('img', { src: '/assets/forge-logo-128.webp', alt: '', width: 34, height: 34 }), 'Forge')),
    // The bot switch is for the bots; the hub on forgedashboard.org covers bots, Forge Sync and games alike.
    hostKind() === 'main' && current === 'home' ? h('div', { style: { flex: '1' } }) : productSwitch(current),
    h('div.row.topnav-links', owner, support, install, helpers.userBadge()));
}

/** "Home / …" */
export function crumbs(...last) {
  const parts = [h('a', { href: '#/home' }, 'Home')];
  for (const p of last) parts.push(' / ', p);
  return h('p.crumbs', parts);
}

/**
 * The "choose a server" page, the same for every bot.
 * opts: {
 *   intro: text under the title,
 *   load: async () => ({ guilds, info }),
 *   describe(g): subtitle line, canOpen(g): boolean, href(g): link,
 *   before(info): optional node above the list (warnings)
 * }
 */
export async function serverPicker(app, key, helpers, opts) {
  const b = BOTS[key];
  document.title = b.name;
  const body = h('div', loading('Finding your servers…'));
  clear(app, h('main.center-page',
    topnav(key, helpers),
    crumbs(b.name),
    h('div.page-head', h('div', h('h1', b.name), h('p', opts.intro))),
    body,
    helpers.legalLinks()));
  try {
    const { guilds: all, info } = await opts.load();
    // Only the servers you can open: the others aren't listed at all.
    const guilds = opts.canOpen ? all.filter(g => opts.canOpen(g)) : all;
    const before = opts.before ? opts.before(info) : null;
    if (!guilds.length) {
      clear(body, before, h('div.card.empty',
        h('span.product-icon', icon(b.icon)),
        h('h3', `No servers to manage with ${b.name} yet`),
        h('p', `Add ${b.name} to a server you manage, then come back here.`),
        info?.inviteUrl ? h('a.btn.primary', { href: info.inviteUrl, target: '_blank', rel: 'noopener' }, `Install ${b.name}`) : null));
      return;
    }
    clear(body, before,
      h('div.servers', guilds.map(g => h('a.server', { href: opts.href ? opts.href(g) : b.home(g.id) },
          guildIcon(g),
          h('div', { style: { minWidth: '0' } }, h('div.sname', g.name), h('div.small.muted', opts.describe(g)))))));
  } catch (err) {
    clear(body, errorBox(err));
  }
}

/**
 * The sidebar + content frame inside a server, the same for every bot.
 * opts: {
 *   guild, pages: [{ id, label, icon, section }], href(id),
 *   access: level name or null, sideExtra: node (under the server name),
 *   topExtra: node (right side of the phone top bar), notices: [nodes],
 *   otherBots: true to show links to the other Forge bots in this server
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
  // The other Forge bots, only when they are in this server too.
  const others = h('div.nav.nav-others', { hidden: true }, h('div.nav-sep', 'Also in this server'));
  if (opts.otherBots !== false) {
    for (const k of BOT_ORDER.filter(x => x !== key)) {
      const link = h('a.switch-bot', { href: BOTS[k].home(g.id), hidden: true }, icon(BOTS[k].icon), BOTS[k].name);
      add(others, link);
      BOTS[k].call('guild.presence', { guildId: g.id }).then(r => { if (r?.present) { link.hidden = false; others.hidden = false; } }).catch(() => {});
    }
  }
  const side = h('aside.side',
    h('div.side-brand',
      h('a.side-brand-link', { href: b.list, title: 'All your servers' }, h('img', { src: '/assets/forge-logo-128.webp', alt: '', width: 28, height: 28 }), h('span', b.name)),
      h('a.side-home', { href: '#/home', title: 'Home', 'aria-label': 'Home' }, icon('home'))),
    h('div.side-switch', productSwitch(key)), // phones: the bot switch lives in the menu
    h('div.side-head', guildIcon(g, 36), h('div', { style: { minWidth: '0' } }, h('div.gname', g.name), h('a', { href: b.list }, 'Switch server'))),
    opts.sideExtra || null,
    opts.access ? h('div.access-line', 'Your access: ', h('strong', opts.access)) : null,
    nav,
    others,
    h('div.nav.nav-tail', h('a', { href: '/docs', target: '_blank', rel: 'noopener' }, icon('form'), 'Docs')),
    h('div.side-foot', h('img', { src: state.user.avatar, alt: '' }), h('div.who', state.user.name),
      h('button.btn.ghost.icon-btn', { type: 'button', title: 'Log out', 'aria-label': 'Log out', onclick: helpers.doLogout }, icon('logout'))));
  const content = h('div.content');
  const shell = h(`div.shell.bot-${key}`);
  const scrim = h('div.scrim', { hidden: true, onclick: () => toggle(false) });
  const toggle = (open) => { shell.classList.toggle('nav-open', open); scrim.hidden = !open; };
  // The bar across the top inside a server (every screen size): menu (phones), Home,
  // where you are (bot › server › page), and the bot switch.
  const pageName = h('span.ab-page');
  const topbar = h('header.appbar',
    h('button.btn.ghost.icon-btn.ab-menu', { type: 'button', 'aria-label': 'Open menu', onclick: () => toggle(true) }, icon('menu')),
    h('a.btn.ab-home', { href: '#/home', 'aria-label': 'Home' }, icon('home'), h('span', 'Home')),
    h('nav.ab-trail', { 'aria-label': 'You are here' },
      h('a.ab-bot', { href: b.list }, b.name), h('span.ab-sep', { 'aria-hidden': 'true' }, '›'),
      h('span.ab-guild', g.name), h('span.ab-sep.ab-page-sep', { 'aria-hidden': 'true' }, '›'), pageName),
    opts.topExtra ? h('div.ab-extra', opts.topExtra) : null,
    productSwitch(key),
    ownerButton(b.owner));
  nav.addEventListener('click', e => { if (e.target.closest('a')) toggle(false); });
  others.addEventListener('click', e => { if (e.target.closest('a')) toggle(false); });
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
