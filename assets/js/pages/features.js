import { bot, state } from '../api.js';
import { h, add, switchInput, toast } from '../ui.js';

export async function render(root) {
  const settings = await bot('config.get');
  const off = settings.features || {};
  const { categories, list } = state.meta.features;

  add(root, h('div.page-head', h('div', h('h1', 'Features'),
    h('p', 'Turn automatic features on or off for this server. Changes apply right away.'))));

  for (const cat of categories) {
    const items = list.filter(f => f.category === cat.key);
    add(root, h('div.card',
      h('h2', cat.name),
      items.map(f => h('div.setting',
        h('div', h('div.name', f.name), h('div.desc', f.description), f.logChannel && !settings[f.logChannel] ? h('div.desc', 'No log channel set yet.') : null),
        h('div', { style: { justifySelf: 'end' } }, switchInput(f.defaultOff ? off[f.key] === true : off[f.key] !== false, async (on) => {
          try {
            const now = await bot('features.set', { key: f.key, enabled: on });
            Object.keys(off).forEach(k => delete off[k]); Object.assign(off, now || {});
            toast(`${f.name} ${on ? 'on' : 'off'}`);
          } catch (err) {
            toast(err.message, 'error');
          }
        }, null))
      ))
    ));
  }
}
