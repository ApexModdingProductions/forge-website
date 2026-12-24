// Downloading the Forge Sync app: the popup about the Windows warning.
import { h, icon } from '../ui.js';

/** Before the Forge Sync installer downloads: tell people about the Windows SmartScreen screen (the installer is not code-signed yet). */
export function downloadSync(e) {
  if (e) e.preventDefault();
  const start = () => {
    const a = h('a', { href: '/downloads/ForgeSyncSetup.exe', download: 'Forge Sync Setup.exe' }); document.body.append(a); a.click(); a.remove();
  };
  const step = (n, title, text) => h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start', margin: '10px 0' } },
    h('b', { style: { flex: 'none', width: '26px', height: '26px', borderRadius: '50%', background: '#e5432e', color: '#fff', display: 'grid', placeItems: 'center', fontSize: '13px' } }, String(n)),
    h('div', h('b', title), h('div.muted', { style: { fontSize: '13px' } }, text)));
  const fake = h('div', { style: { background: '#0b5394', color: '#fff', borderRadius: '8px', padding: '14px 16px', margin: '12px 0', fontFamily: 'Segoe UI, sans-serif' } },
    h('div', { style: { fontSize: '18px', marginBottom: '6px' } }, 'Windows protected your PC'),
    h('div', { style: { fontSize: '12px', opacity: '.85' } }, 'Microsoft Defender SmartScreen prevented an unrecognized app from starting…'),
    h('div', { style: { fontSize: '12px', textDecoration: 'underline', marginTop: '6px' } }, 'More info'),
    h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px' } },
      h('span', { style: { border: '2px solid #fff', padding: '4px 14px', fontSize: '12px' } }, 'Run anyway'),
      h('span', { style: { border: '1px solid #ffffff88', padding: '4px 14px', fontSize: '12px', opacity: '.7' } }, 'Don\'t run')));
  const dlg = h('dialog', { style: { maxWidth: '520px' } },
    h('h2', 'Heads up: Windows will show a warning'),
    h('p.muted', 'When you open the installer, Windows shows a blue "Windows protected your PC" screen. That is only because we have not paid for a code-signing certificate yet. The app is safe, and it comes straight from this website.'),
    fake,
    step(1, 'Click "More info"', 'The small underlined link under the message.'),
    step(2, 'Click "Run anyway"', 'The button appears after step 1. You only do this once: updates inside the app never show it.'),
    h('p.muted', { style: { fontSize: '13px' } }, 'Rather skip the warning completely? Use the one-line PowerShell install shown on the Forge Sync page.'),
    h('div.row.end',
      h('button.btn', { type: 'button', onclick: () => dlg.close() }, 'Cancel'),
      h('button.btn.primary', { type: 'button', onclick: () => { dlg.close(); start(); } }, icon('download'), 'Got it, download')));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg); dlg.showModal();
}
