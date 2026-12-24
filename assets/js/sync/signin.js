// Getting in: sign in with Discord, a passcode for temporary guests, and making your own folder.
import { addGoogle, discordMark } from '../account.js';
import { filesApi } from '../api.js';
import { clear, h, icon, toast } from '../ui.js';
import { fmtSize } from './shared.js';

// ---------- sign in: Discord first, passcode for temporary guests ----------
/** sync = on a page of the Forge Sync app; else it's Forge Files, which introduces itself. */
export function signIn(body, status, done, sync = false) {
  const here = `/auth/login?next=${encodeURIComponent(location.hash && location.hash.length > 2 ? '/' + location.hash : '/#/files')}`;
  const blocks = [];
  const buttons = () => addGoogle(h('div.login-buttons', h('a.btn.big.discord-login', { href: here }, discordMark(), 'Sign in with Discord')), decodeURIComponent(here.split('next=')[1] || '%2F%23%2Ffiles'));
  let intro = null;
  if (status.needsGoogle && !status.blocked) {
    const what = status.needsDiscord ? 'Discord' : 'Google';
    blocks.push(h('div.card.passcode', h('h2', `Link ${what} to use ${sync ? 'Forge Sync' : 'Forge Files'}`),
      h('p', `Your own storage, teams and the Forge Sync app need both Discord and Google linked to your Forge account. You have ${status.needsDiscord ? 'Google' : 'Discord'}; link ${what} and you're set. It takes a few seconds.`),
      h('p.muted', 'You can still open and download anything someone shares with you by link or passcode.'),
      h('a.btn.primary', { href: '#/account' }, `Link ${what} on your Account page`)));
  } else if (status.blocked) {
    blocks.push(h('div.card.passcode', h('h2', 'Your account is suspended'), h('p', 'You can not use Forge Sync or the Forge server while it is suspended.'), h('a.btn', { href: '#/account' }, 'See why on your Account page')));
  } else if (status.canCreate) {
    blocks.push(createCard(status, done));
  } else if (status.user) {
    blocks.push(h('div.card.passcode', h('h2', 'You are not on the list'),
      h('p', `You are signed in as ${status.user.name}, but the owner has not given this account file access.`),
      h('p.muted', `Send the owner your Forge ID (${status.user.id}) and ask to be added.${status.passcode ? ' Or use a temporary passcode below.' : ''}`)));
  } else if (!sync) {
    intro = filesIntro(status, buttons());
  } else {
    blocks.push(h('div.card.passcode', h('h2', 'Sign in'),
      h('p.muted', 'Forge Sync needs both Discord and Google on your Forge account. Sign in with either one.'),
      buttons()));
  }
  if (status.passcode) blocks.push(passcodeCard(status, done));
  clear(body, intro, blocks.length ? h('div.passcode-wrap.stack', blocks) : null);
}

/** Signed out on Forge Files: what it is, and the sign-in buttons. */
function filesIntro(status, buttons) {
  const feat = (ic, title, text) => h('div.fi-feat', h('span.fi-ic', icon(ic)), h('b', title), h('p', text));
  return h('section.files-intro',
    h('div.fi-eyebrow', 'FORGE FILES'),
    h('h1', 'Your files, online. Nothing to install.'),
    h('p.fi-lead', 'Upload, open and share files right in your browser, on your PC or your phone. Made for developers, creators and anyone who just needs a place for their files.'),
    buttons,
    h('p.small.muted', `${status.publicQuotaMB ? `${fmtSize(status.publicQuotaMB * 1048576)} free. ` : ''}Your Forge account needs both Discord and Google: sign in with one, then link the other.`),
    h('div.fi-feats',
      feat('upload', 'Drop files in', 'Drag files or whole folders onto the page, or pick them on your phone.'),
      feat('link', 'Share with a link', 'Send a folder or a single file. Add a passcode, or make it a one-time download.'),
      feat('people', 'Share with people', 'Pick who can look and who can change things, by Discord or Forge ID.'),
      feat('drive', 'Older versions kept', 'Upload a file with the same name and the old one can still be brought back.')),
    h('p.small.muted', 'Working on a project with a team? ', h('a', { href: '#/sync' }, 'Forge Sync'), ' keeps a folder on everyone\'s PC the same, live.'));
}

function passcodeCard(status, done) {
  const input = h('input', { type: 'password', autocomplete: 'off', placeholder: 'Passcode', 'aria-label': 'Passcode', maxlength: 100 });
  const msg = h('div.notice.danger', { hidden: true, role: 'alert' });
  const btn = h('button.btn.primary.big', { type: 'submit' }, icon('key'), 'Unlock');
  return h('form.card.passcode', {
    onsubmit: async (e) => {
      e.preventDefault();
      msg.hidden = true;
      btn.disabled = true;
      try { await filesApi('unlock', { code: input.value }); input.value = ''; done(); return; }
      catch (err) { msg.textContent = err.message; msg.hidden = false; input.select(); }
      btn.disabled = false;
    }
  },
  h('h2', 'Temporary access'),
  status.welcome ? h('p', status.welcome) : h('p.muted', 'Have a passcode from the owner? Enter it here.'),
  msg, input, btn);
}

// ---------- share list ----------
/** "Create my storage": makes the person's private folder and reserves their space. */
export function createCard(status, done) {
  const gbs = status.unlimited ? 'no limit on' : `${Math.round((status.quotaMB || status.publicQuotaMB) / 102.4) / 10} GB of`;
  const btn = h('button.btn.primary.big', { type: 'button', onclick: async () => {
    btn.disabled = true;
    try { await filesApi('create'); toast('Your storage is ready'); done(); } catch (err) { toast(err.message, 'error'); btn.disabled = false; }
  } }, icon('plus'), 'Create my storage');
  return h('div.card.passcode', h('h2', 'Get your own storage'),
    h('p', `Signed in as ${status.user ? status.user.name : 'you'}. Create your private folder with ${gbs} space. Only you can see what you put in it.`),
    status.unlimited ? null : h('p.small.muted', 'Need more later? Ask from inside your folder.'),
    btn);
}
