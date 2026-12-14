/**
 * Input contract (spec §18.2): one command dispatcher for mouse, keyboard and touch.
 * - Keyboard is scoped to the active board: only when focus is inside it, never in inputs/IME/other modals; key repeat is
 *   ignored for discrete actions. event.code for Space/digits/letters, event.key for Enter/Escape/Arrows.
 * - Discrete actions go through one dispatcher with an actionId guard: a second tap/key on the same action while it is
 *   pending does nothing; a retry reuses the same actionId.
 * - Continuous input (fishing reel) uses useHold: pointer capture, pointerup/cancel/lostcapture/blur/hidden release.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

const typing = (el) => !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))

/** keys: { [codeOrKey]: (e) => void }; root: ref of the board; on = listening (false while a modal owns focus) */
export function useBoardKeys(root, keys, on = true) {
  const ref = useRef(keys); ref.current = keys
  useEffect(() => {
    if (!on) return
    const h = (e) => {
      const el = root.current
      if (!el || !el.contains(document.activeElement) && document.activeElement !== document.body) return
      if (e.isComposing || typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      const fn = ref.current[e.code] || ref.current[e.key]
      if (!fn) return
      if (e.repeat && !fn.repeat) { e.preventDefault(); return }
      e.preventDefault(); fn(e)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [root, on])
}

/** dispatch(actionId, fn): runs fn once per actionId; returns pending ids so buttons can show "กำลังบันทึก" */
export function useDispatcher() {
  const pending = useRef(new Set()), done = useRef(new Set())
  const [, tick] = useState(0)
  const dispatch = useCallback(async (actionId, fn) => {
    if (pending.current.has(actionId) || done.current.has(actionId)) return null
    pending.current.add(actionId); tick((x) => x + 1)
    try { const r = await fn(); done.current.add(actionId); return r } finally { pending.current.delete(actionId); tick((x) => x + 1) }
  }, [])
  return { dispatch, isPending: (id) => pending.current.has(id), anyPending: () => pending.current.size > 0 }
}

/**
 * Hold input for timing games: returns [held, bind] where bind goes on the hold surface. Space can hold too (keyboard).
 * Any interruption (pointercancel, lost capture, window blur, tab hidden) releases and calls onInterrupt (pause).
 */
export function useHold({ onInterrupt, space = true, active = true } = {}) {
  const [held, setHeld] = useState(false)
  const src = useRef(new Set())
  const sync = () => setHeld(src.current.size > 0)
  const release = useCallback((why) => { if (src.current.size) { src.current.clear(); sync() } if (why) onInterrupt?.(why) }, [onInterrupt])
  useEffect(() => {
    if (!active) { release(); return }
    const blur = () => release('blur'), vis = () => document.hidden && release('hidden')
    const down = (e) => { if (!space || e.code !== 'Space' || typing(e.target)) return; e.preventDefault(); if (e.repeat) return; src.current.add('key'); sync() }
    const up = (e) => { if (e.code !== 'Space') return; src.current.delete('key'); sync() }
    window.addEventListener('blur', blur); document.addEventListener('visibilitychange', vis)
    window.addEventListener('keydown', down); window.addEventListener('keyup', up)
    return () => { window.removeEventListener('blur', blur); document.removeEventListener('visibilitychange', vis); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [active, space, release])
  const bind = {
    onPointerDown: (e) => { if (!active) return; e.currentTarget.setPointerCapture?.(e.pointerId); src.current.add(`p${e.pointerId}`); sync() },
    onPointerUp: (e) => { src.current.delete(`p${e.pointerId}`); sync() },
    onPointerCancel: () => release('cancel'),
    onLostPointerCapture: (e) => { src.current.delete(`p${e.pointerId}`); sync() },
    style: { touchAction: 'none' },
  }
  return [held, bind, release]
}
