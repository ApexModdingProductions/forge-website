// Giveaways & drops (staff): start a giveaway, end, reroll or cancel it, and drop coins in a channel.
import { h, clear, toast, field, textInput, textArea, selectInput, channelSelect, roleSelect, multiRole, switchInput, confirmDialog, loading, errorBox, CHANNEL_KINDS } from '../../ui.js';
import { gamesBot } from '../../api.js';
import { G, act, personChip, countdown } from '../kit.js';

export async function render(out) {
  const listBox = h('div', loading());
  const loadList = async () => {
    try {
      const d = await gamesBot('giveaways.list');
      clear(listBox, d.list.length ? h('div.table-wrap.stack', h('table',
        h('thead', h('tr', h('th', 'Prize'), h('th', 'Status'), h('th', 'Entries'), h('th', 'Winners'), h('th', ''))),
        h('tbody', d.list.map(g => h('tr',
          h('td', h('strong', g.prize), h('div.small.muted', 'by ', personChip(d.people[g.hostId]))),
          h('td', g.status === 'running' ? h('span.badge.ok', `Ends in ${countdown(g.endsAt - Date.now())}`) : h('span.badge', g.status === 'cancelled' ? 'Canceled' : g.status[0].toUpperCase() + g.status.slice(1))),
          h('td', `${g.people} people, ${g.entries} entries`),
          h('td', g.winnerIds.length ? g.winnerIds.map(id => personChip(d.people[id])) : `${g.winners}`),
          h('td.row', g.status === 'running'
            ? [h('button.btn.sm', { type: 'button', onclick: (e) => op('end', g, e) }, 'End now'), h('button.btn.sm.ghost.danger-text', { type: 'button', onclick: (e) => op('cancel', g, e) }, 'Cancel')]
            : g.status === 'ended' ? h('button.btn.sm', { type: 'button', onclick: (e) => op('reroll', g, e) }, 'Reroll') : null))))))
        : h('p.muted', 'No giveaways yet.'));
    } catch (err) { clear(listBox, errorBox(err)); }
  };
  const op = async (what, g, e) => {
    const ask = { end: ['End this giveaway now?', 'Winners are picked right away.'], cancel: ['Cancel this giveaway?', 'Nobody wins.'], reroll: ['Pick a new winner?', 'Coin, item and role prizes are given to the new winner too.'] }[what];
    if (!await confirmDialog(ask[0], ask[1], 'Yes', what === 'cancel')) return;
    const r = await act('giveaways.manage', { op: what, id: g.id }, e.currentTarget);
    if (r) { toast(what === 'reroll' ? (r.newWinners?.length ? 'New winner picked' : 'Nobody else entered') : 'Done'); loadList(); }
  };

  // ----- new giveaway -----
  const f = { prizeType: 'coins', winners: 1, duration: '1d', channelId: '', amount: 10000, itemId: '', qty: 1, roleId: '', prize: '', description: '', req: { roles: [], minLevel: 0, minAccountDays: 0, minServerDays: 0, boostersOnly: false }, bonusRole: '', bonusEntries: 2 };
  const prizeBox = h('div');
  // Every item that can be a prize (staff list first; it includes items that aren't sold).
  const shop = await gamesBot('shop.manage', {}).then(d => ({ items: [...d.builtIn, ...d.custom] }), () => gamesBot('shop.list').catch(() => ({ items: [] })));
  const drawPrize = () => {
    if (f.prizeType === 'coins') clear(prizeBox, field('Coins each winner gets', h('input', { type: 'number', min: 1, value: f.amount, oninput: e => { f.amount = Number(e.target.value); } })));
    if (f.prizeType === 'item') clear(prizeBox, h('div.form-grid',
      field('Item', selectInput([{ value: '', label: 'Pick an item' }, ...shop.items.filter(i => i.kind !== 'role').map(i => ({ value: i.id, label: `${i.name}` }))], f.itemId, { onchange: e => { f.itemId = e.target.value; } })),
      field('How many', h('input', { type: 'number', min: 1, max: 100, value: f.qty, oninput: e => { f.qty = Number(e.target.value); } }))));
    if (f.prizeType === 'role') clear(prizeBox, field('Role', roleSelect(f.roleId, { assignableOnly: true, empty: 'Pick a role', onchange: v => { f.roleId = v || ''; } }), 'Forge Games gives it to the winner. Its role must be above this role.'));
    if (f.prizeType === 'text') clear(prizeBox, field('Prize', textInput(f.prize, { maxlength: 200, placeholder: 'e.g. Discord Nitro', oninput: e => { f.prize = e.target.value; } }), 'You hand this out yourself. The winner is pinged with you.'));
  };
  drawPrize();
  const start = h('button.btn.primary.big', { type: 'button' }, 'Start giveaway');
  start.addEventListener('click', async () => {
    if (!f.channelId) return toast('Pick a channel', 'error');
    const r = await act('giveaways.manage', { op: 'create', giveaway: {
      channelId: f.channelId, prizeType: f.prizeType, amount: f.amount, itemId: f.itemId, qty: f.qty, roleId: f.roleId, prize: f.prize,
      description: f.description, winners: f.winners, duration: f.duration, requirements: f.req,
      bonus: f.bonusRole ? [{ roleId: f.bonusRole, entries: f.bonusEntries }] : []
    } }, start);
    if (r) { toast('Giveaway started'); loadList(); }
  });
  const create = h('div.card',
    h('h2', 'Start a giveaway'),
    h('div.form-grid',
      field('Channel', channelSelect(f.channelId, CHANNEL_KINDS.text, { empty: 'Pick a channel', onchange: v => { f.channelId = v || ''; } })),
      field('Runs for', textInput(f.duration, { maxlength: 20, emoji: false, oninput: e => { f.duration = e.target.value; } }), 'Like 30m, 2h, 1d or 1d 12h'),
      field('Winners', h('input', { type: 'number', min: 1, max: 50, value: f.winners, oninput: e => { f.winners = Number(e.target.value); } })),
      field('Prize type', selectInput([{ value: 'coins', label: 'Coins (paid automatically)' }, { value: 'item', label: 'Item (given automatically)' }, { value: 'role', label: 'Role (given automatically)' }, { value: 'text', label: 'Anything else (you hand it out)' }], f.prizeType, { onchange: e => { f.prizeType = e.target.value; drawPrize(); } }))),
    h('div.mt-lg', prizeBox),
    h('div.mt-lg', field('Note (optional)', textArea(f.description, { rows: 2, maxlength: 500, oninput: e => { f.description = e.target.value; } }))),
    h('details.mt', h('summary', 'Who can enter'),
      h('div.form-grid',
        field('Must have one of these roles', multiRole([], { onchange: v => { f.req.roles = v; } })),
        field('Minimum level', h('input', { type: 'number', min: 0, value: 0, oninput: e => { f.req.minLevel = Number(e.target.value); } })),
        field('Discord account age (days)', h('input', { type: 'number', min: 0, value: 0, oninput: e => { f.req.minAccountDays = Number(e.target.value); } })),
        field('Time in the server (days)', h('input', { type: 'number', min: 0, value: 0, oninput: e => { f.req.minServerDays = Number(e.target.value); } })),
        field('Bonus entries for a role', roleSelect('', { empty: 'None', onchange: v => { f.bonusRole = v || ''; } })),
        field('Bonus entries', h('input', { type: 'number', min: 2, max: 20, value: 2, oninput: e => { f.bonusEntries = Number(e.target.value); } }))),
      switchInput(false, v => { f.req.boostersOnly = v; }, 'Server boosters only')),
    h('div.row.mt', start));

  // ----- drop -----
  let dropCh = '';
  const dropAmt = h('input', { type: 'number', min: 1, value: 1000, style: { width: '140px' }, 'aria-label': 'Amount' });
  const dropBtn = h('button.btn', { type: 'button' }, 'Drop it');
  dropBtn.addEventListener('click', async () => {
    if (!dropCh) return toast('Pick a channel', 'error');
    if (await act('giveaways.manage', { op: 'drop', channelId: dropCh, amount: Number(dropAmt.value) }, dropBtn)) toast('Dropped. First to grab it keeps it.');
  });
  const drop = h('div.card',
    h('h2', 'Money drop'),
    h('p.muted.small', 'Posts a "Grab it" button. The first person to click keeps the coins. Random drops are set up in Settings.'),
    h('div.row', channelSelect('', CHANNEL_KINDS.text, { empty: 'Pick a channel', onchange: v => { dropCh = v || ''; } }), dropAmt, dropBtn));

  loadList();
  clear(out, h('div.g-pagehead', h('h1', 'Giveaways & drops')), create, drop, h('div.card', h('h2', 'All giveaways'), listBox));
  void G;
}
