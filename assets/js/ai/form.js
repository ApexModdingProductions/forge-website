// Shared pieces for the Forge AI settings pages: load config, track unsaved changes, save bar, segmented choices.
import { aiBot } from '../api.js';
import { h, add, clear, toast, busy, icon } from '../ui.js';

export async function loadConfig() {
  return (await aiBot('config.get')).config;
}

/**
 * const f = makeForm(config, { onSaved })
 * f.get(key), f.set(key, value, rowEl), f.savebar, f.row(key, name, desc, input), f.block(key, name, desc, input)
 */
export function makeForm(config, { onSaved = null, extra = null } = {}) {
  const pending = {};
  const rows = new Map();
  const saveBtn = h('button.btn.primary', { type: 'button' }, 'Save changes');
  const undoBtn = h('button.btn', { type: 'button' }, 'Undo');
  const savebar = h('div.savebar', { hidden: true }, h('strong', 'Unsaved changes'), h('div.row', undoBtn, saveBtn));
  const dirty = () => Object.keys(pending).length > 0;
  const onLeave = (e) => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', onLeave);
  // Stop warning once this page is gone.
  const watch = setInterval(() => { if (!savebar.isConnected && savebar.dataset.shown) { window.removeEventListener('beforeunload', onLeave); clearInterval(watch); } else if (savebar.isConnected) savebar.dataset.shown = '1'; }, 1000);

  const f = {
    config,
    pending,
    savebar,
    get: (k) => (k in pending ? pending[k] : config[k]),
    set(k, v) {
      if (JSON.stringify(v) === JSON.stringify(config[k])) delete pending[k]; else pending[k] = v;
      rows.get(k)?.classList.toggle('changed', k in pending);
      savebar.hidden = !dirty();
    },
    /** One-line setting: name + description on the left, control on the right. */
    row(k, name, desc, input) {
      const el = h('div.setting', h('div', h('div.name', name), desc ? h('div.desc', desc) : null), h('div', input));
      if (k) rows.set(k, el);
      return el;
    },
    /** Full-width setting (text areas, pickers). */
    block(k, name, desc, input) {
      const el = h('div.setting.block', h('div', h('div.name', name), desc ? h('div.desc', desc) : null), input);
      if (k) rows.set(k, el);
      return el;
    }
  };

  saveBtn.addEventListener('click', () => busy(saveBtn, async () => {
    const body = { patch: { ...pending }, ...(extra ? extra() : {}) };
    const { config: next } = await aiBot('config.set', body);
    Object.assign(config, next);
    for (const k of Object.keys(pending)) { delete pending[k]; rows.get(k)?.classList.remove('changed'); }
    savebar.hidden = true;
    toast('Saved');
    onSaved?.(next);
  }));
  undoBtn.addEventListener('click', () => { for (const k of Object.keys(pending)) delete pending[k]; savebar.hidden = true; window.dispatchEvent(new HashChangeEvent('hashchange')); });
  return f;
}

/** Segmented choice: options [{value,label,hint}] → element; calls onpick(value). */
export function seg(options, value, onpick, label = 'Choose one') {
  const wrap = h('div.seg', { role: 'radiogroup', 'aria-label': label });
  const draw = (v) => clear(wrap, options.map(o => h('button', {
    type: 'button', role: 'radio', 'aria-checked': String(o.value === v), title: o.hint || '',
    onclick: () => { draw(o.value); onpick(o.value); }
  }, o.label)));
  draw(value);
  return wrap;
}

export function numberInput(value, { min = 0, max = 9999, onchange }) {
  const el = h('input', { type: 'number', min, max, value: String(value), inputmode: 'numeric' });
  el.addEventListener('input', () => {
    const n = Math.round(Number(el.value));
    if (Number.isFinite(n)) onchange(Math.min(max, Math.max(min, n)));
  });
  return el;
}

/** An icon at a set size, for lists where no style sets one. */
export function sizedIcon(name, size = 18) {
  const svg = icon(name);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  return svg;
}

export function pageHead(title, text, ...right) {
  return h('div.page-head', h('div', h('h1', title), text ? h('p', text) : null), right.length ? h('div.row', right) : null);
}

export function card(title, desc, ...children) {
  return add(h('div.card'), title ? h('h2', title) : null, desc ? h('p.muted.small', desc) : null, ...children);
}
