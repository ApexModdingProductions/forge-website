// Sign in (Discord everywhere; Forge Sync needs Google too), and the account page (#/account): Forge ID, status, plan and storage, teams, sign-in methods.
import { h, clear, icon, loading, toast, errorBox } from './ui.js';
import { logout, state } from './api.js';
import { siteUrl, hostKind } from './sites.js';

let googleReady = null; // does the website have Google sign-in set up?
/** True when "Sign in with Google" works on this site. */
async function googleOn() {
  if (googleReady !== null) return googleReady;
  try { const r = await fetch('/api/session', { cache: 'no-store', headers: { 'X-Forge': '1' } }); googleReady = Boolean((await r.json()).google); }
  catch { googleReady = false; }
  return googleReady;
}

/** An account made with Google (not a Discord account). */
export const isGoogleAccount = (id) => /^9\d{18}$/.test(String(id || ''));

// Google's "G" mark, drawn inline (no external image).
function googleMark(size = 20) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48'); svg.setAttribute('width', String(size)); svg.setAttribute('height', String(size)); svg.setAttribute('aria-hidden', 'true');
  for (const [fill, d] of [
    ['#FFC107', 'M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z'],
    ['#FF3D00', 'M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z'],
    ['#4CAF50', 'M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z'],
    ['#1976D2', 'M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z']
  ]) { const p = document.createElementNS(NS, 'path'); p.setAttribute('fill', fill); p.setAttribute('d', d); svg.append(p); }
  return svg;
}

// Discord's logo mark (same drawing as the home page).
/** The Forge support server (also linked in the docs and terms). The owner panel's Discord link replaces it when set. */
const FORGE_DISCORD = 'https://discord.gg/bspQetBDsj';
/** The blue "Discord" button in every header: the Discord logo and the word, opens the server in a new tab. */
export function discordButton(href = FORGE_DISCORD) {
  return h('a.btn.sm.discord-btn', { href, target: '_blank', rel: 'noopener', title: 'Join the Forge Discord server' }, discordMark(18), h('span', 'Discord'));
}

export function discordMark(size = 22) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', String(size)); svg.setAttribute('height', String(size)); svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path'); p.setAttribute('fill', 'currentColor');
  p.setAttribute('d', 'M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.4C.6 9 0 13.6.3 18.1a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.8-13.7zM8.3 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm7.4 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z');
  svg.append(p); return svg;
}

/** "Sign in with Google" button (big or small), going back to `next` (a page of this site, like /#/sync). */
export function googleButton(next, { big = true, label = 'Sign in with Google' } = {}) {
  return h(big ? 'a.btn.big.google-login' : 'a.btn.sm.google-login', { href: `/auth/google/login?next=${encodeURIComponent(next)}` }, googleMark(big ? 20 : 16), label);
}

/** Puts a Google button into `box` once we know Google sign-in is set up. */
/**
 * The small "Forge home" button that sits above the logo, top left on every section: back to the page where you pick
 * the Discord bots, Forge Sync or the games (forgedashboard.org). Left out on that page itself.
 */
export function withHomeUp(brand) {
  const onHub = hostKind() === 'main' && !/^\/games/.test(location.pathname) && /^(#\/?)?$/.test((location.hash || '').split('?')[0]);
  if (onHub) return brand;
  return h('div.brand-stack',
    h('a.home-up', { href: siteUrl('main'), title: 'Forge home: the Discord bots, Forge Sync and games' }, icon('home'), 'Forge home'),
    brand);
}

export function addGoogle(box, next, opts) {
  googleOn().then((on) => { if (on) box.append(googleButton(next, opts)); });
  return box;
}

// ---------- the account menu (your picture, top right on every page): switch accounts, add one, sign out ----------
const acctApi = async (what, body = {}) => {
  const r = await fetch(`/api/account/${what}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forge': '1' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
};
const avatarOf = (u, size) => (u.avatar
  ? h('img.acct-av', { src: u.avatar, alt: '', width: size, height: size })
  : h('span.acct-av.none', { style: { width: size + 'px', height: size + 'px' } }, icon('user')));
/** Where to land after switching or signing out: this address's own home. */
function homeHere() {
  if (/^\/games/.test(location.pathname)) return '/games#/';
  return hostKind() === 'sync' ? '/#/files' : '/#/';
}
/** After a switch or sign-out: reload on this address's home, so nothing from the other account stays on screen. */
function reloadHome() {
  const t = new URL(homeHere(), location.href);
  if (t.pathname === location.pathname) { history.replaceState(null, '', t.pathname + t.hash); location.reload(); } else location.href = t.href;
}
async function switchAccount(key) { await acctApi('switch', { key }); reloadHome(); }
export async function signOut(all = false) { let now = null; try { now = await logout(all); } catch {} if (now) toast(`Signed in as ${now}`); reloadHome(); }
/** The sign-in page for adding another account, coming back here afterwards. */
const addAccountUrl = () => `/#/signin?add=1&next=${encodeURIComponent(homeHere())}`;

/** Your picture and name; click for your account, your other accounts on this browser, adding one, and signing out. */
export function accountMenu(user) {
  const panel = h('div.acct-pop', { role: 'menu', hidden: true });
  const btn = h('button.acct-btn', { type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', title: 'Your account' },
    avatarOf(user, 28), h('span.acct-btn-name', user.name), icon('down'));
  const wrap = h('div.acct-menu', btn, panel);
  const close = () => { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', outside, true); document.removeEventListener('keydown', esc); };
  const outside = (e) => { if (!wrap.contains(e.target)) close(); };
  const esc = (e) => { if (e.key === 'Escape') { close(); btn.focus(); } };
  const fill = async () => {
    clear(panel, h('div.acct-pop-head', avatarOf(user, 40), h('div', h('strong', user.name), h('div.small.muted', user.email || (isGoogleAccount(user.id) ? 'Google account' : user.username ? '@' + user.username : 'Discord account')))),
      h('a.acct-pop-item', { href: '#/account', role: 'menuitem', onclick: close }, icon('user'), 'Your account'),
      h('a.acct-pop-item', { href: siteUrl('sync', '#/files'), role: 'menuitem', onclick: close }, icon('folder'), 'Your files'),
      h('div.acct-pop-list', h('div.small.muted', { style: { padding: '6px 12px' } }, 'Loading your accounts…')));
    let list = [];
    try { list = (await acctApi('accounts')).accounts || []; } catch {}
    const others = list.filter((a) => !a.current);
    clear(panel.querySelector('.acct-pop-list'),
      others.length ? h('div.acct-pop-label', 'Switch to') : null,
      others.map((a) => h('button.acct-pop-item.acct-pop-acct', { type: 'button', role: 'menuitem', onclick: async () => {
        try { await switchAccount(a.key); } catch (err) { toast(err.message, 'error'); }
      } }, avatarOf(a, 28), h('span', h('span', a.name), h('span.small.muted', a.detail)))),
      h('a.acct-pop-item', { href: addAccountUrl(), role: 'menuitem' }, icon('plus'), 'Add another account'),
      h('div.acct-pop-sep'),
      h('button.acct-pop-item', { type: 'button', role: 'menuitem', onclick: () => signOut(false) }, icon('logout'), others.length ? `Sign out of ${user.name}` : 'Sign out'),
      others.length ? h('button.acct-pop-item', { type: 'button', role: 'menuitem', onclick: () => signOut(true) }, icon('logout'), 'Sign out of all accounts') : null);
  };
  btn.onclick = () => {
    if (!panel.hidden) return close();
    panel.hidden = false; btn.setAttribute('aria-expanded', 'true');
    document.addEventListener('click', outside, true); document.addEventListener('keydown', esc);
    fill();
  };
  return wrap;
}

const post = async (url, body = {}) => {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forge': '1' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j.data;
};

const GB = 1073741824;
const sizeText = (b) => b >= GB ? (b / GB).toFixed(b >= 10 * GB ? 0 : 1) + ' GB' : b >= 1048576 ? Math.round(b / 1048576) + ' MB' : b > 0 ? Math.max(1, Math.round(b / 1024)) + ' KB' : '0 GB';
const dateText = (ms) => ms ? new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '';
/** Used of limit, as a bar with the numbers above it. */
function usageBar(label, used, limitBytes) {
  const pct = limitBytes ? Math.min(100, (used / limitBytes) * 100) : 0;
  return h('div.acct-usage',
    h('div.acct-usage-top', h('span', label), h('span.small.muted', limitBytes ? `${sizeText(used)} of ${sizeText(limitBytes)}` : `${sizeText(used)} · no limit`)),
    h('div.acct-bar' + (pct >= 90 ? '.full' : pct >= 75 ? '.high' : ''), { role: 'progressbar', 'aria-label': label, 'aria-valuenow': String(Math.round(pct)), 'aria-valuemin': '0', 'aria-valuemax': '100' },
      h('i', { style: { width: Math.max(pct, used ? 1 : 0) + '%' } })));
}
/** Forge ID, status, plan and storage, teams: from the website (src/files/account.js). */
function accountCards(a) {
  const copy = async () => { try { await navigator.clipboard.writeText(a.forgeId); toast('Forge ID copied'); } catch { toast('Copy failed: select it by hand', 'error'); } };
  const statusBadge = a.status === 'suspended' ? h('span.badge.danger', 'Suspended') : h('span.badge.ok', 'Active');
  const role = { owner: 'Forge owner', coowner: 'Forge co-owner', admin: 'Forge administrator', dev: 'Forge developer' }[a.staff];
  const idCard = h('div.card',
    h('div.acct-facts',
      h('div', h('div.lbl-sm', 'Forge ID'), h('div.row', { style: { gap: '8px', alignItems: 'center' } }, h('code.acct-id', a.forgeId), h('button.btn.ghost.sm', { type: 'button', onclick: copy, title: 'Copy your Forge ID' }, icon('copy'), 'Copy'))),
      h('div', h('div.lbl-sm', 'Status'), statusBadge, role ? h('span.badge', { style: { marginLeft: '6px' } }, role) : null),
      a.created ? h('div', h('div.lbl-sm', 'Member since'), h('div', dateText(a.created))) : null),
    h('p.small.muted', { style: { margin: '12px 0 0' } }, 'Your Forge ID is your account number. Give it to the Forge team when you ask for help, or to a team owner who wants to add you.'));
  const suspended = a.status === 'suspended' ? h('div.notice.danger',
    h('strong', 'Your account is suspended. '), a.blockReason ? `Reason: ${a.blockReason}. ` : '',
    'You can not use Forge Sync, the Forge server or shared files while it is suspended. If you think this is a mistake, contact the Forge team on Discord and give them your Forge ID.',
    a.blockedAt ? h('div.small', { style: { marginTop: '4px' } }, 'Since ' + dateText(a.blockedAt)) : null) : null;
  const owned = a.teams.filter((t) => t.owner), joined = a.teams.filter((t) => !t.owner);
  const chips = (t) => h('div.acct-chips', ['Forge server', t.github ? 'GitHub' : null, t.drive ? 'Google Drive' : null, t.fusion ? 'AI Fusion' : null].filter(Boolean).map((x) => h('span.badge', x)));
  const teamCard = (t) => h('div.acct-team',
    h('div.acct-team-top', h('div', h('strong', t.name), h('div.small.muted', t.plan)),
      h('a.btn.sm' + (t.planId === 'free' ? '.primary' : ''), { href: siteUrl('sync', '#/sync#myplan') }, t.planId === 'free' ? 'Upgrade' : 'Change plan')),
    t.trialUntil ? h('div.small', { style: { color: 'var(--accent)' } }, `Free trial until ${dateText(t.trialUntil)}.`) : null,
    usageBar('Team storage on the Forge server', t.storageUsed || 0, t.storageGB ? t.storageGB * GB : 0),
    h('div.small.muted', t.seats === null ? `${t.seatsUsed} people · no seat limit` : `${t.seatsUsed} of ${t.seats} seats used`),
    chips(t),
    t.billing && t.billing.canManageBilling ? h('a.small', { href: siteUrl('sync', '#/sync#myplan') }, 'Receipts, card and cancelling: Manage billing') : null);
  const planCard = h('div.card',
    h('h2', 'Plan and storage'),
    a.needsGoogle ? h('div.notice', h('strong', a.needsDiscord ? 'Forge Sync needs Discord too. ' : 'Forge Sync needs Google. '), `Forge Sync needs both Discord and Google on your Forge account. Link ${a.needsDiscord ? 'Discord' : 'Google'} under Sign-in methods below to get your own storage, teams and the Forge Sync app. Links and passcodes people share with you work without it.`) : null,
    usageBar('Your own space (your folders and Forge Sync backups)', a.personal.usedBytes, a.personal.quotaMB ? a.personal.quotaMB * 1048576 : 0),
    owned.length ? h('div.acct-teams', owned.map(teamCard))
      : h('p.muted', 'You have no team yet. Open the Forge Sync app and sign in to make one, or accept an invite from a team owner.'),
    h('p.small.muted', 'Projects in Google Drive or GitHub use your own Google or GitHub space, never Forge server storage.'));
  const joinedCard = joined.length ? h('div.card', h('h2', 'Teams you are on'),
    h('div.acct-methods', joined.map((t) => h('div.acct-method',
      h('div.grow', h('strong', t.name), h('div.small.muted', `${t.ownerName ? 'Owner: ' + t.ownerName + ' · ' : ''}${t.plan}`)),
      h('span.badge' + (t.pending ? '' : '.ok'), t.pending ? 'Invite waiting' : t.role.charAt(0).toUpperCase() + t.role.slice(1)))))) : null;
  return { idCard, suspended, planCard, joinedCard };
}

/** The account page: who you are, your Forge ID, your plan and storage, your teams, and how you sign in. */
export async function renderAccount(app, { query, legalLinks, back = '/#/' } = {}) {
  document.title = 'Your account · Forge';
  const body = h('div.stack', loading());
  clear(app, h('main.account-page', h('div.account-wrap',
    h('a.small.muted', { href: back }, '← Back'),
    h('h1', 'Your account'), body, legalLinks ? legalLinks() : null)));
  let d, acct = null;
  try { [d, acct] = await Promise.all([post('/api/account/get'), post('/api/files/accountinfo').catch(() => null)]); }
  catch (e) {
    if (/log ?in|expired|401/i.test(e.message)) {
      const box = h('div.row', { style: { gap: '10px', flexWrap: 'wrap' } }, h('a.btn.big.discord-login', { href: `/auth/login?next=${encodeURIComponent('/#/account')}` }, discordMark(), 'Sign in with Discord'));
      addGoogle(box, '/#/account');
      clear(body, h('div.card', h('h2', 'Sign in first'), h('p.muted', 'Sign in to see and link your sign-in methods.'), box));
    } else clear(body, errorBox(e));
    return;
  }
  const notes = [];
  if (query && query.get('linked') === 'google') notes.push(h('div.notice.ok', 'Google is linked. You can now sign in with either one.'));
  if (query && query.get('linked') === 'discord') notes.push(h('div.notice.ok', 'Discord is linked. Your account is now your Discord account, with everything it had before.'));
  if (query && query.get('error')) notes.push(h('div.notice.danger', query.get('error').slice(0, 300)));
  const mergeToken = query && query.get('merge');
  const draw = () => {
    const u = d.user, m = d.methods;
    const rows = [];
    rows.push(h('div.acct-method',
      h('span.acct-ic.discord', discordMark(22)),
      h('div.grow', h('strong', 'Discord'), h('div.small.muted', m.discord ? `Linked: ${m.discord.username || m.discord.name}` : 'Not linked')),
      m.discord
        ? (m.canUnlinkDiscord ? h('button.btn.ghost.sm', { type: 'button', onclick: async (e) => {
          if (!confirm(`Unlink Discord (${m.discord.username || m.discord.name})?\n\nThis account then signs in with Google only (${m.google.email}). Its teams, plans, files and AI Fusion chats stay with it, under a new Forge ID.\n\nForge Sync needs both Discord and Google, and the Discord bots need Discord, so neither works on this account until you link a Discord account again. Signing in with Discord later opens a separate, empty account.`)) return;
          e.target.disabled = true;
          try { await post('/api/account/unlink', { which: 'discord' }); toast('Discord unlinked'); location.reload(); } catch (err) { e.target.disabled = false; toast(err.message, 'error'); }
        } }, 'Unlink') : h('span.badge.ok', 'Linked'))
        : h('button.btn.primary.sm', { type: 'button', onclick: () => {
          if (confirm('Link a Discord account?\n\nYour Forge account becomes that Discord account. Your teams, plans, files and AI Fusion chats come with it, and you can sign in with Discord or Google afterwards.')) location.href = '/auth/login?link=1&switch=1&next=' + encodeURIComponent('/#/account');
        } }, 'Link Discord')));
    const gRow = h('div.acct-method',
      h('span.acct-ic', googleMark(22)),
      h('div.grow', h('strong', 'Google'), h('div.small.muted', m.google ? `Linked: ${m.google.email}` : d.google ? 'Not linked' : 'Not available on this site yet')),
      m.google
        ? (m.canUnlinkGoogle ? h('button.btn.ghost.sm', { type: 'button', onclick: async (e) => {
          if (!confirm(`Unlink ${m.google.email}?\n\nYou will sign in with Discord only. Forge Sync needs both Discord and Google, so Forge Sync stops working on this account until you link Google again. The Discord bots keep working.`)) return;
          e.target.disabled = true;
          try { d = await post('/api/account/unlink', { which: 'google' }); toast('Google unlinked'); draw(); } catch (err) { e.target.disabled = false; toast(err.message, 'error'); }
        } }, 'Unlink') : h('span.badge.ok', 'Linked'))
        : d.google ? h('a.btn.primary.sm', { href: '/auth/google/login?link=1&next=' + encodeURIComponent('/#/account') }, 'Link Google') : null);
    rows.push(gRow);
    const mergeCard = mergeToken ? h('div.card.acct-merge',
      h('h2', 'Combine two accounts?'),
      h('p', `That Google account already has its own Forge account (${query.get('name') || 'Google account'}). Combine it into this one?`),
      h('p.small.muted', 'Its teams, plans, files and AI Fusion chats move into this account, and both sign-ins then open this account. This can not be undone.'),
      h('div.row', { style: { gap: '8px' } },
        h('button.btn.primary', { type: 'button', onclick: async (e) => {
          e.target.disabled = true;
          try { d = await post('/api/account/merge', { token: mergeToken }); toast('Accounts combined'); history.replaceState(null, '', '#/account?linked=google'); location.reload(); }
          catch (err) { e.target.disabled = false; toast(err.message, 'error'); }
        } }, 'Combine them'),
        h('a.btn', { href: '#/account' }, 'Cancel'))) : null;
    const extra = acct ? accountCards(acct) : {};
    clear(body,
      ...notes, mergeCard, extra.suspended || null,
      h('div.card', h('div.row', { style: { gap: '14px', alignItems: 'center' } },
        u.avatar ? h('img', { src: u.avatar, alt: '', width: 56, height: 56, style: { borderRadius: '50%' } }) : h('span.acct-ic.big', icon('user')),
        h('div', h('h2', { style: { margin: 0 } }, u.name), h('div.small.muted', u.email || (isGoogleAccount(u.id) ? 'Google account' : `Discord account ${u.username || ''}`))))),
      extra.idCard || null, extra.planCard || null, extra.joinedCard || null,
      h('div.card', h('h2', 'Sign-in methods'),
        h('p.muted', 'Sign in with Discord, Google, or both. Linking means either one opens the same account, with the same teams, plans and files.'),
        h('div.acct-methods', rows),
        m.discord && m.google ? h('p.small.muted', 'You can unlink either one. The other one then signs you in.')
          : h('p.small.muted', 'This is your only way to sign in, so it can\'t be unlinked. Link the other one first if you want to switch.'),
        isGoogleAccount(u.id) ? h('p.small.muted', 'Signed in with Google only. Link Discord to use Forge: the Discord bots need Discord, and Forge Sync needs both Discord and Google.') : null),
      browserCard,
      h('div.card', h('h2', 'Help and legal'),
        h('p.muted', { style: { marginTop: 0 } }, 'Questions about your plan, storage or account? Message the Forge team on Discord and include your Forge ID.'),
        h('div.row', { style: { gap: '8px', flexWrap: 'wrap' } }, h('a.btn.sm', { href: '/terms' }, 'Terms of Service'), h('a.btn.sm', { href: '/privacy' }, 'Privacy Policy'), h('a.btn.sm', { href: siteUrl('sync', '#/sync#pricing') }, 'Plans and pricing'),
          h('button.btn.sm', { type: 'button', onclick: () => signOut(false) }, icon('logout'), 'Sign out'))));
  };
  // Accounts on this browser: switch in one click, sign one out, or add another.
  const browserCard = h('div.card', h('h2', 'Accounts on this browser'), h('p.muted', 'Signed in to more than one Forge account? Switch between them here or from your picture at the top of any page.'));
  const browserList = h('div.acct-methods');
  browserCard.append(browserList, h('div.row', { style: { gap: '8px', marginTop: '12px', flexWrap: 'wrap' } },
    h('a.btn.sm', { href: addAccountUrl() }, icon('plus'), 'Add another account')));
  acctApi('accounts').then(({ accounts = [] }) => {
    clear(browserList, accounts.map((a) => h('div.acct-method',
      avatarOf(a, 40),
      h('div.grow', h('strong', a.name), h('div.small.muted', a.detail)),
      a.current ? h('span.badge.ok', 'Using now') : h('div.row', { style: { gap: '6px' } },
        h('button.btn.primary.sm', { type: 'button', onclick: async (e) => { e.target.disabled = true; try { await switchAccount(a.key); } catch (err) { e.target.disabled = false; toast(err.message, 'error'); } } }, 'Switch'),
        h('button.btn.ghost.sm', { type: 'button', title: 'Sign this account out of this browser', onclick: async (e) => {
          e.target.disabled = true;
          try { await acctApi('forget', { key: a.key }); e.target.closest('.acct-method').remove(); toast(`${a.name} signed out`); } catch (err) { e.target.disabled = false; toast(err.message, 'error'); }
        } }, 'Sign out')))));
  }).catch(() => {});
  draw();
}

/** #/signin?next=... : Discord, plus Google on sync.forgedashboard.org (Forge Sync needs both), then back to where they were. */
export function renderSignIn(app, { query, legalLinks } = {}) {
  const want = String((query && query.get('next')) || '/#/');
  const next = /^\/(games)?#\/[\w\/-]{0,200}$/.test(want) ? want : '/#/';
  // ?add=1: adding another account (the one you're using stays signed in; switch from your picture).
  const adding = Boolean(query && query.get('add'));
  const sync = hostKind() === 'sync';
  document.title = adding ? 'Add another account · Forge' : 'Sign in · Forge';
  clear(app, h('main.landing', h('div.landing-box',
    h('img.logo', { src: '/assets/forge-logo.webp', alt: 'Forge logo', width: 120, height: 120 }),
    h('h1', adding ? 'Add another account' : 'Sign in to Forge'),
    h('p.muted', adding ? 'Sign in with the other account. You stay signed in to this one too, and can switch between them from your picture at the top of any page.'
      : sync ? 'Forge Sync needs both Discord and Google on your Forge account. Sign in with either one, then link the other on your Account page.'
      : 'Sign in with your Discord account.'),
    // The Discord bots and games: Discord only. Forge Sync: Discord or Google (it needs both linked).
    (sync ? (box) => addGoogle(box, next, adding ? { label: 'Add a Google account' } : undefined) : (box) => box)(
      h('div.login-buttons', h('a.btn.big.discord-login', { href: `/auth/login?next=${encodeURIComponent(next)}${adding ? '&switch=1' : ''}` }, discordMark(), adding ? 'Add a Discord account' : 'Sign in with Discord'))),
    h('p.small.muted', sync ? 'Forge only reads who you are (name, picture, and email for Google). Never your password or messages.' : 'Forge only reads who you are (your Discord name and picture). Never your password or messages.'),
    legalLinks ? legalLinks() : null)));
}
