/** Small answers on the real-life pages: a habit's light goes to the hero, a saved entry drops into its place, gear flies onto the wearer. */
import { fly, floatText, motionOn } from './juice'
import { whenClear } from './moments'
import * as fx from './fx'
import { sfx } from './sfx'

const seen = (q) => [...document.querySelectorAll(q)].find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight })
const nudge = (el) => el?.animate?.([{ transform: 'none' }, { transform: 'scale(1.28)' }, { transform: 'scale(.94)' }, { transform: 'none' }], { duration: 320 })

export function habitLight(from, color) {
  if (!from || !motionOn().full) return
  const r0 = from.getBoundingClientRect(), p0 = { x: r0.left + r0.width / 2, y: r0.top + r0.height / 2 } // the icon is drawn anew by its stamp: keep the place, not the element
  fx.ring(p0, { color, r: 34, width: 4, life: 340 }); fx.sparkle(p0, { color, n: 8, spread: 30 })
  const hero = seen('[data-hab-hero]') || seen('[data-nav=vault]'); if (!hero) return
  setTimeout(() => fly(p0, hero, '✨', { ms: 620, size: 22, onArrive: () => { fx.glow(hero, { color, r: 34 }); if (hero.dataset.habHero != null) { hero.classList.remove('go'); void hero.offsetWidth; hero.classList.add('go') } else nudge(hero) } }), 240)
}
/** income falls into the money tab, an expense leaves it, a transfer crosses it. No amount is shown again: the toast already says it. */
export function coinTo(kind) {
  if (!motionOn().full) return
  whenClear(() => {
    const nav = seen('[data-nav=money]'); if (!nav) return
    const r = nav.getBoundingClientRect(), c = { x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 }, side = r.top > innerHeight * 0.6 ? { x: c.x + 20, y: c.y - 230 } : { x: c.x + 230, y: c.y - 60 }
    const inn = kind === 'income', out = kind === 'expense', n = inn ? 4 : 2
    for (let i = 0; i < n; i++) setTimeout(() => { const o = { x: side.x + (i - n / 2) * 26, y: side.y - i * 10 }; if (out) fly(c, o, '🪙', { ms: 520, size: 20 }); else fly(o, c, '🪙', { ms: 520, size: 20, onArrive: i === n - 1 ? () => { nudge(nav); fx.sparkle(c, { n: 8, spread: 28 }) } : undefined }) }, i * 90)
    if (out) nudge(nav)
  }, 20)
}
/** gear: the icon flies from the bag to the portrait, then the wearer shines */
export function wearFx(node, color, slot) {
  sfx('pickup'); if (!motionOn().full) return
  whenClear(() => {
    const face = seen('[data-eq-face]') || seen('[data-testid=eq-bag]'); if (!face) return
    const from = (slot && seen(`[data-testid="eq-slot-${slot}"]`)) || seen('[data-testid=eq-grid]') || { x: innerWidth / 2, y: innerHeight * 0.8 }
    fly(from, face, null, { node, ms: 520, onArrive: () => { sfx('shield'); fx.ring(face, { color, r: 74, width: 6 }); fx.spark(face, { n: 20, colors: [color, '#ffffff'], speed: 340 }); floatText(face, 'สวมแล้ว', { color: '#fde047', size: 20 }); nudge(face) } })
  }, 12)
}
