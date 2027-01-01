/** The large map (owner, 31 Dec 2026): this place on an old sheet, to drag, to draw near and to tap; and above it the island with its lands. A tap on a pin says what it is and shows the way. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { picOf, sigOf, pinsOf } from './mappic'
import { doorAt } from './radar'
import { MAPS } from '../../lib/walk/lands'
import { Plus, Minus } from '../px'
import { sfx } from '../../lib/sfx'

export const PinIcon = ({ i, size = 34 }) => <i className="mp-pin" style={{ width: size, height: size, backgroundImage: 'url(./sprites/map_pins.png)', backgroundSize: '600% 400%', backgroundPosition: `${(i % 6) * 20}% ${Math.floor(i / 6) * 33.333}%` }} aria-hidden="true" />
const MARK = { '✓': 'พร้อมส่ง', '!': 'มีเควสต์', '★': 'รอเล่นวันนี้' }

/** s = the stage; onAim(pin) = show the way there */
export function PlaceMap({ s, th, doors, aim, onAim, onDoor }) {
  const box = useRef(null), cv = useRef(null), m = s.m, [v, setV] = useState(null), [sel, setSel] = useState(null), pins = useMemo(() => pinsOf(s), [s, m]), drag = useRef(null), fit = useRef(1) // eslint-disable-line react-hooks/exhaustive-deps
  const clamp = (n) => { const b = box.current; if (!b) return n; const w = b.clientWidth, h = b.clientHeight, k = Math.max(fit.current, Math.min(fit.current * 5, n.k)), W = m.px * k, H = m.py * k; return { k, x: W <= w ? (w - W) / 2 : Math.max(w - W, Math.min(0, n.x)), y: H <= h ? (h - H) / 2 : Math.max(h - H, Math.min(0, n.y)) } }
  const at = (k, x, y) => { const b = box.current; return clamp({ k, x: b.clientWidth / 2 - x * k, y: b.clientHeight / 2 - y * k }) }
  useEffect(() => { let on = true; const b = box.current; fit.current = Math.min(b.clientWidth / m.px, b.clientHeight / m.py); setV(at(Math.max(fit.current, Math.min(fit.current * 2, 0.36)), s.me.x, s.me.y)); const things = [...(s.extra || []), ...(s.ents || []).filter((e) => e.prop).map((e) => ({ k: e.prop, x: e.x, y: e.y }))]; picOf(m, 16, { things, beds: s.beds, flat: s.flat }, sigOf(s)).then((c) => { const el = cv.current; if (!on || !el || !c) return; el.width = c.width; el.height = c.height; el.getContext('2d').drawImage(c, 0, 0) }); return () => { on = false } }, [m]) // eslint-disable-line react-hooks/exhaustive-deps
  const zoom = (f, cx, cy) => setV((o) => { const b = box.current.getBoundingClientRect(), X = cx ?? b.width / 2, Y = cy ?? b.height / 2, k = Math.max(fit.current, Math.min(fit.current * 5, o.k * f)); return clamp({ k, x: X - ((X - o.x) / o.k) * k, y: Y - ((Y - o.y) / o.k) * k }) })
  useEffect(() => { const b = box.current, w = (e) => { e.preventDefault(); const r = b.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX - r.left, e.clientY - r.top) }; b.addEventListener('wheel', w, { passive: false }); return () => b.removeEventListener('wheel', w) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const down = (e) => { const d = (drag.current ??= { p: new Map() }); d.p.set(e.pointerId, [e.clientX, e.clientY]); d.far = d.p.size > 1 ? 99 : 0 }
  const move = (e) => { const d = drag.current; if (!d?.p.has(e.pointerId)) return; const was = d.p.get(e.pointerId), now = [e.clientX, e.clientY]; if (d.p.size === 1) { d.far += Math.hypot(now[0] - was[0], now[1] - was[1]); if (d.far > 6) { if (!box.current.hasPointerCapture(e.pointerId)) box.current.setPointerCapture(e.pointerId); setV((o) => clamp({ ...o, x: o.x + now[0] - was[0], y: o.y + now[1] - was[1] })) } } else { const o = [...d.p.entries()].find(([id]) => id !== e.pointerId)[1], a = Math.hypot(was[0] - o[0], was[1] - o[1]), b = Math.hypot(now[0] - o[0], now[1] - o[1]), r = box.current.getBoundingClientRect(); if (a > 8) zoom(b / a, (now[0] + o[0]) / 2 - r.left, (now[1] + o[1]) / 2 - r.top) } d.p.set(e.pointerId, now) }
  const up = (e) => drag.current?.p.delete(e.pointerId)
  const show = (q) => { sfx('tap'); setSel(q); setV((o) => at(Math.max(o.k, fit.current * 1.7), q.x, q.y)) }, X = (x) => (v ? v.x + x * v.k : 0), Y = (y) => (v ? v.y + y * v.k : 0), aimed = sel && aim && Math.hypot(aim.x - sel.x, aim.y - sel.y) < 40
  // Pan the label along its edge when the player stands at that exit.
  const doorStyle = (e, x, y) => {
    const { clientWidth: w, clientHeight: h } = box.current
    const side = 'WE'.includes(e.side), mx = X(s.me.x), my = Y(s.me.y)
    let left = side ? Math.max(2, Math.min(w - 2, X(x))) : Math.max(64, Math.min(w - 64, X(x)))
    let top = side ? Math.max(56, Math.min(h - 56, Y(y))) : Math.max(2, Math.min(h - 2, Y(y)))
    if (side && Math.abs(mx - left) < 132 && Math.abs(my - top) < 40) top += top < h / 2 ? 80 : -80
    if (!side && Math.abs(mx - left) < 78 && Math.abs(my - top) < 58) left = mx < w / 2 ? Math.min(w - 64, mx + 82) : Math.max(64, mx - 82)
    return { left, top }
  }
  return <div className="mp">
    <div className="mp-view" style={{ borderImageSource: 'url(./sprites/map_sheet.png)' }} ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} data-testid="walk-here" role="group" aria-label={`แผนที่${th} ทางออก ${doors.map((d) => d.th).join(' ')}`}>
      <canvas ref={cv} style={v ? { transform: `translate(${v.x}px,${v.y}px)`, width: m.px * v.k, height: m.py * v.k } : { opacity: 0 }} aria-hidden="true" />{s.night ? <em className="mp-night" aria-hidden="true" /> : null}
      {v && doors.map((o) => { const [x, y] = doorAt(m, o.e); return <button key={o.e.side + o.e.to} type="button" className="mp-door" data-side={o.e.side} data-lock={o.lock ? 1 : undefined} style={doorStyle(o.e, x, y)} onClick={() => { sfx('tap'); setSel({ key: `d${o.e.to}`, door: o, x, y, i: 12, th: `ทางไป${o.th}`, lock: o.lock }) }}>{{ N: '▲ ', W: '◀ ' }[o.e.side]}{o.th}{{ S: ' ▼', E: ' ▶' }[o.e.side]}</button> })}
      {v && pins.map((q) => <button key={q.key} type="button" className="mp-at" data-on={sel?.key === q.key ? 1 : undefined} data-hot={q.hot || undefined} style={{ left: X(q.x), top: Y(q.y) }} onClick={() => show(q)} aria-label={q.th} data-testid={`pin-${q.key}`}><PinIcon i={q.i} size={v.k > fit.current * 1.6 ? 34 : 26} /></button>)}
      {v && aim && <span className="mp-aim" style={{ left: X(aim.x), top: Y(aim.y) }} aria-hidden="true">▼</span>}
      {v && <span className="mp-me" style={{ left: X(s.me.x), top: Y(s.me.y), transform: `translate(-50%,-50%) rotate(${s.me.face ?? (s.me.d < 0 ? Math.PI : 0)}rad)` }} aria-label="เราอยู่ตรงนี้" role="img" />}
      <img src="./sprites/map_rose.png" alt="" className="mp-rose" />
    </div>
    <div className="mp-tools"><button type="button" onClick={() => zoom(1 / 1.5)} aria-label="ดูไกลขึ้น" data-testid="map-out"><Minus size={18} /></button><button type="button" onClick={() => zoom(1.5)} aria-label="ดูใกล้ขึ้น" data-testid="map-in"><Plus size={18} /></button><button type="button" onClick={() => { sfx('tap'); setV((o) => at(Math.max(o.k, fit.current * 2), s.me.x, s.me.y)) }} data-testid="map-me">เราอยู่ไหน</button></div>
    {sel ? <div className="mp-card" data-testid="map-card"><PinIcon i={sel.i} size={42} /><div><b>{sel.th}</b><small>{sel.lock || MARK[sel.hot] || (sel.door ? 'แตะชี้ทางเพื่อให้ลูกศรพาไป' : sel.foe ? 'กำลังเดินอยู่แถวนี้' : 'เดินไปหาได้เลย')}</small></div><button type="button" className="wk-go" onClick={() => { sfx('tap'); if (sel.door) onDoor(sel.door, aimed); else onAim(aimed ? null : sel) }} data-testid="map-aim">{aimed ? 'เลิกชี้ทาง' : 'ชี้ทาง'}</button></div> : <p className="wk-note">ลากเพื่อเลื่อน ถ่างนิ้วเพื่อซูม แตะหมุดเพื่อให้ลูกศรชี้ทาง</p>}
  </div>
}

/** where each place lies on the island (share of width and height), as on the World Map page */
const AT = { town: [0.24, 0.72], home: [0.3, 0.86], meadow: [0.43, 0.6], forest: [0.73, 0.58], mine: [0.68, 0.385], swamp: [0.78, 0.81], desert: [0.885, 0.29], snow: [0.73, 0.1], volcano: [0.18, 0.21], shadow: [0.43, 0.22] }
/** the island: every land one can walk, what waits there, where he is. show = the land whose maps are listed below */
export function Island({ now, show, onShow, state }) {
  const land = MAPS[now].land || (now === 'home' ? 'home' : 'town')
  return <div className="mp-isle" data-testid="walk-isle"><img src="./sprites/world_map.png" alt="แผนที่ทวีป" draggable={false} />
    {Object.entries(AT).map(([id, [x, y]]) => { const t = state(id); return <button key={id} type="button" className="mp-land" data-on={show === id ? 1 : undefined} data-lock={t.lock ? 1 : undefined} data-here={land === id ? 1 : undefined} style={{ left: `${x * 100}%`, top: `${y * 100}%` }} onClick={() => { sfx('tap'); onShow(id) }} aria-label={`${t.th}${t.lock ? ` ${t.lock}` : ''}`} data-testid={`land-${id}`}><PinIcon i={t.lock ? 20 : t.i} size={30} /><span>{t.th}</span></button> })}</div>
}
