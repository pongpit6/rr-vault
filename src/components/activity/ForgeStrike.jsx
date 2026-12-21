/**
 * Forge strike on the anvil (lib/activities/forge.js): hot spots glow along the piece one beat at a time; strike
 * each (tap it, or Space / 1–5) while the hammer ring closes. Language lens on: three spots glow at once, each with a
 * letter or word, the smith calls one by its reading/meaning, strike that one (a real review).
 * 3 good strikes of 4 (avg ≥ 0.75) = the command's "perfect" (+1 quality, the old timing bonus); otherwise the base.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import * as FG from '../../lib/activities/forge'
import { useLens } from '../LangLens'
import { lensQuestion, lensGrade } from '../../lib/langLens'
import { useStore } from '../../store'
import { sfx } from '../../lib/sfx'
import { shake } from '../../lib/juice'
import * as fx from '../../lib/fx'

const vocabNow = () => useStore.getState().items.vocab?.data || {}
const saveVocab = (v) => useStore.getState().put('vocab', { ...vocabNow(), ...v, id: 'vocab' })
const HEAT = { cold: '#7f1d1d', ideal: '#f97316', hot: '#fde047' }

export default function ForgeStrike({ run, d, used, alias, heat = 'ideal', onDone, onCancel }) {
  const { lens, pool } = useLens()
  const ready = !lens.lang || pool.length > 0, word = !!(lens.lang && pool.length)
  const beats = useMemo(() => FG.forgeScript(run.seed, d, used, { slow: word ? 1.7 : 1, precision: run.tr?.precision || 0 }), [run.seed, d, used, word]) // eslint-disable-line react-hooks/exhaustive-deps
  // word mode: each beat lights three spots with three different items; one is called
  const qs = useMemo(() => {
    if (!word) return []
    const v = vocabNow(), recent = []
    return beats.map((b) => {
      const q = lensQuestion(pool, v, { recent }) || pool[b.i % pool.length]; recent.push(q.id)
      const others = pool.filter((p) => p.id !== q.id && p.show !== q.show).sort((a, c) => (a.id < c.id ? -1 : 1))
      const o1 = others[(b.i * 7 + 3) % others.length], o2 = others[(b.i * 13 + 11) % others.length]
      const spots = [b.spot, (b.spot + 2) % FG.SPOTS, (b.spot + 4) % FG.SPOTS]
      return { q, lit: [{ spot: spots[0], it: q, right: true }, { spot: spots[1], it: o1 }, { spot: spots[2], it: o2 === o1 ? others[(b.i + 1) % others.length] : o2 }] }
    })
  }, [word, pool, beats]) // eslint-disable-line react-hooks/exhaustive-deps
  const [now, setNow] = useState(0), [grades, setGrades] = useState([]), [pop, setPop] = useState(null), [end, setEnd] = useState(false)
  const t0 = useRef(0), raf = useRef(0), gr = useRef([]), piece = useRef(null), spotEls = useRef([])
  const grade = (g, hitSpot, answered) => {
    const i = gr.current.length; if (i >= beats.length) return
    gr.current = [...gr.current, g]; setGrades(gr.current)
    if (word && answered !== undefined) saveVocab(lensGrade(vocabNow(), qs[i].q, answered))
    const el = spotEls.current[hitSpot ?? beats[i].spot] || piece.current
    if (g === 'miss') { sfx('block'); shake(piece.current, 0.5); setPop({ k: i, t: word ? `${qs[i].q.show} = ${qs[i].q.ans}` : 'พลาด', bad: true }) }
    else {
      sfx(g === 'perfect' ? 'perfect' : 'clash')
      fx.spark(el, { n: g === 'perfect' ? 34 : 20, colors: ['#fde047', '#fb923c', '#ffffff', '#f97316'], speed: g === 'perfect' ? 600 : 440, gravity: 1100, up: 0.65, size: 2.5 })
      fx.glow(el, { color: '#fb923c', r: 50, life: 240 }); if (g === 'perfect') fx.ring(el, { color: '#fde68a', r: 60, flat: 0.5, width: 4 })
      setPop({ k: i, t: g === 'perfect' ? 'เป๊ะ!' : 'ดี!' })
    }
  }
  useEffect(() => {
    if (!ready) return
    t0.current = performance.now()
    const tick = () => {
      const t = performance.now() - t0.current; setNow(t)
      const i = gr.current.length, b = beats[i]
      if (b && t > b.at + FG.LATE_MS) grade('miss', b.spot, word ? false : undefined)
      if (gr.current.length >= beats.length) { setEnd(true); return }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps
  const hit = (spot) => {
    const i = gr.current.length, b = beats[i]; if (!b || end) return
    const t = performance.now() - t0.current; if (t < b.at - b.wind) return
    if (word) { const l = qs[i].lit.find((x) => x.spot === spot); if (!l) return; grade(FG.judge(t - b.at, !!l.right), spot, !!l.right) }
    else grade(FG.judge(t - b.at, spot === b.spot), spot)
  }
  useEffect(() => {
    const on = (e) => {
      const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 }[e.code]
      if (e.code === 'Space' && !word) { e.preventDefault(); e.stopPropagation(); const b = beats[gr.current.length]; if (b) hit(b.spot) }
      else if (n != null) { e.preventDefault(); e.stopPropagation(); hit(n) }
    }
    window.addEventListener('keydown', on, true); return () => window.removeEventListener('keydown', on, true)
  }) // eslint-disable-line react-hooks/exhaustive-deps
  const res = FG.timingOf(grades)
  useEffect(() => { if (!end) return; sfx(res ? 'win' : 'coin'); const t = setTimeout(() => onDone(res), 1100); return () => clearTimeout(t) }, [end]) // eslint-disable-line react-hooks/exhaustive-deps
  const cur = beats[grades.length], show = ready && cur && now >= cur.at - cur.wind, ring = show ? Math.max(0, (cur.at - now) / cur.wind) : 1
  const lit = !show ? [] : word ? qs[grades.length].lit : [{ spot: cur.spot }]
  const call = word && show ? qs[grades.length].q : null
  return (
    <div className="forge-strike" data-testid="forge-strike" data-mode={word ? 'word' : 'spot'}>
      <div className="forge-top"><b>{alias}: ตีบนทั่ง</b><span className="lq-chip">{grades.length}/{beats.length}</span>
        <button type="button" className="parry-skip" onClick={() => onCancel?.()} data-testid="forge-cancel">ยกเลิก</button></div>
      <div className="forge-call" data-testid="forge-call">{!ready ? 'กำลังเตรียมคำ…' : call ? <>ช่างสั่ง: ตี <b>{call.kind === 'char' ? call.ans : `"${call.ans}"`}</b></> : 'ตีจุดที่ร้อนแดง ตอนวงค้อนหดถึงขอบ'}</div>
      <div className="forge-anvil">
        <div ref={piece} className="forge-piece" style={{ '--heat': HEAT[heat] || HEAT.ideal }} data-testid="forge-piece">
          {Array.from({ length: FG.SPOTS }, (_, s) => {
            const L = lit.find((x) => x.spot === s)
            return <button key={s} ref={(el) => { spotEls.current[s] = el }} type="button" className={`forge-spot ${L ? 'hot' : ''}`} onPointerDown={(e) => { e.preventDefault(); hit(s) }} data-testid={`forge-spot-${s}`} data-hot={L ? 1 : 0} data-ok={L?.right || (!word && L) ? 1 : 0}>
              {L && <i className="forge-ring" style={{ transform: `translate(-50%,-50%) scale(${0.6 + ring * 1.5})` }} />}
              {L?.it && <b lang={L.it.lang}>{L.it.show}</b>}
            </button>
          })}
        </div>
        {pop && <div key={pop.k} className={`parry-pop ${pop.bad ? 'bad' : ''}`}>{pop.t}</div>}
        {end && <div className="parry-end" data-testid="forge-end"><b>{res ? 'ตีเป๊ะ! คุณภาพ +1' : 'ตีเสร็จ'}</b><span>ตีได้ {grades.filter((g) => g !== 'miss').length}/{beats.length}</span></div>}
      </div>
      <div className="parry-hint">{word ? 'แตะจุดที่ตรงกับคำที่ช่างสั่ง (หรือกด 1–5)' : 'แตะจุดที่ร้อนแดง หรือกด Space ตอนวงค้อนหดถึงขอบทอง'}</div>
    </div>
  )
}
