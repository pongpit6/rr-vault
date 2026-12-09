/**
 * Herb garden (50 herbs) and the pond (50 fish in 5 waters) — Work's catalogue of 9 Dec 2026 (herbFish.js).
 * Both open on the full-screen activity stage. Real-world facts and references live in the 📖 book of each.
 * Art: stand-ins (emoji in rarity colours, existing map backdrops); the PixelLab list is in claude/backlog.md §5.
 */
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { Actor, Stage, Float, Ink } from './GameScene'
import { Sheet } from './ui'
import { EmoText } from './px'
import { todayBkk } from '../lib/bkkDate'
import { withNpc, npcService } from '../lib/services'
import { CAMP_SUP_DAYS } from '../lib/camp'
import * as HF from '../lib/herbFish'
import { weekKey as weekKeyOf } from '../lib/town'

const hrs = (ms) => (ms >= 86400000 ? `${Math.floor(ms / 86400000)} วัน ${Math.floor((ms % 86400000) / 3600000)} ชม.` : `${Math.ceil(ms / 3600000)} ชม.`)
const Rar = ({ r }) => <span className="text-[10px] font-bold px-1 rounded border border-slate-900 text-white" style={{ background: HF.RARITY_COLOR[r] }}>{HF.RARITY_TH[r]}</span>
const HerbIc = ({ id, size = 22, dim }) => <span style={{ filter: dim ? 'grayscale(1) opacity(.4)' : `drop-shadow(0 0 2px ${HF.RARITY_COLOR[HF.HERB[id]?.rarity]})` }}><EmoText text={HF.HERB[id]?.mat.includes('เหง้า') ? '🫚' : HF.HERB[id]?.mat.includes('กล้า') ? '🌳' : '🌿'} size={size} /></span>
const FishIc = ({ sp, size = 22, dim }) => { const r = HF.FISH_SP[sp]?.rarity; return <span style={{ filter: dim ? 'grayscale(1) brightness(.3)' : `drop-shadow(0 0 2px ${HF.RARITY_COLOR[r]})` }}><EmoText text={{ common: '🐟', uncommon: '🐠', rare: '🐡', epic: '✨' }[r] || '🐟'} size={size} /></span> }
const Refs = ({ refs }) => <div className="flex flex-wrap gap-1">{(refs || []).map((x, i) => <a key={i} href={x.u} target="_blank" rel="noreferrer noopener" className="text-[11px] text-sky-700 underline">{x.t}</a>)}</div>
function Tabs({ tabs, tab, setTab }) {
  return <div className="flex gap-1 mb-2">{tabs.map(([k, t]) => <button key={k} type="button" onClick={() => setTab(k)} data-testid={`tab-${k}`} className={`px-btn !py-1 text-[13px] flex-1 justify-center ${tab === k ? 'ready' : ''}`}><EmoText text={t} size={13} /></button>)}</div>
}

/* ======================= 🌿 herb garden ======================= */
export function HerbGarden({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, hb = { plots: {}, inv: {}, found: {}, ...(f.herb || {}) }, now = Date.now(), wk = weekKeyOf()
  const [tab, setTab] = useState('plots'), [shop, setShop] = useState(null), [care, setCare] = useState(null), [book, setBook] = useState(null), [, setT] = useState(0)
  useEffect(() => { const t = setInterval(() => setT((x) => x + 1), 30000); return () => clearInterval(t) }, [])
  const old = Object.values(f.missions || {}).filter((m) => m.kind === 'garden')
  const keys = Array.from({ length: Math.max(0, HF.HERB_PLOTS - old.length) }, (_, i) => `p${i}`)
  const kinds = HF.harvestedKinds(hb), left = HF.quotaLeft(hb.sold, wk, HF.HERB_SELL_WEEK)
  const used = hb.used?.day === todayBkk() ? hb.used.n : 0
  return (
    <div className="space-y-2" data-testid="herb-garden">
      <div className="flex flex-wrap gap-1 text-[12px]">
        <span className="px-inner px-1.5 py-0.5"><EmoText text={`🌱 พบแล้ว ${kinds}/${HF.HERBS.length}`} size={12} /></span>
        <span className="px-inner px-1.5 py-0.5"><EmoText text={`💰 รับซื้อสัปดาห์นี้ ${left}/${HF.HERB_SELL_WEEK}`} size={12} /></span>
        {hb.equip && <span className="px-inner px-1.5 py-0.5 bg-lime-100"><EmoText text={`⚔ ${HF.HERB[hb.equip].name} ${used}/${HF.HERB_USE_DAY} วันนี้`} size={12} /></span>}
      </div>
      <Tabs tabs={[['plots', '🌱 แปลง'], ['inv', `🧺 คลัง ${Object.values(hb.inv).reduce((a, b) => a + b, 0)}`], ['book', '📖 สมุด']]} tab={tab} setTab={setTab} />
      {tab === 'plots' && <div className="space-y-1.5">
        {old.map((m) => <OldPlot key={m.id} m={m} rpg={rpg} />)}
        {keys.map((pk) => {
          const pl = hb.plots[pk]
          if (!pl) return <button key={pk} type="button" onClick={() => setShop(pk)} className="w-full px-inner p-3 text-center text-[14px] font-bold border-dashed" data-testid={`plot-${pk}`}><EmoText text="➕ ปลูกในแปลงว่าง" size={14} /></button>
          const st = HF.plotState(pl, now), H = st.herb
          return (
            <div key={pk} className="px-inner p-2 flex gap-2 items-center" data-testid={`plot-${pk}`}>
              <div className={st.ready ? 'fx-pop' : ''}><HerbIc id={pl.herb} size={st.ready ? 34 : 26} /></div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1"><b className="text-[14px] truncate">{H.name}</b><Rar r={H.rarity} /></div>
                <div className="h-2.5 border border-slate-900 bg-white mt-0.5"><div style={{ width: `${st.pct * 100}%`, height: '100%', background: st.ready ? '#22c55e' : '#a3e635' }} /></div>
                <div className="text-[12px] text-slate-600 flex gap-2"><span>{st.ready ? 'พร้อมเก็บ' : `อีก ${hrs(st.left)}`}</span><span><EmoText text={`💧 ${'●'.repeat(st.done)}${'○'.repeat(st.need - st.done)}`} size={12} /></span><span>ได้ ×{st.yield}</span></div>
              </div>
              {st.care?.state === 'open' && <button type="button" className="px-btn ready !py-1.5 text-[13px]" onClick={() => setCare(pk)} data-testid={`care-${pk}`}><EmoText text="💧 ดูแล" size={13} /></button>}
              {st.ready && <button type="button" className="px-btn ready !py-1.5 text-[13px]" onClick={() => { const r = rpg.herbHarvest(pk); if (r) showToast(`เก็บ${HF.HERB[r.id].name} ×${r.n}${r.first ? ' · ชนิดใหม่ลงสมุดแล้ว!' : ''}`) }} data-testid={`harvest-${pk}`}><EmoText text={`🧺 เก็บ ×${st.yield}`} size={13} /></button>}
            </div>)
        })}
        <div className="text-[11px] text-slate-500"><EmoText text={`💧 ดูแลครบ = ได้ ${HF.HERB_YIELD_CARED} ชิ้น (ไม่ครบได้ ${HF.HERB_YIELD}) · เปิดดูแลหลังโต 25% / 55% วันละครั้ง`} size={11} /></div>
      </div>}
      {tab === 'inv' && <HerbInv rpg={rpg} hb={hb} left={left} />}
      {tab === 'book' && <div className="grid grid-cols-5 gap-1" data-testid="herb-book">{HF.HERBS.map((H) => { const fd = hb.found[H.id]; return (
        <button key={H.id} type="button" onClick={() => setBook(H.id)} className="px-inner p-1 flex flex-col items-center" data-testid={`hb-${H.id}`}><HerbIc id={H.id} dim={!fd?.at} /><span className="text-[10px] leading-tight truncate w-full text-center">{fd?.at ? H.name : '???'}</span></button>) })}</div>}
      {shop && <HerbShop rpg={rpg} hb={hb} pk={shop} onClose={() => setShop(null)} />}
      {care && <CareCard rpg={rpg} pk={care} plot={hb.plots[care]} onClose={() => setCare(null)} />}
      {book && <HerbBook id={book} fd={hb.found[book]} onClose={() => setBook(null)} />}
    </div>
  )
}
function OldPlot({ m, rpg }) {
  const showToast = useStore((s) => s.showToast), back = Date.now() >= m.startAt + m.days * 86400000
  return <div className="px-inner p-2 flex gap-2 items-center text-[13px]" data-testid="old-plot"><EmoText text="🌿" size={24} /><span className="flex-1">แปลงเดิม (ปลูกก่อนเปลี่ยนสวน) · {back ? 'โตแล้ว' : 'กำลังโต'}</span>{back && <button type="button" className="px-btn ready !py-1 text-[13px]" onClick={() => { const r = rpg.claimMission(m.id); if (r) showToast('เก็บแปลงเดิมแล้ว') }}>เก็บ</button>}</div>
}
function HerbShop({ rpg, hb, pk, onClose }) {
  const showToast = useStore((s) => s.showToast), [pick, setPick] = useState(null)
  return (
    <Sheet open onClose={onClose} title="🌱 ร้านเมล็ดและกิ่งพันธุ์">
      <div className="space-y-2" data-testid="herb-shop">
        {Object.entries(HF.HERB_TIER).map(([r, T]) => { const open = HF.tierOpen(hb, r); return (
          <div key={r}>
            <div className="flex items-center gap-1 mb-0.5"><Rar r={r} /><span className="text-[12px] text-slate-600">{open ? `ซื้อ ${T.buy} · ขาย ${T.sell}/ชิ้น` : <EmoText text={`🔒 เก็บเกี่ยวครบ ${T.open} ชนิดเพื่อเปิด (ตอนนี้ ${HF.harvestedKinds(hb)})`} size={12} />}</span></div>
            {open && <div className="grid grid-cols-2 gap-1">{HF.HERBS.filter((H) => H.rarity === r).map((H) => (
              <button key={H.id} type="button" onClick={() => setPick(H.id)} className={`px-inner p-1.5 text-left flex gap-1 items-center ${pick === H.id ? 'ring-2 ring-amber-400' : ''}`} data-testid={`buy-${H.id}`}>
                <HerbIc id={H.id} /><span className="min-w-0"><b className="text-[12px] block truncate">{H.name}</b><span className="text-[11px] text-slate-600 block"><EmoText text={`⏱${H.hours}ชม. · ⚔${HF.HERB_EFFECT[H.eff].th}`} size={11} /></span></span>
              </button>))}</div>}
          </div>) })}
        {pick && (() => { const H = HF.HERB[pick], net2 = HF.HERB_YIELD * H.sell - H.buy, net3 = HF.HERB_YIELD_CARED * H.sell - H.buy; return (
          <div className="px-inner p-2 bg-amber-50 space-y-1 sticky bottom-0" data-testid="buy-confirm">
            <b className="text-[14px]">{H.mat}{H.name} · {H.buy} FIAT</b>
            <div className="text-[12px]"><EmoText text={`⏱ ${H.hours} ชม. · 💧 ดูแล ${HF.careNeed(H)} ครั้ง → ×${HF.HERB_YIELD_CARED} (ไม่ดูแล ×${HF.HERB_YIELD}) · ขายหมด ${net2 >= 0 ? '+' : ''}${net2} / ${net3 >= 0 ? '+' : ''}${net3} FIAT`} size={12} /></div>
            <div className="text-[12px]"><EmoText text={`⚔ ใช้ในไฟต์: ${HF.HERB_EFFECT[H.eff].text}`} size={12} /></div>
            <button type="button" disabled={(rpg.fiat ?? 0) < H.buy} className="px-btn ready w-full justify-center text-[14px]" onClick={() => { const r = rpg.herbBuy(pk, pick); if (r) { showToast(`ปลูก${H.name}แล้ว`); onClose() } else showToast('ซื้อไม่ได้ (แปลงไม่ว่าง)') }} data-testid="buy-go"><EmoText text={(rpg.fiat ?? 0) < H.buy ? `💰 FIAT ไม่พอ (มี ${rpg.fiat ?? 0})` : `ซื้อและปลูก · 💰 เหลือ ${(rpg.fiat ?? 0) - H.buy}`} size={14} /></button>
          </div>) })()}
      </div>
    </Sheet>
  )
}
function CareCard({ rpg, pk, plot, onClose }) {
  const [res, setRes] = useState(null)
  if (!plot) return null
  const card = HF.careCard(pk, plot, HF.bkkDay(Date.now()))
  return (
    <Sheet open onClose={onClose} title={`💧 ดูแล${HF.HERB[plot.herb].name}`}>
      <div className="space-y-2 text-center" data-testid="care-card">
        <div className="text-[14px]">{card.q}</div>
        <div className="text-[26px] font-bold px-inner py-3"><EmoText text={card.show} size={26} /></div>
        {!res ? <div className="grid gap-1.5">{card.options.map((o, i) => <button key={i} type="button" className="px-btn ready !py-2 text-[15px] justify-center" onClick={() => setRes(rpg.herbCare(pk, i))} data-testid={`care-opt-${i}`}>{o}</button>)}</div>
          : <div className={`px-inner p-2 text-[14px] ${res.ok ? 'bg-emerald-50' : 'bg-rose-50'}`} data-testid="care-result"><b className="text-[17px] block">{res.ok ? '✓ ถูกต้อง! ดูแลสำเร็จ' : `✗ ยังไม่ใช่ · คำตอบคือ “${res.answer}”`}</b>{res.why}{!res.ok && <div className="text-[12px] text-slate-500 mt-1">ลองใหม่พรุ่งนี้ได้</div>}</div>}
        {res && <button type="button" className="px-btn w-full justify-center" onClick={onClose}>ปิด</button>}
      </div>
    </Sheet>
  )
}
function HerbInv({ rpg, hb, left }) {
  const showToast = useStore((s) => s.showToast)
  const list = Object.entries(hb.inv).filter(([, n]) => n > 0)
  if (!list.length) return <div className="text-[13px] text-slate-500 text-center p-3">ยังไม่มีสมุนไพร · ปลูกแล้วเก็บเกี่ยวจะมาอยู่ที่นี่</div>
  return (
    <div className="space-y-1" data-testid="herb-inv">
      {list.map(([id, n]) => { const H = HF.HERB[id], eq = hb.equip === id, can = Math.min(n, Math.floor(left / H.sell)); return (
        <div key={id} className={`px-inner p-1.5 flex items-center gap-2 ${eq ? 'bg-lime-50' : ''}`}>
          <HerbIc id={id} /><span className="flex-1 min-w-0"><b className="text-[13px]">{H.name} ×{n}</b><span className="block text-[11px] text-slate-600"><EmoText text={`⚔ ${HF.HERB_EFFECT[H.eff].text} · ขาย ${H.sell}`} size={11} /></span></span>
          <button type="button" className={`px-btn !py-1 text-[12px] ${eq ? 'ready' : ''}`} onClick={() => rpg.herbEquip(eq ? null : id)} data-testid={`equip-${id}`}>{eq ? '✓ ติดอยู่' : 'ติดใช้'}</button>
          <button type="button" className="px-btn !py-1 text-[12px]" disabled={can < 1} onClick={() => { const r = rpg.herbSell(id, can); if (r) showToast(`ขาย ${r.k} ชิ้น +${r.got} FIAT`) }} data-testid={`sell-${id}`}>{can < 1 ? 'เต็มโควตา' : `ขาย ${can}`}</button>
        </div>) })}
      <div className="text-[11px] text-slate-500"><EmoText text={`⚔ ติดได้ 1 ชนิด กินเองตอนเริ่มไฟต์ล่าที่ดูอยู่ (มอนปกติ/Elite) ${HF.HERB_USE_DAY} ชิ้น/วัน · ชนเพดานบัฟ = ไม่กิน`} size={11} /></div>
    </div>
  )
}
function HerbBook({ id, fd, onClose }) {
  const H = HF.HERB[id], seen = Boolean(fd?.at)
  return (
    <Sheet open onClose={onClose} title={seen ? H.name : 'ยังไม่ค้นพบ'}>
      <div className="space-y-2 text-[13px]" data-testid="herb-entry">
        <div className="flex items-center gap-2"><HerbIc id={id} size={40} dim={!seen} /><div><b className="text-[16px]">{seen ? H.name : '???'}</b> <Rar r={H.rarity} /><div className="italic text-slate-600">{seen ? H.sci : ''}</div></div></div>
        {seen ? <>
          <div className="px-inner p-2"><b className="block text-amber-900">ข้อมูลของจริง</b>{H.fact}<div className="mt-1"><Refs refs={H.refs} /></div></div>
          <div className="px-inner p-2"><b className="block text-amber-900">ใช้ในเกม</b><EmoText text={`${H.mat} ${H.buy} FIAT · ⏱ ${H.hours} ชม. · ขาย ${H.sell}/ชิ้น · ⚔ ${HF.HERB_EFFECT[H.eff].text}`} size={13} />
            <div className="text-slate-600">ค้นพบ {fd.at} · ปลูก {fd.planted || 0} · เก็บ {fd.harvested || 0} · ดีสุด ×{fd.best || 0}</div></div>
        </> : <div className="text-slate-500">ปลูกและเก็บเกี่ยวครั้งแรกเพื่อเปิดหน้านี้</div>}
      </div>
    </Sheet>
  )
}

/* ======================= 🎣 the pond ======================= */
export function FishPond({ rpg }) {
  const f = rpg.farm || {}, pd = { fish: {}, dex: {}, pity: {}, pts: f.pond ? 0 : f.fishing?.pts || 0, tank: [], zone: 'z0', ...(f.pond || {}) }
  const day = todayBkk(), dd = pd.day?.d === day ? pd.day : { n: 0 }, left = HF.POND_CASTS - dd.n
  const zid = pd.zone || 'z0', Z = HF.ZONE[zid], cast = left > 0 && HF.zoneOpen(pd, zid) ? HF.pondCast(pd, day, dd.n, zid) : null
  const [tab, setTab] = useState('cast'), [book, setBook] = useState(null)
  const [swing, setSwing] = useState(false), [res, setRes] = useState(null), pos = useRef(0), bar = useRef(null), raf = useRef(0), tapAt = useRef(0)
  useEffect(() => {
    if (!swing || !cast) return
    const t0 = performance.now()
    const step = (t) => { const x = ((t - t0) / 1000) * 0.7 * cast.speed; const p = 1 - Math.abs((x % 2) - 1); pos.current = p; if (bar.current) bar.current.style.left = `calc(${p * 100}% - 3px)`; raf.current = requestAnimationFrame(step) }
    raf.current = requestAnimationFrame(step); return () => cancelAnimationFrame(raf.current)
  }, [swing, cast?.sp, dd.n, zid]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { rpg.pondNursery?.() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const tap = () => { cancelAnimationFrame(raf.current); tapAt.current = Date.now(); setSwing(false); const r = rpg.pondCast(pos.current); if (r) setRes(r) }
  const pity = pd.pity?.[zid], here = Z.fish.filter((sp) => pd.dex[sp]).length
  const nFish = Object.keys(pd.fish).length
  return (
    <div className="space-y-2" data-testid="fishing">
      <div className="flex gap-1 overflow-x-auto pb-0.5" data-testid="pond-zones">{HF.ZONES.map((z, i) => { const open = HF.zoneOpen(pd, z.id), n = z.fish.filter((sp) => pd.dex[sp]).length; return (
        <button key={z.id} type="button" disabled={!open} onClick={() => rpg.pondZone(z.id)} className={`px-btn !py-1 text-[12px] shrink-0 ${zid === z.id ? 'ready' : ''}`} data-testid={`zone-${z.id}`}>
          <EmoText text={open ? `${['🌾', '🏞', '🌴', '🦒', '🍂'][i]} ${z.name} ${n}/10` : `🔒 พบ ${z.need} ชนิด`} size={12} /></button>) })}</div>
      <Tabs tabs={[['cast', `🎣 ตก ${left}/${HF.POND_CASTS}`], ['box', `🪣 กล่องปลา ${nFish}`], ['tank', '🐠 ตู้/คอก'], ['book', `📖 ${HF.kindsFound(pd)}/50`]]} tab={tab} setTab={setTab} />
      {tab === 'cast' && <>
        <Stage bg={HF.ZONE_BG[HF.ZONES.indexOf(Z)]} h={120} testid="fish-stage">
          <div className="absolute left-[10%] bottom-2"><Actor who="npc_fisher" size={48} /></div>
          {cast && <div className="absolute right-[16%] bottom-5 opacity-60" style={{ filter: 'brightness(0)' }}><FishIc sp={cast.sp} size={{ common: 18, uncommon: 24, rare: 30, epic: 36 }[cast.rarity]} /></div>}
          <Ink className="absolute left-1.5 top-1 text-[13px]">{Z.name} · เหลือ {left} ครั้ง</Ink>
          {cast && <Ink className="absolute right-1.5 top-1 text-[13px]">เงาปลา: {cast.shadow}{cast.pity ? ' · ✨ชนิดที่ขาด' : ''}</Ink>}
          {res && <Float key={dd.n} text={res.caught ? `${HF.FISH_SP[res.sp].name} ${res.grade === 'perfect' ? 'Perfect!' : 'Good'}${res.isNew ? ' · ใหม่!' : ''}` : `หลุด… ${HF.FISH_SP[res.sp].name}`} color={res.caught ? '#86efac' : '#fda4af'} style={{ left: '50%', top: 34, transform: 'translateX(-50%)', fontSize: 16 }} />}
        </Stage>
        {cast ? <>
          <div className="relative h-8 border-2 border-slate-900 bg-sky-200" data-testid="fish-line">
            <div className="absolute inset-y-0 bg-emerald-300/80" style={{ left: `${(cast.at - cast.zone / 2) * 100}%`, width: `${cast.zone * 100}%` }} />
            <div className="absolute inset-y-0 bg-emerald-600" style={{ left: `${(cast.at - cast.zone / 4) * 100}%`, width: `${(cast.zone / 2) * 100}%` }} />
            <div ref={bar} className="absolute -inset-y-1 w-1.5 bg-rose-600 border border-slate-900" style={{ left: 0 }} />
          </div>
          {swing ? <button className="px-btn ready w-full justify-center !py-2.5 text-[16px]" onPointerDown={tap} data-testid="fish-tap">🎣 ตอนนี้!</button>
            : <button className="px-btn w-full justify-center !py-2.5 text-[15px]" onClick={() => { if (Date.now() - tapAt.current < 500) return; setRes(null); setSwing(true) }} data-testid="fish-cast">🎣 เหวี่ยงเบ็ด</button>}
          <div className="text-[11px] text-slate-500"><EmoText text="เข้มกลาง = Perfect · อ่อน = Good · ปลาหายากแถบแคบและเข็มเร็ว" size={11} /></div>
        </> : <p className="text-[13px] text-center text-slate-500" data-testid="fish-done">วันนี้ตกครบ {HF.POND_CASTS} ครั้งแล้ว กลับมาพรุ่งนี้</p>}
        {here >= HF.PITY_KINDS && here < 10 && !pity?.used && <div className="text-[12px]"><EmoText text={pity?.on ? '✨ เบ็ดต่อไปที่นี่: ชนิดที่ยังไม่มี (ต้องตกให้ได้)' : `🧭 ตามชนิดที่ขาด: ${pity?.dry || 0}/${HF.PITY_DRY} เบ็ดโดยไม่เจอชนิดใหม่`} size={12} /></div>}
      </>}
      {tab === 'box' && <FishBox rpg={rpg} pd={pd} />}
      {tab === 'tank' && <TankPen rpg={rpg} pd={pd} />}
      {tab === 'book' && <div className="space-y-1.5" data-testid="fish-book">{HF.ZONES.map((z) => (
        <div key={z.id}><b className="text-[12px]">{z.name}</b><div className="grid grid-cols-5 gap-1">{z.fish.map((sp) => { const dx = pd.dex[sp]; return (
          <button key={sp} type="button" onClick={() => setBook(sp)} className="px-inner p-1 flex flex-col items-center" data-testid={`fb-${sp}`}><FishIc sp={sp} dim={!dx} /><span className="text-[10px] leading-tight truncate w-full text-center">{dx ? HF.FISH_SP[sp].name.replace(/^ปลา/, '') : '???'}</span></button>) })}</div></div>))}</div>}
      {book && <FishBook sp={book} dx={pd.dex[book]} onClose={() => setBook(null)} />}
    </div>
  )
}
function FishBox({ rpg, pd }) {
  const showToast = useStore((s) => s.showToast), [sel, setSel] = useState([])
  const f = rpg.farm || {}, wk = weekKeyOf(), left = HF.quotaLeft(pd.sold, wk, HF.FISH_SELL_WEEK)
  const list = Object.entries(pd.fish).filter(([u]) => !(pd.tank || []).includes(u)).sort((a, b) => (b[1].day || '').localeCompare(a[1].day || ''))
  const toggle = (u) => setSel((s) => (s.includes(u) ? s.filter((x) => x !== u) : [...s, u]))
  const price = sel.reduce((t, u) => t + (pd.fish[u] ? HF.FISH_SELL[HF.FISH_SP[pd.fish[u].sp].rarity] : 0), 0)
  const pts = (pd.pts || 0) + sel.reduce((t, u) => t + (pd.fish[u] ? HF.fishPts(pd.fish[u]) : 0), 0)
  const cost = withNpc(HF.COOK_FIAT, 'fisher', rpg.town), off = npcService('fisher', rpg.town)
  const ck = pd.cooked?.d === todayBkk() ? pd.cooked.n : 0, cap = CAMP_SUP_DAYS * (rpg.energy?.stamina || 0), sup = f.camp?.sup || 0
  const canCook = ck < HF.COOK_DAY && sup + HF.COOK_SUP <= cap && ((pd.pts || 0) >= HF.COOK_PTS || pts >= HF.COOK_PTS)
  const done = (msg) => { setSel([]); showToast(msg) }
  return (
    <div className="space-y-1.5" data-testid="fish-box">
      <div className="text-[12px] flex flex-wrap gap-1"><span className="px-inner px-1.5"><EmoText text={`💰 รับซื้อ ${left}/${HF.FISH_SELL_WEEK}`} size={12} /></span><span className="px-inner px-1.5"><EmoText text={`🍲 แต้มค้าง ${pd.pts || 0} · ทำแล้ว ${ck}/${HF.COOK_DAY} · เสบียง ${sup}/${cap}`} size={12} /></span></div>
      {!list.length && <div className="text-[13px] text-slate-500 text-center p-3">ยังไม่มีปลาในกล่อง</div>}
      <div className="grid grid-cols-2 gap-1">{list.map(([u, x]) => { const on = sel.includes(u), S = HF.FISH_SP[x.sp]; return (
        <button key={u} type="button" onClick={() => toggle(u)} className={`px-inner p-1.5 flex gap-1 items-center text-left ${on ? 'ring-2 ring-amber-400 bg-amber-50' : ''}`} data-testid={`fish-${u}`}>
          <FishIc sp={x.sp} /><span className="min-w-0"><b className="text-[12px] block truncate">{S.name}</b><span className="text-[11px] text-slate-600"><EmoText text={`${x.grade === 'perfect' ? '⭐' : '·'} ${x.src === 'bred' ? 'เพาะเอง' : 'ตกเอง'} · ${HF.FISH_SELL[S.rarity]}💰 · 🍲${HF.fishPts(x)}`} size={11} /></span></span>
        </button>) })}</div>
      {sel.length > 0 && <div className="grid grid-cols-2 gap-1 sticky bottom-0 bg-amber-50 p-1 border-2 border-slate-900 rounded" data-testid="fish-actions">
        <button type="button" className="px-btn ready !py-1.5 text-[13px] justify-center" disabled={price > left} onClick={() => { const r = rpg.pondSell(sel); if (r) done(`ขาย ${r.n} ตัว +${r.got} FIAT`) }} data-testid="fish-sell">{price > left ? 'เกินโควตา' : `ขาย +${price}`}</button>
        <button type="button" className="px-btn !py-1.5 text-[13px] justify-center" disabled={!canCook} onClick={() => { const r = rpg.pondCook(sel); if (r) done(`ได้เสบียง +${r}`) }} data-testid="fish-cook"><EmoText text={`🍲 ทำเสบียง ${Math.min(pts, 99)}/${HF.COOK_PTS}${pts > HF.COOK_PTS && (pd.pts || 0) < HF.COOK_PTS ? ` (เสีย ${pts - HF.COOK_PTS})` : ''} −${cost}${off ? ` (−${off}%)` : ''}`} size={12} /></button>
        <button type="button" className="px-btn !py-1.5 text-[13px] justify-center" disabled={sel.length !== 1 || (pd.tank || []).length >= HF.TANK} onClick={() => { if (rpg.pondTank(sel[0], true)) done('ย้ายลงตู้แล้ว') }} data-testid="fish-totank"><EmoText text={sel.length > 1 ? '🐠 ลงตู้ทีละตัว' : (pd.tank || []).length >= HF.TANK ? `🐠 ตู้เต็ม ${HF.TANK}/${HF.TANK}` : '🐠 ลงตู้'} size={13} /></button>
        <button type="button" className="px-btn !py-1.5 text-[13px] justify-center" onClick={() => { const n = rpg.pondRelease(sel); if (n) done(`ปล่อย ${n} ตัว`) }} data-testid="fish-release">🌊 ปล่อย</button>
      </div>}
      {(pd.pts || 0) >= HF.COOK_PTS && !sel.length && <button type="button" className="px-btn w-full justify-center !py-1.5 text-[13px]" disabled={!canCook} onClick={() => { const r = rpg.pondCook([]); if (r) showToast(`ได้เสบียง +${r}`) }} data-testid="fish-cook-credit">🍲 ใช้แต้มค้างทำเสบียง</button>}
    </div>
  )
}
function TankPen({ rpg, pd }) {
  const showToast = useStore((s) => s.showToast), now = Date.now()
  const tank = (pd.tank || []).filter((u) => pd.fish[u])
  const pairs = Object.keys(HF.BREED).map((sp) => ({ sp, wild: Object.entries(pd.fish).filter(([, x]) => x.sp === sp && x.src === 'wild').map(([u]) => u) }))
  const ps = HF.penState(pd.pen, now), ns = pd.nursery?.at ? HF.penState({ sp: pd.nursery.sp, at: pd.nursery.at }, now) : null
  return (
    <div className="space-y-2" data-testid="tank-pen">
      <div><b className="text-[13px]">🐠 ตู้โชว์ {tank.length}/{HF.TANK}</b>
        <div className="grid grid-cols-4 gap-1 mt-1 p-2 rounded border-2 border-slate-900" style={{ background: 'linear-gradient(180deg,#7dd3fc,#0369a1)' }}>{Array.from({ length: HF.TANK }, (_, i) => { const u = tank[i], x = u && pd.fish[u]; return (
          <button key={i} type="button" disabled={!u} onClick={() => rpg.pondTank(u, false)} className="h-14 grid place-items-center rounded bg-white/15" title={x ? 'แตะเพื่อเอาออก' : ''}>{x ? <span className="anim-bob"><FishIc sp={x.sp} size={30} /></span> : <span className="text-white/40 text-[11px]">ว่าง</span>}</button>) })}</div></div>
      <div className="px-inner p-2 space-y-1"><b className="text-[13px]">🥚 คอกเพาะ + 🍼 ช่องพักลูก</b>
        {pd.pen ? <div className="text-[12px]"><EmoText text={`🥚 ${HF.FISH_SP[pd.pen.sp].name} · ${ps.hatched ? 'ฟักแล้ว' : `ฟักในอีก ${hrs(ps.hatchAt - now)}`}`} size={12} /></div>
          : pd.nursery?.at ? <div className="text-[12px]"><EmoText text={`🍼 ลูก${HF.FISH_SP[pd.nursery.sp].name} · ${ns.grown ? 'โตแล้ว' : `โตในอีก ${hrs(ns.grownAt - now)}`}`} size={12} /></div>
          : <div className="space-y-1">{pairs.map(({ sp, wild }) => { const B = HF.BREED[sp]; return (
            <button key={sp} type="button" disabled={wild.length < 2} onClick={() => { const r = rpg.pondBreed(wild[0], wild[1]); showToast(r ? 'เริ่มเพาะแล้ว' : 'เพาะไม่ได้') }} className="px-btn w-full !py-1.5 text-[12px] justify-start" data-testid={`breed-${sp}`}>
              <FishIc sp={sp} /><EmoText text={`${HF.FISH_SP[sp].name} ×2 (มี ${wild.length}) · ${B.fee} FIAT · ${B.hatch}+${B.grow} วัน → ลูก 1`} size={12} /></button>) })}</div>}
        {(ps?.hatched || ns?.grown) && <button type="button" className="px-btn ready w-full justify-center !py-1 text-[13px]" onClick={() => { const r = rpg.pondNursery(); if (r) showToast(r === 'grown' ? 'ลูกปลาโตแล้ว ย้ายลงกล่องปลา' : 'ฟักแล้ว พ่อแม่กลับกล่องปลา') }} data-testid="nursery-go">รับ</button>}
        <div className="text-[11px] text-slate-500">ใช้ปลาที่ตกเองชนิดเดียวกัน 2 ตัว · พ่อแม่กลับกล่องปลาหลังฟัก · ลูกขายได้ (นับโควตาเดียวกับปลา)</div>
      </div>
    </div>
  )
}
function FishBook({ sp, dx, onClose }) {
  const S = HF.FISH_SP[sp], seen = Boolean(dx)
  return (
    <Sheet open onClose={onClose} title={seen ? S.name : 'ยังไม่ค้นพบ'}>
      <div className="space-y-2 text-[13px]" data-testid="fish-entry">
        <div className="flex items-center gap-2"><FishIc sp={sp} size={40} dim={!seen} /><div><b className="text-[16px]">{seen ? S.name : '???'}</b> <Rar r={S.rarity} /><div className="italic text-slate-600">{seen ? S.sci : ''}</div></div></div>
        {seen ? <>
          <div className="px-inner p-2"><b className="block text-amber-900">ข้อมูลของจริง</b><div><b>พบในโลกจริง:</b> {S.range}</div><div>{S.life}</div><div className="mt-1"><Refs refs={S.refs} /></div></div>
          <div className="px-inner p-2"><b className="block text-amber-900">ใช้ในเกม</b><EmoText text={`📍 ${S.zone} · 💰 ${HF.FISH_SELL[S.rarity]} · 🍲 ${HF.FISH_PTS[S.rarity]} (Perfect)`} size={13} /><div className="text-slate-600">ค้นพบ {dx.at} · จับได้ {dx.n} · Perfect {dx.perfect || 0} · Good {dx.good || 0}</div></div>
        </> : <div className="text-slate-500">ตกให้ได้ครั้งแรกเพื่อเปิดหน้านี้</div>}
      </div>
    </Sheet>
  )
}
