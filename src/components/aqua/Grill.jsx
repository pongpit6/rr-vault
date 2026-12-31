import { useEffect, useRef, useState } from 'react'
import { FishPic } from './Pic'
import { sfx, rise } from '../../lib/sfx'

/** over the fire: turn it when it is golden, twice. The meal is the same however it is turned; the button beside it does it at once */
export function Grill({ fish, line, onDone, onCancel }) {
  const [side, setSide] = useState(0), [word, setWord] = useState(null), [heat, setHeat] = useState(0), t0 = useRef(performance.now()), res = useRef([]), done = useRef(false)
  const finish = () => { if (done.current) return; done.current = true; onDone(res.current) }
  useEffect(() => { let raf = 0; const run = (now) => { setHeat(Math.min(1, (now - t0.current) / 2300)); raf = requestAnimationFrame(run) }; raf = requestAnimationFrame(run); return () => cancelAnimationFrame(raf) }, [])
  const turn = () => {
    if (side > 1 || heat < 0.12) return; const d = Math.abs(heat - 0.66), g = d < 0.1 ? 2 : d < 0.22 ? 1 : 0; res.current.push(g); setWord({ g, k: side, t: ['สุกพอดีคำ', 'GOOD!', 'PERFECT!'][g] }); sfx(g === 2 ? 'perfect' : g ? 'hit' : 'bump'); if (g === 2) rise(6 + side * 4); setSide(side + 1); t0.current = performance.now(); if (side === 1) setTimeout(finish, 900)
  }
  useEffect(() => { if (heat >= 1 && side < 2) turn() }) // nobody can burn it: it is turned by itself
  const c = heat < 0.4 ? '#fca5a5' : heat < 0.56 ? '#fbbf24' : heat < 0.76 ? '#f59e0b' : '#92400e'
  return <div className="grill" data-testid="fish-grill" onPointerDown={(e) => { if (!e.target.closest('button')) turn() }}>
    <b>{side > 1 ? 'เสร็จแล้ว!' : `พลิกตอนเข็มอยู่ในช่องทอง · ด้านที่ ${side + 1}`}</b>
    <div className="gr-bed"><i /><i /><i /><i /><i />{fish.slice(0, 3).map((sp, i) => <span key={i} data-side={side % 2} style={{ filter: `sepia(${Math.min(1, heat * 0.9 + side * 0.25)}) saturate(1.5) brightness(${1.05 - heat * 0.25})` }}><FishPic sp={sp} size={fish.length > 1 ? 96 : 150} /></span>)}{word && <strong key={word.k} data-g={word.g}>{word.t}</strong>}</div>
    <div className="gr-bar"><u /><s style={{ left: `${heat * 100}%`, background: c }} /></div>
    <div className="gr-btns"><button type="button" className="px-btn" onClick={onCancel}>ยกเลิก</button><button type="button" className="px-btn" onClick={finish} data-testid="grill-skip">ทำให้เลย</button><button type="button" className="px-btn ready" onPointerDown={turn} disabled={side > 1} data-testid="grill-turn">พลิก!</button></div><small>{line}</small>
  </div>
}
