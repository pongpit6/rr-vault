/** หม้อปรุงยา on screen: herbs in glassy drops, a big iron pot, three customers under the thumb. */
import * as P from '../../lib/play/pot'
import { actor, img, icon, text, bar, cover } from '../arcade/paint'
import { panel } from './run'
import { sfx, rise } from '../../lib/sfx'
import { setHeat } from '../../lib/music'

const ART = ['herb_h_syzygium_aromaticum', 'herb_h_elettaria_cardamomum', 'herb_h_allium_sativum', 'herb_h_clitoria_ternatea', 'herb_h_curcuma_longa', 'herb_h_lavandula_angustifolia', 'herb_h_citrus_hystrix', 'herb_h_etlingera_elatior', 'herb_h_illicium_verum', 'flower_rainbow_double']
const COL = ['#d97757', '#a3e635', '#f1f5f9', '#60a5fa', '#fb923c', '#c084fc', '#22c55e', '#fb7185', '#facc15', '#f0abfc']
export const HERB_ART = ART
const X = (V, x) => V.ox + x * V.k, Y = (V, y) => V.oy + (y - P0) * V.k, P0 = 21
const cache = {}
/** a drop is drawn once per kind and size, then only turned */
function dropPic(l, r) {
  const R = Math.max(4, Math.round(r)), key = `${l}|${R}`, im = l >= 0 && l < 90 ? img(ART[l]) : null; if (cache[key]) return cache[key]
  const c = document.createElement('canvas'), d = 2, S = (R + 3) * 2 * d; c.width = c.height = S; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.translate(S / 2, S / 2); g.scale(d, d)
  if (l === -1) { g.fillStyle = '#0b0b10'; g.beginPath(); for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283, z = R * (i % 2 ? 0.88 : 1.04); g.lineTo(Math.cos(a) * z, Math.sin(a) * z) } g.closePath(); g.fill(); g.fillStyle = '#3f3a44'; g.beginPath(); g.arc(0, 0, R * 0.78, 0, 7); g.fill(); g.strokeStyle = '#f97316'; g.lineWidth = 2; g.beginPath(); g.moveTo(-R * 0.5, -R * 0.2); g.lineTo(0, R * 0.1); g.lineTo(-R * 0.1, R * 0.55); g.moveTo(0, R * 0.1); g.lineTo(R * 0.55, -R * 0.1); g.stroke(); return (cache[key] = c) }
  g.fillStyle = '#0b1220'; g.beginPath(); g.arc(0, 0, R + 1.5, 0, 7); g.fill()
  if (l === 99 || l === 9) { const a = g.createConicGradient ? g.createConicGradient(0, 0, 0) : null; if (a) { ['#fb7185', '#fbbf24', '#a3e635', '#22d3ee', '#a78bfa', '#fb7185'].forEach((q, i) => a.addColorStop(i / 5, q)); g.fillStyle = a } else g.fillStyle = COL[9] } else g.fillStyle = COL[l]
  g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); const s = g.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.1, 0, 0, R); s.addColorStop(0, 'rgba(255,255,255,.55)'); s.addColorStop(0.45, 'rgba(255,255,255,.12)'); s.addColorStop(1, 'rgba(2,6,23,.45)'); g.fillStyle = s; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill()
  if (l === 99) { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -1.57 + (i / 10) * 6.283, z = R * (i % 2 ? 0.3 : 0.68); g.lineTo(Math.cos(a) * z, Math.sin(a) * z) } g.closePath(); g.fill(); return (cache[key] = c) }
  if (im) { const z = R * 1.52; g.drawImage(im, -z / 2, -z / 2, z, z) }
  return im ? (cache[key] = c) : c
}
const drawDrop = (g, l, x, y, r, a = 0, sx = 1, sy = 1) => { const c = dropPic(l, r), S = c.width / 2, z = r / Math.max(4, Math.round(r)); g.save(); g.translate(x, y); g.scale(sx * z, sy * z); g.rotate(a); g.drawImage(c, -S / 2, -S / 2, S, S); g.restore(); if (l !== -1 && r > 9) { g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(x - r * 0.42, y - r * 0.5, r * 0.2, r * 0.11, -0.7, 0, 7); g.fill() } }
/** the drop a customer would get: the one nearest the top, it frees the most room */
const forOrder = (s, i) => { const o = s.orders[i]; return o ? s.balls.filter((b) => b.l === o.l && b.age > 0.15).sort((a, b) => a.y - b.y)[0] : null }
const cell = (V, p) => (p.y < V.fy ? -1 : p.x >= V.fx0 && p.x < V.fx0 + V.fw ? Math.floor((p.x - V.fx0) / V.cw) : -1)

export default {
  id: 'pot', theme: 'work', boons: P.BOONS, init: P.init, step: P.step, choose: P.choose,
  giftLine: (s) => `ลูกค้าพอใจแล้ว ${s.served} คน`,
  result: (s) => ({ main: s.score, unit: 'คะแนน', title: 'หม้อล้นแล้ว', stats: [['เสิร์ฟได้', s.served], ['ต่อเนื่อง', `x${s.bestChain}`], ['ใหญ่สุด', P.NAMES[s.top]]] }),
  fit(V) { const topH = 50; V.fh = 116; V.k = Math.min(V.w / 100, (V.h - topH - V.fh - 12) / (P.H - P0)); V.ox = (V.w - 100 * V.k) / 2; V.fy = V.h - V.fh; V.oy = V.fy - 10 - (P.H - P0) * V.k; V.fw = Math.min(V.w, Math.max(100 * V.k, 360)); V.fx0 = (V.w - V.fw) / 2; V.cw = V.fw / 4 },
  reset(V) { V.sq = {}; V.fly = []; V.mood = {}; V.tip = V.taught ? 9 : 0; V.say = null; V.bub = Array.from({ length: 14 }, () => ({ x: 8 + Math.random() * 84, p: Math.random(), v: 0.15 + Math.random() * 0.3 })) },
  down(V, s, p) { const c = cell(V, p); if (c >= 0) { V.pressed = c; if (c < 3) { const b = forOrder(s, c); if (b && P.serve(s, b.id)) return; if (s.orders[c]) { sfx('error'); V.mood[c] = { k: 'no', t: 0 } } } else if (!P.stir(s)) sfx('error'); return } V.drag = true; P.aim(s, (p.x - V.ox) / V.k) },
  move(V, s, p) { if (V.drag || (p.mouse && V.pid == null && p.y < V.fy)) P.aim(s, (p.x - V.ox) / V.k) },
  up(V, s) { V.pressed = null; if (!V.drag) return; V.drag = false; P.drop(s) },
  cancel(V) { V.drag = false; V.pressed = null },
  on(e, s, V) {
    const x = X(V, e.x), y = Y(V, e.y), fx = V.fx, k = V.k
    if (e.k === 'drop') { sfx('plop'); if (V.tip === 0) V.tip = 1 } else if (e.k === 'land') { const b = s.balls.reduce((a, q) => (Math.hypot(q.x - e.x, q.y + q.q - e.y) < (a?.d ?? 9) ? { d: Math.hypot(q.x - e.x, q.y + q.q - e.y), q } : a), null); if (b) V.sq[b.q.id] = 1; if (e.v > 110) sfx('step_wood') }
    else if (e.k === 'recipe') { sfx('perfect'); V.fx.text(V.w / 2, Y(V, 30), `สูตร ${e.i}/${s.rec.l.length}`, { c: '#fde68a', size: 20, life: 0.8 }) } else if (e.k === 'brew') { sfx('win'); V.fx.light('#fde047', 0.35); V.say = { t: 0, a: 'สำเร็จสูตรยา!', c: '#fde047' }; V.fx.text(V.w / 2, Y(V, 96), `+${e.pts} · คนหม้อฟรี 1`, { c: '#fff', size: 20, life: 1.2 }) } else if (e.k === 'boilup') { sfx('rumble'); V.fx.pow(8, 0.05) } else if (e.k === 'melt') {
      rise(e.chain * 2 + Math.floor(e.l / 2), 0.07); if (e.l >= 5) sfx('magic'); fx.ring(x, y, { r: e.r * k * 1.7, c: COL[e.l], w: 5 + e.l }); fx.spark(x, y, { n: 8 + e.l * 3, sp: 140 + e.l * 26, colors: [COL[e.l], '#fff', COL[e.l - 1]] }); fx.pow(1 + e.l * 1.1, e.l >= 4 ? 0.02 + e.l * 0.008 : 0)
      if (e.chain > 1) { fx.text(x, y - 8, `ต่อเนื่อง x${e.chain}`, { c: e.chain > 3 ? '#fca5a5' : '#fde047', size: 16 + Math.min(14, e.chain * 3), life: 0.9 }); if (e.chain > 3) sfx('perfect') } if (e.l >= 7) { fx.light(COL[e.l], 0.35); sfx('boom') } if (e.l === s.top && e.l >= 5 && V.topSeen !== `${e.l}`) { V.topSeen = `${e.l}`; V.say = { t: 0, a: `${P.NAMES[e.l]}!`, c: COL[e.l] } }
      if (V.tip === 1) V.tip = 2
    } else if (e.k === 'crack') { sfx('snap'); fx.spark(x, y, { n: 16, colors: ['#3f3a44', '#f97316', '#0b0b10'] }) }
    else if (e.k === 'serve') { sfx('coin'); V.fly.push({ x, y, l: e.l, i: e.i, t: 0, pay: e.pay, who: e.who }); V.mood[e.i] = { k: 'yes', t: 0, who: e.who }; fx.ring(x, y, { r: P.RAD[e.l] * k * 1.4, c: '#fde047' }); V.tip = 9; V.taught = true }
    else if (e.k === 'gone') fx.spark(x, y, { n: 6, colors: [COL[e.l], '#fff'] }); else if (e.k === 'come') { sfx('blip'); V.mood[e.i] = { k: 'in', t: 0 } }
    else if (e.k === 'angry') { sfx('alert'); V.mood[e.i] = { k: 'mad', t: 0, who: e.who }; fx.pow(7); fx.text(V.fx0 + V.cw * (e.i + 0.5), V.fy - 12, 'รอนานไป!', { c: '#fca5a5', size: 17, life: 1.1 }) } else if (e.k === 'lump') { sfx('rumble'); fx.pow(5) }
    else if (e.k === 'ready') { sfx('levelup'); fx.ring(V.fx0 + V.cw * 3.5, V.fy + 50, { r: 60, c: '#67e8f9' }) } else if (e.k === 'stir') { sfx('splash'); sfx('whoosh'); fx.pow(12); V.say = { t: 0, a: 'คนหม้อ!', c: '#a5f3fc' } }
    else if (e.k === 'rush') { V.say = { t: 0, a: 'คนเยอะขึ้น เส้นขอบลดลง', c: '#fdba74', s: 24 }; sfx('gong'); setHeat(Math.min(2, Math.floor(e.n / 4))) } else if (e.k === 'won') { sfx('win'); fx.light('#fde047', 0.4); V.say = { t: 0, a: 'ครบแล้ว!', c: '#86efac' } } else if (e.k === 'pick') sfx('open'); else if (e.k === 'boon') sfx('levelup'); else if (e.k === 'over') { sfx('fail'); fx.pow(18); fx.light('#ef4444', 0.4); V.say = { t: 0, a: 'หม้อล้น!', c: '#fca5a5' } }
  },
  draw(g, s, V, dt) {
    const k = V.k, brim = P.brimOf(s), x0 = X(V, P.L), x1 = X(V, P.R), yb = Y(V, P.FLOOR), yt = Y(V, 39 - 5 * (s.boons.brim || 0)); cover(g, 'st_shop', -20, -20, V.w + 40, V.h + 40, { ay: 0.3, dark: 0.55 })
    // the pot: iron, a glowing brew, bubbles
    const T = 4 * k, rr = 12 * k, pot = (o, r) => { g.beginPath(); g.moveTo(x0 - o, yt); g.lineTo(x0 - o, yb + o - r); g.quadraticCurveTo(x0 - o, yb + o, x0 - o + r, yb + o); g.lineTo(x1 + o - r, yb + o); g.quadraticCurveTo(x1 + o, yb + o, x1 + o, yb + o - r); g.lineTo(x1 + o, yt); g.closePath() }
    for (let i = 0; i < 9; i++) { const u = (V.t * 1.4 + i * 0.37) % 1, fx = x0 + ((i + 0.5) / 9) * (x1 - x0); g.globalAlpha = 1 - u; g.fillStyle = i % 2 ? '#fbbf24' : '#f97316'; const z = (1 - u) * 9; g.fillRect(fx - z / 2, yb + T + 8 - u * 14, z, z) } g.globalAlpha = 1
    pot(T + 3, rr); g.fillStyle = '#05070f'; g.fill(); pot(T, rr * 0.9); const m = g.createLinearGradient(x0 - T, 0, x1 + T, 0); m.addColorStop(0, '#475569'); m.addColorStop(0.12, '#64748b'); m.addColorStop(0.5, '#334155'); m.addColorStop(1, '#1e293b'); g.fillStyle = m; g.fill()
    pot(0, 3 * k); g.save(); g.clip(); const w = g.createLinearGradient(0, yt, 0, yb); w.addColorStop(0, '#0c1f2b'); w.addColorStop(0.35, '#0f3d3e'); w.addColorStop(1, '#0b5145'); g.fillStyle = w; g.fillRect(x0, yt, x1 - x0, yb - yt)
    for (const b of V.bub) { b.p += b.v * dt * (s.swirl > 0 ? 5 : 1); if (b.p > 1) { b.p = 0; b.x = 8 + Math.random() * 84 } g.globalAlpha = 0.35 * Math.sin(b.p * Math.PI); g.strokeStyle = '#a7f3d0'; g.lineWidth = 2; g.beginPath(); g.arc(X(V, b.x + Math.sin(b.p * 9) * 1.5), yb - b.p * (yb - yt), 3 + b.v * 12, 0, 7); g.stroke() } g.globalAlpha = 1; g.restore()
    // the brim: nothing may stay above it
    const by = Y(V, brim), hot = Math.min(1, s.hot / P.HOLD), near = s.balls.some((b) => b.age > 0.8 && b.y - b.q < brim + 9); g.strokeStyle = hot > 0.05 ? '#ef4444' : near ? '#fbbf24' : 'rgba(255,255,255,.4)'; g.lineWidth = hot > 0.05 ? 4 : 2.5; g.setLineDash([10, 8]); g.lineDashOffset = -V.t * (hot > 0 ? 60 : 12); g.beginPath(); g.moveTo(x0, by); g.lineTo(x1, by); g.stroke(); g.setLineDash([])
    // what each customer wants shines in the pot
    const wants = s.orders.map((o, i) => forOrder(s, i))
    if (!s.over && s.wait <= 0.2) { const r = (s.cur === 99 ? 7 : P.RAD[s.cur]) * k, x = X(V, s.x), y = Y(V, P.DROP); let land = P.FLOOR; for (const b of s.balls) { const D = b.q + r / k, dx = Math.abs(b.x - s.x); if (dx < D) land = Math.min(land, b.y - Math.sqrt(D * D - dx * dx) + r / k) } g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2.5; g.setLineDash([3, 9]); g.beginPath(); g.moveTo(x, y + r); g.lineTo(x, Y(V, land)); g.stroke(); g.setLineDash([]); drawDrop(g, s.cur, x, y + Math.sin(V.t * 3) * 1.5, r) }
    for (const b of s.balls) { const q = (V.sq[b.id] = Math.max(0, (V.sq[b.id] || 0) - dt * 6)), z = Math.sin(q * 3.1) * 0.13, px = X(V, b.x), py = Y(V, b.y); if (wants.includes(b)) { g.strokeStyle = '#fde047'; g.lineWidth = 4; g.globalAlpha = 0.6 + Math.sin(V.t * 7) * 0.35; g.beginPath(); g.arc(px, py, b.q * k + 4, 0, 7); g.stroke(); g.globalAlpha = 1 } drawDrop(g, b.l, px, py + z * b.q * k * 0.5, b.q * k, b.a, 1 + z, 1 - z); if (b.age > 1 && b.y - b.q < brim) { g.strokeStyle = '#ef4444'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, b.q * k + 1, 0, 7); g.stroke() } }
    if (hot > 0.05) { text(g, `จะล้นใน ${Math.max(0, P.HOLD - s.hot).toFixed(1)}`, V.w / 2, by - 18, 22 + Math.sin(V.t * 12) * 2, '#fca5a5'); g.fillStyle = `rgba(220,38,38,${hot * 0.2})`; g.fillRect(0, 0, V.w, V.h) }
    V.fx.draw(g)
    // head: score, next drop
    const hl = Math.max(12, V.fx0); text(g, s.score.toLocaleString(), hl, 25, 27, '#fde047', { align: 'left' }); if (s.goal) text(g, `ลูกค้า ${s.served}/${s.goal}`, hl, 50, 14, '#e2e8f0', { align: 'left' }); const nx = Math.min(V.w - 176, V.fx0 + V.fw - 76); text(g, 'ต่อไป', nx, 25, 13, '#e2e8f0', { align: 'left' }); drawDrop(g, s.next, nx + 56, 25, s.next === 99 ? 13 : 10 + s.next * 1.5); Object.entries(s.boons).forEach(([b, n], i) => { const x = hl + 8 + i * 25; const yb2 = s.goal ? 74 : 57; icon(g, P.BOONS[b].e, x, yb2, 19); if (n > 1) text(g, n, x + 8, yb2 + 8, 11, '#fde047') })
    // the recipe: melt these sizes in this order
    if (s.rec) { const n = s.rec.l.length, z = 25, x0r = V.w / 2 - ((n - 1) * z) / 2, y = Math.max(74, Y(V, 20)); g.globalAlpha = 0.85; g.fillStyle = '#050a18'; g.fillRect(x0r - 58, y - 15, n * z + 66, 30); g.globalAlpha = 1; text(g, 'สูตร', x0r - 36, y, 13, '#fde68a'); s.rec.l.forEach((l, i) => { const on = i === s.rec.i, x = x0r + i * z; g.globalAlpha = i < s.rec.i ? 0.3 : 1; drawDrop(g, l, x, y, on ? 11 + Math.sin(V.t * 6) * 1.2 : 9); if (i < s.rec.i) text(g, '✓', x, y, 14, '#86efac'); g.globalAlpha = 1; if (on) { g.strokeStyle = '#fde047'; g.lineWidth = 2; g.strokeRect(x - 12, y - 13, 24, 26) } }) }
    // three customers and the ladle, all under the thumb
    for (let i = 0; i < 3; i++) {
      const o = s.orders[i], x = V.fx0 + i * V.cw + 4, y = V.fy + 3, w2 = V.cw - 8, h = V.fh - 12, md = V.mood[i], can = !!wants[i]; if (md) { md.t += dt; if (md.t > 0.9) delete V.mood[i] }
      const bump = V.pressed === i ? 3 : 0, sh = md?.k === 'mad' || md?.k === 'no' ? Math.sin(md.t * 50) * 4 * Math.max(0, 1 - md.t * 1.6) : 0, low = o && o.left <= 4; panel(g, x + sh, y + bump, w2, h, can ? '#854d0e' : o ? (low ? '#5b1a1a' : '#1e293b') : '#111827', can ? (Math.sin(V.t * 7) > 0 ? '#fef08a' : '#facc15') : low ? '#ef4444' : '#475569', 3)
      if (!o) { if (md?.who != null && md.t < 0.8) { actor(g, `buyer_${md.who}`, x + w2 / 2 + sh, y + h - 14 - (md.k === 'yes' ? Math.abs(Math.sin(md.t * 12)) * 10 : 0), 52, { t: V.t, act: md.k === 'yes' ? 'atk' : 'idle', p: md.k === 'yes' ? Math.min(0.99, md.t * 1.4) : null }); icon(g, md.k === 'yes' ? '❤' : '😡', x + w2 - 18, y + 20, 24) } else text(g, '. . .', x + w2 / 2, y + h / 2, 18, '#64748b', { outline: false }); continue }
      const inn = md?.k === 'in' ? Math.max(0, 1 - md.t * 4) : 0; actor(g, `buyer_${o.who}`, x + w2 * 0.27 + sh, y + h - (can ? 32 : 15) + inn * 40, 46, { t: V.t + i, alpha: 1 - inn }); drawDrop(g, o.l, x + w2 * 0.68 + sh, y + 30 + (can ? Math.sin(V.t * 7) * 2 : 0), Math.min(w2 * 0.27, 15 + o.l * 1.3)); if (can) { g.fillStyle = '#facc15'; g.fillRect(x + sh, y + h - 20, w2, 20); text(g, 'ส่งเลย!', x + w2 / 2 + sh, y + h - 9, 15, '#422006', { outline: false }) } else if (low) text(g, `อีก ${o.left}`, x + w2 * 0.68 + sh, y + h - 27, 14, '#fecaca'); bar(g, x + 7 + sh, y + h - (can ? 28 : 10), w2 - 14, 5, o.left / o.max, low ? '#ef4444' : o.left / o.max < 0.5 ? '#fbbf24' : '#4ade80')
    }
    { const x = V.fx0 + 3 * V.cw + 4, y = V.fy + 3 + (V.pressed === 3 ? 3 : 0), w2 = V.cw - 8, h = V.fh - 12, on = s.stirs > 0; panel(g, x, y, w2, h, on ? '#0e7490' : '#111827', on ? '#67e8f9' : '#475569', 3); icon(g, '🌀', x + w2 / 2, y + 34, 38 + (on ? Math.sin(V.t * 5) * 2 : 0)); text(g, 'คนหม้อ', x + w2 / 2, y + 66, 14, on ? '#fff' : '#94a3b8'); for (let i = 0; i < 3; i++) { g.fillStyle = i < s.stirs ? '#67e8f9' : '#0f172a'; g.fillRect(x + w2 / 2 - 22 + i * 16, y + 78, 12, 7) } bar(g, x + 7, y + h - 10, w2 - 14, 5, s.stir / 100, '#22d3ee') }
    for (const f of V.fly) { f.t += dt * 2.6; const u = Math.min(1, f.t), tx = V.fx0 + V.cw * (f.i + 0.5), ty = V.fy + 40, x = f.x + (tx - f.x) * u, y = f.y + (ty - f.y) * u - Math.sin(u * Math.PI) * 70; drawDrop(g, f.l, x, y, P.RAD[f.l] * k * (1 - u * 0.5), u * 5); if (f.t >= 1 && !f.d) { f.d = true; sfx('pickup'); V.fx.spark(tx, ty, { n: 14, colors: ['#fde047', '#f59e0b', '#fff'] }); V.fx.text(tx, V.fy - 14, `+${f.pay}`, { c: '#fde047', size: 24, life: 1 }) } } V.fly = V.fly.filter((f) => f.t < 1)
    if (V.say) { const b = V.say; b.t += dt; const u = b.t / 1.3; if (u >= 1) V.say = null; else text(g, b.a, V.w / 2, Y(V, 84), (b.s || 34) * (u < 0.15 ? 1.7 - u * 4.6 : 1), b.c, { alpha: u > 0.75 ? (1 - u) * 4 : 1 }) }
    const tip = V.tip === 0 ? 'เลื่อนนิ้ว แล้วปล่อยให้หล่น' : V.tip === 1 ? 'ลูกเหมือนกันชนกัน จะรวมเป็นลูกใหญ่' : V.tip === 2 && wants.some(Boolean) ? 'ลูกค้าได้ของที่อยากได้แล้ว แตะที่เขา' : null
    if (tip && !s.over && s.phase === 'play') { const y = V.tip === 2 ? V.fy - 34 : Y(V, 72); g.font = '900 16px "IBM Plex Sans Thai",Sarabun,sans-serif'; const w3 = g.measureText(tip).width + 32; panel(g, V.w / 2 - w3 / 2, y - 18, w3, 36, '#0f172aee', '#fde047'); text(g, tip, V.w / 2, y + 1, 16, '#fff', { outline: false }) }
  },
}
