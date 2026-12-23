/* A target's bar (savings goal, debt): it starts from where you last saw it and grows to where it is now, so money put in is
 * something you watch arrive. Only the ratio is remembered, on this device. The figures beside it never wait. */
import { useEffect, useRef, useState } from 'react'
import { motionOn } from '../lib/juice'
import { whenClear, moment } from '../lib/moments'
import * as fx from '../lib/fx'

const K = 'lq:bar:', read = (id) => { try { const v = localStorage.getItem(K + id); return v == null ? null : +v } catch { return null } }, write = (id, v) => { try { localStorage.setItem(K + id, String(v)) } catch { /* private window */ } }
export default function GrowBar({ id, ratio, color, done = false, name = '', height = 10 }) {
  const to = Math.max(0, Math.min(1, ratio || 0)), [w, setW] = useState(() => { const o = read(id); return o == null || o > to ? to : o }), tip = useRef(null)
  useEffect(() => {
    let live = true; const was = read(id)
    whenClear(() => {
      if (!live) return
      setW(to); write(id, to)
      if (was == null || to <= was + 0.0005) return
      setTimeout(() => { if (live && tip.current && motionOn().full) { fx.sparkle(tip.current, { color, n: 10, spread: 34 }); fx.glow(tip.current, { color, r: 26 }) } }, 850)
      if (done && was < 1) moment({ kind: 'goal', key: `goal:${id}`, e: '🏆', name: name || 'เป้าหมาย', sub: 'เก็บครบตามที่ตั้งใจไว้แล้ว' })
    })
    return () => { live = false }
  }, [id, to, done]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="rounded-full bg-slate-100 overflow-hidden" style={{ height }} role="progressbar" aria-valuenow={Math.round(to * 100)} aria-valuemin={0} aria-valuemax={100} data-testid="grow-bar">
    <div className="h-full rounded-full relative" style={{ width: `${w * 100}%`, background: color, transition: motionOn().full ? 'width .85s cubic-bezier(.3,.8,.3,1)' : 'none' }}><i ref={tip} className="absolute right-0 top-0 h-full w-px" /></div>
  </div>
}
