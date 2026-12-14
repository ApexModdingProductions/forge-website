// Forge AI → Moderation: the staff helper (find messages, records) and moderation actions.
import { aiBot, state } from '../../api.js';
import { h, add, switchInput, toast, confirmDialog } from '../../ui.js';
import { loadConfig, makeForm, pageHead, card } from '../form.js';

export async function render(root) {
  const config = await loadConfig();
  const f = makeForm(config);
  const sw = (k) => switchInput(config[k], v => f.set(k, v));
  const m = state.meta;
  const gid = m.guild.id;
  const linked = Boolean(m.forgeLinked);

  const reset = h('button.btn.ghost', { type: 'button', onclick: async () => {
    if (!await confirmDialog('Reset these settings?', 'Everything on this page goes back to the defaults.', 'Reset')) return;
    try { await aiBot('config.reset', { section: 'moderation' }); toast('Reset to defaults'); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { toast(err.message, 'error'); }
  } }, 'Reset to defaults');
  add(root, pageHead('Moderation', 'Staff can ask Forge AI to find who said what, show deleted or edited messages, check a member\'s record and warn, time out, kick or ban.', reset));

  add(root, linked
    ? h('div.notice.ok', h('strong', 'Linked with Forge Utility. '), 'Forge cases and message logs are included, and warnings become real Forge cases. ', h('a', { href: `#/g/${gid}/moderation` }, 'Forge Utility moderation →'))
    : h('div.notice', h('strong', 'Working on its own. '), 'Records come from Discord\'s audit log and messages Forge AI has seen.'));

  add(root, card('Staff helper', 'Try: "forge ai, what has @Sam said today?", "who posted that discord.gg link?", "show @Sam\'s record".',
    f.row('staffTools', 'Staff helper is on', 'Read-only: searching messages, deleted and edited messages, member records and open tickets. Only channels the asker can see.', sw('staffTools')),
    h('p.small.muted', 'Who can use it: Admin level and up (Ticket Support only sees tickets). ', h('a', { href: `#/ai/g/${gid}/roles` }, 'Staff roles →'))));

  add(root, card('Moderation actions', null,
    f.row('actModeration', 'Let staff ask for warnings, timeouts, kicks and bans', 'The person asking still needs the matching Discord permission. Kicks and bans wait for Confirm.', sw('actModeration')),
    h('p.small.muted', 'The same switch is on Features with everything else Forge AI may change.')));

  add(root, f.savebar);
}
