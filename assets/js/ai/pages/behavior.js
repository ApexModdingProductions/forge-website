import { aiBot } from '../../api.js';
import { h, add, switchInput, multiChannel, multiRole, multiText, CHANNEL_KINDS, toast, confirmDialog } from '../../ui.js';
import { loadConfig, makeForm, numberInput, pageHead, card } from '../form.js';

export async function render(root) {
  const config = await loadConfig();
  const f = makeForm(config);
  const sw = (k) => switchInput(config[k], v => f.set(k, v));
  const chanKinds = [...CHANNEL_KINDS.all, 16];

  const reset = h('button.btn.ghost', { type: 'button', onclick: async () => {
    if (!await confirmDialog('Reset these settings?', 'Everything on this page goes back to the defaults.', 'Reset')) return;
    try { await aiBot('config.reset', { section: 'behavior' }); toast('Reset to defaults'); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { toast(err.message, 'error'); }
  } }, 'Reset');

  add(root, pageHead('Settings', 'When Forge AI answers, where it talks, who it talks to, and its limits.', reset));

  add(root, card('Starting a chat', null,
    f.row('enabled', 'Forge AI is on', 'When off, it ignores all messages here. Staff slash commands still work.', sw('enabled')),
    f.row('triggerMention', 'Answer when pinged', 'Pinging the bot or its role.', sw('triggerMention')),
    f.row('triggerReply', 'Answer replies to it', 'Replying to one of its messages continues the chat.', sw('triggerReply')),
    f.block('triggerWords', 'Trigger words', 'It answers any message that contains one of these, e.g. "forge ai", "hey forge".',
      multiText(config.triggerWords, { placeholder: 'Add a word or phrase…', onchange: v => f.set('triggerWords', v.map(x => x.toLowerCase())) })),
    f.block('aiChannels', 'AI channels', 'In these channels (or categories) it answers every message. Great for an #ask-ai channel.',
      multiChannel(config.aiChannels, chanKinds, { onchange: v => f.set('aiChannels', v) })),
    f.block('questionChannels', 'Question channels', 'It reads every message here and answers anything that is a question or asks for help, even when nobody calls it. Chatter, thanks and replies between members are left alone. Great for #questions or #help.',
      multiChannel(config.questionChannels || [], chanKinds, { onchange: v => f.set('questionChannels', v) })),
    f.row('followUps', 'Natural follow-ups', 'After it answers someone, their next message within 2 minutes is answered too if it\'s clearly meant for the bot (a quick check decides).', sw('followUps'))));

  add(root, card('Where and who', null,
    f.block('quietChannels', 'No-reply channels', 'It only answers here when someone pings it directly. Staff can also just tell it "don\'t reply in this channel" (and later ping it with "you can reply here again"), or use /ai channel.',
      multiChannel(config.quietChannels || [], chanKinds, { onchange: v => f.set('quietChannels', v) })),
    f.block('ignoredChannels', 'Never answer in', 'Channels or whole categories it stays silent in, even when pinged.',
      multiChannel(config.ignoredChannels, chanKinds, { onchange: v => f.set('ignoredChannels', v) })),
    f.block('allowedRoles', 'Only chat with these roles', 'Leave empty for everyone. Administrators can always use it.',
      multiRole(config.allowedRoles, { onchange: v => f.set('allowedRoles', v) })),
    f.block('blockedRoles', 'Ignore these roles', null, multiRole(config.blockedRoles, { onchange: v => f.set('blockedRoles', v) })),
    f.block('blockedUsers', 'Ignore these people', 'Discord user IDs. Turn on Developer Mode in Discord, right-click a member and pick Copy User ID.',
      multiText(config.blockedUsers, { placeholder: 'User ID…', split: /[\s,]+/, onchange: v => f.set('blockedUsers', v.filter(x => /^\d{17,20}$/.test(x))) })),
    f.row('pingOnReply', 'Ping people in replies', 'When off, it replies without a notification ping.', sw('pingOnReply')),
    f.row('answerBots', 'Talk to other bots', 'Off by default to avoid bot loops (it never answers one bot more than 4 times a minute).', sw('answerBots'))));

  add(root, card('Memory and limits', null,
    f.row('historyLength', 'Messages it reads back', 'How many earlier messages in the channel it sees for context, from 0 to 40.', numberInput(config.historyLength, { min: 0, max: 40, onchange: v => f.set('historyLength', v) })),
    f.row('cooldownSeconds', 'Cooldown per person (seconds)', 'Stops spam. Use 0 for none. Trusted roles skip it.', numberInput(config.cooldownSeconds, { min: 0, max: 300, onchange: v => f.set('cooldownSeconds', v) })),
    f.row('dailyLimitPerUser', 'Daily messages per person', 'Use 0 for no limit. Staff with Manage Server and Trusted roles have no limit.', numberInput(config.dailyLimitPerUser, { min: 0, max: 10000, onchange: v => f.set('dailyLimitPerUser', v) }))));

  add(root, f.savebar);
}
