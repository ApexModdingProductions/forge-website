// History: every coin in and out of your wallet (the same money log staff see, just yours).
import { h, clear, loading, errorBox } from '../../ui.js';
import { gamesBot } from '../../api.js';
import { money, personChip } from '../kit.js';

export const TYPE = {
  claim: 'Reward', work: 'Work', beg: 'Begging', search: 'Search', crime: 'Crime', fine: 'Fine', rob: 'Robbed someone', robbed: 'Got robbed',
  rob_comp: 'Robber\'s fine', pay: 'Paid', paid: 'Got paid', bet: 'Bet', win: 'Winnings', shop: 'Shop', sell: 'Sold items', refund: 'Refund',
  deposit: 'Deposit', withdraw: 'Withdraw', staff_give: 'Staff gave', staff_take: 'Staff took', staff_set: 'Staff set', drop: 'Grabbed a drop',
  giveaway: 'Giveaway prize', chat: 'Chatting', reset: 'Wallet reset', reset_all: 'Economy reset', credit: 'Credit', spend: 'Spend'
};

export function rowsTable(rows, people, { showUser = false } = {}) {
  return h('div.table-wrap', h('table',
    h('thead', h('tr', h('th', 'When'), showUser ? h('th', 'Who') : null, h('th', 'What'), h('th', { style: { textAlign: 'right' } }, 'Amount'), h('th', 'Details'))),
    h('tbody', rows.map(r => h('tr',
      h('td.small.muted', new Date(r.at).toLocaleString()),
      showUser ? h('td', personChip(people[r.userId])) : null,
      h('td', TYPE[r.type] || r.type, r.game ? h('span.small.muted', ` · ${r.game}`) : null),
      h(`td.num${r.amount > 0 && !['deposit', 'withdraw'].includes(r.type) ? '.pos' : r.amount < 0 ? '.neg' : ''}`, { style: { textAlign: 'right' } }, r.amount > 0 && !['deposit', 'withdraw'].includes(r.type) ? '+' : '', money(r.amount)),
      h('td.small', r.otherId ? personChip(people[r.otherId]) : null, r.by && r.by !== r.userId ? [' by ', personChip(people[r.by])] : null, r.note ? h('span.muted', ` ${r.note}`) : null))))));
}

export async function render(out) {
  const body = h('div', loading());
  clear(out, h('div.g-pagehead', h('h1', 'History')), body);
  try {
    const d = await gamesBot('player.history', { limit: 150 });
    clear(body, d.rows.length ? h('div.card', rowsTable(d.rows, d.people)) : h('div.card.empty', h('h3', 'Nothing yet'), h('p', 'Every coin in and out of your wallet shows up here.')));
  } catch (err) { clear(body, errorBox(err)); }
}
