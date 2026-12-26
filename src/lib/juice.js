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
import { sfx } from './sfx'
import * as fx from './fx'

const subs = new Set()
let seq = 0
export const onJuice = (fn) => { subs.add(fn); return () => subs.delete(fn) }
const emit = (e) => { subs.forEach((fn) => fn(e)) }
/** big announcements never lie on top of each other: the next one waits until the last has been read (at most three wait) */
let freeAt = 0, waiting = 0
const inLine = (e) => { const now = performance.now(), at = Math.max(now, freeAt); if (at - now < 30) { freeAt = now + e.ms * 0.82; emit(e); return } if (waiting >= 3) return; waiting++; freeAt = at + e.ms * 0.82; setTimeout(() => { waiting--; emit(e) }, at - now) }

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
  emit({ id: ++seq, kind: 'text', ...pt(at), text, color, size: crit ? size * 1.5 : size, crit, dy, dx: Math.round((Math.random() - 0.5) * 50), ms: 900 / m.speed, reduced: !m.full })
}
export function burst(at, { n = 12, colors = ['#fde047', '#f59e0b', '#fff'], spread = 70, size = 5, up = 0.6 } = {}) {
  // round 5: glowing sparks on the effects canvas instead of flat squares
  const m = motionOn(); if (!m.full || at === null) return
  const c = pt(at), col = colors.map((x) => (x === '#fff' ? '#ffffff' : x))
  fx.spark(c, { n: Math.round(n * 1.3), colors: col, speed: spread * 5, size: Math.max(2, size * 0.55), up: up * 0.6, life: 560 })
  fx.glow(c, { color: col.find((x) => /^#[0-9a-f]{6}$/i.test(x) && x !== '#ffffff') || '#fde047', r: 20 + spread * 0.5, life: 300, alpha: 0.8 })
  if (n >= 16) fx.sparkle(c, { color: col[0], n: Math.round(n / 3), spread: spread * 0.6 })
}
/**
 * A big announcement across the board or screen ("คลื่นที่ 2", "ชนะ!", "BREAK!"): a band sweeps in, the words slam in,
 * hold, and leave. tone: gold | red | blue | green | purple.
 */
export function banner(text, { sub = '', tone = 'gold', at = null, ms = 1300, sound = null, y = 0.42 } = {}) {
  const m = motionOn(); if (!m.on) return
  if (sound) sfx(sound)
  const el = at || document.querySelector('[data-board] [data-testid=act-scene]')
  const r = el?.getBoundingClientRect?.() || { left: 0, width: innerWidth, top: 0, height: innerHeight }
  inLine({ id: ++seq, kind: 'banner', x: r.left + r.width / 2, y: r.top + r.height * y, w: r.width, text, sub, tone, ms: (m.full ? ms : 900) / m.speed, reduced: !m.full })
}
export function fly(from, to, icon, { item = null, node = null, ms = 650, size = 26, onArrive } = {}) {
  const m = motionOn()
  if (!m.full) { onArrive?.(); return }
  emit({ id: ++seq, kind: 'fly', from: pt(from), to: pt(to), icon, item, node, size, ms: ms / m.speed, onArrive })
}

/**
 * One-call feedback for board actions (round 3): a sound, a burst on the scene (or `at`) and an optional word.
 * kinds: plant water care harvest · heat strike quench polish perfect · move dig found seal · play resolve
 * · offer counter deal walk · send answer help · start · bad
 */
const GREEN = ['#86efac', '#22c55e', '#bbf7d0', '#fff'], GOLD = ['#fde047', '#f59e0b', '#fff'], WATERC = ['#e0f2fe', '#7dd3fc', '#38bdf8', '#fff']
const FX = {
  plant: ['place', GREEN, 8], water: ['plop', WATERC, 12], care: ['magic', GREEN, 10], harvest: ['coin', [...GREEN, '#fde047'], 22],
  heat: ['whoosh', ['#f97316', '#ef4444', '#fde047'], 12], strike: ['clash', ['#fde047', '#fff', '#f97316'], 14], quench: ['splash', ['#f1f5f9', '#e2e8f0', '#fff'], 16], polish: ['magic', ['#fff', '#e0e7ff', '#fde047'], 12], perfect: ['perfect', GOLD, 20],
  move: ['tap', ['#d6d3d1'], 4], dig: ['hit', ['#a16207', '#78350f', '#d6d3d1'], 14], found: ['magic', GOLD, 20], seal: ['rumble', ['#a78bfa', '#fde047', '#fff'], 24],
  play: ['whoosh', ['#fff', '#c7d2fe'], 6], resolve: ['slash', ['#fde047', '#fff', '#f97316'], 14],
  offer: ['coin', GOLD, 8], counter: ['tap', ['#fff'], 4], deal: ['coin', GOLD, 24], walk: ['close', ['#cbd5e1'], 4],
  send: ['march', ['#d6d3d1', '#fff'], 10], answer: ['place', ['#fff', '#bae6fd'], 6], help: ['magic', ['#fca5a5', '#fff'], 10],
  start: ['open', GOLD, 12], bad: ['error', ['#fca5a5'], 0],
}
export function actFx(kind, { at = null, text = null, color = '#fde047', crit = false, shakeIt = 0 } = {}) {
  const f = FX[kind]; if (!f) return
  sfx(f[0])
  const el = at || document.querySelector('[data-board] [data-testid=act-scene]')
  if (!el) return
  if (f[2]) burst(el, { n: f[2], colors: f[1], spread: 40 + f[2] * 2.5, size: 5 })
  if (text) floatText(el, text, { color, crit, size: crit ? 22 : 18 })
  if (shakeIt) shake(el, shakeIt)
}

/**
 * Reward pop-up (theme ก round 2): a gold card in the middle of the screen with light rays, the title and each
 * reward popping in one by one, then it flies away. items: [{ k?: atlas key, e?: emoji, item?: bag item, v: '+120' }].
 * Presentation only: call it after the action already paid. Reduced motion = a short fade, motion off = nothing.
 */
export function rewardPop({ title = 'ได้รับ!', items = [], tone = 'gold', sound = 'win', at = null, ms = 1900, rare = null } = {}) {
  const m = motionOn(); if (!m.on) return
  if (sound) sfx(sound)
  const c = { x: innerWidth / 2, y: innerHeight * 0.42 }, light = rare == null ? null : ['#e2e8f0', '#60a5fa', '#c084fc', '#fbbf24'][Math.min(3, rare)]; if (rare != null) ms += rare * 350 // the rarer, the brighter and the longer
  if (m.full) {
    fx.rays(c, { color: light || (tone === 'mana' ? '#c4b5fd' : '#fde68a'), r: Math.min(innerWidth, 520) / (rare === 0 ? 3 : 2), n: 16 + (rare || 0) * 4, life: ms })
    fx.ring(c, { color: light || '#fde68a', r: 150, life: 520, width: 8 }); if (rare >= 2) setTimeout(() => fx.ring(c, { color: light, r: 230, life: 700, width: 10 }), 260)
    fx.spark(c, { n: 26 + (rare || 0) * 14, speed: 520, life: 760 })
    if (at) fx.sparkle(pt(at), { n: 8 })
  }
  inLine({ id: ++seq, kind: 'reward', rare, x: c.x, y: c.y, title, items: items.slice(0, 5), tone, ms: (m.full ? ms : 1100) / m.speed, reduced: !m.full })
}
// dev builds only: lets the UI checks show a pop-up without claiming anything
if (import.meta.env?.DEV && typeof window !== 'undefined') window.__rewardPop = rewardPop
