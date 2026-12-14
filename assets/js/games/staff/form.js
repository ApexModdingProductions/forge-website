// One settings form for every Forge Games staff page: pick which sections it shows.
// Built from the bot's own schema, so a new setting in the bot shows up here by itself.
import { h, clear, field, switchInput, selectInput, textInput, channelSelect, multiChannel, multiRole, roleSelect, toast, busy, CHANNEL_KINDS } from '../../ui.js';
import { gamesBot } from '../../api.js';
import { G } from '../kit.js';

export const GAME_NAMES = { blackjack: 'Blackjack', slots: 'Slots', coinflip: 'Coinflip', dice: 'Dice', roulette: 'Roulette' };
const ENUM_LABELS = { admin: 'Admin and up', senior: 'Senior and up', owner: 'Owner only' };

/**
 * opts: { title, intro, sections: [names], tabs: true (one tab per section) | false (all on one page),
 *         note(section) → node, readOnly }
 */
export async function settingsPage(out, opts) {
  const d = await gamesBot('config.get');
  const cfg = d.config;
  const canEdit = G.home.me.access.level >= 3;
  const draft = {};
  const save = h('button.btn.primary', { type: 'button' }, 'Save changes');
  const bar = h('div.g-savebar', { hidden: true }, h('span', 'You have unsaved changes.'), h('div.row', h('button.btn.ghost', { type: 'button', onclick: () => { for (const k of Object.keys(draft)) delete draft[k]; bar.hidden = true; draw(); } }, 'Undo'), save));
  const set = (k, v) => { draft[k] = v; bar.hidden = false; };
  save.addEventListener('click', () => busy(save, async () => {
    const r = await gamesBot('config.set', { patch: draft });
    Object.assign(cfg, r.config);
    for (const k of Object.keys(draft)) delete draft[k];
    bar.hidden = true;
    toast(r.changed.length ? 'Saved' : 'Nothing changed');
    opts.onSaved?.(r.config);
  }));

  const val = (k) => (k in draft ? draft[k] : cfg[k]);
  const input = (s) => {
    const v = val(s.key);
    switch (s.type) {
      case 'bool': return switchInput(v, x => set(s.key, x), s.label);
      case 'int': case 'num': return h('input', { type: 'number', min: s.min, max: s.max, step: s.step || 1, value: v, oninput: e => set(s.key, Number(e.target.value)) });
      case 'text': return textInput(v, { maxlength: s.max, emoji: s.key === 'currencyEmoji' ? 'replace' : false, oninput: e => set(s.key, e.target.value) });
      case 'enum': return selectInput(s.values.map(x => ({ value: x, label: s.labels?.[x] || ENUM_LABELS[x] || x })), v, { onchange: e => { set(s.key, e.target.value); if (s.key === 'bankMode') draw(); } });
      case 'channel': return channelSelect(v, CHANNEL_KINDS.text, { onchange: x => set(s.key, x || '') });
      case 'channels': return multiChannel(v, CHANNEL_KINDS.text, { onchange: x => set(s.key, x) });
      case 'roles': return multiRole(v, { onchange: x => set(s.key, x) });
      case 'games': return h('div.g-switches', Object.entries(GAME_NAMES).map(([k, label]) => switchInput(!v.includes(k), onNow => {
        const now = new Set(val(s.key));
        if (onNow) now.delete(k); else now.add(k);
        set(s.key, [...now]);
      }, label)));
      case 'levelRoles': return levelRoles(v, x => set(s.key, x));
      default: return h('span.muted', String(v));
    }
  };
  // Settings that only matter in some cases are hidden until they apply.
  const hidden = (s) => (s.key === 'bankBaseLimit' && val('bankMode') === 'unlimited') || (s.key === 'bankLimitPerLevel' && val('bankMode') !== 'level')
    || (s.key === 'bankInterestCap' && !val('bankInterestPct'));

  const tabs = h('div.tabs', { role: 'tablist' });
  const body = h('div');
  let current = opts.sections[0];
  const draw = () => {
    const show = opts.tabs ? [current] : opts.sections;
    if (opts.tabs) clear(tabs, opts.sections.map(sec => h('button', { type: 'button', role: 'tab', 'aria-selected': String(sec === current), onclick: () => { current = sec; draw(); } }, sec)));
    clear(body, show.map(sec => {
      const rows = d.schema.filter(s => s.section === sec && !hidden(s));
      const locked = !canEdit || (sec === 'Staff roles' && G.home.me.access.level < 4);
      return h('section.card',
        h('h2', sec),
        opts.note?.(sec),
        locked ? h('div.notice.warn', sec === 'Staff roles' && canEdit ? 'Only Owners can change staff roles.' : 'You can look, but changing settings needs Senior or higher.') : null,
        h('div.form-grid', { inert: locked || undefined }, rows.map(s => s.type === 'bool' ? h('div.field', input(s), s.help ? h('span.hint', s.help) : null) : field(s.label, input(s), s.help))));
    }));
  };
  draw();
  clear(out, h('div.g-pagehead', h('div', h('h1', opts.title), opts.intro ? h('p.muted', opts.intro) : null)), opts.tabs ? tabs : null, body, bar);
}

function levelRoles(list, onchange) {
  const rows = (list || []).map(r => ({ ...r }));
  const box = h('div.g-levelroles');
  const draw = () => {
    clear(box,
      rows.map((r, i) => h('div.row',
        h('span', 'Level'), h('input', { type: 'number', min: 1, max: 1000, value: r.level, style: { width: '80px' }, oninput: e => { r.level = Number(e.target.value); onchange(rows); } }),
        roleSelect(r.roleId, { assignableOnly: true, empty: 'Pick a role', onchange: v => { r.roleId = v || ''; onchange(rows); } }),
        h('button.btn.ghost.sm', { type: 'button', onclick: () => { rows.splice(i, 1); draw(); onchange(rows); } }, 'Remove'))),
      h('button.btn.sm', { type: 'button', onclick: () => { rows.push({ level: (rows.at(-1)?.level || 0) + 5, roleId: '' }); draw(); } }, 'Add a level role'));
  };
  draw();
  return box;
}
