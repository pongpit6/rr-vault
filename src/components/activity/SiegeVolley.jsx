/**
 * Kingdom defense: the archers' volley (owner 21 Dec 2026: every activity its own play style). Before the evening
 * subwave lands, the enemies of the most threatened lane charge the wall; tap each one to loose an arrow before it
 * reaches the gate. Hit 80% or more = a clean volley: that lane leaks 1 less (siege.js VOLLEY_SAVE). Less or skip =
 * the old rules. Lens on: every attacker carries a letter or word; the lookout calls one — shoot that one.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLens } from '../LangLens'
import { lensQuestion, lensGrade } from '../../lib/langLens'
import { useStore } from '../../store'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'
import { Actor } from '../GameScene'
import { hash } from '../../lib/activities/core'

const vocabNow = () => useStore.getState().items.vocab?.data || {}
const saveVocab = (v) => useStore.getState().put('vocab', { ...vocabNow(), ...v, id: 'vocab' })
export const CLEAN = 0.8, MARCH_MS = 5200
/** the charge: n attackers, seeded column (10..90 %) and start delay; each walks top → gate in MARCH_MS (×slow) */
export function chargeOf(seed, n, slow = 1) {
  const h = (i, k) => (hash(`${seed}:${i}:${k}`) % 1000) / 1000
  return Array.from({ length: Math.max(4, Math.min(10, n)) }, (_, i) => ({ i, x: 12 + h(i, 'x') * 76, delay: Math.round((i * 650 + h(i, 'd') * 400) * slow), ms: Math.round(MARCH_MS * slow * (0.85 + h(i, 's') * 0.3)) }))
}
export const yAt = (e, t) => (t < e.delay ? null : (t - e.delay) / e.ms) // 0 = top, 1 = at the gate
export const cleanOf = (hits, total) => total > 0 && hits / total >= CLEAN - 1e-9

export default function SiegeVolley({ seed, lane, n, mon, onDone }) {
  const { lens, pool } = useLens()
  const word = !!(lens.lang && pool.length)
  const foes = useMemo(() => chargeOf(seed, n, word ? 1.5 : 1), [seed, n, word])
  const qs = useMemo(() => { if (!word) return []; const v = vocabNow(), recent = []; return foes.map(() => { const q = lensQuestion(pool, v, { recent }) || pool[recent.length % pool.length]; recent.push(q.id); return q }) }, [word, pool, foes]) // eslint-disable-line react-hooks/exhaustive-deps
  const [t, setT] = useState(0), [hit, setHit] = useState([]), [gone, setGone] = useState([]), [end, setEnd] = useState(false)
  const t0 = useRef(0), raf = useRef(0), wall = useRef(null), hitR = useRef([]), goneR = useRef([])
  useEffect(() => {
    t0.current = performance.now()
    const tick = (now) => {
      const tt = now - t0.current; setT(tt)
      for (const e of foes) if (!hitR.current.includes(e.i) && !goneR.current.includes(e.i) && (yAt(e, tt) ?? 0) >= 1) { goneR.current = [...goneR.current, e.i]; setGone(goneR.current); sfx('block'); fx.glow(wall.current, { color: '#ef4444', r: 60, life: 260 }) }
      if (hitR.current.length + goneR.current.length >= foes.length) { setEnd(true); return }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf.current)
  }, [foes]) // eslint-disable-line react-hooks/exhaustive-deps
  const alive = foes.filter((e) => !hit.includes(e.i) && !gone.includes(e.i) && yAt(e, t) != null)
  const called = word ? alive[0] : null
  const shoot = (e, el) => {
    if (end || hitR.current.includes(e.i) || goneR.current.includes(e.i)) return
    if (word) { const right = e.i === called?.i; saveVocab(lensGrade(vocabNow(), qs[e.i], right)); if (!right) { sfx('error'); return } }
    hitR.current = [...hitR.current, e.i]; setHit(hitR.current); sfx('whoosh')
    fx.projectile(wall.current, el, { kind: 'arrow', color: '#fde68a', ms: 220, onHit: () => { fx.spark(el, { n: 12 }); sfx('hit') } })
  }
  const clean = cleanOf(hit.length, foes.length)
  useEffect(() => { if (!end) return; sfx(clean ? 'win' : 'coin'); const t1 = setTimeout(() => onDone(clean), 1200); return () => clearTimeout(t1) }, [end]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="siege-volley" data-testid="siege-volley">
      <div className="forge-top"><b>ยิงสกัด · เลน{lane}</b><span className="lq-chip">{hit.length}/{foes.length}</span><button type="button" className="parry-skip" onClick={() => onDone(false)} data-testid="volley-skip">ข้าม</button></div>
      {word && <div className="forge-call">หอสังเกตการณ์: ยิงตัว <b>{called ? (qs[called.i].kind === 'char' ? qs[called.i].ans : `"${qs[called.i].ans}"`) : '…'}</b></div>}
      <div className="volley-field">
        {alive.map((e) => { const y = yAt(e, t)
          return <button key={e.i} type="button" className="volley-foe" style={{ left: `${e.x}%`, top: `${4 + y * 78}%` }} onPointerDown={(ev) => { ev.preventDefault(); shoot(e, ev.currentTarget) }} data-testid="volley-foe" data-ok={!word || e.i === called?.i ? 1 : 0} data-y={y.toFixed(2)}>
            <Actor who={mon ? `mon:${mon}` : 'mon:slime_g'} size={56} face="left" shadow={false} />{word && <b lang={qs[e.i]?.lang}>{qs[e.i]?.show}</b>}</button> })}
        <div ref={wall} className="volley-wall"><span>ประตูเมือง</span></div>
        {end && <div className="parry-end" data-testid="volley-end"><b>{clean ? 'สกัดได้! รั่วน้อยลง 1' : `ยิงโดน ${hit.length}/${foes.length}`}</b><span>{clean ? 'ยิงแม่นพอ' : 'ต้องโดน 80% ขึ้นไป'}</span></div>}
      </div>
      <div className="parry-hint">{word ? 'แตะศัตรูที่มีคำตรงกับที่หอสังเกตการณ์บอก' : 'แตะศัตรูให้ได้ก่อนถึงประตู'} · โดน 80% = เลนนี้รั่วน้อยลง 1</div>
    </div>
  )
}
