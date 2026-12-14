// Bank & money (Senior+): bank size (grows / fixed / unlimited), interest, deposit fee, starting money, rewards, paying.
import { h } from '../../ui.js';
import { settingsPage } from './form.js';

export function render(out) {
  return settingsPage(out, {
    title: 'Bank & money',
    intro: 'How much people start with, how the bank works, the rewards they claim, and paying each other.',
    sections: ['Bank', 'Claims', 'Paying'],
    note: (sec) => (sec === 'Bank' ? h('p.muted.small', 'Bank size: "Grows with level" adds space each level, "Fixed limit" is the same for everyone, "Unlimited" has no limit. Bank Notes and items that add bank space always add on top.') : null)
  });
}
