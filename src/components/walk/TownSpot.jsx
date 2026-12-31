/** What the town of the walk offers on the spot: his plots and buildings, the hall with the growth of the town, and the places of play. Rules and prices are those of the Town pages (lib/rpg.js). */
import { useState } from 'react'
import { BUILDINGS, HALL, LAND, LAND_MAX, LEVEL_REQ } from '../../lib/town'
import { openOf } from '../../lib/gameMap'
import { GAME_NAME, ACT_NAME, ACT_LINE } from '../../lib/gameNames'
import { actState, isHot } from '../../lib/actState'
import { useDgOwner } from '../DigitalGateTile'
import { landNow } from '../arcade/Play'
import { PLACES, PLAY_WITH } from '../../lib/walk/town'
import { Emo } from '../px'
import { sfx } from '../../lib/sfx'

const Pic = ({ k, w = 96, dim }) => <img src={`./sprites/${k}.png`} alt="" style={{ maxWidth: w, maxHeight: w, imageRendering: 'pixelated', filter: dim ? 'grayscale(1) brightness(.75)' : undefined }} />
const cost = (p) => [p.fiat ? `${p.fiat.toLocaleString()} FIAT` : null, p.gold ? `${p.gold} GOLD` : null].filter(Boolean).join(' + ') || 'ฟรี'
const short = (rpg, p) => [p.fiat > rpg.wallet.fiat ? `ขาด ${(p.fiat - rpg.wallet.fiat).toLocaleString()} FIAT` : null, p.gold > rpg.wallet.gold ? `ขาด ${p.gold - rpg.wallet.gold} GOLD` : null].filter(Boolean).join(' ')
export const pictureOf = (type, lv) => `wb_${type}_${lv}`

/** a plot: what stands there and its next level, or what can be built */
export function Plot({ rpg, i, onDone }) {
  const T = rpg.town, b = T.plots[i], ask = (ok, what) => { if (!ok) { sfx('error'); return } onDone(what) }
  if (b) {
    const B = BUILDINGS[b.type], top = b.lv >= 3, p = top ? null : rpg.buildPrice(b.type, b.lv + 1), lr = LEVEL_REQ[b.type]?.[b.lv + 1], no = top ? null : lr && !lr.req(rpg.habits) ? lr.text : short(rpg, p)
    return <div className="tw-plot"><div className="tw-pair"><figure><Pic k={pictureOf(b.type, b.lv)} /><figcaption><b>Lv {b.lv}</b>{B.perkText(B.perk[b.lv - 1])}</figcaption></figure>{!top && <><i aria-hidden="true">▶</i><figure><Pic k={pictureOf(b.type, b.lv + 1)} dim={!!no} /><figcaption><b>Lv {b.lv + 1}</b>{B.perkText(B.perk[b.lv])}</figcaption></figure></>}</div>
      {top ? <p className="wk-note">ระดับสูงสุดแล้ว</p> : <button type="button" className="wk-go wide" disabled={!!no} onClick={() => ask(rpg.upgrade(i), { i, up: 1 })} data-testid="plot-up">อัปเกรดเป็น Lv {b.lv + 1}<i>{no || cost(p)}</i></button>}</div>
  }
  const list = Object.entries(BUILDINGS).map(([k, B]) => { const p = rpg.buildPrice(k, 1), full = T.count(k) >= B.max; return { k, B, p, no: full ? 'สร้างครบแล้ว' : B.req && !B.req(rpg.habits) ? B.reqText : short(rpg, p), full } }).sort((a, z) => !!a.full - !!z.full || !!a.no - !!z.no || a.p.fiat - z.p.fiat)
  return <div className="tw-list">{list.map(({ k, B, p, no }) => <div key={k} className="tw-row" data-no={no ? 1 : undefined}><span><Pic k={pictureOf(k, 1)} w={64} dim={!!no} /></span><div><b>{B.name}</b><small>{B.perkText(B.perk[0])}</small></div><button type="button" className="wk-go" disabled={!!no} onClick={() => ask(rpg.build(i, k), { i })} data-testid={`plot-build-${k}`}>{no ? no : <>สร้าง<i>{cost(p)}</i></>}</button></div>)}</div>
}

/** the hall: the town grows from here, more plots, the income of the days */
export function Hall({ rpg, look, onLand, onDone }) {
  const T = rpg.town, lv = T.landLv, nx = lv < LAND_MAX ? LAND[lv + 1] : null, p = rpg.landPrice(), no = p && short(rpg, p), h = T.town.hall, hp = rpg.hallPrice(), hno = hp && short(rpg, hp), [got, setGot] = useState(null)
  return <div className="tw-hall">
    {rpg.collectReady && <button type="button" className="wk-go wide" onClick={() => { const r = rpg.collect(); if (r) { setGot(r); sfx('coin') } }} data-testid="hall-collect">เก็บรายได้เมือง {rpg.collectDays} วัน<i>+{rpg.collectAmount.toLocaleString()} FIAT ยังไม่รวมดอกเบี้ยและค่าจ้าง</i></button>}
    {got && <p className="wk-note">ได้ {got.fiat.toLocaleString()} FIAT จาก {got.days} วัน</p>}
    <section><h3>Land {lv}<small>{T.land.name}</small></h3><div className="tw-pair big"><figure>{look(lv)}<figcaption><b>ตอนนี้</b>รายได้เมือง +{T.land.townPct}%</figcaption></figure>{nx && <><i aria-hidden="true">▶</i><figure>{look(lv + 1)}<figcaption><b>Land {lv + 1}</b>รายได้เมือง +{nx.townPct}%{nx.stamina > T.land.stamina ? ` · Stamina +${nx.stamina}` : ''}</figcaption></figure></>}</div>
      {nx ? <><p className="wk-note">{nx.name} {nx.note}</p><button type="button" className="wk-go wide" disabled={!!no} onClick={() => { if (rpg.upgradeLand()) onLand(lv + 1); else sfx('error') }} data-testid="hall-land">ขยายเมืองเป็น Land {lv + 1}<i>{no || cost(p)}</i></button></> : <p className="wk-note">เมืองโตถึงระดับสูงสุดแล้ว</p>}</section>
    <section><h3>{HALL.name} Lv {h}<small>มี {T.plotCount} แปลง สร้างแล้ว {T.built.length}</small></h3>{hp ? <button type="button" className="wk-go wide alt" disabled={!!hno} onClick={() => { if (rpg.upgradeHall()) onDone({ hall: 1 }); else sfx('error') }} data-testid="hall-up">ขยายศาลากลางเป็น Lv {h + 1} ได้แปลงเพิ่ม {HALL.plots[h] - HALL.plots[h - 1]}<i>{hno || cost(hp)}</i></button> : <p className="wk-note">ศาลากลางใหญ่ที่สุดแล้ว แปลงเพิ่มได้อีกเมื่อดินแดนเลื่อนระดับ</p>}</section>
  </div>
}

const NAME = { swarm: ['Swarm', 'หลบฝูงมอน อยู่ให้รอดราว 2 นาที'], sneak: ['Moonlight Heist', 'ย่องเข้ารังมอน เอาของชาวเมืองคืน'], gate: [ACT_NAME.gate, 'โลกอีกฝั่งของประตู'], fort: [null, 'วางป้อมกันมอนบุก'], brawl: [null, 'ต่อยมอนทีละด่าน'], delve: [null, 'ลงดันเจี้ยนให้ลึกที่สุด'], ride: [null, 'แข่งรถเก็บของ'], pot: [null, 'ต้มยาตามสูตร'], angler: [null, 'สู้กับปลายักษ์'], sky: [null, 'ยิงเงาบนฟ้า'], pinball: [null, 'ดีดลูกเหล็กชนผลึก'], blade: [null, 'ตีดาบตามจังหวะ'], duel: [null, 'เกมการ์ด 3 เลน มี Card Puzzle ข้างใน'], bench: [null, 'ทำของช่วยเล่นเกมกิจกรรม'] }
export const gameName = (id) => NAME[id]?.[0] || GAME_NAME[id] || ACT_NAME[id] || id
const STATED = new Set(['siege', 'boss', 'trail', 'tourney', 'craft', 'board', 'ring'])
export const waits = (farm, l) => l.some((id) => STATED.has(id) && isHot(actState(farm, id)))
/** the games of a place, each with one button */
export function Games({ rpg, list, onPlay }) {
  const own = useDgOwner(), l = list.filter((id) => id !== 'gate' || own)
  return <div className="tw-list">{l.map((id) => { const s = STATED.has(id) ? actState(rpg.farm, id) : null, hot = s && isHot(s); return <div key={id} className="tw-row play" data-hot={hot ? 1 : undefined}><div><b>{gameName(id)}{hot && <em>วันนี้</em>}</b><small>{NAME[id]?.[1] || ACT_LINE[id]}</small>{s?.tx && <small>{s.tx}</small>}</div><button type="button" className="wk-go" onClick={() => { sfx('open'); onPlay(id === 'swarm' ? { swarm: landNow(rpg) } : openOf(id)) }} data-testid={`place-${id}`}>PLAY</button></div> })}{!l.length && <p className="wk-note">แสงในประตูยังนิ่งอยู่ วันนี้ยังเข้าไม่ได้</p>}</div>
}
export function Place({ rpg, id, onPlay }) {
  const p = PLACES.find((x) => x.id === id)
  return <><div className="tw-who">{p.who ? <img src={`./sprites/${p.who[0]}.png`} alt="" /> : <Emo e="it_hammer" size={40} />}<p>{p.say || 'โต๊ะช่างของเราเอง ทำของช่วยเล่นเกมกิจกรรมได้ที่นี่'}</p></div><Games rpg={rpg} list={p.what} onPlay={onPlay} /></>
}
export { PLAY_WITH }
