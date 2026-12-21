// The account check members do when they press Verify in a server with alt detection: #/verify/<serverId>.
// The page reads a few basic device details; the website adds the address. Forge keeps only scrambled codes.
import { bot } from '../api.js';
import { h, add, clear, loading, errorBox, guildIcon } from '../ui.js';

async function sha(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}
const attempt = (fn) => { try { return fn(); } catch { return ''; } };

/** Things that stay the same on one device and differ between many. No fonts, plugins, location or files. */
async function deviceDetails() {
  const n = navigator, s = screen;
  const gpu = attempt(() => {
    const gl = document.createElement('canvas').getContext('webgl');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  });
  const picture = attempt(() => {
    const c = document.createElement('canvas');
    c.width = 220; c.height = 40;
    const x = c.getContext('2d');
    x.font = '18px sans-serif'; x.fillStyle = '#c42f1c'; x.fillRect(4, 4, 60, 22);
    x.fillStyle = '#146a43'; x.fillText('Forge check 🔎', 10, 24);
    return c.toDataURL();
  });
  return {
    platform: n.userAgentData?.platform || n.platform || '',
    screen: `${Math.max(s.width, s.height)}x${Math.min(s.width, s.height)}x${s.colorDepth}`,
    tz: attempt(() => Intl.DateTimeFormat().resolvedOptions().timeZone),
    langs: (n.languages || [n.language]).join(','),
    cores: n.hardwareConcurrency || '', memory: n.deviceMemory || '', touch: String(n.maxTouchPoints ?? ''),
    gpu, canvas: picture ? await sha(picture) : ''
  };
}

export async function render(root, { guildId, user, legalLinks }) {
  document.title = 'Confirm your account · Forge';
  const back = `/#/verify/${guildId}`;
  const page = h('main.center-page.apply-wrap');
  clear(root, page);
  const logo = () => h('img.apply-logo', { src: '/assets/forge-logo-128.webp', alt: '', width: 72, height: 72 });

  if (!user) {
    add(page, h('div.card.apply-login', logo(),
      h('h1', 'Confirm your account'),
      h('p.muted', 'Sign in with the Discord account you joined the server with.'),
      h('a.btn.primary.big', { href: `/auth/login?next=${encodeURIComponent(back)}` }, 'Sign in with Discord')), legalLinks());
    return;
  }

  const other = () => h('p.small', `Signed in as ${user.name}. `, h('a', { href: `/auth/login?switch=1&next=${encodeURIComponent(back)}` }, 'Use another account'));
  add(page, loading('Opening…'));
  let data;
  try { data = await bot('alt.page', { guildId }); } catch (err) {
    clear(page, h('div.card.apply-login', logo(), h('h1', 'Can\'t check this account'), h('p', err.message), other()), legalLinks());
    return;
  }

  const draw = (state) => {
    const top = data.guild.icon ? guildIcon(data.guild, 72) : logo();
    const text = {
      verified: ['You\'re verified', `Welcome to ${data.guild.name}. You can close this page and go back to Discord.`],
      review: ['Staff will take a look', `Your account needs a quick look from the staff of ${data.guild.name}. You don't have to do anything. You get in as soon as they allow it.`],
      skip: ['You don\'t need this check', `Press the Verify button in ${data.guild.name} and you get your role right away.`],
      captcha: ['Start in Discord', `Press the Verify button in ${data.guild.name} and type the code from the picture. It sends you back here after.`],
      removed: ['This account can\'t join', `${data.guild.name} doesn't allow this account. If you think that's a mistake, contact the server's staff.`]
    }[state];
    if (text) { clear(page, h('div.card.apply-login', { role: 'status' }, top, h('h1', text[0]), h('p', text[1]), state === 'verified' || state === 'removed' ? null : other()), legalLinks()); return; }

    const problem = h('div', { 'aria-live': 'polite' });
    const go = h('button.btn.primary.big', { type: 'button' }, 'Confirm my account');
    go.addEventListener('click', async () => {
      go.disabled = true; go.textContent = 'Checking…'; clear(problem);
      try {
        const r = await bot('alt.check', { guildId, device: await deviceDetails() });
        draw(r.state);
      } catch (err) { go.disabled = false; go.textContent = 'Confirm my account'; clear(problem, errorBox(err)); }
    });
    clear(page, h('div.card.apply-login', top,
      h('h1', `Join ${data.guild.name}`),
      h('p', 'This server checks for second accounts. Press the button and you get your role in Discord.'),
      go, problem, other(),
      h('details.small', h('summary', 'What gets checked?'),
        h('p', 'Your network address, a random ID for this browser, and basic device details (system, screen size, time zone, languages, processor and graphics type). Forge scrambles them right away and compares the codes with other accounts in this server only.'),
        h('p', 'Staff can see which accounts match, never your address or device details. ', h('a', { href: '/privacy', target: '_blank', rel: 'noopener' }, 'Privacy Policy')))), legalLinks());
  };
  draw(data.state);
}
