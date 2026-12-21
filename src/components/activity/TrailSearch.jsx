/**
 * Treasure trail: search by lantern (owner 21 Dec 2026: every activity its own play style). Inspecting a place opens a
 * dark scene; move the lantern (drag or move the pointer) to light it and tap the hidden mark. The clue itself is the
 * trail engine's (trail.js), the same whether or not the mark is found, so the deduction stays fair; finding it is the
 * explorer's moment (and with the language lens, the marks are letters/words and the guide names the one to find).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLens } from '../LangLens'
import { lensQuestion, lensGrade } from '../../lib/langLens'
import { useStore } from '../../store'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'
import { hash } from '../../lib/activities/core'

const vocabNow = () => useStore.getState().items.vocab?.data || {}
const saveVocab = (v) => useStore.getState().put('vocab', { ...vocabNow(), ...v, id: 'vocab' })
export const SEARCH_MS = 12000, LIGHT_R = 18 // lantern radius in % of the scene width
/** the marks hidden in the scene: one real (+2 decoys with the lens), seeded per run/day/place */
export function marksOf(seed, n = 1) {
  const h = (i, k) => (hash(`${seed}:${i}:${k}`) % 1000) / 1000
  const out = []
  for (let i = 0; i < n; i++) { let x = 10 + h(i, 'x') * 80, y = 14 + h(i, 'y') * 70; for (const o of out) if (Math.hypot(o.x - x, o.y - y) < 18) { x = (x + 37) % 80 + 10 } out.push({ i, x, y }) }
  return out
}
export const lit = (m, lamp) => !!lamp && Math.hypot(m.x - lamp.x, m.y - lamp.y) <= LIGHT_R

export default function TrailSearch({ seed, place, bg, onDone }) {
  const { lens, pool } = useLens()
  const word = !!(lens.lang && pool.length)
  const marks = useMemo(() => marksOf(seed, word ? 3 : 1), [seed, word])
  const items = useMemo(() => { if (!word) return []; const q = lensQuestion(pool, vocabNow()); if (!q) return []; const others = pool.filter((p) => p.id !== q.id).sort((a, b) => (a.id < b.id ? -1 : 1)); return [q, others[hash(seed) % others.length], others[(hash(seed) >> 3) % others.length]] }, [word, pool, seed])
  const [lamp, setLamp] = useState(null), [t, setT] = useState(0), [found, setFound] = useState(null)
  const box = useRef(null), t0 = useRef(0), raf = useRef(0)
  useEffect(() => { t0.current = performance.now(); const tick = (now) => { const tt = now - t0.current; setT(tt); if (tt > SEARCH_MS) { setFound((f) => f || 'time'); return } raf.current = requestAnimationFrame(tick) }; raf.current = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf.current) }, [])
  useEffect(() => { if (!found) return; cancelAnimationFrame(raf.current); sfx(found === 'yes' ? 'perfect' : 'close'); const t1 = setTimeout(() => onDone(found === 'yes'), 1000); return () => clearTimeout(t1) }, [found]) // eslint-disable-line react-hooks/exhaustive-deps
  const move = (e) => { const r = box.current.getBoundingClientRect(); setLamp({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }) }
  const tap = (m, el) => {
    if (found) return
    if (word) { const right = m.i === 0; saveVocab(lensGrade(vocabNow(), items[0], right)); if (!right) { sfx('error'); setFound('wrong'); return } }
    fx.sparkle(el, { color: '#fde047', n: 16 }); setFound('yes')
  }
  const left = Math.max(0, Math.ceil((SEARCH_MS - t) / 1000))
  return (
    <div className="trail-search" data-testid="trail-search">
      <div className="forge-top"><b>ส่องหาร่องรอย · {place}</b><span className="lq-chip">⏳ {left}</span><button type="button" className="parry-skip" onClick={() => onDone(false)} data-testid="search-skip">ข้าม</button></div>
      {word && items[0] && <div className="forge-call">ไกด์: หาเครื่องหมาย <b>{items[0].kind === 'char' ? items[0].ans : `"${items[0].ans}"`}</b></div>}
      <div ref={box} className="search-scene" style={{ backgroundImage: bg ? `url(${bg})` : undefined }} onPointerMove={move} onPointerDown={move} data-testid="search-scene">
        {marks.map((m) => <button key={m.i} type="button" className={`search-mark ${lit(m, lamp) || found ? 'seen' : ''}`} style={{ left: `${m.x}%`, top: `${m.y}%` }} onPointerDown={(e) => { e.stopPropagation(); if (lit(m, lamp)) tap(m, e.currentTarget) }} data-testid="search-mark" data-ok={m.i === 0 ? 1 : 0} data-x={m.x.toFixed(1)} data-y={m.y.toFixed(1)}>
          {word && items[m.i] ? <b lang={items[m.i].lang}>{items[m.i].show}</b> : <b>✦</b>}</button>)}
        <i className="search-dark" style={{ '--lx': `${lamp?.x ?? -50}%`, '--ly': `${lamp?.y ?? -50}%` }} />
        {found && <div className="parry-end" data-testid="search-end"><b>{found === 'yes' ? 'พบร่องรอย!' : found === 'wrong' ? 'ไม่ใช่อันนี้' : 'หมดเวลา'}</b><span>เบาะแสของจุดนี้บันทึกในสมุดแล้ว</span></div>}
      </div>
      <div className="parry-hint">ลากหรือขยับตะเกียงส่องในความมืด แล้วแตะเครื่องหมายที่ส่องเจอ · เบาะแสได้เหมือนเดิมเสมอ</div>
    </div>
  )
}
