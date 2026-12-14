// Public application form: anyone in the server can fill it out after logging in with Discord.
import { bot, logout } from '../api.js';
import { markEmoji } from '../emoji.js';
import { h, add, clear, loading, errorBox, guildIcon, icon, toast } from '../ui.js';

const MAX_IMAGES = 10;

// Words that are never a real name (placeholders, tests, jokes). Lower case, no dots.
const NOT_NAMES = new Set(['test', 'testing', 'asdf', 'qwerty', 'idk', 'none', 'null', 'undefined', 'anonymous', 'anon', 'unknown',
  'lol', 'lmao', 'fullname', 'firstname', 'lastname', 'nobody', 'someone', 'username', 'admin', 'discord', 'nope', 'blah', 'xxx', 'signature']);
const PLACEHOLDER_NAMES = new Set(['john doe', 'jane doe', 'john smith doe', 'first last', 'first name last name', 'firstname lastname', 'your name', 'full name', 'legal name', 'full legal name', 'test test', 'test user']);

/**
 * (Same rules as FORGE/src/utils/forms.js checkLegalName.) Is this typed text plausibly a full legal name? It can't be checked against an ID, so this only
 * catches what clearly isn't one: one word, numbers or symbols, placeholders, keyboard mashing.
 * Returns { ok, name, reason }.
 */
function checkLegalName(raw) {
  const name = String(raw || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const no = (reason) => ({ ok: false, name, reason });
  if (!name) return no('Type your full legal name.');
  if (name.length < 4) return no('That is too short for a full legal name.');
  if (name.length > 100) return no('That is too long. Type just your full legal name.');
  if (/[0-9]/.test(name)) return no('A legal name has no numbers.');
  if (/[@#:/\\_=+*&%$!?<>()[\]{}|~^"]/.test(name)) return no('A legal name has no symbols like @ # _ or links. Type your real name, not a username.');
  if (!/^[\p{L}\p{M}][\p{L}\p{M}'’.\- ]*$/u.test(name)) return no('Use letters only (accents, hyphens, apostrophes and periods are fine).');
  const words = name.split(' ').filter(Boolean);
  const real = words.filter(w => w.replace(/[^\p{L}]/gu, '').length >= 2);
  if (real.length < 2) return no('Type your first and last name (your full legal name), not just one name.');
  const lower = name.toLowerCase().replace(/[.’']/g, '');
  if (PLACEHOLDER_NAMES.has(lower)) return no('That looks like an example name. Type your own full legal name.');
  if (words.some(w => NOT_NAMES.has(w.toLowerCase().replace(/[.’']/g, '')))) return no('That does not look like a real name. Type your own full legal name.');
  if (/(\p{L})\1\1/iu.test(name)) return no('That looks like random letters. Type your full legal name.');
  // Latin letters only: a long word with no vowel at all is keyboard mashing ("Xzqt", "Brrrt").
  if (real.some(w => /^[a-z'’.-]+$/i.test(w) && w.replace(/[^a-z]/gi, '').length >= 4 && !/[aeiouyw]/i.test(w))) return no('That looks like random letters. Type your full legal name.');
  if (new Set(real.map(w => w.toLowerCase())).size < 2) return no('Type your first and last name (they can not be the same word twice).');
  return { ok: true, name, reason: null };
}

const MAX_SIDE = 1600;              // images are scaled down to this size before upload
const KEEP_AS_IS_BYTES = 1.5 * 1024 * 1024;

export async function render(root, { guildId, appId, user, legalLinks }) {
  const back = `/#/apply/${guildId}/${encodeURIComponent(appId)}`;
  const page = h('main.center-page.apply-wrap');
  clear(root, page);

  if (!user) {
    add(page, h('div.card.apply-login',
      h('img.apply-logo', { src: '/assets/forge-logo-128.webp', alt: '', width: 72, height: 72 }),
      h('h1', 'Fill out an application'),
      h('p.muted', 'Log in with Discord so staff know who is applying. Forge only reads your Discord name and picture.'),
      h('a.btn.primary.big', { href: `/auth/login?next=${encodeURIComponent(back)}` }, 'Log in with Discord')),
      legalLinks());
    return;
  }

  add(page, loading('Loading the application…'));
  let data;
  try {
    data = await bot('apply.get', { guildId, appId });
  } catch (err) {
    clear(page, errorBox(err), h('p', h('a', { href: '/#/servers' }, 'Go to the dashboard')));
    return;
  }
  const { app, guild } = data;
  document.title = `${app.name} · ${guild.name}`;

  const answers = {};   // questionId -> { value, detail }
  const images = {};    // questionId -> [{ name, data(base64), url }]
  const errors = {};    // questionId -> element

  const totalImages = () => Object.values(images).reduce((n, list) => n + list.length, 0);

  function questionBlock(q, i) {
    answers[q.id] = { value: q.type === 'choice' && q.multi ? [] : '' };
    const err = h('div.q-error', { role: 'alert' });
    errors[q.id] = err;
    const label = h('div.q-label', h('span.q-num', `${i + 1}`), h('span', q.question), q.required ? h('span.mp-req', ' *') : h('span.muted.small', ' (optional)'));
    let body;

    if (q.type === 'nda') {
      answers[q.id] = { agree: false, name: '' };
      const box = h('input', { type: 'checkbox', onchange: (e) => { answers[q.id].agree = e.target.checked; clear(err); } });
      const name = h('input', { type: 'text', maxlength: 100, autocomplete: 'name', placeholder: 'Type your full legal name', 'aria-label': 'Full legal name (your signature)' });
      name.addEventListener('input', () => { answers[q.id].name = name.value; clear(err); });
      body = h('div',
        h('div.nda-text', { tabindex: 0, 'aria-label': `${q.question} (full text)` }, q.ndaText || ''),
        h('label.opt-row.nda-agree', box, h('span', q.consentText || 'I have read and agree to this agreement.')),
        h('label.field', { style: { marginTop: '10px' } }, h('span.lbl', 'Full legal name (your signature)'), name),
        h('p.small.muted', { style: { margin: '6px 0 0' } }, 'Forge saves this exact text, your typed name, your Discord account, the time, your IP address and browser with your signature, and DMs you a signed copy.',
          q.required ? null : ' This one is optional: leave it blank to skip.'));
      return h('section.card.q-block', { id: `q-${q.id}` }, label, body, err);
    }

    if (q.type === 'yesno') {
      const detailWrap = h('div', { hidden: true });
      const detail = markEmoji(h('textarea', { rows: 3, maxlength: 4000, placeholder: 'Tell us more…', 'aria-label': q.explainPrompt || 'Tell us more' }));
      detail.addEventListener('input', () => { answers[q.id].detail = detail.value; });
      add(detailWrap, h('label.field', { style: { marginTop: '10px' } }, h('span.lbl', q.explainPrompt || 'Please tell us more.'), detail));
      const pick = (v) => {
        answers[q.id].value = v;
        const asks = q.explain === 'always' || (q.explain === 'yes' && v === 'Yes') || (q.explain === 'no' && v === 'No');
        detailWrap.hidden = !asks;
        clear(err);
      };
      body = h('div',
        h('div.opt-pills', { role: 'radiogroup', 'aria-label': q.question },
          ['Yes', 'No'].map(v => h('label.pill', h('input', { type: 'radio', name: `q_${q.id}`, value: v, onchange: () => pick(v) }), h('span', v)))),
        detailWrap);
    } else if (q.type === 'choice') {
      body = h('div.opt-list-form', { role: q.multi ? 'group' : 'radiogroup', 'aria-label': q.question },
        q.multi ? h('div.small.muted', 'Pick as many as you like.') : null,
        (q.options || []).map(o => h('label.opt-row',
          h('input', {
            type: q.multi ? 'checkbox' : 'radio', name: `q_${q.id}`, value: o,
            onchange: (e) => {
              if (q.multi) {
                const set = new Set(answers[q.id].value);
                if (e.target.checked) set.add(o); else set.delete(o);
                answers[q.id].value = [...set];
              } else {
                answers[q.id].value = o;
              }
              clear(err);
            }
          }),
          h('span', o))));
    } else if (q.type === 'image') {
      body = h('div', h('div.small.muted', `Add up to ${q.maxFiles || 3} image${(q.maxFiles || 3) === 1 ? '' : 's'}. PNG, JPG, GIF or WebP.`), imagePicker(q, err));
    } else {
      const input = markEmoji(q.type === 'paragraph'
        ? h('textarea', { rows: 6, maxlength: 4000, 'aria-label': q.question })
        : h('input', { type: 'text', maxlength: 4000, 'aria-label': q.question }));
      input.addEventListener('input', () => { answers[q.id].value = input.value; clear(err); });
      body = input;
    }
    return h('section.card.q-block', { id: `q-${q.id}` }, label, body, err);
  }

  function imagePicker(q, err) {
    images[q.id] = [];
    const thumbs = h('div.thumbs');
    const fileInput = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', multiple: true, hidden: true });
    const addBtn = h('button.btn.sm', { type: 'button', onclick: () => fileInput.click() }, icon('plus'), 'Add image');
    const draw = () => clear(thumbs, images[q.id].map((img, i) => h('div.thumb',
      h('img', { src: img.url, alt: `Image ${i + 1}` }),
      h('button', { type: 'button', 'aria-label': `Remove image ${i + 1}`, onclick: () => { URL.revokeObjectURL(img.url); images[q.id].splice(i, 1); draw(); } }, '×'))));
    fileInput.addEventListener('change', async () => {
      for (const file of [...fileInput.files]) {
        if (images[q.id].length >= (q.maxFiles || 3)) { toast(`This question takes up to ${q.maxFiles || 3} image${(q.maxFiles || 3) === 1 ? '' : 's'}`, 'error'); break; }
        if (totalImages() >= MAX_IMAGES) { toast(`You can add up to ${MAX_IMAGES} images in total`, 'error'); break; }
        try {
          images[q.id].push(await prepareImage(file));
          clear(err);
        } catch (e) {
          toast(e.message, 'error');
        }
      }
      fileInput.value = '';
      draw();
    });
    return h('div.img-row', addBtn, fileInput, thumbs);
  }

  const form = h('form', { novalidate: true });
  const submit = h('button.btn.primary.big', { type: 'submit' }, 'Submit application');
  add(form, app.questions.map(questionBlock), h('div.apply-submit', submit, h('span.small.muted', 'Staff will see your Discord name with your answers.')));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    // Check required answers
    let first = null;
    for (const q of app.questions) {
      const a = answers[q.id];
      if (q.type === 'nda') {
        const started = a.agree || String(a.name || '').trim();
        const nameCheck = checkLegalName(a.name);
        const ok = a.agree && nameCheck.ok;
        if ((q.required || started) && !ok) {
          clear(errors[q.id], !a.agree ? 'Tick the box to agree and sign.' : nameCheck.reason);
          first = first || document.getElementById(`q-${q.id}`);
        }
        continue;
      }
      const empty = Array.isArray(a.value) ? a.value.length === 0 : !String(a.value || '').trim();
      const missing = q.type === 'image' ? (images[q.id] || []).length === 0 : empty;
      if (q.required && missing) {
        clear(errors[q.id], q.type === 'image' ? 'Please add an image.' : q.type === 'yesno' || q.type === 'choice' ? 'Please pick an answer.' : 'Please answer this question.');
        first = first || document.getElementById(`q-${q.id}`);
      }
    }
    if (first) { first.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }

    submit.disabled = true;
    submit.textContent = 'Sending…';
    try {
      const imgs = [];
      for (const [qid, list] of Object.entries(images)) for (const img of list) imgs.push({ q: qid, name: img.name, data: img.data });
      await bot('apply.submit', { guildId, appId, answers, images: imgs });
      clear(page, h('div.card.apply-done',
        h('h1', 'Application sent'),
        h('p', `Your application for ${app.name} is with the ${guild.name} staff. You'll get a DM from Forge when they decide.`),
        h('p.muted.small', 'You can close this page.')));
      window.scrollTo(0, 0);
    } catch (err) {
      toast(err.message, 'error');
      submit.disabled = false;
      submit.textContent = 'Submit application';
    }
  });

  clear(page,
    h('div.apply-head',
      guildIcon(guild, 56),
      h('div', h('div.muted.small', guild.name), h('h1', app.name))),
    app.description ? h('p.lead', app.description) : null,
    h('div.notice.small', `Logged in as ${user.name}. `,
      h('button.linkish', { type: 'button', onclick: async () => { try { await logout(); } catch {} location.reload(); } }, 'Not you? Log out'),
      ' · ', h('a', { href: '#/' }, 'Home')),
    form,
    legalLinks());
}

/** Read an image, shrinking big photos so uploads stay fast. Returns { name, data (base64), url }. */
async function prepareImage(file) {
  if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type)) throw new Error(`${file.name}: only PNG, JPG, GIF or WebP images`);
  if (file.size > 20 * 1024 * 1024) throw new Error(`${file.name} is too big (max 20 MB)`);
  let blob = file;
  if (file.size > KEEP_AS_IS_BYTES && file.type !== 'image/gif') {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.85));
  }
  if (blob.size > 8 * 1024 * 1024) throw new Error(`${file.name} is still over 8 MB — try a smaller image`);
  const data = await new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = () => rej(new Error(`Could not read ${file.name}`));
    r.readAsDataURL(blob);
  });
  return { name: file.name, data, url: URL.createObjectURL(blob) };
}
