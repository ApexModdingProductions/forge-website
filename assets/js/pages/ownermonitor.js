// Owner panel → FORGE Monitor: every Forge bot and the website at a glance.
// Restart or redeploy one bot or all of them, restart and manage the website.
import { site } from '../api.js';
import { h, clear, busy, toast, textInput, selectInput, loading, icon, avatar, when } from '../ui.js';
import { BOTS, BOT_ORDER } from '../botkit.js';
import { PRESENCE, uptime, loadOwnerInfo, restartBot, redeployBot, restartWebsite, confirmButton, loadStates, mayStart, startBot, stopBot, stateBadge, watchStates } from '../ownerkit.js';

/** ["Forge: restarting", "Forge AI: starting"] as short sentences. */
const sentences = (list) => list.map(x => `${x.replace(/\.$/, '')}.`).join(' ');

export async function render(body) {
  clear(body, loading('Checking every bot…'));
  let bots = {};
  let web = null;
  let states = null;
  const loadAll = async () => {
    const [infos, w, st] = await Promise.all([
      Promise.all(BOT_ORDER.map(loadOwnerInfo)),
      site('info').then(info => ({ ok: true, info }), err => ({ ok: false, why: err.message })),
      loadStates()
    ]);
    bots = Object.fromEntries(BOT_ORDER.map((k, i) => [k, infos[i]]));
    web = w;
    states = st;
  };

  async function reload() { await loadAll(); draw(); }
  const reloadSoon = () => setTimeout(() => reload().catch(() => null), 12000);
  // After Start / Stop: redraw as states change, then load everything once they settle.
  const follow = () => watchStates(st => { states = st; draw(); }, () => reload().catch(() => null));
  const stateOf = (k) => states?.[k]?.state || null;

  function draw() {
    clear(body,
      totals(),
      allControls(),
      h('div.grid.grid-3', BOT_ORDER.map(botCard)),
      websiteCard(),
      h('div.grid.grid-2', linkCard(), statusCard()),
      h('div.row.end', refreshBtn()));
  }

  const online = () => BOT_ORDER.filter(k => bots[k].ok);

  function refreshBtn() {
    const b = h('button.btn.ghost.sm', { type: 'button' }, 'Refresh');
    b.addEventListener('click', () => busy(b, reload));
    return b;
  }

  function totals() {
    const all = online().flatMap(k => bots[k].info.servers);
    const ids = new Set(all.map(s => s.id));
    const members = new Map(all.map(s => [s.id, s.memberCount || 0]));
    const ai = bots.ai.ok ? bots.ai.info : null;
    const games = bots.games.ok ? bots.games.info : null;
    return h('div.stats',
      h('div.stat', h('div.num', `${states ? BOT_ORDER.filter(k => stateOf(k) === 'running').length : online().length} / 3`), h('div.lbl', 'Bots online')),
      h('div.stat', h('div.num', web?.ok ? 'Online' : 'Unknown'), h('div.lbl', 'Website')),
      h('div.stat', h('div.num', ids.size), h('div.lbl', 'Servers with any bot')),
      h('div.stat', h('div.num', [...members.values()].reduce((n, v) => n + v, 0).toLocaleString()), h('div.lbl', 'Members reached')),
      h('div.stat', h('div.num', ai ? ai.today.messages : 'Unknown'), h('div.lbl', 'AI answers today')),
      h('div.stat', h('div.num', games ? games.totals.wallets.toLocaleString() : 'Unknown'), h('div.lbl', 'Game wallets')));
  }

  /** Restart or redeploy every bot that's online, one after another. */
  function allControls() {
    const note = h('div');
    const runAll = async (fn, verb) => {
      const keys = online();
      if (!keys.length) throw new Error('No bot is online');
      const out = [];
      for (const k of keys) {
        try { await fn(k); out.push(`${BOTS[k].name}: ${verb}`); } catch (err) { out.push(`${BOTS[k].name}: ${err.message}`); }
      }
      reloadSoon();
      return sentences(out);
    };
    const startAll = async () => {
      const keys = BOT_ORDER.filter(k => stateOf(k) === 'stopped');
      if (!keys.length) throw new Error('Every installed bot is already on');
      const out = [];
      for (const k of keys) { try { await startBot(k); out.push(`${BOTS[k].name}: starting`); } catch (err) { out.push(`${BOTS[k].name}: ${err.message}`); } }
      follow();
      return sentences(out);
    };
    const stopAll = async () => {
      const keys = BOT_ORDER.filter(k => ['running', 'starting'].includes(stateOf(k)));
      if (!keys.length) throw new Error('No bot is on');
      const out = [];
      for (const k of keys) { try { await stopBot(k); out.push(`${BOTS[k].name}: stopping`); } catch (err) { out.push(`${BOTS[k].name}: ${err.message}`); } }
      follow();
      return sentences(out);
    };
    return h('div.card.monitor-controls',
      h('div', h('h2', 'All bots'), h('p.muted.small', `${mayStart(states) ? 'Start and Stop run each bot\'s start.bat and stop.bat on the hosting PC.' : 'Only the main owner can start and stop the bots.'} Restart and Redeploy bring a bot back by itself in about 10 seconds. The website restart does not touch the bots.`)),
      h('div.row.controls',
        mayStart(states) ? confirmButton('Start all', '', 'Start every stopped bot?', 'Runs start.bat for each Forge bot that is off. They are online in about 10 to 20 seconds.', startAll, note, false) : null,
        mayStart(states) ? confirmButton('Stop all', '.danger', 'Stop every Forge bot?', 'Each bot goes offline in every server and stays off until you start it again.', stopAll, note) : null,
        confirmButton('Restart all', '', 'Restart every Forge bot?', 'Forge, Forge AI and Forge Games each restart. They are back in about 10 seconds.', () => runAll(restartBot, 'restarting'), note),
        confirmButton('Redeploy all', '', 'Redeploy every Forge bot?', 'Re-registers every slash command of every bot with Discord, then restarts them.', () => runAll(redeployBot, 'redeploying'), note),
        confirmButton('Restart website', '', 'Restart the website?', 'This page goes offline for a few seconds, then comes back on its own. Refresh after about 10 seconds.', restartWebsite, note, false)),
      note);
  }

  const startBtn = (key, cls = '.primary.sm') => confirmButton('Start', cls, `Start ${BOTS[key].name}?`, `Runs ${BOTS[key].name}'s start.bat on the hosting PC. It's online in about 10 to 20 seconds.`, async () => { const m = await startBot(key); follow(); return m; }, null, false);
  const stopBtn = (key) => confirmButton('Stop', '.danger.sm', `Stop ${BOTS[key].name}?`, `${BOTS[key].name} goes offline in every server and stays off until you press Start.`, async () => { const m = await stopBot(key); follow(); return m; }, null);

  function botCard(key) {
    const b = BOTS[key];
    const r = bots[key];
    const st = stateOf(key);
    if (!r.ok || st === 'stopping' || st === 'stopped') {
      const text = r.forbidden && r.ok !== false ? null
        : st === 'missing' ? `${b.name} isn't installed on the bot PC.`
          : st === 'offline' ? `The bot PC is off or can't be reached, so ${b.name} is offline.`
          : st === 'starting' ? `${b.name} is starting. It's online in about 10 to 20 seconds.`
            : st === 'stopping' ? `${b.name} is shutting down.`
              : st === 'stopped' ? `${b.name} is off.${mayStart(states) ? ' Press Start to turn it on.' : ''}`
                : `${b.name} isn't answering.`;
      return h('div.card.monitor-bot',
        h('div.card-head', h('div.row', avatar(r.info?.avatar, b.name, 40), h('h2', b.name)),
          r.forbidden ? h('span.badge.warn', 'Not yours') : (stateBadge(states?.[key]) || h('span.badge.danger', 'Offline'))),
        r.forbidden ? h('p.muted', `You aren't an owner or manager of ${b.name}.`) : h('div', h('p.muted', text), st ? null : h('p.small.muted', r.why)),
        r.forbidden ? null : h('div.row.controls',
          st === 'stopped' && mayStart(states) ? startBtn(key) : null,
          st === 'starting' && mayStart(states) ? stopBtn(key) : null,
          h('a.btn.sm.ghost', { href: b.owner }, 'Manage', icon('arrow'))));
    }
    const i = r.info;
    const rows = [['Servers', i.servers.length], ['Uptime', uptime(i.uptimeMs)], ['Ping', `${i.ping} ms`], ['Memory', `${i.memoryMb} MB`]];
    if (key === 'ai') rows.push(['Answers today', i.today.messages]);
    else if (key === 'games') rows.push(['Wallets', i.totals.wallets.toLocaleString()]);
    else rows.push(['Commands', i.commands]);
    return h('div.card.monitor-bot',
      h('div.card-head',
        h('div.row', avatar(i.avatar, b.name, 40), h('h2', b.name)),
        stateBadge(states?.[key]) || h('span.badge.ok', 'Online')),
      h('dl.kv', rows.map(([l, v]) => [h('dt', l), h('dd', v)])),
      i.supervised === false ? h('div.notice.warn.small.mt', 'Started without start.bat, so a restart from here would stop it for good.') : null,
      h('div.row.controls',
        states?.[key]?.supervised && mayStart(states) ? stopBtn(key) : null,
        confirmButton('Restart', '.sm', `Restart ${b.name}?`, `${b.name} goes offline for a few seconds in every server, then comes back on its own.`, async () => { const m = await restartBot(key); reloadSoon(); return m; }, null),
        confirmButton('Redeploy', '.sm', `Redeploy ${b.name}?`, `Re-registers every ${b.name} slash command with Discord, then restarts it.`, async () => { const m = await redeployBot(key); reloadSoon(); return m; }, null),
        h('a.btn.sm.ghost', { href: b.owner }, 'Manage', icon('arrow'))));
  }

  function websiteCard() {
    if (!web?.ok) {
      return h('div.card', h('div.card-head', h('h2', 'Website'), h('span.badge.warn', 'Unknown')),
        h('p.small.muted', web?.why || 'The website did not answer.'));
    }
    const w = web.info;
    const conn = (on, name, yes = 'set', no = 'missing') => h(`span.badge.${on ? 'ok' : 'danger'}`, `${name}: ${on ? yes : no}`);
    return h('div.card',
      h('div.card-head', h('h2', 'Website'), h('span.badge.ok', 'Online')),
      h('dl.kv.wide',
        h('dt', 'Uptime'), h('dd', uptime(w.uptimeMs)),
        h('dt', 'Memory'), h('dd', `${w.memoryMb} MB`),
        h('dt', 'Node'), h('dd', w.node),
        h('dt', 'Supervisor'), h('dd', w.supervised ? 'Running under start.bat (restarts come back on their own)' : 'Not supervised: a restart comes back through start.bat only'),
        h('dt', 'Started'), h('dd', when(w.startedAt, { none: 'Unknown' }))),
      h('div.chips.mt', conn(w.bots.utility, 'Forge key'), conn(w.bots.ai, 'Forge AI key'), conn(w.bots.games, 'Forge Games key'), conn(w.files, 'File sharing', 'on', 'off')),
      h('div.row.controls.mt',
        confirmButton('Restart website', '', 'Restart the website?', 'This page goes offline for a few seconds, then comes back on its own. Refresh after about 10 seconds.', restartWebsite, null, false),
        h('a.btn', { href: '#/owner/files' }, 'Forge Sync'),
        h('a.btn.ghost', { href: '/docs', target: '_blank', rel: 'noopener' }, 'Docs')),
      (w.log || []).length ? h('details.small.mt', h('summary', 'Website log'), h('p.muted', 'The last 120 lines.'),
        h('div.log-lines.tall', w.log.map(l => h(`div${/ ERROR |Error|Crashed|not answered/.test(l) ? '.danger-text' : ''}`, l)))) : null);
  }

  function linkCard() {
    const fl = bots.utility.ok ? bots.utility.info.link : null;
    const al = bots.ai.ok ? bots.ai.info.link : null;
    const gl = bots.games.ok ? bots.games.info.link : null;
    const pairs = [
      ['Forge and Forge AI', Boolean(fl?.connected && al?.connected), Boolean(fl?.connected || al?.connected)],
      ['Forge Games to Forge', Boolean(gl?.utility?.connected), false],
      ['Forge Games to Forge AI', Boolean(gl?.ai?.connected), false]
    ];
    return h('div.card',
      h('h2', 'Forge Link'),
      h('p.muted.small', 'Bots on this PC find each other by themselves. Each still works fully on its own.'),
      h('ul.link-list', pairs.map(([name, on, half]) => h('li', h(`span.badge.${on ? 'ok' : half ? 'warn' : 'danger'}`, on ? 'Connected' : half ? 'One way' : 'Not connected'), ' ', name))),
      fl?.error && !fl.connected ? h('p.small.muted', `Forge to Forge AI: ${fl.error}`) : null,
      al?.error && !al.connected ? h('p.small.muted', `Forge AI to Forge: ${al.error}`) : null);
  }

  function statusCard() {
    const first = online().map(k => bots[k].info.status).find(Boolean) || { text: '', presence: 'online' };
    const text = textInput(first.text || '', { placeholder: 'e.g. /help', maxlength: 128, 'aria-label': 'Status text' });
    const presence = selectInput(PRESENCE, first.presence || 'online');
    const save = h('button.btn.primary', { type: 'button' }, 'Save status');
    save.addEventListener('click', () => busy(save, async () => {
      const done = [], failed = [];
      for (const k of online()) {
        await BOTS[k].call('owner.status.set', { guildId: null, text: text.value, presence: presence.value })
          .then(() => done.push(BOTS[k].name), err => failed.push(`${BOTS[k].name}: ${err.message}`));
      }
      if (failed.length) toast(sentences(failed), 'error'); else toast(`Status set on ${done.join(', ')}`);
    }));
    return h('div.card',
      h('h2', 'Shared status'),
      h('p.muted.small', 'The same status line and online dot on every bot. Each bot\'s tab can set its own.'),
      h('div.form-grid', h('label.field', h('span.lbl', 'Status text'), text), h('label.field', h('span.lbl', 'Shows as'), presence)),
      h('div.row.mt', save));
  }

  // Draw last: every helper above is defined by now.
  await loadAll();
  draw();
}
