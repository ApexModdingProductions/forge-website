// Money log (staff): every coin that moved in this server, newest first.
import { h, clear, loading, errorBox, selectInput } from '../../ui.js';
import { gamesBot } from '../../api.js';
import { money, fmt } from '../kit.js';
import { rowsTable, TYPE } from '../pages/history.js';

const FILTERS = [
  { value: '', label: 'Everything' },
  { value: 'staff_give,staff_take,staff_set', label: 'Staff money' },
  { value: 'pay,paid', label: 'Payments between players' },
  { value: 'rob,robbed,rob_comp,crime,fine', label: 'Crime, robbing and fines' },
  { value: 'bet,win', label: 'Games' },
  { value: 'giveaway,drop', label: 'Giveaways and drops' },
  { value: 'shop,sell,refund', label: 'Shop' },
  { value: 'reset,reset_all', label: 'Resets' }
];

export async function render(out) {
  let types = '';
  const body = h('div', loading());
  const totals = h('div');
  const load = async () => {
    clear(body, loading());
    try {
      const d = await gamesBot('money.log', { types: types ? types.split(',') : null, limit: 300 });
      clear(totals, h('div.stats',
        h('div.stat', h('div.num', money(d.totals.coins)), h('div.lbl', 'Coins in all wallets')),
        h('div.stat', h('div.num', fmt(d.totals.wallets)), h('div.lbl', 'Wallets'))));
      clear(body, d.rows.length ? rowsTable(d.rows, d.people, { showUser: true }) : h('p.muted', 'Nothing here yet.'));
    } catch (err) { clear(body, errorBox(err)); }
  };
  const filter = selectInput(FILTERS, '', { onchange: e => { types = e.target.value; load(); }, 'aria-label': 'Show' });
  await load();
  clear(out, h('div.g-pagehead', h('h1', 'Money log'), filter), totals, h('div.card', body));
  void TYPE;
}
