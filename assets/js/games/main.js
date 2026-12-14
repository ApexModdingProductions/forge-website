// Forge Games staff controls in the Forge Discord dashboard: #/games and #/games/g/<serverId>/<page>.
// Players use the separate Forge Games Dashboard at /games (games/app.js).
import { gamesBot, state } from '../api.js';
import { h, clear, loading, errorBox, icon } from '../ui.js';
import { serverPicker, botShell, markCurrent, botInfo } from '../botkit.js';
import { G, money } from './kit.js';

// level = Forge staff level needed. module = file in ./staff when it differs from the id.
const PAGES = [
  { id: 'overview', label: 'Overview', icon: 'home', section: 'Forge Games', level: 2 },
  { id: 'giveaways', label: 'Giveaways & drops', icon: 'gift', section: 'Staff', level: 2, module: 'hosting' },
  { id: 'money', label: 'Money tools', icon: 'coins', section: 'Staff', level: 2 },
  { id: 'log', label: 'Money log', icon: 'logs', section: 'Staff', level: 2 },
  { id: 'features', label: 'Features', icon: 'toggle', section: 'Server', level: 3 },
  { id: 'bank', label: 'Bank & money', icon: 'shield', section: 'Server', level: 3 },
  { id: 'items', label: 'Items', icon: 'cart', section: 'Server', level: 3 },
  { id: 'jobs', label: 'Jobs', icon: 'bolt', section: 'Server', level: 3 },
  { id: 'settings', label: 'More settings', icon: 'settings', section: 'Server', level: 3, module: 'more' },
  { id: 'roles', label: 'Staff roles', icon: 'roles', section: 'Server', level: 3 }
];
// Old links (player pages and earlier staff pages) go to the right place.
const PLAYER_PAGES = new Set(['wallet', 'play', 'earn', 'shop', 'leaderboard', 'history']);
const ALIASES = { hosting: 'giveaways', shopedit: 'items' };

let shellGuild = null;
let shellEls = null;

function renderServers(app, helpers) {
  shellGuild = null;
  state.gamesGuildId = null;
  return serverPicker(app, 'games', helpers, {
    intro: 'Staff controls for Forge Games. Looking for your wallet and the games? Open the Forge Games Dashboard.',
    before: () => h('a.btn.primary', { href: '/games', style: { marginBottom: '16px' } }, icon('game'), 'Open the Forge Games Dashboard'),
    load: async () => {
      const [guilds, info] = await Promise.all([gamesBot('me.guilds', { guildId: null }), botInfo('games')]);
      return { guilds, info };
    },
    canOpen: g => g.level >= 2,
    describe: g => (g.level >= 2 ? (!g.enabled ? 'Games are off here' : 'Manage') : ['Not staff here · ', g.netWorth !== null ? ['your net worth ', money(g.netWorth)] : 'play on the Forge Games Dashboard'])
  });
}

const level = () => G.home?.me?.access?.level || 0;
const visible = () => PAGES.filter(p => level() >= p.level);

async function renderGuild(app, guildId, page, helpers) {
  if (PLAYER_PAGES.has(page)) { location.replace(`/games#/${guildId}/${page}`); return; }
  page = ALIASES[page] || page;
  if (shellGuild !== guildId || state.gamesGuildId !== guildId || !shellEls?.content.isConnected) {
    state.gamesGuildId = guildId;
    G.listeners = new Set();
    clear(app, h('main.center-page', loading('Opening Forge Games…')));
    try {
      G.home = await gamesBot('player.home');
    } catch (err) {
      clear(app, h('main.center-page', h('p', h('a', { href: '#/games' }, '← Back to servers')), errorBox(err)));
      return;
    }
    if (level() < 2) {
      clear(app, h('main.center-page', h('div.card.empty', h('h3', 'These are staff controls'), h('p', 'Your wallet and the games are on the Forge Games Dashboard.'), h('a.btn.primary', { href: `/games#/${guildId}/wallet` }, 'Open the Forge Games Dashboard'))));
      return;
    }
    // The shared channel and role pickers read state.meta.
    state.meta = null;
    try { const m = await gamesBot('staff.meta'); state.meta = { guild: G.home.guild, channels: m.channels, roles: m.roles, staff: m }; } catch {}
    const notices = [];
    if (G.home.config && G.home.config.enabled === false) notices.push(h('div.notice.warn', 'Forge Games is switched off in this server. Turn it on under Features.'));
    shellEls = botShell(app, 'games', helpers, {
      guild: G.home.guild,
      pages: visible(),
      href: id => `#/games/g/${guildId}/${id}`,
      access: G.home.me.access.levelName,
      sideExtra: h('a.g-mini.single', { href: `/games#/${guildId}/wallet`, title: 'The player side' }, icon('game'), h('span', 'Forge Games Dashboard')),
      notices,
      otherBots: level() >= 3
    });
    shellGuild = guildId;
  }
  G.listeners = new Set();
  const def = visible().find(p => p.id === page) || visible()[0];
  markCurrent(shellEls.nav, def.id);
  document.title = `${def.label} · ${G.home.guild.name} · Forge Games`;
  const root = shellEls.content;
  clear(root, loading());
  window.scrollTo(0, 0);
  try {
    const mod = await import(`./staff/${def.module || def.id}.js`);
    const token = Symbol('render');
    renderGuild.token = token;
    const out = h('div');
    await mod.render(out, { go: (p) => { location.hash = `#/games/g/${guildId}/${p}`; } });
    if (renderGuild.token === token) clear(root, out);
  } catch (err) {
    console.error(err);
    clear(root, errorBox(err));
  }
}

export async function render(app, { parts, ...helpers }) {
  if (parts[0] === 'g' && /^\d{17,20}$/.test(parts[1] || '')) return renderGuild(app, parts[1], parts[2] || 'overview', helpers);
  return renderServers(app, helpers);
}
