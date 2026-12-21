// Invite tracking (same as /invite): stats, fake/left counting, rewards, join messages.
import { h, add } from '../ui.js';
import { actionTabs } from '../actions.js';

const only = (...subs) => p => subs.includes(p.sub);

export async function render(root) {
  add(root,
    h('div.page-head', h('div', h('h1', 'Invites'), h('p', 'Who invited whom, with regular, left, fake and bonus invites, reward roles and join messages. Same as /invite. Members can check their own with /invites.'))),
    h('div.card',
      h('h2', 'Look up'),
      actionTabs([
        { label: 'Member stats', command: 'invite', filter: only('info'), hideChannel: true },
        { label: 'Who they invited', command: 'invite', filter: only('invited'), hideChannel: true },
        { label: 'Per invite link', command: 'invite', filter: only('codes'), hideChannel: true },
        { label: 'Leaderboard', command: 'invite', filter: only('leaderboard') }
      ])),
    h('div.card',
      h('h2', 'Set up'),
      actionTabs([
        { label: 'Leaderboard', command: 'invite', filter: only('setup') },
        { label: 'Join / leave messages', command: 'invite', filter: only('messages'), hideChannel: true },
        { label: 'Reward roles', command: 'invite', filter: only('reward-add', 'reward-remove', 'rewards'), hideChannel: true },
        { label: 'Fake accounts', command: 'invite', filter: only('settings'), hideChannel: true }
      ], { intro: 'Join messages can use {user} {inviter} {inviter.name} {invites} {invites.left} {invites.fake} {code} {server}.' })),
    h('div.card',
      h('h2', 'Adjust'),
      actionTabs([
        { label: 'Bonus invites', command: 'invite', filter: only('bonus'), hideChannel: true },
        { label: 'Reset', command: 'invite', filter: only('reset'), hideChannel: true }
      ])));
}
