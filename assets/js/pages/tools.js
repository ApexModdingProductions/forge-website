// Feeds, scheduled messages, sticky messages, reputation, Make it a Quote and moderation extras.
import { h, add, busy, toast, icon, channelSelect, switchInput, CHANNEL_KINDS } from '../ui.js';
import { bot, state } from '../api.js';
import { siteUrl } from '../sites.js';
import { actionTabs } from '../actions.js';

const only = (...subs) => p => subs.includes(p.sub);

export async function render(root) {
  add(root,
    h('div.page-head', h('div', h('h1', 'Tools'), h('p', 'Creator posts, feeds, scheduled and sticky messages, reputation and quotes.'))),
    creatorCard(),
    h('div.card',
      h('h2', 'Social feeds'),
      actionTabs([
        { label: 'Add', command: 'feeds', filter: only('add'), hideChannel: true },
        { label: 'List', command: 'feeds', filter: only('list'), hideChannel: true },
        { label: 'Remove', command: 'feeds', filter: only('remove'), hideChannel: true }
      ], { intro: 'New YouTube videos, Twitch streams going live, Reddit and Bluesky posts and any RSS feed. Checked every 5 minutes. Twitch needs the free Twitch app keys the bot owner adds in the Owner panel (Forge page).' })),
    h('div.card',
      h('h2', 'Scheduled messages'),
      actionTabs([
        { label: 'Schedule', command: 'schedule', filter: only('add'), hideChannel: true },
        { label: 'List', command: 'schedule', filter: only('list'), hideChannel: true },
        { label: 'Remove', command: 'schedule', filter: only('remove'), hideChannel: true }
      ])),
    h('div.card',
      h('h2', 'Sticky messages'),
      actionTabs([
        { label: 'Set', command: 'sticky', filter: only('set'), hideChannel: true },
        { label: 'List', command: 'sticky', filter: only('list'), hideChannel: true },
        { label: 'Remove', command: 'sticky', filter: only('remove'), hideChannel: true }
      ])),
    h('div.card',
      h('h2', 'Reputation'),
      actionTabs([
        { label: 'Settings', command: 'rep', filter: only('settings'), hideChannel: true },
        { label: 'Set points', command: 'rep', filter: only('set'), hideChannel: true },
        { label: 'Leaderboard', command: 'rep', filter: only('top') },
        { label: 'Give a point', command: 'rep', filter: only('give'), hideChannel: true },
        { label: 'Someone\'s points', command: 'rep', filter: only('show'), hideChannel: true }
      ])),
    quoteCard(),
    h('div.card',
      h('h2', 'Moderation extras'),
      actionTabs([
        { label: 'Reason shortcuts', command: 'modsettings', filter: only('reason'), hideChannel: true },
        { label: 'DM note', command: 'modsettings', filter: only('dm-note'), hideChannel: true },
        { label: 'Log ignore list', command: 'modsettings', filter: only('log-ignore'), hideChannel: true },
        { label: 'Show', command: 'modsettings', filter: only('show'), hideChannel: true }
      ])));
}

// Members with the creator role link their own channels, and Forge posts their streams and videos.
function creatorCard() {
  const link = new URL(siteUrl('bots', `#/creator/${state.guildId}`), location.href).href;
  const copy = h('button.btn', { type: 'button', onclick: async () => {
    try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch { toast('Copy it by hand', 'error'); }
  } }, icon('link'), 'Copy link');
  return h('div.card',
    h('h2', 'Content creators'),
    actionTabs([
      { label: 'Set up', command: 'creators', filter: only('setup'), hideChannel: true, hideOptions: ['role', 'ping', 'no-ping'] },
      { label: 'List', command: 'creators', filter: only('list'), hideChannel: true },
      { label: 'Link a member', command: 'creators', filter: only('link'), hideChannel: true },
      { label: 'Unlink', command: 'creators', filter: only('unlink'), hideChannel: true }
    ], { intro: 'Pick the creator role on the Roles page, and the channel here. Members with that role link their Twitch or YouTube once, and Forge posts by itself when they go live or put up a video. Losing the role stops it. Leave a box empty to keep what it was.' }),
    h('p.small', h('a', { href: `#/g/${state.guildId}/roles` }, 'Open the Roles page')),
    h('p.small.muted', 'Give your creators this page. They can link the accounts on their Discord profile there in one click:'),
    h('div.row', h('code', { style: { overflowWrap: 'anywhere' } }, link), copy));
}

// Make it a Quote: the same picture as right-clicking a message in Discord.
function quoteCard() {
  const link = h('input', { type: 'url', placeholder: 'Message link', 'aria-label': 'Message link', style: { flex: '1', minWidth: '260px' } });
  const ch = channelSelect('', CHANNEL_KINDS.text, { empty: 'Same channel as the message' });
  let color = false;
  const out = h('div.small');
  const go = h('button.btn', { type: 'button' }, 'Make quote');
  go.addEventListener('click', () => busy(go, async () => {
    if (!link.value.trim()) throw new Error('Paste a message link');
    const r = await bot('quote.post', { link: link.value.trim(), channelId: ch.value || null, color });
    out.replaceChildren(h('a', { href: r.url, target: '_blank', rel: 'noopener' }, 'Open the quote in Discord'));
    toast('Quote posted');
  }));
  return h('div.card',
    h('h2', 'Make it a Quote'),
    h('p.muted.small', 'Turns a message into a quote picture with the author\'s avatar, in black and white unless you turn color on. To get the link, right-click a message in Discord and pick Copy Message Link. You can also right-click it there and pick Apps, then Make it a Quote.'),
    h('div.stack',
      h('div.row', link),
      h('div.row', ch, switchInput(false, v => { color = v; }, 'Color avatar'), go),
      out));
}
