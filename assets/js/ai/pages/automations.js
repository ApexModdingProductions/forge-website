// Automations: rules that run by themselves (member joins, messages, reactions, voice, schedules).
// Created by asking Forge AI in Discord; listed, switched on/off and deleted here.
import { aiBot } from '../../api.js';
import { h, add, clear, loading, errorBox, switchInput, toast, confirmDialog, emptyState, timeAgo } from '../../ui.js';
import { pageHead, card } from '../form.js';

const EXAMPLES = [
  'When someone joins, post "Welcome {user} to {server}!" in #welcome and give them the Member role',
  'Every Monday at 9 AM, post "New week, new goals! Share yours in #goals" in #general',
  'When someone reacts ✅ on the rules message, give them the Verified role',
  'When a message in #introductions contains "hello", react 👋',
  'When someone joins the Support voice channel, post "{user.name} is waiting in Support" in #staff-chat'
];

export async function render(root) {
  const list = h('div', loading());
  add(root, pageHead('Automations', 'Things Forge AI does by itself: on joins and leaves, messages, reactions, voice, or on a schedule.'));
  add(root, card('Make one', 'Just ask Forge AI in Discord, in plain words. You need Manage Server, plus the permission for each thing it does (for example Manage Roles to give roles). Times use the server time zone.',
    h('ul.examples', EXAMPLES.map(e => h('li', `"${e}"`))),
    h('p.muted.small', 'Text can use {user} (a ping), {user.name}, {server}, {channel} and {count} (member count).')));
  add(root, list);

  const load = async () => {
    clear(list, loading());
    try {
      const { automations, enabledHere } = await aiBot('automations.list');
      const off = enabledHere ? null : h('div.notice.warn', 'Automations are switched off for this server (Features page → What it may change → automations). Saved automations won\'t run until you turn that on.');
      if (!automations.length) return clear(list, off, emptyState('No automations yet', 'Ask Forge AI in Discord to set one up, for example: "when someone joins, give them the Member role".'));
      clear(list, off, automations.map(a => {
        const del = h('button.btn.sm.danger', { type: 'button' }, 'Delete');
        del.addEventListener('click', async () => {
          if (!await confirmDialog(`Delete "${a.name}"?`, 'It stops running and is removed. This can\'t be undone.', 'Delete')) return;
          try { await aiBot('automations.delete', { id: a.id }); toast('Deleted'); load(); } catch (err) { toast(err.message, 'error'); }
        });
        return h('div.item',
          h('div.item-head',
            h('div', { style: { minWidth: '0' } },
              h('div.item-title', a.name),
              h('div.small.muted', [`made by ${a.createdTag || 'someone'} ${timeAgo(a.createdAt)}`, `ran ${a.runs} time${a.runs === 1 ? '' : 's'}`, a.lastRun ? `last ${timeAgo(a.lastRun)}` : null].filter(Boolean).join(' · '))),
            h('div.row',
              switchInput(a.enabled, async (on) => {
                try { await aiBot('automations.toggle', { id: a.id, enabled: on }); toast(on ? 'Turned on' : 'Turned off'); } catch (err) { toast(err.message, 'error'); }
              }),
              del)),
          h('p.kb-preview.small', a.summary),
          a.lastError ? h('div.notice.warn.small', h('strong', 'Last run failed: '), a.lastError) : null);
      }));
    } catch (err) {
      clear(list, errorBox(err));
    }
  };
  await load();
}
