/** "ใช้ได้วันละ" on the home page and its sheet with the sum and the 30-day line (lib/cashflow.js has the formula). */
import { useMemo, useState } from 'react'
import { Sheet, Money } from './ui'
import { Emo } from './px'
import { ChartTip, useXHover } from './Charts'
import { useStore } from '../store'
import { useVault } from '../lib/useVault'
import { cashflow } from '../lib/cashflow'
import { fxUSDTHB } from '../lib/prices'
import { pmoney, shortDate, todayISO } from '../lib/format'

function Line({ F, big = false }) {
  const privacy = useStore((s) => s.ui.privacy), n = F.line.length, W = 600, H = big ? 190 : 76, T = big ? 16 : 8, B = big ? 26 : 8
  const { ref, hover, handlers } = useXHover(n, W, 8, 8), vals = F.line.map((d) => d.v), hi = Math.max(1, ...vals), lo = Math.min(0, ...vals)
  const x = (i) => 8 + (i / (n - 1)) * (W - 16), y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B), li = F.line.indexOf(F.low), pi = F.line.findIndex((d) => d.inn > 0)
  // money stays level during the day and moves at midnight: a stepped line, so a payment reads as a drop
  const path = F.line.map((d, i) => (i ? `H${x(i).toFixed(1)}V${y(d.v).toFixed(1)}` : `M${x(0)} ${y(d.v).toFixed(1)}`)).join(''), h = hover == null ? null : F.line[hover]
  return (
    <div className="dm-line" data-big={big ? 1 : 0}>
      <svg ref={big ? ref : undefined} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`เงินใช้ได้ใน 30 วันข้างหน้า ต่ำสุดวันที่ ${shortDate(F.low.date)}`} {...(big ? handlers : {})}>
        <path d={`${path}V${y(0)}H${x(0)}Z`} className="dm-area" /><line x1="0" x2={W} y1={y(0)} y2={y(0)} className="dm-zero" />
        <path d={path} className="dm-path" />
        {pi > 0 && <line x1={x(pi)} x2={x(pi)} y1={T} y2={y(0)} className="dm-pay" />}
        {big && F.line.map((d, i) => d.out > 0 && <circle key={d.date} cx={x(i)} cy={y(d.v)} r="5" className="dm-out" />)}
        <circle cx={x(li)} cy={y(F.low.v)} r={big ? 8 : 9} className={F.low.v < 0 ? 'dm-low bad' : 'dm-low'} />
        {h && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="dm-hover" />}
      </svg>
      {big && <div className="dm-ticks"><span>วันนี้</span>{pi > 3 && pi < n - 4 && <span style={{ left: `${(x(pi) / W) * 100}%` }}>เงินเดือน</span>}<span>{shortDate(F.line[n - 1].date)}</span></div>}
      {h && <ChartTip x={x(hover)} W={W} testid="dm-tip"><b>{shortDate(h.date)}</b> · {privacy ? '••••' : pmoney(h.v, { decimals: false })}{h.pays.map((p, i) => <div key={i}>{p.name} −{privacy ? '••' : pmoney(p.amount, { decimals: false })}</div>)}{h.inn > 0 && <div>เงินเดือน +{privacy ? '••' : pmoney(h.inn, { decimals: false })}</div>}</ChartTip>}
    </div>
  )
}

export default function DailyMoney({ subs }) {
  const { accounts, txns, accById, balances, summary, cycles, settings, quotes } = useVault(), [open, setOpen] = useState(false), fx = fxUSDTHB(quotes)
  const today = todayISO()
  const F = useMemo(() => cashflow({ accounts, txns, accById, balances, summary, subs, cycles, settings, fx, today }), [accounts, txns, accById, balances, summary, subs, cycles, settings, fx, today])
  if (!accounts.length || !txns.length) return null
  const U = F.usual.perDay, ratio = U > 0 ? F.perDay / U : null, mood = F.perDay <= 0 ? 'stop' : !F.usual.ready || ratio == null || ratio >= 1 ? 'good' : ratio >= 0.6 ? 'slow' : 'stop'
  const word = F.perDay <= 0 ? 'เงินที่มีต้องเก็บไว้จ่ายรายการที่จะถึงทั้งหมด' : !F.usual.ready || ratio == null ? 'จดรายจ่ายครบ 7 วัน แล้วจะเทียบกับที่คุณใช้จริงให้' : ratio >= 1 ? 'ใช้เท่าที่เคยใช้ได้จนถึงวันเงินเดือนออก' : mood === 'slow' ? 'ควรใช้น้อยกว่าที่เคยเล็กน้อย' : 'ต้องใช้น้อยกว่าที่เคยมาก'
  const scale = Math.max(F.perDay, U, 1), names = { sub: '🔁', inst: '💳', short: '⚠️', refill: '🛡️' }
  return (
    <>
      <button type="button" className="card dm" data-mood={mood} onClick={() => setOpen(true)} data-testid="daily-money">
        <span className="dm-l"><small>ใช้ได้วันละ</small><Money value={F.perDay} decimals={false} className="dm-num" /><small>อีก {F.toPay} วันถึงเงินเดือนออก</small></span>
        <span className="dm-r">{F.ready ? <Line F={F} /> : <Emo e="🌱" size={34} />}</span>
        <span className="dm-bars">{F.usual.ready && U > 0 && <i title="เทียบกับที่ใช้ปกติ"><u style={{ width: `${(100 * F.perDay) / scale}%` }} /><b style={{ left: `${(100 * U) / scale}%` }} /></i>}<em>{word}{F.usual.ready && U > 0 && <> · ปกติวันละ <Money value={U} decimals={false} /></>}</em></span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="ใช้ได้วันละเท่าไหร่">
        <div className="dm-sheet" data-testid="daily-sheet">
          <div className="dm-sum">
            <div><span>ใช้ได้เลยตอนนี้</span><Money value={F.cash} decimals={false} /></div>
            <div><span>ต้องจ่ายก่อนเงินเดือนออก</span><b>−<Money value={F.must} decimals={false} /></b></div>
            <div className="line"><span>เหลือใช้จริง</span><Money value={F.free} decimals={false} /></div>
            <div><span>หารจำนวนวัน (ถึง {shortDate(F.payDate)})</span><b>{F.toPay} วัน</b></div>
            <div className="total"><span>ใช้ได้วันละ</span><Money value={F.perDay} decimals={false} /></div>
          </div>
          {F.waiting && <p className="dm-note">เงินเดือนรอบนี้ยังไม่ได้บันทึก พอบันทึกแล้วตัวเลขจะขยับเอง</p>}
          {F.before.length > 0 && <section><h3>ที่ต้องจ่ายก่อนเงินเดือนออก</h3>{F.before.map((x, i) => <div key={i} className="dm-row"><Emo e={names[x.kind]} size={20} /><span>{x.name}<small>{shortDate(x.date)}</small></span><Money value={x.amount} decimals={false} /></div>)}</section>}
          {F.covered.length > 0 && <section><h3>กันเงินไว้ให้ครบแล้ว ไม่หักซ้ำ</h3>{F.covered.map((x, i) => <div key={i} className="dm-row ok"><Emo e="🛡️" size={20} /><span>{x.name}<small>{shortDate(x.date)}</small></span><Money value={x.amount} decimals={false} /></div>)}</section>}
          {F.ready && <section><h3>อีก 30 วันข้างหน้า (ประมาณการ)</h3><Line F={F} big />
            <p className={`dm-lowtxt ${F.low.v < 0 ? 'bad' : ''}`}>วันที่เงินเหลือน้อยสุดคือ {shortDate(F.low.date)} เหลือราว <Money value={F.low.v} decimals={false} /></p>
            <p className="dm-note">คิดจากที่ใช้จริงเฉลี่ยวันละ <Money value={U} decimals={false} /> ใน {F.usual.days} วันล่าสุด ไม่รวมรายจ่ายประจำ{F.salary ? <> และเงินเดือนล่าสุดส่วนที่เข้ากระเป๋าใช้ <Money value={F.salary.toCash} decimals={false} /> จากทั้งหมด <Money value={F.salary.full} decimals={false} /></> : ' ยังไม่มีเงินเดือนที่บันทึกไว้ จึงไม่ได้บวกเงินเดือน'}</p></section>}
        </div>
      </Sheet>
    </>
  )
}
