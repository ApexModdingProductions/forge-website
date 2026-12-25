// Connecting the app, and access tokens for scripts.
import { addGoogle, isGoogleAccount } from '../account.js';
import { filesApi } from '../api.js';
import { clear, confirmDialog, errorBox, h, icon, toast } from '../ui.js';
import { fmtDate } from './shared.js';

// ---------- sign in the Forge Sync app (the app opened this page with a code) ----------
export async function connectPage(body, code) {
  let info;
  // always centered on the page, like every other sign-in card (div.passcode-wrap)
  const page = (...kids) => clear(body, h('div.passcode-wrap', h('div.card.passcode', ...kids)));
  try { info = await filesApi('applinkinfo', { code }); } catch (e) { page(h('h2', 'Sign in to Forge Sync'), errorBox(e)); return; }
  const other = async () => {
    try { await fetch('/auth/logout', { method: 'POST', headers: { 'X-Forge': '1' } }); } catch {}
    location.href = '/auth/login?switch=1&next=' + encodeURIComponent('/#/files/connect/' + code);
  };
  const ok = h('button.btn.primary.big', { type: 'button', onclick: async () => {
    ok.disabled = true;
    try { await filesApi('applinkok', { code }); page(h('h2', 'You are signed in'), h('p', `Forge Sync is signed in as ${info.user.name}. You can close this tab and go back to the app.`)); }
    catch (e) { ok.disabled = false; toast(e.message, 'error'); }
  } }, 'Sign in to Forge Sync');
  page(h('h2', 'Sign in to Forge Sync'),
    // who is signing in: a small profile box, centered
    h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', justifyContent: 'center', padding: '12px 14px', border: '1px solid var(--line)', borderRadius: 'var(--radius-sm)', textAlign: 'left' } },
      info.user.avatar ? h('img', { src: info.user.avatar, alt: '', width: 44, height: 44, style: { borderRadius: '50%', flex: '0 0 auto' } }) : h('span.fs-icon', icon('user')),
      h('div', { style: { minWidth: '0' } }, h('strong', { style: { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, info.user.name),
        h('div.small.muted', isGoogleAccount(info.user.id) ? 'Google account' : 'Discord account'))),
    h('p', { style: { margin: '4px 0 0' } }, 'Check that the Forge Sync app shows this code:'),
    h('div', { style: { fontSize: '26px', fontWeight: '700', letterSpacing: '3px', fontFamily: 'ui-monospace, monospace' } }, code),
    h('p.small.muted', { style: { margin: '0' } }, 'Only press Sign in if you just pressed Sign in in your own Forge Sync app. Never do this for a link someone sent you.'),
    ok,
    addGoogle(h('div.row', { style: { gap: '8px', flexWrap: 'wrap', justifyContent: 'center' } }, h('button.btn', { type: 'button', onclick: other }, 'Use a different Discord account')), '/#/files/connect/' + code, { big: false, label: 'Use a Google account' }));
}

// ---------- developers: Forge Sync app + access tokens ----------
export async function devPage(body, status) {
  const server = location.origin;
  const tokensBox = h('div');
  const created = h('div');
  const label = h('input', { type: 'text', placeholder: 'Name, e.g. My laptop', maxlength: 40, 'aria-label': 'Token name' });
  const code = (t) => h('pre.fs-code', t);
  const copy = async (text) => { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Copy failed, select it by hand', 'error'); } };

  async function loadTokens() {
    try {
      const r = await filesApi('tokenlist');
      clear(tokensBox, r.tokens.length
        ? h('div.table-wrap.stack', h('table', h('tbody', r.tokens.map(t => h('tr',
          h('td', h('strong', t.computer ? `${t.label} on ${t.computer}` : t.label), h('div.small.muted', `Made ${fmtDate(t.created)}`)),
          h('td.small.muted', t.lastUsed ? `Last used ${fmtDate(t.lastUsed)}${t.lastIp ? ' from ' + t.lastIp : ''}` : 'Never used'),
          h('td', h('button.btn.sm.danger', { type: 'button', onclick: async () => {
            if (!await confirmDialog('Revoke this token?', `"${t.label}" stops working right away. Computers using it will need a new token.`, 'Revoke')) return;
            try { await filesApi('tokenrevoke', { id: t.id }); toast('Revoked'); loadTokens(); } catch (err) { toast(err.message, 'error'); }
          } }, icon('trash'), 'Revoke')))))))
        : h('p.muted', 'No tokens yet.'));
    } catch (err) { clear(tokensBox, errorBox(err)); }
  }

  const make = h('button.btn.primary', { type: 'button', onclick: async () => {
    make.disabled = true;
    try {
      const r = await filesApi('tokencreate', { label: label.value });
      label.value = '';
      const cmd = `forge login ${server} ${r.token}`;
      clear(created, h('div.notice', h('strong', 'Your new token (shown once): '), h('code.big-code', r.token),
        h('p.small.muted', 'Copy it now. It works like a password for everything you can access here. Run this on your computer:'),
        code(cmd), h('button.btn.sm', { type: 'button', onclick: () => copy(cmd) }, 'Copy login command')));
      loadTokens();
    } catch (err) { toast(err.message, 'error'); }
    make.disabled = false;
  } }, icon('key'), 'Create token');

  clear(body, h('section.sp-section.sp-dev', h('div.sl-eyebrow', 'FOR DEVELOPERS'), h('h2', 'Command line and access tokens'),
    h('p.sp-sub', 'The app is all most people need. If you want to script things or sync from Mac or Linux, make a token here and use the forge command-line tool.'),
    h('div.card', h('h2', 'Make an access token'),
      h('p.muted', 'A token lets the app act as you, with only the access you already have. You can revoke it any time.'),
      h('div.row.nowrap', label, make), created,
      h('h3', { style: { marginTop: '14px' } }, 'Your tokens'), tokensBox),
    h('div.card', h('h2', 'Use the command line'),
      h('div.row', h('a.btn.sm', { href: '/downloads/forge.exe', download: 'forge.exe' }, icon('terminal'), 'forge.exe (Windows)'), h('a.btn.sm', { href: '/downloads/forge.js', download: 'forge.js' }, icon('download'), 'forge.js (Mac / Linux)')),
      code(`forge login ${server} <token>
forge spaces                    # where you can sync to
cd my-project
forge init home:my-project      # link this folder
forge push -m "first upload"    # upload (each change = a new version)
forge status                    # what changed here / there
forge pull                      # download what others changed
forge sync                      # pull then push
forge watch                     # keep syncing while you work
forge log src/app.js            # history of a file
forge restore src/app.js 3      # bring back version 3`),
      h('p.small.muted', 'Put files you never want synced in a .forgeignore file (like .gitignore). If the same file changed here and on the cloud, forge stops and tells you instead of overwriting anything; --force overrides, and nothing is lost because the overwritten version stays in the history.'))));
  loadTokens();
}
