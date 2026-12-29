// Feature pages build their action forms from the bot's real commands, so a
// new option in Forge shows up on the website automatically.
import { h, add, clear, loading, errorBox } from './ui.js';
import { commandForm, getCommands } from './cmdform.js';

/**
 * tabs: [{ label, command, filter?(path) => bool, hideChannel?, hideOptions?: [option names set somewhere else] }]
 * Shows a tab strip; each tab is that command's form (only the allowed ones).
 */
export function actionTabs(tabs, { intro = null } = {}) {
  const wrap = h('div');
  const strip = h('div.tabs', { role: 'tablist' });
  const body = h('div');
  add(wrap, intro ? h('p.muted.small', intro) : null, strip, body);
  clear(body, loading());
  getCommands().then((cmds) => {
    const usable = tabs.filter(t => cmds.find(c => c.name === t.command && c.allowed !== false));
    if (!usable.length) { clear(body, h('p.muted', 'Your staff role can\'t use these.')); return; }
    const select = (t) => {
      for (const b of strip.children) b.setAttribute('aria-selected', String(b.dataset.label === t.label));
      const cmd = cmds.find(c => c.name === t.command);
      clear(body, commandForm(cmd, { filter: t.filter || null, hideChannel: t.hideChannel || false, hideOptions: t.hideOptions || [] }));
    };
    for (const t of usable) add(strip, h('button', { type: 'button', role: 'tab', 'data-label': t.label, onclick: () => select(t) }, t.label));
    select(usable[0]);
  }).catch(err => clear(body, errorBox(err)));
  return wrap;
}

/** One command (optionally filtered) as a plain form. */
export function actionForm(command, opts = {}) {
  const box = h('div', loading());
  getCommands().then((cmds) => {
    const cmd = cmds.find(c => c.name === command);
    if (!cmd || cmd.allowed === false) { clear(box, h('p.muted.small', 'Your staff role can\'t use this.')); return; }
    clear(box, commandForm(cmd, opts));
  }).catch(err => clear(box, errorBox(err)));
  return box;
}
