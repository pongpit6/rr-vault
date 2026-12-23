/** เวทีตีของ (owner 23 Dec 2026: real game feel): three timed hammer blows, then the piece shows whether it worked. Rules: lib/forge.js. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BLOWS, ZONES, markerAt, judge } from '../lib/forge'
import { motionOn, shake, burst, floatText } from '../lib/juice'
import * as fx from '../lib/fx'
import { sfx } from '../lib/sfx'
import { bestMoment, ageOf } from '../lib/arcade/touch'

const pc = (p) => `${Math.round(Math.min(1, p) * 100)}%`
/**
 * art: the piece · title/goal: words · p: chance before the blows (luck and smith included) · luck: misses so far · step: points a miss adds
 * cost: text · can: enough to try · onTry(points) → { ok, text } (already paid) · colour: of the goal
 */
export default function Forge({ art, title, goal, p, luck = 0, step = 5, cost, can, color = '#fde047', onTry, onClose }) {
  const [ph, setPh] = useState('blow'), [i, setI] = useState(0), [pts, setPts] = useState(0), [hits, setHits] = useState([]), [res, setRes] = useState(null)
  const mark = useRef(null), item = useRef(null), t0 = useRef(performance.now()), pos = useRef(0), busy = useRef(false), timers = useRef([])
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  useEffect(() => {
    if (ph !== 'blow') return
    t0.current = performance.now(); let raf
    const go = (now) => { pos.current = markerAt((now - t0.current) / 1000, i); if (mark.current) mark.current.style.left = `${pos.current * 100}%`; raf = requestAnimationFrame(go) }
    raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf)
  }, [ph, i])
  const finish = useCallback((total) => {
    setPh('wait'); sfx('rumble'); const full = motionOn().full
    later(() => {
      const r = onTry(total); if (!r) { onClose(); return }
      setRes(r); setPh('done')
      const el = item.current; if (!el) return
      if (r.ok) { sfx('levelup'); if (full) { fx.rays(el, { color, r: 260, n: 18, life: 2200 }); fx.ring(el, { color, r: 190, life: 700, width: 10 }); fx.spark(el, { n: 60, colors: [color, '#ffffff', '#fde047'], speed: 720, life: 1100 }) } }
      else { sfx('snap'); shake(el, 2); if (full) { fx.smoke(el, { n: 12 }); fx.debris(el, { n: 12 }) } }
    }, full ? 950 : 250)
  }, [onTry, onClose, color])
  const blow = useCallback((e) => {
    if (ph !== 'blow' || busy.current) return
    const ms = performance.now() - ageOf(e) - t0.current, x = markerAt(bestMoment(ms, (t) => Math.abs(markerAt(t / 1000, i) - 0.5), 60) / 1000, i)
    busy.current = true; const z = judge(x), total = pts + z.add
    setPts(total); setHits((h) => [...h, z.q])
    sfx(z.q === 'perfect' ? 'perfect' : 'clash'); if (z.q === 'perfect') sfx('crit')
    shake(item.current, z.q === 'perfect' ? 1.6 : 0.8); burst(item.current, { n: z.q === 'perfect' ? 30 : z.q === 'good' ? 16 : 7, colors: z.q === 'perfect' ? ['#fde047', '#fff', '#f97316'] : ['#f97316', '#fbbf24'], spread: 110, size: 5 })
    floatText(item.current, z.add ? `${z.th} +${z.add}%` : z.th, { color: z.q === 'perfect' ? '#fde047' : z.q === 'good' ? '#86efac' : '#cbd5e1', size: 24, crit: z.q === 'perfect' })
    later(() => { busy.current = false; if (i + 1 >= BLOWS) finish(total); else setI(i + 1) }, 420)
  }, [ph, i, pts, finish])
  useEffect(() => { const k = (e) => { if (e.key === 'Escape' && ph !== 'wait') onClose(); if ((e.key === ' ' || e.key === 'Enter') && ph === 'blow') { e.preventDefault(); blow(e) } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [blow, ph, onClose])
  const again = () => { setRes(null); setPts(0); setHits([]); setI(0); busy.current = false; setPh('blow') }
  return createPortal(
    <div className="fg" role="dialog" aria-modal="true" aria-label={title} data-ph={ph} data-ok={res ? (res.ok ? 1 : 0) : undefined} data-testid="forge">
      <div className="fg-head"><b>{title}</b><button type="button" onClick={onClose} disabled={ph === 'wait'} aria-label="ปิด" data-testid="forge-close">✕</button></div>
      <div className="fg-stage" style={{ '--g': color, '--h': Math.min(1, hits.length / BLOWS) }}>
        <img className="fg-smith" src="./sprites/npc_smith.png" alt="" draggable="false" />
        <span className="fg-item" ref={item}>{art}</span>
        <img className="fg-anvil" src="./sprites/camp_anvil.png" alt="" draggable="false" />
      </div>
      {ph === 'done' && res ? (
        <div className="fg-panel" aria-live="assertive"><strong className={res.ok ? 'ok' : 'no'} data-testid="forge-result">{res.ok ? 'สำเร็จ!' : 'ยังไม่สำเร็จ'}</strong><p>{res.text}</p>
          {!res.ok && <p className="fg-luck">แรงสะสม +{step}% ครั้งหน้าโอกาส <b>{pc(p)}</b></p>}
          <div className="fg-btns">{(!res.ok || res.more) && <button type="button" className="fg-go" disabled={!can} onClick={again} data-testid="forge-again">{can ? 'ตีต่อ' : 'ของไม่พอตีต่อ'}<small>{cost}</small></button>}<button type="button" onClick={onClose} data-testid="forge-done">เสร็จแล้ว</button></div></div>
      ) : (
        <div className="fg-panel"><p className="fg-goal">{goal}</p>
          <div className="fg-odds"><span>โอกาสตอนนี้</span><b data-testid="forge-odds">{pc(p + pts / 100)}</b><small>{luck > 0 ? `รวมแรงสะสม +${luck * step}%` : 'ลงค้อนตรงจังหวะ เพิ่มได้อีกถึง 6%'}</small></div>
          <div className="fg-bar" aria-hidden="true">{[...ZONES].reverse().map((z) => <i key={z.q} data-q={z.q} style={{ left: `${(0.5 - z.w) * 100}%`, width: `${z.w * 200}%` }} />)}<u ref={mark} /></div>
          <div className="fg-dots" aria-hidden="true">{Array.from({ length: BLOWS }, (_, k) => <i key={k} data-q={hits[k] || ''} />)}</div>
          <button type="button" className="fg-go big" disabled={ph !== 'blow'} onPointerDown={(e) => { e.preventDefault(); blow(e) }} data-testid="forge-blow">{ph === 'wait' ? 'ลุ้น…' : `ลงค้อน ${i + 1}/${BLOWS}`}</button>
          <button type="button" className="fg-skip" style={ph === 'blow' && !hits.length ? undefined : { visibility: 'hidden' }} onClick={() => finish(0)} data-testid="forge-skip">ข้ามจังหวะ ตีเลย · {cost}</button></div>
      )}
    </div>, document.body)
}
