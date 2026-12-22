import { bot, state } from '../api.js';
import { multiChannel } from '../ui.js';
import { h, add, channelSelect, roleSelect, CHANNEL_KINDS, textInput, multiRole, multiText, busy, field, selectInput, clear, errorBox } from '../ui.js';
import { runQuick, renderResult } from '../cmdform.js';
import { actionForm } from '../actions.js';

const GROUPS = [
  { title: 'Log channels', note: 'Where Forge posts each kind of log. Leave a log empty to turn it off.', test: f => f.type === 'channel' && /log-channel|submission|leaderboard/.test(f.name) },
  { title: 'Feature channels', note: 'Channels and categories that features use.', test: f => (f.type === 'channel' || f.type === 'voice' || f.type === 'category') && !/log-channel|submission|leaderboard/.test(f.name) },
  { title: 'Roles', note: 'Settings that use one role. Lists of roles are below, and staff roles are on the Staff roles page.', test: f => f.type === 'role' },
  { title: 'Text', note: null, test: f => f.type === 'text' && f.name !== 'welcome-message' }
];

const pretty = (s) => s.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

function kindsFor(f) {
  if (f.type === 'category') return CHANNEL_KINDS.category;
  if (f.type === 'voice' || f.name.startsWith('stats-')) return CHANNEL_KINDS.voice;
  return CHANNEL_KINDS.any;
}

// The Verify button: its style, the CAPTCHA rules, the roles, and where the panel goes. It saves by itself (not with the save bar).
function verificationCard(settings) {
  const card = h('div.card', { id: 'verification' });
  const page = (id, text) => h('a', { href: `#/g/${state.guildId}/${id}` }, text);

  function draw(d) {
    const s = { ...d.settings };
    const captcha = h('div.form-grid',
      field('Wrong codes allowed', selectInput(Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })), String(s.attempts), { onchange: e => { s.attempts = Number(e.target.value); } })),
      field('After the last wrong code', selectInput([{ value: 'wait', label: 'Wait 10 minutes, then try again' }, { value: 'kick', label: 'Kick them (they can join again)' }], s.failAction, { onchange: e => { s.failAction = e.target.value; } })),
      field('Code length', selectInput([4, 5, 6, 7, 8].map(n => ({ value: String(n), label: `${n} characters` })), String(s.length), { onchange: e => { s.length = Number(e.target.value); } })));
    const previewOut = h('div');
    const preview = h('button.btn.sm', { type: 'button' }, 'Preview the CAPTCHA');
    preview.addEventListener('click', () => busy(preview, async () => {
      const p = await bot('verification.preview', { length: s.length });
      clear(previewOut, h('img', { src: p.image, alt: 'Sample CAPTCHA', style: { display: 'block', maxWidth: '100%', marginTop: '10px', borderRadius: '8px' } }),
        h('p.muted.small', 'This is what members see. The answer here is ', h('strong', p.code), '.'));
    }));
    const captchaBox = h('div', { hidden: s.mode !== 'captcha', style: { marginTop: '12px' } }, captcha, h('div.row', { style: { marginTop: '10px' } }, preview), previewOut);
    const style = selectInput([{ value: 'normal', label: 'Button (one click)' }, ...(d.captchaReady || s.mode === 'captcha' ? [{ value: 'captcha', label: 'CAPTCHA (type a code from a picture)' }] : [])], s.mode,
      { onchange: e => { s.mode = e.target.value; captchaBox.hidden = s.mode !== 'captcha'; } });

    const verified = multiRole(settings['verified-roles'] || [], { assignableOnly: true });
    const unverified = multiRole(settings['unverified-roles'] || [], { assignableOnly: true });
    const saveAll = async () => {
      d.settings = await bot('verification.set', { changes: { mode: s.mode, attempts: s.attempts, failAction: s.failAction, length: s.length } });
      Object.assign(settings, await bot('config.set', { changes: { 'verified-roles': verified.getValue(), 'unverified-roles': unverified.getValue() } }));
    };
    const save = h('button.btn.primary', { type: 'button' }, 'Save verification');
    save.addEventListener('click', () => busy(save, saveAll, 'Verification saved'));

    const known = (state.meta.channels || []).some(c => c.id === s.panelChannel);
    const channel = channelSelect(known ? s.panelChannel : '', CHANNEL_KINDS.text, { empty: '— Choose a channel —' });
    const post = h('button.btn', { type: 'button' }, 'Post the panel');
    const postOut = h('div');
    post.addEventListener('click', () => busy(post, async () => {
      if (!channel.value) throw new Error('Choose a channel for the panel');
      if (!verified.getValue().length) throw new Error('Pick at least one verified role first');
      await saveAll();
      renderResult(postOut, await runQuick('panel', { sub: 'verify', channelId: channel.value, options: {} }));
    }));

    clear(card,
      h('div.card-head', h('h2', 'Verification'), h('span.badge' + (d.on ? '.ok' : '.warn'), d.on ? 'On' : 'Off')),
      h('p.muted.small', 'New members press a Verify button to get into the server. Choose how it works, which roles it gives, and where the button goes.'),
      d.on ? null : h('div.notice.warn', 'Verification is turned off on the ', page('features', 'Features page'), ', so the button does nothing yet.'),
      d.captchaReady ? null : h('div.notice.warn', 'CAPTCHA pictures are not available: the sharp package is missing on the bot\'s PC.'),
      h('div.form-grid',
        field('How members verify', style, 'Buttons you already posted switch as soon as you save.'),
        h('div.field', h('span.lbl', 'Verified roles'), verified, h('span.hint', 'Given when they verify.')),
        h('div.field', h('span.lbl', 'Unverified roles'), unverified, h('span.hint', 'Given when they join, taken off when they verify.'))),
      captchaBox,
      h('div.row', { style: { marginTop: '12px' } }, save),
      h('h3', { style: { marginTop: '20px' } }, 'Send the panel'),
      h('p.muted.small', known ? 'The channel you used last is already picked. Posting also saves the settings above.' : 'The channel where new members see the Verify button. Posting also saves the settings above.'),
      h('div.row', h('div', { style: { flex: '1', minWidth: '220px' } }, channel), post),
      postOut,
      h('p.muted.small', { style: { marginTop: '12px' } }, 'To also catch second accounts when people verify, turn on ', page('alts', 'Alt detection'), '.'));
  }

  bot('verification.get').then(draw).catch(err => clear(card, h('h2', 'Verification'),
    /Unknown action/.test(err.message) ? h('div.notice.warn', 'Forge is running an older version. Restart the bot (@Forge redeploy), then refresh this page.') : errorBox(err)));
  return card;
}

export async function render(root) {
  let settings = await bot('config.get');
  const meta = state.meta;
  const pending = {};
  const savebar = h('div.savebar', { hidden: true },
    h('span', h('strong', 'Unsaved changes')),
    h('div.row',
      h('button.btn', { type: 'button', onclick: () => location.reload() }, 'Discard'),
      h('button.btn.primary', { type: 'button', onclick: e => save(e.target) }, 'Save changes')));

  const mark = (rowEl, field, value) => {
    const original = settings[field] ?? null;
    const same = JSON.stringify(original) === JSON.stringify(value ?? null);
    if (same) delete pending[field]; else pending[field] = value ?? null;
    rowEl?.classList.toggle('changed', !same);
    savebar.hidden = Object.keys(pending).length === 0;
  };

  async function save(btn) {
    await busy(btn, async () => {
      settings = await bot('config.set', { changes: pending });
      for (const k of Object.keys(pending)) delete pending[k];
      root.querySelectorAll('.setting.changed').forEach(el => el.classList.remove('changed'));
      savebar.hidden = true;
    }, 'Settings saved');
  }

  const row = (f, control) => h('div.setting', h('div', h('div.name', pretty(f.name)), h('div.desc', f.description)), control);

  const sections = GROUPS.map(g => {
    const fields = meta.fields.filter(g.test);
    return h('div.card',
      h('h2', g.title),
      g.note ? h('p.muted.small', g.note) : null,
      fields.map(f => {
        let el;
        let control;
        if (f.type === 'role') control = roleSelect(settings[f.name], { onchange: v => mark(el, f.name, v) });
        else if (f.type === 'text') control = textInput(settings[f.name] || '', { placeholder: f.name === 'invite-link' ? 'https://discord.gg/…' : '', oninput: e => mark(el, f.name, e.target.value.trim() || null) });
        else control = channelSelect(settings[f.name], kindsFor(f), { onchange: v => mark(el, f.name, v) });
        el = row(f, control);
        return el;
      }));
  });

  // Auto roles + link whitelist
  // Channel & role lists (any number each). Staff role groups live on the Staff roles page.
  // Staff role groups (admin, senior, owner, trusted, ticket): same lists as the Staff roles page.
  const staffRows = (state.meta.lists || []).filter(l => l.group).map(l => {
    let row;
    row = h('div.setting', h('div', h('div.name', l.name), h('div.desc', l.description)),
      multiRole(settings[l.key] || [], { onchange: v => mark(row, l.key, v) }));
    return row;
  });

  const listRows = (state.meta.lists || []).filter(l => !l.group && !/^(un)?verified-roles$/.test(l.key)).map(l => {
    let row;
    const picker = l.kind === 'role'
      ? multiRole(settings[l.key] || [], { assignableOnly: l.assignable, onchange: v => mark(row, l.key, v) })
      : multiChannel(settings[l.key] || [], l.channels === 'voice' ? CHANNEL_KINDS.voice : CHANNEL_KINDS.posts, { onchange: v => mark(row, l.key, v) });
    row = h('div.setting', h('div', h('div.name', l.name), h('div.desc', l.description)), picker);
    return row;
  });
  let lwRow;
  lwRow = h('div.setting', h('div', h('div.name', 'Allowed websites'), h('div.desc', 'Links to these sites are never deleted by the link filter. Example: youtube.com')),
    multiText(settings['link-whitelist'] || [], { placeholder: 'example.com', onchange: v => mark(lwRow, 'link-whitelist', v) }));


  // Health check
  const checkOut = h('div');
  const checkBtn = h('button.btn', { type: 'button' }, 'Run setup check');
  checkBtn.addEventListener('click', () => busy(checkBtn, async () => {
    const res = await runQuick('config', { sub: 'check' });
    renderResult(checkOut, res);
  }));

  add(root, 
    h('div.page-head', h('div', h('h1', 'Settings'), h('p', 'The same settings as /config, with pickers instead of IDs. Changes save together.')), checkBtn),
    checkOut,
    verificationCard(settings),
    sections,
    h('div.card', h('h2', 'Staff roles'),
      h('p.muted.small', 'Who Forge treats as staff. Anyone with Administrator or Manage Server counts as staff too. Add as many roles as you like.'),
      staffRows.length ? staffRows : h('div.notice.warn', 'Forge is running an older version without these settings here. Restart the bot (@Forge redeploy) and refresh, or use the Staff roles page.')),
    h('div.card', h('h2', 'Channel & role lists'), h('p.muted.small', 'Add as many as you like. Same as /config list-add and /config list-remove.'),
      listRows.length ? listRows : h('div.notice.warn', 'Forge is running an older version without list settings. Restart the bot (@Forge redeploy) and refresh this page.')),
    h('div.card', h('h2', 'Allowed websites'), lwRow),
    h('div.card', h('h2', 'Quick setup'),
      h('p.muted.small', 'Let Forge create and connect its channels for you: log channels, member-count stats channels, or the suggestion channels. Channel name style is on the Bot profile page.'),
      actionForm('setup', { hideChannel: true })),
    savebar
  );
}
