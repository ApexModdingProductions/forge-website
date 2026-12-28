// The welcome page (forgedashboard.org), the Discord bots landing page (bots.forgedashboard.org)
// and the "Which of your bots can Forge replace?" checker page (#/replace).
// Both are public: they tell people what Forge is and send them to the right place.
import { h, clear, icon, logo } from '../ui.js';
import { state } from '../api.js';
import { discordButton, discordMark, accountMenu, withHomeUp } from '../account.js';
import { BOTS, BOT_ORDER, botInfo, inviteFor, ownerButton } from '../botkit.js';
import { BRAND_NAMES, hostKind, siteUrl } from '../sites.js';
import { KNOWN_BOTS, matchBots } from './replaces.js';

// The checker page, on the bots site once its address is live.
const REPLACE_URL = () => siteUrl('bots', '#/replace');
// My servers: pick a server and set up its bots (signed out: sign in first).
const serversButton = (cls = '', red = '.primary') => (state.user
  ? h(`a.btn${red}${cls}`, { href: siteUrl('bots', '#/servers') }, discordMark(18), 'My servers')
  : h(`a.btn${red}${cls}`, { href: login('/#/servers') }, icon('user'), 'Get started'));
// Sign in (Discord; the Forge Sync sign-in also offers Google), then back to `next`.
const login = (next) => `#/signin?next=${encodeURIComponent(next)}`;
const jump = (id) => (e) => { e.preventDefault(); const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
const checks = (list) => h('ul.wl-list', list.map((t) => h('li', icon('check'), h('span', t))));

/** The top bar both pages share: logo left, the products in the middle, Discord and sign-in on the right. */
function topBar(kind, links, home = siteUrl('main')) {
  const u = state.user;
  const onBots = hostKind() === 'bots';
  return h('header.sp-nav',
    withHomeUp(h('a.brand', { href: home }, logo(kind, 32), BRAND_NAMES[kind])),
    h('nav.sp-links', links),
    ownerButton(),
    discordButton(),
    ...(u ? [onBots ? h('a.btn.sm.my-servers-link', { href: '#/servers' }, 'My servers') : null, accountMenu(u)]
      : [h('a.btn.sm', { href: login(onBots ? '/#/servers' : '/#/') }, 'Sign in')]));
}

// ---------- forgedashboard.org: what Forge is ----------
export function renderWelcome(app, { query, legalLinks }) {
  document.title = 'Forge Development · Discord bots, file storage and project sync';
  const msg = query && query.get('login') === 'failed' ? 'The sign-in didn\'t finish. Please try again.'
    : query && query.get('login') === 'canceled' ? 'You canceled the sign-in.' : null;
  const u = state.user;
  const product = ({ id, ic, tone, name, tag, text, points, href, cta, more, wide }) => h('article.wl-product' + (wide ? '.wide' : ''), { 'data-tone': tone, id },
    h('div.wl-product-head', h('span.wl-ic', ic), h('div', h('h3', name), h('div.wl-tag', tag))),
    h('p', text), checks(points),
    h('div.wl-actions', h('a.btn', { href }, cta), more || null));
  clear(app, h('main.sales-page.wl',
    topBar('development', [
      h('a', { href: siteUrl('bots') }, 'Discord bots'), h('a', { href: siteUrl('sync', '#/files') }, 'Files'),
      h('a', { href: siteUrl('sync') }, 'Forge Sync'), h('a', { href: siteUrl('games') }, 'Games'), h('a', { href: '/docs' }, 'Docs')]),
    msg ? h('div.notice.warn.mt', msg) : null,
    u ? h('div.wl-back', h('span', 'Welcome back, ', h('b', u.name), '.'),
      h('a', { href: siteUrl('bots', '#/servers') }, 'My servers'), h('a', { href: siteUrl('sync', '#/files') }, 'Your files'), h('a', { href: siteUrl('games') }, 'Play')) : null,

    h('section.sp-hero.wl-hero.with-shot',
      h('div',
        h('h1', 'Tools for your community'),
        h('p.sp-lead', 'We make Discord bots, online file storage, and an app that keeps a team\'s project files in sync. There are games for your members too.'),
        h('div.wl-cta',
          h('a.btn.primary.big', { href: '#products', onclick: jump('products') }, 'See everything'),
          h('a.btn.big', { href: siteUrl('bots') }, discordMark(18), 'Discord bots')),
        h('p.small.muted', 'It\'s free to start. You sign in with Discord.')),
      logo('development', 288, '.sp-mark')),

    h('section.sp-section#products',
      h('h2', 'Pick what you need'),
      h('p.sp-sub', 'They all work on their own, so you can start with one and add the rest later.'),
      h('div.wl-products',
        product({ id: 'bots', tone: 'discord', ic: logo('bots', 48), name: 'Forge Bots', tag: 'For server owners and staff',
          text: 'Three bots that can take over from most of the others in your server. You set them up here on the website, so there are no commands to memorize.',
          points: ['Forge handles moderation, tickets, applications, logs and welcome messages',
            'Forge AI answers questions about your server and can build channels and roles for you',
            'Forge Games adds an economy, casino games, levels and giveaways'],
          href: siteUrl('bots'), cta: 'See the bots', more: h('a.btn', { href: REPLACE_URL() }, 'What it replaces') }),
        product({ id: 'files', tone: 'files', ic: icon('folder'), name: 'Forge Files', tag: 'For developers and creators',
          text: 'Online storage that works in your browser. Upload your files, open them from any device, and send people a link.',
          points: ['Upload files or whole folders from a PC or a phone', 'Share by link or with certain people, with a passcode if you want one', 'Upload a file again and the last few versions are kept'],
          href: siteUrl('sync', '#/files'), cta: u ? 'Open files' : 'Try it' }),
        product({ id: 'sync', tone: 'sync', ic: logo('sync', 48), name: 'Forge Sync', tag: 'For game, mod and video teams',
          text: 'Everyone on your team has the same project folder on their PC. When someone saves a file, the others get it about a second later.',
          points: ['Lock a file while you work on it, so nobody saves over you', 'Keep projects on GitHub, Google Drive or the Forge server', 'Ready-made setups for Enfusion, Unreal, Unity, Godot, Premiere and more', 'Back up any folder, encrypted if you like'],
          href: siteUrl('sync'), cta: 'See Forge Sync' }),
        product({ id: 'games', tone: 'games', ic: icon('cards'), name: 'Forge Games', tag: 'For members',
          text: 'Check your wallet, play and shop in your browser, for every server you\'re in that has Forge Games.',
          points: ['Blackjack, slots, roulette, dice and more', 'Shop, items and jobs', 'Leaderboards and giveaways'],
          href: siteUrl('games'), cta: 'Play now', wide: true }))),

    h('section.sp-section',
      h('div.wl-why',
        h('div', h('h2', 'Why we built it'),
          h('p', 'Forge started in game modding. We had big Discord servers, a team spread across time zones, and projects with thousands of large files. We were getting by with a dozen bots and a shared drive that kept letting us down, so we started making our own tools.'),
          h('p', 'We still use them every day. The bots are free, there are no ads, and we don\'t sell your data or use it to train AI.')),
        h('ul.sp-checks', ['One account for everything', 'All the settings are on this website', 'Free bots and a free Forge Sync plan', 'Help from the people who make it, on Discord']
          .map((t) => h('li', icon('check'), h('span', t)))))),

    h('section.sp-final',
      h('h2', 'Where do you want to start?'),
      h('div.wl-cta', h('a.btn.primary.big', { href: siteUrl('bots') }, discordMark(18), 'Discord bots'), h('a.btn.big', { href: siteUrl('sync', '#/files') }, icon('folder'), 'Forge Files'), h('a.btn.big', { href: siteUrl('sync') }, icon('sync'), 'Forge Sync'), h('a.btn.big', { href: siteUrl('games') }, icon('cards'), 'Forge Games'))),
    legalLinks()));
}

// ---------- bots.forgedashboard.org: the three bots and "what can Forge replace?" ----------
const BOT_PAGES = {
  utility: {
    tag: 'Moderation, security, tickets and logs',
    groups: [
      ['Moderation', ['Ban, kick, timeout, warn and timed bans', 'Every action saved as a case with history', 'Purge, lockdown and quarantine', 'Bans and kicks done in Discord itself become cases too']],
      ['Auto-mod and security', ['Spam, mass-mention, invite-link and link filters', 'Anti-nuke: stops anyone who mass-deletes, mass-bans or adds bots', 'Join gate and raid guard for brand-new accounts', 'Verification button and honeypot spam traps']],
      ['Tickets and applications', ['Ticket panels with categories and transcripts', 'Applications with your own questions', 'Suggestions with voting and staff answers']],
      ['New members', ['Welcome and leave messages with a welcome card', 'Auto roles and reaction roles', 'Invite tracking with fake and left invites, rewards and a leaderboard']],
      ['Logging', ['Messages, members, joins and leaves', 'Server, voice and boost changes', 'Every staff command and moderation case']],
      ['Community tools', ['YouTube, Twitch, Reddit, Bluesky and RSS feeds', 'Temp voice lounges and live member counters', 'Custom commands, auto replies, scheduled and sticky messages', 'Embeds, reminders, time zones, reputation and quote pictures']],
    ]
  },
  ai: {
    tag: 'An AI that knows your server',
    groups: [
      ['Talks to your members', ['Answers questions in your channels, with the personality you pick', 'Knows your rules, FAQ and server info', 'Stays quiet where you tell it to']],
      ['Works for your staff', ['Builds channels, categories and roles when you ask', 'Makes polls, threads and Discord events', 'Runs automations you describe in plain words']],
      ['You stay in control', ['Choose who can use it and where', 'Staff-only tools need staff', 'Set it all up on this website']],
    ]
  },
  games: {
    tag: 'Economy, casino games and levels',
    groups: [
      ['Economy', ['Wallet and bank', 'Work, daily and weekly rewards, crime and rob, fishing and hunting', 'Jobs, items and a shop you stock yourself']],
      ['Games', ['Blackjack, slots, roulette, coin flip, dice and the wheel', 'Bets and leaderboards']],
      ['Levels and giveaways', ['Levels from chatting and voice, rank cards, level-up messages and level role rewards', 'Giveaways with timers and rerolls']],
      ['A dashboard for players', ['Members play and check their wallet on games.forgedashboard.org', 'Staff set limits, prices and features from this website']],
    ]
  },
};

export function renderBotsLanding(app, { legalLinks }) {
  document.title = 'Forge Bots · Forge, Forge AI and Forge Games for Discord';
  const botSection = (key) => {
    const b = BOTS[key]; const p = BOT_PAGES[key];
    const invite = h('a.btn', { target: '_blank', rel: 'noopener', hidden: true }, discordMark(16), 'Add to Discord');
    botInfo(key).then((info) => { const url = inviteFor(info); if (url) { invite.href = url; invite.hidden = false; } });
    return h('section.sp-section.wl-bot', { id: key },
      h('div.wl-bot-head', h('span.wl-ic', icon(b.icon)), h('div', h('h2', b.name), h('p.wl-tag', p.tag)), h('div.wl-actions', invite)),
      h('div.wl-groups', p.groups.map(([title, items]) => h('div.wl-group', h('h3', title), checks(items)))));
  };
  clear(app, h('main.sales-page.wl',
    topBar('bots', [
      h('a', { href: REPLACE_URL() }, 'Replace a bot'), h('a', { href: siteUrl('games') }, 'Games'), h('a', { href: '/docs' }, 'Docs')], siteUrl('bots')),
    h('section.sp-hero.wl-hero.with-shot',
      h('div',
        h('h1', 'Bots for your server'),
        h('p.sp-lead', 'Forge moderates, runs your tickets and keeps logs. Forge AI answers questions about your server. Forge Games gives your members something to play. Add one or all three, and set them up here.'),
        h('div.wl-cta',
          serversButton('.big'),
          h('a.btn.big', { href: REPLACE_URL() }, 'What they replace'))),
      h('img.sp-shot', { src: '/assets/shot-bots.webp', alt: 'The Forge dashboard with the members, tickets and recent moderation cases of a server', width: 1200, height: 760 })),
    BOT_ORDER.map(botSection),
    h('section.sp-section.wl-replace#replace',
      h('h2', 'Replace your other bots'),
      h('p.sp-sub', 'List the bots in your server and see which ones Forge can replace, which Forge bots you need, and which to keep.'),
      h('div.wl-cta', h('a.btn.big', { href: REPLACE_URL() }, 'Check your bots'))),
    h('section.sp-final',
      h('h2', 'Add them to your server'),
      h('div.wl-cta', serversButton('.big', ''), h('a.btn.big', { href: '/docs' }, 'Read the docs'))),
    legalLinks()));
}

// ---------- What can Forge replace? (its own page: #/replace, linked from the bots and welcome pages) ----------
export function renderReplace(app, { legalLinks }) {
  document.title = 'Replace your other bots · Forge';
  const result = h('div.wl-results');
  const input = h('textarea.wl-input', { rows: 4, placeholder: 'MEE6, Dyno, Ticket Tool, Carl-bot…', 'aria-label': 'The bots in your server', spellcheck: false });
  // Can replace: Forge does what people use that bot for (all of it, or everything but a few extras).
  // Keep: it has features the Forge bots don't have, so the server still needs it.
  const LABEL = { full: 'Forge can replace it', most: 'Forge can replace it', part: 'Keep it: it has features Forge doesn\'t', none: 'Keep it: Forge doesn\'t do this' };
  const canReplace = (b) => b.verdict === 'full' || b.verdict === 'most';
  const botNames = (keys) => keys.map((k) => BOTS[k].name);
  const joinAnd = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
  const check = () => {
    const found = matchBots(input.value);
    if (!found.length) { clear(result, h('p.muted', 'Type or pick the bots in your server, then press Check.')); return; }
    const known = found.filter((x) => x.bot);
    const replaced = known.filter((x) => canReplace(x.bot));
    const kept = known.filter((x) => !canReplace(x.bot));
    const unknown = found.filter((x) => !x.bot);
    // Only the Forge bots needed for the ones Forge replaces.
    const needs = [...new Set(replaced.flatMap((x) => x.bot.by))].sort((a, b) => BOT_ORDER.indexOf(a) - BOT_ORDER.indexOf(b));
    clear(result,
      h('div.wl-sum',
        h('div', h('b', `${replaced.length} of ${found.length}`), ` bot${found.length === 1 ? '' : 's'} Forge can replace.`),
        needs.length ? h('div.small', 'You\'ll need: ', h('b', joinAnd(botNames(needs))), '.') : null,
        kept.length ? h('div.small.muted', `Keep ${kept.length}: ${kept.length === 1 ? 'it has' : 'they have'} features Forge doesn't have.`) : null,
        unknown.length ? h('div.small.muted', `${unknown.length} we don't know yet.`) : null),
      h('div.wl-rows', found.map(({ typed, bot }) => bot
        ? h('div.wl-row', { 'data-v': bot.verdict },
          h('div.wl-row-name', h('b', bot.name), h('span.wl-badge', LABEL[bot.verdict])),
          bot.by.length ? h('div.small', h('b', canReplace(bot) ? `Needs ${joinAnd(botNames(bot.by))}` : `${joinAnd(botNames(bot.by))} ${bot.by.length > 1 ? 'cover' : 'covers'}`), ': ', bot.covers, '.') : null,
          bot.missing ? h('div.small.muted', (bot.verdict === 'none' ? 'Forge doesn\'t do ' : bot.verdict === 'most' ? 'Small extras Forge doesn\'t have: ' : 'Only this bot has: ') + bot.missing + '.') : null)
        : h('div.wl-row', { 'data-v': 'unknown' }, h('div.wl-row-name', h('b', typed), h('span.wl-badge', 'Not on our list')),
          h('div.small.muted', 'Tell us what it does on our Discord and we\'ll check it.')))));
  };
  const pick = (name) => { const cur = input.value.trim(); if (!new RegExp('(^|,)\\s*' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*(,|$)', 'i').test(cur)) input.value = cur ? cur.replace(/,?\s*$/, ', ') + name : name; check(); };
  const popular = ['MEE6', 'Dyno', 'Carl-bot', 'Ticket Tool', 'Wick', 'UnbelievaBoat', 'Arcane', 'Invite Tracker', 'GiveawayBot', 'Appy', 'TempVoice', 'Jockie Music'];

  clear(app, h('main.sales-page.wl',
    topBar('bots', [
      h('a', { href: siteUrl('bots') }, 'The bots'), h('a', { href: siteUrl('games') }, 'Games'), h('a', { href: '/docs' }, 'Docs')], siteUrl('bots')),
    h('section.sp-section.wl-replace#replace',
      h('h1', 'Replace your other bots'),
      h('p.sp-sub', 'List the bots in your server, or click the ones you have. You\'ll see which ones Forge can replace, which Forge bots you need for that, and which to keep because they have features Forge doesn\'t.'),
      h('div.wl-finder',
        h('div',
          input,
          h('div.wl-picks', popular.map((n) => h('button.wl-pick', { type: 'button', onclick: () => pick(n) }, icon('plus'), n))),
          h('div.row.mt',
            h('button.btn.primary', { type: 'button', onclick: check }, icon('search'), 'Check'),
            h('button.btn.ghost', { type: 'button', onclick: () => { input.value = ''; check(); } }, 'Clear')),
          h('p.small.muted.mt', `We know ${KNOWN_BOTS.length} popular bots. Nothing you type is sent anywhere: the check runs in your browser.`)),
        result)),
    h('section.sp-final',
      h('h2', 'Want to switch?'),
      h('div.wl-cta', serversButton('.big', ''), h('a.btn.big', { href: siteUrl('bots') }, 'See the bots'))),
    legalLinks()));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) check(); });
  check();
}
