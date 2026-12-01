import { useState } from 'react'
import { useVault } from '../lib/useVault'
import { useStore } from '../store'
import { money } from '../lib/format'
import { PHASES, EMERGENCY_STEPS, isEssential, finSettings } from '../lib/waterfall'
import { Sheet, Icon } from './ui'
import { PxIcon } from './px'

/**
 * Wallets → the allocation rules: the four phases (current one highlighted), the emergency target (6 / 9 / 12 months, changeable any time),
 * the high-interest line, the freedom multiplier and which categories count as essential.
 */
export default function PhasePanel() {
  const { fin, settings, categories } = useVault()
  const put = useStore((s) => s.put)
  const showToast = useStore((s) => s.showToast)
  const [cats, setCats] = useState(false)
  const S = finSettings(settings)
  const setFin = (patch) => put('settings', { ...settings, finance: { ...(settings.finance || {}), ...patch } })
  const createEmergency = () => {
    put('account', { id: 'acc-emergency', name: 'เงินสำรองฉุกเฉิน', type: 'emergency', icon: 'vault', color: '#16a34a', opening: 0, order: 3.5 })
    put('settings', { ...settings, allocation: { ...settings.allocation, targets: { ...settings.allocation.targets, emergency: 'acc-emergency' } } })
    showToast('สร้างกระเป๋าเงินสำรองฉุกเฉินแล้ว')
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
        <button type="button" className="w-full h-11 rounded-xl bg-emerald-600 text-white font-semibold text-sm flex items-center justify-center gap-2" onClick={createEmergency} data-testid="create-emergency">
          <Icon name="vault" size={16} /> สร้างกระเป๋าเงินสำรองฉุกเฉิน</button>
      )}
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
