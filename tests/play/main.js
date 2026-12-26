// the private try page (24 Dec 2026): the new games behind one picture each. Nothing here touches the app's data.
import { artReady } from './art.js'
import * as KeepRules from '../../src/lib/play/keep' // for the picture script only
import { play } from '../../src/components/play/run'
import fling from '../../src/components/play/viewFling'
import pot from '../../src/components/play/viewPot'
import ride from '../../src/components/play/viewKart'
import delve from '../../src/components/play/viewDelve'
import fort from '../../src/components/play/viewFort'
import keep from '../../src/components/play/viewKeep'
import brawl from '../../src/components/play/viewBrawl'
import blade from '../../src/components/play/viewBlade'
import { CARDS, runCards } from '../../src/components/play/cards'
import swarm, { swarmCard } from '../../src/components/play/viewSwarm'
import { LANDS, stageOf } from '../../src/lib/play/stages'
import { gradeRun } from '../../src/lib/play'
import { gradeOf } from '../../src/lib/arcade/kit'
import { MAP_BY_ID } from '../../src/lib/farmData'

const app = document.getElementById('app'), G = { ride, delve, fort, brawl, blade, fling, pot, swarm }, SHOW = [...CARDS, swarmCard], KEY = 'lq-try-best'
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
let best = load(), stop = null, off = null
function open(id, map = null) { off?.(); off = null; stop?.(); app.innerHTML = ''; const st = map && stageOf(id, map), leave = () => pick(id)
  stop = play(app, map && id === 'fort' ? keep : G[id], { best: best[id] || 0, onHome: leave, pause: true, ...(st ? { opt: { map, ...st.opt }, look: { bg: `map_${map}` }, goal: { tx: st.tx, law: st.law, mission: st.mission, again: true, quit: 'เลิกเล่น', grade: (s) => { const r = gradeRun(id, s); return { ...r, q: Math.max(0, Math.min(1, r.q)), grade: gradeOf(r.q) } } } } : {}), onEnd: (r) => { if (st) { leave(); return } if (r.main > (best[id] || 0)) { best = { ...best, [id]: r.main }; try { localStorage.setItem(KEY, JSON.stringify(best)) } catch { /* private mode */ } } } }) }
/** one game: eight lands and the run without an end */
function pick(id) {
  off?.(); off = null; stop?.(); stop = null; const C = SHOW.find((c) => c[0] === id)
  if (id === 'swarm') { app.innerHTML = `<div class="lands"><header><button id="back">‹ ทุกเกม</button><h1>${C[1]}</h1></header>${['meadow', 'forest', 'volcano'].map((m, i) => `<button data-m="${m}"><b>${MAP_BY_ID[m].name}</b><span>${['ง่าย', 'กลาง', 'ยาก'][i]}</span></button>`).join('')}</div>`; document.getElementById('back').onclick = home; for (const b of app.querySelectorAll('[data-m]')) b.onclick = () => { stop?.(); app.innerHTML = ''; stop = play(app, swarm, { best: best.swarm || 0, onHome: () => pick('swarm'), pause: true, opt: { map: b.dataset.m, hard: { meadow: 0, forest: 0.1, volcano: 0.6 }[b.dataset.m] }, onEnd: (r) => { if (r.main > (best.swarm || 0)) { best = { ...best, swarm: r.main }; try { localStorage.setItem(KEY, JSON.stringify(best)) } catch { /* private mode */ } } } }) }; return }
  app.innerHTML = `<div class="lands"><header><button id="back">‹ ทุกเกม</button><h1>${C[1]}</h1></header><button class="free" id="free"><b>ไม่มีจบ</b><span>${best[id] ? `สถิติ ${best[id].toLocaleString()} ${C[3]}` : 'เล่นจนกว่าจะแพ้'}</span></button>${LANDS.map((m, i) => { const st = stageOf(id, m); return `<button data-m="${m}"><b>${i + 1}. ${MAP_BY_ID[m].name}</b><span>${st.tx}</span><i>${st.law}</i><u>★ ${st.mission.th}</u></button>` }).join('')}</div>`
  document.getElementById('back').onclick = home; document.getElementById('free').onclick = () => open(id); for (const b of app.querySelectorAll('[data-m]')) b.onclick = () => open(id, b.dataset.m)
}
function home() {
  stop?.(); stop = null; app.innerHTML = `<div class="home">${SHOW.map(([id, n, d, u]) => `<button id="g-${id}"><canvas data-card="${id}"></canvas><div><b>${n}</b><span>${best[id] ? `<i>สถิติ ${best[id].toLocaleString()} ${u}</i>` : d}</span></div></button>`).join('')}</div>`
  for (const [id] of SHOW) document.getElementById(`g-${id}`).onclick = () => pick(id)
  off = runCards(app, SHOW)
}
window.__K = KeepRules
// the side panel and the cards use <img>: their pictures come from the same one file
new MutationObserver(() => { for (const i of document.querySelectorAll('img[src^="./sprites/"]')) { const u = window.__art(i.getAttribute('src').slice(10, -4)); if (u) i.src = u } }).observe(document.body, { childList: true, subtree: true })
artReady.then(home)
