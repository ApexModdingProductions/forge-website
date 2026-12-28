// Overview (staff): the economy at a glance, and shortcuts to everything.
import { h, clear, icon, when } from '../../ui.js';
import { gamesBot } from '../../api.js';
import { G, money, fmt, personChip } from '../kit.js';
import { siteUrl } from '../../sites.js';

export async function render(out) {
  const d = await gamesBot('staff.overview');
  const g = G.home.guild.id;
  const lvl = G.home.me.access.level;
  const off = Object.entries(d.features).filter(([k, v]) => k !== 'games' && v === false).length + (5 - d.features.games.length);
  const link = (page, iconName, title, text, need = 2) => (lvl >= need ? h('a.g-tile', { href: `#/games/g/${g}/${page}` }, h('span.g-tile-emoji', icon(iconName)), h('strong', title), h('span.small.muted', text)) : null);
  clear(out,
    h('div.g-pagehead', h('div', h('h1', 'Overview'), h('p.muted', 'Forge Games staff controls for this server. Players use the Forge Games Dashboard.')),
      h('a.btn.primary', { href: siteUrl('games', `#/${g}/wallet`) }, icon('external'), 'Open dashboard')),
    h('div.stats',
      h('div.stat', h('div.num', fmt(d.wallets)), h('div.lbl', 'Wallets')),
      h('div.stat', h('div.num', money(d.coins)), h('div.lbl', 'Coins in total')),
      h('div.stat', h('div.num', fmt(d.activeToday)), h('div.lbl', 'Active today')),
      h('div.stat', h('div.num', money(d.wageredToday)), h('div.lbl', 'Bet today')),
      h('div.stat', h('div.num', money(d.staffGivenToday)), h('div.lbl', 'Given by staff today')),
      h('div.stat', h('div.num', fmt(d.giveaways)), h('div.lbl', 'Live giveaways'))),
    d.event ? h('div.notice.ok', `${d.event.pct / 100}x earnings event is running. Ends `, when(d.event.until, { future: true }), '.') : null,
    off ? h('div.notice', `${off} part${off === 1 ? ' is' : 's are'} switched off. `, h('a', { href: `#/games/g/${g}/features` }, 'See Features')) : null,
    h('div.g-tiles',
      link('giveaways', 'gift', 'Giveaways & drops', 'Start a giveaway, end or reroll one, drop coins.'),
      link('money', 'coins', 'Money tools', 'Give, take or set money. Freeze or reset wallets.'),
      link('log', 'logs', 'Money log', 'Every coin that moved.'),
      link('features', 'toggle', 'Features', 'Turn any part on or off.', 3),
      link('bank', 'wallet', 'Bank & money', 'Bank size, interest, fees, rewards.', 3),
      link('items', 'cart', 'Items', 'Make items and choose what they do.', 3),
      link('jobs', 'work', 'Jobs', 'Add your own jobs.', 3),
      link('settings', 'settings', 'More settings', 'Currency, channels, odds, fines, bets.', 3),
      link('roles', 'roles', 'Staff roles', 'Who can do what.', 3)),
    d.top.length ? h('section.card', h('h2', 'Richest players'), h('ol.g-board', d.top.map((r, i) => h('li', h('span.g-rank', String(i + 1)), personChip(d.people[r.userId]), h('span.g-board-val', money(r.value)))))) : null,
    h('section.card', h('h2', 'Connected'),
      h('p.small', d.link.utility ? [h('span.badge.ok', 'Connected'), ' Forge: its staff roles count here and money logs go to its Server log.'] : 'Forge isn\'t in this server.'),
      h('p.small', d.link.ai ? [h('span.badge.ok', 'Connected'), ' Forge AI: it can coach players when the AI Game Helper is on (More settings, Forge AI).'] : 'Forge AI isn\'t in this server.')));
}
