/* The stage for lib/moments.js. In the game: full screen. On money and habit pages: a small card at the top, no dimming. */
import Turn3D from './Turn3D'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { busyNow, nextMoment, onMoment } from '../lib/moments'
import { motionOn, shake } from '../lib/juice'
import * as fx from '../lib/fx'
import { sfx } from '../lib/sfx'
import { Actor } from './GameScene'
import { Emo, PxIcon } from './px'
import { Icon } from './ui'
import LandReveal, { LAND_MS } from './LandReveal'

const MS = { build: 3000, medal: 2900, level: 2700, rank: 2900, goal: 2900, day: 2700, land: LAND_MS }
const HIT = 1500 // the building stands up at this point of its scene
const spr = (n) => `./sprites/${n}.png`

function MedalIcon({ m, size }) {
  if (m.px && /^(eq_|camp_)/.test(m.px)) return <img src={`./sprites/${m.px.startsWith('eq_') ? 'eq/' : ''}${m.px}.png`} alt="" width={size} height={size} style={{ imageRendering: 'pixelated' }} />
  return m.px ? <PxIcon name={m.px} size={size} /> : m.e ? <Emo e={m.e} size={size} /> : <Icon name={m.icon} size={size * 0.95} />
}

export default function Moments() {
  const [m, setM] = useState(null), box = useRef(null), cur = useRef(null), pullRef = useRef(null)
  useEffect(() => {
    let t
    const pull = () => { clearTimeout(t); if (cur.current) return; if (busyNow()) { t = setTimeout(pull, 700); return } const n = nextMoment(); if (!n || !motionOn().on) return; cur.current = n; setM({ ...n, at: performance.now(), small: !document.body.classList.contains('lq-game') }) }
    const off = onMoment(() => { clearTimeout(t); t = setTimeout(pull, 120) }); pull()
    pullRef.current = pull
    return () => { clearTimeout(t); off() }
  }, [])
  useEffect(() => {
    if (!m) return
    const { full, speed } = motionOn(), ts = [], on = (ms, fn) => ts.push(setTimeout(fn, ms / speed)), at = () => box.current?.querySelector('.mo-core'), big = full && !m.small
    const end = () => { ts.forEach(clearTimeout); cur.current = null; setM(null); setTimeout(() => pullRef.current?.(), 260) }
    if (m.kind === 'build') {
      if (big) for (const k of [420, 780, 1140]) on(k, () => { sfx('clash'); const c = at(); if (!c) return; const r = c.getBoundingClientRect(); fx.spark({ x: r.left + r.width * 0.2, y: r.top + r.height * 0.72 }, { n: 12 }); fx.smoke({ x: r.left + r.width / 2, y: r.bottom - 14 }, { n: 4, spread: r.width * 0.5 }) })
      on(big ? HIT : 60, () => { const c = at(); sfx('boom'); sfx('levelup'); if (!c || !full) return; const r = c.getBoundingClientRect(), p = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; fx.smoke({ x: p.x, y: r.bottom - 10 }, { n: m.small ? 8 : 20, r: 16, spread: r.width }); if (big) { fx.rays(p, { r: 250, n: 16, life: 1400 }); fx.ring(p, { r: 170, life: 520, width: 9 }); shake(box.current, 0.9) } fx.spark(p, { n: big ? 40 : 14, speed: 560 }) })
    } else if (m.kind === 'land' && big) { /* the picture has its own sounds */ } else {
      on(big ? 520 : 140, () => { const c = at(); sfx(m.kind === 'medal' ? 'perfect' : 'levelup'); if (big) sfx('boom'); if (!c || !full) return; const r = c.getBoundingClientRect(), p = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; if (m.kind === 'level' && big) return /* the maiden tells it, nothing is laid over her */; fx.ring(p, { r: m.small ? 60 : 180, life: 520, width: m.small ? 4 : 9 }); fx.spark(p, { n: m.small ? 14 : 44, speed: m.small ? 260 : 620 }); if (big) { fx.rays(p, { r: 280, n: 18, life: 1700 }); shake(box.current, 0.7) } })
      if (big) on(900, () => { const c = at(); if (c) fx.sparkle(c, { n: 14, spread: 110 }) })
    }
    on((big ? MS[m.kind] : 2400) || 2600, end)
    // a tap anywhere ends it at once and still does what it was meant for
    const skip = () => { if (performance.now() - m.at > 350) end() }
    window.addEventListener('pointerdown', skip, true); window.addEventListener('keydown', skip, true)
    return () => { ts.forEach(clearTimeout); window.removeEventListener('pointerdown', skip, true); window.removeEventListener('keydown', skip, true) }
  }, [m])
  if (!m) return null
  const { full, speed } = motionOn(), one = m.items?.[0]
  const core = m.kind === 'build' ? <>
    {m.from && <img className="mo-old" src={spr(m.from)} alt="" />}
    <span className="mo-scaf" aria-hidden><i /><i /><i /><i /><i /></span>
    <img className="mo-new" src={spr(m.to)} alt="" />
  </> : m.kind === 'medal' ? <span className="mo-medal">{!m.small && one?.px ? <Turn3D plain free={false} {...(/^(eq_|camp_)/.test(one.px) ? { src: `./sprites/${one.px.startsWith('eq_') ? 'eq/' : ''}${one.px}.png` } : { px: one.px })} size={96} name={one.name} back={<MedalIcon m={one} size={62} />} testid="mo-turn" /> : <MedalIcon m={one} size={m.small ? 30 : 62} />}</span>
    : m.kind === 'level' ? <>{!m.small && <i className="mo-maiden" style={{ backgroundImage: 'url("./sprites/big/maiden.png")' }} data-testid="mo-maiden" />}<span className="mo-hop"><Actor who="hero" size={m.small ? 50 : 132} /></span><b className="mo-lv num">{m.lv}</b></>
    : m.kind === 'land' ? <img className="mo-landpic" src={spr(`map_${m.map}`)} alt="" /> : m.kind === 'day' ? <span className="mo-hop"><Actor who="hero" size={m.small ? 50 : 132} /></span> : <span className="mo-medal"><MedalIcon m={m} size={m.small ? 30 : 62} /></span>
  const title = { build: m.name, medal: m.items?.length > 1 ? `${m.items.length} ACHIEVEMENTS` : one?.name, level: `LEVEL ${m.lv}!`, rank: m.name, goal: m.name, day: 'PERFECT DAY!', land: m.name }[m.kind]
  const sub = { build: m.sub, medal: m.items?.length > 1 ? m.items.slice(0, 3).map((x) => x.name).join(' · ') : one?.sub, level: m.name, rank: m.sub, goal: m.sub, day: m.sub, land: 'เปิดให้ล่าแล้ว ใครอยู่ในนั้นบ้างนะ' }[m.kind]
  const over = { build: 'BUILD COMPLETE', medal: 'NEW ACHIEVEMENT', level: 'LEVEL UP', rank: 'NEW REALM', goal: 'GOAL REACHED', day: 'วินัยเต็มร้อย', land: 'NEW LAND' }[m.kind]
  return createPortal(
    <div ref={box} className={`moment mk-${m.kind} ${m.small ? 'small' : ''} ${full ? '' : 'calm'}`} style={{ '--ms': `${((m.small ? 2400 : MS[m.kind]) || 2600) / speed}ms` }} role="status" data-testid="moment" data-kind={m.kind}>
      {m.kind === 'build' && !m.small && <><span className="mo-side l"><Actor who="npc_smith" act={full ? 'atk' : 'idle'} size={86} /></span><span className="mo-side r"><Actor who="npc_farmer" size={78} face="left" /></span></>}
      {m.kind === 'land' && !m.small ? <LandReveal map={m.map} calm={!full} /> : <div className="mo-core">{core}</div>}
      <div className="mo-words"><small>{over}</small><b>{title}</b>{sub && <p>{sub}</p>}</div>
    </div>, document.body)
}
