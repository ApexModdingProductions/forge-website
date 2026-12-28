// Forge AI in this server: its picture, banner and nickname here (same as Forge's Bot profile page).
import { aiBot } from '../../api.js';
import { h, clear, busy, errorBox, textInput, toast } from '../../ui.js';
import { profileEditor } from '../../profile.js';
import { pageHead } from '../form.js';

export async function render(root) {
  const card = h('div.card', h('h2', 'Profile in this server'), h('div.muted', 'Loading…'));
  clear(root, pageHead('Bot profile', 'How Forge AI looks in this server: picture, banner and nickname.'), card);

  let p;
  try { p = await aiBot('profile.get'); } catch (err) {
    clear(card, h('h2', 'Profile in this server'), /Unknown action/.test(err.message)
      ? h('div.notice.warn', 'Forge AI is running an older version. Restart it from the Owner panel (or stop.bat, then start.bat on the hosting PC), then refresh.')
      : errorBox(err));
    return;
  }

  const nick = textInput(p.server.nickname || '', { placeholder: p.username, maxlength: 32, 'aria-label': 'Nickname' });
  const saveNick = h('button.btn.primary', { type: 'button' }, 'Save nickname');
  const resetNick = h('button.btn.ghost', { type: 'button' }, 'Reset');
  const useName = h('button.btn.ghost', { type: 'button', title: `Use the AI's name: ${p.aiName}`, hidden: !p.aiName || p.aiName === p.server.nickname }, 'Use AI name');
  const doNick = (value, btn) => busy(btn, async () => {
    try {
      p = await aiBot('profile.nick', { nick: value });
      nick.value = p.server.nickname || '';
      useName.hidden = !p.aiName || p.aiName === p.server.nickname;
      toast(p.server.nickname ? 'Nickname saved' : `Nickname reset to ${p.username}`);
    } catch (err) { toast(err.message, 'error'); }
  });
  saveNick.addEventListener('click', () => doNick(nick.value.trim(), saveNick));
  resetNick.addEventListener('click', () => doNick('', resetNick));
  useName.addEventListener('click', () => doNick(p.aiName, useName));
  nick.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doNick(nick.value.trim(), saveNick); } });

  clear(card,
    h('h2', 'Profile in this server'),
    h('p.muted.small', 'Give Forge AI its own picture and banner in this server only. Other servers keep the normal look. PNG, JPG, GIF or WebP, any size Discord accepts. Discord only lets bots change these a few times an hour.'),
    profileEditor({
      scope: 'server',
      call: aiBot,
      name: 'Forge AI',
      get: () => ({ avatar: p.server.avatar, banner: p.server.banner, fallbackAvatar: p.global.avatar, fallbackBanner: p.global.banner }),
      apply: (v) => { p = v; },
      canEdit: p.canEditServer
    }),
    h('div.setting',
      h('div', h('div.name', 'Nickname'), h('div.desc', `What Discord shows as Forge AI's name in this server. Leave empty to use its normal name (${p.username}). Up to 32 characters. The name the AI calls itself is on the `, h('a', { href: location.hash.replace(/\/profile$/, '/personality') }, 'Personality'), ' page.')),
      h('div.row', h('div', { style: { flex: '1', minWidth: '200px' } }, nick), saveNick, resetNick, useName)),
    !p.canChangeNick ? h('div.notice.warn', 'Forge AI doesn\'t have the Change Nickname permission here, so Discord will refuse nickname changes until a server admin gives it that permission.') : null);
}
