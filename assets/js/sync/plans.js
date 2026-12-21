// Your own plan and your team's plan, with Stripe checkout.
import { filesApi } from '../api.js';
import { clear, errorBox, h, icon, loading, selectInput, toast } from '../ui.js';
import { FALLBACK, periodTabs } from './sales.js';

// ---------- my own space (backups + my folders) and my personal plan ----------
export function personalCard() {
  const box = h('div', loading());
  const money = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
  let yearly = false; let P = null;
  const go = async (btn, action, body) => {
    btn.disabled = true;
    try { const r = await filesApi(action, body); if (r.url) { location.href = r.url; return; } } catch (e) { toast(e.message, 'error'); }
    btn.disabled = false;
  };
  function draw() {
    const me = P.personal || {}; const c = P.catalog.personal || FALLBACK.personal;
    const gb = (b) => (b / 1073741824).toFixed(1);
    if (me.unlimited) {
      clear(box, h('div.notice', h('strong', `${gb(me.usedBytes || 0)} GB used · no limit`), ` · ${me.name}`,
        me.tier ? h('div', { style: { marginTop: '8px' } }, (() => { const b = h('button.btn.sm', { type: 'button', onclick: () => go(b, 'billpersonalportal', {}) }, icon('external'), 'Manage billing (card, receipts, cancel)'); return b; })()) : null));
      return;
    }
    const quotaGB = Math.round((me.quotaMB || 10240) / 1024);
    const pct = Math.min(100, Math.round(((me.usedBytes || 0) / ((me.quotaMB || 10240) * 1048576)) * 100));
    const plans = c.plans.map((x) => {
      const on = me.tier === x.id;
      const b = h(on ? 'button.btn.sm' : 'button.btn.primary.sm', { type: 'button', disabled: on || Boolean(me.tier) || !P.payments.ready, onclick: () => go(b, 'billpersonal', { item: x.id, yearly }) }, on ? 'Your plan' : 'Choose ' + x.name);
      return h('div.card', { style: { margin: '0', flex: '1 1 160px', borderColor: on ? 'var(--accent)' : '' } },
        h('h3', { style: { margin: '0 0 4px' } }, x.name), h('div', { style: { fontSize: '20px', fontWeight: '700' } }, yearly ? money(x.year) + '/yr' : money(x.month) + '/mo'),
        h('div.small.muted', { style: { margin: '4px 0 10px' } }, `${x.gb} GB of your own`), b);
    });
    clear(box,
      h('div.notice', h('strong', `${gb(me.usedBytes || 0)} of ${quotaGB} GB used`), ` · ${me.name || 'Free'}${me.tier ? (me.yearly ? ', yearly' : ', monthly') : ''}`,
        h('div', { style: { height: '6px', background: 'var(--line, #333)', borderRadius: '3px', marginTop: '8px', overflow: 'hidden' } }, h('div', { style: { width: pct + '%', height: '100%', background: pct > 90 ? '#e5432e' : 'var(--accent)' } })),
        me.renews ? h('div.small.muted', { style: { marginTop: '6px' } }, `${me.cancelAtEnd ? 'Ends' : 'Renews'} ${new Date(me.renews).toLocaleDateString()}`) : null,
        me.tier ? h('div', { style: { marginTop: '8px' } }, (() => { const b = h('button.btn.sm', { type: 'button', onclick: () => go(b, 'billpersonalportal', {}) }, icon('external'), 'Manage billing (card, receipts, cancel)'); return b; })()) : null),
      h('div.row', { style: { justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginTop: '10px' } }, h('h3', { style: { margin: '0' } }, 'More room'), periodTabs(yearly, (y) => { yearly = y; draw(); })),
      h('div.row', { style: { gap: '12px', flexWrap: 'wrap', alignItems: 'stretch', marginTop: '10px' } }, plans),
      me.tier ? h('p.small.muted', 'To change size, cancel this plan in Manage billing (it keeps working to the end of what you paid for), then pick the new one.') : null);
  }
  filesApi('myplan').then((r) => { P = r; draw(); }).catch((e) => clear(box, errorBox(e)));
  return h('div.card', h('h2', 'Your own space'),
    h('p.muted', 'Your Forge Sync backups and your own folders share this space on the Forge server. It is yours alone and separate from any team\'s storage. Everyone gets 10 GB free.'), box);
}

// ---------- Forge Sync plans (seats on your team, AI Fusion, paying with Stripe) ----------
export function plansCard() {
  const mine = h('div', loading());
  const money = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
  const when = (ms) => ms ? new Date(ms).toLocaleDateString() : '';
  let P = null; let pick = null;
  const go = async (btn, action, body) => {
    btn.disabled = true;
    try {
      const r = await filesApi(action, { team: pick.id, ...body });
      if (r.url) { location.href = r.url; return; }
      toast('Saved'); await load();
    } catch (e) { toast(e.message, 'error'); }
    btn.disabled = false;
  };
  const buy = (label, item, extra = {}, primary = false) => {
    const b = h(primary ? 'button.btn.primary.sm' : 'button.btn.sm', { type: 'button', onclick: () => go(b, 'billcheckout', { item, ...extra }) }, label);
    if (!P.payments.ready) b.disabled = true;
    return b;
  };
  const card = (name, price, lines, on, action) => h('div.card', { style: { margin: '0', flex: '1 1 190px', borderColor: on ? 'var(--accent)' : '' } },
    h('h3', { style: { margin: '0 0 4px' } }, name, on ? h('span.small', { style: { marginLeft: '8px', color: 'var(--accent)' } }, 'Your plan') : null),
    h('div', { style: { fontSize: '22px', fontWeight: '700' } }, price),
    h('ul.small.muted', { style: { margin: '6px 0 10px', paddingLeft: '18px' } }, lines.map((l) => h('li', l))),
    action || null);

  let yearly = false;
  function draw() {
    const c = P.catalog; const t = pick;
    const staff = t.plan === 'staff';
    const subs = t.subs || {};
    const gbUsed = ((t.storageUsed || 0) / 1073741824).toFixed(1);
    const offer = P.trialOffer;
    const tierCards = c.tiers.map((x) => card(x.name, yearly ? money(x.year) + '/yr' : money(x.month) + '/mo',
      [`${x.storageGB} GB team storage on the Forge server`, `${x.seats} seats`, 'GitHub and Google Drive projects', x.fusion ? 'AI Fusion included' : 'AI Fusion as an add-on'],
      (t.tier || t.trialTier) === x.id,
      staff || t.tier === x.id || subs.tier ? null : buy(offer && offer.tier === x.id ? `Start ${offer.days}-day free trial` : 'Choose ' + x.name, x.id, { yearly }, x.id === (offer ? offer.tier : 'pro'))));
    const extras = [];
    // Storage expansion: any amount in steps of 10 GB, for teams on Studio (or teams that already have one).
    const step = c.storage.gb;
    const amount = (gb0) => {
      const n = h('input', { type: 'number', min: step, step, value: gb0, style: { width: '96px' }, 'aria-label': 'Extra storage in GB' });
      const cost = h('strong');
      n.blocks = () => Math.max(1, Math.ceil((Number(n.value) || step) / step));
      const show = () => { cost.textContent = `${n.blocks() * step} GB = ${money(n.blocks() * c.storage.month)}/mo`; };
      n.addEventListener('input', show); show();
      return [n, cost];
    };
    if (!staff && t.tier && (t.tier === c.storage.tier || subs.storage)) {
      if (subs.storage) {
        const [n, cost] = amount((t.storagePacks || 1) * step);
        const b = h('button.btn.sm', { type: 'button', onclick: () => go(b, 'billseats', { what: 'storage', count: n.blocks() }) }, 'Change');
        extras.push(h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, h('span', 'Storage expansion (GB):'), n, cost, b));
      } else {
        const [n, cost] = amount(100);
        extras.push(h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, h('span', `Storage expansion, ${money(c.storage.month)} a month per ${step} GB, as much as you need (GB):`), n, cost, buy('Add storage', 'storage', { get count() { return n.blocks(); } })));
      }
    } else if (!staff && t.tier) extras.push(h('p.small.muted', { style: { margin: '0' } }, `Need more than Studio's storage? Studio teams can add as much as they need for ${money(c.storage.month)} a month per ${step} GB.`));
    if (!staff && c.maxGB) extras.push(h('p.small.muted', { style: { margin: '0' } }, `One person can have up to ${c.maxGB} GB on the Forge server, their own space and teams together. This grows when we add drives.`));
    const kindName = { tier: 'Plan', storage: 'Storage expansion', fusion: 'AI Fusion' };
    const subLine = Object.entries(subs).map(([k, x]) => `${kindName[k] || k}: ${x.cancelAtEnd ? 'ends' : x.status === 'trialing' ? 'free trial, first charge on' : x.status === 'past_due' ? 'payment failed, retrying, renews' : 'renews'} ${when(x.end)}`);
    clear(mine,
      P.teams.length > 1 ? h('div.row', { style: { gap: '8px', alignItems: 'center', marginBottom: '10px' } }, h('span.muted', 'Team:'),
        selectInput(P.teams.map((x) => ({ value: x.id, label: x.name })), t.id, { onchange: (e) => { pick = P.teams.find((x) => x.id === e.target.value); draw(); } })) : null,
      h('div.notice', h('strong', t.name + ': '), staff ? 'Forge staff · unlimited seats and storage · AI Fusion'
        : `${t.label} · ${t.used} of ${t.limit} seats · ${gbUsed} of ${t.storageGB} GB team storage · AI Fusion ${t.fusion ? 'included' : 'not included'}`,
        t.trialUntil ? h('div.small', { style: { color: 'var(--accent)', marginTop: '4px' } }, `Free trial until ${when(t.trialUntil)}. After that the team goes back to Free (5 GB, Forge server only) unless you pick a plan. Nothing is deleted.`) : null,
        subLine.length ? h('div.small.muted', subLine.join(' · ')) : null,
        t.canManageBilling ? h('div', { style: { marginTop: '8px' } }, (() => { const b = h('button.btn.sm', { type: 'button', onclick: () => go(b, 'billportal', {}) }, icon('external'), 'Manage billing (card, receipts, cancel)'); return b; })()) : null),
      P.payments.ready ? (P.payments.test ? h('p.small', { style: { color: 'var(--accent)' } }, 'Test mode: no real money is charged. Use card 4242 4242 4242 4242.') : null)
        : h('p.small.muted', 'Online payment is coming soon. To upgrade now, message the Forge owner on Discord with the name of your team.'),
      staff ? null : h('div', [
        h('div.row', { style: { justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' } }, h('h3', { style: { margin: '0' } }, 'Plans'),
          periodTabs(yearly, (y) => { yearly = y; draw(); })),
        t.freeForEveryone ? h('p.small', { style: { color: 'var(--accent)' } }, `Right now every team gets ${t.label.split(' (')[0]} free. You can still pick a plan to keep it when that ends.`) : null,
        offer ? h('p.small.muted', `${c.tiers.find((x) => x.id === offer.tier).name} starts with ${offer.days} days free. You enter a credit card, and it is only charged when the trial ends; cancel before then and you pay nothing.`) : null,
        h('div.row', { style: { gap: '12px', flexWrap: 'wrap', alignItems: 'stretch', marginTop: '10px' } },
          card('Free', '$0', [`${c.free.storageGB} GB team storage`, `${c.free.seats} seats`, (c.promo || {}).freeGithub ? 'Forge server and GitHub projects (GitHub free for now)' : 'Forge server projects only', 'AI Fusion as an add-on'], t.plan === 'free'), tierCards),
        h('p.small.muted', (c.promo || {}).freeGithub ? 'GitHub is free for every team right now. Google Drive projects come with Starter and up. Both use your own GitHub or Google space, never your team storage.' : 'GitHub and Google Drive projects come with Starter and up. They use your own GitHub or Google space, never your team storage.'),
        subs.tier ? h('p.small.muted', 'To switch plans, cancel this one in Manage billing (it keeps working to the end of what you paid for), then pick the new one.') : null,
        extras.length ? h('div', { style: { marginTop: '14px', display: 'grid', gap: '8px' } }, extras) : null,
        t.fusion ? null : h('div', h('h3', { style: { marginTop: '16px' } }, 'AI Fusion add-on'),
          h('p.small.muted', 'For the whole team, on Free or Starter. Pro and Studio already include it.'),
          h('div.row', { style: { gap: '8px' } }, buy(`${money(c.fusion.month)}/month`, 'fusion'))),
      ]));
  }
  async function load() {
    P = await filesApi('myplan');
    P.teams = P.teams && P.teams.length ? P.teams : [{ id: '', name: 'Your team', ...P }];
    pick = (pick && P.teams.find((x) => x.id === pick.id)) || P.teams[0];
    if (!pick.id) { clear(mine, h('p.muted', 'Make a team in the Forge Sync app first (Teams tab › New team). Each team has its own plan.')); return; }
    draw();
  }
  if (/[?&]paid=1/.test(location.hash)) toast('Thanks! Your plan switches on as soon as Stripe confirms the payment (usually a few seconds).');
  load().catch((e) => clear(mine, errorBox(e)));
  return h('div.card', h('h2', 'Your team\'s plan'),
    h('p.muted', 'Each team has its own plan. Plans give your team storage on the Forge server; a seat is one person on the team besides you. Payments are handled by Stripe: Forge never sees your card.'), mine);
}
