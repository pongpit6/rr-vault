/** Who lives on his land: the page of a stable, of the pond, of the monster den, of the barracks, and what the soldiers did while he was away. LandPlay.jsx shows them; every deed goes through `act`. */
import { useState } from 'react'
import * as LD from '../../lib/land/land'
import { BEASTS, DEN, GOODS, ROOM, YARD, beastNow, denOf, herdOf, nameFor, pondNow, yardOf } from '../../lib/land/herd'
import { JOBS, ROOMS, crewOf, roomsOf } from '../../lib/land/crew'
import { CROPS, span } from '../../lib/land/crops'
import { FISH_SP } from '../../lib/herbFish'
import { SHADOWS, SHADOW_BY_ID, MON_BY_ID } from '../../lib/farm'
import { inTank, morphOf } from '../../lib/aqua'
import { heartsOf as bondHearts, lvOf } from '../../lib/ring'
import { todayBkk } from '../../lib/bkkDate'
import { sfx } from '../../lib/sfx'
import ItemIcon from '../ItemIcon'
import { FishPic } from '../aqua/Pic'
import { BEAST_PIC } from './art'
import { Good, nameOf } from './bits'

/** an animal as it stands on the land */
export function Beast({ k, size = 52, f = 0, dim }) { const [n, w, h] = BEAST_PIC[k], s = size / w, N = k === 'hen' || k === 'sheep' ? 4 : 5; return <i aria-hidden="true" style={{ display: 'inline-block', flex: 'none', width: size, height: Math.round(h * s), backgroundImage: `url(./sprites/${n}.png)`, backgroundSize: `${w * N * s}px ${h * s}px`, backgroundPosition: `${-Math.min(f, N - 1) * w * s}px 0`, imageRendering: 'pixelated', ...(dim ? { filter: 'brightness(0) opacity(.3)' } : {}) }} /> }
const Hearts = ({ n }) => <small className="ld-hearts" aria-label={`หัวใจ ${n} จาก 5`}>{'♥'.repeat(n)}<i>{'♥'.repeat(5 - n)}</i></small>

/** where feed comes from: fibre of the bag, vegetables and herbs he has most of */
function Feed({ L, farm, act }) {
  const fib = farm.bag?.fiber || 0, l = CROPS.map((c) => [c.id, c.herb ? farm.herb?.inv?.[c.id] || 0 : L.g[c.id] || 0]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 5)
  return <><h3 className="ld-h">Feed<small>อาหารสัตว์ มี {L.g.feed || 0} ถุง</small></h3><div className="ld-chips">{fib > 0 && <button type="button" onClick={() => act([{ k: 'mash', s: 'fiber', n: Math.min(5, fib) }], 'rustle')} data-testid="mash-fiber"><ItemIcon k="fiber" size={26} /><span>ใยพืช {Math.min(5, fib)}<b>ได้ {Math.min(5, fib)}</b></span></button>}
    {l.map(([k, n]) => { const q = Math.min(3, n); return <button key={k} type="button" onClick={() => act([{ k: 'mash', s: k, n: q }], 'rustle')} data-testid={`mash-${k}`}><Good k={k} size={26} /><span>{nameOf(k)} {q}<b>ได้ {q * 2}</b></span></button> })}{!fib && !l.length && <p className="wk-note">ทำอาหารสัตว์จากใยพืช ผัก หรือสมุนไพร ถางหญ้าก่อนก็ได้ใยพืช</p>}</div></>
}
export function Stable({ home, L, farm, purse, act, now }) {
  const herd = herdOf(L, home), kinds = BEASTS.filter((b) => b.home === home), n = LD.picked(L), st = herd.map(([id, a]) => [id, a, beastNow(a, now)]), ripe = st.filter(([, , s]) => s.ready), hungry = st.filter(([, , s]) => s.hungry), love = st.filter(([, , s]) => s.love), feed = L.g.feed || 0
  const gather = (l) => l.map(([id]) => ({ k: 'gather', id })), give = (l) => l.slice(0, feed).map(([id]) => ({ k: 'feed', id }))
  return <div data-testid={`land-${home}`}>
    {herd.length > 0 && <div className="ld-row3"><button type="button" className="wk-go" disabled={!ripe.length} onClick={() => act(gather(ripe), 'pickup')} data-testid="gather-all">เก็บทั้งหมด {ripe.length || ''}</button><button type="button" className="wk-go alt" disabled={!hungry.length || !feed} onClick={() => act(give(hungry), 'rustle')} data-testid="feed-all">ให้อาหาร {hungry.length || ''}</button><button type="button" className="wk-go alt" disabled={!love.length} onClick={() => act(love.map(([id]) => ({ k: 'stroke', id })), 'purr')} data-testid="stroke-all">ลูบ {love.length || ''}</button></div>}
    <div className="ld-list">{st.map(([id, a, s]) => <div key={id} className="ld-dish" data-testid={`beast-${id}`}><Beast k={a.k} size={54} f={s.hungry ? 3 : 0} /><span><b>{a.nm || s.K.th}<Hearts n={s.hearts} /></b><small>{s.ready ? `${GOODS[s.K.good].th}พร้อมเก็บ` : s.hungry ? 'หิวอยู่ กินแล้วเริ่มให้ผลผลิต' : `อีก ${span(s.left)} ได้${GOODS[s.K.good].th}`}</small></span><div className="ld-go">{s.ready ? <button type="button" className="wk-go" onClick={() => act([{ k: 'gather', id }], 'pickup')} data-testid={`gather-${id}`}>เก็บ</button> : s.hungry ? <button type="button" className="wk-go" disabled={!feed} onClick={() => act([{ k: 'feed', id }], 'rustle')} data-testid={`feed-${id}`}>ให้อาหาร</button> : <button type="button" className="wk-go alt" disabled={!s.love} onClick={() => act([{ k: 'stroke', id }], 'purr')} data-testid={`stroke-${id}`}>{s.love ? 'ลูบ' : 'ลูบแล้ว'}</button>}</div></div>)}</div>
    <h3 className="ld-h">New Animals<small>รับมาเลี้ยง {herd.length}/{ROOM}</small></h3><div className="ld-list">{kinds.map((b) => <div key={b.id} className="ld-dish"><Beast k={b.id} size={54} /><span><b>{b.th}</b><small>ให้{GOODS[b.good].th}ทุก {span(b.ms)} หลังกินอาหาร</small>{n < b.at && <small className="lock">เปิดเมื่อเก็บผักและสมุนไพรรวม {b.at} ชิ้น ตอนนี้ {n}</small>}</span><div className="ld-go"><button type="button" className="wk-go" disabled={n < b.at || herd.length >= ROOM || purse < b.fiat} onClick={() => act([{ k: 'beast', s: b.id, id: `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, nm: nameFor(L, b.id) }], 'perfect')} data-testid={`buy-${b.id}`}>{b.fiat} FIAT</button></div></div>)}</div>
    <Feed L={L} farm={farm} act={act} />
    {home === 'barn' && <><h3 className="ld-h">Weave<small>ทอผ้า</small></h3><div className="ld-dish" data-off={(L.g.wool || 0) >= 2 ? undefined : 1}><Good k="wool" size={38} /><span><b>ขนแกะ 2 ก้อน ได้ผ้า 1 ผืน<em>มี {L.g.wool || 0}</em></b><small>ผ้าใช้คราฟและตัดชุดในเมือง</small></span><div className="ld-go"><button type="button" className="wk-go" disabled={(L.g.wool || 0) < 2} onClick={() => act([{ k: 'weave', n: 1 }], 'build')} data-testid="weave">ทอ</button>{L.g.wool >= 4 && <button type="button" className="wk-go alt" onClick={() => act([{ k: 'weave', n: Math.floor(L.g.wool / 2) }], 'build')}>×{Math.floor(L.g.wool / 2)}</button>}</div></div></>}
    <p className="wk-note">แตะตัวสัตว์บนที่ดินได้เลย หัวใจเพิ่มเมื่อคุณเก็บเองหรือลูบ ยิ่งหัวใจมากยิ่งได้ครั้งละหลายชิ้น ลืมให้อาหารก็ไม่เป็นไร แค่ยังไม่ให้ผลผลิต</p></div>
}
export function Pond({ rpg, L, farm, act, now }) {
  const pd = { fish: {}, ...farm.pond }, yard = yardOf(pd), tank = inTank({ ...pd, yard: {} }), box = Object.keys(pd.fish).filter((u) => !pd.yard?.[u] && !tank.has(u)), w = pondNow(L, pd, now), feed = L.g.feed || 0, cell = (u, on) => { const x = pd.fish[u]; return <button key={u} type="button" onClick={() => rpg.landYard(u, on)} data-testid={`${on ? 'box' : 'yard'}-${u}`}><FishPic sp={x.sp} m={morphOf(x)} size={62} /><small>{FISH_SP[x.sp].name}</small></button> }
  return <div data-testid="land-pond"><div className="ld-dish"><img src="./sprites/ld_pond.png" alt="" width="80" height="42" /><span><b>{w.n ? `ปลา ${w.n} ตัวว่ายอยู่` : 'ยังไม่มีปลา'}</b><small>{!w.n ? 'เลือกปลาจากกล่องด้านล่างมาปล่อย' : w.ready ? `ตักปลาสดได้ ${w.gives} ชิ้น` : w.hungry ? `ให้อาหาร ${w.eats} ถุง แล้วได้ปลาสด ${w.gives} ชิ้นใน 2 ชม.` : `อีก ${span(w.left)} ตักปลาสดได้ ${w.gives} ชิ้น`}</small></span><div className="ld-go">{w.ready ? <button type="button" className="wk-go" onClick={() => act([{ k: 'scoop' }], 'splash')} data-testid="pond-scoop">ตัก</button> : <button type="button" className="wk-go" disabled={!w.n || !w.hungry || feed < w.eats} onClick={() => act([{ k: 'pondfeed' }], 'splash')} data-testid="pond-feed">ให้อาหาร</button>}</div></div>
    <h3 className="ld-h">In the Pond<small>ในบ่อ {yard.length}/{YARD} แตะเพื่อย้ายกลับกล่อง</small></h3><div className="ld-fishes">{yard.map((u) => cell(u, false))}{!yard.length && <p className="wk-note">บ่อว่างอยู่</p>}</div>
    <h3 className="ld-h">Fish Box<small>ในกล่อง {box.length} แตะเพื่อปล่อยลงบ่อ</small></h3><div className="ld-fishes">{box.slice(0, 60).map((u) => cell(u, true))}{!box.length && <p className="wk-note">ปลาที่ตกได้ชนิดใหม่ หรือกดเก็บไว้ จะมาอยู่ในกล่อง</p>}</div>
    <Feed L={L} farm={farm} act={act} /><p className="wk-note">ปลาในบ่อไม่หายและไม่ถูกกิน ปลาสดคือลูกปลาที่เพิ่มขึ้นมา ปลาที่อยู่ในตู้แล้วต้องย้ายออกจากตู้ก่อน</p></div>
}
export function Den({ L, farm, act }) {
  const ring = farm.ring || {}, on = denOf(L, ring), own = Object.keys(ring.own || {}).filter((id) => MON_BY_ID[id]).sort((a, b) => on.includes(b) - on.includes(a) || (ring.own[b].bond || 0) - (ring.own[a].bond || 0)), day = todayBkk(), feed = L.g.feed || 0
  return <div data-testid="land-den"><div className="ld-list">{own.map((id) => { const o = ring.own[id], h = bondHearts(o.bond || 0), here = on.includes(id), done = L.d[id]?.d === day; return <div key={id} className="ld-dish" data-testid={`den-${id}`}><img src={`./sprites/mon_${id}${o.glow ? '_glow' : ''}.png`} alt="" width="52" height="52" /><span><b>{o.nm || MON_BY_ID[id].name}<Hearts n={h} /></b><small>Lv {lvOf(o.xp).lv}{here ? (done ? ' วันนี้ดูแลแล้ว' : ' ดูแลวันนี้ ความผูกพัน +3') : ''}</small></span><div className="ld-go">{here && <button type="button" className="wk-go" disabled={done || !feed} onClick={() => act([{ k: 'pat', s: id, d: day }], 'purr')} data-testid={`pat-${id}`}>{done ? 'ดูแลแล้ว' : 'ดูแล'}</button>}<button type="button" className="wk-go alt" disabled={!here && on.length >= DEN} onClick={() => act([{ k: 'den', s: id }], here ? 'close' : 'open')} data-testid={`denon-${id}`}>{here ? 'กลับ' : 'ชวนมาอยู่'}</button></div></div> })}{!own.length && <p className="wk-say">ยังไม่มีมอนในทีม ไปชวนมอนที่เคยชนะที่ Monster Arena ก่อน แล้วพามาอยู่ที่นี่</p>}</div>
    <Feed L={L} farm={farm} act={act} /><p className="wk-note">อยู่ได้พร้อมกัน {DEN} ตัว ดูแลวันละครั้ง ใช้อาหาร 1 ถุง หัวใจใน Monster Arena เพิ่มตาม ยิ่งหัวใจมากยิ่งสู้เก่งขึ้น</p></div>
}
export function Barracks({ rpg, L, farm, act, did }) {
  const idle = rpg.landIdle(), rooms = roomsOf(L), crew = crewOf(L, idle), own = SHADOWS.filter((s) => (farm.shadows || {})[s.id]).sort((a, b) => !!idle(b.id) - !!idle(a.id)), worn = new Set(farm.shadowWorn || [])
  return <div data-testid="land-barracks"><p className="ld-quota"><span>ที่พัก <b>{crew.length}/{rooms}</b> คน{rooms < ROOMS[3] ? ' ต่อเติมบ้านแล้วรับได้มากขึ้น' : ''}</span></p>
    <div className="ld-list">{own.map((s) => { const free = idle(s.id), j = L.s[s.id]?.j || '', busy = crew.some(([id]) => id === s.id); return <div key={s.id} className="ld-soldier" data-off={free ? undefined : 1} data-testid={`crew-${s.id}`}><i className="pic" aria-hidden="true" style={{ backgroundImage: `url(./sprites/${s.id}_idle.png)` }} /><div><b>{s.name}</b><small>{!free ? (worn.has(s.id) ? 'อยู่ในทีมล่า ถอดออกจากช่องก่อน' : 'ออกภารกิจอยู่') : busy ? JOBS[j].what : 'ว่างอยู่'}</small>{free && <nav>{Object.entries(JOBS).map(([k, J]) => <button key={k} type="button" aria-pressed={busy && j === k} disabled={!busy && crew.length >= rooms} onClick={() => act([{ k: 'crew', s: s.id, j: busy && j === k ? '' : k }], 'tap')} data-testid={`job-${s.id}-${k}`}>{J.th}</button>)}</nav>}</div></div> })}{!own.length && <p className="wk-say">ยังไม่มีทหารเงา รับเข้าทีมได้ที่ร้านค้าในเมือง</p>}</div>
    <button type="button" role="switch" aria-checked={!!L.sb?.on} className="ld-magic" onClick={() => act([{ k: 'crewbuy', on: !L.sb?.on }], 'tap')} data-testid="crew-buy"><Good k="radish" size={26} /><span className="tx"><b>ให้ซื้อเมล็ดเอง</b><small>เมล็ดหมดแล้วซื้อชนิดเดิมมาหว่านต่อ จ่ายด้วย FIAT ในเกม</small></span><i>{L.sb?.on ? 'เปิด' : 'ปิด'}</i></button>
    {did && <><h3 className="ld-h">Today<small>งานล่าสุดที่ทำให้</small></h3><Done sum={did} /></>}
    <p className="wk-note">ทำงานคนละหนึ่งอย่างทุก 45 วินาที แม้คุณไม่อยู่ สูงสุดครั้งละ 8 ชม. ทหารไม่ได้ดูแลต้นไม้ให้ มือของคุณจึงได้คุณภาพดีกว่า</p></div>
}
/** what a shift brought */
export function Done({ sum }) {
  const g = Object.entries(sum.goods).sort((a, b) => b[1] - a[1]), rest = [['water', 'รดน้ำ', 'ครั้ง'], ['plant', 'หว่าน', 'แปลง'], ['feed', 'ให้อาหาร', 'ครั้ง'], ['clear', 'ถางที่', 'จุด'], ['gift', 'เก็บของตก', 'ชิ้น']].filter(([k]) => sum[k])
  return <div data-testid="crew-done">{g.length > 0 && <div className="ld-grid">{g.map(([k, n]) => <span key={k}><Good k={k} size={40} /><b>{n}</b><small>{nameOf(k)}</small></span>)}</div>}{rest.length > 0 && <p className="ld-quota s">{rest.map(([k, th, u]) => <span key={k}>{th} <b>{sum[k]}</b> {u}</span>)}</p>}</div>
}
export function Away({ sum, crew, onClose }) {
  const [on] = useState(crew); return <div data-testid="land-away"><div className="ld-crewline">{on.map((id) => <i key={id} className="pic" aria-hidden="true" title={SHADOW_BY_ID[id]?.name} style={{ backgroundImage: `url(./sprites/${id}_idle.png)` }} />)}</div><p className="wk-say">ทหารเงาทำงานให้ตอนคุณไม่อยู่ ของอยู่ในตะกร้าแล้ว</p><Done sum={sum} /><button type="button" className="wk-go wide" onClick={() => { sfx('tap'); onClose() }} data-testid="away-ok">ขอบใจทุกคน</button></div>
}
export const addUp = (a, b) => { const o = { ...a, goods: { ...a.goods } }; for (const [k, n] of Object.entries(b.goods)) o.goods[k] = (o.goods[k] || 0) + n; for (const k of ['water', 'plant', 'feed', 'clear', 'gift']) o[k] = (a[k] || 0) + (b[k] || 0); return o }
