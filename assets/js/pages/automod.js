// Auto-mod: each filter's switch, limits and punishment, repeat offenders, and the quarantine setup.
import { bot, state } from '../api.js';
import { h, add, clear, busy, toast, switchInput, selectInput, channelSelect, roleChips, CHANNEL_KINDS, errorBox } from '../ui.js';
import { canDo } from '../access.js';

export async function render(root) {
  let data;
  try { data = await bot('automod.get'); } catch (err) {
    add(root, /Unknown action/.test(err.message) ? h('div.notice.warn', 'Forge is running an older version. Run @Forge restart, then refresh.') : errorBox(err));
    return;
  }
  const editable = canDo('settings');
  const pending = {};
  const save = h('button.btn.primary', { type: 'button' }, 'Save changes');
  const savebar = h('div.savebar', { hidden: true }, h('strong', 'Unsaved changes'), save);
  const mark = () => { savebar.hidden = !Object.keys(pending).length; };

  const input = (key) => {
    const s = data.schema[key];
    const v = data.settings[key];
    let el;
    if (s.type === 'choice') {
      el = selectInput(s.options, v, { disabled: !editable, onchange: e => { pending[key] = e.target.value; mark(); } });
    } else {
      el = h('input', { type: 'number', min: s.min, max: s.max, step: 1, value: v, disabled: !editable });
      el.addEventListener('input', () => { pending[key] = el.value; mark(); });
    }
    return h('label.field', h('span.lbl', s.label), el, s.help ? h('span.hint', s.help) : null);
  };

  const filterCard = (g) => {
    const keys = Object.keys(data.schema).filter(k => data.schema[k].group === g.key);
    const sw = g.feature ? switchInput(data.features[g.feature] !== false, async (on) => {
      try { await bot('features.set', { key: g.feature, enabled: on }); toast(`${g.name} ${on ? 'on' : 'off'}`); }
      catch (err) { toast(err.message, 'error'); }
    }) : null;
    if (sw && !editable) sw.querySelector('input')?.setAttribute('disabled', '');
    return h('div.card',
      h('div.card-head', h('h2', g.name), sw),
      g.description ? h('p.muted.small', g.description) : null,
      h('div.form-grid', keys.map(input)));
  };

  // Quarantine setup
  const q = data.quarantine;
  const qCard = h('div.card');
  const drawQ = () => {
    const talk = channelSelect(q.channelId || '', CHANNEL_KINDS.text, { empty: 'None' });
    let strip = q.stripRoles;
    const stripSw = switchInput(strip, (on) => { strip = on; });
    let ticket = Boolean(q.ticket);
    const ticketSw = switchInput(ticket, (on) => { ticket = on; });
    const switchRow = (name, desc, sw) => {
      sw.querySelector('input').setAttribute('aria-label', name);
      return h('div.setting', h('div', h('div.name', name), h('div.desc', desc)), h('div', { style: { justifySelf: 'end' } }, sw));
    };
    const go = h('button.btn', { type: 'button' }, q.roleExists ? 'Save quarantine' : 'Set up quarantine');
    const result = h('div');
    go.addEventListener('click', () => busy(go, async () => {
      try {
        const r = await bot('quarantine.setup', { roleId: q.roleExists ? q.roleId : null, channelId: talk.value || null, stripRoles: strip, ticket });
        Object.assign(q, r, { roleExists: true });
        state.meta = await bot('guild.meta').catch(() => state.meta); // the new role shows in pickers
        drawQ();
        toast(`Quarantine ready: ${r.locked} channels locked`);
        if (r.failed) add(qCard, h('div.notice.warn.small', `${r.failed} channel${r.failed === 1 ? '' : 's'} could not be locked: Forge can't see them or lacks Manage Roles there.`));
      } catch (err) { clear(result, errorBox(err)); }
    }));
    clear(qCard,
      h('div.card-head', h('h2', 'Quarantine'), h('span.badge' + (q.roleExists ? '.ok' : '.warn'), q.roleExists ? 'Ready' : 'Not set up')),
      h('p.muted.small', 'Keeps someone in the server but stops them from writing, reacting, making threads or talking in voice. Staff use it with /quarantine or on the Members page, and auto-mod can use it as a punishment. New channels are locked automatically.'),
      editable ? h('div.form-grid',
        h('div.field', h('span.lbl', 'Quarantine role'), q.roleExists ? roleChips([q.roleId]) : h('span.muted.small', 'Forge makes one when you set this up.'), h('span.hint', 'Pick your own on the ', h('a', { href: `#/g/${state.guildId}/roles` }, 'Roles page'), '.')),
        h('label.field', h('span.lbl', 'Talk-to-staff channel'), talk, h('span.hint', 'Optional: one shared channel where all quarantined members can write. You don\'t need it if you use tickets.'))) : null,
      editable ? h('div.mt', switchRow('Remove other roles', 'Takes their other roles off while they are quarantined. Recommended.', stripSw),
        switchRow('Quarantine tickets', 'Opens a private ticket with staff for each person, with the reason, and pings the Ticket Support roles. Works for /quarantine, auto-mod, anti-nuke and alt detection. Staff close it like any other ticket.', ticketSw)) : null,
      editable ? h('div.row.mt', go, h('span.small.muted', q.roleExists ? 'Saving also locks every channel again.' : 'This locks every channel for the quarantine role.')) : h('p.small.muted', 'You need the Senior or Owner role to change this.'),
      result,
      q.active ? h('p.small', `${q.active} member${q.active === 1 ? ' is' : 's are'} quarantined right now. See them on the `, h('a', { href: `#/g/${state.guildId}/moderation` }, 'Moderation page'), '.') : null);
  };
  drawQ();

  const doSave = (btn) => busy(btn, async () => {
    try {
      data.settings = await bot('automod.set', { changes: { ...pending } });
      for (const k of Object.keys(pending)) delete pending[k];
      mark();
      toast('Auto-mod settings saved');
    } catch (err) { toast(err.message, 'error'); }
  });
  save.addEventListener('click', () => doSave(save));

  add(root,
    h('div.page-head', h('div', h('h1', 'Auto-mod'), h('p', 'What Forge removes on its own, and what happens to the person. Staff and members with a Trusted role are never checked.'))),
    qCard,
    data.groups.map(filterCard),
    editable ? savebar : null);
}
