// Casino: blackjack, slots, roulette, coinflip and dice. Same rules and wallet as in Discord;
// a blackjack hand started in Discord shows up here and can be finished here.
import { h, clear, icon } from '../../ui.js';
import { G, money, fmt, act, betInput, card, rich } from '../kit.js';

const GAMES = [
  { id: 'blackjack', label: 'Blackjack', emoji: '🃏', blurb: 'Beat the dealer to 21. Blackjack pays 3 to 2.' },
  { id: 'slots', label: 'Slots', emoji: '🎰', blurb: 'Three reels. Three diamonds pay 500x.' },
  { id: 'roulette', label: 'Roulette', emoji: '🎡', blurb: 'European wheel. A single number pays 36x.' },
  { id: 'coinflip', label: 'Coinflip', emoji: '🪙', blurb: 'Heads or tails, double or nothing.' },
  { id: 'dice', label: 'Dice', emoji: '🎲', blurb: 'Two dice each. Higher total wins, ties give your bet back.' }
];

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
let lastBet = 100;

export async function render(out) {
  const allowed = new Set(G.home.config.features?.games || GAMES.map(g => g.id));
  const games = GAMES.filter(g => allowed.has(g.id));
  const want = new URLSearchParams(location.hash.split('?')[1] || '').get('game');
  let current = games.find(g => g.id === want) || games[0];
  const stage = h('div.g-stage');
  const tabs = h('div.g-gametabs', { role: 'tablist', 'aria-label': 'Games' });
  const drawTabs = () => clear(tabs, games.map(g => h('button.g-gametab', { type: 'button', role: 'tab', 'aria-selected': String(g === current), onclick: () => { current = g; drawTabs(); open(); } },
    h('span.g-gametab-emoji', g.emoji), h('span', g.label))));
  const open = () => {
    const fn = { blackjack, slots, roulette, coinflip, dice }[current.id];
    clear(stage, h('p.muted', current.blurb), fn());
  };
  if (!games.length) return clear(out, h('h1', 'Casino'), h('div.card.empty', h('h3', 'All games are switched off in this server')));
  drawTabs();
  open();
  clear(out,
    h('div.g-pagehead', h('h1', 'Casino'), h('span.small.muted', `Bets ${fmt(G.home.config.minBet)} to ${fmt(G.home.config.maxBet)}`)),
    tabs, stage);
}

function playButton(label, onPlay, bet) {
  const b = h('button.btn.primary.big.g-play', { type: 'button' }, label);
  b.addEventListener('click', async () => {
    const amount = bet.read();
    if (!Number.isFinite(amount) || amount <= 0) return bet.input.focus();
    lastBet = amount;
    b.disabled = true;
    try { await onPlay(amount); } finally { b.disabled = false; }
  });
  bet.input.addEventListener('keydown', e => { if (e.key === 'Enter') b.click(); });
  return b;
}

function outcome(net, extra = null) {
  if (net > 0) return h('div.g-outcome.win', 'You won ', money(net), extra);
  if (net < 0) return h('div.g-outcome.lose', 'You lost ', money(-net), extra);
  return h('div.g-outcome.push', 'Push: your bet came back', extra);
}

// ---------------- blackjack ----------------
function blackjack() {
  const wrap = h('div.g-bj');
  const bet = betInput(lastBet);
  let tips = false;
  let aiLinked = false;
  const draw = (v) => {
    if (!v || v.phase === 'done') {
      const deal = playButton('Deal', async (amount) => { const d = await act('game.blackjack', { move: 'start', bet: amount }); if (d) { tips = d.aiTips; aiLinked = d.aiLinked; draw(d.hand); } }, bet);
      clear(wrap,
        v ? table(v) : h('div.g-felt.empty', h('div.g-felt-text', 'Place your bet')),
        v ? outcome(v.net, v.insuranceResult ? h('span.small', ` · insurance ${v.insuranceResult}`) : null) : null,
        v?.levelUp ? h('div.g-levelup', `⬆️ Level ${v.levelUp}!`) : null,
        h('div.g-controls', bet, deal));
      return;
    }
    const label = { hit: 'Hit', stand: 'Stand', double: 'Double', split: 'Split', insure: 'Take insurance', noinsure: 'No insurance' };
    const advice = h('div.g-advice', { 'aria-live': 'polite' });
    const buttons = v.moves.map(m => h(`button.btn.big${m === 'hit' || m === 'noinsure' ? '.primary' : ''}`, { type: 'button', onclick: async (e) => {
      for (const b of wrap.querySelectorAll('.g-moves button')) b.disabled = true;
      const d = await act('game.blackjack', { move: m, gameId: v.id }, e.currentTarget);
      if (d) return draw(d.hand);
      const fresh = await act('game.blackjack', { move: 'view' });
      draw(fresh?.hand && fresh.hand.phase !== 'done' ? fresh.hand : null);
    } }, label[m]));
    const ask = tips ? h('button.btn.ghost', { type: 'button', onclick: async (e) => {
      clear(advice, h('span.muted', 'Thinking…'));
      const d = await act('game.ask', {}, e.currentTarget);
      clear(advice, d ? h('div', h('strong', d.fromAI ? '✨ Forge AI: ' : '📘 Basic strategy: '), d.text) : null);
    } }, '✨ Ask Forge AI') : null;
    clear(wrap,
      table(v),
      v.phase === 'insurance' ? h('p.small', 'The dealer shows an ace. Insurance costs ', money(v.insuranceCost), ' and pays 2 to 1 if they have blackjack.') : null,
      h('div.g-moves', buttons, ask),
      advice,
      h('p.small.muted', 'Bet ', money(v.bet), v.staked !== v.bet ? [' · total in ', money(v.staked)] : null, aiLinked || !tips ? '' : ' · Forge AI isn\'t in this server, so tips come from the strategy chart.'));
  };
  act('game.blackjack', { move: 'view' }).then(d => { tips = d?.aiTips; aiLinked = d?.aiLinked; draw(d?.hand && d.hand.phase !== 'done' ? d.hand : null); });
  clear(wrap, h('div.g-felt.empty', h('div.g-felt-text', 'Shuffling…')));
  return wrap;
}

function table(v) {
  const done = v.phase === 'done';
  const RES = { blackjack: 'Blackjack!', win: 'Win', lose: 'Lose', bust: 'Bust', push: 'Push' };
  return h('div.g-felt',
    h('div.g-seat', h('div.g-seat-label', `Dealer · ${done ? v.dealer.total : `${v.dealer.total} + ?`}`),
      h('div.g-cards', v.dealer.cards.map((c, i) => card(c, false, i * 90)), Array.from({ length: v.dealer.hidden }, (_, i) => card(null, true, (v.dealer.cards.length + i) * 90)))),
    h('div.g-hands', v.hands.map((hd, i) => h(`div.g-seat${hd.active ? '.active' : ''}`,
      h('div.g-seat-label', `${v.hands.length > 1 ? `Hand ${i + 1}` : 'You'} · ${hd.soft && hd.total < 21 ? `soft ${hd.total}` : hd.total}${hd.doubled ? ' · doubled' : ''}`),
      h('div.g-cards', hd.cards.map((c, n) => card(c, false, n * 90))),
      hd.result ? h(`span.badge.${hd.result === 'win' || hd.result === 'blackjack' ? 'ok' : hd.result === 'push' ? 'push' : 'danger'}`, RES[hd.result]) : null))));
}

// ---------------- slots ----------------
const REEL = ['🍒', '🍋', '🍊', '🍇', '🔔', '⭐', '💎'];
function slots() {
  const bet = betInput(lastBet);
  const reels = [0, 1, 2].map(() => h('div.g-reel', '🎰'));
  const res = h('div.g-res', { 'aria-live': 'polite' });
  const spin = playButton('Spin', async (amount) => {
    clear(res);
    reels.forEach(r => r.classList.add('spinning'));
    const tick = setInterval(() => reels.forEach(r => { if (r.classList.contains('spinning')) r.textContent = REEL[Math.floor(Math.random() * REEL.length)]; }), 70);
    const d = await act('game.play', { game: 'slots', bet: amount });
    if (!d) { clearInterval(tick); reels.forEach(r => { r.classList.remove('spinning'); r.textContent = '🎰'; }); return; }
    for (let i = 0; i < 3; i++) { if (!reduced()) await sleep(260); reels[i].classList.remove('spinning'); reels[i].textContent = d.result.reels[i]; }
    clearInterval(tick);
    const r = d.result;
    clear(res, outcome(r.payout - r.bet, r.mult ? h('span.small', ` · ${r.mult}x${r.jackpot ? ' 💎 JACKPOT' : ''}`) : null), r.levelUp ? h('div.g-levelup', `⬆️ Level ${r.levelUp}!`) : null);
  }, bet);
  const pay = h('div.g-paytable',
    [['💎💎💎', 500], ['⭐⭐⭐', 150], ['🔔🔔🔔', 65], ['🍇🍇🍇', 30], ['🍊🍊🍊', 15], ['🍋🍋🍋', 10], ['🍒🍒🍒', 8], ['Any two 🍒', 2]]
      .map(([s, x]) => h('div.g-pay-row', h('span', s), h('strong', `${x}x`))));
  return h('div.g-slots', h('div.g-machine', reels), res, h('div.g-controls', bet, spin), h('details', h('summary', 'Payouts'), pay));
}

// ---------------- roulette ----------------
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const colorOf = (n) => (n === 0 ? 'green' : RED.has(n) ? 'red' : 'black');
function roulette() {
  const bet = betInput(lastBet);
  let space = 'red';
  const spaces = [['red', 'Red', '2x'], ['black', 'Black', '2x'], ['odd', 'Odd', '2x'], ['even', 'Even', '2x'], ['low', '1 to 18', '2x'], ['high', '19 to 36', '2x'], ['dozen1', '1st 12', '3x'], ['dozen2', '2nd 12', '3x'], ['dozen3', '3rd 12', '3x'], ['green', 'Green 0', '36x']];
  const chips = h('div.g-spaces', { role: 'radiogroup', 'aria-label': 'Where to bet' });
  const num = h('input', { type: 'number', min: 0, max: 36, placeholder: '0-36', 'aria-label': 'Or a single number', style: { width: '90px' } });
  const drawChips = () => clear(chips, spaces.map(([k, l, p]) => h(`button.g-space.${k}`, { type: 'button', role: 'radio', 'aria-checked': String(space === k), onclick: () => { space = k; num.value = ''; drawChips(); } }, h('span', l), h('small', p))));
  num.addEventListener('input', () => { if (num.value !== '') { space = String(Math.max(0, Math.min(36, parseInt(num.value, 10) || 0))); drawChips(); } });
  drawChips();
  const ball = h('div.g-ball.green', '0');
  const res = h('div.g-res', { 'aria-live': 'polite' });
  const spin = playButton('Spin', async (amount) => {
    clear(res);
    ball.classList.add('spinning');
    const tick = setInterval(() => { const n = Math.floor(Math.random() * 37); ball.textContent = n; ball.className = `g-ball spinning ${colorOf(n)}`; }, 80);
    const d = await act('game.play', { game: 'roulette', bet: amount, space });
    if (!reduced()) await sleep(700);
    clearInterval(tick);
    if (!d) { ball.className = 'g-ball green'; ball.textContent = '0'; return; }
    const r = d.result;
    ball.className = `g-ball ${r.color}`;
    ball.textContent = r.number;
    clear(res, h('p', `Landed on ${r.color} ${r.number}. You bet on ${r.spaceLabel}.`), outcome(r.payout - r.bet), r.levelUp ? h('div.g-levelup', `⬆️ Level ${r.levelUp}!`) : null);
  }, bet);
  return h('div.g-roulette', h('div.g-wheel', ball), chips, h('div.row', h('span.small.muted', 'Or one number (pays 36x):'), num), res, h('div.g-controls', bet, spin));
}

// ---------------- coinflip ----------------
function coinflip() {
  const bet = betInput(lastBet);
  let side = 'heads';
  const coin = h('div.g-coin', h('div.g-coin-face', 'H'));
  const pick = h('div.row', { role: 'radiogroup', 'aria-label': 'Your call' });
  const drawPick = () => clear(pick, ['heads', 'tails'].map(s => h('button.g-space', { type: 'button', role: 'radio', 'aria-checked': String(side === s), onclick: () => { side = s; drawPick(); } }, s === 'heads' ? 'Heads' : 'Tails')));
  drawPick();
  const res = h('div.g-res', { 'aria-live': 'polite' });
  const flip = playButton('Flip', async (amount) => {
    clear(res);
    coin.classList.remove('flip-h', 'flip-t');
    void coin.offsetWidth;
    const d = await act('game.play', { game: 'coinflip', bet: amount, side });
    if (!d) return;
    const r = d.result;
    coin.classList.add(r.landed === 'heads' ? 'flip-h' : 'flip-t');
    if (!reduced()) await sleep(900);
    clear(coin, h('div.g-coin-face', r.landed === 'heads' ? 'H' : 'T'));
    clear(res, h('p', `It landed ${r.landed}.`), outcome(r.payout - r.bet), r.levelUp ? h('div.g-levelup', `⬆️ Level ${r.levelUp}!`) : null);
  }, bet);
  return h('div.g-coinflip', coin, pick, res, h('div.g-controls', bet, flip));
}

// ---------------- dice ----------------
const FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
function dice() {
  const bet = betInput(lastBet);
  const mine = [h('div.g-die', '⚀'), h('div.g-die', '⚀')];
  const house = [h('div.g-die', '⚀'), h('div.g-die', '⚀')];
  const res = h('div.g-res', { 'aria-live': 'polite' });
  const roll = playButton('Roll', async (amount) => {
    clear(res);
    const all = [...mine, ...house];
    all.forEach(d => d.classList.add('rolling'));
    const tick = setInterval(() => all.forEach(d => { d.textContent = FACES[1 + Math.floor(Math.random() * 6)]; }), 70);
    const d = await act('game.play', { game: 'dice', bet: amount });
    if (!reduced()) await sleep(600);
    clearInterval(tick);
    all.forEach(x => x.classList.remove('rolling'));
    if (!d) return;
    const r = d.result;
    r.you.forEach((n, i) => { mine[i].textContent = FACES[n]; });
    r.house.forEach((n, i) => { house[i].textContent = FACES[n]; });
    clear(res, outcome(r.payout - r.bet, h('span.small', ` · ${r.you[0] + r.you[1]} vs ${r.house[0] + r.house[1]}`)), r.levelUp ? h('div.g-levelup', `⬆️ Level ${r.levelUp}!`) : null);
  }, bet);
  return h('div.g-dice',
    h('div.g-dice-row', h('div', h('div.small.muted', 'You'), h('div.row', mine)), h('div.g-vs', 'vs'), h('div', h('div.small.muted', 'House'), h('div.row', house))),
    res, h('div.g-controls', bet, roll));
}

export { rich, icon };
