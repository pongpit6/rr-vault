/** สังเวียนมอน on the screen: three lanes, big monsters, a red ring to answer (rules: lib/arcade/ring.js). */
import { WIND, PERFECT, LANES } from '../../lib/arcade/ring'
import { ELEM, SKILL } from '../../lib/ring'
import { clamp } from '../../lib/arcade/kit'
import { sfx } from '../../lib/sfx'
import { actor, cover, icon, text, bar } from './paint'

export const ringView = (v) => { const up = v.H > v.W, top = v.H * (up ? 0.2 : 0.2), h = v.H * (up ? 0.62 : 0.66), lh = h / LANES, z = Math.min(lh * 0.86, v.W * (up ? 0.3 : 0.16)); return { up, z, lh, Y: (l) => top + lh * (l + 0.88), X: (side) => v.W * (side ? (up ? 0.79 : 0.72) : up ? 0.21 : 0.28) } }
const KIND = { B: '⚔️', S: '💨', R: '🔨', T: '🛡️', C: '✨', P: '💚', X: '☠️', E: '👻', G: '🌋', H: '📣' }
const posOf = (V, u, s) => { const y0 = V.Y(u.lane), sw = u.swap > 0 ? Math.sin((u.swap / 0.25) * Math.PI) * V.z * 0.22 : 0, d = u.side ? -1 : 1, inn = (1 - u.x) * -d * V.z * 1.6, l = u.lunge > 0 ? Math.sin((u.lunge / 0.35) * Math.PI) * d * V.z * 0.55 : 0; return { x: V.X(u.side) + inn + l + sw * d, y: y0 } }
/** which of one's own monsters is under the finger (0..1 of the view) */
export function ringAt(s, v, p) { const V = ringView(v); if (p.x > 0.5) return null; const l = laneAt(v, p.y); return l == null ? null : s.me.find((u) => u.lane === l && !u.down) || null }
export function laneAt(v, y) { const V = ringView(v), l = Math.floor((y * v.H - (V.Y(0) - V.lh * 0.88)) / V.lh); return l >= 0 && l < LANES ? l : null }

export const ring = {
  th: 'สังเวียนมอน', pad: null, digits: 3, heat: (s) => { const l = (t) => t.filter((u) => !u.down).length; return l(s.me) < 2 || l(s.foe) < 2 ? 2 : s.t > 15 ? 1 : 0 }, btn: [{ k: 'a', e: '🛡', th: 'ปัด', key: 'Space' }, { k: 'q', e: '🔁', th: 'สลับเลน 1–2', key: 'KeyQ' }, { k: 'w', e: '🔁', th: 'สลับเลน 2–3', key: 'KeyE' }],
  how: ['ธาตุวนกัน: ใบไม้ชนะน้ำ น้ำชนะไฟ ไฟชนะใบไม้', 'ใช้สกิลสองตัวติดกัน = ประสาน ตัวหลังแรงขึ้น', 'ปัดพอดีตอนวงแตะเส้น ศัตรูมึนและสกิลมันหาย', 'ตัวสำรองลงแทนเองเมื่อมีตัวล้ม'],
  draw(g, s, v, fx, L) {
    const { W, H } = v, V = ringView(v), { z } = V; cover(g, L.bg || 'bt_4', 0, 0, W, H, { ay: 1, dark: 0.3 })
    const casts = s.foe.filter((u) => u.cast), hot = new Set(casts.filter((u) => u.cast.hit).flatMap((u) => (u.cast.hit === 3 ? [0, 1, 2] : [u.cast.lane])))
    for (let l = 0; l < LANES; l++) { const y = V.Y(l); g.fillStyle = hot.has(l) ? `rgba(239,68,68,${0.2 + 0.12 * Math.sin(s.t * 16)})` : l % 2 ? 'rgba(15,23,42,.34)' : 'rgba(15,23,42,.22)'; g.fillRect(0, y - V.lh * 0.88, W, V.lh * 0.97); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y + 2, W, V.lh * 0.08) }
    for (const u of [...s.foe, ...s.me]) {
      if (u.lane < 0 || u.down) continue; const p = posOf(V, u, s), y = p.y, x = p.x, ready = u.side === 0 && u.en >= 100, who = `mon:${u.id}${u.glow ? '_glow' : ''}`, wind = u.cast ? u.cast.t / WIND : 0, base = V.X(u.side), bw = z * 0.92
      if (ready) { g.fillStyle = `rgba(253,224,71,${0.28 + 0.16 * Math.sin(s.t * 8)})`; g.beginPath(); g.ellipse(x, y, z * 0.5, z * 0.16, 0, 0, 7); g.fill() }
      g.fillStyle = `${ELEM[u.el].c}66`; g.beginPath(); g.ellipse(x, y, z * 0.36, z * 0.1, 0, 0, 7); g.fill()
      actor(g, who, x + (wind ? Math.sin(s.t * 50) * 2.5 * wind : 0), y + 4, z, { t: s.t + u.i * 0.4, face: u.side ? -1 : 1, flash: u.flash > 0.05 ? 1 : 0, alpha: u.hide > 0 ? 0.35 : 1, sy: wind ? 1 - 0.14 * wind : 1, sx: wind ? 1 + 0.1 * wind : 1, tint: u.stun > 0 ? '#c084fc' : u.poison > 0 ? '#84cc16' : u.rage > 0 ? '#fb923c' : null, shadow: true })
      if (u.shield > 0) { g.strokeStyle = '#7dd3fc'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y - z * 0.42, z * 0.5, z * 0.52, 0, 0, 7); g.stroke() }
      if (u.stun > 0) for (let i = 0; i < 3; i++) icon(g, '⭐', x + Math.cos(s.t * 5 + i * 2.1) * z * 0.25, y - z * 0.92, 13)
      const by = y - z - 9; bar(g, base - bw / 2, by, bw, 8, u.hp / u.max, u.side ? '#fb7185' : u.hp < u.max * 0.3 ? '#f97316' : '#4ade80'); bar(g, base - bw / 2, by + 11, bw, 5, u.en / 100, ready ? '#fff' : '#fbbf24'); icon(g, ELEM[u.el].e, base - bw / 2 - 12, by + 6, 19); text(g, `${u.lv}`, base + bw / 2 + 4, by + 7, 12, '#fff', { align: 'left' })
      if (ready) { const by2 = y - z * 0.2, bx = u.side ? x : Math.min(x + z * 0.62, W * 0.47); g.fillStyle = '#0b1220'; g.beginPath(); g.arc(bx, by2, 21, 0, 7); g.fill(); g.fillStyle = `hsl(48 96% ${60 + 8 * Math.sin(s.t * 9)}%)`; g.beginPath(); g.arc(bx, by2, 18, 0, 7); g.fill(); icon(g, KIND[u.ar], bx, by2, 23); if (v.keys) text(g, `${u.lane + 1}`, bx + 19, by2 - 17, 13, '#fff') }
      // the warning: a ring closes on whoever will be struck
      if (u.cast) { text(g, SKILL[u.ar].th, x, y - z - 26, 16, u.cast.hit ? '#fecaca' : '#bbf7d0'); if (u.cast.hit) for (const k of u.cast.hit === 3 ? [0, 1, 2] : [u.cast.lane]) { const m = s.me.find((q) => q.lane === k && !q.down); if (!m) continue; const cx = V.X(0), cy = V.Y(k) - z * 0.42, r = z * 0.42, left = clamp(1 - u.cast.t / WIND, 0, 1), near = u.cast.t >= WIND - PERFECT; g.strokeStyle = '#ffffffaa'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.strokeStyle = near ? '#fde047' : '#ef4444'; g.lineWidth = near ? 8 : 5; g.beginPath(); g.arc(cx, cy, r * (1 + left * 1.5), 0, 7); g.stroke(); if (near) text(g, 'ปัด!', cx, cy, 24, '#fde047') } }
    }
    // the bench
    for (const l of [s.me, s.foe]) { const r = l.find((u) => u.lane === -1 && !u.down); if (!r) continue; const x = r.side ? W - 36 : 36, y = H * (V.up ? 0.95 : 0.97); g.fillStyle = 'rgba(11,18,32,.7)'; g.fillRect(x - 32, y - 50, 64, 56); actor(g, `mon:${r.id}`, x, y, 42, { t: s.t, face: r.side ? -1 : 1, shadow: false, alpha: 0.85 }); text(g, 'สำรอง', x, y - 56, 11, '#cbd5e1') }
    if (s.link > 0) text(g, 'ต่อสกิลเลย = ประสาน', W / 2, H * 0.155, 15, '#fde047', { alpha: s.link })
  },
  hud(g, s, v, L) { const f = (l) => l.reduce((a, u) => a + u.hp / u.max, 0) / l.length, w = v.W / 2 - 34; bar(g, 10, 44, w, 10, f(s.me), '#4ade80'); bar(g, v.W - 10 - w, 44, w, 10, f(s.foe), '#f43f5e'); text(g, 'ทีมเรา', 12, 64, 13, '#bbf7d0', { align: 'left' }); text(g, L.name || 'คู่ต่อสู้', v.W - 12, 64, 13, '#fecaca', { align: 'right' }) },
  on(e, s, v, fx) {
    const V = ringView(v), side = e.side ?? 0, x = V.X(side), l = e.lane ?? 1, y = V.Y(l) - V.z * 0.45, z = V.z
    if (e.k === 'swing') { sfx(e.magic ? 'tap' : 'whoosh'); if (e.magic) fx.beam(x + (side ? -1 : 1) * z * 0.3, y, V.X(1 - side), V.Y(e.to) - z * 0.45, { c: side ? '#f0abfc' : '#a5f3fc', w: 7, life: 0.16 }) }
    if (e.k === 'dmg') { const big = e.kind === 'skill' || e.crit; if (e.kind !== 'dot') { fx.spark(x, y, { n: big ? 16 : 6, colors: e.el > 1 ? ['#fde047', '#fb923c', '#fff'] : ['#fff', '#cbd5e1'], sp: big ? 330 : 200 }); if (big) { fx.slash(x, y, { r: z * 0.4, dir: side ? 1 : -1, w: 13, tilt: Math.random() - 0.5 }); sfx('crit'); fx.pow(7, 0.05) } else sfx('hit') } fx.text(x + (Math.random() - 0.5) * z * 0.4, y - z * 0.25, String(e.n), { size: big ? 25 : 16, c: e.kind === 'dot' ? '#bef264' : e.el > 1 ? '#fde047' : e.el < 1 ? '#94a3b8' : '#fff', life: 0.7 }); if (e.el > 1 && e.kind === 'skill') fx.text(x, y - z * 0.6, 'ได้เปรียบ!', { c: '#fde047', size: 15 }) }
    if (e.k === 'skill') { sfx('magic'); fx.ring(x, V.Y(l) - z * 0.3, { r: z * 0.8, c: side ? '#fca5a5' : '#fde047', w: 9 }); fx.text(x, V.Y(l) - z * 1.02, SKILL[e.ar].th, { c: side ? '#fecaca' : '#fef08a', size: 21, life: 1 }); if (e.ar === 'C') { sfx('clash'); for (let k = 0; k < 3; k++) fx.sheet('fx_boom_anim', V.X(1 - side), V.Y(k) - z * 0.4, z) } if (e.ar === 'G') { sfx('rumble'); fx.pow(16, 0.08); for (let k = 0; k < 3; k++) fx.smoke(V.X(1 - side), V.Y(k), { n: 8 }) } if (e.ar === 'R') fx.sheet('fx_pillar_anim', V.X(1 - side), V.Y(e.to) - z * 0.4, z * 1.3, { life: 0.5 }); if (e.ar === 'X') fx.smoke(V.X(1 - side), V.Y(e.to) - z * 0.3, { n: 10, c: '#84cc16', r: 16 }); if (e.ar === 'T') { sfx('shield'); fx.light('#7dd3fc', 0.25) } if (e.ar === 'H') { sfx('roar'); fx.pow(9) } if (e.ar === 'S') fx.sheet('fx_whirl_anim', V.X(1 - side), V.Y(e.to) - z * 0.4, z * 1.1) }
    if (e.k === 'heal') { sfx('heal'); fx.sheet('fx_heal_anim', x, y, z); fx.text(x, y - z * 0.3, `+${e.n}`, { c: '#86efac', size: 22 }) } if (e.k === 'wind') sfx(e.danger ? 'roar' : 'cast'); if (e.k === 'guard') { sfx('block') } if (e.k === 'guarded') { fx.ring(x, y, { r: z * 0.8, c: e.p ? '#fde047' : '#7dd3fc', w: e.p ? 14 : 8 }); fx.text(x, y - z * 0.6, e.p ? 'ปัดพอดี!' : 'กันได้', { c: e.p ? '#fde047' : '#bae6fd', size: e.p ? 26 : 18 }); if (e.p) { sfx('perfect'); fx.light('#fde047', 0.35); fx.pow(8, 0.12) } }
    if (e.k === 'faint') { sfx(side ? 'kill' : 'fail'); fx.smoke(x, V.Y(Math.max(0, l)), { n: 14 }); fx.pow(10, 0.1); fx.text(x, y, 'ล้ม!', { c: side ? '#fde047' : '#fca5a5', size: 26, life: 1.1 }) } if (e.k === 'enter') { sfx('open'); fx.ring(x, V.Y(l), { r: z * 0.7, flat: 0.3, c: '#fff' }) } if (e.k === 'trade') sfx('whoosh'); if (e.k === 'link') { fx.light('#fde047', 0.3); fx.text(v.W / 2, v.H * 0.2, `ประสาน ×${e.n}`, { c: '#fde047', size: 26 }) } if (e.k === 'miss') fx.text(x, y, 'หลบ!', { c: '#a7f3d0', size: 18 }); if (e.k === 'notyet') sfx('error')
    if (e.k === 'won') { sfx('win'); fx.light('#fff', 0.9); fx.pow(18, 0.3); fx.text(v.W / 2, v.H * 0.45, 'ชนะ!', { size: 54, c: '#fde047', life: 1.4, up: 10 }) } if (e.k === 'lostall') { sfx('fail'); fx.text(v.W / 2, v.H * 0.45, 'หมดแรง', { size: 44, c: '#fca5a5', life: 1.4, up: 10 }) }
  },
}
