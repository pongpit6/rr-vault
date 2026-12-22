/** An area's side job (V42's three hand games): repeat the lights, stop the needle, turn the arrows. No time limit, no penalty. */
import { useEffect, useRef, useState } from 'react'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'

const HOW = ['จำลำดับไฟ แล้วแตะตาม', 'แตะให้เข็มหยุดในแถบสีทอง 3 ครั้ง', 'หมุนลูกศรทั้งสามให้ชี้ขวา']

export default function AreaTask({ area, index, first, onDone, onClose }) {
  const type = index % 3
  const [ok, setOk] = useState(false), [miss, setMiss] = useState(0)
  const win = () => { if (ok) return; setOk(true); sfx('win'); onDone() }
  const bad = () => { sfx('error'); setMiss((m) => m + 1) }
  return (
    <div className="dg-sheet" role="dialog" aria-label={area.questData.title} data-testid="dg-task" data-type={type}>
      <div className="dg-sheet-in">
        <div className="dg-sheet-head"><div><b>{area.questData.title}</b><small className="dg-muted">{area.questData.objective}</small></div><button type="button" className="dg-close" onClick={onClose} aria-label="ปิด">✕</button></div>
        {!ok ? <><p className="dg-muted">{HOW[type]}</p>
          {type === 0 && <Lights seq={area.pattern} onWin={win} onBad={bad} miss={miss} />}
          {type === 1 && <Needle onWin={win} onBad={bad} miss={miss} />}
          {type === 2 && <Arrows start={area.pattern} onWin={win} />}</>
          : <div className="dg-empty" data-testid="dg-task-done"><b>{first ? 'สำเร็จ! เศษแสง +8' : 'ทำได้อีกครั้ง'}</b><span>{area.payoff}</span><button type="button" className="dg-btn gold" onClick={onClose} data-testid="dg-task-close">เดินทางต่อ</button></div>}
      </div>
    </div>
  )
}

function Lights({ seq, onWin, onBad, miss }) {
  const [on, setOn] = useState(-1), [n, setN] = useState(0), [show, setShow] = useState(0)
  const ready = on === -1
  useEffect(() => {
    let i = 0, off
    const t = setInterval(() => { if (i >= seq.length) { clearInterval(t); setOn(-1); return } setOn(seq[i]); sfx('tap'); off = setTimeout(() => setOn(-2), 420); i++ }, 640)
    setOn(-2); setN(0)
    return () => { clearInterval(t); clearTimeout(off) }
  }, [seq, show])
  const tap = (i, e) => { if (!ready) return; if (i !== seq[n]) { onBad(); return } sfx('place'); fx.sparkle(e.currentTarget, { color: '#67e8f9', n: 8 }); if (n + 1 === seq.length) onWin(); else setN(n + 1) }
  return <><div className="dg-lights">{[0, 1, 2].map((i) => <button key={i} type="button" className={on === i ? 'on' : ''} onClick={(e) => tap(i, e)} data-testid="dg-light">{i + 1}</button>)}</div>
    <p className="dg-muted">{ready ? `ตาคุณ ${n}/${seq.length}` : 'ดูลำดับไฟ…'}{miss >= 2 ? ` · คำใบ้ ${seq.map((x) => x + 1).join(' → ')}` : ''}</p><button type="button" className="dg-btn sm" onClick={() => setShow(show + 1)}>ดูซ้ำ</button></>
}

function Needle({ onWin, onBad, miss }) {
  const pos = useRef(0), el = useRef(null), [n, setN] = useState(0)
  const zone = [28, 72, 50][n], half = Math.min(22, 9 + miss * 3)
  useEffect(() => { let raf; const t0 = performance.now(), go = (t) => { pos.current = 50 + 46 * Math.sin((t - t0) / 520); if (el.current) el.current.style.left = `${pos.current}%`; raf = requestAnimationFrame(go) }; raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf) }, [])
  const stop = () => { if (Math.abs(pos.current - zone) > half) { onBad(); return } sfx('hit'); fx.sparkle(el.current, { n: 10 }); if (n === 2) onWin(); else setN(n + 1) }
  return <><button type="button" className="dg-needle" onClick={stop} data-testid="dg-needle" data-zone={zone}><i className="z" style={{ left: `${zone - half}%`, width: `${half * 2}%` }} /><i className="n" ref={el} /></button><p className="dg-muted">{n}/3 · แตะที่แถบเพื่อหยุดเข็ม</p></>
}

function Arrows({ start, onWin }) {
  const [rot, setRot] = useState(() => start.slice(0, 3).map((x) => x + 1))
  const turn = (i) => { sfx('place'); const r = rot.map((v, j) => (j === i ? (v + 1) % 4 : v)); setRot(r); if (r.every((v) => v === 0)) onWin() }
  return <div className="dg-lights">{rot.map((v, i) => <button key={i} type="button" className={v === 0 ? 'on' : ''} onClick={() => turn(i)} data-testid="dg-arrow" data-v={v}><span style={{ display: 'inline-block', transform: `rotate(${v * 90}deg)`, transition: 'transform .15s' }}>➜</span></button>)}</div>
}
