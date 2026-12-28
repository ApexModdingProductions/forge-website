// Emoji picker — a smiley button inside text boxes that opens a Discord-style
// emoji keyboard: this server's custom emojis, recently used, and every
// standard emoji by category, with search and skin tones.
//
// Any <input type="text"> or <textarea> with data-emoji gets the button
// automatically (ui.js textInput/textArea set it). Modes:
//   data-emoji="insert"   insert at the cursor (default)
//   data-emoji="replace"  replace the whole value (single-emoji fields)
//   data-emoji="unicode"  insert, standard emoji only (places Discord shows
//                         custom-emoji codes as plain text, e.g. button labels)
import { state } from './api.js';
import { icon } from './ui.js';

let data = null;          // { categories, emoji: [[cat, char, name, tags, skins?], ...] }
let loading = null;
let pop = null;           // the open picker
const RECENT_KEY = 'forge_recent_emoji';
const SKIN_KEY = 'forge_emoji_skin';
const SKIN_SWATCH = ['#ffc83d', '#f7dece', '#f3d2a2', '#d5ab88', '#af7e57', '#7c533e'];

const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
};

function loadData() {
  if (data) return Promise.resolve(data);
  if (!loading) {
    loading = fetch('/assets/emoji-data.json').then(r => r.json()).then(d => { data = d; return d; })
      .catch(err => { loading = null; throw err; });
  }
  return loading;
}

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'bg') e.style.background = v; // CSSOM, allowed by the page's security policy
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) e.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return e;
}

/** A line icon in the site's style (same 24 grid and stroke as icon() in ui.js). */
function lineIcon(...paths) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round'); svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); svg.append(p);
  }
  return svg;
}

const smileyIcon = () => lineIcon('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M8.5 14.5c.9 1.3 2.2 2 3.5 2s2.6-.7 3.5-2', 'M9 9.5h.01', 'M15 9.5h.01');

// The category buttons on the left of the picker.
const NAV_ICON = {
  recent: () => icon('clock'),
  people: smileyIcon,
  nature: () => lineIcon('M5 19C4 10 10 4 20 4c0 10-6 16-15 15z', 'M5 19l8-8'),
  food: () => lineIcon('M4 10a8 5 0 0 1 16 0z', 'M4 14h16', 'M5 18h14'),
  activities: () => lineIcon('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 3v18', 'M3 12h18'),
  travel: () => lineIcon('M4 16v-4l2-5h12l2 5v4z', 'M4 12h16', 'M7 16v2', 'M17 16v2'),
  objects: () => icon('bulb'),
  symbols: () => lineIcon('M12 20s-8-5-8-11a4 4 0 0 1 8-1.5A4 4 0 0 1 20 9c0 6-8 11-8 11z'),
  flags: () => lineIcon('M6 21V4', 'M6 5h12l-3 4 3 4H6')
};
const navIcon = (id) => {
  const svg = NAV_ICON[id]?.();
  if (svg) { svg.setAttribute('width', '20'); svg.setAttribute('height', '20'); }
  return svg;
};

const customUrl = (e) => `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? 'gif' : 'png'}?size=48`;

// ---------- insert ----------
function insertInto(input, text, mode) {
  if (mode === 'replace') {
    input.value = text;
  } else {
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    const next = input.value.slice(0, start) + text + input.value.slice(end);
    if (input.maxLength > 0 && next.length > input.maxLength) return false;
    input.value = next;
    const pos = start + text.length;
    try { input.setSelectionRange(pos, pos); } catch {}
  }
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

function remember(entry) {
  const list = store.get(RECENT_KEY, []).filter(r => r.t !== entry.t);
  list.unshift(entry);
  store.set(RECENT_KEY, list.slice(0, 27));
}

// ---------- picker ----------
function closePicker() {
  if (!pop) return;
  pop.remove();
  document.removeEventListener('mousedown', onOutside, true);
  document.removeEventListener('keydown', onKey, true);
  pop.anchor?.setAttribute('aria-expanded', 'false');
  pop = null;
}
function onOutside(e) {
  if (pop && !pop.contains(e.target) && e.target !== pop.anchor && !pop.anchor.contains(e.target)) closePicker();
}
function onKey(e) {
  if (e.key === 'Escape' && pop) { e.preventDefault(); const a = pop.anchor; closePicker(); a?.focus(); }
}

async function openPicker(anchor, input) {
  if (pop && pop.anchor === anchor) { closePicker(); return; }
  closePicker();
  const mode = input.dataset.emoji || 'insert';
  const allowCustom = mode !== 'unicode';

  const search = el('input', { type: 'search', class: 'ep-search', placeholder: 'Search emoji', 'aria-label': 'Search emoji' });
  const skinBtn = el('button', { type: 'button', class: 'ep-skin', 'aria-label': 'Skin tone', title: 'Skin tone' });
  const nav = el('div', { class: 'ep-nav', role: 'tablist', 'aria-label': 'Emoji categories' });
  const grid = el('div', { class: 'ep-grid', tabindex: '-1' });
  const footer = el('div', { class: 'ep-foot' }, el('span', { class: 'ep-foot-emoji' }), el('span', { class: 'ep-foot-name' }, 'Pick an emoji'));
  pop = el('div', { class: 'ep', role: 'dialog', 'aria-label': 'Emoji picker' },
    el('div', { class: 'ep-head' }, search, skinBtn),
    el('div', { class: 'ep-body' }, nav, grid),
    footer);
  pop.anchor = anchor;
  anchor.setAttribute('aria-expanded', 'true');
  document.body.append(pop);
  place(pop, anchor);
  document.addEventListener('mousedown', onOutside, true);
  document.addEventListener('keydown', onKey, true);
  search.focus();

  grid.append(el('div', { class: 'ep-loading' }, 'Loading emoji…'));
  try { await loadData(); } catch { grid.replaceChildren(el('div', { class: 'ep-loading' }, 'Could not load emoji.')); return; }
  if (!pop || pop.anchor !== anchor) return;

  let skin = Math.min(Math.max(Number(store.get(SKIN_KEY, 0)) || 0, 0), 5);
  const custom = allowCustom ? (state.meta?.emojis || []) : [];
  const guildName = state.meta?.guild?.name || 'This server';

  const showFooter = (glyph, name) => {
    footer.firstChild.replaceChildren(glyph);
    footer.lastChild.textContent = name;
  };

  const choose = (text, entry) => {
    if (!insertInto(input, text, mode)) { showFooter('', 'That box is full'); return; }
    remember(entry);
    closePicker();
    input.focus();
  };

  const unicodeButton = (item) => {
    const [, char, name, , skins] = item;
    const glyph = skin && skins ? skins[skin - 1] : char;
    const b = el('button', { type: 'button', class: 'ep-e', 'aria-label': name, title: `:${name.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}:` }, glyph);
    b.addEventListener('mouseenter', () => showFooter(glyph, name));
    b.addEventListener('focus', () => showFooter(glyph, name));
    b.addEventListener('click', () => choose(glyph, { t: glyph, n: name }));
    return b;
  };
  const customButton = (e) => {
    const img = el('img', { src: customUrl(e), alt: '', loading: 'lazy', width: 28, height: 28 });
    const b = el('button', { type: 'button', class: 'ep-e', 'aria-label': e.name, title: `:${e.name}:` }, img);
    const preview = () => showFooter(el('img', { src: customUrl(e), alt: '', width: 28, height: 28 }), `:${e.name}:`);
    b.addEventListener('mouseenter', preview);
    b.addEventListener('focus', preview);
    b.addEventListener('click', () => choose(e.text, { t: e.text, n: e.name, id: e.id, a: e.animated }));
    return b;
  };
  const recentButton = (r) => {
    if (r.id) return customButton({ id: r.id, name: r.n, animated: r.a, text: r.t });
    const b = el('button', { type: 'button', class: 'ep-e', 'aria-label': r.n || 'emoji', title: r.n || '' }, r.t);
    b.addEventListener('mouseenter', () => showFooter(r.t, r.n || ''));
    b.addEventListener('click', () => choose(r.t, r));
    return b;
  };

  const sectionEls = [];
  function section(id, title, buttons) {
    if (!buttons.length) return null;
    const s = el('section', { class: 'ep-sec', 'data-sec': id }, el('h4', {}, title), el('div', { class: 'ep-row' }, buttons));
    sectionEls.push(s);
    return s;
  }

  function draw() {
    sectionEls.length = 0;
    const q = search.value.trim().toLowerCase();
    const parts = [];
    if (q) {
      const words = q.split(/\s+/);
      // Best matches first: exact name, then name starts with, then name contains, then tags.
      const score = (it) => {
        const name = it[2].toLowerCase();
        if (name === q) return 0;
        if (name.startsWith(q)) return 1;
        if (name.split(/[\s:-]+/).some(w => w === q)) return 2;
        if (name.includes(q)) return 3;
        return 4;
      };
      const hits = data.emoji
        .filter(it => { const hay = `${it[2]} ${it[3]}`.toLowerCase(); return words.every(w => hay.includes(w)); })
        .map((it, i) => [score(it), i, it]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2])
        .slice(0, 300);
      const chits = custom.filter(e => e.name.toLowerCase().includes(q.replace(/:/g, '')));
      parts.push(section('custom', guildName, chits.map(customButton)));
      parts.push(section('results', 'Results', hits.map(unicodeButton)));
      if (!chits.length && !hits.length) parts.push(el('div', { class: 'ep-loading' }, 'No emoji found'));
    } else {
      const recent = store.get(RECENT_KEY, []).filter(r => allowCustom || !r.id);
      parts.push(section('recent', 'Frequently used', recent.map(recentButton)));
      parts.push(section('custom', guildName, custom.map(customButton)));
      data.categories.forEach((c, i) => parts.push(section(c.id, c.name, data.emoji.filter(it => it[0] === i).map(unicodeButton))));
    }
    grid.replaceChildren(...parts.filter(Boolean));
    grid.scrollTop = 0;
    drawNav(Boolean(q));
  }

  function drawNav(searching) {
    nav.replaceChildren();
    if (searching) return;
    for (const s of sectionEls) {
      const id = s.dataset.sec;
      const label = s.querySelector('h4').textContent;
      let glyph = navIcon(id);
      if (id === 'custom') {
        glyph = state.meta?.guild?.icon ? el('img', { src: state.meta.guild.icon, alt: '', width: 22, height: 22, class: 'gicon' }) : label.slice(0, 1);
      }
      nav.append(el('button', { type: 'button', class: 'ep-cat', role: 'tab', 'aria-label': label, title: label, onclick: () => { grid.scrollTop = s.offsetTop - grid.offsetTop; } }, glyph));
    }
  }

  function drawSkin() {
    skinBtn.replaceChildren(el('span', { class: 'ep-swatch', bg: SKIN_SWATCH[skin] }));
  }
  skinBtn.addEventListener('click', () => {
    const menu = el('div', { class: 'ep-skins', role: 'menu' }, SKIN_SWATCH.map((c, i) => el('button', {
      type: 'button', role: 'menuitemradio', 'aria-checked': String(i === skin), 'aria-label': ['Default', 'Light', 'Medium-light', 'Medium', 'Medium-dark', 'Dark'][i] + ' skin tone',
      onclick: () => { skin = i; store.set(SKIN_KEY, i); menu.remove(); drawSkin(); draw(); }
    }, el('span', { class: 'ep-swatch', bg: c }))));
    pop.querySelector('.ep-skins')?.remove();
    pop.querySelector('.ep-head').append(menu);
  });

  let t;
  search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(draw, 120); });
  search.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); grid.querySelector('.ep-e')?.click(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); grid.querySelector('.ep-e')?.focus(); }
  });
  drawSkin();
  draw();
}

function place(panel, anchor) {
  if (window.matchMedia('(max-width: 600px)').matches) return; // CSS docks it to the bottom on phones
  const r = anchor.getBoundingClientRect();
  const w = panel.offsetWidth, hgt = panel.offsetHeight;
  let left = Math.min(r.right - w, window.innerWidth - w - 8);
  left = Math.max(8, left);
  let top = r.bottom + 8;
  if (top + hgt > window.innerHeight - 8) top = Math.max(8, r.top - hgt - 8);
  panel.style.left = `${left}px`;
  panel.style.top = `${top}px`;
}

// ---------- attach the button to text boxes ----------
function enhance(input) {
  if (input.dataset.emojiReady || !input.isConnected) return;
  input.dataset.emojiReady = '1';
  const wrap = el('span', { class: `emoji-wrap${input.tagName === 'TEXTAREA' ? ' is-area' : ''}` });
  input.replaceWith(wrap);
  wrap.append(input);
  const btn = el('button', { type: 'button', class: 'emoji-btn', 'aria-label': 'Add emoji', title: 'Add emoji', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, smileyIcon());
  btn.addEventListener('click', (e) => { e.preventDefault(); openPicker(btn, input); });
  wrap.append(btn);
}

function scan(root) {
  if (!(root instanceof Element)) return;
  if (root.matches?.('[data-emoji]')) enhance(root);
  root.querySelectorAll?.('[data-emoji]:not([data-emoji-ready])').forEach(enhance);
}

export function startEmojiPicker() {
  scan(document.body);
  new MutationObserver(muts => {
    for (const m of muts) for (const n of m.addedNodes) scan(n);
  }).observe(document.body, { childList: true, subtree: true });
}

/** Mark a text box for the emoji button. mode: 'insert' | 'replace' | 'unicode' | false */
export function markEmoji(input, mode = 'insert') {
  if (mode === false || !input) return input;
  if (input.tagName === 'INPUT' && input.type !== 'text') return input;
  if (/^https?:/i.test(input.getAttribute('placeholder') || '')) return input;
  input.dataset.emoji = mode === true ? 'insert' : mode;
  return input;
}
