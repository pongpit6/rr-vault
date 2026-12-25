/* One big card that turns all the way round (ply2d). Used only where a single card is looked at; hands, table and lists stay flat. */
import { useGrowIn } from '../lib/pageFx'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const RW = 216, RH = 304 // the stage of lib/duel/cardCanvas.js
const still = () => { try { return matchMedia('(prefers-reduced-motion:reduce)').matches } catch { return false } }
const cache = new Map() // a few finished cards, newest last
async function build(face) {
  const m = await import('../lib/duel/cardCanvas')
  if (cache.has(face.key)) return { m, ...cache.get(face.key) }
  const ly = await m.cardLayers(face), it = { ly, flat: m.flat(ly), vol: null }
  cache.set(face.key, it); if (cache.size > 6) cache.delete(cache.keys().next().value)
  return { m, ...it }
}

/** face = duelFace(card) or albumFace(monster). onTap = a tap without dragging */
export function Card3D({ face, width = 220, onTap, flipKey = 0, testid = 'card-3d' }) {
  const ref = useRef(null), api = useRef(null), [ready, setReady] = useState(false)
  const key = face.key
  useEffect(() => {
    const cv = ref.current; if (!cv) return
    let live = true, raf = 0, st = null, vol = null, m = null, yaw = 0, goal = null, spin = 0, drag = null, rest = 0, last = 0, seen = true, shown = 0, done = false
    const calm = still(), g = cv.getContext('2d'), scale = () => { const r = window.devicePixelRatio || 1; cv.width = Math.round(width * r); cv.height = Math.round(width * RH / RW * r) }
    scale(); setReady(false)
    const blit = (src, x, y, w, h) => { g.imageSmoothingEnabled = false; g.clearRect(0, 0, cv.width, cv.height); if (face.glow) { g.shadowColor = face.set === 'b' ? 'rgba(244,160,255,.9)' : 'rgba(120,240,255,.85)'; g.shadowBlur = cv.width * .045 } g.drawImage(src, x, y, w, h); g.shadowBlur = 0 }
    const flatDraw = (c) => { const k = cv.width / RW; blit(c, 4 * k, 8 * k, 208 * k, 280 * k) }
    const tick = (t) => {
      raf = requestAnimationFrame(tick); const dt = Math.min(.05, (t - last) / 1000); last = t
      if (!vol || !seen || document.hidden) return
      let busy = !!drag || goal != null
      if (goal != null) { const d = goal - yaw; yaw += d * Math.min(1, dt * 9); if (Math.abs(d) < .01) { yaw = goal; goal = null; rest = t } }
      else if (!drag && spin) { yaw += spin * dt; spin *= Math.exp(-dt * 1.6); if (Math.abs(spin) < .4) { spin = 0; goal = Math.round(yaw / Math.PI) * Math.PI } busy = true }
      const sway = calm || busy ? 0 : Math.sin((t - rest) / 900) * .5 * Math.exp((rest - t) / 2600) // let go, the card sways and comes to rest facing you, so the text is easy to read
      const still3 = Math.abs(sway) < .004; if (!busy && (t - shown < 32 || (still3 && done && !(face.shine && !calm)))) return
      done = still3 && !busy
      shown = t; st.draw(vol, yaw + (still3 ? 0 : sway), t, face.shine && !calm); blit(st.canvas, 0, 0, cv.width, cv.height)
      if (!cv.dataset.on) { cv.dataset.on = '1' } cv.dataset.yaw = (yaw + sway).toFixed(2)
    }
    build(face).then((r) => {
      if (!live) return
      m = r.m; flatDraw(r.flat); setReady(true)
      setTimeout(() => { if (!live) return; try { st = m.cardStage(); const it = cache.get(key); vol = it?.vol || m.cardVolume(r.ly, face.set); if (it) it.vol = vol; rest = performance.now(); raf = requestAnimationFrame(tick) } catch { /* the flat card stays */ } }, 30)
    }).catch(() => {})
    const down = (e) => { drag = { x: e.clientX, y: yaw, x0: e.clientX, t: e.timeStamp, v: 0, far: 0 }; goal = null; spin = 0; try { cv.setPointerCapture(e.pointerId) } catch { /* old browser */ } }
    const move = (e) => { if (!drag) return; const n = drag.y + (e.clientX - drag.x0) * 2.6 / width; drag.v = (n - yaw) / Math.max(.008, (e.timeStamp - drag.t) / 1000); drag.t = e.timeStamp; drag.far = Math.max(drag.far, Math.abs(e.clientX - drag.x0)); yaw = n }
    const up = (e) => { if (!drag) return; const d = drag; drag = null; rest = performance.now(); if (d.far < 6) { if (e.type === 'pointerup') api.current?.tap?.(); return } if (Math.abs(d.v) > 3) spin = Math.max(-14, Math.min(14, d.v)); else goal = Math.round(yaw / Math.PI) * Math.PI }
    const keyd = (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); spin = 0; goal = (goal ?? yaw) + (e.key === 'ArrowLeft' ? -.5 : .5) } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); api.current?.tap?.() } }
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('keydown', keyd)
    const io = new IntersectionObserver((e) => { seen = e[0].isIntersecting }); io.observe(cv)
    api.current = { ...api.current, flip: () => { spin = 0; goal = (Math.round((goal ?? yaw) / Math.PI) + 1) * Math.PI } }
    return () => { live = false; cancelAnimationFrame(raf); io.disconnect(); cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); cv.removeEventListener('keydown', keyd) }
  }, [key, width]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { api.current = { ...api.current, tap: onTap } }, [onTap])
  useEffect(() => { if (flipKey) api.current?.flip?.() }, [flipKey])
  return <canvas ref={ref} tabIndex={0} role="img" aria-label={`การ์ด${face.name} ลากซ้ายขวาเพื่อหมุนดู`} data-testid={testid} data-ready={ready ? 1 : 0} className="block mx-auto select-none" style={{ width, height: Math.round(width * RH / RW), touchAction: 'pan-y', cursor: 'grab', imageRendering: 'pixelated' }} />
}

/** the big card with everything about it: card on the left, details and buttons on the right (an upright phone: details under the card) */
export function CardFocus({ face, onClose, children, testid = 'card-focus', closeTestid = 'focus-close' }) {
  const fit = () => {
    const W = window.innerWidth, H = window.innerHeight, wide = W > H * 1.05 || W >= 860
    return { wide, w: Math.round(wide ? Math.min((H - 96) * RW / RH, W * .44, 560) : Math.min(W * .82, H * .47 * RW / RH)) }
  }
  const [flip, setFlip] = useState(0), [v, setV] = useState(fit), shut = useRef(onClose), grow = useRef(null)
  useGrowIn(grow)
  useEffect(() => { shut.current = onClose })
  useEffect(() => {
    const on = () => setV(fit()), k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); shut.current() } }
    window.addEventListener('resize', on); window.addEventListener('keydown', k, true)
    return () => { window.removeEventListener('resize', on); window.removeEventListener('keydown', k, true) }
  }, [])
  const out = (e) => { if (e.target === e.currentTarget) onClose() }
  return createPortal(
    <div className={`keep-day fixed inset-0 z-[130] flex items-center justify-center select-none ${v.wide ? 'gap-6 p-4' : 'flex-col gap-2 p-2'}`} style={{ background: 'radial-gradient(ellipse at 40% 42%, #43306bf5, #100c1bfa 70%)' }} onClick={out} role="dialog" aria-label={`การ์ด${face.name}`} data-testid={testid}>
      <div ref={grow} className="shrink-0 text-center" onClick={out}>
        <Card3D face={face} width={v.w} flipKey={flip} onTap={() => setFlip((x) => x + 1)} testid="card-big" />
        <div className="text-[12px] text-white/75 mt-1">ลากเพื่อหมุน · แตะเพื่อพลิก</div>
      </div>
      <div className={`relative bg-amber-50 text-slate-900 border-2 border-slate-900 rounded-lg overflow-y-auto min-h-0 ${v.wide ? 'p-4 max-h-full' : 'p-3 w-full max-w-[520px]'}`} style={v.wide ? { width: Math.min(460, (window.innerWidth - v.w - 64) / Math.max(1, Math.min(1.35, window.innerWidth / 1400))), maxHeight: 'calc(100vh - 48px)', zoom: Math.max(1, Math.min(1.35, window.innerWidth / 1400)) } : undefined}>
        <button type="button" className="sticky top-0 float-right z-10 px-btn min-w-[44px] min-h-[44px] justify-center text-[16px]" onClick={onClose} data-testid={closeTestid} aria-label="ปิด">✕</button>
        {children}
      </div>
    </div>, document.body)
}
