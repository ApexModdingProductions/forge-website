import { bot, state } from '../api.js';
import { canDo } from '../access.js';
import {
  h, add, clear, field, textInput, textArea, selectInput, switchInput, channelSelect, multiRole,
  CHANNEL_KINDS, busy, toast, confirmDialog, messagePreview, emptyState, timeAgo, icon, loading, errorBox, emojiNode
} from '../ui.js';
import { runQuick, renderResult } from '../cmdform.js';
import { actionForm } from '../actions.js';
import { colorPicker } from '../color.js';
import { questionsEditor, questionProblems } from '../questions.js';

const STYLES = [
  { value: 'Primary', label: 'Blue' }, { value: 'Secondary', label: 'Gray' },
  { value: 'Success', label: 'Green' }, { value: 'Danger', label: 'Red' }
];
const SWATCH = { Primary: '#5865f2', Secondary: '#4e5058', Success: '#248046', Danger: '#da373c' };


const TEMPLATES = {
  blank: { label: 'Open Ticket', emoji: '🎫', style: 'Primary', prefix: 'ticket', questions: [] },
  support: {
    label: 'Support', emoji: '🎫', style: 'Primary', prefix: 'support', description: 'General help and questions',
    questions: [
      { label: 'What do you need help with?', style: 'short', required: true, placeholder: 'One line summary' },
      { label: 'Details', style: 'paragraph', required: true, placeholder: 'Give us as much detail as you can' }
    ]
  },
  report: {
    label: 'Report a member', emoji: '🚩', style: 'Danger', prefix: 'report', description: 'Report someone breaking the rules',
    questions: [
      { label: 'Who are you reporting?', style: 'short', required: true, placeholder: 'Username or ID' },
      { label: 'What happened?', style: 'paragraph', required: true },
      { label: 'Evidence (links)', style: 'paragraph', required: false, placeholder: 'Screenshot or video links' }
    ]
  },
  staff: {
    label: 'Report staff', emoji: '🚨', style: 'Danger', prefix: 'staff-report', description: 'Confidential report about a staff member',
    private: true, pingRoles: true, roleIds: [],
    welcome: 'Thanks {user}. This report is **confidential**: only you, the server owner and the staff who handle reports can see this channel.',
    questions: [
      { label: 'Which staff member?', type: 'short', required: true, placeholder: 'Their username' },
      { label: 'What happened?', type: 'paragraph', required: true },
      { label: 'When did it happen?', type: 'short', required: true, placeholder: 'e.g. Today around 3 PM' },
      { label: 'Evidence', type: 'image', required: false, maxFiles: 5 }
    ]
  },
  appeal: {
    label: 'Appeal', emoji: '⚖️', style: 'Secondary', prefix: 'appeal', description: 'Appeal a warning or punishment',
    questions: [
      { label: 'Which punishment are you appealing?', style: 'short', required: true },
      { label: 'Why should it be removed?', style: 'paragraph', required: true }
    ]
  }
};

const clone = (o) => JSON.parse(JSON.stringify(o));
const emojiText = (e) => (e && !e.startsWith('<') ? `${e} ` : '');

// The server's button library, shared by every panel.
let lib = [];
const byId = (id) => lib.find(b => b.id === id) || null;
async function loadLibrary() { lib = await bot('buttons.list'); return lib; }

export async function render(root) {
  const tabsEl = h('div.tabs', { role: 'tablist' });
  const body = h('div');
  const tabs = [
    { id: 'panels', label: 'Panels', draw: drawPanels, cap: 'community' },
    { id: 'buttons', label: 'Buttons', draw: drawLibrary, cap: 'community' },
    { id: 'open', label: 'Open tickets', draw: drawOpen, cap: 'tickets' },
    { id: 'defaults', label: 'Defaults & built-in panel', draw: drawDefaults, cap: 'settings' }
  ].filter(t => canDo(t.cap));
  const select = async (id, arg) => {
    for (const b of tabsEl.children) b.setAttribute('aria-selected', String(b.dataset.id === id));
    clear(body, loading());
    try { await tabs.find(t => t.id === id).draw(body, arg); } catch (err) { clear(body, errorBox(err)); }
  };
  goTab = select;
  for (const t of tabs) add(tabsEl, h('button', { type: 'button', role: 'tab', 'data-id': t.id, onclick: () => select(t.id) }, t.label));

  add(root, h('div.page-head', h('div', h('h1', 'Tickets'),
    h('p', 'Make ticket buttons once in Buttons, then put them on as many panels as you like.'))), tabsEl, body);
  if (tabs.length) await select(tabs[0].id);
}
let goTab = () => {};

// ---------- button row (used in both lists) ----------
function buttonRow(b, { active, onSelect, extra = [], meta }) {
  return h(`div.brow${active ? '.active' : ''}`,
    h('button.brow-main', { type: 'button', 'aria-pressed': String(Boolean(active)), onclick: onSelect },
      h('span.swatch', { style: { background: SWATCH[b.style || 'Primary'] } }),
      h('span.brow-text',
        h('span.brow-label', emojiNode(b.emoji), b.label || '(no text yet)'),
        h('span.brow-meta', meta))),
    extra);
}
const qCount = (b) => ((b.questions || []).length ? `${b.questions.length} question${b.questions.length === 1 ? '' : 's'}` : 'No form');

// ---------- button editor (saves to the library) ----------
/**
 * opts: { onSaved(button), onDeleted(), onChange(draft), inPanel }
 * Returns an element with .isDirty() and .save()
 */
function buttonEditor(source, opts = {}) {
  const b = clone(source);
  b.questions = b.questions || [];
  b.roleIds = b.roleIds || [];
  let tab = 'look';
  let dirty = false;
  const card = h('div.card.edit-card');
  const title = h('h2');
  const status = h('span.small.muted', 'Saved');
  const changed = () => {
    dirty = true;
    title.textContent = `Editing: ${b.label || '(no text yet)'}`;
    saveBtn.disabled = false;
    status.textContent = 'Unsaved changes';
    status.className = 'small badge warn';
    opts.onChange?.(b);
  };
  const bind = (key, el, obj = b, after) => {
    el.addEventListener('input', () => { obj[key] = el.value; changed(); after?.(); });
    return el;
  };
  const used = byId(b.id)?.usedIn || [];
  const saveBtn = h('button.btn.primary', { type: 'button', disabled: true }, 'Save button');
  const delBtn = h('button.btn.danger.sm', { type: 'button' }, 'Delete button');

  async function save() {
    if (!String(b.label || '').trim()) { tab = 'look'; draw(); throw new Error('The button needs some text'); }
    const problems = questionProblems(b.questions, 'ticket');
    if (problems.length) { tab = 'questions'; draw(); throw new Error(problems[0]); }
    const r = await bot('buttons.save', { buttonId: b.id, button: b });
    dirty = false;
    saveBtn.disabled = true;
    status.textContent = 'Saved';
    status.className = 'small muted';
    Object.assign(b, r.button);
    await loadLibrary();
    toast(r.refreshed ? `Button saved — updated ${r.refreshed} posted panel(s) in Discord` : 'Button saved');
    opts.onSaved?.(r.button);
    return r.button;
  }
  saveBtn.addEventListener('click', () => busy(saveBtn, save));
  delBtn.addEventListener('click', async () => {
    const n = (byId(b.id)?.usedIn || []).length;
    if (!await confirmDialog(`Delete "${b.label}"?`, n ? `It is on ${n} panel(s) and will be removed from them (posted panels update in Discord). Open tickets are not affected.` : 'Open tickets are not affected.', 'Delete')) return;
    await busy(delBtn, async () => {
      await bot('buttons.delete', { buttonId: b.id });
      await loadLibrary();
      toast('Button deleted');
      opts.onDeleted?.();
    });
  });

  function questionsTab() {
    return h('div.stack',
      h('p.muted.small', { style: { margin: 0 } }, 'Members fill in this form before the ticket opens (up to 5 questions). Answers and images are posted at the top of the ticket.'),
      questionsEditor(b.questions, { kind: 'ticket', title: () => b.label, onChange: changed }));
  }

  // Button color: Discord only offers these four colors for buttons.
  function colorRow() {
    b.color = null; // custom button colors aren't supported by Discord
    return h('div.field.full', h('span.lbl', 'Color'),
      h('div.seg', { role: 'radiogroup', 'aria-label': 'Button color' }, STYLES.map(st =>
        h('button', { type: 'button', role: 'radio', 'aria-checked': String((b.style || 'Primary') === st.value), onclick: () => { b.style = st.value; changed(); draw(); } },
          h('span.swatch', { style: { background: SWATCH[st.value] } }), st.label))),
      h('span.hint', 'Discord buttons come in these four colors.'));
  }

  function draw() {
    title.textContent = `Editing: ${b.label || '(no text yet)'}`;
    const tabs = [['look', 'Look'], ['ticket', 'Ticket'], ['questions', `Questions (${b.questions.length}/5)`]];
    let content;
    if (tab === 'look') {
      content = h('div.form-grid',
        field('Text', bind('label', textInput(b.label, { maxlength: 80, emoji: 'unicode' })), 'Shown on the button (or as the dropdown option).'),
        field('Emoji', bind('emoji', textInput(b.emoji, { placeholder: 'Click the smiley to pick one', emoji: 'replace' })), 'A normal emoji or one of this server\'s emojis.'),
        colorRow(),
        field('Description', bind('description', textInput(b.description, { maxlength: 100, emoji: 'unicode' })), 'Shown under the option when the panel is a dropdown menu.', 'full'));
    } else if (tab === 'ticket') {
      content = h('div.form-grid',
        field('Channel name', bind('prefix', textInput(b.prefix || 'ticket', { maxlength: 40, emoji: false })), `Tickets are named like ${b.prefix || 'ticket'}-12`),
        field('Category', channelSelect(b.categoryId, CHANNEL_KINDS.category, { empty: '— Default ticket category —', onchange: v => { b.categoryId = v; changed(); } })),
        field('Open tickets allowed per member', h('input', { type: 'number', min: 1, max: 10, value: b.maxOpen || 1, oninput: e => { b.maxOpen = Number(e.target.value) || 1; changed(); } })),
        h('div.full.choice-box',
          switchInput(b.private === true, v => { b.private = v; changed(); draw(); }, 'Confidential (for staff reports)'),
          h('p.small.muted', { style: { margin: '6px 0 0' } }, b.private
            ? 'Only the reporter, the server owner and the roles below can see and close these tickets. Other staff are not added, and the transcript is sent to the server owner instead of the transcript channel.'
            : 'Turn on for reports about staff: the normal ticket staff won\'t be able to see them.')),
        h('div.field.full', h('span.lbl', b.private ? 'Roles that handle these reports' : 'Support roles'), multiRole(b.roleIds, { onchange: v => { b.roleIds = v; changed(); draw(); } }),
          h('span.hint', b.private
            ? (b.roleIds.length ? 'Only these roles (and the server owner) see these tickets and get pinged.' : 'No roles picked: only the server owner will see these reports. Add a community manager role here, for example.')
            : 'Who can see and close these tickets. Empty = the Ticket roles from the Staff roles page.')),
        h('div.full', switchInput(b.pingRoles !== false, v => { b.pingRoles = v; changed(); }, 'Ping the support roles when a ticket opens')),
        field('Welcome message', bind('welcome', textArea(b.welcome, { rows: 3, maxlength: 4000, placeholder: 'Welcome {user}! A member of staff will help you shortly.' })),
          '{user} = the member, {number} = ticket number, {type} = this button\'s text.', 'full'));
    } else {
      content = questionsTab();
    }
    const usedNow = byId(b.id)?.usedIn || used;
    clear(card,
      h('div.card-head', title, delBtn),
      usedNow.length > 1 ? h('div.notice.small', `This button is on ${usedNow.length} panels (${usedNow.map(p => p.name).join(', ')}). Saving changes it on all of them.`) : null,
      h('div.tabs', { role: 'tablist' }, tabs.map(([id, label]) =>
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === id), onclick: () => { tab = id; draw(); } }, label))),
      h('div', { role: 'tabpanel' }, content),
      h('div.row.between.edit-foot', status, saveBtn));
  }
  draw();
  card.isDirty = () => dirty;
  card.save = save;
  card.buttonId = b.id;
  card.draft = b;
  return card;
}

async function createButton(templateKey, existingCount) {
  const t = clone(TEMPLATES[templateKey]);
  if (templateKey === 'blank') t.label = existingCount ? `New button ${existingCount + 1}` : 'Open Ticket';
  const r = await bot('buttons.save', { button: t });
  await loadLibrary();
  return r.button;
}

async function confirmLeave(editor) {
  if (!editor?.isDirty?.()) return true;
  return confirmDialog('Discard changes?', 'The button you were editing has unsaved changes.', 'Discard');
}

// ---------- Buttons tab (the library) ----------
async function drawLibrary(body, selectId = null) {
  await loadLibrary();
  let sel = selectId || lib[0]?.id || null;
  let editor = null;
  const listCard = h('div.card');
  const editHost = h('div');

  const drawList = () => clear(listCard,
    h('div.card-head', h('div', h('h2', 'Your buttons'), h('p.muted.small', { style: { margin: 0 } }, `${lib.length} button(s) · pick one to edit`))),
    lib.length ? h('div.blist', lib.map(b => buttonRow(b, {
      active: b.id === sel,
      meta: `${qCount(b)} · ${b.usedIn.length ? `on ${b.usedIn.map(p => p.name).join(', ')}` : 'not on a panel yet'}`,
      onSelect: async () => { if (b.id === sel || !await confirmLeave(editor)) return; sel = b.id; drawList(); drawEditor(true); }
    }))) : h('p.muted', 'No buttons yet. Make your first one below.'),
    h('div.add-type',
      h('button.btn.primary', { type: 'button', onclick: e => newOne(e.currentTarget, 'blank') }, icon('plus'), 'New button'),
      h('span.muted.small', 'or a ready-made one:'),
      ['support', 'report', 'appeal', 'staff'].map(k => h('button.btn.sm', { type: 'button', onclick: e => newOne(e.currentTarget, k) }, TEMPLATES[k].emoji, ' ', TEMPLATES[k].label))));

  const drawEditor = (scroll = false) => {
    const b = byId(sel);
    if (!b) { editor = null; clear(editHost, h('div.card', emptyState('No button selected', 'Make a button to start. Then add it to a panel on the Panels tab.'))); return; }
    editor = buttonEditor(b, {
      onSaved: () => drawList(),
      onDeleted: () => { sel = lib[0]?.id || null; drawList(); drawEditor(); },
      onChange: (d) => { const row = listCard.querySelector('.brow.active .brow-label'); if (row) row.replaceChildren(...[emojiNode(d.emoji), d.label || '(no text yet)'].filter(Boolean)); }
    });
    clear(editHost, editor);
    if (scroll && window.matchMedia('(max-width: 1000px)').matches) editor.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  async function newOne(btn, key) {
    if (!await confirmLeave(editor)) return;
    await busy(btn, async () => {
      const b = await createButton(key, lib.length);
      sel = b.id;
      drawList(); drawEditor(true);
      editor?.querySelector('input')?.focus({ preventScroll: true });
      toast('Button created — now add it to a panel');
    });
  }

  drawList(); drawEditor();
  clear(body, h('div.split.lib', h('div', listCard), editHost));
}

// ---------- panels list ----------
async function drawPanels(body) {
  const [panels] = await Promise.all([bot('panels.list'), loadLibrary()]);
  const channelName = (id) => state.meta.channels.find(c => c.id === id)?.name;
  const newBtn = () => h('button.btn.primary', { type: 'button', onclick: () => openEditor(body, null) }, icon('plus'), 'New panel');
  clear(body,
    h('div.row.between', { style: { marginBottom: '12px' } }, h('span.muted', `${panels.length} panel(s)`), newBtn()),
    panels.length ? panels.map(p => h('div.item',
      h('div.item-head',
        h('div', h('div.item-title', p.name),
          h('div.small.muted', `${p.buttons.length} ${p.style === 'select' ? 'dropdown option(s)' : 'button(s)'} · `,
            p.channelId ? `posted in #${channelName(p.channelId) || 'deleted channel'}` : 'not posted yet')),
        h('div.row',
          h('button.btn.sm', { type: 'button', onclick: () => openEditor(body, p) }, 'Edit'))))) :
      h('div.card', emptyState('No ticket panels yet', 'A panel is a message with buttons members click to open a private ticket.', newBtn()))
  );
}

// ---------- panel editor ----------
// A panel only decides WHICH buttons it shows, in what order, and its message.
// What a button does (text, color, questions, roles…) is edited in the Buttons tab.
function openEditor(body, existing) {
  const draft = existing ? clone(existing) : {
    name: 'Support panel', style: 'buttons', placeholder: 'Choose what you need help with…',
    embed: { title: 'Need help?', description: 'Click a button below to open a private ticket with our team.', color: '#E5432E' },
    buttonIds: []
  };
  delete draft.buttons;
  draft.embed = draft.embed || {};
  draft.buttonIds = (draft.buttonIds || []).filter(id => byId(id));
  let panelId = existing?.id || null;
  let dirty = false;
  const mark = () => { dirty = true; };
  const bind = (obj, key, el) => {
    el.addEventListener('input', () => { obj[key] = el.value; mark(); drawPreview(); });
    return el;
  };

  // ----- preview -----
  const preview = h('div');
  function drawPreview() {
    const e = draft.embed;
    const btns = draft.buttonIds.map(byId).filter(Boolean);
    clear(preview,
      messagePreview({
        embeds: [{ title: e.title, description: e.description || 'Pick an option below to open a private ticket with the team.', color: e.color, image: e.image, thumbnail: e.thumbnail, footer: e.footer }],
        buttons: draft.style === 'buttons' ? btns.map(b => ({ label: b.label || 'Open Ticket', emoji: b.emoji, style: b.style })) : [],
        select: draft.style === 'select' ? (draft.placeholder || 'Choose an option') : null
      }),
      !btns.length ? h('p.small.muted', { style: { marginTop: '8px' } }, 'No buttons on this panel yet.') : null,
      draft.style === 'select' && btns.length ? h('div.opt-list', btns.map(b => h('div.opt', emojiNode(b.emoji), b.label,
        b.description ? h('span.muted.small', ` — ${b.description}`) : null))) : null);
  }

  // ----- panel message -----
  const panelCard = h('div.card');
  function drawPanelCard() {
    clear(panelCard,
      h('h2', 'Panel message'),
      h('p.muted.small', 'The message members see in Discord.'),
      h('div.form-grid',
        field('Panel name (only staff see this)', bind(draft, 'name', textInput(draft.name, { maxlength: 60 }))),
        field('Members pick with', selectInput([{ value: 'buttons', label: 'Buttons' }, { value: 'select', label: 'Dropdown menu' }], draft.style,
          { onchange: e => { draft.style = e.target.value; mark(); drawPanelCard(); drawList(); drawPreview(); } })),
        draft.style === 'select' ? field('Dropdown placeholder', bind(draft, 'placeholder', textInput(draft.placeholder, { maxlength: 150, emoji: 'unicode' })), null, 'full') : null,
        field('Title', bind(draft.embed, 'title', textInput(draft.embed.title, { maxlength: 256 })), null, 'full'),
        field('Message', bind(draft.embed, 'description', textArea(draft.embed.description, { rows: 4, maxlength: 4000 })), 'Discord formatting works: **bold**, *italic*, lists, links.', 'full'),
        field('Color', bind(draft.embed, 'color', colorPicker(draft.embed.color || '#E5432E', { label: 'Panel color' }))),
        field('Footer', bind(draft.embed, 'footer', textInput(draft.embed.footer, { maxlength: 2048 }))),
        field('Big image URL', bind(draft.embed, 'image', textInput(draft.embed.image, { placeholder: 'https://…' }))),
        field('Small image URL', bind(draft.embed, 'thumbnail', textInput(draft.embed.thumbnail, { placeholder: 'https://…' })))
      ));
  }

  // Leave for the Buttons tab (asks first if this panel has unsaved changes).
  async function openButtons(buttonId = null) {
    if (dirty && !await confirmDialog('Leave without saving?', 'This panel has unsaved changes. Save it first, or leave and lose them.', 'Leave')) return;
    goTab('buttons', buttonId);
  }

  // ----- buttons on this panel -----
  const listCard = h('div.card');
  function drawList() {
    const rows = draft.buttonIds.map((id, i) => {
      const b = byId(id);
      const move = (dir) => {
        const j = i + dir;
        if (j < 0 || j >= draft.buttonIds.length) return;
        [draft.buttonIds[i], draft.buttonIds[j]] = [draft.buttonIds[j], draft.buttonIds[i]];
        mark(); drawList(); drawPreview();
      };
      return h('div.brow',
        h('div.brow-main', { style: { cursor: 'default' } },
          h('span.swatch', { style: { background: SWATCH[b.style || 'Primary'] } }),
          h('span.brow-text',
            h('span.brow-label', emojiNode(b.emoji), b.label || '(no text yet)'),
            h('span.brow-meta', `${qCount(b)} · ${b.prefix || 'ticket'}-#`))),
        h('button.btn.sm', { type: 'button', onclick: () => openButtons(id) }, 'Edit'),
        h('button.btn.ghost.icon-btn', { type: 'button', 'aria-label': `Move ${b.label} up`, disabled: i === 0, onclick: () => move(-1) }, icon('up')),
        h('button.btn.ghost.icon-btn', { type: 'button', 'aria-label': `Move ${b.label} down`, disabled: i === draft.buttonIds.length - 1, onclick: () => move(1) }, icon('down')),
        h('button.btn.ghost.icon-btn', { type: 'button', 'aria-label': `Take ${b.label} off this panel`, title: 'Take off this panel (stays in Buttons)', onclick: () => {
          draft.buttonIds.splice(i, 1); mark(); drawList(); drawPreview();
        } }, icon('trash')));
    });
    const available = lib.filter(b => !draft.buttonIds.includes(b.id));
    const full = draft.buttonIds.length >= 25;
    const addExisting = selectInput([{ value: '', label: available.length ? 'Add a button…' : (lib.length ? 'All your buttons are on this panel' : 'No buttons made yet') },
      ...available.map(b => ({ value: b.id, label: `${emojiText(b.emoji)}${b.label}` }))], '', {
      disabled: !available.length || full,
      onchange: e => { const id = e.target.value; if (!id) return; draft.buttonIds.push(id); mark(); drawList(); drawPreview(); }
    });
    clear(listCard,
      h('div.card-head',
        h('div', h('h2', `${draft.style === 'select' ? 'Options' : 'Buttons'} on this panel`),
          h('p.muted.small', { style: { margin: 0 } }, `${draft.buttonIds.length} of 25 · add, reorder or remove`))),
      rows.length ? h('div.blist', rows) : h('p.muted', 'No buttons on this panel yet — add one below.'),
      full ? h('p.small.muted', 'This panel has the maximum of 25.') : h('div.add-type',
        h('div', { style: { flex: '1 1 240px' } }, addExisting),
        h('button.btn', { type: 'button', onclick: () => openButtons(null) }, icon('plus'), 'Make a new button')),
      h('p.small.muted', { style: { margin: '10px 0 0' } }, 'To change what a button says or asks, use Edit (or the Buttons tab). Changes show on every panel that uses it.'));
  }

  // ----- actions -----
  const postChannel = channelSelect(existing?.channelId || '', CHANNEL_KINDS.text, { empty: '— Choose a channel —' });
  const saveBtn = h('button.btn', { type: 'button' }, 'Save');
  const postBtn = h('button.btn.primary', { type: 'button' }, existing?.messageId ? 'Save & update in Discord' : 'Save & post');
  const delBtn = existing ? h('button.btn.danger.sm', { type: 'button' }, 'Delete panel') : null;

  const doSave = async () => {
    if (!draft.buttonIds.length) throw new Error('Add at least one button to this panel');
    const saved = await bot('panels.save', { panelId, panel: draft });
    panelId = saved.id;
    draft.buttonIds = saved.buttonIds;
    dirty = false;
    return saved;
  };
  saveBtn.addEventListener('click', () => busy(saveBtn, doSave, 'Panel saved'));
  postBtn.addEventListener('click', () => busy(postBtn, async () => {
    if (!postChannel.value) throw new Error('Choose a channel to post in');
    await doSave();
    const r = await bot('panels.post', { panelId, channelId: postChannel.value });
    toast(r.updated ? 'Panel updated in Discord' : 'Panel posted in Discord');
    postBtn.textContent = 'Save & update in Discord';
  }));
  delBtn?.addEventListener('click', async () => {
    if (!await confirmDialog('Delete this panel?', 'The panel message is removed from Discord too. Your buttons stay in Buttons, and open tickets stay open.', 'Delete')) return;
    await busy(delBtn, () => bot('panels.delete', { panelId }), 'Panel deleted');
    drawPanels(body);
  });
  const back = async () => {
    if (dirty && !await confirmDialog('Leave without saving?', 'You have unsaved changes on this panel.', 'Leave')) return;
    drawPanels(body);
  };

  drawPanelCard(); drawList(); drawPreview();
  clear(body,
    h('div.row', { style: { marginBottom: '12px' } }, h('button.btn.ghost', { type: 'button', onclick: back }, icon('back'), 'All panels')),
    h('div.split.editor',
      h('div.editor-main', panelCard, listCard),
      h('div.sticky.editor-side',
        h('div.card', h('h3', 'Preview'), preview,
          h('p.small.muted', { style: { marginTop: '10px', marginBottom: 0 } }, 'Roughly how it looks in Discord.')),
        h('div.card',
          h('h3', 'Post'),
          field('Channel', postChannel, existing?.messageId ? 'Same channel = the existing message is updated in place.' : null),
          h('div.row', { style: { marginTop: '12px' } }, saveBtn, postBtn),
          delBtn ? h('div', { style: { marginTop: '16px' } }, delBtn) : null)))
  );
}

// ---------- open tickets ----------
async function drawOpen(body) {
  const tickets = await bot('tickets.list');
  // Staff open a ticket with a member (same as /ticket open)
  const openCard = h('div.card',
    h('h2', 'Open a ticket with a member'),
    h('p.muted.small', 'Makes a private ticket channel with them and your ticket staff, and DMs them a link to it.'),
    actionForm('ticket', { filter: p => p.sub === 'open', hideChannel: true }));
  if (!tickets.length) { clear(body, openCard, h('div.card', emptyState('No open tickets', 'New tickets show up here.'))); return; }
  const me = state.user?.id;
  clear(body, openCard, h('div.card', h('h2', 'Open tickets'), h('div.table-wrap', h('table',
    h('thead', h('tr', h('th', '#'), h('th', 'Type'), h('th', 'Opened by'), h('th', 'Claimed by'), h('th', 'Opened'), h('th', 'Channel'), h('th', ''))),
    h('tbody', tickets.map(t => {
      const claimCell = h('td');
      const claimBtn = h('button.btn.sm', { type: 'button' });
      const drawClaim = () => {
        clear(claimCell, t.claimedByTag ? h('span', t.claimedByTag) : h('span.muted', 'Nobody yet'));
        claimBtn.textContent = t.claimedById === me ? 'Unclaim' : t.claimedById ? 'Take over' : 'Claim';
      };
      claimBtn.addEventListener('click', () => busy(claimBtn, async () => {
        try {
          const r = await bot('tickets.claim', { channelId: t.channelId, force: Boolean(t.claimedById && t.claimedById !== me) });
          t.claimedById = r.claimedById; t.claimedByTag = r.claimedByTag;
          toast(r.claimed ? `You claimed #${t.ticketNum}` : `Unclaimed #${t.ticketNum}`);
        } catch (err) { toast(err.message, 'error'); }
      }).then(drawClaim));
      drawClaim();
      const close = h('button.btn.danger.sm', { type: 'button' }, 'Close');
      close.addEventListener('click', async () => {
        if (!await confirmDialog(`Close ticket #${t.ticketNum}?`, 'A transcript is saved and sent like a normal close, then the channel is deleted.', 'Close ticket')) return;
        const ok = await busy(close, () => bot('tickets.close', { channelId: t.channelId }), 'Ticket closed');
        if (ok !== undefined) close.closest('tr').remove();
      });
      return h('tr',
        h('td', t.ticketNum),
        h('td', h('span.badge.accent', t.type)),
        h('td', t.openerTag, t.topic ? h('div.small.muted', t.topic) : null),
        claimCell,
        h('td.muted', timeAgo(t.openedAt)),
        h('td', t.channelName ? `#${t.channelName}` : h('span.muted', 'missing')),
        h('td', h('div.row', claimBtn, close)));
    }))))));
}

// ---------- defaults ----------
async function drawDefaults(body) {
  const settings = await bot('config.get');
  const cat = channelSelect(settings['ticket-category'], CHANNEL_KINDS.category);
  const log = channelSelect(settings['ticket-log-channel'], CHANNEL_KINDS.text);
  const save = h('button.btn.primary', { type: 'button' }, 'Save');
  save.addEventListener('click', () => busy(save, () => bot('config.set', { changes: { 'ticket-category': cat.value || null, 'ticket-log-channel': log.value || null } }), 'Saved'));

  const postCh = channelSelect('', CHANNEL_KINDS.text, { empty: '— Choose a channel —' });
  const out = h('div');
  const post = h('button.btn', { type: 'button' }, 'Post built-in panel');
  post.addEventListener('click', () => busy(post, async () => {
    if (!postCh.value) throw new Error('Choose a channel');
    renderResult(out, await runQuick('panel', { sub: 'ticket', channelId: postCh.value }));
  }));

  clear(body,
    h('div.card',
      h('h2', 'Defaults'),
      h('p.muted.small', 'Used by every button that doesn\'t pick its own. Ticket staff roles are on the ', h('a', { href: `#/g/${state.guildId}/roles` }, 'Staff roles'), ' page.'),
      h('div.form-grid',
        field('Default ticket category', cat),
        field('Ticket logs channel', log, 'Each closed ticket is posted here: who was helped, who claimed and helped, and the transcript.')),
      h('div.row.end', { style: { marginTop: '12px' } }, save)),
    h('div.card',
      h('h2', 'Built-in panel'),
      h('p.muted.small', 'Forge\'s original panel: Support, Report a Bug and a confidential Report Staff button (server owner only).'),
      h('div.row', h('div', { style: { flex: '1', minWidth: '220px' } }, postCh), post),
      out)
  );
}
