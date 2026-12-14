import { bot } from '../api.js';
import { h, add, clear, textInput, busy, confirmDialog, timeAgo, emptyState, toast, selectInput, errorBox, loading } from '../ui.js';
import { commandForm, getCommands } from '../cmdform.js';

const ACTIONS = ['warn', 'timeout', 'untimeout', 'quarantine', 'kick', 'ban', 'tempban', 'unban', 'purge', 'lockdown', 'history'];
const BADGE = { WARN: 'warn', TIMEOUT: 'warn', MUTE: 'warn', QUARANTINE: 'warn', KICK: 'danger', BAN: 'danger', TEMPBAN: 'danger', UNBAN: 'ok', UNTIMEOUT: 'ok', UNMUTE: 'ok', UNQUARANTINE: 'ok' };

export async function render(root) {
  const commands = await getCommands();
  const available = ACTIONS.map(n => commands.find(c => c.name === n)).filter(Boolean);

  // Quick action
  const formHost = h('div');
  const pick = selectInput(available.map(c => ({ value: c.name, label: `/${c.name} — ${c.description}` })), available[0]?.name, {
    onchange: () => drawForm()
  });
  const drawForm = () => {
    const cmd = available.find(c => c.name === pick.value);
    clear(formHost, cmd ? commandForm(cmd) : h('p.muted', 'No moderation commands found.'));
  };

  // Cases
  const casesHost = h('div');
  const search = textInput('', { type: 'search', placeholder: 'Search by member, ID, reason or case number' });
  let t;
  search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(loadCases, 300); });

  async function loadCases() {
    clear(casesHost, loading());
    try {
      const cases = await bot('cases.list', { query: search.value });
      if (!cases.length) { clear(casesHost, emptyState('No cases', search.value ? 'Nothing matches that search.' : 'Warnings, timeouts, kicks and bans show up here.')); return; }
      clear(casesHost, h('div.table-wrap', h('table',
        h('thead', h('tr', h('th', '#'), h('th', 'Type'), h('th', 'Member'), h('th', 'Reason'), h('th', 'By'), h('th', 'When'), h('th', ''))),
        h('tbody', cases.map(c => caseRow(c))))));
    } catch (err) {
      clear(casesHost, errorBox(err));
    }
  }

  function caseRow(c) {
    const reasonCell = h('td', { style: { maxWidth: '320px', whiteSpace: 'pre-wrap' } }, c.reason);
    const edit = h('button.btn.sm', { type: 'button' }, 'Edit');
    const del = h('button.btn.danger.sm', { type: 'button' }, 'Delete');
    edit.addEventListener('click', () => {
      const input = h('textarea', { rows: 2, value: c.reason });
      const save = h('button.btn.primary.sm', { type: 'button' }, 'Save');
      save.addEventListener('click', () => busy(save, async () => {
        const updated = await bot('cases.edit', { caseId: c.id, reason: input.value });
        c.reason = updated.reason;
        clear(reasonCell, c.reason);
      }, `Case #${c.id} updated`));
      clear(reasonCell, input, h('div.row', { style: { marginTop: '6px' } }, save, h('button.btn.sm', { type: 'button', onclick: () => clear(reasonCell, c.reason) }, 'Cancel')));
    });
    del.addEventListener('click', async () => {
      if (!await confirmDialog(`Delete case #${c.id}?`, 'Only removes the record. It does not undo the punishment.', 'Delete')) return;
      const ok = await busy(del, () => bot('cases.delete', { caseId: c.id }), `Case #${c.id} deleted`);
      if (ok !== undefined) del.closest('tr').remove();
    });
    return h('tr',
      h('td', c.id),
      h('td', h(`span.badge.${BADGE[c.type] || 'accent'}`, c.type)),
      h('td', c.targetTag || '', h('div.small.muted.mono', c.targetId)),
      reasonCell,
      h('td', c.modTag || ''),
      h('td.muted', timeAgo(c.timestamp)),
      h('td', h('div.row', edit, del)));
  }

  // Quarantined right now
  const qHost = h('div');
  async function loadQuarantined() {
    try {
      const list = await bot('quarantine.list');
      if (!list.length) { clear(qHost, h('p.muted.small', 'Nobody is quarantined. Use the Quarantine action above (or /quarantine add) to lock someone without banning them. Set it up on the Auto-mod page.')); return; }
      clear(qHost, h('div.stack', list.map(e => {
        const rel = h('button.btn.sm', { type: 'button' }, 'Release');
        rel.addEventListener('click', async () => {
          if (!await confirmDialog(`Release ${e.name}?`, 'They can talk again and get their roles back.', 'Release', false)) return;
          busy(rel, async () => {
            try { const r = await bot('quarantine.release', { memberId: e.userId }); toast(`Released (case #${r.caseId})`); loadQuarantined(); loadCases(); }
            catch (err) { toast(err.message, 'error'); }
          });
        });
        return h('div.item', h('div.item-head',
          h('div.row', e.avatar ? h('img.mini-avatar', { src: e.avatar, alt: '' }) : null,
            h('div', h('strong', e.name), e.inServer ? null : h('span.badge', 'Left the server'),
              h('div.small.muted', `Case #${e.caseId} · by ${e.modTag} · ${timeAgo(new Date(e.at).toISOString())} · ${e.expiresAt ? `ends ${new Date(e.expiresAt).toLocaleString()}` : 'until released'}`),
              h('div.small', e.reason))),
          rel));
      })));
    } catch (err) {
      clear(qHost, /Unknown action/.test(err.message) ? h('div.notice.warn', 'Forge is running an older version. Run @Forge restart, then refresh.') : errorBox(err));
    }
  }

  add(root, 
    h('div.page-head', h('div', h('h1', 'Moderation'), h('p', 'Take action and manage the case history. Actions run through Forge\'s own commands, so DMs, cases and logs work the same as in Discord.'))),
    h('div.card', h('h2', 'Take action'), h('label.field', { style: { marginBottom: '14px' } }, h('span.lbl', 'Action'), pick), formHost),
    h('div.card', h('div.card-head', h('h2', 'Quarantined'), h('button.btn.sm.ghost', { type: 'button', onclick: () => loadQuarantined() }, 'Refresh')), qHost),
    h('div.card', h('div.card-head', h('h2', 'Cases'), h('div', { style: { minWidth: '280px', flex: '1', maxWidth: '420px' } }, search)), casesHost)
  );
  drawForm();
  loadCases();
  loadQuarantined();
}
