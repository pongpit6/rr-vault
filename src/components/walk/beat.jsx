/**
 * The beat of a fight, made for one thumb (owner 30 Dec 2026: "ต้องกดที่ตัวมอน … UI ออกแบบมาสำหรับ Mobile ได้ไม่ดี … ยังไม่เร้าใจ", tried out first, "โอเคเอาแบบนี้แหละ").
 * While a blow is on its way the whole panel is one button and any place on the screen counts. Two marks run together on the bar above the thumb.
 * It always runs on the real clock: ×2 makes everything else faster, never this. The press that chose the move does not count.
 */
import { useEffect, useRef } from 'react'
import { motionOn } from '../../lib/juice'
/** [ms to the blow, ± PERFECT, ± GOOD] */
export const BEATS = { base: [480, 55, 130], skill: [620, 60, 145], song: [760, 75, 170], light: [580, 60, 145], heavy: [850, 70, 165], boss: [1050, 75, 180] }
const LAG = 35 // a screen shows a picture and takes a touch a little late
export const TAPS = { normal: ['ปกติ', 'ช่วง PERFECT และ GOOD ตามปกติ'], wide: ['ช่วงกว้าง', 'ช่วงกดกว้างขึ้นครึ่งหนึ่ง'], off: ['ไม่ใช้จังหวะ', 'ทุกท่าออกผลปกติเอง ไม่ต้องกด'] }
export const tapMode = () => { try { const v = globalThis.localStorage.getItem('wk_tap'); return TAPS[v] ? v : 'normal' } catch { return 'normal' } }
export const setTapMode = (v) => { try { globalThis.localStorage.setItem('wk_tap', v) } catch { /* private window */ } }

/** one blow at a time. go() → 0 missed, 1 GOOD, 2 PERFECT. o.told(grade, side) comes the moment it is decided, long before the blow lands (owner 31 Dec 2026: "มันดูไม่ออก … ว่าเรากดดีไม่ดี เพราะเราต้องโฟกัสที่เกจ"); side -1 = too early, 1 = too late, u = where the marks stood at the press by the same clock as the grade, 1 = in the middle */
export function makeJudge() {
  const J = { on: null, last: 0 }
  J.go = (kind, hold = false, o = {}) => new Promise((done) => {
    const [ms, p0, g0] = BEATS[kind], k = tapMode() === 'wide' ? 1.5 : 1, b = { ms, p: p0 * k, g: g0 * k, hold, t0: globalThis.performance.now(), s: null, r: null, ...o }; J.on = b; b.tell = (g, side = 1, u = 1 + (b.g + LAG) / b.ms) => { if (b.said) return; b.said = 1; b.told?.(g, side, u) }
    let raf = 0; const end = (r) => { if (J.on !== b) return; J.on = null; globalThis.cancelAnimationFrame(raf); done(r) }; b.end = end
    const f = () => {
      const now = globalThis.performance.now(), e = now - b.t0
      if (hold) { const h = b.s == null ? 0 : now - b.s; if (b.r != null) return end(b.r); if ((b.s != null && h > ms + b.g + 160) || (b.s == null && e > 3600)) { b.tell(0, 1); return end(0) } }
      else if (e >= ms + (b.r == null ? b.g + LAG : 0)) { b.tell(0, 1); return end(Math.max(0, b.r || 0)) }
      raf = globalThis.requestAnimationFrame(f)
    }; raf = globalThis.requestAnimationFrame(f)
  })
  const grade = (d, b) => (Math.abs(d) <= b.p ? 2 : Math.abs(d) <= b.g ? 1 : d < 0 ? -1 : 0)
  J.down = (t = globalThis.performance.now(), id = 0) => { const b = J.on; if (!b || b.r != null) return; if (b.hold) { if (b.s == null) { b.s = t; b.id = id; b.held?.() } } else { b.r = grade(t - b.t0 - LAG - b.ms, b); b.tell(Math.max(0, b.r), t - b.t0 - LAG < b.ms ? -1 : 1, (t - b.t0 - LAG) / b.ms) } }
  /** only the finger that holds may let go; a touch taken away by the phone is a miss, not a shot */
  J.up = (t = globalThis.performance.now(), id = 0, lost = false) => { const b = J.on; if (b?.hold && b.s != null && b.r == null && b.id === id) { const q = lost ? 0 : grade(t - b.s - b.ms, b); b.r = Math.max(0, q); b.tell(b.r, t - b.s < b.ms ? -1 : 1, (t - b.s) / b.ms) } }
  J.stop = () => J.on?.end(0)
  /** 0 to 1 and a little over: how near the marks are */
  J.at = () => { const b = J.on; return !b ? null : (b.hold ? (b.s == null ? 0 : globalThis.performance.now() - b.s) : globalThis.performance.now() - b.t0) / b.ms }
  return J
}
/** the pad: colour and word say what to do, the bar when */
export function Pad({ judge, pad }) {
  const l = useRef(null), r = useRef(null), w = useRef(null)
  useEffect(() => { let id; const f = () => { const u = judge.at(), b = judge.on; if (u != null && l.current) { const x = Math.min(50, u * 50); l.current.style.left = `${x}%`; r.current.style.left = `${100 - x}%`; if (w.current && b.hold) w.current.textContent = b.s == null ? 'กดค้าง' : 'ปล่อย!' } id = globalThis.requestAnimationFrame(f) }; id = globalThis.requestAnimationFrame(f); return () => globalThis.cancelAnimationFrame(id) }, [judge, pad])
  const [ms, p, g] = BEATS[pad.kind], k = tapMode() === 'wide' ? 1.5 : 1
  return <div className="wk-pad" data-k={pad.k} data-testid="walk-pad"><div className="bar"><i style={{ width: `${(g * k / ms) * 100}%` }} /><i className="p" style={{ width: `${(p * k / ms) * 100}%` }} /><b ref={l} /><b ref={r} style={{ left: '100%' }} /></div><div className="say"><b ref={w}>{pad.hold ? 'กดค้าง' : pad.say}</b><small>{pad.sub}</small></div></div>
}

/** how the press was, at the thumb, where his eyes are: colour, word, the marks frozen where he pressed. It outlives the pad and never holds up the fight */
export const SHOWN = 520
export function Stamp({ at }) {
  const [ms, p, g] = BEATS[at.kind], k = tapMode() === 'wide' ? 1.5 : 1, x = Math.max(0, Math.min(94, at.u * 50)) // past the middle they have crossed: too late
  return <div className="wk-stamp" data-g={at.g} data-testid="walk-stamp" aria-live="polite"><div className="bar"><i style={{ width: `${(g * k / ms) * 100}%` }} /><i className="p" style={{ width: `${(p * k / ms) * 100}%` }} /><b style={{ left: `${x}%` }} /><b style={{ left: `${100 - x}%` }} /></div><div className="say"><b>{at.g === 2 ? 'PERFECT' : at.g ? 'GOOD' : at.side < 0 ? 'เร็วไป' : 'ช้าไป'}</b></div></div>
}
/** the whole screen takes the knock: hard for PERFECT, light for GOOD, none for a miss. Android phones shake in the hand too, iPhone browsers cannot */
export function kick(el, g) {
  const n = [0, 3, 7][g]; if (!n || !motionOn().full) return; const f = (x, y) => ({ transform: `translate(${x}px, ${y}px)` })
  el?.animate?.([f(0, 0), f(-n, n), f(n, -n * 0.6), f(-n * 0.5, n * 0.3), f(0, 0)], { duration: g === 2 ? 260 : 150, easing: 'ease-out' }); try { globalThis.navigator.vibrate?.(g === 2 ? 28 : 10) } catch { /* not allowed */ }
}
