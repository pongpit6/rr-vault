// the private try page (24 Dec 2026): the new games behind one picture each. Nothing here touches the app's data.
import { artReady } from './art.js'
import { play } from '../../src/components/play/run'
import fling from '../../src/components/play/viewFling'
import pot from '../../src/components/play/viewPot'
import ride from '../../src/components/play/viewRide'
import delve from '../../src/components/play/viewDelve'
import fort from '../../src/components/play/viewFort'
import brawl from '../../src/components/play/viewBrawl'
import blade from '../../src/components/play/viewBlade'
import { CARDS, runCards } from '../../src/components/play/cards'

const app = document.getElementById('app'), G = { ride, delve, fort, brawl, blade, fling, pot }, KEY = 'lq-try-best'
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
let best = load(), stop = null, off = null
function open(id) { off?.(); off = null; stop?.(); app.innerHTML = ''; stop = play(app, G[id], { best: best[id] || 0, onHome: home, onEnd: (r) => { if (r.main > (best[id] || 0)) { best = { ...best, [id]: r.main }; try { localStorage.setItem(KEY, JSON.stringify(best)) } catch { /* private mode */ } } } }) }
function home() {
  stop?.(); stop = null; app.innerHTML = `<div class="home">${CARDS.map(([id, n, d, u]) => `<button id="g-${id}"><canvas data-card="${id}"></canvas><div><b>${n}</b><span>${best[id] ? `<i>สถิติ ${best[id].toLocaleString()} ${u}</i>` : d}</span></div></button>`).join('')}</div>`
  for (const [id] of CARDS) document.getElementById(`g-${id}`).onclick = () => open(id)
  off = runCards(app, CARDS)
}
artReady.then(home)
