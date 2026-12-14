// Staff roles (Owner to change): the same groups as Forge Utility and Forge AI.
import { h } from '../../ui.js';
import { settingsPage } from './form.js';

export function render(out) {
  return settingsPage(out, {
    title: 'Staff roles',
    intro: 'Who can do what in Forge Games. Admin: money tools, giveaways and drops. Senior: settings, items and jobs. Owner: everything, including resets.',
    sections: ['Staff roles'],
    note: () => h('p.muted.small', 'With "Use Forge Utility\'s staff roles" on, the roles you set in Forge Utility count here too. Discord permissions count as well: Manage Server is Senior, Administrator is Owner.')
  });
}
