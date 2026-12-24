// the private try page (24 Dec 2026): both samples behind one picture each. Nothing here touches the app's data.
import { artReady } from './art.js'
import { play } from '../../src/components/play/run'
import fling from '../../src/components/play/viewFling'
import pot, { HERB_ART } from '../../src/components/play/viewPot'
import { actor, img, cover } from '../../src/components/arcade/paint'

const app = document.getElementById('app'), G = { fling, pot }, KEY = 'lq-try-best'
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
let best = load(), stop = null, raf = 0
function open(id) { cancelAnimationFrame(raf); stop?.(); app.innerHTML = ''; stop = play(app, G[id], { best: best[id] || 0, onHome: home, onEnd: (r) => { if (r.main > (best[id] || 0)) { best = { ...best, [id]: r.main }; try { localStorage.setItem(KEY, JSON.stringify(best)) } catch { /* private mode */ } } } }) }
function home() {
  stop?.(); stop = null; app.innerHTML = `<div class="home"><button id="g-fling"><canvas></canvas><div><b>ดีดมอน</b><span>ดึง ปล่อย แล้วดูมันชิ่ง${best.fling ? ` · <i>ไกลสุดชั้น ${best.fling}</i>` : ''}</span></div></button><button id="g-pot"><canvas></canvas><div><b>หม้อปรุงยา</b><span>หย่อน รวมร่าง ส่งให้ทันก่อนล้น${best.pot ? ` · <i>สูงสุด ${best.pot.toLocaleString()}</i>` : ''}</span></div></button></div>`
  for (const id of ['fling', 'pot']) document.getElementById(`g-${id}`).onclick = () => open(id)
  const cs = [...app.querySelectorAll('canvas')], t0 = performance.now()
  const draw = (now) => {
    raf = requestAnimationFrame(draw); const t = (now - t0) / 1000
    cs.forEach((c, n) => {
      const w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d) } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingEnabled = false; const S = Math.min(w / 390, h / 400)
      if (!n) {
        cover(g, 'map_meadow', 0, 0, w, h, { ay: 0.8 }); const gy = h * 0.66, foes = [['mon:boar', 0.3, 104], ['mon:duck', 0.56, 70], ['mon:king_slime', 0.8, 150]]; const u = (t * 0.55) % 1, P = [[0.02, 0.5], [0.3, 0.34], [0.5, 0.58], [0.8, 0.2], [1.06, 0.4]], q = u * 4, i = Math.min(3, Math.floor(q)), f = q - i
        foes.forEach(([m, x, s], j) => { const hit = Math.abs(q - (j + 1)) < 0.16; actor(g, m, x * w, gy, s * S, { t: t + j, act: hit ? 'hurt' : 'idle', p: hit ? 0.5 : null, face: -1, flash: hit ? 1 : 0 }) })
        for (let z = 7; z >= 0; z--) { const q2 = Math.max(0, q - z * 0.07), k = Math.min(3, Math.floor(q2)), v = q2 - k, a = P[k], b = P[k + 1], x = (a[0] + (b[0] - a[0]) * v) * w, y = (a[1] + (b[1] - a[1]) * v) * h - Math.sin(v * Math.PI) * h * 0.1; if (z) { g.globalAlpha = 0.4 - z * 0.05; g.fillStyle = '#4ade80'; g.beginPath(); g.arc(x, y, (30 - z * 3) * S, 0, 7); g.fill(); g.globalAlpha = 1 } else actor(g, 'mon:slime_g', x, y + 32 * S, 74 * S, { act: 'atk', p: (t * 2) % 1, shadow: false, rot: Math.sin(q * 3) * 0.3 }) } void f
      } else {
        cover(g, 'st_shop', 0, 0, w, h, { ay: 0.5 }); g.fillStyle = 'rgba(5,10,24,.25)'; g.fillRect(0, 0, w, h); const im = img('camp_pot'), z = 200 * S; for (let i = 0; i < 10; i++) { const u = (t * 0.22 + i / 10) % 1, a = img(HERB_ART[i]); if (!a) continue; const x = w / 2 + Math.sin(i * 2.4 + u * 2) * 150 * S * (1 - u * 0.75), y = h * (0.02 + u * 0.42), s = (34 + i * 3.4) * S; g.globalAlpha = Math.min(1, u * 6, (1 - u) * 8); g.save(); g.translate(x, y); g.rotate(u * 3 + i); g.drawImage(a, -s / 2, -s / 2, s, s); g.restore(); g.globalAlpha = 1 }
        if (im) g.drawImage(im, w / 2 - z / 2, h * 0.36, z, z); actor(g, 'npc_alchemist', w / 2 - 128 * S, h * 0.74, 110 * S, { t }); actor(g, 'buyer_2', w / 2 + 122 * S, h * 0.74, 88 * S, { t, face: -1 }) }
    })
  }
  raf = requestAnimationFrame(draw)
}
artReady.then(home)
