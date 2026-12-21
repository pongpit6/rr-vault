/**
 * Boss parry fight (lib/activities/parry.js): before the raid lands, the boss throws telegraphed attacks from the
 * left, the top or the right; parry with the matching direction when the closing ring hits the gold band.
 * Language lens on: each attack carries a word or letter, and the parry is its meaning (a real review).
 * Keys: ← ↑ → (or A W D, or 1 2 3). The share of parries becomes the raid's skill bonus. Skipping = no bonus.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import * as PV from '../../lib/activities/parry'
import { SKILL_BONUS } from '../../lib/activities/boss'
import { Actor } from '../GameScene'
import { useLens } from '../LangLens'
import { lensQuestion, lensGrade } from '../../lib/langLens'
import { useStore } from '../../store'
import { sfx } from '../../lib/sfx'
import { floatText, shake, flashEl } from '../../lib/juice'
import * as fx from '../../lib/fx'

const ARROW = { L: '◀', U: '▲', R: '▶' }
const POS = { L: { left: '20%', top: '50%' }, U: { left: '50%', top: '17%' }, R: { right: '20%', top: '50%' } }
const vocabNow = () => useStore.getState().items.vocab?.data || {}
const saveVocab = (v) => useStore.getState().put('vocab', { ...vocabNow(), ...v, id: 'vocab' })

export default function ParryFight({ month, d, phase, stance, boss, onDone }) {
  const { lens, pool } = useLens()
  const ready = !lens.lang || pool.length > 0, word = !!(lens.lang && pool.length)
  // reading a word takes longer than seeing an arrow: the word fight is slower
  const script = useMemo(() => PV.parryScript(month, d, phase, stance, word ? 1.8 : 1), [month, d, phase, stance, word])
  // one question per attack, fixed at the start (3 meanings: the right one + 2)
  const qs = useMemo(() => {
    if (!word) return []
    const v = vocabNow(), recent = [], out = []
    for (let i = 0; i < script.length; i++) {
      const q = lensQuestion(pool, v, { recent }) || pool[i % pool.length]
      recent.push(q.id)
      const wrong = (q.options || []).filter((o) => o !== q.ans).slice(0, 2)
      const opts = [q.ans, ...wrong]; const rot = i % 3; out.push({ ...q, opts: [...opts.slice(rot), ...opts.slice(0, rot)] })
    }
    return out
  }, [word, pool, script]) // eslint-disable-line react-hooks/exhaustive-deps
  const [now, setNow] = useState(0), [grades, setGrades] = useState([]), [pop, setPop] = useState(null), [end, setEnd] = useState(false)
  const t0 = useRef(0), raf = useRef(0), box = useRef(null), bossRef = useRef(null), gradesRef = useRef([]), reviewed = useRef(new Set())
  const cur = script[grades.length]
  const grade = (g, ans) => {
    const i = gradesRef.current.length; if (i >= script.length) return
    gradesRef.current = [...gradesRef.current, g]; setGrades(gradesRef.current)
    if (word && qs[i] && ans !== undefined && !reviewed.current.has(qs[i].id)) { reviewed.current.add(qs[i].id); saveVocab(lensGrade(vocabNow(), qs[i], ans === qs[i].ans)) }
    const b = bossRef.current
    if (g === 'miss') { sfx('hurt'); shake(box.current, 0.8); flashEl(box.current, 'rgba(239,68,68,.35)'); setPop({ k: i, t: word && qs[i] ? qs[i].ans : 'โดนตี!', bad: true }) }
    else {
      sfx(g === 'perfect' ? 'perfect' : 'clash'); fx.slash(b, { color: g === 'perfect' ? '#fde047' : '#bae6fd', ang: [-0.6, 0, 0.6][PV.DIRS.indexOf(script[i].dir)] || 0 }); fx.spark(b, { n: g === 'perfect' ? 22 : 12 })
      if (g === 'perfect') fx.ring(b, { color: '#fde68a', r: 90 })
      const streak = [...gradesRef.current].reverse().findIndex((x) => x === 'miss'); const s = streak < 0 ? gradesRef.current.length : streak
      setPop({ k: i, t: g === 'perfect' ? (s > 2 ? `PERFECT ×${s}` : 'PERFECT!') : 'ปัด!' })
      if (s > 0 && s % 3 === 0) { floatText(b, 'สวนกลับ!', { color: '#fde047', size: 24 }); fx.impact(b, { power: 1.4 }); sfx('crit') }
    }
  }
  // the clock: attacks that pass the late window are misses
  useEffect(() => {
    if (!ready) return
    t0.current = performance.now(); sfx('roar')
    const tick = () => {
      const t = performance.now() - t0.current; setNow(t)
      const i = gradesRef.current.length, a = script[i]
      if (a && t > a.at + PV.LATE_MS) grade('miss')
      if (i >= script.length) { setEnd(true); return }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps
  const press = (k) => {
    const i = gradesRef.current.length, a = script[i]; if (!a || end) return
    const t = performance.now() - t0.current
    if (t < a.at - a.wind) return // nothing is coming yet
    const right = word ? k === qs[i]?.ans : k === a.dir
    grade(PV.judge(t - a.at, right), word ? k : undefined)
  }
  useEffect(() => {
    const on = (e) => {
      if (word) { const m = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code]; if (m != null && qs[gradesRef.current.length]) { e.preventDefault(); press(qs[gradesRef.current.length].opts[m]) } return }
      const k = { ArrowLeft: 'L', KeyA: 'L', Digit1: 'L', ArrowUp: 'U', KeyW: 'U', Digit2: 'U', ArrowRight: 'R', KeyD: 'R', Digit3: 'R' }[e.code]
      if (k) { e.preventDefault(); e.stopPropagation(); press(k) }
    }
    window.addEventListener('keydown', on, true); return () => window.removeEventListener('keydown', on, true)
  }) // eslint-disable-line react-hooks/exhaustive-deps
  const sk = PV.skillOf(grades), hits = grades.filter((g) => g !== 'miss').length
  useEffect(() => { if (!end) return; sfx(sk >= 0.8 ? 'win' : 'coin'); const t = setTimeout(() => onDone(sk, grades), 1500); return () => clearTimeout(t) }, [end]) // eslint-disable-line react-hooks/exhaustive-deps
  const show = cur && now >= cur.at - cur.wind, ring = show ? Math.max(0, (cur.at - now) / cur.wind) : 1
  const q = word ? qs[grades.length] : null
  return (
    <div ref={box} className="parry-fight" data-testid="parry-fight" data-mode={word ? 'word' : 'dir'}>
      <div className="parry-top"><b>ปัดท่าบอส!</b><span className="lq-chip">{grades.length}/{script.length}</span><span className="lq-chip lq-chip-gold">ดาเมจ +{Math.round(SKILL_BONUS * sk * 100)}%</span>
        <button type="button" className="parry-skip" onClick={() => onDone(0, [])} data-testid="parry-skip">ข้าม (ไม่มีโบนัส)</button></div>
      <div className="parry-arena">
        {!ready && <div className="parry-end"><b>กำลังเตรียมคำ…</b></div>}
        <div ref={bossRef} className={`parry-boss ${show && ring < 0.35 ? 'winding' : ''}`}>{boss && <Actor who={`mon:${boss.id}`} size={typeof window !== "undefined" && window.innerWidth > 700 && window.innerHeight > 500 ? 230 : 150} face="left" />}</div>
        {show && <div key={cur.i} className={`parry-tell dir-${cur.dir}`} style={POS[cur.dir]} data-testid="parry-tell" data-dir={cur.dir} data-i={cur.i}>
          <i className="parry-ring" style={{ transform: `translate(-50%,-50%) scale(${0.55 + ring * 1.6})`, opacity: 0.35 + (1 - ring) * 0.65 }} />
          <i className="parry-band" />
          <b className="parry-glyph" lang={q?.lang}>{word ? q?.show : ARROW[cur.dir]}</b>
        </div>}
        {pop && <div key={pop.k} className={`parry-pop ${pop.bad ? 'bad' : ''}`} data-testid="parry-pop">{pop.t}</div>}
        {end && <div className="parry-end" data-testid="parry-end"><b>ปัดได้ {hits}/{script.length}</b><span>ดาเมจวันนี้ ×{(1 + SKILL_BONUS * sk).toFixed(2)}</span></div>}
      </div>
      <div className={`parry-keys ${word ? 'words' : ''}`}>
        {word ? (q?.opts || ['', '', '']).map((o, i) => <button key={i} type="button" className="parry-key" onPointerDown={(e) => { e.preventDefault(); press(o) }} data-testid="parry-opt" data-ok={o === q?.ans ? 1 : 0}><small>{i + 1}</small>{o}</button>)
          : PV.DIRS.map((k) => <button key={k} type="button" className="parry-key" onPointerDown={(e) => { e.preventDefault(); press(k) }} data-testid={`parry-${k}`}><small>{PV.DIR_TH[k]}</small>{ARROW[k]}</button>)}
      </div>
      <div className="parry-hint">{word ? 'เลือกความหมายของคำที่บอสฟาดมา ตอนวงแหวนหดถึงขอบทอง' : 'กดทิศที่บอสฟาดมา ตอนวงแหวนหดถึงขอบทอง (← ↑ →)'}</div>
    </div>
  )
}
