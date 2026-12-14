// Forge AI section of the website: #/ai (server list) and #/ai/g/<serverId>/<page>.
// Same frame as every Forge bot (botkit.js); only the menu is Forge AI's own.
import { aiBot, state } from '../api.js';
import { h, clear, loading, errorBox } from '../ui.js';
import { serverPicker, botShell, markCurrent, botInfo } from '../botkit.js';

// Laid out like Forge Utility's menu (Server / … / Staff, same page names for the same kind of setting).
// module = file in ./pages (when it differs from the id).
const PAGES = [
  { id: 'overview', label: 'Overview', icon: 'home', section: 'Server' },
  { id: 'settings', label: 'Settings', icon: 'settings', section: 'Server', module: 'behavior' },
  { id: 'roles', label: 'Staff roles', icon: 'roles', section: 'Server' },
  { id: 'features', label: 'Features', icon: 'toggle', section: 'Server', module: 'actions' },
  { id: 'profile', label: 'Bot profile', icon: 'image', section: 'Server' },
  { id: 'automations', label: 'Automations', icon: 'toggle', section: 'Server' },
  { id: 'personality', label: 'Personality & goal', icon: 'bot', section: 'Assistant' },
  { id: 'knowledge', label: 'Server knowledge', icon: 'form', section: 'Assistant' },
  { id: 'tickets', label: 'Tickets', icon: 'ticket', section: 'Assistant' },
  { id: 'moderation', label: 'Moderation', icon: 'gavel', section: 'Staff' },
  { id: 'records', label: 'Records', icon: 'logs', section: 'Staff', module: 'activity' },
  { id: 'audit', label: 'Audit log', icon: 'logs', section: 'Staff' },
  { id: 'playground', label: 'Test chat', icon: 'terminal', section: 'Staff' }
];
// Old links keep working.
const ALIASES = { behavior: 'settings', actions: 'features', staff: 'moderation', activity: 'records' };

let shellGuild = null;
let shellEls = null;

function renderServers(app, helpers) {
  shellGuild = null;
  state.aiGuildId = null;
  state.meta = null;
  return serverPicker(app, 'ai', helpers, {
    intro: 'Choose a server. You see the servers where you and Forge AI are both members, and can set it up where you have Manage Server.',
    load: async () => {
      const [guilds, info] = await Promise.all([aiBot('me.guilds', { guildId: null }), botInfo('ai')]);
      return { guilds, info };
    },
    before: info => (info && !info.models.length
      ? h('div.notice.warn', h('strong', 'No AI model is connected. '), 'Add NVIDIA_API_KEY or ANTHROPIC_API_KEY to the Forge AI .env and restart it.')
      : null),
    canOpen: g => g.canManage,
    describe: g => (g.canManage ? `${g.memberCount} members · ${g.enabled ? 'AI on' : 'AI off'}${g.notMember ? ' · you\'re not a member' : ''}` : 'Needs Manage Server')
  });
}

function buildShell(app, helpers) {
  shellEls = botShell(app, 'ai', helpers, {
    guild: state.meta.guild,
    pages: PAGES,
    href: id => `#/ai/g/${state.aiGuildId}/${id}`,
    access: state.meta.me?.access?.levelName || null
  });
}

async function renderGuild(app, guildId, page, helpers) {
  if (shellGuild !== guildId || state.aiGuildId !== guildId || !state.meta?.toolGroups || !shellEls?.content.isConnected) {
    state.aiGuildId = guildId;
    clear(app, h('main.center-page', loading('Opening server…')));
    try {
      state.meta = await aiBot('guild.meta');
    } catch (err) {
      clear(app, h('main.center-page', h('p', h('a', { href: '#/ai' }, '← Back to servers')), errorBox(err)));
      return;
    }
    buildShell(app, helpers);
    shellGuild = guildId;
  }
  const def = PAGES.find(p => p.id === (ALIASES[page] || page)) || PAGES[0];
  markCurrent(shellEls.nav, def.id);
  document.title = `${def.label} · ${state.meta.guild.name} · Forge AI`;
  const root = shellEls.content;
  clear(root, loading());
  window.scrollTo(0, 0);
  try {
    const mod = await import(`./pages/${def.module || def.id}.js`);
    const token = Symbol('render');
    renderGuild.token = token;
    const out = h('div');
    await mod.render(out, { refreshMeta: async () => { state.meta = await aiBot('guild.meta'); } });
    if (renderGuild.token === token) clear(root, out);
  } catch (err) {
    console.error(err);
    clear(root, errorBox(err));
  }
}

export async function render(app, { parts, ...helpers }) {
  if (parts[0] === 'g' && /^\d{17,20}$/.test(parts[1] || '')) return renderGuild(app, parts[1], parts[2] || 'overview', helpers);
  shellGuild = null;
  return renderServers(app, helpers);
}
