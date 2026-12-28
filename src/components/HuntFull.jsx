/* the hunt scene on the whole screen (landscape; rotated when the phone is held upright).
   He can only watch, or lead the hero himself at any moment and let go again. What a fight gives never changes (huntPlay.js). */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from './px'
import FarmScene from './FarmScene'

const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'guard', KeyS: 'guard', KeyL: 'guard', ArrowUp: 'jump', KeyW: 'jump', KeyK: 'jump', Space: 'hit', KeyJ: 'hit', Enter: 'hit' }
export default function HuntFull({ onClose, title, ...scene }) {
  const [vw, setVw] = useState({ w: innerWidth, h: innerHeight }), pad = useRef({ left: false, right: false, guard: false, ev: [] }), stats = useRef(null), [st, setSt] = useState(null)
  const press = (k) => { const P = pad.current; if (k === 'jump' || k === 'hit') P.ev.push(k); else P[k] = true }, lift = (k) => { if (k !== 'jump' && k !== 'hit') pad.current[k] = false }
  useEffect(() => {
    const el = document.documentElement
    ;(async () => {
      try { if (el.requestFullscreen && !document.fullscreenElement) await el.requestFullscreen() } catch { /* not allowed */ }
      try { await screen.orientation?.lock?.('landscape') } catch { /* iPhone and desktop can't lock */ }
    })()
    const on = () => setVw({ w: innerWidth, h: innerHeight })
    const down = (e) => { if (e.key === 'Escape') { close(); return } const k = KEYS[e.code]; if (!k || (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter'))) return; e.preventDefault(); if (!e.repeat) press(k) }, up = (e) => { const k = KEYS[e.code]; if (k) lift(k) }
    const off = () => Object.assign(pad.current, { left: false, right: false, guard: false })
    addEventListener('resize', on); addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', off); screen.orientation?.addEventListener?.('change', on)
    const t = setInterval(() => { const s = stats.current; setSt((o) => (s && (!o || Object.keys(s).some((k) => s[k] !== o[k])) ? { ...s } : o)) }, 250)
    return () => { clearInterval(t); removeEventListener('resize', on); removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', off); screen.orientation?.removeEventListener?.('change', on) }
  }, []) // eslint-disable-line
  const close = async () => {
    try { screen.orientation?.unlock?.() } catch { /* */ }
    try { if (document.fullscreenElement) await document.exitFullscreen() } catch { /* */ }
    onClose()
  }
  const sideways = vw.h > vw.w
  const W = sideways ? vw.h : vw.w, H = sideways ? vw.w : vw.h
  const sw = Math.min(W, Math.round(((H - 48 - 52) * 400) / 180)) // keep the scene's 400×180 shape
  const B = ({ k, children, label }) => <button type="button" className={`hf-b hf-${k}`} aria-label={label} data-testid={`hf-${k}`} onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); press(k) }} onPointerUp={() => lift(k)} onPointerCancel={() => lift(k)} onLostPointerCapture={() => lift(k)} onContextMenu={(e) => e.preventDefault()}>{children}</button>
  return createPortal(
    <div className="fixed inset-0 z-[80] bg-slate-950 keep-day" data-testid="hunt-full">
      <div style={sideways ? { position: 'absolute', width: W, height: H, left: (vw.w - W) / 2, top: (vw.h - H) / 2, transform: 'rotate(90deg)' } : { position: 'absolute', inset: 0 }}>
        <div className="flex items-center gap-2 px-3 h-12 text-white">
          <div className="font-bold flex-1 truncate">{title}</div>
          <div className="hf-st" data-on={st?.on ? 1 : 0} data-testid="hf-state">{st?.on ? <><b>YOU</b> คุณคุมฮีโร่ · COMBO สูงสุด {st.best} · แก้ทาง {st.parry}</> : <><b>AUTO</b> ทีมล่าเอง · แตะปุ่มเพื่อคุมฮีโร่</>}</div>
          <button className="w-11 h-11 grid place-items-center bg-white/10" onClick={close} aria-label="ปิด" data-testid="hunt-full-close"><X size={20} /></button>
        </div>
        <div className="mx-auto" style={{ width: sw }}><FarmScene {...scene} play pad={pad} stats={stats} /></div>
        <div className="hf-pad hf-l">{B({ k: 'left', label: 'ถอย', children: '◀' })}{B({ k: 'right', label: 'เดินหน้า', children: '▶' })}</div>
        <div className="hf-pad hf-r">{B({ k: 'guard', label: 'ยกโล่', children: 'GUARD' })}{B({ k: 'jump', label: 'กระโดด', children: 'JUMP' })}{B({ k: 'hit', label: 'ฟัน', children: 'HIT' })}</div>
        <div className="hf-keys" aria-hidden="true">A D เดิน · J ฟัน · K กระโดด · S ยกโล่</div>
      </div>
    </div>,
    document.body,
  )
}
