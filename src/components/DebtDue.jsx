/* "หนี้ที่ต้องจ่ายเดือนนี้": what to pay now, by when, and whether it is done — one button records the payment
 * (the same ชำระหนี้ entry as บันทึกรายการ), and the boss loses HP by itself. Card-installment loans are billed onto the card automatically. */
import { shortDate, todayISO, pmoney } from '../lib/format'
import { PxIcon } from './px'
/** W14: the day after the previous statement date (the bill covers that day to this statement date) */
const prevStmt = (iso) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10) }
import { GuideBtn } from './guideStore'

export default function DebtDue({ bosses = [], onAdd, compact = false }) {
  const today = todayISO()
  const cards = bosses.filter((b) => b.account?.type === 'credit' && b.cycle)
  const noCycle = bosses.filter((b) => b.account?.type === 'credit' && !b.cycle && b.active)
  const direct = bosses.filter((b) => b.account?.type === 'loan' && !b.inst && b.active)
  const viaCard = bosses.filter((b) => b.inst && b.active)
  const perMonth = viaCard.reduce((s, b) => s + (b.inst.next?.amount || 0), 0)
  if (!cards.length && !noCycle.length && !direct.length && !viaCard.length) return null
  const days = (d) => Math.round((Date.parse(d) - Date.parse(today)) / 86400000)
  return (
    <section className="card p-3.5 space-y-2" data-testid="debt-due">
      <div className="flex items-center gap-2"><PxIcon name="fin_card" size={20} /><b className="flex-1 text-sm">หนี้ที่ต้องจ่ายเดือนนี้</b><GuideBtn to="boss.debt" /></div>
      {cards.map((b) => {
        const c = b.cycle, due = c.billDue > 0, left = days(c.dueDate)
        const tone = c.overdue ? 'border-rose-300 bg-rose-50' : due && left <= 7 ? 'border-amber-300 bg-amber-50' : due ? 'border-slate-200' : 'border-emerald-300 bg-emerald-50'
        return (
          <div key={b.id} className={`rounded-xl border px-3 py-2 text-xs ${tone}`} data-testid={`due-${b.id}`} data-state={c.overdue ? 'overdue' : due ? 'due' : 'paid'}>
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">บิล{b.accName}</div>
                {due ? <div>ยอดบิล <b className="num">{pmoney(c.billDue)}</b>{c.stmtDate ? <span className="text-slate-500"> (รายการ {shortDate(prevStmt(c.stmtDate))} – {shortDate(c.stmtDate)})</span> : null} · ครบกำหนด {shortDate(c.dueDate)} {c.overdue ? <b className="text-rose-600">เลยกำหนดแล้ว</b> : <span className="text-slate-500">(อีก {left} วัน)</span>}</div>
                  : c.billed > 0 ? <div className="text-emerald-700 font-semibold">จ่ายบิลรอบนี้ครบแล้ว ✓ <span className="font-normal text-slate-500">· บิลถัดไปตัดรอบ {shortDate(c.nextStmtDate)}</span></div>
                    : <div className="text-slate-500">ยังไม่มีบิลค้าง · ตัดรอบถัดไป {shortDate(c.nextStmtDate)}</div>}
                {c.newCycle > 0 && <div className="text-[11px] text-slate-500">รูดเพิ่มหลังตัดรอบ {pmoney(c.newCycle)} (ไปอยู่บิลหน้า)</div>}
                {c.fixes !== 0 && c.fixes != null && <div className="text-[11px] text-slate-500" data-testid={`due-fix-${b.id}`}>{c.fixes > 0 ? 'ปรับยอดที่ไม่อยู่ในบิล' : 'ปรับยอดลดหนี้'} {pmoney(Math.abs(c.fixes))} (รวมในยอดค้างทั้งหมด ไม่ต้องจ่ายในบิลนี้)</div>}
              </div>
              {due && <button type="button" className="px-btn !py-1 !px-2 text-xs shrink-0" onClick={() => onAdd({ kind: 'payment', to: b.id, amount: c.billDue })} data-testid={`due-pay-${b.id}`}>บันทึกจ่ายบิล</button>}
            </div>
          </div>
        )
      })}
      {noCycle.map((b) => (
        <div key={b.id} className="rounded-xl border border-slate-200 px-3 py-2 text-xs flex items-center gap-2" data-testid={`due-${b.id}`}>
          <div className="flex-1 min-w-0"><div className="font-semibold truncate">{b.accName}</div><div>ยอดค้าง <b className="num">{pmoney(b.hp)}</b> · <span className="text-slate-500">ตั้งวันตัดรอบ/ครบกำหนดที่กระเป๋าบัตร เพื่อดูบิลรายเดือน</span></div></div>
          <button type="button" className="px-btn !py-1 !px-2 text-xs shrink-0" onClick={() => onAdd({ kind: 'payment', to: b.id })} data-testid={`due-pay-${b.id}`}>บันทึกจ่าย</button>
        </div>
      ))}
      {direct.map((b) => (
        <div key={b.id} className="rounded-xl border border-slate-200 px-3 py-2 text-xs flex items-center gap-2" data-testid={`due-${b.id}`}>
          <div className="flex-1 min-w-0"><div className="font-semibold truncate">{b.accName}</div><div>ค่างวด {b.account.installment ? <b className="num">{pmoney(b.account.installment)}</b> : '—'}{b.account.dueDay ? ` · ทุกวันที่ ${b.account.dueDay}` : ''}</div></div>
          <button type="button" className="px-btn !py-1 !px-2 text-xs shrink-0" onClick={() => onAdd({ kind: 'payment', to: b.id, ...(b.account.installment ? { amount: Number(b.account.installment) } : {}) })}>บันทึกจ่ายงวด</button>
        </div>
      ))}
      {viaCard.length > 0 && (
        <div className="rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-600" data-testid="due-viacard">
          <b>ผ่อนผ่านบัตร {viaCard.length} รายการ</b> ≈ {pmoney(perMonth, { decimals: false })}/เดือน · ระบบย้ายค่างวดเข้าบิลบัตรให้เองทุกวันตัดรอบ <b>ไม่ต้องจ่ายแยก</b> แค่จ่ายบิลบัตรด้านบน
        </div>
      )}
      {!compact && <div className="text-[11px] text-slate-500">จ่ายหนี้ = บันทึกรายการ → ชำระหนี้ (หรือกดปุ่มด้านบน) · บอสในเกมเลือดลดเองตามยอดหนี้จริง ไม่ต้องกดโจมตีในเกม</div>}
    </section>
  )
}
