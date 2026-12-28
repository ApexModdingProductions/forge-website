// Channel name style picker: every option is shown in the real font, with a
// live preview that copies Forge's own renaming rules (src/utils/style.js).
import { h, clear, switchInput, multiText, icon } from './ui.js';

const SAMPLE_CHANNELS = ['general-chat', 'announcements', 'bug-reports'];
const SAMPLE_CATEGORY = 'server stuffs';

/** opts: { meta, settings, mark(rowEl, field, value) } */
export function stylePicker({ meta, settings, mark }) {
  const st = meta.style;
  const fontMap = new Map(st.fonts.map(f => [f.key, f.map || null]));
  const state = {
    font: settings['style-font'] || 'bold',
    case: settings['style-case'] || 'title',
    spacer: settings['style-spacer'] || 'fancy-dash',
    frame: settings['style-category-frame'] || 'none',
    lead: settings['style-lead'] === true,
    acronyms: settings['style-acronyms'] || []
  };

  // ----- the same rules Forge uses -----
  const applyFont = (text, key = state.font) => {
    const map = fontMap.get(key);
    return map ? Array.from(text, ch => map[ch] || ch).join('') : text;
  };
  const applyCase = (w, mode = state.case) => {
    if (mode === 'lower') return w.toLowerCase();
    if (mode === 'upper') return w.toUpperCase();
    if (state.acronyms.includes(w.toUpperCase())) return w.toUpperCase();
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  };
  const spacerChar = (key = state.spacer) => st.spacers.find(s => s.key === key)?.char || '-';
  const channelName = (slug, o = {}) => {
    const s = { ...state, ...o };
    const sep = spacerChar(s.spacer);
    const body = applyFont(slug.split(/[-_ ]+/).map(w => applyCase(w, s.case)).join(sep), s.font);
    return s.lead ? sep + body : body;
  };
  const categoryName = (text, o = {}) => {
    const s = { ...state, ...o };
    const f = st.frames.find(x => x.key === s.frame) || { left: '', right: '' };
    return `${f.left || ''}${applyFont(text.split(' ').map(w => applyCase(w, s.case)).join(' '), s.font)}${f.right || ''}`;
  };

  // ----- live preview (looks like Discord's channel list) -----
  const preview = h('div.style-preview');
  const drawPreview = () => {
    const chans = state.acronyms.length ? [SAMPLE_CHANNELS[0], `${state.acronyms[0].toLowerCase()}-news`, SAMPLE_CHANNELS[2]] : SAMPLE_CHANNELS;
    clear(preview,
      h('div.sp-cat', icon('chevron'), categoryName(SAMPLE_CATEGORY)),
      chans.map(c => h('div.sp-chan', h('span.sp-hash', '#'), channelName(c))));
  };

  // ----- option tiles -----
  const rows = {};
  const groups = {};
  const tiles = (field, key, options, render) => {
    const wrap = h('div.style-tiles', { role: 'radiogroup' });
    const draw = () => clear(wrap, options.map(o => h('button.style-tile', {
      type: 'button', role: 'radio', 'aria-checked': String(state[key] === o.key), title: o.name,
      onclick: () => { state[key] = o.key; mark(rows[key], field, o.key); redraw(); }
    }, h('span.st-sample', render(o)), h('span.st-name', o.name))));
    groups[key] = draw;
    return wrap;
  };
  const row = (key, label, desc, control) => (rows[key] = h('div.setting.style-row', h('div', h('div.name', label), h('div.desc', desc)), control));

  const redraw = () => { for (const d of Object.values(groups)) d(); drawPreview(); };

  const card = h('div.card',
    h('h2', 'Channel name style'),
    h('p.muted.small', 'How Forge names channels when you use /style apply, and new ticket channels. Click an option to see it below; nothing changes in Discord until you save and run /style apply.'),
    h('div.style-preview-wrap', h('div.small.muted', 'Preview'), preview),
    row('font', 'Font', 'Letter style', tiles('style-font', 'font', st.fonts, f => applyFont('General Chat', f.key))),
    row('case', 'Capitals', 'How words are capitalized', tiles('style-case', 'case', st.cases, c => applyFont(['general', 'chat'].map(w => applyCase(w, c.key)).join(' ')))),
    row('spacer', 'Spacer', 'What goes between words', tiles('style-spacer', 'spacer', st.spacers, s => channelName('general-chat', { spacer: s.key, lead: false }))),
    row('frame', 'Category frame', 'Decoration around category names', tiles('style-category-frame', 'frame', st.frames, f => categoryName('Server Stuffs', { frame: f.key }))),
    row('acronyms', 'Always-capital words', 'Short names kept in capitals in Title Case. Add as many as you like; type several at once with commas, e.g. OMS, VIP, GG.',
      multiText(state.acronyms, { placeholder: 'e.g. VIP, GG', split: /[\s,]+/, upper: true, onchange: v => {
        state.acronyms = [...new Set(v.map(w => String(w).trim().toUpperCase()).filter(Boolean))];
        mark(rows.acronyms, 'style-acronyms', state.acronyms); redraw();
      } })),
    row('lead', 'Lead spacer', 'Put a spacer before the first word', switchInput(state.lead, v => { state.lead = v; mark(rows.lead, 'style-lead', v); redraw(); })));
  redraw();
  return card;
}
