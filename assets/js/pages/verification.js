// Verification: the Verify button's style, the CAPTCHA rules, the roles, and where the panel goes (same as /verification and /panel verify).
// The members' own check page (#/verify/<serverId>) is verify.js.
import { bot, state } from '../api.js';
import { h, add, clear, busy, field, selectInput, channelSelect, multiRole, errorBox, CHANNEL_KINDS } from '../ui.js';
import { runQuick, renderResult } from '../cmdform.js';

export async function render(root) {
  const settings = await bot('config.get');
  const box = h('div');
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

    clear(box,
      d.on ? null : h('div.notice.warn', 'Verification is turned off on the ', page('features', 'Features page'), ', so the button does nothing yet.'),
      d.captchaReady ? null : h('div.notice.warn', 'CAPTCHA pictures are not available: the sharp package is missing on the bot\'s PC.'),
      h('div.card',
        h('div.card-head', h('h2', 'How it works'), h('span.badge' + (d.on ? '.ok' : '.warn'), d.on ? 'On' : 'Off')),
        h('div.form-grid',
          field('How members verify', style, 'Buttons you already posted switch as soon as you save.'),
          h('div.field', h('span.lbl', 'Verified roles'), verified, h('span.hint', 'Given when they verify.')),
          h('div.field', h('span.lbl', 'Unverified roles'), unverified, h('span.hint', 'Given when they join, taken off when they verify.'))),
        captchaBox,
        h('div.row', { style: { marginTop: '12px' } }, save)),
      h('div.card',
        h('h2', 'Send the panel'),
        h('p.muted.small', known ? 'The channel you used last is already picked. Posting also saves the settings above.' : 'The channel where new members see the Verify button. Posting also saves the settings above.'),
        h('div.row', h('div', { style: { flex: '1', minWidth: '220px' } }, channel), post),
        postOut),
      h('p.muted.small', 'To also catch second accounts when people verify, turn on ', page('alts', 'Alt detection'), '.'));
  }

  add(root,
    h('div.page-head', h('div', h('h1', 'Verification'), h('p', 'New members press a Verify button to get into the server. Choose how it works, which roles it gives, and where the button goes.'))),
    box);
  try { draw(await bot('verification.get')); } catch (err) {
    clear(box, /Unknown action/.test(err.message) ? h('div.notice.warn', 'Forge is running an older version. Restart the bot (@Forge redeploy), then refresh this page.') : errorBox(err));
  }
}
