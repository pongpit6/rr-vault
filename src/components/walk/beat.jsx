/**
 * The beat of a fight, made for one thumb (owner 30 Dec 2026: "ต้องกดที่ตัวมอน … UI ออกแบบมาสำหรับ Mobile ได้ไม่ดี … ยังไม่เร้าใจ", tried out first, "โอเคเอาแบบนี้แหละ").
 * While a blow is on its way the whole panel is one button and any place on the screen counts. Two marks run together on the bar above the thumb.
 * It always runs on the real clock: ×2 makes everything else faster, never this. The press that chose the move does not count.
 */
import { useEffect, useRef } from 'react'
/** [ms to the blow, ± PERFECT, ± GOOD] */
export const BEATS = { base: [480, 55, 130], skill: [620, 60, 145], song: [760, 75, 170], light: [580, 60, 145], heavy: [850, 70, 165], boss: [1050, 75, 180] }
const LAG = 35 // a screen shows a picture and takes a touch a little late
export const TAPS = { normal: ['ปกติ', 'ช่วง PERFECT และ GOOD ตามปกติ'], wide: ['ช่วงกว้าง', 'ช่วงกดกว้างขึ้นครึ่งหนึ่ง'], off: ['ไม่ใช้จังหวะ', 'ทุกท่าออกผลปกติเอง ไม่ต้องกด'] }
export const tapMode = () => { try { const v = localStorage.getItem('wk_tap'); return TAPS[v] ? v : 'normal' } catch { return 'normal' } }
export const setTapMode = (v) => { try { localStorage.setItem('wk_tap', v) } catch { /* private window */ } }

/** one blow at a time. go() → 0 missed, 1 GOOD, 2 PERFECT; early = told at once */
export function makeJudge() {
  const J = { on: null, last: 0 }
  J.go = (kind, hold = false, o = {}) => new Promise((done) => {
    const [ms, p0, g0] = BEATS[kind], k = tapMode() === 'wide' ? 1.5 : 1, b = { ms, p: p0 * k, g: g0 * k, hold, t0: performance.now(), s: null, r: null, ...o }; J.on = b
    let raf = 0; const end = (r) => { if (J.on !== b) return; J.on = null; cancelAnimationFrame(raf); done(r) }; b.end = end
    const f = () => {
      const now = performance.now(), e = now - b.t0
      if (hold) { const h = b.s == null ? 0 : now - b.s; if (b.r != null) return end(b.r); if (b.s != null && h > ms + b.g + 160) return end(0); if (b.s == null && e > 3600) return end(0) }
      else if (e >= ms + (b.r == null ? b.g + LAG : 0)) return end(Math.max(0, b.r || 0))
      raf = requestAnimationFrame(f)
    }; raf = requestAnimationFrame(f)
  })
  const grade = (d, b) => (Math.abs(d) <= b.p ? 2 : Math.abs(d) <= b.g ? 1 : d < 0 ? -1 : 0)
  J.down = (t = performance.now(), id = 0) => { const b = J.on; if (!b || b.r != null) return; if (b.hold) { if (b.s == null) { b.s = t; b.id = id; b.held?.() } } else { b.r = grade(t - b.t0 - LAG - b.ms, b); if (b.r < 0) b.early?.() } }
  /** only the finger that holds may let go; a touch taken away by the phone is a miss, not a shot */
  J.up = (t = performance.now(), id = 0, lost = false) => { const b = J.on; if (b?.hold && b.s != null && b.r == null && b.id === id) b.r = lost ? 0 : Math.max(0, grade(t - b.s - b.ms, b)) }
  J.stop = () => J.on?.end(0)
  /** 0 to 1 and a little over: how near the marks are */
  J.at = () => { const b = J.on; return !b ? null : (b.hold ? (b.s == null ? 0 : performance.now() - b.s) : performance.now() - b.t0) / b.ms }
  return J
}
/** the pad: colour and word say what to do, the bar when */
export function Pad({ judge, pad }) {
  const l = useRef(null), r = useRef(null), w = useRef(null)
  useEffect(() => { let id; const f = () => { const u = judge.at(), b = judge.on; if (u != null && l.current) { const x = Math.min(50, u * 50); l.current.style.left = `${x}%`; r.current.style.left = `${100 - x}%`; if (w.current && b.hold) w.current.textContent = b.s == null ? 'กดค้าง' : 'ปล่อย!' } id = requestAnimationFrame(f) }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id) }, [judge, pad])
  const [ms, p, g] = BEATS[pad.kind], k = tapMode() === 'wide' ? 1.5 : 1
  return <div className="wk-pad" data-k={pad.k} data-testid="walk-pad"><div className="bar"><i style={{ width: `${(g * k / ms) * 100}%` }} /><i className="p" style={{ width: `${(p * k / ms) * 100}%` }} /><b ref={l} /><b ref={r} style={{ left: '100%' }} /></div><div className="say"><b ref={w}>{pad.hold ? 'กดค้าง' : pad.say}</b><small>{pad.sub}</small></div></div>
}
