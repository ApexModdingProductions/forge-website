// Giveaways for players: enter or leave right here (the same entry as the button in Discord).
import { h, clear, loading, errorBox, toast } from '../../ui.js';
import { gamesBot } from '../../api.js';
import { G, act, personChip, countdown } from '../kit.js';

export async function render(out) {
  const body = h('div', loading());
  const load = async () => {
    try {
      const d = await gamesBot('giveaways.list');
      const running = d.list.filter(g => g.status === 'running');
      const ended = d.list.filter(g => g.status !== 'running').slice(0, 10);
      clear(body,
        running.length ? h('div.g-gws', running.map(g => card(g, d.people))) : h('div.card.empty', h('h3', 'No giveaways right now'), h('p', 'When staff start one, it shows up here and in Discord.')),
        ended.length ? [h('h2', 'Recently ended'), h('div.g-gws', ended.map(g => card(g, d.people)))] : null);
    } catch (err) { clear(body, errorBox(err)); }
  };
  const card = (g, people) => {
    const running = g.status === 'running';
    const btn = running ? h(`button.btn${g.mine ? '' : '.primary'}`, { type: 'button' }, g.mine ? 'Leave' : 'Enter') : null;
    btn?.addEventListener('click', async () => {
      const r = await act('giveaways.enter', { id: g.id, leave: Boolean(g.mine) }, btn);
      if (r) { toast(r.text.replace(/\*\*/g, '')); load(); }
    });
    const req = g.requirements || {};
    const rules = [req.minLevel ? `Level ${req.minLevel}+` : null, req.boostersOnly ? 'Boosters only' : null, req.roles?.length ? 'Needs a role' : null, req.minAccountDays ? `Account ${req.minAccountDays}+ days` : null, req.minServerDays ? `In server ${req.minServerDays}+ days` : null].filter(Boolean);
    return h(`div.g-gw${running ? '.live' : ''}`,
      h('div.g-gw-prize', '🎉 ', g.prize),
      g.description ? h('p.small', g.description) : null,
      h('div.small.muted', running ? `Ends in ${countdown(g.endsAt - Date.now())}` : g.status === 'cancelled' ? 'Cancelled' : `Ended ${new Date(g.endedAt || g.endsAt).toLocaleDateString()}`, ` · ${g.winners} winner${g.winners > 1 ? 's' : ''} · ${g.people} entered`),
      rules.length ? h('div.g-tags', rules.map(r => h('span.badge', r))) : null,
      !running && g.winnerIds.length ? h('div.row', h('span.small', 'Won by'), g.winnerIds.map(id => personChip(people[id]))) : null,
      h('div.row.between', h('span.small.muted', 'Hosted by ', personChip(people[g.hostId])), g.mine ? h('span.badge.ok', `You're in (${g.mine} ${g.mine === 1 ? 'entry' : 'entries'})`) : null, btn));
  };
  await load();
  clear(out, h('div.g-pagehead', h('h1', 'Giveaways'), G.home.me.access.level >= 2 ? h('a.btn', { href: G.manage('giveaways') }, 'Manage giveaways') : null), body);
}
