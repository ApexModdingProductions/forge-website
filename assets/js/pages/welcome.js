import { bot } from '../api.js';
import { actionForm } from '../actions.js';
import { h, add, clear, field, textArea, channelSelect, switchInput, CHANNEL_KINDS, busy, messagePreview, toast } from '../ui.js';
import { runQuick, renderResult } from '../cmdform.js';

export async function render(root) {
  const settings = await bot('config.get');
  const off = settings.features || {};
  let message = settings['welcome-message'] || '';
  const preview = h('div');
  const draw = () => clear(preview, messagePreview({
    content: message.replace(/\{count\}/g, '128').replace(/\{ordinal\}/g, '128th')
  }));
  const ch = channelSelect(settings['welcome-channel'], CHANNEL_KINDS.text);
  const text = textArea(message, { rows: 4, maxlength: 2000, oninput: e => { message = e.target.value; draw(); } });
  const save = h('button.btn.primary', { type: 'button' }, 'Save');
  save.addEventListener('click', () => busy(save, () => bot('config.set', { changes: { 'welcome-channel': ch.value || null, 'welcome-message': message.trim() || null } }), 'Welcome settings saved'));

  const out = h('div');
  const test = h('button.btn', { type: 'button', title: 'Posts a test welcome message in Discord' }, 'Send test');
  test.addEventListener('click', () => busy(test, async () => renderResult(out, await runQuick('welcome', { sub: 'test', channelId: ch.value || null }))));

  const feature = (key, label) => switchInput(off[key] !== false, async on => {
    try { await bot('features.set', { key, enabled: on }); toast(`${label} ${on ? 'on' : 'off'}`); } catch (err) { toast(err.message, 'error'); }
  }, label);

  draw();
  add(root, 
    h('div.page-head', h('div', h('h1', 'Welcome'), h('p', 'The message (and picture card) new members get when they join.'))),
    h('div.split',
      h('div.card',
        h('div.stack',
          h('div.row', feature('welcome', 'Welcome messages'), feature('welcome-card', 'Picture card')),
          field('Channel', ch),
          field('Message', text, '{member} is the new member, {count} is the member count, and {ordinal} is the count like "42nd".'),
          h('div.row', save, test),
          h('h3.mt', 'Card background'),
          actionForm('welcome', { filter: p => p.sub === 'banner' || p.sub === 'banner-reset', hideChannel: true }))),
      h('div.sticky', h('div.card', h('h3', 'Preview'), preview), out))
  );
}
