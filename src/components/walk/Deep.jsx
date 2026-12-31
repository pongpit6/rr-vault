/** The pages of the deeper hunt: what a track tells, the tablet of the old stones, an evening at the fire, the hunter's log. Rules: lib/walk/quarry.js, ruins.js, fireside.js, deep.js. */
import { useState } from 'react'
import { MAPS as LANDS, MON_BY_ID } from '../../lib/farmData'
import { MAPS } from '../../lib/walk/lands'
import * as FT from '../../lib/walk/fight'
import { QUARRY, mapsOfLand, quarryOf, trail, trailOf } from '../../lib/walk/quarry'
import { PAGES, RUINS, SIGN, riddle } from '../../lib/walk/ruins'
import { EACH, FRIENDS, STEPS, TALK_BY_ID, trustOf } from '../../lib/walk/fireside'
import { brainOf } from '../../lib/walk/mons'
import { BRAINS } from '../../lib/walk/mons'
import { SHORT } from '../../lib/walk/need'
import { sitSheet } from '../../lib/heroStage'
import { todayBkk } from '../../lib/bkkDate'
import { sfx } from '../../lib/sfx'
import { EL_ICON, SkillIcon } from './bits'
import { Face, TH } from './face'

const Pic = ({ k, w = 72 }) => <img src={`./sprites/${k}.png`} alt="" style={{ width: w, imageRendering: 'pixelated' }} />
/** what hurts a kind, in words and small pictures */
export function weakOf(mon) { const o = FT.foe(mon, 0, 1, 1); return { o, l: [o.wp && [4, 'ดาบและธนู'], o.wm && [10, 'เวท'], o.el && [EL_ICON[o.el], `ธาตุ${FT.EL[o.el]}`]].filter(Boolean) } }
const SIGHT = ['qr_paws', 'qr_claws', 'qr_tornbush'], FOUND = ['รอยเท้าใหม่', 'รอยเล็บบนตอไม้', 'พุ่มไม้หัก มีขนติดอยู่']

/** a track: three of them tell who it is, what hurts it, how it fights and where it lies */
export function Track({ t, onFollow }) {
  const { q } = t, M = MON_BY_ID[q.mon], w = weakOf(q.mon), T = trail(t.land, todayBkk()), to = t.clue < 2 ? T.clues[t.clue + 1].map : T.lair.map, B = BRAINS[brainOf(q.mon)]
  return <div className="dp-track" data-testid="deep-track"><div className="dp-scene"><Pic k={SIGHT[t.clue]} w={110} /></div>
    <p className="wk-say">{t.clue === 0 ? <><b>{FOUND[0]}</b> ใหญ่กว่า{M.name}ทั่วไปเกือบเท่าตัว คนแถวนี้เรียกมันว่า <b>{q.th}</b> {q.tale}</> : t.clue === 1 ? <><b>{FOUND[1]}</b> ฟินลูบแล้วพยักหน้า รอยนี้บอกว่ามันกลัวอะไร</> : <><b>{FOUND[2]}</b> ยังอุ่นอยู่เลย มันอยู่ไม่ไกลแล้ว และนิสัยมันก็ชัดขึ้น</>}</p>
    {t.clue === 1 && <p className="dp-know">แพ้ {w.l.length ? w.l.map(([i, th]) => <span key={th}><SkillIcon id={i} size={24} />{th}</span>) : <span>ไม่มีจุดอ่อนชัด ต้องอ่านท่าให้ดี</span>}</p>}{t.clue === 2 && <p className="dp-know"><span>{B.th}</span>{B.txt}</p>}
    <ol className="dp-steps">{[0, 1, 2, 3].map((i) => <li key={i} data-on={i <= t.clue ? 1 : undefined}>{i < 3 ? `รอยที่ ${i + 1}` : 'รังของมัน'}</li>)}</ol>
    <button type="button" className="wk-go wide" onClick={() => onFollow(to)} data-testid="track-follow">{t.clue < 2 ? `ตามไปที่${MAPS[to].th}` : 'ย่องไปที่รัง'}</button><p className="wk-note">รู้ครบแล้ว ในไฟต์จะเห็นท่าต่อไปของมันทุกท่า</p></div>
}
/** the tablet, and once the gate is open the page behind it */
export function Tablet({ land, open, seq, pages }) {
  const r = riddle(land, todayBkk())
  return <div data-testid="deep-tablet">{open ? <p className="wk-say">ประตูเปิดแล้ววันนี้ พรุ่งนี้หินจะสลับลำดับใหม่</p> : <><p className="wk-say">ตัวอักษรเก่าบนแผ่นหินบอกว่า</p><ul className="dp-lines">{r.lines.map((l) => <li key={l}>{l}</li>)}</ul><div className="dp-signs">{[0, 1, 2, 3].map((i) => <span key={i} data-on={seq[i] ? 1 : undefined}>{seq[i] ? <Pic k={`qr_gl_${seq[i]}1`} w={40} /> : i + 1}<small>{seq[i] ? SIGN[seq[i]] : ''}</small></span>)}</div><p className="wk-note">เดินไปแตะหินทั้งสี่ตามลำดับ แตะผิดก็แค่เริ่มใหม่</p></>}{pages > 0 && <Story land={land} n={pages} />}</div>
}
export function Story({ land, n, last = false }) { const l = PAGES[land].slice(0, n), s = last ? l.slice(-1) : l; return <div className="dp-story">{s.map((p, i) => <blockquote key={p}><small>หน้า {last ? n : i + 1} จาก {PAGES[land].length}</small>{p}</blockquote>)}</div> }
/** one of them by the fire (five pictures of breathing) */
const Sit = ({ id, side, on }) => <i aria-hidden="true" className={`s ${side}`} data-on={on ? 1 : undefined} style={{ backgroundImage: `url(./sprites/${sitSheet(id)}.png)` }} />
/** an evening: line by line, then his answer */
export function Evening({ id, onDone }) {
  const t = TALK_BY_ID[id], [i, setI] = useState(0), [said, setSaid] = useState(null), l = said != null ? [['knight', t.picks[said][0]], t.picks[said][1]] : t.lines, [j, setJ] = useState(0), k = said != null ? j : i, [who, tx] = l[k], ask = said == null && i === t.lines.length - 1, end = said != null && j === 1
  const next = () => { sfx('tap'); if (said != null) setJ(1); else setI(i + 1) }
  return <div className="dp-night" data-testid="deep-evening"><h3>{t.title}</h3><div className="dp-fire"><Sit id={t.who} side="a" on={who === t.who} /><img className="f" src="./sprites/wk_fire1.png" alt="" /><Sit id="hero" side="b" on={who === 'knight'} /></div>
    <p className="dp-word" data-side={who === 'knight' ? 'b' : 'a'}><b>{TH[who]}</b>{tx}</p>
    {ask ? <div className="dp-picks">{t.picks.map(([a], q) => <button key={a} type="button" onClick={() => { sfx('ding'); setSaid(q); setJ(0) }} data-testid={`evening-${q}`}>{a}</button>)}</div> : end ? <button type="button" className="wk-go wide" onClick={() => onDone(true)} data-testid="evening-end">นั่งดูไฟต่ออีกหน่อย</button> : <button type="button" className="wk-go wide alt" onClick={next} data-testid="evening-next">ฟังต่อ</button>}</div>
}
export function Friends({ farm }) { return <div className="dp-friends">{FRIENDS.map((w) => { const n = Math.floor(farm.walk?.bd?.[w] || 0), t = trustOf(farm, w), nx = STEPS.find((s) => s > n); return <div key={w}><Face id={w} size={34} /><span><b>{TH[w]}</b><small>{'●'.repeat(n)}{'○'.repeat(EACH - n)}</small><small>ท่าประสานแรงขึ้น {t * 5}%{nx ? ` คุยอีก ${nx - n} คืนได้ ${(t + 1) * 5}%` : ''}</small></span></div> })}</div> }
/** the hunter's log: the quarry of every land today, all names, the pages of the old stones, the friends */
export function Log({ rpg, open, onAim }) {
  const [tab, setTab] = useState('q'), f = rpg.farm, day = todayBkk(), names = f.walk?.qn || {}, all = Object.keys(names).length
  return <div data-testid="deep-log"><nav className="ld-tabs">{[['q', 'เหยื่อหมายหัว'], ['r', 'ซากหินเก่า'], ['f', 'เพื่อนร่วมทาง']].map(([k, th]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => { sfx('tap'); setTab(k) }} data-testid={`log-${k}`}>{th}</button>)}</nav>
    {tab === 'q' && <><p className="wk-note">ทุกดินแดนมีวันละตัว รอยแรกอยู่แมพแรกของดินแดน ตามครบ 3 รอยแล้วจึงเจอรัง ล้มแล้วได้เมล็ดของดินแดนนั้นกับของใช้ รู้จักแล้ว {all} จาก {QUARRY.length}</p><div className="dp-log">{LANDS.map((L) => { const lock = !open(L.id).ok, q = quarryOf(L.id, day), n = trailOf(f, L.id, day), l = QUARRY.filter((x) => x.land === L.id), first = mapsOfLand(L.id)[Math.min(2, n)]; return <section key={L.id} data-off={lock ? 1 : undefined} data-testid={`log-${L.id}`}><div>{n > 0 ? <img src={`./sprites/mon_${q.mon}.png`} alt="" width="52" height="52" /> : <Pic k="qr_paws" w={46} />}<span><b>{n > 0 ? q.th : 'ยังไม่รู้ว่าเป็นตัวอะไร'}</b><small>{SHORT[L.id]} {lock ? 'ยังไม่เปิด' : n > 3 ? 'ล้มแล้ววันนี้' : `ตามรอยแล้ว ${n}/3`}</small></span>{!lock && n < 4 && <button type="button" className="wk-go" onClick={() => { const T = trail(L.id, day), at = n < 3 ? T.clues[n] : T.lair; onAim({ map: at.map, x: at.at[0], y: at.at[1] }) }} data-testid={`aim-${L.id}`}>นำทาง</button>}</div><p>{l.map((x) => <i key={x.id} data-on={names[x.id] ? 1 : undefined}>{names[x.id] ? `${x.th}${names[x.id] > 1 ? ` ×${names[x.id]}` : ''}` : '???'}</i>)}</p>{lock ? null : <small className="at">{n > 3 ? 'พรุ่งนี้มีตัวใหม่' : `ต่อไปที่${MAPS[first].th}`}</small>}</section> })}</div></>}
    {tab === 'r' && <><p className="wk-note">ทุกดินแดนมีประตูหินหนึ่งบาน อ่านแผ่นหินแล้วแตะหินสี่ก้อนให้ถูกลำดับ เปิดได้วันละครั้ง ครั้งแรก ๆ ได้เรื่องเล่าเก่าของดินแดนนั้นด้วย</p><div className="dp-log">{Object.entries(RUINS).map(([map, r]) => { const lock = !open(r.land).ok, done = f.walk?.ru?.[r.land] === day, n = Math.floor(f.walk?.rn?.[r.land] || 0); return <section key={map} data-off={lock ? 1 : undefined}><div><Pic k="qr_ruingate" w={56} /><span><b>{SHORT[r.land]}</b><small>{lock ? 'ยังไม่เปิด' : done ? 'เปิดแล้ววันนี้' : `อยู่ที่${MAPS[map].th}`} เรื่องเล่า {n}/3</small></span>{!lock && !done && <button type="button" className="wk-go" onClick={() => onAim({ map, x: r.x, y: r.y + 3 })} data-testid={`aimruin-${r.land}`}>นำทาง</button>}</div>{n > 0 && <Story land={r.land} n={n} />}</section> })}</div></>}
    {tab === 'f' && <><p className="wk-note">พักข้างกองไฟที่ติดอยู่ แล้วนั่งคุยได้คนละเรื่องต่อวัน ยิ่งรู้จักกัน ท่าประสานยิ่งแรง</p><Friends farm={f} /></>}</div>
}
