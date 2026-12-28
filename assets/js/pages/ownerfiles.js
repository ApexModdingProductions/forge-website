// Owner panel → Forge Sync (people, limits, promotions, activity log) and Forge PC (folders and drives of the hosting PC, only its
// owner). The cards are in ownerfiles/.
// Everything here is checked on the server (Discord login + the Forge bot confirming you are an owner).
import { filesAdmin } from '../api.js';
import { clear, errorBox, h, loading } from '../ui.js';
import { lookupCard, requestsCard, publicCard } from './ownerfiles/accounts.js';
import { accessCard, peopleCard, tokensCard, logCard } from './ownerfiles/access.js';
import { folderSharesCard, dropboxCard, sharesCard, limitsCard } from './ownerfiles/folders.js';
import { drivesCard, lockCard, safetyCard, storageCard } from './ownerfiles/drives.js';
import { promoCard } from './ownerfiles/promos.js';
import { plansAdminCard } from './ownerfiles/plans.js';

// Groups of cards: [title, cards]. A card you may not see returns an empty <span>.
const GROUPS = [
  ['People and access', [lookupCard, requestsCard, publicCard, accessCard, peopleCard, tokensCard]],
  ['Files and limits', [folderSharesCard, dropboxCard, limitsCard]],
  ['Plans and payments', [promoCard, plansAdminCard]],
  ['Activity', [logCard]],
];
const PC_GROUPS = [
  ['Storage', [storageCard, drivesCard]],
  ['Sharing', [sharesCard]],
  ['Safety', [safetyCard, lockCard]],
];

export const render = (body) => show(body, GROUPS, 'Loading Forge Sync…');
export const renderPc = (body) => show(body, PC_GROUPS, 'Loading the Forge PC…');

/** A group's cards under its title; no title when none of its cards show for you. */
function groupOf([title, cards], page) {
  const shown = cards.map((card) => card(page));
  return [title && shown.some((el) => el.tagName !== 'SPAN') ? h('h2.group-title', title) : null, shown];
}

async function show(body, groups, wait) {
  /** What every card gets. */
  const page = {
    data: null, // what the server says about file sharing
    usage: null, // space used, loaded after the page shows (big folders take a moment to measure)
    banner: null, // a freshly generated passcode stays on screen until you leave or change it again
    lookQ: '', lookR: null, lookOpen: '', // account lookup: kept across redraws
    findPlan: null, // opens a team in the plans card
    lockSince: 0, // when you pressed Lock the PC in this visit

    /** Do something on the server and take over the new state. Returns a generated passcode, if any. */
    async call(action, payload = {}) {
      const next = await filesAdmin(action, payload);
      const { generated } = next;
      const { log } = await filesAdmin('get');
      page.data = { ...next, log };
      return generated;
    },
    draw(banner) {
      if (banner !== undefined) page.banner = banner;
      clear(body, page.banner, groups.map((g) => groupOf(g, page)));
    },
    loadUsage: () => filesAdmin('usage').then((u) => { page.usage = u; page.draw(); }).catch(() => {}),
  };
  clear(body, loading(wait));
  try {
    page.data = await filesAdmin('get');
  } catch (err) {
    clear(body, errorBox(err));
    return;
  }
  page.draw();
  if (groups === GROUPS) page.loadUsage(); // no Forge PC card shows it
}
