import { aiBot, state } from '../../api.js';
import { h, add, switchInput, toast, icon } from '../../ui.js';
import { loadConfig, pageHead, card } from '../form.js';

const DEFAULT_GOAL_START = 'Be a helpful, knowledgeable assistant for this Discord server';

export async function render(root) {
  const [config, { stats, knowledge }] = await Promise.all([loadConfig(), aiBot('stats.get')]);
  const m = state.meta;
  const gid = m.guild.id;
  const link = (page, text) => h('a', { href: `#/ai/g/${gid}/${page}` }, text);
  const model = m.models.find(x => x.key === config.model) || m.models.find(x => x.key === m.defaultModel);

  add(root, pageHead(`${config.botName} in ${m.guild.name}`, 'Your server\'s own AI: it answers with your server\'s knowledge in the personality you choose, and builds channels, categories and roles when staff ask.',
    h('label.row', h('span', config.enabled ? 'On' : 'Off'), switchInput(config.enabled, async (on) => {
      try { await aiBot('config.set', { patch: { enabled: on } }); toast(on ? 'Forge AI is on in this server' : 'Forge AI is off in this server'); } catch (err) { toast(err.message, 'error'); }
    }))));

  add(root, h('div.stats',
    stat(stats.today.messages, 'answers today'),
    stat(stats.today.actions, 'server changes today'),
    stat(stats.today.people, 'people today'),
    stat(stats.total30.messages, 'answers, last 30 days'),
    stat(knowledge, 'knowledge entries')));

  // Setup checklist
  const steps = [
    { ok: Boolean(model), text: model ? `AI model: ${model.label}` : 'No AI model connected: add NVIDIA_API_KEY or ANTHROPIC_API_KEY to the Forge AI .env', page: 'personality' },
    { ok: !config.mainGoal.startsWith(DEFAULT_GOAL_START), text: 'Give it a main goal that fits your server', page: 'personality' },
    { ok: Boolean(config.serverDescription.trim()), text: 'Describe your server (what it\'s about, who it\'s for)', page: 'knowledge' },
    { ok: Boolean(config.rules.trim()), text: 'Add your server rules', page: 'knowledge' },
    { ok: knowledge > 0, text: knowledge ? `${knowledge} knowledge entries` : 'Add FAQs or notes it should know', page: 'knowledge' },
    { ok: m.bot.isAdmin || !m.bot.missing.length, text: m.bot.isAdmin || !m.bot.missing.length ? 'Forge AI has the permissions it needs' : `Forge AI is missing permissions: ${m.bot.missing.join(', ')}`, page: 'features' },
    { ok: !m.bot.topRole || m.bot.topRole.position >= m.bot.topRole.of - 2, text: m.bot.topRole ? `Forge AI's role "${m.bot.topRole.name}" is ${m.bot.topRole.position >= m.bot.topRole.of - 2 ? 'near the top' : 'low'} in the role list${m.bot.topRole.position >= m.bot.topRole.of - 2 ? '' : ' — it can only manage roles below it. Drag it up in Server Settings → Roles.'}` : 'Role position unknown', page: 'features' }
  ];
  const done = steps.filter(s => s.ok).length;
  add(root, card(`Setup: ${done} of ${steps.length} done`, null,
    h('ul.checklist', steps.map(s => h(`li.${s.ok ? 'ok' : 'todo'}`, h('span.tick', s.ok ? '✓' : '•'), h('span', s.text), s.ok ? null : link(s.page, 'Fix'))))));

  // How to use it
  const triggers = [
    config.triggerMention && 'ping it',
    config.triggerReply && 'reply to it',
    config.triggerWords.length && `say ${config.triggerWords.map(w => `"${w}"`).join(' or ')}`,
    config.aiChannels.length && `write in an AI channel (${config.aiChannels.length})`
  ].filter(Boolean);
  add(root, h('div.grid.grid-2',
    card('How members talk to it', null,
      h('p', triggers.length ? `Members ${triggers.join(', ')}.` : 'No way to start a chat is switched on.', ' ', link('behavior', 'Change')),
      h('p.muted.small', 'Slash commands: /ai ask, /ai teach, /ai knowledge, /ai forget, /ai channel, /ai settings, /ai status, /ai help.')),
    card('Try asking it', null,
      h('ul.examples',
        h('li', '"What are the rules about self-promo?"'),
        h('li', '"Make a Gaming category with general, clips and three Squad voice channels"'),
        h('li', '"Create a VIP role in gold and put it above Members"'),
        h('li', '"Move #rules to the top and make #staff-chat private to Mods"'),
        h('li', '"Order the roles: Owner, Admin, Mod, Helper, Member"')),
      h('a.btn', { href: `#/ai/g/${gid}/playground` }, icon('terminal'), 'Open the test chat'))));

  if (stats.days.length) {
    const max = Math.max(1, ...stats.days.map(d => d.messages));
    add(root, card('Last 14 days', null,
      h('div.daybars', stats.days.map(d => h('div.daybar', { title: `${d.date}: ${d.messages} answers, ${d.actions} changes` },
        h('div.daybar-fill', { style: { height: `${Math.max(2, Math.round((d.messages / max) * 100))}%` } }),
        h('div.daybar-lbl', d.date.slice(5)))))));
  }
}

function stat(n, label) {
  return h('div.stat', h('div.num', String(n)), h('div.lbl', label));
}
