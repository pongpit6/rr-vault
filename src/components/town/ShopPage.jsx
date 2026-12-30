/** Shop: try a pet or an outfit on the hero first, then buy or wear it. Prices come from rpg.shopPrice. */
import { useState } from 'react'
import { Tn, Side, Scene, Sprite, Tabs, Rail, Pick, Go, Cost, Fiat, heroName, lack, lines, useSay } from './Stage'
import { Portrait } from '../RpgBits'
import { LoreButton } from '../Lore'
import { En } from '../EnTitle'
import { Help } from '../IconChips'
import { SHOP, PET_DEFAULT } from '../../lib/party'
import { freeSkin } from '../../lib/hero'
import { SHEETS } from '../../lib/spriteSheets'
import { sfx } from '../../lib/sfx'
import { hearts, sparkle, strip } from '../../lib/fx'
import { goGame } from '../TownTab'

const PERK = { townPct: 'รายได้เมือง', habitPct: 'FIAT นิสัย', chestPct: 'หีบรายวัน', nospendPct: 'วันไม่ใช้เงิน', questPct: 'เควสต์', xpPct: 'EXP', shopPct: 'ส่วนลดร้าน' }
export default function ShopPage({ rpg }) {
  const [type, setType] = useState('pet'), rank = { id: 'rank', type: 'skin', name: `ชุดตามยศ: ${rpg.outfit.name}`, desc: 'เปลี่ยนเองเมื่อเลื่อนยศ', free: true }
  const pets = [{ ...PET_DEFAULT, type: 'pet', desc: 'สัตว์เลี้ยงตัวแรก', free: true }, ...SHOP.filter((i) => i.type === 'pet')]
  const skins = [rank, ...Object.keys(rpg.owned).map(freeSkin).filter(Boolean).map((i) => ({ ...i, free: true })), ...SHOP.filter((i) => i.type === 'skin')]
  const [pet, setPet] = useState(rpg.pet.id || PET_DEFAULT.id), [skin, setSkin] = useState(rpg.skin?.id || 'rank'), [say, setSay] = useSay('ลองดูก่อนได้ ไม่คิดเงิน')
  const L = type === 'pet' ? pets : skins, P = pets.find((x) => x.id === pet) || pets[0], K = skins.find((x) => x.id === skin) || rank, x = type === 'pet' ? P : K
  const own = (i) => !!i.free || !!rpg.owned[i.id], using = (i) => (i.type === 'pet' ? rpg.pet.id === i.id : i.id === 'rank' ? !rpg.skin : rpg.skin?.id === i.id)
  const price = own(x) ? null : rpg.shopPrice(x), ok = !price || rpg.afford(price), hero = heroName(rpg, K.id === 'rank' ? null : K), run = `${P.sprite}_run`
  const perks = Object.entries(rpg.town.skinPerk || {})
  const pick = (id) => { const i = L.find((y) => y.id === id); (type === 'pet' ? setPet : setSkin)(id); setSay(using(i) ? 'ใช้อยู่ตอนนี้พอดี' : own(i) ? 'ชิ้นนี้ของเจ้าแล้ว' : i.type === 'pet' ? 'ดูสิ เข้ากับเจ้าดีนะ' : 'ใส่แล้วดูดีเลย') }
  const act = () => {
    if (price) { if (!rpg.buy(x)) return sfx('error'); sfx('win'); { const o = document.querySelector(type === 'pet' ? '.tn-petspot' : '.tn-model'); if (o) (type === 'pet' ? hearts(o) : sparkle(o, { n: 16, spread: 60 })) } return setSay(`ขอบใจที่อุดหนุน ${x.name}เป็นของเจ้าแล้ว`) }
    const free = x.id === 'rank' || x.id === PET_DEFAULT.id; if (using(x) && free) return
    rpg.setEquip({ [type]: free || using(x) ? null : x.id }); sfx('place'); strip(type === 'pet' ? '.tn-petspot' : '.tn-model', 'vanishpoof', { size: type === 'pet' ? 90 : 150, life: 420 }); setSay(using(x) ? 'ถอดแล้ว' : 'เหมาะมาก!')
  }
  const done = !price && using(x) && (x.id === 'rank' || x.id === PET_DEFAULT.id)
  return <section className="tn-card" data-testid="shop-page">
    <div className="tn-head"><b><En t="Shop" th="ร้านประจำหมู่บ้าน" /></b><Fiat v={rpg.fiat} /></div>
    <Tn split="tri">
      <Side><Scene bg="st_shop" h={200} say={say}><i className="tn-podium" /><Sprite n={`${hero}_idle`} w={112} ms={900} className="tn-model" key={hero} />{SHEETS[run] ? <Sprite n={run} w={54} ms={700} className="tn-petspot" key={run} /> : <span className="tn-petspot"><Portrait sprite={P.sprite} size={50} /></span>}</Scene></Side>
      <Side><Tabs label="ประเภทสินค้า" className="row" on={type} onPick={setType} items={[{ id: 'pet', t: 'Pets', th: 'สัตว์เลี้ยง', testid: 'shop-tab-pet' }, { id: 'skin', t: 'Hero Skins', th: 'ชุดฮีโร่', testid: 'shop-tab-skin' }]} />
        <Rail key={type} label={type === 'pet' ? 'สัตว์เลี้ยง' : 'ชุดฮีโร่'} testid={`shop-${type}`} on={x.id} onPick={pick} items={L.map((i) => { const o = own(i), p = o ? null : rpg.shopPrice(i); return { id: i.id, label: i.name, art: i.type === 'pet' ? <Portrait sprite={i.sprite} size={52} /> : <Portrait sprite={heroName(rpg, i.id === 'rank' ? null : i)} size={60} />, tag: o ? (using(i) ? 'ใช้อยู่' : '✓') : (p.fiat || p.gold).toLocaleString(), done: o, state: p && rpg.afford(p) ? 'ready' : p ? 'missing' : undefined, testid: `shop-item-${i.id}` } })} />
        {type === 'skin' && perks.length > 0 && <Help label="โบนัสจากชุดที่มี" testid="skin-perks">{`ซื้อแล้วได้โบนัสถาวร จะใส่ชุดไหนอยู่ก็ได้ · ${perks.map(([k, v]) => `${PERK[k]} +${v}%`).join(' · ')}`}</Help>}
        {rpg.town.shopDiscount > 0 && <p className="tn-hint">ตลาดนัดลดให้ {rpg.town.shopDiscount}%</p>}
      </Side>
      <Side>
        <Pick k={x.id} art={x.type === 'pet' ? <Portrait sprite={x.sprite} size={76} /> : <Portrait sprite={hero} size={84} />} name={x.name} sub={own(x) ? (using(x) ? 'ใช้อยู่' : 'มีแล้ว') : null} subColor="#6ee7b7"
          info={<LoreButton category={x.type === 'pet' ? 'pets' : x.id === 'rank' ? 'outfits' : 'skins'} id={x.id === 'rank' ? rpg.outfit.lv : x.id} title={x.name} icon />}
          action={<Go ok={!done && ok} why={done ? 'ใช้อยู่ตอนนี้' : <><Cost p={price || {}} /> ขาด {lack(rpg, price || {})}</>} onClick={act} testid="shop-go" className={price ? '' : 'alt'}>{price ? <>ซื้อ <Cost p={price} /></> : using(x) ? 'ถอด' : 'ใช้'}</Go>}>{lines(x.desc).map((t) => <p key={t}>{t}</p>)}</Pick>
        {type === 'skin' && <button type="button" className="tn-go alt" onClick={() => goGame('market', 'costumes')} data-testid="shop-costumes">ชุดทั้งทีม 24 เซ็ต ›</button>}<button type="button" className="tn-go alt" onClick={() => goGame('party', 'shadows')} data-testid="shop-shadow-link">ทหารเงาอยู่ที่ Party › Shadows ›</button></Side>
    </Tn>
  </section>
}
