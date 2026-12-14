import { aiBot, state } from '../../api.js';
import { h, add, clear, md, toast } from '../../ui.js';
import { pageHead } from '../form.js';

const KEY = (gid) => `forgeai-chat-${gid}`;

export async function render(root) {
  const gid = state.meta.guild.id;
  let draft = null;
  try { draft = JSON.parse(sessionStorage.getItem(`forgeai-draft-${gid}`) || 'null'); } catch {}
  let history = [];
  try { history = JSON.parse(sessionStorage.getItem(KEY(gid)) || '[]'); } catch {}

  const log = h('div.chat-log', { 'aria-live': 'polite' });
  const input = h('textarea', { rows: 2, placeholder: 'Ask anything, like a member would…', 'aria-label': 'Message', maxlength: 4000 });
  const send = h('button.btn.primary', { type: 'button' }, 'Send');
  const save = () => { try { sessionStorage.setItem(KEY(gid), JSON.stringify(history.slice(-30))); } catch {} };

  const bubble = (t) => {
    const body = h('div.chat-body');
    body.innerHTML = md(t.text); // md() escapes everything first
    return h(`div.chat-msg.${t.role === 'user' ? 'me' : 'ai'}`,
      h('div.chat-who', t.role === 'user' ? state.user.name : (draft?.botName || 'Forge AI')),
      body,
      t.meta ? h('div.chat-meta', t.meta) : null);
  };
  const draw = () => {
    clear(log, history.length ? history.map(bubble) : h('div.chat-empty.muted', 'Say hi, ask about your server, or try a question members often ask.'));
    log.scrollTop = log.scrollHeight;
  };

  const ask = async () => {
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    history.push({ role: 'user', text });
    draw();
    const thinking = h('div.chat-msg.ai.pending', h('div.chat-who', draft?.botName || 'Forge AI'), h('div.chat-body', h('span.typing', h('span'), h('span'), h('span'))));
    add(log, thinking);
    log.scrollTop = log.scrollHeight;
    send.disabled = true;
    try {
      const r = await aiBot('playground.chat', { message: text, history: history.slice(0, -1).map(({ role, text: t }) => ({ role, text: t })), draft });
      history.push({ role: 'assistant', text: r.reply || '(no answer)', meta: [r.model, r.ms ? `${(r.ms / 1000).toFixed(1)} s` : null].filter(Boolean).join(' · ') });
    } catch (err) {
      history.push({ role: 'assistant', text: `⚠️ ${err.message}` });
    } finally {
      send.disabled = false;
      save();
      draw();
      input.focus();
    }
  };
  send.addEventListener('click', ask);
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); } });

  const clearBtn = h('button.btn.ghost', { type: 'button', onclick: () => { history = []; save(); draw(); } }, 'Clear chat');
  add(root, pageHead('Test chat', 'Talk to your AI with this server\'s real settings and knowledge. It can look at the server here, but never changes anything — ask in Discord for that.', clearBtn));

  if (draft) {
    const note = h('div.notice.warn', h('strong', 'Testing unsaved settings. '), 'Your Personality & goal changes are used here but not saved yet. ',
      h('button.btn.sm', { type: 'button', onclick: () => { draft = null; try { sessionStorage.removeItem(`forgeai-draft-${gid}`); } catch {} note.remove(); toast('Using the saved settings again'); } }, 'Use saved settings'));
    add(root, note);
  }

  add(root, h('div.card.chat-card', log, h('div.chat-input', input, send)));
  draw();
  input.focus();
}
