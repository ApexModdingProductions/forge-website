// Wallet: cash and bank, claims, deposit/withdraw, paying a friend, AI tips switch.
import { h, clear, icon, switchInput, toast } from '../../ui.js';
import { gamesBot } from '../../api.js';
import { G, money, fmt, act, resultCard, onWallet, countdown, on } from '../kit.js';

export async function render(out, ctx) {
  const home = G.home;
  const w = () => home.wallet;
  const feedback = h('div.g-feed', { 'aria-live': 'polite' });
  const show = (node) => { clear(feedback, node); };

  // ----- hero -----
  const hero = h('div.g-hero');
  const drawHero = () => {
    const x = w();
    const lv = x.level;
    clear(hero,
      h('div.g-hero-main',
        h('div.g-hero-item', h('div.lbl', 'Cash'), h('div.big', money(x.cash, x.cash < 0 ? 'neg' : '')), h('div.small.muted', x.cash < 0 ? 'In debt: earnings pay it off first' : on('robEnabled') ? 'Can be robbed' : 'Your spending money')),
        on('featBank') ? h('div.g-hero-item', h('div.lbl', 'Bank'), h('div.big', money(x.bank)), h('div.small.muted', x.bankLimit === null ? 'Safe · no limit' : `Safe · limit ${fmt(x.bankLimit)}`)) : null,
        h('div.g-hero-item', h('div.lbl', 'Net worth'), h('div.big', money(x.netWorth)), h('div.small.muted', x.rank ? `#${x.rank} in ${home.guild.name}` : 'Not ranked yet'))),
      !on('featLevels') ? null : h('div.g-level',
        h('div.row.between', h('strong', `Level ${lv.level}`), h('span.small.muted', `${fmt(lv.into)} / ${fmt(lv.need)} XP`)),
        h('div.g-bar', h('span', { style: { width: `${Math.min(100, (lv.into / Math.max(1, lv.need)) * 100)}%` } }))),
      h('div.g-tags',
        x.streak ? h('span.badge.accent', `🔥 ${x.streak} day streak`) : null,
        x.job ? h('span.badge', `${x.job.emoji} ${x.job.rank} ${x.job.name}`) : null,
        x.jailLeft ? h('span.badge.danger', `⛓️ Jail ${countdown(x.jailLeft)}`) : null,
        x.frozen ? h('span.badge.danger', `🧊 Frozen${x.frozenReason ? `: ${x.frozenReason}` : ''}`) : null,
        x.luckLeft ? h('span.badge.ok', `🍀 Lucky for ${countdown(x.luckLeft)}`) : null,
        x.boosts?.earn ? h('span.badge.ok', `💰 +${x.boosts.earn.pct}% earnings for ${countdown(x.boosts.earn.left)}`) : null,
        x.boosts?.xp ? h('span.badge.ok', `📈 +${x.boosts.xp.pct}% XP for ${countdown(x.boosts.xp.left)}`) : null));
  };
  drawHero();
  onWallet(drawHero);

  // ----- claims -----
  const claims = h('div.g-claims');
  const drawClaims = () => {
    const list = (home.claims || []).filter(c => c.on);
    const ready = list.filter(c => !c.readyIn);
    const all = h('button.btn.primary', { type: 'button', disabled: !ready.length }, ready.length ? `Claim ${ready.length > 1 ? `all ${ready.length}` : ready[0].label.toLowerCase()}` : 'Nothing ready');
    all.addEventListener('click', async () => {
      const d = await act('player.claim', { kind: 'all' }, all);
      if (!d) return;
      home.claims = d.claims;
      shownAt = Date.now();
      show(resultCard({ tone: 'good', title: '🎁 Rewards claimed', lines: d.results.map(r => `${r.title}: {m:${r.gained}}${r.streak && r.title === 'Daily reward' ? ` · 🔥 ${r.streak} day streak` : ''}`), levelUp: d.results.map(r => r.levelUp).filter(Boolean).pop() }));
      drawClaims();
    });
    clear(claims,
      h('div.card-head', h('h2', 'Rewards'), all),
      h('div.g-claim-grid', list.map(c => h(`div.g-claim${c.readyIn ? '' : '.ready'}`,
        h('div.lbl', c.label), h('div', money(c.amount)),
        h('div.small', c.readyIn ? h('span.muted', `in ${countdown(c.readyIn - (Date.now() - shownAt))}`) : h('span.ok-text', 'Ready'))))));
  };
  let shownAt = Date.now();
  drawClaims();
  const claimTimer = setInterval(() => { if (!claims.isConnected) return clearInterval(claimTimer); drawClaims(); }, 30000);

  // ----- bank -----
  const amt = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'Amount, half or all', 'aria-label': 'Amount' });
  const dep = h('button.btn.primary', { type: 'button' }, 'Deposit');
  const wd = h('button.btn', { type: 'button' }, 'Withdraw');
  const bankMove = async (move, b) => {
    const d = await act('player.bank', { move, amount: amt.value.trim() || 'all' }, b);
    if (d) { amt.value = ''; show(resultCard({ tone: 'good', title: move === 'deposit' ? 'Deposited' : 'Withdrew', lines: [`{m:${d.amount}} ${move === 'deposit' ? 'is now safe in your bank' : 'moved to your cash'}.${d.fee ? ` Deposit fee: {m:${d.fee}}.` : ''}`] })); }
  };
  dep.addEventListener('click', () => bankMove('deposit', dep));
  wd.addEventListener('click', () => bankMove('withdraw', wd));
  const bank = h('div.card',
    h('h2', 'Bank'),
    h('p.muted.small', `Money in the bank can't be robbed. Leave the amount empty to move everything.${home.config.depositFeePct ? ` Deposits cost a ${home.config.depositFeePct}% fee.` : ''}${home.config.bankInterestPct ? ` The bank pays ${home.config.bankInterestPct}% interest a day.` : ''}`),
    h('div.row', amt, dep, wd));

  // ----- pay -----
  const pay = payCard(show);

  // ----- AI tips -----
  const ai = h('div.card',
    h('div.card-head', h('h2', '✨ Forge AI tips'),
      home.config.aiHelper ? switchInput(!w().aiHelperOff, async (on) => { const d = await act('player.ai', { on }); if (d) { w().aiHelperOff = d.aiHelperOff; toast(on ? 'Forge AI tips are on' : 'Forge AI tips are off'); } }) : h('span.badge', 'Off in this server')),
    h('p.muted.small', home.config.aiHelper
      ? 'Forge AI can read your wallet and games to give you tips (in blackjack, or when you ask it in Discord). It can never move your money or play for you.'
      : 'Staff can turn on the AI Game Helper in Settings.'));

  clear(out,
    h('div.g-pagehead', h('h1', 'Wallet'), h('div.row', h('a.btn', { href: G.href('play') }, icon('cards'), 'Casino'), h('a.btn', { href: G.href('earn') }, icon('bolt'), 'Earn'))),
    hero, feedback,
    (home.claims || []).some(c => c.on) ? h('div.card', claims) : null,
    h('div.grid.grid-2', on('featBank') ? bank : null, pay),
    ai);
}

function payCard(show) {
  const home = G.home;
  let to = null;
  const q = h('input', { type: 'search', placeholder: 'Search members by name', 'aria-label': 'Who to pay', autocomplete: 'off' });
  const list = h('div.g-people');
  const chosen = h('div');
  const amount = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'Amount', 'aria-label': 'Amount' });
  const send = h('button.btn.primary', { type: 'button', disabled: true }, 'Send');
  let timer = null;
  q.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (q.value.trim().length < 2) return clear(list);
      const found = await gamesBot('player.find', { query: q.value.trim() }).catch(() => []);
      clear(list, found.filter(p => p.id !== home.me.id).map(p => h('button.g-person', { type: 'button', onclick: () => { to = p; clear(list); q.value = ''; drawChosen(); } },
        p.avatar ? h('img', { src: p.avatar, alt: '', width: 24, height: 24 }) : null, h('span', p.name), h('span.small.muted', `@${p.username}`))));
    }, 250);
  });
  const drawChosen = () => {
    send.disabled = !to;
    clear(chosen, to ? h('div.g-person.picked', to.avatar ? h('img', { src: to.avatar, alt: '', width: 24, height: 24 }) : null, h('span', to.name), h('button.btn.ghost.sm', { type: 'button', onclick: () => { to = null; drawChosen(); } }, 'Change')) : null);
  };
  send.addEventListener('click', async () => {
    if (!to) return;
    const n = amount.value.trim();
    if (!n) return toast('How much?', 'error');
    if (!confirm(`Send ${n} to ${to.name}?`)) return;
    const d = await act('player.pay', { toId: to.id, amount: n }, send);
    if (d) { show(resultCard({ ...d.result, lines: [`You sent {m:${d.result.sent}} to ${to.name}.${d.result.tax ? ` Tax {m:${d.result.tax}}, so they got {m:${d.result.received}}.` : ''}`] })); amount.value = ''; }
  });
  return h('div.card',
    h('h2', 'Pay someone'),
    home.config.payEnabled ? [
      h('p.muted.small', `Sends from your cash.${home.config.payTaxPct ? ` ${home.config.payTaxPct}% tax.` : ''}`),
      q, list, chosen,
      h('div.row', { style: { marginTop: '8px' } }, amount, send)
    ] : h('p.muted', 'Paying other players is switched off in this server.'));
}
