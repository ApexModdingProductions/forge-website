// Owner panel: one layout for every Forge bot's tab. Each tab has the same cards in the same
// order (stats, controls, status, Discord link, profile, servers, console log); a bot only adds
// the extras it has (Forge: managers and data, Forge AI: models, Forge Games: economy).
import { site } from './api.js';
import { h, clear, busy, confirmDialog, guildIcon, toast, textInput, selectInput, errorBox, loading } from './ui.js';
import { profileEditor } from './profile.js';
import { BOTS } from './botkit.js';

export const PRESENCE = [{ value: 'online', label: 'Online' }, { value: 'idle', label: 'Idle' }, { value: 'dnd', label: 'Do Not Disturb' }, { value: 'invisible', label: 'Invisible' }];

export function uptime(ms) {
  const m = Math.floor((ms || 0) / 60000);
  const d = Math.floor(m / 1440), hr = Math.floor((m % 1440) / 60), mi = m % 60;
  return [d ? `${d}d` : null, hr ? `${hr}h` : null, `${mi}m`].filter(Boolean).join(' ');
}

/** owner.info for a bot: { ok, info } or { ok:false, offline, forbidden, why }. */
export async function loadOwnerInfo(key) {
  try { return { ok: true, info: await BOTS[key].call('owner.info', { guildId: null }) }; } catch (err) {
    const offline = err.status === 502 || err.status === 503 || err.status === 504 || /not reachable|can't reach|ECONNREFUSED|offline|starting up|fetch failed|not connected/i.test(err.message);
    return { ok: false, offline, forbidden: err.status === 403, why: err.message };
  }
}

// ---------- the four controls every bot has ----------

export async function restartBot(key) {
  const r = await BOTS[key].call('owner.restart', { guildId: null, what: 'bot' });
  return r.message || `${BOTS[key].name} is restarting.`;
}

export async function redeployBot(key) {
  const r = await BOTS[key].call('owner.restart', { guildId: null, what: 'redeploy' });
  return r.message || `${BOTS[key].name} is redeploying.`;
}

/** Restart the website, then wait until it answers again (up to 90 seconds). */
export async function restartWebsite() {
  await site('restart');
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  await wait(4000); // it goes down about 1.5 s after answering
  const started = Date.now();
  while (Date.now() - started < 90_000) {
    try {
      const res = await fetch('/api/session', { cache: 'no-store', headers: { 'X-Forge': '1' } });
      if (res.status === 200 || res.status === 401) return 'The website restarted and is back.';
    } catch {}
    await wait(2000);
  }
  throw new Error('The website did not come back within 90 seconds. On the hosting PC, open the FORGE website folder and run start.bat. Why it stopped is in data\\website.log there.');
}

// ---------- starting and stopping (the website runs the bot's start.bat / stop.bat on the hosting PC) ----------

const STATE = {
  running: { label: 'Running', badge: 'ok' },
  starting: { label: 'Starting', badge: 'warn' },
  stopping: { label: 'Stopping', badge: 'warn' },
  stopped: { label: 'Stopped', badge: 'danger' },
  missing: { label: 'Not installed', badge: '' }
};

/** { utility: {state,…}, ai, games } or null when the website can't tell. */
export async function loadStates() {
  try { return Object.fromEntries((await site('bots')).map(b => [b.key, b])); } catch { return null; }
}

/** Only the main owner starts and stops bots (the server checks it too). */
export const mayStart = (states) => Boolean(states) && !Object.values(states).some(b => b.control === false);
const NOT_YOU = 'Only the main owner can start and stop the bots.';

export async function startBot(key) { return (await site('start', { bot: key })).message; }
export async function stopBot(key) { return (await site('stop', { bot: key })).message; }

export function stateBadge(st) {
  const s = STATE[st?.state] || null;
  return s ? h(`span.badge${s.badge ? '.' + s.badge : ''}`, s.label) : null;
}

/** Ask for fresh states every 3 seconds until nothing is starting or stopping (40 seconds at most). */
export function watchStates(onChange, done) {
  let n = 0;
  const tick = async () => {
    n++;
    const st = await loadStates();
    if (st) onChange(st);
    const busy = st && Object.values(st).some(b => b.state === 'starting' || b.state === 'stopping');
    if (busy && n < 14) setTimeout(tick, 3000); else if (done) done();
  };
  setTimeout(tick, 2500);
}

/** A button that asks first, runs, and shows the result in `note`. */
export function confirmButton(label, cls, title, text, run, note, danger = true) {
  const btn = h(`button.btn${cls}`, { type: 'button' }, label);
  btn.addEventListener('click', async () => {
    if (!await confirmDialog(title, text, 'Go', danger)) return;
    await busy(btn, async () => {
      try { const msg = await run(); if (note) clear(note, h('div.notice.ok', msg)); else toast(msg); }
      catch (err) { if (note) clear(note, errorBox(err)); else toast(err.message, 'error'); }
    });
  });
  return btn;
}

function controlsCard(key, info, after, mine) {
  const b = BOTS[key];
  const note = h('div');
  const later = (msg) => { setTimeout(() => after().catch(() => null), 12000); return msg; };
  return h('div.card',
    h('h2', 'Controls'),
    h('p.muted.small', `Restart reloads ${b.name}'s files. Redeploy also re-registers its slash commands with Discord (use it after updating the bot). ${mine ? 'Stop turns it off until you press Start.' : NOT_YOU} The website restart does not touch any bot.`),
    info.supervised === false ? h('div.notice.warn', `${b.name} was started without start.bat, so a restart from here would stop it for good. Stop it, then press Start here once.`) : null,
    h('div.row.controls',
      confirmButton(`Restart ${b.name}`, '.danger', `Restart ${b.name}?`, `${b.name} goes offline for a few seconds in every server, then comes back on its own.`, async () => later(await restartBot(key)), note),
      !mine ? null : confirmButton('Stop', '.danger', `Stop ${b.name}?`, `${b.name} goes offline in every server and stays off until you press Start (here or on FORGE Monitor).`, async () => { const m = await stopBot(key); watchStates(() => {}, () => after().catch(() => null)); return m; }, note),
      confirmButton('Redeploy commands', '', `Redeploy ${b.name}?`, `Re-registers every ${b.name} slash command with Discord, then restarts it.`, async () => later(await redeployBot(key)), note),
      info.inviteUrl ? h('a.btn', { href: info.inviteUrl, target: '_blank', rel: 'noopener' }, 'Install link') : null,
      confirmButton('Restart website', '.ghost', 'Restart the website?', 'This page goes offline for a few seconds, then comes back on its own. Refresh after about 10 seconds.', restartWebsite, note, false)),
    note);
}

function statusCard(key, info) {
  const b = BOTS[key];
  const text = textInput(info.status?.text || '', { placeholder: 'e.g. /help', maxlength: 128, 'aria-label': 'Status text' });
  const presence = selectInput(PRESENCE, info.status?.presence || 'online');
  const save = h('button.btn.primary', { type: 'button' }, 'Save status');
  save.addEventListener('click', () => busy(save, async () => {
    try { info.status = await b.call('owner.status.set', { guildId: null, text: text.value, presence: presence.value }); toast('Status updated'); }
    catch (err) { toast(err.message, 'error'); }
  }));
  return h('div.card',
    h('h2', 'Status'),
    h('p.muted.small', `The line under ${b.name}'s name in every server, and its online dot. Leave the text empty for no line.`),
    h('div.form-grid', h('label.field', h('span.lbl', 'Status text'), text), h('label.field', h('span.lbl', 'Shows as'), presence)),
    h('div.row', save));
}

function supportCard(key, info) {
  const b = BOTS[key];
  const url = textInput(info.supportUrl || '', { placeholder: 'https://discord.gg/abc123', emoji: false, 'aria-label': 'Discord link' });
  const save = h('button.btn.primary', { type: 'button' }, 'Save link');
  save.addEventListener('click', () => busy(save, async () => {
    try {
      const r = await b.call('owner.support.set', { guildId: null, url: url.value });
      info.supportUrl = r.supportUrl;
      toast(r.supportUrl ? 'Discord link saved' : 'Discord link hidden');
    } catch (err) { toast(err.message, 'error'); }
  }));
  return h('div.card',
    h('h2', 'Discord link'),
    h('p.muted.small', `Your support server invite. It's the "Discord" button at the top of the ${b.name} pages. Leave it empty to hide the button.`),
    h('div.row', h('div', { style: { flex: '1', minWidth: '240px' } }, url), save));
}

// Twitch app keys (Forge only: info.twitch is there). Like Stripe: pasted once, kept on the Forge PC, never shown again.
function twitchCard(key, info) {
  const b = BOTS[key];
  const box = h('div');
  const draw = () => {
    const t = info.twitch;
    const idIn = h('input', { type: 'text', placeholder: 'Client ID', autocomplete: 'off', spellcheck: false, style: { flex: '1 1 220px' }, 'aria-label': 'Twitch Client ID' });
    const secretIn = h('input', { type: 'password', placeholder: 'Client Secret', autocomplete: 'off', spellcheck: false, style: { flex: '1 1 220px' }, 'aria-label': 'Twitch Client Secret' });
    const save = h('button.btn.primary', { type: 'button' }, t.connected ? 'Replace keys' : 'Connect Twitch');
    save.addEventListener('click', () => busy(save, async () => {
      const id = idIn.value.trim(), secret = secretIn.value.trim();
      secretIn.value = '';
      try { info.twitch = (await b.call('owner.twitch.set', { guildId: null, id, secret })).twitch; toast('Twitch connected'); draw(); }
      catch (err) { toast(err.message, 'error'); }
    }));
    const drop = confirmButton('Disconnect', '.danger', 'Disconnect Twitch?', 'Twitch feeds and content creator posts stop until you connect it again. The feeds themselves stay set up.', async () => {
      info.twitch = (await b.call('owner.twitch.clear', { guildId: null })).twitch; setTimeout(draw, 0); return 'Twitch disconnected';
    }, null);
    clear(box,
      t.connected
        ? h('p.small', h('strong', { style: { color: 'var(--accent)' } }, 'Connected. '), `Client ID ending ${t.idEnding}${t.source === 'env' ? ' (from Forge\'s .env, which wins over this panel)' : ''}.`)
        : h('p.small.muted', 'Not connected, so Twitch feeds and content creators\' streams can\'t post yet. At dev.twitch.tv/console make a free app (any name, OAuth Redirect URL http://localhost, category Chat Bot), press Manage, make a new secret, then paste the Client ID and the Client Secret here.'),
      t.canEdit && t.source !== 'env' ? h('div.row', { style: { gap: '8px', flexWrap: 'wrap' } }, idIn, secretIn, save, t.connected ? drop : null)
        : t.canEdit ? null : h('p.small.muted', 'Only the bot owner can change these.'),
      h('p.small.muted', 'Forge checks the keys with Twitch before saving. They stay on the Forge PC only and are never shown again.'));
  };
  draw();
  return h('div.card', h('h2', 'Twitch feeds'), h('p.muted.small', `${b.name} needs a Twitch app to post when a streamer goes live (social feeds and content creators). YouTube, Reddit, Bluesky and RSS feeds work without one.`), box);
}

function profileCard(key, info) {
  const b = BOTS[key];
  return h('div.card',
    h('h2', 'Profile everywhere'),
    h('p.muted.small', `${b.name}'s normal picture and banner in every server (a server can override it on its Bot profile page). PNG, JPG, GIF or WebP. Discord only lets bots change these a few times an hour.`),
    profileEditor({ scope: 'global', call: b.call, name: b.name, get: () => ({ avatar: info.avatar, banner: info.banner }), apply: (v) => { Object.assign(info, v); }, canEdit: true }));
}

/**
 * Servers table. cols = [{ label, cell(g) }] extra columns for this bot.
 * leave(g, typedName) = how this bot leaves a server.
 */
function serversCard(key, info, { cols = [], leave, after }) {
  const b = BOTS[key];
  if (!info.servers.length) {
    return h('div.card', h('h2', 'Servers'), h('p.muted', `${b.name} isn't in any server yet.`),
      info.inviteUrl ? h('a.btn.primary', { href: info.inviteUrl, target: '_blank', rel: 'noopener' }, `Install ${b.name}`) : null);
  }
  const leaveBtn = (g) => {
    const btn = h('button.btn.sm.ghost.danger-text', { type: 'button' }, 'Leave');
    btn.addEventListener('click', () => {
      const row = btn.closest('tr');
      if (row.nextElementSibling?.classList.contains('confirm-row')) return;
      const input = textInput('', { placeholder: g.name, 'aria-label': 'Server name' });
      const go = h('button.btn.danger', { type: 'button' }, 'Leave server');
      const cancel = h('button.btn', { type: 'button' }, 'Cancel');
      const holder = h('tr.confirm-row', h('td', { colspan: 4 + cols.length },
        h('div.notice.warn', h('p', `${b.name} will leave ${g.name}. Its saved settings stay on disk, so they come back if it's invited again. Type the server name to confirm:`),
          input, h('div.row', { style: { marginTop: '8px' } }, go, cancel))));
      row.after(holder);
      cancel.addEventListener('click', () => holder.remove());
      go.addEventListener('click', () => busy(go, async () => {
        if (input.value.trim() !== g.name) { toast('Type the server name exactly', 'error'); return; }
        try { await leave(g, input.value.trim()); toast(`Left ${g.name}`); await after(); }
        catch (err) { toast(err.message, 'error'); }
      }));
    });
    return btn;
  };
  return h('div.card',
    h('h2', `Servers (${info.servers.length})`),
    h('div.table-wrap.stack', h('table',
      h('thead', h('tr', h('th', 'Server'), h('th', 'Members'), cols.map(c => h('th', c.label)), h('th', 'Joined'), h('th', ''))),
      h('tbody', info.servers.map(g => h('tr',
        h('td', h('div.row', guildIcon(g, 28), h('div', g.name, h('div.small.muted.mono', g.id)))),
        h('td', g.memberCount?.toLocaleString() ?? '—'),
        cols.map(c => h('td', c.cell(g))),
        h('td.muted', g.joinedAt ? new Date(g.joinedAt).toLocaleDateString() : '—'),
        h('td', h('div.row', h('a.btn.sm', { href: b.home(g.id) }, 'Open'), info.canLeave === false ? null : leaveBtn(g)))))))));
}

function logCard(key) {
  const b = BOTS[key];
  const box = h('div.log-lines.tall', loading());
  const sup = h('div.log-lines');
  const load = async () => {
    try {
      const r = await b.call('owner.logs', { guildId: null, lines: 300 });
      clear(box, r.lines.length ? r.lines.map(l => h(`div${/ (ERROR|WARN)|\bError\b/.test(l) ? '.danger-text' : ''}`, l)) : h('div.muted', 'Nothing logged yet.'));
      clear(sup, (r.supervisor || []).length ? r.supervisor.map(l => h('div', l)) : h('div.muted', 'No supervisor log.'));
      box.scrollTop = box.scrollHeight;
    } catch (err) {
      clear(box, /Unknown action/.test(err.message) ? h('div.muted', `Restart ${b.name} once to load the console log here.`) : errorBox(err));
    }
  };
  load();
  return h('div.card',
    h('div.card-head', h('h2', 'Console log'), h('button.btn.sm', { type: 'button', onclick: load }, 'Refresh')),
    h('p.muted.small', `The last 300 lines ${b.name} printed. Errors and warnings are highlighted.`),
    box,
    h('details.small', { style: { marginTop: '12px' } }, h('summary', 'Supervisor (starts, restarts, crashes)'), sup));
}

/** The header card: picture, name, online, and the numbers. stats = [[label, value]] */
function heroCard(key, info, stats) {
  const b = BOTS[key];
  return h('div.card.bot-hero',
    h('div.bot-hero-head',
      info.avatar ? h('img', { src: info.avatar, alt: '', width: 56, height: 56 }) : null,
      h('div', h('h2', b.name), h('div.small.muted', info.tag || info.name || '')),
      h('span.badge.ok', 'Online')),
    h('div.stats', stats.map(([l, v]) => h('div.stat', h('div.num', v), h('div.lbl', l)))));
}

/**
 * Draw a bot's owner tab.
 * opts: { stats(info): [[label, value]], serverCols, leave(g, name), extras(info, reload): [cards], canLeave }
 */
export async function renderBotTab(body, key, opts = {}) {
  const b = BOTS[key];
  clear(body, loading(`Loading ${b.name}…`));
  let [r, states] = await Promise.all([loadOwnerInfo(key), loadStates()]);
  const draw = () => {
    if (!r.ok) {
      const st = states?.[key];
      const note = h('div');
      const watch = () => watchStates(s => { states = s; }, () => reload().catch(() => null));
      clear(body, h('div.card',
        h('div.card-head', h('h2', b.name), r.forbidden ? h('span.badge.warn', 'Not yours') : (stateBadge(st) || h('span.badge.danger', 'Offline'))),
        r.forbidden ? h('p.muted', `You aren't an owner or manager of ${b.name}.`)
          : st?.state === 'missing' ? h('p', `${b.name} isn't installed on the bot PC (no start.bat in ${st.folder}).`)
            : st?.state === 'offline' ? h('p', `The bot PC is off or can't be reached, so ${b.name} is offline. Everything else on the website keeps working.`)
            : st?.state === 'starting' ? h('p', `${b.name} is starting. It's online in about 10 to 20 seconds.`)
              : st?.state === 'stopping' ? h('p', `${b.name} is shutting down.`)
                : h('div', h('p', `${b.name} is off. ${mayStart(states) || !states ? 'Press Start to turn it on.' : NOT_YOU}`), h('p.small.muted', r.why)),
        r.forbidden ? null : h('div.row.controls',
          st && mayStart(states) && (st.state === 'stopped') ? confirmButton(`Start ${b.name}`, '.primary', `Start ${b.name}?`, `Runs ${b.name}'s start.bat on the hosting PC. It's online in about 10 to 20 seconds.`, async () => { const m = await startBot(key); watch(); return m; }, note, false) : null,
          st && mayStart(states) && (st.state === 'starting') ? confirmButton('Stop', '.danger', `Stop ${b.name}?`, 'It stops starting up and stays off until you press Start.', async () => { const m = await stopBot(key); watch(); return m; }, note) : null,
          h('button.btn', { type: 'button', onclick: () => reload().catch(() => null) }, 'Check again'),
          confirmButton('Restart website', '.ghost', 'Restart the website?', 'This page goes offline for a few seconds, then comes back on its own.', restartWebsite, note, false)),
        note));
      return;
    }
    const info = r.info;
    const base = [['Servers', info.servers.length], ['Members', (info.totalMembers || 0).toLocaleString()], ['Ping', `${info.ping} ms`], ['Uptime', uptime(info.uptimeMs)], ['Memory', `${info.memoryMb} MB`]];
    clear(body,
      heroCard(key, info, [...base, ...(opts.stats ? opts.stats(info) : [])]),
      controlsCard(key, info, reload, mayStart(states)),
      h('div.grid.grid-2', statusCard(key, info), supportCard(key, info)),
      profileCard(key, info),
      info.twitch ? twitchCard(key, info) : null,
      serversCard(key, info, { cols: opts.serverCols || [], leave: opts.leave, after: reload }),
      ...(opts.extras ? opts.extras(info, reload) : []),
      logCard(key),
      h('p.small.muted', `${info.tag || info.name || b.name} · Node ${info.node}${info.discordjs ? ` · discord.js ${info.discordjs}` : ''}${info.startedAt ? ` · running since ${new Date(info.startedAt).toLocaleString()}` : ''}`));
  };
  async function reload() { [r, states] = await Promise.all([loadOwnerInfo(key), loadStates()]); draw(); }
  draw();
}
