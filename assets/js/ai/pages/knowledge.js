import { aiBot } from '../../api.js';
import { h, add, clear, textInput, textArea, switchInput, selectInput, toast, busy, confirmDialog, icon, emptyState, when } from '../../ui.js';
import { loadConfig, makeForm, pageHead, card } from '../form.js';

const KINDS = [{ value: 'note', label: 'Note' }, { value: 'faq', label: 'FAQ' }, { value: 'doc', label: 'Document' }];

export async function render(root) {
  const [config, kb] = await Promise.all([loadConfig(), aiBot('knowledge.list')]);
  const f = makeForm(config);
  let entries = kb.entries;

  add(root, pageHead('Server knowledge', 'What your AI should know about this server. It trusts this over its general knowledge.'));

  // ----- about the server (settings) -----
  let links = config.links.map(l => ({ ...l }));
  const linkRows = h('div.stack');
  const drawLinks = () => clear(linkRows,
    links.map((l, i) => h('div.row.link-row',
      textInput(l.label, { placeholder: 'Label (e.g. Website)', emoji: false, maxlength: 80, oninput: e => { links[i].label = e.target.value; f.set('links', links.map(x => ({ ...x }))); } }),
      textInput(l.url, { placeholder: 'https://…', emoji: false, maxlength: 500, oninput: e => { links[i].url = e.target.value.trim(); f.set('links', links.map(x => ({ ...x }))); } }),
      h('button.btn.ghost.icon-btn', { type: 'button', 'aria-label': 'Remove link', onclick: () => { links.splice(i, 1); f.set('links', links.map(x => ({ ...x }))); drawLinks(); } }, icon('trash')))),
    links.length < 25 ? h('div', h('button.btn.sm', { type: 'button', onclick: () => { links.push({ label: '', url: '' }); drawLinks(); } }, icon('plus'), 'Add link')) : null);
  drawLinks();

  add(root, card('About this server', 'Sent with every question, so keep it to what matters.',
    f.block('serverDescription', 'What this server is', 'What it\'s about, who it\'s for, what members do here, anything special.',
      textArea(config.serverDescription, { rows: 5, maxlength: 4000, oninput: e => f.set('serverDescription', e.target.value) })),
    f.block('rules', 'Rules', 'Paste your rules. The AI explains them and can point members to them.',
      textArea(config.rules, { rows: 6, maxlength: 8000, oninput: e => f.set('rules', e.target.value) })),
    f.block('staffInfo', 'Staff and who to contact', 'e.g. "For bans, open a ticket in #support. Mods: @Mod role. The owner is Origin."',
      textArea(config.staffInfo, { rows: 3, maxlength: 3000, oninput: e => f.set('staffInfo', e.target.value) })),
    f.block('links', 'Useful links', 'Website, store, wiki, socials…', linkRows)));
  add(root, f.savebar);

  // ----- knowledge base -----
  const listEl = h('div');
  const search = h('input', { type: 'search', placeholder: 'Search knowledge…', 'aria-label': 'Search knowledge' });
  let filter = 'all';
  const tabs = h('div.tabs', { role: 'tablist' });
  const drawTabs = () => { heading.textContent = `Knowledge base (${entries.length} of ${kb.max})`; drawTabButtons(); };
  const drawTabButtons = () => clear(tabs, [['all', 'All'], ['note', 'Notes'], ['faq', 'FAQs'], ['doc', 'Documents'], ['discord', 'Taught in Discord']].map(([k, label]) =>
    h('button', { type: 'button', role: 'tab', 'aria-selected': String(filter === k), onclick: () => { filter = k; drawTabs(); drawList(); } }, label, ` (${count(k)})`)));
  const heading = h('h2');
  const count = (k) => entries.filter(e => k === 'all' || (k === 'discord' ? e.source === 'discord' : e.kind === k)).length;

  const drawList = () => {
    const q = search.value.trim().toLowerCase();
    const shown = entries.filter(e => (filter === 'all' || (filter === 'discord' ? e.source === 'discord' : e.kind === filter))
      && (!q || `${e.title} ${e.content} ${e.tags.join(' ')}`.toLowerCase().includes(q)))
      .sort((a, b) => (b.pinned - a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
    if (!entries.length) return clear(listEl, emptyState('Nothing here yet', 'Add notes and FAQs your AI should know: prices, how-tos, event times, game info, anything members ask about.', h('button.btn', { type: 'button', onclick: () => openEditor(null) }, icon('plus'), 'Add entry')));
    if (!shown.length) return clear(listEl, h('p.muted', 'No entries match.'));
    clear(listEl, shown.map(e => h('div.item',
      h('div.item-head',
        h('div', { style: { minWidth: '0' } },
          h('div.item-title', e.kind === 'faq' ? `Q: ${e.title}` : e.title),
          h('div.small.muted', [KINDS.find(k => k.value === e.kind)?.label, e.pinned ? 'always sent' : null, e.enabled === false ? 'switched off' : null].filter(Boolean).join(', ')),
          h('div.small.muted', e.source === 'discord' ? `Taught in Discord${e.addedBy ? ` by ${e.addedBy}` : ''}, updated ` : 'Updated ', when(e.updatedAt))),
        h('div.row',
          switchInput(e.enabled !== false, async (on) => { try { const r = await aiBot('knowledge.save', { entry: { id: e.id, enabled: on } }); Object.assign(e, r.entry); toast(on ? 'Switched on' : 'Switched off'); drawList(); } catch (err) { toast(err.message, 'error'); } }),
          h('button.btn.sm', { type: 'button', onclick: () => openEditor(e) }, 'Edit'))),
      h('p.kb-preview.small', e.content.length > 240 ? `${e.content.slice(0, 240)}…` : e.content),
      e.tags.length ? h('div.chips', e.tags.map(t => h('span.chip', t))) : null)));
  };
  search.addEventListener('input', drawList);

  const editorHost = h('div');
  function openEditor(entry) {
    const draft = entry ? { ...entry, tags: [...entry.tags] } : { kind: 'note', title: '', content: '', tags: [], pinned: false, enabled: true };
    const titleLbl = h('span.lbl');
    const contentLbl = h('span.lbl');
    const setLabels = () => { titleLbl.textContent = draft.kind === 'faq' ? 'Question' : 'Title'; contentLbl.textContent = draft.kind === 'faq' ? 'Answer' : 'Content'; };
    setLabels();
    const title = textInput(draft.title, { maxlength: 150, oninput: e => { draft.title = e.target.value; } });
    const content = textArea(draft.content, { rows: draft.kind === 'doc' ? 14 : 7, maxlength: 12000, oninput: e => { draft.content = e.target.value; left.textContent = `${12000 - draft.content.length} characters left`; } });
    const left = h('span.hint', `${12000 - draft.content.length} characters left`);
    const save = h('button.btn.primary', { type: 'button' }, 'Save');
    const del = entry ? h('button.btn.danger', { type: 'button' }, 'Delete') : null;
    const close = () => clear(editorHost);
    save.addEventListener('click', () => busy(save, async () => {
      const r = await aiBot('knowledge.save', { entry: { ...draft, tags: draft.tags } });
      const i = entries.findIndex(x => x.id === r.entry.id);
      if (i >= 0) entries[i] = r.entry; else entries.push(r.entry);
      toast('Saved');
      close(); drawTabs(); drawList();
    }));
    del?.addEventListener('click', async () => {
      if (!await confirmDialog('Delete this entry?', `"${entry.title}" will be removed from the knowledge base.`, 'Delete')) return;
      await busy(del, async () => {
        await aiBot('knowledge.delete', { id: entry.id });
        entries = entries.filter(x => x.id !== entry.id);
        toast('Deleted');
        close(); drawTabs(); drawList();
      });
    });
    clear(editorHost, h('div.item.edit-card', { style: { marginBottom: 'var(--s4)' } },
      h('div.card-head', h('h3', entry ? 'Edit entry' : 'New entry'), h('button.btn.ghost.sm', { type: 'button', onclick: close }, 'Close')),
      h('div.form-grid',
        h('label.field', h('span.lbl', 'Type'), selectInput(KINDS, draft.kind, { onchange: e => { draft.kind = e.target.value; setLabels(); } })),
        h('label.field', h('span.lbl', 'Tags'), textInput(draft.tags.join(', '), { placeholder: 'comma separated, helps it find this', emoji: false, oninput: e => { draft.tags = e.target.value.split(',').map(t => t.trim()).filter(Boolean); } })),
        h('label.field.full', titleLbl, title),
        h('label.field.full', contentLbl, content, left),
        h('div.row.full',
          switchInput(draft.pinned, v => { draft.pinned = v; }, 'Always send'),
          switchInput(draft.enabled !== false, v => { draft.enabled = v; }, 'On'),
          h('span.small.muted', 'Always send is for very important info.'))),
      h('div.row.end.mt', del, save)));
    editorHost.scrollIntoView({ behavior: 'smooth', block: 'start' });
    title.focus();
  }

  // Bulk FAQ import
  const importHost = h('div');
  const openImport = () => {
    const box = textArea('', { rows: 10, placeholder: 'Q: How do I get the VIP role?\nA: Boost the server or win a monthly event.\n\nQ: When are events?\nA: Every Saturday at 8 PM UTC in #events.', emoji: false });
    const go = h('button.btn.primary', { type: 'button' }, 'Import');
    go.addEventListener('click', () => busy(go, async () => {
      const blocks = box.value.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
      const list = blocks.map(b => {
        const m = b.match(/^Q[:.)]\s*([\s\S]+?)\n+A[:.)]\s*([\s\S]+)$/i);
        return m ? { kind: 'faq', title: m[1].trim(), content: m[2].trim() } : null;
      }).filter(Boolean);
      if (!list.length) throw new Error('Nothing found. Write each FAQ as "Q: …" on one line and "A: …" below, with a blank line between FAQs.');
      const r = await aiBot('knowledge.import', { entries: list });
      entries = (await aiBot('knowledge.list')).entries;
      toast(`Imported ${r.added} FAQ${r.added === 1 ? '' : 's'}${r.errors.length ? ` (${r.errors.length} skipped)` : ''}`);
      clear(importHost); drawTabs(); drawList();
    }));
    clear(importHost, h('div.item.edit-card', { style: { marginBottom: 'var(--s4)' } },
      h('div.card-head', h('h3', 'Paste FAQs'), h('button.btn.ghost.sm', { type: 'button', onclick: () => clear(importHost) }, 'Close')),
      h('p.muted.small', 'One FAQ per block: "Q:" line, "A:" below it, a blank line between FAQs.'),
      box, h('div.row.end.mt', go)));
  };

  drawTabs();
  drawList();
  add(root, h('div.card',
    h('div.card-head', heading,
      h('div.row', h('button.btn', { type: 'button', onclick: openImport }, 'Paste FAQs'), h('button.btn.primary', { type: 'button', onclick: () => openEditor(null) }, icon('plus'), 'Add entry'))),
    h('p.muted.small', 'Small knowledge bases are sent whole with every question; big ones are searched for the best matches. Staff can also teach it in Discord with /ai teach or by asking it to remember something.'),
    importHost, editorHost, search, tabs, listEl));
}
