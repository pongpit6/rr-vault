/** Town defence: three roads, a hero who changes lanes, skills on cooldown, traps, and barricades that hold a while. */
import { base, emit, addCombo, clamp } from './kit.js'

export const TYPES = { // hp, speed (units/s), damage to the barricade per second, weight when it gets in
  S: { hp: 3, v: 7.5, d: 1, w: 1 }, W: { hp: 1, v: 12.5, d: 0.7, w: 1 }, B: { hp: 9, v: 4.6, d: 2, w: 2 },
  F: { hp: 2, v: 10, d: 1, w: 1, fly: true }, C: { hp: 3, v: 6.5, d: 1.2, w: 1, shoot: 52 }, E: { hp: 26, v: 4, d: 3, w: 4, boss: true },
}
export const SKILLS = { b: { th: 'หมุนฟัน', cd: 5 }, c: { th: 'ลูกไฟ', cd: 9 }, d: { th: 'ห่าธนู', cd: 15 }, e: { th: 'ซ่อมด่าน', cd: 13 } }
const WALL = 14, WALL_HP = 12
/** opt.lanes: [{ t, n }] of the campaign's wave (the bigger groups send more), opt.hard 0..2, opt.walls/units help a little */
export function init(seed, { lanes = [{ t: 'S', n: 3 }, { t: 'S', n: 3 }, { t: 'W', n: 3 }], hard = 0, walls = [0, 0, 0], party = [0, 1, 2] } = {}) {
  const s = Object.assign(base(seed, 62), { lane: 1, x: 24, atk: 0, foes: [], shots: [], traps: [], trapN: 3, cd: { b: 0, c: 0, d: 0, e: 0 }, wall: walls.map((w) => WALL_HP + 5 * w), wallMax: walls.map((w) => WALL_HP + 5 * w), lost: 0, total: 0, kills: 0, party: party.map((l) => ({ lane: l, t: 0 })), id: 0, hop: 0 })
  const plan = []
  lanes.forEach((g, l) => {
    const n = Math.round((g.t === 'E' ? 1 : g.t === 'B' ? 2 : 3.6) * Math.max(1, g.n) + hard * 1.5) + (g.t === 'E' ? 0 : 5 + 4 * Math.max(0, 2 - hard))
    for (let i = 0; i < n; i++) { const surge = i % 3; plan.push({ at: 2 + surge * 17 + s.r() * 9 + l * 0.7, lane: s.r() < 0.78 ? l : s.r.int(3), t: g.t }) }
    if (g.t === 'E') for (let i = 0; i < 7 + hard * 2; i++) plan.push({ at: 3 + s.r() * 44, lane: s.r.int(3), t: s.r() < 0.5 ? 'S' : 'W' })
  })
  s.plan = plan.sort((a, b) => a.at - b.at); s.total = plan.reduce((a, p) => a + TYPES[p.t].w, 0); s.hard = hard
  return s
}
const hurt = (s, f, n, kind) => {
  if (f.hp <= 0) return
  f.hp -= n; f.flash = 0.12; emit(s, 'hit', { x: f.x, lane: f.lane, n, kind, big: f.t === 'E' || f.t === 'B' })
  if (f.hp <= 0) { s.kills++; addCombo(s); s.score += 10 * TYPES[f.t].w * (1 + Math.min(4, Math.floor(s.combo / 6)) * 0.5); emit(s, 'kill', { x: f.x, lane: f.lane, t: f.t }) }
}
export function step(s, inp, dt) {
  if (s.over) return
  s.t += dt
  for (const k in s.cd) s.cd[k] = Math.max(0, s.cd[k] - dt)
  while (s.plan.length && s.plan[0].at <= s.t) { const p = s.plan.shift(), T = TYPES[p.t]; s.foes.push({ id: s.id++, t: p.t, lane: p.lane, x: 104, hp: T.hp * (1 + 0.15 * s.hard), max: T.hp * (1 + 0.15 * s.hard), slow: 0, flash: 0 }); if (T.boss) emit(s, 'roar', { lane: p.lane }) }
  // hero: up/down (or a tap on a lane) changes the road, left/right walks a little
  if (inp.press.up) { s.lane = Math.max(0, s.lane - 1); s.hop = 0.18; emit(s, 'step') }
  if (inp.press.down) { s.lane = Math.min(2, s.lane + 1); s.hop = 0.18; emit(s, 'step') }
  if (inp.tap) { const l = clamp(Math.floor(((inp.tap.y - 0.2) / 0.78) * 3), 0, 2); if (l !== s.lane) { s.lane = l; s.hop = 0.18; emit(s, 'step') } }
  let wx = inp.x; if (!wx && inp.auto) { const f = s.foes.filter((q) => q.lane === s.lane && q.hp > 0).sort((a, b) => a.x - b.x)[0], to = f ? clamp(f.x - 10, WALL + 6, 46) : 24; wx = Math.abs(to - s.x) > 1.5 ? Math.sign(to - s.x) * 0.8 : 0 } // no stick on a phone: he walks up to the nearest enemy himself
  s.hop = Math.max(0, s.hop - dt); s.x = clamp(s.x + wx * 46 * dt, WALL + 4, 62)
  const near = (r, all = false) => s.foes.filter((f) => f.hp > 0 && (all || f.lane === s.lane) && f.x > s.x - 7 && f.x < s.x + r)
  s.atk -= dt
  if ((inp.hold.a || inp.press.a) && s.atk <= 0) { s.atk = 0.27; const t = near(15).sort((a, b) => a.x - b.x).slice(0, 2); emit(s, 'swing', { x: s.x, lane: s.lane, hit: t.length }); t.forEach((f) => { hurt(s, f, 1, 'cut'); if (!TYPES[f.t].boss) f.x = Math.min(104, f.x + 1.6) }) }
  const use = (k) => inp.press[k] && s.cd[k] <= 0 && ((s.cd[k] = SKILLS[k].cd), true)
  if (use('b')) { emit(s, 'spin', { x: s.x, lane: s.lane }); near(24).forEach((f) => { hurt(s, f, 3, 'cut'); f.x = Math.min(104, f.x + (TYPES[f.t].boss ? 3 : 14)); f.slow = 1 }) }
  if (use('c')) { emit(s, 'fire', { x: s.x, lane: s.lane }); s.foes.filter((f) => f.lane === s.lane).forEach((f) => hurt(s, f, 4, 'fire')) }
  if (use('d')) { emit(s, 'rain'); s.foes.forEach((f) => hurt(s, f, 2, 'arrow')) }
  if (use('e')) { emit(s, 'mend', { lane: s.lane }); s.wall[s.lane] = Math.min(s.wallMax[s.lane], s.wall[s.lane] + 8) }
  if (inp.press.t && s.trapN > 0 && !s.traps.some((t) => t.lane === s.lane && t.n > 0)) { s.trapN--; s.traps.push({ lane: s.lane, x: Math.min(70, s.x + 18), n: 3 }); emit(s, 'trap', { x: s.x + 18, lane: s.lane }) }
  // the three companions shoot down their own road
  for (const p of s.party) { p.t -= dt; if (p.t <= 0) { const f = s.foes.filter((x) => x.lane === p.lane && x.hp > 0 && x.x < 80).sort((a, b) => a.x - b.x)[0]; if (f) { p.t = 2.1; hurt(s, f, 1, 'arrow'); emit(s, 'arrow', { lane: p.lane, to: f.x }) } } }
  for (const f of s.foes) {
    if (f.hp <= 0) continue
    const T = TYPES[f.t]; f.slow = Math.max(0, f.slow - dt); f.flash = Math.max(0, f.flash - dt)
    const tr = !T.fly && s.traps.find((t) => t.lane === f.lane && t.n > 0 && Math.abs(t.x - f.x) < 1.6); if (tr && !f.trapped) { tr.n--; f.trapped = true; f.slow = 2.4; hurt(s, f, 3, 'trap') }
    const up = !T.fly && s.wall[f.lane] > 0
    if (T.shoot && f.x <= T.shoot && s.wall[f.lane] > 0) { f.gun = (f.gun ?? 1.4) - dt; if (f.gun <= 0) { f.gun = 1.8; s.wall[f.lane] = Math.max(0, s.wall[f.lane] - 1.4); emit(s, 'bolt', { lane: f.lane, from: f.x }) } continue }
    if (up && f.x <= WALL + 2) { s.wall[f.lane] -= T.d * dt; f.x = WALL + 2; if (s.wall[f.lane] <= 0) { s.wall[f.lane] = 0; emit(s, 'crash', { lane: f.lane }) } continue }
    f.x -= T.v * (1 + 0.17 * Math.max(0, 2 - s.hard) + 0.012 * s.t) * (f.slow ? 0.35 : 1) * dt
    if (f.x <= 5) { f.hp = 0; s.lost += T.w; s.combo = 0; emit(s, 'leak', { lane: f.lane, n: T.w }) }
  }
  s.foes = s.foes.filter((f) => f.hp > 0)
  if ((!s.plan.length && !s.foes.length) || s.t >= s.dur + 25) { s.over = true; emit(s, 'end') }
}
export const boost = (s) => { s.foes.forEach((f) => hurt(s, f, 5, 'fire')); for (let l = 0; l < 3; l++) s.wall[l] = s.wallMax[l] }
export function result(s) { const q = clamp(1 - (s.lost / Math.max(1, s.total)) * 2.2, 0, 1); return { q, score: Math.round(s.score + q * 200), lines: [`ปราบ ${s.kills} · คอมโบ ${s.best}`, s.lost ? `หลุดเข้าเมือง ${s.lost}` : 'ไม่มีใครหลุดเข้าเมือง'] } }
export function bot(s, skill, rnd) {
  s.bt = (s.bt || 0) - 1 / 60; const press = {}, danger = [0, 1, 2].map((l) => s.foes.filter((f) => f.lane === l).reduce((a, f) => a + (110 - f.x) * TYPES[f.t].w * (1 + (f.x < 40 ? 1 : 0)), 0) + (s.wall[l] < 5 ? 25 : 0))
  if (s.bt <= 0) {
    s.bt = 0.75 - skill * 0.55
    const want = rnd() < 0.35 + skill * 0.65 ? danger.indexOf(Math.max(...danger)) : s.lane
    if (want < s.lane) press.up = 1; else if (want > s.lane) press.down = 1
    const n = s.foes.filter((f) => f.lane === s.lane && f.x < s.x + 22).length
    if (rnd() < skill) { if (n >= 2) press.b = 1; if (s.foes.filter((f) => f.lane === s.lane).length >= 3) press.c = 1; if (s.foes.length >= 6) press.d = 1; if (s.wall[s.lane] < 6) press.e = 1; if (s.t > 8) press.t = 1 }
  }
  const f = s.foes.filter((x) => x.lane === s.lane).sort((a, b) => a.x - b.x)[0]
  return { press, hold: { a: rnd() < 0.4 + skill * 0.6 }, x: f && skill > 0.3 ? (f.x > s.x + 12 && s.x < 40 ? 1 : f.x < s.x ? -1 : 0) : 0 }
}
