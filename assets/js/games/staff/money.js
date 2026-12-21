// Money tools (staff): look someone up, give, take or set money, give to a role, change their XP or level, freeze or reset a wallet, run an earnings event.
import { h, clear, toast, confirmDialog, selectInput, textInput, roleSelect } from '../../ui.js';
import { gamesBot } from '../../api.js';
import { G, money, fmt, act, countdown, on } from '../kit.js';
import { rowsTable } from '../pages/history.js';

export async function render(out) {
  const lvl = G.home.me.access.level;
  let person = null;
  const q = h('input', { type: 'search', placeholder: 'Search members (name or ID)', 'aria-label': 'Find a member', autocomplete: 'off' });
  const found = h('div.g-people');
  const panel = h('div');
  let t = null;
  q.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(async () => {
      if (q.value.trim().length < 2) return clear(found);
      const list = await gamesBot('money.find', { query: q.value.trim() }).catch(() => []);
      clear(found, list.filter(Boolean).map(p => h('button.g-person', { type: 'button', onclick: () => { person = p; q.value = ''; clear(found); open(); } },
        p.avatar ? h('img', { src: p.avatar, alt: '', width: 24, height: 24 }) : null, h('span', p.name), p.username ? h('span.small.muted', `@${p.username}`) : null)));
    }, 250);
  });

  async function open() {
    const d = await act('money.player', { targetId: person.id });
    if (!d) return;
    const w = d.wallet;
    const mode = selectInput([{ value: 'give', label: 'Give' }, { value: 'take', label: 'Take' }, { value: 'set', label: 'Set to' }], 'give');
    const where = selectInput([{ value: 'cash', label: 'Cash' }, { value: 'bank', label: 'Bank' }], 'cash');
    const amount = h('input', { type: 'number', min: 0, placeholder: 'Amount', 'aria-label': 'Amount', style: { width: '140px' } });
    const reason = textInput('', { placeholder: 'Reason (shown in the money log)', maxlength: 200, emoji: false });
    const go = h('button.btn.primary', { type: 'button', disabled: !G.home.me.canGive }, 'Apply');
    go.addEventListener('click', async () => {
      const n = Number(amount.value);
      if (!(n >= 0) || amount.value === '') return toast('Type an amount', 'error');
      const r = await act('money.change', { targetId: person.id, mode: mode.value, where: where.value, amount: n, reason: reason.value }, go);
      if (r) { toast(`${person.name}'s ${r.where} is now ${fmt(r.after)}${Number.isFinite(r.room) ? ` · you can give ${fmt(r.room)} more today` : ''}`); open(); }
    });
    // Levels: give, take or set XP, or jump straight to a level (Admin+).
    const levelsOn = on('featLevels');
    const xpMode = selectInput([{ value: 'give', label: 'Give XP' }, { value: 'take', label: 'Take XP' }, { value: 'set', label: 'Set XP to' }, { value: 'level', label: 'Set level to' }], 'give');
    const xpAmount = h('input', { type: 'number', min: 0, placeholder: 'Amount', 'aria-label': 'XP or level', style: { width: '140px' } });
    const xpGo = h('button.btn', { type: 'button' }, 'Change level');
    xpGo.addEventListener('click', async () => {
      const n = Number(xpAmount.value);
      if (!(n >= 0) || xpAmount.value === '') return toast('Type an amount', 'error');
      const r = await act('money.xp', { targetId: person.id, mode: xpMode.value, amount: n }, xpGo);
      if (r) { toast(`${person.name} is now level ${r.after} (${fmt(r.xp)} XP)`); open(); }
    });
    const freeze = h(`button.btn${w?.frozen ? '' : '.danger'}`, { type: 'button' }, w?.frozen ? 'Unfreeze wallet' : 'Freeze wallet');
    freeze.addEventListener('click', async () => {
      let why = '';
      if (!w?.frozen) { why = prompt('Why? (they will see this)') ?? null; if (why === null) return; }
      const r = await act('money.freeze', { targetId: person.id, frozen: !w?.frozen, reason: why }, freeze);
      if (r) { toast(r.frozen ? 'Wallet frozen' : 'Wallet unfrozen'); open(); }
    });
    const reset = lvl >= 3 ? h('button.btn.danger', { type: 'button' }, 'Reset wallet') : null;
    reset?.addEventListener('click', async () => {
      if (!await confirmDialog(`Reset ${person.name}'s wallet?`, 'Their cash, bank, items, level and stats go back to the start. This can\'t be undone.', 'Reset')) return;
      if (await act('money.reset', { targetId: person.id }, reset)) { toast('Wallet reset'); open(); }
    });
    clear(panel, h('div.card',
      h('div.card-head', h('div.row', person.avatar ? h('img', { src: person.avatar, alt: '', width: 40, height: 40, style: { borderRadius: '50%' } }) : null, h('h2', person.name)), w?.frozen ? h('span.badge.danger', `Frozen${w.frozenReason ? `: ${w.frozenReason}` : ''}`) : null),
      w ? h('div.stats',
        h('div.stat', h('div.num', money(w.cash)), h('div.lbl', 'Cash')),
        h('div.stat', h('div.num', money(w.bank)), h('div.lbl', `Bank (limit ${fmt(w.bankLimit)})`)),
        h('div.stat', h('div.num', `${w.level.level}`), h('div.lbl', 'Level')),
        h('div.stat', h('div.num', fmt(w.stats.gamesWon)), h('div.lbl', 'Games won')),
        h('div.stat', h('div.num', money(w.stats.wagered)), h('div.lbl', 'Wagered')),
        w.jailLeft ? h('div.stat', h('div.num', countdown(w.jailLeft)), h('div.lbl', 'In jail')) : null)
        : h('p.muted', 'No wallet yet. Giving them money makes one.'),
      G.home.me.canGive ? h('div.row', mode, where, amount, reason, go) : h('p.small.muted', 'Your staff level can\'t give or take money in this server.'),
      levelsOn ? h('div.row', { style: { marginTop: '8px' } }, h('span.small.muted', w ? `Level ${w.level.level} · ${fmt(w.level.xp)} XP` : 'Level'), xpMode, xpAmount, xpGo) : null,
      h('div.row', { style: { marginTop: '12px' } }, freeze, reset),
      d.history.length ? [h('h3', 'Recent'), rowsTable(d.history, { [person.id]: person })] : null));
  }

  // ----- event -----
  const ev = G.home.event;
  const pct = h('input', { type: 'number', min: 110, max: 500, value: 200, style: { width: '90px' }, 'aria-label': 'Percent' });
  const hours = h('input', { type: 'number', min: 0.25, max: 168, step: 0.25, value: 2, style: { width: '90px' }, 'aria-label': 'Hours' });
  const evBtn = h('button.btn.primary', { type: 'button' }, ev ? 'Stop event' : 'Start event');
  evBtn.addEventListener('click', async () => {
    const r = await act('event.set', ev ? { on: false } : { on: true, pct: Number(pct.value), hours: Number(hours.value) }, evBtn);
    if (r) { toast(r.event ? 'Event started' : 'Event stopped'); G.home.event = r.event; render(out); }
  });
  const event = lvl >= 3 ? h('div.card',
    h('h2', '🎉 Earnings event'),
    h('p.muted.small', 'Everything people earn (claims, work, finds, crime, chat) is multiplied while it runs. Games are not.'),
    ev ? h('p', `Running: ${ev.pct / 100}x until ${new Date(ev.until).toLocaleString()}.`) : h('div.row', h('span', 'Multiplier %'), pct, h('span', 'for hours'), hours),
    h('div.row', evBtn)) : null;

  // ----- give to a role (same as /eco give-role) -----
  let giveRoleId = '';
  const roleAmount = h('input', { type: 'number', min: 1, placeholder: 'Amount each', 'aria-label': 'Amount each', style: { width: '140px' } });
  const roleReason = textInput('', { placeholder: 'Reason (shown in the money log)', maxlength: 200, emoji: false });
  const roleGo = h('button.btn.primary', { type: 'button' }, 'Give');
  roleGo.addEventListener('click', async () => {
    if (!giveRoleId) return toast('Pick a role', 'error');
    const n = Number(roleAmount.value);
    if (!(n >= 1)) return toast('Type an amount', 'error');
    const r = await act('money.giveRole', { roleId: giveRoleId, amount: n, reason: roleReason.value }, roleGo);
    if (r) toast(`Gave ${fmt(n)} to ${r.members} members (${fmt(r.total)} in total)${Number.isFinite(r.room) ? ` · you can give ${fmt(r.room)} more today` : ''}`);
  });
  const giveRole = G.home.me.canGive ? h('div.card',
    h('h2', 'Give to everyone with a role'),
    h('p.muted.small', 'Each member with the role gets this much cash. It counts toward your daily give limit.'),
    h('div.row', roleSelect('', { empty: 'Pick a role', onchange: v => { giveRoleId = v || ''; } }), roleAmount, roleReason, roleGo)) : null;

  // ----- everyone -----
  const resetAll = lvl >= 4 ? h('div.card.danger-zone',
    h('h2', 'Reset the whole economy'),
    h('p.muted.small', 'Every wallet, item, level and stat in this server goes back to the start. Owner only, and it can\'t be undone.'),
    h('button.btn.danger', { type: 'button', onclick: async (e) => {
      const name = prompt(`Type the server name (${G.home.guild.name}) to reset every wallet.`);
      if (name === null) return;
      const r = await act('money.reset', { everyone: true, confirm: name }, e.currentTarget);
      if (r) toast(`${r.reset} wallets reset`);
    } }, 'Reset every wallet')) : null;

  clear(out,
    h('div.g-pagehead', h('h1', 'Money tools')),
    h('div.card', h('h2', 'Find a member'), q, found),
    panel, giveRole, event, resetAll);
}
