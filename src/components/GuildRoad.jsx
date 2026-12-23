/* The guild board's window: the hall on the left, one road a mission. A team walks out to the flag for the first half of its trip
 * and comes home with its pack for the second. Where it stands is the mission's real progress (lib/activities/board.js). */
import { useEffect, useRef, useState } from 'react'
import * as GB from '../lib/activities/board'
import { MAP_GROUND } from '../lib/depth'
import { motionOn } from '../lib/juice'
import { leftText } from '../lib/bkkDate'
import { Actor } from './GameScene'
import { Emo, EmoText } from './px'

export const spot = (p) => (p < 0.5 ? p * 2 : 2 - p * 2) // 0 = the guild door, 1 = the far end
const Walker = ({ who, size, away, back, pet }) => <span className={pet || back ? 'gr-walk' : 'gr-walk gr-step'}><Actor who={who} size={size} act={back ? 'idle' : 'run'} face={away ? 'right' : 'left'} /></span>
const Cart = ({ size, away }) => <span className="gr-cart" style={{ width: size * 1.25, height: size }}><img src="./sprites/ps_wagon.png" alt="" draggable="false" style={{ transform: away ? 'scaleX(-1)' : undefined }} /></span>
// foragers go on foot; goods and people go by wagon, with their guard walking on the side they are heading for
const Traveller = ({ m, size, away, back }) => m.kind === 'forage' ? <Walker who={m.who || 'pet_fox'} pet size={size} away={away} back={back} />
  : <span className="gr-train" style={{ flexDirection: away ? 'row' : 'row-reverse' }}><Cart size={size} away={away} />{m.who && <Walker who={m.who} size={size * 0.9} away={away} back={back} />}</span>
export default function GuildRoad({ lanes, paid, now, sel, onSel, idle = [], leaving, onEmpty }) {
  const box = useRef(null), [d, setD] = useState({ w: 360, h: 260 })
  useEffect(() => { const el = box.current, on = () => setD({ w: el.clientWidth, h: el.clientHeight }); on(); const o = new ResizeObserver(on); o.observe(el); return () => o.disconnect() }, [])
  const hall = Math.max(66, Math.min(190, d.w * 0.17)), lh = (d.h - 4 * (lanes.length - 1)) / lanes.length, lw = d.w - hall, z = Math.max(30, Math.min(92, lh * 0.62)), gy = Math.max(6, lh * 0.1)
  return <div ref={box} className="gr" data-calm={!motionOn().full || undefined} data-testid="guild-road">
    <div className="gr-hall" style={{ width: hall }}><img src="./sprites/st_guild.png" alt="" draggable="false" />
      <span className="gr-master"><Actor who="npc_guild" size={Math.min(96, hall * 0.72)} /></span>
      {idle.slice(0, d.h > 330 ? 2 : 1).map((id, i) => <span key={id} className="gr-idle" style={{ bottom: `${d.h > 330 ? 19 + i * 5 : 30}%`, left: i % 2 ? '58%' : '6%' }}><Actor who={id} size={Math.min(46, hall * 0.38)} /></span>)}
    </div>
    <div className="gr-lanes">{lanes.map((x, i) => {
      const m = x && !x.v1 ? x : null, S = m && GB.SUBTYPES[m.sub], E = m ? GB.ENVS[m.env] : null, map = E ? E.bg.replace('map_', '') : ['meadow', 'forest', 'desert', 'snow', 'swamp'][i % 5]
      const back = m && GB.isBack(m, now), p = m ? (back ? 1 : GB.progressOf(m, now)) : x?.v1 ? 0.25 : 0, away = p < 0.5, ev = m && GB.openEvent(m, now), L = 4, R = lw < 420 ? 66 : 82, at = (q) => L + (R - L) * spot(q)
      const ih = Math.max(lw * 0.6, lh * 1.25), iw = ih / 0.6, top = lh - gy - (MAP_GROUND[map] / 120) * ih
      return <button key={i} type="button" onClick={() => (m ? onSel(m.id) : !x && onEmpty?.())} data-testid={`gb-lane-${i}`} data-away={m ? (away ? 1 : 0) : undefined} className={`gr-lane ${m && sel === m.id ? 'on' : ''} ${x ? '' : 'empty'}`}>
        <img className="gr-bg" src={`./sprites/map_${map}.png`} alt="" draggable="false" style={{ width: iw, height: ih, top, left: (lw - iw) / 2 }} />
        {m && m.events.map((e) => { const f = Math.min(1, (e.k * m.speed * GB.DAY) / (GB.plannedEnd(m) - m.startAt)), shut = now >= GB.eventWindow(m, e.k)[1]; return <i key={e.k} className="gr-mark" data-s={m.answers[e.k] ? 'done' : shut ? 'auto' : 'wait'} style={{ left: `${at(f)}%`, bottom: gy - 5 }} /> })}
        {x && <img className="gr-flag" src="./sprites/pr_flag_y.png" alt="" draggable="false" style={{ right: 10, bottom: gy, height: z * 0.7 }} />}
        {x && <span className={`gr-team ${leaving === m?.id ? 'go' : ''} ${back ? 'home' : ''}`} style={{ left: `${at(p)}%`, bottom: gy - 3 }}>
          {m ? <Traveller m={m} size={z} away={away} back={back} /> : <EmoText text="🐪" size={z * 0.7} />}
          {(back || (m && !away)) && <b className="gr-pack"><Emo e={back ? '🎁' : '🎒'} size={Math.max(16, z * 0.36)} /></b>}
          {ev && <b className="gr-call">!</b>}
        </span>}
        <span className="gr-fg" data-walk={m && !back ? (away ? 'out' : 'in') : 'no'} style={{ backgroundImage: `url(./sprites/fg_${map}.png)`, height: Math.min(34, gy + 14) }} />
        <span className="gr-label">{i + 1}{i >= paid ? ' ฝึก' : ''}{m ? <> · <EmoText text={`${S.icon} ${E.th}`} size={13} /></> : x?.v1 ? ' · ภารกิจแบบเดิม' : ' · ว่าง'}</span>
        <span className={`gr-state ${back ? 'home' : ev ? 'ev' : ''}`}>{back ? 'กลับแล้ว รับของเลย' : ev ? '! เหตุการณ์' : m ? `${away ? 'ขาไป' : 'ขากลับ'} · ${leftText(GB.plannedEnd(m), now)}` : x ? '' : 'แตะเพื่อเลือกสัญญา'}</span>
      </button> })}</div>
  </div>
}
