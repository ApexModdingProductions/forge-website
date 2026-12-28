import { state, aiBot } from '../../api.js';
import { h, add, clear, textInput, textArea, busy, toast } from '../../ui.js';
import { loadConfig, makeForm, seg, pageHead, card, sizedIcon } from '../form.js';

const GOAL_EXAMPLES = [
  { label: 'Support helper', text: 'Answer members\' questions about our game/product quickly and correctly, using the server knowledge. If something needs a human, point them to the right channel or staff role.' },
  { label: 'Community buddy', text: 'Keep the community lively and welcoming: chat with members, welcome newcomers, hype up events, and help people find the right channels.' },
  { label: 'Server builder', text: 'Help the staff team build and organize the server: create and arrange channels, categories and roles exactly as asked, and keep things tidy.' },
  { label: 'Study help', text: 'Help members learn: explain things step by step, check their work, and suggest resources. Encourage them to think, don\'t just hand out answers.' }
];

const PERSONALITIES = [
  { value: 'friendly', label: 'Friendly', hint: 'Warm, welcoming, upbeat' },
  { value: 'professional', label: 'Professional', hint: 'Polite and businesslike' },
  { value: 'playful', label: 'Playful', hint: 'Fun, cheeky, jokes welcome' },
  { value: 'concise', label: 'Concise', hint: 'Shortest correct answer' },
  { value: 'witty', label: 'Witty', hint: 'Clever and dry' },
  { value: 'custom', label: 'Custom', hint: 'Write your own' }
];

export async function render(root) {
  const config = await loadConfig();
  let applyNick = false;
  const f = makeForm(config, { extra: () => (applyNick && 'botName' in f.pending ? { applyNickname: true } : {}) });
  const m = state.meta;
  const gid = m.guild.id;

  const goal = textArea(config.mainGoal, { rows: 4, maxlength: 2000, oninput: e => f.set('mainGoal', e.target.value) });
  const customBox = textArea(config.personalityCustom, { rows: 4, maxlength: 2000, placeholder: 'e.g. Talks like a laid-back pirate captain. Calls members "crew". Still gives exact, correct answers.', oninput: e => f.set('personalityCustom', e.target.value) });
  const customWrap = h('div.mt', { hidden: config.personality !== 'custom' }, customBox);

  const tryBtn = h('button.btn', { type: 'button', title: 'Try these settings in the test chat', onclick: () => {
    const draft = {};
    for (const k of ['botName', 'mainGoal', 'personality', 'personalityCustom', 'emojiUse', 'replyLength', 'language', 'customInstructions', 'avoidTopics', 'model', 'effort']) draft[k] = f.get(k);
    try { sessionStorage.setItem(`forgeai-draft-${gid}`, JSON.stringify(draft)); } catch {}
    location.hash = `#/ai/g/${gid}/playground`;
  } }, 'Try it out');

  add(root, pageHead('Personality', 'Who your AI is, what it\'s for, and how it talks. Try it out opens the test chat with these settings before you save.', tryBtn));

  const nick = h('label.check-row.small', h('input', { type: 'checkbox', onchange: e => { applyNick = e.target.checked; } }), 'Use as nickname in this server too');
  add(root, card('Identity', null,
    f.row('botName', 'Name', 'What it calls itself.', h('div.stack', textInput(config.botName, { maxlength: 32, emoji: false, oninput: e => f.set('botName', e.target.value) }), nick)),
    f.block('mainGoal', 'Main goal', 'The most important setting. One or two sentences on what this AI is for in your server. Every answer is shaped by it.',
      h('div.stack', goal, h('div.row.wrap.small', h('span.muted', 'Start from:'), GOAL_EXAMPLES.map(ex => h('button.btn.sm.ghost', { type: 'button', onclick: () => { goal.value = ex.text; f.set('mainGoal', ex.text); } }, ex.label)))))));

  add(root, card('How it talks', null,
    f.block('personality', 'Style', null, h('div', seg(PERSONALITIES, config.personality, v => { f.set('personality', v); customWrap.hidden = v !== 'custom'; }, 'Personality'), customWrap)),
    f.row('replyLength', 'Reply length', null, seg([{ value: 'short', label: 'Short' }, { value: 'medium', label: 'Medium' }, { value: 'long', label: 'Detailed' }], config.replyLength, v => f.set('replyLength', v), 'Reply length')),
    f.row('emojiUse', 'Emoji', null, seg([{ value: 'none', label: 'None' }, { value: 'some', label: 'Some' }, { value: 'lots', label: 'Lots' }], config.emojiUse, v => f.set('emojiUse', v), 'Emoji')),
    f.row('language', 'Language', '"auto" = English, unless your server mostly chats in another language. Or name one to always use it, e.g. English, Español, Deutsch. People in chat can\'t change it.', textInput(config.language, { maxlength: 40, emoji: false, oninput: e => f.set('language', e.target.value.trim() || 'auto') }))));

  add(root, card('Instructions', 'Rules for how it answers in this server. Plain sentences work best.',
    f.block('customInstructions', 'Extra instructions', 'e.g. "Always link #support for bug reports." "Our game is called Overdrive; the current season is S4." "Never give out staff members\' time zones."',
      textArea(config.customInstructions, { rows: 7, maxlength: 6000, oninput: e => f.set('customInstructions', e.target.value) })),
    f.block('avoidTopics', 'Topics to stay away from', 'It politely declines these and changes the subject. e.g. "politics, leaks of unreleased content, other servers".',
      textArea(config.avoidTopics, { rows: 3, maxlength: 2000, oninput: e => f.set('avoidTopics', e.target.value) }))));

  add(root, modelCard(f, config, m));

  add(root, f.savebar);
}

// ---------- model picker: every model from every connected provider ----------
function modelCard(f, config, m) {
  let list = m.models;
  const known = (key) => list.find(x => x.key === key);
  const defLabel = () => known(m.defaultModel)?.label || 'none set up';
  const sel = h('select', { 'aria-label': 'AI model' });
  const search = h('input', { type: 'search', placeholder: 'Search models…', 'aria-label': 'Search models' });
  const blurb = h('div.hint.small.muted');
  const result = h('div.model-test');
  const custom = textInput('', { placeholder: 'provider:model-id, e.g. google:gemini-3.5-flash', emoji: false, maxlength: 200 });
  const customWrap = h('div.row', { hidden: true }, h('div', { style: { flex: '1' } }, custom),
    h('button.btn', { type: 'button', onclick: () => { const v = custom.value.trim(); if (!v.includes(':')) return toast('Write it as provider:model-id', 'error'); pick(v); } }, 'Use this ID'));

  const fill = () => {
    const q = search.value.trim().toLowerCase();
    const cur = f.get('model') || '';
    const match = (x) => !q || `${x.label} ${x.key} ${x.companyLabel}`.toLowerCase().includes(q);
    const opt = (x) => h('option', { value: x.key, selected: x.key === cur }, `${x.label}${x.vision ? ' (sees images)' : ''}`);
    clear(sel, h('option', { value: '', selected: !cur }, `Default (${defLabel()})`));
    const tested = list.filter(x => x.tested && match(x));
    if (tested.length) add(sel, h('optgroup', { label: 'Tested with Forge AI' }, tested.map(opt)));
    for (const comp of [...new Set(list.map(x => x.companyLabel))]) {
      const inComp = list.filter(x => x.companyLabel === comp && !x.tested && match(x));
      if (inComp.length) add(sel, h('optgroup', { label: `${comp} (${inComp.length})` }, inComp.map(opt)));
    }
    if (cur && !known(cur)) add(sel, h('option', { value: cur, selected: true }, `${cur} (custom ID)`));
    showBlurb();
  };
  const showBlurb = () => {
    const key = f.get('model') || m.defaultModel;
    const x = known(key);
    blurb.textContent = x ? `${x.companyLabel}. ${x.blurb}` : key ? 'Custom model ID. Use "Test model" to check it works.' : '';
  };
  const pick = (key) => { f.set('model', key); clear(result); fill(); };
  sel.addEventListener('change', () => pick(sel.value));
  search.addEventListener('input', fill);

  const testBtn = h('button.btn', { type: 'button' }, 'Test model');
  testBtn.addEventListener('click', () => busy(testBtn, async () => {
    const key = f.get('model') || m.defaultModel;
    if (!key) throw new Error('Pick a model first');
    clear(result, h('span.muted.small', 'Testing… (slow models can take up to a minute)'));
    const r = await aiBot('models.test', { model: key });
    clear(result, h('ul.checklist',
      h(`li.${r.chat.ok ? 'ok' : 'todo'}`, h('span.tick', sizedIcon(r.chat.ok ? 'check' : 'x')), h('span', r.chat.ok ? `Chats (${(r.chat.ms / 1000).toFixed(1)} s): "${r.chat.text}"` : `Can't chat: ${r.chat.error}`)),
      h(`li.${r.actions.ok ? 'ok' : 'todo'}`, h('span.tick', sizedIcon(r.actions.ok ? 'check' : 'x')), h('span', r.actions.ok ? `Can do server actions (${(r.actions.ms / 1000).toFixed(1)} s)` : `Server actions: ${r.actions.error}`))));
  }));
  const refreshBtn = h('button.btn.ghost', { type: 'button' }, 'Refresh list');
  refreshBtn.addEventListener('click', () => busy(refreshBtn, async () => {
    const r = await aiBot('models.refresh');
    list = m.models = r.models;
    m.providers = r.providers;
    drawProviders();
    fill();
    toast(`${list.length} models available`);
  }));
  const customToggle = h('button.btn.ghost', { type: 'button', title: 'Use a model ID that isn\'t listed', onclick: () => { customWrap.hidden = !customWrap.hidden; if (!customWrap.hidden) custom.focus(); } }, 'Other model ID');

  const providersEl = h('div');
  const drawProviders = () => {
    const ps = m.providers || [];
    const on = ps.filter(p => p.connected);
    const off = ps.filter(p => !p.connected);
    clear(providersEl,
      h('div.chips', on.length ? on.map(p => h('span.chip', h('span.dot', { style: { background: p.error ? 'var(--warn)' : 'var(--ok)' } }), `${p.label}: ${p.models} model${p.models === 1 ? '' : 's'}`)) : h('span.muted.small', 'No provider connected yet')),
      on.filter(p => p.error || p.note).map(p => h('p.small.muted', `${p.label}: ${p.note || `couldn't load its model list (${p.error})`}`)),
      off.length ? h('details.small', h('summary', `Add more providers (${off.length})`),
        h('p.muted', 'Put the key in the Forge AI .env on the hosting PC and restart Forge AI. All of that provider\'s chat models then show up here.'),
        h('ul.tool-list', off.map(p => h('li', h('strong', p.label), ' ', h('code', `${p.keyName}=`), p.site ? h('div.muted', `Get a key at ${p.site}`) : null)))) : null);
  };
  drawProviders();
  fill();

  const hasClaude = list.some(x => x.provider === 'anthropic');
  return card('Brain', 'Any chat model from any connected provider. The ones under "Tested with Forge AI" work with its server actions. Others may chat fine but struggle with actions, so use Test model before switching.',
    f.block('model', 'AI model', null, h('div.stack',
      providersEl,
      h('div.row', h('div', { style: { flex: '1 1 220px' } }, search), h('div', { style: { flex: '2 1 280px' } }, sel)),
      blurb,
      h('div.row', testBtn, refreshBtn, customToggle),
      customWrap,
      result)),
    hasClaude ? f.row('effort', 'Thinking effort (Claude)', 'Higher thinks longer before answering: better for big server builds, slower and pricier.',
      seg([{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }], config.effort, v => f.set('effort', v), 'Effort')) : null);
}
