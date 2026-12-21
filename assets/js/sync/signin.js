// Getting in: sign in with Discord, a passcode for temporary guests, and making your own folder.
import { addGoogle, discordMark } from '../account.js';
import { filesApi } from '../api.js';
import { clear, h, icon, toast } from '../ui.js';

// ---------- sign in: Discord first, passcode for temporary guests ----------
export function signIn(body, status, done) {
  const here = `/auth/login?next=${encodeURIComponent(location.hash && location.hash.length > 2 ? '/' + location.hash : '/#/files')}`;
  const blocks = [];
  if (status.needsGoogle && !status.blocked) {
    const what = status.needsDiscord ? 'Discord' : 'Google';
    blocks.push(h('div.card.passcode', h('h2', `Link ${what} to use Forge Sync`),
      h('p', `Forge Sync (your own storage, teams and the desktop app) needs both Discord and Google linked to your Forge account. You have ${status.needsDiscord ? 'Google' : 'Discord'}; link ${what} and you're set. It takes a few seconds.`),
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
  } else {
    blocks.push(h('div.card.passcode', h('h2', 'Sign in'),
      h('p.muted', 'Forge Sync needs both Discord and Google on your Forge account. Sign in with either one.'),
      addGoogle(h('div.login-buttons', h('a.btn.big.discord-login', { href: here }, discordMark(), 'Sign in with Discord')), decodeURIComponent(here.split('next=')[1] || '%2F%23%2Ffiles'))));
  }
  if (status.passcode) blocks.push(passcodeCard(status, done));
  clear(body, h('div.passcode-wrap.stack', blocks));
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
