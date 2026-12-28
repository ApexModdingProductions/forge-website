// Shared question editor — used by ticket buttons and applications so both
// get the same question types: Short text, Long text, Yes / No,
// Multiple choice (one or many) and Image upload.
import { h, add, clear, field, textInput, textArea, selectInput, switchInput, icon } from './ui.js';

const TYPES = [
  { value: 'short', label: 'Short text', hint: 'They type one line.' },
  { value: 'paragraph', label: 'Long text', hint: 'They type a longer answer.' },
  { value: 'yesno', label: 'Yes or No', hint: 'They pick Yes or No.' },
  { value: 'choice', label: 'Multiple choice', hint: 'They pick from your list.' },
  { value: 'image', label: 'Image upload', hint: 'They upload one or more images.' },
  { value: 'nda', label: 'Agreement', hint: 'An NDA, rules, terms or any agreement: they read it, tick "I agree" and type their full legal name as a signature.' }
];

// What an agreement question is about (stored as type 'nda' so older questions keep working).
const AGREEMENT_KINDS = [
  { value: 'nda', label: 'Non-disclosure agreement (NDA)', title: 'Non-disclosure agreement' },
  { value: 'rules', label: 'Server rules', title: 'Server rules' },
  { value: 'terms', label: 'Terms of service', title: 'Terms of service' },
  { value: 'conduct', label: 'Code of conduct', title: 'Code of conduct' },
  { value: 'consent', label: 'Consent or waiver', title: 'Consent' },
  { value: 'other', label: 'Other agreement', title: 'Agreement' }
];

// Discord pop-up forms (tickets) hold 5 parts; an agreement uses 3 (its text, the tick box and the name box).
const slotsOf = (q) => (q.type === 'nda' ? 3 : 1);
const slotsUsed = (questions) => questions.reduce((n, q) => n + slotsOf(q), 0);

const KINDS = {
  ticket: { textKey: 'label', textMax: 45, max: 5, placeholders: true, explain: false, ndaMax: 3800, textHint: 'Up to 45 characters (Discord limit). Use the help line below for more.' },
  application: { textKey: 'question', textMax: 2000, max: 50, placeholders: false, explain: true, ndaMax: 16000, textHint: null }
};

function blank(type) {
  const q = { type, required: true };
  if (type === 'choice') { q.options = ['', '']; q.multi = false; }
  if (type === 'image') q.maxFiles = 3;
  if (type === 'nda') { q.ndaText = ''; q.kind = 'nda'; }
  return q;
}

/** The small arrow in a dropdown, for the form preview. */
function caretIcon() {
  const svg = icon('caret');
  svg.setAttribute('width', '16'); svg.setAttribute('height', '16');
  return svg;
}

/** Problems that stop saving (first one is shown). */
export function questionProblems(questions, kind = 'application') {
  const k = KINDS[kind];
  const out = [];
  questions.forEach((q, i) => {
    const name = `Question ${i + 1}`;
    if (!String(q[k.textKey] || '').trim()) out.push(`${name} has no text`);
    if (q.type === 'choice' && (q.options || []).filter(o => String(o).trim()).length < 2) out.push(`${name} needs at least 2 options`);
    if (q.type === 'nda' && !String(q.ndaText || '').trim()) out.push(`${name} needs the agreement text`);
  });
  if (kind === 'ticket' && slotsUsed(questions) > 5) out.push(`Discord pop-up forms hold 5 parts and these questions need ${slotsUsed(questions)} (an agreement uses 3)`);
  return out;
}

/**
 * The editor. `questions` is edited in place.
 * opts: { kind: 'ticket' | 'application', onChange(), title (for the form preview) }
 */
export function questionsEditor(questions, { kind = 'application', onChange = () => {}, title = '' } = {}) {
  const k = KINDS[kind];
  const getTitle = typeof title === 'function' ? title : () => title;
  const wrap = h('div.stack');
  const changed = (redraw = false) => { onChange(); if (redraw) draw(); else drawPreview(); };
  const previewHost = h('div');

  function questionCard(q, i) {
    q.type = q.type || q.style || 'short';
    const move = (d) => {
      const j = i + d;
      if (j < 0 || j >= questions.length) return;
      [questions[i], questions[j]] = [questions[j], questions[i]];
      changed(true);
    };
    const textEl = kind === 'ticket'
      ? textInput(q[k.textKey], { maxlength: k.textMax, placeholder: 'What do you want to ask?', 'aria-label': `Question ${i + 1}`, emoji: 'unicode' })
      : textArea(q[k.textKey], { rows: 2, maxlength: k.textMax, placeholder: 'What do you want to ask?', 'aria-label': `Question ${i + 1}` });
    textEl.addEventListener('input', () => { q[k.textKey] = textEl.value; changed(); });

    const typeDef = TYPES.find(t => t.value === q.type) || TYPES[0];
    const extras = [];

    if ((q.type === 'short' || q.type === 'paragraph') && k.placeholders) {
      extras.push(field('Hint inside the box', textInput(q.placeholder, { maxlength: 100, emoji: 'unicode', oninput: e => { q.placeholder = e.target.value; changed(); } })));
    }
    if (kind === 'ticket' && q.type !== 'nda') {
      extras.push(field('Help line under the question', textInput(q.help, { maxlength: 100, emoji: 'unicode', placeholder: 'Optional, e.g. Include links or IDs if you have them', oninput: e => { q.help = e.target.value; changed(); } }), 'Up to 100 characters (Discord limit). Shown in small text under the question.'));
    }

    if (q.type === 'nda') {
      // The kind of agreement: picking one also fills in the question title if it is empty or still a preset.
      const kindSel = selectInput(AGREEMENT_KINDS.map(a => ({ value: a.value, label: a.label })), q.kind || 'nda', {
        'aria-label': 'Kind of agreement',
        onchange: (e) => {
          const was = AGREEMENT_KINDS.find(a => a.value === (q.kind || 'nda'));
          q.kind = e.target.value;
          const now = AGREEMENT_KINDS.find(a => a.value === q.kind);
          const text = String(q[k.textKey] || '').trim();
          if (!text || (was && text === was.title)) q[k.textKey] = now.title;
          changed(true);
        }
      });
      extras.push(field('Kind of agreement', kindSel, 'The question text above is its title, e.g. "Staff NDA" or "Read and accept the rules".'));
      const count = h('span.small.muted');
      const area = textArea(q.ndaText, { rows: 12, maxlength: k.ndaMax, placeholder: 'Paste the full agreement here.', 'aria-label': 'Agreement text' });
      const upd = () => { count.textContent = `${(q.ndaText || '').length.toLocaleString()} / ${k.ndaMax.toLocaleString()} characters`; };
      area.addEventListener('input', () => { q.ndaText = area.value; upd(); changed(); });
      upd();
      extras.push(h('div',
        field('Agreement text', area, kind === 'ticket'
          ? 'Shown in full in the ticket form (Discord fits about 3,800 characters there).'
          : 'Shown in full in DMs (over several messages if it is long) and on the website.'),
        count,
        h('p.small.muted.mt-sm', 'To sign, they tick "I have read and agree" and type their full legal name. Forge saves the exact text, a SHA-256 fingerprint of it, their typed name, their Discord account and the time. ',
          q.required !== false ? (kind === 'ticket' ? 'Required: the ticket only opens once it is signed.' : 'Required: declining cancels the application.') : 'Optional: they can decline and still continue.')));
    }

    if (q.type === 'choice') {
      if (!Array.isArray(q.options)) q.options = ['', ''];
      const rows = q.options.map((o, oi) => h('div.row', { style: { flexWrap: 'nowrap' } },
        h('span.muted.small', { style: { width: '22px', textAlign: 'right', flex: 'none' } }, `${oi + 1}.`),
        h('div', { style: { flex: '1', minWidth: '0' } }, textInput(o, { maxlength: 100, placeholder: `Option ${oi + 1}`, 'aria-label': `Option ${oi + 1}`, emoji: 'unicode', oninput: e => { q.options[oi] = e.target.value; changed(); } })),
        h('button.btn.ghost.icon-btn', { type: 'button', 'aria-label': `Remove option ${oi + 1}`, disabled: q.options.length <= 2, onclick: () => { q.options.splice(oi, 1); changed(true); } }, icon('trash'))));
      extras.push(h('div',
        h('div.lbl-sm', 'Options'),
        h('div.stack', { style: { gap: 'var(--s2)' } }, rows),
        h('div.row.between.mt',
          q.options.length < 25
            ? h('button.btn.sm', { type: 'button', onclick: () => { q.options.push(''); changed(true); setTimeout(() => [...wrap.querySelectorAll(`[aria-label="Option ${q.options.length}"]`)].pop()?.focus(), 0); } }, icon('plus'), 'Add option')
            : h('span.small.muted', 'Up to 25 options'),
          switchInput(q.multi === true, v => { q.multi = v; changed(); }, 'Allow several answers'))));
    }

    if (q.type === 'yesno' && k.explain) {
      const when = q.explain || 'never';
      extras.push(h('div.stack',
        field('Ask them to tell us more', selectInput([
          { value: 'never', label: 'No, just Yes or No' },
          { value: 'yes', label: 'When they answer Yes' },
          { value: 'no', label: 'When they answer No' },
          { value: 'always', label: 'Always' }
        ], when, { onchange: e => { q.explain = e.target.value; changed(true); } })),
        when !== 'never' ? field('What Forge asks', textInput(q.explainPrompt, { maxlength: 1000, placeholder: 'Please tell us more.', oninput: e => { q.explainPrompt = e.target.value; changed(); } })) : null));
    }

    if (q.type === 'image') {
      extras.push(field('Most images they can add', selectInput(
        Array.from({ length: 10 }, (_, n) => ({ value: n + 1, label: String(n + 1) })),
        q.maxFiles || 3, { onchange: e => { q.maxFiles = Number(e.target.value); changed(); } }),
      'PNG, JPG, GIF or WebP, up to 8 MB each.'));
    }

    return h('div.item',
      h('div.item-head', { style: { marginBottom: 'var(--s2)' } },
        h('strong', `Question ${i + 1}`),
        h('div.row',
          h('button.btn.ghost.icon-btn', { type: 'button', 'aria-label': 'Move up', disabled: i === 0, onclick: () => move(-1) }, icon('up')),
          h('button.btn.ghost.icon-btn', { type: 'button', 'aria-label': 'Move down', disabled: i === questions.length - 1, onclick: () => move(1) }, icon('down')),
          h('button.btn.ghost.icon-btn', { type: 'button', 'aria-label': 'Delete question', onclick: () => { questions.splice(i, 1); changed(true); } }, icon('trash')))),
      k.textHint ? field('Question', textEl, k.textHint) : textEl,
      h('div.form-grid.mt',
        field('Answer type', selectInput(TYPES.map(t => ({ value: t.value, label: t.label })), q.type, {
          onchange: e => {
            const keep = { [k.textKey]: q[k.textKey], id: q.id, required: q.required };
            Object.keys(q).forEach(key => delete q[key]);
            Object.assign(q, blank(e.target.value), keep);
            changed(true);
          }
        }), typeDef.hint),
        h('div', { style: { alignSelf: 'center' } }, switchInput(q.required !== false, v => { q.required = v; changed(); }, 'Must be answered'))),
      extras.length ? h('div.stack.mt', extras) : null);
  }

  /** Rough picture of the Discord pop-up form (tickets only). */
  function drawPreview() {
    if (kind !== 'ticket') return;
    clear(previewHost, questions.length ? h('div', h('div.lbl-sm', 'How the form looks in Discord'),
      h('div.modal-prev', { 'aria-hidden': 'true' },
        h('div.mp-title', getTitle() || 'Open Ticket'),
        questions.map(q => q.type === 'nda' ? h('div',
          h('div.mp-nda', h('strong', q[k.textKey] || 'Agreement'), h('div', String(q.ndaText || '').slice(0, 600) + (String(q.ndaText || '').length > 600 ? '…' : ''))),
          h('div.mp-label', 'I have read and agree to this'), h('div.mp-check', h('span.mp-box'), 'Ticking this and typing your name below is your signature.'),
          h('div.mp-label', 'Full legal name (your signature)', q.required !== false ? h('span.mp-req', ' *') : null), h('div.mp-input')) : h('div',
          h('div.mp-label', q[k.textKey] || 'Question', q.required !== false ? h('span.mp-req', ' *') : null),
          q.help ? h('div.small.muted', q.help) : null,
          q.type === 'image'
            ? h('div.mp-input.mp-upload', `Drop up to ${q.maxFiles || 3} image${(q.maxFiles || 3) === 1 ? '' : 's'} here`)
            : q.type === 'yesno' || q.type === 'choice'
              ? h('div.mp-input.mp-select', q.type === 'yesno' ? 'Yes or No' : (q.multi ? 'Pick one or more' : 'Pick one'), caretIcon())
              : h(`div.mp-input${q.type === 'paragraph' ? '.tall' : ''}`, q.placeholder || ''))),
        h('div.mp-actions', h('span.dbtn.Secondary', 'Cancel'), h('span.dbtn', 'Submit')))) : null);
  }

  function draw() {
    const free = kind === 'ticket' ? 5 - slotsUsed(questions) : k.max - questions.length;
    const full = free <= 0;
    clear(wrap,
      questions.length ? questions.map(questionCard) : h('p.muted.small', kind === 'ticket'
        ? 'No questions: clicking the button opens the ticket right away.'
        : 'Add at least one question.'),
      full ? h('p.small.muted', kind === 'ticket' ? 'The form is full: Discord pop-up forms hold 5 parts (an agreement uses 3).' : `Up to ${k.max} questions.`)
        : h('div.add-type',
          h('span.muted.small', 'Add a question'),
          TYPES.map(t => h('button.btn.sm', { type: 'button', disabled: kind === 'ticket' && slotsOf({ type: t.value }) > free, title: kind === 'ticket' && slotsOf({ type: t.value }) > free ? 'Not enough room left in the Discord form (an agreement needs 3 of the 5 parts)' : null, onclick: () => {
            questions.push(blank(t.value));
            changed(true);
            setTimeout(() => [...wrap.querySelectorAll('[aria-label^="Question "]')].pop()?.focus(), 0);
          } }, icon('plus'), t.label))),
      previewHost);
    drawPreview();
  }

  draw();
  wrap.refresh = draw;
  return wrap;
}
