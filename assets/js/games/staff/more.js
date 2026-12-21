// More settings (Senior+): currency, channels, earning amounts, levels (ProBot style), crime, robbing, fines, bets, drops, Forge AI, staff money.
import { h } from '../../ui.js';
import { settingsPage } from './form.js';
import { G } from '../kit.js';

export function render(out) {
  return settingsPage(out, {
    title: 'More settings',
    intro: 'Every number and channel. Parts that are switched off on the Features page don\'t use their settings.',
    sections: ['General', 'Earning', 'Levels', 'Crime', 'Robbing', 'Fines and jail', 'Games', 'Drops', 'Forge AI', 'Staff money'],
    tabs: true,
    note: (sec) => (sec === 'Forge AI' ? h('p.muted.small', G.home.link?.ai ? 'Forge AI is in this server.' : 'Forge AI isn\'t in this server, so the Ask Forge AI button shows the basic strategy chart instead.') : null)
  });
}
