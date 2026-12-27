/** Decor: see the piece standing in the street first, then buy it. Boss trophies stand in the same street. */
import { useState } from 'react'
import { Tn, Side, Scene, Tabs, Rail, Pick, Go, Cost, lack, useSay } from './Stage'
import { Art, DECOR_ART, DECOR_GROUPS, goGame } from '../TownTab'
import { Portrait } from '../RpgBits'
import { LoreButton } from '../Lore'
import { Emo } from '../px'
import { En } from '../EnTitle'
import { Info } from '../IconChips'
import { DECOR, priceOf } from '../../lib/town'
import { EVENTS } from '../../lib/world'
import { decorOnSale } from '../../lib/festivals'
import { SOUVENIRS, SOUV_MAX, souvOn, souvOwned, souvGold, souvToggle } from '../../lib/souvenir'
import { KEEP_BY_ID, WAYS, keepsOn } from '../../lib/expedition'
import { QUEST_GIVERS } from '../../lib/npcQuest'
import { MAP_BY_ID } from '../../lib/farmData'
import { todOf } from '../../lib/timeOfDay'
import { sfx } from '../../lib/sfx'
import { strip } from '../../lib/fx'

export const landArt = (lv) => `land${lv}_${todOf().id}`
const artOf = (d) => DECOR_ART[d.id] || d.id
const statue = (gold) => ({ filter: gold ? 'grayscale(1) contrast(.8) brightness(1.3) sepia(1) saturate(4)' : 'grayscale(1) contrast(.72) brightness(1.55)' })
const RANK = { ready: 0, missing: 1, done: 2 }
export default function DecorPage({ rpg }) {
  const T = rpg.town, priceFor = (d) => (rpg.decorPrice ? rpg.decorPrice(d) : priceOf(d.cost, rpg.econData)), has = (d) => T.decor.includes(d.id), sale = (d) => !d.event || decorOnSale(d, rpg.world)
  const stateOf = (d) => (has(d) ? 'done' : !d.craft && !d.keep && sale(d) && rpg.afford(priceFor(d)) ? 'ready' : 'missing')
  const orderOf = (k) => DECOR_GROUPS.find((g) => g.key === k).list.slice().sort((a, c) => RANK[stateOf(a)] - RANK[stateOf(c)]).map((d) => d.id)
  const [grp, setGrp] = useState('basic'), [ids, setIds] = useState(() => orderOf('basic')), [on, setOn] = useState(ids[0]), [pop, setPop] = useState(0), [say, setSay] = useSay(null)
  const L = ids.map((i) => DECOR.find((d) => d.id === i)), d = L.find((x) => x.id === on) || L[0], p = priceFor(d), own = has(d), can = stateOf(d) === 'ready'
  const placed = DECOR.filter((x) => has(x) && x.id !== d.id).slice(-6), souv = souvOn(rpg.farm)
  const street = keepsOn(rpg.town.town), kp = KEEP_BY_ID[d.id], up = kp && own && !street.includes(d.id)
  const why = own ? (kp ? 'ยืนอยู่บนถนนแล้ว ✓' : 'ตั้งอยู่ในเมืองแล้ว ✓') : kp ? 'ได้จากคณะสำรวจ' : d.craft ? null : !sale(d) ? 'รอเทศกาลรอบหน้า' : <><Cost p={p} /> ขาด {lack(rpg, p)}</>
  const buy = () => { if (!rpg.buyDecor(d.id)) return sfx('error'); sfx('build'); setPop(Date.now()); strip('.tn-put', 'vanishpoof', { size: 120, life: 480, delay: 260 }); setSay('สวยขึ้นเยอะเลย!') }
  return <section className="tn-card" data-testid="decor-page">
    <div className="tn-head"><b><En t="Decor" th="ตกแต่งเมือง" /></b><small><Emo e="😊" size={16} /> {T.happiness}%</small></div>
    <Tn split="tri">
      <Side><Scene bg={landArt(T.landLv)} h={200} pos="50% 100%" say={say || (own ? 'ชิ้นนี้อยู่ในเมืองแล้ว' : 'ลองวางดูก่อนได้')}><div className="tn-lawn">{placed.map((x, i) => <span key={x.id} className="tn-prop" style={{ left: `${[2, 80, 16, 66, 29, 91][i]}%`, bottom: i % 2 ? 6 : 20 }}><Art name={artOf(x)} size={50} fallback={x.emoji} /></span>)}<span key={`${d.id}${pop}`} className={own ? 'tn-put' : 'tn-ghost'} data-testid="decor-ghost"><Art name={artOf(d)} size={84} fallback={d.emoji} /></span></div></Scene></Side>
      <Side><Tabs label="หมวดของตกแต่ง" on={grp} onPick={(k) => { const o = orderOf(k); setGrp(k); setIds(o); setOn(o[0]); setSay(null) }} items={DECOR_GROUPS.map((g) => ({ id: g.key, t: g.tab, th: `${g.list.filter(has).length}/${g.list.length}`, testid: `decor-tab-${g.key}` }))} testid="decor-tabs" />
        <Rail key={grp} label="ของตกแต่ง" testid={`decor-grid-${grp}`} on={d.id} onPick={(i) => { setOn(i); setSay(null) }} items={L.map((x) => { const st = stateOf(x), q = priceFor(x); return { id: x.id, label: x.name, state: st, done: st === 'done', dim: st === 'missing' && (x.craft || x.keep || !sale(x)), art: <Art name={artOf(x)} size={50} fallback={x.emoji} />, tag: st === 'done' ? '✓' : x.craft ? 'สร้าง' : x.keep ? (KEEP_BY_ID[x.id].giver ? 'หัวใจ' : WAYS[KEEP_BY_ID[x.id].way].th) : !sale(x) ? 'รอ' : q.gold && !q.fiat ? <>{q.gold} <Emo k="em_gold" size={14} /></> : q.fiat.toLocaleString(), testid: `decor-item-${x.id}` } })} /></Side>
      <Side>
        <Pick k={d.id} c="#34d399" art={<Art name={artOf(d)} size={76} fallback={d.emoji} />} name={d.name} sub={kp?.giver ? `ของขวัญจาก${QUEST_GIVERS[kp.giver]}` : kp ? `ของฝากจาก${MAP_BY_ID[kp.map].name} · ตอบแบบ${WAYS[kp.way].th}` : d.looks ? 'เพื่อความสวยงาม ไม่มีโบนัส' : `ความสุขเมือง +${d.happy}`} subColor="#6ee7b7" info={kp ? null : <LoreButton category="decor" id={d.id} title={d.name} icon />}
          action={!own && d.craft ? <Go className="alt" onClick={() => goGame('market', 'craft')} testid="decor-craft">สร้างที่ Crafting ›</Go> : up ? <Go onClick={() => { rpg.keepShow(d.id); strip('.tn-put', 'vanishpoof', { size: 120, life: 480 }); setSay('ย้ายมาตั้งบนถนนแล้ว') }} testid="keep-show">ตั้งบนถนนหน้าเมือง</Go> : <Go ok={can} why={why} onClick={buy} testid="decor-buy">ซื้อและวาง <Cost p={p} /></Go>}>{kp && own && <p>{kp.d}</p>}{kp?.giver && !own && <p>ช่วยงาน{QUEST_GIVERS[kp.giver]}จนหัวใจเต็ม 5 ดวง ดูหัวใจได้ที่ Quests › Weekly</p>}{kp && !kp.giver && !own && <p>ส่งคณะสำรวจไป{MAP_BY_ID[kp.map].name} แล้วตอบจดหมายแบบ{WAYS[kp.way].th}ให้มากที่สุด</p>}{d.scene && <p>{d.scene}</p>}{d.event && <p>ขายเฉพาะช่วงเทศกาล{d.event === 'sale' ? 'วันเลขเบิ้ล' : EVENTS[d.event]?.name || ''}</p>}</Pick></Side>
    </Tn>
    <div className="tn-head" style={{ marginTop: 14 }}><b><En t="Boss Trophies" th="รูปปั้นบอส" /></b><small>{souv.length}/{SOUV_MAX}</small><Info label="รูปปั้นบอส" testid="souv-note">{`บอสแผนที่ที่ปราบแล้วตั้งเป็นรูปปั้นหน้าเมืองได้ ${SOUV_MAX} ตัว · ตัวละ +0.5 โอกาสชนะหัวหน้าและบอส · ฝันร้ายครบ 5 ดาวเป็นสีทองได้ +1`}</Info></div>
    <Tn split><Scene bg={landArt(T.landLv)} h={118} pos="50% 100%" testid="souv-scene"><div className="tn-plinths">{Array.from({ length: SOUV_MAX }, (_, i) => <span key={i}>{souv[i] ? <span style={statue(souvGold(rpg.farm, souv[i]))}><Portrait sprite={`mon_${souv[i].id}`} size={64} /></span> : null}<i /></span>)}</div></Scene>
      <Rail label="รูปปั้นบอส" testid="souv" on={null} onPick={(id) => { const s = SOUVENIRS.find((x) => x.id === id); if (!souvOwned(rpg.farm, s)) return sfx('error'); rpg.setFarm({ souv: souvToggle(rpg.farm, id) }); sfx('place') }} items={SOUVENIRS.map((s) => { const ok = souvOwned(rpg.farm, s), at = souv.some((x) => x.id === s.id); return { id: s.id, label: ok ? s.name : 'ปราบบอสของแผนที่นี้ก่อน', done: at, state: ok && !at ? 'ready' : undefined, art: <span style={ok ? statue(souvGold(rpg.farm, s)) : { filter: 'brightness(0)' }}><Portrait sprite={`mon_${s.id}`} size={50} /></span>, tag: at ? 'ตั้งอยู่' : ok ? 'ตั้ง' : <Emo e="🔒" size={14} />, testid: `souv-${s.id}` } })} /></Tn>
  </section>
}
