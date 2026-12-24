// The Forge Sync page (sync.forgedashboard.org, and #/sync): what it does, prices, questions.
import { accountMenu, discordButton, withHomeUp } from '../account.js';
import { filesApi, state } from '../api.js';
import { ownerButton } from '../botkit.js';
import { clear, h, icon, loading } from '../ui.js';
import { devPage } from './connect.js';
import { downloadSync } from './download.js';
import { personalCard, plansCard } from './plans.js';
import { money, visit } from './shared.js';

// ---------- Forge Sync: the sales page (sync.forgedashboard.org, and #/sync on the main site) ----------
const SIGN_IN = () => '/#/signin?next=' + encodeURIComponent('/#/sync');

export const FALLBACK = { free: { name: 'Free', seats: 5, storageGB: 5 }, storage: { gb: 10, month: 1, tier: 'studio' }, fusion: { month: 4 }, promo: { signup: null, card: { tier: 'starter', days: 7 } }, yearlyOff: 20,
  tiers: [{ id: 'starter', name: 'Starter', seats: 15, storageGB: 50, month: 5, year: 48, fusion: false },
    { id: 'pro', name: 'Pro', seats: 50, storageGB: 150, month: 15, year: 144, fusion: true },
    { id: 'studio', name: 'Studio', seats: 250, storageGB: 400, month: 40, year: 384, fusion: true }],
  personal: { freeGB: 10, plans: [{ id: 'backup50', name: 'Backup 50', gb: 50, month: 5, year: 48 }, { id: 'backup200', name: 'Backup 200', gb: 200, month: 20, year: 192 }, { id: 'backup500', name: 'Backup 500', gb: 500, month: 50, year: 480 }] } };

/** ctx: { legalLinks } */
export async function renderSales(app, ctx) {
  ++visit.token;
  document.title = 'Forge Sync · Live project sync for game and video teams';
  const userBox = h('div.row', { style: { gap: '8px', alignItems: 'center' } });
  const priceBox = h('div', loading());
  const devBox = h('div');
  const jump = (id) => (e) => { e.preventDefault(); const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const feat = (ic, title, text) => h('div.sp-feat', h('span.sl-ic', icon(ic)), h('h3', title), h('p', text));
  const step = (n, title, text) => h('div.sp-step', h('b.sp-num', String(n)), h('div', h('h3', title), h('p', text)));
  const faq = (q, a) => h('details.sp-faq', h('summary', q), h('p', a));

  clear(app, h('main.sales-page',
    h('header.sp-nav',
      withHomeUp(h('a.brand', { href: '#/sync' }, h('img', { src: '/assets/forge-logo-128.webp', alt: '', width: 34, height: 34 }), 'Forge Sync')),
      h('nav.sp-links', h('a', { href: '#/files' }, 'Online files'), h('a', { href: '#why', onclick: jump('why') }, 'Why Forge'), h('a', { href: '#video', onclick: jump('video') }, 'Video'), h('a', { href: '#features', onclick: jump('features') }, 'Features'),
        h('a', { href: '#pricing', onclick: jump('pricing') }, 'Pricing'), h('a', { href: '#faq', onclick: jump('faq') }, 'FAQ')),
      ownerButton(), discordButton(), userBox),

    h('section.sp-hero',
      h('div.sl-eyebrow', 'FORGE SYNC FOR WINDOWS'),
      h('h1', 'Your whole team on the same version of the project. Always.'),
      h('p.sp-lead', 'Forge Sync keeps a project folder identical on every teammate\'s PC, whether it is a game, a film edit or a motion graphics job. Someone saves, and a second later it is on everyone else\'s machine. No zip files in Discord, no "which one is the latest?", no overwriting a day of someone\'s work.'),
      h('p.sp-for-who', 'For game developers, modders, video editors, filmmakers, motion designers and animators.'),
      h('div.sl-cta',
        h('a.btn.primary.big', { href: '/downloads/ForgeSyncSetup.exe', onclick: downloadSync }, icon('download'), 'Download free'),
        h('a.btn.big', { href: '#pricing', onclick: jump('pricing') }, 'See pricing')),
      h('p.small.muted', 'Free for you and 2 teammates. Windows 10 and 11. About 4 MB, and it keeps itself up to date.'),
      h('p.small', 'Just want online storage, with nothing to install? ', h('a', { href: '#/files' }, 'Use Forge Files in your browser'), '.')),

    h('section.sp-section#why',
      h('div.sp-why',
        h('div',
          h('div.sl-eyebrow', 'WHY FORGE'),
          h('h2', 'Made for projects that general cloud drives choke on'),
          h('p', 'Forge comes out of game modding, where a project is a few thousand files, half of them huge binaries, and the "team" is a handful of people spread across time zones who talk on Discord. Regular cloud drives were never built for that. They sync slowly, they create "conflicted copy" files you find a week later, and two people can open the same model and both save over each other.'),
          h('p', 'Video teams run into the same wall, only heavier. There is one project file that only one editor should touch at a time, gigabytes of footage, and caches and previews that should never leave the PC that made them.'),
          h('p', 'So we built the tool we wanted ourselves. It is fast, it understands big files, and it lets one person edit a file at a time when that matters. It also never quietly throws anyone\'s work away. If two people really did change the same file, both versions are kept, side by side, with names on them.')),
        h('ul.sp-checks',
          ['Changes land on teammates\' PCs in about a second', 'Big binary files handled properly, with Git LFS on GitHub', 'File locks, so two people never edit the same model or timeline', 'Video caches, previews and auto-saves left out for you', 'Nothing is ever silently overwritten', 'Your team signs in with Discord and Google', 'Your files stay in your GitHub or on the Forge server: your choice'].map((t) => h('li', icon('bolt'), t))))),

    h('section.sp-section#features',
      h('div.sl-eyebrow', 'FEATURES'),
      h('h2', 'Everything a small studio needs. Nothing it doesn\'t.'),
      h('div.sp-feats',
        feat('bolt', 'Live sync', 'Turn on Live sync and every save goes up straight away. Teammates get it on their PC without pressing anything.'),
        feat('roles', 'Teams in one click', 'Invite people by Forge ID, Discord ID or email address as owner, developer or viewer. They accept inside the app.'),
        feat('folder', 'GitHub or Forge', 'Keep full Git history in your own GitHub repositories, or use simple storage on the Forge server. Or both, as a backup.'),
        feat('lock', 'File locking', 'Lock a model or a scene while you work on it. Everyone else sees it is yours until you let go.'),
        feat('game', 'Game engine aware', 'Ready-made setups for Enfusion, Unity, Unreal Engine and Godot: the right files ignored, the right ones locked.'),
        feat('film', 'Video tool aware', 'Ready-made setups for Premiere Pro, After Effects, DaVinci Resolve, Vegas Pro and Blender: caches and previews left out, project files locked.'),
        feat('bot', 'AI Fusion', 'Your team\'s own AI tools in one shared chat. Ask for something and it goes to whichever AI fits the job, working in your project.'))),

    h('section.sp-section#video',
      h('div.sl-eyebrow', 'FOR VIDEO, FILM AND ANIMATION'),
      h('h2', 'Not just for game developers'),
      h('p.sp-sub', 'Editors, colorists, motion designers and animators have the same problem game teams do: one project, many people, huge files. Turn on the add-on for your tool and Forge Sync knows which files to share, which to lock and which to leave alone.'),
      h('div.sp-feats',
        feat('lock', 'One editor per timeline', 'Premiere, After Effects, Resolve and Vegas project files cannot be merged. Lock the project while you work on it and everyone else sees it is yours, so nobody cuts over a colleague\'s edit.'),
        feat('folder', 'Caches stay home', 'Media cache, render previews, peak files, optimized media and auto-saves are made per PC. Forge leaves them out, so only the work itself travels.'),
        feat('clock', 'Hold changes while you cut', 'Optionally keep teammates\' changes waiting until you close your editor, so nothing shifts under you mid-edit. Yours still go up live.'),
        feat('restore', 'Earlier versions kept', 'Go back to an earlier cut: full Git history on GitHub, or saved versions on the Forge server.'),
        feat('drive', 'Footage where it fits', 'Project files, graphics, music and proxies sync in moments. For camera originals, choose GitHub with Git LFS (up to 2 GB per file) or the Forge server, and plan the space.'),
        feat('film', 'Your tools, found for you', 'Forge finds your Premiere Pro, After Effects, DaVinci Resolve, Vegas Pro and Blender projects on your PC. Share one and it syncs live.'))),

    h('section.sp-section#how',
      h('div.sl-eyebrow', 'GETTING STARTED'),
      h('h2', 'Up and running in about five minutes'),
      h('div.sp-steps',
        step(1, 'Download and sign in', 'Install the app and sign in. Forge Sync needs Discord and Google linked to your Forge account. Connect GitHub too if you want your projects in your own repositories.'),
        step(2, 'Make your team', 'Name your team and invite people by Forge ID, Discord ID or email address. Add a project folder and everyone on the team gets it.'),
        step(3, 'Pick a plan when you need it', 'Start free. When your team grows, choose a plan below. It switches on for your team by itself a few seconds after you pay. There are no license keys to copy and paste.'))),

    h('section.sp-section#pricing',
      h('div.sl-eyebrow', 'PRICING'),
      h('h2', 'Pay for storage, not for people.'),
      h('p.sp-sub', 'Every plan is per team and gives your team its own storage on the Forge server. Bring the whole crew: a seat is one person besides you, and every plan has plenty. Payments go through Stripe, so Forge never sees your card.'),
      priceBox),

    h('section.sp-section#faq',
      h('div.sl-eyebrow', 'QUESTIONS'),
      h('h2', 'Good to know'),
      h('div.sp-faqs',
        faq('Is there really a free plan?', 'Yes. Five teammates and 5 GB of team storage on the Forge server, with every sync feature and no time limit. Google Drive projects start at Starter. GitHub projects do too, except while GitHub is free for everyone (the pricing above says when it is).'),
        faq('Is there a free trial?', 'Yes. Starter starts with a free week: you enter a credit card, and it is only charged when the week is over. Cancel before then and you pay nothing. While a promotion is running, new teams get the free week with no credit card at all. One free trial per person.'),
        faq('Monthly or yearly?', 'Either. Yearly saves 20% on every plan, for example Starter is $48 a year instead of $60. Storage expansion and the AI Fusion add-on are always monthly.'),
        faq('How do I activate what I bought?', 'You don\'t have to do anything. Sign in on this page, pick your team and pay. Stripe tells Forge the payment went through and the plan switches on for that team within seconds. Your app shows the new storage right away.'),
        faq('What counts toward team storage?', 'Only projects your team keeps on the Forge server, with their older versions. Projects in Google Drive or GitHub use your own Google or GitHub space and never count. The app shows how much your team has used.'),
        faq('Why pay for storage instead of per person?', 'Because people are not what costs money to run; storage is. So you can bring your whole crew without paying more each time someone joins.'),
        faq('What happens if we run out of storage?', 'Nothing is deleted. New files just can\'t be added to your Forge server projects until you free up space, add storage on Studio, or move to a bigger plan.'),
        faq('What happens if I cancel, or my trial ends?', 'Your plan keeps working until the end of what you already paid for (or the end of the trial). After that the team goes back to Free. Nobody is removed and no files are deleted, but GitHub and Google Drive projects stop syncing, you can\'t add files to Forge server projects while you are over 5 GB, and you can\'t invite new people while you are over 5 seats.'),
        faq('Where are my files stored?', 'Wherever you choose: in your own GitHub repositories, your own Google Drive, or on the Forge server. A copy of every project also stays on each teammate\'s PC.'),
        faq('Can I change plans later?', 'Any time. On Studio you can add or lower storage from this page and Stripe only charges the difference. To switch plans, cancel the current one under Manage billing and pick the new one.'),
        faq('Is it only for game developers?', 'No. It started in game modding, but it works for any project folder. There are ready-made add-ons for Premiere Pro, After Effects, DaVinci Resolve, Vegas Pro and Blender, so video, film and animation teams get the right files locked and the caches left out from the start.'),
        faq('Can it handle big video files?', 'Yes, with some planning. On GitHub, big files go through Git LFS: up to 2 GB per file, and GitHub counts storage and downloads against your GitHub plan. The Forge server has no per-file limit; footage counts toward your team storage. Google Drive is often the easiest home for big footage. Most teams sync the project file, graphics, music and proxies, and share camera originals once.'),
        faq('Is it Windows only?', 'The app is for Windows 10 and 11. There is also a command-line tool for Mac and Linux.'))),

    h('section.sp-final',
      h('h2', 'Give your team one project, not ten copies of it.'),
      h('div.sl-cta', h('a.btn.primary.big', { href: '/downloads/ForgeSyncSetup.exe', onclick: downloadSync }, icon('download'), 'Download Forge Sync'),
        h('a.btn.big', { href: '#pricing', onclick: jump('pricing') }, 'Choose a plan'))),

    devBox,
    ctx.legalLinks ? ctx.legalLinks() : null));

  // Signed in? Show who, their teams' plans with buy buttons, and the developer tools. Otherwise the public prices.
  let status = null;
  try { status = await filesApi('status'); } catch {}
  const user = status && status.user;
  const ready = Boolean(user && status.unlocked && status.via === 'discord'); // signed in and set up: can buy here
  if (user) clear(userBox, accountMenu(state.user || user), h('a.btn.primary.sm', { href: '#/files' }, icon('folder'), 'Your files'));
  else clear(userBox, h('a.btn.ghost.sm', { href: SIGN_IN() }, 'Sign in'), h('a.btn.primary.sm', { href: '/downloads/ForgeSyncSetup.exe', onclick: downloadSync }, icon('download'), 'Download'));
  let c = FALLBACK;
  try { c = (await filesApi('plancatalog')).catalog || FALLBACK; } catch {}
  const mineBox = h('div#myplan.sp-mine');
  clear(priceBox, publicPrices(c, user, ready, () => mineBox.scrollIntoView({ behavior: 'smooth', block: 'start' })), mineBox);
  if (ready) { clear(mineBox, personalCard(), plansCard()); devPage(devBox, status); }
  else if (user) clear(mineBox, h('div.card', h('h2', 'Almost there'), h('p.muted', 'Install the Forge Sync app and sign in to Forge in it once (Forge server tab). That sets up your account and your first team. Then come back here to pick a plan.')));
  if (/[?&]paid=1/.test(location.hash) || /#myplan/.test(location.hash)) setTimeout(() => mineBox.scrollIntoView({ block: 'start' }), 300);
  // "Plans and pricing" links (#/sync/pricing) open the page at the prices.
  else if (/^#\/(sync\/)?pricing\b/.test(location.hash)) setTimeout(() => { const el = document.getElementById('pricing'); if (el) el.scrollIntoView({ block: 'start' }); }, 300);
}

/** Monthly / Yearly tabs. Monthly is always first and picked by default. */
export function periodTabs(yearly, pick) {
  return h('div.sp-period-row', h('div.sp-period', { role: 'tablist', 'aria-label': 'Billing period' },
    h('button' + (yearly ? '' : '.on'), { type: 'button', role: 'tab', 'aria-selected': String(!yearly), onclick: () => pick(false) }, 'Monthly'),
    h('button' + (yearly ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': String(yearly), onclick: () => pick(true) }, 'Yearly', h('span', 'Save 20%'))));
}

/** The price cards (everyone sees them; buying happens in "Your team's plan" below, after signing in). */
function publicPrices(c, user, ready, toMine) {
  const cta = (label, primary) => user
    ? h(primary ? 'button.btn.primary' : 'button.btn', { type: 'button', onclick: toMine }, ready ? label : 'Set up first')
    : h(primary ? 'a.btn.primary' : 'a.btn', { href: SIGN_IN() }, label);
  const box = h('div');
  const promo = c.promo || {};
  const card = (o) => h('div.sp-plan' + (o.best ? '.best' : ''),
    o.best ? h('div.sp-badge', 'Most popular') : null,
    h('h3', o.name), h('div.sp-price', o.price, o.per ? h('span', o.per) : null), o.note2 ? h('div.sp-price-sub', o.note2) : null, o.note ? h('div.sp-price-note', o.note) : null, h('p.sp-for', o.for),
    h('ul', o.lines.map((l) => h('li', icon('bolt'), l))), cta(o.button || 'Get ' + o.name, o.best));
  const t = Object.fromEntries(c.tiers.map((x) => [x.id, x]));
  let yearly = false;
  const price = (x) => yearly ? { price: money(x.year), per: '/yr', note2: money(Math.round((x.year / 12) * 100) / 100) + ' a month, billed yearly' } : { price: money(x.month), per: '/mo' };
  const trialNote = (id) => promo.everyone && promo.everyone.tier === id ? 'Free for everyone right now'
    : promo.signup && promo.signup.tier === id ? `${promo.signup.days} days free when you sign up. No credit card.`
    : promo.card && promo.card.tier === id ? `Try it free for ${promo.card.days} days` : '';
  const endDay = promo.signup && promo.signup.to ? new Date(promo.signup.to + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) : '';
  const tierName = (id) => (c.tiers.find((x) => x.id === id) || {}).name || id;
  const draw = () => clear(box,
    periodTabs(yearly, (y) => { yearly = y; draw(); }),
    promo.everyone ? h('div.sp-promo', icon('bolt'), h('div', h('strong', `${tierName(promo.everyone.tier)} is free for every team right now.`), h('span', ' Sign up and start syncing: no credit card, nothing to pay.')))
    : promo.signup ? h('div.sp-promo', icon('bolt'), h('div', h('strong', promo.signup.banner || 'Try it free, no credit card needed.'), endDay ? h('span', ` Sign up by ${endDay}.`) : null)) : null,
    h('div.sp-plans',
      card({ name: 'Free', price: '$0', per: '', for: 'Trying it out with a small team on the Forge server.', lines: [`${c.free.storageGB} GB team storage on the Forge server`, `${c.free.seats} seats`, ...(promo.freeGithub ? ['GitHub projects, free for now'] : []), 'Every sync feature'], button: user ? 'Your teams' : 'Start free' }),
      card({ name: t.starter.name, ...price(t.starter), note: trialNote('starter'), for: 'Small teams that sync with GitHub, Google Drive or the Forge server.', lines: [`${t.starter.storageGB} GB team storage`, `${t.starter.seats} seats`, 'GitHub and Google Drive projects', `AI Fusion add-on: ${money(c.fusion.month)}/mo`], button: promo.everyone && promo.everyone.tier === 'starter' ? 'Start free' : trialNote('starter') ? 'Start free trial' : 'Get Starter' }),
      card({ name: t.pro.name, ...price(t.pro), note: trialNote('pro'), for: 'Most teams: modding groups, studios and video crews of 20 to 50.', lines: [`${t.pro.storageGB} GB team storage`, `${t.pro.seats} seats`, 'GitHub and Google Drive projects', 'AI Fusion included'], best: true }),
      card({ name: t.studio.name, ...price(t.studio), note: trialNote('studio'), for: 'Big groups and heavy footage.', lines: [`${t.studio.storageGB} GB team storage`, `${t.studio.seats} seats`, 'GitHub and Google Drive projects', 'AI Fusion included'] })),
    h('h3.sp-sub', { style: { margin: '28px 0 6px' } }, 'Your own space: backups and your own folders'),
    h('p.muted', { style: { margin: '0 0 12px' } }, `Everyone gets ${(c.personal || FALLBACK.personal).freeGB} GB of their own on the Forge server, free. It holds your Forge Sync backups and your own folders, and it is separate from your team's storage. Need more? Pick a personal plan. Same rule as every plan: $1 a month per 10 GB.`),
    h('div.sp-plans',
      card({ name: 'Free', price: '$0', per: '', for: 'Backing up your own work.', lines: [`${(c.personal || FALLBACK.personal).freeGB} GB of your own`, 'Back up any folder from the app', 'Share files and folders from the website'], button: user ? 'Your space' : 'Start free' }),
      (c.personal || FALLBACK.personal).plans.map((x) => card({ name: x.name, ...price(x), for: x.gb >= 500 ? 'Big asset libraries and footage.' : x.gb >= 200 ? 'Whole game projects and their history.' : 'A few projects, kept safe.', lines: [`${x.gb} GB of your own`, 'Backups to the Forge server or GitHub', 'Older versions of every file kept'], button: 'Get ' + x.name }))),
    h('div.sp-addons',
      h('div', h('strong', 'Need more room? '), `On Studio you can add as much storage as you need: ${money(c.storage.month)} a month per ${c.storage.gb} GB.`, c.maxGB ? ` One person can have up to ${c.maxGB} GB right now.` : null),
      promo.freeGithub ? h('div', h('strong', 'GitHub is free on every plan right now, Free included. '), 'Google Drive comes with Starter and up. Projects on GitHub or Google Drive use your own space there, so they never use your team storage.')
        : h('div', h('strong', 'GitHub and Google Drive come with Starter and up. '), 'Projects there use your own GitHub or Google space, so they never use your team storage.')),
    h('p.sp-note', user ? 'Pick your team and buy in "Your team\'s plan" just below. It switches on for that team by itself.' : 'Buying is quick: sign in, pick your team, and pay with Stripe. The plan switches on for your team by itself.'));
  draw();
  return box;
}
