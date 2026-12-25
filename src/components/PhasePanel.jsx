import { useState } from 'react'
import { useVault } from '../lib/useVault'
import { useStore } from '../store'
import { money, pmoney } from '../lib/format'
import { PHASES, EMERGENCY_STEPS, isEssential, finSettings, rebalancePlan, investSplit, monthsText, ammoCapOf } from '../lib/waterfall'
import { todayISO } from '../lib/format'
import { Sheet, Icon } from './ui'
import { PxIcon } from './px'

/**
 * Wallets → the allocation rules: the four phases (current one highlighted), the emergency target (6 / 9 / 12 months, changeable any time),
 * the high-interest line, the freedom multiplier and which categories count as essential.
 */
export default function PhasePanel() {
  const { fin, settings, categories, balances, accById, txns } = useVault()
  const put = useStore((s) => s.put)
  const showToast = useStore((s) => s.showToast)
  const [cats, setCats] = useState(false)
  const [rb, setRb] = useState(false)
  const [ph, setPh] = useState(null)
  const S = finSettings(settings)
  const setFin = (patch) => put('settings', { ...settings, finance: { ...(settings.finance || {}), ...patch } })
  const createEmergency = (quiet) => {
    put('account', { id: 'acc-emergency', name: 'เงินสำรองฉุกเฉิน', type: 'emergency', icon: 'vault', color: '#16a34a', opening: 0, order: 3.5 })
    put('settings', { ...settings, allocation: { ...settings.allocation, targets: { ...settings.allocation.targets, emergency: 'acc-emergency' } } })
    if (!quiet) showToast('สร้างกระเป๋าเงินสำรองฉุกเฉินแล้ว')
    return 'acc-emergency'
  }
  // re-sort money already in the living wallet to match the phase: transfers only, totals never change
  const T = settings.allocation.targets, cashId = T.cash, investId = T.invest
  const plan = rebalancePlan(fin, balances[cashId] || 0)
  const applyRebalance = () => {
    const em = fin.emergencyWallets[0]?.id || (T.emergency && accById[T.emergency]?.type === 'emergency' ? T.emergency : null) || createEmergency(true)
    const base = { kind: 'transfer', date: todayISO(), account: cashId, category: 'cat-transfer', createdAt: new Date().toISOString(), note: `จัดเงินที่มีอยู่ตามขั้นการเงิน ${fin.phase} · ${fin.P.name}` }
    if (plan.emergency > 0) put('txn', { ...base, amount: plan.emergency, to: em })
    if (plan.invest > 0 && investId && investId !== cashId) {
      const ammoOn = !!(T.ammo && accById[T.ammo] && !accById[T.ammo].archived && T.ammo !== investId)
      const sp = investSplit(plan.invest, S, balances[T.ammo] || 0, ammoOn, ammoCapOf(txns || []) || null)
      if (sp.dca > 0) put('txn', { ...base, amount: sp.dca, to: investId })
      if (sp.ammo > 0) put('txn', { ...base, amount: sp.ammo, to: T.ammo })
    }
    setRb(false); showToast(`จัดเงินแล้ว: สำรอง ${pmoney(plan.emergency)} · ลงทุน ${pmoney(plan.invest)}`)
  }
  const expense = categories.filter((c) => c.kind === 'expense' && c.id !== 'cat-uncat')
  return (
    <div className="card p-4 space-y-3" data-testid="phase-panel">
      <div className="text-xs text-slate-600 leading-relaxed">เงินเข้าทุกครั้ง: <b className="text-violet-700">① กันเงินจ่ายหนี้ให้ครบก่อน</b> แล้วแบ่งส่วนที่เหลือตามขั้นการเงิน (ขั้นขึ้นลงเองตามเงินสำรองที่มีจริง)</div>
      <div className="grid grid-cols-4 gap-1" data-testid="phase-strip">
        {PHASES.slice(1).map((P) => (
          <button key={P.n} type="button" onClick={() => setPh(P.n)} className={`rounded-lg border px-1 py-1.5 text-center text-[11px] ${P.n === fin.phase ? 'border-emerald-400 bg-emerald-50 ring-2 ring-emerald-300 font-semibold' : P.n < fin.phase ? 'border-slate-200 text-slate-500' : 'border-slate-200 text-slate-400'}`} data-testid={`phase-${P.n}`}>
            <PxIcon name={`ph_${P.n}`} size={20} /><div className="leading-tight">P{P.n} · {P.name}</div><div className="num text-[10px] text-slate-500">{P.living}/{P.emergency}/{P.invest}</div>
          </button>
        ))}
      </div>
      {ph && <Sheet open onClose={() => setPh(null)} title={`ขั้นการเงิน ${ph} · ${PHASES[ph].name}`}>
        <div className="space-y-2 text-sm" data-testid="phase-sheet">
          <div className="text-slate-600">{ph === 1 ? 'เงินสำรองต่ำกว่า 1 เดือน' : ph === 2 ? 'เงินสำรอง 1 ถึงไม่ถึง 3 เดือน' : ph === 3 ? `เงินสำรอง 3 เดือนขึ้นไป แต่ยังไม่ถึง ${S.emergencyMonths} เดือน` : `เงินสำรองครบ ${S.emergencyMonths} เดือนแล้ว`}</div>
          <div className="px-inner p-2 num">ใช้ชีวิต {PHASES[ph].living}% · สำรอง {PHASES[ph].emergency}% · ลงทุน {PHASES[ph].invest}%</div>
          {ph === fin.phase && <div className="text-emerald-700 font-semibold">ตอนนี้คุณอยู่ขั้นนี้</div>}
        </div>
      </Sheet>}
      <div className="text-[11px] text-slate-500">ตัวเลขใต้แต่ละขั้น = ใช้ชีวิต / สำรอง / ลงทุน (%) · แตะเพื่ออ่าน</div>
      <div className="text-xs text-slate-600">เงินสำรองตอนนี้ <b className="num">{pmoney(fin.emergency, { decimals: false })}</b> = <b>{monthsText(fin)} เดือน</b> ของ {pmoney(fin.monthly, { decimals: false })}/เดือน (ค่าใช้จ่ายจำเป็น {pmoney(fin.essMonthly, { decimals: false })} + ค่างวดหนี้ {pmoney(fin.debtMonthly, { decimals: false })})</div>
      {!fin.emergencyWallets.length && (
        <button type="button" className="w-full h-11 rounded-xl bg-emerald-600 text-white font-semibold text-sm flex items-center justify-center gap-2" onClick={() => createEmergency()} data-testid="create-emergency">
          <Icon name="vault" size={16} /> สร้างกระเป๋าเงินสำรองฉุกเฉิน</button>
      )}
      {plan.emergency + plan.invest >= 1 && (
        <button type="button" className="w-full rounded-xl border-2 border-emerald-500 bg-emerald-50 px-3 py-2 text-left text-sm" onClick={() => setRb(true)} data-testid="rebalance-open">
          <b>จัดเงินที่มีอยู่ให้ตรงกับขั้นการเงิน {fin.phase}</b><div className="text-xs text-slate-600">เงินใน{accById[cashId]?.name || 'บัญชีใช้จ่าย'} {pmoney(plan.pool)} → แบ่งไปสำรอง {pmoney(plan.emergency)} · ลงทุน {pmoney(plan.invest)} (แค่โอนระหว่างกระเป๋า)</div></button>
      )}
      {rb && <Sheet open onClose={() => setRb(false)} title="จัดเงินที่มีอยู่ตามขั้นการเงิน">
        <div className="space-y-2 text-sm" data-testid="rebalance-sheet">
          <div className="text-xs text-slate-600">บันทึกเป็น “โอนระหว่างกระเป๋า” เท่านั้น ยอดรวมไม่เปลี่ยน และไม่ยุ่งกับเงินกันชำระหนี้หรือเงินลงทุนเดิม</div>
          {[['ใช้ชีวิต (คงไว้)', plan.living, '#059669'], ['→ สำรองฉุกเฉิน', plan.emergency, '#16a34a'], ['→ ลงทุน', plan.invest, '#0284c7']].map(([k, v, c]) => (
            <div key={k} className="flex"><span className="flex-1" style={{ color: c }}>{k}</span><b className="num">{pmoney(v)}</b></div>))}
          <div className="text-[11px] text-slate-500">เหลือไว้ใช้ชีวิตอย่างน้อย {pmoney(plan.floor)} ให้พอค่าใช้จ่ายจำเป็นอีก {plan.days} วันจนถึงวันเงินเข้า (วันที่ {S.payday}){plan.floorWins ? ' ยอดนี้มากกว่า 50% ของเงินที่มี จึงใช้ยอดนี้แทน' : ''}</div>
          {!fin.emergencyWallets.length && <div className="text-[11px] text-amber-700">จะสร้างกระเป๋า “เงินสำรองฉุกเฉิน” ให้ด้วย</div>}
          <button type="button" className="w-full h-11 rounded-xl bg-emerald-600 text-white font-semibold" onClick={applyRebalance} data-testid="rebalance-go">ยืนยันจัดเงิน</button>
        </div>
      </Sheet>}
      <a href="#settings" className="block text-xs text-sky-700 underline" data-testid="fin-settings-link">ปรับการแบ่งเงินได้ที่ ตั้งค่า: กระเป๋าปลายทาง เป้าเงินสำรอง เกณฑ์หนี้ดอกเบี้ยสูง หมวดจำเป็น</a>
    </div>
  )
}
