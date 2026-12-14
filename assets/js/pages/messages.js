import { bot } from '../api.js';
import { colorPicker } from '../color.js';
import { h, add, clear, field, textInput, textArea, channelSelect, switchInput, CHANNEL_KINDS, busy, messagePreview, icon, toast } from '../ui.js';

// Discord allows up to 10 embeds on one message.
const MAX_EMBEDS = 10;
const blankEmbed = () => ({ title: '', description: '', color: '#E5432E', author: '', url: '', image: '', thumbnail: '', footer: '', timestamp: false, fields: [] });
const hasEmbed = (e) => Boolean(e.title || e.description || e.image || e.thumbnail || e.footer || e.author || e.fields.some(f => f.name && f.value));

export async function render(root) {
  const msg = { content: '', embeds: [blankEmbed()] };
  let current = 0;
  const preview = h('div');
  const draw = () => {
    const shown = msg.embeds.filter(hasEmbed).map(e => ({ ...e, timestamp: e.timestamp ? true : null }));
    clear(preview, msg.content || shown.length ? messagePreview({ content: msg.content, embeds: shown }) : h('p.muted', 'Start typing to see a preview.'));
  };
  const bind = (obj, key) => (e) => { obj[key] = e.target.value; draw(); };

  // Tabs: Embed 1, Embed 2, … plus "Add embed".
  const tabs = h('div.row', { style: { flexWrap: 'wrap', gap: '6px' } });
  const editorHost = h('div');
  const drawTabs = () => {
    clear(tabs, msg.embeds.map((e, i) => h(`button.btn.sm${i === current ? '.primary' : ''}`, { type: 'button', onclick: () => { current = i; drawTabs(); drawEditor(); } }, `Embed ${i + 1}`)),
      msg.embeds.length < MAX_EMBEDS ? h('button.btn.sm', { type: 'button', onclick: () => { msg.embeds.push(blankEmbed()); current = msg.embeds.length - 1; drawTabs(); drawEditor(); draw(); } }, icon('plus'), 'Add embed') : null,
      msg.embeds.length > 1 ? h('button.btn.sm.danger', { type: 'button', onclick: () => { msg.embeds.splice(current, 1); current = Math.max(0, current - 1); drawTabs(); drawEditor(); draw(); } }, `Remove embed ${current + 1}`) : null);
  };

  function drawEditor() {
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
        field('Color', color),
        field('Title', textInput(e.title, { maxlength: 256, oninput: bind(e, 'title') }), null, 'full'),
        field('Title link', textInput(e.url, { placeholder: 'https://…', oninput: bind(e, 'url') }), null, 'full'),
        field('Description', textArea(e.description, { rows: 6, maxlength: 4000, oninput: bind(e, 'description') }), null, 'full'),
        field('Big image URL', textInput(e.image, { placeholder: 'https://…', oninput: bind(e, 'image') })),
        field('Small image URL', textInput(e.thumbnail, { placeholder: 'https://…', oninput: bind(e, 'thumbnail') })),
        field('Footer', textInput(e.footer, { maxlength: 2048, oninput: bind(e, 'footer') })),
        h('div', { style: { alignSelf: 'end' } }, switchInput(e.timestamp, v => { e.timestamp = v; draw(); }, 'Show time'))),
      h('div.divider'),
      h('div.row.between', h('strong', 'Fields'),
        h('button.btn.sm', { type: 'button', onclick: () => { if (e.fields.length >= 25) return; e.fields.push({ name: '', value: '', inline: false }); drawFields(); } }, icon('plus'), 'Add field')),
      fieldsHost);
    drawFields();
  }

  const ch = channelSelect('', CHANNEL_KINDS.text, { empty: '— Choose a channel —' });
  const editId = textInput('', { placeholder: 'Optional: message ID to edit instead' });
  const send = h('button.btn.primary', { type: 'button' }, 'Send');
  send.addEventListener('click', () => busy(send, async () => {
    if (!ch.value) throw new Error('Choose a channel');
    const r = await bot('message.send', { channelId: ch.value, content: msg.content, embeds: msg.embeds.filter(hasEmbed), messageId: editId.value.trim() || null });
    toast(editId.value.trim() ? 'Message edited' : 'Message sent');
    return r;
  }));

  add(root,
    h('div.page-head', h('div', h('h1', 'Send a message'), h('p', `Post an announcement or rules embeds as Forge (up to ${MAX_EMBEDS} embeds on one message). You can also edit a message Forge sent earlier.`))),
    h('div.split',
      h('div',
        h('div.card', field('Text above the embeds', textArea('', { rows: 3, maxlength: 2000, oninput: bind(msg, 'content') }), 'Pings only work for people who could ping that role themselves.')),
        h('div.card', h('h2', 'Embeds'), tabs, h('div.divider'), editorHost)),
      h('div.sticky',
        h('div.card', h('h3', 'Preview'), preview),
        h('div.card', h('div.stack', field('Channel', ch), field('Edit existing', editId), h('div', send)))))
  );
  drawTabs();
  drawEditor();
  draw();
}
