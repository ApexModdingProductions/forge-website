// "Which of your bots can Forge replace?": popular Discord bots and how much of each the Forge bots cover.
// verdict: 'full' (Forge does what people use it for), 'most' (the main jobs, a few extras missing),
//          'part' (some of it), 'none' (Forge doesn't do this yet).
// by: which Forge bots cover it (utility, ai, games). Keep it honest: only list what the Forge bots really do.
export const KNOWN_BOTS = [
  { name: 'MEE6', aka: ['mee 6'], verdict: 'most', by: ['utility', 'games'], covers: 'moderation, auto-mod, welcome messages, reaction roles, custom commands, YouTube and Twitch alerts, levels with role rewards', missing: 'music' },
  { name: 'Dyno', aka: ['dyno bot'], verdict: 'full', by: ['utility'], covers: 'moderation and cases, auto-mod, logging, auto roles, custom commands, reminders, timed bans' },
  { name: 'Carl-bot', aka: ['carl', 'carlbot', 'carl bot'], verdict: 'most', by: ['utility'], covers: 'reaction roles, logging, auto-mod, custom commands, embeds, suggestions, welcome messages', missing: 'starboard' },
  { name: 'YAGPDB', aka: ['yagpdb.xyz', 'yag'], verdict: 'most', by: ['utility', 'games'], covers: 'moderation, auto-mod, logging, reaction roles, custom commands, feeds, levels', missing: 'scripted custom commands' },
  { name: 'Ticket Tool', aka: ['tickettool', 'ticket tool bot'], verdict: 'full', by: ['utility'], covers: 'ticket panels, ticket categories, transcripts, staff roles' },
  { name: 'Tickets', aka: ['ticketsbot', 'tickets bot', 'ticketsbot.net'], verdict: 'full', by: ['utility'], covers: 'ticket panels, transcripts, staff roles' },
  { name: 'Tickety', aka: [], verdict: 'full', by: ['utility'], covers: 'tickets with panels and transcripts' },
  { name: 'Helper.gg', aka: ['helper gg', 'helper'], verdict: 'full', by: ['utility'], covers: 'tickets and support panels' },
  { name: 'Appy', aka: ['appy bot', 'applications bot', 'application bot'], verdict: 'full', by: ['utility'], covers: 'staff and member applications with your own questions, review and accept or deny' },
  { name: 'Wick', aka: ['wick bot'], verdict: 'most', by: ['utility'], covers: 'anti-nuke, raid protection, join gate for new and avatar-less accounts, verification with a button or CAPTCHA', missing: 'full server backups you can load again' },
  { name: 'Beemo', aka: [], verdict: 'full', by: ['utility'], covers: 'raid protection and locking the server during a raid' },
  { name: 'Security', aka: ['security bot'], verdict: 'full', by: ['utility'], covers: 'anti-nuke, anti-raid, join gate, CAPTCHA verification' },
  { name: 'Invite Tracker', aka: ['invitetracker', 'invite tracker bot'], verdict: 'full', by: ['utility'], covers: 'who invited whom, fake and left invites, invite leaderboard, invite rewards' },
  { name: 'InviteLogger', aka: ['invite logger'], verdict: 'full', by: ['utility'], covers: 'invite tracking and join messages' },
  { name: 'Invite Manager', aka: ['invitemanager'], verdict: 'full', by: ['utility'], covers: 'invite tracking, leaderboard and reward roles' },
  { name: 'Statbot', aka: ['stat bot'], verdict: 'part', by: ['utility'], covers: 'live member, online and bot counter channels', missing: 'detailed activity charts' },
  { name: 'ServerStats', aka: ['server stats'], verdict: 'full', by: ['utility'], covers: 'live member, online and bot counter channels' },
  { name: 'Arcane', aka: ['arcane bot'], verdict: 'full', by: ['games'], covers: 'levels from chatting, level-up messages, level role rewards' },
  { name: 'Amari', aka: ['amaribot', 'amari bot'], verdict: 'full', by: ['games'], covers: 'levels, level-up messages, role rewards, leaderboards' },
  { name: 'Tatsu', aka: ['tatsumaki'], verdict: 'most', by: ['games'], covers: 'levels with rank cards, server currency, shop, leaderboards', missing: 'pets' },
  { name: 'UnbelievaBoat', aka: ['unbelieva boat', 'unbelievaboat bot'], verdict: 'full', by: ['games'], covers: 'server economy, wallet and bank, jobs, work, crime and rob, shop items, casino games, leaderboards' },
  { name: 'Dank Memer', aka: ['dankmemer'], verdict: 'part', by: ['games'], covers: 'currency, daily and weekly rewards, fishing and hunting, gambling games', missing: 'memes and its own items world' },
  { name: 'OwO', aka: ['owo bot', 'owobot'], verdict: 'part', by: ['games'], covers: 'currency and gambling games', missing: 'pets and battles' },
  { name: 'GiveawayBot', aka: ['giveaway bot', 'giveaways bot'], verdict: 'full', by: ['games'], covers: 'giveaways with timers, winners and rerolls' },
  { name: 'Giveaway Boat', aka: ['giveawayboat'], verdict: 'full', by: ['games'], covers: 'giveaways' },
  { name: 'Sapphire', aka: ['sapphire bot'], verdict: 'most', by: ['utility'], covers: 'welcome images, reaction roles, embeds, auto-mod, moderation, logging, social feeds', missing: 'a few extra notification sites' },
  { name: 'Zira', aka: ['zira bot'], verdict: 'full', by: ['utility'], covers: 'reaction roles' },
  { name: 'Reaction Roles', aka: ['reactionroles', 'reaction role bot'], verdict: 'full', by: ['utility'], covers: 'reaction roles and role panels' },
  { name: 'ProBot', aka: ['pro bot', 'probot.io'], verdict: 'most', by: ['utility', 'games'], covers: 'welcome images, moderation, auto-mod, anti-nuke, auto roles, reaction roles, embeds, logging, levels with rank cards and voice XP', missing: 'custom profile backgrounds' },
  { name: 'Welcomer', aka: ['welcomer bot'], verdict: 'full', by: ['utility'], covers: 'welcome and leave messages, welcome images, auto roles' },
  { name: 'Logger', aka: ['logger bot'], verdict: 'full', by: ['utility'], covers: 'message, member, join and leave, server, voice and boost logs' },
  { name: 'TempVoice', aka: ['temp voice', 'tempvoice bot'], verdict: 'full', by: ['utility'], covers: 'join-to-create private voice channels' },
  { name: 'VoiceMaster', aka: ['voice master'], verdict: 'full', by: ['utility'], covers: 'join-to-create voice channels' },
  { name: 'Pingcord', aka: [], verdict: 'full', by: ['utility'], covers: 'YouTube, Twitch, Reddit and Bluesky alerts' },
  { name: 'Notify Me', aka: ['notifyme', 'notify'], verdict: 'full', by: ['utility'], covers: 'YouTube and Twitch alerts' },
  { name: 'MonitoRSS', aka: ['monitorss', 'readybot', 'rss bot'], verdict: 'full', by: ['utility'], covers: 'RSS feeds posted to channels' },
  { name: 'Streamcord', aka: ['twitch bot', 'streamcord bot'], verdict: 'full', by: ['utility'], covers: 'Twitch live alerts' },
  { name: 'StickyBot', aka: ['sticky bot', 'sticky message bot'], verdict: 'full', by: ['utility'], covers: 'sticky messages at the bottom of a channel' },
  { name: 'Suggester', aka: ['suggestions bot', 'suggestion bot'], verdict: 'full', by: ['utility'], covers: 'suggestion channels with voting and staff answers' },
  { name: 'Make it a Quote', aka: ['quote bot', 'quotebot', 'make it a quote bot'], verdict: 'full', by: ['utility'], covers: 'turn a message into a quote picture' },
  { name: 'Timezone Bot', aka: ['timezone', 'time zone bot', 'timezones'], verdict: 'full', by: ['utility'], covers: 'members save their time zone and see each other\'s time' },
  { name: 'Reminder Bot', aka: ['reminder', 'remindme', 'remind me'], verdict: 'full', by: ['utility'], covers: 'reminders for members' },
  { name: 'Discohook', aka: ['embed generator', 'embed builder'], verdict: 'full', by: ['utility'], covers: 'building and posting embeds and scheduled messages' },
  { name: 'Sesh', aka: ['sesh.fyi'], verdict: 'part', by: ['utility', 'ai'], covers: 'scheduled messages and reminders; Forge AI can make Discord events', missing: 'calendars and RSVP lists' },
  { name: 'Apollo', aka: ['apollo bot'], verdict: 'part', by: ['utility', 'ai'], covers: 'scheduled messages and reminders; Forge AI can make Discord events', missing: 'sign-up sheets' },
  { name: 'Double Counter', aka: ['doublecounter'], verdict: 'most', by: ['utility'], covers: 'alt detection: a website check when members verify, clues like a new account or a name close to a banned one, and staff alerts, holds or automatic bans for ban evaders', missing: 'VPN blocking and matches from other servers (Forge only compares accounts inside your server)' },
  { name: 'ChatGPT', aka: ['chat gpt', 'gpt bot', 'ai bot', 'clyde'], verdict: 'full', by: ['ai'], covers: 'an AI that chats with members, knows your server and answers questions' },
  { name: 'Mava', aka: ['mava ai'], verdict: 'most', by: ['ai', 'utility'], covers: 'AI answers from your own server info, plus tickets for anything it can\'t answer' },
  { name: 'Modmail', aka: ['mod mail', 'modmail bot'], verdict: 'part', by: ['utility'], covers: 'Forge tickets do the same job inside the server', missing: 'messaging the bot in DMs' },
  { name: 'Jockie Music', aka: ['jockie'], verdict: 'none', by: [], missing: 'music' },
  { name: 'FredBoat', aka: ['fred boat'], verdict: 'none', by: [], missing: 'music' },
  { name: 'Hydra', aka: ['hydra bot'], verdict: 'none', by: [], missing: 'music' },
  { name: 'Chip', aka: ['chip bot'], verdict: 'none', by: [], missing: 'music' },
  { name: 'Rythm', aka: ['rhythm'], verdict: 'none', by: [], missing: 'music' },
  { name: 'Starboard', aka: ['starboard bot', 'star board'], verdict: 'none', by: [], missing: 'a starboard channel' },
  { name: 'Birthday Bot', aka: ['birthday', 'birthdays'], verdict: 'none', by: [], missing: 'birthday announcements' },
  { name: 'Counting', aka: ['counting bot', 'countr'], verdict: 'none', by: [], missing: 'a counting game channel' },
  { name: 'Disboard', aka: ['disboard bot', 'bump bot'], verdict: 'none', by: [], missing: 'server listing and bumping (that is Disboard\'s own website)' },
  { name: 'Bloxlink', aka: ['blox link', 'rover', 'rover bot'], verdict: 'none', by: [], missing: 'Roblox account linking' },
  { name: 'Mudae', aka: ['mudae bot'], verdict: 'none', by: [], missing: 'character collecting games' },
  { name: 'Pokétwo', aka: ['poketwo', 'pokecord', 'pokemon bot'], verdict: 'none', by: [], missing: 'Pokémon catching' },
];

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');

/** Each typed name, matched to a known bot (or not). Commas, new lines or "and" separate names. */
export function matchBots(text) {
  const seen = new Set(); const out = [];
  const names = String(text || '').split(/[\n,;]+|\s+and\s+/i).map((s) => s.trim().replace(/^[@#\-*\d.\s]+/, '')).filter(Boolean).slice(0, 60);
  for (const typed of names) {
    const n = norm(typed);
    if (!n || n.length < 2) continue;
    let bot = KNOWN_BOTS.find((b) => norm(b.name) === n || b.aka.some((a) => norm(a) === n));
    if (!bot && n.length >= 4) bot = KNOWN_BOTS.find((b) => norm(b.name).startsWith(n) || n.startsWith(norm(b.name)) || b.aka.some((a) => norm(a).length >= 4 && n.startsWith(norm(a))));
    const key = bot ? bot.name : 'x:' + n;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ typed, bot });
  }
  return out;
}
