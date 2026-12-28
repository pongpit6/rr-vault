/**
 * The hunt as a journey (owner 28 Dec 2026: "can the hunt be more fun?"). It stays idle and looks only: nothing here decides a fight or gives anything.
 * - PLACES: every land is a road of three places; the party walks from one to the next, the last is the den of its boss.
 * - the boss makes itself known: tracks, a shadow that passes behind, a face when it comes, five poses and one blow of its own (SPECIAL).
 * - DUO: two of the party strike together. - SCENES: small things that happen on the road while no fight is on.
 */
import { still, frame, drawStill } from './BattleScene'
import { MAPS, MON_BY_ID } from '../lib/farmData'
import { sfx } from '../lib/sfx'
import { strip, gvFx } from './huntShow'

export const W = 400, H = 180, GY = 168
/* ---------- the road ---------- */
export const PLACES = {
  meadow: ['ทุ่งโล่ง', 'สะพานกังหันลม', 'โพรงราชาสไลม์'], forest: ['ชายป่า', 'วงเห็ดแดง', 'ต้นไม้หัวใจป่า'], mine: ['ปากเหมือง', 'รางรถแร่', 'โถงผลึก'], swamp: ['ริมหนอง', 'เรือจม', 'บัลลังก์โคลน'],
  desert: ['เนินทราย', 'โอเอซิส', 'ประตูวิหาร'], snow: ['ลานหิมะ', 'ทะเลสาบน้ำแข็ง', 'ถ้ำน้ำแข็ง'], volcano: ['ทุ่งเถ้า', 'ธารลาวา', 'ปากปล่อง'], shadow: ['ลานปราสาท', 'โถงเกราะ', 'ห้องบัลลังก์'],
}
/** the row of the picture (of 120) the feet stand on */
export const WAY_GROUND = { meadow: [88, 90], forest: [82, 82], mine: [90, 89], swamp: [98, 98], desert: [101, 101], snow: [109, 107], volcano: [95, 97], shadow: [88, 91] }
/** the new places are painted by day: how strongly the evening and the night lie over them (a cave or a hall has its own light) */
const DUSK = { meadow: [1, 0.35], forest: [0.55, 0.55], swamp: [0.4, 0.4], desert: [1, 1], snow: [1, 0.35], volcano: [0.35, 0.35] }
export const DEN = 8, LEG = 7 // the last fights before the boss are fought at its den; before that the place changes every LEG wins
export const wayPic = (land, i) => (i ? `big/way_${land}_${i === 1 ? 'b' : 'd'}` : null)
/** 0, 1 or 2: where the party is. way = { kills, next } of the land that is hunted now */
export function placeOf(land, way, boss = false) { if (!PLACES[land]) return 0; if (boss) return 2; if (!way) return 0; const left = way.next - way.kills; return left <= DEN ? 2 : Math.floor(way.kills / LEG) % 2 }
export const bossOf = (land) => MAPS.find((m) => m.id === land)?.mons.find((m) => m.kind === 'boss')
const TRIP = 1500
/** the backdrop of a place, or false when it is no picture of its own (or not loaded yet) */
export function drawWay(g, land, i, dx, tod) {
  const im = i ? still(wayPic(land, i)) : null; if (!im) return false; const top = GY - 2 * WAY_GROUND[land][i - 1]
  if (top > 0) g.drawImage(im, 0, 0, im.width, 1, dx, 0, W, top + 2); if (top + 240 < H) g.drawImage(im, 0, im.height - 1, im.width, 1, dx, top + 238, W, H - top - 236); g.drawImage(im, 0, 0, im.width, im.height, Math.round(dx), top, W, 240)
  const much = DUSK[land]?.[i - 1], c = much && { evening: [255, 176, 140], night: [92, 104, 186], morning: [255, 236, 214] }[tod?.id]; if (c) { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${c.map((v) => Math.round(255 - (255 - v) * much)).join()})`; g.fillRect(dx, 0, W, H); g.restore() }
  return true
}
/** follows the road. Returns { from, to, u } while the party walks from one place to the next, else { to } */
export function follow(s, land, want, now, free, full) {
  if (s.at == null || s.atLand !== land) { s.at = want; s.atLand = land; s.trip = null; s.sign = now; return { to: want } }
  if (s.trip) { const u = (now - s.trip.t) / TRIP; if (u >= 1 || !free) { s.at = s.trip.to; s.trip = null; s.sign = now } else return { from: s.trip.from, to: s.trip.to, u: u * u * (3 - 2 * u) } }
  if (want !== s.at && free) { if (!full) { s.at = want; s.sign = now } else { s.trip = { from: s.at, to: want, t: now }; sfx('dash') } }
  return { to: s.at }
}
/** the name of the place on a wooden board that swings in, and three dots for the road */
export function signpost(g, s, land, now) {
  const L = PLACES[land], a = (now - (s.sign || 0)) / 2600; if (!L || a < 0 || a > 1 || s.trip) return; const e = a < 0.12 ? a / 0.12 : a > 0.86 ? (1 - a) / 0.14 : 1, t = L[s.at] || L[0]
  g.save(); g.translate(W / 2, -34 + 48 * e); g.font = 'bold 14px sans-serif'; const w = Math.max(108, g.measureText(t).width + 34); g.fillStyle = '#1c0f06'; g.fillRect(-w / 2 - 2, -2, w + 4, 34); g.fillStyle = '#7c4a1e'; g.fillRect(-w / 2, 0, w, 30); g.fillStyle = '#a16232'; g.fillRect(-w / 2, 0, w, 4); g.fillStyle = '#5b3413'; g.fillRect(-w / 2, 15, w, 1)
  g.textAlign = 'center'; g.fillStyle = '#fff7ed'; g.fillText(t, 0, 17); for (let i = 0; i < 3; i++) { g.fillStyle = i === s.at ? '#fde047' : '#3b2110'; g.fillRect(-14 + i * 12, 22, 5, 5) } g.restore()
}

/* ---------- a shower that passes ---------- */
const WET = ['meadow', 'forest', 'swamp']
/** now and then it rains for a while: streaks, rings on the ground, a greyer light. Looks only */
export function shower(g, s, land, now) {
  s.rainAt ??= now + 45000 + Math.random() * 60000; const a = now - s.rainAt, L = 34000; if (a < 0) return; if (a > L) { s.rainAt = now + 150000 + Math.random() * 150000; return } if (!WET.includes(land)) return
  const e = Math.min(1, a / 2500, (L - a) / 2500); g.save(); g.fillStyle = `rgba(30,41,70,${0.2 * e})`; g.fillRect(0, 0, W, H); g.fillStyle = `rgba(205,228,250,${0.55 * e})`; for (let i = 0; i < 46; i++) { const u = ((now * 0.0016 + i * 0.137) % 1), x = ((i * 71) % (W + 40)) - u * 26; g.fillRect(Math.round(x), Math.round(u * (GY + 6)) - 10, 1, 9) }
  g.fillStyle = `rgba(220,238,255,${0.6 * e})`; for (let i = 0; i < 12; i++) { const u = (now * 0.0022 + i * 0.29) % 1, w = 2 + u * 9, x = (i * 97 + Math.floor(now * 0.0022 + i * 0.29) * 53) % W; if (u < 0.7) { g.fillRect(x - w, GY + 2 + (i % 4) * 2, 2, 1); g.fillRect(x + w, GY + 2 + (i % 4) * 2, 2, 1) } } g.restore()
}

/* ---------- the boss before it comes ---------- */
/** tracks on the ground of its den and, now and then, its shadow behind the party. left = wins until it comes */
export function stalk(g, s, land, left, now, kick, quiet) {
  const b = bossOf(land), im = b && still(`big/${b.id}`); if (!im || left > DEN) return
  g.save(); g.globalAlpha = 0.34; g.fillStyle = '#0b0a12'; for (let i = 0; i < 4; i++) { const x = 214 + i * 46, y = GY - 4 + (i % 2) * 6; g.fillRect(x, y, 15, 4); for (let j = 0; j < 3; j++) g.fillRect(x - 3, y - 3 + j * 3, 4, 2) } g.restore()
  s.stalk ??= now + 3500; const a = (now - s.stalk) / 5200; if (a > 1) { s.stalk = now + 14000 + Math.random() * 9000; s.step = 0; return } if (a < 0) return
  const n = Math.floor(a * 7); if (n > (s.step ?? -1)) { s.step = n; kick(2, 160); if (!quiet) sfx('rumble') }
  const Z = 118, x = W + 30 - (W + 170) * a, bob = Math.abs(Math.sin(a * 7 * Math.PI)) * 5; g.save(); g.globalAlpha = 0.5 * Math.min(1, a * 6, (1 - a) * 6); g.translate(x + Z, GY - 26 - Z - bob); g.scale(-1, 1); g.drawImage(shade(im, b.id), 0, 0, 128, 128, 0, 0, Z, Z); g.restore()
}
const dark = {}
function shade(im, id) { if (dark[id]) return dark[id]; const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 128, 128, 0, 0, 128, 128); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#070510'; x.fillRect(0, 0, 128, 128); return (dark[id] = c) }

/* ---------- the boss itself: five poses, 128 a frame, drawn facing right ---------- */
export const BOSS_H = 122
export const bigOf = (id) => (MON_BY_ID[id]?.kind === 'boss' ? still(`big/${id}`) : null)
/** which pose: 0 stands · 1 winds up · 2 strikes · 3 is hit · 4 lies down */
export function poseOf(c, now, k, hold) {
  if (!c) return 0; if (c.sp && now - c.sp.t < SP) return now - c.sp.t < SP * 0.42 ? 1 : now - c.sp.t < SP * 0.86 ? 2 : 0
  if (hold) { if (c.stun > now) return 3; if (c.wind && !c.landed) return 1; if (c.lunge && now >= c.lunge && now - c.lunge < 420) return 2; if (c.flinch && now - c.flinch < 200) return 3; return 0 }
  if (c.win) return k > 0.7 ? 4 : k > 0.5 ? 3 : 0; return k > 0.38 && k < 0.55 ? 1 : k >= 0.55 && k < 0.85 ? 2 : 0
}
export function drawBig(g, im, f, x, y, h, flip = true) { g.save(); if (flip) { g.translate(x + h, y); g.scale(-1, 1); g.drawImage(im, f * 128, 0, 128, 128, 0, 0, h, h) } else g.drawImage(im, f * 128, 0, 128, 128, x, y, h, h); g.restore() }
/** its face crosses the screen when it comes */
export function faceIn(g, id, a, e, now) {
  const im = still(`big/${id}`); if (!im) return; g.save(); g.beginPath(); g.rect(0, 58, W, 70); g.clip(); g.fillStyle = 'rgba(255,255,255,.14)'; for (let i = 0; i < 14; i++) g.fillRect(((i * 61 + now * 0.7) % (W + 80)) - 60, 58 + ((i * 29) % 70), 54, 2)
  const z = 190, x = W - 150 + (1 - e) * 170 - a * 16; g.translate(x + z, 34); g.scale(-1, 1); g.drawImage(im, (a > 0.42 ? 1 : 0) * 128, 0, 128, 128, 0, 0, z, z); g.restore()
}

/* ---------- its own blow ---------- */
export const SP = 1700
export const SPECIAL = {
  king_slime: { th: 'ROYAL BOUNCE', k: 'slam', c: ['#38bdf8', '#7dd3fc', '#e0f2fe'] }, ent: { th: 'ROOT CAGE', k: 'spike', c: ['#5b3413', '#8b5a2b', '#65a30d'] }, crystal_wyrm: { th: 'PRISM BREATH', k: 'breath', c: ['#6366f1', '#a5b4fc', '#eef2ff'] }, bog_lord: { th: 'MUD WAVE', k: 'wave', c: ['#3f3a1c', '#6b6430', '#a3a35c'] },
  sphinx: { th: 'SANDSTORM', k: 'storm', c: ['#b45309', '#fbbf24', '#fef3c7'] }, ice_dragon: { th: 'FROST BREATH', k: 'breath', c: ['#0ea5e9', '#7dd3fc', '#f0f9ff'] }, red_dragon: { th: 'INFERNO', k: 'breath', c: ['#dc2626', '#fb923c', '#fef08a'] }, shadow_lord: { th: 'NIGHT BLADES', k: 'blade', c: ['#4c1d95', '#a855f7', '#f5d0fe'] },
}
/** when a boss is fought: once in the exchange before the decided blow */
export function special(s, c, now, mon, kick, quiet, text) {
  const S = SPECIAL[mon?.id]; if (!S || !(c.pre > 0) || c.ent > 0) return null; c.spAt ??= now + 2300
  if (!c.sp && now > c.spAt) { c.sp = { t: now }; c.wind = 0; c.nextLunge = now + SP + 1100; if (!quiet) sfx('roar') }
  if (!c.sp) return null; const a = (now - c.sp.t) / SP; if (a >= 1) return null
  if (a > 0.46 && !c.sp.hit) { c.sp.hit = true; kick(9, 420); if (!quiet) sfx('boom'); const p = Object.entries(s.pos || {}); p.forEach(([id, q], i) => { text({ kind: 'num', text: id === 'knight' ? 'BLOCK!' : 'DODGE!', x: q.x, y: q.top - 2 - (i % 2) * 8, life: 900, color: '#a5f3fc' }) }); c.dodge = null }
  return { S, a }
}
/** the party braces while it goes on: the hero holds the front, the others jump back */
export const brace = (c, id, now) => { if (!c?.sp) return null; const a = (now - c.sp.t) / SP; if (a < 0.4 || a > 0.95) return null; const u = Math.sin(((a - 0.4) / 0.55) * Math.PI); return id === 'knight' ? [-6 * u, 0] : [-14 * u, -12 * u] }
/** where the boss stands while it does it */
export const spOff = (c, now) => { if (!c?.sp) return [0, 0]; const a = (now - c.sp.t) / SP; if (a < 0 || a > 1) return [0, 0]; if (a < 0.42) return [Math.sin(now / 24) * 2, 0]; const S = SPECIAL[c.mon]; if (S?.k === 'slam') { const u = (a - 0.42) / 0.16; return u < 1 ? [0, -70 * Math.sin(u * Math.PI)] : [0, 0] } return [Math.sin(now / 18) * 1.5, 0] }
const px = (g, c, x, y, z) => { g.fillStyle = c; g.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, z, z) }
export function drawSpecial(g, sp, now, mx) {
  const { S, a } = sp, C = S.c; g.save()
  if (a < 0.5) { const u = a / 0.5; g.globalAlpha = Math.min(1, u * 4); g.font = 'bold 19px sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = '#0b0a12'; const z = 1 + Math.max(0, 1 - u * 5) * 0.8; g.translate(W / 2 - 30, 40); g.scale(z, z); g.strokeText(S.th, 0, 0); g.fillStyle = C[2]; g.fillText(S.th, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0) }
  if (a > 0.42) {
    const u = (a - 0.42) / 0.58, fade = u > 0.75 ? (1 - u) / 0.25 : 1; g.globalAlpha = fade
    if (S.k === 'breath') { const far = (mx - 36) * Math.min(1, u * 3.2); for (let i = 0; i < 120; i++) { const d = ((i * 47 + now * 0.62) % 100) / 100, z = 4 + d * 9, x = mx - 34 - d * far, w = 8 + d * 34; px(g, C[(i + (d > 0.7 ? 0 : d > 0.35 ? 1 : 2)) % 3], x, GY - 62 + d * 26 + Math.sin(i * 7.3) * w * 0.5, Math.round(z / 2) * 2) } }
    if (S.k === 'slam' || S.k === 'wave') for (let i = 0; i < 26; i++) { const x = mx - 30 - i * 13, d = u * 34 - i, hh = d > 0 && d < 9 ? Math.sin((d / 9) * Math.PI) * (S.k === 'wave' ? 46 : 30) : 0; if (hh > 2) { g.fillStyle = C[0]; g.fillRect(x, GY - hh, 13, hh + 8); g.fillStyle = C[1]; g.fillRect(x + 2, GY - hh, 8, hh * 0.6); g.fillStyle = C[2]; g.fillRect(x + 2, GY - hh, 8, 3) } }
    if (S.k === 'spike') for (let i = 0; i < 6; i++) { const x = 40 + i * 42, q = Math.max(0, Math.min(1, u * 5 - i * 0.35)), hh = 58 * Math.min(1, q * 1.2) * (u > 0.8 ? (1 - u) * 5 : 1); if (hh < 2) continue; for (let y = 0; y < hh; y += 4) { const w = 15 * (1 - y / 62); g.fillStyle = y % 8 ? C[0] : C[1]; g.fillRect(Math.round(x - w / 2 + Math.sin(y / 9 + i) * 3), GY - y, Math.max(3, w), 4) } px(g, C[2], x + Math.sin(hh / 9 + i) * 3, GY - hh - 4, 6) }
    if (S.k === 'storm') { g.globalAlpha = 0.24 * fade; g.fillStyle = C[1]; g.fillRect(0, 0, W, H); g.globalAlpha = fade; for (let i = 0; i < 90; i++) { const x = W - ((i * 47 + now * (0.5 + (i % 5) * 0.09)) % (W + 60)), y = (i * 31) % 170; g.fillStyle = C[i % 3]; g.fillRect(x, y, 10 + (i % 4) * 7, 2) } }
    if (S.k === 'blade') for (let i = 0; i < 9; i++) { const q = u * 3.4 - i * 0.22; if (q < 0 || q > 1) continue; const x = 330 - i * 34 - q * 60, y = -20 + q * 190; for (let j = 0; j < 9; j++) px(g, C[j < 2 ? 2 : j < 5 ? 1 : 0], x + j * 5, y - j * 11, 8 - (j >> 1)) }
  }
  g.restore()
}

/* ---------- two together ---------- */
export const DUOS = [
  { a: 'mage', b: 'knight', th: 'ICE BREAK', c: '#7dd3fc', first: 'icecrystaltrap', last: 'iceshatter' }, { a: 'mage', b: 'ranger', th: 'FIRE ARROWS', c: '#fb923c', first: 'burnsparks', last: 'firenova' },
  { a: 'healer', b: 'knight', th: 'HOLY BLADE', c: '#fde047', first: 'starfall', last: 'crossslash' }, { a: 'ranger', b: 'knight', th: 'PIN AND SLASH', c: '#86efac', first: 'windblades', last: 'multislash' }, { a: 'healer', b: 'mage', th: 'STAR STORM', c: '#c4b5fd', first: 'starfall', last: 'thunderstrike' },
]
export const DUO = 1250
/** starts one after some exchanges; true while it runs (nobody else strikes then) */
export function duoTurn(s, c, now, members, power, hit, quiet) {
  if (c.duo) { const a = (now - c.duo.t) / DUO; if (a >= 1) { c.duo = null; c.nextJab = now + 420; return false } if (a > 0.3 && !c.duo.one) { c.duo.one = 1; hit(c.duo.d.first, 0.25, false); if (!quiet) sfx('magic') } if (a > 0.72 && !c.duo.two) { c.duo.two = 1; hit(c.duo.d.last, 0.9, true); if (!quiet) sfx('crit') } return true }
  c.duoN ??= 4 + Math.floor(Math.random() * 3); if ((c.nj || 0) < c.duoN || c.wind || (c.sp && now - c.sp.t < SP)) return false
  const l = DUOS.filter((d) => members.includes(d.a) && members.includes(d.b) && d !== s.lastDuo); c.duoN = (c.nj || 0) + 9 + Math.floor(Math.random() * 5); if (!l.length) return false; const d = (s.lastDuo = l[Math.floor(Math.random() * l.length)]); c.duo = { d, t: now }; c.jab = null; return true
}
/** how the two move: { dx, lift, act (0…1 of the blow) } */
export function duoPose(c, id, now, x, mx) { const D = c?.duo; if (!D || (id !== D.d.a && id !== D.d.b)) return null; const a = (now - D.t) / DUO; if (id === D.d.a) return a < 0.45 ? { dx: 10 * Math.sin((a / 0.45) * Math.PI), lift: -8 * Math.sin((a / 0.45) * Math.PI), act: a / 0.45 } : null; if (a < 0.34) return null; const u = Math.min(1, (a - 0.34) / 0.42), back = a > 0.82 ? (a - 0.82) / 0.18 : 0, far = id === 'knight' ? mx - 74 - x : 26; return { dx: far * (back ? 1 - back : u), lift: -(id === 'knight' ? 62 : 26) * Math.sin(u * Math.PI), act: Math.min(0.99, Math.max(0, (a - 0.5) / 0.34)) } }
export function duoName(g, c, now) { const D = c?.duo; if (!D) return; const a = (now - D.t) / DUO, z = 1 + Math.max(0, 1 - a * 7) * 0.9; g.save(); g.globalAlpha = a > 0.85 ? (1 - a) / 0.15 : 1; g.translate(168, 50); g.scale(z, z); g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = '#0b1220'; g.strokeText(D.d.th, 0, 0); g.fillStyle = D.d.c; g.fillText(D.d.th, 0, 0); g.restore() }

/* ---------- on the road ---------- */
const SHOWS = { duel: 5200, rest: 7200, folk: 6400, pet: 5200 }
/** something happens while nobody fights; every third pause. folk = people who live in the town */
export function roadShow(s, now, land, { folk = [], pet = null }) {
  if (s.show) { if (now - s.show.t > SHOWS[s.show.k]) { s.show = null; s.goneAt = now - 900 } return !!s.show }
  s.pauses = (s.pauses || 0) + 1; if (s.pauses % 3 !== 1 || s.trip) return false
  const l = ['duel', 'rest', ...(folk.length ? ['folk'] : []), ...(pet ? ['pet'] : [])].filter((k) => k !== s.lastShow), k = l[Math.floor(Math.random() * l.length)], N = (MAPS.find((m) => m.id === land)?.mons || []).filter((m) => m.kind === 'normal'); if (k === 'duel' && N.length < 2) return false
  const i = Math.floor(Math.random() * N.length); s.lastShow = k; s.prop = null; s.show = { k, t: now, who: folk[Math.floor(Math.random() * folk.length)] || null, m: [N[i]?.id, N[(i + 1 + Math.floor(Math.random() * (N.length - 1))) % N.length]?.id], hit: 0 }; return true
}
/** a scene of the road ends by itself, and at once when a fight begins or he takes the lead */
export function showOver(s, now, busy) { if (s.show && (busy || now - s.show.t > SHOWS[s.show.k])) { s.show = null; s.goneAt = busy ? now : now - 900 } }
/** while they rest they sit; sit(sprite, frame) is asked by the scene */
export const resting = (s) => s.show?.k === 'rest' && s.show
export function drawShow(g, s, now, quiet, say, heroX, petName) {
  const S = s.show; if (!S) return; const a = (now - S.t) / SHOWS[S.k], t = now - S.t
  if (S.k === 'duel') {
    const come = Math.min(1, t / 900), z = 58, beat = t > 900 && t < 3600 ? Math.floor((t - 900) / 540) : -1, u = beat >= 0 ? ((t - 900) % 540) / 540 : 0, push = beat >= 0 ? Math.sin(u * Math.PI) * 20 : 0, run = t > 3600 ? (t - 3600) / 1600 : 0, y = GY - z, hop = (f) => -Math.abs(Math.sin(now / 90 + f)) * 5
    if (beat > S.hit - 1 && u > 0.45) { S.hit = beat + 1; s.fx.push(gvFx('impact', 304, GY - 34, 46)); if (!quiet) sfx('hit') }
    const one = (id, x, face, act) => { const im = (act && frame(`mon_${id}_atk`, Math.floor(u * 6.9))) || frame(`mon_${id}_anim`, Math.floor(now / 140) % 8) || still(`mon_${id}`); if (!im) return; g.save(); if (face) { g.translate(x + z, y + hop(face)); g.scale(-1, 1); g.drawImage(im, 0, 0, z, z) } else g.drawImage(im, x, y + hop(1), z, z); g.restore() }
    one(S.m[0], 222 - (1 - come) * 20 + push + run * 260 + (come < 1 ? (1 - come) * 200 : 0), 0, beat >= 0); one(S.m[1], 328 - push + (1 - come) * 120 + run * 230, 1, beat >= 0)
    if (t > 1300 && !S.said) { S.said = 1; say('?!', heroX, '#fde047') }
  }
  if (S.k === 'rest') { const im = still('camp_fire'), n = im ? Math.max(1, Math.round(im.width / im.height)) : 1; if (im) { g.save(); g.globalAlpha = Math.min(1, a * 9, (1 - a) * 9); g.fillStyle = 'rgba(251,146,60,.16)'; g.beginPath(); g.ellipse(236, GY - 10, 62, 26, 0, 0, 7); g.fill(); g.drawImage(im, (Math.floor(now / 120) % n) * im.height, 0, im.height, im.height, 214, GY - 44, 46, 46); g.restore() } if (t > 1500 && !S.said) { S.said = 1; say('พักสักครู่', heroX + 20, '#fef3c7') } }
  if (S.k === 'folk' && S.who) { const x = t < 2200 ? W + 20 - (t / 2200) * 170 : t < 4000 ? 250 : 250 + ((t - 4000) / 2400) * 200, go = t < 2200 || t > 4000, y = GY - (go ? Math.abs(Math.sin(now / 110)) * 3 : 0); drawStill(g, S.who.sprite, x, y, 58, t < 4000); if (t > 2300 && !S.said) { S.said = 1; say(S.who.say, x, '#bbf7d0') } }
  if (S.k === 'pet' && petName) { const x = 190 + Math.sin(a * Math.PI * 3) * 92, bf = still('am_butterfly'); if (bf) { const n = Math.max(1, Math.round(bf.width / bf.height)); g.drawImage(bf, (Math.floor(now / 90) % n) * bf.height, 0, bf.height, bf.height, x + 26, GY - 56 - Math.sin(now / 260) * 14, 18, 18) } drawStill(g, petName, x, GY - Math.abs(Math.sin(now / 120)) * 15, 28, Math.cos(a * Math.PI * 3) > 0) }
}
export { strip }
