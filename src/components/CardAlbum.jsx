/* Collector's Album (สมุดสะสมการ์ด): monster cards with their own collectible borders; the open card turns all the way round (Card3D) */
import { useState, useEffect } from 'react'
import { PxIcon, Emo } from './px'
import { Sheet } from './ui'
import { useStore } from '../store'
import { MAPS, MAP_BY_ID, MON_BY_ID } from '../lib/farmData'
import { albumFace } from '../lib/duel/cardArt'
import { MonCard } from './MonCard'
import { Card3D, CardViewer } from './Card3D'
import { MON_LORE } from '../lib/farmLore'
import { MON_GLOW_LORE } from '../lib/glowLore'
import { ABILITY, CARD_CAP, CARD_MAX, KIND_MULT, CARD_DROP, GLOW_CARD, SELL_RATE, SHOP_NEW, cardPct, glowCardPct, abilityOf, cardPrice, sellPrice, pityNeed, pityCount } from '../lib/cards'
import { bkNow } from '../lib/bkkDate'
import { Help } from './IconChips'

const pct = (x) => `${+(x * 100).toFixed(2)}%`
const KIND_TH = { normal: 'ทั่วไป', elite: 'หัวหน้า', boss: 'บอส' }

/** milestone card progress: wins against this monster (or its glowing form) toward the one guaranteed card */
export function PityBar({ f, mon, glow = false, testid = 'pity-bar' }) {
  if (!mon || mon.map === 'core') return null
  const need = pityNeed(mon), n = glow ? f.glowDex?.[mon.id] || 0 : pityCount(f, mon.id), got = (glow ? f.glowPity : f.cardPity)?.[mon.id]
  return (
    <div className="px-inner p-2 text-[12px]" data-testid={testid}>
      <div className="flex items-center gap-1"><Emo k={glow ? 'em_cardglow' : 'em_card'} size={16} /><b className="flex-1">การ์ดหลักชัย{glow ? 'เรืองแสง' : ''}</b>
        {got ? <span className="text-emerald-700 font-bold">✓ รับแล้ว</span> : <span className="font-bold tabular-nums">{Math.min(n, need).toLocaleString()}/{need}</span>}</div>
      {!got && <div className="h-2 mt-1 border border-slate-900 bg-white"><div className={glow ? 'h-full bg-fuchsia-400' : 'h-full bg-indigo-400'} style={{ width: `${Math.min(100, (n / need) * 100)}%` }} /></div>}
      <div className="text-[11px] text-slate-500 mt-0.5">{got ? 'ได้รับการ์ดจากหลักชัยไปแล้ว (ได้ครั้งเดียว) · ดรอปปกติยังได้ต่อ' : `ล่า${glow ? 'ร่างเรืองแสงของ' : ''}ตัวนี้ชนะครบ ${need} ตัว รับการ์ด 1 ใบแน่นอน (ครั้งเดียว) · อีก ${Math.max(0, need - n).toLocaleString()} ตัว`}</div>
    </div>
  )
}

function CardSheet({ rpg, sel, onClose, onSwitch }) {
  const [flip, setFlip] = useState(0), [big, setBig] = useState(false)
  const showToast = useStore((s) => s.showToast)
  if (!sel) return null
  const f = rpg.farm, mon = MON_BY_ID[sel.id], st = abilityOf(mon), glow = sel.glow
  const lv = glow ? (f.glowCards?.[mon.id] ? 1 : 0) : f.cards?.[mon.id] || 0, spare = (glow ? f.glowSpare : f.cardSpare)?.[mon.id] || 0
  const now = glow ? (lv ? glowCardPct(mon) : 0) : cardPct(mon, lv)
  const face = albumFace(mon, glow, { type: `${KIND_TH[mon.kind]}${glow ? 'เรืองแสง' : ''} · ${MAP_BY_ID[mon.map].name}`, text: `${st.name} +${now}%${glow ? '\nเรืองแสง มีขั้นเดียว แรง 3 เท่าของขั้น 1' : ''}`, lv, max: CARD_MAX })
  const sell = () => { const g = rpg.sellCard(mon.id, glow); if (g) showToast(`ขายการ์ดซ้ำได้ ${g.toLocaleString()} FIAT`) }
  return (
    <Sheet open onClose={() => { setBig(false); onClose() }} title={lv ? `${mon.name}${glow ? ' (เรืองแสง)' : ''}` : '??? (ยังไม่มีการ์ดใบนี้)'}>
      <div className="space-y-3" data-testid="card-sheet">
        {lv ? <Card3D face={face} width={250} flipKey={flip} onTap={() => setFlip((x) => x + 1)} testid="card-3d" /> : <div className="grid place-items-center"><MonCard mon={mon} glow={glow} size={200} dim /></div>}
        {lv > 0 && <div className="flex gap-1.5 justify-center items-center flex-wrap">
          <button className="px-btn min-h-[40px] text-[13px]" onClick={() => setFlip((x) => x + 1)} data-testid="card-flip">พลิกการ์ด</button>
          <button className="px-btn min-h-[40px] text-[13px]" onClick={() => setBig(true)} data-testid="card-full">ดูใบใหญ่</button>
          <span className="text-[12px] text-slate-500 w-full text-center">ลากซ้ายขวาเพื่อหมุนดูรอบใบ</span>
        </div>}
        {big && lv > 0 && <CardViewer face={face} onClose={() => setBig(false)} />}
        <div className="flex gap-1 text-xs justify-center">
          <button onClick={() => onSwitch({ id: mon.id, glow: false })} className={`px-btn px-2 py-1 ${!glow ? 'ring-2 ring-slate-900' : 'opacity-50'}`} data-testid="card-normal">การ์ดปกติ</button>
          <button onClick={() => onSwitch({ id: mon.id, glow: true })} className={`px-btn px-2 py-1 flex items-center gap-1 ${glow ? 'ring-2 ring-slate-900' : 'opacity-50'}`} data-testid="card-glow"><Emo k="em_glow" size={14} /> การ์ดเรืองแสง</button>
        </div>
        <PityBar f={f} mon={mon} glow={glow} />
        <div className="px-inner p-3 text-sm space-y-1">
          <div><b>{KIND_TH[mon.kind]}</b> · <Emo e={MAP_BY_ID[mon.map].emoji} size={14} /> {MAP_BY_ID[mon.map].name}</div>
          <div className="flex items-center gap-1"><Emo k={st.icon} size={14} /> {st.name} <b>+{now}%</b>{CARD_CAP[st.key] ? ` (รวมทุกใบสูงสุด ${CARD_CAP[st.key]}%)` : ''}</div>
          <div className="text-[12px] text-slate-500">ตอนนี้ทั้งสมุดให้{st.name}รวม +{rpg.cardFx?.[st.key] || 0}%{!glow && ` · ขั้น 1 = ${cardPct(mon, 1)}% · ขั้น 10 = ${cardPct(mon, CARD_MAX)}% (${KIND_TH[mon.kind]} ×${KIND_MULT[mon.kind]})`}</div>
          {lv > 0 && <Help label="อ่านตำนาน" testid="card-lore" className="pt-1">{glow ? MON_GLOW_LORE[mon.id] : MON_LORE[mon.id]}</Help>}
          <div className="text-[12px] text-slate-500">{glow ? `ได้จากตัวเรืองแสงเท่านั้น (${pct(GLOW_CARD)} ต่อครั้งที่ล่าชนะ) หรือพ่อค้าวันอาทิตย์` : `ดรอป ${pct(CARD_DROP[mon.kind])} ต่อการชนะ · ใส่ทับเพื่ออัปขั้น สูงสุด ${CARD_MAX} ขั้น`} · ราคาที่พ่อค้า {cardPrice(mon, glow).toLocaleString()} FIAT</div>
          {spare > 0 && <div className="flex items-center gap-2 pt-1"><span className="flex-1">การ์ดซ้ำเกินขั้นสูงสุด ×{spare}</span><button className="px-btn !py-1 !px-2 text-xs" onClick={sell} data-testid="card-sell"><PxIcon name="em_sell" size={14} /> ขาย {(sellPrice(mon, glow) * spare).toLocaleString()} FIAT</button></div>}
        </div>
      </div>
    </Sheet>
  )
}

function useWideAlbum(q = '(min-width: 1024px)') {
  const [m, setM] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches)
  useEffect(() => { const mq = window.matchMedia?.(q); if (!mq) return; const on = () => setM(mq.matches); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on) }, [q])
  return m
}
export default function CardAlbum({ rpg }) {
  const [sel, setSel] = useState(null), [map, setMap] = useState(() => (MAPS.some((m) => m.id === rpg.farm.map) ? rpg.farm.map : MAPS[0].id))
  const wide = useWideAlbum()
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm, cards = f.cards || {}, gl = f.glowCards || {}, fx = rpg.cardFx || {}
  const total = MAPS.reduce((n, m) => n + m.mons.length, 0)
  const own = Object.keys(cards).length, maxed = Object.values(cards).filter((v) => v >= CARD_MAX).length, glowN = Object.keys(gl).length
  const shop = rpg.cardShopToday
  const daysToSun = (7 - bkNow().getDay()) % 7
  const buy = (i) => { const r = rpg.buyCard(i); if (r) showToast(r === 'new' ? 'ได้การ์ดใหม่เข้าสมุด!' : r === 'up' ? 'อัปขั้นการ์ดแล้ว!' : 'การ์ดเต็มขั้นแล้ว เก็บไว้ขายได้'); else showToast('FIAT ไม่พอ') }
  return (
    <div className="space-y-3" data-testid="card-album">
      <CardSheet rpg={rpg} sel={sel} onClose={() => setSel(null)} onSwitch={setSel} />
      <section className="px-card p-3">
        <div className="flex items-center gap-2 mb-1"><PxIcon name="em_album" size={22} /><b className="flex-1">สมุดสะสมการ์ด</b><span className="text-[11px] text-slate-500">{own}/{total} · เต็มขั้น {maxed} · <Emo k="em_glow" size={12} /> {glowN}/{total}</span></div>
        <Help label="การ์ดได้จากไหน" testid="album-how" className="mb-2">การ์ดหายากมาก (ดรอป {pct(CARD_DROP.normal)} ต่อการชนะจากทุกตัว · การ์ดเรืองแสง {pct(GLOW_CARD)} ต่อการชนะตัวเรืองแสง) · การ์ดแต่ละใบมีความสามารถของตัวเอง ใส่ใบซ้ำทับเพื่ออัปขั้น 1→{CARD_MAX} (ขั้น 10 แรงเป็น 2 เท่าของขั้น 1, หัวหน้า ×2, บอส ×3) · การ์ดเรืองแสงมีขั้นเดียว แรง 3 เท่าของขั้น 1 · ใบซ้ำที่เกินขั้นสูงสุดขายได้ {Math.round(SELL_RATE * 100)}% ของราคาพ่อค้า</Help>
        <div className="grid grid-cols-2 gap-1.5 text-[11px]" data-testid="card-bonus">
          {Object.entries(ABILITY).map(([k, st]) => { const v = fx[k] || 0; return <div key={k} className="px-inner px-2 py-1 flex items-center gap-1"><Emo k={st.icon} size={14} /><span className="flex-1 leading-tight">{st.name}</span><b className={v ? 'text-emerald-600' : 'text-slate-400'}>+{v}%</b><span className="text-slate-400">/{st.cap}</span></div> })}
        </div>
      </section>
      <section className="px-card p-3" data-testid="card-shop">
        <div className="flex items-center gap-2 mb-1"><PxIcon name="em_cardshop" size={22} /><b className="flex-1">พ่อค้าการ์ดวันอาทิตย์</b>{shop?.off > 0 && <span className="text-[10px] font-bold text-amber-700 border-2 border-amber-500 px-1" data-testid="card-shop-off">เมืองคึกคัก −{shop.off}%</span>}{!shop && <span className="text-[11px] text-slate-500">มาอีก {daysToSun} วัน</span>}</div>
        <Help label="พ่อค้าการ์ดขายอะไร" testid="cardshop-how" className="mb-2">ทุกวันอาทิตย์นำการ์ดมา 5 ใบจากแผนที่ที่คุณไปได้ · ส่วนใหญ่เป็นใบที่คุณมีแล้ว ไว้อัปขั้น · แต่ละช่องมีโอกาส {pct(SHOP_NEW)} เป็นใบที่ยังไม่มี · ซื้อได้ใบละครั้ง</Help>
        {shop ? <div className="grid grid-cols-5 gap-1">
          {shop.items.map((c) => { const m = MON_BY_ID[c.id]; return <div key={c.i} className="flex flex-col items-center gap-1"><button onClick={() => setSel({ id: c.id, glow: c.glow })} className="relative">{c.fresh && <span className="absolute -top-1 left-1/2 -translate-x-1/2 z-10 text-[9px] font-bold px-1 rounded bg-pink-500 text-white" data-testid="shop-new">ใหม่</span>}<MonCard mon={m} glow={c.glow} lv={(c.glow ? (gl[c.id] ? 1 : 0) : cards[c.id]) || 0} size={60} /></button><button disabled={c.sold || rpg.fiat < c.price} onClick={() => buy(c.i)} className="px-btn !py-0.5 !px-1 text-[10px] w-full disabled:opacity-40" data-testid={`card-buy-${c.i}`}>{c.sold ? 'ซื้อแล้ว' : `${c.price.toLocaleString()} FIAT`}</button></div> })}
        </div> : <div className="text-xs text-slate-400">วันนี้พ่อค้ายังไม่มา แวะมาใหม่วันอาทิตย์นะ</div>}
      </section>
      <div className="lq-mapchips" role="tablist" data-testid="card-maps">{MAPS.map((m) => <button key={m.id} type="button" role="tab" aria-selected={map === m.id} aria-label={m.name} onClick={() => setMap(m.id)} className={`px-tab ${map === m.id ? 'on' : ''}`} data-testid={`card-map-${m.id}`}><Emo e={m.emoji} size={20} /><small>{m.mons.filter((x) => cards[x.id]).length}/{m.mons.length}</small></button>)}</div>
      {MAPS.filter((m) => m.id === map).map((m) => {
        const got = m.mons.filter((x) => cards[x.id]).length
        return (
          <section key={m.id} className="px-card p-3">
            <div className="flex items-center gap-2 mb-2 text-sm"><Emo e={m.emoji} size={16} /><b className="flex-1">{m.name}</b><span className="text-[11px] text-slate-500">{got}/{m.mons.length}</span></div>
            <div className="grid gap-1.5 lq-cardgrid" style={{ gridTemplateColumns: `repeat(${wide ? 'auto-fill' : 5}, minmax(${wide ? 92 : 0}px, 1fr))` }}>
              {m.mons.map((x) => <button key={x.id} onClick={() => setSel({ id: x.id, glow: false })} className="relative justify-self-center lq-card" data-testid={`card-${x.id}`}>
                <MonCard mon={x} lv={cards[x.id] || 0} size={wide ? 86 : 62} dim={!cards[x.id]} />
                {gl[x.id] && <span className="absolute -top-1 -right-1" title="มีการ์ดเรืองแสง"><Emo k="em_glow" size={14} /></span>}
              </button>)}
            </div>
          </section>
        )
      })}
    </div>
  )
}
