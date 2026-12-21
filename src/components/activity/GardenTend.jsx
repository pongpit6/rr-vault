/**
 * Garden: tend the plot by hand (owner 21 Dec 2026: every activity its own play style). A cozy garden: the care
 * action always happens (plants never die, garden.js rules and quality unchanged); the hands-on part is the fun.
 * - pest: bugs scurry over the leaves; catch them (tap) before they hide. Lens on: each bug carries a letter or word;
 *   catch the one the gardener calls (a real review).
 * - water: hold to pour; let go when the soil line reaches the blue band (a splash of sparkles when it is right).
 * Other care actions apply at once, as before.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLens } from '../LangLens'
import { lensQuestion, lensGrade } from '../../lib/langLens'
import { useStore } from '../../store'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'
import { hash } from '../../lib/activities/core'
import { Emo } from '../px'

const vocabNow = () => useStore.getState().items.vocab?.data || {}
const saveVocab = (v) => useStore.getState().put('vocab', { ...vocabNow(), ...v, id: 'vocab' })
export const BUGS = 5, BUG_MS = 6500
/** bug paths: seeded start/end points (0..100 %) and speed */
export function bugPaths(seed) {
  return Array.from({ length: BUGS }, (_, i) => { const h = (k) => (hash(`${seed}:${i}:${k}`) % 1000) / 1000
    return { i, x0: 8 + h('x0') * 84, y0: 10 + h('y0') * 70, x1: 8 + h('x1') * 84, y1: 10 + h('y1') * 70, delay: Math.round(h('d') * 1400), ms: 2600 + Math.round(h('s') * 1800) } })
}
/** where a bug is at time t (ms) — it walks there and back, hiding once its time is up */
export function bugAt(b, t) {
  if (t < b.delay || t > b.delay + b.ms * 2) return null
  const u = ((t - b.delay) % (b.ms * 2)) / b.ms, f = u <= 1 ? u : 2 - u
  return { x: b.x0 + (b.x1 - b.x0) * f, y: b.y0 + (b.y1 - b.y0) * f }
}
/** the water band: pour level 0..1, the right band for one +1 step */
export const POUR_BAND = [0.62, 0.82]

export default function GardenTend({ kind, seed, herbName, onDone }) {
  const { lens, pool } = useLens()
  const word = kind === 'pest' && !!(lens.lang && pool.length)
  const paths = useMemo(() => bugPaths(seed), [seed])
  const qs = useMemo(() => { if (!word) return []; const v = vocabNow(), recent = []; return paths.map(() => { const q = lensQuestion(pool, v, { recent }) || pool[recent.length % pool.length]; recent.push(q.id); return q }) }, [word, pool, paths]) // eslint-disable-line react-hooks/exhaustive-deps
  const [t, setT] = useState(0), [caught, setCaught] = useState([]), [end, setEnd] = useState(false), [level, setLevel] = useState(0), [pouring, setPouring] = useState(false)
  const t0 = useRef(0), raf = useRef(0), box = useRef(null), lvl = useRef(0), pour = useRef(false)
  const callIdx = word ? paths.findIndex((b) => !caught.includes(b.i)) : -1
  useEffect(() => {
    t0.current = performance.now()
    const tick = (now) => {
      const tt = now - t0.current; setT(tt)
      if (kind === 'water' && pour.current) { lvl.current = Math.min(1, lvl.current + 0.012); setLevel(lvl.current) }
      if (kind === 'pest' && tt > BUG_MS + 1400) { setEnd(true); return }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf.current)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (kind === 'pest' && caught.length >= BUGS) setEnd(true) }, [caught, kind])
  useEffect(() => { if (!end) return; const t1 = setTimeout(() => onDone(), 900); return () => clearTimeout(t1) }, [end]) // eslint-disable-line react-hooks/exhaustive-deps
  const catchBug = (b, el) => {
    if (end || caught.includes(b.i)) return
    if (word) { const right = b.i === paths[callIdx]?.i; saveVocab(lensGrade(vocabNow(), qs[b.i], right)); if (!right) { sfx('error'); return } }
    sfx('pickup'); fx.sparkle(el, { color: '#86efac', n: 10 }); setCaught((c) => [...c, b.i])
  }
  const release = () => {
    if (!pour.current) return; pour.current = false; setPouring(false)
    const good = lvl.current >= POUR_BAND[0] && lvl.current <= POUR_BAND[1]
    sfx(good ? 'perfect' : 'plop'); if (good) fx.sparkle(box.current, { color: '#7dd3fc', n: 16 }); setEnd(true)
  }
  const call = word && callIdx >= 0 ? qs[paths[callIdx].i] : null
  return (
    <div ref={box} className="garden-tend" data-testid="garden-tend" data-kind={kind}>
      <div className="forge-top"><b>{kind === 'pest' ? `จับแมลง · ${herbName}` : `รดน้ำ · ${herbName}`}</b>
        {kind === 'pest' && <span className="lq-chip">{caught.length}/{BUGS}</span>}
        <button type="button" className="parry-skip" onClick={() => onDone()} data-testid="tend-skip">ข้าม</button></div>
      {kind === 'pest' && <div className="forge-call">{call ? <>คนสวนบอก: จับตัว <b>{call.kind === 'char' ? call.ans : `"${call.ans}"`}</b></> : 'แตะจับแมลงก่อนมันมุดหนี'}</div>}
      <div className="tend-plot">
        <i className="tend-plant" />
        {kind === 'pest' && paths.map((b) => { const at = bugAt(b, t); if (!at || caught.includes(b.i)) return null
          return <button key={b.i} type="button" className="tend-bug" style={{ left: `${at.x}%`, top: `${at.y}%` }} onPointerDown={(e) => { e.preventDefault(); catchBug(b, e.currentTarget) }} data-testid="tend-bug" data-ok={!word || b.i === paths[callIdx]?.i ? 1 : 0}>
            <Emo e="🐞" size={30} />{word && <b lang={qs[b.i]?.lang}>{qs[b.i]?.show}</b>}</button> })}
        {kind === 'water' && <div className="tend-soil"><i className="tend-band" style={{ bottom: `${POUR_BAND[0] * 100}%`, height: `${(POUR_BAND[1] - POUR_BAND[0]) * 100}%` }} /><i className="tend-water" style={{ height: `${level * 100}%` }} data-testid="tend-level" data-level={level.toFixed(2)} /></div>}
        {end && <div className="parry-end" data-testid="tend-end"><b>{kind === 'pest' ? (caught.length >= BUGS ? 'จับหมดแปลง!' : `จับได้ ${caught.length}/${BUGS}`) : level >= POUR_BAND[0] && level <= POUR_BAND[1] ? 'รดพอดี!' : 'รดน้ำแล้ว'}</b><span>ดูแลแปลงแล้ว</span></div>}
      </div>
      {kind === 'water' && !end && <button type="button" className={`haggle-go ${pouring ? 'brightness-125' : ''}`} onPointerDown={(e) => { e.preventDefault(); pour.current = true; setPouring(true); sfx('splash') }} onPointerUp={release} onPointerLeave={release} data-testid="tend-pour">กดค้างเพื่อรด</button>}
      <div className="parry-hint">{kind === 'pest' ? (word ? 'แตะแมลงที่มีคำตรงกับที่คนสวนบอก' : 'แตะแมลงให้ครบก่อนหมดเวลา') : 'กดค้างแล้วปล่อยตอนน้ำถึงแถบฟ้า'} · ผลการดูแลเหมือนเดิมเสมอ</div>
    </div>
  )
}
