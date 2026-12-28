import { bot, state } from '../api.js';
import { h, add, when } from '../ui.js';

const CASE_BADGE = { WARN: 'warn', TIMEOUT: 'warn', KICK: 'danger', BAN: 'danger', TEMPBAN: 'danger', UNBAN: 'ok', UNTIMEOUT: 'ok' };

export async function render(root) {
  const o = await bot('guild.overview');
  const g = `#/g/${state.guildId}`;
  // "[2026-12-27T15:15:00Z] text" -> the time said like a person would, then the text
  const logLine = (l) => {
    const m = String(l).match(/^\[([^\]]+)\] (.*)$/);
    return h('div', m ? [h('span.muted', when(m[1])), ' ', m[2]] : l);
  };
  const stat = (num, lbl, href) => h('a.stat', { href, style: { textDecoration: 'none', color: 'inherit' } }, h('div.num', num), h('div.lbl', lbl));

  add(root, 
    h('div.page-head', h('div', h('h1', 'Overview'), h('p', 'What Forge is doing in this server.'))),
    h('div.stats',
      stat(o.memberCount, 'Members', `${g}/overview`),
      stat(o.openTickets, 'Open tickets', `${g}/tickets`),
      stat(o.caseCount, 'Moderation cases', `${g}/moderation`),
      stat(o.openSuggestions, 'Suggestions to review', `${g}/suggestions`),
      stat(o.applicationCount, 'Applications', `${g}/applications`),
      stat(o.panelCount, 'Ticket panels', `${g}/tickets`)
    ),
    h('div.grid.grid-2',
      h('div.card',
        h('div.card-head', h('h2', 'Recent cases'), h('a.btn.sm', { href: `${g}/moderation` }, 'All cases')),
        o.recentCases.length ? h('div.table-wrap.stack', h('table',
          h('thead', h('tr', h('th', '#'), h('th', 'Type'), h('th', 'Member'), h('th', 'When'))),
          h('tbody', o.recentCases.map(c => h('tr',
            h('td.nowrap', c.id),
            h('td', h(`span.badge.${CASE_BADGE[c.type] || 'accent'}`, c.type)),
            h('td', c.targetTag || c.targetId),
            h('td.muted', when(c.timestamp, { none: 'Unknown' }))))))) : h('p.muted', 'No cases yet.')
      ),
      h('div.card',
        h('div.card-head', h('h2', 'Activity log')),
        o.activity.length ? h('div.log-lines', o.activity.map(logLine)) : h('p.muted', 'Nothing logged yet.')
      )
    ),
    o.forgeAi?.here ? h('div.card',
      h('div.card-head', h('h2', 'Forge AI'), h('span.badge.ok', 'Linked')),
      h('p.muted.small', 'Forge AI is in this server too. It greets new tickets and helps until staff reply, and your Forge staff roles count as staff there: they can ask it to find messages, check a member\'s record or warn someone (as a real Forge case).'),
      h('a.btn.sm', { href: `#/ai/g/${state.guildId}/tickets` }, 'Ticket settings')) : null,
    h('div.card',
      h('h2', 'Getting started'),
      h('div.grid.grid-3',
        h('div', h('h3', '1. Pick channels'), h('p.muted.small', 'Choose log channels, the ticket category and roles.'), h('a.btn.sm', { href: `${g}/settings` }, 'Open settings')),
        h('div', h('h3', '2. Build a ticket panel'), h('p.muted.small', 'Make your own buttons, forms and support roles.'), h('a.btn.sm', { href: `${g}/tickets` }, 'Open tickets')),
        h('div', h('h3', '3. Add applications'), h('p.muted.small', 'Write questions, choose roles to give, post the panel.'), h('a.btn.sm', { href: `${g}/applications` }, 'Open applications'))
      )
    )
  );
}
