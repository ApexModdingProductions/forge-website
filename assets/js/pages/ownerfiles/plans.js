// Every team's Forge Sync plan, and changing one by hand (only the owner: it is money).
import { filesAdmin } from '../../api.js';
import { clear, confirmDialog, errorBox, h, icon, loading, toast } from '../../ui.js';
import { spaceBar } from './shared.js';

/** Forge Sync plans: every team's plan, what it paid with Stripe, and changing it by hand. Only the owner sees this (it is money). */
export function plansAdminCard(page) {
  // canMoveStorage: websites from before 2026-12-23
  if (!(page.data.canSeePlans ?? page.data.canMoveStorage)) return h('span');
  const card = h('div.card', h('h2', 'Forge Sync plans'));
  const status = h('div');
  const list = h('div', loading());
  const find = h('input', { type: 'search', placeholder: 'Find a team, owner, Discord or Forge ID', 'aria-label': 'Find a team' });
  let R = null; let open = '';
  const when = (ms) => ms ? new Date(ms).toLocaleDateString() : '';
  const gb = (bytes) => (bytes / 1073741824).toFixed(bytes >= 10737418240 ? 0 : 1) + ' GB';
  const storageText = (p) => p.storageGB == null ? gb(p.storageUsed || 0) + ' · unlimited' : `${gb(p.storageUsed || 0)} of ${p.storageGB} GB`;
  const call = async (btn, body) => {
    btn.disabled = true;
    try { R = await filesAdmin('plangrant', body); toast('Saved'); paint(); } catch (e) { toast(e.message, 'error'); }
    btn.disabled = false;
  };
  function edit(p) {
    const c = R.catalog;
    const note = h('input', { type: 'text', placeholder: 'Note (optional), e.g. gift, refund, PayPal', maxlength: 120, 'aria-label': 'Note' });
    const num = (v, label) => h('input', { type: 'number', min: 0, max: 10000, value: v || 0, style: { width: '80px' }, 'aria-label': label });
    const tier = h('select', { 'aria-label': 'Plan' }, h('option', { value: '' }, `Free (${c.free.storageGB} GB, ${c.free.seats} seats)`),
      c.tiers.map((x) => h('option', { value: x.id, selected: p.tier === x.id }, `${x.name} ($${x.month}/mo, ${x.storageGB} GB, ${x.seats} seats)`)));
    const fus = h('select', { 'aria-label': 'AI Fusion add-on' }, ['', 'monthly', 'lifetime'].map((v) => h('option', { value: v, selected: (p.fusionAddon || '') === v }, v ? 'AI Fusion ' + v : 'No AI Fusion add-on')));
    const extra = num(p.extra, 'Seats given by hand');
    const storeGB = h('input', { type: 'number', min: 0, max: 100000, value: p.storageOverride || 0, style: { width: '90px' }, 'aria-label': 'Storage limit in GB' });
    const blocks = num(p.storagePacks, `Extra ${c.storage.gb} GB blocks`);
    const trialDays = h('input', { type: 'number', min: 0, max: 365, value: 7, style: { width: '70px' }, 'aria-label': 'Trial days' });
    const trialTier = h('select', { 'aria-label': 'Trial plan', style: { width: 'auto' } }, c.tiers.map((x) => h('option', { value: x.id, selected: x.id === (p.trialTier || 'starter') }, x.name)));
    const dcode = h('input', { type: 'text', placeholder: 'Code, e.g. XMAS25', maxlength: 30, style: { width: '140px', textTransform: 'uppercase' }, 'aria-label': 'Discount code' });
    const discount = (b, code) => async () => {
      b.disabled = true;
      try { await filesAdmin('teamdiscount', { team: p.team_id, code }); toast(code ? 'Discount applied' : 'Discount removed'); R = await filesAdmin('plans'); paint(); } catch (e) { toast(e.message, 'error'); }
      b.disabled = false;
    };
    const applyD = h('button.btn.sm', { type: 'button' }, 'Apply'); applyD.onclick = () => discount(applyD, dcode.value.trim())();
    const dropD = h('button.btn.sm', { type: 'button' }, 'Remove discount'); dropD.onclick = () => discount(dropD, '')();
    const btn = (label, body) => { const b = h('button.btn.sm', { type: 'button', onclick: () => call(b, { team: p.team_id, note: note.value, ...body() }) }, label); return b; };
    const row = (label, ...x) => h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap', margin: '6px 0' } }, h('span', { style: { minWidth: '190px' } }, label), ...x);
    const subs = Object.entries(p.subs || {});
    const dash = (R.payments.test ? 'https://dashboard.stripe.com/test/' : 'https://dashboard.stripe.com/');
    const toFree = h('button.btn.sm.danger', { type: 'button', onclick: async () => {
      if (!await confirmDialog('Put this team back on Free?', `It drops to ${c.free.seats} seats and ${c.free.storageGB} GB of storage, and loses AI Fusion. Nothing is deleted: while it is over, nobody new can join and new files can't be added to its Forge server projects. Stripe subscriptions keep billing until you cancel them in Stripe.`, 'Back to Free')) return;
      call(toFree, { team: p.team_id, kind: 'remove', note: note.value });
    } }, 'Back to Free');
    return h('div.choice-box', { style: { marginTop: '8px' } },
      p.freeForEveryone ? h('p.small', { style: { color: 'var(--accent)' } }, 'This team has its plan through "Everyone gets a plan for free".') : null,
      h('p.small.muted', 'Changes here apply at once and do not charge anyone. Use them for gifts, payments made another way, or fixing a plan. A Stripe subscription can still change it later when it renews or ends.'),
      h('div.notice', { style: { margin: '8px 0' } }, h('strong', 'Storage: '), storageText(p), ` · ${p.projects || 0} Forge server project(s)`,
        h('div', { style: { marginTop: '6px' } }, spaceBar(p.storageUsed || 0, (p.storageGB || 0) * 1024))),
      p.trialUntil ? h('p.small', { style: { color: 'var(--accent)' } }, `On a free ${p.trialTier} trial until ${when(p.trialUntil)}. It goes back to Free after that unless they buy a plan.`) : null,
      row('Plan', tier, btn('Set', () => ({ kind: 'tier', tier: tier.value }))),
      row('Free trial (no credit card)', trialTier, trialDays, h('span.small.muted', 'days'), btn('Start', () => ({ kind: 'trial', tier: trialTier.value, count: Number(trialDays.value) || 0 })),
        p.trialUntil ? btn('End trial', () => ({ kind: 'trial', count: 0 })) : null),
      subs.tier ? row('Discount on its Stripe plan', dcode, applyD, dropD) : null,
      row('Storage limit (GB)', storeGB, btn('Set', () => ({ kind: 'storageGB', count: Number(storeGB.value) || 0 })),
        h('span.small.muted', `0 = what the plan gives (${p.planGB} GB). Any other number replaces it.`)),
      row(`Extra ${c.storage.gb} GB blocks`, blocks, btn('Set', () => ({ kind: 'storagePacks', count: Number(blocks.value) || 0 })),
        h('span.small.muted', `$${c.storage.month}/mo each when bought`)),
      row('Seats given by hand', extra, btn('Set', () => ({ kind: 'extra', count: Number(extra.value) || 0 }))),
      row('AI Fusion add-on', fus, btn('Set', () => ({ kind: 'fusion', value: fus.value }))),
      row('Note for the history', note),
      h('div.row', { style: { gap: '8px', marginTop: '8px' } }, toFree,
        p.customer ? h('a.btn.sm', { href: dash + 'customers/' + encodeURIComponent(p.customer), target: '_blank', rel: 'noopener' }, icon('external'), 'Open in Stripe (refund, cancel)') : null),
      subs.length ? h('div.small', { style: { marginTop: '8px' } }, h('strong', 'Stripe subscriptions: '), subs.map(([k, x]) => `${k} ${x.status}${x.cancelAtEnd ? ', ends' : ', renews'} ${when(x.end)}`).join(' · ')) : null,
      p.history && p.history.length ? h('div.small.muted', { style: { marginTop: '6px' } }, 'History: ', p.history.slice().reverse().map((x) => `${when(x.at)} ${x.kind}${x.note ? ' (' + x.note + ')' : ''}`).join(' · ')) : null);
  }
  function paint() {
    if (!R) return;
    const d0 = R.disk;
    const over = d0 && R.promisedGB * 1073741824 > d0.freeBytes + (R.usedBytes || 0);
    const diskLine = d0 ? h('div.notice', { style: { margin: '0 0 10px' } },
      h('strong', 'Forge PC disk: '), `${gb(d0.freeBytes)} free of ${gb(d0.totalBytes)}. Teams use ${gb(R.usedBytes || 0)} and their plans allow ${R.promisedGB} GB in total.`,
      h('div.small.muted', { style: { marginTop: '4px' } }, over
        ? 'Plans now allow more than the disk can hold. That is normal (most teams use a small part of theirs), but keep an eye on "free": add a disk before it gets low.'
        : 'The disk can hold every plan\'s full storage right now.'),
      h('div.small.muted', `Plus each person's own space (outside teams): ${R.personalGB} GB. Change it under the member folders settings.`)) : null;
    clear(status, diskLine, R.payments.ready
      ? h('p.small', R.payments.test ? 'Stripe is connected in test mode: no real money moves.' : 'Stripe is connected (live payments).')
      : h('p.small.muted', 'Stripe is not connected yet (connect it in "Payments" above). Until then, set plans by hand here.'));
    const q = find.value.trim().toLowerCase();
    const rows = R.plans.filter((p) => !q || [p.teamName, p.name, p.id].some((x) => String(x || '').toLowerCase().includes(q)));
    clear(list, rows.length ? h('div.table-wrap', h('table', h('tbody', rows.map((p) => [
      h('tr', { style: { cursor: p.team_id ? 'pointer' : '' }, onclick: () => { if (!p.team_id || p.plan === 'staff') return; open = open === p.team_id ? '' : p.team_id; paint(); } },
        h('td', h('strong', p.teamName || ''), h('div.small.muted', (p.name || p.id) + ' · ' + p.id)),
        h('td', p.label || p.plan, p.fusion && p.plan !== 'staff' ? h('div.small.muted', 'AI Fusion') : null),
        h('td.small.muted', p.limit === null ? `${p.used} people · unlimited` : `${p.used} of ${p.limit} seats`),
        h('td.small.muted', storageText(p)),
        h('td.small.muted', Object.keys(p.subs || {}).length ? 'Stripe' : (p.history[p.history.length - 1] || {}).note || ''),
        h('td', p.team_id && p.plan !== 'staff' ? h('button.btn.sm', { type: 'button' }, open === p.team_id ? 'Close' : 'Manage') : null)),
      open === p.team_id ? h('tr', h('td', { colspan: 6 }, edit(p))) : null])))) : h('p.muted', 'No teams found.'));
  }
  find.addEventListener('input', paint);
  page.findPlan = (name) => { find.value = name; const m = R && R.plans.filter((x) => x.teamName === name); if (m && m.length === 1) open = m[0].team_id; paint(); card.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  filesAdmin('plans').then((r) => { R = r; paint(); }).catch((e) => clear(list, errorBox(e)));
  card.append(h('p.muted', 'Every Forge Sync team, its plan and its storage on the Forge PC. Plans are sold by storage, $1 a month per 10 GB, yearly 20% off: Free 5 GB (5 seats, Forge server only), Starter $5/mo or $48/yr 50 GB (15 seats), Pro $15/mo or $144/yr 150 GB (50 seats + AI Fusion), Studio $40/mo or $384/yr 400 GB (250 seats + AI Fusion). GitHub and Google Drive come with Starter and up. Storage expansion on Studio: $1/mo per 10 GB, as much as they need. AI Fusion add-on: $4/mo. Personal plans (every person\'s own space for backups and My folders, 10 GB free): Backup 50 GB $5/mo, 200 GB $20/mo, 500 GB $50/mo. Website staff are unlimited. Click a team to manage it, including setting its storage by hand.'),
    status, find, list);
  return card;
}
