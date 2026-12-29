// Builds a web form for any slash command from its Discord option JSON,
// runs it through the bot, and shows the bot's reply like Discord would.
import { bot, state } from './api.js';
import { markEmoji } from './emoji.js';
import { h, add, clear, field, selectInput, channelSelect, roleSelect, CHANNEL_KINDS, messagePreview, toast, errorBox, loading, avatar } from './ui.js';

const T = { SUB: 1, GROUP: 2, STRING: 3, INTEGER: 4, BOOLEAN: 5, USER: 6, CHANNEL: 7, ROLE: 8, MENTIONABLE: 9, NUMBER: 10, ATTACHMENT: 11 };

const pretty = (s) => String(s).replace(/[-_]/g, ' ');
/** The same with a capital first letter, for labels. */
const label1 = (s) => { const t = pretty(s); return t.charAt(0).toUpperCase() + t.slice(1); };

/** Member search box. Value = user ID. */
function memberInput(value = '', onchange) {
  const input = h('input', { type: 'text', value, placeholder: 'Search a member by name, or paste a user ID', autocomplete: 'off' });
  const list = h('div.pick-list.mt-sm');
  let timer;
  let picked = value;
  input.addEventListener('input', () => {
    picked = /^\d{17,20}$/.test(input.value.trim()) ? input.value.trim() : '';
    onchange?.(picked);
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2 || /^\d{17,20}$/.test(q)) { clear(list); return; }
    timer = setTimeout(async () => {
      try {
        const found = await bot('members.search', { query: q });
        clear(list, found.slice(0, 6).map(m => h('button.pick', {
          type: 'button',
          onclick: () => { picked = m.id; input.value = m.id; onchange?.(m.id); clear(list, h('div.small.muted', `Selected: ${m.name} (@${m.tag})`)); }
        }, avatar(m.avatar, m.name, 28),
          h('span.grow', h('strong', m.name), ' ', h('span.muted.small', `@${m.tag}`), m.bot ? [' ', h('span.badge', 'Bot')] : null))));
        if (!found.length) clear(list, h('div.small.muted', 'No members found'));
      } catch (err) { clear(list, h('div.small.muted', err.message)); }
    }, 300);
  });
  const wrap = h('div', input, list);
  wrap.getValue = () => picked || (/^\d{17,20}$/.test(input.value.trim()) ? input.value.trim() : '');
  return wrap;
}

function optionInput(cmd, path, opt, getAll) {
  const label = `${label1(opt.name)}${opt.required ? ' *' : ''}`;
  const hint = opt.description;
  let input;
  let get;
  switch (opt.type) {
    case T.STRING:
    case T.INTEGER:
    case T.NUMBER:
      if (opt.choices?.length) {
        input = selectInput([{ value: '', label: opt.required ? 'Choose one' : 'None' }, ...opt.choices.map(c => ({ value: c.value, label: c.name }))], '');
        get = () => input.value;
      } else if (opt.type === T.STRING) {
        const long = /reason|text|message|description|content|notes|template/.test(opt.name);
        input = markEmoji(long ? h('textarea', { rows: 3, maxlength: opt.max_length || 6000 }) : h('input', { type: 'text', maxlength: opt.max_length || 6000 }));
        if (opt.autocomplete) {
          const listId = `ac-${cmd.name}-${opt.name}-${Math.random().toString(36).slice(2, 7)}`;
          const dl = h('datalist', { id: listId });
          const text = h('input', { type: 'text', list: listId, autocomplete: 'off', placeholder: 'Start typing for suggestions' });
          text.setAttribute('list', listId);
          let t;
          const fetchChoices = () => {
            clearTimeout(t);
            t = setTimeout(async () => {
              try {
                const choices = await bot('commands.autocomplete', { command: cmd.name, group: path.group, sub: path.sub, options: getAll(), focused: { name: opt.name, value: text.value } });
                clear(dl, choices.map(c => h('option', { value: c.value }, c.name)));
              } catch {}
            }, 250);
          };
          text.addEventListener('input', fetchChoices);
          text.addEventListener('focus', fetchChoices);
          input = h('div', text, dl);
          get = () => text.value;
        } else {
          get = () => input.value;
        }
      } else {
        input = h('input', { type: 'number', step: opt.type === T.INTEGER ? 1 : 'any', min: opt.min_value, max: opt.max_value });
        get = () => input.value;
      }
      break;
    case T.BOOLEAN:
      input = selectInput([{ value: '', label: 'Not set' }, { value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }], '');
      get = () => (input.value === '' ? '' : input.value === 'true');
      break;
    case T.USER:
      input = memberInput('');
      get = () => input.getValue();
      break;
    case T.CHANNEL: {
      const kinds = opt.channel_types?.length ? opt.channel_types : CHANNEL_KINDS.all;
      input = channelSelect('', kinds, { empty: 'Choose a channel' });
      get = () => input.value;
      break;
    }
    case T.ROLE:
      input = roleSelect('', { empty: 'Choose a role' });
      get = () => input.value;
      break;
    case T.MENTIONABLE:
      input = h('input', { type: 'text', placeholder: 'User ID or role ID' });
      get = () => input.value.trim();
      break;
    case T.ATTACHMENT: {
      let file = '';
      const pick = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp' });
      const note = h('span.small.muted');
      pick.addEventListener('change', () => {
        file = '';
        const f = pick.files[0];
        if (!f) { note.textContent = ''; return; }
        if (f.size > 10 * 1024 * 1024) { note.textContent = 'That file is over 10 MB.'; pick.value = ''; return; }
        const r = new FileReader();
        r.onload = () => { file = { name: f.name, type: f.type, data: String(r.result).split(',')[1] }; note.textContent = `Ready: ${f.name}`; };
        r.readAsDataURL(f);
      });
      input = h('div.stack', pick, note);
      get = () => file;
      break;
    }
    default:
      input = h('input', { type: 'text' });
      get = () => input.value;
  }
  return { el: field(label, input, hint), get, opt };
}

/** Shows the bot's captured replies. */
export function renderResult(target, result) {
  const parts = [];
  if (result.error) parts.push(h('div.notice.danger', h('strong', 'Error: '), result.error));
  for (const r of result.replies || []) {
    parts.push(messagePreview({ content: r.content, embeds: r.embeds, components: r.components }));
    if (r.files?.length) parts.push(h('div.small.muted', `Attached: ${r.files.join(', ')}. Files are sent in Discord only.`));
  }
  if (!parts.length) parts.push(h('div.notice', 'Done. The command finished without a written reply. Check Discord for the result.'));
  clear(target, parts);
}

/**
 * The full form for one command. opts: { fixedSub, presets, defaultChannel, compact }
 */
export function commandForm(cmd, { fixedPath = null, defaultChannel = null, title = null, filter = null, hideChannel = false, presetUser = null, primary = false, hideOptions = [] } = {}) {
  const wrap = h('div.stack');
  const result = h('div');
  const opts = cmd.options || [];
  const hasSubs = opts.some(o => o.type === T.SUB || o.type === T.GROUP);

  // Flatten "group sub" choices
  const paths = [];
  if (hasSubs) {
    for (const o of opts) {
      if (o.type === T.SUB) paths.push({ group: null, sub: o.name, label: label1(o.name), desc: o.description, options: o.options || [] });
      if (o.type === T.GROUP) for (const s of o.options || []) paths.push({ group: o.name, sub: s.name, label: `${label1(o.name)}: ${pretty(s.name)}`, desc: s.description, options: s.options || [] });
    }
  } else {
    paths.push({ group: null, sub: null, label: cmd.name, desc: cmd.description, options: opts });
  }
  if (filter) {
    const kept = paths.filter(filter);
    paths.length = 0;
    paths.push(...kept);
    // Inside a group, label actions by the subcommand only ("Add", not "Auto: add").
    for (const p of paths) if (p.group && kept.every(k => k.group === p.group)) p.label = label1(p.sub);
  }

  let current = fixedPath ? paths.find(p => p.group === fixedPath.group && p.sub === fixedPath.sub) || paths[0] : paths[0];
  const formArea = h('div.stack');
  let inputs = [];
  const channelPick = channelSelect(defaultChannel || '', CHANNEL_KINDS.text, { empty: 'Default channel' });

  const collect = () => {
    const out = {};
    for (const i of inputs) {
      const v = i.get();
      if (v !== '' && v !== null && v !== undefined) out[i.opt.name] = v;
    }
    return out;
  };

  const drawForm = () => {
    inputs = current.options.filter(o => o.type !== T.SUB && o.type !== T.GROUP && !hideOptions.includes(o.name)).map(o => optionInput(cmd, current, o, collect));
    // presetUser: the form is already about one member (Members page), so its first user box is filled and hidden.
    const userInput = presetUser ? inputs.find(i => i.opt.type === T.USER) : null;
    if (userInput) { userInput.get = () => presetUser; userInput.el.hidden = true; }
    clear(formArea,
      current.desc ? h('p.muted.small', current.desc) : null,
      inputs.length ? h('div.form-grid', inputs.map(i => { i.el.classList.add(i.opt.type === T.STRING && /reason|text|message|description|notes/.test(i.opt.name) ? 'full' : 'x'); return i.el; })) : h('p.muted.small', 'This command has no options.'));
    clear(result);
  };

  if (paths.length > 1 && !fixedPath) {
    const sel = selectInput(paths.map((p, i) => ({ value: i, label: p.label })), 0, { onchange: e => { current = paths[Number(e.target.value)]; drawForm(); } });
    add(wrap, field('Action', sel));
  }
  drawForm();

  const run = h(primary ? 'button.btn.primary' : 'button.btn', { type: 'button' }, 'Run');
  run.addEventListener('click', async () => {
    const options = collect();
    const missing = current.options.filter(o => o.required && (options[o.name] === undefined));
    if (missing.length) { toast(`Fill in: ${missing.map(m => label1(m.name)).join(', ')}`, 'error'); return; }
    run.disabled = true;
    clear(result, loading('Running on the bot…'));
    try {
      const res = await bot('commands.run', { command: cmd.name, group: current.group, sub: current.sub, options, channelId: channelPick.value || null });
      renderResult(result, res);
      if (res.ok) toast(`/${cmd.name}${current.sub ? ' ' + pretty(current.sub) : ''} done`);
    } catch (err) {
      clear(result, errorBox(err));
    } finally {
      run.disabled = false;
    }
  });

  add(wrap, 
    title ? h('h3', title) : null,
    formArea,
    hideChannel ? h('div.row', run) : h('div.row.between',
      h('label.field', { style: { flex: '1', minWidth: '220px' } }, h('span.lbl', 'Run in channel'), channelPick,
        h('span.hint', 'Panels and public replies post here. Defaults to the server\'s system channel.')),
      h('div', { style: { alignSelf: 'flex-end' } }, run)),
    result
  );
  return wrap;
}

/** Load the command list once per server. */
let cache = { guildId: null, list: null };
export async function getCommands() {
  if (cache.guildId === state.guildId && cache.list) return cache.list;
  cache = { guildId: state.guildId, list: await bot('commands.list') };
  return cache.list;
}

/** Run a command directly (used by page buttons such as "Post verify panel"). */
export async function runQuick(command, { group = null, sub = null, options = {}, channelId = null } = {}) {
  return bot('commands.run', { command, group, sub, options, channelId });
}
