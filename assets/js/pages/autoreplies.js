// Auto replies and custom commands (same as /autoreply).
import { h, add } from '../ui.js';
import { actionTabs } from '../actions.js';

const only = (...subs) => p => subs.includes(p.sub);

export async function render(root) {
  add(root,
    h('div.page-head', h('div', h('h1', 'Auto replies'), h('p', 'Custom commands like !rules or !hug @someone, and replies to trigger words. Replies can use {user} {mention} {args} {random:a|b} {counter:name} and post a saved embed template. Same as /autoreply.'))),
    h('div.card',
      actionTabs([
        { label: 'Add or change', command: 'autoreply', filter: only('add'), hideChannel: true },
        { label: 'List', command: 'autoreply', filter: only('list'), hideChannel: true },
        { label: 'Remove', command: 'autoreply', filter: only('remove'), hideChannel: true },
        { label: 'What can I write?', command: 'autoreply', filter: only('help'), hideChannel: true }
      ])));
}
