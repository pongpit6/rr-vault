/** Looks and sounds of the two free-play cabinets: the sky shooter (lib/arcade/sky.js) and the pinball table (lib/arcade/pinball.js). */
import { CHARMS, STORM, levelOf } from '../../lib/arcade/sky'
import { PIV, RUNES, POSTS, tipOf, R as BR, H as PH, MID } from '../../lib/arcade/pinball'
import { clamp } from '../../lib/arcade/kit'
import { sfx } from '../../lib/sfx'
import { actor, pic, cover, icon, text, bar, img } from './paint'

const HOT = ['#fde047', '#fb923c', '#fff'], ICE = ['#bae6fd', '#38bdf8', '#fff'], RED = ['#f87171', '#ef4444', '#fff']
/** sky colours of every map: top, middle, bottom, cloud */
const SKY = {
  meadow: ['#1e3a8a', '#3b82f6', '#bae6fd', '#fff'], forest: ['#064e3b', '#0f766e', '#99f6e4', '#d1fae5'], mine: ['#1c1917', '#44403c', '#a8a29e', '#78716c'], swamp: ['#2e1065', '#6d28d9', '#a7f3d0', '#c4b5fd'],
  desert: ['#7c2d12', '#ea580c', '#fde68a', '#ffedd5'], snow: ['#0c4a6e', '#38bdf8', '#f0f9ff', '#fff'], volcano: ['#1c0a0a', '#7f1d1d', '#fb923c', '#57534e'], shadow: ['#020617', '#312e81', '#7e22ce', '#4c1d95'],
}
const gun = (g, x, y, z, t) => { const i = img('pb_gem'); g.fillStyle = 'rgba(8,12,28,.7)'; g.beginPath(); g.arc(x, y, z * 0.62, 0, 7); g.fill(); g.strokeStyle = '#fdba74'; g.lineWidth = 2; g.stroke(); if (i) g.drawImage(i, x - z / 2, y - z / 2 + Math.sin(t * 5) * 1.5, z, z) }
export const skyView = (v) => { const ky = v.H / 150, kx = Math.min(v.W / 100, ky * 1.2), ox = (v.W - kx * 100) / 2; return { kx, ky, ox, X: (x) => ox + x * kx, Y: (y) => y * ky } }

export const sky = {
  th: 'ฝูงเงาบุกฟ้า', pad: 'x4', auto: true, free: true, theme: 'battle', heat: (s) => (s.foes.some((f) => f.k === 'boss') ? 2 : s.mult > 2 ? 1 : 0),
  btn: [{ k: 'e', e: 'ch_storm', th: 'พายุผลึก', key: 'Space', fill: (s) => s.storm / STORM }],
  how: ['ยิงเองตลอด ใช้นิ้วลากหลบอย่างเดียว', 'ผ่านคลื่นแล้วมีดวงเวทตกมาสามดวง ใต้ดวงบอกขั้นตอนนี้และขั้นสูงสุด อันที่เต็มแล้วจะไม่ตกมาอีก', 'เฉียดกระสุนได้คะแนนและเติมพายุ', 'ไม่โดนตีเลยทั้งคลื่น โบนัสคลื่น ×2'],
  draw(g, s, v, fx, L) {
    const { W, H } = v, C = SKY[s.map] || SKY.meadow, V = skyView(v), { X, Y, kx } = V, u = Math.min(kx, V.ky)
    const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, C[0]); q.addColorStop(0.55, C[1]); q.addColorStop(1, C[2]); g.fillStyle = q; g.fillRect(0, 0, W, H)
    // the land far below, then three layers of drifting cloud
    const im = img(`map_${s.map}`); if (im) { const h = H * 0.2, w = (h * im.naturalWidth) / im.naturalHeight; g.globalAlpha = 0.55; for (let x = -(((s.t * 6) % w) + 0); x < W; x += w) g.drawImage(im, 0, im.naturalHeight * 0.45, im.naturalWidth, im.naturalHeight * 0.55, x, H - h * 0.62, w + 1, h); g.globalAlpha = 1; const m = g.createLinearGradient(0, H * 0.78, 0, H); m.addColorStop(0, `${C[2]}`); m.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = m; g.globalAlpha = 0.6; g.fillRect(0, H * 0.84, W, H * 0.16); g.globalAlpha = 1 }
    for (let l = 0; l < 3; l++) { const n = ['land_cloud_a', 'land_cloud_b', 'land_cloud_c'][l], sp = [10, 24, 54][l]; for (let i = 0; i < 4; i++) { const y = ((i * 53 + l * 31 + s.t * sp) % 190) - 20, x = ((i * 47 + l * 29) % 100) * W * 0.011; pic(g, n, x, Y(y), H * [0.05, 0.08, 0.13][l], { alpha: [0.3, 0.4, 0.3][l] }) } }
    if (V.ox > 2) { g.fillStyle = 'rgba(2,6,23,.55)'; g.fillRect(0, 0, V.ox, H); g.fillRect(W - V.ox, 0, V.ox, H); g.fillStyle = '#fde68a55'; g.fillRect(V.ox - 2, 0, 2, H); g.fillRect(W - V.ox, 0, 2, H) }
    g.save(); g.beginPath(); g.rect(V.ox, 0, W - V.ox * 2, H); g.clip()
    for (const b of s.beams) { const x = X(b.x), w = b.r * kx, on = b.t > b.w; if (!on) { g.fillStyle = `rgba(248,113,113,${0.12 + 0.2 * (b.t / b.w)})`; g.fillRect(x - w, 0, w * 2, H); g.fillStyle = '#fecaca'; g.fillRect(x - 1, 0, 2, H) } else { g.fillStyle = 'rgba(251,113,133,.55)'; g.fillRect(x - w * 1.3, 0, w * 2.6, H); g.fillStyle = '#fff'; g.fillRect(x - w * 0.55, 0, w * 1.1, H) } }
    for (const o of s.gems) { const x = X(o.x), y = Y(o.y), z = 2 * u; g.save(); g.translate(x, y); g.rotate(s.t * 4 + o.x); g.fillStyle = '#22d3ee'; g.fillRect(-z / 2, -z / 2, z, z); g.fillStyle = '#ecfeff'; g.fillRect(-z / 4, -z / 4, z / 2, z / 2); g.restore() }
    for (const b of s.shots) { const x = X(b.x), y = Y(b.y), z = (b.home ? 2.4 : 1.5) * u; if (b.home) { icon(g, 'ch_home', x, y, z * 2.4); continue } icon(g, b.pet ? 'sh_ice' : s.up.power > 2 ? 'sh_fire' : 'sh_bolt', x, y, z * 4.6) }
    for (const f of s.foes) {
      if (f.t < 0) continue; const boss = f.k === 'boss', z = (boss ? 36 : f.k === 't' ? 17 : 13) * u, x = X(f.x), y = Y(f.y) + z * 0.5, mon = boss ? L.boss : L.mons?.[f.m] || L.mons?.[0]
      if (f.dive) { g.globalAlpha = 0.25; actor(g, `mon:${mon}`, x, y - z * 0.45, z, { t: s.t, shadow: false }); g.globalAlpha = 1 }
      // wings: every one of the flock flies
      const fl = Math.sin(s.t * 14 + f.id) * 0.5; g.fillStyle = f.k === 's' ? '#c084fccc' : f.k === 'd' ? '#fb7185cc' : f.k === 't' ? '#fbbf24cc' : boss ? '#7f1d1dcc' : '#e2e8f0aa'
      for (const d of [-1, 1]) { g.save(); g.translate(x + d * z * 0.2, y - z * 0.55); g.rotate(d * (0.2 + fl)); g.beginPath(); g.moveTo(0, 0); g.lineTo(d * z * 0.55, -z * 0.26); g.lineTo(d * z * 0.42, z * 0.06); g.lineTo(d * z * 0.2, z * 0.1); g.closePath(); g.fill(); g.restore() }
      actor(g, `mon:${mon}`, x, y, z, { t: s.t + f.id * 0.3, face: (f.dir || -1) > 0.02 ? 1 : -1, flash: f.flash, shadow: false, rot: f.dive ? 0.25 : 0, sy: boss && f.act && f.act.t < 0.35 ? 0.9 : 1 }); if (f.wings) for (const w of f.wings) if (w.hp > 0) { const wx = X(f.x + w.d * 11), wy = Y(f.y); gun(g, wx, wy, 9 * u, s.t); bar(g, wx - 5 * u, wy + 6 * u, 10 * u, 4, w.hp / w.max, '#fdba74') } if (f.k === 't' && f.hp < f.max) bar(g, x - z * 0.35, y - z - 6, z * 0.7, 4, f.hp / f.max, '#fbbf24')
    }
    for (const b of s.bul) { const x = X(b.x), y = Y(b.y), z = b.r * u; icon(g, 'sh_foe', x, y, z * 3.6) }
    for (const o of s.orbs) { const x = X(o.x), y = Y(o.y), z = 8.6 * u, p = 1 + Math.sin(s.t * 6) * 0.05; g.fillStyle = 'rgba(15,23,42,.85)'; g.beginPath(); g.arc(x, y, z * p, 0, 7); g.fill(); g.strokeStyle = '#fde047'; g.lineWidth = 3; g.stroke(); icon(g, CHARMS[o.k].e, x, y, z * 1.1); const [n, m] = levelOf(s, o.k), last = n + 1 >= m; text(g, CHARMS[o.k].th, x, y + z + 12, 15, CHARMS[o.k].mix ? '#f0abfc' : '#fef9c3'); if (CHARMS[o.k].mix) { text(g, 'ผสมร่าง!', x, y + z + 30, 14, '#f0abfc'); text(g, CHARMS[o.k].d, W / 2, Y(74), 14, '#f5d0fe') } else text(g, `${n} → ${n + 1} / ${m}`, x, y + z + 30, 15, last ? '#fde047' : '#86efac') }
    // the rider
    const hz = 15 * u, x = X(s.x), y = Y(s.y) + hz * 0.5, lean = clamp(s.vx / 400, -0.22, 0.22), a = s.inv > 0 && Math.floor(s.t * 16) % 2 ? 0.45 : 1, bob = Math.sin(s.t * 9) * 1.6
    if (s.up.pet) for (const d of s.up.pet > 1 ? [-1, 1] : [1]) actor(g, L.pet || 'pet_owl', X(s.x + d * 13), Y(s.y) + hz * 0.3 + Math.sin(s.t * 8 + d) * 3, hz * 0.62, { t: s.t, shadow: false })
    g.fillStyle = 'rgba(253,224,71,.55)'; g.beginPath(); g.ellipse(x, y + 2 + Math.random() * 3, 2 * u, 4.4 * u, 0, 0, 7); g.fill()
    { const im = img('ride_fly'), f = Math.floor(s.t * 11) % 6, q = hz * 1.75; if (im) { g.save(); g.globalAlpha = a; g.translate(x, y - hz * 0.45 + bob); g.rotate(lean); g.drawImage(im, f * 64, 0, 64, 64, -q / 2, -q / 2, q, q); g.restore() } } // seen from behind: rider and drake are one picture
    if (s.shield > 0) { g.strokeStyle = '#7dd3fc'; g.lineWidth = 2 + s.shield; g.beginPath(); g.arc(x, y - hz * 0.45, hz * 0.85, 0, 7); g.stroke() }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, Y(s.y), 1.1 * u, 0, 7); g.fill(); g.strokeStyle = '#ef4444'; g.lineWidth = 2; g.stroke() // the only spot that can be hit
    g.restore()
  },
  hud(g, s, v) {
    for (let i = 0; i < (s.maxH || 5); i++) { g.globalAlpha = i < s.hearts ? 1 : 0.25; icon(g, '❤', 20 + i * 20, 52, 17) } g.globalAlpha = 1
    text(g, `คลื่น ${s.wave}${s.goal ? `/${s.goal}` : ''}`, 12, 74, 14, '#fff', { align: 'left' }); if (s.mult > 1) text(g, `×${s.mult}`, v.W - 14, 74, 24, '#fde047', { align: 'right' })
    // every upgrade taken so far: picture, one pip a level, gold when it is at its highest
    Object.keys(s.up).filter((k) => s.up[k] > 0).forEach((k, i) => {
      const [n, m] = levelOf(s, k), y = 122 + i * 25, full = n >= m; g.globalAlpha = 0.92; g.fillStyle = 'rgba(8,12,28,.6)'; g.fillRect(6, y - 11, 30 + m * 9, 22); icon(g, CHARMS[k].e, 19, y, 17)
      for (let j = 0; j < m; j++) { g.fillStyle = j < n ? (full ? '#fde047' : '#86efac') : 'rgba(255,255,255,.25)'; g.fillRect(32 + j * 9, y - 5, 6, 10) } g.globalAlpha = 1
    })
    const b = s.foes.find((f) => f.k === 'boss'); if (b) bar(g, 12, 90, v.W - 24, 11, b.hp / b.max, '#f43f5e', { seg: 4 })
  },
  on(e, s, v, fx) {
    const V = skyView(v), x = e.x != null ? V.X(e.x) : v.W / 2, y = e.y != null ? V.Y(e.y) : v.H * 0.3
    const say = v.H * 0.3 // the big words each have a line of their own: wave, then result, then multiplier
    if (e.k === 'shot') sfx('pew'); if (e.k === 'bshot' || e.k === 'fshot') sfx('eshot')
    if (e.k === 'hit') { sfx('tick'); fx.spark(x, y, { n: 3, sp: 120, life: 0.25 }) } if (e.k === 'kill') { sfx('kill'); fx.sheet('fx_boom_anim', x, y, e.r * V.ky * 3.4); fx.spark(x, y, { n: 12 }); fx.text(x, y - 10, String(e.n), { size: 14, c: '#fef08a', life: 0.6 }); fx.pow(2) }
    if (e.k === 'gem') sfx('pickup'); if (e.k === 'graze') { sfx('graze'); fx.spark(x, y, { n: 3, colors: ICE, life: 0.25 }); fx.text(x, y, 'เฉียด', { size: 12, c: '#bae6fd', life: 0.4 }) } if (e.k === 'dive') sfx('whoosh')
    if (e.k === 'ouch') { sfx('hurt'); fx.light('#ef4444', 0.55); fx.pow(14, 0.12); fx.spark(x, y, { n: 26, colors: RED, sp: 340 }) } if (e.k === 'shield') { sfx('block'); fx.ring(x, y, { r: 80, c: '#7dd3fc', w: 10 }) }
    if (e.k === 'charm') { sfx('levelup'); fx.ring(x, y, { r: 90, c: '#fde047', w: 10 }); fx.spark(x, y, { n: 26 }); fx.text(x, y - 40, `${CHARMS[e.c].th} ${e.n}/${e.m}${e.n >= e.m ? ' เต็มแล้ว!' : ''}`, { c: e.n >= e.m ? '#fde047' : '#86efac', size: 22, life: 1.4 }) } if (e.k === 'mult') { sfx('perfect'); fx.text(v.W / 2, say + 88, `คูณ ×${e.n}`, { c: '#fde047', size: 28, up: 20 }) }
    if (e.k === 'wave') { sfx('open'); fx.text(v.W / 2, say, `คลื่น ${e.n}`, { size: 30, c: '#fff', life: 1.2, up: 16 }) } if (e.k === 'boss') { sfx('roar'); fx.pow(12); fx.light('#7f1d1d', 0.5); fx.text(v.W / 2, say, 'หัวหน้าฝูงมาแล้ว!', { c: '#fca5a5', size: 28, life: 1.6, up: 14 }) }
    if (e.k === 'storm') { sfx('magic'); sfx('clash'); fx.light('#7dd3fc', 0.8); fx.pow(18, 0.16); for (let i = 0; i < 5; i++) fx.ring(x, y, { r: v.H * (0.3 + i * 0.16), c: ['#fff', '#7dd3fc', '#a78bfa', '#fde047', '#fff'][i], w: 16, life: 0.4 + i * 0.12 }); fx.sheet('fx_whirl_anim', x, y - 40, v.H * 0.5, { life: 0.6 }) }
    if (e.k === 'charge') sfx('magic'); if (e.k === 'beam') { sfx('rumble'); fx.pow(8) } if (e.k === 'tell') { sfx('cast'); fx.ring(x, y, { r: 70, c: '#fca5a5', w: 6 }) }
    if (e.k === 'part') { sfx('boom'); fx.pow(12, 0.08); fx.sheet('fx_boom_anim', x, y, 90); fx.text(x, y - 20, 'ปืนข้างหลุด!', { c: '#fdba74', size: 20, life: 1.1 }) }
    if (e.k === 'bossdown') { sfx('win'); fx.light('#fff', 1); fx.pow(24, 0.35); fx.spark(x, y, { n: 80, sp: 520, size: 6 }); for (let i = 0; i < 4; i++) fx.sheet('fx_boom_anim', x + (Math.random() - 0.5) * 120, y + (Math.random() - 0.5) * 90, 130, { life: 0.4 + i * 0.15 }); fx.text(x, y, `+${e.n.toLocaleString()}`, { c: '#fde047', size: 32, life: 1.5 }) }
    if (e.k === 'clear') { sfx('coin'); fx.text(v.W / 2, say + 46, e.clean ? `ไร้รอยขีดข่วน! +${e.n}` : `ผ่านคลื่น +${e.n}`, { c: e.clean ? '#86efac' : '#fff', size: 22, life: 1.2, up: 20 }) } if (e.k === 'down') { sfx('fail'); fx.pow(22, 0.3); fx.sheet('fx_boom_anim', x, y, 160) }
  },
}

/* ---------------- pinball ---------------- */
const PINBG = { forest: 'meadow', swamp: 'meadow', desert: 'volcano', snow: 'mine', shadow: 'mine' }
const TONE = { forest: ['#052e2b', '#34d399', '#fde047'], swamp: ['#1a2e05', '#a3e635', '#fde047'], desert: ['#451a03', '#fbbf24', '#fef3c7'], snow: ['#0c4a6e', '#bae6fd', '#ffffff'], shadow: ['#1e1b4b', '#a78bfa', '#f0abfc'], meadow: ['#14532d', '#4ade80', '#fde047'], mine: ['#292524', '#38bdf8', '#fbbf24'], volcano: ['#450a0a', '#fb923c', '#fde047'] }
export const tableView = (v) => { const k = Math.min(v.W / 102, v.H / (PH + 13)), ox = (v.W - k * 101) / 2, oy = v.H - k * (PH + 1); return { k, ox, oy, X: (x) => ox + x * k, Y: (y) => oy + y * k } }
const line = (g, V, a, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(V.X(a[0]), V.Y(a[1])); g.lineTo(V.X(a[2]), V.Y(a[3])); g.stroke() }
export const pinball = {
  th: 'พินบอลผลึกเวท', pad: 'lr', sides: true, free: true, theme: 'work', heat: (s) => (s.boss || s.balls.length > 1 ? 2 : s.mult > 1 ? 1 : 0), btn: [],
  how: ['กดค้างแล้วปล่อย = ยิงลูก กดนานยิ่งแรง', 'ติดตราสามดวงบนโต๊ะครบ บอสจะตื่น ชนบอสให้แตกได้ลูกเพิ่มสองลูก', 'รูนบนสุดครบสามช่อง ตัวคูณเพิ่ม กดฟลิปเปอร์เพื่อเลื่อนไฟรูน', 'ปัดนิ้วเบา ๆ = เขย่าโต๊ะ เขย่าสามทีติดกันโต๊ะจะล็อก'],
  draw(g, s, v, fx, L) {
    const { W, H } = v, V = tableView(v), { X, Y, k } = V, C = TONE[s.map] || TONE.meadow, T = s.T
    cover(g, `map_${s.map}`, 0, 0, W, H, { ay: 0.8, dark: 0.72 })
    // the table: a dark plate cut to the ceiling curve
    const P = new Path2D(); P.moveTo(X(4), Y(180)); P.lineTo(X(4), Y(44)); for (let i = 0; i <= 28; i++) { const a = Math.PI + (i / 28) * Math.PI; P.lineTo(X(50.5 + Math.cos(a) * 46.5), Y(44 + Math.sin(a) * 40)) } P.lineTo(X(97), Y(180)); P.closePath()
    g.save(); g.clip(P); cover(g, `pin_${PINBG[s.map] || s.map}`, X(2), Y(2), 97 * k, 180 * k, { ay: 0.5, dark: 0.5 })
    for (let i = 0; i < 5; i++) { g.strokeStyle = `${C[1]}22`; g.lineWidth = 2; g.beginPath(); g.arc(X(MID), Y(104), (12 + i * 11) * k, 0, 7); g.stroke() }
    g.restore(); g.lineJoin = 'round'; g.strokeStyle = '#0b1220'; g.lineWidth = 3.4 * k; g.stroke(P); g.strokeStyle = C[1]; g.lineWidth = 1.2 * k; g.stroke(P)
    // seals in the middle of the table
    ;[0, 1, 2].forEach((i) => { const a = -Math.PI / 2 + (i - 1) * 1.05, x = X(MID + Math.cos(a) * 13), y = Y(116 + Math.sin(a) * 11), on = s.seals[i] || s.boss; if (on) { g.fillStyle = `${C[2]}55`; g.beginPath(); g.arc(x, y, 6.6 * k, 0, 7); g.fill() } pic(g, on ? `pb_rune${i + 1}` : 'pb_rune0', x, y + 5 * k, 10 * k, { alpha: on ? 1 : 0.8 }) })
    text(g, s.boss ? 'บอสตื่นแล้ว!' : `ตรา ${s.seals.filter(Boolean).length}/3`, X(MID), Y(121), 3.6 * k, s.boss ? '#fca5a5' : '#fef3c7'); text(g, `×${s.mult}`, X(MID), Y(130), 7 * k, s.mult > 1 ? '#fde047' : '#ffffff55')
    // rune lanes
    RUNES.forEach((x, i) => { const on = s.runes[i]; g.fillStyle = on ? '#fde047' : '#0b1220aa'; g.beginPath(); g.arc(X(x), Y(31), 2.6 * k, 0, 7); g.fill(); g.strokeStyle = '#fde68a'; g.lineWidth = 2; g.stroke() }); POSTS.forEach((x) => line(g, V, [x, 27, x, 35], 1.9 * k, '#fde68a'))
    // walls, slings, lanes
    for (const w of T.w) { line(g, V, w, 2.4 * k, '#0b1220'); line(g, V, w, 1.3 * k, C[1]) }
    for (const w of [[10, 124, 10, 137], [10, 137, 30, 149], [82, 124, 82, 137], [82, 137, 62, 149], [88, 52, 88, 178]]) { line(g, V, w, 2.6 * k, '#0b1220'); line(g, V, w, 1.4 * k, '#cbd5e1') }
    ;[[17.5, 119, 17.5, 133, 27, 139.4], [74.5, 119, 74.5, 133, 65, 139.4]].forEach((q, i) => { g.fillStyle = s.sling[i] ? '#fff' : C[1]; g.beginPath(); g.moveTo(X(q[0]), Y(q[1])); g.lineTo(X(q[2]), Y(q[3])); g.lineTo(X(q[4]), Y(q[5])); g.closePath(); g.fill(); g.strokeStyle = '#0b1220'; g.lineWidth = 0.8 * k; g.stroke() })
    ;[0, 1].forEach((i) => { const x = X(i ? 85 : 7), y = Y(166); g.fillStyle = s.kick[i] ? '#4ade80' : '#334155'; for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(x - 1.8 * k, y + j * 2.6 * k); g.lineTo(x, y + (j - 0.9) * 2.6 * k); g.lineTo(x + 1.8 * k, y + j * 2.6 * k); g.fill() } })
    // crystals and spinner
    for (let i = 0; i < 3; i++) { const y = T.t.y + i * 8.2, up = s.tg[i]; g.globalAlpha = up ? 1 : 0.2; pic(g, 'pb_target', X(T.t.x), Y(y) + 7.4 * k, 8.4 * k, { alpha: up ? 1 : 0.2 }); g.globalAlpha = 1 }
    { const [a, b, y] = T.sp, m = (a + b) / 2, c = Math.abs(Math.cos(s.spin * Math.PI)); g.fillStyle = '#0b1220'; g.fillRect(X(a) + 2, Y(y) - 1, (b - a) * k - 4, 2); g.fillStyle = c > 0.5 ? '#fde047' : '#f59e0b'; g.fillRect(X(m) - 4 * k, Y(y) - 3 * k * c, 8 * k, 6 * k * c + 1); if (!s.seals[1 + 1] && !s.boss) text(g, `${12 - (s.spins % 12)}`, X(m), Y(y) + 6.5 * k, 3.4 * k, '#fef08a') }
    // monsters are the bumpers
    T.b.forEach(([x, y, r], i) => { const h = s.bump[i] / 0.22, z = r * (1 + h * 0.18) * k; g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(X(x), Y(y) + 1.4 * k, z * 1.05, 0, 7); g.fill(); pic(g, { meadow: 'pb_bump1', mine: 'pb_bump2', volcano: 'pb_bump3' }[s.map] || 'pb_bump1', X(x), Y(y) + z * 1.05, z * 2.1); if (h > 0) { g.fillStyle = `rgba(255,255,255,${0.55 * h})`; g.beginPath(); g.arc(X(x), Y(y), z, 0, 7); g.fill() } actor(g, `mon:${L.mons?.[i % (L.mons.length || 1)] || 'slime_g'}`, X(x), Y(y) + z * 0.72, z * 1.75, { t: s.t + i, flash: h > 0.5 ? 1 : 0, shadow: false, sy: 1 - h * 0.15 }) })
    if (s.boss) { const B = s.boss, z = B.r * 2.7 * k, inn = B.in > 0 ? B.in / 1.2 : 0; g.fillStyle = 'rgba(190,18,60,.35)'; g.beginPath(); g.arc(X(B.x), Y(B.y), B.r * k * (1.15 + Math.sin(s.t * 6) * 0.06), 0, 7); g.fill(); actor(g, `mon:${L.boss || 'king_slime'}`, X(B.x), Y(B.y - inn * 40) + z * 0.42, z, { t: s.t, flash: B.flash > 0.08 ? 1 : 0, alpha: 1 - inn * 0.6 }); bar(g, X(B.x) - 9 * k, Y(B.y - 15), 18 * k, 1.6 * k, B.hp / B.max, '#f43f5e') }
    // plunger
    { const b = s.balls.find((q) => q.lane && q.y > 160), p = s.charge; g.fillStyle = '#94a3b8'; g.fillRect(X(90.6), Y(171.5 + p * 4), 3.8 * k, 8 * k); if (b) { bar(g, X(89.4), Y(140), 6.2 * k, 2 * k, p, p > 0.85 ? '#f43f5e' : '#fde047'); if (!v.keys || !p) text(g, p ? 'ปล่อย!' : 'กดค้าง', X(78), Y(162), 4 * k, '#fde047', { alpha: 0.6 + 0.4 * Math.sin(s.t * 6) }) } }
    // flippers
    ;[0, 1].forEach((i) => { const f = s.flip[i], [px, py] = PIV[i], [tx, ty] = tipOf(i, f.a); const im = img('pb_flip'), a = Math.atan2(ty - py, tx - px), len = Math.hypot(tx - px, ty - py) * k; if (!im) { line(g, V, [px, py, tx, ty], 3.4 * k, C[2]); return } const w = len + 5.4 * k, hh = (w * im.naturalHeight) / im.naturalWidth * 1.15; g.save(); g.translate(X(px), Y(py)); g.rotate(a); if (i) g.scale(1, -1); if (s.tilt) g.globalAlpha = 0.45; g.drawImage(im, -2.8 * k, -hh / 2, w, hh); if (f.on) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35; g.drawImage(im, -2.8 * k, -hh / 2, w, hh) } g.restore() })
    for (const b of s.balls) { b.trail.forEach((q, i) => { g.globalAlpha = (i / b.trail.length) * 0.4; g.fillStyle = '#7dd3fc'; g.beginPath(); g.arc(X(q[0]), Y(q[1]), BR * k * (0.3 + (0.6 * i) / b.trail.length), 0, 7); g.fill() }); g.globalAlpha = 1; const x = X(b.x), y = Y(b.y); g.fillStyle = '#0b1220'; g.beginPath(); g.arc(x, y, (BR + 0.5) * k, 0, 7); g.fill(); g.fillStyle = '#e0f2fe'; g.beginPath(); g.arc(x, y, BR * k, 0, 7); g.fill(); g.fillStyle = '#7dd3fc'; g.beginPath(); g.arc(x + 0.5 * k, y + 0.5 * k, BR * 0.68 * k, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 0.8 * k, y - 0.9 * k, 0.8 * k, 0, 7); g.fill() }
    if (s.saver > 0) text(g, 'ลูกยังไม่หาย', X(MID), Y(166), 3.8 * k, '#86efac', { alpha: s.saver < 2.5 ? 0.5 + 0.5 * Math.sin(s.t * 14) : 1 }); if (s.tilt) text(g, 'เขย่าแรงไป!', X(MID), Y(100), 9 * k, '#fca5a5')
    if (s.slow > 0.02) { g.fillStyle = `rgba(56,189,248,${0.12 * s.slow})`; g.fillRect(0, 0, W, H) }
  },
  hud(g, s) { if (s.quest) { const q = s.quest; g.fillStyle = 'rgba(8,12,28,.78)'; g.fillRect(8, 68, 184, 26); text(g, `${q.th} ${Math.min(q.i, q.n)}/${q.n}`, 16, 81, 13, '#a5f3fc', { align: 'left' }); bar(g, 126, 77, 58, 7, q.i / q.n, '#67e8f9') } for (let i = 0; i < Math.max(3, s.full || 3); i++) { g.globalAlpha = i < s.left ? 1 : 0.22; g.fillStyle = '#0b1220'; g.beginPath(); g.arc(22 + i * 20, 52, 9, 0, 7); g.fill(); g.fillStyle = '#7dd3fc'; g.beginPath(); g.arc(22 + i * 20, 52, 7, 0, 7); g.fill() } g.globalAlpha = 1 },
  on(e, s, v, fx) {
    const V = tableView(v), x = e.x != null ? V.X(e.x) : V.X(MID), y = e.y != null ? V.Y(e.y) : V.Y(80), k = V.k
    if (e.k === 'pts' && e.n >= 300) fx.text(x, y - 6, e.n.toLocaleString(), { size: Math.min(30, 12 + Math.log10(e.n) * 3), c: e.n >= 5000 ? '#fde047' : '#fff', life: 0.7 }); if (e.k === 'flip') sfx('tap'); if (e.k === 'flipped') { sfx('whoosh'); fx.spark(x, y, { n: 5, colors: ICE, sp: 160 }) } if (e.k === 'tok') sfx('click'); if (e.k === 'spin') sfx('tick'); if (e.k === 'in' || e.k === 'reset') sfx('open')
    if (e.k === 'bump') { sfx('hit'); fx.ring(x, y, { r: 11 * k, c: '#fde047', w: 7, life: 0.25 }); fx.spark(x, y, { n: 8 }); fx.pow(3) } if (e.k === 'sling') { sfx('block'); fx.spark(x, y, { n: 6 }); fx.pow(2) }
    if (e.k === 'target') { sfx('perfect'); fx.spark(x, y, { n: 14, colors: ICE }) } if (e.k === 'bank' || e.k === 'mult') { sfx('levelup'); fx.light('#fde047', 0.25); if (e.k === 'mult') fx.text(V.X(MID), V.Y(104), `คูณ ×${e.n}`, { c: '#fde047', size: 28, life: 1.1 }) } if (e.k === 'rune') { sfx('coin'); fx.ring(x, V.Y(31), { r: 5 * k, c: '#fde047' }) } if (e.k === 'tick') sfx('click')
    if (e.k === 'quest') { sfx('levelup'); fx.light('#67e8f9', 0.3); fx.text(V.X(MID), V.Y(110), `ภารกิจสำเร็จ +${e.n.toLocaleString()}`, { c: '#a5f3fc', size: 22, life: 1.4, up: 18 }) } if (e.k === 'bossrage') { sfx('roar'); fx.pow(10); fx.text(V.X(MID), V.Y(84), 'บอสคลั่ง!', { c: '#fdba74', size: 24, life: 1.2 }) }
    if (e.k === 'seal') { sfx('win'); fx.light('#a78bfa', 0.45); fx.text(V.X(MID), V.Y(96), `ตรา${e.th}!`, { c: '#ddd6fe', size: 26, life: 1.4, up: 20 }) } if (e.k === 'boss') { sfx('roar'); fx.pow(14); fx.light('#7f1d1d', 0.6); fx.text(V.X(MID), V.Y(84), 'บอสตื่นแล้ว ชนเลย!', { c: '#fca5a5', size: 26, life: 1.6, up: 14 }) }
    if (e.k === 'bosshit') { sfx('crit'); fx.pow(7, 0.05); fx.spark(x, y, { n: 20, colors: HOT, sp: 320 }) } if (e.k === 'bossdown') { sfx('win'); sfx('kill'); fx.light('#fff', 1); fx.pow(24, 0.35); fx.spark(x, y, { n: 80, sp: 540, size: 6 }); fx.sheet('fx_boom_anim', x, y, 40 * k); fx.text(V.X(MID), V.Y(70), `แจ็กพอต ${e.n.toLocaleString()}`, { c: '#fde047', size: 30, life: 2, up: 16 }); fx.text(V.X(MID), V.Y(82), 'สามลูกพร้อมกัน!', { c: '#fff', size: 22, life: 2, up: 16 }) }
    if (e.k === 'launch') { sfx('whoosh'); fx.pow(3 + e.p * 4) } if (e.k === 'kick') { sfx('magic'); fx.spark(x, y, { n: 18, colors: ['#4ade80', '#fff'] }) } if (e.k === 'nudge') { sfx('rumble'); fx.pow(8) } if (e.k === 'tilt') sfx('fail'); if (e.k === 'drop') sfx('error'); if (e.k === 'saved') { sfx('heal'); fx.text(V.X(MID), V.Y(120), 'ได้ลูกคืน', { c: '#86efac', size: 24, life: 1.2 }) } if (e.k === 'drain') { sfx('hurt'); fx.light('#ef4444', 0.35); fx.pow(9); if (e.left) fx.text(V.X(MID), V.Y(110), `เหลือ ${e.left} ลูก`, { c: '#fca5a5', size: 26, life: 1.3 }) }
  },
}
