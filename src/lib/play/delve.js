/**
 * ดันเจี้ยนลงลึก — one swipe, one step. Foes show the red squares they will strike after your next step: walk out, kill first, or lure one
 * into another's blow. The stairs open when the floor is quiet. A relic out of three on every floor; at a camp you may go home with
 * all the treasure, whoever falls keeps half.
 */
import { DT, seedOf, rnd, int, pick, emit } from './kit.js'
import { outfit, offerNow } from './outfit.js'

export const W = 7, H = 8, DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
export const KIND = {
  slime: { hp: 2, dmg: 1, gold: 8, pat: 'near' }, bat: { hp: 1, dmg: 1, gold: 8, pat: 'near', fast: true }, archer: { hp: 2, dmg: 1, gold: 14, pat: 'line' }, bomb: { hp: 2, dmg: 2, gold: 12, pat: 'burst' },
  golem: { hp: 4, dmg: 2, gold: 20, pat: 'wide' }, mage: { hp: 2, dmg: 1, gold: 18, pat: 'cross' }, boss: { hp: 8, dmg: 2, gold: 120, pat: 'boss' },
}
export const BOONS = {
  blade: { th: 'ดาบคม', d: 'ตีแรงขึ้น 1', e: '⚔️', max: 4 }, heart: { th: 'หัวใจใหญ่', d: 'หัวใจสูงสุด +1 และฟื้น 2', e: '❤' }, lunge: { th: 'พุ่งแทง', d: 'เดินเข้าไปหยุดติดศัตรู ได้แทงฟรี 1 ที', e: '🗡️', max: 2 },
  spin: { th: 'ฟันหมุน', d: 'ตีครั้งเดียว โดนทุกตัวที่ติดเรา', e: '🌀', max: 1 }, vamp: { th: 'ดื่มวิญญาณ', d: 'ล้มศัตรูครบ 4 ตัว ฟื้นหัวใจ 1', e: '💧', max: 2 }, boots: { th: 'รองเท้าเงียบ', d: 'เข้าชั้นใหม่ ศัตรูหลับ 2 ก้าว', e: 'g_boots', max: 3 },
  shield: { th: 'โล่ใบแรก', d: 'กันการโดนครั้งแรกของทุกชั้น', e: '🛡️', max: 2 }, push: { th: 'หมัดหนัก', d: 'ตีแล้วศัตรูกระเด็น ชนอะไรเจ็บเพิ่ม 1', e: 'hb_exercise', max: 1 }, thunder: { th: 'สายฟ้าตาม', d: 'ล้มศัตรู ฟ้าผ่าอีกตัว 1', e: '⚡', max: 3 },
  dash: { th: 'พลังไหล', d: 'ท่าพุ่งทะลุพร้อมไวขึ้น 1 ตัว', e: '💨', max: 2 }, gold: { th: 'ถุงใหญ่', d: 'สมบัติที่ได้ +30%', e: '💰', max: 4 }, thorn: { th: 'เกราะหนาม', d: 'ใครตีเรา โดนคืน 2', e: '🌵', max: 2 },
  whirl: { th: 'พายุดาบ', d: 'ฟันหมุนแรงขึ้น 1 และเหวี่ยงทุกตัวกระเด็น', e: 'ev_blade', max: 1, mix: ['spin', 'push'] }, storm: { th: 'พุ่งสายฟ้า', d: 'พุ่งทะลุแล้วฟ้าผ่าทุกตัวที่เหลือ 2', e: 'sk_storm', max: 1, mix: ['thunder', 'dash'] }, blood: { th: 'ราชันโลหิต', d: 'ดื่มวิญญาณไวขึ้น ฟื้นครั้งละ 2', e: 'ev_noble', max: 1, mix: ['vamp', 'heart'] }, keep: { th: 'ป้อมเดินได้', d: 'กันได้แล้วสะท้อนคืน 3 และโล่กลับมาทุก 8 ก้าว', e: 'rl_shield', max: 1, mix: ['shield', 'thorn'] },
  cblade: { th: 'ดาบต้องสาป', d: 'ตีแรงขึ้น 2 แต่หัวใจสูงสุด −1', e: 'gr_weapon3', max: 1, curse: true }, cgold: { th: 'เหรียญต้องสาป', d: 'สมบัติ +80% แต่ศัตรูเพิ่มชั้นละ 1 ตัว', e: '🪙', max: 1, curse: true },
}
/** rooms to choose from on the way down */
export const WAYS = { hall: { th: 'ห้องโถง', d: 'ห้องธรรมดา', e: 'it_lantern' }, vault: { th: 'ห้องสมบัติ', d: 'หีบเพิ่ม 2 ใบ แต่ศัตรูเพิ่ม 1 ตัว', e: '💰' }, spring: { th: 'น้ำพุศักดิ์สิทธิ์', d: 'ฟื้นหัวใจ 2 ไม่มีหีบ', e: '❤' }, nest: { th: 'รังศัตรู', d: 'ศัตรูเพิ่ม 2 ตัว ผ่านได้ของขวัญเพิ่มอีกอย่าง', e: '🥚' } }
const LANDS = ['mine', 'shadow', 'forest', 'volcano', 'snow', 'desert']
export const landOf = (f, s) => s?.map || LANDS[Math.floor((f - 1) / 5) % LANDS.length]
const has = (s, k) => s.boons[k] || 0, K = (x, y) => y * W + x, inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H
export const needOf = (s) => 5 - has(s, 'dash') - (s.kit?.wpn?.k === 'staff' ? 1 : 0)
const law = (s, k, d = 0) => s.law?.[k] ?? d, W1 = (s) => s.kit?.wpn?.k, EL = (s, e) => { const w = s.kit?.wpn; return !!w && (w.el === e || w.el2 === e) }
export const foeAt = (s, x, y) => s.foes.find((f) => f.hp > 0 && f.x === x && f.y === y)
const solid = (s, x, y) => !inside(x, y) || s.walls.includes(K(x, y))

/** opt.floors: out after that many (an activity) · opt.hard: starts deeper */
export function init(seed, opt = {}) { const s = { goal: opt.floors || 0, up: opt.hard || 0, hits: 0, rs: seedOf(seed), t: 0, ev: [], floor: 0, x: 3, y: 7, hp: 5, max: 5, loot: 0, kills: 0, drink: 0, glow: 0, gust: 0, power: 0, arm: false, turns: 0, walls: [], foes: [], items: [], stairs: null, open: false, guard: 0, boons: {}, offer: null, phase: 'hero', pt: 0, over: false, home: false, id: 1, env: null }; outfit(s, opt, BOONS, gain); s.max = Math.max(2, s.max + s.kit.life); s.hp = s.max; floor(s); return s }
function reach(s, x0, y0) { const D = Array(W * H).fill(-1), q = [[x0, y0]]; D[K(x0, y0)] = 0; while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of Object.values(DIR)) { const a = x + dx, b = y + dy; if (!solid(s, a, b) && D[K(a, b)] < 0) { D[K(a, b)] = D[K(x, y)] + 1; q.push([a, b]) } } } return D }
function floor(s) {
  s.floor++; const f = s.floor + s.up, boss = s.goal ? false : f % 5 === 0; s.x = 3; s.y = H - 1; s.foes = []; s.items = []; s.open = false; s.guard = has(s, 'shield'); s.sleep = has(s, 'boots') * 2 + (s.kit.calm ? 2 : 0) + (law(s, 'sleep')); s.env = null; s.envN = 0; const way = s.way; s.way = null; if (way === 'spring') heal(s, 2)
  let D; for (let tr = 0; tr < 40; tr++) { s.walls = []; const n = boss ? 4 : 5 + int(s, 6); for (let i = 0; i < n; i++) { const x = int(s, W), y = 1 + int(s, H - 3); if (!s.walls.includes(K(x, y))) s.walls.push(K(x, y)) } D = reach(s, s.x, s.y); if (D.filter((d) => d < 0).length === s.walls.length) break }
  s.stairs = { x: int(s, W), y: 0 }; const free = () => { for (let i = 0; i < 200; i++) { const x = int(s, W), y = int(s, H - 3); if (!solid(s, x, y) && !foeAt(s, x, y) && !(x === s.stairs.x && y === 0) && !s.items.some((q) => q.x === x && q.y === y) && Math.abs(x - s.x) + Math.abs(y - s.y) > 3) return { x, y } } return null }
  const up = Math.floor((f - 1) / 4), add = (k) => { const p = k === 'boss' ? { x: 3, y: 2 } : free(); if (!p) return; if (k === 'boss') s.walls = s.walls.filter((w) => w !== K(3, 2)); const b = KIND[k], hp = b.hp + (k === 'boss' ? up * 3 : Math.floor(up * (b.hp > 3 ? 1.5 : 0.8))); s.foes.push({ id: s.id++, k, ...p, hp, max: hp, dmg: b.dmg + (f > 14 ? 1 : 0), aim: null, rest: 0, n: 0 }) }
  if (boss) add('boss'); const pool = ['slime', 'slime', 'bat', ...(f > 1 ? ['archer'] : []), ...(f > 2 ? ['bomb', 'archer'] : []), ...(f > 3 ? ['golem', 'bat'] : []), ...(f > 5 ? ['mage', 'golem'] : []), ...(f > 8 ? ['mage', 'bomb'] : [])]; for (let i = 0; i < (boss ? 1 + Math.floor(f / 10) : Math.min(8, 2 + Math.floor(f * 0.45) + (way === 'vault' ? 1 : way === 'nest' ? 2 : 0) + has(s, 'cgold'))); i++) add(pick(s, pool))
  const put = (k) => { const p = free(); if (p) s.items.push({ id: s.id++, k, ...p }) }; if (way !== 'spring') put('chest'); if (way === 'vault') { put('chest'); put('chest') } s.nest = way === 'nest'; if (rnd(s) < (s.hp < 3 ? 0.7 : 0.28)) put('heart'); if (f > 1 && rnd(s) < 0.45) put('spike'); if (f > 4 && rnd(s) < 0.6) put('spike')
  s.phase = 'hero'; s.pt = 0; emit(s, 'floor', { n: s.floor, boss, land: landOf(s.floor, s) })
}
const loot = (s, n) => { const v = Math.round(n * (1 + (s.floor - 1) * 0.15) * (1 + 0.3 * has(s, 'gold') + 0.8 * has(s, 'cgold'))); s.loot += v; return v }
function hurt(s, f, n, by = 'hero') {
  if (f.hp <= 0) return; if (by === 'hero') { if (EL(s, 'fire')) f.burn = 1; if (EL(s, 'ice') && f.k !== 'boss' && rnd(s) < 0.45) { f.rest = Math.max(f.rest, 1); f.aim = null } } f.hp -= n; emit(s, 'hurt', { x: f.x, y: f.y, n, id: f.id, by }); if (f.hp > 0) return
  f.hp = 0; f.aim = null; s.kills++; const g = loot(s, KIND[f.k].gold * (by === 'foe' ? 1.5 : 1)); s.power = Math.min(needOf(s), s.power + 1); emit(s, 'kill', { x: f.x, y: f.y, who: f.k, id: f.id, g, by })
  if (has(s, 'vamp') && ++s.drink >= 5 - has(s, 'vamp') - has(s, 'blood')) { s.drink = 0; heal(s, 1 + has(s, 'blood')) } if (EL(s, 'light') && ++s.glow >= 6) { s.glow = 0; heal(s, 1) } if (by === 'env') s.lured = (s.lured || 0) + 1; if (by === 'foe') s.lured = (s.lured || 0) + 1; if (f.k === 'bomb' && by !== 'self') burst(s, f)
  if (has(s, 'thunder') && by !== 'bolt') { const l = s.foes.filter((q) => q.hp > 0); if (l.length) { const q = pick(s, l); emit(s, 'bolt', { x: q.x, y: q.y }); hurt(s, q, has(s, 'thunder'), 'bolt') } }
  if (!s.open && s.foes.every((q) => q.hp <= 0)) { s.open = true; emit(s, 'open', { x: s.stairs.x, y: s.stairs.y }) }
}
function heal(s, n) { const a = s.hp; s.hp = Math.min(s.max, s.hp + n); if (s.hp > a) emit(s, 'heal', { x: s.x, y: s.y, n: s.hp - a }) }
function harm(s, n, f, why) { if (s.over) return; if (s.guard > 0) { s.guard--; emit(s, 'block', { x: s.x, y: s.y }); if (f && has(s, 'keep')) hurt(s, f, 3, 'thorn'); return } s.hp -= n; s.hits++; emit(s, 'harm', { x: s.x, y: s.y, n, why }); if (f && has(s, 'thorn')) hurt(s, f, 2 * has(s, 'thorn'), 'thorn'); if (s.hp <= 0) { s.hp = 0; s.over = true; s.kept = Math.round(s.loot / 2); emit(s, 'over') } }
function burst(s, f) { emit(s, 'burst', { x: f.x, y: f.y }); if (Math.max(Math.abs(s.x - f.x), Math.abs(s.y - f.y)) <= 1) harm(s, f.dmg, null, 'bomb'); for (const q of s.foes) if (q !== f && q.hp > 0 && Math.max(Math.abs(q.x - f.x), Math.abs(q.y - f.y)) <= 1) hurt(s, q, 3, 'foe') }
/** the strength of one blow: whole hearts, the rest is a chance */
export function hitOf(s) { const v = (1 + has(s, 'blade') + 2 * has(s, 'cblade') + (W1(s) === 'hammer' ? 1 : 0)) * s.P, n = Math.floor(v); return n + (rnd(s) < v - n ? 1 : 0) }
function strike(s, f, dx, dy) {
  emit(s, 'slash', { x: s.x, y: s.y, dx, dy }); const l = has(s, 'spin') ? s.foes.filter((q) => q.hp > 0 && Math.max(Math.abs(q.x - s.x), Math.abs(q.y - s.y)) <= 1) : [f]
  if (W1(s) === 'spear') { const b = foeAt(s, f.x + dx, f.y + dy); if (b && !l.includes(b)) l.push(b) }
  for (const q of l) { const atk = hitOf(s) + has(s, 'whirl'); if (W1(s) === 'twin') { const a = Math.max(1, Math.ceil(atk / 2)); hurt(s, q, a); if (q.hp > 0) hurt(s, q, Math.max(1, atk - a + (rnd(s) < 0.5 ? 1 : 0))) } else hurt(s, q, atk); if (EL(s, 'bolt') && rnd(s) < 0.3) { const o = s.foes.filter((z) => z.hp > 0 && z !== q); if (o.length) { const z = pick(s, o); emit(s, 'bolt', { x: z.x, y: z.y }); hurt(s, z, 1, 'bolt') } } if ((has(s, 'push') || has(s, 'whirl') || W1(s) === 'hammer') && q.hp > 0 && q.k !== 'boss') { const a = q.x + Math.sign(q.x - s.x), b = q.y + Math.sign(q.y - s.y), o = foeAt(s, a, b), at = s.env?.a.some(([x, y]) => x === a && y === b); void at; if (solid(s, a, b) || o) { hurt(s, q, 1); if (o) hurt(s, o, 1) } else { q.x = a; q.y = b; q.aim = null; q.rest = 1 } } }
}
export function act(s, d) {
  if (s.phase !== 'hero' || s.over) return false
  if (d !== 'wait') {
    const [dx, dy] = DIR[d]; if (s.arm) { let x = s.x, y = s.y, n = 0; const hit = []; while (!solid(s, x + dx, y + dy)) { x += dx; y += dy; const f = foeAt(s, x, y); if (f) hit.push(f); n++ } if (!n) return false; while (foeAt(s, x, y) && !(x === s.x && y === s.y) && foeAt(s, x, y).k === 'boss') { x -= dx; y -= dy } s.arm = false; s.power = 0; emit(s, 'dash', { x: s.x, y: s.y, tx: x, ty: y }); for (const f of hit) hurt(s, f, Math.round((3 + has(s, 'blade') * 2 + (W1(s) === 'staff' ? 2 : 0)) * s.P)); if (has(s, 'storm')) for (const f of s.foes.filter((q) => q.hp > 0 && !hit.includes(q))) { emit(s, 'bolt', { x: f.x, y: f.y }); hurt(s, f, 2, 'bolt') } let k = 0; while (foeAt(s, x, y) && k++ < 9) { x -= dx; y -= dy } s.x = x; s.y = y }
    else { const x = s.x + dx, y = s.y + dy, f = foeAt(s, x, y); if (f) strike(s, f, dx, dy); else if (solid(s, x, y)) { emit(s, 'bump', { dx, dy }); return false } else if (W1(s) === 'spear' && foeAt(s, x + dx, y + dy)) strike(s, foeAt(s, x + dx, y + dy), dx, dy); else { s.x = x; s.y = y; emit(s, 'step', { x, y }); if (EL(s, 'wind') && ++s.gust >= 4) { s.gust = 0; s.power = Math.min(needOf(s), s.power + 1) } const q = foeAt(s, x + dx, y + dy); if (has(s, 'lunge') && q) { emit(s, 'slash', { x, y, dx, dy }); hurt(s, q, has(s, 'lunge')) } } }
  } else emit(s, 'wait', { x: s.x, y: s.y })
  s.turns++; if (has(s, 'keep') && s.turns % 8 === 0) s.guard = Math.max(1, s.guard); const it = s.items.find((q) => q.x === s.x && q.y === s.y); if (it) { if (it.k === 'spike') { harm(s, 1, null, 'spike') } else { s.items = s.items.filter((q) => q !== it); if (it.k === 'heart') heal(s, 1); else { const g = loot(s, 30 + int(s, 20)); emit(s, 'chest', { x: s.x, y: s.y, g }) } } }
  if (s.over) return true
  if (s.open && s.x === s.stairs.x && s.y === s.stairs.y) { s.phase = 'down'; s.pt = 0; emit(s, 'down'); return true } s.phase = 'foe'; s.pt = 0; return true
}
/** the squares a foe would strike from here, or null when it has nothing in reach */
function aimOf(s, f) {
  const dx = s.x - f.x, dy = s.y - f.y, near = Math.abs(dx) + Math.abs(dy) === 1, o = [], add = (x, y) => { if (inside(x, y) && !s.walls.includes(K(x, y))) o.push([x, y]) }, line = (a, b, n = 9) => { let x = f.x + a, y = f.y + b; while (n-- > 0 && !solid(s, x, y)) { o.push([x, y]); x += a; y += b } }, p = KIND[f.k].pat
  if (p === 'near') { if (!near) return null; add(s.x, s.y) }
  else if (p === 'line') { if (dx && dy) return null; const a = Math.sign(dx), b = Math.sign(dy); line(a, b, 5); if (!o.some(([x, y]) => x === s.x && y === s.y)) return null }
  else if (p === 'burst') { if (Math.max(Math.abs(dx), Math.abs(dy)) > 1) return null; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (a || b) add(f.x + a, f.y + b) }
  else if (p === 'wide') { if (!near) return null; for (let i = -1; i < 2; i++) add(f.x + (dx || i), f.y + (dy || i)) }
  else if (p === 'cross') { if (Math.abs(dx) + Math.abs(dy) > 5) return null; add(s.x, s.y); for (const a of [-1, 1]) for (const b of [-1, 1]) add(s.x + a, s.y + b); return o.filter(([x, y]) => x !== f.x || y !== f.y) }
  else { const m = f.n % 3; f.n++; if (m === 0) { for (const [a, b] of Object.values(DIR)) line(a, b) } else if (m === 1) { for (let a = -2; a < 3; a++) { add(s.x + a, s.y + a); if (a) add(s.x + a, s.y - a) } return o.filter(([x, y]) => x !== f.x || y !== f.y) } else { const e = (s.x + s.y) % 2; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x + y) % 2 === e && Math.abs(x - f.x) + Math.abs(y - f.y) < 6) add(x, y) } }
  return o
}
/** what the land itself throws: shown one step before, hits everybody, so foes can be lured into it */
const ENV = {
  rubble: (s) => { const o = [[s.x, s.y]]; for (let i = 0; i < 5; i++) o.push([int(s, W), int(s, H)]); return o }, row: (s) => { const y = s.y; return Array.from({ length: W }, (_, x) => [x, y]) }, column: (s) => { const o = []; for (const x of [s.x, (s.x + 3) % W]) for (let y = 0; y < H; y++) o.push([x, y]); return o },
  cloud: (s) => { const x = Math.min(W - 2, s.x), y = Math.min(H - 2, s.y); return [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] }, cross: (s) => { const o = [[s.x, s.y]]; for (let i = 1; i < W; i++) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) o.push([s.x + a * i, s.y + b * i]); return o }, ring: (s) => { const o = []; for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) if (Math.max(Math.abs(a), Math.abs(b)) === 2) o.push([s.x + a, s.y + b]); return o },
}
function land(s) {
  const k = law(s, 'env', null); if (!k) return
  if (s.env) { const A = s.env.a; s.env = null; emit(s, 'env', { a: A, t: k }); for (const q of s.foes) if (q.hp > 0 && A.some(([x, y]) => x === q.x && y === q.y)) hurt(s, q, 2, 'env'); if (A.some(([x, y]) => x === s.x && y === s.y)) harm(s, 1, null, 'env'); return }
  if (++s.envN % law(s, 'every', 6) === 0) { s.env = { a: ENV[k](s).filter(([x, y], i, l) => inside(x, y) && !s.walls.includes(K(x, y)) && l.findIndex(([a, b]) => a === x && b === y) === i) }; emit(s, 'envaim') }
}
function foes(s) {
  land(s); if (s.over) return; for (const f of s.foes) if (f.hp > 0 && f.burn) { f.burn = 0; hurt(s, f, 1, 'burn') }
  // first every blow shown before falls, then the others think
  for (const f of s.foes) { if (f.hp <= 0 || !f.aim) continue; const A = f.aim; f.aim = null; f.rest = 1; emit(s, 'blow', { x: f.x, y: f.y, id: f.id, who: f.k, a: A }); if (f.k === 'bomb') { f.hp = 0; s.kills++; s.power = Math.min(needOf(s), s.power + 1); emit(s, 'kill', { x: f.x, y: f.y, who: 'bomb', id: f.id, g: 0 }); burst(s, f); if (!s.open && s.foes.every((q) => q.hp <= 0)) { s.open = true; emit(s, 'open', { x: s.stairs.x, y: s.stairs.y }) } if (s.over) return; continue } if (A.some(([x, y]) => x === s.x && y === s.y)) harm(s, f.dmg, f, f.k); for (const q of s.foes) if (q !== f && q.hp > 0 && A.some(([x, y]) => x === q.x && y === q.y)) hurt(s, q, f.dmg, 'foe'); if (s.over) return }
  if (s.sleep > 0) { s.sleep--; return }
  const D = reach(s, s.x, s.y)
  for (const f of s.foes) {
    if (f.hp <= 0 || f.aim) continue; if (f.rest > 0) { f.rest--; continue } if ((f.aim = aimOf(s, f))) { emit(s, 'aim', { x: f.x, y: f.y, id: f.id }); continue } if (f.k === 'boss') continue
    for (let n = KIND[f.k].fast ? 2 : 1; n > 0; n--) { if (Math.abs(f.x - s.x) + Math.abs(f.y - s.y) === 1) break; const l = Object.values(DIR).map(([a, b]) => [f.x + a, f.y + b]).filter(([x, y]) => !solid(s, x, y) && !foeAt(s, x, y) && !(x === s.x && y === s.y)); if (!l.length) break; const want = f.k === 'archer' || f.k === 'mage' ? 3 : 0; l.sort((a, b) => Math.abs(D[K(...a)] - want) - Math.abs(D[K(...b)] - want)); const c = KIND[f.k].fast && rnd(s) < 0.3 ? pick(s, l) : l[0]; if (want && Math.abs(D[K(...c)] - want) >= Math.abs(D[K(f.x, f.y)] - want)) break; f.x = c[0]; f.y = c[1] }
  }
}
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); emit(s, 'boon', { b: k }); if (s.nest) { s.nest = false; offerNow(s, BOONS); return } s.offer = null; s.phase = 'fork'; const l = ['vault', 'spring', 'nest']; l.splice(int(s, 3), 1); s.ways = ['hall', ...l] }
function gain(s, k) { s.boons[k] = has(s, k) + 1; if (k === 'heart') { s.max++; heal(s, 2) } if (k === 'cblade') { s.max = Math.max(1, s.max - 1); s.hp = Math.min(s.hp, s.max) } }
export function chooseWay(s, i) { if (s.phase !== 'fork' || !s.ways?.[i]) return; s.way = s.ways[i]; s.ways = null; emit(s, 'way', { w: s.way }); floor(s) }
/** at a camp (every third floor): home with everything */
export const camp = (s) => s.floor % 3 === 0
export function leave(s) { if (s.phase !== 'pick') return; s.home = true; s.kept = s.loot; s.over = true; s.phase = 'end'; emit(s, 'home') }
export function step(s, dt = DT) {
  if (s.over || s.phase === 'pick' || s.phase === 'fork') return; s.t += dt; s.pt += dt
  if (s.phase === 'foe' && s.pt > 0.13) { foes(s); s.foes = s.foes.filter((f) => f.hp > 0); s.phase = 'hero'; s.pt = 0 }
  if (s.phase === 'down' && s.pt > 0.55) { if (s.goal && s.floor >= s.goal) { s.won = s.home = s.over = true; s.kept = s.loot; s.phase = 'end'; emit(s, 'won'); return } offerNow(s, BOONS) }
}
/** a careful walker for tests: looks one step ahead */
export function bot(s, skill = 1) {
  if (s.phase === 'fork') { chooseWay(s, s.hp < s.max * 0.6 && s.ways.includes('spring') ? s.ways.indexOf('spring') : 0); return } if (s.phase !== 'hero') return; const danger = (x, y) => s.env?.a.some(([a, b]) => a === x && b === y) || s.foes.some((f) => f.hp > 0 && f.aim?.some(([a, b]) => a === x && b === y)) || s.items.some((q) => q.k === 'spike' && q.x === x && q.y === y), D = reach(s, s.x, s.y); if (s.power >= needOf(s)) s.arm = true
  const goal = s.open ? [s.stairs] : s.foes, G = goal.map((g) => reach(s, g.x, g.y)); let best = null
  for (const d of [...Object.keys(DIR), 'wait']) { const [dx, dy] = DIR[d] || [0, 0], x = s.x + dx, y = s.y + dy; if (solid(s, x, y)) continue; const f = foeAt(s, x, y), sx = f ? s.x : x, sy = f ? s.y : y; let v = -Math.min(...G.map((g) => (g[K(sx, sy)] < 0 ? 99 : g[K(sx, sy)]))); if (f) { const n = 1 + has(s, 'blade'); v += 3 + (f.hp <= n ? 6 : 0) } if (rnd(s) < skill && danger(sx, sy) && !(f && f.hp <= 1 + has(s, 'blade') && f.aim)) v -= 12; v += rnd(s) * 0.5; if (!best || v > best[0]) best = [v, d] } void D; act(s, best[1])
}
