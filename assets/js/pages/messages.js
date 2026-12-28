import { bot } from '../api.js';
import { colorPicker } from '../color.js';
import {
  h, add, clear, field, textInput, textArea, channelSelect, switchInput, selectInput, roleSelect, roleById,
  CHANNEL_KINDS, busy, messagePreview, icon, toast, confirmDialog
} from '../ui.js';

// Discord allows up to 10 embeds on one message, 5 rows of components.
const MAX_EMBEDS = 10;
const MAX_BUTTONS = 20;
const blankEmbed = () => ({ title: '', description: '', color: '#E5432E', author: '', authorIcon: '', url: '', image: '', thumbnail: '', footer: '', footerIcon: '', timestamp: false, fields: [] });
const blankMessage = () => ({ content: '', embeds: [blankEmbed()], buttons: [], roleSelect: null, identity: { name: '', avatar: '' } });
const hasEmbed = (e) => Boolean(e.title || e.description || e.image || e.thumbnail || e.footer || e.author || e.fields.some(f => f.name && f.value));
const STYLE_OPTS = ['Primary', 'Secondary', 'Success', 'Danger'].map(v => ({ value: v, label: { Primary: 'Blue', Secondary: 'Gray', Success: 'Green', Danger: 'Red' }[v] }));

export async function render(root) {
  let msg = blankMessage();
  let current = 0;
  let editing = null; // { channelId, messageId } when a loaded message is being edited
  const preview = h('div');

  const draw = () => {
    const shown = msg.embeds.filter(hasEmbed).map(e => ({ ...e, timestamp: e.timestamp ? true : null }));
    const buttons = msg.buttons.map(b => ({ label: b.label || (b.type === 'role' ? roleById(b.roleId)?.name || 'Role' : ''), emoji: b.emoji, style: b.type === 'link' ? 'Secondary' : b.style }));
    const select = msg.roleSelect?.options?.length ? (msg.roleSelect.placeholder || 'Pick your roles') : null;
    const who = msg.identity.name ? h('div.small.muted', `Posts as "${msg.identity.name}" (webhook)`) : null;
    clear(preview, who, msg.content || shown.length || buttons.length
      ? messagePreview({ content: msg.content, embeds: shown, buttons, select })
      : h('p.muted', 'Start typing to see a preview.'));
  };
  const bind = (obj, key) => (e) => { obj[key] = e.target.value; draw(); };

  // ---------- embeds ----------
  const tabs = h('div.row', { role: 'group', 'aria-label': 'Embeds', style: { gap: 'var(--s2)' } });
  const editorHost = h('div');
  const drawTabs = () => {
    clear(tabs, msg.embeds.map((e, i) => h(`button.btn.sm${i === current ? '' : '.ghost'}`, { type: 'button', 'aria-pressed': String(i === current), onclick: () => { current = i; drawTabs(); drawEditor(); } }, `Embed ${i + 1}`)),
      msg.embeds.length < MAX_EMBEDS ? h('button.btn.sm', { type: 'button', onclick: () => { msg.embeds.push(blankEmbed()); current = msg.embeds.length - 1; drawTabs(); drawEditor(); draw(); } }, icon('plus'), 'Add embed') : null,
      msg.embeds.length > 1 ? h('button.btn.sm.danger', { type: 'button', onclick: () => { msg.embeds.splice(current, 1); current = Math.max(0, current - 1); drawTabs(); drawEditor(); draw(); } }, `Remove embed ${current + 1}`) : null);
  };

  function drawEditor() {
    if (!msg.embeds.length) msg.embeds.push(blankEmbed());
    current = Math.min(current, msg.embeds.length - 1);
    const e = msg.embeds[current];
    const fieldsHost = h('div.stack');
    const drawFields = () => {
      clear(fieldsHost, e.fields.map((f, i) => h('div.item',
        h('div.form-grid',
          field('Field name', textInput(f.name, { maxlength: 256, oninput: bind(f, 'name') })),
          h('div.row.between', { style: { alignSelf: 'end' } },
            switchInput(f.inline, v => { f.inline = v; draw(); }, 'Side by side'),
            h('button.btn.danger.sm', { type: 'button', onclick: () => { e.fields.splice(i, 1); drawFields(); draw(); } }, 'Remove')),
          field('Field text', textArea(f.value, { rows: 2, maxlength: 1024, oninput: bind(f, 'value') }), null, 'full')))));
    };
    const color = colorPicker(e.color, { label: 'Embed color' });
    color.addEventListener('input', bind(e, 'color'));
    clear(editorHost,
      h('div.form-grid',
        field('Author line', textInput(e.author, { maxlength: 256, oninput: bind(e, 'author') })),
        field('Author icon URL', textInput(e.authorIcon, { placeholder: 'https://…', oninput: bind(e, 'authorIcon') })),
        field('Title', textInput(e.title, { maxlength: 256, oninput: bind(e, 'title') }), null, 'full'),
        field('Title link', textInput(e.url, { placeholder: 'https://…', oninput: bind(e, 'url') })),
        field('Color', color),
        field('Description', textArea(e.description, { rows: 6, maxlength: 4000, oninput: bind(e, 'description') }), null, 'full'),
        field('Big image URL', textInput(e.image, { placeholder: 'https://…', oninput: bind(e, 'image') })),
        field('Small image URL', textInput(e.thumbnail, { placeholder: 'https://…', oninput: bind(e, 'thumbnail') })),
        field('Footer', textInput(e.footer, { maxlength: 2048, oninput: bind(e, 'footer') })),
        field('Footer icon URL', textInput(e.footerIcon, { placeholder: 'https://…', oninput: bind(e, 'footerIcon') })),
        h('div', { style: { alignSelf: 'end' } }, switchInput(e.timestamp, v => { e.timestamp = v; draw(); }, 'Show time'))),
      h('div.divider'),
      h('div.row.between', h('strong', 'Fields'),
        h('button.btn.sm', { type: 'button', onclick: () => { if (e.fields.length >= 25) return; e.fields.push({ name: '', value: '', inline: false }); drawFields(); } }, icon('plus'), 'Add field')),
      fieldsHost);
    drawFields();
  }

  // ---------- buttons + role dropdown ----------
  const buttonsHost = h('div.stack');
  function drawButtons() {
    const rows = msg.buttons.map((b, i) => {
      const typeSel = selectInput([{ value: 'link', label: 'Link' }, { value: 'role', label: 'Self-role' }], b.type, {
        onchange: e => { b.type = e.target.value; drawButtons(); draw(); }
      });
      return h('div.item',
        h('div.form-grid',
          field('Type', typeSel),
          h('div.row.end', { style: { alignSelf: 'end' } }, h('button.btn.danger.sm', { type: 'button', onclick: () => { msg.buttons.splice(i, 1); drawButtons(); draw(); } }, 'Remove')),
          field('Label', textInput(b.label, { maxlength: 80, oninput: bind(b, 'label') })),
          field('Emoji', textInput(b.emoji, { maxlength: 64, placeholder: '🎮 or <:name:id>', oninput: bind(b, 'emoji') })),
          b.type === 'link'
            ? field('Link', textInput(b.url, { placeholder: 'https://…', oninput: bind(b, 'url') }), null, 'full')
            : [field('Role', roleSelect(b.roleId, { empty: 'Choose a role', assignableOnly: true, onchange: v => { b.roleId = v || ''; draw(); } })),
              field('Color', selectInput(STYLE_OPTS, b.style || 'Secondary', { onchange: e => { b.style = e.target.value; draw(); } }))]));
    });
    const sel = msg.roleSelect;
    const selBox = sel
      ? h('div.item',
        h('div.row.between', h('strong', 'Role dropdown'), h('button.btn.danger.sm', { type: 'button', onclick: () => { msg.roleSelect = null; drawButtons(); draw(); } }, 'Remove dropdown')),
        h('div.form-grid',
          field('Placeholder', textInput(sel.placeholder, { maxlength: 150, oninput: bind(sel, 'placeholder') }), null, 'full'),
          field('At least', textInput(String(sel.min ?? 0), { type: 'number', min: 0, max: 25, oninput: e => { sel.min = Number(e.target.value) || 0; } })),
          field('At most', textInput(String(sel.max ?? sel.options.length), { type: 'number', min: 1, max: 25, oninput: e => { sel.max = Number(e.target.value) || 1; } }))),
        sel.options.map((o, i) => h('div.form-grid',
          field(`Role ${i + 1}`, roleSelect(o.roleId, { empty: 'Choose a role', assignableOnly: true, onchange: v => { o.roleId = v || ''; } })),
          field('Label (optional)', textInput(o.label, { maxlength: 100, oninput: bind(o, 'label') })),
          field('Emoji', textInput(o.emoji, { maxlength: 64, oninput: bind(o, 'emoji') })),
          h('div.row.end', { style: { alignSelf: 'end' } }, h('button.btn.sm', { type: 'button', onclick: () => { sel.options.splice(i, 1); drawButtons(); } }, 'Remove')))),
        sel.options.length < 25 ? h('button.btn.sm', { type: 'button', onclick: () => { sel.options.push({ roleId: '', label: '', emoji: '', description: '' }); drawButtons(); } }, icon('plus'), 'Add role') : null)
      : null;
    clear(buttonsHost, rows, selBox,
      h('div.row',
        msg.buttons.length < MAX_BUTTONS ? h('button.btn.sm', { type: 'button', onclick: () => { msg.buttons.push({ type: 'link', label: '', emoji: '', url: '', roleId: '', style: 'Secondary' }); drawButtons(); draw(); } }, icon('plus'), 'Add button') : null,
        !msg.roleSelect ? h('button.btn.sm', { type: 'button', onclick: () => { msg.roleSelect = { placeholder: 'Pick your roles', min: 0, max: 25, options: [{ roleId: '', label: '', emoji: '', description: '' }] }; drawButtons(); draw(); } }, icon('plus'), 'Add role dropdown') : null));
  }

  // ---------- identity ----------
  const idName = textInput('', { maxlength: 80, placeholder: 'Leave empty to post as Forge', oninput: e => { msg.identity.name = e.target.value; draw(); } });
  const idAvatar = textInput('', { placeholder: 'https://… (picture for the custom name)', oninput: e => { msg.identity.avatar = e.target.value; } });

  // ---------- send / load / templates ----------
  const ch = channelSelect('', CHANNEL_KINDS.text, { empty: 'Choose a channel' });
  const editNote = h('div');
  const send = h('button.btn.primary', { type: 'button' }, 'Send');
  const payload = () => ({
    content: msg.content,
    embeds: msg.embeds.filter(hasEmbed),
    buttons: msg.buttons,
    roleSelect: msg.roleSelect && msg.roleSelect.options.some(o => o.roleId) ? { ...msg.roleSelect, options: msg.roleSelect.options.filter(o => o.roleId) } : null,
    identity: msg.identity.name || msg.identity.avatar ? msg.identity : null
  });
  const drawEditNote = () => {
    send.textContent = editing ? 'Save changes' : 'Send';
    clear(editNote, editing ? h('div.notice', h('p', 'You are editing a posted message. Saving changes that message.'), h('button.btn.sm', { type: 'button', title: 'Leave the posted message as it is and send this as a new one', onclick: () => { editing = null; drawEditNote(); } }, 'Send as new')) : null);
  };
  send.addEventListener('click', () => busy(send, async () => {
    if (!ch.value) throw new Error('Choose a channel');
    const r = await bot('message.send', { channelId: ch.value, ...payload(), messageId: editing && editing.channelId === ch.value ? editing.messageId : null });
    toast(editing ? 'Message edited' : 'Message sent');
    return r;
  }));

  const loadLink = textInput('', { placeholder: 'Paste a message link' });
  const loadBtn = h('button.btn', { type: 'button' }, 'Load');
  const fill = (data) => {
    msg = {
      content: data.content || '',
      embeds: (data.embeds && data.embeds.length ? data.embeds : [blankEmbed()]).map(e => ({ ...blankEmbed(), ...e, fields: e.fields || [] })),
      buttons: (data.buttons || []).map(b => ({ label: '', emoji: '', url: '', roleId: '', style: 'Secondary', ...b })),
      roleSelect: data.roleSelect || null,
      identity: { name: data.identity?.name || '', avatar: data.identity?.avatar || '' }
    };
    current = 0;
    contentBox.value = msg.content;
    idName.value = msg.identity.name;
    idAvatar.value = msg.identity.avatar;
    drawTabs(); drawEditor(); drawButtons(); draw();
  };
  loadBtn.addEventListener('click', () => busy(loadBtn, async () => {
    const r = await bot('message.load', { link: loadLink.value.trim() });
    fill(r);
    ch.value = r.channelId;
    editing = r.editable ? { channelId: r.channelId, messageId: r.messageId } : null;
    drawEditNote();
    toast(r.editable ? 'Loaded. Changes will edit that message.' : 'Loaded a copy (Forge didn\'t post that one, so it will send a new message).');
  }));

  const tplHost = h('div.stack');
  const tplName = textInput('', { maxlength: 50, placeholder: 'Template name, like rules' });
  const saveTpl = h('button.btn', { type: 'button' }, 'Save template');
  const drawTemplates = (list) => clear(tplHost, list.length ? list.map(t => h('div.row.between',
    h('span', h('strong', t.name), t.identity?.name ? h('span.muted.small', ` as ${t.identity.name}`) : null),
    h('div.row', { style: { gap: 'var(--s2)' } },
      h('button.btn.sm', { type: 'button', onclick: () => { fill(t); editing = null; drawEditNote(); tplName.value = t.name; toast(`Loaded "${t.name}"`); } }, 'Load'),
      h('button.btn.sm.danger', { type: 'button', onclick: async () => {
        if (!await confirmDialog('Delete template?', `"${t.name}" will be deleted.`, 'Delete')) return;
        try { drawTemplates((await bot('embeds.templateDelete', { name: t.name })).templates); } catch (err) { toast(err.message, 'error'); }
      } }, 'Delete')))) : h('p.muted.small', 'No templates yet. Post them in Discord with /embed template.'));
  saveTpl.addEventListener('click', () => busy(saveTpl, async () => {
    const r = await bot('embeds.templateSave', { name: tplName.value, ...payload() });
    drawTemplates(r.templates);
    toast(`Saved "${r.name}"`);
  }));
  bot('embeds.templates').then(r => drawTemplates(r.templates)).catch(() => drawTemplates([]));

  const contentBox = textArea('', { rows: 3, maxlength: 2000 });
  contentBox.addEventListener('input', e => { msg.content = e.target.value; draw(); });

  add(root,
    h('div.page-head', h('div', h('h1', 'Send message'), h('p', 'Build a message with embeds, buttons and self-roles, and post it as Forge or under another name. Same as /embed.'))),
    h('div.split',
      h('div',
        h('div.card', h('h2', 'Edit a posted message'), h('div.row', loadLink, loadBtn), h('p.muted.small.mt-sm', 'In Discord, right-click a message and pick Copy Message Link. Works for anything Forge posted, also with a custom name. Other messages load as a copy.')),
        h('div.card', field('Text above the embeds', contentBox, 'Pings only work for people who could ping that role themselves.')),
        h('div.card', h('h2', 'Embeds'), h('p.muted.small', `Up to ${MAX_EMBEDS} on one message.`), tabs, h('div.divider'), editorHost),
        h('div.card', h('h2', 'Buttons and role dropdown'), h('p.muted.small', 'Self-role buttons give or take the role when clicked. Roles with staff powers (Administrator, Manage Server, Ban, …) can\'t be self-roles.'), buttonsHost),
        h('div.card', h('h2', 'Post as'), h('div.form-grid', field('Custom name', idName), field('Custom picture', idAvatar)), h('p.muted.small.mt-sm', 'With a custom name Forge posts through a webhook, which needs the Manage Webhooks permission.'))),
      h('div.sticky',
        h('div.card', h('h3', 'Preview'), preview),
        h('div.card', h('div.stack', field('Channel', ch), editNote, h('div', send))),
        h('div.card', h('h3', 'Templates'), h('div.row', tplName, saveTpl), h('div.divider'), tplHost)))
  );
  drawTabs();
  drawEditor();
  drawButtons();
  drawEditNote();
  draw();
}
