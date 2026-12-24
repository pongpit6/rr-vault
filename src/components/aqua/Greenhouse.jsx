/** The greenhouse: cross two plants for a new flower, show the finest pots on the shelves, and the herb bag (sell, equip). */
import Photo, { shelfCanvas } from './Photo'
import { flowerCanvas } from './art'
import { useEffect, useState } from 'react'
import Full from './Full'
import { HerbPic, FlowerPic } from './Pic'
import * as HF from '../../lib/herbFish'
import { benchOf } from '../../lib/bench'
import * as AQ from '../../lib/aqua'
import { weekKey } from '../../lib/town'
import { todayBkk } from '../../lib/bkkDate'
import { Emo } from '../px'
import { sfx } from '../../lib/sfx'
import { floatText } from '../../lib/juice'

const left = (ms) => (ms >= 86400000 ? `${Math.floor(ms / 86400000)} วัน ${Math.floor((ms % 86400000) / 3600000)} ชม.` : `${Math.max(1, Math.ceil(ms / 3600000))} ชม.`)
const Pot = ({ k, size }) => (HF.HERB[k] ? <HerbPic id={k} size={size} /> : <FlowerPic k={k} size={size} />)
const nameOf = (k) => HF.HERB[k]?.name || AQ.flowerTh(k)
export default function Greenhouse({ rpg, onClose, start = 'show' }) {
  const hb = { inv: {}, found: {}, ...(rpg.farm?.herb || {}) }, [tab, setTab] = useState(start), n = Object.values(hb.inv).reduce((a, b) => a + b, 0)
  return <Full title="เรือนกระจก" testid="green" onClose={onClose} tab={tab} onTab={setTab} tabs={[['show', '🌷 ชั้นโชว์'], ['cross', `🌱 ผสมพันธุ์${hb.cross || hb.cross2 ? ' •' : ''}`], ['bag', `🧺 คลังสมุนไพร ${n}`]]}>{tab === 'show' ? <Show rpg={rpg} hb={hb} go={() => setTab('cross')} /> : tab === 'cross' ? <Cross rpg={rpg} hb={hb} /> : <Bag rpg={rpg} hb={hb} />}</Full>
}
function Show({ rpg, hb, go }) {
  const show = (hb.show || []).filter((k) => hb.flowers?.[k]), have = Object.keys(hb.flowers || {}), [edit, setEdit] = useState(false), [photo, setPhoto] = useState(false)
  useEffect(() => { show.forEach(flowerCanvas) }, [show.join()]) // eslint-disable-line react-hooks/exhaustive-deps -- loaded before the photo button is pressed
  return <div className="aq-col">{photo && <Photo title="เรือนกระจกของฉัน" source={() => shelfCanvas(show)} onClose={() => setPhoto(false)} />}<div className="gh" data-testid="gh-shelf">{[0, 1, 2].map((r) => <div key={r} className="gh-shelf">{[0, 1, 2, 3].map((c) => { const k = show[r * 4 + c]; return <span key={c}>{k && <FlowerPic k={k} size={92} style={{ animationDelay: `${(r * 4 + c) * -0.4}s` }} />}</span> })}</div>)}</div>
    <div className="aq-foot">{have.length ? <button type="button" className={`px-btn ${edit ? 'ready' : ''}`} onClick={() => setEdit(!edit)} data-testid="gh-edit">{edit ? 'เสร็จ' : `จัดชั้น ${show.length}/${AQ.SHOW_MAX}`}</button> : <span>ยังไม่มีดอกไม้ผสมพันธุ์</span>}{show.length > 0 && <button type="button" className="px-btn" onClick={() => setPhoto(true)} data-testid="gh-photo">📷 ถ่ายรูป</button>}<button type="button" className="px-btn ready" onClick={go}>ผสมดอกใหม่</button></div>
    {edit && <div className="aq-grid">{have.map((k) => <button key={k} type="button" className={`aq-cell ${show.includes(k) ? 'on' : ''}`} onClick={() => rpg.flowerShow(k)}><FlowerPic k={k} size={56} /><span>{AQ.flowerTh(k).replace('ดอก', '')}</span></button>)}</div>}</div>
}
function Cross({ rpg, hb }) {
  const two = benchOf(rpg.farm).up.cross > 0, [t, setT] = useState(0)
  return <>{two && <div className="aq-btns" data-testid="gh-tables">{[hb.cross, hb.cross2].map((x, i) => <button key={i} type="button" className={`px-tab ${t === i ? 'on' : ''}`} aria-pressed={t === i} onClick={() => { sfx('tap'); setT(i) }} data-testid={`gh-t-${i}`}>โต๊ะ {i + 1}{x ? (AQ.crossReady(x, Date.now()) ? ' · บานแล้ว' : ' · กำลังโต') : ' · ว่าง'}</button>)}</div>}<Table key={t} rpg={rpg} hb={hb} at2={t === 1} /></>
}
function Table({ rpg, hb, at2 }) {
  const [now, setNow] = useState(Date.now()), [pair, setPair] = useState([]), [got, setGot] = useState(null), x = at2 ? hb.cross2 : hb.cross
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20000); return () => clearInterval(t) }, [])
  if (got) return <div className="aq-born" data-testid="gh-got"><small>{got.first ? 'ดอกใหม่!' : 'ออกดอกแล้ว'}</small><FlowerPic k={got.k} size={210} style={{ animation: 'aqPop .5s ease-out' }} /><b>{AQ.flowerTh(got.k)}</b><button type="button" className="px-btn ready" onClick={() => setGot(null)}>วางบนชั้น</button></div>
  if (x) { const ok = AQ.crossReady(x, now); return <div className="aq-pen"><div className="aq-pairs"><div className="aq-slot"><Pot k={x.a} size={100} /><small>{nameOf(x.a)}</small></div><b>+</b><div className="aq-slot"><Pot k={x.b} size={100} /><small>{nameOf(x.b)}</small></div></div><div className={`gh-pot ${ok ? 'ok' : ''}`}><Emo e={ok ? '🌷' : '🌱'} size={72} /></div><span>{ok ? 'ดอกตูมกำลังจะบาน' : `อีก ${left(x.at + AQ.CROSS_DAYS * 86400000 - now)}`}</span>{ok && <button type="button" className="px-btn ready" onClick={() => { const r = rpg.herbCrossTake(at2); if (r) setGot(r) }} data-testid="gh-take">เปิดดูดอก</button>}</div> }
  const src = [...Object.keys(hb.flowers || {}), ...Object.entries(hb.inv).filter(([k, n]) => n > 0 && HF.HERB[k]).map(([k]) => k)], [a, b] = pair, L = pair.map(AQ.parentLook), mix = L.length === 2 && AQ.mixOf(L[0].c, L[1].c), same = a && a === b, short = same && HF.HERB[a] && hb.inv[a] < 2
  return <div className="aq-col"><div className="aq-pairs">{[a, b].map((k, i) => <div key={i} className="aq-slot">{k ? <><Pot k={k} size={96} /><small>ดอกสี{AQ.FLOWER_C[L[i].c]}</small></> : <span>?</span>}</div>)}</div>
    <div className="aq-note"><span>{pair.length < 2 ? 'เลือกพ่อแม่ 2 ต้น สมุนไพรใช้ต้นละ 1 ชิ้น ดอกไม้ที่มีแล้วไม่หาย' : mix ? `สองสีนี้ผสมกันได้สี${AQ.FLOWER_C[mix]} 60%` : L[0].c === L[1].c ? 'ลูกจะได้สีเดิม แต่อาจได้กลีบแบบใหม่' : 'ลูกได้สีจากพ่อหรือแม่ และมีโอกาสเล็กน้อยเป็นสีรุ้ง'}</span></div>
    <div className="aq-grid">{src.map((k) => <button key={k} type="button" className={`aq-cell ${pair.includes(k) ? 'on' : ''}`} onClick={() => { sfx('tap'); setPair(pair.length === 2 ? [k] : [...pair, k]) }} data-testid={`gh-p-${k}`}><Pot k={k} size={56} /><span>{nameOf(k).replace('ดอก', '')}</span>{HF.HERB[k] && <small>×{hb.inv[k]}</small>}</button>)}{!src.length && <span className="p-3">เก็บเกี่ยวสมุนไพรก่อน แล้วนำมาผสมพันธุ์ที่นี่</span>}</div>
    <div className="aq-foot"><button type="button" className="px-btn" disabled={!pair.length} onClick={() => setPair([])}>ล้าง</button><button type="button" className="px-btn ready" disabled={pair.length < 2 || short} onClick={() => { if (rpg.herbCross(a, b, at2)) setPair([]) }} data-testid="gh-go">{short ? 'ต้องมี 2 ชิ้น' : `ผสมพันธุ์ · ${AQ.CROSS_DAYS} วัน`}</button></div></div>
}
function Bag({ rpg, hb }) {
  const quota = HF.quotaLeft(hb.sold, weekKey(), HF.HERB_SELL_WEEK), used = hb.used?.day === todayBkk() ? hb.used.n : 0, list = Object.entries(hb.inv).filter(([k, n]) => n > 0 && HF.HERB[k])
  return <div className="aq-col" data-testid="herb-inv"><div className="aq-chips"><span><Emo e="💵" size={15} /> รับซื้ออีก {quota}/{HF.HERB_SELL_WEEK}</span><span><Emo e="⚔" size={15} /> ใช้ในไฟต์ {used}/{HF.HERB_USE_DAY} วันนี้</span></div>
    {!list.length ? <div className="aq-note px-inner p-4"><b>ยังไม่มีสมุนไพร</b><span>ผลผลิตจากแปลงจะมาอยู่ที่นี่</span></div> : <div className="aq-grid big">{list.map(([id, n]) => { const H = HF.HERB[id], eq = hb.equip === id, can = Math.min(n, Math.floor(quota / H.sell)); return <div key={id} className={`aq-cell flat ${eq ? 'on' : ''}`}><HerbPic id={id} size={62} /><span>{H.name} ×{n}</span><small>{HF.HERB_EFFECT[H.eff].text}</small><div className="aq-btns"><button type="button" className={`px-tab ${eq ? 'on' : ''}`} onClick={() => rpg.herbEquip(eq ? null : id)} data-testid={`equip-${id}`}>{eq ? 'ติดอยู่' : 'ติดใช้'}</button><button type="button" className="px-tab" disabled={can < 1} onClick={() => { const r = rpg.herbSell(id, 1); if (r) floatText({ x: innerWidth / 2, y: innerHeight * 0.4 }, `+${r.got} FIAT`, { size: 22 }) }} data-testid={`sell-${id}`}>{can < 1 ? 'เต็มโควตา' : `ขาย 1 · ${H.sell}`}</button></div></div> })}</div>}</div>
}
