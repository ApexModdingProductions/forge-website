// Earn: work, fish, hunt, dig, mine, search, beg, crime and rob. Same cooldowns as Discord.
import { h, clear, toast } from '../../ui.js';
import { gamesBot } from '../../api.js';
import { G, money, act, resultCard, onWallet, countdown, setWallet, on } from '../kit.js';

const FLAG = { work: 'featWork', fish: 'featFish', hunt: 'featHunt', dig: 'featDig', mine: 'featMine', search: 'featSearch', beg: 'featBeg', crime: 'crimeEnabled' };
const TILES = [
  { id: 'work', label: 'Work', emoji: '💼', text: 'A shift at your job.' },
  { id: 'fish', label: 'Fish', emoji: '🎣', text: 'Needs a Fishing Rod.', tool: 'fishing_rod' },
  { id: 'hunt', label: 'Hunt', emoji: '🏹', text: 'Needs a Hunting Rifle.', tool: 'hunting_rifle' },
  { id: 'dig', label: 'Dig', emoji: '🪏', text: 'Needs a Shovel.', tool: 'shovel' },
  { id: 'mine', label: 'Mine', emoji: '⛏️', text: 'Needs a Pickaxe.', tool: 'pickaxe' },
  { id: 'search', label: 'Search', emoji: '🔍', text: 'Pick a place to look.' },
  { id: 'beg', label: 'Beg', emoji: '🙏', text: 'Spare change from strangers.' },
  { id: 'crime', label: 'Crime', emoji: '🦹', text: 'Big money, or a fine. Maybe jail.', risky: true }
];

export async function render(out) {
  const home = G.home;
  const feed = h('div.g-feed', { 'aria-live': 'polite' });
  let fetchedAt = Date.now();
  const left = (k) => Math.max(0, (home.wallet.cooldowns?.[k] || 0) - (Date.now() - fetchedAt));
  const has = (id) => home.wallet.inventory.some(i => i.id === id);
  onWallet(() => { fetchedAt = Date.now(); });

  const grid = h('div.g-tiles');
  const drawTiles = () => clear(grid, TILES.filter(t => on(FLAG[t.id])).map(t => {
    const wait = left(t.id);
    const needTool = t.tool && !has(t.tool);
    const b = h(`button.g-tile${t.risky ? '.risky' : ''}`, { type: 'button', disabled: wait > 0 || needTool },
      h('span.g-tile-emoji', t.emoji), h('strong', t.label),
      h('span.small.muted', needTool ? t.text : wait ? `Ready in ${countdown(wait)}` : t.text));
    b.addEventListener('click', () => run(t, b));
    return b;
  }));
  const timer = setInterval(() => { if (!grid.isConnected) return clearInterval(timer); drawTiles(); }, 1000);
  drawTiles();

  async function run(t, b) {
    if (t.id === 'search') {
      const s = await act('player.search', {}, b);
      if (!s) return;
      clear(feed, h('div.g-result', h('div.g-result-title', '🔍 Where do you want to look?'),
        h('div.row', s.places.map((p, i) => h('button.btn', { type: 'button', onclick: async (e) => {
          const d = await act('player.search', { token: s.token, index: i }, e.currentTarget);
          if (d) { clear(feed, resultCard(d.result)); drawTiles(); }
        } }, p)))));
      return;
    }
    const d = await act('player.earn', { what: t.id }, b);
    if (d) { clear(feed, resultCard(d.result)); drawTiles(); }
  }

  // ----- rob -----
  let target = null;
  const q = h('input', { type: 'search', placeholder: 'Search members', 'aria-label': 'Who to rob', autocomplete: 'off' });
  const found = h('div.g-people');
  const robBtn = h('button.btn.danger', { type: 'button', disabled: true }, 'Rob');
  const picked = h('div');
  let st = null;
  q.addEventListener('input', () => {
    clearTimeout(st);
    st = setTimeout(async () => {
      if (q.value.trim().length < 2) return clear(found);
      const list = await gamesBot('player.find', { query: q.value.trim() }).catch(() => []);
      clear(found, list.filter(p => p.id !== home.me.id).map(p => h('button.g-person', { type: 'button', onclick: () => { target = p; q.value = ''; clear(found); drawPicked(); } },
        p.avatar ? h('img', { src: p.avatar, alt: '', width: 24, height: 24 }) : null, h('span', p.name))));
    }, 250);
  });
  const drawPicked = () => { robBtn.disabled = !target || left('rob') > 0; clear(picked, target ? h('div.g-person.picked', target.avatar ? h('img', { src: target.avatar, alt: '', width: 24, height: 24 }) : null, h('span', target.name)) : null); };
  robBtn.addEventListener('click', async () => {
    if (!target) return;
    const d = await act('player.earn', { what: 'rob', targetId: target.id }, robBtn);
    if (d) { clear(feed, resultCard(d.result, { [target.id]: target })); drawTiles(); drawPicked(); }
  });
  const rob = on('robEnabled') ? h('div.card',
    h('h2', '🦹 Rob someone'),
    h('p.muted.small', 'Steal part of their cash (never their bank). Get caught and you pay a fine, part of which goes to them. Padlocks and landmines protect people.'),
    q, found, picked, h('div.row', { style: { marginTop: '8px' } }, robBtn)) : null;

  // ----- jobs -----
  const jobsBox = h('div.card', h('h2', '💼 Jobs'), h('p.muted', 'Loading…'));
  const drawJobs = async () => {
    const list = await gamesBot('player.jobs').catch(() => null);
    if (!list) return;
    clear(jobsBox, h('h2', '💼 Jobs'), h('p.muted.small', 'Jobs unlock as you level up. Every 10 shifts is a promotion (+10% pay, up to +50%).'),
      h('div.g-jobs', list.map(j => h(`div.g-job${j.current ? '.current' : ''}${j.unlocked ? '' : '.locked'}`,
        h('div', h('strong', `${j.emoji} ${j.name}`), h('div.small.muted', [money(j.min), ' to ', money(j.max)])),
        j.current ? h('span.badge.ok', `${j.shifts} shifts`) : j.unlocked
          ? h('button.btn.sm', { type: 'button', onclick: async (e) => { const d = await act('player.jobs', { set: j.id }, e.currentTarget); if (d) { toast(`You now work as a ${j.name}`); drawJobs(); } } }, 'Switch')
          : h('span.badge', `Level ${j.level}`)))));
  };
  if (on('featWork')) drawJobs();

  clear(out,
    h('div.g-pagehead', h('h1', 'Earn')),
    feed, grid,
    h('div.grid.grid-2', rob, on('featWork') ? jobsBox : null));
  // A search pick changes the wallet; pull the real cooldowns.
  onWallet(() => drawTiles());
  void setWallet;
}
