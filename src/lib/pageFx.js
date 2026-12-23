/**
 * Moving about the app (owner 23 Dec 2026): a page slides in from the side its tab lies on, and a sheet or a big card grows out of
 * the spot that was touched. Short, once, and never in the way: nothing waits for it, and it is off with the motion setting.
 */
import { useLayoutEffect, useRef } from 'react'
import { motionOn } from './juice'

let tap = null
if (typeof window !== 'undefined') window.addEventListener('pointerdown', (e) => { tap = { x: e.clientX, y: e.clientY, t: performance.now() } }, true)
/** where the finger was, if this follows from a touch just now */
export const lastTap = () => (tap && performance.now() - tap.t < 900 ? tap : null)

/** key changes → the element slides in. index: the tab's place in its row (a higher one comes from the right); null = rises */
export function usePageIn(ref, key, index = null, pick = null) {
  const was = useRef({ key, index })
  useLayoutEffect(() => {
    const o = was.current; was.current = { key, index }
    if (o.key === key || !motionOn().full) return
    const el = pick ? ref.current?.querySelector(pick) : ref.current; if (!el?.animate) return
    const d = index == null || o.index == null || index < 0 || o.index < 0 || index === o.index ? 0 : index > o.index ? 1 : -1
    el.getAnimations?.().forEach((a) => a.id === 'page' && a.cancel())
    const a = el.animate([{ opacity: 0.15, transform: d ? `translateX(${d * 26}px)` : 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 230, easing: 'cubic-bezier(.2,.8,.3,1)' }); a.id = 'page'
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
}
/** a panel grows out of the touched spot; without a touch (a link, the keyboard) it keeps its own entrance */
export function useGrowIn(ref, open = true) {
  useLayoutEffect(() => {
    const el = ref.current, p = lastTap(); if (!open || !el?.animate || !p || !motionOn().full) return
    const r = el.getBoundingClientRect(); if (!r.width) return
    el.style.animation = 'none'
    const b = el.getBoundingClientRect(), dx = p.x - (b.left + b.width / 2), dy = p.y - (b.top + b.height / 2)
    el.animate([{ opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(.16)` }, { opacity: 1, offset: 0.4 }, { opacity: 1, transform: 'none' }], { duration: 270, easing: 'cubic-bezier(.2,.85,.25,1)' })
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
}
/** Android Chrome can buzz; iPhones cannot, and there the switch is not shown */
export const canBuzz = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && !!window.matchMedia?.('(pointer: coarse)').matches
