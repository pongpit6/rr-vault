/**
 * What every game of the hall shares on top of its own picture: the entrance of a boss, a stamp when a room or a wave is done, the red edge when he is
 * nearly down. Looks only: no rule, number or reward is read or changed here (DECISION_LOG #110).
 */
import { actor, text, img, icon } from '../arcade/paint'
import { SHEETS } from '../../lib/spriteSheets'
import { sfx, rise } from '../../lib/sfx'
import { MON_BY_ID } from '../../lib/farmData'

/** the test players do not wait for a show, except when a test asks to see it (__play.show) */
const bot = () => typeof window !== 'undefined' && !window.__play?.show && !window.__arcAuto?.show && (!!window.__play?.bot || !!window.__arcAuto)
/** a boss comes: the game waits for a moment (a tap goes on). who = 'mon:<id>' */
export function bossIn(V, who, name, sub = '', tag = 'BOSS') { if (bot()) return false; V.stamp = null; V.intro = { t: 0, who, name: name || MON_BY_ID[who.slice(4)]?.name || '', sub, tag, d: V.calm ? 1.1 : 1.7, hit: false }; return true }
export const stamp = (V, a, c = '#86efac', b = '') => { V.stamp = { t: 0, a, b, c } }
/** the end card: the grade is slammed on, the number runs up, paper rain when it is a win. node = .pl-big */
export function finale(card, { n = null, won = false, calm = false, wait = 0 } = {}) {
  const b = card.querySelector('.pl-big, .arc-grade'); if (calm || bot() || !b) return; b.classList.add('pl-slam'); const t = setTimeout(() => { if (b.isConnected) { sfx('stamp'); card.classList.add('pl-thud') } }, 300 + wait * 1000)
  if (won) { const c = document.createElement('div'); c.className = 'pl-rain'; c.setAttribute('aria-hidden', 'true'); for (let i = 0; i < 34; i++) { const p = document.createElement('i'); p.style.cssText = `left:${(i * 37) % 100}%;background:${['#fde047', '#f43f5e', '#38bdf8', '#4ade80', '#c084fc', '#fff'][i % 6]};animation-delay:${((i * 13) % 30) / 30}s;--x:${((i * 29) % 80) - 40}px;--r:${(i * 97) % 720}deg`; c.append(p) } card.prepend(c); setTimeout(() => c.remove(), 3600) }
  if (n > 9) { const t0 = performance.now() + wait * 1000, run = () => { if (!b.isConnected) return; const u = Math.max(0, Math.min(1, (performance.now() - t0) / 700)); b.textContent = Math.round(n * (1 - (1 - u) ** 3)).toLocaleString(); if (u < 1) requestAnimationFrame(run) }; run() }
  return () => clearTimeout(t)
}

/** the round shutter of the old films: u = 0 shut … 1 open, round (x, y) */
export function iris(g, V, x, y, u) { const R = Math.hypot(V.w, V.h) * u; g.save(); g.fillStyle = '#04060d'; g.beginPath(); g.rect(-30, -30, V.w + 60, V.h + 60); g.moveTo(x + R, y); g.arc(x, y, Math.max(0.1, R), 0, Math.PI * 2, true); g.closePath(); g.fill('evenodd'); g.restore() }
/** a run begins: the shutter opens, READY, GO. The rules wait for it (held), a finger already on the screen does not get lost */
export function begin(V, words = true) { V.go = bot() ? null : { t: 0, words, d: words ? 0.95 : 0.4 } }
export const held = (V) => !!V.go && V.go.t < V.go.d - 0.25
/** a new power: the game stops for a breath, it stands on a pedestal of light with its name and how to use it. A tap goes on */
export function gain(V, e, th, how, tag = 'NEW POWER') { if (bot()) return false; V.gain = { t: 0, e, th, how, tag, d: V.calm ? 1.3 : 2.1 }; return true }
/** the colours leave when it is lost: a CSS filter on the canvas, no drawing cost */
export function grey(cv, lost, dt, calm) { const v = (cv.__grey = Math.max(0, Math.min(1, (cv.__grey || 0) + (lost ? dt * 1.6 : -dt * 6)))), f = v > 0.02 ? `grayscale(${v.toFixed(2)}) brightness(${(1 - v * 0.22).toFixed(2)})` : ''; if (cv.style.filter !== f) cv.style.filter = f; void calm }
/** the lines of an end card come one after another, each with a tick; the grade slams last. Returns how long that takes */
export function countUp(card, sel, calm) { const l = [...card.querySelectorAll(sel)]; if (calm || bot() || !l.length) return 0; l.forEach((q, i) => { q.style.animationDelay = `${0.1 + i * 0.17}s`; q.classList.add('pl-count'); setTimeout(() => { if (q.isConnected) sfx('tick') }, 100 + i * 170) }); return 0.1 + l.length * 0.17 }
/** the stars of a stage, one by one, each a tone higher */
export function starsIn(node, n, wait = 0) { if (bot()) return; node.querySelectorAll('i').forEach((q, i) => { q.style.animationDelay = `${wait + i * 0.32}s`; setTimeout(() => { if (q.isConnected && i < n) rise(4 + i * 4, 0.12) }, (wait + i * 0.32) * 1000 + 120) }) }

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
  if (V.gain) shown(g, V, dt)
  if (V.go) opening(g, V, dt)
}
function opening(g, V, dt) { const q = V.go, { w, h } = V; q.t += dt; if (q.t >= q.d) { V.go = null; return } const u = Math.min(1, q.t / 0.42); if (u < 1 && !V.calm) iris(g, V, w / 2, h * 0.5, u * u * 0.62); if (!q.words) return; const go = q.t > q.d - 0.42, v = go ? (q.t - (q.d - 0.42)) / 0.42 : Math.min(1, q.t / 0.2), z = V.calm ? 1 : go ? 1 + v * 0.5 : 1.5 - v * 0.5; if (go && !q.hit) { q.hit = true; sfx('gong') } else if (!go && !q.one) { q.one = true; sfx('tap') } text(g, go ? 'GO!' : 'READY', w / 2, h * 0.42, Math.min(64, w * 0.15) * z, go ? '#86efac' : '#fde047', { alpha: go ? Math.min(1, (1 - v) * 2) : v }) }
function shown(g, V, dt) {
  const q = V.gain, { w, h } = V; q.t += dt; if (q.t >= q.d) { V.gain = null; return } const a = Math.min(1, q.t * 6, (q.d - q.t) * 5), e = 1 - (1 - Math.min(1, q.t / 0.35)) ** 3, cy = h * 0.42, z = Math.min(108, w * 0.27); if (!q.hit) { q.hit = true; sfx('magic'); sfx('levelup') }
  g.save(); g.globalAlpha = a * 0.78; g.fillStyle = '#070b18'; g.fillRect(0, 0, w, h); g.globalAlpha = a; g.save(); g.translate(w / 2, cy); if (!V.calm) g.rotate(q.t * 0.5); for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.fillStyle = i % 2 ? 'rgba(253,224,71,.16)' : 'rgba(103,232,249,.12)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-w * 0.07, -h * 0.34 * e); g.lineTo(w * 0.07, -h * 0.34 * e); g.fill() } g.restore()
  const py = cy + z * 0.72; g.fillStyle = 'rgba(253,224,71,.28)'; g.beginPath(); g.moveTo(w / 2 - z * 0.62, py); g.lineTo(w / 2 - z * 0.42, cy - z); g.lineTo(w / 2 + z * 0.42, cy - z); g.lineTo(w / 2 + z * 0.62, py); g.fill(); for (const [k, c] of [[0.95, '#0b1220'], [0.88, '#b45309'], [0.74, '#fde68a']]) { g.fillStyle = c; g.beginPath(); g.ellipse(w / 2, py + (1 - k) * 8, z * k, z * k * 0.24, 0, 0, 7); g.fill() }
  icon(g, q.e, w / 2, cy + (1 - e) * 90 + (V.calm ? 0 : Math.sin(V.t * 4) * 4), z * (0.6 + 0.4 * e)); text(g, q.tag, w / 2, py + z * 0.5, 16, '#a5f3fc', { alpha: a }); text(g, q.th, w / 2, py + z * 0.5 + 34, Math.min(34, (w * 1.6) / Math.max(8, q.th.length)), '#fde047', { alpha: a }); const s = Math.min(17, ((w - 28) * 1.9) / Math.max(10, String(q.how).length)); text(g, q.how, w / 2, py + z * 0.5 + 66, s, '#fff', { alpha: a }); g.restore()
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
