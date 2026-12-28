/**
 * ฝูงเงาบุกฟ้า: a vertical shooter in the LifeQuest sky. The hero rides a drake and shoots by himself; the thumb only steers.
 * Every map sends its own flock in its own formations, a boss comes every fifth wave, and after a cleared wave three charms
 * fall: fly into one, the other two are gone. Holding the focus flies slowly with a narrow, stronger fire and a smaller body; two
 * bombs wipe the bullets off the sky; every third wave the road forks; a jailer in the flock carries a friend who can be set free. Kills without being hit raise the multiplier. The world is 100 × 150.
 */
import { base, emit, clamp } from './kit.js'

export const W = 100, H = 150, HEARTS = 5, STORM = 100, MULT = 6, CLEAR = 15
/** charm: name and the most times it can be taken */
export const ROUTES = {
  calm: { th: 'Clear Sky', d: 'ศัตรูน้อยลง', e: 'em_day' }, dense: { th: 'Big Swarm', d: 'ศัตรูมากขึ้น คะแนน ×1.6 ได้ระเบิด 1', e: 'em_nighthunt' },
  rescue: { th: 'Shadow Nest', d: 'มีเพื่อนถูกจับแน่นอน', e: 'em_glowpaw' }, thunder: { th: 'Storm Cloud', d: 'กระสุนเร็วขึ้น แต่พายุผลึกเต็มทันที', e: 'em_storm' },
}
export const PALS = ['pet_owl', 'pet_fox', 'pet_cat', 'pet_bunny', 'pet_turtle']
export const CHARMS = {
  fan: { th: 'Split Shot', e: 'ch_fan', max: 3 }, rate: { th: 'Rapid Fire', e: 'ch_rate', max: 4 }, power: { th: 'Power Shot', e: 'ch_power', max: 5 }, pierce: { th: 'Pierce', e: 'ch_pierce', max: 2 },
  home: { th: 'Homing Star', e: 'ch_home', max: 3 }, pet: { th: 'Wingman', e: '🦉', max: 3 }, heart: { th: 'Heal', e: '❤', max: 99 }, shield: { th: 'Shield', e: '🛡️', max: 99 },
  nova: { th: 'Nova', e: 'mat_star', max: 1, mix: ['fan', 'power'], d: 'ทุก 9 นัด ยิงแตกรอบตัว 12 ทิศ' }, rail: { th: 'Sky Rail', e: 'sk_storm', max: 1, mix: ['pierce', 'rate'], d: 'กระสุนทะลุไม่จำกัดและแรงขึ้น 25%' }, pack: { th: 'Star Pack', e: 'em_glowpaw', max: 1, mix: ['home', 'pet'], d: 'คู่บินยิงดาวตามล่าด้วย' },
}
/** how each map fights: its favourite formations, how often it shoots and dives, and its boss's patterns */
export const MAPS = {
  meadow: { form: ['row', 'vee', 'snake'], shoot: 0.7, dive: 0.8, boss: ['fan', 'aim'] },
  forest: { form: ['snake', 'ring', 'row'], shoot: 0.8, dive: 1.1, boss: ['aim', 'summon', 'fan'] },
  mine: { form: ['column', 'row', 'vee'], shoot: 0.95, dive: 0.8, boss: ['beam', 'fan'] },
  swamp: { form: ['ring', 'snake', 'column'], shoot: 1.05, dive: 0.9, boss: ['rain', 'ring', 'aim'] },
  desert: { form: ['vee', 'snake', 'column'], shoot: 1, dive: 1.3, boss: ['beam', 'aim', 'fan'] },
  snow: { form: ['ring', 'vee', 'row'], shoot: 1.15, dive: 1.1, boss: ['rain', 'fan', 'ring'] },
  volcano: { form: ['row', 'ring', 'snake'], shoot: 1.3, dive: 1.2, boss: ['rain', 'beam', 'ring'] },
  shadow: { form: ['vee', 'ring', 'column'], shoot: 1.4, dive: 1.4, boss: ['ring', 'beam', 'summon', 'rain'] },
}
/** kind: hit points, score, radius. g = grunt, s = shooter, d = diver, t = tough */
export const KINDS = { g: { hp: 2, sc: 100, r: 5 }, s: { hp: 3, sc: 160, r: 5 }, d: { hp: 2, sc: 180, r: 4.6 }, t: { hp: 9, sc: 320, r: 6.4 }, c: { hp: 8, sc: 500, r: 6 } }

export function init(seed, { map = 'meadow', hard = 0, kit = {}, waves = 0 } = {}) {
  const { bombs: more = 0, pal = 0, ...b } = kit.boons || {}, max = Math.max(2, HEARTS + (kit.life || 0)), s = Object.assign(base(seed, 240), {
    map, hard, M: MAPS[map] || MAPS.meadow, x: 50, y: 126, vx: 0, hearts: HEARTS, inv: 1, shield: 0, wave: 0, rest: 1.4, foes: [], shots: [], bul: [], orbs: [], gems: [], beams: [], goal: waves, P: 1 + (kit.pow || 0), slow: 1 - (kit.calm || 0), offer: kit.offer || 0, maxH: max, volley: 0, parts: 0,
    up: { fan: 0, rate: 0, power: 0, pierce: 0, home: 0, pet: 0, nova: 0, rail: 0, pack: 0, ...b }, fire: 0, petT: 0, homeT: 0, storm: 0, mult: 1, kills: 0, streak: 0, graze: 0, bosses: 0, hits: 0, id: 1, sway: 0, hitw: 0, bombs: Math.min(3, 2 + more), focus: false, fl: false, fT: 0, route: null, gates: [], pals: [], falls: [], saved: 0, freed: 0,
  })
  if (pal) s.pals.push({ k: s.r.pick(PALS) }); s.hearts = max; s.shield = Math.min(2, kit.guard || 0); for (let i = 0; i < (kit.first || 0); i++) { const l = ['fan', 'rate', 'power', 'home', 'pet'].filter((k) => s.up[k] < CHARMS[k].max); s.up[l[s.r.int(l.length)]]++ }
  return s
}
/** an endless flight gets harder faster: he has bombs and friends now */
const tier = (s) => s.wave / (s.goal ? 5 : 3.8) + s.hard * 0.7
/** where the i-th of n stands in a formation: always between TOP and LOW, clear of the score line above and of the rider below */
export const TOP = 18, LOW = 60
export function slot(f, i, n) {
  if (f === 'row') { const c = Math.min(6, Math.ceil(n / 2)), r = Math.floor(i / c), k = i % c, m = Math.min(c, n - r * c); return [50 + (k - (m - 1) / 2) * 13, 22 + r * 14] }
  if (f === 'vee') { const b = i >= 9, j = b ? i - 9 : i, d = Math.ceil(j / 2), sd = j % 2 ? -1 : 1; return b ? [50 + sd * d * 12, 30 - d * 5] : [50 + sd * d * 10.5, 46 - d * 6] } // a big flock flies a second, smaller V inside the first
  if (f === 'column') { const sd = i % 2 ? 1 : -1, j = i % 8, r = Math.floor(j / 2); return [50 + sd * ((i > 7 ? 38 : 24) - (r % 2) * 8), 20 + r * 12] } // four pairs, then two outer files
  if (f === 'ring') { const a = (i / n) * Math.PI * 2; return [50 + Math.cos(a) * 30, 38 + Math.sin(a) * 17] }
  return [14 + (i % 7) * 12, 20 + Math.floor(i / 7) * 14 + ((i % 7) % 2) * 6] // snake settles into a zigzag
}
function spawn(s) {
  s.wave++; const w = s.wave
  if (w % 5 === 0) { const hp = Math.round((120 + s.bosses * 150 + s.bosses ** 2 * 45) * (1 + s.hard * 0.25)); s.foes.push({ id: s.id++, k: 'boss', x: 50, y: -20, hp, max: hp, r: 13, t: 0, act: null, wait: 2.2, n: 0, flash: 0, wings: GUNS.map(([d, y]) => ({ d, y, hp: Math.round(hp * GUNHP), max: Math.round(hp * GUNHP) })) }); emit(s, 'boss'); return }
  const T = tier(s), n = Math.max(4, Math.min(16, Math.round((6 + Math.floor(w * 0.55)) * (s.route === 'calm' ? 0.72 : s.route === 'dense' ? 1.35 : 1)))), jail = s.pals.length + s.falls.length < 2 && w > 1 && (s.route === 'rescue' ? !s.jailed : s.r() < (s.goal ? 0.3 : 0.18)), f = s.M.form[(w - 1) % s.M.form.length]
  for (let i = 0; i < n; i++) {
    const roll = s.r(), k = i === 0 && jail ? 'c' : w > 2 && roll < 0.08 + T * 0.03 ? 't' : roll < 0.34 + T * 0.03 ? 's' : roll < 0.52 + T * 0.02 ? 'd' : 'g', K = KINDS[k], hp = K.hp * (1.3 + T * 0.9 + T * T * 0.3), [hx, hy] = slot(f, i, n)
    const side = f === 'snake' ? (w % 2 ? -1 : 1) : i % 2 ? -1 : 1
    s.foes.push({ id: s.id++, k, m: s.r.int(4), ...(k === 'c' ? { pal: PALS[s.r.int(PALS.length)] } : {}), hx: clamp(hx, 7, 93), hy, x: side < 0 ? -10 : 110, y: f === 'snake' ? 10 : -10, side, f, t: -i * (f === 'snake' ? 0.24 : 0.16), hp, max: hp, r: K.r, flash: 0, cd: s.r.range(1.6, 4.4), dive: null })
  }
  if (jail) s.jailed = true; emit(s, 'wave', { n: w, jail })
}
const shootAt = (s, x, y, v, a) => s.bul.push({ x, y, vx: Math.cos(a) * v * s.slow * (s.route === 'thunder' ? 1.18 : 1), vy: Math.sin(a) * v * s.slow * (s.route === 'thunder' ? 1.18 : 1), r: 1.7 })
const aim = (s, x, y) => Math.atan2(s.y - y, s.x - x)
function hurt(s) {
  if (s.inv > 0) return
  if (s.shield > 0) { s.shield--; s.inv = 1; emit(s, 'shield', { x: s.x, y: s.y }); return }
  if (s.pals.length) { const p = s.pals.pop(); s.inv = 1.3; s.bul = s.bul.filter((b) => Math.hypot(b.x - s.x, b.y - s.y) > 26); emit(s, 'palhit', { x: s.x, y: s.y, p: p.k }); return }
  s.hearts--; s.hits++; s.hitw++; s.inv = 1.8; s.mult = 1; s.streak = 0; s.bul = s.bul.filter((b) => Math.hypot(b.x - s.x, b.y - s.y) > 26); emit(s, 'ouch', { x: s.x, y: s.y })
  if (s.hearts <= 0) { s.over = true; emit(s, 'down', { x: s.x, y: s.y }) }
}
function kill(s, f) {
  const boss = f.k === 'boss', K = boss ? { sc: 4000 + s.bosses * 1500 } : KINDS[f.k]; f.dead = true
  s.kills++; s.streak++; if (s.streak % 8 === 0 && s.mult < MULT) { s.mult++; s.multTop = Math.max(s.multTop || 1, s.mult); emit(s, 'mult', { n: s.mult }) }
  const sc = Math.round(K.sc * s.mult * (s.route === 'dense' ? 1.6 : 1)); if (f.pal) { s.falls.push({ x: f.x, y: f.y, k: f.pal, t: 0 }); emit(s, 'free', { x: f.x, y: f.y }) } s.score += sc; s.storm = Math.min(STORM, s.storm + (boss ? 40 : f.k === 't' ? 9 : 4)); emit(s, boss ? 'bossdown' : 'kill', { x: f.x, y: f.y, n: sc, r: f.r })
  const n = boss ? 14 : f.k === 't' ? 3 : 1; for (let i = 0; i < n; i++) s.gems.push({ x: f.x + s.r.range(-1, 1) * f.r, y: f.y, vx: s.r.range(-1, 1) * (boss ? 40 : 14), vy: s.r.range(-34, -8), t: 0 })
  if (boss) { s.bosses++; s.bombs = Math.min(3, s.bombs + 1); s.bul = []; s.beams = []; for (const o of s.foes) if (o !== f && !o.dead) kill(s, o) }
}
/** a boss carries four guns (28 Dec 2026, before two): the blows come from those that are left, each one shot off means fewer. All gone: he hangs open for a
 * while, fires nothing and takes far more, afterwards a third more. [where they hang, from his middle] */
export const GUNS = [[-19, 1], [-8.5, 8], [8.5, 8], [19, 1]], GUNHP = 0.1, OPEN = 4
const live = (f) => (f.wings || []).filter((w) => w.hp > 0), muzzle = (f, i) => { const l = live(f); if (!l.length) return [f.x, f.y + 8]; const w = l[i % l.length]; return [f.x + w.d, f.y + w.y + 3] }
function wing(s, b, f, n) { const w = f.wings?.filter((q) => q.hp > 0 && Math.abs(b.x - (f.x + q.d)) < 5).sort((p, q) => Math.abs(b.x - f.x - p.d) - Math.abs(b.x - f.x - q.d))[0]; if (!w) return; w.hp -= n; if (w.hp <= 0) { w.off = s.t; s.parts++; s.score += 750 * s.mult; emit(s, 'part', { x: f.x + w.d, y: f.y + w.y, n: 750 * s.mult, left: live(f).length }); if (!live(f).length) { f.open = OPEN; f.act = null; f.wait = 0.4; s.beams = []; s.bul = s.bul.filter((q) => q.y > 90); emit(s, 'stripped', { x: f.x, y: f.y }) } for (let i = 0; i < 2; i++) s.gems.push({ x: f.x + w.d, y: f.y, vx: s.r.range(-1, 1) * 30, vy: s.r.range(-34, -8), t: 0 }) } }
const armed = (f) => (f.wings ? live(f).length : GUNS.length), less = (n, g) => Math.ceil(n * (0.5 + g / 8))
function hit(s, f, n) { if (f.k === 'boss' && !armed(f)) n *= f.open > 0 ? 2 : 1.33; f.hp -= n; f.flash = 0.06; if (f.hp <= 0 && !f.dead) kill(s, f) }
/** the level of a charm now and the highest it goes (hearts and shields fill up instead of levelling) */
export const levelOf = (s, k) => (k === 'heart' ? [s.hearts, s.maxH] : k === 'shield' ? [s.shield, 2] : [s.up[k], CHARMS[k].max])
/** three different charms still worth taking */
export function charms(s) { const mix = Object.keys(CHARMS).filter((k) => CHARMS[k].mix && !s.up[k] && CHARMS[k].mix.every((q) => s.up[q] > 0)), l = Object.keys(CHARMS).filter((k) => !CHARMS[k].mix && (k === 'heart' ? s.hearts < s.maxH : k === 'shield' ? s.shield < 2 : s.up[k] < CHARMS[k].max)), out = mix.length ? [mix[s.r.int(mix.length)]] : []; while (out.length < 3 + s.offer && l.length) out.push(l.splice(s.r.int(l.length), 1)[0]); return out }
function take(s, k) { if (k === 'heart') s.hearts = Math.min(s.maxH, s.hearts + 1); else if (k === 'shield') s.shield++; else s.up[k]++; const [n, m] = levelOf(s, k); emit(s, 'charm', { c: k, x: s.x, y: s.y, n, m }) }

function bossStep(s, b, dt) {
  b.t += dt; const T = tier(s), rage = b.hp < b.max * 0.5
  if (b.y < 36) { b.y = Math.min(36, b.y + 24 * dt); return }
  if (b.open > 0) { b.open -= dt; b.t -= dt; return }
  b.x = 50 + Math.sin(b.t * (rage ? 0.75 : 0.5)) * 27
  if (!b.act) { b.wait -= dt; if (b.wait <= 0) { const d = s.M.boss, k = d[b.n++ % d.length]; b.act = { k, t: 0, n: 0 }; if (k === 'beam') { const l = (rage ? 3 : 2) - (armed(b) < 2 ? 1 : 0); for (let i = 0; i < l; i++) s.beams.push({ x: i ? s.r.range(8, 92) : s.x, t: 0, w: 1.05, d: 0.55, r: 5 }); emit(s, 'charge') } else emit(s, 'tell', { x: b.x, y: b.y }) } return }
  const a = b.act, guns = armed(b); a.t += dt; const fire = (every, max, fn) => { while (a.n < max && a.t > 0.35 + a.n * every) { fn(a.n); a.n++; emit(s, 'bshot') } if (a.n >= max) { b.act = null; b.wait = (rage ? 0.8 : 1.35) - Math.min(0.4, T * 0.06) } }, v = 40 + T * 5.5
  if (a.k === 'fan') fire(0.55, rage ? 4 : 3, (i) => { const n = 1 + Math.max(1, guns) + Math.min(4, Math.floor(T)), g = aim(s, b.x, b.y); for (let j = 0; j < n; j++) shootAt(s, ...muzzle(b, i), v, g + (j - (n - 1) / 2) * 0.24 + (i % 2) * 0.12) })
  if (a.k === 'aim') fire(0.17, less(rage ? 12 : 8, guns), (i) => { const [x, y] = muzzle(b, i); shootAt(s, x, y, v * 1.35, aim(s, x, y)) })
  if (a.k === 'ring') fire(0.7, rage ? 4 : 3, (i) => { const n = 8 + Math.round(guns * 1.5) + Math.min(6, Math.floor(T * 2)); for (let j = 0; j < n; j++) shootAt(s, b.x, b.y, v * 0.85, (j / n) * 6.283 + i * 0.2) })
  if (a.k === 'rain') fire(0.13, less(rage ? 26 : 18, guns), () => s.bul.push({ x: s.r.range(4, 96), y: -3, vx: 0, vy: v * 1.15, r: 1.7 }))
  if (a.k === 'summon') fire(0.25, 4, (i) => s.foes.push({ id: s.id++, k: 'd', m: i % 4, hx: 20 + i * 20, hy: 46, x: b.x, y: b.y, side: 1, f: 'row', t: 0.9, hp: 2, max: 2, r: 4.6, flash: 0, cd: 3, dive: null }))
  if (a.k === 'beam' && a.t > 1.8) { b.act = null; b.wait = rage ? 0.7 : 1.2 }
}

export function step(s, inp, dt) {
  if (s.over) return
  s.t += dt; s.inv = Math.max(0, s.inv - dt)
  // steering: a finger names a place, keys give a direction; the drake has a top speed either way
  { const h = !!inp.hold?.f; if (h) { if (!s.fh) s.fT = 0; s.fT += dt } else if (s.fh) s.fl = s.fT < 0.22 ? !s.fl : false; s.fh = h; s.focus = h || s.fl }
  const V = s.focus ? 50 : 118; let dx = 0, dy = 0
  if (inp.go) { dx = clamp(inp.go.x - s.x, -V * dt, V * dt); dy = clamp(inp.go.y - s.y, -V * dt, V * dt) } else { const l = Math.hypot(inp.x, inp.y) || 1; dx = (inp.x / Math.max(1, l)) * (s.focus ? 36 : 82) * dt; dy = (inp.y / Math.max(1, l)) * (s.focus ? 36 : 82) * dt }
  if (inp.press.b && s.bombs > 0) { s.bombs--; s.inv = Math.max(s.inv, 1.2); s.bul.slice(0, 26).forEach((b) => s.gems.push({ x: b.x, y: b.y, vx: 0, vy: -10, t: 0.3 })); s.bul = []; s.beams = []; emit(s, 'bomb', { x: s.x, y: s.y }); for (const f of [...s.foes]) if (!f.dead && f.y > -6) hit(s, f, f.k === 'boss' ? 12 : 8) }
  s.x = clamp(s.x + dx, 6, 94); s.y = clamp(s.y + dy, 62, 143); s.vx += (dx / dt - s.vx) * Math.min(1, dt * 10)
  if (inp.press.e && s.storm >= STORM) { s.storm = 0; s.inv = Math.max(s.inv, 1.4); s.bul = []; s.beams = []; emit(s, 'storm', { x: s.x, y: s.y }); for (const f of [...s.foes]) if (!f.dead && f.y > -6) hit(s, f, f.k === 'boss' ? 34 : 30) }
  // shooting
  const U = s.up, dmg = s.P * (s.focus ? 1.3 : 1) * (1 + U.power * 0.28) * (U.rail ? 1.25 : 1); s.fire -= dt
  if (s.fire <= 0) { s.fire = 0.2 / (1 + U.rate * 0.17); const n = 1 + U.fan; for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2; s.shots.push({ x: s.x + o * (s.focus ? 1.3 : 2.4), y: s.y - 8, vx: o * (s.focus ? 1.5 : 11), vy: -190, d: dmg * [1, 0.72, 0.6, 0.52][n - 1], p: U.rail ? 99 : U.pierce, h: [] }) } if (U.nova && ++s.volley % 9 === 0) for (let i = 0; i < 12; i++) { const q = (i / 12) * 6.283; s.shots.push({ x: s.x, y: s.y - 4, vx: Math.cos(q) * 120, vy: Math.sin(q) * 120, d: dmg, p: 0, h: [] }) } emit(s, 'shot') }
  if (U.home) { s.homeT -= dt; if (s.homeT <= 0) { s.homeT = 1.5; for (let i = 0; i < U.home; i++) s.shots.push({ x: s.x + (i - (U.home - 1) / 2) * 6, y: s.y - 4, vx: (i - (U.home - 1) / 2) * 60, vy: -40, d: 2 * dmg, p: 0, h: [], home: true, t: 0 }) } }
  if (U.pet) { s.petT -= dt; if (s.petT <= 0) { s.petT = 0.5; const e = [-1, 1]; for (const k of U.pet > 1 ? e : [1]) s.shots.push({ x: s.x + k * 13, y: s.y, vx: 0, vy: U.pack ? -60 : -170, d: dmg * (U.pet > 2 ? 1.1 : 0.7) * (U.pack ? 1.3 : 1), p: 0, h: [], pet: true, ...(U.pack ? { home: true, t: 0 } : {}) }) } }
  s.pals.forEach((p, i) => { p.cd = (p.cd || 0) - dt; p.x = s.x + (i ? -19 : 19); p.y = s.y + 7; if (p.cd <= 0) { p.cd = 0.42; s.shots.push({ x: p.x, y: p.y - 5, vx: 0, vy: -180, d: dmg * 0.75, p: 0, h: [], pet: true }) } })
  for (const q of s.falls) { q.t += dt; q.y += 24 * dt; q.x += Math.sin(q.t * 3) * 10 * dt; if (Math.hypot(q.x - s.x, q.y - s.y) < 10) { q.gone = true; s.saved++; s.score += 1000 * s.mult; if (s.pals.length < 2) s.pals.push({ k: q.k }); emit(s, 'pal', { x: q.x, y: q.y, p: q.k, n: 1000 * s.mult }) } else if (q.y > 156) q.gone = true } if (s.falls.length) s.falls = s.falls.filter((q) => !q.gone)
  const alive = s.foes.filter((f) => !f.dead && f.y > -4)
  for (const b of s.shots) {
    if (b.home) { b.t += dt; const f = alive.reduce((m, q) => { const d = Math.hypot(q.x - b.x, q.y - b.y); return !m || d < m[0] ? [d, q] : m }, null); if (f && b.t > 0.15) { const a = Math.atan2(f[1].y - b.y, f[1].x - b.x), v = 120; b.vx += (Math.cos(a) * v - b.vx) * Math.min(1, dt * 7); b.vy += (Math.sin(a) * v - b.vy) * Math.min(1, dt * 7) } if (b.t > 3) b.gone = true }
    b.x += b.vx * dt; b.y += b.vy * dt
    for (const f of alive) if (!f.dead && !b.gone && !b.h.includes(f.id) && Math.abs(b.x - f.x) < f.r + (f.wings && live(f).length ? 10 : 1.2) && Math.abs(b.y - f.y) < f.r + 2.5 && (!f.wings || Math.abs(b.x - f.x) < f.r + 1.2 || live(f).some((q) => Math.abs(b.x - f.x - q.d) < 5))) { b.h.push(f.id); if (f.wings) wing(s, b, f, b.d); hit(s, f, b.d); emit(s, 'hit', { x: b.x, y: b.y, w: b.home ? 'home' : b.pet ? 'pet' : U.rail ? 'rail' : U.power > 2 ? 'fire' : 'bolt', big: f.k === 'boss' }); if (b.p-- <= 0) b.gone = true }
  }
  s.shots = s.shots.filter((b) => !b.gone && b.y > -6 && b.x > -6 && b.x < 106 && b.y < 156)
  // the flock
  s.sway += dt; const T = tier(s), sw = Math.sin(s.sway * 0.9) * 7
  for (const f of s.foes) {
    if (f.dead) continue
    f.flash = Math.max(0, f.flash - dt); if (f.k === 'boss') { bossStep(s, f, dt) } else {
      f.t += dt; if (f.t < 0) continue
      const enter = clamp(f.t / 1.5, 0, 1), px = f.x
      if (f.dive) { const d = f.dive; d.t += dt; f.y += (56 + T * 9) * dt; f.x += clamp(d.x - f.x, -1, 1) * 24 * dt + Math.sin(d.t * 5) * 14 * dt; if (f.y > 158) { f.dive = null; f.y = -8; f.t = 0.75; f.ret = true } }
      else if (enter < 1) { const e = 1 - (1 - enter) ** 3, sx = f.ret ? f.hx : f.side < 0 ? -10 : 110, sy = f.ret ? -8 : f.f === 'snake' ? 70 : -10; f.x = sx + (f.hx + sw - sx) * e + (f.ret ? 0 : Math.sin(e * Math.PI) * f.side * -16); f.y = sy + (f.hy - sy) * e }
      else { f.ret = false; f.x = f.hx + sw + (f.f === 'ring' ? Math.cos(s.sway * 1.2 + f.id) * 4 : 0); f.y = Math.min(LOW, f.hy + Math.sin(s.sway * 1.6 + f.id) * 2 + Math.min(16, (f.t - 1.5) * 0.35)) }
      f.dir = f.x - px; f.cd -= dt * (enter < 1 ? 0 : 1)
      if (f.cd <= 0 && !f.dive) {
        if (f.k === 'd' || (f.k === 'g' && s.r() < 0.25)) { f.cd = s.r.range(3, 6) / (s.M.dive * (1 + T * 0.1)); if (s.foes.filter((q) => q.dive).length < 2 + T * 0.8) { f.dive = { x: s.x, t: 0 }; emit(s, 'dive', { x: f.x, y: f.y }) } }
        else { f.cd = s.r.range(1.9, 4.2) / (s.M.shoot * (1 + T * 0.16)); if (f.k !== 'g' || s.r() < 0.5) { const a = f.k === 's' ? aim(s, f.x, f.y) : Math.PI / 2; if (f.k === 't') for (const o of [-0.3, 0, 0.3]) shootAt(s, f.x, f.y + 4, 36 + T * 5, a + o); else shootAt(s, f.x, f.y + 4, 40 + T * 6, a); emit(s, 'fshot') } }
      }
    }
    if (!f.dead && Math.hypot(f.x - s.x, f.y - s.y) < f.r + 2.6) { hurt(s); if (f.k !== 'boss') hit(s, f, 6) }
  }
  s.foes = s.foes.filter((f) => !f.dead)
  for (const b of s.beams) { b.t += dt; if (b.t > b.w && b.t < b.w + b.d) { if (!b.f) { b.f = true; emit(s, 'beam', { x: b.x }) } if (Math.abs(b.x - s.x) < b.r + 1) hurt(s) } }
  s.beams = s.beams.filter((b) => b.t < b.w + b.d)
  for (const b of s.bul) { b.x += b.vx * dt; b.y += b.vy * dt; const d = Math.hypot(b.x - s.x, b.y - s.y); if (d < b.r + (s.focus ? 1.1 : 2)) { b.gone = true; hurt(s) } else if (d < 8 && !b.g) { b.g = true; s.graze++; s.score += 20 * s.mult; s.storm = Math.min(STORM, s.storm + 1.6); emit(s, 'graze', { x: b.x, y: b.y }) } }
  s.bul = s.bul.filter((b) => !b.gone && b.x > -5 && b.x < 105 && b.y > -6 && b.y < 156)
  for (const g of s.gems) { g.t += dt; const d = Math.hypot(g.x - s.x, g.y - s.y); if (d < 20 && g.t > 0.25) { g.x += ((s.x - g.x) / d) * 130 * dt; g.y += ((s.y - g.y) / d) * 130 * dt } else { g.vy = Math.min(38, g.vy + 70 * dt); g.vx *= 1 - dt * 2; g.x = clamp(g.x + g.vx * dt, 2, 98); g.y += g.vy * dt } if (d < 5) { g.gone = true; s.score += 30 * s.mult; s.storm = Math.min(STORM, s.storm + 0.8); emit(s, 'gem') } }
  s.gems = s.gems.filter((g) => !g.gone && g.y < 156)
  // three charms fall between waves
  for (const o of s.orbs) { o.y += 26 * dt; if (!o.gone && Math.hypot(o.x - s.x, o.y - s.y) < 9.5) { take(s, o.k); for (const q of s.orbs) q.gone = true } }
  if (s.orbs.length) { s.orbs = s.orbs.filter((o) => !o.gone && o.y < 156); if (!s.orbs.length) { s.rest = 0.7; if (s.wave % 3 === 2 && s.wave + 1 !== s.goal) { const l = Object.keys(ROUTES), a = l.splice(s.r.int(l.length), 1)[0], b = l[s.r.int(l.length)]; s.gates = [{ k: a, x: 26, y: 14 }, { k: b, x: 74, y: 14 }]; emit(s, 'gates') } } }
  for (const q of s.gates) { q.y += 30 * dt; if (!q.gone && s.y > q.y - 6 && s.y < q.y + 8 && Math.abs(s.x - q.x) < 21) go(s, q.k) } if (s.gates.length && s.gates[0].y > 150) go(s, s.gates[s.x < 50 ? 0 : 1].k)
  if (!s.foes.length && !s.orbs.length && !s.gates.length) {
    if (s.wave && !s.given) { s.given = true; s.bul = []; const clean = s.hitw === 0; s.hitw = 0; const n = 500 * s.wave * (clean ? 2 : 1); s.score += n; emit(s, 'clear', { n, clean, w: s.wave }); if (s.goal && s.wave >= s.goal) { s.won = true; s.over = true; return } const c = charms(s); s.orbs = c.map((k, i) => ({ k, x: 50 + (i - (c.length - 1) / 2) * (c.length > 3 ? 23 : 30), y: 20 })); if (s.orbs.length) return }
    s.rest -= dt; if (s.rest <= 0) { s.given = false; s.rest = 0.7; spawn(s) }
  }
}
function go(s, k) { s.route = k; s.gates = []; s.jailed = false; s.roads = (s.roads || 0) + 1; if (k === 'dense') s.bombs = Math.min(3, s.bombs + 1); if (k === 'thunder') s.storm = STORM; emit(s, 'road', { r: k, x: s.x, y: s.y }) }
export const boost = (s) => { s.storm = STORM; s.shield = Math.min(2, s.shield + 1); emit(s, 'charm', { c: 'shield', x: s.x, y: s.y }) }
export function result(s) { const w = Math.max(0, s.wave - (s.over ? 1 : 0)), q = s.goal ? (s.won ? 0.62 + 0.38 * (s.hearts / s.maxH) : 0.5 * clamp((s.wave - 1) / s.goal, 0, 1)) : clamp(w / CLEAR, 0, 1) ** 0.7; return { q, ...(s.goal ? { won: !!s.won } : {}), score: Math.round(s.score), lines: [`ผ่าน ${w} คลื่น · ล้มหัวหน้า ${s.bosses} · ช่วยเพื่อน ${s.saved}`, `ปราบ ${s.kills} ตัว · เฉียดกระสุน ${s.graze}`] } }
/** the bot looks at a few places around itself and takes the calmest one that still faces a target */
export function bot(s, skill, rnd) {
  if (s.t < (s.bt || 0)) return s.bi || {}
  s.bt = s.t + 0.05 + (1 - skill) * 0.22
  const threat = (x, y) => { let v = 0; for (const b of s.bul) for (const t of [0.12, 0.3, 0.5]) { const d = Math.hypot(b.x + b.vx * t - x, b.y + b.vy * t - y); if (d < 9) v += (9 - d) * 3 } for (const f of s.foes) { const d = Math.hypot(f.x - x, f.y + (f.dive ? 12 : 0) - y); if (d < f.r + 12) v += (f.r + 12 - d) * 3 } for (const b of s.beams) if (Math.abs(b.x - x) < b.r + 4) v += 40; return v }
  const want = s.falls[0] || s.gates.length ? s.falls[0] || { x: s.x < 50 ? 26 : 74, y: 100 } : s.orbs.length ? s.orbs.reduce((a, o) => (Math.abs(o.x - s.x) < Math.abs(a.x - s.x) ? o : a)) : s.foes.filter((f) => f.y > -4).reduce((a, f) => (!a || Math.abs(f.x - s.x) < Math.abs(a.x - s.x) ? f : a), null)
  let best = null
  for (const ox of [-18, -11, -5, 0, 5, 11, 18]) for (const oy of [-9, 0, 9]) { const x = clamp(s.x + ox, 6, 94), y = clamp(s.y + oy, 70, 143), v = threat(x, y) * Math.min(0.6, skill) + (want ? Math.abs(want.x - x) * 0.32 : 0) + Math.abs(y - (s.orbs.length ? Math.max(80, want.y) : 126)) * 0.12 + rnd() * (1 - skill) * 14; if (!best || v < best.v) best = { v, x, y } }
  return (s.bi = { go: { x: best.x, y: best.y }, press: s.storm >= STORM && (s.bul.length > 8 || s.foes.some((f) => f.k === 'boss')) && rnd() < 0.3 + skill * 0.6 ? { e: 1 } : s.bombs > 0 && s.bul.length > 16 && threat(s.x, s.y) > 14 && rnd() < skill * 0.5 ? { b: 1 } : {} })
}
