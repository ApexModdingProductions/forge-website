// Shared bits for the Forge Games pages: money formatting, result cards, playing cards, live wallet.
import { gamesBot } from '../api.js';
import { h, avatar, emojiNode, icon, toast } from '../ui.js';
import { siteUrl } from '../sites.js';

export const G = {
  home: null,      // player.home for the open server
  listeners: new Set(),
  // Links: player pages live on the Forge Games Dashboard (/games#/<server>/<page>),
  // staff pages in the Forge Discord dashboard (/#/games/g/<server>/<page>).
  href: (page) => siteUrl('games', `#/${G.home?.guild?.id || ''}/${page}`),
  manage: (page = 'overview') => `/#/games/g/${G.home?.guild?.id || ''}/${page}`
};

/** Is this part of Forge Games switched on in the open server? (missing info = on) */
export const on = (key) => G.home?.config?.features?.[key] !== false;

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
export { fmt };

/** An icon from the shared set at a fixed size, for places without their own size rule. */
export function ic(name, size = 18) {
  const s = icon(name);
  s.setAttribute('width', size);
  s.setAttribute('height', size);
  s.style.verticalAlign = '-0.2em';
  return s;
}

/** A server's emoji (item, job, currency): custom Discord emojis as their picture, normal ones as they are. */
export function glyph(e) {
  const s = String(e || '');
  if (/^<a?:\w+:\d+>$/.test(s)) return emojiNode(s);
  return s.startsWith('<') ? '🎁' : s;
}

/** "Level 5!" after a level up. */
export const levelUp = (n) => (n ? h('div.g-levelup', ic('up'), ` Level ${n}!`) : null);

/** "🪙 1,234" (the server's own currency symbol). */
const sym = () => glyph(G.home?.config?.currencyEmoji || '🪙');
export function money(n, cls = '') {
  return h(`span.money${cls ? '.' + cls : ''}`, h('span.sym', sym()), fmt(n));
}

/** Text from the bot with {m:123}, **bold** and <@id> → nodes. */
export function rich(text, people = {}) {
  const out = [];
  const re = /\{m:(-?\d+)\}|\*\*(.+?)\*\*|<@!?(\d{17,20})>|<@&(\d{17,20})>|<#(\d{17,20})>/g;
  let last = 0, m;
  const s = String(text ?? '');
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    if (m[1] !== undefined) out.push(money(Number(m[1])));
    else if (m[2] !== undefined) out.push(h('strong', m[2]));
    else if (m[3]) out.push(h('span.mention', `@${people[m[3]]?.name || 'someone'}`));
    else if (m[4]) out.push(h('span.mention', '@role'));
    else if (m[5]) out.push(h('span.mention', '#channel'));
    last = re.lastIndex;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

/** An action result from the bot as a card. */
export function resultCard(r, people) {
  if (!r) return null;
  const tone = { good: 'ok', bad: 'danger', warn: 'warn', info: '' }[r.tone] ?? '';
  return h(`div.g-result${tone ? '.' + tone : ''}`, { role: 'status' },
    r.title ? h('div.g-result-title', rich(r.title)) : null,
    (r.lines || []).filter(Boolean).map(l => h('div', rich(l, people))),
    levelUp(r.levelUp));
}

/** Playing card. */
export function card(c, hidden = false, delay = 0) {
  if (hidden) return h('div.pcard.back', { style: { animationDelay: `${delay}ms` }, 'aria-label': 'Face down card' });
  const red = c.s === '♥' || c.s === '♦';
  return h(`div.pcard${red ? '.red' : ''}`, { style: { animationDelay: `${delay}ms` }, 'aria-label': `${c.r}${c.s}` },
    h('span.pc-top', c.r, h('br'), c.s), h('span.pc-mid', c.s), h('span.pc-bot', c.r, h('br'), c.s));
}

/** Keep the sidebar wallet (and any page listening) up to date. */
export function setWallet(w) {
  if (!w || !G.home) return;
  G.home.wallet = w;
  for (const fn of G.listeners) { try { fn(w); } catch {} }
}
export function onWallet(fn) { G.listeners.add(fn); return () => G.listeners.delete(fn); }

/** Run a game/money call: shows errors as toasts, updates the wallet, returns the data (or null). */
export async function act(action, body = {}, button = null) {
  if (button) button.disabled = true;
  try {
    const d = await gamesBot(action, body);
    if (d?.wallet) setWallet(d.wallet);
    return d;
  } catch (err) {
    toast(err.message, 'error');
    return null;
  } finally {
    if (button) button.disabled = false;
  }
}

/** Bet input with quick buttons (half, double, min, max). */
export function betInput(start = 100) {
  const input = h('input.bet-input', { type: 'text', inputmode: 'numeric', value: String(start), 'aria-label': 'Bet', autocomplete: 'off' });
  const cash = () => Math.max(0, G.home?.wallet?.cash || 0);
  const maxBet = () => Math.min(cash(), G.home?.config?.maxBet || Infinity);
  const set = (n) => { input.value = String(Math.max(G.home?.config?.minBet || 1, Math.floor(n))); };
  const read = () => {
    const s = input.value.trim().toLowerCase().replace(/[,_\s]/g, '');
    if (s === 'all' || s === 'max') return maxBet();
    if (s === 'half') return Math.floor(cash() / 2);
    const m = s.match(/^(\d+(?:\.\d+)?)([kmb])?$/);
    return m ? Math.floor(Number(m[1]) * ({ k: 1e3, m: 1e6, b: 1e9 }[m[2]] || 1)) : NaN;
  };
  const quick = (label, fn) => h('button.btn.sm', { type: 'button', onclick: () => { const v = read(); set(fn(Number.isFinite(v) ? v : 0)); } }, label);
  const el = h('div.bet-box',
    h('label.bet-label', h('span.sym', sym()), input),
    h('div.row', quick('Half', v => v / 2), quick('Double', v => v * 2), quick('Min', () => G.home?.config?.minBet || 1), quick('Max', () => maxBet())));
  el.read = read;
  el.input = input;
  return el;
}

export function countdown(ms) {
  const s = Math.ceil(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.ceil(s / 60);
  if (m < 60) return `${m}m`;
  const hr = Math.floor(m / 60), r = m % 60;
  if (hr < 48) return r ? `${hr}h ${r}m` : `${hr}h`;
  return `${Math.floor(hr / 24)}d ${hr % 24}h`;
}

export function personChip(p) {
  if (!p) return h('span.muted', 'Unknown');
  return h('span.person', avatar(p.avatar, p.name, 28), h('span', p.name));
}
