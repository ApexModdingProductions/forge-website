// Member manager: find a member, then change their roles and nickname, or warn / time out / kick / ban them.
// Forge checks every change the same way Discord does (you can only give roles below your own highest role).
import { bot, state } from '../api.js';
import { h, add, clear, busy, toast, loading, errorBox, emptyState, when, avatar, removeButton, textInput, selectInput, confirmDialog } from '../ui.js';
import { commandForm, getCommands } from '../cmdform.js';

const MOD = ['ticket', 'warn', 'timeout', 'untimeout', 'quarantine', 'kick', 'ban', 'tempban'];
// Commands with subcommands: only the ones about one member.
const MOD_FILTER = { quarantine: p => p.sub === 'add' || p.sub === 'release', ticket: p => p.sub === 'open' };
const CASE_BADGE = { WARN: 'warn', TIMEOUT: 'warn', MUTE: 'warn', QUARANTINE: 'warn', KICK: 'danger', BAN: 'danger', TEMPBAN: 'danger', UNBAN: 'ok', UNTIMEOUT: 'ok', UNMUTE: 'ok', UNQUARANTINE: 'ok' };

const roleOf = (id) => state.meta.roles.find(r => r.id === id);
const roleDot = (r) => {
  const dot = h('span.dot');
  dot.style.background = r?.color && r.color !== '#000000' ? r.color : 'var(--line)';
  return dot;
};

export async function render(root) {
  const viewOnly = Boolean(state.meta.me?.viewOnly);
  const search = textInput('', { type: 'search', placeholder: 'Search by name, nickname or user ID', emoji: false, 'aria-label': 'Search members' });
  const roleFilter = selectInput([{ value: '', label: 'Any role' }, ...state.meta.roles.filter(r => !r.managed).map(r => ({ value: r.id, label: r.name }))], '', { 'aria-label': 'Only members with this role' });
  const list = h('div.mem-list');
  const more = h('button.btn.sm.ghost', { type: 'button', hidden: true }, 'Load more');
  const detail = h('div.card.mem-detail', emptyState('Pick a member', 'Find someone in the list to see and change their roles, nickname and record.'));
  let last = null;
  let selected = null;

  const row = (m) => {
    const el = h('button.mem-row', { type: 'button', 'aria-pressed': String(selected === m.id), onclick: () => open(m.id) },
      avatar(m.avatar, m.name, 40),
      h('span.grow', h('strong', m.name), m.bot ? [' ', h('span.badge', 'Bot')] : null, h('div.small.muted', `@${m.tag}`)),
      m.timedOut ? h('span.badge.warn', 'Timed out') : null,
      m.quarantined ? h('span.badge.warn', 'Quarantined') : null,
      m.topRole ? h('span.small.muted.mem-top', roleDot(m.topRole), m.topRole.name) : null);
    el.dataset.id = m.id;
    return el;
  };

  const load = async (append = false) => {
    if (!append) { clear(list, loading('Finding members…')); last = null; }
    try {
      const r = await bot('members.list', { query: search.value.trim(), roleId: roleFilter.value, after: append ? last : undefined });
      if (!append) clear(list);
      if (!r.members.length && !append) clear(list, h('p.muted.small', 'No members found.'));
      add(list, r.members.map(row));
      last = r.last;
      more.hidden = !r.more;
    } catch (err) { clear(list, errorBox(err)); }
  };
  let t;
  search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => load(), 300); });
  roleFilter.addEventListener('change', () => load());
  more.addEventListener('click', () => busy(more, () => load(true)));

  async function open(id) {
    selected = id;
    for (const b of list.querySelectorAll('.mem-row')) b.setAttribute('aria-pressed', String(b.dataset.id === id));
    clear(detail, loading('Loading member…'));
    try { drawDetail(await bot('members.get', { memberId: id })); } catch (err) { clear(detail, errorBox(err)); }
    if (window.matchMedia('(max-width: 900px)').matches) detail.scrollIntoView({ behavior: 'smooth' });
  }

  function drawDetail(m) {
    const editable = new Set(m.editableRoles);
    const change = async (body, btn) => {
      const run = async () => {
        try { drawDetail(await bot('members.roles', { memberId: m.id, ...body })); toast('Roles updated'); }
        catch (err) { toast(err.message, 'error'); }
      };
      return btn ? busy(btn, run) : run();
    };

    // Current roles: the remove button on a chip takes that role away
    const current = h('div.chips', m.roles.length ? m.roles.map(id => {
      const r = roleOf(id);
      const chip = h('span.chip', roleDot(r), r?.name || id);
      if (editable.has(id)) {
        const x = removeButton(`Remove ${r?.name || id}`, null, '.chip-x');
        x.addEventListener('click', async () => {
          if (!await confirmDialog(`Remove ${r?.name || 'this role'} from ${m.name}?`, 'They lose this role right away.', 'Remove')) return;
          change({ remove: [id] }, x);
        });
        add(chip, x);
      }
      return chip;
    }) : h('span.small.muted', 'No roles'));

    // Add roles
    const addable = state.meta.roles.filter(r => editable.has(r.id) && !m.roles.includes(r.id));
    const pick = selectInput([{ value: '', label: addable.length ? 'Choose a role to give' : 'No roles you can give' }, ...addable.map(r => ({ value: r.id, label: r.name }))], '', { 'aria-label': 'Role to give' });
    const give = h('button.btn', { type: 'button', disabled: !addable.length }, 'Give role');
    give.addEventListener('click', () => { if (!pick.value) { toast('Choose a role first', 'error'); return; } change({ add: [pick.value] }, give); });
    const locked = m.roles.filter(id => !editable.has(id)).length;

    // Nickname
    const nick = textInput(m.nickname || '', { placeholder: m.tag.split('#')[0], maxlength: 32, 'aria-label': 'Nickname' });
    const saveNick = h('button.btn', { type: 'button' }, 'Save');
    const resetNick = h('button.btn.ghost', { type: 'button' }, 'Reset');
    const setNick = (value, btn) => busy(btn, async () => {
      try { drawDetail(await bot('members.nick', { memberId: m.id, nick: value })); toast(value ? 'Nickname saved' : 'Nickname reset'); }
      catch (err) { toast(err.message, 'error'); }
    });
    saveNick.addEventListener('click', () => setNick(nick.value.trim(), saveNick));
    resetNick.addEventListener('click', () => setNick('', resetNick));

    // Moderation: the real commands, already pointed at this member
    const modHost = h('div');
    const modTabs = h('div.tabs', { role: 'tablist' });
    getCommands().then(cmds => {
      const usable = MOD.map(n => cmds.find(c => c.name === n && c.allowed !== false)).filter(Boolean);
      if (!usable.length) { clear(modHost, h('p.small.muted', 'Your staff role can\'t use moderation commands.')); return; }
      const select = (c) => {
        for (const b of modTabs.children) b.setAttribute('aria-selected', String(b.dataset.cmd === c.name));
        clear(modHost, commandForm(c, { presetUser: m.id, primary: true, hideChannel: true, filter: MOD_FILTER[c.name] || null }));
      };
      clear(modTabs, usable.map(c => h('button', { type: 'button', role: 'tab', 'data-cmd': c.name, onclick: () => select(c) }, c.name[0].toUpperCase() + c.name.slice(1))));
      select(usable[0]);
    }).catch(err => clear(modHost, errorBox(err)));

    clear(detail,
      h('div.mem-head',
        avatar(m.avatar && m.avatar.replace('size=64', 'size=128'), m.name, 72),
        h('div.grow',
          h('h2', m.name, m.bot ? h('span.badge', 'Bot') : null, m.isServerOwner ? h('span.badge.accent', 'Server owner') : null),
          h('div.small.muted', `@${m.tag}, ID `, h('span.mono', m.id)),
          h('div.small.muted', 'Joined ', when(m.joinedAt, { day: true, none: 'on an unknown date' }), '. Account made ', when(m.createdAt, { day: true, none: 'on an unknown date' }), '.'),
          m.boostingSince ? h('div.small.muted', 'Boosting since ', when(m.boostingSince, { day: true }), '.') : null),
        h('button.btn.sm.ghost', { type: 'button', onclick: () => open(m.id) }, 'Refresh')),
      m.timeoutUntil ? h('div.notice.warn.small', 'Timed out. Ends ', when(m.timeoutUntil, { future: true }), '.') : null,
      m.quarantine ? h('div.notice.warn.small',
        h('div', h('strong', `Quarantined (case #${m.quarantine.caseId}). `), m.quarantine.expiresAt ? ['Ends ', when(m.quarantine.expiresAt, { future: true }), '.'] : 'Stays until released.'),
        h('div', m.quarantine.reason)) : null,

      h('h3', `Roles (${m.roles.length})`),
      current,
      viewOnly ? null : h('div.row.mt', h('div', { style: { flex: '1', minWidth: '200px' } }, pick), give),
      !viewOnly && locked ? h('p.small.muted.mt-sm', `You can't remove ${locked} of their roles here. They are above your highest role or Forge's, belong to a bot, or are Forge staff roles (Owner role only).`) : null,

      h('h3', 'Nickname'),
      viewOnly ? h('p.small', m.nickname || h('span.muted', 'No nickname'))
        : m.canNick ? h('div.row', h('div', { style: { flex: '1', minWidth: '200px' } }, nick), saveNick, resetNick)
          : h('p.small.muted', `${m.nickname ? `"${m.nickname}". ` : ''}${m.nickProblem}`),

      viewOnly ? null : h('h3', 'Moderate'),
      viewOnly ? null : h('div', modTabs, modHost),

      h('h3', `Record (${m.caseCount} case${m.caseCount === 1 ? '' : 's'})`),
      m.cases.length ? h('div.stack', m.cases.map(c => h('div.item',
        h('div.item-head', h('span', h(`span.badge${CASE_BADGE[c.type] ? '.' + CASE_BADGE[c.type] : ''}`, c.type), ` #${c.id}`), h('span.small.muted', `By ${c.modTag || 'someone unknown'}, `, when(c.at))),
        h('div.small', c.reason))))
        : h('p.small.muted', 'No warnings, timeouts, kicks or bans.'),
      m.caseCount > m.cases.length ? h('p.small', h('a', { href: `#/g/${state.guildId}/moderation` }, 'All cases')) : null);
  }

  add(root,
    h('div.page-head', h('div', h('h1', 'Members'), h('p', 'Find anyone in the server, then change their roles and nickname, or warn, time out, kick or ban them.'))),
    h('div.mem-layout',
      h('div.card.mem-side',
        h('div.stack', search, roleFilter),
        list, h('div.row', more)),
      detail));
  load();
}
