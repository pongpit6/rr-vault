/** Town income as coins over the street: tap them all and the day's income is collected (the same rpg.collect as the button). */
import { useEffect, useState } from 'react'
import { Emo } from './px'
import { fly, floatText, rewardPop, burst } from '../lib/juice'
import { sfx } from '../lib/sfx'

const MOST = 5, spot = (i, n) => [((i + 0.5) / n) * 88 + 6, i % 2 ? 44 : 58]
export default function CoinBubbles({ rpg }) {
  const n = rpg.collectReady ? Math.min(MOST, Math.max(3, 2 + rpg.collectDays)) : 0, [got, setGot] = useState([])
  useEffect(() => { if (!rpg.collectReady) setGot([]) }, [rpg.collectReady])
  if (!n) return null
  const each = Math.floor(rpg.collectAmount / n)
  const tap = (e, i) => {
    e.stopPropagation(); if (got.includes(i)) return
    const now = [...got, i], el = e.currentTarget; setGot(now); sfx('coin'); burst(el, { n: 14, spread: 60 }); floatText(el, `+${each}`, { size: 20 })
    const to = document.querySelector('[data-testid=head-fiat]'); if (to) fly(el, to, '🪙', { size: 28 })
    if (now.length === n) setTimeout(() => { const r = rpg.collect(); if (r) rewardPop({ title: 'เก็บรายได้เมือง!', items: [{ k: 'em_fiat', v: `+${r.fiat}` }], sound: 'win' }) }, 350)
  }
  return <div className="cnb" data-testid="town-coins">{Array.from({ length: n }, (_, i) => spot(i, n)).map(([x, y], i) => !got.includes(i) && <button key={i} type="button" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-i * 0.37}s` }} onClick={(e) => tap(e, i)} aria-label={`เก็บเหรียญ ${i + 1} จาก ${n}`}><Emo e="🪙" size={30} /></button>)}</div>
}
