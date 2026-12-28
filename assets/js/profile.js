// Shared profile picture + banner editor (server page and owner page, Forge and Forge AI).
import { bot } from './api.js';
import { h, clear, busy, confirmDialog, toast, avatar as personPicture } from './ui.js';

/** Ask for an image file and return it as base64 (no resizing, so GIFs stay animated). */
function pickImage() {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp' });
    input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file) return resolve(null);
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1]);
      r.onerror = () => resolve(null);
      r.readAsDataURL(file);
    });
    input.click();
  });
}

/**
 * opts.scope: 'server' | 'global'
 * opts.get(): { avatar, banner, fallbackAvatar, fallbackBanner }
 * opts.apply(result): store the result of profile.set; opts.canEdit; opts.lockedText
 * opts.call: API function (default bot = Forge, aiBot for Forge AI); opts.name: shown in messages
 */
export function profileEditor(opts) {
  const call = opts.call || bot;
  const name = opts.name || 'Forge';
  const wrap = h('div.profile-block');
  const draw = () => {
    const p = opts.get();
    const banner = h('div.profile-banner');
    const bannerUrl = p.banner || p.fallbackBanner;
    if (bannerUrl) banner.style.backgroundImage = `url("${bannerUrl}")`;
    const avatar = h('div.profile-avatar', personPicture(p.avatar || p.fallbackAvatar, name, 72)); // letters when there is no picture

    const act = (what, label, remove) => {
      const btn = h(`button.btn.sm${remove ? '.ghost' : ''}`, { type: 'button' }, label);
      btn.addEventListener('click', async () => {
        let data = null;
        if (!remove) { data = await pickImage(); if (!data) return; }
        else if (!await confirmDialog(`Remove the ${what === 'banner' ? 'banner' : 'profile picture'}?`,
          opts.scope === 'server' ? `${name} goes back to its normal one in this server.` : `${name} goes back to the default Discord one everywhere.`, 'Remove')) return;
        busy(btn, async () => {
          try {
            opts.apply(await call('profile.set', { scope: opts.scope, what, data, ...(opts.scope === 'global' ? { guildId: null } : {}) }));
            toast(remove ? 'Removed' : 'Updated. Discord can take a minute to show it everywhere.');
            draw();
          } catch (err) { toast(err.message, 'error'); }
        });
      });
      return btn;
    };

    clear(wrap,
      h('div.profile-preview', banner, avatar),
      opts.canEdit
        ? h('div.row',
          act('avatar', 'Change picture'), act('banner', 'Change banner'),
          p.avatar ? act('avatar', 'Remove picture', true) : null,
          p.banner ? act('banner', 'Remove banner', true) : null)
        : h('p.small.muted', opts.lockedText || 'You can\'t change this.'));
  };
  draw();
  return wrap;
}
