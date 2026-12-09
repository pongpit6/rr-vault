/**
 * Herb garden (50 herbs) and the pond (50 fish in 5 waters) — Work's catalogue of 9 Dec 2026 (herbFish.js).
 * Both are full game boards (GameBoard.jsx): the garden has three soil beds where plants grow through four stages,
 * a watering can for care and a basket for the harvest; the pond has a cast → bobber → bite → reel → catch sequence.
 * Real-world facts and references live in the big two-page 📖 book of each.
 * Art: stand-ins (emoji in rarity colours, code-drawn soil/bobber/line, existing backdrops); the PixelLab list is in
 * claude/backlog.md §5.
 */
import { useEffect, useRef, useState } from 'react'
import { Actor } from './GameScene'
import { EmoText } from './px'
import { GameBoard, BoardModal, BBtn, Chip, BigBook } from './GameBoard'
import { todayBkk } from '../lib/bkkDate'
import { withNpc, npcService } from '../lib/services'
import { CAMP_SUP_DAYS } from '../lib/camp'
import * as HF from '../lib/herbFish'
import { weekKey as weekKeyOf } from '../lib/town'
import { sfx } from '../lib/sfx'

const hrs = (ms) => (ms >= 86400000 ? `${Math.floor(ms / 86400000)} วัน ${Math.floor((ms % 86400000) / 3600000)} ชม.` : `${Math.max(1, Math.ceil(ms / 3600000))} ชม.`)
const Rar = ({ r, big }) => <span className={`${big ? 'text-[13px] px-1.5' : 'text-[11px] px-1'} font-bold rounded border border-slate-900 text-white`} style={{ background: HF.RARITY_COLOR[r] }}>{HF.RARITY_TH[r]}</span>
/** an emoji drawn big (pixel icon when mapped, else the emoji at that font size) */
export const Big = ({ t, s }) => <span className="inline-block leading-none" style={{ fontSize: s }}><EmoText text={t} size={s} /></span>
export const HerbIc = ({ id, size = 22, dim }) => <span className="inline-block leading-none" style={{ fontSize: size, filter: dim ? 'grayscale(1) opacity(.35)' : `drop-shadow(0 0 3px ${HF.RARITY_COLOR[HF.HERB[id]?.rarity]})` }}><EmoText text={HF.HERB[id]?.mat.includes('เหง้า') ? '🫚' : HF.HERB[id]?.mat.includes('กล้า') ? '🌳' : '🌿'} size={size} /></span>
export const FishIc = ({ sp, size = 22, dim }) => { const r = HF.FISH_SP[sp]?.rarity; return <span className="inline-block leading-none" style={{ fontSize: size, filter: dim ? 'grayscale(1) brightness(.25)' : `drop-shadow(0 0 3px ${HF.RARITY_COLOR[r]})` }}><EmoText text={{ common: '🐟', uncommon: '🐠', rare: '🐡', epic: '✨' }[r] || '🐟'} size={size} /></span> }
const Refs = ({ refs }) => <div className="flex flex-wrap gap-2">{(refs || []).map((x, i) => <a key={i} href={x.u} target="_blank" rel="noreferrer noopener" className="text-[13px] text-sky-700 underline">{x.t}</a>)}</div>

/** short messages that float on the board (they turn with it, unlike page toasts) */
function useSay() {
  const [m, setM] = useState(null), n = useRef(0)
  const say = (text, color = '#fef3c7') => { const k = ++n.current; setM({ text, color, k }); setTimeout(() => setM((x) => (x?.k === k ? null : x)), 2200) }
  const node = m && <div key={m.k} className="absolute left-1/2 -translate-x-1/2 gb-banner pointer-events-none" style={{ top: 92, zIndex: 35 }} data-testid="board-say"><span className="bg-slate-900/90 border-2 border-white/40 rounded-lg px-4 py-1.5 text-[18px] font-bold" style={{ color: m.color }}><EmoText text={m.text} size={18} /></span></div>
  return [node, say]
}

/* ======================= 🌿 herb garden board ======================= */
const BED_X = [378, 556, 745], BED_Y = 352, BASKET = { x: 884, y: 470 }, CAN = { x: 828, y: 336, w: 118, h: 104 } // beds and can of stage_garden.png
const stageOf = (st) => (st.ready ? 3 : st.pct >= 0.55 ? 2 : st.pct >= 0.25 ? 1 : 0)
const STAGE_TH = ['ต้นกล้า', 'กำลังแตกใบ', 'ใกล้โต', 'พร้อมเก็บ!']

export function HerbGarden({ rpg, onClose, title, status }) {
  const f = rpg.farm || {}, hb = { plots: {}, inv: {}, found: {}, ...(f.herb || {}) }, now = Date.now(), wk = weekKeyOf()
  const [modal, setModal] = useState(null) // {k:'shop'|'care'|'inv'|'book', pk?}
  const [fx, setFx] = useState(null) // {k:'water'|'harvest'|'plant', pk, n}
  const [farmer, setFarmer] = useState(1)
  const [sayNode, say] = useSay()
  const [, setT] = useState(0)
  useEffect(() => { const t = setInterval(() => setT((x) => x + 1), 30000); return () => clearInterval(t) }, [])
  const old = Object.values(f.missions || {}).filter((m) => m.kind === 'garden')
  const keys = Array.from({ length: Math.max(0, HF.HERB_PLOTS - old.length) }, (_, i) => `p${i}`)
  const kinds = HF.harvestedKinds(hb), left = HF.quotaLeft(hb.sold, wk, HF.HERB_SELL_WEEK)
  const used = hb.used?.day === todayBkk() ? hb.used.n : 0
  const nInv = Object.values(hb.inv).reduce((a, b) => a + b, 0)
  const bedAt = (k) => BED_X[k + old.length] ?? BED_X[k]

  const water = (pk, k) => { setFarmer(k); setFx({ k: 'water', pk, n: Date.now() }); sfx('click'); setTimeout(() => { setFx(null); setModal({ k: 'care', pk }) }, 1300) }
  const harvest = (pk, k) => {
    setFarmer(k)
    const r = rpg.herbHarvest(pk); if (!r) return
    setFx({ k: 'harvest', pk, n: Date.now(), id: r.id, got: r.n, x: bedAt(k) }); sfx('coin')
    say(`🧺 ${HF.HERB[r.id].name} ×${r.n}${r.first ? ' · ชนิดใหม่ลงสมุด!' : ''}`, '#bbf7d0')
    setTimeout(() => setFx(null), 1300)
  }
  const planted = (pk, id) => { setModal(null); const k = keys.indexOf(pk); setFarmer(k + old.length); setFx({ k: 'plant', pk, n: Date.now(), id }); say(`🌱 ปลูก${HF.HERB[id].name}แล้ว`); setTimeout(() => setFx(null), 900) }

  return (
    <GameBoard id="garden" title={title || 'สวนสมุนไพร'} bg="stage_garden" status={status} onClose={onClose}
      modal={<>
        {modal?.k === 'shop' && <HerbShop rpg={rpg} hb={hb} pk={modal.pk} onClose={() => setModal(null)} onDone={planted} />}
        {modal?.k === 'care' && <CareCard rpg={rpg} pk={modal.pk} plot={hb.plots[modal.pk]} onClose={() => setModal(null)} />}
        {modal?.k === 'inv' && <HerbInv rpg={rpg} hb={hb} left={left} say={say} onClose={() => setModal(null)} />}
        {modal?.k === 'book' && <BigBook title={`📖 สมุดสมุนไพร ${kinds}/${HF.HERBS.length}`} testid="herb-book" onClose={() => setModal(null)}
          sections={Object.keys(HF.HERB_TIER).map((r) => ({ name: HF.RARITY_TH[r], items: HF.HERBS.filter((H) => H.rarity === r).map((H) => ({ id: H.id, seen: Boolean(hb.found[H.id]?.at), label: H.name, icon: <HerbIc id={H.id} size={50} dim={!hb.found[H.id]?.at} /> })) }))}
          render={(id) => <HerbPage id={id} fd={hb.found[id]} />} />}
      </>}>
      <div data-testid="herb-garden">
        {/* counters */}
        <div className="absolute flex gap-1.5 flex-wrap" style={{ left: 12, top: 54, zIndex: 20 }}>
          <Chip>{`🌱 พบแล้ว ${kinds}/${HF.HERBS.length}`}</Chip>
          <Chip>{`💰 รับซื้อสัปดาห์นี้ ${left}/${HF.HERB_SELL_WEEK}`}</Chip>
          {hb.equip && <Chip className="!bg-lime-700/85">{`⚔ ติด ${HF.HERB[hb.equip].name} ${used}/${HF.HERB_USE_DAY} วันนี้`}</Chip>}
        </div>
        {/* hero at the gate, the farmer walks to the bed in use */}
        <div className="absolute" style={{ left: 60, top: 330, zIndex: 6 }}><Actor who="hero" size={124} /></div>
        <div className="absolute" style={{ left: (BED_X[farmer] ?? 556) - 150, top: 326, zIndex: 7, transition: 'left .9s ease-in-out' }}><Actor who="npc_farmer" size={108} /></div>
        {/* beds */}
        {old.map((m, i) => <OldBed key={m.id} m={m} x={BED_X[i]} rpg={rpg} say={say} />)}
        {keys.map((pk, k) => <Bed key={pk} pk={pk} k={k} x={bedAt(k)} pl={hb.plots[pk]} now={now} fx={fx?.pk === pk ? fx : null}
          onPlant={() => { setFarmer(k + old.length); setModal({ k: 'shop', pk }) }} onWater={() => water(pk, k + old.length)} onHarvest={() => harvest(pk, k + old.length)} />)}
        {/* harvest flying to the basket */}
        {fx?.k === 'harvest' && Array.from({ length: fx.got }, (_, i) => <div key={i} className="absolute gb-fly pointer-events-none" style={{ left: fx.x - 20, top: BED_Y - 90, zIndex: 25, '--tx': `${BASKET.x - fx.x + 10 + i * 6}px`, '--ty': `${BASKET.y - BED_Y + 80}px`, '--dur': '.8s', animationDelay: `${i * 0.12}s` }}><HerbIc id={fx.id} size={40} /></div>)}
        {/* basket + book */}
        <button type="button" onClick={() => setModal({ k: 'inv' })} className={`absolute flex flex-col items-center ${fx?.k === 'harvest' ? 'gb-pulse' : ''}`} style={{ left: BASKET.x - 50, top: BASKET.y - 20, width: 100, zIndex: 20 }} data-testid="open-inv">
          <Big t="🧺" s={60} /><Chip>{`คลัง ${nInv}`}</Chip></button>
        <BBtn testid="open-book" onClick={() => setModal({ k: 'book' })} className="absolute !py-2" style={{ right: 16, top: 54, zIndex: 20 }}>{`📖 สมุด ${kinds}/${HF.HERBS.length}`}</BBtn>
        <div className="absolute text-center" style={{ left: 180, right: 180, bottom: 8, zIndex: 20 }}><Chip className="!text-[13px]">{`💧 รดน้ำครบ = ได้ ${HF.HERB_YIELD_CARED} ชิ้น (ไม่ครบ ${HF.HERB_YIELD}) · รดได้หลังโต 25% / 55% วันละครั้ง`}</Chip></div>
        {sayNode}
      </div>
    </GameBoard>
  )
}

function Soil({ x, children, hot, testid, onClick }) {
  return (
    <button type="button" onClick={onClick} data-testid={testid} className="absolute" style={{ left: x - 84, top: BED_Y - 6, width: 168, height: 92, zIndex: 8 }}>
      <div className={`absolute inset-0 rounded-md ${hot ? 'gb-pulse' : ''}`} style={{ boxShadow: hot ? '0 0 0 3px #fde047, 0 0 18px 6px rgba(253,224,71,.75)' : undefined }} />
      {children}
    </button>)
}
function Bed({ pk, x, pl, now, fx, onPlant, onWater, onHarvest }) {
  if (!pl) return (
    <Soil x={x} testid={`plot-${pk}`} onClick={onPlant}>
      <span className="absolute inset-0 grid place-items-center"><span className="bg-amber-50/95 border-2 border-slate-900 rounded px-2 py-1 text-[16px] font-bold"><EmoText text="➕ ปลูก" size={16} /></span></span>
    </Soil>)
  const st = HF.plotState(pl, now), H = st.herb, sg = stageOf(st), size = [34, 52, 70, 86][sg]
  const careOpen = st.care?.state === 'open'
  return (
    <>
      {/* the plant */}
      <div key={`${pl.herb}-${fx?.k === 'plant' ? fx.n : 0}`} className={`absolute ${fx?.k === 'plant' ? 'gb-grow' : ''}`} style={{ left: x - 60, top: BED_Y + 26 - size, width: 120, zIndex: 9, textAlign: 'center', filter: 'drop-shadow(0 0 4px #fff) drop-shadow(0 3px 0 rgba(0,0,0,.35))' }}>
        <div className={st.ready ? 'gb-bob' : 'gb-sway'} style={{ opacity: fx?.k === 'harvest' ? 0.15 : 1, transition: 'opacity .3s' }}>
          {sg === 0 ? <Big t="🌱" s={size} /> : <HerbIc id={pl.herb} size={size} />}
          {st.ready && <span className="absolute -top-2 right-3"><Big t="✨" s={26} /></span>}
        </div>
      </div>
      {/* watering */}
      {fx?.k === 'water' && <div className="absolute pointer-events-none gb-fly" style={{ left: CAN.x, top: CAN.y, zIndex: 26, '--tx': `${x + 6 - CAN.x}px`, '--ty': `${BED_Y - 120 - CAN.y}px`, '--arc': '60px', '--dur': '.5s' }} data-testid="water-fx">
        <div className="gb-pour" style={{ animationDelay: '.45s', width: CAN.w, height: CAN.h, backgroundImage: 'url(./sprites/stage_garden.png)', backgroundSize: '960px 540px', backgroundPosition: `-${CAN.x}px -${CAN.y}px`, imageRendering: 'pixelated' }} />
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className="absolute gb-drop" style={{ left: -6 + i * 9, top: 70, animationDelay: `${0.55 + i * 0.12}s` }}><Big t="💧" s={16} /></span>)}
      </div>}
      <Soil x={x} hot={careOpen || st.ready} testid={`plot-${pk}`} onClick={st.ready ? onHarvest : careOpen ? onWater : undefined}>
        <span className="absolute inset-x-3 bottom-2 h-3 border-2 border-slate-900 bg-white/90 rounded-sm overflow-hidden"><span className="block h-full" style={{ width: `${st.pct * 100}%`, background: st.ready ? '#22c55e' : '#a3e635', transition: 'width .6s' }} /></span>
      </Soil>
      {/* label */}
      <div className="absolute text-center" style={{ left: x - 100, top: BED_Y + 92, width: 200, zIndex: 10 }}>
        <div className="inline-block bg-amber-50/95 border-2 border-slate-900 rounded-md px-2 py-0.5">
          <div className="flex items-center gap-1 justify-center"><b className="text-[15px] truncate max-w-[120px]">{H.name}</b><Rar r={H.rarity} /></div>
          <div className="text-[13px] text-slate-700"><EmoText text={`${st.ready ? `ได้ ×${st.yield}` : `อีก ${hrs(st.left)}`} · 💧${'●'.repeat(st.done)}${'○'.repeat(st.need - st.done)}`} size={13} /></div>
          <div className="text-[12px] font-bold text-emerald-800">{STAGE_TH[sg]}</div>
        </div>
      </div>
      {/* the action on the bed */}
      {(careOpen || st.ready) && !fx && <div className="absolute" style={{ left: x - 70, top: BED_Y - size - 52, width: 140, zIndex: 12, textAlign: 'center' }}>
        {st.ready ? <BBtn on testid={`harvest-${pk}`} onClick={onHarvest} className="!py-1.5">{`🧺 เก็บ ×${st.yield}`}</BBtn>
          : <BBtn on testid={`care-${pk}`} onClick={onWater} className="!py-1.5">💧 รดน้ำ</BBtn>}
      </div>}
      {st.care?.state === 'tried' && <div className="absolute" style={{ left: x - 70, top: BED_Y - size - 40, width: 140, zIndex: 12, textAlign: 'center' }}><Chip className="!text-[12px]">รดแล้ววันนี้ · พรุ่งนี้ใหม่</Chip></div>}
    </>)
}
function OldBed({ m, x, rpg, say }) {
  const back = Date.now() >= m.startAt + m.days * 86400000
  return (
    <>
      <Soil x={x} hot={back} testid="old-plot" onClick={() => { if (back && rpg.claimMission(m.id)) say('เก็บแปลงเดิมแล้ว') }}>
        <span className="absolute inset-0 grid place-items-center"><span className="bg-amber-50/95 border-2 border-slate-900 rounded px-2 text-[13px] font-bold">{back ? 'แปลงเดิม · แตะเก็บ' : 'แปลงเดิม · กำลังโต'}</span></span>
      </Soil>
      <div className="absolute gb-sway" style={{ left: x - 30, top: BED_Y - 30, zIndex: 9 }}><Big t="🌿" s={56} /></div>
    </>)
}
function HerbShop({ rpg, hb, pk, onClose, onDone }) {
  const [pick, setPick] = useState(null), [err, setErr] = useState('')
  const fiat = rpg.fiat ?? 0
  const H = pick && HF.HERB[pick]
  return (
    <BoardModal title="🌱 ร้านเมล็ดและกิ่งพันธุ์" onClose={onClose} w={820} testid="herb-shop"
      footer={H ? (() => { const net2 = HF.HERB_YIELD * H.sell - H.buy, net3 = HF.HERB_YIELD_CARED * H.sell - H.buy; return (
        <div className="bg-amber-100 border-2 border-slate-900 rounded-lg p-2 flex items-center gap-3" data-testid="buy-confirm">
          <HerbIc id={H.id} size={56} />
          <div className="flex-1 text-[14px] leading-snug">
            <b className="text-[17px]">{H.mat}{H.name} · {H.buy} FIAT</b>
            <div><EmoText text={`⏱ ${H.hours} ชม. · 💧 รดน้ำ ${HF.careNeed(H)} ครั้ง → ×${HF.HERB_YIELD_CARED} (ไม่รด ×${HF.HERB_YIELD}) · ขายหมด ${net2 >= 0 ? '+' : ''}${net2} / ${net3 >= 0 ? '+' : ''}${net3}`} size={14} /></div>
            <div><EmoText text={`⚔ ใช้ในไฟต์: ${HF.HERB_EFFECT[H.eff].text}`} size={14} /></div>
            {err && <div className="text-rose-700 font-bold">{err}</div>}
          </div>
          <BBtn on testid="buy-go" disabled={fiat < H.buy} onClick={() => { const r = rpg.herbBuy(pk, pick); if (r) onDone(pk, pick); else setErr('ซื้อไม่ได้ (แปลงไม่ว่าง)') }} className="!py-3 !px-4">{fiat < H.buy ? `💰 ไม่พอ (มี ${fiat})` : `ปลูก · เหลือ 💰${fiat - H.buy}`}</BBtn>
        </div>) })() : <div className="text-[14px] text-slate-600 text-center">เลือกเมล็ดหนึ่งชนิด · 💰 มี {fiat} FIAT</div>}>
      <div className="space-y-2">
        {Object.entries(HF.HERB_TIER).map(([r, T]) => { const open = HF.tierOpen(hb, r); return (
          <div key={r}>
            <div className="flex items-center gap-2 mb-1"><Rar r={r} big /><span className="text-[14px] text-slate-700">{open ? `ซื้อ ${T.buy} · ขาย ${T.sell}/ชิ้น` : <EmoText text={`🔒 เก็บเกี่ยวครบ ${T.open} ชนิดเพื่อเปิด (ตอนนี้ ${HF.harvestedKinds(hb)})`} size={14} />}</span></div>
            {open && <div className="grid grid-cols-4 gap-1.5">{HF.HERBS.filter((H2) => H2.rarity === r).map((H2) => (
              <button key={H2.id} type="button" onClick={() => setPick(H2.id)} className={`rounded-lg border-2 p-1.5 text-left flex gap-1.5 items-center ${pick === H2.id ? 'border-amber-500 bg-amber-200' : 'border-slate-900/30 bg-white'}`} data-testid={`buy-${H2.id}`}>
                <HerbIc id={H2.id} size={32} /><span className="min-w-0"><b className="text-[14px] block truncate">{H2.name}</b><span className="text-[12px] text-slate-600 block"><EmoText text={`⏱${H2.hours}ชม. · ⚔${HF.HERB_EFFECT[H2.eff].th}`} size={12} /></span></span>
              </button>))}</div>}
          </div>) })}
      </div>
    </BoardModal>
  )
}
function CareCard({ rpg, pk, plot, onClose }) {
  const [res, setRes] = useState(null)
  if (!plot) return null
  const card = HF.careCard(pk, plot, HF.bkkDay(Date.now()))
  return (
    <BoardModal title={`💧 รดน้ำ${HF.HERB[plot.herb].name}`} onClose={onClose} w={620} testid="care-card">
      <div className="space-y-3 text-center">
        <div className="text-[17px]">{card.q}</div>
        <div className="text-[30px] font-bold bg-white border-2 border-slate-900/30 rounded-lg py-3"><EmoText text={card.show} size={30} /></div>
        {!res ? <div className="grid grid-cols-2 gap-2">{card.options.map((o, i) => <BBtn key={i} on testid={`care-opt-${i}`} onClick={() => { const r = rpg.herbCare(pk, i); setRes(r); sfx(r?.ok ? 'coin' : 'hit') }} className="!py-3" size={17}>{o}</BBtn>)}</div>
          : <div className={`rounded-lg border-2 p-3 text-[16px] ${res.ok ? 'bg-emerald-50 border-emerald-500' : 'bg-rose-50 border-rose-400'} gb-banner`} data-testid="care-result"><b className="text-[20px] block">{res.ok ? '✓ ถูกต้อง! รดน้ำสำเร็จ' : `✗ ยังไม่ใช่ · คำตอบคือ “${res.answer}”`}</b>{res.why}{!res.ok && <div className="text-[13px] text-slate-500 mt-1">ลองใหม่พรุ่งนี้ได้</div>}</div>}
        {res && <BBtn onClick={onClose} className="w-full">ปิด</BBtn>}
      </div>
    </BoardModal>
  )
}
function HerbInv({ rpg, hb, left, say, onClose }) {
  const list = Object.entries(hb.inv).filter(([, n]) => n > 0)
  return (
    <BoardModal title="🧺 คลังสมุนไพร" onClose={onClose} w={720} testid="herb-inv"
      footer={<div className="text-[13px] text-slate-600"><EmoText text={`⚔ ติดได้ 1 ชนิด กินเองตอนเริ่มไฟต์ล่าที่ดูอยู่ (มอนปกติ/Elite) ${HF.HERB_USE_DAY} ชิ้น/วัน · ชนเพดานบัฟ = ไม่กิน · 💰 รับซื้อเหลือ ${left}/${HF.HERB_SELL_WEEK}`} size={13} /></div>}>
      {!list.length ? <div className="text-[16px] text-slate-500 text-center p-6">ยังไม่มีสมุนไพร · ปลูกแล้วเก็บเกี่ยวจะมาอยู่ที่นี่</div>
        : <div className="grid grid-cols-2 gap-1.5">{list.map(([id, n]) => { const H = HF.HERB[id], eq = hb.equip === id, can = Math.min(n, Math.floor(left / H.sell)); return (
          <div key={id} className={`rounded-lg border-2 p-2 flex items-center gap-2 ${eq ? 'bg-lime-100 border-lime-600' : 'bg-white border-slate-900/30'}`}>
            <HerbIc id={id} size={40} /><span className="flex-1 min-w-0"><b className="text-[15px]">{H.name} ×{n}</b><span className="block text-[12px] text-slate-600"><EmoText text={`⚔ ${HF.HERB_EFFECT[H.eff].text} · ขาย ${H.sell}`} size={12} /></span></span>
            <div className="flex flex-col gap-1">
              <BBtn on={eq} size={13} className="!py-1" testid={`equip-${id}`} onClick={() => rpg.herbEquip(eq ? null : id)}>{eq ? '✓ ติดอยู่' : 'ติดใช้'}</BBtn>
              <BBtn size={13} className="!py-1" disabled={can < 1} testid={`sell-${id}`} onClick={() => { const r = rpg.herbSell(id, can); if (r) { say(`💰 ขาย ${r.k} ชิ้น +${r.got} FIAT`); sfx('coin') } }}>{can < 1 ? 'เต็มโควตา' : `ขาย ${can}`}</BBtn>
            </div>
          </div>) })}</div>}
    </BoardModal>
  )
}
function HerbPage({ id, fd }) {
  const H = HF.HERB[id], seen = Boolean(fd?.at)
  return (
    <div className="space-y-3" data-testid="herb-entry">
      <div className="flex items-center gap-3"><div className="w-32 h-32 rounded-xl border-2 border-slate-900/30 bg-white grid place-items-center"><HerbIc id={id} size={96} dim={!seen} /></div>
        <div><b className="text-[24px] leading-tight block">{seen ? H.name : '???'}</b><Rar r={H.rarity} big /><div className="italic text-[15px] text-slate-600 mt-1">{seen ? H.sci : 'ยังไม่ค้นพบ'}</div></div></div>
      {seen ? <>
        <div className="bg-white border-2 border-amber-800/30 rounded-lg p-2.5 text-[16px] leading-relaxed"><b className="block text-amber-900 text-[15px]">ข้อมูลของจริง</b>{H.fact}<div className="mt-1.5"><Refs refs={H.refs} /></div></div>
        <div className="bg-white border-2 border-amber-800/30 rounded-lg p-2.5 text-[15px]"><b className="block text-amber-900">ใช้ในเกม</b><EmoText text={`${H.mat} ${H.buy} FIAT · ⏱ ${H.hours} ชม. · ขาย ${H.sell}/ชิ้น`} size={15} /><div><EmoText text={`⚔ ${HF.HERB_EFFECT[H.eff].text}`} size={15} /></div>
          <div className="text-slate-600 text-[14px]">ค้นพบ {fd.at} · ปลูก {fd.planted || 0} · เก็บ {fd.harvested || 0} · ดีสุด ×{fd.best || 0}</div></div>
      </> : <div className="text-[16px] text-slate-500">ปลูกและเก็บเกี่ยวครั้งแรกเพื่อเปิดหน้านี้</div>}
    </div>
  )
}

/* ======================= 🎣 the pond board ======================= */
const ZONE_IC = ['🌾', '🏞', '🌴', '🦒', '🍂']
const ROD = { x: 352, y: 150 }, BOB = { x: 600, y: 390 } // on stage_fish.png: rod tip over the pier end, bobber on the lake
const ZONE_TINT = ['none', 'hue-rotate(-25deg) saturate(1.1)', 'hue-rotate(70deg) saturate(1.2)', 'sepia(.5) saturate(1.3)', 'hue-rotate(185deg) brightness(.95)']
const FISH_PX = { common: 54, uncommon: 64, rare: 76, epic: 90 }

export function FishPond({ rpg, onClose, title, status }) {
  const f = rpg.farm || {}, pd = { fish: {}, dex: {}, pity: {}, pts: f.pond ? 0 : f.fishing?.pts || 0, tank: [], zone: 'z0', ...(f.pond || {}) }
  const day = todayBkk(), dd = pd.day?.d === day ? pd.day : { n: 0 }, left = HF.POND_CASTS - dd.n
  const zid = pd.zone || 'z0', Z = HF.ZONE[zid], zi = HF.ZONES.indexOf(Z)
  const cast = left > 0 && HF.zoneOpen(pd, zid) ? HF.pondCast(pd, day, dd.n, zid) : null
  const [modal, setModal] = useState(null)
  const [phase, setPhase] = useState('idle') // idle → fly → wait → bite (reel) → result
  const [res, setRes] = useState(null)
  const pos = useRef(0), bar = useRef(null), raf = useRef(0), timers = useRef([])
  const [sayNode, say] = useSay()
  const later = (ms, fn) => timers.current.push(setTimeout(fn, ms))
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  useEffect(() => { rpg.pondNursery?.() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // the reel bar's needle runs only while the fish is biting
  useEffect(() => {
    if (phase !== 'bite' || !cast) return
    const t0 = performance.now()
    const step = (t) => { const x = ((t - t0) / 1000) * 0.7 * cast.speed; const p = 1 - Math.abs((x % 2) - 1); pos.current = p; if (bar.current) bar.current.style.left = `calc(${p * 100}% - 4px)`; raf.current = requestAnimationFrame(step) }
    raf.current = requestAnimationFrame(step); return () => cancelAnimationFrame(raf.current)
  }, [phase, cast?.sp, dd.n, zid]) // eslint-disable-line react-hooks/exhaustive-deps
  const throwLine = () => {
    if (!cast || phase !== 'idle' && phase !== 'result') return
    setRes(null); setPhase('fly'); sfx('click')
    later(700, () => setPhase('wait'))
    later(700 + 900 + ((dd.n * 397) % 900), () => { setPhase('bite'); sfx('hit') })
  }
  const reel = () => {
    if (phase !== 'bite') return
    cancelAnimationFrame(raf.current)
    const r = rpg.pondCast(pos.current); if (!r) { setPhase('idle'); return }
    setRes(r); setPhase('result'); sfx(r.caught ? 'coin' : 'hit')
  }
  const pity = pd.pity?.[zid], here = Z.fish.filter((sp) => pd.dex[sp]).length
  const nFish = Object.keys(pd.fish).length
  const S = res && HF.FISH_SP[res.sp]
  const line = phase === 'wait' || phase === 'bite' || phase === 'result'
  return (
    <GameBoard id="fish" title={title || 'ตกปลาและสมุดปลา'} bg="stage_fish" bgFilter={ZONE_TINT[zi]} status={status} onClose={onClose}
      modal={<>
        {modal === 'box' && <FishBox rpg={rpg} pd={pd} say={say} onClose={() => setModal(null)} />}
        {modal === 'tank' && <TankPen rpg={rpg} pd={pd} say={say} onClose={() => setModal(null)} />}
        {modal === 'book' && <BigBook title={`📖 สมุดปลา ${HF.kindsFound(pd)}/50`} testid="fish-book" onClose={() => setModal(null)}
          sections={HF.ZONES.map((z) => ({ name: z.name, items: z.fish.map((sp) => ({ id: sp, seen: Boolean(pd.dex[sp]), label: HF.FISH_SP[sp].name.replace(/^ปลา/, ''), icon: <FishIc sp={sp} size={50} dim={!pd.dex[sp]} /> })) }))}
          render={(sp) => <FishPage sp={sp} dx={pd.dex[sp]} />} />}
      </>}>
      <div data-testid="fishing">
        {/* waters */}
        <div className="absolute flex gap-1" style={{ left: 12, top: 54, zIndex: 20 }} data-testid="pond-zones">{HF.ZONES.map((z, i) => { const open = HF.zoneOpen(pd, z.id), n = z.fish.filter((sp) => pd.dex[sp]).length; return (
          <button key={z.id} type="button" disabled={!open || (phase !== 'idle' && phase !== 'result')} onClick={() => rpg.pondZone(z.id)} className={`px-btn !py-1 !px-2 text-[13px] ${zid === z.id ? 'ready' : ''}`} data-testid={`zone-${z.id}`}>
            <EmoText text={open ? `${ZONE_IC[i]} ${z.name} ${n}/10` : `🔒 ${z.need} ชนิด`} size={13} /></button>) })}</div>
        <div className="absolute flex flex-col items-end gap-1" style={{ right: 12, top: 96, zIndex: 20 }}>
          <Chip testid="casts-left">{`🎣 เหลือ ${left}/${HF.POND_CASTS} เบ็ด`}</Chip>
          {here >= HF.PITY_KINDS && here < 10 && !pity?.used && <Chip className="!text-[12px]">{pity?.on ? '✨ เบ็ดต่อไป: ชนิดที่ยังไม่มี' : `🧭 ชนิดที่ขาด ${pity?.dry || 0}/${HF.PITY_DRY}`}</Chip>}
        </div>
        {/* the angler (the hero) and the fisher */}
        <div className="absolute" style={{ left: 120, top: 150, zIndex: 6 }}><Actor who="npc_fisher" size={108} /></div>
        <div className="absolute" style={{ left: 230, top: 128, zIndex: 7 }}><Actor who="hero" size={132} act={phase === 'fly' ? 'atk' : 'idle'} /></div>
        {/* line + bobber */}
        {line && <svg className="absolute inset-0 pointer-events-none" width="960" height="540" style={{ zIndex: 8 }}><path d={`M${ROD.x},${ROD.y} Q${(ROD.x + BOB.x) / 2},${phase === 'bite' ? ROD.y + 40 : ROD.y - 40} ${BOB.x},${BOB.y + (phase === 'bite' ? 12 : 0)}`} stroke="#f8fafc" strokeWidth="2" fill="none" opacity=".9" /></svg>}
        {phase === 'fly' && <div className="absolute gb-fly" style={{ left: ROD.x - 9, top: ROD.y - 9, zIndex: 9, '--tx': `${BOB.x - ROD.x}px`, '--ty': `${BOB.y - ROD.y}px`, '--arc': '160px', '--dur': '.7s' }}><Bobber /></div>}
        {(phase === 'wait' || phase === 'bite') && <>
          <div className="absolute" style={{ left: BOB.x - 40, top: BOB.y - 10, zIndex: 8 }}><span className="block w-20 h-6 rounded-[50%] border-2 border-white/70 gb-ripple" /></div>
          <div className={`absolute ${phase === 'bite' ? 'gb-dip' : 'gb-bob'}`} style={{ left: BOB.x - 9, top: BOB.y - 9, zIndex: 9 }} data-testid="bobber"><Bobber /></div>
          {cast && <div className="absolute gb-swim" style={{ left: BOB.x - 30, top: BOB.y + 26, zIndex: 7, opacity: phase === 'bite' ? 0.75 : 0.45, filter: 'brightness(0) blur(1px)' }}><FishIc sp={cast.sp} size={{ common: 30, uncommon: 38, rare: 46, epic: 56 }[cast.rarity]} /></div>}
          {phase === 'bite' && <div className="absolute gb-banner" style={{ left: BOB.x - 14, top: BOB.y - 70, zIndex: 10 }}><span className="text-[44px] font-black text-amber-300" style={{ textShadow: '3px 3px 0 #000' }}>!</span></div>}
        </>}
        {phase === 'wait' && cast && <div className="absolute" style={{ left: BOB.x + 30, top: BOB.y - 40, zIndex: 10 }}><Chip className="!text-[13px]">{`เงาปลา: ${cast.shadow}${cast.pity ? ' · ✨ชนิดที่ขาด' : ''}`}</Chip></div>}
        {/* result: the fish jumps to the angler, or the bobber comes back empty */}
        {phase === 'result' && res && (res.caught ? <>
          <div className="absolute gb-splash" style={{ left: BOB.x - 40, top: BOB.y - 30, zIndex: 9 }}><Big t="💦" s={70} /></div>
          <div className="absolute gb-fly" style={{ left: BOB.x - 30, top: BOB.y - 30, zIndex: 12, '--tx': `${ROD.x + 30 - BOB.x}px`, '--ty': `${ROD.y + 10 - BOB.y}px`, '--arc': '170px', '--dur': '.8s' }}><FishIc sp={res.sp} size={FISH_PX[S.rarity]} /></div>
        </> : <div className="absolute gb-splash" style={{ left: BOB.x - 40, top: BOB.y - 30, zIndex: 9 }}><Big t="💦" s={70} /></div>)}
        {phase === 'result' && res && <div className="absolute gb-banner" style={{ left: 330, top: 120, width: 420, zIndex: 22, animationDelay: '.6s' }} data-testid="fish-result" data-caught={res.caught ? 1 : 0}>
          <div className={`rounded-xl border-[3px] border-slate-900 p-3 flex items-center gap-3 shadow-2xl ${res.caught ? 'bg-amber-50' : 'bg-slate-200'}`}>
            <div className="w-24 h-24 rounded-lg bg-sky-100 border-2 border-slate-900/30 grid place-items-center shrink-0"><FishIc sp={res.sp} size={70} dim={!res.caught} /></div>
            <div className="min-w-0">
              <div className="text-[22px] font-black leading-tight">{res.caught ? S.name : 'หลุด!'}</div>
              {res.caught ? <div className="text-[15px] flex flex-wrap gap-1 items-center mt-0.5"><Rar r={S.rarity} big /><b className={res.grade === 'perfect' ? 'text-amber-600' : 'text-slate-700'}>{res.grade === 'perfect' ? '⭐ Perfect!' : 'Good'}</b>{res.isNew && <b className="text-rose-600">· ชนิดใหม่!</b>}</div>
                : <div className="text-[15px] text-slate-700">{S.name} หลุดเบ็ดไป · ลองจับจังหวะใหม่</div>}
            </div>
          </div>
        </div>}
        {/* the reel bar + main button */}
        <div className="absolute" style={{ left: 280, width: 500, bottom: 18, zIndex: 20 }}>
          {phase === 'bite' && cast && <div className="relative h-11 border-[3px] border-slate-900 bg-sky-200 rounded mb-2" data-testid="fish-line">
            <div className="absolute inset-y-0 bg-emerald-300/80" style={{ left: `${(cast.at - cast.zone / 2) * 100}%`, width: `${cast.zone * 100}%` }} />
            <div className="absolute inset-y-0 bg-emerald-600" style={{ left: `${(cast.at - cast.zone / 4) * 100}%`, width: `${(cast.zone / 2) * 100}%` }} />
            <div ref={bar} className="absolute -inset-y-1.5 w-2 bg-rose-600 border-2 border-slate-900" style={{ left: 0 }} />
          </div>}
          {!cast ? <div className="text-center"><Chip className="!text-[16px]" testid="fish-done">{left <= 0 ? `วันนี้ตกครบ ${HF.POND_CASTS} เบ็ดแล้ว · กลับมาพรุ่งนี้` : 'แหล่งน้ำนี้ยังไม่เปิด'}</Chip></div>
            : phase === 'bite' ? <button type="button" className="px-btn ready w-full justify-center !py-3 text-[22px] font-black gb-pulse" onPointerDown={reel} data-testid="fish-tap">🎣 ดึง!</button>
            : phase === 'idle' || phase === 'result' ? <button type="button" className="px-btn ready w-full justify-center !py-3 text-[20px] font-black" onClick={throwLine} data-testid="fish-cast">🎣 เหวี่ยงเบ็ด</button>
            : <div className="text-center"><Chip className="!text-[16px]">{phase === 'fly' ? 'เหวี่ยง...' : 'รอปลากินเหยื่อ...'}</Chip></div>}
          {phase === 'bite' && <div className="text-center mt-1"><Chip className="!text-[12px]">กดตอนเข็มอยู่ในแถบเขียว · เข้มกลาง = Perfect</Chip></div>}
        </div>
        {/* menus */}
        <div className="absolute flex flex-col gap-1.5" style={{ right: 14, bottom: 18, zIndex: 20, width: 140 }}>
          <BBtn testid="open-box" onClick={() => setModal('box')} size={15}>{`🪣 กล่องปลา ${nFish}`}</BBtn>
          <BBtn testid="open-tank" onClick={() => setModal('tank')} size={15}>🐠 ตู้/คอก</BBtn>
          <BBtn testid="open-book" onClick={() => setModal('book')} size={15}>{`📖 สมุด ${HF.kindsFound(pd)}/50`}</BBtn>
        </div>
        {sayNode}
      </div>
    </GameBoard>
  )
}
const Bobber = () => <span className="block w-[18px] h-[18px] rounded-full border-2 border-slate-900" style={{ background: 'linear-gradient(180deg,#ef4444 50%,#f8fafc 50%)' }} />

function FishBox({ rpg, pd, say, onClose }) {
  const [sel, setSel] = useState([])
  const f = rpg.farm || {}, wk = weekKeyOf(), left = HF.quotaLeft(pd.sold, wk, HF.FISH_SELL_WEEK)
  const list = Object.entries(pd.fish).filter(([u]) => !(pd.tank || []).includes(u)).sort((a, b) => (b[1].day || '').localeCompare(a[1].day || ''))
  const toggle = (u) => setSel((s) => (s.includes(u) ? s.filter((x) => x !== u) : [...s, u]))
  const price = sel.reduce((t, u) => t + (pd.fish[u] ? HF.FISH_SELL[HF.FISH_SP[pd.fish[u].sp].rarity] : 0), 0)
  const pts = (pd.pts || 0) + sel.reduce((t, u) => t + (pd.fish[u] ? HF.fishPts(pd.fish[u]) : 0), 0)
  const cost = withNpc(HF.COOK_FIAT, 'fisher', rpg.town), off = npcService('fisher', rpg.town)
  const ck = pd.cooked?.d === todayBkk() ? pd.cooked.n : 0, cap = CAMP_SUP_DAYS * (rpg.energy?.stamina || 0), sup = f.camp?.sup || 0
  const canCook = ck < HF.COOK_DAY && sup + HF.COOK_SUP <= cap && ((pd.pts || 0) >= HF.COOK_PTS || pts >= HF.COOK_PTS)
  const done = (msg) => { setSel([]); say(msg); sfx('coin') }
  return (
    <BoardModal title={`🪣 กล่องปลา ${list.length}`} onClose={onClose} w={820} testid="fish-box"
      footer={<>
        <div className="text-[13px] flex flex-wrap gap-1 mb-1.5"><span className="bg-white border rounded px-1.5"><EmoText text={`💰 รับซื้อ ${left}/${HF.FISH_SELL_WEEK}`} size={13} /></span><span className="bg-white border rounded px-1.5"><EmoText text={`🍲 แต้มค้าง ${pd.pts || 0} · ทำแล้ว ${ck}/${HF.COOK_DAY} · เสบียง ${sup}/${cap}`} size={13} /></span></div>
        {sel.length > 0 ? <div className="grid grid-cols-4 gap-1.5" data-testid="fish-actions">
          <BBtn on size={14} testid="fish-sell" disabled={price > left} onClick={() => { const r = rpg.pondSell(sel); if (r) done(`💰 ขาย ${r.n} ตัว +${r.got} FIAT`) }}>{price > left ? 'เกินโควตา' : `💰 ขาย +${price}`}</BBtn>
          <BBtn size={13} testid="fish-cook" disabled={!canCook} onClick={() => { const r = rpg.pondCook(sel); if (r) done(`🍲 ได้เสบียง +${r}`) }}>{`🍲 เสบียง ${Math.min(pts, 99)}/${HF.COOK_PTS} −${cost}${off ? ` (−${off}%)` : ''}`}</BBtn>
          <BBtn size={14} testid="fish-totank" disabled={sel.length !== 1 || (pd.tank || []).length >= HF.TANK} onClick={() => { if (rpg.pondTank(sel[0], true)) done('🐠 ย้ายลงตู้แล้ว') }}>{sel.length > 1 ? '🐠 ลงตู้ทีละตัว' : (pd.tank || []).length >= HF.TANK ? `🐠 ตู้เต็ม ${HF.TANK}/${HF.TANK}` : '🐠 ลงตู้'}</BBtn>
          <BBtn size={14} testid="fish-release" onClick={() => { const n = rpg.pondRelease(sel); if (n) done(`🌊 ปล่อย ${n} ตัว`) }}>🌊 ปล่อย</BBtn>
        </div> : (pd.pts || 0) >= HF.COOK_PTS ? <BBtn className="w-full" testid="fish-cook-credit" disabled={!canCook} onClick={() => { const r = rpg.pondCook([]); if (r) done(`🍲 ได้เสบียง +${r}`) }}>🍲 ใช้แต้มค้างทำเสบียง</BBtn>
          : <div className="text-[13px] text-slate-600 text-center">แตะปลาเพื่อเลือก (เลือกได้หลายตัว)</div>}
      </>}>
      {!list.length ? <div className="text-[16px] text-slate-500 text-center p-6">ยังไม่มีปลาในกล่อง</div>
        : <div className="grid grid-cols-3 gap-1.5">{list.map(([u, x]) => { const on = sel.includes(u), S = HF.FISH_SP[x.sp]; return (
          <button key={u} type="button" onClick={() => toggle(u)} className={`rounded-lg border-2 p-2 flex gap-2 items-center text-left ${on ? 'border-amber-500 bg-amber-100' : 'border-slate-900/30 bg-white'}`} data-testid={`fish-${u}`}>
            <FishIc sp={x.sp} size={40} /><span className="min-w-0"><b className="text-[15px] block truncate">{S.name}</b><span className="text-[12px] text-slate-600"><EmoText text={`${x.grade === 'perfect' ? '⭐' : '·'} ${x.src === 'bred' ? 'เพาะเอง' : 'ตกเอง'} · ${HF.FISH_SELL[S.rarity]}💰 · 🍲${HF.fishPts(x)}`} size={12} /></span></span>
          </button>) })}</div>}
    </BoardModal>
  )
}
function TankPen({ rpg, pd, say, onClose }) {
  const now = Date.now()
  const tank = (pd.tank || []).filter((u) => pd.fish[u])
  const pairs = Object.keys(HF.BREED).map((sp) => ({ sp, wild: Object.entries(pd.fish).filter(([, x]) => x.sp === sp && x.src === 'wild').map(([u]) => u) }))
  const ps = HF.penState(pd.pen, now), ns = pd.nursery?.at ? HF.penState({ sp: pd.nursery.sp, at: pd.nursery.at }, now) : null
  return (
    <BoardModal title="🐠 ตู้โชว์และคอกเพาะ" onClose={onClose} w={820} testid="tank-pen">
      <div className="grid grid-cols-2 gap-3">
        <div><b className="text-[16px]">ตู้โชว์ {tank.length}/{HF.TANK}</b>
          <div className="relative grid grid-cols-2 gap-2 mt-1 p-3 rounded-lg border-[3px] border-slate-900 overflow-hidden" style={{ background: 'linear-gradient(180deg,#7dd3fc,#0369a1)', height: 260 }}>
            {Array.from({ length: HF.TANK }, (_, i) => { const u = tank[i], x = u && pd.fish[u]; return (
              <button key={i} type="button" disabled={!u} onClick={() => rpg.pondTank(u, false)} className="grid place-items-center rounded bg-white/10" title={x ? 'แตะเพื่อเอาออก' : ''}>{x ? <span className="gb-swim inline-block"><FishIc sp={x.sp} size={52} /></span> : <span className="text-white/50 text-[13px]">ว่าง</span>}</button>) })}
            {[0, 1, 2].map((i) => <span key={i} className="absolute w-2 h-2 rounded-full bg-white/60 gb-drop" style={{ left: 30 + i * 120, bottom: 10, animationDirection: 'reverse', animationDuration: `${1.5 + i * 0.4}s` }} />)}
          </div>
          <div className="text-[12px] text-slate-600 mt-1">แตะปลาในตู้เพื่อเอากลับกล่อง</div></div>
        <div className="space-y-1.5"><b className="text-[16px]">🥚 คอกเพาะ + 🍼 ช่องพักลูก</b>
          {pd.pen ? <div className="bg-white border-2 rounded-lg p-2 text-[15px] flex items-center gap-2"><Big t="🥚" s={40} /><span>{HF.FISH_SP[pd.pen.sp].name}<br />{ps.hatched ? 'ฟักแล้ว!' : `ฟักในอีก ${hrs(ps.hatchAt - now)}`}</span></div>
            : pd.nursery?.at ? <div className="bg-white border-2 rounded-lg p-2 text-[15px] flex items-center gap-2"><Big t="🍼" s={40} /><span>ลูก{HF.FISH_SP[pd.nursery.sp].name}<br />{ns.grown ? 'โตแล้ว!' : `โตในอีก ${hrs(ns.grownAt - now)}`}</span></div>
            : pairs.map(({ sp, wild }) => { const B = HF.BREED[sp]; return (
              <button key={sp} type="button" disabled={wild.length < 2} onClick={() => { const r = rpg.pondBreed(wild[0], wild[1]); say(r ? '🥚 เริ่มเพาะแล้ว' : 'เพาะไม่ได้') }} className="px-btn w-full !py-2 text-[14px] justify-start gap-2" data-testid={`breed-${sp}`}>
                <FishIc sp={sp} size={32} /><EmoText text={`${HF.FISH_SP[sp].name} ×2 (มี ${wild.length}) · ${B.fee} FIAT · ${B.hatch}+${B.grow} วัน`} size={14} /></button>) })}
          {(ps?.hatched || ns?.grown) && <BBtn on className="w-full" testid="nursery-go" onClick={() => { const r = rpg.pondNursery(); if (r) say(r === 'grown' ? 'ลูกปลาโตแล้ว ย้ายลงกล่องปลา' : 'ฟักแล้ว พ่อแม่กลับกล่องปลา') }}>รับ</BBtn>}
          <div className="text-[13px] text-slate-600">ใช้ปลาที่ตกเองชนิดเดียวกัน 2 ตัว · พ่อแม่กลับกล่องหลังฟัก · ลูกขายได้ (นับโควตาเดียวกับปลา)</div>
        </div>
      </div>
    </BoardModal>
  )
}
function FishPage({ sp, dx }) {
  const S = HF.FISH_SP[sp], seen = Boolean(dx)
  return (
    <div className="space-y-3" data-testid="fish-entry">
      <div className="flex items-center gap-3"><div className="w-32 h-32 rounded-xl border-2 border-slate-900/30 grid place-items-center" style={{ background: 'linear-gradient(180deg,#e0f2fe,#7dd3fc)' }}><FishIc sp={sp} size={96} dim={!seen} /></div>
        <div><b className="text-[24px] leading-tight block">{seen ? S.name : '???'}</b><Rar r={S.rarity} big /><div className="italic text-[15px] text-slate-600 mt-1">{seen ? S.sci : 'ยังไม่ค้นพบ'}</div></div></div>
      {seen ? <>
        <div className="bg-white border-2 border-sky-800/30 rounded-lg p-2.5 text-[16px] leading-relaxed"><b className="block text-sky-900 text-[15px]">ข้อมูลของจริง</b><div><b>พบในโลกจริง:</b> {S.range}</div><div>{S.life}</div><div className="mt-1.5"><Refs refs={S.refs} /></div></div>
        <div className="bg-white border-2 border-sky-800/30 rounded-lg p-2.5 text-[15px]"><b className="block text-sky-900">ใช้ในเกม</b><EmoText text={`📍 ${S.zone} · 💰 ${HF.FISH_SELL[S.rarity]} · 🍲 ${HF.FISH_PTS[S.rarity]} (Perfect)`} size={15} /><div className="text-slate-600 text-[14px]">ค้นพบ {dx.at} · จับได้ {dx.n} · Perfect {dx.perfect || 0} · Good {dx.good || 0}</div></div>
      </> : <div className="text-[16px] text-slate-500">ตกให้ได้ครั้งแรกเพื่อเปิดหน้านี้</div>}
    </div>
  )
}
