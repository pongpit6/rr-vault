/* Settings → การเงิน · ระบบแบ่งเงิน: where each part of income goes, the emergency target, the high-interest line,
 * the freedom multiplier and which categories count as essential. The money page keeps only the status (phase, rebalance). */
import { useState } from 'react'
import { useVault } from '../lib/useVault'
import { useStore } from '../store'
import { money, pmoney } from '../lib/format'
import { EMERGENCY_STEPS, isEssential, finSettings } from '../lib/waterfall'
import { isDebt } from '../lib/defaults'
import { Sheet, Icon } from './ui'
import { Info } from './px'

export default function FinanceSettings() {
  const { fin, settings, categories, accounts } = useVault()
  const put = useStore((s) => s.put)
  const [cats, setCats] = useState(false)
  const S = finSettings(settings)
  const setFin = (patch) => put('settings', { ...settings, finance: { ...(settings.finance || {}), ...patch } })
  const alloc = settings.allocation
  const saveAlloc = (patch) => put('settings', { ...settings, allocation: { ...alloc, ...patch } })
  const T = alloc.targets
  const ammoOn = !!(T.ammo && accounts.some((a) => a.id === T.ammo && !a.archived))
  // one tap: create the ammo wallet and point the split at it; the old investment wallet becomes the DCA wallet
  const enableAmmo = () => {
    const id = 'acc-ammo'
    if (!accounts.some((a) => a.id === id)) put('account', { id, name: 'กระสุนรอจังหวะ', type: 'invest', icon: 'target', color: '#f59e0b', opening: 0, order: 3 })
    else { const a = accounts.find((x) => x.id === id); if (a.archived) put('account', { ...a, archived: false }) }
    const inv = accounts.find((a) => a.id === T.invest)
    if (inv && inv.name === 'เงินลงทุน') put('account', { ...inv, name: 'ลงทุน DCA' })
    put('settings', { ...settings, allocation: { ...alloc, targets: { ...T, ammo: id } }, finance: { ...(settings.finance || {}), dcaPct: S.dcaPct, ammoCapMonths: S.ammoCapMonths } })
  }
  const expense = categories.filter((c) => c.kind === 'expense' && c.id !== 'cat-uncat')
  return (
    <div className="space-y-3" data-testid="finance-settings">
      <div className="card p-4 space-y-3">
      <div>
        <div className="text-xs font-semibold mb-1">เป้าเงินสำรองระยะยาว (เข้าขั้นการเงิน 4)</div>
        <div className="flex gap-1.5">{[6, 9, 12].map((m) => (
          <button key={m} type="button" onClick={() => setFin({ emergencyMonths: m })} data-testid={`em-target-${m}`}
            className={`flex-1 h-9 rounded-lg border text-sm font-semibold ${S.emergencyMonths === m ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200'}`}>{m} เดือน</button>))}</div>
        <div className="text-[11px] text-slate-500 mt-1">เป้าย่อยของเงินสำรอง: {EMERGENCY_STEPS.join(' / ')} เดือน · เป้าตอนนี้ {pmoney(fin.targetAmt, { decimals: false })}</div>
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
          <div className="card p-4 space-y-3" data-testid="invest-split">
            <div className="text-sm font-medium">แบ่งเงินลงทุน · DCA + กระสุนรอจังหวะ</div>
            <div className="text-xs text-slate-500">ส่วนลงทุนที่แบ่งได้แต่ละครั้ง แบ่งต่อเป็น <b>ลงทุน DCA</b> (ซื้อทุกรอบเงินเดือนเข้า วันที่ {S.payday}) กับ <b>กระสุนรอจังหวะ</b> (เก็บไว้ซื้อตอนราคาลงแรง เลือกจังหวะเอง) · ซื้ออะไรก็ได้ ไม่บังคับสินทรัพย์</div>
            {!ammoOn ? (
              <button type="button" className="w-full py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold" onClick={enableAmmo} data-testid="ammo-enable">เปิดใช้: สร้างกระเป๋า "กระสุนรอจังหวะ"</button>
            ) : <>
              <div>
                <div className="text-xs font-semibold mb-1">สัดส่วน DCA : กระสุน</div>
                <div className="grid grid-cols-5 gap-1.5" data-testid="dca-pct">
                  {[30, 40, 50, 60, 70].map((v) => <button key={v} type="button" onClick={() => setFin({ dcaPct: v })} className={`py-1.5 rounded-xl border text-xs font-semibold ${S.dcaPct === v ? 'bg-sky-600 text-white border-sky-600' : 'border-slate-200'}`}>{v}:{100 - v}</button>)}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold mb-1">เพดานกระสุน</div>
                <div className="grid grid-cols-3 gap-1.5" data-testid="ammo-cap">
                  {[[6, '6 เดือน'], [12, '12 เดือน'], [0, 'ไม่มีเพดาน']].map(([v, l]) => <button key={v} type="button" onClick={() => setFin({ ammoCapMonths: v })} className={`py-1.5 rounded-xl border text-xs font-semibold ${S.ammoCapMonths === v ? 'bg-sky-600 text-white border-sky-600' : 'border-slate-200'}`}>{l}</button>)}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">{S.ammoCapMonths ? `กระสุนเก็บได้ถึง ${S.ammoCapMonths} เท่าของส่วน DCA ที่เข้าแต่ละครั้ง (ราว ${S.ammoCapMonths} เดือน) ส่วนที่เกินจะไปเข้า DCA ให้เอง เงินไม่ค้างเฉย ๆ` : 'กระสุนสะสมได้ไม่จำกัด'}</div>
              </div>
            </>}
          </div>
          <div className="card p-4 space-y-3" data-testid="alloc-targets">
            <div className="text-sm font-medium">ปลายทางของแต่ละส่วน</div>
            {[['reserve', '① กันชำระหนี้'], ['cash', '② ใช้ชีวิต'], ['emergency', '③ สำรองฉุกเฉิน'], ['invest', ammoOn ? '④ ลงทุน DCA' : '④ ลงทุน'], ...(ammoOn ? [['ammo', '④ กระสุนรอจังหวะ']] : [])].map(([k, label]) => (
              <div key={k} className="flex items-center gap-3">
                <span className="text-sm text-slate-600 w-28 shrink-0">{label}</span>
                <select className="field !py-2" value={alloc.targets[k] || (k === 'emergency' ? fin.emergencyWallets[0]?.id || '' : '')} onChange={(e) => saveAlloc({ targets: { ...alloc.targets, [k]: e.target.value } })} data-testid={`target-${k}`}>
                  {k === 'emergency' && !fin.emergencyWallets.length && <option value="">ยังไม่มีกระเป๋าสำรองฉุกเฉิน</option>}
                  {accounts.filter((a) => !isDebt(a) && !a.archived && (k !== 'emergency' || a.type === 'emergency')).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            ))}
            <div className="flex items-center gap-3">
              <span className="text-sm text-slate-600 w-28 shrink-0">ดึงเงินมากันหนี้จาก</span>
              <select className="field !py-2" value={settings.earmarkFrom} onChange={(e) => put('settings', { ...settings, earmarkFrom: e.target.value })}>
                {accounts.filter((a) => !isDebt(a) && !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div className="flex gap-2 text-xs text-slate-500 pt-1"><Info size={14} className="shrink-0 mt-0.5" />
              ลำดับคือ ① กันเงินจ่ายหนี้ให้ครบก่อน (อัตโนมัติ) ② ใช้ชีวิต ③ สำรองฉุกเฉิน ④ ลงทุน ตามขั้นการเงิน · ยอด “กันชำระหนี้” เท่ากับหนี้ที่ต้องจ่ายเสมอ ระบบย้ายจากเงินใช้ได้ให้เอง · เงินที่คนอื่นยังไม่คืน ไม่นับรวม · ปรับตัวเลขเฉพาะครั้งได้ในหน้าบันทึกรายรับ</div>
          </div>
    </div>
  )
}
