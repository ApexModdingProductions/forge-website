// A content creator's own page (#/creator/<serverId>): link Twitch and YouTube so Forge posts their streams and videos.
import { bot } from '../api.js';
import { h, add, clear, loading, errorBox, busy, icon, toast, textInput } from '../ui.js';

const NAMES = { twitch: 'Twitch', youtube: 'YouTube' };

export async function render(root, { guildId, query, user, legalLinks }) {
  const back = `/#/creator/${guildId}`;
  const page = h('main.center-page.apply-wrap');
  clear(root, page);
  document.title = 'Content creators · Forge';

  if (!user) {
    add(page, h('div.card.apply-login',
      h('img.apply-logo', { src: '/assets/forge-logo-128.webp', alt: '', width: 72, height: 72 }),
      h('h1', 'Link your channels'),
      h('p.muted', 'Log in with Discord so Forge knows whose channel it is. Forge only reads your Discord name and picture.'),
      h('a.btn.primary.big', { href: `/auth/login?next=${encodeURIComponent(back)}` }, 'Log in with Discord')),
      legalLinks());
    return;
  }

  // What happened on Discord's page ("Use my Discord connections"), then a clean address.
  const get = (k) => String((query && (query.get ? query.get(k) : query[k])) || '');
  const linked = get('linked'), problem = get('problem');
  if (linked || problem) history.replaceState(null, '', `#/creator/${guildId}`);

  add(page, loading('Loading…'));
  let data;
  try { data = await bot('creator.get', { guildId }); } catch (err) {
    clear(page, errorBox(err), h('p', h('a', { href: '/#/servers' }, 'Go to the dashboard')));
    return;
  }

  function accountCard(type) {
    const a = data.accounts.find(x => x.type === type);
    const what = type === 'twitch' ? 'your streams when you go live, and new uploads and highlights' : 'your new videos';
    if (a) {
      const off = h('button.btn.danger', { type: 'button' }, 'Unlink');
      off.addEventListener('click', () => busy(off, async () => { data = await bot('creator.unlink', { guildId, platform: type }); draw(); }, `${NAMES[type]} unlinked`));
      return h('section.card',
        h('h2', NAMES[type]),
        h('p', h('a', { href: a.url, target: '_blank', rel: 'noopener' }, a.name), ' ', h('span.badge' + (a.verified ? '.ok' : ''), a.verified ? 'Confirmed by Discord' : 'Linked'), a.live ? h('span.badge.accent', 'Live now') : null),
        a.problem ? h('div.notice', a.problem) : null,
        h('div.row', off));
    }
    const input = textInput('', { placeholder: type === 'twitch' ? 'Your Twitch name or link' : 'Your @handle or channel link', maxlength: 200, 'aria-label': `Your ${NAMES[type]} channel` });
    const go = h('button.btn.primary', { type: 'submit' }, 'Link');
    const blocked = type === 'twitch' && !data.twitchReady;
    return h('section.card',
      h('h2', NAMES[type]),
      h('p.muted.small', `Forge posts ${what}.`),
      blocked ? h('div.notice', 'Twitch is not connected to Forge yet, so typing a name does not work. You can still link it from your Discord profile above.') : h('form.row', { style: { flexWrap: 'wrap' }, onsubmit: (e) => {
        e.preventDefault();
        busy(go, async () => { data = await bot('creator.link', { guildId, platform: type, channel: input.value }); draw(); }, `${NAMES[type]} linked`);
      } }, input, go));
  }

  function draw() {
    document.title = `Content creators · ${data.guild.name}`;
    const roles = data.roles.join(' or ') || 'content creator';
    const status = !data.ready ? 'Staff have not finished setting this up yet. You can link now, and posts start once they do.'
      : !data.enabled ? 'Staff have turned content creator posts off for now.'
        : !data.me.hasRole ? `You need the ${roles} role. ${data.me.canLink ? 'You can link as staff, but nothing is posted without the role.' : 'Ask staff for it, then come back.'}`
          : `Forge posts in ${data.channel ? '#' + data.channel : 'the creator channel'} by itself. It checks every 5 minutes, and old videos are never posted.`;
    clear(page,
      h('div.page-head', h('div', h('h1', 'Link your channels'), h('p', `${data.guild.name} · signed in as ${data.me.name}`))),
      linked ? h('div.notice', h('strong', 'Linked: '), linked) : null,
      problem ? h('div.notice', problem) : null,
      h('div.card', h('p', { style: { margin: 0 } }, status)),
      data.me.canLink ? h('section.card',
        h('h2', 'Use my Discord connections'),
        h('p.muted.small', 'Already have Twitch or YouTube on your Discord profile? Discord asks once if Forge may see your connections. Forge keeps your Twitch and YouTube channel and nothing else, and leaves hidden ones alone.'),
        h('div.row', h('a.btn.primary', { href: `/auth/login?connections=${guildId}&next=${encodeURIComponent(back)}` }, icon('link'), 'Link from Discord'))) : null,
      data.me.canLink || data.accounts.length ? [accountCard('twitch'), accountCard('youtube')].filter((c, i) => data.me.canLink || data.accounts.some(a => a.type === ['twitch', 'youtube'][i])) : null,
      legalLinks());
  }
  draw();
}
