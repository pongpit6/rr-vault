/**
 * Merchant: read the buyer (owner 21 Dec 2026: every activity its own play style). The price needle sweeps between
 * the lowest and highest ask; the buyer's face follows it a beat late — 😄 well under what they'd pay, 🙂 just under,
 * 🤔 a little over, 😠 far over. Tap "เสนอ!" to lock the price; the offer then goes through the normal rules
 * (tycoon.js act 'offer'), so prices, patience and the weekly premium cap are unchanged.
 * Language lens on: the buyer chats in the language between sweeps; picking the meaning keeps them in a good mood
 * (the needle slows down for one sweep) and is a real review.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLens } from '../LangLens'
import { lensQuestion, lensGrade } from '../../lib/langLens'
import { useStore } from '../../store'
import { sfx } from '../../lib/sfx'
import { Actor } from '../GameScene'
import { Emo } from '../px'
import { Dots } from '../Dots'

const vocabNow = () => useStore.getState().items.vocab?.data || {}
const saveVocab = (v) => v !== vocabNow() && useStore.getState().put('vocab', { ...vocabNow(), ...v, id: 'vocab' })
/** the face for a price, as a pure function (tests): relative to what the buyer would pay */
export function moodOf(price, willing) {
  const r = price / Math.max(1, willing)
  return r <= 0.93 ? 'glad' : r <= 1 ? 'ok' : r <= 1.05 ? 'think' : 'angry'
}
const FACE = { glad: '😄', ok: '🙂', think: '🤔', angry: '😠' }
const SAY = { glad: 'ถูกจัง!', ok: 'ก็พอได้นะ', think: 'อืม…', angry: 'แพงไป!' }
/** needle position 0..1 at time t (ping-pong), period ms */
export const sweep = (t, period) => 1 - Math.abs(((t / period) % 2) - 1)

export default function HaggleRead({ deal, buyer, onOffer, onClose }) {
  const { lens, pool } = useLens()
  const word = !!(lens.lang && lens.act && pool.length > 1), asked = useRef(false)
  const steps = useMemo(() => { const out = []; for (let p = deal.minAsk; p <= deal.maxAsk; p += deal.step) out.push(p); if (out.at(-1) !== deal.maxAsk) out.push(deal.maxAsk); return out }, [deal])
  const [t, setT] = useState(0), [calm, setCalm] = useState(0), [q, setQ] = useState(null), [locked, setLocked] = useState(null)
  const t0 = useRef(0), raf = useRef(0), lag = useRef([]), recent = useRef([])
  const period = calm > 0 ? 2600 : 1500
  // the word is asked first and the needle waits for it: reading and timing never at the same moment (owner 23 Dec 2026)
  const wait = !!q
  useEffect(() => { if (wait) return; t0.current = performance.now(); const tick = (now) => { setT(now - t0.current); raf.current = requestAnimationFrame(tick) }; raf.current = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf.current) }, [wait])
  useEffect(() => { if (word && !asked.current) { asked.current = true; const n = lensQuestion(pool, vocabNow(), { recent: recent.current }); if (n) { const wrong = n.options.filter((o) => o !== n.ans).slice(0, 2); setQ({ ...n, opts: [n.ans, ...wrong].sort() }) } } }, [word, pool])
  const pos = locked != null ? locked : sweep(t, period), idx = Math.round(pos * (steps.length - 1)), price = steps[idx]
  // the face reads the price 0.25 s ago: you see where the needle was, not where it is
  lag.current.push([t, price]); while (lag.current.length > 2 && lag.current[1][0] < t - 250) lag.current.shift()
  const seen = lag.current[0]?.[1] ?? price, mood = moodOf(seen, deal.willing)
  const lock = () => { if (locked != null || wait) return; setLocked(pos); sfx('place'); setTimeout(() => onOffer(price), 450) }
  const answer = (o) => { const ok = o === q.ans; saveVocab(lensGrade(vocabNow(), q, ok)); recent.current.push(q.id); sfx(ok ? 'coin' : 'error'); if (ok) setCalm(1); setQ(null) }
  useEffect(() => { if (calm && t > 2600 * 2) setCalm(0) }, [t, calm])
  useEffect(() => { const on = (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); lock() } }; window.addEventListener('keydown', on, true); return () => window.removeEventListener('keydown', on, true) })
  return (
    <div className="haggle" data-testid="haggle">
      <div className="forge-top"><b>อ่านใจลูกค้า</b><button type="button" className="parry-skip" onClick={onClose} data-testid="haggle-close">ใช้ราคาที่ตั้งไว้</button></div>
      <div className="haggle-stage">
        <div className="haggle-buyer"><Actor who={buyer.sprite} size={120} face="left" /><div className={`haggle-face mood-${mood}`} data-testid="haggle-face" data-mood={mood}><Emo e={FACE[mood]} size={54} /><small>{SAY[mood]}</small></div></div>
        {word && q && !locked && <div className="haggle-talk" data-testid="haggle-talk"><b lang={q.rev ? undefined : q.lang}>“{q.show}”</b><div className="flex gap-1.5 justify-center flex-wrap">{q.opts.map((o) => <button key={o} type="button" className="lens-opt !min-h-[44px] !text-[14px]" onClick={() => answer(o)} data-testid="haggle-opt" data-ok={o === q.ans ? 1 : 0}>{o}</button>)}</div></div>}
      </div>
      <div className="haggle-bar" data-testid="haggle-bar">
        <i className="haggle-needle" style={{ left: `${pos * 100}%` }} />
        <span className="haggle-min">{deal.minAsk}</span><span className="haggle-max">{deal.maxAsk}</span>
      </div>
      <div className="haggle-price" data-testid="haggle-price">{price}<small> FIAT</small></div>
      <button type="button" className="haggle-go" onPointerDown={(e) => { e.preventDefault(); lock() }} data-testid="haggle-go">{locked != null ? 'เสนอแล้ว…' : 'เสนอ!'}</button>
      <div className="parry-hint"><Dots>ดูสีหน้าลูกค้า แล้วกดตอนเข็มอยู่ช่วงที่เขายิ้ม (สีหน้าจะช้ากว่าเข็มนิดหนึ่ง) · บน PC กด Space{word ? ' · ตอบคำที่ลูกค้าพูดก่อน ถูกแล้วเข็มจะเดินช้าลง' : ''}</Dots></div>
    </div>
  )
}
