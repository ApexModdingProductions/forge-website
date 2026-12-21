import { bot } from '../api.js';
import { multiRole } from '../ui.js';
import { h, add, channelSelect, roleSelect, CHANNEL_KINDS, busy } from '../ui.js';
import { runQuick, renderResult } from '../cmdform.js';
import { selectInput } from '../ui.js';
import { actionForm } from '../actions.js';

export async function render(root) {
  const settings = await bot('config.get');
  add(root, h('div.page-head', h('div', h('h1', 'Other panels'),
    h('p', 'Forge\'s ready-made button panels. Ticket panels and application panels have their own pages.'))));

  const card = (title, text, sub, extra = null, options = () => ({})) => {
    const ch = channelSelect('', CHANNEL_KINDS.text, { empty: '— Choose a channel —' });
    const out = h('div');
    const btn = h('button.btn.primary', { type: 'button' }, 'Post');
    btn.addEventListener('click', () => busy(btn, async () => {
      if (!ch.value) throw new Error('Choose a channel');
      renderResult(out, await runQuick('panel', { sub, channelId: ch.value, options: options() }));
    }));
    return h('div.card', h('h2', title), h('p.muted.small', text), extra, h('div.row', h('div', { style: { flex: '1', minWidth: '220px' } }, ch), btn), out);
  };

  const verifiedRole = multiRole(settings['verified-roles'] || [], { assignableOnly: true });
  const unverifiedRole = multiRole(settings['unverified-roles'] || [], { assignableOnly: true });
  const saveRoles = h('button.btn.sm', { type: 'button' }, 'Save roles');
  const verifyStyle = selectInput([{ value: 'normal', label: 'Normal (one click)' }, { value: 'captcha', label: 'CAPTCHA (type a code from a picture)' }], settings._verifyStyle === 'captcha' ? 'captcha' : 'normal');
  saveRoles.addEventListener('click', () => busy(saveRoles, () => bot('config.set', { changes: { 'verified-roles': verifiedRole.getValue(), 'unverified-roles': unverifiedRole.getValue() } }), 'Verification roles saved'));

  add(root, 
    card('Verification', 'A "Verify" button that gives every verified role and removes every unverified role. Normal is one click. CAPTCHA shows the member a picture with a short code to type first, which stops most bots. The style you post with becomes the server\'s style, and buttons already posted switch too.', 'verify',
      h('div.form-grid', { style: { marginBottom: '12px' } },
        h('div.field', h('span.lbl', 'Style'), verifyStyle),
        h('div.field', h('span.lbl', 'Verified roles'), verifiedRole),
        h('div.field', h('span.lbl', 'Unverified roles (given on join)'), unverifiedRole),
        h('div', saveRoles)),
      () => ({ style: verifyStyle.value })),
    h('div.card', h('h2', 'CAPTCHA settings'),
      h('p.muted.small', 'Only used when the style is CAPTCHA: how many wrong codes are allowed, what happens after the last one, and how long the code is. "Preview" shows a sample picture.'),
      actionForm('verification', { filter: (p) => ['style', 'preview', 'show'].includes(p.sub), hideChannel: true })),
    card('Info hub', 'Open Ticket, Report Bug, Suggest and Server Status buttons in one message.', 'info')
  );
}
