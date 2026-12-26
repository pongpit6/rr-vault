/**
 * The end of a treasure trail by hand (owner 27 Dec 2026, round four): dig layer by layer, crack the rocks with the pickaxe, then see what is
 * there. A shrine or a seal: break the stone that covers it. Looks and feel only: when the work is done onDone() runs the same action the
 * button always ran and answers whether it was right, so steps, answers and prizes are untouched. "ทำให้เลย" does it at once; leaving costs nothing.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cover, img, makeFx, pic, text, words } from '../arcade/paint'
import { sfx, rise } from '../../lib/sfx'

const KEY = 'act:trail:hand'
export const digOn = () => { try { return localStorage.getItem(KEY) !== '0' } catch { return true } }
export const setDig = (on) => { try { localStorage.setItem(KEY, on ? '1' : '0') } catch { /* private window */ } }
/** which work belongs to which quest; the two quests of the mind (code, culprit) have none */
export const DIG_OF = { treasure: 'dig', tracking: 'dig', relic: 'stone', temple: 'stone' }
export const COLS = 6, ROWS = 4, DEEP = 2, ENOUGH = 20, TOUGH = 3, SPOTS = 5
const SAY = { dig: ['ลากพลั่วไปมา ขุดดินให้ทั่ว', 'ขุดลึกลงไปอีกชั้น', 'เจอหิน แตะรัว ๆ ให้แตก'], stone: ['แตะจุดเรืองแสง กะเทาะหินออก'] }
/** a fresh piece of work; seed only places the rocks and the bright spots */
export function freshDig(kind, seed = 1) {
  let q = (seed * 9301 + 49297) % 233280; const r = () => { q = (q * 9301 + 49297) % 233280; return q / 233280 }, rocks = []
  while (kind === 'dig' && rocks.length < 2) { const c = 1 + Math.floor(r() * (COLS - 2)) + COLS * (1 + Math.floor(r() * (ROWS - 2))); if (!rocks.some((o) => o.c === c)) rocks.push({ c, hp: TOUGH }) }
  return { kind, d: Array(COLS * ROWS).fill(0), rocks, at: -1, n: 0, wait: 0, spots: Array.from({ length: SPOTS }, () => [0.2 + r() * 0.6, 0.22 + r() * 0.56]), hit: 0, done: false }
}
export const rockAt = (s, c) => s.rocks.find((o) => o.c === c && o.hp > 0 && s.d[c] > 0)
const cell = (u, v) => (u < 0 || v < 0 || u >= 1 || v >= 1 ? -1 : Math.floor(u * COLS) + COLS * Math.floor(v * ROWS))
const over = (s) => { if (!s.done && s.rocks.every((o) => o.hp <= 0) && s.d.filter((x) => x >= DEEP).length >= ENOUGH) { s.done = true; return [{ k: 'done' }] } return [] }
/** the finger is at (u, v), 0…1 over the pit, and presses. A square gives way once each time the spade comes into it */
export function digAt(s, u, v, dt = 0) {
  if (s.done || s.kind !== 'dig') return []; const c = cell(u, v); s.wait -= dt; if (c === s.at && s.wait > 0) return []; s.at = c; s.wait = 0.26; if (c < 0) return []; const at = { u: ((c % COLS) + 0.5) / COLS, v: (Math.floor(c / COLS) + 0.5) / ROWS }
  if (rockAt(s, c)) return [{ k: 'clank', ...at }]; if (s.d[c] >= DEEP) return []; s.d[c]++; s.n++; const o = rockAt(s, c); return [{ k: 'dig', deep: s.d[c], n: s.n, ...at }, ...(o ? [{ k: 'rock', ...at }] : []), ...over(s)]
}
/** a tap: the pickaxe on a rock, or on the bright spot of the stone */
export function digTap(s, u, v) {
  if (s.done) return []; if (s.kind === 'dig') { const c = cell(u, v), o = c >= 0 && rockAt(s, c); if (!o) return []; o.hp--; const at = { u: ((c % COLS) + 0.5) / COLS, v: (Math.floor(c / COLS) + 0.5) / ROWS }; if (o.hp > 0) return [{ k: 'crack', n: TOUGH - o.hp, ...at }]; s.d[c] = DEEP; return [{ k: 'smash', ...at }, ...over(s)] }
  const p = s.spots[s.hit]; if (!p || u < -0.1 || v < -0.1 || u > 1.1 || v > 1.1) return []; if (Math.hypot(u - p[0], (v - p[1]) * 0.8) > 0.15) return [{ k: 'clank', u, v }]; s.hit++; if (s.hit < SPOTS) return [{ k: 'crack', n: s.hit, u: p[0], v: p[1] }]; s.done = true; return [{ k: 'smash', u: 0.5, v: 0.5, all: true }, { k: 'done' }]
}
const LOOK = { treasure: ['เจอหีบสมบัติ!', 'หลุมเปล่า ไม่ใช่ที่นี่'], tracking: ['เจอรังแล้ว!', 'ไม่ใช่รังนี้'], relic: ['แท่นเปิดแล้ว!', 'ชิ้นส่วนยังไม่ครบ'], temple: ['ผนึกเปิดแล้ว!', 'ผิดลำดับ'] }

/** onDone() does the action and returns true or false · onClose() after the picture of it */
export default function DigHand({ obj, bg = 'map_forest', seed = 1, calm = false, onDone, onClose, onCancel }) {
  const kind = DIG_OF[obj], cv = useRef(null), st = useRef(null), sent = useRef(false), cb = useRef(null), out = useRef(null), [say, setSay] = useState(0), [end, setEnd] = useState(null); st.current ??= freshDig(kind, seed); cb.current = { onDone, onClose, onCancel }
  const finish = () => { if (sent.current) return; sent.current = true; out.current = { ok: !!cb.current.onDone(), t: 0 }; setEnd(LOOK[obj][out.current.ok ? 0 : 1]) }
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') { if (!sent.current) cb.current.onCancel() } else if (e.key === 'Enter') finish(); else return; e.preventDefault(); e.stopPropagation() }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const c = cv.current, g = c.getContext('2d'), fx = makeFx(calm), s = st.current; let raf = 0, last = performance.now(), t = 0, W = 1, H = 1, p = null, hover = null, swing = 0, shut = false; for (const n of ['gv/t_shovel', 'gv/t_pick', 'gv/t_rock', 'gv/t_seal', 'gv/t_shrine', 'chest_closed', 'chest_open', bg]) img(n)
    const box = () => { const w = Math.min(kind === 'dig' ? 560 : 380, W - 40), h = Math.min(w * (kind === 'dig' ? 0.74 : 0.86), H * 0.5); return { x: (W - w) / 2, y: H * 0.5 - h * 0.5, w, h } }, at = (q) => { const b = box(); return [(q.x - b.x) / b.w, (q.y - b.y) / b.h] }
    const heard = (l) => { const b = box(); for (const e of l) { const x = b.x + b.w * (e.u ?? 0.5), y = b.y + b.h * (e.v ?? 0.5)
      if (e.k === 'dig') { swing = 1; sfx(e.deep > 1 ? 'step_dirt' : 'step_grass'); if (e.n % 3 === 0) rise(e.n / 3, 0.04); fx.spark(x, y, { n: 11, sp: 230, up: 160, grav: 700, colors: e.deep > 1 ? ['#451a03', '#78350f', '#92400e'] : ['#4d7c0f', '#a16207', '#78350f'], size: 5 }); if (e.n === 13) setSay(1) } else if (e.k === 'rock') { sfx('clash'); setSay(2); fx.ring(x, y, { r: b.w * 0.11, c: '#cbd5e1', w: 6 }) } else if (e.k === 'clank') { swing = 1; sfx('block'); fx.spark(x, y, { n: 6, sp: 180, colors: ['#fde047', '#fff'] }) }
      else if (e.k === 'crack') { swing = 1; sfx('clash'); rise(e.n * 3, 0.05); fx.spark(x, y, { n: 14, sp: 260, colors: ['#cbd5e1', '#fff', '#64748b'] }); fx.pow(6, 0.02) } else if (e.k === 'smash') { swing = 1; sfx('snap'); sfx('boom'); fx.gv(e.all ? 'groundcrack' : 'impact', x, y, b.w * (e.all ? 0.95 : 0.3), { life: 0.5 }); fx.spark(x, y, { n: e.all ? 40 : 22, sp: e.all ? 420 : 300, size: 7, colors: ['#94a3b8', '#cbd5e1', '#475569', '#fff'] }); fx.smoke(x, y, { n: 6, r: 14, spread: b.w * 0.2 }); fx.pow(e.all ? 16 : 9, 0.05); if (s.kind === 'dig' && s.rocks.every((o) => o.hp <= 0)) setSay(1) } else if (e.k === 'done') setTimeout(finish, calm ? 100 : 260) } }
    /** what was there: called once, when the answer is known */
    const shown = (o) => { const b = box(), x = b.x + b.w / 2, y = b.y + b.h / 2; if (o.ok) { sfx('levelup'); sfx('perfect'); fx.light('#fde047', 0.5); fx.rays(x, y, { c: '#fde047', r: b.w * 0.7, n: 16, life: 1.5 }); if (kind === 'dig') fx.gv('coinshower', x, y - b.h * 0.12, b.h * 0.8, { life: 0.9, delay: 0.25 }); fx.spark(x, y, { n: 34, sp: 380, colors: ['#fde047', '#fff', '#f59e0b'] }); fx.pow(10, 0.05) } else { sfx('fail'); fx.smoke(x, y, { n: 9, r: 14, spread: b.w * 0.3, c: '#a8a29e' }); fx.pow(5, 0) } }
    const zoom = (r) => (r.width > 900 ? Math.min(1.7, r.width / 1100, r.height / 560) : 1), pos = (e) => { const r = c.getBoundingClientRect(), Z = zoom(r); return { x: (e.clientX - r.left) / Z, y: (e.clientY - r.top) / Z } }
    const dn = (e) => { e.preventDefault(); if (out.current) { if (out.current.t > 0.6) out.current.t = 9; return } if (p) return; c.setPointerCapture?.(e.pointerId); p = { ...pos(e), id: e.pointerId }; const q = at(p); heard(digTap(s, ...q)); s.at = -1; s.wait = 0; heard(digAt(s, ...q)) }
    const mv = (e) => { if (p && e.pointerId === p.id) { const a = { x: p.x, y: p.y }; Object.assign(p, pos(e)); const n = Math.max(1, Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / 18)); for (let i = 1; i <= n; i++) heard(digAt(s, ...at({ x: a.x + ((p.x - a.x) * i) / n, y: a.y + ((p.y - a.y) * i) / n }))) } else if (!p && e.pointerType === 'mouse') hover = pos(e) }, up = (e) => { if (p && e.pointerId === p.id) { hover = e.pointerType === 'mouse' ? { x: p.x, y: p.y } : null; p = null } }
    c.addEventListener('pointerdown', dn); c.addEventListener('pointermove', mv); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up)
    const frame = (now) => {
      raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000), r = c.getBoundingClientRect(), Z = zoom(r), d = Math.min(2, devicePixelRatio || 1) * Z; last = now; t += dt; W = Math.max(1, r.width / Z); H = Math.max(1, r.height / Z); if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d) }
      if (W < 80 || H < 80) return; if (p && !out.current) heard(digAt(s, ...at(p), dt)); swing = Math.max(0, swing - dt * 6); fx.update(dt); const o = out.current; if (o) { if (!o.t) shown(o); o.t += dt; if (o.t > (o.ok ? 2.1 : 1.7) && !shut) { shut = true; cb.current.onClose() } }
      g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingEnabled = false; g.save(); if (fx.shake > 0) g.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake); const b = box(); cover(g, bg, -10, -10, W + 20, H + 20, { ay: 0.6, dark: 0.5 })
      if (kind === 'dig') pit(g, s, b, o, t); else slab(g, s, b, o, t, obj, calm)
      // the tool in his hand: a spade, the pickaxe over a rock
      const h = p || hover, q = h && at(h), pick = kind === 'stone' || (q && rockAt(s, cell(...q))) || (!h && s.rocks.some((k) => k.hp > 0 && s.d[k.c] > 0)); if (!o && !s.done) { const idle = kind === 'stone' ? s.spots[s.hit] : null, hx = h?.x ?? (idle ? b.x + b.w * idle[0] : b.x + b.w * (0.5 + Math.sin(t * 1.7) * 0.38)), hy = h?.y ?? (idle ? b.y + b.h * idle[1] : b.y + b.h * 0.5); g.globalAlpha = h ? 1 : 0.7; pic(g, pick ? 'gv/t_pick' : 'gv/t_shovel', hx + (pick ? 20 : -18), hy + (pick ? 34 : 8), 72, { rot: pick ? -0.7 * swing + (h ? 0 : Math.sin(t * 5) * 0.2) : 0.45 * swing + (p ? Math.sin(t * 16) * 0.08 : 0) }); g.globalAlpha = 1 }
      fx.draw(g); if (!o) { const u = kind === 'dig' ? Math.min(1, (s.d.reduce((a, x) => a + x, 0) + s.rocks.reduce((a, x) => a + (TOUGH - x.hp), 0)) / (ENOUGH * DEEP + s.rocks.length * TOUGH)) : s.hit / SPOTS; g.fillStyle = '#0b1220'; g.fillRect(b.x - 2, b.y + b.h + 24, b.w + 4, 14); g.fillStyle = '#fde047'; g.fillRect(b.x, b.y + b.h + 26, b.w * u, 10) }
      g.restore(); if (fx.flash > 0) { g.globalAlpha = Math.min(0.7, fx.flash); g.fillStyle = fx.fc; g.fillRect(0, 0, W, H); g.globalAlpha = 1 } window.__dig = s
    }; raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); delete window.__dig; c.removeEventListener('pointerdown', dn); c.removeEventListener('pointermove', mv); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const line = SAY[kind][Math.min(say, SAY[kind].length - 1)]
  return createPortal(<div className="ghand dig" data-testid="dig-hand" data-kind={kind} data-end={end ? 1 : 0}>
    <canvas ref={cv} data-testid="dig-canvas" />
    <b className={end ? 'end' : ''}>{end || (words.pc ? line.replaceAll('แตะ', 'คลิก') : line)}</b>
    <div><button type="button" className="px-btn" onClick={onCancel} disabled={!!end} data-testid="dig-cancel">ยกเลิก</button><button type="button" className="px-btn ready" onClick={finish} disabled={!!end} data-testid="dig-skip">ทำให้เลย</button></div>
  </div>, document.body)
}

const SOIL = [['#5b8c3a', '#6fa548', '#3f6b27'], ['#9a6234', '#b2763f', '#6b4020'], ['#4a2a14', '#5b3519', '#2b1608']]
/** the pit from above: grass, earth, deep earth, an edge of shadow where one square lies lower than its neighbour */
function pit(g, s, b, o, t) {
  const w = b.w / COLS, h = b.h / ROWS; g.fillStyle = 'rgba(2,6,23,.5)'; g.fillRect(b.x - 10, b.y - 6, b.w + 20, b.h + 20); g.fillStyle = '#0b1220'; g.fillRect(b.x - 5, b.y - 5, b.w + 10, b.h + 10)
  for (let c = 0; c < COLS * ROWS; c++) { const i = c % COLS, j = Math.floor(c / COLS), x = b.x + i * w, y = b.y + j * h, k = o ? DEEP : s.d[c], [a, l, dk] = SOIL[k]; g.fillStyle = a; g.fillRect(x, y, w + 1, h + 1); for (let q = 0; q < 9; q++) { g.fillStyle = q % 3 ? dk : l; const px = ((q * 37 + c * 53) % 97) / 97, py = ((q * 61 + c * 29) % 89) / 89; g.fillRect(x + 3 + px * (w - 12), y + 3 + py * (h - 10), k ? 6 : 4, k ? 4 : 7) } }
  for (let c = 0; c < COLS * ROWS && !o; c++) { const i = c % COLS, j = Math.floor(c / COLS), x = b.x + i * w, y = b.y + j * h, k = s.d[c], up = j ? s.d[c - COLS] : 0, le = i ? s.d[c - 1] : 0, z = h * 0.13; if (up < k) { g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(x, y, w + 1, z * (k - up)) } if (le < k) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y, z * 0.7 * (k - le), h + 1) } }
  if (!o) { for (const q of s.rocks) if (q.hp > 0 && s.d[q.c] > 0) { const x = b.x + ((q.c % COLS) + 0.5) * w, y = b.y + (Math.floor(q.c / COLS) + 0.92) * h, n = TOUGH - q.hp; pic(g, 'gv/t_rock', x, y, h * 0.86); g.strokeStyle = '#0b1220'; g.lineWidth = 3; for (let i = 0; i < n * 2; i++) { g.beginPath(); g.moveTo(x, y - h * 0.42); g.lineTo(x + Math.cos(i * 1.7 + 0.4) * w * 0.32, y - h * 0.42 + Math.sin(i * 1.7 + 0.4) * h * 0.32); g.stroke() } g.strokeStyle = '#fde047'; g.globalAlpha = 0.5 + Math.sin(t * 7) * 0.4; g.beginPath(); g.arc(x, y - h * 0.42, w * 0.5, 0, 7); g.stroke(); g.globalAlpha = 1 } return }
  const x = b.x + b.w / 2, y = b.y + b.h / 2, u = Math.min(1, o.t / 0.45), e = 1 - (1 - u) ** 3; g.fillStyle = '#140a04'; g.beginPath(); g.ellipse(x, y + b.h * 0.12, b.w * 0.34, b.h * 0.3, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,214,170,.18)'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y + b.h * 0.13, b.w * 0.34, b.h * 0.3, 0, 0.2, 2.94); g.stroke()
  if (o.ok) pic(g, o.t < 0.55 ? 'chest_closed' : 'chest_open', x, y + b.h * (0.42 - e * 0.1), b.h * 0.6 * (0.5 + e * 0.5) * (o.t > 0.55 && o.t < 0.72 ? 1.12 : 1)); else { text(g, '…', x, y + b.h * 0.08, 60, '#a8a29e'); const q = (o.t * 0.5) % 1; pic(g, 'gv/g_bug', x + (q - 0.5) * b.w * 0.4, y + b.h * 0.22, 34) }
}
/** the stone over a shrine or a seal; what it covers shines through the cracks */
function slab(g, s, b, o, t, obj, calm) {
  const x = b.x + b.w / 2, y = b.y + b.h / 2, under = obj === 'temple' ? 'gv/t_seal' : 'gv/t_shrine'; if (o) { const u = Math.min(1, o.t / 0.5), z = b.h * (0.72 + u * 0.14); if (o.ok) { g.fillStyle = 'rgba(253,224,71,.28)'; g.beginPath(); g.arc(x, y, z * 0.62, 0, 7); g.fill() } g.save(); g.translate(x + (o.ok || calm ? 0 : Math.sin(o.t * 60) * 5 * Math.max(0, 1 - o.t)), y); if (obj === 'temple' && o.ok && !calm) g.rotate(o.t * 1.4); pic(g, under, 0, z * 0.5, z, { alpha: o.ok ? 1 : 0.75 }); g.restore(); return }
  g.fillStyle = 'rgba(2,6,23,.55)'; g.fillRect(b.x + 8, b.y + 14, b.w, b.h); g.fillStyle = '#0b1220'; g.fillRect(b.x - 5, b.y - 5, b.w + 10, b.h + 10); g.fillStyle = '#64748b'; g.fillRect(b.x, b.y, b.w, b.h); g.fillStyle = '#94a3b8'; g.fillRect(b.x, b.y, b.w, b.h * 0.05); g.fillStyle = '#475569'; g.fillRect(b.x, b.y + b.h * 0.93, b.w, b.h * 0.07); for (let i = 0; i < 46; i++) { g.fillStyle = i % 2 ? 'rgba(15,23,42,.24)' : 'rgba(255,255,255,.14)'; g.fillRect(b.x + ((i * 71) % 97) * 0.0098 * b.w, b.y + b.h * 0.06 + ((i * 43) % 89) * 0.0094 * b.h, 9, 5) }
  for (let i = 0; i < s.hit; i++) { const [u, v] = s.spots[i], cx = b.x + u * b.w, cy = b.y + v * b.h; for (const [w, c] of [[9, '#0b1220'], [4, '#fde68a']]) { g.strokeStyle = c; g.lineWidth = w; for (let j = 0; j < 5; j++) { const a = j * 1.26 + i, l = b.w * (0.12 + ((j * 7 + i * 3) % 5) * 0.03); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * l * 0.5 + 6, cy + Math.sin(a) * l * 0.5 - 5); g.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.stroke() } } }
  const p = s.spots[s.hit]; if (p) { const cx = b.x + p[0] * b.w, cy = b.y + p[1] * b.h, q = calm ? 0.5 : (t * 1.3) % 1; g.fillStyle = 'rgba(253,224,71,.4)'; g.beginPath(); g.arc(cx, cy, 20 + Math.sin(t * 7) * 3, 0, 7); g.fill(); g.strokeStyle = '#fde047'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 24, 0, 7); g.stroke(); g.globalAlpha = 1 - q; g.beginPath(); g.arc(cx, cy, 24 + q * 34, 0, 7); g.stroke(); g.globalAlpha = 1 }
}
