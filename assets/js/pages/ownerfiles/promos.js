// Promotions, free trials and discount codes (the whole team), and connecting Stripe (only the main owner).
import { filesAdmin } from '../../api.js';
import { clear, confirmDialog, errorBox, h, icon, loading, selectInput, switchInput, toast } from '../../ui.js';

/** Payments and promotions: connecting Stripe, "everyone gets Starter", the two free trials, discount codes. */
export function promoCard(page) {
  // canMoveStorage: websites from before 2026-12-23
  if (!(page.data.canSeePlans ?? page.data.canMoveStorage)) return h('span');
  const card = h('div.card', h('h2', 'Forge Sync payments, promotions and discounts'));
  const body = h('div', loading());
  const when = (ms) => ms ? new Date(ms).toLocaleDateString() : '';
  let R = null;
  const run = async (btn, action, payload, msg) => {
    btn.disabled = true;
    try { R = await filesAdmin(action, payload); toast(msg || 'Saved'); paint(); } catch (e) { toast(e.message, 'error'); }
    btn.disabled = false;
  };
  function paint() {
    const P = R.promo, tiers = R.tiers.map((x) => ({ value: x.id, label: x.name }));
    const num = (v, label, max = 90) => h('input', { type: 'number', min: 1, max, value: v, style: { width: '70px' }, 'aria-label': label });
    // sign-up trial
    let sOn = P.signup.on, cOn = P.card.on;
    const sTier = selectInput(tiers, P.signup.tier, { 'aria-label': 'Credit-card-less trial plan', style: { width: 'auto' } });
    const sDays = num(P.signup.days, 'Sign-up trial days');
    const sFrom = h('input', { type: 'date', value: P.signup.from || '', 'aria-label': 'Starts' });
    const sTo = h('input', { type: 'date', value: P.signup.to || '', 'aria-label': 'Ends' });
    const sBanner = h('input', { type: 'text', value: P.signup.banner || '', maxlength: 160, style: { flex: '1 1 320px' }, 'aria-label': 'Banner on the sales page' });
    const cTier = selectInput(tiers, P.card.tier, { 'aria-label': 'Credit card trial plan', style: { width: 'auto' } });
    const cDays = num(P.card.days, 'Card trial days');
    const row = (label, ...x) => h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap', margin: '6px 0' } }, h('span', { style: { minWidth: '150px' } }, label), ...x);
    // payments: connect Stripe with just the secret key
    const st = R.stripe || {};
    const keyIn = h('input', { type: 'password', placeholder: 'sk_test_… or sk_live_…', autocomplete: 'off', spellcheck: false, style: { flex: '1 1 300px' }, 'aria-label': 'Stripe secret key' });
    const connectBtn = h('button.btn.primary.sm', { type: 'button' }, st.connected ? 'Replace key' : 'Connect Stripe');
    connectBtn.onclick = async () => { const key = keyIn.value.trim(); keyIn.value = ''; await run(connectBtn, 'stripeconnect', { key }, 'Stripe connected'); };
    const dropBtn = h('button.btn.sm.danger', { type: 'button' }, 'Disconnect');
    dropBtn.onclick = async () => {
      if (!await confirmDialog('Disconnect Stripe?', 'Nobody can buy a plan until you connect it again. Plans people already pay for keep running in Stripe; their changes reach Forge again once you reconnect.', 'Disconnect')) return;
      run(dropBtn, 'stripedisconnect', {}, 'Stripe disconnected');
    };
    const payBox = h('div.choice-box',
      h('h3', { style: { margin: '0 0 4px' } }, 'Payments (Stripe)'),
      st.connected
        ? h('p.small', h('strong', { style: { color: 'var(--accent)' } }, st.test ? 'Connected in test mode. ' : 'Connected: live payments. '),
          st.ending ? `Key ending ${st.ending}${st.source === 'env' ? ' (from the website .env)' : ''}.` : '', st.test ? ' No real money moves. Test card: 4242 4242 4242 4242, any future date, any CVC.' : '',
          st.webhookUrl ? h('div.small.muted', 'Payment notices go to ' + st.webhookUrl) : null,
          (st.notes || []).length ? h('div.small.muted', st.notes.join(' ')) : null)
        : R.canPay === false ? h('p.small.muted', 'Not connected yet. Only the main owner can connect Stripe.')
        : h('p.small.muted', 'Not connected. In Stripe open Developers → API keys, reveal the Secret key, and paste it here. Forge sets up the rest by itself: the payment notices, the Manage billing page and the plan prices. Start with the test key (sk_test_) to try it; switch to the live key (sk_live_) when you are ready to take real money.'),
      st.source === 'env' || R.canPay === false ? null : h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, keyIn, connectBtn, st.connected ? dropBtn : null),
      R.canPay === false ? null : h('p.small.muted', { style: { margin: '6px 0 0' } }, 'The key is kept on the Forge PC only (website data folder) and is never shown again, here or anywhere else.'));
    // everyone gets a plan for free
    let eOn = P.everyone.on;
    const eTier = selectInput(tiers, P.everyone.tier, { 'aria-label': 'Plan everyone gets', style: { width: 'auto' } });
    const eSave = h('button.btn.sm', { type: 'button' }, 'Save');
    eSave.onclick = () => run(eSave, 'everyone', { on: eOn, tier: eTier.value });
    const everyoneBox = h('div.choice-box', { style: { marginTop: '10px', borderColor: P.everyone.on ? 'var(--accent)' : '' } },
      h('h3', { style: { margin: '0 0 4px' } }, 'Everyone gets a plan for free'),
      h('p.small.muted', 'While this is on, every team without a paid plan gets this plan free: its storage, seats, GitHub and Google Drive. Turn it off once payments are running; teams then drop to Free (nothing is deleted) unless they buy a plan.'),
      row('On', switchInput(eOn, (v) => { eOn = v; run(eSave, 'everyone', { on: v, tier: eTier.value }, v ? 'Everyone has it now' : 'Switched off'); })),
      row('Plan', eTier, eSave));
    // GitHub free for everyone (on until the owner turns it off; then GitHub is Starter and up, like Google Drive)
    const ghTag = h('span.badge' + (R.freeGithub ? '.accent' : ''), R.freeGithub ? 'Free for everyone' : 'Paid: Starter and up');
    const githubBox = h('div.choice-box', { style: { marginTop: '10px', borderColor: R.freeGithub ? 'var(--accent)' : '' } },
      h('h3', { style: { margin: '0 0 4px', display: 'flex', gap: '8px', alignItems: 'center' } }, 'Free GitHub projects', ghTag),
      h('p.small.muted', 'On: every team can sync GitHub projects, Free plan included, and the app shows GitHub as "Free for now". Off: GitHub needs Starter or up, and the app and sales page show it as paid. Projects already on GitHub keep syncing either way; teams on Free just can\'t add new ones or new people to them.'),
      row('On', switchInput(Boolean(R.freeGithub), (v) => run(ghTag, 'freegithub', { on: v }, v ? 'GitHub is free for everyone' : 'GitHub is a paid feature again (Starter and up)'))));
    const save = h('button.btn.primary.sm', { type: 'button' }, 'Save trials');
    save.onclick = () => run(save, 'promosave', { everyone: { on: eOn, tier: eTier.value },
      signup: { on: sOn, tier: sTier.value, days: Number(sDays.value), from: sFrom.value, to: sTo.value, banner: sBanner.value },
      card: { on: cOn, tier: cTier.value, days: Number(cDays.value) } });
    // discount codes
    const code = h('input', { type: 'text', placeholder: 'XMAS25', maxlength: 30, style: { width: '120px', textTransform: 'uppercase' }, 'aria-label': 'Code' });
    const kind = selectInput([{ value: 'percent', label: '% off' }, { value: 'amount', label: '$ off' }], 'percent', { 'aria-label': 'Percent or dollars', style: { width: 'auto' } });
    const howMuch = h('input', { type: 'number', min: 1, max: 100, value: 25, style: { width: '70px' }, 'aria-label': 'How much off' });
    const dur = selectInput([{ value: 'once', label: 'First month only' }, { value: 'repeating', label: 'For some months' }, { value: 'forever', label: 'Every month' }], 'once', { 'aria-label': 'How long', style: { width: 'auto' } });
    const months = h('input', { type: 'number', min: 1, max: 36, value: 3, style: { width: '64px' }, 'aria-label': 'Months' });
    const maxUses = h('input', { type: 'number', min: 0, value: '', placeholder: 'No limit', style: { width: '90px' }, 'aria-label': 'Most uses' });
    const expires = h('input', { type: 'date', 'aria-label': 'Last day' });
    let firstTime = false;
    const make = h('button.btn.primary.sm', { type: 'button' }, icon('plus'), 'Make code');
    make.onclick = () => run(make, 'codecreate', { code: code.value, [kind.value]: Number(howMuch.value), duration: dur.value, months: Number(months.value), maxUses: Number(maxUses.value) || 0, expires: expires.value, firstTime }, 'Code made');
    const off = (x) => { const b = h('button.btn.sm.danger', { type: 'button' }, 'Stop'); b.onclick = async () => {
      if (!await confirmDialog(`Stop the code ${x.code}?`, 'Nobody can use it any more. Teams that already used it keep their discount.', 'Stop code')) return;
      run(b, 'codeoff', { id: x.id, code: x.code }, 'Code stopped'); }; return b; };
    const what = (x) => (x.percent ? `${x.percent}% off` : `$${x.amount} off`) + ' · ' + (x.duration === 'once' ? 'first month' : x.duration === 'forever' ? 'every month' : `${x.months} months`);
    clear(body,
      payBox, everyoneBox, githubBox,
      h('h3', { style: { marginTop: '18px' } }, 'Free trials'),
      h('p.small', R.signupActive ? h('strong', { style: { color: 'var(--accent)' } }, 'The credit-card-less trial is running now. ') : h('span.muted', 'The credit-card-less trial is not running today. '),
        `${R.onTrial} team(s) on a free trial right now · ${R.trials} people have used their one free trial.`),
      h('div.choice-box',
        h('h3', { style: { margin: '0 0 4px' } }, 'Credit-card-less trial'),
        h('p.small.muted', 'Every new team gets this plan free while the dates are on, with no credit card. When it ends the team goes back to Free unless it buys a plan. One free trial per person. While "Everyone gets a plan for free" is on, new teams keep their trial for later.'),
        row('On', switchInput(sOn, (v) => { sOn = v; })),
        row('Plan and length', sTier, sDays, h('span.small.muted', 'days')),
        row('Runs from', sFrom, h('span.small.muted', 'to'), sTo, h('span.small.muted', '(both days included; empty = no limit)')),
        row('Banner on the sales page', sBanner)),
      h('div.choice-box', { style: { marginTop: '10px' } },
        h('h3', { style: { margin: '0 0 4px' } }, 'Credit card trial'),
        h('p.small.muted', 'Buying this plan on the website starts with free days. They enter a credit card, and it is charged only when the trial ends, unless they cancel first. Only for people who have not had a free trial.'),
        row('On', switchInput(cOn, (v) => { cOn = v; })),
        row('Plan and length', cTier, cDays, h('span.small.muted', 'days'))),
      h('div.row', { style: { marginTop: '10px' } }, save),
      h('h3', { style: { marginTop: '18px' } }, 'Discount codes'),
      R.codesError ? h('p.small.muted', 'Discount codes live in Stripe. ' + (R.codesError.includes('not set up') ? 'Connect Stripe above to make them.' : R.codesError))
        : h('div',
          h('p.small.muted', 'People type the code on the Stripe payment page. You can also put a code on one team\'s plan under "Forge Sync plans" below.'),
          h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, code, howMuch, kind, dur, months, h('span.small.muted', 'months'),
            h('span.small.muted', 'Most uses'), maxUses, h('span.small.muted', 'Last day'), expires,
            switchInput(false, (v) => { firstTime = v; }, 'New customers only'), make),
          R.codes.length ? h('div.table-wrap', { style: { marginTop: '10px' } }, h('table', h('tbody', R.codes.map((x) => h('tr',
            h('td', h('strong', x.code), x.active ? null : h('span.small.muted', ' (stopped)')),
            h('td.small.muted', what(x) + (x.firstTime ? ' · new customers' : '')),
            h('td.small.muted', `${x.used}${x.max ? ' of ' + x.max : ''} used${x.expires ? ' · until ' + when(x.expires) : ''}`),
            h('td', x.active ? off(x) : null)))))) : h('p.small.muted', 'No codes yet.')));
  }
  filesAdmin('promos').then((r) => { R = r; paint(); }).catch((e) => clear(body, errorBox(e)));
  card.append(body);
  return card;
}
