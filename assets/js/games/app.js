// Forge Games Dashboard (/games): the player side of Forge Games, apart from the staff controls.
//   /games#/                    choose a server
//   /games#/<serverId>/<page>   wallet, casino, earn, shop, leaderboard, giveaways, history
// Staff controls live in the Forge Discord dashboard: /#/games/g/<serverId>/overview.
import { getSession, gamesBot, state } from '../api.js';
import { h, add, clear, icon, loading, errorBox, guildIcon, toast, when } from '../ui.js';
import { G, money, setWallet, onWallet, on } from './kit.js';
import { siteUrl } from '../sites.js';
import { ownerButton } from '../botkit.js';
import { accountMenu, isGoogleAccount, discordMark, withHomeUp } from '../account.js';

const app = document.getElementById('app');

const PAGES = [
  { id: 'wallet', label: 'Wallet', icon: 'wallet' },
  { id: 'play', label: 'Casino', icon: 'cards', show: () => (G.home.config.features?.games || []).length > 0 },
  { id: 'earn', label: 'Earn', icon: 'work', show: () => ['featWork', 'featFish', 'featHunt', 'featDig', 'featMine', 'featSearch', 'featBeg', 'crimeEnabled', 'robEnabled'].some(on) },
  { id: 'shop', label: 'Shop', icon: 'cart' },
  { id: 'leaderboard', label: 'Leaderboard', icon: 'trophy' },
  { id: 'giveaways', label: 'Giveaways', icon: 'gift', show: () => on('featGiveaways') },
  { id: 'history', label: 'History', icon: 'logs' }
];
const visible = () => PAGES.filter(p => !p.show || p.show());

function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
  return { guildId: /^\d{17,20}$/.test(parts[0] || '') ? parts[0] : null, page: parts[1] || 'wallet' };
}

function brand() {
  return withHomeUp(h('a.gd-brand', { href: '/games#/' }, h('img', { src: '/assets/forge-mark.svg', alt: '', width: 34, height: 34 }),
    h('span', h('strong', 'Forge Games'), h('small', 'Dashboard'))));
}

// Your picture: your account, switching accounts, adding one, signing out (the same menu as the rest of Forge).
function userMenu() {
  if (!state.user) return null;
  return accountMenu(state.user);
}

// ---------- signed out ----------
function renderSignIn() {
  document.title = 'Forge Games Dashboard';
  const next = `/games${location.hash && location.hash !== '#' ? location.hash : '#/'}`;
  clear(app, h('main.gd-landing',
    brand(),
    h('div.gd-hero-card',
      h('h1', 'Your wallet, your games.'),
      h('p', 'Play blackjack, slots, roulette, coinflip and dice, claim your rewards, shop, climb the leaderboard and enter giveaways. It\'s the same wallet you use in Discord.'),
      // Wallets belong to Discord accounts: sign in with Discord only.
      h('div.login-buttons', h('a.btn.big.discord-login', { href: `/auth/login?next=${encodeURIComponent(next)}` }, discordMark(), 'Sign in with Discord')),
      h('p.small.muted', 'Your wallet is your Discord account, the same one you play with in Discord.'),
      h('p.small.muted', 'Forge only reads who you are (your name and picture).')),
    h('nav.legal-links', h('a', { href: siteUrl('main') }, 'Forge home'), h('a', { href: '/docs' }, 'Docs'), h('a', { href: '/privacy' }, 'Privacy Policy'), h('a', { href: '/terms' }, 'Terms of Service'))));
}

// ---------- server picker ----------
async function renderServers() {
  stopPoll();
  G.home = null;
  state.gamesGuildId = null;
  document.title = 'Forge Games Dashboard';
  const body = h('div', loading('Finding your servers…'));
  clear(app, h('div.gd',
    h('header.gd-top', brand(), h('div.gd-top-right', ownerButton(), h('a.btn.ghost.sm', { href: siteUrl('main') }, icon('home'), 'Forge home'), userMenu())),
    h('main.gd-main', h('h1', 'Choose a server'), h('p.muted', 'Each server has its own wallet.'), body)));
  if (isGoogleAccount(state.user && state.user.id)) {
    // Signed in with Google only: wallets belong to Discord accounts.
    clear(body, h('div.card.empty', h('h3', 'Link Discord to play'), h('p', 'Your wallet and games are tied to your Discord account. Link Discord to your Forge account, then come back.'),
      h('a.btn.primary', { href: siteUrl('main', '#/account') }, 'Link Discord')));
    return;
  }
  try {
    const guilds = (await gamesBot('me.guilds', { guildId: null })).filter(g => g.member);
    if (!guilds.length) {
      clear(body, h('div.card.empty', h('h3', 'No servers yet'), h('p', 'Forge Games isn\'t in any server you\'re in. Ask a server owner to add it.')));
      return;
    }
    clear(body, h('div.gd-servers', guilds.map(g => h(`a.gd-server${g.enabled ? '' : '.off'}`, { href: `#/${g.id}/wallet` },
      guildIcon(g, 48),
      h('div', h('strong', g.name), h('div.small.muted', !g.enabled ? 'Games are off here' : g.netWorth !== null ? ['Net worth ', money(g.netWorth)] : 'Start playing to get a wallet'))))));
  } catch (err) { clear(body, errorBox(err)); }
}

// ---------- inside a server ----------
let shell = null; // { guildId, content, tabs }
let poll = null;

function buildShell() {
  const g = G.home.guild;
  const cash = h('span');
  const bank = h('span');
  const drawChips = (w) => { clear(cash, money(w?.cash ?? 0)); clear(bank, money(w?.bank ?? 0)); };
  drawChips(G.home.wallet);
  onWallet(drawChips);
  const tabs = h('nav.gd-tabs', { 'aria-label': 'Pages' }, visible().map(p => h('a', { href: `#/${g.id}/${p.id}`, 'data-page': p.id }, icon(p.icon), p.label))); // plain text, so the words stay on phones
  const manage = G.home.me.access.level >= 2 ? h('a.btn.sm', { href: G.manage(), title: 'Staff controls in the Forge dashboard' }, icon('settings'), 'Manage') : null;
  const notices = [];
  if (G.home.blocked) notices.push(h('div.notice.warn', G.home.blocked));
  if (G.home.event) notices.push(h('div.notice.ok', `Everything you earn is ${G.home.event.pct / 100}x right now. Ends `, when(G.home.event.until, { future: true }), '.'));
  const content = h('div.gd-content');
  clear(app, h('div.gd',
    h('header.gd-top',
      brand(),
      h('a.gd-guild', { href: '#/', title: 'Switch server' }, guildIcon(g, 28), h('span', g.name), h('small', 'Switch')),
      h('div.gd-wallet', { title: 'Your wallet' },
        h('div', h('small', 'Cash'), cash),
        on('featBank') ? h('div', h('small', 'Bank'), bank) : null),
      h('div.gd-top-right', ownerButton(), manage, userMenu())),
    tabs,
    h('main.gd-main', notices, content)));
  shell = { guildId: g.id, content, tabs };
}

function startPoll() {
  stopPoll();
  if (!G.home?.me?.member) return;
  let lastV = G.home.wallet?.v;
  poll = setInterval(async () => {
    if (document.hidden || !G.home) return;
    try {
      const r = await gamesBot('player.version');
      if (r.v !== lastV) {
        lastV = r.v;
        const d = await gamesBot('player.wallet');
        setWallet(d.wallet);
        G.home.claims = d.claims;
      }
    } catch {}
  }, 6000);
  onWallet(w => { lastV = w.v; });
}
function stopPoll() { if (poll) clearInterval(poll); poll = null; }

async function renderGuild(guildId, page) {
  if (!shell || shell.guildId !== guildId || !shell.content.isConnected) {
    state.gamesGuildId = guildId;
    G.listeners = new Set();
    clear(app, h('main.center-page', loading('Opening your wallet…')));
    try {
      G.home = await gamesBot('player.home');
    } catch (err) {
      clear(app, h('main.center-page', h('p', h('a.btn.ghost', { href: '#/' }, icon('back'), 'Your servers')), errorBox(err)));
      return;
    }
    if (!G.home.me.member) {
      clear(app, h('main.center-page', h('div.card.empty', h('h3', 'You\'re not in this server'), h('p', 'Only members have a wallet here.'),
        G.home.me.access.level >= 2 ? h('a.btn.primary', { href: G.manage() }, 'Staff controls') : h('a.btn', { href: '#/' }, 'Your servers'))));
      return;
    }
    buildShell();
    startPoll();
    G.shell = new Set(G.listeners);
  }
  G.listeners = new Set(G.shell || []);
  const def = visible().find(p => p.id === page) || visible()[0];
  for (const a of shell.tabs.querySelectorAll('a')) {
    if (a.dataset.page === def.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  document.title = `${def.label} · ${G.home.guild.name} · Forge Games`;
  clear(shell.content, loading());
  window.scrollTo(0, 0);
  try {
    const mod = await import(`./pages/${def.id}.js`);
    const token = Symbol('page');
    renderGuild.token = token;
    const out = h('div');
    await mod.render(out, { go: (p) => { location.hash = `#/${guildId}/${p}`; } });
    if (renderGuild.token === token) clear(shell.content, out);
  } catch (err) {
    console.error(err);
    clear(shell.content, errorBox(err));
  }
}

async function boot() {
  // The Forge Games Dashboard lives on games.forgedashboard.org: opened on another address, it moves there.
  const home = siteUrl('games', location.hash && location.hash !== '#' ? location.hash : '');
  if (/^https:/.test(home)) { location.replace(home); return; }
  try { state.user = await getSession(); } catch (err) { clear(app, h('main.center-page', errorBox(err))); return; }
  window.addEventListener('hashchange', go);
  go();
}

function go() {
  if (!state.user) return renderSignIn();
  const { guildId, page } = route();
  if (!guildId) return renderServers();
  return renderGuild(guildId, page);
}

window.addEventListener('unhandledrejection', e => toast(e.reason?.message || 'Something went wrong', 'error'));
boot();
void add;
