import { En } from './EnTitle'
import { requestPct, merchantLv } from '../lib/merchant'
import { Chips, Info } from './IconChips'
import { useStore } from '../store'
import { POLICIES, ROUTE_XP } from '../lib/weekly'
import { MAP_BY_ID, itemName } from '../lib/farm'
import ItemIcon from './ItemIcon'
import { DropHint, openItem } from './FarmKit'
import { V2_CAP } from '../lib/services'
import { catOf } from '../lib/gameLedger'

/** weekly town policy (Town → overview) */
export function PolicyCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const cur = rpg.town?.policy
  return (
    <section className="px-card p-3" data-testid="town-policy">
      <div className="font-semibold text-sm"><En t="📜 Town Policy" th="นโยบายเมืองสัปดาห์นี้" /> <Info label="นโยบายเมือง">เลือกได้ 1 ข้อ ฟรี เปลี่ยนได้ระหว่างสัปดาห์ · เริ่มใหม่ทุกวันจันทร์</Info></div>
      <div className="grid grid-cols-2 gap-1.5 mt-2">{POLICIES.map((p) => {
        const on = cur?.id === p.id
        return (
          <button key={p.id} type="button" aria-pressed={on} data-testid={`policy-${p.id}`} onClick={() => { if (!on && rpg.setPolicy(p.id)) showToast(`ใช้นโยบาย ${p.name}`) }}
            className={`px-inner p-1.5 text-left text-[11px] ${on ? 'ring-2 ring-emerald-500 bg-emerald-50' : ''}`}>
            <b>{p.icon} {p.name}</b>{on && <span className="text-emerald-700"> ✓</span>}<Chips className="mt-0.5" size={12} items={[p.income ? { e: '💵', v: `${p.income > 0 ? '+' : '−'}${Math.abs(p.income)}%`, tip: 'รายได้เมือง', tone: p.income > 0 ? 'gain' : 'cost' } : null, p.happy ? { e: '😊', v: `${p.happy > 0 ? '+' : '−'}${Math.abs(p.happy)}`, tip: 'ความสุขเมือง', tone: p.happy > 0 ? 'gain' : 'cost' } : null, p.raid ? { e: '🛡', v: `+${p.raid}%`, tip: 'ป้องกันเมืองตอนถูกบุก', tone: 'gain' } : null, p.xp ? { e: '⭐', v: `+${p.xp}%`, tip: 'EXP ล่า (อยู่ในเพดานรวม)', tone: 'gain' } : null]} />
          </button>)
      })}</div>
      {!cur && <div className="text-[11px] text-amber-700 mt-1.5">สัปดาห์นี้ยังไม่ได้เลือกนโยบาย (ไม่เลือกก็ไม่เสียอะไร)</div>}
    </section>
  )
}

/** merchant requests (Market → bag) */
export function RequestsCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, rp = 1 + requestPct(merchantLv(f.merchant?.xp)) / 100, list = (rpg.weekly?.requests || []).map((rq) => ({ ...rq, fiat: Math.round(rq.fiat * rp) }))
  return (
    <section className="px-card p-3" data-testid="merchant-requests">
      <div className="font-semibold text-sm flex items-center gap-1"><En t="🛒 Trader Requests" th="คำขอพ่อค้าสัปดาห์นี้" /> <span className="ml-auto text-[11px] font-normal text-slate-600" title="ส่งครบจำนวนได้ราคาขาย +20% และของหายาก 1 ชิ้น · ส่งได้ครั้งเดียวต่อคำขอ">+20% · 🎁 · 1 ครั้ง</span></div>
      <div className="space-y-1.5 mt-2">{list.map((rq) => {
        const have = f.bag?.[rq.k] || 0, done = !!f.requests?.[rq.id], ready = !done && have >= rq.qty
        return (
          <div key={rq.id} className={`px-inner p-2 flex items-center gap-2 text-[13px] ${done ? 'bg-emerald-50' : ''}`} data-testid="request-row">
            <button type="button" onClick={() => openItem(rq.k)} className="shrink-0" title="แตะเพื่อดูว่าดรอปจากไหน"><ItemIcon k={rq.k} size={34} /></button>
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-1"><b className="truncate">{itemName(rq.k)}</b><span className="num text-slate-700 shrink-0">{Math.min(have, rq.qty)}/{rq.qty}</span></span>
              <span className="block h-2 border border-slate-800 bg-white my-0.5"><span className="block h-full" style={{ width: `${Math.min(100, (have / rq.qty) * 100)}%`, background: done || ready ? '#10b981' : '#f59e0b' }} /></span>
              <span className="flex items-center gap-1.5 flex-wrap"><span className="text-[11px] text-slate-700">💰{rq.fiat.toLocaleString()} {Object.entries(rq.bonus).map(([k, v]) => <span key={k} className="inline-flex items-center"><ItemIcon k={k} size={14} />{v}</span>)}</span>{!done && !ready && <DropHint k={rq.k} />}</span>
            </span>
            {done ? <span className="text-emerald-700 text-[12px] font-bold">ส่งแล้ว ✓</span>
              : <button className={`px-btn !py-1 !px-2 text-[12px] ${ready ? 'ready' : ''}`} disabled={!ready} data-testid={`request-give-${rq.id}`}
                onClick={() => showToast(rpg.fulfillRequest(rq.id) ? `ส่งของแล้ว ได้ ${rq.fiat} FIAT` : 'ของยังไม่ครบ')}>{ready ? 'ส่งของ' : `ขาด ${rq.qty - have}`}</button>}
          </div>)
      })}</div>
    </section>
  )
}

/** weekly route buff strip (Adventure → hunt) */
export function RouteStrip({ rpg }) {
  const id = rpg.weekly?.route, m = MAP_BY_ID[id]
  if (!m) return null
  return (
    <div className="px-inner px-2.5 py-1.5 text-[12px] bg-sky-50" data-testid="route-buff">
      🧭 เส้นทางนำโชคสัปดาห์นี้: <b>{m.name}</b> · ล่าที่นี่ได้ EXP +{ROUTE_XP}% <span className="text-[10px] text-slate-500">(รวมกับระบบเสริมอื่นไม่เกิน +{V2_CAP.xp}%)</span>
    </div>
  )
}

/** W26: quest history — rewards already received, newest first (from the game ledger) */
export function QuestHistory({ rpg }) {
  const log = (rpg.econData?.econLog || []).filter((e) => catOf(e) === 'quest' || ['🤺', '🛒'].includes(e.icon)).slice(-15).reverse()
  if (!log.length) return null
  return (
    <section className="px-card p-3" data-testid="quest-history">
      <div className="font-semibold text-sm"><En t="🗂️ Claimed Rewards" th="รางวัลที่รับแล้ว" /> <span className="text-[11px] font-normal text-slate-500">ล่าสุด {log.length} รายการ · ดูทั้งหมดได้ที่ Town › Economy</span></div>
      <div className="mt-1.5 space-y-0.5">{log.map((e, i) => (
        <div key={e.id || i} className="flex items-center gap-2 text-[11px]"><span className="text-slate-400 shrink-0">{new Date(e.at).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short' })}</span><span className="flex-1 truncate">{e.icon} {e.text}</span>{e.fiat ? <b className="num text-emerald-700">+{e.fiat}</b> : null}{e.gold ? <b className="num text-amber-700"> +{e.gold}G</b> : null}</div>))}</div>
    </section>
  )
}
