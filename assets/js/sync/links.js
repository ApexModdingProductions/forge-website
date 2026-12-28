// What people see when they open a share link (#/s/<token>).
import { discordButton, withHomeUp } from '../account.js';
import { filesApi } from '../api.js';
import { ownerButton } from '../botkit.js';
import { clear, errorBox, h, icon, loading, whenText } from '../ui.js';
import { fmtSize } from './shared.js';

// A link to one file: shows the file, asks for the passcode if needed, then offers the download.
async function renderFileLink(body, token, info) {
  const dlHref = `/files/f/${encodeURIComponent(token)}`;
  const size = fmtSize(info.size);
  const card = (unlocked) => {
    const input = h('input', { type: 'text', autocomplete: 'off', placeholder: 'Passcode', 'aria-label': 'Passcode', maxlength: 100 });
    const msg = h('div.notice.danger', { hidden: true, role: 'alert' });
    const btn = h('button.btn.primary.big', { type: 'submit' }, icon('key'), 'Unlock');
    if (unlocked) return h('div.card.passcode', h('h2', info.name), h('p.muted', `${size}${info.by ? ', shared by ' + info.by : ''}.${info.expires ? ' The link expires ' + whenText(info.expires, { future: true }) + '.' : ''}`),
      h('a.btn.primary.big', { href: dlHref }, icon('download'), 'Download'));
    return h('form.card.passcode', {
      onsubmit: async (e) => {
        e.preventDefault(); msg.hidden = true; btn.disabled = true;
        try { await filesApi('flinkunlock', { token, code: input.value }); clear(body, h('div.passcode-wrap', card(true))); return; } catch (err) { msg.textContent = err.message; msg.hidden = false; input.select(); }
        btn.disabled = false;
      }
    }, h('h2', `"${info.name}" is shared with you`), h('p.muted', `${size}${info.by ? ', shared by ' + info.by : ''}. Enter the passcode they gave you.`), msg, input, btn);
  };
  clear(body, h('div.passcode-wrap', card(info.unlocked)));
}

// ---------- a share link: #/s/<token> ----------
export async function renderLink(app, ctx) {
  const token = ctx.token;
  document.title = 'Shared with you · Forge';
  const body = h('div', loading('Opening the link…'));
  // Same top bar as the rest of Forge Sync. Someone opening a link may not have an account, so it offers the Forge Sync page.
  clear(app, h('main.fs-shell.fs-link',
    h('header.fs-top',
      withHomeUp(h('a.brand', { href: '#/sync' }, h('img', { src: '/assets/forge-mark.svg', alt: '', width: 32, height: 32 }), 'Forge Sync')),
      h('div.fs-top-right', ownerButton(), discordButton(), h('a.btn.sm', { href: '#/sync' }, 'About Forge Sync'))),
    h('div.fs-main', h('div.fs-page', body), ctx.legalLinks())));
  let info;
  try { info = await filesApi('linkinfo', { token }); } catch (err) {
    if (err.status === 404) {
      try { return renderFileLink(body, token, await filesApi('flinkinfo', { token })); } catch (e2) { if (e2.status !== 404) err = e2; }
    }
    clear(body, h('div.passcode-wrap', h('div.card.empty.link-dead', h('span.product-icon', icon('lock')), h('h3', 'This link does not work'), h('p', err.message),
      h('p.small.muted', 'Ask the person who sent it for a new link.'))));
    return;
  }
  const open = () => { location.hash = `#/files/${encodeURIComponent(info.shareId)}`; };
  if (info.unlocked) return open();
  const go = async (code) => { await filesApi('linkunlock', { token, code }); open(); };
  if (!info.needsPass) { try { await go(''); } catch (err) { clear(body, errorBox(err)); } return; }
  const input = h('input', { type: 'password', autocomplete: 'off', placeholder: 'Passcode', 'aria-label': 'Passcode', maxlength: 100 });
  const msg = h('div.notice.danger', { hidden: true, role: 'alert' });
  const btn = h('button.btn.primary.big', { type: 'submit' }, icon('key'), 'Open');
  clear(body, h('div.passcode-wrap', h('form.card.passcode', {
    onsubmit: async (e) => {
      e.preventDefault(); msg.hidden = true; btn.disabled = true;
      try { await go(input.value); return; } catch (err) { msg.textContent = err.message; msg.hidden = false; input.select(); }
      btn.disabled = false;
    }
  }, h('h2', `"${info.name}" is shared with you`), h('p.muted', `${info.by ? 'Shared by ' + info.by + '. ' : ''}Enter the passcode they gave you.`), msg, input, btn)));
  input.focus();
}
