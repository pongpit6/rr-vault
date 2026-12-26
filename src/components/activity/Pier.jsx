/**
 * What makes the pier alive (owner 26 Dec 2026, seven points for the fishing): rain rings, fireflies and the moon by the real clock, the fish
 * held up with its weight counting up, and a grill when fish become supplies. Looks and touch only: which fish, its grade, its weight and what a
 * meal gives are decided in lib/activities/fish.js and lib/herbFish.js as before.
 */
import { useEffect, useRef, useState } from 'react'
import * as HF from '../../lib/herbFish'
import { todOf } from '../../lib/timeOfDay'
import { bkkHour, todayBkk } from '../../lib/bkkDate'
import { FishPic } from '../aqua/Pic'
import { sfx, rise } from '../../lib/sfx'

/** how full the moon is tonight, 0 = new … 0.5 = full */
export const moonAge = (day) => { const d = (Date.parse(`${day}T12:00:00Z`) - Date.parse('2024-01-11T11:57:00Z')) / 86400e3 / 29.530588; return d - Math.floor(d) }
/** rain on the water, fireflies over the reeds, the moon and its road on the lake; top = where the water begins (0…1) */
export function PierAir({ rain = false, calm = false, top = 0.62 }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current, g = c?.getContext('2d'); if (!g) return; let raf = 0, last = 0, on = true; const rings = [], drops = Array.from({ length: 46 }, () => [Math.random(), Math.random(), 0.6 + Math.random() * 0.6]), flies = Array.from({ length: 16 }, () => [Math.random(), Math.random(), Math.random() * 7, 0.5 + Math.random()]), glints = Array.from({ length: 22 }, () => [Math.random(), Math.random(), Math.random() * 7]), age = moonAge(todayBkk())
    const draw = (now) => {
      if (!on) return; if (!calm) raf = requestAnimationFrame(draw); if (!calm && now - last < 33) return; const dt = Math.min(0.06, (now - last) / 1000 || 0.03); last = now; const w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h } g.clearRect(0, 0, w, h); const t = now / 1000, k = todOf().id, y0 = h * top, dark = k === 'night' || k === 'evening'
      if (k === 'night') { const hr = bkkHour(), p = ((hr + 5) % 24) / 10, mx = w * (0.16 + 0.7 * Math.min(1, p)), my = h * (0.2 - 0.09 * Math.sin(Math.min(1, p) * Math.PI)) + 6, r = Math.max(9, h * 0.05); g.fillStyle = 'rgba(8,16,48,.3)'; g.fillRect(0, 0, w, h); const q = g.createRadialGradient(mx, my, r * 0.6, mx, my, r * 4.4); q.addColorStop(0, 'rgba(254,249,195,.38)'); q.addColorStop(1, 'rgba(254,249,195,0)'); g.fillStyle = q; g.fillRect(mx - r * 5, my - r * 5, r * 10, r * 10); g.save(); g.beginPath(); g.arc(mx, my, r, 0, 7); g.clip(); g.fillStyle = '#fef9c3'; g.fillRect(mx - r, my - r, r * 2, r * 2); g.fillStyle = 'rgba(15,23,60,.92)'; const off = age < 0.5 ? -age * 4 * r : (1 - age) * 4 * r; g.beginPath(); g.arc(mx + off, my, r * 1.02, 0, 7); g.fill(); g.restore(); g.fillStyle = 'rgba(254,249,195,.5)'; for (let i = 0; i < 13; i++) { const yy = y0 + ((h - y0) * i) / 13, ww = (8 + i * 4) * (0.6 + 0.4 * Math.sin(t * 2 + i * 1.7)); g.globalAlpha = 0.55 - i * 0.03; g.fillRect(mx - ww / 2 + Math.sin(t + i) * 4, yy, ww, 2) } g.globalAlpha = 1 }
      g.fillStyle = '#fff'; for (const q of glints) { const s = Math.sin(t * 1.6 + q[2]); if (s < 0.4) continue; g.globalAlpha = (s - 0.4) * (dark ? 0.35 : 0.6); g.fillRect(q[0] * w, y0 + q[1] * (h - y0), 9 * s, 2) } g.globalAlpha = 1
      if (dark) for (const q of flies) { const s = 0.5 + 0.5 * Math.sin(t * 2.2 * q[3] + q[2]), x = (q[0] + Math.sin(t * 0.3 + q[2]) * 0.03) * w, y = h * 0.4 + q[1] * h * 0.42 + Math.sin(t * 0.8 + q[2] * 2) * 9; g.globalAlpha = 0.25 * s; g.fillStyle = '#d9f99d'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.globalAlpha = 0.9 * s; g.fillRect(x - 1.5, y - 1.5, 3, 3) } g.globalAlpha = 1
      if (rain) { g.fillStyle = 'rgba(30,41,59,.16)'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(207,232,245,.55)'; g.lineWidth = 1.5; g.beginPath(); for (const q of drops) { q[1] += dt * 2.3 * q[2]; q[0] -= dt * 0.22; if (q[1] > 1) { q[1] = -0.05; q[0] = Math.random() * 1.2 } g.moveTo(q[0] * w, q[1] * h); g.lineTo(q[0] * w + 3, q[1] * h - 17 * q[2]) } g.stroke(); if (rings.length < 30) for (let i = 0; i < 2; i++) rings.push([Math.random(), Math.random(), 0]) } else if (Math.random() < dt * 0.5 && rings.length < 4) rings.push([0.45 + Math.random() * 0.5, Math.random() * 0.8, 0])
      for (const q of rings) { q[2] += dt * (rain ? 1.8 : 0.9); const e = 1 - q[2]; if (e <= 0) continue; g.globalAlpha = 0.6 * e; g.strokeStyle = '#e0f2fe'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(q[0] * w, y0 + q[1] * (h - y0), 3 + q[2] * (rain ? 13 : 26), 1 + q[2] * (rain ? 4 : 8), 0, 0, 7); g.stroke() } g.globalAlpha = 1; for (let i = rings.length - 1; i >= 0; i--) if (rings[i][2] >= 1) rings.splice(i, 1)
    }; raf = requestAnimationFrame(draw); return () => { on = false; cancelAnimationFrame(raf) }
  }, [rain, calm, top])
  return <canvas ref={ref} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden data-testid="pier-air" data-rain={rain ? 1 : 0} />
}

/** the catch is held up: rays in the colour of its rarity, then its weight runs up. A tap goes on */
export function CatchShow({ rc, onDone }) {
  const s = HF.FISH_SP[rc.sp], c = HF.RARITY_COLOR[s.rarity], [g, setG] = useState(0), end = useRef(onDone); end.current = onDone
  useEffect(() => {
    let raf = 0, n = 0; const t0 = performance.now(), run = (now) => { const u = Math.max(0, Math.min(1, (now - t0 - 450) / 800)), e = 1 - (1 - u) ** 3; setG(Math.round(rc.weightG * e)); if (u > 0 && u < 1 && ++n % 6 === 0) rise(Math.floor(u * 14)); if (u < 1) raf = requestAnimationFrame(run); else sfx(s.rarity === 'epic' || s.rarity === 'rare' ? 'levelup' : 'stamp') }; raf = requestAnimationFrame(run)
    const t = setTimeout(() => end.current(), s.rarity === 'common' ? 1900 : 2500); return () => { cancelAnimationFrame(raf); clearTimeout(t) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <button type="button" className={`catch-show r-${s.rarity}`} style={{ '--c': c }} onClick={onDone} data-testid="fish-show" aria-label={`จับได้ ${s.name} แตะเพื่อดูผล`}><i aria-hidden /><span className="cs-fish"><FishPic sp={rc.sp} size={190} /></span><b>{s.name}</b><em>{HF.RARITY_TH[s.rarity]}{rc.grade === 'perfect' ? ' · PERFECT' : ''}</em><strong className="num">{g.toLocaleString()} กรัม</strong></button>
}

/** over the fire: turn it when it is golden, twice. The meal is the same however it is turned; the button beside it does it at once */
export function Grill({ fish, line, onDone, onCancel }) {
  const [side, setSide] = useState(0), [word, setWord] = useState(null), [heat, setHeat] = useState(0), t0 = useRef(performance.now()), res = useRef([]), done = useRef(false)
  const finish = () => { if (done.current) return; done.current = true; onDone(res.current) }
  useEffect(() => { let raf = 0; const run = (now) => { setHeat(Math.min(1, (now - t0.current) / 2300)); raf = requestAnimationFrame(run) }; raf = requestAnimationFrame(run); return () => cancelAnimationFrame(raf) }, [])
  const turn = () => {
    if (side > 1 || heat < 0.12) return; const d = Math.abs(heat - 0.66), g = d < 0.1 ? 2 : d < 0.22 ? 1 : 0; res.current.push(g); setWord({ g, k: side, t: ['สุกพอดีคำ', 'GOOD!', 'PERFECT!'][g] }); sfx(g === 2 ? 'perfect' : g ? 'hit' : 'bump'); if (g === 2) rise(6 + side * 4); setSide(side + 1); t0.current = performance.now(); if (side === 1) setTimeout(finish, 900)
  }
  useEffect(() => { if (heat >= 1 && side < 2) turn() }) // nobody can burn it: it is turned by itself
  const c = heat < 0.4 ? '#fca5a5' : heat < 0.56 ? '#fbbf24' : heat < 0.76 ? '#f59e0b' : '#92400e'
  return <div className="grill" data-testid="fish-grill" onPointerDown={(e) => { if (!e.target.closest('button')) turn() }}>
    <b>{side > 1 ? 'เสร็จแล้ว!' : `พลิกตอนเข็มอยู่ในช่องทอง · ด้านที่ ${side + 1}`}</b>
    <div className="gr-bed"><i /><i /><i /><i /><i />{fish.slice(0, 3).map((sp, i) => <span key={i} data-side={side % 2} style={{ filter: `sepia(${Math.min(1, heat * 0.9 + side * 0.25)}) saturate(1.5) brightness(${1.05 - heat * 0.25})` }}><FishPic sp={sp} size={fish.length > 1 ? 96 : 150} /></span>)}{word && <strong key={word.k} data-g={word.g}>{word.t}</strong>}</div>
    <div className="gr-bar"><u /><s style={{ left: `${heat * 100}%`, background: c }} /></div>
    <div className="gr-btns"><button type="button" className="px-btn" onClick={onCancel}>ยกเลิก</button><button type="button" className="px-btn" onClick={finish} data-testid="grill-skip">ทำให้เลย</button><button type="button" className="px-btn ready" onPointerDown={turn} disabled={side > 1} data-testid="grill-turn">พลิก!</button></div><small>{line}</small>
  </div>
}
