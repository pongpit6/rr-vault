/** The aquarium: five living tanks, the fish box (sell, cook, release), and the breeding pond (egg → fry → grown, looks pass on). */
import Photo from './Photo'
import { useEffect, useState } from 'react'
import Full from './Full'
import TankView from './TankView'
import { FishPic } from './Pic'
import * as HF from '../../lib/herbFish'
import * as AQ from '../../lib/aqua'
import { todayBkk } from '../../lib/bkkDate'
import { weekKey } from '../../lib/town'
import { withNpc } from '../../lib/services'
import { CAMP_SUP_DAYS } from '../../lib/camp'
import { Emo, EmoText } from '../px'
import { useMotionPref } from '../activity/motion'
import { floatText, burst } from '../../lib/juice'
import { sfx } from '../../lib/sfx'
import { Grill } from '../activity/Pier'

const left = (ms) => (ms >= 86400000 ? `${Math.floor(ms / 86400000)} วัน ${Math.floor((ms % 86400000) / 3600000)} ชม.` : `${Math.max(1, Math.ceil(ms / 3600000))} ชม.`)
export const ZIC = ['🌾', '💧', '🌲', '🏜', '🍂']
const say = (text, color) => { floatText({ x: innerWidth / 2, y: innerHeight * 0.4 }, text, { size: 22, color: color || '#fde047', crit: true }) }
export const pondOf = (rpg) => ({ fish: {}, dex: {}, pity: {}, tank: [], zone: 'z0', pts: 0, ...(rpg.farm?.pond || {}) })

export default function Aquarium({ rpg, onClose, start = 'tank' }) {
  const pd = pondOf(rpg), [tab, setTab] = useState(start)
  useEffect(() => { rpg.pondNursery?.() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const box = Object.keys(pd.fish).length - AQ.inTank(pd).size, busy = pd.pen || pd.nursery
  return <Full title="Aquarium" testid="aqua" onClose={onClose} tab={tab} onTab={setTab} tabs={[['tank', '💧 Tanks'], ['box', `🪣 กล่องปลา ${box}`], ['breed', `🐾 เพาะพันธุ์${busy ? ' •' : ''}`]]}>
    {tab === 'tank' ? <Tanks rpg={rpg} pd={pd} toBox={() => setTab('box')} /> : tab === 'box' ? <Box rpg={rpg} pd={pd} /> : <Breed rpg={rpg} pd={pd} />}
  </Full>
}

function Tanks({ rpg, pd, toBox }) {
  const T = AQ.tanksOf(pd), first = Object.values(T).find((t) => t.fish.length)?.id || pd.zone || 'z0'
  const [zid, setZid] = useState(first), [edit, setEdit] = useState(false), [photo, setPhoto] = useState(false), [food, setFood] = useState(0), [pick, setPick] = useState(null), [ask, setAsk] = useState(false)
  const [pref] = useMotionPref(), t = T[zid], fish = t.fish.map((u) => ({ u, ...pd.fish[u] })), fed = pd.fedDay === todayBkk(), open = AQ.decorOpen(pd)
  const feed = () => { setFood((n) => n + 1); sfx('plop'); const r = rpg.aqFeed(); if (r) { setTimeout(() => say('อิ่มแล้ว! น้ำมันปลา +1', '#86efac'), 900); if (r === 7) setTimeout(() => say('ปลดของแต่ง: บ้านเห็ด'), 1700) } }
  const toggle = (k) => { const has = t.decor.some((d) => d.k === k); rpg.aqDecor(zid, has ? t.decor.filter((d) => d.k !== k) : [...t.decor, { k, x: 15 + ((t.decor.length * 29) % 70) }]); sfx(has ? 'close' : 'place') }
  const P = pick && pd.fish[pick] ? { u: pick, ...pd.fish[pick] } : null
  return <div className="aq-cols">
    <div className="aq-stage">
      <div className="aq-zones">{HF.ZONES.map((z, i) => <button key={z.id} type="button" className={`px-tab ${zid === z.id ? 'on' : ''}`} onClick={() => { setZid(z.id); setPick(null) }} data-testid={`aq-z-${z.id}`}><EmoText text={ZIC[i]} size={16} /><span>{T[z.id].fish.length}/{T[z.id].cap}</span></button>)}</div>
      {fish.length > 0 && !edit && <button type="button" className="aq-cam" onClick={() => { setPhoto(true); sfx('tap') }} aria-label="ถ่ายรูปตู้" data-testid="aq-photo"><EmoText text="📷" size={24} /></button>}
      {photo && <Photo title={t.name} source={() => document.querySelector('.aq-tank')} onClose={() => setPhoto(false)} />}
      <TankView zid={zid} fish={fish} decor={t.decor} edit={edit} onDecor={(d) => rpg.aqDecor(zid, d)} onFish={(x) => setPick(x.u)} food={food} calm={pref.reduced || pref.speed === 0} />
      {!fish.length && <div className="aq-empty"><b>ตู้นี้ยังว่าง</b><span>{t.name}</span><button type="button" className="px-btn ready" onClick={toBox}>เลือกปลาลงตู้</button></div>}
    </div>
    <div className="aq-side">
      <div className="aq-btns"><button type="button" className={`px-btn ${fed ? '' : 'ready'}`} disabled={!fish.length} onClick={feed} data-testid="aq-feed"><EmoText text={`🧺 ให้อาหาร${fed ? ' (อิ่มแล้ว)' : ' · น้ำมันปลา 1'}`} size={16} /></button><button type="button" className={`px-btn ${edit ? 'on ready' : ''}`} onClick={() => setEdit(!edit)} data-testid="aq-edit"><EmoText text={edit ? '✨ เสร็จ' : '✨ ตกแต่ง'} size={16} /></button></div>
      {edit && <div className="px-inner p-2" data-testid="aq-decor"><b>Decor {t.decor.length}/{AQ.DECOR_MAX}</b><small>แตะเพื่อวางหรือเก็บ แล้วลากในตู้เพื่อย้าย</small><div className="aq-grid">{Object.entries(AQ.DECOR).map(([k, D]) => { const ok = open.includes(k), on = t.decor.some((d) => d.k === k); return <button key={k} type="button" disabled={!ok || (!on && t.decor.length >= AQ.DECOR_MAX)} className={`aq-cell ${on ? 'on' : ''}`} onClick={() => toggle(k)} data-testid={`aq-d-${k}`}><img src={`./sprites/${D.art}.png`} alt="" style={{ filter: ok ? undefined : 'brightness(0) opacity(.3)' }} /><span>{ok ? D.th : D.why}</span></button> })}</div></div>}
      {P && !edit && <FishCard rpg={rpg} pd={pd} x={P} onClose={() => setPick(null)} />}
      {!edit && !P && <div className="px-inner p-2 aq-note"><b>{t.name}</b><span>แตะปลาเพื่อดูประวัติ แตะน้ำแล้วปลาจะว่ายมาหา</span>{pd.feeds ? <span>ให้อาหารมาแล้ว {pd.feeds} วัน</span> : null}
        {t.lv < 2 ? (ask ? <div className="aq-btns"><button type="button" className="px-btn" onClick={() => setAsk(false)}>ไว้ก่อน</button><button type="button" className="px-btn ready" disabled={(rpg.wallet?.fiat ?? rpg.fiat ?? 0) < AQ.TANK_COST[t.lv + 1]} onClick={() => { if (rpg.aqUp(zid)) { setAsk(false); burst(null, { n: 20 }) } }} data-testid="aq-up-yes">จ่าย {AQ.TANK_COST[t.lv + 1]} FIAT</button></div> : <button type="button" className="px-btn" onClick={() => setAsk(true)} data-testid="aq-up">ขยายเป็น {AQ.TANK_CAP[t.lv + 1]} ตัว · {AQ.TANK_COST[t.lv + 1]} FIAT</button>) : <span>ตู้ใหญ่สุดแล้ว</span>}</div>}
    </div>
  </div>
}
function FishCard({ rpg, pd, x, onClose }) {
  const S = HF.FISH_SP[x.sp], m = AQ.morphOf(x), on = AQ.inTank(pd).has(x.u)
  return <div className="px-inner p-2 aq-card" data-testid="aq-fish"><FishPic sp={x.sp} m={m} size={112} /><div><b>{S.name}</b><span>{AQ.morphTh(m)} · {x.src === 'bred' ? 'เพาะเอง' : 'ตกเอง'}</span><span>{x.day}{x.weightG ? ` · ${x.weightG.toLocaleString()} ก.` : ''}</span></div><p>{S.life}</p>
    <div className="aq-btns"><button type="button" className="px-btn" onClick={onClose}>ปิด</button><button type="button" className="px-btn" onClick={() => { rpg.aqMove(x.u, !on); onClose() }} data-testid="aq-out">{on ? 'ย้ายกลับกล่อง' : 'ลงตู้'}</button></div></div>
}

export function Box({ rpg, pd }) {
  const [sel, setSel] = useState([]), [sure, setSure] = useState(null), [grill, setGrill] = useState(false)
  const f = rpg.farm || {}, wk = weekKey(), quota = HF.quotaLeft(pd.sold, wk, HF.FISH_SELL_WEEK), T = AQ.tanksOf(pd), tk = AQ.inTank(pd)
  const list = Object.entries(pd.fish).filter(([u]) => !tk.has(u)).sort((a, b) => (b[1].day || '').localeCompare(a[1].day || '')), S = sel.filter((u) => pd.fish[u] && !tk.has(u))
  const price = S.reduce((a, u) => a + HF.FISH_SELL[HF.FISH_SP[pd.fish[u].sp].rarity], 0), pts = (pd.pts || 0) + S.reduce((a, u) => a + HF.fishPts(pd.fish[u]), 0)
  const cost = withNpc(HF.COOK_FIAT, 'fisher', rpg.town), ck = pd.cooked?.d === todayBkk() ? pd.cooked.n : 0, cap = CAMP_SUP_DAYS * (rpg.energy?.stamina || 0), sup = f.camp?.sup || 0
  const cookWhy = ck >= HF.COOK_DAY ? 'วันนี้ทำครบแล้ว' : sup + HF.COOK_SUP > cap ? 'เสบียงเต็ม' : pts < HF.COOK_PTS ? `ต้อง ${HF.COOK_PTS} แต้ม` : ''
  const one = S.length === 1 ? pd.fish[S[0]] : null, room = one && T[AQ.zoneOf(one.sp)], done = (t) => { setSel([]); setSure(null); say(t) }
  const act = { sell: () => { const r = rpg.pondSell(S); if (r) done(`+${r.got} FIAT`) }, cook: () => { const r = rpg.pondCook(S); if (r) done(`เสบียง +${r}`) }, free: () => { const n = rpg.pondRelease(S); if (n) done(`ปล่อย ${n} ตัว`) } }
  return <div className="aq-col" data-testid="fish-box">
    {grill && S.length > 0 && <Grill fish={S.map((u) => pd.fish[u].sp)} line={`พลิกสวยหรือไม่ก็ได้เสบียงเท่ากัน · ใช้ ${S.length} ตัว −${cost} FIAT`} onCancel={() => { setGrill(false); setSure(null) }} onDone={(g) => { setGrill(false); act.cook(); if (g.length === 2 && g.every((x) => x === 2)) say('PERFECT GRILL!', '#fde047') }} />}
    <div className="aq-chips"><span><Emo e="💵" size={15} /> รับซื้ออีก {quota}/{HF.FISH_SELL_WEEK}</span><span><Emo e="🧺" size={15} /> เสบียง {sup}/{cap}</span>{pd.pts ? <span>แต้มค้าง {pd.pts}</span> : null}</div>
    {!list.length ? <div className="aq-note px-inner p-4"><b>กล่องว่าง</b><span>ปลาที่ตกได้จะมาอยู่ที่นี่</span></div> : <div className="aq-grid big">{list.map(([u, x]) => { const s = HF.FISH_SP[x.sp], on = S.includes(u); return <button key={u} type="button" className={`aq-cell ${on ? 'on' : ''}`} onClick={() => { setSure(null); setSel(on ? S.filter((v) => v !== u) : [...S, u]); sfx('tap') }} data-testid={`fish-${u}`} style={{ '--r': HF.RARITY_COLOR[s.rarity] }}><FishPic sp={x.sp} m={AQ.morphOf(x)} size={84} /><span>{s.name.replace(/^ปลา/, '')}</span><small>{x.grade === 'perfect' ? 'PERFECT' : x.src === 'bred' ? 'เพาะเอง' : 'ดี'} · {HF.FISH_SELL[s.rarity]} FIAT</small></button> })}</div>}
    <div className="aq-foot" data-testid="fish-actions">{!S.length ? <span>แตะปลาเพื่อเลือก เลือกได้หลายตัว</span> : sure ? <><button type="button" className="px-btn" onClick={() => setSure(null)}>ยกเลิก</button><button type="button" className="px-btn ready" onClick={() => (sure === 'cook' ? (sfx('open'), setGrill(true)) : act[sure]())} data-testid="fish-sure">{{ sell: `ขาย ${S.length} ตัว +${price}`, cook: `ใช้ ${S.length} ตัวทำเสบียง −${cost}`, free: `ปล่อย ${S.length} ตัว` }[sure]}</button></> : <>
      <button type="button" className="px-btn ready" disabled={!one || room.fish.length >= room.cap} onClick={() => { if (rpg.aqMove(S[0], true)) done('ลงตู้แล้ว') }} data-testid="fish-totank">{one && room.fish.length >= room.cap ? 'ตู้เต็ม' : 'ลงตู้'}</button>
      <button type="button" className="px-btn" disabled={price > quota} onClick={() => setSure('sell')} data-testid="fish-sell">{price > quota ? 'เกินโควตา' : `ขาย ${price}`}</button><button type="button" className="px-btn" disabled={!!cookWhy} onClick={() => setSure('cook')} data-testid="fish-cook">{cookWhy || 'ทำเสบียง'}</button><button type="button" className="px-btn" onClick={() => setSure('free')} data-testid="fish-release">ปล่อย</button></>}</div>
  </div>
}

function Breed({ rpg, pd }) {
  const [now, setNow] = useState(Date.now()), [sp, setSp] = useState(null), [pair, setPair] = useState([]), [born, setBorn] = useState(null)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20000); return () => clearInterval(t) }, [])
  const stage = pd.pen ? 0 : pd.nursery?.at ? 1 : null, cur = pd.pen || (pd.nursery?.at ? pd.nursery : null), B = cur && HF.BREED[cur.sp], ps = cur && HF.penState({ sp: cur.sp, at: cur.at }, now), end = ps && (stage ? ps.grownAt : ps.hatchAt), ready = ps && (stage ? ps.grown : ps.hatched)
  const own = {}; for (const [u, x] of Object.entries(pd.fish)) if (HF.BREED[x.sp]) (own[x.sp] = own[x.sp] || []).push(u)
  const kinds = AQ.BREED_LIST.filter((k) => pd.dex[k] || own[k]).sort((a, b) => (own[b]?.length || 0) - (own[a]?.length || 0)), fiat = rpg.wallet?.fiat ?? rpg.fiat ?? 0
  const take = () => { const n = pd.nursery, k = n?.sp, r = rpg.pondNursery(); if (r === 'grown') { const m = AQ.morphOf({ m: n.m }); setBorn({ sp: k, m, fresh: !AQ.isWildLook(m) && !pd.morphs?.[AQ.morphKey(k, m)] }); sfx('levelup') } else if (r) say('ฟักแล้ว!', '#86efac') }
  if (born) return <div className="aq-born" data-testid="aq-born"><small>{born.fresh ? 'แบบสีใหม่!' : 'ลูกปลาโตแล้ว'}</small><FishPic sp={born.sp} m={born.m} size={220} className="aq-pop" /><b>{HF.FISH_SP[born.sp].name}</b><span>{AQ.morphTh(born.m)}</span><button type="button" className="px-btn ready" onClick={() => setBorn(null)}>รับเข้ากล่อง</button></div>
  if (cur) return <div className="aq-pen" data-testid="aq-pen" data-stage={stage}>
    <div className="aq-steps">{['ไข่', 'ลูกปลา', 'ตัวเต็มวัย'].map((l, i) => <span key={l} className={i === stage ? 'on' : i < stage ? 'done' : ''}>{l}</span>)}</div>
    <div className="aq-nest">{stage === 0 ? Array.from({ length: 9 }, (_, i) => <i key={i} className="aq-egg" style={{ animationDelay: `${i * 0.17}s` }} />) : Array.from({ length: 5 }, (_, i) => <span key={i} className="aq-fry" style={{ animationDelay: `${i * -0.7}s`, top: `${18 + i * 14}%` }}><FishPic sp={cur.sp} m={AQ.morphOf({ m: pd.nursery.m })} size={34} dim={!ready} /></span>)}</div>
    <b>{HF.FISH_SP[cur.sp].name}</b><span>{ready ? (stage ? 'โตเต็มวัยแล้ว!' : 'ฟักแล้ว!') : `${stage ? 'โต' : 'ฟัก'}ในอีก ${left(end - now)}`}</span>{!ready && !stage && <small>พ่อแม่จะกลับกล่องหลังไข่ฟัก · ฟัก {B.hatch} วัน โต {B.grow} วัน</small>}
    {ready && <button type="button" className="px-btn ready" onClick={take} data-testid="nursery-go">{stage ? 'ดูลูกปลา' : 'รับพ่อแม่คืน'}</button>}</div>
  const [a, b] = pair, why = AQ.breedWhy(pd, a, b), fee = sp && HF.BREED[sp].fee, odds = !why && AQ.childOdds(pd.fish[a], pd.fish[b])
  return <div className="aq-col">
    {!sp ? <><div className="aq-note px-inner p-2"><b>เลือกชนิดที่จะเพาะ</b><span>ต้องมีชนิดเดียวกัน 2 ตัว ลูกรับสีและลายจากพ่อแม่ มีโอกาสได้สีใหม่</span></div>
      <div className="aq-grid big">{kinds.map((k) => <button key={k} type="button" className="aq-cell" disabled={(own[k]?.length || 0) < 2} onClick={() => { setSp(k); setPair([]) }} data-testid={`breed-${k}`}><FishPic sp={k} size={84} /><span>{HF.FISH_SP[k].name.replace(/^ปลา/, '')}</span><small>มี {own[k]?.length || 0} · {HF.BREED[k].fee} FIAT · {HF.BREED[k].hatch + HF.BREED[k].grow} วัน</small></button>)}{!kinds.length && <span className="p-3">ตกปลาชนิดที่เพาะได้ก่อน เช่น ปลาซิวหางแดง ปลาม้าลาย ปลาทอง</span>}</div></>
      : <><div className="aq-pairs"><Slot x={pd.fish[a]} /><b>+</b><Slot x={pd.fish[b]} /></div>
        {odds ? <div className="aq-odds" data-testid="aq-odds"><small>สีของลูก</small>{odds.map(([c, p]) => <span key={c}><FishPic sp={sp} m={{ c, p: 'n' }} size={44} />{AQ.COLOURS[c]} {p < 0.01 ? '<1' : Math.round(p * 100)}%</span>)}</div> : <div className="aq-note"><span>{why}</span></div>}
        <div className="aq-grid big">{(own[sp] || []).map((u) => { const x = pd.fish[u], on = pair.includes(u); return <button key={u} type="button" className={`aq-cell ${on ? 'on' : ''}`} onClick={() => { sfx('tap'); setPair(on ? pair.filter((v) => v !== u) : [...pair, u].slice(-2)) }} data-testid={`parent-${u}`}><FishPic sp={sp} m={AQ.morphOf(x)} size={84} /><small>{AQ.morphTh(AQ.morphOf(x))}</small></button> })}</div>
        <div className="aq-foot"><button type="button" className="px-btn" onClick={() => setSp(null)}>เปลี่ยนชนิด</button><button type="button" className="px-btn ready" disabled={!!why || fiat < fee} onClick={() => { if (rpg.pondBreed(a, b)) { setSp(null); setPair([]); say('เริ่มเพาะแล้ว', '#86efac') } }} data-testid="breed-go">{fiat < fee ? 'FIAT ไม่พอ' : `เริ่มเพาะ · ${fee} FIAT`}</button></div></>}
  </div>
}
const Slot = ({ x }) => <div className="aq-slot">{x ? <><FishPic sp={x.sp} m={AQ.morphOf(x)} size={110} /><small>{AQ.morphTh(AQ.morphOf(x))}</small></> : <span>?</span>}</div>
