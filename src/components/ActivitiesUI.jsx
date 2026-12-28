/**
 * One activity's game on top of everything (the page that lists them is play/GameHome.jsx). Each activity has its own screen in
 * activity/*V3.jsx; Crystal Duel and the ticket shop sit on a stage. The first boards were removed on 25 Dec 2026.
 */
import { Suspense, useState } from 'react'
import { useStore } from '../store'
import { lazyPage } from '../lib/lazyPage'
import { todayBkk } from '../lib/bkkDate'
import { weekKey } from '../lib/town'
import { ACT_NAME } from '../lib/gameNames'
import { TICKET_WEEK, EXCHANGE, CHEST, COMMON, ticketsLeftWeek, ticketsPending, limitKey } from '../lib/missions'
import { itemName } from '../lib/farm'
import { GameStage } from './GameStage'
import FishV3 from './activity/FishV3'
import GardenV3 from './activity/GardenV3'
import CraftV3 from './activity/CraftV3'
import SiegeV3 from './activity/SiegeV3'
import BossV3 from './activity/BossV3'
import TourneyV3 from './activity/TourneyV3'
import TrailV3 from './activity/TrailV3'
import BoardV3 from './activity/BoardV3'
import CardPuzzleV3 from './activity/CardPuzzleV3'
import MerchantV3 from './activity/MerchantV3'
import { Dots } from './Dots'

// Crystal Duel loads its 892-card data only when opened
const DuelPage = lazyPage(() => import('./DuelUI')), DigitalGate = lazyPage(() => import('./dg/DigitalGate')), RingGame = lazyPage(() => import('./ring/RingGame'))
/** activity → its screen and the name on top */
const SCREENS = {
  siege: [SiegeV3, ACT_NAME.siege], boss: [BossV3, ACT_NAME.boss], trail: [TrailV3, ACT_NAME.trail], cp: [CardPuzzleV3, ACT_NAME.cp], tourney: [TourneyV3, ACT_NAME.tourney],
  craft: [CraftV3, ACT_NAME.craft], board: [BoardV3, ACT_NAME.board], garden: [GardenV3, ACT_NAME.garden], fish: [FishV3, ACT_NAME.fish], merchant: [MerchantV3, ACT_NAME.merchant],
}

export function ActBoard({ rpg, id, onClose }) {
  const close = () => onClose(null), V = SCREENS[id]
  if (V) { const [C, name] = V; return <C rpg={rpg} title={name} onClose={close} /> }
  if (id === 'shop') return <GameStage id="shop" title={ACT_NAME.shop} bg="st_ticket" actors={[['hero', 30], ['npc_merchant', 34, 'left']]} status={`🎟️ ${rpg.farm?.tickets?.bal || 0} ใบ`} onClose={close}><TicketShop rpg={rpg} /></GameStage>
  if (id === 'ring') return <Suspense fallback={null}><RingGame rpg={rpg} onClose={close} /></Suspense>
  if (id === 'gate') return <Suspense fallback={null}><DigitalGate onClose={close} /></Suspense>
  if (id === 'duel') return <GameStage id="duel" title="Crystal Duel" bg="big/duelroom" room="duel-room" actors={[['hero', 30], ['npc_teacher', 30, 'left']]} status="เกมการ์ด 3 เลน · ดวลกับคนในเมือง" onClose={close}><Suspense fallback={<div className="text-[12px] text-slate-500 p-4 text-center">กำลังสับการ์ด…</div>}><DuelPage rpg={rpg} /></Suspense></GameStage>
  return null
}

/* ---------------- the ticket shop ---------------- */
function TicketBar({ rpg }) {
  const t = rpg.farm?.tickets || {}, wk = rpg.weekly?.week
  return <div className="px-inner px-2.5 py-1.5 flex items-center gap-x-2 flex-wrap text-[14px]" data-testid="ticket-bar"><span className="text-lg">🎟️</span><b>ตั๋วผจญภัย {t.bal || 0}</b><span className="text-slate-600 text-[12px]">สัปดาห์นี้รับแล้ว {TICKET_WEEK - ticketsLeftWeek(t, wk)}/{TICKET_WEEK}</span>{ticketsPending(t) > 0 && <span className="text-amber-700 text-[12px] font-semibold" data-testid="ticket-pending" title="รางวัลครั้งเดียวที่เกินเพดานสัปดาห์ จะเข้ากระเป๋าเองเมื่อขึ้นสัปดาห์ใหม่">· ค้างรับ {ticketsPending(t)}</span>}</div>
}

function TicketShop({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, t = f.tickets || {}, wk = weekKey(), mo = todayBkk().slice(0, 7)
  const [pick, setPick] = useState('herb'), [opened, setOpened] = useState(null)
  return (
    <div className="space-y-2" data-testid="ticket-shop">
      <TicketBar rpg={rpg} />
      <div className="text-[13px] leading-relaxed text-slate-700"><Dots>ตั๋วได้จากกิจกรรม รวมกันไม่เกินสัปดาห์ละ {TICKET_WEEK} ใบ · แลกเป็น FIAT ได้น้อย เพื่อให้ของที่ได้จากมอนยังมีค่า · วัสดุที่เลือกได้: <select className="border border-slate-500 bg-white rounded px-1.5 min-h-[36px]" value={pick} onChange={(e) => setPick(e.target.value)} data-testid="pick-mat">{COMMON.map((k) => <option key={k} value={k}>{itemName(k)}</option>)}</select></Dots></div>
      {opened && <div className="px-inner p-2 flex items-center gap-2 bg-amber-50"><img src="./sprites/chest_open.png" alt="" width={40} height={40} className="fx-pop" style={{ imageRendering: 'pixelated', animationIterationCount: 1, animationFillMode: 'none' }} /><b className="text-[13px]">หีบผจญภัย: {opened}</b></div>}
      <div className="grid grid-cols-2 gap-1.5">{EXCHANGE.map((x) => {
        const used = x.limit && f.exch?.[x.id]?.key === limitKey(x.limit.per, wk, mo) ? f.exch[x.id].n : 0, owned = x.give.cosmetic && rpg.cosmetics?.[x.give.cosmetic]
        const can = (t.bal || 0) >= x.cost && (!x.limit || used < x.limit.n) && !owned
        return (
          <button key={x.id} disabled={!can} className={`px-inner p-2 text-left text-[13px] min-h-[56px] ${can ? 'active:scale-[.98]' : 'opacity-85'} ${x.id === 'chest' ? 'col-span-2' : ''} ${x.id === 'gold' ? 'bg-amber-50' : ''}`} data-testid={`ex-${x.id}`}
            onClick={() => { const r = rpg.exchangeTickets(x.id, pick); if (r?.chest) setOpened(r.chest.text); else if (r) showToast(`แลก${x.name}แล้ว`) }}>
            <b>{x.id === 'chest' ? '🎁 ' : x.id === 'gold' ? '🪙 ' : ''}{x.name}</b><span className="block text-[12px] text-slate-600">🎟️ {x.cost}{x.limit ? ` · ${x.limit.per === 'week' ? 'สัปดาห์ละ' : x.limit.per === 'month' ? 'เดือนละ' : 'ได้'} ${x.limit.n} ครั้ง${x.limit.per !== 'ever' ? ` (แลกแล้ว ${used})` : ''}` : ''}{owned ? ' · มีแล้ว' : (t.bal || 0) < x.cost ? ` · ขาด ${x.cost - (t.bal || 0)} ใบ` : ''}</span>
            {x.id === 'chest' && <span className="block text-[12px] text-slate-600">{CHEST.map((c) => `${Math.round(c.p * 100)}% ${c.text}`).join(' · ')}</span>}</button>)
      })}</div>
    </div>
  )
}
