/** The pages one opens on the land: seeds, building, kitchen, orders, selling, compost, the house with its shed, a piece of land, the basket. Who lives there is in Herd.jsx, the book in Collection.jsx. LandPlay.jsx shows them; every deed goes through `act`. */
import { useState } from 'react'
import * as LD from '../../lib/land/land'
import { CROPS, VEG, cropOf, span } from '../../lib/land/crops'
import { GOODS } from '../../lib/land/herd'
import { THINGS, THING, HOUSE, LOTS } from '../../lib/land/things'
import { DISHES, canCook, haveFor } from '../../lib/land/kitchen'
import { activeOf, canHand, needHave, orderOf, waitOf } from '../../lib/land/orders'
import { COMPOST_OF, scraps, standing } from '../../lib/land/deeds'
import { HERB, HERB_SELL_WEEK, FISH_SELL_WEEK, quotaLeft } from '../../lib/herbFish'
import { PROP } from '../../lib/walk/lands'
import { QUEST_GIVERS } from '../../lib/npcQuest'
import { itemName, MON_BY_ID } from '../../lib/farm'
import { weekKey } from '../../lib/town'
import { heartPts, heartsAt } from '../../lib/hearts'
import { UpgradeTree } from '../activity/MasteryKit'
import { progOf } from '../../lib/activities/progress'
import ItemIcon from '../ItemIcon'
import { Emo } from '../px'
import { benchOf } from '../../lib/bench'
import { sfx } from '../../lib/sfx'
import { Cost, Good, nameOf, payable } from './bits'

const min = (ms) => { const m = Math.max(1, Math.ceil(ms / 6e4)); return m < 60 ? `${m} นาที` : `${Math.floor(m / 60)} ชม. ${m % 60} นาที` }
/** which seed: one list for vegetables and herbs, opened by what he has picked. The shortest and the newest stand first, the next three to come as shadows */
export function Seeds({ L, farm, purse, onPick, sel, rare, onRare }) {
  const magic = benchOf(farm).it.seed || 0, [tab, setTab] = useState('all'), n = LD.picked(L), found = farm.herb?.found, open = CROPS.filter((c) => LD.seedOpen(L, c.id, found)), shut = CROPS.filter((c) => !LD.seedOpen(L, c.id, found)), next = shut[0], own = (c) => L.g[`s:${c.id}`] || 0
  const is = { all: () => true, veg: (c) => !c.herb, herb: (c) => c.herb, own: (c) => own(c) > 0 }[tab], list = open.filter(is).sort((a, b) => !!own(b) - !!own(a) || b.at - a.at)
  return <div data-testid="land-seeds"><nav className="ld-tabs">{[['all', 'ทั้งหมด'], ['veg', 'ผัก'], ['herb', 'สมุนไพร'], ['own', 'มีเมล็ด']].map(([k, t]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => { sfx('tap'); setTab(k) }} data-testid={`seeds-${k}`}>{t}</button>)}</nav>
    {next && <div className="ld-next" data-testid="seed-next"><span className="dim"><Good k={next.id} size={34} /></span><div><b>เมล็ดต่อไป เก็บรวมอีก {next.at - n} ชิ้น</b><span><i style={{ width: `${Math.max(4, Math.min(100, ((n - (open.at(-1)?.at || 0)) / Math.max(1, next.at - (open.at(-1)?.at || 0))) * 100))}%` }} /></span><small>เปิดแล้ว {open.length}/{CROPS.length} ชนิด</small></div></div>}
    {magic > 0 && (tab === 'herb' || rare) && <button type="button" className="ld-magic" aria-pressed={!!rare} onClick={() => { sfx('tap'); onRare(!rare) }} data-testid="seed-rare"><Emo e="pl_seed" size={24} /><span className="tx"><b>ใช้เมล็ดหายาก</b><small>มี {magic} เมล็ด ปลูกสมุนไพรชนิดใดก็ได้โดยไม่เสีย FIAT</small></span><i>{rare ? 'เปิด' : 'ปิด'}</i></button>}
    <div className="ld-tiles">{list.map((c) => <button key={c.id} type="button" data-on={sel === c.id ? 1 : undefined} onClick={() => { sfx('tap'); onPick(c.id) }} data-testid={`seed-${c.id}`}><Good k={c.id} size={42} /><b>{c.th}</b><small>{span(c.ms)}{c.again ? ` ×${c.again + 1}` : ''}</small><small className="pal"><Good k={c.friend} size={16} />{cropOf(c.friend)?.th.replace(/ ?\(.*/, '')}</small><strong data-poor={!own(c) && purse < c.seed ? 1 : undefined}>{own(c) ? `มี ${own(c)}` : `${c.seed} FIAT`}</strong></button>)}
      {tab !== 'own' && shut.filter(is).slice(0, 3).map((c) => <button key={c.id} type="button" className="dark" disabled><span className="dim"><Good k={c.id} size={42} /></span><b>???</b><small>เก็บรวม {c.at} ชิ้น</small></button>)}{!list.length && <p className="wk-note">{tab === 'own' ? 'ไม่มีเมล็ดเหลือ ตอนหว่านซื้อเพิ่มได้ทันที' : 'เก็บผักเพิ่มแล้วสมุนไพรจะเปิดทีละชนิด'}</p>}</div>
    <p className="wk-note">ชื่อเล็กใต้เวลาคือเพื่อนของมัน ปลูกติดกันได้คุณภาพเพิ่มทั้งคู่ ดินแห้งโตช้าลงครึ่งหนึ่ง แต่ไม่มีอะไรตาย</p></div>
}
/** what can be built; choosing hands it to him, he sets it down himself */
export function Build({ L, bag, purse, onTake, onMany }) {
  const [tab, setTab] = useState('use'), n = LD.picked(L), idle = LD.shed(L), group = { use: (t) => !t.deco && !t.many && !t.given, way: (t) => t.many, deco: (t) => t.deco && !t.prize }
  return <div data-testid="land-build"><nav className="ld-tabs">{[['use', 'ใช้งาน'], ['way', 'ทางและรั้ว'], ['deco', 'ตกแต่ง'], ['shed', `โรงเก็บ ${idle.length || ''}`]].map(([k, t]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)} data-testid={`build-${k}`}>{t}</button>)}</nav>
    {tab === 'shed' ? <div className="ld-list">{idle.length ? idle.map(([id, b]) => <button key={id} type="button" className="ld-seed" onClick={() => onTake({ id, k: b.k })} data-testid={`shed-${id}`}><Pic k={b.k} L={L} /><span><b>{THING[b.k].th}</b><small>วางได้เลย ไม่เสียอะไร</small></span></button>) : <p className="wk-note">ยังไม่มีของในโรงเก็บ แตะของบนที่ดินตอนอยู่ในโหมดสร้างเพื่อย้ายหรือเก็บ</p>}</div>
      : <div className="ld-list">{THINGS.filter(group[tab]).map((t) => { const have = t.one && LD.countOf(L, t.id), lock = n < t.at ? `เปิดเมื่อเก็บรวม ${t.at} ชิ้น ตอนนี้ ${n}` : have ? 'มีแล้ว แตะที่ตัวมันเพื่อย้าย' : null, ok = payable(t.need, bag, t.fiat, purse); return <button key={t.id} type="button" className="ld-seed b" disabled={!!lock || !ok} onClick={() => (t.many ? onMany(t.id) : onTake({ k: t.id }))} data-testid={`make-${t.id}`}><Pic k={t.id} L={L} /><span><b>{t.th}</b>{t.fx && <small>{t.fx}</small>}{lock ? <small className="lock">{lock}</small> : <Cost need={t.need} bag={bag} fiat={t.fiat} purse={purse} />}</span></button> })}</div>}
    {tab === 'deco' && <p className="wk-note">ของตกแต่งแต่ละแบบที่ตั้งอยู่ ทำให้ของขอบคุณจากคำสั่งซื้อเพิ่ม 4% ตอนนี้ {LD.grace(L)} แบบ รูปปั้นห้าแบบได้จากสมุดสะสม</p>}</div>
}
export function Pic({ k, L, size = 52 }) { const p = LD.propOf(L, k), P = PROP[p], s = P ? Math.min(size / P.w, size / P.h, 1.4) : 1.2; return <span className="ld-pic" style={{ width: size, height: size }}><img src={`./sprites/${p}.png`} alt="" width={Math.round((P?.w || 32) * s)} height={Math.round((P?.h || 32) * s)} /></span> }
export function Kitchen({ L, farm, act }) {
  const per = LD.lvOf(L) >= 2 ? 2 : 1, kit = farm.walk?.kit || {}, found = farm.herb?.found, far = (d) => Object.keys(d.need).filter((k) => cropOf(k) && !haveFor(farm, L, k) && !LD.seedOpen(L, k, found)), rows = DISHES.map((d) => ({ d, ok: canCook(farm, L, d.id), far: far(d) }))
  const row = ({ d, ok, far: f }) => { const can = Math.min(9, ...Object.entries(d.need).map(([k, v]) => Math.floor(haveFor(farm, L, k) / v))); return <div key={d.id} className="ld-dish" data-off={ok ? undefined : 1}><Good k={d.id} size={46} /><span><b>{d.th}{kit[d.id] > 0 && <em>มี {kit[d.id]}</em>}{!L.n[`d:${d.id}`] && <em className="new">ยังไม่เคยทำ</em>}</b><small>{d.fx}</small><span className="wk-needs">{Object.entries(d.need).map(([k, v]) => <span key={k} data-ok={haveFor(farm, L, k) >= v ? 1 : undefined}><Good k={k} size={18} />{nameOf(k)} <b>{Math.min(999, haveFor(farm, L, k))}/{v}</b></span>)}</span>{f.length > 0 && <small className="lock">เมล็ด{nameOf(f[0])}เปิดเมื่อเก็บรวม {cropOf(f[0]).at} ชิ้น</small>}</span><div className="ld-go"><button type="button" className="wk-go" disabled={!ok} onClick={() => act([{ k: 'cook', s: d.id, n: 1 }], 'cook')} data-testid={`cook-${d.id}`}>ทำ{per > 1 ? ` ได้ ${per}` : ''}</button>{can > 1 && <button type="button" className="wk-go alt" onClick={() => act([{ k: 'cook', s: d.id, n: can }], 'cook')}>×{can}</button>}</div></div> }
  const part = (en, th, l) => l.length > 0 && <><h3 className="ld-h">{en}<small>{th} {l.length}</small></h3><div className="ld-list">{l.map(row)}</div></>
  return <div data-testid="land-kitchen">{part('Ready', 'ทำได้เลย', rows.filter((r) => r.ok))}{part('Missing', 'ขาดวัตถุดิบ', rows.filter((r) => !r.ok && !r.far.length))}{part('Later', 'รอเมล็ดเปิด', rows.filter((r) => !r.ok && r.far.length))}<p className="wk-note">อาหารอยู่ในกระเป๋าออกล่า ใช้ได้ตอนเดินล่าเอง รักษาแผลที่สกิลรักษาไม่ได้</p></div>
}
export function Orders({ rpg, L, farm, act, now }) {
  return <div className="ld-list" data-testid="land-orders">{activeOf(L).map((npc) => { const w = waitOf(L, npc, now), o = orderOf(L, npc), ok = !w && canHand(farm, L, o), at = L.o[npc] || {}, hearts = heartsAt(heartPts(rpg, npc)); return <div key={npc} className="ld-order" data-ready={ok ? 1 : undefined} data-testid={`order-${npc}`}><img src={`./sprites/${npc}.png`} alt="" width="44" height="44" /><div>
      <b>{QUEST_GIVERS[npc]} <small>{'♥'.repeat(hearts)}{'♡'.repeat(Math.max(0, 5 - hearts))}</small></b>{w ? <p>ขอบใจมาก เดี๋ยวจะแวะมาสั่งใหม่ในอีก {min(w)}</p> : <><div className="ld-ask">{Object.entries(o.need).map(([k, v]) => <span key={k} data-ok={needHave(farm, L, k) >= v ? 1 : undefined}><Good k={k} size={30} />{nameOf(k)}<b>{Math.min(999, needHave(farm, L, k))}/{v}</b></span>)}</div>
        <p className="ld-give">ได้ {Object.entries(o.give).map(([k, v]) => <span key={k}><ItemIcon k={k} size={20} />{itemName(k)} {v}</span>)}<span><Good k={o.seeds[0]} size={20} />เมล็ด{nameOf(o.seeds[0])} {o.seeds[1]}</span><span><Good k="compost" size={20} />ปุ๋ย {o.compost}</span>{o.heart && <span className="h">♥ หัวใจ</span>}</p>
        <nav><button type="button" className="wk-go" disabled={!ok} onClick={() => act([{ k: 'hand', npc, n: o.n }], 'hand')} data-testid={`hand-${npc}`}>ส่งของ</button><button type="button" className="wk-go alt" disabled={(at.sw || 0) > now} onClick={() => act([{ k: 'swap', npc, n: o.n }], 'tap')} data-testid={`swap-${npc}`}>{(at.sw || 0) > now ? `เปลี่ยนได้อีก ${min(at.sw - now)}` : 'ขออย่างอื่น'}</button></nav></>}</div></div> })}<p className="wk-note">ส่งครบทุก 3 ครั้งได้หัวใจของคนนั้น 1 ครั้ง ต่อเติมบ้านแล้วจะมีคนมาสั่งพร้อมกันมากขึ้น</p></div>
}
export function Sell({ L, farm, act }) {
  const wk = weekKey(), v = quotaLeft(farm.herb?.sold, wk, HERB_SELL_WEEK), f = quotaLeft(farm.pond?.sold, wk, FISH_SELL_WEEK), have = (k) => (HERB[k] ? farm.herb?.inv?.[k] : L.g[k]) || 0, goods = [...CROPS.filter((c) => have(c.id) > 0).map((c) => [c.id, c.sell, v]), ...(L.g.fish > 0 ? [['fish', 4, f]] : [])]
  return <div className="ld-list" data-testid="land-sell"><p className="ld-quota"><span>ผักและสมุนไพร สัปดาห์นี้รับซื้ออีก <b>{v}</b>/{HERB_SELL_WEEK} FIAT</span><span>ปลา อีก <b>{f}</b>/{FISH_SELL_WEEK} FIAT</span></p>{goods.length ? goods.map(([k, p, q]) => { const n = Math.min(have(k), Math.floor(q / p)); return <div key={k} className="ld-dish"><Good k={k} size={38} /><span><b>{nameOf(k)}<em>มี {have(k)}</em></b><small>ชิ้นละ {p} FIAT</small></span><div className="ld-go"><button type="button" className="wk-go" disabled={n < 1} onClick={() => act([{ k: 'sell', s: k, n: 1 }], 'coin')} data-testid={`sell-${k}`}>ขาย 1</button>{n > 1 && <button type="button" className="wk-go alt" onClick={() => act([{ k: 'sell', s: k, n }], 'coin')} data-testid={`sellall-${k}`}>ขาย {n}</button>}</div></div> }) : <p className="wk-note">ยังไม่มีผลผลิตในตะกร้า</p>}<p className="wk-note">ปลาที่อยู่ในกล่องขายที่บ้านตู้ปลา ใช้เพดานเดียวกัน ของที่เหลือทำอาหาร ส่งชาวเมือง ทำอาหารสัตว์ หรือหมักปุ๋ยได้ไม่จำกัด ไข่ นม และขนแกะไม่รับซื้อเป็นเงิน</p></div>
}
export function Compost({ L, farm, act }) {
  const sc = scraps(farm, (id) => MON_BY_ID[id]?.kind === 'normal').reduce((a, [, n]) => a + n, 0), rows = [['scrap', 'ซากมอนธรรมดา', sc], ...CROPS.map((c) => [c.id, c.th, (c.herb ? farm.herb?.inv?.[c.id] : L.g[c.id]) || 0]).filter(([, , q]) => q >= COMPOST_OF), ...((L.g.fish || 0) >= COMPOST_OF ? [['fish', nameOf('fish'), L.g.fish]] : [])]
  return <div className="ld-list" data-testid="land-compost"><p className="ld-quota"><span>ปุ๋ยที่มี <b>{L.g.compost || 0}</b> ถุง</span><span>ของ {COMPOST_OF} ชิ้น ได้ปุ๋ย 2 ถุง</span></p>{rows.map(([k, th, n]) => { const m = Math.floor(n / COMPOST_OF); return <div key={k} className="ld-dish" data-off={m ? undefined : 1}>{k === 'scrap' ? <ItemIcon k="t:wolf" size={38} /> : <Good k={k} size={38} />}<span><b>{th}<em>มี {n}</em></b>{k === 'scrap' && <small>ซากที่มีมากที่สุดก่อน หัวหน้าและบอสไม่ถูกใช้</small>}</span><div className="ld-go"><button type="button" className="wk-go" disabled={!m} onClick={() => act([{ k: 'rot', s: k, n: 1 }], 'rustle')} data-testid={`rot-${k}`}>หมัก</button>{m > 1 && <button type="button" className="wk-go alt" onClick={() => act([{ k: 'rot', s: k, n: Math.min(10, m) }], 'rustle')}>×{Math.min(10, m)}</button>}</div></div> })}<p className="wk-note">ใส่ปุ๋ยในแปลงแล้วคุณภาพสูงขึ้น 1 ขั้น</p></div>
}
export function House({ rpg, L, farm, bag, purse, act, onBook }) {
  const lv = LD.lvOf(L), H = HOUSE[lv + 1], act0 = farm.act || {}, prog = progOf(act0, 'garden'), wk = act0.week?.garden?.wk === weekKey() ? act0.week.garden : { xp: 0, tk: 0 }
  return <div data-testid="land-house"><div className="ld-house"><Pic k="house" L={L} size={96} /><div><b>{HOUSE[lv].th}</b><small>{HOUSE[lv].fx}</small>{H ? <><b className="nx">ขั้นต่อไป {H.th}</b><small>{H.fx}</small><Cost need={H.need} bag={bag} fiat={H.fiat} purse={purse} /><button type="button" className="wk-go" disabled={!payable(H.need, bag, H.fiat, purse)} onClick={() => act([{ k: 'house' }], 'build')} data-testid="house-up">ต่อเติมบ้าน</button></> : <small>บ้านใหญ่สุดแล้ว</small>}</div></div>
    <nav className="ld-doors"><button type="button" className="wk-go alt" onClick={() => onBook()} data-testid="house-book"><img src="./sprites/ld_book.png" alt="" width="24" height="26" />สมุดสะสม</button></nav>
    <h3 className="ld-h">Garden Skill<small>อัปเกรดงานสวน</small></h3><div className="ld-tree"><UpgradeTree game="garden" prog={prog} week={wk} onUpgrade={(t) => rpg.actUpgradeTrack('garden', t)} /></div>
    <h3 className="ld-h">Fishing Skill<small>อัปเกรดคันเบ็ด</small></h3><div className="ld-tree"><UpgradeTree game="fish" prog={progOf(act0, 'fish')} week={act0.week?.fish?.wk === weekKey() ? act0.week.fish : { xp: 0, tk: 0 }} onUpgrade={(t) => rpg.actUpgradeTrack('fish', t)} /></div></div>
}
export function Lot({ id, L, purse, act }) {
  const q = LOTS[id]; return <div data-testid={`land-lot-${id}`}><p className="wk-say">{q.th} กว้าง {q.r[2]} × {q.r[3]} ช่อง ยังรกอยู่ ถางแล้วได้ไม้ หิน และใยพืช จากนั้นวางอะไรก็ได้{id === 'e' ? ' มีบึงตกปลาอยู่ข้างใน' : ''}</p><button type="button" className="wk-go wide" disabled={purse < q.fiat || !!L.lots[id]} onClick={() => act([{ k: 'lot', id }], 'build')} data-testid="lot-buy">ซื้อผืนนี้ {q.fiat} FIAT</button>{purse < q.fiat && <p className="wk-note">ยังขาดอีก {q.fiat - purse} FIAT</p>}</div>
}
/** the basket: what he has, and where it goes */
export function Basket({ L, farm }) {
  const own = VEG.filter((c) => L.g[c.id] > 0), beasts = Object.keys(GOODS).filter((k) => L.g[k] > 0), seeds = Object.keys(L.g).filter((k) => k.startsWith('s:')), herbs = Object.entries(farm.herb?.inv || {}).filter(([, n]) => n > 0), cell = (k, n, key = k) => <span key={key}><Good k={k} size={40} /><b>{n}</b><small>{nameOf(k)}</small></span>
  return <div data-testid="land-basket"><h3 className="ld-h">Harvest<small>ผลผลิต</small></h3><div className="ld-grid">{own.map((c) => cell(c.id, L.g[c.id]))}{L.g.fish > 0 && cell('fish', L.g.fish)}{L.g.compost > 0 && cell('compost', L.g.compost)}{beasts.map((k) => cell(k, L.g[k]))}{!own.length && !L.g.fish && !beasts.length && <p className="wk-note">ยังว่าง เก็บผักหรือตกปลาก่อน</p>}</div>
    <h3 className="ld-h">Seeds<small>เมล็ดที่มี</small></h3><div className="ld-grid">{seeds.length ? seeds.map((k) => cell(k.slice(2), L.g[k], k)) : <p className="wk-note">ไม่มีเมล็ดเหลือ ตอนหว่านซื้อเพิ่มได้ทันที</p>}</div>
    {herbs.length > 0 && <><h3 className="ld-h">Herbs<small>สมุนไพร ใช้ปรุงชา ผสมดอกไม้ และพกไปล่า</small></h3><div className="ld-grid">{herbs.map(([k, n]) => cell(k, n))}</div></>}
    <p className="wk-note">{standing(L, 'kitchen') ? 'ผลผลิตเอาไปทำอาหารที่ครัว ส่งชาวเมืองที่กระดาน ขายที่รถเข็น หรือหมักปุ๋ย' : 'สร้างครัวกลางแจ้งก่อน แล้วผลผลิตจะกลายเป็นอาหารรักษาแผลตอนล่า'}</p></div>
}
