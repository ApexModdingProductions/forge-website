// Sign in with Discord or Google, and the account page (#/account): see and link sign-in methods.
import { h, clear, icon, loading, toast, errorBox } from './ui.js';

let googleReady = null; // does the website have Google sign-in set up?
/** True when "Sign in with Google" works on this site. */
export async function googleOn() {
  if (googleReady !== null) return googleReady;
  try { const r = await fetch('/api/session', { cache: 'no-store', headers: { 'X-Forge': '1' } }); googleReady = Boolean((await r.json()).google); }
  catch { googleReady = false; }
  return googleReady;
}

/** An account made with Google (not a Discord account). */
export const isGoogleAccount = (id) => /^9\d{18}$/.test(String(id || ''));

// Google's "G" mark, drawn inline (no external image).
export function googleMark(size = 20) {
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
export function addGoogle(box, next, opts) {
  googleOn().then((on) => { if (on) box.append(googleButton(next, opts)); });
  return box;
}

const post = async (url, body = {}) => {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forge': '1' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j.data;
};

/** The account page: who you are, how you sign in, and linking Discord and Google together. */
export async function renderAccount(app, { query, legalLinks, back = '/#/' } = {}) {
  document.title = 'Your account · Forge';
  const body = h('div.stack', loading());
  clear(app, h('main.account-page', h('div.account-wrap',
    h('a.small.muted', { href: back }, '← Back'),
    h('h1', 'Your account'), body, legalLinks ? legalLinks() : null)));
  let d;
  try { d = await post('/api/account/get'); }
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
      m.discord ? h('span.badge.ok', 'Linked')
        : h('button.btn.primary.sm', { type: 'button', onclick: () => {
          if (confirm('Link a Discord account?\n\nYour Forge account becomes that Discord account. Your teams, plans, files and AI Fusion chats come with it, and you can sign in with Discord or Google afterwards.')) location.href = '/auth/login?link=1&switch=1&next=' + encodeURIComponent('/#/account');
        } }, 'Link Discord')));
    const gRow = h('div.acct-method',
      h('span.acct-ic', googleMark(22)),
      h('div.grow', h('strong', 'Google'), h('div.small.muted', m.google ? `Linked: ${m.google.email}` : d.google ? 'Not linked' : 'Not available on this site yet')),
      m.google
        ? (m.canUnlinkGoogle ? h('button.btn.ghost.sm', { type: 'button', onclick: async (e) => {
          if (!confirm(`Unlink ${m.google.email}? You will sign in with Discord only.`)) return;
          e.target.disabled = true;
          try { d = await post('/api/account/unlink'); toast('Google unlinked'); draw(); } catch (err) { e.target.disabled = false; toast(err.message, 'error'); }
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
    clear(body,
      ...notes, mergeCard,
      h('div.card', h('div.row', { style: { gap: '14px', alignItems: 'center' } },
        u.avatar ? h('img', { src: u.avatar, alt: '', width: 56, height: 56, style: { borderRadius: '50%' } }) : h('span.acct-ic.big', icon('user')),
        h('div', h('h2', { style: { margin: 0 } }, u.name), h('div.small.muted', u.email || (isGoogleAccount(u.id) ? 'Google account' : `Discord account ${u.username || ''}`))))),
      h('div.card', h('h2', 'Sign-in methods'),
        h('p.muted', 'Sign in with Discord, Google, or both. Linking means either one opens the same account, with the same teams, plans and files.'),
        h('div.acct-methods', rows),
        isGoogleAccount(u.id) ? h('p.small.muted', 'Signed in with Google only: the Discord bots and Discord server tools need a Discord account. Link Discord to use them.') : null));
  };
  draw();
}

/** #/signin?next=/#/sync : choose Discord or Google, then back to where they were. */
export function renderSignIn(app, { query, legalLinks } = {}) {
  const want = String((query && query.get('next')) || '/#/');
  const next = /^\/(games)?#\/[\w\/-]{0,200}$/.test(want) ? want : '/#/';
  document.title = 'Sign in · Forge';
  clear(app, h('main.landing', h('div.landing-box',
    h('img.logo', { src: '/assets/forge-logo.webp', alt: 'Forge logo', width: 120, height: 120 }),
    h('h1', 'Sign in to Forge'),
    h('p.muted', 'Use Discord or Google. If you have both, link them later on your Account page so either one opens the same account.'),
    addGoogle(h('div.login-buttons', h('a.btn.big.discord-login', { href: `/auth/login?next=${encodeURIComponent(next)}` }, discordMark(), 'Sign in with Discord')), next),
    h('p.small.muted', 'Forge only reads who you are (name, picture, and email for Google). Never your password or messages.'),
    legalLinks ? legalLinks() : null)));
}
