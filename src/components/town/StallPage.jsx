/** Market Stall: his own table, the shoppers who came by, and the Sunday Market next door. Sales are decided by the rules in lib/equip.js. */
import { useState } from 'react'
import { Tn, Side, Scene, Sprite, Go, Fiat, Pick, heroName, useSay } from './Stage'
import SundayMarket from './SundayMarket'
import { EqIcon, EqTurn } from '../EquipKit'
import { En } from '../EnTitle'
import { Info } from '../IconChips'
import { Sheet } from '../ui'
import { goGame } from '../TownTab'
import { BUYERS, buyerArt, EQ_BY_ID, RARITY, STALL_FEE, STALL_SLOTS, saleHours, valueOf, verdictOf } from '../../lib/equip'
import { BUYER_LORE } from '../../lib/eqLore'
import { stallBonus } from '../../lib/legacy'
import { merchantLv, stallExtra } from '../../lib/merchant'
import { sfx } from '../../lib/sfx'

const when = (t) => new Date(t).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })
function Own({ rpg }) {
  const eq = rpg.eq, stall = eq.stall || [], max = STALL_SLOTS + stallBonus(rpg.town?.town) + stallExtra(merchantLv(rpg.farm?.merchant?.xp)), sales = (eq.sales || []).slice(-5).reverse()
  const [on, setOn] = useState(0), [who, setWho] = useState(false), last = sales[0], l = stall[on], [say, setSay] = useSay(last ? `${last.buyer}ซื้อ${EQ_BY_ID[last.b]?.name || 'ของ'}ไป ได้ ${last.net.toLocaleString()} FIAT` : stall.length ? 'รอลูกค้าแวะมา' : 'แผงยังว่างอยู่ เอาของมาวางกัน')
  const guest = last && buyerArt(last.buyer)?.match(/([^/]+)\.png/)?.[1]
  const v = l && l.price / valueOf(l.item), vd = l && verdictOf(v)
  return <section className="tn-card" data-testid="own-stall">
    <div className="tn-head"><b><En t="Your Stall" th="แผงของคุณ" /></b><small>{stall.length}/{max}</small></div>
    <Tn split>
      <Side><Scene bg="pg_market" h={186} counter say={say}><Sprite n={`${heroName(rpg)}_idle`} w={104} ms={900} className="tn-npc" />{guest && <Sprite n={`${guest}_idle`} w={88} className="tn-guest" />}</Scene>
        <div className="tn-shelf">{Array.from({ length: Math.max(max, stall.length) }, (_, i) => { const y = stall[i]; return y ? <button key={y.item.u} type="button" className="tn-it" aria-pressed={i === on} aria-label={`${EQ_BY_ID[y.item.b].name} ตั้งราคา ${y.price} FIAT`} style={{ '--c': RARITY[y.item.r].color }} onClick={() => { sfx('tap'); setOn(i); setSay('รอลูกค้าแวะมา') }} data-testid="stall-row"><span><EqIcon b={y.item.b} r={y.item.r} size={50} /></span><em>{y.price.toLocaleString()}</em></button>
          : <button key={`e${i}`} type="button" className="tn-it empty" aria-label="ช่องว่าง แตะเพื่อเลือกของจากกระเป๋า" onClick={() => { sfx('open'); goGame('party', 'gear') }} data-testid="stall-add">+</button> })}</div></Side>
      <Side>{l ? <Pick k={l.item.u} c={RARITY[l.item.r].color} art={<EqTurn b={l.item.b} r={l.item.r} size={76} />} name={EQ_BY_ID[l.item.b].name} sub={`ราคา${vd.t}`} subColor={vd.c} info={<Info label="แผงขายยังไง">{`นักผจญภัยแวะมาซื้อทุกชั่วโมง แม้ปิดแอป · ค่าธรรมเนียม ${STALL_FEE * 100}% · วางเมื่อ ${when(l.at)}`}</Info>}
          action={<Go className="alt" onClick={() => { if (!rpg.eqUnlist(l.item.u)) return sfx('error'); sfx('close'); setOn(0); setSay('เก็บคืนกระเป๋าแล้ว') }} testid="stall-unlist">เก็บคืนกระเป๋า</Go>}><p>ตั้งไว้ <Fiat v={l.price} /></p><p>น่าจะขายได้ใน {saleHours(v)} ชม.</p></Pick>
        : <Go onClick={() => goGame('party', 'gear')} testid="stall-open-bag">เลือกของจากกระเป๋ามาวางขาย</Go>}
        {sales.length > 0 && <div className="tn-sales" data-testid="sales"><b><En t="Recent Sales" th="ขายได้ล่าสุด" /></b>{sales.map((x, i) => <div key={i} data-testid="market-sale" title={when(x.at)}>{buyerArt(x.buyer) && <img src={buyerArt(x.buyer)} alt="" width="36" />}<span>{x.buyer}<small>{when(x.at)}</small></span><EqIcon b={x.b} r={x.r} size={34} /><b className="tn-up">+{x.net.toLocaleString()}</b></div>)}</div>}
        <button type="button" className="tn-go alt" onClick={() => { sfx('open'); setWho(true) }} data-testid="buyer-lore"><img src={buyerArt(BUYERS[0])} alt="" width="30" style={{ imageRendering: 'pixelated' }} /> ลูกค้าประจำ {BUYERS.length} คน ›</button></Side>
    </Tn>
    {who && <Sheet open onClose={() => setWho(false)} title="Regular Buyers"><div className="space-y-2 text-[13px]">{BUYERS.map((n) => <div key={n} className="flex items-start gap-2" data-testid="buyer-row"><img src={buyerArt(n)} alt="" width={44} height={44} className="shrink-0 px-inner" style={{ imageRendering: 'pixelated' }} /><div><b>{n}</b> <span className="text-slate-600">{BUYER_LORE[n]}</span></div></div>)}</div></Sheet>}
  </section>
}
/** children = the doors to the Merchant and the Ticket Shop */
export default function StallPage({ rpg, children }) {
  const sunday = !!(rpg.eqShop || rpg.cardShopToday)
  return <div className="space-y-3" data-testid="market">{sunday && <SundayMarket rpg={rpg} />}<Own rpg={rpg} />{children}{!sunday && <SundayMarket rpg={rpg} />}</div>
}
