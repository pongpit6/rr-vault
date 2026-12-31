/**
 * The collection books: fish (5 waters × 10, giants, bred looks) and herbs (4 tiers, crossed flowers). An open book with side
 * tabs; what is not found yet is a silhouette with a hint where to look. A finished page gets a stamp and a decoration.
 */
import { useState } from 'react'
import Full from './Full'
import { FishPic, HerbPic, FlowerPic } from './Pic'
import * as HF from '../../lib/herbFish'
import * as AQ from '../../lib/aqua'
import { cropOf } from '../../lib/land/crops'
import { Emo } from '../px'
import { sfx } from '../../lib/sfx'

const Rar = ({ r }) => <i className="bk-rar" style={{ background: HF.RARITY_COLOR[r] }}>{HF.RARITY_TH[r]}</i>
const Refs = ({ refs }) => <p className="bk-refs">{(refs || []).map((x) => <a key={x.u} href={x.u} target="_blank" rel="noreferrer noopener">{x.t}</a>)}</p>
const Row = ({ l, v }) => (v == null || v === '' ? null : <div className="bk-row"><span>{l}</span><b>{v}</b></div>)
const kg = (g) => (g >= 1000 ? `${(g / 1000).toFixed(1)} กก.` : `${g} ก.`)

/** shared frame: pages = [{ id, name, tab, items: [{ id, seen, pic, label }], stamp }]; detail(id, page) draws the right-hand page */
function BookFrame({ title, pages, detail, testid, onClose, start = 0 }) {
  const [pi, setPi] = useState(start), P = pages[pi], [sel, setSel] = useState(null), n = P.items.filter((x) => x.seen).length, cur = sel && P.items.find((x) => x.id === sel)
  const all = pages.reduce((a, p) => a + p.items.filter((x) => x.seen).length, 0), tot = pages.reduce((a, p) => a + p.items.length, 0)
  const go = (i) => { sfx('open'); setPi(i); setSel(null) }
  return <Full title={title} right={<span className="num">{all}/{tot}</span>} testid={testid} onClose={onClose}>
    <div className="bk" data-open={cur ? 1 : 0}>
      <nav className="bk-tabs">{pages.map((p, i) => { const k = p.items.filter((x) => x.seen).length, full = k === p.items.length; return <button key={p.id} type="button" className={i === pi ? 'on' : ''} onClick={() => go(i)} data-testid={`${testid}-p-${p.id}`}><Emo e={p.tab} size={22} /><span>{full ? '★' : `${k}/${p.items.length}`}</span></button> })}</nav>
      <section className="bk-page bk-left" key={P.id}>
        <header><b>{P.name}</b><span>{n}/{P.items.length}</span></header><div className="bk-bar"><i style={{ width: `${(n / P.items.length) * 100}%` }} /></div>
        <div className="bk-grid">{P.items.map((x) => <button key={x.id} type="button" className={`${x.seen ? 'seen' : ''} ${sel === x.id ? 'on' : ''}`} onClick={() => { sfx('tap'); setSel(x.id) }} data-testid={`${testid}-i-${x.id}`}>{x.pic}<span>{x.seen ? x.label : '???'}</span></button>)}</div>
        {n === P.items.length && <div className="bk-stamp">ครบแล้ว{P.stamp && <small>{P.stamp}</small>}</div>}
        {n < P.items.length && P.stamp && <p className="bk-goal">ครบหน้านี้ได้ <b>{P.stamp}</b></p>}
      </section>
      <section className="bk-page bk-right" data-testid={`${testid}-detail`}>{cur ? <><button type="button" className="bk-back px-tab" onClick={() => setSel(null)}>◀ กลับ</button>{detail(cur, P)}</> : <div className="bk-blank"><span>เลือกช่องทางซ้ายเพื่ออ่าน</span></div>}</section>
    </div>
  </Full>
}

export function FishBook({ rpg, pd, onClose, onGiant }) {
  const morphs = Object.keys(pd.morphs || {}), pages = [
    ...HF.ZONES.map((z, i) => ({ id: z.id, name: z.name, tab: ['🌾', '💧', '🌲', '🏜', '🍂'][i], stamp: `ของแต่งตู้: ${AQ.DECOR[z.id].th}`, items: z.fish.map((sp) => ({ id: sp, seen: !!pd.dex[sp], label: HF.FISH_SP[sp].name.replace(/^ปลา/, ''), pic: <FishPic sp={sp} size={76} dim={!pd.dex[sp]} /> })) })),
    { id: 'giant', name: 'ปลายักษ์ประจำน้ำ', tab: '👑', stamp: `ของแต่งตู้: ${AQ.DECOR.statue.th}`, items: HF.ZONES.map((z) => ({ id: z.id, seen: !!pd.giants?.[z.id], label: AQ.GIANTS[z.id].th, pic: <FishPic sp={AQ.GIANTS[z.id].sp} size={96} dim={!pd.giants?.[z.id]} /> })) },
    { id: 'morph', name: 'แบบสีจากการเพาะ', tab: '✨', stamp: null, items: [...morphs.map((k) => { const [sp, c, p] = k.split('|'); return { id: k, seen: true, label: AQ.morphTh({ c, p }), pic: <FishPic sp={sp} m={{ c, p }} size={76} /> } }), ...Array.from({ length: Math.max(1, 12 - morphs.length) }, (_, i) => ({ id: `?${i}`, seen: false, pic: <FishPic sp={AQ.BREED_LIST[(i * 5) % AQ.BREED_LIST.length]} size={76} dim /> }))] }]
  const detail = (x, P) => {
    if (P.id === 'giant') { const G = AQ.GIANTS[x.id], g = pd.giants?.[x.id], open = AQ.giantOpen(pd, x.id); return <div className="bk-detail"><div className="bk-art water"><FishPic sp={G.sp} size={230} dim={!g} /></div><h3>{g ? G.th : '???'}</h3>{g ? <><Row l="หนักที่สุด" v={`${g.kg} กก.`} /><Row l="เกรดดีที่สุด" v={g.grade} /><Row l="ปราบครั้งแรก" v={g.at} /><Row l="ปราบแล้ว" v={`${g.n} ครั้ง`} /></> : <p>{HF.ZONE[x.id].name}มีเงาใหญ่ผิดปกติ {open ? 'มันรอคุณอยู่' : `พบปลาในน้ำนี้ให้ครบ ${AQ.GIANT_NEED} ชนิดก่อน (${AQ.fishPage(pd, x.id)}/${AQ.GIANT_NEED})`}</p>}{onGiant && <button type="button" className="px-btn ready" disabled={!open} onClick={() => onGiant(x.id)} data-testid={`giant-${x.id}`}>{g ? 'สู้อีกครั้ง' : 'ออกไปสู้'}</button>}</div> }
    if (P.id === 'morph') { if (!x.seen) return <div className="bk-detail"><p>เพาะปลาในอควาเรียม ลูกรับสีและลายจากพ่อแม่ มีโอกาสกลายสีใหม่ สีรุ้งต้องใช้พ่อแม่ที่มีสีต่างกัน</p></div>; const [sp, c, p] = x.id.split('|'), d = pd.morphs[x.id]; return <div className="bk-detail"><div className="bk-art water"><FishPic sp={sp} m={{ c, p }} size={210} /></div><h3>{HF.FISH_SP[sp].name}</h3><p><b>{AQ.morphTh({ c, p })}</b></p><Row l="เพาะได้ครั้งแรก" v={d.at} /><Row l="เพาะได้แล้ว" v={`${d.n} ตัว`} /></div> }
    const S = HF.FISH_SP[x.id], d = pd.dex[x.id], h = AQ.fishHint(x.id), pin = pd.pin === x.id
    return <div className="bk-detail" data-testid="fish-entry"><div className="bk-art water"><FishPic sp={x.id} size={210} dim={!d} /></div><h3>{d ? S.name : '???'} <Rar r={S.rarity} /></h3>{d ? <><em>{S.sci}</em><p>{S.life}</p><p className="bk-small">พบจริงที่: {S.range}</p><Row l="พบครั้งแรก" v={d.at} /><Row l="ตัวใหญ่สุด" v={d.maxG ? kg(d.maxG) : null} /><Row l="จับได้" v={`${d.n} ตัว · PERFECT ${d.perfect || 0}`} /><Row l="เพาะเองได้" v={pd.bred?.[x.id] ? `${pd.bred[x.id]} ตัว` : AQ.canBreed(x.id) ? 'ยังไม่เคย' : null} /><Refs refs={S.refs} /></> : <div className="bk-hint"><b>คำใบ้</b><p>อยู่ใน{h.zone}{h.need ? ` (เปิดเมื่อพบปลา ${h.need} ชนิด)` : ''}</p><p>มองหา{h.size}ใต้น้ำ</p></div>}
      <button type="button" className={`px-tab ${pin ? 'on' : ''}`} onClick={() => rpg.setFarm?.({ pond: { ...pd, pin: pin ? null : x.id } })} data-testid={`fish-pin-${x.id}`}>{pin ? 'ปักเป้าหมายแล้ว' : 'ปักเป็นเป้าหมาย'}</button></div>
  }
  return <BookFrame title="Fish Book" testid="fish-book" pages={pages} detail={detail} onClose={onClose} />
}

export function HerbBook({ hb, onClose }) {
  const pages = [...AQ.herbPages.map((p) => ({ id: p.id, name: { common: 'สมุนไพรพื้นบ้าน', uncommon: 'สมุนไพรหอม', rare: 'เครื่องเทศหายาก', epic: 'ไม้หอมในตำนาน' }[p.id], tab: { common: '🌱', uncommon: '🌿', rare: '🌳', epic: '👑' }[p.id], stamp: 'ตราประทับนักปรุง', items: p.herbs.map((id) => { const ok = (hb.found?.[id]?.harvested || 0) > 0; return { id, seen: ok, label: HF.HERB[id].name, pic: <HerbPic id={id} size={58} dim={!ok} /> } }) })),
    { id: 'flower', name: 'ดอกไม้ผสมพันธุ์', tab: '🌷', stamp: 'ตราประทับนักผสมพันธุ์', items: AQ.FLOWERS.map((k) => ({ id: k, seen: !!hb.flowers?.[k], label: AQ.flowerTh(k).replace('ดอก', ''), pic: <FlowerPic k={k} size={58} dim={!hb.flowers?.[k]} /> })) }]
  const detail = (x, P) => {
    if (P.id === 'flower') { const d = hb.flowers?.[x.id], [c, f] = x.id.split('|'), mix = { pink: 'แดง + ขาว', orange: 'แดง + เหลือง', purple: 'น้ำเงิน + แดง' }[c]; return <div className="bk-detail"><div className="bk-art"><FlowerPic k={x.id} size={190} dim={!d} /></div><h3>{d ? AQ.flowerTh(x.id) : '???'}</h3>{d ? <><Row l="ได้ครั้งแรก" v={d.at} /><Row l="ผสมได้" v={`${d.n} ต้น`} /></> : <div className="bk-hint"><b>คำใบ้</b><p>{c === 'rainbow' ? 'ผสมสองสีที่รวมกันไม่ได้ มีโอกาสน้อยมาก' : mix ? `ลองผสมสี ${mix}` : `ใช้สมุนไพรที่มีดอกสี${AQ.FLOWER_C[c]}เป็นพ่อแม่`}</p>{f !== 'single' && <p>{AQ.FLOWER_F[f]}เกิดเองบางครั้ง แล้วส่งต่อให้ลูกได้</p>}</div>}</div> }
    const H = HF.HERB[x.id], d = hb.found?.[x.id], h = AQ.herbHint(x.id)
    return <div className="bk-detail" data-testid="herb-entry"><div className="bk-art"><HerbPic id={x.id} size={190} dim={!x.seen} /></div><h3>{x.seen ? H.name : '???'} <Rar r={H.rarity} /></h3>{x.seen ? <><em>{H.sci}</em><p>{H.fact}</p><Row l="เก็บครั้งแรก" v={d.at} /><Row l="เก็บแล้ว" v={`${d.harvested} ครั้ง`} /><Row l="คุณภาพสูงสุด" v={d.bestQ || null} /><Row l="ใช้ในไฟต์" v={HF.HERB_EFFECT[H.eff].text} /><Row l="สีดอกสำหรับผสม" v={AQ.FLOWER_C[AQ.parentLook(x.id).c]} /><Refs refs={H.refs} /></> : <div className="bk-hint"><b>คำใบ้</b><p>ปลูกจาก{h.mat} ราคา {h.buy} FIAT</p>{h.need ? <p>เมล็ดเปิดเมื่อเก็บผักและสมุนไพรบนที่ดินรวม {cropOf(x.id).at} ชิ้น</p> : <p>ปลูกได้ที่ที่ดินของเรา เมล็ดเปิดเมื่อเก็บรวม {cropOf(x.id).at} ชิ้น</p>}</div>}</div>
  }
  return <BookFrame title="Herb Book" testid="herb-book" pages={pages} detail={detail} onClose={onClose} />
}
