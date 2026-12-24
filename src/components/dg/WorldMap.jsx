/**
 * Walking the land behind the Gate. Ground is drawn once from corner tiles, everything standing on it is sorted by its
 * foot, so one can walk behind a tree. Hold a finger (or the mouse) to walk towards it, tap a place to go there around
 * things, tap a person or thing to go and use it; arrows or WASD and E on a keyboard. Positions live in refs; React only
 * draws what changes. What the things do is the parent's business (GameTab): onUse(ent), onTouch(ent), onLeave(exit).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Mon, standSize } from './shared'
import Hero from './Hero'
import { CELL, PROP, build, tile, walkable, exitAt, findPath, tidal } from '../../lib/dg/maps'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'
import { motionOn } from '../../lib/juice'

const SPEED = 118, img0 = {}
const pic = (n) => (img0[n] ??= new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `./sprites/${n}.png` }))

async function paint(cv, m, grown) {
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false
  const [base, water, stone] = await Promise.all([pic(`dw_t_${m.set}`), (m.water || m.seas) && pic(m.seas ? 'dw_t_sea' : 'dw_t_water'), (m.plaza) && pic('dw_t_plaza')]); if (!base) return
  const put = (t, i, x, y) => g.drawImage(t, (i % 4) * 32, (i >> 2) * 32, 32, 32, x * 32, y * 32, 32, 32)
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { put(base, tile(m.low, x, y), x, y); const s = tile(m.stone, x, y), w = tile(m.wet, x, y); if (stone && s < 15) put(stone, s, x, y); if (water && w < 15) put(water, w, x, y) }
  // small marks so that large lawns do not look like wallpaper
  let r = m.seed * 131; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647 }
  const col = m.set === 'cave' ? ['#4b5a78', '#333f58'] : m.set === 'deep' ? ['#167a68', '#0b3f3b'] : m.set === 'sand' ? ['#eccb7d', '#fff3c4'] : ['#5fbf56', '#2f7d3a']
  for (let i = 0; i < m.w * m.h * 0.9; i++) { const x = rnd() * m.px, y = rnd() * m.py; if ((m.g[y >> 5]?.[x >> 5] === '.') === (m.set === 'cave')) continue; g.fillStyle = col[i % 2]; if (m.set === 'cave') g.fillRect(x | 0, y | 0, 3, 1); else { g.fillRect(x | 0, y | 0, 1, 3); g.fillRect((x | 0) + 2, (y | 0) + 1, 1, 2) } }
  if (m.id === 'town' && grown < 2) { g.fillStyle = '#3f7d46'; for (let i = 0; i < 90; i++) { const x = 360 + rnd() * 400, y = 200 + rnd() * 330; g.fillRect(x | 0, y | 0, 2, 5); g.fillRect((x | 0) + 3, (y | 0) + 2, 1, 3) } }
}

export default function WorldMap({ id, start, ents, team, book, img, look, stage, paused, fightAt, grown = 0, night, tick, gates, tide = 1, onUse, onTouch, onLeave, onStuck, api, target, children }) {
  const m = useMemo(() => build(id, tide), [id, tide]), ghost = useRef(null), was = useRef(null), root = useRef(null), world = useRef(null), cv = useRef(null), heroEl = useRef(null), pets = useRef([]), els = useRef({}), big = useRef({}), darkEl = useRef(null), arrow = useRef(null)
  const [size, setSize] = useState({ w: 390, h: 640 }), [walk, setWalk] = useState(false), [dir, setDir] = useState('right'), [near, setNear] = useState(null)
  const z = size.w < 700 ? 1.4 : size.h < 620 ? 1.6 : 2
  const s = useRef(null); if (!s.current || s.current.id !== id || s.current.key !== start.key) s.current = { id, key: start.key, x: start.x, y: start.y, trail: Array.from({ length: 150 }, (_, i) => [start.x - Math.min(70, i * 1.9), start.y - 2]), keys: {}, path: null, go: null, hold: null, wild: {}, safe: 1.4, cx: null, step: 0 }
  const L = useRef({}); L.current = { ents, paused, near, gates, onUse, onTouch, onLeave, onStuck, fightAt, target }
  useEffect(() => { const el = root.current, f = () => setSize({ w: el.clientWidth, h: el.clientHeight }); f(); const o = new ResizeObserver(f); o.observe(el); return () => o.disconnect() }, [])
  useEffect(() => {
    // the tide turns: the old shore fades over the new one, and nobody is left standing in the water
    const turned = was.current && was.current.id === m.id && was.current.high !== m.high; was.current = m
    if (turned) {
      const o = ghost.current, c = cv.current; o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); o.classList.remove('go'); void o.offsetWidth; o.classList.add('go')
      const a = s.current; a.path = null; a.hold = null; for (const k in a.wild) if (!walkable(m, a.wild[k].x, a.wild[k].y)) delete a.wild[k]
      for (let d = 0; d < 90 && !walkable(m, a.x, a.y); d += 6) for (let i = 0; i < 12; i++) { const x = a.x + Math.cos(i / 1.91) * d, y = a.y + Math.sin(i / 1.91) * d; if (walkable(m, x, y)) { a.x = x; a.y = y; break } }
    }
    paint(cv.current, m, grown)
  }, [m, grown])
  api.current = { z, size, hero: () => heroEl.current, el: (k) => els.current[k], at: () => ({ x: s.current.x, y: s.current.y }), rest: (t = 1.6) => { s.current.safe = t; s.current.path = null; s.current.hold = null }, goTo: (e) => walkTo(e) }

  const walkTo = (e) => { const a = s.current, by = e.type === 'person' || e.type === 'folk' || e.type === 'rematch' ? (a.x < e.x ? -32 : 32) : 0, p = findPath(m, [a.x, a.y], [e.x + by, e.y + (by ? 3 : e.reachY ?? 14)], L.current.gates); if (!p && tidal(id)) L.current.onStuck?.(); a.go = e.key ? e : null; a.path = p?.length ? p : null; if (!p?.length && e.key && Math.hypot(e.x - a.x, e.y - a.y) < 60) { a.go = null; L.current.onUse(e) } }
  const spot = (ev) => { const r = root.current.getBoundingClientRect(), a = s.current; return [(ev.clientX - r.left - a.ox) / z, (ev.clientY - r.top - a.oy) / z] }
  const down = (ev) => { if (paused || ev.button > 0) return; s.current.hold = { c: { clientX: ev.clientX, clientY: ev.clientY }, t: performance.now(), id: ev.pointerId }; s.current.go = null; root.current.setPointerCapture?.(ev.pointerId) }
  const move = (ev) => { const h = s.current.hold; if (h && h.id === ev.pointerId) h.c = { clientX: ev.clientX, clientY: ev.clientY } }
  const up = (ev) => { const a = s.current, h = a.hold; if (!h || h.id !== ev.pointerId) return; a.hold = null; if (performance.now() - h.t < 220 && !paused) { const p = spot(h.c); walkTo({ x: p[0], y: p[1], reachY: 0 }); fx.ring({ x: ev.clientX, y: ev.clientY }, { color: '#fff', r: 16, life: 260, width: 3 }) } }

  useEffect(() => {
    const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' }
    const dn = (e) => { if (L.current.paused || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = KEY[e.code]; if (k) { s.current.keys[k] = 1; s.current.path = null; s.current.go = null; e.preventDefault() } else if (['KeyE', 'Space', 'Enter'].includes(e.code) && !e.repeat && L.current.near) { e.preventDefault(); L.current.onUse(L.current.near) } }
    const upk = (e) => { const k = KEY[e.code]; if (k) delete s.current.keys[k] }, off = () => { s.current.keys = {}; s.current.hold = null }
    window.addEventListener('keydown', dn); window.addEventListener('keyup', upk); window.addEventListener('blur', off)
    return () => { window.removeEventListener('keydown', dn); window.removeEventListener('keyup', upk); window.removeEventListener('blur', off) }
  }, [])
  useEffect(() => { if (paused) { s.current.hold = null; s.current.path = null; s.current.keys = {} } }, [paused])

  useEffect(() => {
    let raf, last = performance.now(), was = '', wasDir = 'right', wasNear = null, out = false
    const place = (el, x, y, zz = 0) => { if (!el) return; el.style.transform = `translate3d(${(x * z).toFixed(1)}px, ${(y * z).toFixed(1)}px, 0)`; el.style.zIndex = Math.round(y) + zz }
    const loop = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000), a = s.current, C = L.current; last = t
      if (!C.paused && !C.fightAt) {
        let dx = (a.keys.r ? 1 : 0) - (a.keys.l ? 1 : 0), dy = (a.keys.d ? 1 : 0) - (a.keys.u ? 1 : 0)
        if (!dx && !dy && a.hold && t - a.hold.t > 160) { const p = spot(a.hold.c), vx = p[0] - a.x, vy = p[1] - a.y; // the finger stays, the land moves under it
          if (Math.hypot(vx, vy) > 10) { dx = vx; dy = vy; a.path = null } }
        if (!dx && !dy && a.path) { const p = a.path[0], vx = p[0] - a.x, vy = p[1] - a.y; if (Math.hypot(vx, vy) < 5) { a.path.shift(); if (!a.path.length) { a.path = null; const g = a.go; a.go = null; if (g) { const e = C.ents.find((q) => q.key === g.key); if (e) C.onUse(e) } } } else { dx = vx; dy = vy } }
        const d = Math.hypot(dx, dy), on = d > 0
        if (on) {
          const v = SPEED * dt, mx = (dx / d) * v, my = (dy / d) * v * 0.86, ok = (x, y) => walkable(m, x, y, C.gates); let moved = false
          if (ok(a.x + mx, a.y + my)) { a.x += mx; a.y += my; moved = true } else if (ok(a.x + mx, a.y) && Math.abs(mx) > 0.2) { a.x += mx; moved = true } else if (ok(a.x, a.y + my) && Math.abs(my) > 0.2) { a.y += my; moved = true }
          if (moved) { a.trail.unshift([a.x, a.y]); a.trail.length = 150; a.stuck = 0; a.step += v; if (a.step > 34) { a.step = 0; if (motionOn().full) fx.smoke({ x: root.current.getBoundingClientRect().left + a.ox + a.x * z, y: root.current.getBoundingClientRect().top + a.oy + a.y * z }, { n: 1, r: 5, life: 380, spread: 8, alpha: 0.25, rise: 8 }) } } else if (a.path && (a.stuck = (a.stuck || 0) + dt) > 0.5) { a.path = null; a.stuck = 0 }
          const nd = Math.abs(dx) > 4 || Math.abs(dx) > Math.abs(dy) * 0.4 ? (dx < 0 ? 'left' : 'right') : wasDir; if (nd !== wasDir) { wasDir = nd; setDir(nd) }
          const e = exitAt(m, a.x, a.y); if (e && !out) { out = true; C.onLeave(e) }
        }
        const w = on ? 'w' : ''; if (w !== was) { was = w; setWalk(on) }
        a.safe = Math.max(0, a.safe - dt)
        // the wild ones wander about their place; those who saw him come closer
        for (const e of C.ents) {
          if (e.type !== 'wild' && e.type !== 'folk') continue
          const q = (a.wild[e.key] ??= { x: e.x, y: e.y, d: 1, t: Math.random() * 2, vx: 0, vy: 0 }), far = Math.hypot(a.x - q.x, a.y - q.y)
          const seen = e.type === 'wild' && !e.calm && a.safe <= 0 && far < 96 && Math.hypot(q.x - e.x, q.y - e.y) < 170; if (seen && !q.seen) { q.seen = true; q.t = 0.45; q.vx = q.vy = 0; els.current[e.key]?.classList.add('saw'); sfx('tap') } if (!seen && q.seen) { q.seen = false; els.current[e.key]?.classList.remove('saw') }
          q.t -= dt
          if (seen && q.t <= 0) { q.vx = (a.x - q.x) / far * 70; q.vy = (a.y - q.y) / far * 60 }
          else if (q.t <= 0) { const home = Math.hypot(e.x - q.x, e.y - q.y) > e.r * CELL, an = home ? Math.atan2(e.y - q.y, e.x - q.x) : Math.random() * 6.3, rest = Math.random() < 0.45; q.vx = rest ? 0 : Math.cos(an) * 26; q.vy = rest ? 0 : Math.sin(an) * 20; q.t = 0.8 + Math.random() * 1.8 }
          const nx = q.x + q.vx * dt, ny = q.y + q.vy * dt; if (!e.boss && walkable(m, nx, ny, e.type === 'wild' ? C.gates : [])) { q.x = nx; q.y = ny } else if (!seen) q.t = 0
          if (Math.abs(q.vx) > 4) q.d = q.vx > 0 ? -1 : 1
          if (e.type === 'wild' && a.safe <= 0 && far < 30) { a.safe = 9; a.path = null; a.hold = null; C.onTouch({ ...e, x: q.x, y: q.y }) }
        }
        let best = null, bd = 46; for (const e of C.ents) { if (e.type === 'wild') continue; const q = e.type === 'folk' ? a.wild[e.key] || e : e, dd = Math.hypot(q.x - a.x, (q.y - a.y) * 0.9 + (e.deep || 0)); if (dd < bd + (e.wide || 0)) { bd = dd - (e.wide || 0); best = e } }
        if ((best?.key || null) !== wasNear) { wasNear = best?.key || null; setNear(best) }
      }
      place(heroEl.current, a.x, a.y)
      pets.current.forEach((el, i) => { const [x, y] = a.trail[Math.min(149, 15 + i * 13)]; place(el, x, y, -1); if (el) { const f = el.firstChild; const dl = a.x - x; if (Math.abs(dl) > 6 && f) f.style.transform = dl < 0 ? 'scaleX(-1)' : '' } })
      for (const e of C.ents) if (e.type === 'wild' || e.type === 'folk') { const q = a.wild[e.key]; if (q) { const el = els.current[e.key]; place(el, q.x, q.y); const f = el?.querySelector('.flip'); if (f) f.style.transform = q.d < 0 ? 'scaleX(-1)' : '' } }
      // camera: the hero in the middle, never past the edge of the land; in a fight the middle of the fight
      const f = C.fightAt, gx = f ? f.x : a.x, gy = (f ? f.y : a.y) - (f ? -10 : 18), W = size.w, H = size.h, lim = (g, full, view) => (full * z <= view ? (view - full * z) / 2 : Math.max(view - full * z, Math.min(0, view / 2 - g * z)))
      const tx = lim(gx, m.px, W), ty = f ? Math.round(H * (W < 700 ? 0.37 : 0.44) - gy * z) : lim(gy, m.py, H); if (a.cx == null) { a.cx = tx; a.cy = ty } const e = 1 - Math.exp(-dt * (f ? 5 : 9)); a.cx += (tx - a.cx) * e; a.cy += (ty - a.cy) * e; a.ox = Math.round(a.cx); a.oy = Math.round(a.cy)
      if (world.current) world.current.style.transform = `translate3d(${a.ox}px, ${a.oy}px, 0)`
      if (darkEl.current) { darkEl.current.style.setProperty('--x', `${(gx * z + a.ox).toFixed(0)}px`); darkEl.current.style.setProperty('--y', `${((gy - 10) * z + a.oy).toFixed(0)}px`) }
      // a tree in front of him turns thin
      for (const k in big.current) { const b = big.current[k]; if (!b?.el) continue; const o = b.o, hid = a.y < o.y - 4 && a.y > o.y - PROP[o.k][1] - 6 && Math.abs(a.x - o.x) < PROP[o.k][0] / 2 + 6; if (hid !== b.hid) { b.hid = hid; b.el.style.opacity = hid ? 0.42 : 1 } }
      // where the story goes on
      if (arrow.current) { const g = C.target; if (!g || C.fightAt) arrow.current.style.display = 'none'; else { const X = g.x * z + a.ox, Y = (g.y - (g.up || 56)) * z + a.oy, inside = X > 24 && X < W - 24 && Y > 96 && Y < H - 60, cx = Math.max(26, Math.min(W - 26, X)), cy = Math.max(104, Math.min(H - 74, Y)); arrow.current.style.display = ''; arrow.current.style.transform = `translate(${cx}px, ${cy}px)`; arrow.current.dataset.in = inside ? 1 : 0; arrow.current.firstChild.style.rotate = inside ? '90deg' : `${Math.atan2(Y - cy, X - cx)}rad` } }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf)
  }, [m, z, size.w, size.h, start.key]) // eslint-disable-line react-hooks/exhaustive-deps

  const thing = (o, i) => { const [w, h] = PROP[o.k]; return <img key={i} ref={h > 80 ? (e) => { big.current[i] = e ? { el: e, o } : null } : undefined} src={`./sprites/dw_${o.k}.png`} alt="" draggable="false" className={`dw-th ${o.k}`} style={{ left: (o.x - w / 2) * z, top: (o.y - h + 4) * z, width: w * z, height: h * z, zIndex: Math.round(o.y) + (o.k === 'flowers' || o.k === 'buoy' ? -400 : 0) }} /> }
  const sprite = (e) => {
    if (e.sha !== undefined) return <span className="flip"><Mon sha={e.sha} img={img} size={(e.size || 56) * z} right={e.right} /></span>
    if (e.prop) { const [w, h] = PROP[e.prop]; return <img src={`./sprites/dw_${e.prop}.png`} alt="" draggable="false" className={e.off ? 'off' : ''} style={{ width: w * z * (e.k || 1), height: h * z * (e.k || 1), rotate: e.turn ? '90deg' : undefined }} /> }
    if (e.chest) return <img src={`./sprites/chest_${e.open ? 'open' : 'closed'}.png`} alt="" draggable="false" style={{ width: 34 * z, height: 34 * z }} />
    return e.node || null
  }
  return <div className="dw-map" ref={root} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { s.current.hold = null }} data-testid="dw-map" data-map={id}>
    <div className="dw-world" ref={world} style={{ width: m.px * z, height: m.py * z }}>
      <canvas ref={cv} width={m.px} height={m.py} style={{ width: m.px * z, height: m.py * z }} />
      <canvas ref={ghost} className="ghost" aria-hidden="true" style={{ width: m.px * z, height: m.py * z }} />
      {(m.rafts || []).flatMap(([x, y, a]) => Array.from({ length: Math.ceil(a / 2) }, (_, i) => <img key={`r${x}${y}${i}`} src="./sprites/dw_raft.png" alt="" draggable="false" className={`dw-raft ${tide ? '' : 'sunk'}`} style={{ left: ((x + i * 2 + 1) * 32 - 34) * z, top: (y * 32 + 4) * z, width: 68 * z, height: 52 * z, '--n': i }} />))}
      {m.things.map(thing)}
      {ents.map((e) => <button key={e.key} type="button" ref={(el) => { els.current[e.key] = el }} className={`dw-ent ${e.type} ${e.off ? 'spent' : ''}`} style={e.type === 'wild' || e.type === 'folk' ? { display: fightAt?.key === e.key ? 'none' : undefined } : { visibility: fightAt?.key === e.key ? 'hidden' : undefined, transform: `translate3d(${e.x * z}px, ${e.y * z}px, 0)`, zIndex: Math.round(e.y) + (e.low ? -300 : 0) }} onPointerDown={(v) => v.stopPropagation()} onClick={() => { if (!paused) { const q = s.current.wild[e.key]; walkTo(q ? { ...e, x: q.x, y: q.y } : e) } }} data-testid={`dw-e-${e.key}`} aria-label={e.th}>
        <span className="sp">{sprite(e)}</span>{(e.name || e.mark) && <span className="nm" style={{ bottom: (e.top || 58) * z }}>{e.mark && <em className={e.mark}>{e.mark === 'ask' ? '!' : e.mark === 'done' ? '✓' : '…'}</em>}{e.name}</span>}</button>)}
      {!fightAt && team.map((u, i) => <span key={u.life.id} className="dw-pet" ref={(el) => { pets.current[i] = el }}><span><Mon sha={book.art(u.key)} img={img} size={standSize(img[book.art(u.key)] || '', i ? 0.9 : 1) * z} right /></span></span>)}
      <span className="dw-me" ref={heroEl} data-testid="dw-hero" style={fightAt ? { visibility: 'hidden' } : undefined}><Hero look={look} stage={stage} size={64 * z} act={walk ? 'walk' : 'idle'} face={dir} /></span>
      {fightAt && <i className="dw-dim" />}{children}
    </div>
    {(m.dark || m.dim || night) && <div ref={darkEl} className={`dw-dark ${m.dark ? 'cave' : m.dim ? 'dim' : 'night'}`} aria-hidden="true" />}
    {!motionOn().full || m.dark ? null : m.dim && <div className="dw-motes" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ '--n': i }} />)}</div>}
    <div className="dw-arrow" ref={arrow} aria-hidden="true"><span>➤</span></div>
    {near && !paused && !fightAt && <button type="button" className="dw-use" onPointerDown={(e) => e.stopPropagation()} onClick={() => onUse(near)} data-testid="dw-use">{near.act || 'ดู'}</button>}
    <span hidden data-tick={tick} />
  </div>
}
