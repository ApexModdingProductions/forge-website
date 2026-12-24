// My servers (#/servers): one list for all three bots. Pick a server, then switch between Forge, Forge AI and
// Forge Games with the bar at the top.
import { h, clear, icon, loading, errorBox, guildIcon } from '../ui.js';
import { state } from '../api.js';
import { isGoogleAccount } from '../account.js';
import { BOTS, BOT_ORDER, botInfo, inviteFor, topnav, crumbs } from '../botkit.js';
import { siteUrl } from '../sites.js';

// Can you set this bot up in that server? Forge Games goes by staff level, the other two say so themselves.
const canOpen = { utility: (g) => g.canManage, ai: (g) => g.canManage, games: (g) => g.level >= 2 };
// Whoever owns a bot also sees the servers they aren't in themselves.
const isMember = { utility: () => true, ai: (g) => !g.notMember, games: (g) => g.member !== false };

/** Every server you can set up, with the bots you can open there. down = the bots that didn't answer. */
async function loadServers() {
  const lists = await Promise.allSettled(BOT_ORDER.map((k) => BOTS[k].call('me.guilds', { guildId: null })));
  if (lists.every((r) => r.status === 'rejected')) throw lists[0].reason;
  const servers = new Map();
  lists.forEach((r, i) => {
    const key = BOT_ORDER[i];
    for (const g of r.value || []) {
      if (!canOpen[key](g)) continue;
      const s = servers.get(g.id) || { id: g.id, name: g.name, icon: g.icon, memberCount: g.memberCount, member: false, bots: [] };
      s.member = s.member || isMember[key](g);
      s.bots.push(key);
      servers.set(g.id, s);
    }
  });
  return {
    servers: [...servers.values()].sort((a, b) => a.name.localeCompare(b.name)),
    down: BOT_ORDER.filter((k, i) => lists[i].status === 'rejected')
  };
}

const tile = (s) => h('a.server', { href: BOTS[s.bots[0]].home(s.id) },
  guildIcon(s),
  h('div', { style: { minWidth: '0' } },
    h('div.sname', s.name),
    h('div.small.muted', `${s.memberCount} member${s.memberCount === 1 ? '' : 's'}`),
    h('div.server-bots', s.bots.map((k) => h('span.badge', BOTS[k].short)))));

/** "Add Forge", "Add Forge AI", "Add Forge Games": each shows once its bot answers. */
function addButtons() {
  return h('div.row', { style: { gap: '8px', flexWrap: 'wrap' } }, BOT_ORDER.map((k) => {
    const a = h('a.btn', { target: '_blank', rel: 'noopener', hidden: true }, icon(BOTS[k].icon), `Add ${BOTS[k].name}`);
    botInfo(k).then((info) => { const url = inviteFor(info); if (url) { a.href = url; a.hidden = false; } });
    return a;
  }));
}

export async function render(app, helpers) {
  document.title = 'My servers · Forge';
  const body = h('div', loading('Finding your servers…'));
  clear(app, h('main.center-page',
    topnav(helpers),
    crumbs('My servers'),
    h('div.page-head', h('div', h('h1', 'My servers'), h('p', 'Pick a server to set up its bots.'))),
    body,
    helpers.legalLinks()));
  // Signed in with Google only: the bots work with Discord servers, so they need Discord linked first.
  if (isGoogleAccount(state.user.id)) {
    clear(body, h('div.notice.warn', h('strong', 'Link Discord to see your servers. '),
      'You\'re signed in with Google. The bots work on Discord servers, so they need your Discord account. ',
      h('a', { href: '#/account' }, 'Link Discord on your Account page')));
    return;
  }
  try {
    const { servers, down } = await loadServers();
    const mine = servers.filter((s) => s.member);
    const others = servers.filter((s) => !s.member);
    clear(body,
      down.length ? h('div.notice.warn', `${down.map((k) => BOTS[k].name).join(' and ')} ${down.length === 1 ? 'isn\'t' : 'aren\'t'} answering right now, so some servers may be missing.`) : null,
      mine.length ? h('div.servers', mine.map(tile))
        : h('div.card.empty', h('h3', 'No servers to set up yet'), h('p', 'Add a bot to a server you manage, then come back here.'), addButtons()),
      others.length ? [h('h2.servers-more', 'Servers you\'re not in'), h('p.small.muted', 'You see these because you own the bots.'), h('div.servers', others.map(tile))] : null,
      mine.length ? h('div.servers-add', h('span.small.muted', 'Server not listed? Add a bot to it:'), addButtons()) : null,
      h('p.small.muted', 'Looking for your wallet and the games? Open the ', h('a', { href: siteUrl('games') }, 'Forge Games Dashboard'), '.'));
  } catch (err) {
    clear(body, errorBox(err));
  }
}
