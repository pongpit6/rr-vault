/* EXCHANGE · แลกเงิน: the FIAT→GOLD rate follows the real world gold price (XAUUSD ÷ 8, 300–900).
 * Shows today's move, the 30-day trend as a small chart, whether today is cheap or dear, and how much FIAT has inflated. */
import { En } from './EnTitle'
import { useEffect, useState } from 'react'
import { loadChart } from '../lib/market'
import { EXCHANGE_WEEKLY, INFLATION, INFLATION_CAP, monthsSince, xauPrice } from '../lib/town'
import { PxIcon, Emo } from './px'
import { Tn, Side, Scene, Go, Fiat, Gold, Pips, nowArt } from './town/Stage'
import { sfx } from '../lib/sfx'
import { useXHover, ChartTip } from './Charts'
import { GuideBtn } from './guideStore'
import { Help } from './IconChips'

const rateOf = (xau) => Math.max(300, Math.min(900, Math.round(xau / 8)))
const pctTxt = (x) => `${x > 0 ? '+' : ''}${x.toFixed(1)}%`
const tone = (x) => (x > 0.05 ? 'text-rose-600' : x < -0.05 ? 'text-emerald-700' : 'text-slate-500') // a higher rate costs more FIAT

function Spark({ pts, avg, dates = [], xau = [] }) {
  const W = 300, H = 92, P = 6
  const { ref, hover, handlers } = useXHover(pts.length, W, P, P)
  const lo = Math.min(...pts, avg), hi = Math.max(...pts, avg), k = (H - 2 * P) / Math.max(1, hi - lo)
  const X = (i) => P + (i * (W - 2 * P)) / Math.max(1, pts.length - 1), Y = (v) => H - P - (v - lo) * k
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')
  const last = pts[pts.length - 1], h = hover
  const vs = h != null ? ((pts[h] - avg) / avg) * 100 : 0
  return (
    <div className="relative select-none">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full h-[92px] touch-none outline-none cursor-crosshair" role="img" aria-label="เรตแลก GOLD 30 วันล่าสุด · ชี้หรือแตะเพื่อดูแต่ละวัน" data-testid="xau-spark" {...handlers}>
        <line x1={P} x2={W - P} y1={Y(avg)} y2={Y(avg)} stroke="#94a3b8" strokeDasharray="4 3" strokeWidth="1" />
        <path d={`${d} L${X(pts.length - 1)},${H - P} L${X(0)},${H - P} Z`} fill="rgba(245,158,11,.12)" />
        <path d={d} fill="none" stroke="#d97706" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={X(pts.length - 1)} cy={Y(last)} r="3.5" fill="#d97706" stroke="#fff" strokeWidth="1.5" />
        {h == null && <text x={W - P} y={Math.max(10, Y(avg) - 3)} textAnchor="end" fontSize="10" fill="#d6c8ea" stroke="#1a1326" strokeWidth="3" paintOrder="stroke">เฉลี่ย 30 วัน {Math.round(avg)}</text>}
        {h != null && <><line x1={X(h)} x2={X(h)} y1={P} y2={H - P} stroke="#64748b" strokeDasharray="3 3" /><circle cx={X(h)} cy={Y(pts[h])} r="4" fill="#fff" stroke="#d97706" strokeWidth="2" /></>}
      </svg>
      {h != null && <ChartTip x={X(h)} W={W} testid="xau-tip">
        <div className="text-white/60">{dates[h] ? new Date(dates[h]).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', weekday: 'short', day: 'numeric', month: 'short' }) : `วันที่ ${h + 1}`}{h === pts.length - 1 ? ' · ล่าสุด' : ''}</div>
        <div><b className="num">{pts[h]}</b> FIAT / 1 GOLD</div>
        {xau[h] ? <div className="text-white/70">ทองโลก ${Math.round(xau[h]).toLocaleString()}/ออนซ์</div> : null}
        <div className={vs <= -2 ? 'text-emerald-300' : vs >= 2 ? 'text-rose-300' : 'text-white/70'}>{vs > 0 ? '+' : ''}{vs.toFixed(1)}% เทียบเฉลี่ย 30 วัน</div>
      </ChartTip>}
    </div>
  )
}

export default function ExchangeCard({ rpg, ok }) {
  const [n, setN] = useState(1), [pop, setPop] = useState(0), [say, setSay] = useState(null)
  const [hist, setHist] = useState(null)
  useEffect(() => { let alive = true; loadChart('GC=F', '3mo').then((d) => { if (alive && d?.c?.length) setHist(d) }); return () => { alive = false } }, [])
  const rate = rpg.exchangeRate, xau = xauPrice()
  const rows = (hist?.c || []).map((c, i) => [c, hist.t?.[i]]).filter(([c]) => c > 0)
  const closes = rows.map((r) => r[0])
  const rates = closes.map(rateOf)
  const last30 = rates.slice(-22) // ~30 calendar days of trading days
  const ms = (t) => (t == null ? null : t < 1e11 ? t * 1000 : t) // the price service sends seconds
  const avg30 = last30.length ? last30.reduce((a, b) => a + b, 0) / last30.length : rate
  const prev = rates.length > 1 ? rates[rates.length - 2] : null
  const wk = rates.length > 6 ? rates[rates.length - 6] : null
  const dDay = prev ? ((rate - prev) / prev) * 100 : null, dWeek = wk ? ((rate - wk) / wk) * 100 : null
  const vsAvg = ((rate - avg30) / avg30) * 100
  const lo30 = last30.length ? Math.min(...last30) : rate, hi30 = last30.length ? Math.max(...last30) : rate
  const signal = !last30.length ? null : vsAvg <= -2 ? { say: 'วันนี้ GOLD ถูกกว่าปกตินะ', t: 'จังหวะดี: GOLD ถูกกว่าค่าเฉลี่ย 30 วัน', c: 'bg-emerald-50 text-emerald-800 ring-emerald-300' }
    : vsAvg >= 2 ? { say: 'ช่วงนี้ GOLD แพงไปนิด ไม่รีบก็รอได้', t: 'GOLD แพงกว่าค่าเฉลี่ย 30 วัน ถ้าไม่รีบ รอได้', c: 'bg-rose-50 text-rose-800 ring-rose-300' } : { say: 'เรตวันนี้กลาง ๆ', t: 'ใกล้ค่าเฉลี่ย 30 วัน', c: 'bg-slate-50 text-slate-700 ring-slate-300' }
  // FIAT inflation in the game: +2% a month from the start of the economy, capped at +20%
  const m = monthsSince(rpg.econData?.econStart), infl = rpg.inflation
  const capped = infl >= INFLATION_CAP - 1e-9
  const nextAt = rpg.econData?.econStart ? new Date(Date.parse(rpg.econData.econStart) + (m + 1) * 30.44 * 86400_000) : null
  const fmtD = (d) => d.toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short' })
  const used = rpg.exchangedThisWeek, left = Math.max(0, EXCHANGE_WEEKLY - used), cost = rate * n, can = used + n <= EXCHANGE_WEEKLY && rpg.fiat >= cost
  const talk = say || (left <= 0 ? 'ครบโควตาสัปดาห์นี้แล้ว เจอกันสัปดาห์หน้า' : signal?.say || 'วันนี้จะแลกเท่าไรดี')
  const go = () => { const done = rpg.exchange(n); ok(done, `แลกได้ ${n} GOLD`); if (done) { sfx('coin'); setPop(Date.now()); setSay(`รับไป ${n} GOLD เก็บให้ดีล่ะ`) } else sfx('error') }
  return (
    <section className="tn-card" data-testid="exchange-card">
      <div className="tn-head"><b><En t="Exchange" th="แลก FIAT เป็น GOLD" /></b><GuideBtn to="town.exchange" /><Fiat v={rpg.fiat} /></div>
      <Tn split><Side>
        <Scene bg={nowArt('ws_study')} npc="npc_banker" say={talk} />
        <div className="tn-scale"><div><PxIcon name="em_fiat" size={46} /><b className="num">{cost.toLocaleString()}</b><small>FIAT</small></div><span className="tn-arrow" aria-hidden>▶</span><div key={pop} className={pop ? 'tn-popin' : ''}><PxIcon name="em_gold" size={46} /><b className="num">{n}</b><small>GOLD</small></div></div>
        <div className="tn-two">{[1, 2].map((k) => <button key={k} type="button" className="tn-amt" aria-pressed={n === k} aria-label={`แลก ${k} GOLD`} onClick={() => { sfx('tap'); setN(k) }} data-testid={`exchange-pick-${k}`}>{Array.from({ length: k }, (_, i) => <PxIcon key={i} name="em_gold" size={28} />)}<b>{k}</b></button>)}</div>
        <div className="tn-bar"><span>สัปดาห์นี้แลกได้อีก</span><Pips n={left} max={EXCHANGE_WEEKLY} label={`แลกได้อีก ${left} จาก ${EXCHANGE_WEEKLY}`} /><span className="ml-auto flex items-center gap-1">มี <Gold v={rpg.gold} /></span></div>
        <Go ok={can} why={used + n > EXCHANGE_WEEKLY ? (left ? `สัปดาห์นี้แลกได้อีก ${left}` : 'ครบโควตาสัปดาห์นี้แล้ว') : `ขาด ${(cost - rpg.fiat).toLocaleString()} FIAT`} onClick={go} testid={`exchange-${n}`}>แลก <Fiat v={cost} /> เป็น <Gold v={n} /></Go></Side>
      <Side>
        <div className="tn-stat3" data-testid="xau-stats">
          <div className="px-inner p-1.5"><div className="text-[10px] text-slate-500">Rate Now</div><div className="font-bold num text-lg leading-tight">{rate}</div><div className="text-[10px] text-slate-500">FIAT / 1 GOLD</div></div>
          <div className="px-inner p-1.5"><div className="text-[10px] text-slate-500">vs Yesterday</div><div className={`font-bold num text-lg leading-tight ${dDay == null ? '' : tone(dDay)}`}>{dDay == null ? '–' : pctTxt(dDay)}</div><div className="text-[10px] text-slate-500">7 วัน {dWeek == null ? '–' : <span className={tone(dWeek)}>{pctTxt(dWeek)}</span>}</div></div>
          <div className="px-inner p-1.5"><div className="text-[10px] text-slate-500">30-Day Range</div><div className="font-bold num text-sm leading-tight mt-1">{lo30}–{hi30}</div><div className="text-[10px] text-slate-500">ห่างเฉลี่ย <span className={tone(vsAvg)}>{pctTxt(vsAvg)}</span></div></div>
        </div>
        {last30.length > 2 ? <Spark pts={last30} avg={avg30} dates={rows.slice(-22).map((r) => ms(r[1]))} xau={closes.slice(-22)} /> : <div className="text-[11px] text-slate-400">กำลังโหลดกราฟราคาทองโลก…</div>}
        {signal && <div className={`px-2 py-1.5 text-[13px] font-semibold ring-1 ${signal.c}`} data-testid="xau-signal">{signal.t}</div>}
        <Help label="เรตคิดยังไง" testid="rate-how">อิงราคาทองโลกจริง (XAUUSD){xau ? ` $${Math.round(xau).toLocaleString()}/ออนซ์` : ''} ÷ 8 · ต่ำสุด 300 สูงสุด 900 · เรตต่ำ = ใช้ FIAT แลก 1 GOLD น้อยลง · ล่ามอนไม่ได้ GOLD โดยตรง ได้แค่เศษทองคำ (10 เศษ = 1 GOLD)</Help>
        <div className="px-inner p-2 text-xs space-y-1" data-testid="inflation-box">
          <div className="flex items-center gap-1.5"><PxIcon name="em_fiat" size={14} /><b className="flex-1"><En t="Inflation" th="เงินเฟ้อของ FIAT" /></b><b className={capped ? 'text-rose-600' : 'text-amber-700'}>+{Math.round((infl - 1) * 100)}%</b></div>
          <div className="px-xp !h-2"><div style={{ width: `${Math.min(1, (infl - 1) / (INFLATION_CAP - 1)) * 100}%`, background: capped ? '#e11d48' : '#f59e0b' }} /></div>
          {!capped && <div className="text-[11px] text-amber-300 font-semibold" data-testid="infl-tip"><Emo e="⏳" size={12} /> ซื้อด้วย FIAT ก่อน {nextAt ? fmtD(nextAt) : 'สิ้นเดือน'} ถูกกว่า</div>}
          <Help label="เงินเฟ้อคืออะไร" testid="infl-how"><>ราคาที่จ่ายด้วย FIAT ขึ้น {INFLATION * 100}% ทุกเดือน (เดือนที่ {m}) สูงสุด +{Math.round((INFLATION_CAP - 1) * 100)}%{capped ? ' · ถึงเพดานแล้ว ไม่ขึ้นอีก' : nextAt ? ` · ขึ้นอีกครั้ง ${fmtD(nextAt)}` : ''} · ของราคา 1,000 FIAT ตอนเริ่ม ตอนนี้ {Math.round(1000 * infl).toLocaleString()} FIAT · GOLD ไม่เฟ้อ{!capped && <> · ถ้าตั้งใจจะซื้อของด้วย FIAT ซื้อก่อน {nextAt ? fmtD(nextAt) : 'สิ้นเดือน'} ถูกกว่า · FIAT ที่เก็บไว้เฉย ๆ จะซื้อของได้น้อยลงทุกเดือน</>}</></Help>
        </div>
      </Side></Tn>
    </section>
  )
}
