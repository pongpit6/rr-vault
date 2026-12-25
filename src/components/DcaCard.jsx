/* ลงทุน DCA + กระสุนรอจังหวะ: this payday cycle's DCA (bought or not, streak), and the ammo wallet against its cap.
 * No market signals on purpose: when to use the ammo is your call. Buying from either wallet = record a trade from that wallet. */
import { useVault } from '../lib/useVault'
import { dcaStatus, finSettings, ammoCapOf } from '../lib/waterfall'
import { shortDate, pmoney } from '../lib/format'
import { Icon } from './ui'
import { GuideBtn } from './guideStore'
import { Dots } from './Dots'

export default function DcaCard({ onTrade }) {
  const { settings, accById, balances, txns } = useVault()
  const T = settings.allocation.targets, S = finSettings(settings)
  const dca = accById[T.invest], ammo = T.ammo && accById[T.ammo] && !accById[T.ammo].archived ? accById[T.ammo] : null
  if (!dca || !ammo) return null
  const st = dcaStatus(txns, dca.id, S.payday)
  const dBal = balances[dca.id] || 0, aBal = balances[ammo.id] || 0
  // the cap follows the DCA part of the latest split income
  const cap = S.ammoCapMonths > 0 ? ammoCapOf(txns) || null : null
  const ammoUses = txns.filter((t) => t.kind === 'trade' && t.side === 'buy' && t.account === ammo.id).length
  return (
    <section className="card p-3.5 space-y-2" data-testid="dca-card">
      <div className="flex items-center gap-2"><Icon name="trending" size={18} /><b className="flex-1 text-sm">ลงทุน DCA + กระสุนรอจังหวะ</b><GuideBtn to="life.dca" /></div>
      <div className={`rounded-xl border px-3 py-2 text-xs ${st.doneNow ? 'border-emerald-300 bg-emerald-50' : 'border-sky-300 bg-sky-50'}`} data-testid="dca-now" data-done={st.doneNow ? '1' : '0'}>
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <div className="font-semibold">รอบ DCA นี้ (เริ่ม {shortDate(st.cycleStart)}) {st.doneNow ? <span className="text-emerald-700">ซื้อแล้ว ✓</span> : <span className="text-sky-700">ยังไม่ได้ซื้อ</span>}</div>
            <div>ใน{dca.name} <b className="num">{pmoney(dBal)}</b> · ทำต่อเนื่อง <b>{st.streak}</b> รอบ</div>
          </div>
          {!st.doneNow && dBal > 0 && <button type="button" className="px-btn !py-1 !px-2 text-xs shrink-0" onClick={() => onTrade({ kind: 'trade', account: dca.id })} data-testid="dca-buy">บันทึกซื้อ</button>}
        </div>
      </div>
      <div className="rounded-xl border border-amber-300 bg-amber-50/60 px-3 py-2 text-xs" data-testid="ammo-box">
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <div className="font-semibold">{ammo.name} <b className="num">{pmoney(aBal)}</b>{cap ? <span className="font-normal text-slate-500"> / เพดาน {pmoney(cap, { decimals: false })}</span> : null}</div>
            {cap ? <div className="text-[10px] text-slate-500" data-testid="ammo-cap-why">เพดาน = {S.ammoCapMonths} × ส่วน DCA ของรายได้ล่าสุด ({pmoney(cap / S.ammoCapMonths, { decimals: false })}) · ตั้งค่าได้ที่ ตั้งค่า → การเงิน</div> : null}
            {cap ? <div className="h-1.5 rounded-full bg-amber-100 mt-1 overflow-hidden"><div className="h-full bg-amber-500" style={{ width: `${Math.min(100, (aBal / cap) * 100)}%` }} /></div> : null}
            <div className="text-[11px] text-slate-500 mt-1"><Dots>{aBal >= (cap || Infinity) ? 'กระสุนเต็มเพดาน · เงินที่เข้าใหม่จะไปเข้า DCA' : 'เก็บไว้ซื้อตอนราคาลงแรง คุณเลือกจังหวะเอง'} · ซื้อไปแล้ว {ammoUses} ครั้ง</Dots></div>
          </div>
          {aBal > 0 && <button type="button" className="px-btn !py-1 !px-2 text-xs shrink-0" onClick={() => onTrade({ kind: 'trade', account: ammo.id })} data-testid="ammo-buy">ใช้กระสุน</button>}
        </div>
      </div>
    </section>
  )
}
