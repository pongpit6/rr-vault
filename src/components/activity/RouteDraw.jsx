/**
 * Guild board: draw the caravan's route (owner 21 Dec 2026: every activity its own play style). Sending a mission
 * opens the map: drag one line from the guild through every waypoint in order to the destination. The mission
 * itself is the board engine's (board.js) and is sent the same whether the route is clean or skipped; a clean route
 * is the guide's moment. Lens on: each waypoint carries a letter/word and the order is called by meaning.
 */
import { useMemo, useRef, useState } from "react"
import { useLens } from '../LangLens'
import { lensQuestion, lensGrade } from '../../lib/langLens'
import { useStore } from '../../store'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'
import { hash } from '../../lib/activities/core'

const vocabNow = () => useStore.getState().items.vocab?.data || {}
const saveVocab = (v) => useStore.getState().put('vocab', { ...vocabNow(), ...v, id: 'vocab' })
export const HIT = 7 // % radius of a waypoint
/** waypoints between the guild (left) and the destination (right), seeded per mission draft */
export function routeOf(seed, n = 4) {
  const h = (i, k) => (hash(`${seed}:${i}:${k}`) % 1000) / 1000
  return Array.from({ length: n }, (_, i) => ({ i, x: 18 + (64 * (i + 0.5)) / n + (h(i, 'x') - 0.5) * 8, y: 18 + h(i, 'y') * 64 }))
}
export const near = (p, w) => Math.hypot(p.x - w.x, p.y - w.y) <= HIT

export default function RouteDraw({ seed, dest, onDone }) {
  const { lens, pool } = useLens()
  const word = !!(lens.lang && pool.length)
  const pts = useMemo(() => routeOf(seed), [seed])
  const qs = useMemo(() => { if (!word) return []; const v = vocabNow(), recent = []; return pts.map(() => { const q = lensQuestion(pool, v, { recent }) || pool[recent.length % pool.length]; recent.push(q.id); return q }) }, [word, pool, pts]) // eslint-disable-line react-hooks/exhaustive-deps
  // with the lens the order is shuffled by the seed and called one by one
  const order = useMemo(() => (word ? [...pts].sort((a, b) => hash(`${seed}:o:${a.i}`) - hash(`${seed}:o:${b.i}`)).map((p) => p.i) : pts.map((p) => p.i)), [word, pts, seed])
  const [line, setLine] = useState([]), [got, setGot] = useState([]), [end, setEnd] = useState(null)
  const box = useRef(null), drawing = useRef(false), reviewed = useRef(new Set())
  const at = (e) => { const r = box.current.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 } }
  const next = order[got.length]
  const reach = (p) => {
    for (const w of pts) {
      if (!near(p, w) || got.includes(w.i)) continue
      const right = w.i === next
      if (word && !reviewed.current.has(w.i)) { reviewed.current.add(w.i); saveVocab(lensGrade(vocabNow(), qs[w.i], right)) }
      if (!right) { if (word) { sfx('error'); drawing.current = false; setLine([]) } continue }
      const g = [...got, w.i]; setGot(g); sfx('place'); fx.sparkle(box.current?.querySelector(`[data-wp="${w.i}"]`), { color: '#fde047', n: 8 })
      if (g.length === pts.length) { drawing.current = false; setEnd('clean'); sfx('win'); setTimeout(() => onDone(true), 1100) }
    }
  }
  const down = (e) => { if (end) return; e.preventDefault(); box.current.setPointerCapture?.(e.pointerId); drawing.current = true; const p = at(e); setLine([p]); reach(p) }
  const move = (e) => { if (!drawing.current || end) return; const p = at(e); setLine((l) => [...l, p]); reach(p) }
  const up = () => { drawing.current = false }
  const call = word && next != null ? qs[next] : null
  return (
    <div className="route-draw" data-testid="route-draw">
      <div className="forge-top"><b>วางเส้นทางคาราวาน → {dest}</b><span className="lq-chip">{got.length}/{pts.length}</span><button type="button" className="parry-skip" onClick={() => onDone(false)} data-testid="route-skip">ส่งเลย</button></div>
      <div className="forge-call">{call ? <>ไกด์: ผ่าน <b>{call.kind === 'char' ? call.ans : `"${call.ans}"`}</b> ต่อไป</> : 'ลากเส้นเดียวผ่านทุกจุดตามลำดับ'}</div>
      <div ref={box} className="route-map" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} data-testid="route-map">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="route-svg">
          <polyline points={line.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#fde047" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="route-end start">🏰 กิลด์</span><span className="route-end goal">🚩 {dest}</span>
        {pts.map((w) => <span key={w.i} data-wp={w.i} className={`route-wp ${got.includes(w.i) ? 'on' : ''} ${!word && w.i === next ? 'next' : ''}`} style={{ left: `${w.x}%`, top: `${w.y}%` }} data-testid="route-wp" data-i={w.i} data-x={w.x.toFixed(1)} data-y={w.y.toFixed(1)} data-order={order.indexOf(w.i)}>
          {word ? <b lang={qs[w.i]?.lang}>{qs[w.i]?.show}</b> : <b>{w.i + 1}</b>}</span>)}
        {end && <div className="parry-end" data-testid="route-end"><b>เส้นทางพร้อม!</b><span>คาราวานออกเดินทาง</span></div>}
      </div>
      <div className="parry-hint">ภารกิจเหมือนเดิมไม่ว่าจะวาดหรือกด "ส่งเลย"</div>
    </div>
  )
}
