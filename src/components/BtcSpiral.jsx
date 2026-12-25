/** วงก้นหอย BTC รอบ 4 ปี (lib/btcSpiral.js): tap or slide on the line for a day, pick one cycle, or replay the years. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { PHASES, phaseOf, cycleName, spiralOf, turningPoints, sameMoment, outerPrice, radiusOf, pickAt, gapColor, turnAt } from '../lib/btcSpiral'
import { dLabel } from './PowerLawChart'
import { Emo } from './px'
import { Dots } from './Dots'

const pc = (v, d = 0) => `${v >= 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(d)}%`
export default function BtcSpiral({ hist, price, now, M, lots = [], privacy }) {
  const box = useRef(null), cv = useRef(null), raf = useRef(0)
  const [W, setW] = useState(340), [only, setOnly] = useState(null), [pick, setPick] = useState(null), [upto, setUpto] = useState(null)
  const day = Math.floor(now), cents = price ? Math.round(price / 50) * 50 : null // redraw for a real move, not for every tick
  const rows = useMemo(() => spiralOf(hist, cents, day), [hist, cents, day])
  const marks = useMemo(() => turningPoints(rows), [rows]), hi = useMemo(() => outerPrice(rows), [rows]), same = useMemo(() => sameMoment(rows), [rows])
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.min(640, Math.round(e.contentRect.width))))); ro.observe(el); return () => ro.disconnect() }, [!rows.length]) // the box appears only once the history has loaded
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  const C = W / 2, R = C - (W < 420 ? 36 : 46), xy = (t, r) => { const a = (t % 1) * 2 * Math.PI; return [C + Math.sin(a) * r * R, C - Math.cos(a) * r * R] }
  const last = rows[rows.length - 1], n = upto ?? rows.length

  useEffect(() => {
    const c = cv.current; if (!c || !rows.length) return
    const q = Math.min(3, window.devicePixelRatio || 1); c.width = W * q; c.height = W * q
    const g = c.getContext('2d'); g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, W); g.lineCap = 'round'
    const cur = Math.floor(last.t), step = 3
    for (const pass of [0, 1]) for (let i = step; i < n; i += step) {
      const a = rows[i - step], b = rows[i], k = Math.floor(b.t), hot = only == null ? k === cur : k === only; if ((pass === 1) !== hot) continue
      const A = xy(a.t, radiusOf(a.p, hi)), B = xy(b.t, radiusOf(b.p, hi))
      g.globalAlpha = hot ? 1 : only == null ? 0.78 : 0.16; g.lineWidth = hot ? (W < 420 ? 4.2 : 5) : (W < 420 ? 2.6 : 3.2); g.strokeStyle = gapColor(b.z); g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke()
    }
    g.globalAlpha = 1; const end = rows[Math.max(0, n - 1)]
    const dot = (t, p, r, fill, ring, dim) => { const [x, y] = xy(t, radiusOf(p, hi)); g.globalAlpha = dim ? 0.25 : 1; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); g.lineWidth = 1.4; g.strokeStyle = ring; g.stroke(); g.globalAlpha = 1 }
    for (const m of marks) if (m.d <= end.d) dot(m.t, m.p, 4.4, m.kind === 'top' ? '#16a34a' : '#be123c', '#fff', only != null && Math.floor(m.t) !== only)
    for (const l of lots) if (l.d <= end.d) dot(turnAt(l.d), l.usd, 3.2, '#f59e0b', '#1c1009', only != null && Math.floor(turnAt(l.d)) !== only)
    if (only == null || only === Math.floor(end.t)) { const [x, y] = xy(end.t, radiusOf(end.p, hi)); g.globalAlpha = 0.3; g.fillStyle = '#fde047'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); dot(end.t, end.p, 6, '#fde047', '#0b1020') }
  }, [rows, n, only, W, marks, lots.length, hi]) // eslint-disable-line

  if (hist?.length && now - hist[hist.length - 1][0] > 30) return <div className="spiral-wait">ราคาช่วงหลังยังโหลดไม่ได้ ลองใหม่เมื่อมีอินเทอร์เน็ต</div>
  if (!rows.length) return <div className="spiral-wait">กำลังโหลดราคาย้อนหลัง…</div>
  const play = () => {
    cancelAnimationFrame(raf.current); if (upto != null) { setUpto(null); return }
    setOnly(null); setPick(null); const t0 = performance.now(), from = 200, len = 7000
    const f = (t) => { const u = Math.min(1, (t - t0) / len); if (u >= 1) { setUpto(null); return } setUpto(Math.round(from + (rows.length - from) * u)); raf.current = requestAnimationFrame(f) }
    raf.current = requestAnimationFrame(f)
  }
  const at = (e) => { const r = box.current.getBoundingClientRect(), k = W / r.width, x = (e.clientX - r.left) * k - C, y = (e.clientY - r.top) * k - C; const a = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1; setPick(pickAt(rows, a, Math.hypot(x, y) / R, hi, only)) }
  const end = rows[n - 1], S = pick || end, P = PHASES.indexOf(phaseOf(S.t)), arc = [xy(P / 16, 1), xy((P + 1) / 16, 1)], cycles = Array.from({ length: Math.min(4, Math.floor(last.t) + 1) }, (_, i) => Math.floor(last.t) - i)
  const pp = pick && xy(pick.t, radiusOf(pick.p, hi))
  return <div className="spiral" data-testid="btc-spiral" data-phase={phaseOf(last.t)}>
    <div className="spiral-pick" role="group" aria-label="เลือกรอบ"><button type="button" aria-pressed={only == null} onClick={() => { setOnly(null); setPick(null) }}>ทุกรอบ</button>{cycles.map((k) => <button key={k} type="button" aria-pressed={only === k} onClick={() => { setOnly(k); setPick(null) }} data-testid={`spiral-c${k}`}>{cycleName(k)}</button>)}</div>
    <div className="spiral-cols">
      <div ref={box} className="spiral-box" style={{ height: W }} onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); at(e) }} onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && at(e)} onPointerLeave={(e) => e.pointerType === 'mouse' && setPick(null)}>
        <svg viewBox={`0 0 ${W} ${W}`} width={W} height={W} role="img" aria-label={`ก้นหอยราคา Bitcoin ตอนนี้อยู่ช่วง${phaseOf(last.t)}`}>
          <path d={`M${C},${C}L${arc[0]}A${R},${R} 0 0 1 ${arc[1]}Z`} fill="#fde047" fillOpacity=".13" />
          {[1, 10, 100, 1e3, 1e4, 1e5, 1e6].map((v) => <circle key={v} cx={C} cy={C} r={radiusOf(v, hi) * R} fill="none" stroke="#334155" strokeOpacity=".6" strokeWidth=".8" />)}
          {[0, 1, 2, 3].map((i) => { const p = xy(i / 4, 1); return <line key={i} x1={C} y1={C} x2={p[0]} y2={p[1]} stroke="#475569" strokeOpacity=".55" strokeWidth=".8" /> })}
          <circle cx={C} cy={C} r={R + 3} fill="none" stroke="#475569" />
          {PHASES.map((p, i) => { const m = (i + 0.5) / 16, t = xy(m, 1 + (W < 420 ? 17 : 21) / R), deg = m * 360, on = i === P, a = xy(i / 16, 1 + 3 / R), b = xy(i / 16, 1 + 9 / R); return <g key={p}><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#64748b" /><text x={t[0]} y={t[1]} fill={on ? '#fde047' : '#a9b8d4'} fontSize={(on ? 13.5 : 11.5) + (W > 420 ? 1.5 : 0)} fontWeight={on ? 900 : 600} textAnchor="middle" dominantBaseline="middle" transform={`rotate(${deg > 90 && deg < 270 ? deg + 180 : deg},${t})`}>{p}</text></g> })}
        </svg>
        <canvas ref={cv} style={{ width: W, height: W }} />
        <svg viewBox={`0 0 ${W} ${W}`} width={W} height={W} className="top" aria-hidden="true">
          {[1, 100, 1e4, 1e6].map((v) => <text key={v} x={C + 3} y={C + radiusOf(v, hi) * R - 3} fontSize="9.5" fill="#cbd5e1" stroke="#0b1020" strokeWidth="2.6" paintOrder="stroke">${v >= 1e6 ? '1M' : v >= 1e3 ? `${v / 1e3}k` : v}</text>)}
          {pp && <><line x1={C} y1={C} x2={pp[0]} y2={pp[1]} stroke="#fff" strokeOpacity=".35" /><circle cx={pp[0]} cy={pp[1]} r="7" fill="none" stroke="#fff" strokeWidth="2.4" /></>}
        </svg>
      </div>
      <div className="spiral-side">
        <div className="spiral-key"><span>ต่ำกว่าต้นทุน</span><i /><span>สูงกว่าต้นทุน</span></div>
        <div className="spiral-read" data-testid="spiral-read"><div><small>{pick || upto != null ? dLabel(S.d) : 'วันนี้'}</small><b className="hot">{phaseOf(S.t)}</b></div><div><small>ราคา</small><b>{M(S.p, S.p < 10 ? 2 : 0)}</b></div><div><small>ต้นทุนเฉลี่ยของคนที่ถือไม่นาน (ประมาณ)</small><b>{M(S.cost, S.cost < 10 ? 2 : 0)}</b></div><div><small>ห่างจากต้นทุน</small><b style={{ color: S.gap >= 0 ? '#4ade80' : '#fb7185' }}>{pc(S.gap)}</b></div></div>
        <button type="button" className="spiral-play" onClick={play} data-testid="spiral-play">{upto != null ? 'หยุด' : 'เล่นย้อนเวลาตั้งแต่ปี 2010'}</button>
        <div className="spiral-same" data-testid="spiral-same"><b>จุดเดียวกันของแต่ละรอบ</b><table><thead><tr><th>วันที่</th><th>ราคา</th><th>เทียบต้นทุน</th><th>อีก 1 ปี</th></tr></thead><tbody>{same.map((r) => <tr key={r.k} data-now={r.now ? 1 : 0}><td>{dLabel(r.d)}</td><td>{M(r.p, r.p < 10 ? 2 : 0)}</td><td style={{ color: r.gap >= 0 ? '#4ade80' : '#fb7185' }}>{pc(r.gap)}</td><td>{r.after == null ? 'ยังไม่ถึง' : pc(r.after)}</td></tr>)}</tbody></table></div>
      </div>
    </div>
    <p className="spiral-note"><Dots><Emo e="🟢" size={12} /> จุดสูงสุดของรอบ <Emo e="🔴" size={12} /> จุดต่ำสุดของรอบ <span className="lot" /> {lots.length ? `จุดที่คุณซื้อ${privacy ? '' : ` ${lots.length} ครั้ง`}` : 'จุดที่คุณซื้อ (ยังไม่มี)'} <span className="lot now" /> วันนี้<br />หมุนครบวง = 4 ปี ยิ่งไกลศูนย์กลางราคายิ่งสูง ชื่อช่วงมาจากปฏิทิน ไม่ได้วัดอารมณ์จริง · ต้นทุนคนถือสั้นประมาณจากราคาเฉลี่ยถ่วงน้ำหนัก 80 วัน · มีให้เทียบแค่ {Math.max(0, same.length - 1)} รอบก่อน เป็นรูปแบบในอดีต ไม่ใช่คำทำนายหรือคำแนะนำให้ซื้อขาย · แนวคิดกราฟจาก Rational Root</Dots></p>
  </div>
}
