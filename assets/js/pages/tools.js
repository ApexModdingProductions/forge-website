// Feeds, scheduled messages, sticky messages, reputation, Make it a Quote and moderation extras.
import { h, add, busy, toast, channelSelect, switchInput, CHANNEL_KINDS } from '../ui.js';
import { bot } from '../api.js';
import { actionTabs } from '../actions.js';

const only = (...subs) => p => subs.includes(p.sub);

export async function render(root) {
  add(root,
    h('div.page-head', h('div', h('h1', 'Tools'), h('p', 'Social feeds, scheduled and sticky messages, reputation, quote pictures and moderation extras.'))),
    h('div.card',
      h('h2', 'Social feeds'),
      actionTabs([
        { label: 'Add', command: 'feeds', filter: only('add'), hideChannel: true },
        { label: 'List', command: 'feeds', filter: only('list'), hideChannel: true },
        { label: 'Remove', command: 'feeds', filter: only('remove'), hideChannel: true }
      ], { intro: 'New YouTube videos, Twitch streams going live, Reddit and Bluesky posts and any RSS feed. Checked every 5 minutes. Twitch needs TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET in Forge\'s .env.' })),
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

// Make it a Quote: the same picture as right-clicking a message in Discord.
function quoteCard() {
  const link = h('input', { type: 'url', placeholder: 'Message link (right-click a message, Copy Message Link)', 'aria-label': 'Message link', style: { flex: '1', minWidth: '260px' } });
  const ch = channelSelect('', CHANNEL_KINDS.text, { empty: 'Same channel as the message' });
  let color = false;
  const out = h('div.small');
  const go = h('button.btn.primary', { type: 'button' }, 'Make the quote');
  go.addEventListener('click', () => busy(go, async () => {
    if (!link.value.trim()) throw new Error('Paste a message link');
    const r = await bot('quote.post', { link: link.value.trim(), channelId: ch.value || null, color });
    out.replaceChildren(h('a', { href: r.url, target: '_blank', rel: 'noopener' }, 'Open the quote in Discord'));
    toast('Quote posted');
  }));
  return h('div.card',
    h('h2', 'Make it a Quote'),
    h('p.muted.small', 'Turns a message into a quote picture with the author\'s avatar. In Discord: right-click a message, Apps, Make it a Quote.'),
    h('div.row', link),
    h('div.row', ch, switchInput(false, v => { color = v; }, 'Color avatar (off: black and white)'), go),
    out);
}
