// Downloading the Forge Sync app: the Windows warning popup and the first-visit welcome page.
import { h, icon } from '../ui.js';
import { visit } from './shared.js';

/** Before the Forge Sync installer downloads: tell people about the Windows SmartScreen screen (the installer is not code-signed yet). */
export function downloadSync(e) {
  if (e) e.preventDefault();
  const start = () => {
    const a = h('a', { href: '/downloads/ForgeSyncSetup.exe', download: 'Forge Sync Setup.exe' }); document.body.append(a); a.click(); a.remove();
    // They downloaded the app: the big welcome page is done for good.
    markLandingSeen(); if (visit.landingDone) { const d = visit.landingDone; visit.landingDone = null; d(); }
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

// ---------- first visit: a big "download the app" welcome, shown until they download (or skip) once ----------
const LANDING_KEY = 'forge.syncLanding.v1';
export const landingSeen = () => { try { return localStorage.getItem(LANDING_KEY) === '1'; } catch { return true; } };
const markLandingSeen = () => { try { localStorage.setItem(LANDING_KEY, '1'); } catch {} };

// set while the welcome page is on screen
export function landing(done) {
  const feat = (ic, title, text) => h('div.sl-feat', h('span.sl-ic', icon(ic)), h('div', h('b', title), h('p', text)));
  visit.landingDone = done; // closes once the download really starts ("Got it, download" in the popup)
  const go = (e) => downloadSync(e);
  return h('section.sync-landing',
    h('img.sl-logo', { src: '/assets/forge-logo-128.webp', alt: '', width: 96, height: 96 }),
    h('div.sl-eyebrow', 'FORGE SYNC FOR WINDOWS'),
    h('h1', 'Your projects, synced live with your team.'),
    h('p.sl-lead', 'Pick a folder, invite your team by Forge ID or email, and every save shows up on their PC in under a second. Store it on the Forge server, in your own GitHub repositories, or both.'),
    h('div.sl-cta',
      h('a.btn.primary.big', { href: '/downloads/ForgeSyncSetup.exe', onclick: go }, icon('download'), 'Download Forge Sync')),
    h('p.small.muted', 'Free, about 4 MB. Updates itself. Or install from PowerShell with no Windows warning:'),
    h('pre.fs-code.sl-cmd', 'irm https://forgedashboard.org/downloads/install.ps1 | iex'),
    h('div.sl-feats',
      feat('bolt', 'Live sync', 'Saves go up within a second and come down on your teammates\' PCs straight away.'),
      feat('roles', 'Your team', 'Invite people by Forge ID, Discord ID or email as owner, developer or viewer. They accept in their app.'),
      feat('folder', 'GitHub or Forge', 'Full Git history with file locks on GitHub, or simple storage on the Forge server.'),
      feat('game', 'Game engines', 'Add-ons for Enfusion, Unity, Unreal Engine and Godot: the right files ignored and locked.')));
}
