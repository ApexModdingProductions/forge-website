// Roles: every role setting of Forge in one place (join, staff, moderation, creators, invite rewards),
// plus reaction roles and changing a role for many members (roletools.js).
import { bot, aiBot, state } from '../api.js';
import { h, add, clear, multiRole, roleChips, roleSelect, selectInput, busy, toast, icon, removeButton, errorBox } from '../ui.js';
import { actionTabs } from '../actions.js';
import { canDo } from '../access.js';
import { reactionRoles, massRoles } from './roletools.js';

// The plain words for each setting. A role setting the bot adds later still shows up, with the bot's own text.
const JOIN = {
  'unverified-roles': 'Given when someone joins, and taken off when they verify.',
  'verified-roles': 'Given when someone presses Verify.',
  'auto-roles': 'Given to everyone who joins, verified or not. Up to 10.'
};
const STAFF = {
  owner: 'Can do everything, including changing staff roles and deleting records.',
  senior: 'Can change settings, but not staff roles, and can\'t delete records.',
  admin: 'Day-to-day staff: moderation, tickets, applications and panels.',
  ticket: 'Can see, answer and close tickets, and gets a ping when one opens.',
  trusted: 'Not staff. Auto-mod never checks these members.'
};
const pretty = (s) => s.replace(/-/g, ' ').replace(/^\w/, c => c.toUpperCase());
const page = (id, text) => h('a', { href: `#/g/${state.guildId}/${id}` }, text);
const row = (name, desc, control) => h('div.setting', h('div', h('div.name', name), h('div.desc', desc)), control);

async function chooseRoles(root) {
  const settings = await bot('config.get');
  const meta = state.meta;
  const editable = canDo('settings') && !meta.me?.viewOnly;
  const staffOk = editable && canDo('staffRoles');
  const pending = {};      // goes to config.set
  const extraPending = {}; // goes to roles.extraSet
  const save = h('button.btn.primary', { type: 'button' }, 'Save changes');
  const savebar = h('div.savebar', { hidden: true }, h('strong', 'Unsaved changes'),
    h('div.row', h('button.btn', { type: 'button', onclick: () => location.reload() }, 'Discard'), save));
  const showBar = () => { savebar.hidden = !Object.keys(pending).length && !Object.keys(extraPending).length; };
  const mark = (el, key, value) => {
    const before = settings[key] ?? null;
    if (JSON.stringify(before) === JSON.stringify(value ?? null)) delete pending[key]; else pending[key] = value ?? null;
    el.classList.toggle('changed', key in pending);
    showBar();
  };
  save.addEventListener('click', () => busy(save, async () => {
    if (Object.keys(pending).length) {
      Object.assign(settings, await bot('config.set', { changes: { ...pending } }));
      for (const k of Object.keys(pending)) delete pending[k];
      joinCard.querySelectorAll('.changed').forEach(el => el.classList.remove('changed'));
      staffCard.querySelectorAll('.changed').forEach(el => el.classList.remove('changed'));
      modCard.querySelectorAll('.changed').forEach(el => el.classList.remove('changed'));
      drawNotes();
      showBar();
    }
    if (Object.keys(extraPending).length) {
      const now = await bot('roles.extraSet', { changes: { ...extraPending } });
      for (const k of Object.keys(extraPending)) delete extraPending[k];
      drawMore(now);
      showBar();
    }
  }, 'Roles saved'));

  const listRow = (l, desc, can, assignableOnly) => {
    let el;
    el = row(l.name, desc || l.description, can
      ? multiRole(settings[l.key] || [], { assignableOnly, onchange: v => mark(el, l.key, [...v]) })
      : roleChips(settings[l.key] || []));
    return el;
  };
  const lists = (meta.lists || []).filter(l => l.kind === 'role');
  const plain = lists.filter(l => !l.group);
  const order = Object.keys(JOIN);
  const joinLists = plain.filter(l => JOIN[l.key]).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  const staffLists = Object.keys(STAFF).map(g => lists.find(l => l.group === g)).concat(lists.filter(l => l.group && !STAFF[l.group])).filter(Boolean);

  // New members
  const featureOn = (key) => (settings.features || {})[key] !== false;
  const notes = h('div');
  const drawNotes = () => clear(notes,
    !featureOn('verification') ? h('div.notice.warn', 'Verification is turned off on the ', page('features', 'Features page'), ', so verified and unverified roles are not given yet.')
      : !(settings['verified-roles'] || []).length ? h('div.notice.warn', 'No verified role yet, so the Verify button can\'t let anyone in.') : null,
    !featureOn('auto-roles') && (settings['auto-roles'] || []).length ? h('div.notice.warn', 'Auto roles are turned off on the ', page('features', 'Features page'), ', so nobody gets them.') : null);
  drawNotes();
  const joinCard = h('div.card', h('h2', 'New members'), notes,
    joinLists.map(l => listRow(l, JOIN[l.key], editable, true)),
    h('p.muted.small.mt', 'Choose how people verify and where the button goes on the ', page('verification', 'Verification page'), '.'));

  // Staff
  const others = h('p.muted.small.mt', { hidden: true });
  const staffCard = h('div.card', h('h2', 'Staff'),
    h('p.muted.small', 'Anyone with Administrator or Manage Server always counts as staff too.'),
    editable && !staffOk ? h('div.notice', 'Only the Owner role (or the server owner) can change staff roles.') : null,
    staffLists.map(l => listRow(l, STAFF[l.group], staffOk, false)),
    others);
  aiBot('guild.presence', { guildId: state.guildId }).then(r => {
    if (!r?.present) return;
    clear(others, 'Forge AI uses these staff roles too, unless it is set to ignore them. ', h('a', { href: `#/ai/g/${state.guildId}/roles` }, 'Forge AI staff roles'));
    others.hidden = false;
  }).catch(() => {});

  // Moderation. The quarantine role has its own button: saving it locks every channel for that role.
  const modCard = h('div.card', h('h2', 'Moderation'));
  const qBox = h('div');
  const drawQ = () => {
    const now = settings['quarantine-role'];
    const exists = Boolean(now && state.meta.roles.some(r => r.id === now));
    if (!editable) { clear(qBox, row('Quarantine role', 'Stops someone from writing or talking without banning them.', roleChips(now ? [now] : []))); return; }
    const pick = roleSelect(exists ? now : '', { empty: 'Create a "Quarantined" role', assignableOnly: true, onchange: () => { go.hidden = exists && pick.value === now; } });
    const go = h('button.btn', { type: 'button', hidden: exists }, exists ? 'Save role' : 'Set up');
    const out = h('div');
    go.addEventListener('click', () => busy(go, async () => {
      const r = await bot('quarantine.setup', { roleId: pick.value || null });
      settings['quarantine-role'] = r.roleId;
      state.meta = await bot('guild.meta').catch(() => state.meta); // a role Forge just made
      drawQ();
      toast(`Quarantine ready: ${r.locked} channels locked`);
      if (r.failed) add(qBox, h('div.notice.warn.small', `${r.failed} channel${r.failed === 1 ? '' : 's'} could not be locked: Forge can't see them or lacks Manage Roles there.`));
    }));
    clear(qBox, row('Quarantine role', 'Stops someone from writing or talking without banning them. Saving a new one locks every channel for it.', h('div.stack', pick, h('div.row', go))), out);
  };
  drawQ();
  add(modCard, qBox, meta.fields.filter(f => f.type === 'role').map(f => {
    let el;
    el = row(pretty(f.name), f.name === 'flagged-role' ? 'Given to accounts caught using a VPN. Leave it empty and Forge makes a "Flagged" role when it needs one.' : f.description,
      editable ? roleSelect(settings[f.name], { onchange: v => mark(el, f.name, v) }) : roleChips(settings[f.name] ? [settings[f.name]] : []));
    return el;
  }), plain.filter(l => !JOIN[l.key]).map(l => listRow(l, null, editable, l.assignable)));

  // Creators and invite rewards
  const moreBox = h('div');
  const drawMore = (x) => {
    const setExtra = (el, key, value, before) => {
      if (JSON.stringify(value) === JSON.stringify(before)) delete extraPending[key]; else extraPending[key] = value;
      el.classList.toggle('changed', key in extraPending);
      showBar();
    };
    let cRow; let pRow; let rRow;
    cRow = row('Creator roles', 'Members with one of these can link their Twitch or YouTube, and Forge posts their streams and videos.', editable
      ? multiRole(x.creatorRoles, { onchange: v => setExtra(cRow, 'creatorRoles', [...v], x.creatorRoles) }) : roleChips(x.creatorRoles));
    const everyone = meta.guild.id;
    const pings = [{ value: '', label: 'Nobody' }, ...(x.creatorPing === everyone ? [{ value: everyone, label: '@everyone' }] : []), ...meta.roles.map(r => ({ value: r.id, label: `@${r.name}` }))];
    if (x.creatorPing && !pings.some(p => p.value === x.creatorPing)) pings.push({ value: x.creatorPing, label: 'Deleted role' });
    pRow = row('Ping for new posts', 'Gets a ping each time Forge posts a stream or video.', editable
      ? selectInput(pings, x.creatorPing || '', { onchange: e => setExtra(pRow, 'creatorPing', e.target.value || null, x.creatorPing) })
      : h('span', pings.find(p => p.value === (x.creatorPing || ''))?.label));

    // rewards: [{ count, roleId }]
    const list = x.rewards.map(r => ({ ...r }));
    const rows = h('div.stack');
    const changed = () => setExtra(rRow, 'rewards', list.filter(r => r.roleId).map(r => ({ count: Number(r.count), roleId: r.roleId })), x.rewards);
    const drawRewards = () => {
      clear(rows, list.map((r, i) => h('div', { style: { display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr) auto', gap: 'var(--s2)', alignItems: 'center' } },
        h('input', { type: 'number', min: 1, max: 100000, step: 1, value: r.count, 'aria-label': 'Invites needed', oninput: e => { r.count = e.target.value; changed(); } }),
        roleSelect(r.roleId, { empty: 'Choose a role', assignableOnly: true, onchange: v => { r.roleId = v || ''; changed(); } }),
        removeButton('Remove this reward', () => { list.splice(i, 1); drawRewards(); changed(); }, '.btn.ghost.icon-btn'))),
      list.length ? null : h('span.muted.small', 'None'),
      list.length < 25 ? h('div.row', h('button.btn.sm', { type: 'button', onclick: () => { list.push({ count: Math.max(0, ...list.map(r => Number(r.count) || 0)) + 5, roleId: '' }); drawRewards(); } }, icon('plus'), 'Add reward')) : null);
    };
    if (editable) drawRewards();
    else clear(rows, x.rewards.length ? x.rewards.map(r => h('div.row', h('span', `${r.count} invites`), roleChips([r.roleId]))) : h('span.muted.small', 'None'));
    rRow = row('Invite rewards', x.stack ? 'Type how many invites it takes, then pick the role. Members keep every reward they earn.' : 'Type how many invites it takes, then pick the role. Members only keep the highest one.', rows);

    clear(moreBox, h('div.card', h('h2', 'Creators and invites'), cRow, pRow, rRow,
      h('p.muted.small.mt', 'Pick the channel for creator posts on the ', page('tools', 'Tools page'), '. See who invited whom on the ', page('invites', 'Invites page'), '.')));
  };
  try { drawMore(await bot('roles.extra')); } catch (err) {
    // An older Forge doesn't have this yet: the same settings as command forms.
    clear(moreBox, /Unknown action/.test(err.message) ? [
      h('div.card', h('h2', 'Content creators'), actionTabs([{ label: 'Set up', command: 'creators', filter: p => p.sub === 'setup', hideChannel: true }])),
      h('div.card', h('h2', 'Invite rewards'), actionTabs([{ label: 'Reward roles', command: 'invite', filter: p => ['reward-add', 'reward-remove', 'rewards'].includes(p.sub), hideChannel: true }]))
    ] : errorBox(err));
  }

  add(root, joinCard, staffCard, modCard, moreBox,
    h('div.card', h('h2', 'Roles for one item'),
      h('p.muted.small', 'These belong to a single button or form, so you pick them there.'),
      row('Ticket buttons', 'Each button can have its own support roles.', page('tickets', 'Open Tickets')),
      row('Applications', 'Each one can give or take roles when you accept or deny.', page('applications', 'Open Applications')),
      row('Auto replies', 'A reply can need, give or take a role.', page('autoreplies', 'Open Auto replies'))),
    editable ? savebar : null);
}

const TABS = [
  { id: 'choose', label: 'Choose roles', draw: chooseRoles },
  { id: 'reaction', label: 'Reaction roles', draw: reactionRoles },
  { id: 'many', label: 'Many members', draw: massRoles }
];

export async function render(root) {
  const base = `#/g/${state.guildId}/roles`;
  const strip = h('div.tabs', { role: 'tablist' });
  const body = h('div');
  const panels = {};
  // Panels stay in the page when you switch, so unsaved changes are not lost.
  const open = async (t) => {
    for (const b of strip.children) b.setAttribute('aria-selected', String(b.dataset.id === t.id));
    for (const [id, el] of Object.entries(panels)) el.hidden = id !== t.id;
    if (panels[t.id]) return;
    const el = panels[t.id] = h('div', { role: 'tabpanel' });
    add(body, el);
    try { await t.draw(el); } catch (err) { clear(el, errorBox(err)); }
  };
  for (const t of TABS) add(strip, h('button', { type: 'button', role: 'tab', 'data-id': t.id, onclick: () => { history.replaceState(null, '', t.id === 'choose' ? base : `${base}?tab=${t.id}`); open(t); } }, t.label));
  add(root, h('div.page-head', h('div', h('h1', 'Roles'), h('p', 'Every role Forge gives, takes or listens to, in one place.'))), strip, body);
  const want = new URLSearchParams(location.hash.split('?')[1] || '').get('tab');
  await open(TABS.find(t => t.id === want) || TABS[0]);
}
