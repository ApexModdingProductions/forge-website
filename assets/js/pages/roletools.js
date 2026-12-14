// Role tools: auto-roles, reaction roles and mass role changes (same as /roles).
import { bot, state } from '../api.js';
import { h, add, clear, busy, toast, confirmDialog, textInput, textArea, switchInput, roleSelect, channelSelect, CHANNEL_KINDS, field, embedPreview, emptyState, errorBox, loading } from '../ui.js';
import { actionTabs } from '../actions.js';
import { colorPicker } from '../color.js';

// Emojis the bot hands out when a role has none picked (same order as src/utils/rolePanels.js).
const AUTO = ['🔴', '🟠', '🟡', '🟢', '🔵', '🟣', '🟤', '⚫', '⚪', '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '⭐', '🔥', '🎮',
  '🟥', '🟧', '🟨', '🟩', '🟦', '🟪', '🟫', '⬛', '⬜', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟',
  ...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c => String.fromCodePoint(0x1F1E6 + c.charCodeAt(0) - 65)),
  '🍎', '🍊', '🍋', '🍉', '🍇', '🍓', '🍒', '🥝', '🍍', '🥥', '🌸', '🌻', '🌵', '🍀', '🍁', '🌙', '☀️', '⚡', '❄️', '🌈',
  '🎵', '🎨', '🎲', '🎯', '🏆', '⚽', '🏀', '🏈', '🎾', '🏐', '🚀', '✈️', '🚗', '🚲', '⛵', '🐶', '🐱', '🦊', '🐻', '🐼',
  '🐸', '🐵', '🦁', '🐯', '🐨', '🐧', '🦉', '🐢', '🐙', '🦄', '💎', '🔔', '📚', '📷', '🎧', '🎤', '🎬', '🕹️', '💡', '🔑'];
// No role limit: Discord allows 20 reactions per message, so every 20 roles become another message.
const PER_MESSAGE = 20;

// Reaction role panels: pick roles, Forge posts an embed listing emoji = role and adds the reactions.
function rolePanels() {
  const box = h('div');
  const load = async () => {
    clear(box, loading());
    try {
      const panels = await bot('rolepanels.list');
      const newBtn = h('button.btn.primary', { type: 'button', onclick: () => editor(null) }, 'New panel');
      clear(box,
        h('div.row.between', { style: { marginBottom: '10px' } }, h('p.muted.small', { style: { margin: 0 } }, 'Pick the roles, and Forge posts an embed that says which emoji gives which role, then adds the reactions for you.'), newBtn),
        panels.length ? h('div.stack', panels.map(p => {
          const del = h('button.btn.sm.danger', { type: 'button' }, 'Delete');
          del.addEventListener('click', async () => {
            if (!await confirmDialog(`Delete "${p.title}"?`, 'The panel message is deleted and its reactions stop giving roles. Members keep the roles they already have.', 'Delete')) return;
            busy(del, async () => { await bot('rolepanels.delete', { id: p.id }); toast('Panel deleted'); load(); });
          });
          return h('div.item', h('div.item-head',
            h('div', h('strong', p.title), h('div.small.muted', `${p.channelName ? `#${p.channelName}` : 'deleted channel'} · ${p.entries.length} role${p.entries.length === 1 ? '' : 's'}${p.exclusive ? ' · only one' : ''}`),
              h('div.small', p.entries.map(e => `${e.emoji} @${state.meta.roles.find(r => r.id === e.roleId)?.name || 'deleted role'}`).join('   '))),
            h('div.row', h('button.btn.sm', { type: 'button', onclick: () => editor(p) }, 'Edit'), del)));
        })) : emptyState('No panels yet', 'Make one with "New panel".'));
    } catch (err) {
      clear(box, /Unknown action/.test(err.message) ? h('div.notice.warn', 'Forge is running an older version. Run @Forge restart, then refresh.') : errorBox(err));
    }
  };

  function editor(existing) {
    const p = existing ? JSON.parse(JSON.stringify(existing)) : { title: 'Pick your roles', description: '', color: '#5865F2', channelId: '', exclusive: false, entries: [{ roleId: '', emoji: '', note: '' }] };
    const title = textInput(p.title, { maxlength: 256, oninput: e => { p.title = e.target.value; preview(); } });
    const desc = textArea(p.description, { rows: 2, maxlength: 2000, placeholder: 'Optional text above the list', oninput: e => { p.description = e.target.value; preview(); } });
    const color = colorPicker(p.color);
    color.addEventListener('change', () => { p.color = color.value; preview(); });
    const channel = channelSelect(p.channelId, CHANNEL_KINDS.text, { empty: '— Choose a channel —' });
    const only = switchInput(p.exclusive, on => { p.exclusive = on; preview(); }, 'Members can have only one role from this panel');
    const rows = h('div.stack');
    const prev = h('div');
    const addBtn = h('button.btn.sm', { type: 'button' }, '+ Add a role');

    // emojis shown in the preview: the picked one, or the one Forge will pick
    const shownEmojis = () => {
      const used = new Set(p.entries.map(e => e.emoji).filter(Boolean));
      return p.entries.map(e => { if (e.emoji) return e.emoji; const a = AUTO.find(x => !used.has(x)); used.add(a); return a; });
    };
    function preview() {
      const em = shownEmojis();
      const lines = p.entries.map((e, i) => e.roleId ? `${em[i]}  <@&${e.roleId}>${e.note ? `  ·  ${e.note}` : ''}` : null).filter(Boolean);
      const how = p.exclusive ? 'React to pick a role. You can have one at a time; picking another swaps it.' : 'React to get a role. Remove your reaction to give it back.';
      clear(prev, embedPreview({ title: p.title || 'Pick your roles', color: p.color, description: [p.description, lines.join('\n'), `*${how}*`].filter(Boolean).join('\n\n') }),
        h('div.small.muted', { style: { marginTop: '6px' } }, `Reactions: ${em.filter((x, i) => p.entries[i].roleId).join(' ')}${lines.length > PER_MESSAGE ? ` · posted as ${Math.ceil(lines.length / PER_MESSAGE)} messages (Discord allows ${PER_MESSAGE} reactions per message)` : ''}`));
    }
    function drawRows() {
      clear(rows, p.entries.map((e, i) => {
        const role = roleSelect(e.roleId, { empty: '— Choose a role —', assignableOnly: true, onchange: v => { e.roleId = v || ''; preview(); } });
        const emoji = textInput(e.emoji, { emoji: 'replace', placeholder: 'Auto', maxlength: 64, 'aria-label': 'Emoji', oninput: ev => { e.emoji = ev.target.value.trim(); preview(); } });
        emoji.addEventListener('change', () => { e.emoji = emoji.value.trim(); preview(); });
        const note = textInput(e.note, { placeholder: 'Optional note, e.g. "Pinged for events"', maxlength: 100, emoji: false, oninput: ev => { e.note = ev.target.value; preview(); } });
        const rm = h('button.btn.sm.ghost', { type: 'button', 'aria-label': 'Remove this role', disabled: p.entries.length === 1 }, '×');
        rm.addEventListener('click', () => { p.entries.splice(i, 1); drawRows(); preview(); });
        return h('div.rp-row', h('div.rp-emoji', emoji), h('div.rp-role', role), h('div.rp-note', note), rm);
      }));
    }
    addBtn.addEventListener('click', () => { p.entries.push({ roleId: '', emoji: '', note: '' }); drawRows(); preview(); });

    const result = h('div');
    const save = h('button.btn.primary', { type: 'button' }, existing ? 'Save and update the panel' : 'Post panel');
    save.addEventListener('click', () => busy(save, async () => {
      p.channelId = channel.value;
      if (!p.channelId) throw new Error('Choose a channel');
      const entries = p.entries.filter(e => e.roleId);
      if (!entries.length) throw new Error('Pick at least one role');
      const r = await bot('rolepanels.save', { panel: { ...p, entries } });
      toast(existing ? 'Panel updated' : 'Panel posted');
      clear(result, h('div.notice.ok', 'Done. ', h('a', { href: r.url, target: '_blank', rel: 'noopener' }, 'Open it in Discord'),
        r.failed?.length ? ` · Could not add these reactions: ${r.failed.join(' ')}` : ''));
      setTimeout(load, 1500);
    }));

    drawRows(); preview();
    clear(box,
      h('div.row', { style: { marginBottom: '10px' } }, h('button.btn.ghost.sm', { type: 'button', onclick: load }, '← All panels')),
      h('div.split.editor',
        h('div.editor-main.stack',
          h('div.form-grid', field('Title', title), field('Channel', channel, existing ? 'Same channel = the posted message is updated.' : null)),
          field('Description', desc),
          h('div.row', field('Color', color), only),
          h('h3', 'Roles'),
          h('p.small.muted', 'Leave the emoji on "Auto" and Forge picks one. Roles above Forge\'s highest role and bot roles can\'t be used.'),
          rows, h('div.row', addBtn),
          h('div.row', { style: { marginTop: '10px' } }, save), result),
        h('div.sticky.editor-side', h('h3', 'Preview'), prev)));
  }

  load();
  return box;
}

// Mass role changes run in the background on the bot; this shows the running (or last) one.
function massProgress() {
  const box = h('div');
  let timer = null;
  const draw = (j) => {
    if (!j) { clear(box); return; }
    const pct = j.total ? Math.round((j.done / j.total) * 100) : 100;
    const bar = h('div.progress', h('div.progress-fill'));
    bar.firstChild.style.width = `${pct}%`;
    const what = `${j.mode === 'add' ? 'Adding' : 'Removing'} @${j.roleName}${j.targetRoleName ? ` (members with @${j.targetRoleName})` : ''}`;
    const cancel = h('button.btn.sm.danger', { type: 'button' }, 'Cancel');
    cancel.addEventListener('click', async () => {
      if (!await confirmDialog('Cancel the mass role change?', 'Members already changed keep the change. The rest are left as they are.', 'Cancel it')) return;
      busy(cancel, async () => { draw(await bot('roles.massCancel')); toast('Canceled'); });
    });
    const status = { running: `${j.done} / ${j.total} done${j.failed ? ` · ${j.failed} failed` : ''}`, done: `Finished: ${j.changed} changed${j.failed ? `, ${j.failed} failed` : ''}`, cancelled: `Canceled after ${j.changed} changed`, failed: `Stopped: ${j.error || 'error'}` }[j.status];
    clear(box, h('div.notice' + (j.status === 'running' ? '' : j.status === 'done' ? '.ok' : '.warn'), { style: { marginBottom: '12px' } },
      h('div.row.between', h('strong', what), j.status === 'running' ? cancel : null),
      j.status === 'running' ? bar : null,
      h('div.small', status, ` · started by ${j.byTag}`)));
  };
  const poll = async () => {
    clearTimeout(timer);
    if (!box.isConnected && timer) return; // left the page
    try {
      const j = await bot('roles.massJob');
      draw(j);
      timer = setTimeout(poll, j?.status === 'running' ? 2000 : 5000);
    } catch { timer = setTimeout(poll, 10000); }
  };
  setTimeout(poll, 0);
  return box;
}

export async function render(root) {
  add(root,
    h('div.page-head', h('div', h('h1', 'Role tools'), h('p', 'Roles given on join, reaction roles, and adding or removing a role for many members at once. Same as /roles.'))),
    h('div.card',
      h('h2', 'Auto roles'),
      actionTabs([{ label: 'Manage', command: 'roles', filter: p => p.group === 'auto', hideChannel: true }],
        { intro: 'Roles every new member gets automatically when they join.' })),
    h('div.card',
      h('h2', 'Reaction role panels'),
      rolePanels()),
    h('div.card',
      h('h2', 'Reaction roles on any message'),
      actionTabs([{ label: 'Manage', command: 'roles', filter: p => p.group === 'reaction', hideChannel: true }],
        { intro: 'Members react to a message to get a role. Add links an emoji on a message to a role.' })),
    h('div.card',
      h('h2', 'Mass role changes'),
      massProgress(),
      actionTabs([{ label: 'Manage', command: 'roles', filter: p => p.group === 'mass', hideChannel: true }],
        { intro: 'Give or take a role from many members at once. Big servers take a few minutes: it runs in the background, and the progress shows here.' })));
}
