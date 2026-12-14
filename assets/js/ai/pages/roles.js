// Forge AI → Staff roles. Same groups and names as Forge Utility's Staff roles page.
import { aiBot, state } from '../../api.js';
import { h, add, multiRole, busy, switchInput, toast } from '../../ui.js';
import { loadConfig, pageHead, card } from '../form.js';

export async function render(root) {
  const config = await loadConfig();
  const m = state.meta;
  const canEdit = (m.me?.access?.level || 0) >= 4;
  const gid = m.guild.id;

  add(root, pageHead('Staff roles', 'Who counts as staff for Forge AI. The server owner and Administrators are always Owner, Manage Server is always Senior, and Timeout / Kick / Ban / Manage Messages is always Admin.'));
  if (!canEdit) add(root, h('div.notice.warn', 'Only the Owner role (or the server owner / an Administrator) can change staff roles. You can look but not save.'));

  // Forge Utility's roles
  const linkNote = m.forgeLinked
    ? h('p.small.muted', 'Forge Utility is linked here, so its staff roles can count in Forge AI as well. ', h('a', { href: `#/g/${gid}/roles` }, 'Open Forge Utility staff roles →'))
    : h('p.small.muted', 'Forge Utility isn\'t linked in this server, so only the roles below count.');
  const useForge = switchInput(config.useForgeRoles, async (on) => {
    try { await aiBot('config.set', { patch: { useForgeRoles: on } }); toast(on ? 'Forge Utility\'s staff roles count here' : 'Only Forge AI\'s own staff roles count'); }
    catch (err) { toast(err.message, 'error'); }
  });
  if (!canEdit) useForge.querySelectorAll('input').forEach(i => { i.disabled = true; });
  add(root, card(null, null,
    h('div.setting', h('div', h('div.name', 'Also use Forge Utility\'s staff roles'), h('div.desc', 'Owner, Senior, Admin and Ticket Support in Forge Utility mean the same here. Set them once in either place.')), h('div', useForge)),
    linkNote));

  for (const g of m.roleGroups) {
    const picker = multiRole(config[g.key] || []);
    const save = h('button.btn.primary.sm', { type: 'button', disabled: !canEdit }, 'Save');
    save.addEventListener('click', () => busy(save, () => aiBot('config.set', { patch: { [g.key]: picker.getValue() } }), `${g.name} roles saved`));
    add(root, h('div.card',
      h('div.card-head', h('div', h('h2', `${g.name} roles`), h('p.muted.small', { style: { margin: 0 } }, g.description)), save),
      picker));
  }
}
