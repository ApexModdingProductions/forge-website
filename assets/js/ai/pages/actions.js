import { aiBot, state } from '../../api.js';
import { h, add, switchInput, multiRole, channelSelect, CHANNEL_KINDS, toast, confirmDialog } from '../../ui.js';
import { loadConfig, makeForm, numberInput, seg, pageHead, card } from '../form.js';

const PRETTY = (name) => name.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
const PERM = (p) => p.replace(/([a-z])([A-Z])/g, '$1 $2');

export async function render(root) {
  const config = await loadConfig();
  const f = makeForm(config);
  const m = state.meta;

  const reset = h('button.btn.ghost', { type: 'button', onclick: async () => {
    if (!await confirmDialog('Reset these settings?', 'Everything on this page goes back to the defaults.', 'Reset')) return;
    try { await aiBot('config.reset', { section: 'actions' }); toast('Reset to defaults'); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { toast(err.message, 'error'); }
  } }, 'Reset to defaults');
  add(root, pageHead('Features', 'What Forge AI can do here: its abilities, and what it may change in the server when someone asks.', reset));

  // Bot permission health
  const warn = [];
  if (!m.bot.isAdmin && m.bot.missing.length) warn.push(`Forge AI is missing these Discord permissions: ${m.bot.missing.map(PERM).join(', ')}. Give its role those permissions (or Administrator) in Server Settings → Roles.`);
  if (m.bot.topRole && m.bot.topRole.position < m.bot.topRole.of - 2) warn.push(`Forge AI's role "${m.bot.topRole.name}" is low in the role list. It can only create, edit, move and assign roles BELOW its own role — drag it near the top in Server Settings → Roles.`);
  for (const w of warn) add(root, h('div.notice.warn', w));

  add(root, h('div.notice', h('strong', 'Always safe: '), 'the person asking must have the matching Discord permission themselves (for example Manage Channels to make channels, Manage Roles to edit roles), can only touch roles below their own highest role, and can only grant permissions they have. Deletes, kicks, bans, big purges and Administrator grants always wait for them to press Confirm.'));

  const sw = (k) => switchInput(config[k], v => f.set(k, v));
  add(root, card('Abilities', null,
    f.row('webSearch', 'Search the internet', m.webSearch ? 'For news, updates and anything that changes.' : 'Needs TAVILY_API_KEY in the Forge AI .env (free at tavily.com).', sw('webSearch')),
    f.row('readImages', 'Read images', 'Look at pictures members send (on models that can see).', sw('readImages')),
    f.row('serverAwareness', 'Knows the server layout', 'Sees the list of channels and roles so it can point members to the right place.', sw('serverAwareness'))));

  add(root, card('Allow server changes', null,
    f.row('actionsEnabled', 'Let Forge AI change the server', 'Off = it only chats and reads.', switchInput(config.actionsEnabled, v => f.set('actionsEnabled', v)))));

  const groups = m.toolGroups.map(g => h('div.act-group',
    f.row(g.flag, g.label[0].toUpperCase() + g.label.slice(1), null, switchInput(config[g.flag], v => f.set(g.flag, v))),
    h('details.small',
      h('summary', `${g.tools.length} things it can do`),
      h('ul.tool-list', g.tools.map(t => h('li',
        h('strong', PRETTY(t.name)),
        t.confirm ? h('span.badge.warn', 'asks first') : null,
        t.perm.length ? h('span.badge', `needs ${t.perm.map(PERM).join(' + ')}`) : null,
        h('div.muted', t.description)))))));
  add(root, card('What it may change', 'Switch off anything you don\'t want it doing in this server. Moderation and server settings are off until you turn them on.', ...groups));

  add(root, card('Rules', null,
    f.block('actionRoles', 'Only these roles may ask for changes', 'Empty = anyone who has the matching Discord permission. Administrators always can.',
      multiRole(config.actionRoles, { onchange: v => f.set('actionRoles', v) })),
    f.row('confirmMode', 'Ask before acting', 'Every change shows Confirm/Cancel buttons first, or only risky ones.',
      seg([{ value: 'destructive', label: 'Only risky changes' }, { value: 'all', label: 'Every change' }], config.confirmMode, v => f.set('confirmMode', v), 'Confirm mode')),
    f.row('maxActions', 'Most changes per request', 'A full server build can be 30–60 changes.', numberInput(config.maxActions, { min: 1, max: 150, onchange: v => f.set('maxActions', v) })),
    f.row('showActionLog', 'Show a "Changes" list under replies', null, switchInput(config.showActionLog, v => f.set('showActionLog', v))),
    f.row('actionLogChannel', 'Log changes to a channel', 'Every change the AI makes is posted here too.', channelSelect(config.actionLogChannel, CHANNEL_KINDS.text, { empty: '— Don\'t log —', onchange: v => f.set('actionLogChannel', v || '') })),
    f.row('learnFromStaff', 'Staff can teach it in chat', 'Senior staff and up (or Manage Server) can say "remember that…" and it saves it to the knowledge base.', switchInput(config.learnFromStaff, v => f.set('learnFromStaff', v)))));

  add(root, f.savebar);
}
