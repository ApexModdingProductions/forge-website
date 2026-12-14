// Shop & items: buy, use, and sell what you found. What each item does comes from its effects.
import { h, clear } from '../../ui.js';
import { G, money, act, resultCard, onWallet, on } from '../kit.js';

const GROUPS = [['custom', 'Server shop'], ['tool', 'Tools'], ['protect', 'Protection'], ['use', 'Boosts']];
const emoji = (e) => (String(e || '').startsWith('<') ? '🎁' : e);

export async function render(out) {
  const feed = h('div.g-feed', { 'aria-live': 'polite' });
  const shopBox = h('div');
  const invBox = h('div');
  const d = await act('shop.list');
  if (!d) return clear(out, h('h1', 'Shop'), h('p.muted', 'Could not load the shop.'));
  const items = d.items;
  const show = (r) => clear(feed, resultCard(r));

  const drawShop = () => {
    if (!on('featShop')) return clear(shopBox, h('div.card.empty', h('h3', 'The shop is closed'), h('p', 'Staff have switched the shop off in this server.')));
    clear(shopBox, GROUPS.map(([k, label]) => {
      const list = items.filter(i => (k === 'custom' ? i.custom : !i.custom && i.kind === k));
      if (!list.length) return null;
      return h('section.g-shop-group', h('h2', label), h('div.g-items', list.map(it => {
        const owned = G.home.wallet.inventory.find(x => x.id === it.id)?.qty || 0;
        const single = it.useOnBuy || it.maxPerUser === 1;
        const full = it.maxPerUser && owned >= it.maxPerUser;
        const qty = h('input', { type: 'number', min: 1, max: 100, value: 1, 'aria-label': `How many ${it.name}`, style: { width: '64px' } });
        const buy = h('button.btn.primary.sm', { type: 'button', disabled: it.stock === 0 || full }, it.stock === 0 ? 'Sold out' : full ? 'Owned' : it.useOnBuy ? 'Buy & use' : 'Buy');
        buy.addEventListener('click', async () => {
          const n = single ? 1 : Number(qty.value) || 1;
          const r = await act('shop.buy', { itemId: it.id, qty: n }, buy);
          if (r) { show(r.result); if (it.stock !== null) it.stock = Math.max(0, it.stock - n); drawShop(); }
        });
        const rules = [it.buyLevel ? `Level ${it.buyLevel}+` : null, it.buyRoleId ? 'Needs a role' : null, it.stock !== null ? `${it.stock} left` : null, owned ? `You have ${owned}` : null].filter(Boolean);
        return h('div.g-item',
          h('div.g-item-emoji', emoji(it.emoji)),
          h('div.g-item-body', h('strong', it.name),
            it.description ? h('div.small.muted', it.description) : null,
            it.does && it.does.replace(/\.$/, '') !== String(it.description || '').replace(/\.$/, '') ? h('div.small', it.does) : null,
            h('div.small', money(it.price), rules.length ? h('span.muted', ` · ${rules.join(' · ')}`) : null)),
          h('div.g-item-buy', single ? null : qty, buy));
      })));
    }));
  };

  const drawInv = () => {
    const inv = G.home.wallet.inventory;
    const finds = inv.filter(i => i.kind === 'collectible');
    const worth = finds.reduce((n, i) => n + i.sell * i.qty, 0);
    const sellAll = h('button.btn.primary', { type: 'button', disabled: !finds.length }, 'Sell everything I found');
    sellAll.addEventListener('click', async () => { const r = await act('shop.sell', { itemId: 'everything' }, sellAll); if (r) show(r.result); });
    clear(invBox, h('div.card',
      h('div.card-head', h('h2', '🎒 Your items'), finds.length ? h('span.small.muted', 'Finds worth ', money(worth)) : null),
      inv.length ? h('div.g-inv', inv.map(i => h('div.g-inv-row',
        h('span.g-item-emoji.sm', emoji(i.emoji)),
        h('span', h('strong', i.name), ` x${i.qty}`, i.does ? h('div.small.muted', i.does) : null),
        h('span.row',
          i.usable ? h('button.btn.sm.primary', { type: 'button', onclick: async (e) => { const r = await act('shop.use', { itemId: i.id }, e.currentTarget); if (r) show(r.result); } }, 'Use') : null,
          i.sell > 0 && !['role', 'reward'].some(t => i.effects?.some(x => x.type === t))
            ? h('button.btn.sm.ghost', { type: 'button', onclick: async (e) => { const r = await act('shop.sell', { itemId: i.id, qty: i.kind === 'collectible' ? 'all' : 1 }, e.currentTarget); if (r) show(r.result); } }, i.kind === 'collectible' ? `Sell all (${i.sell * i.qty})` : `Sell 1 (${i.sell})`)
            : null))))
        : h('p.muted', on('featShop') ? 'Nothing yet. Buy something below, or go fishing, hunting, digging or mining.' : 'Nothing yet.'),
      finds.length ? h('div.row', { style: { marginTop: '10px' } }, sellAll) : null));
  };
  drawShop();
  drawInv();
  onWallet(() => { drawInv(); drawShop(); });
  clear(out, h('div.g-pagehead', h('h1', 'Shop & items')), feed, invBox, shopBox);
}
