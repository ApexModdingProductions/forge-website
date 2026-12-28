// Forge AI section of the website: #/ai/g/<serverId>/<page>.
// Same frame as every Forge bot (botkit.js); only the menu is Forge AI's own.
import { aiBot, state } from '../api.js';
import { h, clear, loading, errorBox, icon } from '../ui.js';
import { botShell, markCurrent } from '../botkit.js';

// Laid out like Forge's menu (Server / … / Staff, same page names for the same kind of setting).
// module = file in ./pages (when it differs from the id).
const PAGES = [
  { id: 'overview', label: 'Overview', icon: 'home', section: 'Server' },
  { id: 'settings', label: 'Settings', icon: 'settings', section: 'Server', module: 'behavior' },
  { id: 'roles', label: 'Staff roles', icon: 'roles', section: 'Server' },
  { id: 'features', label: 'Features', icon: 'toggle', section: 'Server', module: 'actions' },
  { id: 'profile', label: 'Bot profile', icon: 'image', section: 'Server' },
  { id: 'automations', label: 'Automations', icon: 'bolt', section: 'Server' },
  { id: 'personality', label: 'Personality', icon: 'bot', section: 'Assistant' },
  { id: 'knowledge', label: 'Server knowledge', icon: 'form', section: 'Assistant' },
  { id: 'tickets', label: 'Tickets', icon: 'ticket', section: 'Assistant' },
  { id: 'moderation', label: 'Moderation', icon: 'gavel', section: 'Staff' },
  { id: 'records', label: 'Records', icon: 'logs', section: 'Staff', module: 'activity' },
  { id: 'audit', label: 'Audit log', icon: 'search', section: 'Staff' },
  { id: 'playground', label: 'Test chat', icon: 'terminal', section: 'Staff' }
];
// Old links keep working.
const ALIASES = { behavior: 'settings', actions: 'features', staff: 'moderation', activity: 'records' };

let shellGuild = null;
let shellEls = null;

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
      clear(app, h('main.center-page', h('p', h('a.btn.ghost', { href: '#/servers' }, icon('back'), 'All servers')), errorBox(err)));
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
  location.replace('#/servers'); // one server list for all the bots
}
