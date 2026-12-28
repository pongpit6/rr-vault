/**
 * ดีดมอน — pull back, let go: a monster flies, bounces off walls and foes, and wakes every friend it touches.
 * Four monsters take turns. A foe's number counts down after each shot; at zero it strikes. The bright spot on a foe takes
 * far more. Every monster fills its own great move and lets it off when he says so. Boards of the lands hold warps, bars of light and
 * foes tied by a chain; the boss of a stage carries two cores and changes when he is half down. After every floor one gift out of three; every fifth floor a boss. The run ends when the hearts are gone.
 * Big round (28 Dec 2026): once a shot he calls a friend in mid flight. The monster turns towards it, and the friend it reaches joins the flight.
 * Round four (27 Dec 2026): two touches of the bright spot in one flight and the foe is confused: at its next blow it strikes its nearest friend.
 */
import { DT, clamp, seedOf, rnd, between, int, pick, emit } from './kit.js'
import { edge } from './elem.js'
import { outfit, offerNow } from './outfit.js'

export const W = 100, H = 150, V0 = 235, SPOT = 0.62, MUL = 4
/** move: 'bounce' springs off foes, 'pierce' goes through them · friend: what happens when another one touches it */
export const TEAM = {
  slime_g: { th: 'สไลม์', move: 'bounce', friend: 'shots', c: '#4ade80', atk: 10 }, rabbit: { th: 'กระต่าย', move: 'pierce', friend: 'push', c: '#f9a8d4', atk: 11 },
  mushroom: { th: 'เห็ด', move: 'bounce', friend: 'spore', c: '#fb923c', atk: 12 }, bee: { th: 'ผึ้ง', move: 'pierce', friend: 'beam', c: '#fde047', atk: 10 },
}
/** the great move of every kind of monster: ready after its own number of shots */
export const ULT = {
  shots: { th: 'Meteor Shower', d: 'หยุดเมื่อไร ดาวตกใส่ทุกตัว', n: 7 }, push: { th: 'Sonic Speed', d: 'พุ่งเร็วไม่ช้าลง 2.5 วินาที', n: 6 }, spore: { th: 'Bomb Steps', d: 'ชนอะไรก็ระเบิดรอบตัว', n: 7 },
  beam: { th: 'Light Cross', d: 'ยิงลำแสงทุกครั้งที่ชนกำแพง', n: 7 }, heal: { th: 'Forest Blessing', d: 'ฟื้นหัวใจ 30% แล้วพุ่ง', n: 8 }, guard: { th: 'Fortress', d: 'ตานี้กันได้ 90% เลขทุกตัว +1', n: 7 },
  quake: { th: 'Earth Split', d: 'ชนกำแพงทีไร แผ่นดินไหวทีนั้น', n: 7 }, roar: { th: 'Royal Roar', d: 'นัดนี้แรง 2 เท่า', n: 7 }, mist: { th: 'Death Mist', d: 'ทุกตัวโดนพิษ เลข +2', n: 8 },
}
/** what waits on the board of a land; an endless run brings them one after another */
export const TRAPS = { meadow: [], forest: ['bar'], mine: ['warp', 'brick'], swamp: ['tie', 'brick'], desert: ['warp', 'bar'], snow: ['tie', 'brick'], volcano: ['bar', 'warp'], shadow: ['warp', 'tie', 'brick'] }
/** a crystal: half its width and height. One touch breaks it; whoever pierces flies on, the rest bounce. One of the row hides something */
export const BRICK = [4.6, 3.2]
export const FRIEND = { shots: 'กระสุนไล่เป้า', push: 'ส่งแรงต่อ', spore: 'ระเบิดสปอร์', beam: 'ฟันกากบาท', heal: 'แสงเยียวยา', guard: 'โล่หมู่', quake: 'แผ่นดินไหว', roar: 'คำรามศึก', mist: 'หมอกพิษ' }
/** how a raised monster flies and what it does when a friend touches it, by its fighting type (combatStats) */
export const STYLE = { B: ['bounce', 'beam', '#93c5fd'], S: ['pierce', 'shots', '#fde047'], R: ['bounce', 'push', '#fb923c'], T: ['bounce', 'guard', '#cbd5e1'], C: ['pierce', 'spore', '#c084fc'], P: ['pierce', 'heal', '#86efac'], X: ['bounce', 'mist', '#a3e635'], E: ['pierce', 'push', '#818cf8'], G: ['bounce', 'quake', '#d6a26a'], H: ['bounce', 'roar', '#f9a8d4'] }
/** one of the four: a default one, or a raised one { id, glow, ar, el } with its numbers when they count { atk, max, sk, gap, charge, crit } */
const member = (f, i, real) => { const b = { x: 20 + i * 20, y: 132, r: 6.4, used: false }; if (typeof f === 'string') return { id: f, spr: f, ...TEAM[f], pow: 1, spd: 1, crit: 0, ...b }; const [move, friend, c] = STYLE[f.ar] || STYLE.B; return { id: f.id, spr: f.glow ? `${f.id}_glow` : f.id, move, friend, c, el: f.el, atk: real ? f.atk * 2.2 : 11, pow: real ? (f.sk || 1) * clamp((f.charge || 8) / 8, 0.85, 1.35) : 1, spd: real ? clamp(1 + (1.7 - (f.gap || 1.7)) * 0.12, 0.92, 1.12) : 1, crit: real ? f.crit || 0 : 0, ...b } }
export const BOONS = {
  wall: { th: 'Power Bounce', d: 'ชนกำแพงทุกครั้ง ดาเมจนัดนั้น +10%', e: '🧱' }, friend: { th: 'Hyped Friends', d: 'ท่าของเพื่อนแรงขึ้น 60%', e: '🤝' },
  boom: { th: 'Last Burst', d: 'ศัตรูที่ล้มจะระเบิดใส่ตัวรอบ ๆ', e: '💥' }, twin: { th: 'Twin Shadow', d: 'มีเงาพุ่งไปอีกฝั่งพร้อมกัน', e: '👥', max: 2 },
  spot: { th: 'Sharp Eye', d: 'จุดอ่อนกว้างขึ้นและเจ็บขึ้น', e: '🎯', max: 4 }, heart: { th: 'Warm Heart', d: 'ฟื้น 40 และหัวใจสูงสุด +10', e: '❤' },
  bolt: { th: 'Combo Bolt', d: 'ทุก 8 ฮิต ฟ้าผ่าศัตรูทุกตัว', e: '⚡' }, fast: { th: 'Tailwind', d: 'พุ่งเร็วขึ้นและไปได้นานขึ้น', e: '💨', max: 4 },
  big: { th: 'Giant Size', d: 'ตัวที่พุ่งใหญ่ขึ้น ชนง่ายขึ้น', e: '🍄', max: 3 }, ice: { th: 'Cold Touch', d: 'โดนครั้งแรกในนัด เลขศัตรู +1 (โอกาส 35%)', e: '🧊', max: 2 },
  daze: { th: 'Dizzy Star', d: 'โดนจุดอ่อนครั้งเดียวก็มีโอกาส 40% ที่จะสับสน', e: '💫', max: 2 }, leech: { th: 'Drain', d: 'ทุก 10 ฮิต ฟื้นหัวใจ 2', e: '💧', max: 4 }, power: { th: 'Power Surge', d: 'ดาเมจทุกตัว +18%', e: '💪' },
  chain: { th: 'Thunder Burst', d: 'ศัตรูที่ล้มปล่อยสายฟ้าใส่ตัวที่เหลือทุกตัว', e: 'sk_storm', max: 1, mix: ['boom', 'bolt'] }, pinball: { th: 'Mad Ball', d: 'ชนกำแพงแล้วได้ความเร็วคืนเกือบเต็ม', e: 'it_ball', max: 1, mix: ['wall', 'fast'] }, choir: { th: 'Choir', d: 'เพื่อนแต่ละตัวช่วยได้ 2 ครั้งต่อนัด', e: 'el_wood', max: 1, mix: ['friend', 'twin'] }, titan: { th: 'Titan', d: 'แรงขึ้น 30% และเลขศัตรูที่โดน +1 ทุกนัดแรก', e: 'ev_guide', max: 1, mix: ['big', 'power'] },
}
const LANDS = ['meadow', 'forest', 'mine', 'desert', 'snow', 'volcano', 'shadow']
const law = (s, k, d = 0) => s.law?.[k] ?? d
export const landOf = (floor, s) => s?.map || LANDS[Math.floor((floor - 1) / 5) % LANDS.length]
const has = (s, k) => s.boons[k] || 0

/** opt.team: his own monsters · opt.foes: fighters to beat (a stage of the ring: a first wave of their kin, then themselves) */
export function init(seed, opt = {}) {
  const real = !!opt.foes, who = opt.team?.length ? opt.team : Object.keys(TEAM), sum = real ? Math.round(who.reduce((a, f) => a + f.max, 0) * (who.length < 4 ? 4 / who.length : 1)) : 100
  const s = { real, foeTeam: opt.foes || null, goal: real ? 2 : opt.floors || 0, land: opt.land || null, ward: 0, rs: seedOf(seed), t: 0, ev: [], floor: 0, hp: sum, maxHp: sum, turn: 0, phase: 'drop', pt: 0, foes: [], bumps: [], items: [], run: [], bul: [], q: [], combo: 0, best: 0, score: 0, kills: 0, shots: 0, rage: false, uk: null, un: 0, boons: {}, offer: null, over: false, id: 1,
    team: who.slice(0, 4).map((f, i) => member(f, i, real)), up: opt.hard || 0, pads: [], bars: [], warps: [], bricks: [], broke: 0, ults: 0, ties: 0, bossAt: opt.boss || 0 }
  outfit(s, opt, BOONS, gain); if (s.kit.life) { s.maxHp = Math.round(s.maxHp * (1 + 0.12 * s.kit.life)); s.hp = s.maxHp } for (const m of s.team) { m.need = ULT[m.friend].n; m.ch = real && who.some((f) => f.start) ? 3 : s.kit.first ? 2 : 0 }
  nextFloor(s); return s
}
const clear = (s, x, y, r, gap = 3) => [...s.foes, ...s.bumps, ...s.items, ...s.warps, ...s.bars, ...s.bricks, ...s.team].every((o) => Math.hypot(o.x - x, o.y - y) > o.r + r + gap)
function place(s, r, y0, y1, gap) { for (let i = 0; i < 160; i++) { const x = between(s, r + 3, W - r - 3), y = between(s, y0, y1); if (clear(s, x, y, r, i > 90 ? 1 : gap)) return { x, y } } return null }
export function nextFloor(s) {
  s.floor++; const f = s.floor, boss = s.bossAt ? f === s.bossAt : f % 5 === 0, g = f + s.up, k = (s.map ? 1.12 : 1.17) ** (g - 1) * (s.map ? 1.12 : 1) * 1.011 ** ((g - 1) ** 2) * (1 + g * 0.05) * (s.bossAt && boss ? 0.8 : 1); s.pads = []; s.bars = []; s.warps = []; s.bricks = []; s.foes = []; s.bumps = []; s.items = []; s.combo = 0
  const add = (t, o, at) => { o.hp = Math.round(o.hp * TOUGH); const p = at || place(s, o.r, 20, 104, 4); if (p) s.foes.push({ id: s.id++, t, ...p, ...o, dmg: o.dmg * (s.real ? 1.1 : 1 + g * 0.055), max: o.hp, spot: between(s, 0, 6.283), n: Math.max(1, o.cd + law(s, 'cd') + (s.kit.calm ? 1 : 0)), last: -9, in: 0, flash: 0, born: s.t + s.foes.length * 0.07 }) }
  if (s.real) { ring(s, add); bits(s, f); s.phase = 'drop'; s.pt = 0; s.here = 0; emit(s, 'floor', { n: f, boss: false, land: s.land || 'meadow', ring: true, last: f >= s.goal }); return }
  if (boss) add('boss', { r: 17, hp: Math.round(420 * k), cd: 3, dmg: 13 + f * 1.6 }, { x: 50, y: 46 }); if (boss && s.map) { const B = s.foes[0]; for (const x of [20, 80]) add('core', { r: 8, hp: Math.round(120 * k), cd: 99, dmg: 0, of: B.id }, { x, y: 38 + int(s, 14) }) }
  const n = boss ? (s.map ? 1 : 3) + Math.min(2, Math.floor(f / 10)) : 4 + Math.min(4, Math.floor(f / 2.5))
  for (let i = 0; i < n; i++) {
    const q = rnd(s), t = f >= 3 && q < 0.16 ? 'bomb' : f >= 4 && q < 0.34 ? 'guard' : f >= 2 && q < 0.5 ? 'tank' : 'small'
    if (t === 'bomb') add(t, { r: 6.5, hp: Math.round(30 * k), cd: 4, dmg: 18 + f * 1.6 }); else if (t === 'guard') add(t, { r: 8.5, hp: Math.round(52 * k), cd: 3, dmg: 8 + f * 0.7, face: between(s, 0, 6.283) })
    else if (t === 'tank') add(t, { r: 11, hp: Math.round(98 * k), cd: 3 + int(s, 2), dmg: 11 + f * 1.5 }); else add(t, { r: 7.5, hp: Math.round(44 * k), cd: 2 + int(s, 3), dmg: 6 + f * 1.2 })
  }
  traps(s, f, boss); bits(s, f); s.phase = 'drop'; s.pt = 0; s.here = 0; emit(s, 'floor', { n: f, boss, land: landOf(f, s) })
}
/** a stage of the ring: first their kin (weaker, no plan), then the team itself */
function ring(s, add) {
  const L = s.foeTeam, last = s.floor >= s.goal; L.forEach((q, i) => { const big = last && i === 1 && L.length > 3 && q.max > L[0].max * 1.05, base = { mon: q.glow ? `${q.id}_glow` : q.id, el: q.el, lv: q.lv }; if (last) add(big ? 'boss' : ['T', 'G'].includes(q.ar) ? 'guard' : q.max > 520 ? 'tank' : 'small', { r: big ? 15 : 9.5, hp: Math.round(q.max * (big ? 6.6 : 4.3)), cd: big ? 3 : 2 + (i % 3), dmg: q.atk * (big ? 16.5 : 12), face: between(s, 0, 6.283), ...base }); else add('small', { r: 7.5, hp: Math.round(q.max * 2), cd: 2 + (i % 3), dmg: q.atk * 7, ...base }) })
}
/** warps, bars of light and chains; nothing on the first floor of a stage */
function traps(s, f, boss) {
  const all = s.map ? (f < 2 ? [] : TRAPS[s.map] || []) : f < 4 ? [] : [['bar', 'warp', 'tie', 'brick'][f % 4]]
  for (const k of all) {
    if (k === 'warp') { const a = place(s, 6, 24, 60, 3), b = a && place(s, 6, 74, 112, 3); if (b) s.warps.push({ ...a, r: 6, to: 1 }, { ...b, r: 6, to: 0 }) }
    else if (k === 'bar') for (let i = 0; i < 2; i++) { const p = place(s, 9, 64, 110, 1); if (p) { const a = pick(s, [0, 0.5, -0.5, 1.57]); s.bars.push({ x: p.x, y: p.y, r: 9, a, hp: 4, hit: 0, x0: p.x - Math.cos(a) * 9, y0: p.y - Math.sin(a) * 9, x1: p.x + Math.cos(a) * 9, y1: p.y + Math.sin(a) * 9 }) } }
    else if (k === 'brick') { const n = 4 + int(s, 2), row = boss ? 1 : 2; for (let r = 0; r < row; r++) for (let i = 0; i < 40; i++) { const x0 = between(s, 8, 92 - n * 9.6), y = between(s, 62, 112), l = Array.from({ length: n }, (_, j) => ({ x: x0 + j * 9.6 + 4.8, y, r: 5 })); if (!l.every((q) => clear(s, q.x, q.y, 4.4, 1))) continue; l[int(s, n)].in = rnd(s) < 0.5 ? 'heart' : 'sword'; s.bricks.push(...l); break } }
    else if (k === 'tie' && !boss) { const l = s.foes.filter((q) => q.t !== 'bomb'); if (l.length > 1) { l[0].tie = l[1].id; l[1].tie = l[0].id } }
  }
}
function bits(s, f) {
  for (let i = 0; i < (f < 2 ? 0 : 1 + int(s, 3)) + law(s, 'bump'); i++) { const p = place(s, 5, 30, 112, 4); if (p) s.bumps.push({ ...p, r: 5, hit: 0 }) }
  for (let i = 0; i < 1 + (rnd(s) < 0.4 ? 1 : 0); i++) { const p = place(s, 4.5, 24, 112, 3); if (p) s.items.push({ ...p, r: 4.5, k: rnd(s) < (s.hp < s.maxHp / 2 ? 0.55 : 0.25) ? 'heart' : 'sword' }) }
  for (let i = 0; i < law(s, 'mud'); i++) s.pads.push({ x: between(s, 18, 82), y: between(s, 34, 104), r: 13 }) // slow ground
}
/** let the monster of this turn fly; ang in radians, pow 0.35..1 */
export function launch(s, ang, pow = 1) {
  if (s.phase !== 'aim') return false
  const m = s.team[s.turn], rage = s.rage && m.ch >= m.need, uk = rage ? m.friend : null, v = V0 * m.spd * clamp(pow, 0.35, 1) * (1 + 0.1 * has(s, 'fast')) * (rage ? 1.18 : 1), one = (a, ghost) => ({ i: s.turn, x: m.x, y: m.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: m.r * (1 + 0.22 * has(s, 'big')), ghost, sq: 0 })
  s.run = [one(ang, false)]; for (let i = 0; i < has(s, 'twin'); i++) s.run.push(one(i ? ang + Math.PI * 0.5 : Math.PI - ang, true))
  s.team.forEach((q) => { q.used = false; q.uses = 0; q.wait = 0 }); s.foes.forEach((f) => { f.in = 0; f.cold = false; f.gold = 0 }); s.combo = 0; s.mul = 1; s.sword = 1; s.tag = 1; s.team.forEach((q) => { q.call = false }); s.steady = rage ? (uk === 'push' ? 2.5 : 1.3) : 0; s.team.forEach((q) => { q.ch = Math.min(q.need, q.ch + 1) }); if (rage) { m.ch = 0; s.ults++; great(s, m, uk) } s.rage = false; s.raging = rage; s.uk = uk; s.un = 0; s.shots++; if (++s.here === ANGRY + 1 && !s.real) emit(s, 'angry'); s.phase = 'fly'; s.pt = 0; emit(s, 'launch', { x: m.x, y: m.y, a: ang, rage, id: m.id }); return true
}
/** how hard the friend hits that was called and joins, against its own shot */
export const JOIN = 0.6, TOUGH = 1.4 // foes got this much more life with the call, so that a run is as hard as before (tests/play/stage-table.mjs)
/** who can be called now: standing friends, not the ones that fly */
export const callable = (s) => (s.phase === 'fly' && s.tag && !s.done && s.run.some((m) => !m.ghost && !m.stop) ? s.team.map((_, i) => i).filter((i) => !s.run.some((m) => m.i === i)) : [])
/** once a shot: the flying monster turns towards friend j, fast again */
export function tag(s, j) {
  if (!callable(s).includes(j)) return false; const m = s.run.find((q) => !q.ghost && !q.stop), p = s.team[j], a = Math.atan2(p.y - m.y, p.x - m.x), v = Math.max(Math.hypot(m.vx, m.vy), V0 * 0.92)
  m.vx = Math.cos(a) * v; m.vy = Math.sin(a) * v; m.sq = 0.12; s.tag = 0; s.tags = (s.tags || 0) + 1; p.call = true; emit(s, 'tag', { x: m.x, y: m.y, tx: p.x, ty: p.y, id: p.id, i: j }); return true
}
/** the called friend is reached: its own help comes as always, then it flies at the nearest foe */
function join(s, p, j) {
  p.call = false; const f = s.foes.filter((q) => q.hp > 0).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (!f) return
  const a = Math.atan2(f.y - p.y, f.x - p.x), v = V0 * p.spd * 0.86; s.run.push({ i: j, x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: p.r * (1 + 0.22 * has(s, 'big')), ghost: false, sq: 0, join: true }); s.joins = (s.joins || 0) + 1; emit(s, 'join', { x: p.x, y: p.y, a, id: p.id })
}
/** what a great move does the moment it starts */
function great(s, m, k) {
  emit(s, 'great', { x: m.x, y: m.y, id: m.id, u: k }); if (k === 'push') s.run[0].vx *= 1.12, s.run[0].vy *= 1.12
  if (k === 'heal') heal(s, part(s, 30)); if (k === 'roar') s.sword *= 1.9; if (k === 'guard') { s.ward = 0.9; for (const f of s.foes) if (f.t !== 'core') f.n++ } if (k === 'mist') { emit(s, 'mist', { x: 50, y: 60 }); for (const f of s.foes) { f.n += 2; hurt(s, f, m.atk * mult(s) * 1.4 * m.pow, { soft: true }) } }
}
/** and what it does again and again on the way */
function greatHit(s, m, wall) {
  const k = s.uk, T = s.team[m.i], n = T.atk * mult(s) * T.pow; if (!k || m.ghost || m.join || s.un >= 9) return
  if (k === 'spore' && !wall) { s.un++; s.q.push({ at: s.t + 0.03, k: 'burst', x: m.x, y: m.y, r: 24, n: n * 0.9, spore: true }) }
  if (k === 'beam' && wall && s.un < 6) { s.un++; emit(s, 'beam', { x: m.x, y: m.y }); for (const f of s.foes) if (f.hp > 0 && (Math.abs(f.x - m.x) < f.r + 5 || Math.abs(f.y - m.y) < f.r + 5)) hurt(s, f, n * 1.3, { soft: true }) }
  if (k === 'quake' && wall && s.un < 5) { s.un++; emit(s, 'quake', { x: m.x, y: m.y }); for (const f of s.foes) if (f.hp > 0) hurt(s, f, n * 0.7, { soft: true }) }
}
const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
function hurt(s, f, n, d = {}) {
  if (f.hp <= 0) return; if (f.t === 'boss' && s.foes.some((q) => q.of === f.id && q.hp > 0)) { n *= 0.45; d.shield = true } n = Math.max(1, Math.round(n)); f.hp -= n; f.flash = 0.12; emit(s, 'hurt', { x: f.x, y: f.y, r: f.r, n, id: f.id, ...d })
  if (f.hp > 0) { if (f.t === 'boss' && s.map && !f.form && f.hp < f.max / 2) form(s, f); return }
  f.hp = 0; if (f.t === 'boss') for (const q of s.foes) if (q.of === f.id && q.hp > 0) { q.hp = 0; emit(s, 'kill', { x: q.x, y: q.y, r: q.r, t: 'core', id: q.id }) } s.kills++; s.score += (f.t === 'boss' ? 400 : 40) * s.floor; emit(s, 'kill', { x: f.x, y: f.y, r: f.r, t: f.t, id: f.id })
  const b = has(s, 'boom'), pow = (f.t === 'bomb' ? f.max * 1.3 : 0) + (b ? 9 * b * (1 + s.floor * 0.16) * mult(s) : 0); if (pow) s.q.push({ at: s.t + 0.13, k: 'burst', x: f.x, y: f.y, r: f.t === 'bomb' ? 34 : 26, n: pow }); if (has(s, 'chain')) { emit(s, 'bolt'); for (const o of s.foes) if (o.hp > 0) { emit(s, 'zap', { x: o.x, y: o.y }); hurt(s, o, 6 * mult(s) * (1 + s.floor * 0.1), { soft: true }) } }
}
/** half down: he moves, strikes sooner and calls two of his kin */
function form(s, f) {
  f.form = 2; f.cd = Math.max(2, f.cd - 1); f.n = Math.max(1, Math.min(f.n, f.cd)); f.spot = between(s, 0, 6.283); emit(s, 'form', { x: f.x, y: f.y, id: f.id }); const k = f.max / 420
  for (let i = 0; i < 2; i++) { const p = place(s, 7.5, 20, 100, 2); if (p) s.foes.push({ id: s.id++, t: 'small', ...p, r: 7.5, hp: Math.round(40 * k), max: Math.round(40 * k), cd: 3, n: 3, dmg: 6 + s.floor * 1.2, spot: between(s, 0, 6.283), last: -9, in: 0, flash: 0, born: s.t }) }
}
const mult = (s) => (1 + 0.18 * has(s, 'power')) * s.P * (has(s, 'titan') ? 1.3 : 1)
/** touches of the bright spot in one flight that confuse; a boss needs one more */
export const DAZE = 2
/** a confused foe strikes the nearest of its own; alone it falls over its feet */
function muddle(s, f) {
  f.conf = false; const o = s.foes.filter((q) => q !== f && q.hp > 0 && q.t !== 'core').sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0], t = o || f; s.tricked = (s.tricked || 0) + 1; emit(s, 'muddle', { x: f.x, y: f.y, tx: t.x, ty: t.y, self: !o, id: f.id })
  if (f.t === 'bomb') { f.hp = 0; s.kills++; s.q.push({ at: s.t + 0.05, k: 'burst', x: f.x, y: f.y, r: 34, n: f.max * 1.3 }) } else hurt(s, t, Math.min(f.max, t.max) * (o ? 0.45 : 0.25)); untie(s); s.foes = s.foes.filter((q) => q.hp > 0)
}
/** one touch of the flying monster */
function touch(s, m, f, nx, ny) { // nx, ny: from the foe to the monster
  s.combo++; s.best = Math.max(s.best, s.combo); const a = Math.atan2(ny, nx), T = s.team[m.i], crit = angleGap(a, f.spot) < SPOT * (1 + 0.22 * has(s, 'spot')), shield = f.t === 'guard' && angleGap(a, f.face) < 1.05
  let n = T.atk * (T.el && f.el ? edge(T.el, f.el) : 1) * (T.crit && rnd(s) < T.crit ? 1.6 : 1) * mult(s) * s.mul * s.sword * (1 + Math.min(1.5, s.combo * 0.025)) * (m.ghost ? 0.55 : m.join ? JOIN : 1) * (s.raging ? 1.35 : 1) * (T.move === 'pierce' ? 1.25 : 1); if (shield) n *= 0.15; else if (crit) n *= 2.4 + 0.4 * has(s, 'spot')
  if (crit && !shield && !m.ghost && f.t !== 'core' && !f.conf) { f.gold = (f.gold || 0) + 1; if (f.gold >= (f.t === 'boss' ? DAZE + 1 : DAZE) || (has(s, 'daze') && rnd(s) < 0.4 * has(s, 'daze') * (f.t === 'boss' ? 0.4 : 1))) { f.conf = true; s.dazed = (s.dazed || 0) + 1; emit(s, 'daze', { x: f.x, y: f.y, r: f.r, id: f.id }) } }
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
  for (const b of s.bars) { if (b.hp <= 0) continue; const ex = b.x1 - b.x0, ey = b.y1 - b.y0, u = clamp(((m.x - b.x0) * ex + (m.y - b.y0) * ey) / (ex * ex + ey * ey), 0, 1), n = back({ x: b.x0 + ex * u, y: b.y0 + ey * u, r: 1.6 }, 1); if (n) on?.('bar', b, n) }
  for (const b of s.bricks) { if (b.gone) continue; const px = clamp(m.x, b.x - BRICK[0], b.x + BRICK[0]), py = clamp(m.y, b.y - BRICK[1], b.y + BRICK[1]); if (Math.hypot(m.x - px, m.y - py) >= m.r) continue; if (!pierce) back({ x: px, y: py, r: 0 }, 0.97); on?.('brick', b) }
  if (s.warps.length) { const w = s.warps.find((q) => Math.hypot(q.x - m.x, q.y - m.y) < q.r); if (!w) m.thru = null; else if (m.thru !== w) { const t = s.warps[w.to], from = [m.x, m.y]; m.x = t.x + (m.x - w.x) * 0.3; m.y = t.y + (m.y - w.y) * 0.3; m.thru = t; on?.('warp', w, t); void from } }
  for (const b of s.bumps) { const n = back(b, 1.06); if (n) on?.('bump', b, n) }
  for (const f of s.foes) { if (f.hp <= 0) continue; if (pierce) { const dx = m.x - f.x, dy = m.y - f.y, d = Math.hypot(dx, dy) || 0.01; if (d < f.r + m.r) on?.('through', f, [dx / d, dy / d]); else on?.('out', f) } else { const n = back(f, 0.985); if (n) on?.('foe', f, n) } }
}
/** the dotted line while aiming: honest for the first stretch, then he has to guess */
export function path(s, ang, len0 = 150) {
  const len = Math.round(len0 * law(s, 'aim', 1))
  const m0 = s.team[s.turn], m = { x: m0.x, y: m0.y, vx: Math.cos(ang), vy: Math.sin(ang), r: m0.r * (1 + 0.22 * has(s, 'big')) }, o = [[m.x, m.y]], pierce = m0.move === 'pierce'; let hit = false, crit = null; const seen = (n, f) => { if (crit == null) crit = angleGap(Math.atan2(n[1], n[0]), f.spot) < SPOT * (1 + 0.22 * has(s, 'spot')) && !(f.t === 'guard' && angleGap(Math.atan2(n[1], n[0]), f.face) < 1.05) }
  for (let i = 0; i < len; i++) { move(s, m, 1, pierce, (k, a, n) => { if (k === 'warp') { o.push([a.x, a.y], null, [n.x, n.y]); return } if (k === 'foe' || k === 'through') seen(n, a); if (k === 'brick') return; if (k !== 'out' && k !== 'through') hit = true }); const v = Math.hypot(m.vx, m.vy) || 1; m.vx /= v; m.vy /= v; if (i % 5 === 4) o.push([m.x, m.y]) } return { pts: o, hit, crit }
}
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); emit(s, 'boon', { b: k }); s.offer = null; nextFloor(s) }
function gain(s, k) { s.boons[k] = has(s, k) + 1; if (k === 'heart') { const n = part(s, 10); s.maxHp = Math.round(s.maxHp + n); heal(s, n * 4) } }
export const fits = (s) => (k) => k !== 'heart' || s.hp < s.maxHp * 0.9
export function step(s, dt = DT) {
  if (s.over) return
  s.t += dt; s.pt += dt; for (const f of s.foes) f.flash = Math.max(0, f.flash - dt); for (const b of s.bumps) b.hit = Math.max(0, b.hit - dt); for (const b of s.bars) b.hit = Math.max(0, b.hit - dt)
  for (const b of s.bul) { b.t += dt; if (b.t >= b.d) { b.dead = true; const f = s.foes.find((q) => q.id === b.f && q.hp > 0) || s.foes.find((q) => q.hp > 0); if (f) { emit(s, 'pop', { x: f.x, y: f.y, c: b.c }); hurt(s, f, b.n, { soft: true }) } } } if (s.bul.some((b) => b.dead)) s.bul = s.bul.filter((b) => !b.dead)
  for (const q of s.q) if (!q.done && s.t >= q.at) { q.done = true; emit(s, 'burst', q); for (const f of s.foes) if (f.hp > 0 && Math.hypot(f.x - q.x, f.y - q.y) < q.r + f.r) hurt(s, f, q.n, { soft: true }) } if (s.q.some((q) => q.done)) s.q = s.q.filter((q) => !q.done)
  if (s.phase === 'drop' && s.pt > 0.75) { s.phase = 'aim'; s.pt = 0; emit(s, 'turn', { i: s.turn }) }
  if (s.phase === 'fly') {
    const N = 5, h = dt / N
    for (const m of s.run) {
      if (m.stop) continue; const pierce = s.team[m.i].move === 'pierce'; m.sq = Math.max(0, m.sq - dt)
      for (let i = 0; i < N; i++) {
        move(s, m, h, pierce, (k, a, b) => {
          if (k === 'wall') { m.sq = 0.12; if (!m.ghost) s.mul = Math.min(MUL, s.mul * (1 + 0.1 * has(s, 'wall'))); const v = Math.hypot(m.vx, m.vy) || 1, to = has(s, 'pinball') && !m.ghost && (m.kick = (m.kick || 0) + 1) < 9 ? Math.max(v, V0 * 0.86) : v * law(s, 'wall', 1); m.vx *= to / v; m.vy *= to / v; emit(s, 'wall', { x: a, y: b, v: Math.hypot(m.vx, m.vy) }); greatHit(s, m, true) }
          else if (k === 'warp') { emit(s, 'warp', { x: a.x, y: a.y, tx: b.x, ty: b.y }); if (!m.ghost) s.warped = (s.warped || 0) + 1 }
          else if (k === 'bar') { m.sq = 0.12; a.hit = 0.2; a.hp--; if (!m.ghost) s.combo++; emit(s, a.hp > 0 ? 'bar' : 'barbreak', { x: a.x, y: a.y, combo: s.combo }) }
          else if (k === 'brick') { if (a.gone) return; a.gone = true; s.broke++; m.sq = 0.1; if (!m.ghost) s.combo++; if (a.in) s.items.push({ x: a.x, y: a.y, r: 4.5, k: a.in }); emit(s, 'brick', { x: a.x, y: a.y, combo: s.combo, i: a.in }) }
          else if (k === 'bump') { m.sq = 0.12; a.hit = 0.2; if (!m.ghost) s.combo++; emit(s, 'bump', { x: a.x, y: a.y, combo: s.combo }) }
          else if (k === 'foe') { if (s.t - a.last > 0.03) { a.last = s.t; m.sq = 0.12; touch(s, m, a, b[0], b[1]); greatHit(s, m, false) } }
          else if (k === 'through') { if (!(a.in & (m.ghost ? 2 : 1))) { a.in |= m.ghost ? 2 : 1; touch(s, m, a, b[0], b[1]); greatHit(s, m, false); m.vx *= 0.985; m.vy *= 0.985 } } else if (k === 'out') a.in &= ~(m.ghost ? 2 : 1)
        })
        if (!m.ghost) { for (const [j, p] of s.team.entries()) if (j !== m.i && (p.call || (!p.used && !(p.wait > s.t))) && !s.run.some((q) => q.i === j) && Math.hypot(p.x - m.x, p.y - m.y) < p.r + m.r) { if (!p.used && !(p.wait > s.t)) friend(s, m, p); if (p.call) join(s, p, j) } for (const it of s.items) if (!it.got && Math.hypot(it.x - m.x, it.y - m.y) < it.r + m.r) { it.got = true; if (it.k === 'heart') heal(s, part(s, 18)); else s.sword *= 1.6; emit(s, 'item', { x: it.x, y: it.y, i: it.k }) } }
      }
      const v = Math.hypot(m.vx, m.vy), F = 1 - 0.13 * has(s, 'fast'), nv = s.steady > 0 ? v : Math.min(v - (20 + v * 0.21) * F * law(s, 'grip', 1) * (1 + Math.max(0, s.pt - 8) * 0.7) * (s.pads.some((p) => Math.hypot(p.x - m.x, p.y - m.y) < p.r) ? 3.4 : 1) * dt, V0 * 1.6); if (nv < 9) m.stop = true; else { m.vx *= nv / v; m.vy *= nv / v }
      if (!m.ghost) { const p = s.team[m.i]; p.x = m.x; p.y = m.y }
    }
    s.steady = Math.max(0, s.steady - dt); s.items = s.items.filter((i) => !i.got)
    const left = s.foes.some((f) => f.hp > 0); if (!left && !s.done) { s.done = true; emit(s, 'last') }
    if (!left && s.run.some((m) => !m.stop)) for (const m of s.run) { m.vx *= 1 - 1.8 * dt; m.vy *= 1 - 1.8 * dt }
    if (s.run.every((m) => m.stop) && s.uk === 'shots' && left) { const T = s.team[s.run[0].i]; s.uk = null; emit(s, 'rain'); s.foes.filter((f) => f.hp > 0).forEach((f, i) => s.q.push({ at: s.t + 0.15 + i * 0.09, k: 'burst', x: f.x, y: f.y, r: 12, n: T.atk * mult(s) * T.pow * 2.6 })) }
    if (s.run.every((m) => m.stop) && !s.bul.length && !s.q.length) { apart(s); untie(s); s.run = []; s.done = false; s.pt = 0; s.foes = s.foes.filter((f) => f.hp > 0); if (s.combo >= 10) s.score += s.combo * 5; const more = s.foes.length > 0; s.bars = s.bars.filter((b) => b.hp > 0); s.bricks = s.bricks.filter((b) => !b.gone); s.phase = more ? 'foe' : 'clear'; if (more) for (const f of s.foes) { if (f.t === 'core') { f.spot += 1; continue } if (!s.real && s.here > ANGRY) f.n = Math.min(f.n, 1); f.n--; f.spot += 1.1 + rnd(s) * 1.2 } else { s.score += 100 * s.floor; heal(s, part(s, 5)); emit(s, 'clear', { n: s.floor }) } }
  } else if (s.phase === 'foe') {
    const f = s.pt > 0.42 && s.foes.find((q) => q.n <= 0)
    if (f?.conf) { s.pt = 0; f.n = f.cd; f.lunge = s.t; muddle(s, f) } else if (f) { s.pt = 0; f.n = f.cd; f.lunge = s.t; const hit = Math.round(f.dmg * angry(s) * (1 - s.ward) * (f.el ? (s.team.reduce((a, m) => a + (m.el ? edge(f.el, m.el) : 1), 0) / s.team.length) : 1)); s.hp = Math.max(0, s.hp - hit); emit(s, 'strike', { x: f.x, y: f.y, n: hit, t: f.t, ward: s.ward > 0 }); if (f.t === 'bomb') { f.hp = 0; s.foes = s.foes.filter((q) => q !== f); emit(s, 'burst', { x: f.x, y: f.y, r: 34 }) } if (s.hp <= 0) { s.over = true; emit(s, 'over') } }
    else if (s.pt > 0.42) { if (!s.foes.length) { s.phase = 'clear'; s.pt = 0; emit(s, 'clear', { n: s.floor }) } else { s.ward = 0; s.phase = 'aim'; s.pt = 0; s.turn = (s.turn + 1) % s.team.length; emit(s, 'turn', { i: s.turn }) } }
  } else if (s.phase === 'clear' && s.pt > 0.9) { s.ward = 0; if (s.goal && s.floor >= s.goal) { s.won = true; s.over = true; emit(s, 'won'); return } s.turn = (s.turn + 1) % s.team.length; offerNow(s, BOONS, fits(s)) }
}
/** a chain: one that fell alone gets up again, weaker, unless its partner fell in the same shot */
function untie(s) { for (const f of s.foes) if (f.tie != null && f.hp <= 0) { const o = s.foes.find((q) => q.id === f.tie); if (o && o.hp > 0) { f.hp = Math.round(f.max * 0.4); f.max = f.hp; f.last = -9; emit(s, 'again', { x: f.x, y: f.y, id: f.id }) } else if (o && !f.cut) { o.cut = f.cut = true; s.ties++ } } }
/** whoever stopped on top of a friend rolls a little aside */
function apart(s) { for (let k = 0; k < 12; k++) for (const a of s.team) { for (const b of s.team) { if (a === b) continue; const d = Math.hypot(a.x - b.x, a.y - b.y) || 0.1, R = a.r + b.r + 1; if (d < R) { const u = (R - d) / 2, nx = (a.x - b.x) / d || 1, ny = (a.y - b.y) / d; a.x += nx * u; a.y += ny * u; b.x -= nx * u; b.y -= ny * u } } for (const f of s.foes) if (f.hp > 0) { const d = Math.hypot(a.x - f.x, a.y - f.y) || 0.1, R = a.r + f.r + 0.5; if (d < R) { a.x = f.x + ((a.x - f.x) / d || 1) * R; a.y = f.y + ((a.y - f.y) / d) * R } } a.x = clamp(a.x, a.r, W - a.r); a.y = clamp(a.y, a.r, H - a.r) } }
