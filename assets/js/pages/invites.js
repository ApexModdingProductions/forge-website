// Invite tracking (same as /invite).
import { h, add } from '../ui.js';
import { actionTabs } from '../actions.js';

export async function render(root) {
  add(root,
    h('div.page-head', h('div', h('h1', 'Invites'), h('p', 'Who invited whom, invite counts and the leaderboard. Same as /invite.'))),
    h('div.card',
      actionTabs([
        { label: 'Setup', command: 'invite', filter: p => p.sub === 'setup' },
        { label: 'Member info', command: 'invite', filter: p => p.sub === 'info', hideChannel: true },
        { label: 'Leaderboard', command: 'invite', filter: p => p.sub === 'leaderboard' }
      ])));
}
