// Owner panel → Team: co-owners, administrators and developers of the whole Forge system.
// Owners and co-owners manage it; only owners add or remove co-owners. The website and every bot check again.
import { site } from '../api.js';
import { h, clear, busy, confirmDialog, toast, selectInput, errorBox, loading, field } from '../ui.js';

const ROLES = [
  { value: 'coowner', label: 'Co-owner', text: 'All bots, the website, Forge Sync with promotions, discount codes and plans, and this team list (except co-owners). Not the Forge PC: its folders and drives, and starting or stopping bots.' },
  { value: 'admin', label: 'Administrator', text: 'Runs Forge Sync only: people, storage requests, blacklist, limits, promotions, discount codes and plans.' },
  { value: 'dev', label: 'Developer', text: 'Can restart and redeploy the bots, change settings, read logs, and manage promotions, discount codes and plans, but can not delete or remove anything or run commands. Not the Forge PC, and no starting or stopping bots.' }
];
const NAME = Object.fromEntries(ROLES.map(r => [r.value, r.label]));

export async function render(body) {
  clear(body, loading('Loading the team…'));
  let d;
  try { d = await site('team'); } catch (err) { clear(body, errorBox(err)); return; }
  draw();

  async function set(id, role, name) {
    d = await site('teamset', { id, role, name });
    draw();
  }

  function draw() {
    const mayCo = d.you === 'owner';
    const choices = ROLES.filter(r => mayCo || r.value !== 'coowner');
    const id = h('input', { type: 'text', inputmode: 'numeric', maxlength: 20, placeholder: 'Discord or Forge ID', 'aria-label': 'Discord or Forge ID' });
    const name = h('input', { type: 'text', maxlength: 60, placeholder: 'Who is this? (optional)', 'aria-label': 'Name' });
    const role = selectInput(choices, choices[0].value, { 'aria-label': 'Role' });
    const add = h('button.btn.primary', { type: 'button', onclick: () => busy(add, async () => { await set(id.value.trim(), role.value, name.value); }, 'Saved') }, 'Add to the team');
    const rows = d.people.slice().sort((a, b) => a.role.localeCompare(b.role)).map(p => {
      const locked = p.role === 'coowner' && !mayCo;
      return h('tr',
        h('td', h('strong', p.name || 'Unnamed'), h('div.small.muted.fs-path', `ID ${p.id}`)),
        h('td', locked ? h('span', NAME[p.role]) : selectInput(choices, p.role, { 'aria-label': `Role of ${p.name || p.id}`, onchange: async (e) => {
          try { await set(p.id, e.target.value, p.name); toast('Role changed'); } catch (err) { toast(err.message, 'error'); draw(); }
        } })),
        h('td.small.muted', `Added by ${p.addedByName || p.addedBy || 'unknown'}${p.added ? ' on ' + new Date(p.added).toLocaleDateString() : ''}`),
        h('td', locked ? null : h('button.btn.sm.danger', { type: 'button', onclick: async (e) => {
          if (!await confirmDialog('Remove from the team?', `${p.name || p.id} loses their ${NAME[p.role]} access right away (within 2 minutes in the bots).`, 'Remove')) return;
          await busy(e.currentTarget, async () => { await set(p.id, null); }, 'Removed');
        } }, 'Remove')));
    });
    clear(body,
      h('div.card',
        h('h2', 'Team'),
        h('p.muted', 'People who help run Forge. They sign in with Discord like everyone else and get the Owner panel with what their role allows. Owners of the Forge bots are always in charge and are not listed here.'),
        h('ul.role-list.small', ROLES.map(r => h('li', h('strong', `${r.label}: `), r.text))),
        rows.length ? h('div.table-wrap.stack', h('table', h('thead', h('tr', h('th', 'Person'), h('th', 'Role'), h('th', ''), h('th', ''))), h('tbody', rows))) : h('p.muted', 'Nobody added yet.'),
        h('div.grid.grid-2', { style: { marginTop: '14px' } }, field('Discord or Forge ID', id), field('Name', name)),
        h('div.row.end', role, add),
        h('p.small.muted', 'To get a person ID: in Discord turn on Developer Mode (Settings, Advanced), then right-click them and choose Copy User ID.')));
  }
}
