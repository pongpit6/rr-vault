/**
 * The team on one board (owner 25 Dec 2026: "just let me drag and drop"): four places on top, everybody else below. Drag with the
 * mouse, or hold a moment and drag with a finger, so a list can still be scrolled. Place on place = they change places, somebody new
 * on a place = he takes it, a place dragged down = he goes home. A plain tap still opens him.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { sfx } from '../../lib/sfx'

/** the new order after a drop; null = nothing to change. to = place number or 'home' */
export function dropped(team, id, to, max = 4, min = 1) {
  const from = team.indexOf(id), l = [...team]
  if (to === 'home') return from >= 0 && l.length > min ? l.filter((x) => x !== id) : null
  if (from >= 0) { const t = Math.min(to, l.length - 1); if (t === from) return null; [l[from], l[t]] = [l[t], l[from]]; return l }
  if (to >= l.length) return l.length < max ? [...l, id] : null
  l[to] = id; return l
}
export default function TeamBoard({ team, pool, max = 4, min = 1, tile, sprite, onChange, onTap, names, foot = null }) {
  const [drag, setDrag] = useState(null), at = useRef(null), box = useRef(null), cb = useRef({}); cb.current = { team, onChange, onTap }
  useEffect(() => {
    const el = box.current, over = (x, y) => { const t = document.elementFromPoint(x, y)?.closest?.('[data-place],[data-home]'); return !t || !el.contains(t) ? null : t.dataset.place != null ? +t.dataset.place : 'home' }
    const start = () => { const a = at.current; if (!a) return; a.on = true; sfx('tap'); navigator.vibrate?.(12); setDrag({ id: a.id, x: a.x, y: a.y, to: null }) }
    const down = (e) => { const t = e.target.closest?.('[data-mon]'); if (!t || e.button > 0 || at.current) return; at.current = { id: t.dataset.mon, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, p: e.pointerId, touch: e.pointerType !== 'mouse', hold: e.pointerType !== 'mouse' ? setTimeout(start, 180) : 0 } }
    const move = (e) => { const a = at.current; if (!a || a.p !== e.pointerId) return; a.x = e.clientX; a.y = e.clientY; const d = Math.hypot(a.x - a.x0, a.y - a.y0); if (!a.on) { if (a.touch) { if (d > 10) { clearTimeout(a.hold); at.current = null } } else if (d > 6) start(); return } setDrag({ id: a.id, x: a.x, y: a.y, to: over(a.x, a.y) }) }
    const end = (e) => { const a = at.current; if (!a || a.p !== e.pointerId) return; clearTimeout(a.hold); at.current = null; setDrag(null); if (!a.on) return; el.dataset.just = '1'; setTimeout(() => { delete el.dataset.just }, 60); const to = over(a.x, a.y), l = to == null || e.type === 'pointercancel' ? null : dropped(cb.current.team, a.id, to, max, min); if (l) { cb.current.onChange(l); sfx('place') } else if (to != null) sfx('click') }
    const still = (e) => { if (at.current?.on) e.preventDefault() } // the page does not scroll under a dragged one
    el.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end); el.addEventListener('touchmove', still, { passive: false }); el.addEventListener('contextmenu', still)
    return () => { clearTimeout(at.current?.hold); el.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); el.removeEventListener('touchmove', still); el.removeEventListener('contextmenu', still) }
  }, [max, min])
  const tap = (id) => { if (!box.current?.dataset.just) onTap(id) }
  const mon = (id, extra = {}) => ({ 'data-mon': id, draggable: false, onDragStart: (e) => e.preventDefault(), onClick: () => tap(id), 'data-lift': drag?.id === id ? 1 : 0, ...extra })
  return <div className="tb" ref={box} data-dragging={drag ? 1 : 0} data-testid="team-board">
    <div className="tb-team">{Array.from({ length: max }, (_, i) => { const id = team[i]; return <div key={i} className="tb-place" data-place={i} data-over={drag && drag.to === i ? 1 : 0} data-testid={`rg-slot-${i}`} onClick={() => (id ? tap(id) : onTap(null))}><small>คนที่ {i + 1}</small>{id ? <button type="button" {...mon(id, { onClick: (e) => { e.stopPropagation(); tap(id) } })}>{tile(id, true)}</button> : <span className="empty">{drag ? 'วางตรงนี้' : 'ว่าง'}</span>}</div> })}</div>
    <p className="tb-how"><span className="mouse">ลากไปวางในช่องได้เลย</span><span className="touch">กดค้างแล้วลากไปวางในช่อง</span> · ลากสลับลำดับได้ · {team.length > min ? 'ลากลงมาเพื่อพัก' : 'ต้องเหลือในทีมอย่างน้อย 1'}</p>
    {foot}
    <div className="tb-pool" data-home data-over={drag?.to === 'home' ? 1 : 0}>{pool.map((id) => <button key={id} type="button" className={team.includes(id) ? 'on' : ''} data-testid={`rg-mon-${id}`} {...mon(id)}>{tile(id, false)}{team.includes(id) && <em>คนที่ {team.indexOf(id) + 1}</em>}</button>)}</div>
    {drag && createPortal(<img className="tb-ghost" src={`./sprites/${sprite(drag.id)}.png`} alt={names?.(drag.id) || ''} style={{ left: drag.x, top: drag.y }} />, document.body)}
  </div>
}
