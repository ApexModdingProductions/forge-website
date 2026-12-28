// Anti-nuke, join gate and panic mode (same as /antinuke).
import { h, add } from '../ui.js';
import { actionTabs } from '../actions.js';

const only = (...subs) => p => subs.includes(p.sub);

export async function render(root) {
  add(root,
    h('div.page-head', h('div', h('h1', 'Anti-nuke'), h('p', 'Stops hacked admins and rogue bots, and undoes the damage. Same as /antinuke.'))),
    h('div.notice', 'Only the server owner (or the Forge Owner role) can change these. Forge\'s role must be at the top of the role list, above every admin role.'),
    h('div.card',
      h('h2', 'Protection'),
      actionTabs([
        { label: 'Status', command: 'antinuke', filter: only('status'), hideChannel: true },
        { label: 'Turn on', command: 'antinuke', filter: only('setup'), hideChannel: true },
        { label: 'Whitelist', command: 'antinuke', filter: only('whitelist'), hideChannel: true },
        { label: 'Limits', command: 'antinuke', filter: only('limit'), hideChannel: true },
        { label: 'Turn off', command: 'antinuke', filter: only('off'), hideChannel: true }
      ], { intro: 'Forge steps in when someone deletes many channels or roles, bans many people, spams webhooks, hands out admin powers or adds bots.' })),
    h('div.card',
      h('h2', 'Raids'),
      actionTabs([
        { label: 'Joins and raids', command: 'antinuke', filter: only('joingate'), hideChannel: true },
        { label: 'Panic mode', command: 'antinuke', filter: only('panic'), hideChannel: true }
      ], { intro: 'Panic mode locks every channel, pauses invites, raises verification to the highest level and keeps new members out. Turning it off puts everything back the way it was.' })));
}
