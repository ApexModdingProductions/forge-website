// Forge in this server: how it looks here (picture, banner, nickname, channel
// name style) and this server's backups.
import { bot, state } from '../api.js';
import { h, add, clear, busy, errorBox, textInput, toast } from '../ui.js';
import { profileEditor } from '../profile.js';
import { stylePicker } from '../stylepicker.js';
import { actionForm } from '../actions.js';

export async function render(root) {
  const profileCard = h('div.card', h('h2', 'Profile in this server'), h('div.muted', 'Loading…'));
  bot('profile.get').then((p) => {
    let profile = p;
    const nick = textInput(p.server.nickname || '', { placeholder: p.username, maxlength: 32, 'aria-label': 'Nickname' });
    const saveNick = h('button.btn.primary', { type: 'button' }, 'Save nickname');
    const resetNick = h('button.btn.ghost', { type: 'button' }, 'Reset');
    const doNick = (value) => busy(value === '' ? resetNick : saveNick, async () => {
      try {
        profile = await bot('profile.nick', { nick: value });
        nick.value = profile.server.nickname || '';
        toast(profile.server.nickname ? 'Nickname saved' : `Nickname reset to ${profile.username}`);
      } catch (err) { toast(err.message, 'error'); }
    });
    saveNick.addEventListener('click', () => doNick(nick.value.trim()));
    resetNick.addEventListener('click', () => doNick(''));
    nick.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doNick(nick.value.trim()); } });
    clear(profileCard,
      h('h2', 'Profile in this server'),
      h('p.muted.small', 'Give Forge its own picture and banner in this server only. Other servers keep the normal look. PNG, JPG, GIF or WebP, any size Discord accepts. Discord only lets bots change these a few times an hour.'),
      profileEditor({
        scope: 'server',
        get: () => ({ avatar: profile.server.avatar, banner: profile.server.banner, fallbackAvatar: profile.global.avatar, fallbackBanner: profile.global.banner }),
        apply: (v) => { profile = v; },
        canEdit: p.canEditServer,
        lockedText: 'You need the Senior or Owner role to change this.'
      }),
      h('div.setting',
        h('div', h('div.name', 'Nickname'), h('div.desc', `What Forge is called in this server. Leave empty to use its normal name (${p.username}). Up to 32 characters.`)),
        p.canEditServer
          ? h('div.row', h('div', { style: { flex: '1', minWidth: '200px' } }, nick), saveNick, resetNick)
          : h('p.small.muted', 'You need the Senior or Owner role to change this.')),
      p.canEditServer && !p.canChangeNick ? h('div.notice.warn', 'Forge doesn\'t have the Change Nickname permission here, so Discord will refuse nickname changes until a server admin gives it that permission.') : null);
  }).catch((err) => clear(profileCard, h('h2', 'Profile in this server'),
    /Unknown action/.test(err.message)
      ? h('div.notice.warn', 'Forge is running an older version. Restart the bot (@Forge restart) and refresh this page.')
      : errorBox(err)));

  // Channel name style (moved here from the Settings page)
  const settings = await bot('config.get');
  const pending = {};
  const saveStyle = h('button.btn.primary', { type: 'button', disabled: true }, 'Save style');
  const mark = (rowEl, field, value) => {
    const same = JSON.stringify(settings[field] ?? null) === JSON.stringify(value ?? null);
    if (same) delete pending[field]; else pending[field] = value ?? null;
    rowEl?.classList.toggle('changed', !same);
    saveStyle.disabled = Object.keys(pending).length === 0;
  };
  saveStyle.addEventListener('click', () => busy(saveStyle, async () => {
    try {
      const saved = await bot('config.set', { changes: { ...pending } });
      Object.assign(settings, saved);
      for (const k of Object.keys(pending)) delete pending[k];
      for (const el of styleCard.querySelectorAll('.changed')) el.classList.remove('changed');
      saveStyle.disabled = true;
      toast('Style saved. Use "Apply the style to existing channels" below to rename them.');
    } catch (err) { toast(err.message, 'error'); }
  }));
  const styleCard = stylePicker({ meta: state.meta, settings, mark });
  add(styleCard, h('div.row.end', { style: { marginTop: '12px' } }, saveStyle));

  add(root,
    h('div.page-head', h('div', h('h1', 'Bot profile'), h('p', 'How Forge looks in this server: picture, banner, nickname and channel name style, plus backups.'))),
    profileCard,
    styleCard,
    h('div.card',
      h('h2', 'Apply the style to existing channels'),
      h('p.muted.small', 'Renames your current channels and categories to the saved style. Turn on "preview" first to see the new names without changing anything.'),
      actionForm('style', { filter: p => p.sub === 'apply', hideChannel: true })),
    h('div.card',
      h('h2', 'Backups'),
      h('p.muted.small', 'Forge saves a snapshot of this server\'s settings and records every 12 hours. Save one now before big changes, or see the saved ones.'),
      actionForm('bot', { filter: p => p.group === 'backup', hideChannel: true }))
  );
}
