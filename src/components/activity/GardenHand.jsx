/**
 * The garden by hand (owner 26 Dec 2026, round three): till, sow, water until the soil is dark, pick the caterpillars into the basket,
 * sweep the sickle through the ripe row. Looks and feel only: when the work is done onDone() runs the same action the button always ran,
 * so two cares a day, growing time, scores and harvest are untouched. "ทำให้เลย" does it at once; leaving spends nothing.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cover, img, makeFx, pic, text, words } from '../arcade/paint'
import { sfx, rise } from '../../lib/sfx'

const KEY = 'act:garden:hand'
export const handOn = () => { try { return localStorage.getItem(KEY) !== '0' } catch { return true } }
export const setHand = (on) => { try { localStorage.setItem(KEY, on ? '1' : '0') } catch { /* private window */ } }
/** what to do, the tool in his hand */
export const WORK = {
  plant: { t: ['ลากจอบไปมา พรวนดินให้ทั่ว', 'ลากไปตามหลุม หย่อนเมล็ด'], tool: ['gv/g_hoe', 'gv/g_seed'] }, water: { t: ['กดค้างแล้วลาก รดจนดินเข้มทั้งแปลง'], tool: ['gv/g_can'] }, drain: { t: ['ลากถังไปตักน้ำที่ขังออก'], tool: ['gv/g_bucket'] },
  shade: { t: ['ลากร่มไปกางบนแปลง'], tool: ['gv/g_parasol'] }, sun: { t: ['ลากร่มออกไปนอกแปลง'], tool: ['gv/g_parasol'] }, fertilize: { t: ['ลากไปมา โรยปุ๋ยให้ทั่วแปลง'], tool: ['gv/i_dust'] },
  pest: { t: ['แตะหนอน เก็บลงตะกร้าให้หมด'], tool: [null] }, harvest: { t: ['ปัดเคียวผ่านทั้งแถวในครั้งเดียว'], tool: ['gv/g_sickle'] },
}
const N = 9, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u
/** a fresh piece of work: cells of the bed, bugs, puddles, stalks */
export function freshWork(kind) {
  return { kind, phase: 0, cells: Array(N).fill(0), n: 0, strokes: 0, missed: 0, done: 0, umb: kind === 'sun' ? { x: 0.5, in: 1 } : { x: 0.06, in: 0 }, bugs: kind === 'pest' ? [0, 1, 2, 3, 4].map((i) => ({ i, x: 0.12 + i * 0.19, got: 0 })) : [], pools: kind === 'drain' ? [0.16, 0.4, 0.63, 0.86].map((x) => ({ x, v: 1 })) : [], cut: kind === 'harvest' ? Array(7).fill(0) : [] }
}
/** the finger is at u (0…1 along the bed), v (0…1 = on the bed); down = it presses, how long since the last picture. Returns what happened */
export function workAt(s, u, v, down, dt, from = u) {
  const ev = [], on = v > -0.55 && v < 1.5; if (s.done) return ev; const lo = Math.min(u, from) - 0.055, hi = Math.max(u, from) + 0.055, over = (x) => down && on && x > lo && x < hi
  const cellsBy = (add, k) => { for (let i = 0; i < N; i++) { const x = (i + 0.5) / N; if (s.cells[i] < 1 && over(x)) { s.cells[i] = Math.min(1, s.cells[i] + add); if (s.cells[i] >= 1) { s.n++; ev.push({ k, x, n: s.n }) } } } return s.cells.every((c) => c >= 1) }
  if (s.kind === 'plant') { if (s.phase === 0) { if (cellsBy(0.34 + dt * 3, 'till')) { s.phase = 1; s.cells = Array(N).fill(0); s.n = 0; ev.push({ k: 'next' }) } } else if (cellsBy(1, 'seed')) s.done = 1 }
  else if (s.kind === 'water') { if (cellsBy(dt * 2.6, 'wet')) s.done = 1 } else if (s.kind === 'fertilize') { if (cellsBy(0.5, 'dust')) s.done = 1 }
  else if (s.kind === 'drain') { for (const p of s.pools) if (p.v > 0 && over(p.x)) { p.v = 0; s.n++; ev.push({ k: 'scoop', x: p.x, n: s.n }) } if (s.pools.every((p) => p.v <= 0)) s.done = 1 }
  else if (s.kind === 'shade' || s.kind === 'sun') { if (down && s.umb.held) { s.umb.x = clamp(u, -0.15, 1.15); s.umb.y = v } }
  else if (s.kind === 'harvest') { for (let i = 0; i < s.cut.length; i++) { const x = (i + 0.5) / s.cut.length; if (!s.cut[i] && down && v > -1.6 && v < 1.6 && x > lo && x < hi) { s.cut[i] = 1; s.n++; ev.push({ k: 'cut', x, i, n: s.n }) } } if (s.cut.every(Boolean)) s.done = 1 }
  if (s.done) ev.push({ k: 'done', perfect: s.kind === 'harvest' ? s.strokes <= 1 : s.strokes <= 3 }); return ev
}
/** the finger goes down or up at (u, v): takes the umbrella, picks a bug, puts the umbrella */
export function workTap(s, u, v, down) {
  const ev = []; if (s.done) return ev; if (down) s.strokes++
  if (down && s.kind === 'pest') { const b = s.bugs.filter((q) => !q.got).sort((a, c) => Math.abs(a.x - u) - Math.abs(c.x - u))[0]; if (b && Math.abs(b.x - u) < 0.12 && v > -1.4 && v < 1.6) { b.got = 1; s.n++; ev.push({ k: 'pick', x: b.x, i: b.i, n: s.n }); if (s.bugs.every((q) => q.got)) { s.done = 1; ev.push({ k: 'done', perfect: s.strokes <= s.bugs.length + 1 }) } } }
  if (s.kind === 'shade' || s.kind === 'sun') { if (down) s.umb.held = true; else if (s.umb.held) { s.umb.held = false; const mid = s.umb.x > 0.24 && s.umb.x < 0.76; if (s.kind === 'shade' ? mid : s.umb.x < 0.06 || s.umb.x > 0.94) { s.done = 1; s.umb.in = s.kind === 'shade' ? 1 : 0; ev.push({ k: 'done', perfect: s.strokes <= 1 }) } else ev.push({ k: 'no' }) } }
  return ev
}

export default function GardenHand({ kind, herb, stage = 0, line = null, calm = false, onDone, onCancel }) {
  const cv = useRef(null), st = useRef(null), done = useRef(false), [phase, setPhase] = useState(0), [end, setEnd] = useState(null); st.current ??= freshWork(kind)
  const cb = useRef(null); cb.current = { onDone, onCancel }; const finish = () => { if (!done.current) { done.current = true; cb.current.onDone() } }
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') cb.current.onCancel(); else if (e.key === 'Enter') finish(); else return; e.preventDefault(); e.stopPropagation() }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [])
  useEffect(() => {
    const c = cv.current, g = c.getContext('2d'), fx = makeFx(calm), s = st.current; let raf = 0, last = performance.now(), t = 0, W = 1, H = 1, p = null, was = null, tail = [], timer = 0; for (const n of ['g_can', 'g_sickle', 'g_hoe', 'g_basket', 'g_sprout', 'g_parasol', 'g_seed', 'g_bug', 'g_bucket', 'i_dust', 'crossslash', 'levelupglow']) img(`gv/${n}`)
    const box = () => { const w = Math.min(600, W - 36), h = Math.min(150, H * 0.2); return { x: (W - w) / 2, y: H * 0.5, w, h } }, at = (q) => { const b = box(); return [(q.x - b.x) / b.w, (q.y - b.y) / b.h] }, X = (u) => { const b = box(); return b.x + b.w * u }
    const heard = (l) => { const b = box(); for (const e of l) { const x = X(e.x ?? 0.5), y = b.y + b.h * 0.35
      if (e.k === 'till') { sfx('step_dirt'); fx.spark(x, y, { n: 9, sp: 170, colors: ['#78350f', '#a16207', '#451a03'] }) } else if (e.k === 'seed') { rise(e.n); fx.spark(x, y, { n: 4, sp: 80, colors: ['#e7e5e4', '#57534e'] }) } else if (e.k === 'wet') { sfx('plop'); fx.ring(x, y + 10, { r: 26, c: '#7dd3fc', w: 3, flat: 0.35 }) } else if (e.k === 'dust') { rise(e.n, 0.04); fx.spark(x, y, { n: 8, sp: 70, colors: ['#fde68a', '#d9f99d'], up: -20 }) }
      else if (e.k === 'scoop') { sfx('splash'); rise(e.n * 2); fx.spark(x, y, { n: 14, sp: 200, colors: ['#7dd3fc', '#e0f2fe', '#38bdf8'] }) } else if (e.k === 'pick') { sfx('pickup'); rise(e.n * 2); const q = s.bugs[e.i]; q.t = t } else if (e.k === 'cut') { sfx('slash'); rise(e.n * 2); fx.spark(x, b.y, { n: 12, sp: 260, colors: ['#86efac', '#22c55e', '#fde047'] }); fx.pow(3); s.fly ??= []; s.fly.push({ i: e.i, x, y: b.y, t: -e.n * 0.04 }) } else if (e.k === 'next') { sfx('perfect'); setPhase(1) } else if (e.k === 'no') sfx('bump')
      else if (e.k === 'done') { sfx(e.perfect ? 'perfect' : 'levelup'); fx.gv('levelupglow', W / 2, b.y + b.h, b.h * 1.15, { life: 0.7, foot: true, alpha: 0.7 }); fx.spark(W / 2, b.y, { n: 26, sp: 320, colors: ['#86efac', '#fde047', '#fff'] }); if (e.perfect) { fx.light('#fde047', 0.25); fx.rays(W / 2, b.y, { r: b.w * 0.5, life: 1 }) } setEnd(e.perfect ? 'PERFECT!' : 'เสร็จแล้ว!'); timer = setTimeout(finish, calm ? 450 : 950) } } }
    const zoom = (r) => (r.width > 900 ? Math.min(1.7, r.width / 1100, r.height / 560) : 1), pos = (e) => { const r = c.getBoundingClientRect(), Z = zoom(r); return { x: (e.clientX - r.left) / Z, y: (e.clientY - r.top) / Z } } // a big screen gets a bigger bed
    const dn = (e) => { e.preventDefault(); if (p) return; c.setPointerCapture?.(e.pointerId); p = { ...pos(e), id: e.pointerId }; was = null; heard(workTap(s, ...at(p), true)) }, mv = (e) => { if (p && e.pointerId === p.id) Object.assign(p, pos(e)); else if (!p && e.pointerType === 'mouse') s.over = pos(e) }, up = (e) => { if (!p || e.pointerId !== p.id) return; heard(workTap(s, ...at(p), false)); s.over = e.pointerType === 'mouse' ? { x: p.x, y: p.y } : null; p = null; was = null }
    c.addEventListener('pointerdown', dn); c.addEventListener('pointermove', mv); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up)
    const frame = (now) => {
      raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000), r = c.getBoundingClientRect(), Z = zoom(r), d = Math.min(2, devicePixelRatio || 1) * Z; last = now; t += dt; W = Math.max(1, r.width / Z); H = Math.max(1, r.height / Z); if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d) }
      if (p) { const [u, v] = at(p); heard(workAt(s, u, v, true, dt, was ?? u)); was = u; tail.push([p.x, p.y, t]) } tail = tail.filter((q) => t - q[2] < 0.18); fx.update(dt)
      g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingEnabled = false; g.save(); if (fx.shake > 0) g.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake); const b = box(), wet = (i) => (kind === 'water' ? s.cells[i] : kind === 'drain' ? 0.6 : 0.15), shade = s.umb.in
      cover(g, 'stage_garden', -10, -10, W + 20, H + 20, { ay: 0.6, dark: 0.28 }); if (kind === 'sun' || (kind === 'shade' && !s.done)) { g.fillStyle = 'rgba(253,224,71,.14)'; g.beginPath(); g.moveTo(W * 0.72, 0); g.lineTo(W * 0.95, 0); g.lineTo(b.x + b.w, b.y + b.h); g.lineTo(b.x, b.y + b.h); g.fill() }
      // the bed: a wooden frame, soil in cells
      g.fillStyle = 'rgba(2,6,23,.45)'; g.fillRect(b.x - 12, b.y + b.h + 6, b.w + 24, 12); g.fillStyle = '#0b1220'; g.fillRect(b.x - 13, b.y - 13, b.w + 26, b.h + 26); g.fillStyle = '#92400e'; g.fillRect(b.x - 10, b.y - 10, b.w + 20, b.h + 20); g.fillStyle = '#b45309'; g.fillRect(b.x - 10, b.y - 10, b.w + 20, 4); g.fillStyle = '#451a03'; g.fillRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6)
      for (let i = 0; i < N; i++) { const x = b.x + (i * b.w) / N, w = b.w / N, q = wet(i), tilled = kind !== 'plant' || s.phase > 0 ? 1 : s.cells[i]; g.fillStyle = `rgb(${mix(146, 62, q) | 0},${mix(92, 36, q) | 0},${mix(48, 22, q) | 0})`; g.fillRect(x, b.y, w + 1, b.h); g.fillStyle = 'rgba(0,0,0,.22)'; for (let j = 0; j < 4; j++) { const yy = b.y + (j + 0.5) * (b.h / 4); if (tilled > 0.5) { g.fillRect(x, yy, w + 1, 5); g.fillStyle = 'rgba(255,220,170,.16)'; g.fillRect(x, yy - 4, w + 1, 3); g.fillStyle = 'rgba(0,0,0,.22)' } else { g.fillRect(x + ((i * 37 + j * 23) % 9) * (w / 10), yy, w * 0.22, 4) } } if (kind === 'plant' && s.phase === 1) { const cx = x + w / 2, cy = b.y + b.h * 0.45; g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(cx, cy, w * 0.26, 7, 0, 0, 7); g.fill(); if (s.cells[i] >= 1) pic(g, s.done ? 'gv/g_sprout' : 'gv/g_seed', cx, cy + 6, s.done ? 30 : 16) } if (kind === 'fertilize' && s.cells[i] > 0) { g.fillStyle = '#fde68a'; for (let j = 0; j < 7 * s.cells[i]; j++) g.fillRect(x + ((j * 53 + i * 19) % 100) * 0.01 * w, b.y + ((j * 37 + i * 41) % 90) * 0.01 * b.h, 3, 3) } }
      for (const q of s.pools) if (q.v > 0) { const x = X(q.x), y = b.y + b.h * 0.62; g.fillStyle = 'rgba(56,189,248,.8)'; g.beginPath(); g.ellipse(x, y, b.w * 0.09, b.h * 0.2, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(224,242,254,.8)'; g.beginPath(); g.ellipse(x - b.w * 0.03, y - b.h * 0.07 + Math.sin(t * 3 + q.x * 9) * 1.5, b.w * 0.03, 3, 0, 0, 7); g.fill() }
      // the plants
      const grown = kind === 'harvest', m = grown ? s.cut.length : 5, sprite = grown || stage > 1 ? `herb_${herb}` : 'gv/g_sprout', size = grown ? Math.min(74, b.w / m) : [26, 34, 46, 60][stage]; if (kind !== 'plant') for (let i = 0; i < m; i++) { const x = X((i + 0.5) / m), y = b.y + b.h * (grown ? 0.5 : 0.36); if (s.cut[i]) { g.fillStyle = '#4d7c0f'; g.fillRect(x - 2, y - 7, 4, 9); continue } const near = p && Math.abs(p.x - x) < 60 ? Math.sign(x - p.x) * (1 - Math.abs(p.x - x) / 60) * 0.3 : 0; pic(g, sprite, x, y + 6, size * (kind === 'water' && s.cells[Math.min(N - 1, Math.floor(((i + 0.5) / m) * N))] >= 1 ? 1.08 : 1), { rot: Math.sin(t * 1.8 + i) * 0.05 + near }) }
      if (shade > 0 || s.umb.held || kind === 'shade' || kind === 'sun') { const x = X(s.umb.x), y = s.umb.held ? p?.y ?? b.y : s.umb.in ? b.y + b.h * 0.7 : b.y + b.h * 0.9, z = Math.min(230, b.w * 0.5); if (s.umb.in || s.umb.held) { g.fillStyle = 'rgba(2,6,23,.3)'; g.beginPath(); g.ellipse(x, b.y + b.h * 0.6, z * 0.62, b.h * 0.42, 0, 0, 7); g.fill() } pic(g, 'gv/g_parasol', x, y + (s.umb.held ? z * 0.4 : 0), z * (s.umb.in || s.umb.held ? 1 : 0.7), { rot: s.umb.held ? Math.sin(t * 7) * 0.05 : s.umb.in ? 0 : -0.35 }) }
      // the basket waits below; what is picked or cut flies into it
      const bx = W / 2, by = b.y + b.h + Math.min(150, H * 0.17); if (kind === 'pest' || grown) { const puff = s.puff > 0 ? (s.puff -= dt * 5) : 0; g.fillStyle = 'rgba(2,6,23,.4)'; g.beginPath(); g.ellipse(bx, by, 52, 11, 0, 0, 7); g.fill(); pic(g, 'gv/g_basket', bx, by, 84 * (1 + Math.max(0, puff) * 0.12)); text(g, `${s.n}/${grown ? m : s.bugs.length}`, bx, by + 20, 18, '#fde047') }
      const land = (q) => { if (!q.in) { q.in = true; s.puff = 1; sfx('plop'); fx.spark(bx, by - 50, { n: 5, sp: 90 }) } }
      for (const q of s.bugs) { const x0 = X(q.x), y0 = b.y + b.h * 0.42; if (!q.got) { const w = Math.sin(t * 2 + q.i * 2) * 10, y = y0 + Math.abs(Math.sin(t * 5 + q.i)) * -3; g.fillStyle = 'rgba(253,224,71,.22)'; g.beginPath(); g.arc(x0 + w, y - 8, 27 + Math.sin(t * 5 + q.i) * 2, 0, 7); g.fill(); pic(g, 'gv/g_bug', x0 + w, y + 9, 30, { flip: Math.cos(t * 2 + q.i * 2) < 0 }) } else if (!q.in) { const u = (t - q.t) / 0.45; if (u >= 1) land(q); else pic(g, 'gv/g_bug', mix(x0, bx, u), mix(y0, by - 46, u) - Math.sin(u * 3.14) * 110, 30, { rot: u * 9 }) } }
      for (const q of s.fly || []) { q.t += dt; if (q.in) continue; const u = clamp(q.t / 0.55, 0, 1); if (u >= 1) land(q); else pic(g, `herb_${herb}`, mix(q.x, bx, u), mix(q.y, by - 40, u) - Math.sin(u * 3.14) * 130, size * (1 - u * 0.35), { rot: u * 5 }) }
      // the tool in his hand
      const h = p || s.over, tool = WORK[kind].tool[Math.min(s.phase, WORK[kind].tool.length - 1)], hx = h?.x ?? b.x + b.w * (0.5 + Math.sin(t * 1.6) * 0.42), hy = h?.y ?? b.y + b.h * 0.1; if (!s.done && tool && kind !== 'shade' && kind !== 'sun') {
        if (kind === 'harvest' && tail.length > 1) { g.strokeStyle = 'rgba(224,242,254,.85)'; g.lineCap = 'round'; tail.forEach((q, i) => { if (!i) return; g.lineWidth = (i / tail.length) * 12; g.beginPath(); g.moveTo(tail[i - 1][0], tail[i - 1][1]); g.lineTo(q[0], q[1]); g.stroke() }) }
        const z = { 'gv/g_seed': 26, 'gv/i_dust': 48 }[tool] || 78, work = p ? 1 : 0; g.globalAlpha = h ? 1 : 0.65; pic(g, tool, hx + (kind === 'water' ? -34 : 0), hy + (kind === 'plant' && s.phase === 0 ? 20 : kind === 'water' ? -14 : z * 0.4), z, { rot: kind === 'water' ? (work ? 0.55 : 0.1) : kind === 'plant' && s.phase === 0 ? Math.sin(t * 14) * 0.35 * work : kind === 'harvest' ? -0.4 + Math.sin(t * 10) * 0.2 * work : 0 }); g.globalAlpha = 1
        if (kind === 'water' && p) { sfxPour(t); for (let i = 0; i < (calm ? 1 : 3); i++) fx.l.length < 300 && fx.spark(hx + 12 + Math.random() * 22, hy - 4, { n: 1, sp: 30, up: -120, grav: 700, colors: ['#7dd3fc', '#e0f2fe', '#38bdf8'], life: 0.4, size: 4 }) } if (kind === 'fertilize' && p && !calm) fx.spark(hx, hy, { n: 1, sp: 40, up: -60, colors: ['#fde68a', '#fef9c3'], life: 0.4 }) }
      fx.draw(g); g.restore(); if (fx.flash > 0) { g.globalAlpha = fx.flash; g.fillStyle = fx.fc; g.fillRect(0, 0, W, H); g.globalAlpha = 1 } window.__garden = s
    }; let pour = 0; const sfxPour = (now) => { if (now - pour > 0.34) { pour = now; sfx('plop') } }; raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); clearTimeout(timer); delete window.__garden; c.removeEventListener('pointerdown', dn); c.removeEventListener('pointermove', mv); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const say = WORK[kind].t[Math.min(phase, WORK[kind].t.length - 1)]
  return createPortal(<div className="ghand" data-testid="garden-hand" data-kind={kind} data-phase={phase} data-end={end ? 1 : 0}>
    <canvas ref={cv} data-testid="garden-canvas" />
    <b className={end ? 'end' : ''}>{end || (words.pc ? say.replaceAll('แตะ', 'คลิก') : say)}</b>
    <div><button type="button" className="px-btn" onClick={onCancel} disabled={!!end} data-testid="ghand-cancel">ยกเลิก</button><button type="button" className="px-btn ready" onClick={finish} data-testid="ghand-skip">ทำให้เลย</button></div>{line && <small>{line}</small>}
  </div>, document.body)
}
