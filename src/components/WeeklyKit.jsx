import { requestPct, merchantLv } from '../lib/merchant'
import { useStore } from '../store'
import { POLICIES, ROUTE_XP } from '../lib/weekly'
import { MAP_BY_ID, itemName } from '../lib/farm'
import { V2_CAP } from '../lib/services'
import { catOf } from '../lib/gameLedger'

/** weekly town policy (Town → overview) */
export function PolicyCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const cur = rpg.town?.policy
  return (
    <section className="px-card p-3" data-testid="town-policy">
      <div className="font-semibold text-sm">📜 นโยบายเมืองสัปดาห์นี้ <span className="text-[11px] font-normal text-slate-500">เลือกได้ 1 ข้อ ฟรี เปลี่ยนได้ระหว่างสัปดาห์ · เริ่มใหม่ทุกวันจันทร์</span></div>
      <div className="grid grid-cols-2 gap-1.5 mt-2">{POLICIES.map((p) => {
        const on = cur?.id === p.id
        return (
          <button key={p.id} type="button" aria-pressed={on} data-testid={`policy-${p.id}`} onClick={() => { if (!on && rpg.setPolicy(p.id)) showToast(`ใช้นโยบาย ${p.name}`) }}
            className={`px-inner p-1.5 text-left text-[11px] ${on ? 'ring-2 ring-emerald-500 bg-emerald-50' : ''}`}>
            <b>{p.icon} {p.name}</b>{on && <span className="text-emerald-700"> ✓</span>}<span className="block text-slate-600">{p.what}</span>
          </button>)
      })}</div>
      {!cur && <div className="text-[11px] text-amber-700 mt-1.5">ยังไม่ได้เลือกนโยบายของสัปดาห์นี้ (ไม่เลือกก็ไม่มีผลอะไร)</div>}
    </section>
  )
}

/** merchant requests (Market → bag) */
export function RequestsCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, rp = 1 + requestPct(merchantLv(f.merchant?.xp)) / 100, list = (rpg.weekly?.requests || []).map((rq) => ({ ...rq, fiat: Math.round(rq.fiat * rp) }))
  return (
    <section className="px-card p-3" data-testid="merchant-requests">
      <div className="font-semibold text-sm">🛒 คำขอพ่อค้าประจำสัปดาห์ <span className="text-[11px] font-normal text-slate-500">ส่งครบจำนวนได้ราคาขาย +20% และของหายาก 1 ชิ้น · ส่งได้ครั้งเดียวต่อคำขอ</span></div>
      <div className="space-y-1.5 mt-2">{list.map((rq) => {
        const have = f.bag?.[rq.k] || 0, done = !!f.requests?.[rq.id], ready = !done && have >= rq.qty
        return (
          <div key={rq.id} className={`px-inner p-2 flex items-center gap-2 text-[12px] ${done ? 'bg-emerald-50' : ''}`} data-testid="request-row">
            <span className="flex-1 min-w-0"><b>{itemName(rq.k)}</b> × {rq.qty} <span className="text-slate-500">(มี {have})</span>
              <span className="block text-[10px] text-slate-600">ได้ {rq.fiat.toLocaleString()} FIAT + {Object.entries(rq.bonus).map(([k, v]) => `${itemName(k)} ${v}`).join(' ')}</span></span>
            {done ? <span className="text-emerald-700 text-[11px]">ส่งแล้ว ✓</span>
              : <button className={`px-btn !py-0.5 !px-2 text-[11px] ${ready ? 'ready' : ''}`} disabled={!ready} data-testid={`request-give-${rq.id}`}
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
      🧭 เส้นทางนำโชคสัปดาห์นี้: <b>{m.name}</b> · EXP ล่าที่นี่ +{ROUTE_XP}% <span className="text-[10px] text-slate-500">(รวมกับระบบใหม่อื่นไม่เกิน +{V2_CAP.xp}%)</span>
    </div>
  )
}

/** W26: quest history — rewards already received, newest first (from the game ledger) */
export function QuestHistory({ rpg }) {
  const log = (rpg.econData?.econLog || []).filter((e) => catOf(e) === 'quest' || ['🤺', '🛒'].includes(e.icon)).slice(-15).reverse()
  if (!log.length) return null
  return (
    <section className="px-card p-3" data-testid="quest-history">
      <div className="font-semibold text-sm">🗂️ รางวัลที่รับแล้ว <span className="text-[11px] font-normal text-slate-500">ล่าสุด {log.length} รายการ · ดูทั้งหมดได้ที่ ภาพรวม → เศรษฐกิจ</span></div>
      <div className="mt-1.5 space-y-0.5">{log.map((e, i) => (
        <div key={e.id || i} className="flex items-center gap-2 text-[11px]"><span className="text-slate-400 shrink-0">{new Date(e.at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</span><span className="flex-1 truncate">{e.icon} {e.text}</span>{e.fiat ? <b className="num text-emerald-700">+{e.fiat}</b> : null}{e.gold ? <b className="num text-amber-700"> +{e.gold}G</b> : null}</div>))}</div>
    </section>
  )
}
