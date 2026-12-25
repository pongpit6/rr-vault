import { En } from './EnTitle'
import { useState } from 'react'
import { useStore } from '../store'
import { econMonth, econMonths, catOf, CAT_NAME } from '../lib/gameLedger'
import { shortDate } from '../lib/format'
import { todayBkk, bkkDayOf } from '../lib/bkkDate'
import { Help } from './IconChips'

const n = (v) => Math.round(v || 0).toLocaleString('th-TH')
const sign = (v) => (v > 0 ? `+${n(v)}` : v < 0 ? `−${n(-v)}` : '0')
const LIFE = [
  ['logFiat', 'จดบัญชีรายวัน', 'fiat'], ['slipFiat', 'นำเข้าสลิป', 'fiat'], ['habitFiat', 'กิจวัตร (รวมโบนัสโรงยิม)', 'fiat'], ['achFiat', 'ความสำเร็จ', 'fiat'],
  ['achGold', 'ความสำเร็จ', 'gold'], ['bossGold', 'ปราบบอสหนี้', 'gold'], ['habitGold', 'กิจวัตรต่อเนื่อง หนังสือ ศัพท์', 'gold'], ['profitGold', 'กำไรลงทุนสูงสุด', 'gold'],
]

/**
 * ตลาดและเมือง → เศรษฐกิจ → ประวัติ (Economy V2 step 1): where FIAT/GOLD came from and went, by month and category,
 * plus earnings from real life (worked out from your records) and any shortfall (ติดค้าง).
 */
export default function EconHistory({ rpg }) {
  const data = useStore((s) => s.items.rpg?.data) || {}
  const months = econMonths(data)
  const [month, setMonth] = useState(months[0] || todayBkk().slice(0, 7))
  const [all, setAll] = useState(false)
  const m = econMonth(data, month)
  const w = rpg.wallet, p = w.parts || {}
  const cats = Object.entries(m.byCat).sort((a, b) => Math.abs(b[1].fiat) + Math.abs(b[1].gold) * 500 - (Math.abs(a[1].fiat) + Math.abs(a[1].gold) * 500))
  const recent = (data.econLog || []).slice().reverse().filter((e) => String(e.at).startsWith(month) || all).slice(0, all ? 300 : 30)
  return (
    <section className="px-card p-3 space-y-3" data-testid="econ-history">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-bold"><En t="Economy History" th="เงินในเกมเข้าออกเดือนนี้" /></div>
        {months.length > 0 && (
          <select className="field !w-auto !py-1 text-xs" value={month} onChange={(e) => setMonth(e.target.value)} data-testid="econ-month">
            {months.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="px-inner p-2"><div className="text-slate-500">FIAT ในเกมเดือนนี้</div><div><b className="text-emerald-700">+{n(m.fiatIn)}</b> · <b className="text-rose-700">−{n(m.fiatOut)}</b></div></div>
        <div className="px-inner p-2"><div className="text-slate-500">GOLD ในเกมเดือนนี้</div><div><b className="text-emerald-700">+{n(m.goldIn)}</b> · <b className="text-rose-700">−{n(m.goldOut)}</b></div></div>
      </div>
      {(w.owedFiat > 0 || w.owedGold > 0) && (
        <div className="px-inner p-2 text-xs bg-amber-50 text-amber-800" data-testid="econ-owed">
          ติดค้าง {w.owedFiat > 0 ? `${n(w.owedFiat)} FIAT` : ''}{w.owedFiat > 0 && w.owedGold > 0 ? ' · ' : ''}{w.owedGold > 0 ? `${n(w.owedGold)} GOLD` : ''} — เคยได้รางวัลและใช้ไปแล้ว แต่ภายหลังลบรายการนั้น ยอดจึงแสดง 0 ระบบจะหักจากรายได้ครั้งต่อไปเองจนครบ
        </div>
      )}
      <div>
        <div className="text-xs font-semibold mb-1"><En t="By Category" th="แยกตามหมวด" /></div>
        {cats.length ? cats.map(([k, c]) => (
          <div key={k} className="flex justify-between text-xs py-0.5 border-b border-slate-100" data-testid={`econ-cat-${k}`}><span>{CAT_NAME(k)}</span><span className="num">{c.fiat ? `${sign(c.fiat)} FIAT` : ''}{c.fiat && c.gold ? ' · ' : ''}{c.gold ? `${sign(c.gold)} GOLD` : ''}</span></div>
        )) : <div className="text-xs text-slate-500">เดือนนี้ยังไม่มีการได้หรือใช้ในเกม</div>}
      </div>
      <div>
        <div className="text-xs font-semibold mb-1">จากชีวิตจริง (รวมตั้งแต่เริ่ม คำนวณจากบันทึกของคุณ)</div>
        {LIFE.filter(([k]) => p[k]).map(([k, label, ccy]) => (
          <div key={k + ccy} className="flex justify-between text-xs py-0.5 border-b border-slate-100"><span>{label}</span><span className="num">+{n(p[k])} {ccy === 'gold' ? 'GOLD' : 'FIAT'}</span></div>
        ))}
        <div className="flex justify-between text-xs py-0.5"><span>ได้หักใช้ในเกม (ตั้งแต่เริ่ม)</span><span className="num">{sign(p.spentFiat)} FIAT · {sign(p.spentGold)} GOLD</span></div>
      </div>
      <div>
        <div className="flex items-center justify-between"><div className="text-xs font-semibold">รายการ{all ? 'ทั้งหมดที่เก็บไว้' : 'ของเดือนนี้'}</div><button className="text-[11px] underline" onClick={() => setAll(!all)} data-testid="econ-all">{all ? 'เฉพาะเดือนนี้' : 'ดูทั้งหมด'}</button></div>
        {recent.length ? recent.map((e, i) => (
          <div key={e.id || i} className="flex items-start gap-2 text-xs py-1 border-b border-slate-100">
            <span className="text-slate-500 w-14 shrink-0">{shortDate(bkkDayOf(e.at))}</span>
            <span className="flex-1 min-w-0 break-words">{e.text}<span className="block text-[10px] text-slate-400">{CAT_NAME(catOf(e))}</span></span>
            <span className="num shrink-0 text-right">{e.fiat ? `${sign(e.fiat)} FIAT` : ''}{e.fiat && e.gold ? <br /> : null}{e.gold ? `${sign(e.gold)} GOLD` : ''}</span>
          </div>
        )) : <div className="text-xs text-slate-500">ยังไม่มีรายการ</div>}
        <Help label="เก็บประวัติแค่ไหน" testid="econ-keep" className="mt-1">เก็บรายละเอียด 300 รายการล่าสุด รายการเก่ากว่านั้นรวมเป็นยอดรายเดือนไว้ ยอดไม่หาย</Help>
      </div>
    </section>
  )
}
