/** Sunday Market: the gear trader and the card merchant in one street. Stock, prices and odds come from rpg.eqShop / rpg.cardShopToday. */
import { useEffect, useState } from 'react'
import { Tn, Side, Scene, Sprite, Tabs, Go, Fiat, Pick, spr, useSay } from './Stage'
import { EqIcon, EqTurn } from '../EquipKit'
import { MonCard } from '../MonCard'
import { Emo } from '../px'
import { En } from '../EnTitle'
import { Help, Info } from '../IconChips'
import { useWide } from '../FarmKit'
import { EQ_BY_ID, EQ_BAG_MAX, RARITY, canWear, slotsFor, powerOf, valueOf, optText, MERCHANT_RARITY, MERCHANT_WIN } from '../../lib/equip'
import { MON_BY_ID } from '../../lib/farmData'
import { CARD_MAX, SHOP_NEW, abilityOf, cardPct, glowCardPct } from '../../lib/cards'
import { MERCHANT_LORE } from '../../lib/eqLore'
import { bkNow } from '../../lib/bkkDate'
import { sfx } from '../../lib/sfx'

const DAYS = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา']
export const daysToSunday = () => (7 - bkNow().getDay()) % 7
/** what is still for sale today: { gear, cards } or null on a weekday */
export const sundayLeft = (rpg) => (rpg.eqShop || rpg.cardShopToday ? { gear: (rpg.eqShop?.items || []).filter((x) => !x.sold).length, cards: (rpg.cardShopToday?.items || []).filter((x) => !x.sold).length } : null)

/** Sundays only, on the Today page: the merchants are in town, until everything is sold */
export function SundayNote({ rpg, go }) {
  const n = sundayLeft(rpg); if (!n || !(n.gear + n.cards)) return null
  return <button type="button" className="tn-card tn-door" onClick={go} data-testid="today-sunday"><img src={spr('ps_tent_red')} alt="" width="52" /><span><b>วันนี้มีตลาดนัด</b><small>{[n.gear && `อุปกรณ์ ${n.gear} ชิ้น`, n.cards && `การ์ด ${n.cards} ใบ`].filter(Boolean).join(' · ')}</small></span><i>›</i></button>
}

/** the best change this piece brings: against what each member who can wear it has on in that slot */
function gain(rpg, item) {
  const kind = EQ_BY_ID[item.b].kind, bag = rpg.eq.bag || [], out = []
  for (const m of rpg.party.filter((p) => p.joined && canWear(p.id, kind))) for (const sl of slotsFor(kind)) {
    const cur = bag.find((x) => x.u === rpg.eq.worn?.[m.id]?.[sl]); out.push({ name: m.name, d: powerOf(item) - (cur ? powerOf(cur) : 0), empty: !cur })
  }
  return out.sort((a, b) => b.d - a.d)[0] || null
}
const GEAR_SAY = ['แตะดูก่อนได้ ของแท้ทุกชิ้น', 'ชิ้นนี้ข้าได้มาจากคนเดินทาง', 'ลองเทียบกับของที่สวมอยู่ดูสิ', 'ใส่แล้วรู้สึกได้เลยว่าต่างกัน', 'ชิ้นนี้มีคนถามถึงหลายคนแล้ว']

function Gear({ rpg }) {
  const shop = rpg.eqShop, items = shop?.items || [], [on, setOn] = useState(() => Math.max(0, items.findIndex((x) => !x.sold))), [fly, setFly] = useState(null), [say, setSay] = useSay(items.length ? 'วันนี้มีของมาฝาก แตะดูได้เลย' : 'ยังไม่มีของที่เหมาะกับทีมเจ้าเลย')
  const x = items[on], full = rpg.eq.bag.length >= EQ_BAG_MAX
  useEffect(() => { if (fly == null) return; const t = setTimeout(() => setFly(null), 800); return () => clearTimeout(t) }, [fly])
  if (!x) return <><Scene bg="pg_market" npc="npc_merchant" say={say} /><p className="tn-hint" data-testid="eq-merchant-empty">ยังไม่มีแผนที่ที่ทีมชนะได้ {Math.round(MERCHANT_WIN * 100)}% พ่อค้าเลยไม่มีของมาขายสัปดาห์นี้</p></>
  const R = RARITY[x.item.r], g = gain(rpg, x.item), poor = rpg.fiat < x.price
  const buy = () => { if (!rpg.buyEq(x.i)) return sfx('error'); setFly(on); setSay('ขอบใจนะ ใช้ให้คุ้มล่ะ!') }
  return <>
    <Side><Scene bg="pg_market" npc="npc_merchant" say={say} counter />
      <div className="tn-shelf">{items.map((y, i) => <button key={y.i} type="button" className={`tn-it ${y.sold ? 'sold' : ''}`} aria-pressed={i === on} aria-label={`${EQ_BY_ID[y.item.b].name} ${RARITY[y.item.r].name} ${y.sold ? 'ขายแล้ว' : `${y.price} FIAT`}`} style={{ '--c': RARITY[y.item.r].color }} onClick={() => { sfx('tap'); setOn(i); setSay(y.sold ? 'ชิ้นนั้นเป็นของเจ้าแล้ว' : GEAR_SAY[i % GEAR_SAY.length]) }} data-testid="merchant-row">
        <span><EqIcon b={y.item.b} r={y.item.r} size={52} /></span>{y.sold ? <b className="tn-sold">SOLD</b> : <em>{y.price.toLocaleString()}</em>}{fly === i && <span className="tn-fly"><EqIcon b={y.item.b} r={y.item.r} size={52} /></span>}</button>)}</div></Side>
    <Side><Pick k={x.i} c={R.color} art={<EqTurn b={x.item.b} r={x.item.r} size={84} />} name={EQ_BY_ID[x.item.b].name} sub={R.name} subColor={R.color}
      info={<Info label="ของมาจากไหน" testid="eq-merchant-how">มาทุกวันอาทิตย์ 2–5 ชิ้น จากแผนที่ที่ทีมชนะได้ {Math.round(MERCHANT_WIN * 100)}% ขึ้นไป · สูงสุด Epic ({MERCHANT_RARITY.map((p, i) => `${RARITY[i].name} ${p}%`).join(' · ')}) · ราคาสูงกว่าราคาประเมิน 30–80% · ชิ้นนี้ประเมินไว้ {valueOf(x.item).toLocaleString()} FIAT</Info>}
      action={<Go ok={!x.sold && !full && !poor} why={x.sold ? 'ซื้อแล้ว' : full ? 'กระเป๋าอุปกรณ์เต็ม' : <>ราคา <Fiat v={x.price} /> ขาดอีก {(x.price - rpg.fiat).toLocaleString()}</>} onClick={buy} testid="merchant-buy">ซื้อ <Fiat v={x.price} /></Go>}>
      <p data-testid="merchant-compare">พลัง +{powerOf(x.item)} {x.sold ? null : g ? <><span className={g.d > 0 ? 'tn-up' : g.d < 0 ? 'tn-dn' : ''}>{g.d > 0 ? `▲ +${g.d}` : g.d < 0 ? `▼ ${g.d}` : 'เท่าเดิม'}</span> {g.empty ? `ช่องของ${g.name}ยังว่าง` : `เทียบกับที่${g.name}สวม`}</> : 'ยังไม่มีใครในทีมใช้ได้'}</p>
      {(x.item.o || []).map((o, i) => <p key={i}>{optText(o)}</p>)}</Pick>
      <Help label="เรื่องของพ่อค้า" testid="merchant-lore">{MERCHANT_LORE}</Help></Side>
  </>
}

const seenKey = (d) => `lq-turned-${d}`
const readTurned = (d) => { try { return JSON.parse(localStorage.getItem(seenKey(d))) || [] } catch { return [] } }
function Cards({ rpg }) {
  const shop = rpg.cardShopToday, items = shop?.items || [], f = rpg.farm, wide = useWide(), z = wide ? 92 : 62
  const [up, setUp] = useState(() => readTurned(shop?.date)), [on, setOn] = useState(null), [say, setSay] = useSay('แตะเปิดดูทีละใบเลยค่ะ')
  const lvOf = (c) => (c.glow ? (f.glowCards?.[c.id] ? 1 : 0) : f.cards?.[c.id] || 0)
  if (!items.length) return <><Scene bg="pg_market" npc="npc_shopgirl" say="วันนี้ยังไม่มีการ์ดมาขายค่ะ" /></>
  const c = on == null ? null : items[on], m = c && MON_BY_ID[c.id], lv = c ? lvOf(c) : 0, isNew = c && !c.sold && !lv, st = m && abilityOf(m)
  const tap = (i) => {
    const y = items[i]; setOn(i)
    if (up.includes(i) || y.sold) return sfx('tap')
    const next = [...up, i]; setUp(next); try { localStorage.setItem(seenKey(shop.date), JSON.stringify(next)) } catch { /* only remembers which cards were turned */ }
    sfx('page'); if (!lvOf(y)) setTimeout(() => sfx('perfect'), 280)
    setSay(!lvOf(y) ? 'ใบใหม่! ยังไม่มีในสมุดเลยนะคะ' : y.glow ? 'ใบเรืองแสง หายากมากค่ะ' : 'ใบนี้ไว้อัปขั้นได้ค่ะ')
  }
  const buy = () => { const r = rpg.buyCard(c.i); if (!r) return sfx('error'); if (r === 'new') setTimeout(() => sfx('win'), 150); setSay(r === 'new' ? 'ใบใหม่เข้าสมุดแล้วค่ะ!' : r === 'up' ? 'อัปขั้นการ์ดแล้วค่ะ!' : 'การ์ดเต็มขั้นแล้ว เก็บไว้ขายได้ค่ะ') }
  return <>
    <Side><Scene bg="pg_market" npc="npc_shopgirl" say={say} counter>{shop.off > 0 && <span className="tn-badge" data-testid="card-shop-off">เมืองคึกคัก −{shop.off}%</span>}</Scene>
      <div className="tn-felt">{items.map((y, i) => { const open = y.sold || up.includes(i), k = i - (items.length - 1) / 2, fresh = !y.sold && !lvOf(y); return <button key={y.i} type="button" className={`tn-cd ${open ? 'up' : ''} ${open && fresh ? 'neu' : ''} ${y.sold ? 'sold' : ''}`} style={{ '--r': `${k * 4}deg`, '--y': `${Math.abs(k) * 4}px` }} aria-pressed={i === on} aria-label={open ? `การ์ด ${MON_BY_ID[y.id].name}` : `การ์ดใบที่ ${i + 1} คว่ำอยู่ แตะเพื่อเปิด`} onClick={() => tap(i)} data-testid={`card-turn-${i}`}>
        <span><i className="bk"><img src={spr('card/back_b')} alt="" /></i><i className="fr">{open && <MonCard mon={MON_BY_ID[y.id]} glow={y.glow} lv={lvOf(y)} size={z} />}</i></span>{open && fresh && <em data-testid="shop-new">NEW</em>}{y.sold && <b className="tn-sold">SOLD</b>}</button> })}</div></Side>
    <Side>{c ? <Pick k={c.i} c={isNew ? '#ec4899' : '#d6a24a'} art={<MonCard mon={m} glow={c.glow} lv={lv} size={wide ? 120 : 84} />} name={m.name} sub={c.sold ? 'ซื้อแล้ว' : isNew ? 'NEW · ยังไม่มีในสมุด' : c.glow || lv >= CARD_MAX ? 'เต็มขั้นแล้ว ซื้อเก็บไว้ขายได้' : `ขั้น ${lv} → ${lv + 1}`} subColor={isNew ? '#f9a8d4' : '#fcd34d'}
        info={<Info label="ความสามารถของการ์ด">{`${st.name} +${c.glow ? glowCardPct(m) : cardPct(m, Math.min(CARD_MAX, Math.max(1, lv + (c.sold ? 0 : 1))))}% ${c.sold ? '' : 'เมื่อซื้อใบนี้'}`}</Info>}
        action={<Go ok={!c.sold && rpg.fiat >= c.price} why={c.sold ? 'ซื้อแล้ว' : <>ราคา <Fiat v={c.price} /> ขาดอีก {(c.price - rpg.fiat).toLocaleString()}</>} onClick={buy} testid={`card-buy-${c.i}`}>ซื้อ <Fiat v={c.price} />{c.full > c.price && <s>{c.full.toLocaleString()}</s>}</Go>}>
        <p><Emo k={st.icon} size={16} /> {st.name}{c.sold ? '' : ` +${c.glow ? glowCardPct(m) : cardPct(m, Math.min(CARD_MAX, lv + 1))}%`}</p></Pick> : <p className="tn-hint" data-testid="card-hint">แตะการ์ดเพื่อเปิด ใบที่ยังไม่มีจะเรืองแสงสีชมพู</p>}
      <Help label="พ่อค้าการ์ดขายอะไร" testid="cardshop-how">ทุกวันอาทิตย์นำการ์ดมา 5 ใบ เฉพาะมอนในแผนที่ที่คุณไปได้แล้ว · ส่วนใหญ่เป็นใบที่คุณมีแล้ว ไว้อัปขั้น · แต่ละช่องมีโอกาส {+(SHOP_NEW * 100).toFixed(2)}% เป็นใบที่ยังไม่มี · ซื้อได้ใบละครั้ง</Help></Side>
  </>
}

function Closed() {
  const d = (bkNow().getDay() + 6) % 7, left = daysToSunday()
  return <><Scene bg="town_bg_evening" h={210} pos="50% 100%" say={`แผงปิดอยู่ อีก ${left} วันเปิด`} className="tn-closed"><img className="tn-tent" style={{ left: 14 }} src={spr('ps_tent_red')} alt="" /><img className="tn-tent" style={{ right: 14 }} src={spr('ps_tent_blue')} alt="" /></Scene>
    <Side><div className="tn-days" data-testid="market-days" aria-label={`อีก ${left} วันตลาดเปิด`}>{DAYS.map((t, i) => <div key={t} className={i <= d ? 'p' : i === 6 ? 's' : ''}>{i === d ? <Sprite n="npc_merchant_idle" w={36} /> : i === 6 ? <img src={spr('ps_stall')} alt="" width="34" /> : <u />}<small>{t}</small></div>)}</div>
      <p className="tn-hint">พ่อค้าอุปกรณ์และพ่อค้าการ์ดมาทุกวันอาทิตย์</p></Side></>
}

/** first = which stall opens first; from the card album it is the cards */
export default function SundayMarket({ rpg, first = 'gear' }) {
  const [at, setAt] = useState(first), open = !!(rpg.eqShop || rpg.cardShopToday), left = sundayLeft(rpg)
  return <section className="tn-card" data-testid="sunday-market">
    <div className="tn-head"><b><En t="Sunday Market" th="ตลาดนัดวันอาทิตย์" /></b>{open && <Fiat v={rpg.fiat} />}</div>
    <Tn split testid={at === 'cards' ? 'card-shop' : 'eq-merchant'}>
      {!open ? <Closed /> : <><div className="full"><Tabs label="แผงในตลาดนัด" className="row" on={at} onPick={setAt} items={[{ id: 'gear', t: 'Gear', th: 'อุปกรณ์', art: <img src={spr('ps_tent_red')} alt="" width="40" />, testid: 'sunday-gear', n: left.gear }, { id: 'cards', t: 'Cards', th: 'การ์ด', art: <img src={spr('ps_tent_blue')} alt="" width="40" />, testid: 'sunday-cards', n: left.cards }]} /></div>
        {at === 'cards' ? <Cards key="c" rpg={rpg} /> : <Gear key="g" rpg={rpg} />}</>}
    </Tn>
  </section>
}
