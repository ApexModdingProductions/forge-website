// Owner panel → the Forge Utility, Forge AI and Forge Games tabs. They share one layout
// (ownerkit.js); this file only adds what each bot has that the others don't.
import { bot, aiBot, gamesBot } from '../api.js';
import { h, clear, busy, confirmDialog, toast, textInput, selectInput, errorBox, loading, switchInput } from '../ui.js';
import { renderBotTab } from '../ownerkit.js';

// ---------- Forge Utility: bot managers and saved server data ----------
export function utility(body) {
  return renderBotTab(body, 'utility', {
    stats: (i) => [['Commands', i.commands]],
    leave: (g, name) => bot('owner.leave', { guildId: g.id, confirm: name }),
    extras: (info, reload) => [managersCard(info, reload), dataCard(info)]
  });
}

function person(p, extra) {
  return h('div.item', h('div.item-head',
    h('div.row', p.avatar ? h('img.mini-avatar', { src: p.avatar, alt: '' }) : null,
      h('div', h('strong', p.tag || 'Unknown user'), h('div.small.muted.mono', p.id))),
    extra));
}

function managersCard(info, reload) {
  const removeBtn = (m) => {
    const btn = h('button.btn.sm.ghost', { type: 'button' }, 'Remove');
    btn.addEventListener('click', async () => {
      if (!await confirmDialog(`Remove ${m.tag || m.id}?`, 'They lose access to the Owner panel and can no longer restart or redeploy Forge Utility.', 'Remove')) return;
      busy(btn, async () => {
        try { await bot('owner.managers.remove', { guildId: null, id: m.id }); toast('Removed'); await reload(); }
        catch (err) { toast(err.message, 'error'); }
      });
    });
    return btn;
  };
  let form = null;
  if (info.isRealOwner) {
    const idInput = textInput('', { placeholder: 'User ID, e.g. 123456789012345678', inputmode: 'numeric', emoji: false, 'aria-label': 'User ID' });
    const addBtn = h('button.btn.primary', { type: 'button' }, 'Add manager');
    const doAdd = () => busy(addBtn, async () => {
      try { await bot('owner.managers.add', { guildId: null, id: idInput.value.trim() }); toast('Bot manager added'); await reload(); }
      catch (err) { toast(err.message, 'error'); }
    });
    addBtn.addEventListener('click', doAdd);
    idInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doAdd(); } });
    form = h('div.row', h('div', { style: { flex: '1', minWidth: '220px' } }, idInput), addBtn);
  }
  return h('div.card',
    h('h2', 'Bot managers'),
    h('p.muted.small', 'Bot managers can open the Owner panel, restart and redeploy, and change status and profile. Only owners add or remove managers, make a bot leave a server or purge data. To get an ID: turn on Developer Mode in Discord, right-click the user, Copy User ID.'),
    form,
    h('div.stack',
      info.owners.map(o => person(o, h('span.badge.accent', 'Owner'))),
      info.managers.length ? info.managers.map(m => person(m, info.isRealOwner ? removeBtn(m) : h('span.badge', 'Manager'))) : h('p.small.muted', 'No bot managers yet.')));
}

// Saved data folders on the hosting PC, including servers Forge Utility has left.
function dataCard(info) {
  const card = h('div.card', h('h2', 'Server data'), loading());
  const load = async () => {
    let rows;
    try { rows = await bot('owner.data', { guildId: null }); } catch (err) { clear(card, h('h2', 'Server data'), errorBox(err)); return; }
    const purgeBtn = (d) => {
      const btn = h('button.btn.sm.ghost.danger-text', { type: 'button' }, 'Purge');
      btn.addEventListener('click', () => {
        const row = btn.closest('tr');
        if (row.nextElementSibling?.classList.contains('confirm-row')) return;
        const input = textInput('', { placeholder: d.id, inputmode: 'numeric', emoji: false, 'aria-label': 'Server ID' });
        const keep = h('input', { type: 'checkbox', checked: true });
        const go = h('button.btn.danger', { type: 'button' }, 'Purge data');
        const cancel = h('button.btn', { type: 'button' }, 'Cancel');
        const holder = h('tr.confirm-row', h('td', { colspan: 4 }, h('div.notice.danger',
          h('p', h('strong', `Delete everything Forge Utility saved for ${d.name || d.id}? `),
            'Settings, cases, tickets, ticket logs, applications, logs and backups for this server are all deleted.',
            d.inServer ? ' Forge Utility is still in this server, so it starts over there with default settings.' : ''),
          h('label.row', keep, 'Keep a safety copy in FORGE\\backups\\purged (recommended)'),
          h('p.small', 'Type the server ID to confirm:'), input,
          h('div.row', { style: { marginTop: '8px' } }, go, cancel))));
        row.after(holder);
        cancel.addEventListener('click', () => holder.remove());
        go.addEventListener('click', () => busy(go, async () => {
          try {
            const r = await bot('owner.purge', { guildId: null, id: d.id, confirm: input.value.trim(), keepCopy: keep.checked });
            toast(r.copy ? `Purged. Safety copy: FORGE\\${r.copy.replace(/\//g, '\\')}` : 'Purged for good');
            load();
          } catch (err) { toast(err.message, 'error'); }
        }));
      });
      return btn;
    };
    clear(card,
      h('h2', `Server data (${rows.length})`),
      h('p.muted.small', 'Everything Forge Utility has saved on the hosting PC, one folder per server, including servers it has left.' + (info.isRealOwner ? ' Purging deletes a server\'s folder.' : ' Only owners can purge.')),
      rows.length ? h('div.table-wrap.stack', h('table',
        h('thead', h('tr', h('th', 'Server'), h('th', 'Forge Utility is'), h('th', 'Size'), h('th', ''))),
        h('tbody', rows.map(d => h('tr',
          h('td', h('div', d.name || h('span.muted', 'Unknown name')), h('div.small.muted.mono', d.id)),
          h('td', d.inServer ? h('span.badge.ok', 'In this server') : h('span.badge', 'Not in it')),
          h('td.muted', d.sizeKb >= 1024 ? `${(d.sizeKb / 1024).toFixed(1)} MB` : `${d.sizeKb} KB`),
          h('td', info.isRealOwner ? purgeBtn(d) : null)))))) : h('p.muted', 'No saved data.'));
  };
  load();
  return card;
}

// ---------- Forge AI: AI models, AI on/off per server ----------
export function ai(body) {
  return renderBotTab(body, 'ai', {
    stats: (i) => [['Answers today', i.today.messages], ['Changes today', i.today.actions], ['AI models', i.models.length]],
    serverCols: [
      { label: 'Today', cell: g => `${g.today.messages} answers · ${g.today.actions} changes` },
      { label: 'AI on', cell: g => switchInput(g.enabled, async (on) => {
        try { await aiBot('owner.server.toggle', { guildId: null, id: g.id, enabled: on }); g.enabled = on; toast(`Forge AI ${on ? 'on' : 'off'} in ${g.name}`); } catch (err) { toast(err.message, 'error'); }
      }) }
    ],
    leave: (g) => aiBot('owner.leave', { guildId: null, id: g.id }),
    extras: (info, reload) => [modelCard(info, reload)]
  });
}

function modelCard(info, reload) {
  const opts = [{ value: '', label: 'Automatic (first tested model)' }];
  const tested = info.models.filter(m => m.tested);
  if (tested.length) opts.push({ group: '★ Tested with Forge AI', options: tested.map(m => ({ value: m.key, label: m.label })) });
  for (const comp of [...new Set(info.models.map(m => m.companyLabel))]) {
    const list = info.models.filter(m => m.companyLabel === comp && !m.tested);
    if (list.length) opts.push({ group: comp, options: list.map(m => ({ value: m.key, label: m.label })) });
  }
  const sel = selectInput(opts, info.ownerDefaultModel || '');
  const save = h('button.btn.primary', { type: 'button' }, 'Save default');
  save.addEventListener('click', () => busy(save, async () => {
    try { await aiBot('owner.defaultModel.set', { guildId: null, model: sel.value }); toast('Default model saved'); await reload(); }
    catch (err) { toast(err.message, 'error'); }
  }));
  const refresh = h('button.btn', { type: 'button' }, 'Refresh model lists');
  refresh.addEventListener('click', () => busy(refresh, async () => {
    try { const r = await aiBot('owner.models.refresh', { guildId: null }); toast(`${r.models.length} models available`); await reload(); }
    catch (err) { toast(err.message, 'error'); }
  }));
  const current = info.models.find(m => m.key === info.defaultModel);
  const on = info.providers.filter(p => p.connected);
  const off = info.providers.filter(p => !p.connected);
  return h('div.card',
    h('h2', 'AI models'),
    h('p.muted.small', `Used by every server that hasn't picked its own model. Right now: ${current ? `${current.label} (${current.companyLabel})` : 'none, no provider connected'}.`),
    h('div.row', h('div', { style: { flex: '1 1 300px' } }, sel), save, refresh),
    h('div.chips', { style: { marginTop: '12px' } }, on.map(p => h('span.chip', h('span.dot', { style: { background: p.error ? 'var(--warn)' : 'var(--ok)' } }), `${p.label} · ${p.models}`))),
    on.filter(p => p.error || p.note).map(p => h('p.small.muted', `${p.label}: ${p.note || p.error}`)),
    h('p.small.muted', `Web search: ${info.webSearch ? 'on (Tavily)' : 'off. Add TAVILY_API_KEY to the Forge AI .env'}`),
    off.length ? h('details.small', h('summary', `Providers without a key (${off.length})`),
      h('ul.tool-list', off.map(p => h('li', h('strong', p.label), ' ', h('code', `${p.keyName}=`), p.site ? h('span.muted', ` · ${p.site}`) : null)))) : null);
}

// ---------- Forge Games: the economy in numbers ----------
export function games(body) {
  return renderBotTab(body, 'games', {
    stats: (i) => [['Wallets', i.totals.wallets.toLocaleString()], ['Coins', i.totals.coins.toLocaleString()], ['Live giveaways', i.totals.giveaways]],
    serverCols: [
      { label: 'Games', cell: g => h(`span.badge${g.enabled ? '.ok' : ''}`, g.enabled ? 'On' : 'Off') },
      { label: 'Wallets', cell: g => (g.wallets || 0).toLocaleString() },
      { label: 'Coins', cell: g => (g.coins || 0).toLocaleString() }
    ],
    leave: (g) => gamesBot('owner.leave', { guildId: null, id: g.id })
  });
}
