/** The workshop of his land and the daily fair of the town (lib/land/works.js, fair.js). Both are pages of others: LandPlay.jsx and the town (walk/TownTrade.jsx) show them, every deed goes through `act`. */
import { useEffect, useState } from 'react'
import { BATCH, RECIPES, timeOf, workNow } from '../../lib/land/works'
import { FAIR, KINDS, NEED, PLACE, fairOf, rivals, todayOf } from '../../lib/land/fair'
import { BEAST, GOODS } from '../../lib/land/herd'
import { DISHES } from '../../lib/land/kitchen'
import { CROPS, span } from '../../lib/land/crops'
import { FISH_SP, HERB } from '../../lib/herbFish'
import { QUEST_GIVERS } from '../../lib/npcQuest'
import { haveFor } from '../../lib/land/kitchen'
import { todayBkk } from '../../lib/bkkDate'
import { motionOn } from '../../lib/juice'
import { morphOf } from '../../lib/aqua'
import { heartsOf } from '../../lib/land/herd'
import { sfx } from '../../lib/sfx'
import { FishPic } from '../aqua/Pic'
import { Beast } from './Herd'
import { Face } from '../walk/face'
import { Good, TILE, nameOf } from './bits'

/** five machines: what goes in, what comes out, how far they are */
export function Works({ L, farm, act, now }) {
  const all = RECIPES.map((r) => ({ r, q: workNow(L, r.id, now), can: Math.min(BATCH, ...Object.entries(r.need).map(([k, v]) => Math.floor(haveFor(farm, L, k) / v))) })), ripe = all.filter((x) => x.q.ready), [n, setN] = useState({})
  return <div data-testid="land-works">{ripe.length > 1 && <button type="button" className="wk-go wide" onClick={() => act(ripe.map((x) => ({ k: 'brewed', s: x.r.id })), 'pickup')} data-testid="works-all">เก็บทั้งหมด {ripe.length} เครื่อง</button>}
    <div className="ld-list">{all.map(({ r, q, can }) => { const m = Math.max(1, Math.min(can || 1, n[r.id] || can || 1)); return <div key={r.id} className="ld-dish ld-machine" data-busy={q.busy ? 1 : undefined} data-testid={`work-${r.id}`}><span className="ld-io">{Object.keys(r.need).map((k) => <Good key={k} k={k === 'herb' ? 'h_ocimum_basilicum' : k} size={32} />)}<i aria-hidden="true">▶</i><Good k={r.out} size={38} /></span><span><b>{r.th}<em>มี{GOODS[r.out].th} {L.g[r.out] || 0}</em></b>
      {q.busy ? <><small>{q.ready ? `${GOODS[r.out].th} ${q.gives} เสร็จแล้ว` : `ได้${GOODS[r.out].th} ${q.gives} ในอีก ${span(q.left)}`}</small><span className="ld-bar"><i style={{ width: `${Math.round(q.pct * 100)}%` }} /></span></> : <><span className="wk-needs">{Object.entries(r.need).map(([k, v]) => <span key={k} data-ok={haveFor(farm, L, k) >= v * m ? 1 : undefined}>{nameOf(k)} <b>{Math.min(999, haveFor(farm, L, k))}/{v * m}</b></span>)}</span><small>ได้{GOODS[r.out].th} {r.gives * m} ใช้เวลา {span(timeOf(r, m))}</small></>}</span>
      <div className="ld-go">{q.busy ? <button type="button" className="wk-go" disabled={!q.ready} onClick={() => act([{ k: 'brewed', s: r.id }], 'pickup')} data-testid={`brewed-${r.id}`}>{q.ready ? 'เก็บ' : 'กำลังทำ'}</button> : <><button type="button" className="wk-go" disabled={!can} onClick={() => act([{ k: 'brew', s: r.id, n: m }], 'build')} data-testid={`brew-${r.id}`}>เริ่ม</button>{can > 1 && <button type="button" className="wk-go alt" aria-label="เปลี่ยนจำนวนรอบ" onClick={() => { sfx('tap'); setN({ ...n, [r.id]: m >= can ? 1 : m + 1 }) }}>×{m}</button>}</>}</div></div> })}</div>
    <p className="wk-note">ใส่ได้ครั้งละไม่เกิน {BATCH} รอบ ทำต่อเองตอนคุณไม่อยู่ ของที่ได้ใช้ทำอาหาร ส่งชาวเมือง และส่งประกวดในเมือง</p></div>
}

const ROS = { veg: 0, fish: 1, dish: 2, beast: 3 }
export const Rosette = ({ k, size = 40, dim }) => <i aria-hidden="true" style={{ ...TILE('fair_ros', 4, 1, ROS[k], size), ...(dim ? { filter: 'grayscale(1) opacity(.35)' } : {}) }} />
/** what he can enter today */
function entriesOf(farm, L, kind) {
  if (kind === 'veg') return CROPS.filter((c) => ((HERB[c.id] ? farm.herb?.inv?.[c.id] : L.g[c.id]) || 0) >= 3).sort((a, b) => b.min - a.min).map((c) => ({ id: c.id, pic: <Good k={c.id} size={40} />, th: c.th, sub: `ส่ง 3 จาก ${HERB[c.id] ? farm.herb.inv[c.id] : L.g[c.id]}` }))
  if (kind === 'dish') return DISHES.filter((d) => farm.walk?.kit?.[d.id] > 0).reverse().map((d) => ({ id: d.id, pic: <Good k={d.id} size={40} />, th: d.th, sub: `มี ${farm.walk.kit[d.id]} จาน` }))
  if (kind === 'beast') return Object.entries(L.a).filter(([, a]) => BEAST[a.k]).sort((a, b) => heartsOf(b[1]) - heartsOf(a[1])).map(([id, a]) => ({ id, pic: <Beast k={a.k} size={46} />, th: a.nm || BEAST[a.k].th, sub: '♥'.repeat(heartsOf(a)) || 'ยังไม่สนิท' }))
  const R = { legendary: 4, epic: 3, rare: 2, uncommon: 1 }; const one = {}; for (const [u, x] of Object.entries(farm.pond?.fish || {})) { const S = FISH_SP[x.sp]; if (!S) continue; const v = (R[S.rarity] || 0) * 10 + ({ perfect: 2, good: 1 }[x.grade] || 0); if (!one[x.sp] || one[x.sp].v < v) one[x.sp] = { u, x, S, v } }
  return Object.values(one).sort((a, b) => b.v - a.v).slice(0, 40).map(({ u, x, S }) => ({ id: u, pic: <FishPic sp={x.sp} m={morphOf(x)} size={54} />, th: S.name, sub: { perfect: 'สวยสมบูรณ์', good: 'สวย' }[x.grade] || 'ธรรมดา' }))
}
const EMPTY = { veg: 'ยังไม่มีผักหรือสมุนไพรชนิดใดครบ 3 ชิ้น เก็บจากที่ดินก่อนแล้วค่อยมา', dish: 'ยังไม่มีอาหารในกระเป๋า ทำได้ที่ครัวบนที่ดินหรือร้านขนมปัง', fish: 'ยังไม่มีปลาในกล่อง ตกปลาชนิดใหม่แล้วเลือกเก็บไว้', beast: 'ยังไม่มีสัตว์เลี้ยง รับได้ที่เล้าไก่หรือโรงนาบนที่ดิน' }
/** the fair: who judges, whom he has to beat, what he brings; the score runs up, then the place */
export function Fair({ L, farm, act }) {
  const day = todayBkk(), kind = fairOf(day), F = FAIR[kind], me = todayOf(L, day, kind), foes = rivals(day), list = entriesOf(farm, L, kind), [res, setRes] = useState(null), [run, setRun] = useState(0)
  const next = KINDS[(KINDS.indexOf(kind) + 1) % 4], still = res && run < res.s
  useEffect(() => { if (!res) return; if (!motionOn()) { setRun(res.s); return } let v = 0; const t = setInterval(() => { v = Math.min(res.s, v + 2); setRun(v); sfx('tick'); if (v >= res.s) { clearInterval(t); sfx(res.p ? 'fanfare' : 'click') } }, 45); return () => clearInterval(t) }, [res])
  const enter = (e) => { const r = act([{ k: 'fair', s: e.id, d: day }], 'open')?.out[0]; if (r) { setRun(0); setRes({ ...r, e, n: Date.now() }) } }
  const row = [...foes.map((f) => ({ ...f })), { me: 1, th: 'เรา', s: res ? Math.max(still ? 0 : me.s, 0) : me.s }].sort((a, b) => b.s - a.s)
  return <div className="ld-fair" data-testid="town-fair"><div className="tw-who"><img src={`./sprites/${F.judge}.png`} alt="" /><p><b>{QUEST_GIVERS[F.judge]} กรรมการวันนี้</b>{F.say}</p></div>
    {res ? <div className="ld-stage" data-p={still ? undefined : res.p} key={res.n} data-testid="fair-result"><span className="ent">{res.e.pic}</span><img className="pod" src="./sprites/wk_podium.png" alt="" /><strong>{run}</strong><p>{still ? 'กรรมการกำลังให้คะแนน' : res.p ? `ได้เหรียญ${PLACE[res.p]}` : `อีก ${NEED[1] - res.s} คะแนนจะได้ทองแดง`}</p>
      {!still && res.won.length > 0 && <div className="ld-give">{res.won.flatMap((w) => (w.stand ? [<span key="st"><img src="./sprites/ld_rosette.png" alt="" width="20" height="24" />ตู้โบว์รางวัล</span>] : [...Object.entries(w.g).map(([k, n]) => <span key={`${w.i}${k}`}><Good k={k.replace('s:', '')} size={20} />{k.startsWith('s:') ? 'เมล็ด' : ''}{nameOf(k.replace('s:', ''))} {n}</span>), ...(w.heart ? [<span key={`h${w.i}`} className="h">♥ หัวใจ{QUEST_GIVERS[w.heart]}</span>] : []), ...(w.first ? [<span key={`r${w.i}`}><Rosette k={kind} size={22} />โบว์ใหม่</span>] : [])]))}</div>}
      {!still && <button type="button" className="wk-go" onClick={() => { sfx('tap'); setRes(null) }} data-testid="fair-again">ส่งอีกครั้ง</button>}</div>
      : <><ol className="ld-rank">{row.map((r, i) => <li key={r.me ? 'me' : r.pic} data-me={r.me}><em>{i + 1}</em>{r.me ? <Face id="knight" size={34} /> : <img src={`./sprites/${r.pic}.png`} alt="" />}<b>{r.th}</b><span>{r.me && !r.s ? 'ยังไม่ส่ง' : r.s}</span></li>)}</ol>
        <p className="ld-medals">{[1, 2, 3].map((p) => <span key={p} data-on={me.p >= p ? 1 : undefined} data-m={p}>{PLACE[p]}<b>{NEED[p]}</b></span>)}</p>
        <h3 className="ld-h">Enter<small>เลือกสิ่งที่จะส่ง</small></h3>{list.length ? <div className="ld-tiles" data-testid="fair-list">{list.map((e) => <button key={e.id} type="button" onClick={() => enter(e)} data-testid={`fair-${e.id}`}>{e.pic}<b>{e.th}</b><small>{e.sub}</small></button>)}</div> : <p className="wk-note">{EMPTY[kind]}</p>}</>}
    <h3 className="ld-h">Rosettes<small>โบว์รางวัลจากเหรียญทอง</small></h3><div className="ld-rosettes">{KINDS.map((k) => <span key={k}><Rosette k={k} dim={!(L.n[`fair:${k}`] > 0) || (still && k === kind && res.won.some((w) => w.first))} /><small>{FAIR[k].th.replace('ประกวด', '')}{L.n[`fair:${k}`] > 1 ? ` ×${L.n[`fair:${k}`]}` : ''}</small></span>)}</div>
    <p className="wk-note">ส่งได้ไม่จำกัดครั้ง นับคะแนนสูงสุดของวัน เหรียญแต่ละระดับรับของได้วันละครั้ง ทองครบทั้ง 4 ประเภทได้ตู้โบว์รางวัลไปวางบนที่ดิน พรุ่งนี้{FAIR[next].th}</p></div>
}
