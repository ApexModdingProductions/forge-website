import { bot, aiBot, state } from '../api.js';
import { h, add, multiRole, busy } from '../ui.js';

const LEGACY = {
  admin: ['admin-role'], senior: ['senior-role'], owner: ['owner-role', 'owner-role-2', 'owner-role-3'],
  trusted: ['trusted-role'], ticket: ['ticket-ping-role']
};
const KEYS = { admin: 'admin-roles', senior: 'senior-roles', owner: 'owner-roles', trusted: 'trusted-roles', ticket: 'ticket-roles' };

export async function render(root) {
  const settings = await bot('config.get');
  add(root, h('div.page-head', h('div', h('h1', 'Staff roles'),
    h('p', 'Who counts as staff for Forge. Anyone with Administrator or Manage Server is always staff too.'))));
  // Same groups and names in Forge AI: say so when it's in this server too.
  const aiNote = h('div.notice', { hidden: true }, h('strong', 'Forge AI uses these too. '),
    'Owner, Senior, Admin and Ticket Support mean the same in Forge AI (unless it’s set to ignore them). ',
    h('a', { href: `#/ai/g/${state.guildId}/roles` }, 'Forge AI staff roles →'));
  add(root, aiNote);
  aiBot('guild.presence', { guildId: state.guildId }).then(r => { aiNote.hidden = !r?.present; }).catch(() => {});

  for (const g of state.meta.roleGroups) {
    const current = [...new Set([...(settings[KEYS[g.key]] || []), ...(LEGACY[g.key] || []).map(k => settings[k]).filter(Boolean)].map(String))];
    const picker = multiRole(current);
    const save = h('button.btn.primary.sm', { type: 'button' }, 'Save');
    save.addEventListener('click', () => busy(save, () => bot('rolegroups.set', { group: g.key, roleIds: picker.getValue() }), `${g.name} roles saved`));
    add(root, h('div.card',
      h('div.card-head', h('div', h('h2', `${g.name} roles`), h('p.muted.small', { style: { margin: 0 } }, g.description)), save),
      picker));
  }
}
