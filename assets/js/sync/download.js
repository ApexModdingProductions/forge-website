// Downloading the Forge Sync app: the popup about the Windows warning.
import { h, icon } from '../ui.js';

/** Before the Forge Sync installer downloads: tell people about the Windows SmartScreen screen (the installer is not code-signed yet). */
export function downloadSync(e) {
  if (e) e.preventDefault();
  const start = () => {
    const a = h('a', { href: '/downloads/ForgeSyncSetup.exe', download: 'Forge Sync Setup.exe' }); document.body.append(a); a.click(); a.remove();
  };
  const step = (n, title, text) => h('div.sp-step', h('b.sp-num', String(n)), h('div', h('h3', title), h('p', text)));
  const dlg = h('dialog',
    h('h2', 'Windows will warn you'),
    h('p.muted', 'When you open the installer, Windows shows a blue "Windows protected your PC" screen. That is only because we have not paid for a code-signing certificate yet. The app is safe, and it comes straight from this website.'),
    step(1, 'Click "More info"', 'The small underlined link under the message.'),
    step(2, 'Click "Run anyway"', 'The button appears after step 1. You only do this once: updates inside the app never show it.'),
    h('p.muted', 'Rather skip the warning completely? Use the one-line PowerShell install shown on the Forge Sync page.'),
    h('div.row.end',
      h('button.btn', { type: 'button', onclick: () => dlg.close() }, 'Cancel'),
      h('button.btn.primary', { type: 'button', onclick: () => { dlg.close(); start(); } }, icon('download'), 'Download')));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg); dlg.showModal();
}
