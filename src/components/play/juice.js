/**
 * What every game of the hall shares on top of its own picture: the entrance of a boss, a stamp when a room or a wave is done, the red edge when he is
 * nearly down, foes that drop in one after another. Looks only: no rule, number or reward is read or changed here (DECISION_LOG #110).
 */
import { actor, text, img } from '../arcade/paint'
import { SHEETS } from '../../lib/spriteSheets'
import { sfx } from '../../lib/sfx'
import { MON_BY_ID } from '../../lib/farmData'

/** the test players do not wait for a show, except when a test asks to see it (__play.show) */
const bot = () => typeof window !== 'undefined' && !window.__play?.show && !window.__arcAuto?.show && (!!window.__play?.bot || !!window.__arcAuto)
/** a boss comes: the game waits for a moment (a tap goes on). who = 'mon:<id>' */
export function bossIn(V, who, name, sub = '', tag = 'BOSS') { if (bot()) return false; V.stamp = null; V.intro = { t: 0, who, name: name || MON_BY_ID[who.slice(4)]?.name || '', sub, tag, d: V.calm ? 1.1 : 1.7, hit: false }; return true }
export const stamp = (V, a, c = '#86efac', b = '') => { V.stamp = { t: 0, a, b, c } }
/** foe number i of a new room: 0..1 drop, then a small squash. Starts at V.bornT */
export function drop(V, i, h) { if (V.calm || V.bornT == null) return null; const u = (V.t - V.bornT - 0.15 - i * 0.09) / 0.3; if (u >= 1.6) return null; if (u < 0) return { dy: 0, alpha: 0 }; if (u < 1) return { dy: -h * 2.2 * (1 - u * u), alpha: Math.min(1, u * 4), sx: 0.9, sy: 1.12 }; const q = Math.sin(((u - 1) / 0.6) * Math.PI) * 0.22; return { dy: 0, sx: 1 + q, sy: 1 - q } }
export const born = (V) => { V.bornT = V.t }

/** the end card: the grade is slammed on, the number runs up, paper rain when it is a win. node = .pl-big */
export function finale(card, { n = null, won = false, calm = false } = {}) {
  const b = card.querySelector('.pl-big, .arc-grade'); if (calm || bot() || !b) return; b.classList.add('pl-slam'); const t = setTimeout(() => { if (b.isConnected) { sfx('stamp'); card.classList.add('pl-thud') } }, 300)
  if (won) { const c = document.createElement('div'); c.className = 'pl-rain'; c.setAttribute('aria-hidden', 'true'); for (let i = 0; i < 34; i++) { const p = document.createElement('i'); p.style.cssText = `left:${(i * 37) % 100}%;background:${['#fde047', '#f43f5e', '#38bdf8', '#4ade80', '#c084fc', '#fff'][i % 6]};animation-delay:${((i * 13) % 30) / 30}s;--x:${((i * 29) % 80) - 40}px;--r:${(i * 97) % 720}deg`; c.append(p) } card.prepend(c); setTimeout(() => c.remove(), 3600) }
  if (n > 9) { const t0 = performance.now(), run = () => { if (!b.isConnected) return; const u = Math.min(1, (performance.now() - t0) / 700); b.textContent = Math.round(n * (1 - (1 - u) ** 3)).toLocaleString(); if (u < 1) requestAnimationFrame(run) }; run() }
  return () => clearTimeout(t)
}

const FONT = '"IBM Plex Sans Thai",Sarabun,sans-serif'
/** drawn after the view, before the flash. low = 0..1 how much life is left */
export function overlay(g, V, dt, low) {
  const { w, h } = V
  if (low != null && low <= 0.34 && low > 0) {
    V.beat = (V.beat || 0) + dt * (1.1 + (0.34 - low) * 2.4); if (V.beat >= 1) { V.beat = 0; sfx('heart') }
    const a = V.calm ? 0.3 : 0.2 + 0.3 * Math.max(0, 1 - V.beat * 1.6), r = Math.max(w, h) * 0.72, q = g.createRadialGradient(w / 2, h / 2, r * 0.45, w / 2, h / 2, r); q.addColorStop(0, 'rgba(220,38,38,0)'); q.addColorStop(1, `rgba(220,38,38,${a})`); g.fillStyle = q; g.fillRect(0, 0, w, h)
  }
  if (V.stamp) {
    const b = V.stamp; b.t += dt; const u = b.t / 1.35; if (u >= 1) V.stamp = null
    else { const z = V.calm ? 1 : b.t < 0.13 ? 2.6 - (b.t / 0.13) * 1.6 : 1 + Math.sin(Math.min(1, (b.t - 0.13) / 0.22) * Math.PI) * 0.08, a = u > 0.75 ? (1 - u) * 4 : Math.min(1, b.t * 9), y = h * 0.33, size = Math.min(54, (w * 1.32) / Math.max(6, b.a.length)); if (!b.hit && b.t >= 0.13) { b.hit = true; sfx('stamp'); V.fx.pow(9); V.fx.gv('shockring', w / 2, y + 8, Math.min(w * 0.8, 330), { life: 0.5, alpha: 0.7 }) }
      g.save(); g.translate(w / 2, y); g.rotate(-0.05); g.scale(z, z); text(g, b.a, 0, 0, size, b.c, { alpha: a }); g.restore(); if (b.b) text(g, b.b, w / 2, y + size * 0.85, 18, '#fff', { alpha: a }) }
  }
  if (V.intro) intro(g, V, dt)
}
function intro(g, V, dt) {
  const q = V.intro, { w, h } = V; q.t += dt; if (q.t >= q.d) { V.intro = null; return } const a = Math.min(1, q.t * 6, (q.d - q.t) * 5), e = 1 - (1 - Math.min(1, q.t / 0.32)) ** 3, bar = h * 0.13 * a, z = Math.min(h * 0.36, w * 0.62), cy = h * 0.6
  if (!q.hit && q.t > 0.3) { q.hit = true; sfx('boom'); V.fx.pow(18) }
  g.save(); g.globalAlpha = a * 0.72; g.fillStyle = '#0a0612'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, w, bar); g.fillRect(0, h - bar, w, bar)
  // a red band with speed lines behind it
  g.globalAlpha = a; const g1 = g.createLinearGradient(0, 0, w, 0); g1.addColorStop(0, '#450a0a'); g1.addColorStop(0.5, '#b91c1c'); g1.addColorStop(1, '#450a0a'); g.fillStyle = g1; g.fillRect(0, cy - z * 0.62, w * e, z * 0.72); g.fillStyle = 'rgba(255,255,255,.22)'; if (!V.calm) for (let i = 0; i < 12; i++) { const x = w - (((q.t * (900 + i * 90) + i * 173) % (w + 200)) - 100), y = cy - z * 0.58 + ((i * 47) % (z * 0.64)); g.fillRect(x, y, 90, 2 + (i % 2)) }
  const im = img('gv/burnsparks'), sp = SHEETS['gv/burnsparks']; if (im && sp && !V.calm) { const f = Math.floor(q.t * 12) % sp.n; for (const d of [-1, 1]) g.drawImage(im, f * sp.w, 0, sp.w, sp.h, w / 2 + d * z * 0.62 - z * 0.3, cy - z * 0.62, z * 0.6, z * 0.72) }
  actor(g, q.who, w / 2 + (1 - e) * w * 0.8, cy + z * 0.08, z, { t: V.t, act: q.t > 0.55 && q.t < 1 ? 'atk' : 'idle', p: q.t > 0.55 && q.t < 1 ? (q.t - 0.55) / 0.45 : null, shadow: false, flash: q.t > 0.28 && q.t < 0.36 ? 1 : 0 })
  const s = Math.min(40, (w * 1.5) / Math.max(8, q.name.length)); text(g, q.tag, w / 2, cy + z * 0.24, 19, '#fca5a5', { alpha: e }); g.font = `900 ${s}px ${FONT}`; text(g, q.name, w / 2 - (1 - e) * 80, cy + z * 0.24 + s * 0.85, s, '#fff', { alpha: e }); if (q.sub) text(g, q.sub, w / 2, cy + z * 0.24 + s * 1.7, 17, '#fde68a', { alpha: e })
  g.restore()
}
