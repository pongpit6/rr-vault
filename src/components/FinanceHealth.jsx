import { useVault } from '../lib/useVault'
import { useStore } from '../store'
import { pmoney } from '../lib/format'
import { INVEST_MILESTONES } from '../lib/waterfall'
import { PxIcon } from './px'
import { Dots } from './Dots'

/**
 * Home → "สุขภาพการเงิน": the questions the Financial Waterfall answers —
 * how much can I really spend, am I ready for my debts, how long could I live without income,
 * which security phase am I in, and how close am I to financial freedom.
 */
const Bar = ({ v, color }) => <div className="h-1.5 rounded-full bg-slate-200/70 overflow-hidden mt-1"><div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color }} /></div>
export default function FinanceHealth({ onPay, onOpen }) {
  const { fin } = useVault()
  const privacy = useStore((s) => s.ui.privacy)
  const m = (v) => (privacy ? '฿•••' : pmoney(v, { decimals: false }))
  const months = (v) => (fin.unknown ? 'ยังไม่ทราบ' : v >= 99 ? 'เต็ม' : `${v.toFixed(1)} เดือน`)
  const P = fin.P
  const rows = [
    ['เงินใช้ได้', m(fin.cash), 'กระเป๋าประเภทเงินใช้จ่ายเท่านั้น · ไม่รวมสำรอง ลงทุน บัตร ลูกหนี้'],
    ['พร้อมจ่ายหนี้', `${Math.round(fin.debtReady * 100)}%`, fin.gap > 0 ? `ขาด ${m(fin.gap)}` : 'กันครบแล้ว'],
    ['หนี้รวม', m(fin.debts), fin.highDebt.length ? `ดอกสูง ${fin.highDebt.length} ก้อน` : ''],
    ['อยู่ได้ถ้าไม่มีรายได้', months(fin.runway), '(สำรอง + เงินใช้ได้) ÷ รายจ่ายพื้นฐาน'],
    ['มูลค่าลงทุน', m(fin.invest), fin.nextInvest ? `เป้าถัดไป ${m(fin.nextInvest)}` : 'ผ่าน 1 ล้านแล้ว'],
    ['ทรัพย์สินสุทธิ', m(fin.net), fin.receivable > 0 ? `รวมเงินรอคืน ${m(fin.receivable)}` : ''],
  ]
  return (
    <section className="card p-4 space-y-3" data-testid="finance-health">
      <button type="button" onClick={onOpen} className="w-full flex items-center gap-2 text-left">
        <PxIcon name="fin_fall" size={34} />
        <div className="flex-1"><div className="font-semibold">สุขภาพการเงิน</div><div className="text-xs text-slate-500">แบ่งเงินตามลำดับ · เงินทุกบาทมีหน้าที่</div></div>
        <span className="text-xs font-bold px-2 py-1 rounded-lg bg-emerald-600 text-white" data-testid="fh-phase"><PxIcon name={`ph_${P.n}`} size={16} className="mr-1" />ขั้นการเงิน {P.n} · {P.name}</span>
      </button>
      <div>
        <div className="flex items-center text-xs"><PxIcon name="fin_vault" size={18} className="mr-1" /><span className="flex-1">เงินสำรองฉุกเฉิน <b>{months(fin.months)}</b> / เป้า {fin.target} เดือน</span><b className="num">{m(fin.emergency)}</b></div>
        <Bar v={fin.emergencyPct} color="#16a34a" />
        <div className="text-[10px] text-slate-500 mt-0.5"><Dots>{!fin.emergencyWallets.length ? 'ยังไม่มีกระเป๋าสำรองฉุกเฉิน · สร้างได้ที่หน้ากระเป๋า' : fin.nextStep ? `ขั้นถัดไป ${fin.nextStep} เดือน = ${m(fin.monthly * fin.nextStep)}` : 'ครบทุกขั้นแล้ว'} · เงินเข้าครั้งหน้าแบ่ง ใช้ชีวิต {P.living}% · สำรอง {P.emergency}% · ลงทุน {P.invest}% (หลังกันเงินจ่ายหนี้)</Dots></div>
      </div>
      <details className="rounded-xl bg-slate-900/[.03] px-2.5 text-[12px] text-slate-600" data-testid="fh-why"><summary className="cursor-pointer font-semibold min-h-[40px] flex items-center">ทำไมเป็นขั้นการเงิน {P.n} · คิดจากอะไร ▾</summary><div className="space-y-1 pb-2">
        <div><Dots><b>ทำไมขั้นการเงิน {P.n}:</b> {fin.unknown ? 'ยังไม่มีประวัติรายจ่าย จึงยังอยู่ขั้นการเงิน 1' : `เงินสำรองพอใช้ ${fin.months.toFixed(1)} เดือน`} (สำรองต่ำกว่า 1 เดือน = ขั้นการเงิน 1 · 1–3 เดือน = ขั้นการเงิน 2 · 3–{fin.target} เดือน = ขั้นการเงิน 3 · ครบ {fin.target} เดือน = ขั้นการเงิน 4){!fin.unknown && P.n < 4 ? ` · ขึ้นขั้นการเงิน ${P.n + 1} เมื่อถึง ${[1, 3, fin.target][P.n - 1]} เดือน (ต้องมีสำรองอีก ${m(Math.max(0, [1, 3, fin.target][P.n - 1] * fin.monthly - fin.months * fin.monthly))})` : ''}</Dots></div>
        <div><b>รายจ่ายพื้นฐาน:</b> {m(fin.monthly)}/เดือน = รายจ่ายจำเป็น {m(fin.essMonthly)} {fin.paceMonths ? `(เฉลี่ย ${fin.paceMonths} เดือนเต็มล่าสุด)` : '(ประมาณจากเดือนนี้ ยังไม่มีเดือนเต็ม)'}{fin.debtMonthly ? ` + ค่างวด ${m(fin.debtMonthly)}` : ''}</div>
        <div><b>อิสรภาพทางการเงิน:</b> มูลค่าลงทุน {m(fin.invest)} ÷ เป้า (รายจ่ายรวมทุกหมวด {m(fin.spendMonthly)}/เดือน × 12 × {fin.S.fiMult})</div>
      </div></details>
      <div>
        <div className="flex items-center text-xs"><PxIcon name="fin_key" size={18} className="mr-1" /><span className="flex-1">สู่อิสรภาพทางการเงิน <b>{Math.round(fin.fiPct * 100)}%</b></span><span className="num text-slate-500">{m(fin.invest)} / {m(fin.fiTarget)}</span></div>
        <Bar v={fin.fiPct} color="#0284c7" />
        <div className="text-[10px] text-slate-500 mt-0.5">เป้า = รายจ่ายต่อปี {m(fin.spendMonthly * 12)} × {fin.S.fiMult} · เป้าย่อย {INVEST_MILESTONES.map((x) => (x >= 1e6 ? `${x / 1e6} ล้าน` : `${x / 1000}k`)).join(' / ')}</div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {rows.map(([k, v, sub]) => (
          <div key={k} className="rounded-xl bg-slate-900/[.03] px-2.5 py-2 min-w-0" data-testid={`fh-${k}`}>
            <div className="text-[11px] text-slate-500 truncate">{k}</div>
            <div className="font-semibold text-sm num truncate">{v}</div>
            {sub && <div className="text-[10px] text-slate-400 truncate">{sub}</div>}
          </div>
        ))}
      </div>
      {fin.highDebt.length > 0 && (
        <button type="button" onClick={() => onPay(fin.highDebt[0].id)} className="w-full text-left rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700" data-testid="fh-highdebt">
          <PxIcon name="fin_card" size={16} className="mr-1" /><b>หนี้ดอกเบี้ยสูงมาก่อนการลงทุน:</b> {fin.highDebt.map((d) => `${d.name} ${d.apr}%/ปี (${m(d.owed)})`).join(' · ')} · แตะเพื่อบันทึกการโปะหนี้
        </button>
      )}
    </section>
  )
}
