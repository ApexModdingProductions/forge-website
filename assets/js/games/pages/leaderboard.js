// Leaderboard: the same boards as /leaderboard in Discord.
import { h, clear, loading, errorBox } from '../../ui.js';
import { gamesBot } from '../../api.js';
import { money, fmt, personChip } from '../kit.js';

export async function render(out) {
  let by = 'networth';
  const tabs = h('div.tabs', { role: 'tablist' });
  const body = h('div');
  const load = async () => {
    clear(body, loading());
    try {
      const d = await gamesBot('leaderboard.get', { by, limit: 25 });
      clear(tabs, d.boards.map(b => h('button', { type: 'button', role: 'tab', 'aria-selected': String(b.key === by), onclick: () => { by = b.key; load(); } }, b.label)));
      const isMoney = !['level', 'streak', 'wins'].includes(by);
      const medal = ['🥇', '🥈', '🥉'];
      clear(body,
        d.rows.length ? h('ol.g-board', d.rows.map((r, i) => h(`li${i < 3 ? '.top' : ''}`,
          h('span.g-rank', medal[i] || String(i + 1)), personChip(d.people[r.userId]),
          h('span.g-board-val', by === 'level' ? `Level ${r.level}` : isMoney ? money(r.value) : fmt(r.value)))))
          : h('div.card.empty', h('h3', 'Nobody here yet'), h('p', 'Claim a reward or play a game to get on the board.')),
        d.me ? h('p.muted', `You're #${d.me} of ${d.total}.`) : null);
    } catch (err) { clear(body, errorBox(err)); }
  };
  await load();
  clear(out, h('div.g-pagehead', h('h1', 'Leaderboard')), tabs, body);
}
