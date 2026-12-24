/**
 * ดีดมอน — pull back, let go: a monster flies, bounces off walls and foes, and wakes every friend it touches.
 * Four monsters take turns. A foe's number counts down after each shot; at zero it strikes. The bright spot on a foe takes
 * far more. After every floor one gift out of three; every fifth floor a boss. The run ends when the hearts are gone.
 */
import { DT, clamp, seedOf, rnd, between, int, pick, emit } from './kit.js'
import { edge } from './elem.js'
import { outfit, offerNow } from './outfit.js'

export const W = 100, H = 150, V0 = 235, FURY = 70, SPOT = 0.62, MUL = 4
/** move: 'bounce' springs off foes, 'pierce' goes through them · friend: what happens when another one touches it */
export const TEAM = {
  slime_g: { th: 'สไลม์', move: 'bounce', friend: 'shots', c: '#4ade80', atk: 10 }, rabbit: { th: 'กระต่าย', move: 'pierce', friend: 'push', c: '#f9a8d4', atk: 11 },
  mushroom: { th: 'เห็ด', move: 'bounce', friend: 'spore', c: '#fb923c', atk: 12 }, bee: { th: 'ผึ้ง', move: 'pierce', friend: 'beam', c: '#fde047', atk: 10 },
}
export const FRIEND = { shots: 'กระสุนไล่เป้า', push: 'ส่งแรงต่อ', spore: 'ระเบิดสปอร์', beam: 'ฟันกากบาท', heal: 'แสงเยียวยา', guard: 'โล่หมู่', quake: 'แผ่นดินไหว', roar: 'คำรามศึก', mist: 'หมอกพิษ' }
/** how a raised monster flies and what it does when a friend touches it, by its fighting type (combatStats) */
export const STYLE = { B: ['bounce', 'beam', '#93c5fd'], S: ['pierce', 'shots', '#fde047'], R: ['bounce', 'push', '#fb923c'], T: ['bounce', 'guard', '#cbd5e1'], C: ['pierce', 'spore', '#c084fc'], P: ['pierce', 'heal', '#86efac'], X: ['bounce', 'mist', '#a3e635'], E: ['pierce', 'push', '#818cf8'], G: ['bounce', 'quake', '#d6a26a'], H: ['bounce', 'roar', '#f9a8d4'] }
/** one of the four: a default one, or a raised one { id, glow, ar, el } with its numbers when they count { atk, max, sk, gap, charge, crit } */
const member = (f, i, real) => { const b = { x: 20 + i * 20, y: 132, r: 6.4, used: false }; if (typeof f === 'string') return { id: f, spr: f, ...TEAM[f], pow: 1, spd: 1, crit: 0, ...b }; const [move, friend, c] = STYLE[f.ar] || STYLE.B; return { id: f.id, spr: f.glow ? `${f.id}_glow` : f.id, move, friend, c, el: f.el, atk: real ? f.atk * 2.2 : 11, pow: real ? (f.sk || 1) * clamp((f.charge || 8) / 8, 0.85, 1.35) : 1, spd: real ? clamp(1 + (1.7 - (f.gap || 1.7)) * 0.12, 0.92, 1.12) : 1, crit: real ? f.crit || 0 : 0, ...b } }
export const BOONS = {
  wall: { th: 'ชิ่งแรง', d: 'ชนกำแพงทุกครั้ง ดาเมจนัดนั้น +10%', e: '🧱' }, friend: { th: 'เพื่อนคึก', d: 'ท่าของเพื่อนแรงขึ้น 60%', e: '🤝' },
  boom: { th: 'ล้มแล้วระเบิด', d: 'ศัตรูที่ล้มจะระเบิดใส่ตัวรอบ ๆ', e: '💥' }, twin: { th: 'เงาแฝด', d: 'มีเงาพุ่งไปอีกฝั่งพร้อมกัน', e: '👥', max: 2 },
  spot: { th: 'ตาไว', d: 'จุดอ่อนกว้างขึ้นและเจ็บขึ้น', e: '🎯', max: 4 }, heart: { th: 'หัวใจอุ่น', d: 'ฟื้น 40 และหัวใจสูงสุด +10', e: '❤' },
  bolt: { th: 'สายฟ้าคอมโบ', d: 'ทุก 8 ฮิต ฟ้าผ่าศัตรูทุกตัว', e: '⚡' }, fast: { th: 'ลมส่งท้าย', d: 'พุ่งเร็วขึ้นและไปได้นานขึ้น', e: '💨', max: 4 },
  big: { th: 'ตัวโต', d: 'ตัวที่พุ่งใหญ่ขึ้น ชนง่ายขึ้น', e: '🍄', max: 3 }, ice: { th: 'มือเย็น', d: 'โดนครั้งแรกในนัด เลขศัตรู +1 (โอกาส 35%)', e: '🧊', max: 2 },
  leech: { th: 'ดูดพลัง', d: 'ทุก 10 ฮิต ฟื้นหัวใจ 2', e: '💧', max: 4 }, power: { th: 'แรงฮึด', d: 'ดาเมจทุกตัว +18%', e: '💪' },
  chain: { th: 'ระเบิดสายฟ้า', d: 'ศัตรูที่ล้มปล่อยสายฟ้าใส่ตัวที่เหลือทุกตัว', e: 'sk_storm', max: 1, mix: ['boom', 'bolt'] }, pinball: { th: 'ลูกคลั่ง', d: 'ชนกำแพงแล้วได้ความเร็วคืนเกือบเต็ม', e: 'it_ball', max: 1, mix: ['wall', 'fast'] }, choir: { th: 'ประสานเสียง', d: 'เพื่อนแต่ละตัวช่วยได้ 2 ครั้งต่อนัด', e: 'el_wood', max: 1, mix: ['friend', 'twin'] }, titan: { th: 'ร่างยักษ์', d: 'แรงขึ้น 30% และเลขศัตรูที่โดน +1 ทุกนัดแรก', e: 'ev_guide', max: 1, mix: ['big', 'power'] },
}
const LANDS = ['meadow', 'forest', 'mine', 'desert', 'snow', 'volcano', 'shadow']
const law = (s, k, d = 0) => s.law?.[k] ?? d
export const landOf = (floor, s) => s?.map || LANDS[Math.floor((floor - 1) / 5) % LANDS.length]
const has = (s, k) => s.boons[k] || 0

/** opt.team: his own monsters · opt.foes: fighters to beat (a stage of the ring: a first wave of their kin, then themselves) */
export function init(seed, opt = {}) {
  const real = !!opt.foes, who = opt.team?.length ? opt.team : Object.keys(TEAM), sum = real ? Math.round(who.reduce((a, f) => a + f.max, 0) * (who.length < 4 ? 4 / who.length : 1)) : 100
  const s = { real, foeTeam: opt.foes || null, goal: real ? 2 : opt.floors || 0, land: opt.land || null, ward: 0, rs: seedOf(seed), t: 0, ev: [], floor: 0, hp: sum, maxHp: sum, turn: 0, phase: 'drop', pt: 0, foes: [], bumps: [], items: [], run: [], bul: [], q: [], combo: 0, best: 0, score: 0, kills: 0, shots: 0, fury: 0, rage: false, boons: {}, offer: null, over: false, id: 1,
    team: who.slice(0, 4).map((f, i) => member(f, i, real)), up: opt.hard || 0, pads: [], bossAt: opt.boss || 0 }
  outfit(s, opt, BOONS, gain); if (s.kit.life) { s.maxHp = Math.round(s.maxHp * (1 + 0.12 * s.kit.life)); s.hp = s.maxHp } if (real && who.some((f) => f.start)) s.fury = Math.round(FURY / 3)
  nextFloor(s); return s
}
const clear = (s, x, y, r, gap = 3) => [...s.foes, ...s.bumps, ...s.items, ...s.team].every((o) => Math.hypot(o.x - x, o.y - y) > o.r + r + gap)
function place(s, r, y0, y1, gap) { for (let i = 0; i < 160; i++) { const x = between(s, r + 3, W - r - 3), y = between(s, y0, y1); if (clear(s, x, y, r, i > 90 ? 1 : gap)) return { x, y } } return null }
export function nextFloor(s) {
  s.floor++; const f = s.floor, boss = s.bossAt ? f === s.bossAt : f % 5 === 0, g = f + s.up, k = 1.14 ** (g - 1) * 1.011 ** ((g - 1) ** 2) * (1 + g * 0.05) * (s.bossAt && boss ? 0.8 : 1); s.pads = []; s.foes = []; s.bumps = []; s.items = []; s.combo = 0
  const add = (t, o, at) => { const p = at || place(s, o.r, 20, 104, 4); if (p) s.foes.push({ id: s.id++, t, ...p, ...o, max: o.hp, spot: between(s, 0, 6.283), n: Math.max(1, o.cd + law(s, 'cd') + (s.kit.calm ? 1 : 0)), last: -9, in: 0, flash: 0, born: s.t + s.foes.length * 0.07 }) }
  if (s.real) { ring(s, add); bits(s, f); s.phase = 'drop'; s.pt = 0; s.here = 0; emit(s, 'floor', { n: f, boss: false, land: s.land || 'meadow', ring: true, last: f >= s.goal }); return }
  if (boss) add('boss', { r: 17, hp: Math.round(420 * k), cd: 3, dmg: 13 + f * 1.6 }, { x: 50, y: 46 })
  const n = boss ? 3 + Math.min(2, Math.floor(f / 10)) : 4 + Math.min(4, Math.floor(f / 2.5))
  for (let i = 0; i < n; i++) {
    const q = rnd(s), t = f >= 3 && q < 0.16 ? 'bomb' : f >= 4 && q < 0.34 ? 'guard' : f >= 2 && q < 0.5 ? 'tank' : 'small'
    if (t === 'bomb') add(t, { r: 6.5, hp: Math.round(30 * k), cd: 4, dmg: 18 + f * 1.6 }); else if (t === 'guard') add(t, { r: 8.5, hp: Math.round(52 * k), cd: 3, dmg: 8 + f * 0.7, face: between(s, 0, 6.283) })
    else if (t === 'tank') add(t, { r: 11, hp: Math.round(98 * k), cd: 3 + int(s, 2), dmg: 11 + f * 1.5 }); else add(t, { r: 7.5, hp: Math.round(44 * k), cd: 2 + int(s, 3), dmg: 6 + f * 1.2 })
  }
  bits(s, f); s.phase = 'drop'; s.pt = 0; s.here = 0; emit(s, 'floor', { n: f, boss, land: landOf(f, s) })
}
/** a stage of the ring: first their kin (weaker, no plan), then the team itself */
function ring(s, add) {
  const L = s.foeTeam, last = s.floor >= s.goal; L.forEach((q, i) => { const big = last && i === 1 && L.length > 3 && q.max > L[0].max * 1.05, base = { mon: q.glow ? `${q.id}_glow` : q.id, el: q.el, lv: q.lv }; if (last) add(big ? 'boss' : ['T', 'G'].includes(q.ar) ? 'guard' : q.max > 520 ? 'tank' : 'small', { r: big ? 15 : 9.5, hp: Math.round(q.max * (big ? 5.4 : 3.3)), cd: big ? 3 : 2 + (i % 3), dmg: q.atk * (big ? 15 : 10.5), face: between(s, 0, 6.283), ...base }); else add('small', { r: 7.5, hp: Math.round(q.max * 1.5), cd: 2 + (i % 3), dmg: q.atk * 7, ...base }) })
}
function bits(s, f) {
  for (let i = 0; i < (f < 2 ? 0 : 1 + int(s, 3)) + law(s, 'bump'); i++) { const p = place(s, 5, 30, 112, 4); if (p) s.bumps.push({ ...p, r: 5, hit: 0 }) }
  for (let i = 0; i < 1 + (rnd(s) < 0.4 ? 1 : 0); i++) { const p = place(s, 4.5, 24, 112, 3); if (p) s.items.push({ ...p, r: 4.5, k: rnd(s) < (s.hp < s.maxHp / 2 ? 0.55 : 0.25) ? 'heart' : 'sword' }) }
  for (let i = 0; i < law(s, 'mud'); i++) s.pads.push({ x: between(s, 18, 82), y: between(s, 34, 104), r: 13 }) // slow ground
}
/** let the monster of this turn fly; ang in radians, pow 0.35..1 */
export function launch(s, ang, pow = 1) {
  if (s.phase !== 'aim') return false
  const m = s.team[s.turn], rage = s.rage && s.fury >= FURY, v = V0 * m.spd * clamp(pow, 0.35, 1) * (1 + 0.1 * has(s, 'fast')) * (rage ? 1.2 : 1), one = (a, ghost) => ({ i: s.turn, x: m.x, y: m.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: m.r * (1 + 0.22 * has(s, 'big')), ghost, sq: 0 })
  s.run = [one(ang, false)]; for (let i = 0; i < has(s, 'twin'); i++) s.run.push(one(i ? ang + Math.PI * 0.5 : Math.PI - ang, true))
  s.team.forEach((q) => { q.used = false; q.uses = 0; q.wait = 0 }); s.foes.forEach((f) => { f.in = 0; f.cold = false }); s.combo = 0; s.mul = 1; s.sword = 1; s.steady = rage ? 1.7 : 0; if (rage) { s.fury = 0; s.rage = false } s.raging = rage; s.shots++; if (++s.here === ANGRY + 1 && !s.real) emit(s, 'angry'); s.phase = 'fly'; s.pt = 0; emit(s, 'launch', { x: m.x, y: m.y, a: ang, rage, id: m.id }); return true
}
const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
function hurt(s, f, n, d = {}) {
  if (f.hp <= 0) return; n = Math.max(1, Math.round(n)); f.hp -= n; f.flash = 0.12; emit(s, 'hurt', { x: f.x, y: f.y, r: f.r, n, id: f.id, ...d })
  if (f.hp > 0) return
  f.hp = 0; s.kills++; s.score += (f.t === 'boss' ? 400 : 40) * s.floor; emit(s, 'kill', { x: f.x, y: f.y, r: f.r, t: f.t, id: f.id })
  const b = has(s, 'boom'), pow = (f.t === 'bomb' ? f.max * 1.3 : 0) + (b ? 9 * b * (1 + s.floor * 0.16) * mult(s) : 0); if (pow) s.q.push({ at: s.t + 0.13, k: 'burst', x: f.x, y: f.y, r: f.t === 'bomb' ? 34 : 26, n: pow }); if (has(s, 'chain')) { emit(s, 'bolt'); for (const o of s.foes) if (o.hp > 0) { emit(s, 'zap', { x: o.x, y: o.y }); hurt(s, o, 6 * mult(s) * (1 + s.floor * 0.1), { soft: true }) } }
}
const mult = (s) => (1 + 0.18 * has(s, 'power')) * s.P * (has(s, 'titan') ? 1.3 : 1)
/** one touch of the flying monster */
function touch(s, m, f, nx, ny) { // nx, ny: from the foe to the monster
  s.combo++; s.best = Math.max(s.best, s.combo); s.fury = Math.min(FURY, s.fury + 1); const a = Math.atan2(ny, nx), T = s.team[m.i], crit = angleGap(a, f.spot) < SPOT * (1 + 0.22 * has(s, 'spot')), shield = f.t === 'guard' && angleGap(a, f.face) < 1.05
  let n = T.atk * (T.el && f.el ? edge(T.el, f.el) : 1) * (T.crit && rnd(s) < T.crit ? 1.6 : 1) * mult(s) * s.mul * s.sword * (1 + Math.min(1.5, s.combo * 0.025)) * (m.ghost ? 0.55 : 1) * (s.raging ? 1.6 : 1) * (T.move === 'pierce' ? 1.25 : 1); if (shield) n *= 0.15; else if (crit) n *= 2.4 + 0.4 * has(s, 'spot')
  if (has(s, 'ice') && !f.cold && rnd(s) < 0.35 * has(s, 'ice')) { f.n++; emit(s, 'cold', { x: f.x, y: f.y }) } if (has(s, 'titan') && !f.cold) { f.n++; emit(s, 'cold', { x: f.x, y: f.y }) } f.cold = true
  emit(s, 'touch', { x: f.x + nx * f.r, y: f.y + ny * f.r, crit: crit && !shield, shield, combo: s.combo, ghost: m.ghost }); hurt(s, f, n, { crit: crit && !shield, shield })
  if (has(s, 'bolt') && s.combo % 8 === 0) { emit(s, 'bolt'); for (const o of s.foes) if (o.hp > 0) { emit(s, 'zap', { x: o.x, y: o.y }); hurt(s, o, 7 * has(s, 'bolt') * mult(s) * (1 + s.floor * 0.1), { soft: true }) } }
  if (has(s, 'leech') && s.combo % 10 === 0) heal(s, part(s, 2 * has(s, 'leech')))
}
/** a share of the whole life (all numbers of the gifts were written for 100) */
const part = (s, n) => (n * s.maxHp) / 100
/** a floor that takes too long: after ANGRY shots no frost holds them and they hit harder each turn, so an endless run always has an end (not in the ring) */
const ANGRY = 10, angry = (s) => (s.real ? 1 : 1 + Math.max(0, s.here - ANGRY) * 0.2)
const heal = (s, n) => { const a = s.hp; s.hp = Math.min(s.maxHp, Math.round(s.hp + n)); if (s.hp > a) emit(s, 'heal', { n: Math.round(s.hp - a) }) }
function friend(s, m, p) {
  const k = p.friend, P = (1 + 0.6 * has(s, 'friend')) * p.pow, atk = p.atk * mult(s) * P * (1 + s.floor * 0.045); p.uses = (p.uses || 0) + 1; p.used = p.uses >= 1 + has(s, 'choir'); p.wait = s.t + 0.25; emit(s, 'friend', { x: p.x, y: p.y, f: k, id: p.id }); const live = s.foes.filter((f) => f.hp > 0)
  if (k === 'push') { const v = Math.hypot(m.vx, m.vy) || 1, to = Math.max(v, V0 * 1.02); m.vx *= to / v; m.vy *= to / v; s.mul = Math.min(MUL, s.mul * (1 + 0.25 * P)) }
  if (k === 'shots' && live.length) for (let i = 0; i < 6; i++) s.bul.push({ x: p.x, y: p.y, f: pick(s, live).id, t: -i * 0.05, d: 0.34, n: atk * 0.62, c: p.c, a: between(s, -1.2, 1.2) })
  if (k === 'heal') heal(s, part(s, 5 * P)); if (k === 'guard') s.ward = Math.max(s.ward, Math.min(0.75, 0.45 * P)); if (k === 'roar') { s.sword = Math.min(4, s.sword * (1 + 0.3 * P)) }
  if (k === 'quake') { emit(s, 'quake', { x: p.x, y: p.y }); for (const f of live) hurt(s, f, atk * 1.05, { soft: true }) }
  if (k === 'mist') { emit(s, 'mist', { x: p.x, y: p.y }); for (const f of live) if (Math.hypot(f.x - p.x, f.y - p.y) < 40 + f.r) { hurt(s, f, atk * 0.9, { soft: true }); f.n++; emit(s, 'cold', { x: f.x, y: f.y }) } }
  if (k === 'spore') s.q.push({ at: s.t + 0.05, k: 'burst', x: p.x, y: p.y, r: 44, n: atk * 1.5, spore: true })
  if (k === 'beam') { emit(s, 'beam', { x: p.x, y: p.y }); for (const f of live) if (Math.abs(f.x - p.x) < f.r + 5 || Math.abs(f.y - p.y) < f.r + 5) hurt(s, f, atk * 1.9, { soft: true }) }
}
/** moves one body for h seconds and answers what it hit; shared by the real flight and the aiming line */
function move(s, m, h, pierce, on) {
  m.x += m.vx * h; m.y += m.vy * h
  if (m.x < m.r) { m.x = m.r; m.vx = Math.abs(m.vx); on?.('wall', m.x - m.r, m.y) } else if (m.x > W - m.r) { m.x = W - m.r; m.vx = -Math.abs(m.vx); on?.('wall', W, m.y) }
  if (m.y < m.r) { m.y = m.r; m.vy = Math.abs(m.vy); on?.('wall', m.x, 0) } else if (m.y > H - m.r) { m.y = H - m.r; m.vy = -Math.abs(m.vy); on?.('wall', m.x, H) }
  const back = (o, push = 1) => { const dx = m.x - o.x, dy = m.y - o.y, d = Math.hypot(dx, dy) || 0.01, R = o.r + m.r; if (d >= R) return null; const nx = dx / d, ny = dy / d, vn = m.vx * nx + m.vy * ny; m.x = o.x + nx * (R + 0.01); m.y = o.y + ny * (R + 0.01); if (vn < 0) { m.vx = (m.vx - 2 * vn * nx) * push; m.vy = (m.vy - 2 * vn * ny) * push } return [nx, ny] }
  for (const b of s.bumps) { const n = back(b, 1.06); if (n) on?.('bump', b, n) }
  for (const f of s.foes) { if (f.hp <= 0) continue; if (pierce) { const dx = m.x - f.x, dy = m.y - f.y, d = Math.hypot(dx, dy) || 0.01; if (d < f.r + m.r) on?.('through', f, [dx / d, dy / d]); else on?.('out', f) } else { const n = back(f, 0.985); if (n) on?.('foe', f, n) } }
}
/** the dotted line while aiming: honest for the first stretch, then he has to guess */
export function path(s, ang, len0 = 150) {
  const len = Math.round(len0 * law(s, 'aim', 1))
  const m0 = s.team[s.turn], m = { x: m0.x, y: m0.y, vx: Math.cos(ang), vy: Math.sin(ang), r: m0.r * (1 + 0.22 * has(s, 'big')) }, o = [[m.x, m.y]], pierce = m0.move === 'pierce'; let hit = false, crit = null; const seen = (n, f) => { if (crit == null) crit = angleGap(Math.atan2(n[1], n[0]), f.spot) < SPOT * (1 + 0.22 * has(s, 'spot')) && !(f.t === 'guard' && angleGap(Math.atan2(n[1], n[0]), f.face) < 1.05) }
  for (let i = 0; i < len; i++) { move(s, m, 1, pierce, (k, a, n) => { if (k === 'foe' || k === 'through') seen(n, a); if (k !== 'out' && k !== 'through') hit = true }); const v = Math.hypot(m.vx, m.vy) || 1; m.vx /= v; m.vy /= v; if (i % 5 === 4) o.push([m.x, m.y]) } return { pts: o, hit, crit }
}
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); emit(s, 'boon', { b: k }); s.offer = null; nextFloor(s) }
function gain(s, k) { s.boons[k] = has(s, k) + 1; if (k === 'heart') { const n = part(s, 10); s.maxHp = Math.round(s.maxHp + n); heal(s, n * 4) } }
export const fits = (s) => (k) => k !== 'heart' || s.hp < s.maxHp * 0.9
export function step(s, dt = DT) {
  if (s.over) return
  s.t += dt; s.pt += dt; for (const f of s.foes) f.flash = Math.max(0, f.flash - dt); for (const b of s.bumps) b.hit = Math.max(0, b.hit - dt)
  for (const b of s.bul) { b.t += dt; if (b.t >= b.d) { b.dead = true; const f = s.foes.find((q) => q.id === b.f && q.hp > 0) || s.foes.find((q) => q.hp > 0); if (f) { emit(s, 'pop', { x: f.x, y: f.y, c: b.c }); hurt(s, f, b.n, { soft: true }) } } } if (s.bul.some((b) => b.dead)) s.bul = s.bul.filter((b) => !b.dead)
  for (const q of s.q) if (!q.done && s.t >= q.at) { q.done = true; emit(s, 'burst', q); for (const f of s.foes) if (f.hp > 0 && Math.hypot(f.x - q.x, f.y - q.y) < q.r + f.r) hurt(s, f, q.n, { soft: true }) } if (s.q.some((q) => q.done)) s.q = s.q.filter((q) => !q.done)
  if (s.phase === 'drop' && s.pt > 0.75) { s.phase = 'aim'; s.pt = 0; emit(s, 'turn', { i: s.turn }) }
  if (s.phase === 'fly') {
    const N = 5, h = dt / N
    for (const m of s.run) {
      if (m.stop) continue; const pierce = s.team[m.i].move === 'pierce'; m.sq = Math.max(0, m.sq - dt)
      for (let i = 0; i < N; i++) {
        move(s, m, h, pierce, (k, a, b) => {
          if (k === 'wall') { m.sq = 0.12; if (!m.ghost) s.mul = Math.min(MUL, s.mul * (1 + 0.1 * has(s, 'wall'))); const v = Math.hypot(m.vx, m.vy) || 1, to = has(s, 'pinball') && !m.ghost && (m.kick = (m.kick || 0) + 1) < 9 ? Math.max(v, V0 * 0.86) : v * law(s, 'wall', 1); m.vx *= to / v; m.vy *= to / v; emit(s, 'wall', { x: a, y: b, v: Math.hypot(m.vx, m.vy) }) }
          else if (k === 'bump') { m.sq = 0.12; a.hit = 0.2; if (!m.ghost) { s.combo++; s.fury = Math.min(FURY, s.fury + 1) } emit(s, 'bump', { x: a.x, y: a.y, combo: s.combo }) }
          else if (k === 'foe') { if (s.t - a.last > 0.03) { a.last = s.t; m.sq = 0.12; touch(s, m, a, b[0], b[1]) } }
          else if (k === 'through') { if (!(a.in & (m.ghost ? 2 : 1))) { a.in |= m.ghost ? 2 : 1; touch(s, m, a, b[0], b[1]); m.vx *= 0.985; m.vy *= 0.985 } } else if (k === 'out') a.in &= ~(m.ghost ? 2 : 1)
        })
        if (!m.ghost) { for (const [j, p] of s.team.entries()) if (j !== m.i && !p.used && !(p.wait > s.t) && Math.hypot(p.x - m.x, p.y - m.y) < p.r + m.r) friend(s, m, p); for (const it of s.items) if (!it.got && Math.hypot(it.x - m.x, it.y - m.y) < it.r + m.r) { it.got = true; if (it.k === 'heart') heal(s, part(s, 18)); else s.sword *= 1.6; emit(s, 'item', { x: it.x, y: it.y, i: it.k }) } }
      }
      const v = Math.hypot(m.vx, m.vy), F = 1 - 0.13 * has(s, 'fast'), nv = s.steady > 0 ? v : Math.min(v - (20 + v * 0.21) * F * law(s, 'grip', 1) * (s.pads.some((p) => Math.hypot(p.x - m.x, p.y - m.y) < p.r) ? 3.4 : 1) * dt, V0 * 1.6); if (nv < 9) m.stop = true; else { m.vx *= nv / v; m.vy *= nv / v }
      if (!m.ghost) { const p = s.team[m.i]; p.x = m.x; p.y = m.y }
    }
    s.steady = Math.max(0, s.steady - dt); s.items = s.items.filter((i) => !i.got)
    const left = s.foes.some((f) => f.hp > 0); if (!left && !s.done) { s.done = true; emit(s, 'last') }
    if (!left && s.run.some((m) => !m.stop)) for (const m of s.run) { m.vx *= 1 - 1.8 * dt; m.vy *= 1 - 1.8 * dt }
    if (s.run.every((m) => m.stop) && !s.bul.length && !s.q.length) { apart(s); s.run = []; s.done = false; s.pt = 0; s.foes = s.foes.filter((f) => f.hp > 0); if (s.combo >= 10) s.score += s.combo * 5; s.phase = left ? 'foe' : 'clear'; if (left) for (const f of s.foes) { if (!s.real && s.here > ANGRY) f.n = Math.min(f.n, 1); f.n--; f.spot += 1.1 + rnd(s) * 1.2 } else { s.score += 100 * s.floor; heal(s, part(s, 5)); emit(s, 'clear', { n: s.floor }) } }
  } else if (s.phase === 'foe') {
    const f = s.pt > 0.42 && s.foes.find((q) => q.n <= 0)
    if (f) { s.pt = 0; f.n = f.cd; f.lunge = s.t; const hit = Math.round(f.dmg * angry(s) * (1 - s.ward) * (f.el ? (s.team.reduce((a, m) => a + (m.el ? edge(f.el, m.el) : 1), 0) / s.team.length) : 1)); s.hp = Math.max(0, s.hp - hit); emit(s, 'strike', { x: f.x, y: f.y, n: hit, t: f.t, ward: s.ward > 0 }); if (f.t === 'bomb') { f.hp = 0; s.foes = s.foes.filter((q) => q !== f); emit(s, 'burst', { x: f.x, y: f.y, r: 34 }) } if (s.hp <= 0) { s.over = true; emit(s, 'over') } }
    else if (s.pt > 0.42) { if (!s.foes.length) { s.phase = 'clear'; s.pt = 0; emit(s, 'clear', { n: s.floor }) } else { s.ward = 0; s.phase = 'aim'; s.pt = 0; s.turn = (s.turn + 1) % s.team.length; emit(s, 'turn', { i: s.turn }) } }
  } else if (s.phase === 'clear' && s.pt > 0.9) { s.ward = 0; if (s.goal && s.floor >= s.goal) { s.won = true; s.over = true; emit(s, 'won'); return } s.turn = (s.turn + 1) % s.team.length; offerNow(s, BOONS, fits(s)) }
}
/** whoever stopped on top of a friend rolls a little aside */
function apart(s) { for (let k = 0; k < 12; k++) for (const a of s.team) { for (const b of s.team) { if (a === b) continue; const d = Math.hypot(a.x - b.x, a.y - b.y) || 0.1, R = a.r + b.r + 1; if (d < R) { const u = (R - d) / 2, nx = (a.x - b.x) / d || 1, ny = (a.y - b.y) / d; a.x += nx * u; a.y += ny * u; b.x -= nx * u; b.y -= ny * u } } for (const f of s.foes) if (f.hp > 0) { const d = Math.hypot(a.x - f.x, a.y - f.y) || 0.1, R = a.r + f.r + 0.5; if (d < R) { a.x = f.x + ((a.x - f.x) / d || 1) * R; a.y = f.y + ((a.y - f.y) / d) * R } } a.x = clamp(a.x, a.r, W - a.r); a.y = clamp(a.y, a.r, H - a.r) } }
