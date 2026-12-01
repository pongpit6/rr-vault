import { useState } from 'react'
import { useVault } from '../lib/useVault'
import { useStore } from '../store'
import { money } from '../lib/format'
import { PHASES, EMERGENCY_STEPS, isEssential, finSettings, rebalancePlan } from '../lib/waterfall'
import { todayISO } from '../lib/format'
import { Sheet, Icon } from './ui'
import { PxIcon } from './px'

/**
 * Wallets → the allocation rules: the four phases (current one highlighted), the emergency target (6 / 9 / 12 months, changeable any time),
 * the high-interest line, the freedom multiplier and which categories count as essential.
 */
export default function PhasePanel() {
  const { fin, settings, categories, balances, accById } = useVault()
  const put = useStore((s) => s.put)
  const showToast = useStore((s) => s.showToast)
  const [cats, setCats] = useState(false)
  const [rb, setRb] = useState(false)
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
    const base = { kind: 'transfer', date: todayISO(), account: cashId, category: 'cat-transfer', createdAt: new Date().toISOString(), note: `จัดเงินที่มีอยู่ตาม Phase ${fin.phase} · ${fin.P.name}` }
    if (plan.emergency > 0) put('txn', { ...base, amount: plan.emergency, to: em })
    if (plan.invest > 0 && investId && investId !== cashId) put('txn', { ...base, amount: plan.invest, to: investId })
    setRb(false); showToast(`จัดเงินแล้ว: สำรอง ${money(plan.emergency)} · ลงทุน ${money(plan.invest)}`)
  }
  const expense = categories.filter((c) => c.kind === 'expense' && c.id !== 'cat-uncat')
  return (
    <div className="card p-4 space-y-3" data-testid="phase-panel">
      <div className="text-xs text-slate-600 leading-relaxed">เงินเข้าทุกครั้ง: <b className="text-violet-700">① เติมเงินกันหนี้ให้ครบก่อน</b> แล้วแบ่งส่วนที่เหลือตาม Phase ความมั่นคง (เปลี่ยนขึ้นลงเองตามเงินสำรองจริง)</div>
      <div className="space-y-1.5">
        {PHASES.slice(1).map((P) => (
          <div key={P.n} className={`rounded-xl border px-3 py-2 text-xs ${P.n === fin.phase ? 'border-emerald-400 bg-emerald-50 ring-2 ring-emerald-300' : 'border-slate-200'}`} data-testid={`phase-${P.n}`}>
            <div className="flex items-center gap-2"><PxIcon name={`ph_${P.n}`} size={20} /><b>Phase {P.n} · {P.name}</b>{P.n === fin.phase && <span className="ml-auto text-[10px] font-bold bg-emerald-500 text-white px-1.5 rounded">ตอนนี้</span>}</div>
            <div className="text-slate-500">{P.n === 3 ? `เงินสำรอง 3 เดือนขึ้นไป แต่ยังไม่ถึง ${S.emergencyMonths} เดือน` : P.n === 4 ? `เงินสำรองครบ ${S.emergencyMonths} เดือนแล้ว` : P.when}</div>
            <div className="mt-0.5 num">ใช้ชีวิต {P.living}% · สำรอง {P.emergency}% · ลงทุน {P.invest}%</div>
          </div>
        ))}
      </div>
      <div className="text-xs text-slate-600">เงินสำรองตอนนี้ <b className="num">{money(fin.emergency, { decimals: false })}</b> = <b>{fin.months >= 99 ? 'เต็ม' : fin.months.toFixed(1)} เดือน</b> ของ {money(fin.monthly, { decimals: false })}/เดือน (ค่าใช้จ่ายจำเป็น {money(fin.essMonthly, { decimals: false })} + ค่างวดหนี้ {money(fin.debtMonthly, { decimals: false })})</div>
      {!fin.emergencyWallets.length && (
        <button type="button" className="w-full h-11 rounded-xl bg-emerald-600 text-white font-semibold text-sm flex items-center justify-center gap-2" onClick={() => createEmergency()} data-testid="create-emergency">
          <Icon name="vault" size={16} /> สร้างกระเป๋าเงินสำรองฉุกเฉิน</button>
      )}
      {plan.emergency + plan.invest >= 1 && (
        <button type="button" className="w-full rounded-xl border-2 border-emerald-500 bg-emerald-50 px-3 py-2 text-left text-sm" onClick={() => setRb(true)} data-testid="rebalance-open">
          <b>จัดเงินที่มีอยู่ให้ตรงกับ Phase {fin.phase}</b><div className="text-xs text-slate-600">เงินใน{accById[cashId]?.name || 'บัญชีใช้จ่าย'} {money(plan.pool)} → แบ่งไปสำรอง {money(plan.emergency)} · ลงทุน {money(plan.invest)} (แค่โอนระหว่างกระเป๋า)</div></button>
      )}
      {rb && <Sheet open onClose={() => setRb(false)} title="จัดเงินที่มีอยู่ตาม Phase">
        <div className="space-y-2 text-sm" data-testid="rebalance-sheet">
          <div className="text-xs text-slate-600">บันทึกเป็น “โอนระหว่างกระเป๋า” เท่านั้น ยอดรวมไม่เปลี่ยน เงินกันหนี้และเงินลงทุนเดิมไม่ถูกแตะ</div>
          {[['ใช้ชีวิต (คงไว้)', plan.living, '#059669'], ['→ สำรองฉุกเฉิน', plan.emergency, '#16a34a'], ['→ ลงทุน', plan.invest, '#0284c7']].map(([k, v, c]) => (
            <div key={k} className="flex"><span className="flex-1" style={{ color: c }}>{k}</span><b className="num">{money(v)}</b></div>))}
          <div className="text-[11px] text-slate-500">ใช้ชีวิตเก็บไว้อย่างน้อยค่าใช้จ่ายจำเป็นถึงวันเงินเข้า (วันที่ {S.payday}) อีก {plan.days} วัน ≈ {money(plan.floor)}{plan.floorWins ? ' ซึ่งมากกว่า 50% จึงใช้ยอดนี้' : ''}</div>
          {!fin.emergencyWallets.length && <div className="text-[11px] text-amber-700">จะสร้างกระเป๋า “เงินสำรองฉุกเฉิน” ให้ด้วย</div>}
          <button type="button" className="w-full h-11 rounded-xl bg-emerald-600 text-white font-semibold" onClick={applyRebalance} data-testid="rebalance-go">ยืนยันจัดเงิน</button>
        </div>
      </Sheet>}
      <div>
        <div className="text-xs font-semibold mb-1">เป้าเงินสำรองระยะยาว (เข้า Phase 4)</div>
        <div className="flex gap-1.5">{[6, 9, 12].map((m) => (
          <button key={m} type="button" onClick={() => setFin({ emergencyMonths: m })} data-testid={`em-target-${m}`}
            className={`flex-1 h-9 rounded-lg border text-sm font-semibold ${S.emergencyMonths === m ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200'}`}>{m} เดือน</button>))}</div>
        <div className="text-[11px] text-slate-500 mt-1">ขั้นความมั่นคง: {EMERGENCY_STEPS.join(' / ')} เดือน · เป้าตอนนี้ {money(fin.targetAmt, { decimals: false })}</div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs">หนี้ดอกเบี้ยสูง ตั้งแต่ (%/ปี)
          <input className="field !py-1.5 num mt-1" inputMode="decimal" value={S.aprHigh} onChange={(e) => setFin({ aprHigh: Number(e.target.value.replace(/[^0-9.]/g, '')) || 0 })} data-testid="apr-high" /></label>
        <div className="text-xs">เงินเดือนเข้าทุกวันที่
          <a href="#settings" className="field !py-1.5 num mt-1 flex items-center justify-between" data-testid="payday" title="ตั้งที่หน้าตั้งค่า → วันเงินเดือนออก">{S.payday} <span className="text-[10px] text-sky-600">แก้ที่ตั้งค่า</span></a></div>
        <label className="text-xs">เป้าอิสรภาพ = รายจ่ายต่อปี ×
          <input className="field !py-1.5 num mt-1" inputMode="decimal" value={S.fiMult} onChange={(e) => setFin({ fiMult: Number(e.target.value.replace(/[^0-9.]/g, '')) || 25 })} data-testid="fi-mult" /></label>
      </div>
      <button type="button" className="text-xs underline text-slate-600" onClick={() => setCats(true)} data-testid="essential-open">หมวดค่าใช้จ่ายจำเป็น ({expense.filter(isEssential).length} หมวด) · แตะเพื่อปรับ</button>
      {cats && <Sheet open onClose={() => setCats(false)} title="หมวดค่าใช้จ่ายจำเป็น">
        <div className="text-xs text-slate-500 mb-2">หมวดที่จำเป็นใช้คำนวณเป้าเงินสำรองและส่วน “ใช้ชีวิต” · แตะเพื่อสลับ</div>
        <div className="grid grid-cols-2 gap-1.5" data-testid="essential-list">{expense.map((c) => { const on = isEssential(c); return (
          <button key={c.id} type="button" onClick={() => put('category', { ...c, essential: !on })} className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-sm text-left ${on ? 'border-emerald-400 bg-emerald-50' : 'border-slate-200'}`} data-testid={`ess-${c.id}`}>
            <Icon name={c.icon} size={15} /><span className="flex-1 truncate">{c.name}</span><span className={`text-[10px] font-bold ${on ? 'text-emerald-700' : 'text-slate-400'}`}>{on ? 'จำเป็น' : 'ไม่จำเป็น'}</span></button>) })}</div>
      </Sheet>}
    </div>
  )
}
