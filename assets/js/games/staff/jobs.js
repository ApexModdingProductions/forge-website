// Jobs (Senior+): add your own jobs, change or hide the built-in ones.
import { h, clear, field, textInput, textArea, toast, confirmDialog } from '../../ui.js';
import { gamesBot } from '../../api.js';
import { money, act } from '../kit.js';

export async function render(out) {
  let list = await gamesBot('jobs.manage', {});
  const body = h('div');
  const editor = h('div');

  const draw = () => clear(body, h('section.card',
    h('div.card-head', h('h2', 'Jobs'), h('button.btn.primary', { type: 'button', onclick: () => edit(null) }, 'New job')),
    h('p.muted.small', 'Players pick a job with /job and earn with /work. Jobs unlock at a level, and every 10 shifts is a promotion (+10% pay, up to +50%). New players start in the lowest job.'),
    h('div.g-jobs', list.map(j => h(`div.g-job${j.hidden ? '.locked' : ''}`,
      h('div', h('strong', `${j.emoji} ${j.name}`), j.custom ? h('span.badge.accent', ' Yours') : null, j.hidden ? h('span.badge', ' Hidden') : null,
        h('div.small.muted', [money(j.min), ' to ', money(j.max), ` a shift · level ${j.level}`])),
      h('div.row',
        h('button.btn.sm', { type: 'button', onclick: () => edit(j) }, 'Edit'),
        h('button.btn.sm.ghost', { type: 'button', onclick: async (e) => { const r = await act('jobs.manage', { hide: j.id, hidden: !j.hidden }, e.currentTarget); if (r) { list = r; draw(); } } }, j.hidden ? 'Show' : 'Hide')))))));

  const edit = (j) => {
    const f = j ? { ...j, lines: (j.lines || []).join('\n') } : { name: '', emoji: '💼', level: 0, min: 200, max: 400, lines: '' };
    const save = h('button.btn.primary', { type: 'button' }, j ? 'Save job' : 'Add job');
    save.addEventListener('click', async () => {
      const r = await act('jobs.manage', { save: { id: j?.id, name: f.name, emoji: f.emoji, level: f.level, min: f.min, max: f.max, lines: f.lines } }, save);
      if (r) { list = r; toast('Saved'); draw(); clear(editor); }
    });
    const del = j ? h('button.btn.danger', { type: 'button' }, j.custom ? 'Delete' : 'Reset to default') : null;
    del?.addEventListener('click', async () => {
      if (j.custom && !await confirmDialog(`Delete ${j.name}?`, 'Anyone with this job goes back to the lowest job next time they work.', 'Delete')) return;
      const r = await act('jobs.manage', { remove: j.id }, del);
      if (r) { list = r; draw(); clear(editor); }
    });
    clear(editor, h('section.card.g-editor',
      h('div.card-head', h('h2', j ? `Edit ${j.name}` : 'New job'), h('button.btn.ghost.sm', { type: 'button', onclick: () => clear(editor) }, 'Close')),
      h('div.form-grid',
        field('Name', textInput(f.name, { maxlength: 40, emoji: false, oninput: e => { f.name = e.target.value; } })),
        field('Emoji', textInput(f.emoji, { maxlength: 60, emoji: 'replace', oninput: e => { f.emoji = e.target.value; } })),
        field('Level needed', h('input', { type: 'number', min: 0, max: 1000, value: f.level, oninput: e => { f.level = Number(e.target.value); } })),
        h('div'),
        field('Lowest pay', h('input', { type: 'number', min: 0, value: f.min, oninput: e => { f.min = Number(e.target.value); } })),
        field('Highest pay', h('input', { type: 'number', min: 0, value: f.max, oninput: e => { f.max = Number(e.target.value); } })),
        field('What happens on a shift', textArea(f.lines, { rows: 4, maxlength: 2000, placeholder: 'One per line, e.g.\nYou fixed three servers before lunch.', oninput: e => { f.lines = e.target.value; } }), 'One line is picked at random each shift. Optional.', 'full')),
      h('div.row', { style: { marginTop: '12px' } }, save, del)));
    editor.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  draw();
  clear(out, h('div.g-pagehead', h('div', h('h1', 'Jobs'), h('p.muted', 'Your own jobs sit next to the built-in ones.'))), editor, body);
}
