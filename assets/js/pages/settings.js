import { bot, state } from '../api.js';
import { multiChannel } from '../ui.js';
import { h, add, channelSelect, roleSelect, CHANNEL_KINDS, textInput, multiRole, multiText, busy } from '../ui.js';
import { runQuick, renderResult } from '../cmdform.js';
import { actionForm } from '../actions.js';

const GROUPS = [
  { title: 'Log channels', note: 'Where Forge posts each kind of log. Leave a log empty to turn it off.', test: f => f.type === 'channel' && /log-channel|submission|leaderboard/.test(f.name) },
  { title: 'Feature channels', note: 'Channels and categories that features use.', test: f => (f.type === 'channel' || f.type === 'voice' || f.type === 'category') && !/log-channel|submission|leaderboard/.test(f.name) },
  { title: 'Roles', note: 'Settings that use one role. Lists of roles are below, and staff roles are on the Staff roles page.', test: f => f.type === 'role' },
  { title: 'Text', note: null, test: f => f.type === 'text' && f.name !== 'welcome-message' }
];

const pretty = (s) => s.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

function kindsFor(f) {
  if (f.type === 'category') return CHANNEL_KINDS.category;
  if (f.type === 'voice' || f.name.startsWith('stats-')) return CHANNEL_KINDS.voice;
  return CHANNEL_KINDS.any;
}

export async function render(root) {
  let settings = await bot('config.get');
  const meta = state.meta;
  const pending = {};
  const savebar = h('div.savebar', { hidden: true },
    h('span', h('strong', 'Unsaved changes')),
    h('div.row',
      h('button.btn', { type: 'button', onclick: () => location.reload() }, 'Discard'),
      h('button.btn.primary', { type: 'button', onclick: e => save(e.target) }, 'Save changes')));

  const mark = (rowEl, field, value) => {
    const original = settings[field] ?? null;
    const same = JSON.stringify(original) === JSON.stringify(value ?? null);
    if (same) delete pending[field]; else pending[field] = value ?? null;
    rowEl?.classList.toggle('changed', !same);
    savebar.hidden = Object.keys(pending).length === 0;
  };

  async function save(btn) {
    await busy(btn, async () => {
      settings = await bot('config.set', { changes: pending });
      for (const k of Object.keys(pending)) delete pending[k];
      root.querySelectorAll('.setting.changed').forEach(el => el.classList.remove('changed'));
      savebar.hidden = true;
    }, 'Settings saved');
  }

  const row = (f, control) => h('div.setting', h('div', h('div.name', pretty(f.name)), h('div.desc', f.description)), control);

  const sections = GROUPS.map(g => {
    const fields = meta.fields.filter(g.test);
    return h('div.card',
      h('h2', g.title),
      g.note ? h('p.muted.small', g.note) : null,
      fields.map(f => {
        let el;
        let control;
        if (f.type === 'role') control = roleSelect(settings[f.name], { onchange: v => mark(el, f.name, v) });
        else if (f.type === 'text') control = textInput(settings[f.name] || '', { placeholder: f.name === 'invite-link' ? 'https://discord.gg/…' : '', oninput: e => mark(el, f.name, e.target.value.trim() || null) });
        else control = channelSelect(settings[f.name], kindsFor(f), { onchange: v => mark(el, f.name, v) });
        el = row(f, control);
        return el;
      }));
  });

  // Auto roles + link whitelist
  // Channel & role lists (any number each). Staff role groups live on the Staff roles page.
  // Staff role groups (admin, senior, owner, trusted, ticket): same lists as the Staff roles page.
  const staffRows = (state.meta.lists || []).filter(l => l.group).map(l => {
    let row;
    row = h('div.setting', h('div', h('div.name', l.name), h('div.desc', l.description)),
      multiRole(settings[l.key] || [], { onchange: v => mark(row, l.key, v) }));
    return row;
  });

  const listRows = (state.meta.lists || []).filter(l => !l.group && !/^(un)?verified-roles$/.test(l.key)).map(l => {
    let row;
    const picker = l.kind === 'role'
      ? multiRole(settings[l.key] || [], { assignableOnly: l.assignable, onchange: v => mark(row, l.key, v) })
      : multiChannel(settings[l.key] || [], l.channels === 'voice' ? CHANNEL_KINDS.voice : CHANNEL_KINDS.posts, { onchange: v => mark(row, l.key, v) });
    row = h('div.setting', h('div', h('div.name', l.name), h('div.desc', l.description)), picker);
    return row;
  });
  let lwRow;
  lwRow = h('div.setting', h('div', h('div.name', 'Allowed websites'), h('div.desc', 'Links to these sites are never deleted by the link filter. Example: youtube.com')),
    multiText(settings['link-whitelist'] || [], { placeholder: 'example.com', onchange: v => mark(lwRow, 'link-whitelist', v) }));


  // Health check
  const checkOut = h('div');
  const checkBtn = h('button.btn', { type: 'button', title: 'Checks channels, roles and permissions, like /config check' }, 'Check setup');
  checkBtn.addEventListener('click', () => busy(checkBtn, async () => {
    const res = await runQuick('config', { sub: 'check' });
    renderResult(checkOut, res);
  }));

  add(root, 
    h('div.page-head', h('div', h('h1', 'Settings'), h('p', 'The same settings as /config, with pickers instead of IDs. Changes save together.')), checkBtn),
    checkOut,
    h('h2.group-title', 'Channels'), sections.slice(0, 2),
    h('h2.group-title', 'Roles and lists'), sections[2],
    h('div.card', h('h2', 'Staff roles'),
      h('p.muted.small', 'Who Forge treats as staff. Anyone with Administrator or Manage Server counts as staff too. These are the same lists as on the ', h('a', { href: `#/g/${state.guildId}/roles` }, 'Staff roles page'), '.'),
      staffRows.length ? staffRows : h('div.notice.warn', 'Forge is running an older version without these settings here. Restart the bot (@Forge redeploy) and refresh, or use the Staff roles page.')),
    h('div.card', h('h2', 'Channel and role lists'), h('p.muted.small', 'Add as many as you like. Same as /config list-add and /config list-remove. The verified and unverified roles are on the Verification page.'),
      listRows.length ? listRows : h('div.notice.warn', 'Forge is running an older version without list settings. Restart the bot (@Forge redeploy) and refresh this page.')),
    h('h2.group-title', 'Advanced'), sections[3],
    h('div.card', h('h2', 'Link filter'), lwRow),
    h('div.card', h('h2', 'Quick setup'),
      h('p.muted.small', 'Let Forge create and connect its channels for you: log channels, member-count stats channels, or the suggestion channels. Channel name style is on the Bot profile page.'),
      actionForm('setup', { hideChannel: true })),
    savebar
  );
}
