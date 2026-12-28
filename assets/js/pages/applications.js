import { bot, state } from '../api.js';
import { h, add, clear, field, textInput, textArea, switchInput, channelSelect, multiRole, CHANNEL_KINDS, busy, toast, confirmDialog, messagePreview, emptyState, icon } from '../ui.js';

import { questionsEditor, questionProblems } from '../questions.js';
import { colorPicker } from '../color.js';
import { submissionsView } from '../appreview.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;



export async function render(root) {
  const body = h('div');
  const tabsEl = h('div.tabs', { role: 'tablist' });
  const tabs = [
    { id: 'submissions', label: 'Submissions', draw: () => clear(body, submissionsView()) },
    { id: 'setup', label: 'Setup', draw: () => drawList(body) }
  ];
  const select = async (id) => {
    for (const b of tabsEl.children) b.setAttribute('aria-selected', String(b.dataset.id === id));
    await tabs.find(t => t.id === id).draw();
  };
  for (const t of tabs) add(tabsEl, h('button', { type: 'button', role: 'tab', 'data-id': t.id, onclick: () => select(t.id) }, t.label));
  add(root, h('div.page-head', h('div', h('h1', 'Applications'),
    h('p', 'Review what members sent in, and set up the applications they fill out.'))), tabsEl, body);
  await select('submissions');
}

async function drawList(body) {
  const [apps, settings] = await Promise.all([bot('apps.list'), bot('config.get')]);
  const newBtn = h('button.btn.primary', { type: 'button', onclick: () => openEditor(body, null, settings) }, icon('plus'), 'New application');
  const chName = (id) => state.meta.channels.find(c => c.id === id)?.name;

  clear(body,
    !settings['application-submission-channel'] ? h('div.notice.warn', 'No default submission channel yet. Set one per application below, or pick "Application Submission Channel" in Settings.') : null,
    h('div.row.between', { style: { marginBottom: 'var(--s4)' } }, h('span.muted', count(apps.length, 'application')), newBtn),
    apps.length ? apps.map(a => h('div.item',
      h('div.item-head',
        h('div', h('div.item-title', a.name),
          h('div.small.muted', `${count((a.questions || []).length, 'question')}. Answers go to `,
            a.submissionChannelId ? `#${chName(a.submissionChannelId) || 'deleted channel'}` : 'the default channel',
            '.', (a.acceptRoles || []).length ? ` Gives ${count(a.acceptRoles.length, 'role')}.` : '')),
        h('button.btn.sm', { type: 'button', onclick: () => openEditor(body, a, settings) }, 'Edit')))) :
      h('div.card', emptyState('No applications yet', 'Make one for staff, roles, events or anything else people can apply for.')),
    apps.length ? postCard(apps) : null
  );
}

function postCard(apps) {
  const look = { title: '📋 Applications', description: 'Pick an application from the menu below. Forge will DM you the questions, so make sure your DMs are open.', color: '#E5432E', showList: true, appIds: apps.map(a => a.id) };
  const preview = h('div');
  const draw = () => {
    const chosen = apps.filter(a => look.appIds.includes(a.id));
    clear(preview, messagePreview({
      embeds: [{
        title: look.title, description: look.description, color: look.color,
        fields: look.showList ? [{ name: 'Available Applications', value: chosen.map(a => `• **${a.name}** — ${(a.questions || []).length} question(s)`).join('\n') || '*None*' }] : []
      }],
      select: 'Select an application to apply for...'
    }));
  };
  const ch = channelSelect('', CHANNEL_KINDS.text, { empty: 'Choose a channel' });
  const post = h('button.btn.primary', { type: 'button' }, 'Post panel');
  post.addEventListener('click', () => busy(post, async () => {
    if (!ch.value) throw new Error('Choose a channel');
    if (!look.appIds.length) throw new Error('Tick at least one application');
    await bot('apps.post', { channelId: ch.value, look });
  }, 'Application panel posted'));
  draw();
  return h('div.card',
    h('h2', 'Post a panel'),
    h('p.muted.small', 'A message in Discord with a menu of your applications.'),
    h('div.split',
      h('div.stack',
        field('Title', textInput(look.title, { maxlength: 256, oninput: e => { look.title = e.target.value; draw(); } })),
        field('Message', textArea(look.description, { rows: 4, maxlength: 4000, oninput: e => { look.description = e.target.value; draw(); } })),
        h('div.row', field('Color', (() => { const c = colorPicker(look.color, { label: 'Panel color' }); c.addEventListener('input', () => { look.color = c.value; draw(); }); return c; })()),
          switchInput(true, v => { look.showList = v; draw(); }, 'List the applications')),
        h('div.field', h('span.lbl', 'Applications in the menu'),
          apps.map(a => h('label.row', h('input', { type: 'checkbox', checked: true, onchange: e => {
            look.appIds = e.target.checked ? [...look.appIds, a.id] : look.appIds.filter(x => x !== a.id); draw();
          } }), a.name))),
        field('Channel', ch),
        h('div', post)),
      preview));
}

function openEditor(body, existing, settings) {
  const draft = existing ? clone(existing) : { name: '', description: '', questions: [{ question: 'How old are you?', type: 'short', required: true }, { question: 'Why do you want to join the team?', type: 'paragraph', required: true }], acceptRoles: [], removeOnAccept: [], removeOnDeny: [] };
  draft.questions = draft.questions || [];
  const form = h('div');

  const draw = () => {
    const qs = questionsEditor(draft.questions, { kind: 'application' });

    clear(form,
      h('div.card',
        h('h2', existing ? 'Edit application' : 'New application'),
        h('div.form-grid',
          field('Name', textInput(draft.name, { maxlength: 80, placeholder: 'Staff Application', oninput: e => { draft.name = e.target.value; } })),
          field('Short description', textInput(draft.description, { maxlength: 100, placeholder: 'Shown in the dropdown', oninput: e => { draft.description = e.target.value; } })),
          field('Color', (() => {
            const c = colorPicker(draft.color || '#E5432E', { label: 'Application color' });
            c.addEventListener('input', () => { draft.color = c.value; });
            return c;
          })(), 'Used for the question DMs and the post staff get.'),
          field('Answers go to', channelSelect(draft.submissionChannelId, CHANNEL_KINDS.text, {
            empty: settings['application-submission-channel'] ? 'Default submission channel' : 'Choose a channel',
            onchange: v => { draft.submissionChannelId = v; }
          }), 'Staff get the Accept and Deny buttons here.', 'full'))),
      h('div.card',
        h('div.card-head', h('h2', 'Questions'), h('span.small.muted', 'Asked one at a time in DMs, or all on one page on the website.')),
        qs),
      h('div.card',
        h('h2', 'When staff decide'),
        h('div.stack',
          h('div.field', h('span.lbl', 'Give these roles on accept'), multiRole(draft.acceptRoles, { assignableOnly: true, onchange: v => { draft.acceptRoles = v; } })),
          h('div.field', h('span.lbl', 'Take these roles away on accept'), multiRole(draft.removeOnAccept, { assignableOnly: true, onchange: v => { draft.removeOnAccept = v; } })),
          h('div.field', h('span.lbl', 'Take these roles away on deny'), multiRole(draft.removeOnDeny, { assignableOnly: true, onchange: v => { draft.removeOnDeny = v; } })),
          h('div.form-grid',
            field('Extra DM text on accept', textArea(draft.acceptDm, { rows: 3, maxlength: 3500, oninput: e => { draft.acceptDm = e.target.value; } })),
            field('Extra DM text on deny', textArea(draft.denyDm, { rows: 3, maxlength: 3500, oninput: e => { draft.denyDm = e.target.value; } })))),
        h('p.small.muted.mt', 'Forge can\'t give roles above its own. To fix that, move Forge\'s role higher in the Roles part of Server Settings.'))
    );
  };

  const save = h('button.btn.primary', { type: 'button' }, 'Save');
  save.addEventListener('click', () => busy(save, async () => {
    if (!String(draft.name || '').trim()) throw new Error('Give the application a name');
    if (!draft.questions.length) throw new Error('Add at least one question');
    const problems = questionProblems(draft.questions, 'application');
    if (problems.length) throw new Error(problems[0]);
    await bot('apps.save', { appId: existing?.id || null, app: draft });
    toast('Application saved');
    await drawList(body);
  }));
  const del = existing ? h('button.btn.danger', { type: 'button' }, 'Delete') : null;
  del?.addEventListener('click', async () => {
    if (!await confirmDialog(`Delete ${existing.name}?`, 'Posted panels will no longer offer it. This can\'t be undone.', 'Delete')) return;
    await busy(del, () => bot('apps.delete', { appId: existing.id }), 'Application deleted');
    drawList(body);
  });

  draw();
  clear(body,
    h('div.row', { style: { marginBottom: 'var(--s4)' } }, h('button.btn.ghost', { type: 'button', onclick: () => drawList(body) }, icon('back'), 'All applications')),
    form,
    h('div.savebar', h('span.muted', 'Changes are saved when you click Save.'), h('div.row', del, save))
  );
}
