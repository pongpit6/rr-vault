/* Collector's Album (สมุดสะสมการ์ด): monster cards with PixelLab frames + animated PixelLab monsters */
import { useState } from 'react'
import { PxIcon, Emo } from './px'
import { Sheet } from './ui'
import { useStore } from '../store'
import { MAPS, MAP_BY_ID, MON_BY_ID } from '../lib/farmData'
import { SHEETS } from '../lib/spriteSheets'
import { MON_LORE } from '../lib/farmLore'
import { MON_GLOW_LORE } from '../lib/glowLore'
import { ABILITY, CARD_CAP, CARD_MAX, KIND_MULT, CARD_DROP, GLOW_CARD, SELL_RATE, SHOP_NEW, cardPct, glowCardPct, abilityOf, cardPrice, sellPrice } from '../lib/cards'

const NIGHT_BG = ['meadow', 'forest', 'swamp', 'desert', 'snow', 'volcano']
const pct = (x) => `${+(x * 100).toFixed(2)}%`
const KIND_TH = { normal: 'ทั่วไป', elite: 'หัวหน้า', boss: 'บอส' }

/** one card: map backdrop, the monster moving (8-frame PixelLab strip), PixelLab frame by rarity, name + level */
export function MonCard({ mon, glow = false, lv = 0, size = 88, dim = false, anim = true }) {
  const h = Math.round(size * 4 / 3), frame = glow ? 'glow' : mon.kind
  const bg = `./sprites/map_${mon.map}${glow && NIGHT_BG.includes(mon.map) ? '_night' : ''}.png`
  const sp = `./sprites/mon_${mon.id}${glow ? '_glow' : ''}`, moving = anim && !dim && !!SHEETS[`mon_${mon.id}${glow ? '_glow' : ''}_anim`]
  return (
    <div className="relative select-none" style={{ width: size, height: h, imageRendering: 'pixelated' }}>
      <div className="absolute overflow-hidden" style={{ left: '9%', right: '9%', top: '7%', bottom: '24%', backgroundImage: `url(${bg})`, backgroundSize: 'cover', backgroundPosition: 'center bottom', filter: dim ? 'grayscale(1) brightness(.35)' : undefined }}>
        <div className={moving ? 'card-anim' : ''} style={{ position: 'absolute', left: '8%', right: '8%', bottom: '2%', aspectRatio: '1', backgroundImage: moving ? `url(${sp}_anim.png)` : `url(${sp}.png)`, backgroundSize: moving ? '800% 100%' : '100% 100%', backgroundRepeat: 'no-repeat', filter: dim ? 'brightness(0)' : undefined, opacity: dim ? 0.55 : 1 }} />
      </div>
      <img src={`./sprites/card_${frame}.png`} alt="" className="absolute inset-0 w-full h-full pointer-events-none" style={{ imageRendering: 'pixelated' }} />
      {/* name plate + level pips (the ability shows on the back, not on the art) */}
      <div className="absolute left-[11%] right-[11%] flex flex-col items-center" style={{ bottom: '6.5%', gap: Math.max(1, size / 70) }}>
        <div className="w-full text-center truncate font-semibold leading-tight" data-testid="card-name"
          style={{ fontSize: Math.max(8, size / 11), padding: `${Math.max(1, size / 80)}px 3px`, background: '#0f172a', color: glow ? '#f5d0fe' : mon.kind === 'boss' ? '#fde68a' : mon.kind === 'elite' ? '#e9d5ff' : '#f1f5f9', boxShadow: `inset 0 0 0 ${Math.max(1, Math.round(size / 100))}px ${glow ? '#c026d3' : mon.kind === 'boss' ? '#d97706' : mon.kind === 'elite' ? '#7c3aed' : '#64748b'}` }}>{dim ? '???' : mon.name}</div>
        {!dim && <CardPips lv={lv} glow={glow} size={size} />}
      </div>
    </div>
  )
}

/** card level as pixel pips: 10 for a normal card (gold = reached), one star for a glowing card */
function CardPips({ lv, glow, size }) {
  const d = Math.max(3, Math.round(size / 26)), gap = Math.max(1, Math.round(d / 3))
  if (glow) return <div style={{ width: d * 2, height: d * 2, background: lv ? '#e879f9' : '#475569', boxShadow: '0 0 0 1px #0f172a' }} title={lv ? 'การ์ดเรืองแสง' : 'ใหม่'} />
  return (
    <div className="flex" style={{ gap }} title={lv ? `ขั้น ${lv}/${CARD_MAX}` : 'ใหม่'} data-testid="card-pips">
      {Array.from({ length: CARD_MAX }, (_, i) => <span key={i} style={{ width: d, height: d, background: i < lv ? '#fbbf24' : '#334155', boxShadow: '0 0 0 1px #0f172a' }} />)}
    </div>
  )
}

function CardSheet({ rpg, sel, onClose, onSwitch }) {
  const [back, setBack] = useState(false)
  const showToast = useStore((s) => s.showToast)
  if (!sel) return null
  const f = rpg.farm, mon = MON_BY_ID[sel.id], st = abilityOf(mon), glow = sel.glow
  const lv = glow ? (f.glowCards?.[mon.id] ? 1 : 0) : f.cards?.[mon.id] || 0, spare = (glow ? f.glowSpare : f.cardSpare)?.[mon.id] || 0
  const now = glow ? (lv ? glowCardPct(mon) : 0) : cardPct(mon, lv), next = !glow && lv < CARD_MAX ? cardPct(mon, lv + 1) : null
  const sell = () => { const g = rpg.sellCard(mon.id, glow); if (g) showToast(`ขายการ์ดซ้ำได้ ${g.toLocaleString()} FIAT`) }
  return (
    <Sheet open onClose={() => { setBack(false); onClose() }} title={lv ? `${mon.name}${glow ? ' (เรืองแสง)' : ''}` : '??? (ยังไม่มีการ์ดใบนี้)'}>
      <div className="space-y-3" data-testid="card-sheet">
        <button className="mx-auto block" onClick={() => setBack((b) => !b)} data-testid="card-flip" title="แตะเพื่อพลิกการ์ด">
          {!back ? <MonCard mon={mon} glow={glow} lv={lv} size={200} dim={!lv} />
            : <div className="relative text-left text-[12px] text-slate-100 p-5" style={{ width: 200, height: 267, backgroundImage: `url(./sprites/card_${glow ? 'glow' : mon.kind}.png)`, backgroundSize: '100% 100%', imageRendering: 'pixelated' }}>
                <div className="absolute inset-[9%] bg-slate-900/92 flex flex-col items-center text-center px-3 py-4 gap-2" data-testid="card-back">
                  <Emo k={st.icon} size={40} />
                  <div className="font-semibold text-amber-200 text-[13px] leading-tight">{st.name}</div>
                  <div className="px-font text-2xl text-emerald-300 leading-none">+{now}%</div>
                  <CardPips lv={lv} glow={glow} size={200} />
                  <div className="text-[10px] text-slate-400 leading-tight mt-auto">{glow ? 'เรืองแสง มีขั้นเดียว' : lv < CARD_MAX ? `ขั้น ${lv}/${CARD_MAX} · ขั้นถัดไป +${+(next || 0).toFixed(2)}%` : `ขั้นสูงสุด ${CARD_MAX}/${CARD_MAX}`}</div>
                </div>
              </div>}
        </button>
        <div className="text-center text-[11px] text-slate-500">แตะการ์ดเพื่อพลิกดู{back ? 'ด้านหน้า' : 'ความสามารถ'}</div>
        <div className="flex gap-1 text-xs justify-center">
          <button onClick={() => onSwitch({ id: mon.id, glow: false })} className={`px-btn px-2 py-1 ${!glow ? 'ring-2 ring-slate-900' : 'opacity-50'}`} data-testid="card-normal">การ์ดปกติ</button>
          <button onClick={() => onSwitch({ id: mon.id, glow: true })} className={`px-btn px-2 py-1 flex items-center gap-1 ${glow ? 'ring-2 ring-slate-900' : 'opacity-50'}`} data-testid="card-glow"><Emo k="em_glow" size={14} /> การ์ดเรืองแสง</button>
        </div>
        <div className="px-inner p-3 text-sm space-y-1">
          <div><b>{KIND_TH[mon.kind]}</b> · <Emo e={MAP_BY_ID[mon.map].emoji} size={14} /> {MAP_BY_ID[mon.map].name}</div>
          <div className="flex items-center gap-1"><Emo k={st.icon} size={14} /> {st.name} <b>+{now}%</b>{CARD_CAP[st.key] ? ` (รวมทุกใบสูงสุด ${CARD_CAP[st.key]}%)` : ''}</div>
          <div className="text-[12px] text-slate-500">ตอนนี้ทั้งสมุดให้{st.name}รวม +{rpg.cardFx?.[st.key] || 0}%{!glow && ` · ขั้น 1 = ${cardPct(mon, 1)}% · ขั้น 10 = ${cardPct(mon, CARD_MAX)}% (${KIND_TH[mon.kind]} ×${KIND_MULT[mon.kind]})`}</div>
          {lv > 0 && <div className="text-[12px] text-slate-600 leading-snug pt-1" data-testid="card-lore">{glow ? MON_GLOW_LORE[mon.id] : MON_LORE[mon.id]}</div>}
          <div className="text-[12px] text-slate-500">{glow ? `ได้จากตัวเรืองแสงเท่านั้น (${pct(GLOW_CARD)} ต่อครั้งที่ล่าชนะ) หรือพ่อค้าวันอาทิตย์` : `ดรอป ${pct(CARD_DROP[mon.kind])} ต่อการชนะ · ใส่ทับเพื่ออัปขั้น สูงสุด ${CARD_MAX} ขั้น`} · ราคาที่พ่อค้า {cardPrice(mon, glow).toLocaleString()} FIAT</div>
          {spare > 0 && <div className="flex items-center gap-2 pt-1"><span className="flex-1">การ์ดซ้ำเกินขั้นสูงสุด ×{spare}</span><button className="px-btn !py-1 !px-2 text-xs" onClick={sell} data-testid="card-sell"><PxIcon name="em_sell" size={14} /> ขาย {(sellPrice(mon, glow) * spare).toLocaleString()} FIAT</button></div>}
        </div>
      </div>
    </Sheet>
  )
}

export default function CardAlbum({ rpg }) {
  const [sel, setSel] = useState(null)
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm, cards = f.cards || {}, gl = f.glowCards || {}, fx = rpg.cardFx || {}
  const total = MAPS.reduce((n, m) => n + m.mons.length, 0)
  const own = Object.keys(cards).length, maxed = Object.values(cards).filter((v) => v >= CARD_MAX).length, glowN = Object.keys(gl).length
  const shop = rpg.cardShopToday
  const daysToSun = (7 - new Date().getDay()) % 7
  const buy = (i) => { const r = rpg.buyCard(i); if (r) showToast(r === 'new' ? 'ได้การ์ดใหม่เข้าสมุด!' : r === 'up' ? 'อัปขั้นการ์ดแล้ว!' : 'การ์ดเต็มขั้นแล้ว เก็บไว้ขายได้'); else showToast('FIAT ไม่พอ') }
  return (
    <div className="space-y-3" data-testid="card-album">
      <CardSheet rpg={rpg} sel={sel} onClose={() => setSel(null)} onSwitch={setSel} />
      <section className="px-card p-3">
        <div className="flex items-center gap-2 mb-1"><PxIcon name="em_album" size={22} /><b className="flex-1">สมุดสะสมการ์ด</b><span className="text-[11px] text-slate-500">{own}/{total} · เต็มขั้น {maxed} · <Emo k="em_glow" size={12} /> {glowN}/{total}</span></div>
        <div className="text-[11px] text-slate-500 mb-2">การ์ดหายากมาก (ดรอป {pct(CARD_DROP.normal)} ต่อการชนะจากทุกตัว · การ์ดเรืองแสง {pct(GLOW_CARD)} ต่อการชนะตัวเรืองแสง) · การ์ดแต่ละใบมีความสามารถของตัวเอง ใส่ใบซ้ำทับเพื่ออัปขั้น 1→{CARD_MAX} (ขั้น 10 แรงเป็น 2 เท่าของขั้น 1, หัวหน้า ×2, บอส ×3) · การ์ดเรืองแสงมีขั้นเดียว แรง 3 เท่าของขั้น 1 · ใบซ้ำที่เกินขั้นสูงสุดขายได้ {Math.round(SELL_RATE * 100)}% ของราคาพ่อค้า</div>
        <div className="grid grid-cols-2 gap-1.5 text-[11px]" data-testid="card-bonus">
          {Object.entries(ABILITY).map(([k, st]) => { const v = fx[k] || 0; return <div key={k} className="px-inner px-2 py-1 flex items-center gap-1"><Emo k={st.icon} size={14} /><span className="flex-1 truncate">{st.name}</span><b className={v ? 'text-emerald-600' : 'text-slate-400'}>+{v}%</b><span className="text-slate-400">/{st.cap}</span></div> })}
        </div>
      </section>
      <section className="px-card p-3" data-testid="card-shop">
        <div className="flex items-center gap-2 mb-1"><PxIcon name="em_cardshop" size={22} /><b className="flex-1">พ่อค้าการ์ดวันอาทิตย์</b>{shop?.off > 0 && <span className="text-[10px] font-bold text-amber-700 border-2 border-amber-500 px-1" data-testid="card-shop-off">เมืองคึกคัก −{shop.off}%</span>}{!shop && <span className="text-[11px] text-slate-500">มาอีก {daysToSun} วัน</span>}</div>
        <div className="text-[11px] text-slate-500 mb-2">ทุกวันอาทิตย์นำการ์ดมา 5 ใบจากแผนที่ที่คุณไปได้ · ส่วนใหญ่เป็นใบที่คุณมีแล้ว ไว้อัปขั้น · แต่ละช่องมีโอกาส {pct(SHOP_NEW)} เป็นใบที่ยังไม่มี · ซื้อได้ใบละครั้ง</div>
        {shop ? <div className="grid grid-cols-5 gap-1">
          {shop.items.map((c) => { const m = MON_BY_ID[c.id]; return <div key={c.i} className="flex flex-col items-center gap-1"><button onClick={() => setSel({ id: c.id, glow: c.glow })} className="relative">{c.fresh && <span className="absolute -top-1 left-1/2 -translate-x-1/2 z-10 text-[9px] font-bold px-1 rounded bg-pink-500 text-white" data-testid="shop-new">ใหม่</span>}<MonCard mon={m} glow={c.glow} lv={(c.glow ? (gl[c.id] ? 1 : 0) : cards[c.id]) || 0} size={60} anim={false} /></button><button disabled={c.sold || rpg.fiat < c.price} onClick={() => buy(c.i)} className="px-btn !py-0.5 !px-1 text-[10px] w-full disabled:opacity-40" data-testid={`card-buy-${c.i}`}>{c.sold ? 'ซื้อแล้ว' : `${c.price.toLocaleString()} FIAT`}</button></div> })}
        </div> : <div className="text-xs text-slate-400">วันนี้พ่อค้ายังไม่มา แวะมาใหม่วันอาทิตย์นะ</div>}
      </section>
      {MAPS.map((m) => {
        const got = m.mons.filter((x) => cards[x.id]).length
        return (
          <section key={m.id} className="px-card p-3">
            <div className="flex items-center gap-2 mb-2 text-sm"><Emo e={m.emoji} size={16} /><b className="flex-1">{m.name}</b><span className="text-[11px] text-slate-500">{got}/{m.mons.length}</span></div>
            <div className="grid grid-cols-5 gap-1.5">
              {m.mons.map((x) => <button key={x.id} onClick={() => setSel({ id: x.id, glow: false })} className="relative" data-testid={`card-${x.id}`}>
                <MonCard mon={x} lv={cards[x.id] || 0} size={62} dim={!cards[x.id]} anim={false} />
                {gl[x.id] && <span className="absolute -top-1 -right-1" title="มีการ์ดเรืองแสง"><Emo k="em_glow" size={14} /></span>}
              </button>)}
            </div>
          </section>
        )
      })}
    </div>
  )
}
