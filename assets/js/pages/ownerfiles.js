// Owner panel → Forge Sync (people, limits, promotions, activity log) and Forge PC (folders and drives of the hosting PC, only its
// owner). The cards are in ownerfiles/.
// Everything here is checked on the server (Discord login + the Forge bot confirming you are an owner).
import { filesAdmin } from '../api.js';
import { clear, errorBox, loading } from '../ui.js';
import { lookupCard, requestsCard, publicCard } from './ownerfiles/accounts.js';
import { accessCard, peopleCard, tokensCard, logCard } from './ownerfiles/access.js';
import { folderSharesCard, dropboxCard, sharesCard, limitsCard } from './ownerfiles/folders.js';
import { drivesCard, lockCard, safetyCard, storageCard } from './ownerfiles/drives.js';
import { promoCard } from './ownerfiles/promos.js';
import { plansAdminCard } from './ownerfiles/plans.js';

const CARDS = [
  lookupCard, requestsCard, publicCard, accessCard, peopleCard, folderSharesCard, dropboxCard, promoCard, plansAdminCard, limitsCard, tokensCard, logCard,
];
const PC_CARDS = [storageCard, drivesCard, sharesCard, safetyCard, lockCard];

export const render = (body) => show(body, CARDS, 'Loading Forge Sync…');
export const renderPc = (body) => show(body, PC_CARDS, 'Loading the Forge PC…');

async function show(body, cards, wait) {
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
      clear(body, page.banner, cards.map((card) => card(page)));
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
  if (cards === CARDS) page.loadUsage(); // no Forge PC card shows it
}
