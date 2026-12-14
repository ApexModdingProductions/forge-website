import { h, add, clear, textInput } from '../ui.js';
import { commandForm, getCommands } from '../cmdform.js';

export async function render(root) {
  const commands = await getCommands();
  const list = h('div.cmd-list', { role: 'list' });
  const formHost = h('div.card', h('p.muted', 'Pick a command on the left.'));
  const search = textInput('', { type: 'search', placeholder: 'Search commands' });
  let current = null;

  const drawList = () => {
    const q = search.value.trim().toLowerCase();
    clear(list, commands
      .filter(c => !q || c.name.includes(q) || c.description.toLowerCase().includes(q))
      .map(c => h('button', {
        type: 'button', role: 'listitem', 'aria-current': String(current === c.name),
        disabled: !c.allowed,
        title: c.allowed ? '' : 'You don\'t have the Discord permission for this one',
        onclick: () => { current = c.name; drawList(); open(c); }
      }, `/${c.name}`, h('span.cd', c.allowed ? c.description : `${c.description} (no permission)`))));
  };
  const open = (c) => clear(formHost, h('h2', `/${c.name}`), commandForm(c));
  search.addEventListener('input', drawList);
  drawList();

  add(root, 
    h('div.page-head', h('div', h('h1', 'All commands'),
      h('p', 'Every Forge slash command, as a form. It runs the real command with your permissions — the result shows here, and anything public appears in Discord.'))),
    h('div.split.cmds',
      h('div.card', search, h('div', { style: { height: '10px' } }), list),
      formHost)
  );
}
