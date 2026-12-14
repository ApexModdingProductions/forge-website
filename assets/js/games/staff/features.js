// Features (Senior+): every part of Forge Games on or off, plus quick presets.
import { h, clear, switchInput, toast, busy, confirmDialog } from '../../ui.js';
import { gamesBot } from '../../api.js';
import { G } from '../kit.js';
import { GAME_NAMES } from './form.js';

const PRESETS = [
  { key: 'casual', name: 'Casual', text: 'No crime, robbing, jail or debt. Unlimited bank. Relaxed and friendly.' },
  { key: 'classic', name: 'Classic', text: 'The default: crime and robbing with normal fines, a bank that grows with level.' },
  { key: 'hardcore', name: 'Hardcore', text: 'Bigger fines, more jail, debt on, a fixed bank. High risk, high reward.' }
];
const GROUP_TEXT = {
  Everything: 'The master switch. Off hides Forge Games in this server.',
  Rewards: 'The rewards players claim on a timer.',
  Earning: 'Ways to earn coins.',
  Risk: 'Crime, robbing and what happens when it goes wrong.',
  Money: 'The bank, paying each other, the shop and levels.',
  Casino: 'Each casino game.',
  Events: 'Giveaways and money drops.'
};

export async function render(out) {
  const d = await gamesBot('config.get');
  const cfg = d.config;
  const canEdit = G.home.me.access.level >= 3;
  const rows = d.schema.filter(s => s.section === 'Features');
  const groups = [...new Set(rows.map(s => s.group))];
  const body = h('div');

  const setNow = async (patch, label) => {
    try {
      const r = await gamesBot('config.set', { patch });
      Object.assign(cfg, r.config);
      if (G.home?.config) G.home.config.features = null; // the player view refreshes on its next load
      toast(label);
    } catch (err) { toast(err.message, 'error'); draw(); }
  };

  const draw = () => clear(body,
    h('section.card',
      h('h2', 'Quick setups'),
      h('p.muted.small', 'Sets many switches and numbers at once. You can change anything after.'),
      h('div.g-presets', PRESETS.map(p => h('button.g-preset', { type: 'button', disabled: !canEdit, onclick: async (e) => {
        if (!await confirmDialog(`Use the ${p.name} setup?`, `${p.text} This changes several settings right away.`, 'Use it', false)) return;
        await busy(e.currentTarget, async () => { const r = await gamesBot('config.preset', { preset: p.key }); Object.assign(cfg, r.config); toast(`${p.name} setup applied`); draw(); });
      } }, h('strong', p.name), h('span.small.muted', p.text))))),
    groups.map(g => h('section.card',
      h('h2', g),
      h('p.muted.small', GROUP_TEXT[g] || ''),
      h('div.g-switches', { inert: !canEdit || undefined }, rows.filter(s => s.group === g).map(s => s.type === 'games'
        ? Object.entries(GAME_NAMES).map(([k, label]) => switchInput(!cfg.disabledGames.includes(k), on => {
          const now = new Set(cfg.disabledGames);
          if (on) now.delete(k); else now.add(k);
          setNow({ disabledGames: [...now] }, `${label} ${on ? 'on' : 'off'}`);
        }, label))
        : h('div.g-switch-row', switchInput(cfg[s.key], v => setNow({ [s.key]: v }, `${s.label}: ${v ? 'on' : 'off'}`), s.label), s.help ? h('span.small.muted', s.help) : null))))));
  draw();
  clear(out,
    h('div.g-pagehead', h('div', h('h1', 'Features'), h('p.muted', 'Switch any part of Forge Games on or off. Off means it\'s gone from Discord and the Forge Games Dashboard. Changes save right away.'))),
    canEdit ? null : h('div.notice.warn', 'You can look, but changing features needs Senior or higher.'),
    body);
}
