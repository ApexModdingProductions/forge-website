// Small UI toolkit: element builder, pickers, toasts, dialogs and Discord previews.
import { state } from './api.js';
import { markEmoji } from './emoji.js';

/** h('div.card#id', { attrs/props/on* }, ...children) */
export function h(tag, props = {}, ...children) {
  if (props === null || typeof props !== 'object' || props instanceof Node || Array.isArray(props)) {
    children.unshift(props);
    props = {};
  }
  const [name, ...rest] = tag.split(/(?=[.#])/);
  const el = document.createElement(name || 'div');
  for (const r of rest) {
    if (r.length < 2) continue; // "span.badge." with an empty class: skip it instead of throwing
    if (r[0] === '.') el.classList.add(r.slice(1));
    else el.id = r.slice(1);
  }
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className += ` ${v}`;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  if (el.tagName === 'TABLE') labelCells(el);
  return el;
}
/** Tells every cell the title of its column: phones show a table as cards, without the row of titles. */
function labelCells(table) {
  const titles = [...(table.tHead?.rows[0]?.cells || [])].map((c) => c.textContent.trim());
  for (const body of table.tBodies) for (const row of body.rows) {
    if (row.cells.length === titles.length) [...row.cells].forEach((c, i) => { if (i && titles[i]) c.dataset.label = titles[i]; });
  }
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** Safe append: skips null/false and flattens arrays (native append would print them). */
export function add(el, ...children) {
  append(el, children);
  return el;
}

export function clear(el, ...children) {
  el.replaceChildren();
  append(el, children);
  return el;
}

/** A Forge logo: 'development' (the main site), 'bots' or 'sync'. Under 64 pixels it is the version without fine detail. */
export const logo = (kind, size, cls = '') => h(`img${cls}`, { src: `/assets/forge-${kind}${size < 64 ? '-small' : ''}.svg`, alt: '', width: size, height: size });

// ---------- icons (inline SVG, stroke-based) ----------
const ICONS = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  toggle: 'M8 7h8a5 5 0 0 1 0 10H8A5 5 0 0 1 8 7zM16 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  ticket: 'M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4zM13 6v12',
  form: 'M9 4h6l1 2h3v15H5V6h3zM9 11h6M9 15h4',
  wave: 'M7 11V6a1.5 1.5 0 0 1 3 0v5M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9a1.5 1.5 0 0 1 3 0v4a8 8 0 0 1-8 8 6 6 0 0 1-5-3l-2.5-4.5a1.5 1.5 0 0 1 2.6-1.5L7 14',
  gavel: 'M14 4l6 6M11 7l6 6M8 10l5-5 6 6-5 5zM10 12l-7 7',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.3.3.5.7.5 1.1v1h6v-1c0-.4.2-.8.5-1.1A6 6 0 0 0 12 3z',
  message: 'M4 5h16v11H8l-4 4z',
  panel: 'M4 4h16v16H4zM4 9h16M9 9v11',
  terminal: 'M4 5h16v14H4zM7 9l3 3-3 3M12 15h5',
  bot: 'M9 3h6M12 3v3M5 8h14v11H5zM9 13h.01M15 13h.01M9 16h6',
  crown: 'M3 8l4 4 5-7 5 7 4-4-2 11H5zM5 19h14',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5',
  back: 'M15 6l-6 6 6 6',
  menu: 'M4 7h16M4 12h16M4 17h16',
  plus: 'M12 5v14M5 12h14',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  shovel: 'M20 4l-9 9M17 3l4 4M9 11l4 4-3 4c-2 2-5 2-7 1-1-2-1-5 1-7z',
  pickaxe: 'M5 5c6-2 12 1 14 6M19 5c2 6-1 12-6 14M15 9L4 20',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  roles: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20a6 6 0 0 1 12 0M16 11a3 3 0 1 0 0-6M22 20a6 6 0 0 0-4-5.6',
  logs: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7M9 8h2',
  folder: 'M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
  file: 'M6 3h9l4 4v14H6zM14 3v5h5',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  upload: 'M12 16V5M7 9l5-5 5 5M5 20h14',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  key: 'M14 10a4 4 0 1 0-3.9 4L21 15M17 15v3M20 15v2',
  drive: 'M3 14l3-8h12l3 8zM3 14v4h18v-4M7 16h.01',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  clock: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  restore: 'M4 12a8 8 0 1 0 3-6.2M4 4v4h4',
  game: 'M7 8h10a4 4 0 0 1 4 4v3a3 3 0 0 1-5.4 1.8L14.5 15h-5l-1.1 1.8A3 3 0 0 1 3 15v-3a4 4 0 0 1 4-4zM8 11v3M6.5 12.5h3M15 12h.01M17 13.5h.01',
  coins: 'M12 9c4.4 0 8-1.3 8-3s-3.6-3-8-3-8 1.3-8 3 3.6 3 8 3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  gift: 'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7S10.5 3 8 3a2 2 0 0 0 0 4M12 7s1.5-4 4-4a2 2 0 0 1 0 4',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 13v4M8 21h8M10 17h4v4h-4z',
  cart: 'M3 4h2l2.4 11h10.2L20 8H6.2M9 20h.01M17 20h.01',
  bolt: 'M13 3L4 14h7l-1 7 9-11h-7z',
  film: 'M4 4h16v16H4zM8 4v16M16 4v16M4 8h4M4 12h16M4 16h4M16 8h4M16 16h4',
  cards: 'M9 4h10v14H9zM5 7l4-1M5 7l2 13 4-1M13 9l2 3-2 3-2-3z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  x: 'M6 6l12 12M18 6L6 18',
  sync: 'M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3M18 3v4h-4M6 21v-4h4',
  chevron: 'M9 6l6 6-6 6',
  caret: 'M6 9l6 6 6-6',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  warn: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  voice: 'M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11',
  medal: 'M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM9 9.8L6 3h4l2 4 2-4h4l-3 6.8',
  dice: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
  wallet: 'M4 7a2 2 0 0 1 2-2h12v3M4 7v11a1 1 0 0 0 1 1h15V8H5a1 1 0 0 1-1-1zM16 13.5h.01',
  work: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  fish: 'M3 12c3-5 9-6 13-2l5-3v10l-5-3c-4 4-10 3-13-2zM7.5 11h.01',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  mask: 'M4 6c5 2 11 2 16 0 0 8-2 13-8 14C6 19 4 14 4 6zM8 11h2M14 11h2M9.5 15.5h5',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6 6 0 0 1 3.5 6'
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', ICONS[name] || ICONS.panel);
  svg.append(p);
  return svg;
}

/** The round × on a chip or picture. The label says what it removes. */
export function removeButton(label, onclick, cls = '') {
  return h(`button${cls}`, { type: 'button', 'aria-label': label, title: label, onclick }, icon('x'));
}

// ---------- feedback ----------
/** Messages sit above everything, open dialogs included. */
function raiseToasts(box) {
  if (!box.showPopover) return;
  box.popover = 'manual';
  try { box.hidePopover(); } catch {}
  try { box.showPopover(); } catch {}
}
export function toast(text, kind = 'ok') {
  const el = h(`div.toast${kind === 'error' ? '.error' : ''}`, { role: kind === 'error' ? 'alert' : 'status' }, icon(kind === 'error' ? 'warn' : 'check'), h('span', text));
  const box = document.getElementById('toasts');
  box.append(el);
  raiseToasts(box);
  setTimeout(() => el.remove(), kind === 'error' ? 7000 : 3500);
}

export function loading(text = 'Loading…') {
  return h('div.loading', h('div.spinner'), text);
}

export function errorBox(err) {
  return h('div.notice.danger', h('strong', 'Something went wrong. '), err?.message || String(err));
}

/** Run an async action on a button: disables it, toasts errors. */
export async function busy(button, fn, okText = null) {
  const old = button ? [...button.childNodes] : []; // icon and words, put back afterwards
  if (button) { button.disabled = true; button.textContent = 'Working…'; }
  try {
    const out = await fn();
    if (okText) toast(okText);
    return out;
  } catch (err) {
    toast(err.message || String(err), 'error');
    return undefined;
  } finally {
    if (button) { button.disabled = false; button.replaceChildren(...old); }
  }
}

export function confirmDialog(title, text, okLabel = 'Confirm', danger = true) {
  return new Promise(resolve => {
    const finish = (answer) => {
      if (dlg.open) dlg.close();
      dlg.remove();
      resolve(answer);
    };
    const dlg = h('dialog',
      h('h2', title),
      h('p.muted', text),
      h('div.row.end',
        h('button.btn', { type: 'button', onclick: () => finish(false) }, 'Cancel'),
        h(`button.btn.${danger ? 'danger' : 'primary'}`, { type: 'button', onclick: () => finish(true) }, okLabel)
      )
    );
    dlg.addEventListener('close', () => finish(false)); // Esc key
    document.body.append(dlg);
    dlg.showModal();
  });
}

// ---------- form pieces ----------
export function field(label, input, hint = null, cls = '') {
  return h(`label.field${cls ? '.' + cls : ''}`, h('span.lbl', label), input, hint ? h('span.hint', hint) : null);
}

// Text boxes get the emoji button unless props.emoji is false.
// props.emoji: 'insert' (default) | 'replace' | 'unicode' | false
export function textInput(value = '', props = {}) {
  const { emoji = 'insert', ...rest } = props;
  return markEmoji(h('input', { type: 'text', value: value ?? '', ...rest }), emoji);
}
export function textArea(value = '', props = {}) {
  const { emoji = 'insert', ...rest } = props;
  return markEmoji(h('textarea', { ...rest, value: value ?? '' }), emoji);
}

export function switchInput(checked, onchange, label = null) {
  const input = h('input', { type: 'checkbox', checked: Boolean(checked), onchange: e => onchange?.(e.target.checked) });
  return h('label.switch', input, h('span.track'), label ? h('span', label) : null);
}

export function selectInput(options, value, props = {}) {
  const sel = h('select', props);
  for (const o of options) {
    if (o.group) {
      const g = h('optgroup', { label: o.group });
      for (const c of o.options) g.append(h('option', { value: c.value, selected: String(c.value) === String(value ?? '') }, c.label));
      sel.append(g);
    } else {
      sel.append(h('option', { value: o.value, selected: String(o.value) === String(value ?? '') }, o.label));
    }
  }
  return sel;
}

const TYPE = { text: 0, voice: 2, category: 4, news: 5, stage: 13, forum: 15 };
export const CHANNEL_KINDS = {
  text: [TYPE.text, TYPE.news],
  posts: [TYPE.text, TYPE.news, TYPE.forum, 16], // + forum (post) and media channels
  voice: [TYPE.voice, TYPE.stage],
  category: [TYPE.category],
  any: [TYPE.text, TYPE.news, TYPE.voice, TYPE.stage],
  all: [TYPE.text, TYPE.news, TYPE.voice, TYPE.stage, TYPE.category, TYPE.forum]
};

/** "#general", "Lounge (voice)", "Help (forum)": how a channel is written in lists and chips. */
function channelLabel(c) {
  if (c.type === TYPE.voice || c.type === TYPE.stage) return `${c.name} (voice)`;
  if (c.type === TYPE.category) return c.name;
  if (c.type === TYPE.forum || c.type === 16) return `${c.name} (forum)`;
  return `#${c.name}`;
}

/** <select> of channels grouped by category. kinds = array of Discord channel types. */
export function channelSelect(value, kinds = CHANNEL_KINDS.text, { empty = 'Not set', onchange } = {}) {
  const channels = state.meta?.channels || [];
  const cats = channels.filter(c => c.type === TYPE.category);
  const opts = [{ value: '', label: empty }];
  if (kinds.includes(TYPE.category) && kinds.length === 1) {
    for (const c of cats) opts.push({ value: c.id, label: c.name });
  } else {
    const pick = channels.filter(c => kinds.includes(c.type) && c.type !== TYPE.category);
    const loose = pick.filter(c => !c.parentId);
    for (const c of loose) opts.push({ value: c.id, label: channelLabel(c) });
    for (const cat of cats) {
      const inCat = pick.filter(c => c.parentId === cat.id);
      if (inCat.length) opts.push({ group: cat.name, options: inCat.map(c => ({ value: c.id, label: channelLabel(c) })) });
    }
    if (kinds.includes(TYPE.category)) {
      opts.push({ group: 'Categories', options: cats.map(c => ({ value: c.id, label: c.name })) });
    }
  }
  if (value && !channels.some(c => c.id === value)) opts.push({ value, label: `Deleted channel (${value})` });
  return selectInput(opts, value || '', { onchange: e => onchange?.(e.target.value || null) });
}

export function roleById(id) {
  return state.meta?.roles.find(r => r.id === id) || null;
}

export function roleSelect(value, { empty = 'Not set', onchange, assignableOnly = false } = {}) {
  const roles = (state.meta?.roles || []).filter(r => !assignableOnly || r.assignable);
  const opts = [{ value: '', label: empty }, ...roles.map(r => ({ value: r.id, label: `@${r.name}${r.managed ? ' (bot role)' : ''}` }))];
  if (value && !roleById(value)) opts.push({ value, label: `Deleted role (${value})` });
  return selectInput(opts, value || '', { onchange: e => onchange?.(e.target.value || null) });
}

function roleColor(r) {
  return r && r.color && r.color !== '#000000' ? r.color : 'var(--text-3)';
}

/** Roles as plain chips, to look at only. */
export function roleChips(ids = []) {
  return h('div.chips', ids.length ? ids.map(id => {
    const r = roleById(id);
    return h('span.chip', h('span.dot', { style: { background: roleColor(r) } }), r ? `@${r.name}` : 'Deleted role');
  }) : h('span.muted.small', 'None'));
}

/** Multi-role picker: chips + add select. Returns an element with .getValue(). */
export function multiRole(values = [], { onchange, assignableOnly = false, placeholder = 'Add a role…' } = {}) {
  let list = [...new Set((values || []).map(String))];
  const chips = h('div.chips');
  const wrap = h('div.multi', chips);
  const draw = () => {
    clear(chips, list.length ? list.map(id => {
      const r = roleById(id);
      return h('span.chip', h('span.dot', { style: { background: roleColor(r) } }), r ? `@${r.name}` : `Deleted role`,
        removeButton(`Remove ${r ? r.name : id}`, () => { list = list.filter(x => x !== id); draw(); onchange?.(list); }));
    }) : h('span.muted.small', 'None'));
    const sel = roleSelect('', { empty: placeholder, assignableOnly, onchange: v => { if (v && !list.includes(v)) { list.push(v); draw(); onchange?.(list); } } });
    wrap.replaceChildren(chips, sel);
  };
  draw();
  wrap.getValue = () => [...list];
  return wrap;
}

/** Multi-channel picker: chips + add select. kinds = Discord channel types. Returns element with .getValue(). */
export function multiChannel(values = [], kinds = CHANNEL_KINDS.text, { onchange, placeholder = 'Add a channel…' } = {}) {
  let list = [...new Set((values || []).map(String))];
  const chips = h('div.chips');
  const wrap = h('div.multi', chips);
  const draw = () => {
    clear(chips, list.length ? list.map(id => {
      const c = state.meta?.channels.find(x => x.id === id);
      return h('span.chip', c ? channelLabel(c) : 'Deleted channel',
        removeButton(`Remove ${c ? c.name : id}`, () => { list = list.filter(x => x !== id); draw(); onchange?.(list); }));
    }) : h('span.muted.small', 'None'));
    const sel = channelSelect('', kinds, { empty: placeholder, onchange: v => { if (v && !list.includes(v)) { list.push(v); draw(); onchange?.(list); } } });
    wrap.replaceChildren(chips, sel);
  };
  draw();
  wrap.getValue = () => [...list];
  return wrap;
}

/** Multi-text picker (e.g. link whitelist). */
export function multiText(values = [], { onchange, placeholder = 'Add…', split = null, upper = false } = {}) {
  let list = [...(values || [])];
  const chips = h('div.chips');
  const input = h('input', { type: 'text', placeholder });
  const add = () => {
    const parts = (split ? input.value.split(split) : [input.value]).map(v => (upper ? v.trim().toUpperCase() : v.trim())).filter(Boolean);
    const fresh = [...new Set(parts)].filter(v => !list.includes(v));
    if (fresh.length) { list.push(...fresh); onchange?.(list); }
    input.value = '';
    draw();
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  const draw = () => clear(chips, list.length ? list.map(v => h('span.chip', v,
    removeButton(`Remove ${v}`, () => { list = list.filter(x => x !== v); draw(); onchange?.(list); }))) : h('span.muted.small', 'None'));
  draw();
  const wrap = h('div.multi', chips, h('div.row', h('div', { style: { flex: '1' } }, input), h('button.btn', { type: 'button', onclick: add }, 'Add')));
  wrap.getValue = () => [...list];
  return wrap;
}

/** Up to two letters for someone or something without a picture. */
const initials = (name) => (String(name || '?').trim().split(/\s+/).map(w => [...w][0]).join('').slice(0, 2) || '?').toUpperCase();
const letters = (cls, name, size) => h(`span${cls}.noicon`, { 'aria-hidden': 'true', style: { width: `${size}px`, height: `${size}px`, fontSize: `${Math.max(10, Math.round(size * 0.36))}px` } }, initials(name));
/** A picture with one shape and crop; letters when there is none or it does not load. */
function picture(cls, src, name, size) {
  if (!src) return letters(cls, name, size);
  const img = h(`img${cls}`, { src, alt: '', width: size, height: size, loading: 'lazy', style: { width: `${size}px`, height: `${size}px` } });
  img.addEventListener('error', () => img.replaceWith(letters(cls, name, size)), { once: true });
  return img;
}
/** A server's icon: rounded square. */
export const guildIcon = (g, size = 48) => picture('.gicon', g.icon, g.name, size);
/** A person or bot: round. */
export const avatar = (src, name, size = 32) => picture('.avatar', src, name, size);

// ---------- dates, the way people say them ----------
const DAY = 86400000;
const toMs = (v) => (typeof v === 'number' ? v : new Date(v).getTime());
const clockText = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const dayText = (d) => d.toLocaleDateString([], d.getFullYear() === new Date().getFullYear() ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
/** Whole days from today: 0 today, -1 yesterday, 1 tomorrow. */
function dayDiff(d) {
  const a = new Date(d); a.setHours(0, 0, 0, 0);
  const b = new Date(); b.setHours(0, 0, 0, 0);
  return Math.round((a - b) / DAY);
}
/** "just now", "5 min ago", "today at 3:15 PM", "yesterday at 3:15 PM", "Dec 3". With { day: true } only the day.
 *  { future: true } for a time still to come; otherwise a time slightly ahead means this clock runs behind the server's. */
export function whenText(value, { day = false, future = false } = {}) {
  const t = toMs(value);
  if (!t) return '';
  const d = new Date(t); const diff = dayDiff(d);
  const near = { '-1': 'yesterday', 0: 'today', 1: 'tomorrow' }[diff];
  if (day) return near || dayText(d);
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60 && (s >= 0 || (!future && s > -60))) return 'just now';
  if (s >= 0 && s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 0 && s > -3600) return `in ${Math.max(1, Math.round(-s / 60))} min`;
  if (near) return `${near} at ${clockText(d)}`;
  return s < 0 ? `${dayText(d)} at ${clockText(d)}` : dayText(d);
}
/** The exact date and time, for the small box on hover. */
export const exactTime = (value) => { const t = toMs(value); return t ? new Date(t).toLocaleString([], { dateStyle: 'full', timeStyle: 'short' }) : ''; };
/** A date on the page: said like a person would, with the exact time on hover. `none` is shown when there is no date. */
export function when(value, { day = false, none = '', future = false } = {}) {
  const t = value ? toMs(value) : 0;
  if (!t) return none;
  return h('time', { datetime: new Date(t).toISOString(), title: exactTime(t) }, whenText(t, { day, future }));
}
/** The same as text only, for sentences. */
export const timeAgo = (value) => whenText(value);

// ---------- Discord markdown + previews ----------
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Small, safe Discord-markdown renderer (escapes first, then formats). */
export function md(text) {
  let s = esc(text || '');
  const codes = [];
  s = s.replace(/```(?:\w+\n)?([\s\S]*?)```/g, (_, c) => { codes.push(`<pre>${c}</pre>`); return `\u0000${codes.length - 1}\u0000`; });
  s = s.replace(/`([^`\n]+)`/g, (_, c) => { codes.push(`<code>${c}</code>`); return `\u0000${codes.length - 1}\u0000`; });
  s = s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(.+?)__/g, '<u>$1</u>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/(^|\s)_(.+?)_(?=\s|$)/g, '$1<em>$2</em>')
    .replace(/~~(.+?)~~/g, '<s>$1</s>')
    .replace(/^&gt; (.*)$/gm, '<span class="muted">│ $1</span>')
    .replace(/^#{1,3} (.*)$/gm, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/&lt;@!?(\d+)&gt;/g, '<span class="mention">@user</span>')
    .replace(/&lt;#(\d+)&gt;/g, (_, id) => `<span class="mention">#${esc(state.meta?.channels.find(c => c.id === id)?.name || 'channel')}</span>`)
    .replace(/&lt;@&amp;(\d+)&gt;/g, (_, id) => `<span class="mention">@${esc(roleById(id)?.name || 'role')}</span>`)
    .replace(/&lt;t:(\d+)(?::[tTdDfFR])?&gt;/g, (_, t) => esc(whenText(Number(t) * 1000)))
    .replace(/&lt;(a?):(\w+):(\d+)&gt;/g, (_, a, name, id) => `<img class="d-emoji" src="https://cdn.discordapp.com/emojis/${id}.${a ? 'gif' : 'png'}?size=48" alt=":${name}:" title=":${name}:">`)
    .replace(/\{member\}/g, '<span class="mention">@NewMember</span>')
    .replace(/\{user\}/g, '<span class="mention">@Member</span>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[Number(i)]);
  return s;
}

function mdEl(tag, text) {
  const el = h(tag);
  el.innerHTML = md(text); // md() escapes all input before adding its own tags
  return el;
}

function colorHex(c) {
  if (typeof c === 'number') return `#${c.toString(16).padStart(6, '0')}`;
  if (typeof c === 'string' && /^#?[0-9a-f]{6}$/i.test(c)) return `#${c.replace('#', '')}`;
  return null;
}

/** Discord-style embed preview. Accepts API JSON embeds or the builder's own shape. */
export function embedPreview(e) {
  if (!e) return null;
  const color = colorHex(e.color) || 'var(--accent)';
  const thumb = e.thumbnail?.url || (typeof e.thumbnail === 'string' ? e.thumbnail : null);
  const image = e.image?.url || (typeof e.image === 'string' ? e.image : null);
  const footer = e.footer?.text || (typeof e.footer === 'string' ? e.footer : null);
  const author = e.author?.name || (typeof e.author === 'string' ? e.author : null);
  const el = h(`div.embed${thumb ? '.has-thumb' : ''}`, { style: { borderLeftColor: color } },
    thumb ? h('img.e-thumb', { src: thumb, alt: '' }) : null,
    author ? h('div.e-author', author) : null,
    e.title ? mdEl('div.e-title', e.title) : null,
    e.description ? mdEl('div.e-desc', e.description) : null,
    (e.fields || []).length ? h('div.e-fields', e.fields.filter(f => f && (f.name || f.value)).map(f =>
      h(`div.e-field${f.inline ? '.inline' : ''}`, mdEl('div.fn', f.name || ''), mdEl('div.fv', f.value || '')))) : null,
    image ? h('img.e-image', { src: image, alt: '' }) : null,
    footer || e.timestamp ? h('div.e-footer', [footer, e.timestamp ? whenText(e.timestamp === true ? Date.now() : e.timestamp) : null].filter(Boolean).join(' • ')) : null
  );
  return el;
}

/** A message preview: content + embeds + (optional) fake components. */
export function messagePreview({ content = '', embeds = [], buttons = [], select = null, components = [] } = {}) {
  return h('div.dmsg',
    content ? mdEl('div.content', content) : null,
    embeds.map(embedPreview),
    buttons.length ? h('div.comps', buttons.map(b => h(`span.dbtn.${b.style || 'Primary'}`, emojiNode(b.emoji), b.label))) : null,
    select ? h('div.comps', h('div.dselect', select)) : null,
    components.length ? h('div.comps', components.map(c => h('span.dbtn.Secondary', c))) : null
  );
}

/** A button's emoji for previews: custom server emoji as an image, normal emoji as text. */
export function emojiNode(emoji) {
  if (!emoji) return null;
  const m = String(emoji).match(/^<(a?):(\w+):(\d+)>$/);
  if (m) return h('img.d-emoji', { src: `https://cdn.discordapp.com/emojis/${m[3]}.${m[1] ? 'gif' : 'png'}?size=48`, alt: `:${m[2]}:` });
  return `${emoji} `;
}

export function emptyState(title, text, action = null) {
  return h('div.empty', h('h3', title), h('p', text), action);
}
