/**
 * The fortune teller's room (owner 25 Dec 2026: "it feels like cut-out pictures pasted on"). One painting, st_fortune.png, is the whole
 * place: the weather of the day lives inside its own crystal ball, its candles burn, its windows twinkle, and changing the page moves the
 * camera inside the same room: the ball = today, the table = the cards, the window on the left = the star sky, the round window = ba zi.
 * Everything is drawn in the painting's own pixels, so nothing sits on top of it at another size. Reads only; it never writes.
 */
import { useEffect, useRef, useState } from 'react'
import { drawPxIcon } from '../px'
import { frame } from '../BattleScene'
import { motionOn } from '../../lib/juice'
import { PLANET } from '../../lib/fortune/taksa'
import { WEATHER } from '../../lib/fortune/daily'

const W = 320, H = 192, BX = 159, BY = 89, WX = 159, WY = 32 // the painting, its ball and its round window
/** where the camera stands for each page: centre, zoom, how much of the star sky shows, whether the ball is on the table */
const CAM = { today: { x: 159, y: 82, z: 1, sky: 0, ball: 1 }, tarot: { x: 159, y: 92, z: 1, sky: 0, ball: 0 }, bazi: { x: WX, y: WY, z: 2, sky: 0, ball: 1 }, taksa: { x: 30, y: 57, z: 5, sky: 1, ball: 1 } }
/** what the air in the ball looks like under each weather */
const AIR = { storm: ['#1e1b4b', '#312e81', '#4c3a8c'], rain: ['#1f2a4d', '#33507a', '#4f7396'], cloud: ['#33496f', '#56759c', '#86a3bd'], fair: ['#4b4a9c', '#c9788f', '#fbc188'], sun: ['#0369a1', '#0ea5e9', '#7dd3fc'] }
const ART = {}; let last = null // the camera stays where the previous page left it
const img = (n) => { if (!ART[n]) { ART[n] = new Image(); ART[n].src = `./sprites/${n}.png` } return ART[n].complete && ART[n].naturalWidth ? ART[n] : null }
const R = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h) }
/** a filled circle in hard pixels */
function disc(g, cx, cy, r) { for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + r * 0.6)); g.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2 + 1, 1) } }
function pathDisc(g, cx, cy, r) { g.beginPath(); for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + r * 0.6)); g.rect(cx - w, cy + y, w * 2 + 1, 1) } }

/** once: the room without its ball (the cards take its place), and the bright specks in the three windows */
function prepare(base) {
  if (ART.empty) return
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(base, 0, 0)
  const px = g.getImageData(0, 0, W, H).data, at = (x, y) => [px[(y * W + x) * 4], px[(y * W + x) * 4 + 1], px[(y * W + x) * 4 + 2]]
  ART.specks = []
  for (const [cx, cy, rx, ry] of [[30, 57, 14, 19], [289, 57, 14, 19], [WX, WY, 21, 21]]) for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1 || (cx === WX && Math.hypot(x - cx, y - cy) < 14)) continue
    const p = at(x, y), l = p[0] + p[1] + p[2], n = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].map((q) => q[0] + q[1] + q[2])
    if (l > 430 && Math.max(...n) < l - 120) ART.specks.push([x, y, (x * 7 + y * 13) % 100])
  }
  // the light behind the ball stays as rings; the table top is closed again
  const glow = ['#2a5f97', '#245488', '#1e4a7c']; for (let i = 0; i < 3; i++) { g.fillStyle = glow[2 - i]; disc(g, BX, BY, 21 - i * 7) }
  R(g, 'rgb(' + at(120, 118).join() + ')', 138, 113, 43, 9); R(g, 'rgb(' + at(130, 111).join() + ')', 138, 111, 43, 2)
  ART.empty = c
}

/** the room itself, in its own 320×192 pixels */
function paintRoom(g, now, o, ball) {
  const base = img('st_fortune'), w = o.w; if (!base) return
  prepare(base); g.drawImage(base, 0, 0)
  const breath = (Math.sin(now / 900) + 1) / 2
  if (ball > 0) {
    if (w) {
      g.save(); g.globalCompositeOperation = 'color'; g.fillStyle = w.color; for (const [r, a] of [[44, 0.22], [34, 0.24], [25, 0.3]]) { g.globalAlpha = a + breath * 0.08; disc(g, BX, BY, r) } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.8; g.drawImage(base, 141, 107, 38, 13, 141, 107, 38, 13); g.restore() // the brass foot keeps its own colour
      g.save(); pathDisc(g, BX, BY, 17); g.clip()
      const air = AIR[w.id]; R(g, air[0], BX - 18, BY - 18, 37, 12); R(g, air[1], BX - 18, BY - 6, 37, 12); R(g, air[2], BX - 18, BY + 6, 37, 14)
      for (let x = BX - 18; x < BX + 19; x += 2) { R(g, air[1], x, BY - 7); R(g, air[2], x, BY + 5) }
      drawPxIcon(g, w.icon, BX - 16, BY - 17 + Math.round(breath), 32)
      if (w.id === 'rain' || w.id === 'storm') for (let i = 0; i < 9; i++) { const y = ((now / 45 + i * 11) % 26); if (y > 8) R(g, '#bfdbfe', BX - 14 + i * 4 - (y > 16 ? 1 : 0), BY - 10 + Math.floor(y), 1, 3) }
      if (w.id === 'storm' && now % 3400 < 110) R(g, 'rgba(255,255,255,.55)', BX - 18, BY - 18, 37, 37)
      if (w.id === 'sun' || w.id === 'fair') for (let i = 0; i < 5; i++) { const t = (now / 1600 + i / 5) % 1; if (Math.floor(now / 160 + i) % 3) R(g, '#fef9c3', BX - 12 + i * 6, BY + 14 - Math.round(t * 24)) }
      // the glass in front of it: its own shine and rim
      g.globalAlpha = 0.9; R(g, '#ffffff', BX - 8, BY - 13, 5, 1); R(g, '#ffffff', BX - 10, BY - 12, 4, 2); R(g, '#ffffff', BX - 12, BY - 10, 3, 3); g.globalAlpha = 0.35; R(g, '#ffffff', BX + 11, BY + 5, 1, 4); R(g, '#ffffff', BX + 9, BY + 9, 2, 2)
      g.restore()
    }
  }
  if (ball < 1 && ART.empty) { g.save(); g.globalAlpha = 1 - ball; g.drawImage(ART.empty, 0, 0); g.restore() }
  // candles
  for (const x of [34, 284]) { const k = Math.floor(now / 130 + x) % 4, dx = [0, 1, 0, -1][k]; if (dx) { g.drawImage(base, x - 4, 91, 9, 5, x - 4 + dx, 91, 9, 5) } g.globalAlpha = 0.05 + 0.05 * ((k + x) % 3); g.fillStyle = '#ffb454'; disc(g, x, 98, 16); disc(g, x, 98, 10); g.globalAlpha = 1 }
  for (const [x, y, s] of ART.specks || []) if ((now / 700 + s / 9) % 5 < 1.1) R(g, '#2238a8', x, y)
  for (let i = 0; i < 9; i++) { const t = (now / (5200 + i * 300) + i / 9) % 1, x = BX + Math.round(Math.sin(i * 2.4 + t * 3) * (22 + i * 4)); g.globalAlpha = Math.sin(t * Math.PI) * 0.8; R(g, '#fde68a', x, Math.round(112 - t * 70)); g.globalAlpha = 1 }
  // twelve panes of the round window = the twelve double hours of the day, midnight at the top right
  if (o.hours) for (let y = -22; y <= 22; y++) for (let x = -22; x <= 22; x++) {
    const d = Math.hypot(x, y); if (d < 13.2 || d > 21.4) continue
    const s = Math.floor(((Math.atan2(x, -y) / (Math.PI * 2) + 1) % 1) * 12), e = ((Math.atan2(x, -y) / (Math.PI * 2) + 1) % 1) * 12 - s; if (e < 0.1 || e > 0.9) continue
    const now12 = s === (o.nowH || 0) % 12; g.globalAlpha = now12 ? 1 : 0.4; R(g, now12 && (d > 20 || d < 14.4 || e < 0.2 || e > 0.8) ? (breath > 0.5 ? '#ffffff' : '#fde68a') : WEATHER[o.hours[s].lvl].color, WX + x, WY + y)
  }
  g.globalAlpha = 1
}

/** the sky behind the left window: the eight stars of a life strung in order over a night meadow, the ruling one the largest */
function paintSky(g, now, o, w, h, alpha) {
  const land = img('map_meadow_night'), sky = o.sky; g.save(); g.globalAlpha = alpha
  const top = h - 92; const bands = ['#0a0a24', '#0c0e2c', '#0f1234', '#11163b', '#141a42']; for (let i = 0; i < 5; i++) R(g, bands[i], 0, Math.floor((top * i) / 5), w, Math.ceil(top / 5) + 1)
  if (land) { const lx = Math.round((w - 200) / 2); g.drawImage(land, 0, 0, 200, 92, lx, top, 200, 92); if (lx > 0) { g.drawImage(land, 0, 0, lx, 92, 0, top, lx, 92); g.drawImage(land, 200 - lx, 0, lx, 92, lx + 200, top, lx, 92) } }
  for (let i = 0; i < 46; i++) { const x = (i * 73 + 11) % w, y = (i * 41) % Math.max(20, h - 46), t = Math.sin(now / 600 + i * 1.7); if (t > -0.5) R(g, t > 0.7 ? '#ffffff' : '#7f8fd6', x, y) }
  if (now % 7000 < 420) { const t = (now % 7000) / 420, x = Math.round(w * (0.85 - t * 0.35)), y = Math.round(8 + t * 20); for (let i = 0; i < 9; i++) R(g, i < 3 ? '#ffffff' : '#93a5f0', x + i, y - Math.round(i / 2)) }
  if (sky) {
    const P = skyNodes(sky, w, h)
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 4); for (let k = 1; k < n; k++) R(g, i <= sky.at ? '#fde68a' : '#5564b8', Math.round(a.x + ((b.x - a.x) * k) / n), Math.round(a.y + ((b.y - a.y) * k) / n)) }
    P.forEach((n, i) => {
      const c = PLANET[n.p].color
      if (i !== sky.at) { const big = Math.sin(now / 500 + i * 2) > 0.2; g.globalAlpha = alpha * (i < sky.at ? 0.6 : 1); R(g, c, n.x - 1, n.y - 1, 3, 3); R(g, '#ffffff', n.x, n.y); if (big) { R(g, c, n.x - 3, n.y, 7, 1); R(g, c, n.x, n.y - 3, 1, 7); R(g, '#ffffff', n.x, n.y) } g.globalAlpha = alpha; return }
      const a = now / 2600, sx = Math.round(n.x + Math.cos(a) * 24), sy = Math.round(n.y + Math.sin(a) * 8), moon = () => { if (sky.sub !== n.p) drawPxIcon(g, PLANET[sky.sub].icon, sx - 8, sy - 8, 16) }
      g.fillStyle = c; for (const [r, q] of [[22, 0.1], [18, 0.14]]) { g.globalAlpha = alpha * (q + 0.04 * Math.sin(now / 700)); disc(g, n.x, n.y, r) } g.globalAlpha = alpha
      if (Math.sin(a) < 0) moon()
      drawPxIcon(g, PLANET[n.p].icon, n.x - 16, n.y - 16, 32)
      if (Math.sin(a) >= 0) moon()
    })
    const f = frame('hero_idle', Math.floor(now / 260) % 5); if (f) g.drawImage(f, Math.round(w * (P[sky.at].x < w / 2 ? 0.72 : 0.28)) - 32, h - 74, 64, 64)
  }
  g.restore()
}
/** the string of stars: places in the picture's own pixels */
export function skyNodes({ order, at }, w, h) {
  const gap = Math.min(20, (w - 78) / Math.max(1, order.length - 1)); let x = Math.round((w - (gap * (order.length - 1) + 44)) / 2)
  return order.map((p, i) => { if (i === at) x += 22; const q = { p, x: Math.round(x), y: Math.round(h * 0.3 + Math.sin(i * 1.15 + 0.4) * h * 0.09) }; x += gap + (i === at ? 22 : 0); return q })
}

/** the part of the room one page shows, for a frame of w×h art pixels */
const lens = (v, w, h) => { const c = CAM[v], hw = w / c.z / 2, hh = h / c.z / 2; return { ...c, x: Math.max(hw, Math.min(W - hw, c.x)), y: Math.max(hh, Math.min(H - hh, c.y)) } }

/** one page of the fortune menu: the room with what it says under it (stays in place on a PC), and the reading beside it */
export function Lay({ room, testid, plaque, children }) {
  return <div className="ftn-lay"><section className="ftn-scene" data-testid={testid}>{room}<div className="ftn-plaque">{plaque}</div></section><div className="ftn-read space-y-4">{children}</div></div>
}
export default function Room({ view, w = null, hours = null, nowH = 0, sky = null, card = null, onStar, go, children }) {
  const host = useRef(null), cv = useRef(null), O = useRef({}); O.current = { w, hours, nowH, sky, card, view }
  const [box, setBox] = useState(null) // { w, h, s }: the frame in art pixels and how many screen pixels each one takes
  useEffect(() => {
    const el = host.current, fit = () => { const cw = el.clientWidth, s = Math.max(2, Math.round(cw / 180)), ch = Math.round(Math.max(236, Math.min(cw * 0.7, 420))); setBox((b) => (b && b.cw === cw ? b : { cw, ch, s, w: Math.ceil(cw / s), h: Math.ceil(ch / s) })) }
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect()
  }, [])
  useEffect(() => {
    if (!box) return undefined
    const c = cv.current, out = c.getContext('2d'), world = document.createElement('canvas'), g = world.getContext('2d'); c.width = box.w; c.height = box.h; world.width = W; world.height = H; out.imageSmoothingEnabled = false; g.imageSmoothingEnabled = false
    const m = motionOn(), calm = !m.full, aim = lens(view, box.w, box.h), cam = last && !calm ? { ...last } : { ...aim }
    let raf = 0, prev = performance.now(), drawn = 0
    const draw = (now) => {
      raf = requestAnimationFrame(draw)
      const dt = Math.min(60, now - prev); prev = now; if (document.hidden) return
      const k = 1 - Math.exp(-dt / 170), far = Math.abs(cam.x - aim.x) + Math.abs(cam.y - aim.y) + Math.abs(cam.z - aim.z) * 20 + Math.abs(cam.sky - aim.sky) * 20 + Math.abs(cam.ball - aim.ball) * 20
      if (far < 0.6) Object.assign(cam, aim); else for (const f of ['x', 'y', 'z', 'ball']) cam[f] += (aim[f] - cam[f]) * k
      if (far >= 0.6) cam.sky = aim.sky ? Math.max(cam.sky, Math.min(1, Math.max(0, (cam.z - 2.6) / 1.8))) : Math.max(0, Math.min(cam.sky, (cam.z - 2.2) / 1.8))
      else if (now - drawn < 55) return
      drawn = now; last = { ...cam }
      const t = calm ? 4000 : now, vw = box.w / cam.z, vh = box.h / cam.z
      if (cam.sky < 1) { paintRoom(g, t, O.current, cam.ball); const x = Math.max(0, Math.min(W - vw, cam.x - vw / 2)), y = Math.max(0, Math.min(H - vh, cam.y - vh / 2)); out.drawImage(world, far < 0.6 ? Math.round(x) : x, far < 0.6 ? Math.round(y) : y, vw, vh, 0, 0, box.w, box.h) }
      if (cam.sky > 0) paintSky(out, t, O.current, box.w, box.h, cam.sky)
    }
    raf = requestAnimationFrame(draw); return () => cancelAnimationFrame(raf)
  }, [box, view])
  // the things in the room are doors: their place on the screen follows from the picture
  const L = box && lens(view, box.w, box.h), spot = (x, y, a, b) => { const x0 = Math.round(L.x - box.w / L.z / 2), y0 = Math.round(L.y - box.h / L.z / 2), k = box.s * L.z; return { left: (x - x0) * k, top: (y - y0) * k, width: a * k, height: b * k } }
  const doors = !box || !go || view === 'taksa' ? [] : [view !== 'tarot' && view !== 'bazi' && ['tarot', 'โต๊ะไพ่', 96, 111, 126, 30], view !== 'bazi' && ['bazi', 'หน้าต่างกลม ปาจื้อ', WX - 24, WY - 24, 48, 48], view !== 'today' && ['today', 'ลูกแก้ว วันนี้', BX - 20, BY - 20, 40, 44], ['taksa', 'หน้าต่างดาว', 12, 34, 36, 46]].filter((d) => d && !(view === 'tarot' && d[0] === 'today'))
  return <div className="ftn-room-view" ref={host} style={box ? { height: box.ch, '--s': box.s } : { height: 240 }} data-view={view} data-testid={`room-${view}`}>
    <canvas ref={cv} aria-hidden="true" style={box ? { width: box.w * box.s, height: box.h * box.s } : undefined} />
    {doors.map(([id, label, x, y, a, b]) => <button key={id} type="button" className="door" style={spot(x, y, a, b)} onClick={() => go(id)} aria-label={label} title={label} data-testid={`room-door-${id}`} />)}
    {box && view === 'taksa' && sky && <div data-testid="sky-orbit" role="group" aria-label="ดาวแปดดวงตามลำดับชีวิต">{skyNodes(sky, box.w, box.h).map((n, i) => { const r = i === sky.at ? 22 : 9; return <button key={i} type="button" className="door star" style={{ left: (n.x - r) * box.s, top: (n.y - r - 3) * box.s, width: r * 2 * box.s, height: (r * 2 + 6) * box.s }} onClick={() => onStar?.(i)} aria-label={`ดาว${PLANET[n.p].name}`} title={`ดาว${PLANET[n.p].name}`} /> })}</div>}
    {children}
  </div>
}
