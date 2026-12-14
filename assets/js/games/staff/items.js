// Items (Senior+): build your own items by picking what they DO (effects), and change or hide built-in ones.
import { h, clear, field, textInput, selectInput, roleSelect, switchInput, toast, confirmDialog } from '../../ui.js';
import { gamesBot } from '../../api.js';
import { money, act } from '../kit.js';

const emoji = (e) => (String(e || '').startsWith('<') ? '🎁' : e);
const WHEN = { use: 'When used', passive: 'Works by itself' };

export async function render(out) {
  let data = await gamesBot('shop.manage', {});
  const lists = h('div');
  const editor = h('div');

  const allItems = () => [...data.builtIn, ...data.custom];

  const drawLists = () => clear(lists,
    h('section.card',
      h('div.card-head', h('h2', 'Your items'), h('button.btn.primary', { type: 'button', onclick: () => edit(null) }, 'New item')),
      data.custom.length ? h('div.g-items', data.custom.map(it => itemCard(it, () => edit(it))))
        : h('p.muted', 'No items of your own yet. Press "New item" to make one: a role to buy, a loot box, a boost, a protection, anything.')),
    h('section.card',
      h('h2', 'Built-in items'),
      h('p.muted.small', 'Change their price, what they do, or hide them. Items people find (fish, ore and so on) can only have their sell price changed.'),
      h('div.g-items', data.builtIn.map(it => itemCard(it, () => editBuiltIn(it))))));

  const itemCard = (it, onEdit) => h(`div.g-item${it.enabled ? '' : '.off'}`,
    h('div.g-item-emoji', emoji(it.emoji)),
    h('div.g-item-body', h('strong', it.name, it.enabled ? null : h('span.badge', ' Hidden'), it.overridden ? h('span.badge.accent', ' Changed') : null),
      h('div.small.muted', it.does || it.description || (it.kind === 'collectible' ? 'Found by players' : 'No effects')),
      h('div.small', it.price ? money(it.price) : h('span.muted', 'Not sold'), it.sell ? h('span.muted', ` · sells for ${it.sell.toLocaleString()}`) : null)),
    h('div.g-item-buy', h('button.btn.sm', { type: 'button', onclick: onEdit }, 'Edit')));

  // ---------- effects editor ----------
  function effectsEditor(list, onchange) {
    const box = h('div.g-effects');
    const draw = () => {
      clear(box,
        list.map((e, i) => {
          const def = data.effects[e.type];
          const params = Object.entries(def?.params || {}).map(([k, p]) => {
            const v = e[k] ?? p.def;
            const setp = (x) => { e[k] = x; onchange(list); };
            if (p.type === 'int') return field(p.label, h('input', { type: 'number', min: p.min, max: p.max, value: v, oninput: ev => setp(Number(ev.target.value)) }));
            if (p.type === 'bool') return h('div.field', switchInput(v, setp, p.label));
            if (p.type === 'enum') return field(p.label, selectInput(p.values.map(x => ({ value: x, label: x === 'all' ? 'Every cooldown' : x[0].toUpperCase() + x.slice(1) })), v, { onchange: ev => setp(ev.target.value) }));
            if (p.type === 'text') return field(p.label, textInput(v, { maxlength: p.max, emoji: false, oninput: ev => setp(ev.target.value) }));
            if (p.type === 'role') return field(p.label, roleSelect(v, { assignableOnly: true, empty: 'Pick a role', onchange: x => setp(x || '') }));
            if (p.type === 'items') {
              const chosen = new Set(v || []);
              return h('div.field.full', h('span.lbl', p.label), h('div.g-pickitems', allItems().filter(x => x.id !== e._self).map(x => h('label.g-pick', h('input', { type: 'checkbox', checked: chosen.has(x.id), onchange: ev => { if (ev.target.checked) chosen.add(x.id); else chosen.delete(x.id); setp([...chosen]); } }), `${emoji(x.emoji)} ${x.name}`))));
            }
            return null;
          });
          return h('div.g-effect',
            h('div.row.between', h('div.row', selectInput(Object.entries(data.effects).map(([k, x]) => ({ value: k, label: `${x.label} (${WHEN[x.when]})` })), e.type, { onchange: ev => { list[i] = { type: ev.target.value }; onchange(list); draw(); } })),
              h('button.btn.ghost.sm', { type: 'button', onclick: () => { list.splice(i, 1); onchange(list); draw(); } }, 'Remove')),
            params.length ? h('div.form-grid', params) : null);
        }),
        list.length < 6 ? h('button.btn.sm', { type: 'button', onclick: () => { list.push({ type: 'coins' }); onchange(list); draw(); } }, '+ Add an effect') : null);
    };
    draw();
    return box;
  }

  // ---------- your own item ----------
  function edit(it) {
    const f = it ? JSON.parse(JSON.stringify(it)) : { name: '', emoji: '', description: '', price: 5000, sell: 0, stock: null, maxPerUser: null, buyLevel: 0, buyRoleId: null, consumable: true, useOnBuy: false, enabled: true, effects: [{ type: 'coins', min: 500, max: 2000 }] };
    for (const e of f.effects) e._self = f.id;
    const save = h('button.btn.primary', { type: 'button' }, it ? 'Save item' : 'Add item');
    save.addEventListener('click', async () => {
      const r = await act('shop.manage', { item: { ...f, effects: f.effects.map(({ _self, ...e }) => e) } }, save);
      if (!r) return;
      data = r;
      toast(r.warning || 'Saved', r.warning ? 'error' : 'ok');
      drawLists();
      clear(editor);
    });
    const del = it ? h('button.btn.danger', { type: 'button' }, 'Delete') : null;
    del?.addEventListener('click', async () => {
      if (!await confirmDialog(`Delete ${it.name}?`, 'It leaves the shop. People who already have it keep it, but it stops doing anything.', 'Delete')) return;
      const r = await act('shop.manage', { remove: it.id }, del);
      if (r) { data = r; drawLists(); clear(editor); }
    });
    clear(editor, h('section.card.g-editor',
      h('div.card-head', h('h2', it ? `Edit ${it.name}` : 'New item'), h('button.btn.ghost.sm', { type: 'button', onclick: () => clear(editor) }, 'Close')),
      h('div.form-grid',
        field('Name', textInput(f.name, { maxlength: 40, emoji: false, oninput: e => { f.name = e.target.value; } })),
        field('Emoji', textInput(f.emoji, { maxlength: 60, emoji: 'replace', oninput: e => { f.emoji = e.target.value; } })),
        field('Description', textInput(f.description, { maxlength: 200, oninput: e => { f.description = e.target.value; } }), 'Optional. Players also see a plain list of what it does.', 'full'),
        field('Price', h('input', { type: 'number', min: 0, value: f.price, oninput: e => { f.price = Number(e.target.value); } }), '0 = not sold in the shop (you can still give it away in giveaways).'),
        field('Sells back for', h('input', { type: 'number', min: 0, value: f.sell || 0, oninput: e => { f.sell = Number(e.target.value); } }), '0 = can\'t be sold.'),
        field('Stock', h('input', { type: 'number', min: 0, value: f.stock ?? '', placeholder: 'Unlimited', oninput: e => { f.stock = e.target.value === '' ? null : Number(e.target.value); } })),
        field('Most one person can own', h('input', { type: 'number', min: 1, value: f.maxPerUser ?? '', placeholder: 'No limit', oninput: e => { f.maxPerUser = e.target.value === '' ? null : Number(e.target.value); } })),
        field('Level needed to buy', h('input', { type: 'number', min: 0, value: f.buyLevel || 0, oninput: e => { f.buyLevel = Number(e.target.value); } })),
        field('Role needed to buy', roleSelect(f.buyRoleId || '', { empty: 'Anyone', onchange: v => { f.buyRoleId = v || null; } }))),
      h('div.g-switches',
        switchInput(f.enabled !== false, v => { f.enabled = v; }, 'Show it in the shop'),
        switchInput(f.consumable !== false, v => { f.consumable = v; }, 'Used up when it does its thing'),
        switchInput(Boolean(f.useOnBuy), v => { f.useOnBuy = v; }, 'Use it right away when bought (good for roles)')),
      h('h3', 'What it does'),
      h('p.muted.small', '"When used" effects happen when the player uses it (/use, or the Use button). "Works by itself" effects protect the player while they own it.'),
      effectsEditor(f.effects, (l) => { f.effects = l; }),
      h('div.row', { style: { marginTop: '14px' } }, save, del)));
    editor.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- built-in item ----------
  function editBuiltIn(it) {
    const f = JSON.parse(JSON.stringify(it));
    const fixed = it.kind === 'collectible' || it.kind === 'tool';
    const save = h('button.btn.primary', { type: 'button' }, 'Save');
    save.addEventListener('click', async () => {
      const changes = fixed ? { price: f.price, sell: f.sell, enabled: f.enabled, name: f.name, emoji: f.emoji, description: f.description } : { price: f.price, sell: f.sell, enabled: f.enabled, name: f.name, emoji: f.emoji, description: f.description, consumable: f.consumable, effects: f.effects };
      const r = await act('shop.manage', { builtIn: it.id, changes }, save);
      if (r) { data = r; toast('Saved'); drawLists(); clear(editor); }
    });
    const reset = h('button.btn.ghost', { type: 'button' }, 'Reset to default');
    reset.addEventListener('click', async () => { const r = await act('shop.manage', { builtIn: it.id, changes: { reset: true } }, reset); if (r) { data = r; toast('Back to default'); drawLists(); clear(editor); } });
    clear(editor, h('section.card.g-editor',
      h('div.card-head', h('h2', `Edit ${it.name}`), h('button.btn.ghost.sm', { type: 'button', onclick: () => clear(editor) }, 'Close')),
      h('div.form-grid',
        field('Name', textInput(f.name, { maxlength: 40, emoji: false, oninput: e => { f.name = e.target.value; } })),
        field('Emoji', textInput(f.emoji, { maxlength: 60, emoji: 'replace', oninput: e => { f.emoji = e.target.value; } })),
        field('Description', textInput(f.description, { maxlength: 200, oninput: e => { f.description = e.target.value; } }), null, 'full'),
        it.kind === 'collectible' ? null : field('Price', h('input', { type: 'number', min: 0, value: f.price, oninput: e => { f.price = Number(e.target.value); } }), '0 = not sold.'),
        field('Sells back for', h('input', { type: 'number', min: 0, value: f.sell ?? 0, oninput: e => { f.sell = Number(e.target.value); } }))),
      h('div.g-switches',
        it.kind === 'collectible' ? null : switchInput(f.enabled !== false, v => { f.enabled = v; }, 'Show it in the shop'),
        fixed ? null : switchInput(f.consumable !== false, v => { f.consumable = v; }, 'Used up when it does its thing')),
      fixed ? null : [h('h3', 'What it does'), effectsEditor(f.effects, (l) => { f.effects = l; })],
      h('div.row', { style: { marginTop: '14px' } }, save, it.overridden ? reset : null)));
    editor.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  drawLists();
  clear(out, h('div.g-pagehead', h('div', h('h1', 'Items'), h('p.muted', 'Make your own items and decide exactly what they do. Everything shows in the shop in Discord and on the Forge Games Dashboard.'))), editor, lists);
}
