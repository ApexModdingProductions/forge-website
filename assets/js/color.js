// Color picker: preset colors plus a custom color editor (shade square,
// hue slider and hex box), all on the page — no need to look up hex codes.
//
// colorPicker(value) returns a button that behaves like an input: read
// `.value` ('#RRGGBB'); it fires 'input' and 'change' when the color changes.

import { icon } from './ui.js';

const PRESETS = [
  // Discord's role color palette (light, then dark rows) + Discord brand colors
  '#1ABC9C', '#2ECC71', '#3498DB', '#9B59B6', '#E91E63', '#F1C40F', '#E67E22', '#E74C3C', '#95A5A6', '#607D8B',
  '#11806A', '#1F8B4C', '#206694', '#71368A', '#AD1457', '#C27C0E', '#A84300', '#992D22', '#979C9F', '#546E7A',
  '#5865F2', '#57F287', '#FEE75C', '#EB459E', '#ED4245', '#E5432E', '#FFFFFF', '#99AAB5', '#2C2F33', '#23272A'
];
const RECENT_KEY = 'forge_recent_colors';
function caretIcon() {
  const svg = icon('caret');
  svg.setAttribute('class', 'cp-caret'); svg.setAttribute('width', '16'); svg.setAttribute('height', '16');
  return svg;
}
let open = null;

const store = {
  get() { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch { return []; } },
  add(hex) { try { const l = [hex, ...store.get().filter(c => c !== hex)].slice(0, 10); localStorage.setItem(RECENT_KEY, JSON.stringify(l)); } catch {} }
};

function normHex(v) {
  const m = String(v || '').trim().replace(/^#/, '').match(/^([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split('').map(c => c + c).join('') : m[1];
  return `#${h.toUpperCase()}`;
}

function hexToHsv(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let hue = 0;
  if (d) {
    if (max === r) hue = ((g - b) / d) % 6;
    else if (max === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue *= 60; if (hue < 0) hue += 360;
  }
  return { h: hue, s: max ? d / max : 0, v: max };
}

function hsvToHex({ h, s, v }) {
  const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return `#${[f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'bg') e.style.background = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) e.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return e;
}

function close() {
  if (!open) return;
  open.pop.remove();
  open.trigger.setAttribute('aria-expanded', 'false');
  document.removeEventListener('mousedown', open.outside, true);
  document.removeEventListener('keydown', open.key, true);
  open = null;
}

export function colorPicker(value, { label = 'Color', text: fixedText = null } = {}) {
  let current = normHex(value) || '#E5432E';
  const swatch = el('span', { class: 'cp-swatch' });
  const text = el('span', { class: 'cp-hex' });
  const trigger = el('button', { type: 'button', class: 'cp-trigger', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': label }, swatch, text,
    caretIcon());
  // fixedText: show a word (e.g. "Custom") instead of the hex code on the trigger.
  const show = () => { swatch.style.background = current; text.textContent = fixedText || current; trigger.value = current; };
  show();

  const set = (hex, fire = true) => {
    const n = normHex(hex);
    if (!n) return;
    current = n;
    show();
    if (fire) {
      trigger.dispatchEvent(new Event('input', { bubbles: true }));
      trigger.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };
  trigger.setColor = (hex) => set(hex, false);

  trigger.addEventListener('click', () => {
    if (open?.trigger === trigger) { close(); return; }
    close();
    let hsv = hexToHsv(current);

    const presetBtn = (hex) => el('button', {
      type: 'button', class: `cp-chip${hex === current ? ' is-on' : ''}`, bg: hex, 'aria-label': hex, title: hex,
      onclick: () => { set(hex); hsv = hexToHsv(hex); syncCustom(); markChips(); }
    });
    const presets = el('div', { class: 'cp-grid' }, PRESETS.map(presetBtn));
    const recent = store.get().filter(c => !PRESETS.includes(c));
    const recentRow = recent.length ? el('div', {}, el('div', { class: 'cp-title' }, 'Recent custom colors'), el('div', { class: 'cp-grid' }, recent.map(presetBtn))) : null;

    // Custom editor
    const knob = el('span', { class: 'cp-knob' });
    const sv = el('div', { class: 'cp-sv', role: 'slider', tabindex: '0', 'aria-label': 'Shade: drag to choose how light and strong the color is' }, knob);
    const hue = el('input', { type: 'range', class: 'cp-hue', min: '0', max: '360', step: '1', 'aria-label': 'Hue' });
    const hexBox = el('input', { type: 'text', class: 'cp-hexbox', maxlength: '7', spellcheck: 'false', 'aria-label': 'Hex code' });
    const preview = el('span', { class: 'cp-preview' });

    const markChips = () => pop.querySelectorAll('.cp-chip').forEach(c => c.classList.toggle('is-on', c.title === current));
    function syncCustom(skipHex = false) {
      sv.style.background = `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${hsv.h}, 100%, 50%)`;
      knob.style.left = `${hsv.s * 100}%`;
      knob.style.top = `${(1 - hsv.v) * 100}%`;
      knob.style.background = current;
      hue.value = String(Math.round(hsv.h));
      preview.style.background = current;
      if (!skipHex) hexBox.value = current;
    }
    const fromHsv = () => { set(hsvToHex(hsv)); syncCustom(); markChips(); };

    const pick = (e) => {
      const r = sv.getBoundingClientRect();
      hsv.s = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
      hsv.v = 1 - Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1);
      fromHsv();
    };
    sv.addEventListener('pointerdown', (e) => { sv.setPointerCapture(e.pointerId); pick(e); });
    sv.addEventListener('pointermove', (e) => { if (sv.hasPointerCapture(e.pointerId)) pick(e); });
    sv.addEventListener('pointerup', () => store.add(current));
    sv.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 0.1 : 0.02;
      if (e.key === 'ArrowLeft') hsv.s = Math.max(0, hsv.s - step);
      else if (e.key === 'ArrowRight') hsv.s = Math.min(1, hsv.s + step);
      else if (e.key === 'ArrowUp') hsv.v = Math.min(1, hsv.v + step);
      else if (e.key === 'ArrowDown') hsv.v = Math.max(0, hsv.v - step);
      else return;
      e.preventDefault(); fromHsv();
    });
    hue.addEventListener('input', () => { hsv.h = Number(hue.value); fromHsv(); });
    hue.addEventListener('change', () => store.add(current));
    hexBox.addEventListener('input', () => {
      const n = normHex(hexBox.value);
      hexBox.classList.toggle('is-bad', !n);
      if (n) { set(n); hsv = hexToHsv(n); syncCustom(true); markChips(); }
    });
    hexBox.addEventListener('change', () => { if (normHex(hexBox.value)) store.add(current); });

    const pop = el('div', { class: 'cp-pop', role: 'dialog', 'aria-label': `${label} picker` },
      el('div', { class: 'cp-title' }, 'Presets'), presets, recentRow,
      el('div', { class: 'cp-title' }, 'Custom color'), sv, hue,
      el('div', { class: 'cp-row' }, preview, el('label', { class: 'cp-hexlabel' }, 'Hex', hexBox),
        el('button', { type: 'button', class: 'btn sm primary', onclick: () => { store.add(current); close(); trigger.focus(); } }, 'Done')));
    document.body.append(pop);
    syncCustom();

    // position under the trigger (bottom sheet on phones via CSS)
    if (!window.matchMedia('(max-width: 600px)').matches) {
      const r = trigger.getBoundingClientRect();
      const w = pop.offsetWidth, ht = pop.offsetHeight;
      pop.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - w - 8))}px`;
      let top = r.bottom + 8;
      if (top + ht > window.innerHeight - 8) top = Math.max(8, r.top - ht - 8);
      pop.style.top = `${top}px`;
    }
    trigger.setAttribute('aria-expanded', 'true');
    const outside = (e) => { if (!pop.contains(e.target) && !trigger.contains(e.target)) close(); };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); trigger.focus(); } };
    document.addEventListener('mousedown', outside, true);
    document.addEventListener('keydown', key, true);
    open = { trigger, pop, outside, key };
    pop.querySelector('.cp-chip.is-on, .cp-chip')?.focus();
  });
  return trigger;
}
