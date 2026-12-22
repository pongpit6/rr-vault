/**
 * The two free-play cabinets (owner 22 Dec 2026): ฝูงเงาบุกฟ้า and พินบอลผลึกเวท. Unlimited, honour only: stars and records per map,
 * and a place in the weekly chase. Nothing here pays FIAT, GOLD, tickets or items.
 */
import { useState } from 'react'
import { Emo } from './px'
import ArcadePlay from './arcade/Play'
import { flyLook, starsOf, STARS } from './arcade/flyLook'
import { MAP_BY_ID } from '../lib/farmData'
import { Portrait } from './RpgBits'

const SKY = ['meadow', 'forest', 'mine', 'swamp', 'desert', 'snow', 'volcano', 'shadow'], PIN = ['meadow', 'mine', 'volcano']
const TABLE_TH = { meadow: 'โต๊ะทุ่งหญ้า', mine: 'โต๊ะเหมืองผลึก', volcano: 'โต๊ะภูเขาไฟ' }
const NOTE = { meadow: 'ฝูงเรียงแถว เหมาะเริ่มต้น', forest: 'ฝูงเลื้อยเป็นงู ชอบโฉบ', mine: 'ลำแสงจากหัวหน้า', swamp: 'วงแหวนกระสุน', desert: 'โฉบเร็วและถี่', snow: 'ฝนกระสุน', volcano: 'ยิงหนักทั้งฝูง', shadow: 'ทุกท่ารวมกัน' }
const ONE = 'pin:one'
const readOne = () => { try { return localStorage.getItem(ONE) === '1' } catch { return false } }

function Lobby({ rpg, game, list, nameOf, note, open, extra, optOf }) {
  const rec = rpg.farm?.act?.arcade?.[game] || {}, best = (m) => rec.maps?.[m] || 0
  const firstNew = list.find((m) => open(m, best) && !starsOf(game, best(m))) || list.filter((m) => open(m, best)).at(-1)
  const [pick, setPick] = useState(firstNew), [play, setPlay] = useState(null), m = MAP_BY_ID[pick], boss = m.mons.find((x) => x.kind === 'boss'), st = starsOf(game, best(pick)), next = STARS[game][st]
  return (
    <div className="cab" data-testid={`cab-${game}`}>
      <section className="cab-hero" style={{ backgroundImage: `linear-gradient(#0b122033, #0b1220ee), url(./sprites/map_${pick}.png)` }}>
        <span className="cab-boss"><Portrait sprite={`mon_${boss.id}`} size={84} /></span>
        <div><b>{nameOf(pick)}</b><small>{note(pick)} · หัวหน้า {boss.name}</small><span className="cab-stars">{[0, 1, 2].map((i) => <Emo key={i} e="⭐" size={26} className={i < st ? '' : 'off'} />)}</span>
          <span className="num">{best(pick) ? `สถิติ ${best(pick).toLocaleString()}` : 'ยังไม่มีสถิติ'}{next ? ` · ดาวต่อไปที่ ${next.toLocaleString()}` : ' · ครบสามดาว'}</span></div>
        <button type="button" className="px-btn ready cab-go" onClick={() => setPlay({ seed: `${game}:${pick}:${Date.now() % 1e7}` })} data-testid={`cab-play-${game}`}>▶ เล่นเลย</button>
      </section>
      <div className="cab-maps">{list.map((id) => { const ok = open(id, best), n = starsOf(game, best(id)); return <button key={id} type="button" disabled={!ok} aria-pressed={pick === id} onClick={() => setPick(id)} data-testid={`cab-map-${id}`} style={{ backgroundImage: `linear-gradient(#0b122022, #0b1220dd), url(./sprites/map_${id}.png)` }}><b>{ok ? nameOf(id) : '🔒 ได้ดาวแผนที่ก่อนหน้า'}</b><span>{[0, 1, 2].map((i) => <Emo key={i} e="⭐" size={15} className={i < n ? '' : 'off'} />)}</span></button> })}</div>
      {extra}
      {play && <ArcadePlay key={play.seed} rpg={rpg} game={game} seed={play.seed} opt={{ map: pick, ...(optOf?.() || {}) }} look={flyLook(pick, rpg.pet?.sprite)} practice onDone={() => setPlay(null)} />}
    </div>
  )
}
export function SkyPage({ rpg }) {
  return <Lobby rpg={rpg} game="sky" list={SKY} nameOf={(m) => MAP_BY_ID[m].name} note={(m) => NOTE[m]} open={(m, best) => { const i = SKY.indexOf(m); return i < 3 || starsOf('sky', best(SKY[i - 1])) > 0 }}
    extra={<p className="cab-note">ลากนิ้วเพื่อบิน เขายิงเอง · หัวหน้าฝูงมาทุก 5 คลื่น · เลือกดวงเวทหนึ่งในสามหลังผ่านคลื่น</p>} />
}
export function PinballPage({ rpg }) {
  const [one, setOne] = useState(readOne)
  const flip = () => { setOne(!one); try { localStorage.setItem(ONE, one ? '0' : '1') } catch { /* private window */ } }
  return <Lobby rpg={rpg} game="pinball" list={PIN} nameOf={(m) => TABLE_TH[m]} note={(m) => ({ meadow: 'ปุ่มมอนสามตัว เล่นง่าย', mine: 'ปุ่มมอนสี่ตัว กังหันอยู่ซ้าย', volcano: 'มีคานกลางโต๊ะ เด้งแรง' }[m])} open={() => true} optOf={() => ({ one })}
    extra={<button type="button" className="lq-setup" aria-pressed={one} onClick={flip} data-testid="pin-one"><Emo e={one ? '✅' : '👆'} size={20} /><span>เล่นนิ้วเดียว<small>{one ? 'เปิดอยู่ แตะที่ไหนก็ขยับทั้งสองปีก' : 'ปิดอยู่ แตะครึ่งซ้ายหรือขวาแยกปีก'}</small></span></button>} />
}
