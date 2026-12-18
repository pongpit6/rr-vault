/**
 * Juice kit (owner 18 Dec 2026: "อยากให้มีอนิเมชัน ซาวด์เอฟเฟกต์ แอคชันตอนกด"). Presentation only: nothing here
 * changes a result, a timing window or a reward. Every effect honours the activity motion setting
 * (speed 0 = off, reduced motion = only a short fade) and the sound switch.
 *
 *   shake(el, power)          shake an element (scene, card, board)
 *   flashEl(el, colour)       a quick white/colour flash over an element
 *   floatText(at, text, opt)  a number or word that pops and rises (damage, +coins, PERFECT!)
 *   burst(at, opt)            pixel confetti / sparks / water drops
 *   fly(from, to, icon, opt)  an icon arcs from one point to another (a drop flying into the bag)
 * `at` / `from` / `to` are an element or { x, y } in viewport pixels. The layer that draws them is <JuiceLayer/>.
 */
import { readMotionPref } from '../components/activity/motion'

const subs = new Set()
let seq = 0
export const onJuice = (fn) => { subs.add(fn); return () => subs.delete(fn) }
const emit = (e) => { subs.forEach((fn) => fn(e)) }

let mCache = null, mAt = 0
/** the player's motion setting, cached for half a second (canvas scenes read it every frame) */
export const motionOn = () => {
  const t = Date.now(); if (mCache && t - mAt < 500) return mCache
  const p = readMotionPref(); mAt = t
  return (mCache = { on: p.speed !== 0, full: p.speed !== 0 && !p.reduced, speed: p.speed || 1 })
}
const pt = (at) => {
  if (!at) return { x: innerWidth / 2, y: innerHeight / 2 }
  if (at.getBoundingClientRect) { const r = at.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
  return { x: at.x, y: at.y }
}

export function shake(el, power = 1) {
  const m = motionOn(); if (!el?.animate || !m.full) return
  const p = Math.round(3 + 5 * Math.min(2, power)), f = [0, -p, p, -p * 0.6, p * 0.6, -p * 0.3, 0]
  el.animate(f.map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? -x / 3 : x / 3}px)` })), { duration: 260 / m.speed, easing: 'steps(7)' })
}
export function flashEl(el, colour = 'rgba(255,255,255,.75)') {
  const m = motionOn(); if (!el?.animate || !m.on) return
  if (el.tagName === 'IMG') { el.animate([{ filter: 'brightness(2.2) sepia(1) saturate(4) hue-rotate(-40deg)' }, { filter: 'none' }], { duration: 260 / m.speed }); return }
  el.animate([{ boxShadow: `inset 0 0 0 9999px ${colour}` }, { boxShadow: 'inset 0 0 0 9999px rgba(255,255,255,0)' }], { duration: 180 / m.speed })
}
export function floatText(at, text, { color = '#fde047', size = 18, crit = false, dy = 46 } = {}) {
  const m = motionOn(); if (!m.on || at === null) return
  emit({ id: ++seq, kind: 'text', ...pt(at), text, color, size: crit ? size * 1.5 : size, crit, dy, ms: 900 / m.speed, reduced: !m.full })
}
export function burst(at, { n = 12, colors = ['#fde047', '#f59e0b', '#fff'], spread = 70, size = 5, up = 0.6, ms = 650 } = {}) {
  const m = motionOn(); if (!m.full || at === null) return
  const c = pt(at), parts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.6, r = spread * (0.5 + Math.random() * 0.6)
    return { dx: Math.cos(a) * r, dy: Math.sin(a) * r * 0.7 - spread * up * Math.random(), c: colors[i % colors.length], s: size * (0.6 + Math.random() * 0.8) }
  })
  emit({ id: ++seq, kind: 'burst', ...c, parts, ms: ms / m.speed })
}
export function fly(from, to, icon, { item = null, ms = 650, size = 26, onArrive } = {}) {
  const m = motionOn()
  if (!m.full) { onArrive?.(); return }
  emit({ id: ++seq, kind: 'fly', from: pt(from), to: pt(to), icon, item, size, ms: ms / m.speed, onArrive })
}
