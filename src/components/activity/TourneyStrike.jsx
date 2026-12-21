/**
 * Arena duel: strike the opening (owner 21 Dec 2026: every activity its own play style). After an attack is chosen,
 * the opponent's guard turns around them like a shield wheel with one gap; your blade glints at the top. Strike when
 * the gap passes under the glint: a clean hit adds +1 to an attack that lands (tourney.js OPENING_BONUS). Missing or
 * skipping = the old rules. Lens on: the gap carries a letter/word and three meanings — strike by picking the right
 * one while the gap is under the glint (a real review).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLens } from '../LangLens'
import { lensQuestion, lensGrade } from '../../lib/langLens'
import { useStore } from '../../store'
import { sfx } from '../../lib/sfx'
import { Actor } from '../GameScene'
import { hash } from '../../lib/activities/core'

const vocabNow = () => useStore.getState().items.vocab?.data || {}
const saveVocab = (v) => useStore.getState().put('vocab', { ...vocabNow(), ...v, id: 'vocab' })
/** the guard wheel: angle of the gap (deg, 0 = top) at time t; seeded speed and direction per match/turn */
export function wheelOf(seed, slow = 1) {
  const h = (k) => (hash(`${seed}:${k}`) % 1000) / 1000
  return { start: Math.round(h('a') * 360), dps: (150 + h('s') * 110) / slow * (h('d') < 0.5 ? 1 : -1), gap: 34 }
}
export const gapAt = (w, t) => (((w.start + (w.dps * t) / 1000) % 360) + 360) % 360
/** how far the gap's centre is from the glint at the top (deg) */
export const offTop = (deg) => Math.min(deg, 360 - deg)
export const judgeOpening = (deg, gap) => (offTop(deg) <= gap / 2 ? 'perfect' : null)
export const STRIKE_MS = 4200

export default function TourneyStrike({ seed, npcSprite, moveTh, onDone }) {
  const { lens, pool } = useLens()
  const word = !!(lens.lang && pool.length)
  const w = useMemo(() => wheelOf(seed, word ? 1.6 : 1), [seed, word])
  const q = useMemo(() => { if (!word) return null; const n = lensQuestion(pool, vocabNow()); if (!n) return null; const wr = n.options.filter((o) => o !== n.ans).slice(0, 2); return { ...n, opts: [n.ans, ...wr].sort() } }, [word, pool])
  const [t, setT] = useState(0), [done, setDone] = useState(null)
  const t0 = useRef(0), raf = useRef(0)
  useEffect(() => { t0.current = performance.now(); const tick = (now) => { const tt = now - t0.current; setT(tt); if (tt > STRIKE_MS && !done) { finish(null, 'late'); return } raf.current = requestAnimationFrame(tick) }; raf.current = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf.current) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const deg = gapAt(w, t)
  const finish = (res, why) => { if (done) return; cancelAnimationFrame(raf.current); setDone({ res, why }); sfx(res ? 'crit' : why === 'late' ? 'block' : 'clash'); setTimeout(() => onDone(res), 700) }
  const strike = (opt) => {
    if (done) return
    if (q && opt !== undefined) { const ok = opt === q.ans; saveVocab(lensGrade(vocabNow(), q, ok)); if (!ok) { finish(null, 'word'); return } }
    finish(judgeOpening(deg, w.gap), 'miss')
  }
  useEffect(() => { const on = (e) => { if (!q && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); e.stopPropagation(); strike() } }; window.addEventListener('keydown', on, true); return () => window.removeEventListener('keydown', on, true) })
  const R = 92
  return (
    <div className="duel-strike" data-testid="tourney-strike">
      <div className="forge-top"><b>{moveTh}: ฟันเข้าช่อง!</b><button type="button" className="parry-skip" onClick={() => finish(null, 'skip')} data-testid="strike-skip">ข้าม</button></div>
      <div className="duel-ring-wrap">
        <div className="duel-ring" data-testid="strike-ring" data-deg={Math.round(deg)} data-off={Math.round(offTop(deg))}>
          <svg viewBox="-110 -110 220 220" className="duel-svg">
            <circle r={R} fill="none" stroke="#fde047" strokeWidth="18" opacity="0.9" />
            <circle r={R} fill="none" stroke="#a78bfa" strokeWidth="16" strokeDasharray={`${(2 * Math.PI * R * (360 - w.gap)) / 360} ${(2 * Math.PI * R * w.gap) / 360}`} transform={`rotate(${deg - 90 + w.gap / 2})`} />
            <path d={`M0 ${-R - 22} L-9 ${-R - 40} L9 ${-R - 40} Z`} fill="#fde047" stroke="#000" strokeWidth="2" />
          </svg>
          <div className="duel-npc"><Actor who={npcSprite} size={96} face="left" /></div>
          {q && <b className="duel-word" lang={q.lang} style={{ transform: `translate(-50%,-50%) rotate(${deg}deg) translateY(-${R}px) rotate(${-deg}deg)` }}>{q.show}</b>}
        </div>
        {done && <div className="parry-end" data-testid="strike-end"><b>{done.res ? 'เข้าช่อง! +1' : done.why === 'skip' ? 'ฟันตามปกติ' : 'ติดการ์ด'}</b></div>}
      </div>
      {q ? <div className="parry-keys words">{q.opts.map((o) => <button key={o} type="button" className="parry-key" onPointerDown={(e) => { e.preventDefault(); strike(o) }} data-testid="strike-opt" data-ok={o === q.ans ? 1 : 0}>{o}</button>)}</div>
        : <button type="button" className="haggle-go" onPointerDown={(e) => { e.preventDefault(); strike() }} data-testid="strike-go">ฟัน!</button>}
      <div className="parry-hint">{q ? 'กดความหมายของคำตอนช่องว่างวิ่งมาถึงลูกศรทอง' : 'กดตอนช่องว่างของโล่วิ่งมาอยู่ใต้ลูกศรทอง (Space)'} · เข้าช่อง = ท่าโจมตีที่โดน +1</div>
    </div>
  )
}
