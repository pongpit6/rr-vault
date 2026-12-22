/**
 * Walking an area (V42's field, rebuilt in the LifeQuest style): the hero walks, the partner follows. Collect three
 * light crystals (one floats: jump), dodge or meet the wild ones, talk, do the area's job, then leave by the gate.
 * Touching a wild one starts the battle; jumping over it avoids it. Positions live in refs; React only draws changes.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Actor } from '../GameScene'
import { Mon } from './shared'
import { BACKDROP, FLOOR, CROP } from './scenery'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'
import { motionOn, floatText } from '../../lib/juice'

const W = 1700, GROUND = 0.8, SPEED = 250, HERO0 = 150
const XTAL = [430, 800, 1230], FOE = [620, 1050], NPC_X = 300, JOB_X = 930, GATE_X = 1590

export default function FieldScene({ area, zone, img, partner, npc, foes, beaten, job, jobDone, exit, crystals, setCrystals, startX, onFight, onBump, onTalk, onJob, onExit, onLeave }) {
  const root = useRef(null), worldEl = useRef(null), bgEl = useRef(null), heroEl = useRef(null), petEl = useRef(null), foeEls = useRef([])
  const s = useRef({ x: startX || HERO0, pet: (startX || HERO0) - 60, y: 0, vy: 0, dir: 1, hold: 0, goal: null, keys: {}, foe: FOE.map((x, i) => ({ x, d: i ? -1 : 1 })), safe: 1.2, lock: false })
  const [size, setSize] = useState({ w: 800, h: 420 }), [walk, setWalk] = useState(false), [dir, setDir] = useState(1), [near, setNear] = useState(null)
  const live = useRef({}); live.current = { crystals, beaten, onFight, onBump, setCrystals, near }
  const u = size.h / 420 // one world unit in pixels
  const bg = BACKDROP[zone.theme] || 'bt_1', floor = FLOOR[bg] || 0.78, crop = CROP[bg] || 0, bgH = (size.h * GROUND) / (floor - crop)
  const spots = useMemo(() => [
    ...(npc ? [{ id: 'npc', x: NPC_X, th: `คุยกับ ${npc.name}` }] : []),
    { id: 'job', x: JOB_X, th: jobDone ? 'ดูอีกครั้ง' : job },
    { id: 'gate', x: GATE_X, th: exit.th },
  ], [npc, job, jobDone, exit])
  const use = (id) => { if (id === 'npc') onTalk(s.current.x); else if (id === 'job') onJob(s.current.x); else if (id === 'gate') { if (exit.ok) onExit(); else { sfx('error'); floatText(heroEl.current, exit.why, { color: '#fecaca', size: 15 }) } } }
  const jump = () => { const a = s.current; if (a.y === 0 && !a.lock) { a.vy = 560; sfx('whoosh') } }

  useEffect(() => {
    const el = root.current, ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el); setSize({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const dn = (e) => {
      if (document.querySelector('.dg-sheet')) return
      const k = e.code
      if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(k)) { s.current.keys[k] = true; s.current.goal = null; e.preventDefault() }
      if (['Space', 'ArrowUp', 'KeyW'].includes(k)) { e.preventDefault(); if (!e.repeat) jump() }
      if (['KeyE', 'Enter'].includes(k) && !e.repeat && live.current.near) { e.preventDefault(); root.current?.querySelector('[data-testid=dg-use]')?.click() }
    }
    const up = (e) => { delete s.current.keys[e.code] }, blur = () => { s.current.keys = {}; s.current.hold = 0 }
    window.addEventListener('keydown', dn); window.addEventListener('keyup', up); window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', dn); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur) }
  }, [])

  useEffect(() => {
    let raf, last = performance.now(), wasWalk = false, wasDir = 1, wasNear = null
    const tick = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000), a = s.current, L = live.current; last = t
      if (!a.lock) {
        let step = a.hold || ((a.keys.ArrowRight || a.keys.KeyD ? 1 : 0) - (a.keys.ArrowLeft || a.keys.KeyA ? 1 : 0))
        if (!step && a.goal != null) { if (Math.abs(a.goal - a.x) < 5) a.goal = null; else step = Math.sign(a.goal - a.x) }
        if (a.kick) { a.x += a.kick.d * 460 * dt; a.kick.t -= dt; step = 0; if (a.kick.t <= 0) a.kick = null }
        a.x = Math.max(30, Math.min(W - 40, a.x + step * SPEED * dt)); if (step) a.dir = step
        if (a.vy || a.y) { a.y = Math.max(0, a.y + a.vy * dt); a.vy = a.y ? a.vy - 1500 * dt : 0 }
        a.pet += (a.x - 62 * a.dir - a.pet) * Math.min(1, dt * 6)
        a.safe = Math.max(0, a.safe - dt)
        a.foe.forEach((f, i) => { if (L.beaten.includes(i)) return; f.x += f.d * 46 * dt; if (Math.abs(f.x - FOE[i]) > 95) f.d = -Math.sign(f.x - FOE[i])
          if (!a.safe && a.y < 46 && Math.abs(f.x - a.x) < 34 && L.onBump) { const away = a.x < f.x ? -1 : 1; a.safe = 1.6; a.goal = null; a.hold = 0; a.kick = { d: away, t: 0.32 }; a.vy = 330; sfx('hurt'); fx.impact(heroEl.current, { power: 0.8 }); floatText(heroEl.current, 'ไม่มีคู่หูช่วยสู้ กระโดดข้ามไปได้', { color: '#fde68a', size: 15 }); L.onBump(i) }
          else if (!a.safe && a.y < 46 && Math.abs(f.x - a.x) < 34) { a.lock = true; sfx('tap'); floatText(heroEl.current, '!', { color: '#fde047', size: 34, crit: true }); setTimeout(() => L.onFight(i, a.x), 420) } })
        XTAL.forEach((x, i) => { if (!L.crystals.includes(i) && Math.abs(a.x - x) < 30 && (i !== 1 || a.y > 34)) { L.crystals = [...L.crystals, i]; L.setCrystals(L.crystals); sfx('pickup'); fx.sparkle(root.current?.querySelector(`[data-x="${i}"]`), { color: '#67e8f9', n: 14 }) } })
        if (!!step !== wasWalk) { wasWalk = !!step; setWalk(wasWalk) }
        if (a.dir !== wasDir) { wasDir = a.dir; setDir(a.dir) }
        const n = spots.find((p) => Math.abs(p.x - a.x) < 52)?.id || null
        if (n !== wasNear) { wasNear = n; setNear(n) }
      }
      const cam = Math.max(0, Math.min(W * u - size.w, a.x * u - size.w * 0.42))
      if (worldEl.current) worldEl.current.style.transform = `translate3d(${-cam}px,0,0)`
      if (bgEl.current) bgEl.current.style.transform = `translate3d(${-cam * 0.35}px,0,0)`
      if (heroEl.current) heroEl.current.style.transform = `translate3d(${a.x * u}px,${-a.y * u}px,0)`
      const bob = motionOn().full ? Math.abs(Math.sin(t / 130)) * (wasWalk ? 7 : 0) : 0
      if (petEl.current) petEl.current.style.transform = `translate3d(${a.pet * u}px,${-bob}px,0)`
      a.foe.forEach((f, i) => { const e = foeEls.current[i]; if (e) { e.style.transform = `translate3d(${f.x * u}px,${motionOn().full ? -Math.abs(Math.sin(t / 220 + i)) * 5 : 0}px,0)`; e.dataset.right = f.d > 0 ? 1 : 0 } })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [u, size.w, spots])

  const tapGround = (e) => { if (e.target.closest('button')) return; const r = root.current.getBoundingClientRect(), a = s.current, cam = Math.max(0, Math.min(W * u - size.w, a.x * u - size.w * 0.42)); a.goal = (e.clientX - r.left + cam) / u; if (Math.abs(a.goal - a.x) < 45) jump() }
  const pad = (d) => ({ onPointerDown: (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); s.current.hold = d; s.current.goal = null }, onPointerUp: () => { s.current.hold = 0 }, onPointerCancel: () => { s.current.hold = 0 }, onContextMenu: (e) => e.preventDefault() })
  const nImg = Math.ceil((size.w + W * u * 0.35) / (bgH * 1.6)) + 1, spot = spots.find((p) => p.id === near), px = Math.round(84 * u)
  return (
    <div className="dg-walk" ref={root} data-testid="dg-walk" onPointerDown={tapGround}>
      <div className="dg-bg" style={{ top: -crop * bgH }} ref={bgEl} aria-hidden="true">{Array.from({ length: nImg }, (_, i) => <img key={i} src={`./sprites/${bg}.png`} alt="" style={{ height: bgH, width: bgH * (bg.startsWith('ws_') ? 1.667 : bg.startsWith('stage_') ? 1.778 : 1.667), transform: i % 2 ? 'scaleX(-1)' : undefined }} draggable="false" />)}</div>
      <div className="dg-tint" style={{ background: `linear-gradient(${zone.colors[0]}66, transparent 60%)` }} aria-hidden="true" />
      <div className="dg-ground" style={{ top: `${GROUND * 100}%`, borderTopColor: zone.colors[1], background: `linear-gradient(${zone.colors[0]}, #0b0906)` }} aria-hidden="true" />
      <div className="dg-world" ref={worldEl} style={{ width: W * u, top: 0, height: size.h * (GROUND + 0.035) }}>
        {npc && <span className="dg-at" style={{ transform: `translate3d(${NPC_X * u}px,0,0)` }}><Mon sha={npc.sha256} img={img} size={px} /></span>}
        <span className="dg-at" style={{ transform: `translate3d(${JOB_X * u}px,0,0)` }}><span className={`dg-job ${jobDone ? 'done' : ''}`}><b>{jobDone ? '✓' : '?'}</b><small>{area.prop}</small></span></span>
        <span className="dg-at" style={{ transform: `translate3d(${GATE_X * u}px,0,0)` }}><span className={`dg-exit ${exit.ok ? 'open' : ''} ${exit.boss ? 'boss' : ''}`} style={{ width: px * 1.15, height: px * 1.5 }}><b>{exit.boss ? 'BOSS' : '→'}</b></span></span>
        {XTAL.map((x, i) => !crystals.includes(i) && <span key={i} className="dg-at" style={{ transform: `translate3d(${x * u}px,${i === 1 ? -92 * u : -14 * u}px,0)` }}><i className="dg-xtal" data-x={i} data-testid="dg-xtal" /></span>)}
        {foes.map((f, i) => !beaten.includes(i) && <span key={f.id} className="dg-at dg-foe" ref={(e) => { foeEls.current[i] = e }}><Mon sha={f.sha256} img={img} size={px} still /></span>)}
        {partner && <span className="dg-at" ref={petEl}><Mon sha={partner.sha} img={img} size={px} right={dir > 0} still={walk} /></span>}
        <span className="dg-at" ref={heroEl} data-testid="dg-hero"><Actor who="hero" size={px * 1.05} face={dir > 0 ? 'right' : 'left'} speed={walk ? 0.45 : 0.9} /></span>
      </div>
      <div className="dg-fieldtop"><button type="button" className="dg-btn sm" onClick={onLeave} data-testid="dg-leave">← ออก</button><b>{area.location}</b><span className="dg-lootchip">💠 {crystals.length}/3</span></div>
      {spot && <button type="button" className="dg-btn gold dg-use" onClick={() => use(spot.id)} data-testid="dg-use">{spot.th}</button>}
      <div className="dg-pads"><button type="button" className="dg-pad" {...pad(-1)} aria-label="เดินซ้าย">◀</button><button type="button" className="dg-pad" {...pad(1)} aria-label="เดินขวา" data-testid="dg-right">▶</button><button type="button" className="dg-pad jump" onPointerDown={jump} aria-label="กระโดด" data-testid="dg-jump">⤒</button></div>
    </div>
  )
}
