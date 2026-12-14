// Forge AI → Tickets: greet new tickets and help until staff reply.
import { aiBot, state } from '../../api.js';
import { h, add, switchInput, multiChannel, textArea, CHANNEL_KINDS, toast, confirmDialog } from '../../ui.js';
import { loadConfig, makeForm, pageHead, card } from '../form.js';

export async function render(root) {
  const config = await loadConfig();
  const f = makeForm(config);
  const sw = (k) => switchInput(config[k], v => f.set(k, v));
  const m = state.meta;
  const linked = Boolean(m.forgeLinked);

  const reset = h('button.btn.ghost', { type: 'button', onclick: async () => {
    if (!await confirmDialog('Reset these settings?', 'Everything on this page goes back to the defaults.', 'Reset')) return;
    try { await aiBot('config.reset', { section: 'tickets' }); toast('Reset to defaults'); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { toast(err.message, 'error'); }
  } }, 'Reset to defaults');
  add(root, pageHead('Tickets', 'Forge AI greets new tickets, answers from your server knowledge, and asks for anything staff will need.', reset));

  add(root, linked
    ? h('div.notice.ok', h('strong', 'Linked with Forge Utility. '), 'Forge tells Forge AI the moment a ticket opens, so nothing to set up here. Confidential tickets (staff reports, private buttons) are never shared. ', h('a', { href: `#/g/${m.guild.id}/tickets` }, 'Forge Utility tickets →'))
    : h('div.notice', h('strong', 'Working on its own. '), 'Pick the categories your ticket bot opens tickets in. If Forge Utility joins this server, its tickets are found automatically.'));

  add(root, card('Ticket help', null,
    f.row('ticketAssist', 'Help in new tickets', 'Posts a short greeting and first answer when a ticket opens. It never changes the server from a ticket greeting.', sw('ticketAssist')),
    f.row('ticketAnswerUntilStaff', 'Keep answering until staff reply', 'Answers the member\'s messages until someone else writes in the ticket. After that it only answers when pinged.', sw('ticketAnswerUntilStaff')),
    f.block('ticketCategories', linked ? 'Other ticket categories (optional)' : 'Ticket categories', linked ? 'Only needed if another ticket bot also opens tickets here.' : 'New channels in these categories count as tickets. The member who can see the channel (not staff, not a bot) is taken as the person who opened it.',
      multiChannel(config.ticketCategories, CHANNEL_KINDS.category, { onchange: v => f.set('ticketCategories', v), placeholder: 'Add a category…' })),
    f.block('ticketInstructions', 'Ticket instructions', 'Optional. e.g. "Ask for their in-game name and a screenshot. Only the owner can approve refunds."',
      (() => { const t = textArea(config.ticketInstructions, { rows: 4, maxlength: 3000 }); t.addEventListener('input', () => f.set('ticketInstructions', t.value)); return t; })()),
    m.openTickets ? h('p.small.muted', `${m.openTickets} open ticket${m.openTickets === 1 ? '' : 's'} Forge AI is watching.`) : null));

  add(root, f.savebar);
}
