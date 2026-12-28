/**
 * ตีดาบแล้วฟัน — choose a weapon and a metal, then hammer along the whole blade: an even blade is sharp, one spot beaten too often
 * cracks. Then cut what is thrown: a number shows how hard a thing is, an arrow how it wants to be cut. Every weapon cuts in its own
 * way: the sword follows the finger, the spear runs through in a line, the hammer smashes where he taps, twin blades cut on both
 * sides. The last job of a stage (every fourth without an end) is a beast in armour: take off the plates, then strike the heart.
 *
 * Round three (owner 26 Dec 2026): the iron is heated with a bellows first (a hotter lump may be struck more often; leaving it out is
 * a middling heat, never a loss), the blade is quenched in oil, ice water or storm water and takes that power into the cutting, it is
 * held up and gets a name, a full gauge gives the BLADE RUSH, one job of four is of another kind (great logs to be cut at the signal,
 * a bamboo row for one long stroke, a wall of four layers) and the beast strikes back: swipe against its red line.
 *
 * Big round (28 Dec 2026): where he hammers most gives the blade its form, and the form cuts in its own way (SHAPE).
 */
import { DT, clamp, seedOf, rnd, between, int, pick, emit } from './kit.js'
import { outfit, offerNow } from './outfit.js'

export const W = 100, H = 160, HEAT = 9
export const THINGS = [
  { k: 'dc_bamboo', h: 1, r: 9 }, { k: 'dc_haybale', h: 1, r: 9 }, { k: 'pr_vegbasket', h: 1, r: 8.5 }, { k: 'dw_n_stump', h: 2, r: 9.5 }, { k: 'dw_jar', h: 2, r: 8.5 }, { k: 'dw_crate', h: 3, r: 9.5 }, { k: 'sg_wall3', h: 3, r: 10 },
  { k: 'tk_column', h: 4, r: 10 }, { k: 'dw_icerock', h: 5, r: 10 }, { k: 'dw_boulder', h: 6, r: 10 }, { k: 'dw_crystal', h: 7, r: 9.5 }, { k: 'dw_tiderock', h: 8, r: 10 }, { k: 'camp_anvil', h: 10, r: 10.5 }, { k: 'item_gold', h: 12, r: 9 },
]
export const BOONS = {
  zone: { th: 'Steady Hand', d: 'ช่องทองบนทั่งกว้างขึ้น 25%', e: '🎯', max: 3 }, cool: { th: 'Fine Steel', d: 'โอกาสร้าวลดลง 30%', e: '🧊', max: 3 }, life: { th: 'Blade Repair', d: 'ใบดาบ +1', e: '❤' }, edge: { th: 'Whetstone', d: 'คมเริ่มต้น +1 ทุกงาน', e: 'sk_slash', max: 5 },
  long: { th: 'Long Blade', d: 'รอยฟันกว้างขึ้น', e: '⚔️', max: 3 }, slow: { th: 'Cool Head', d: 'ของที่โยนมาช้าลง 9%', e: '⏳', max: 3 }, gold: { th: 'Good Pay', d: 'คะแนนทุกอย่าง +25%', e: '💰' }, polish: { th: 'Blade Oil', d: 'เริ่มงานใหม่โดยมีคมเดิมติดมาบ้าง', e: '💧', max: 3 },
  guard: { th: 'Thick Gloves', d: 'ระเบิดลูกแรกของทุกงาน ไม่เป็นไร', e: '🧤', max: 1 }, swift: { th: 'Sweep Cut', d: 'ฟันหลายชิ้นในครั้งเดียว โบนัสเพิ่ม 2 เท่า', e: '🌀', max: 3 },
  moon: { th: 'Blade Wave', d: 'ฟันได้ 3 ชิ้นในครั้งเดียว คลื่นตัดของที่ตัดได้ทั้งจอ', e: 'pl_moon', max: 1, mix: ['long', 'swift'] }, ember: { th: 'Eternal Edge', d: 'ทุกงานเริ่มด้วยคมหนึ่งในสามของที่ต้องใช้', e: 'mat_star', max: 1, mix: ['edge', 'polish'] }, hand: { th: 'Divine Hand', d: 'ตีเข้าจังหวะพอดี เหล็กไม่มีวันร้าว', e: 'ev_blade', max: 1, mix: ['zone', 'cool'] },
}
const law = (s, k, d = 0) => s.law?.[k] ?? d
const has = (s, k) => s.boons[k] || 0
/** how each weapon cuts; soft = how much harder things may be than the blade is sharp */
export const WP = {
  sword: { th: 'ดาบ', d: 'ฟันตามรอยนิ้ว คล่องที่สุด', e: 'gr_weapon1', soft: 0 }, spear: { th: 'หอก', d: 'ปัดแล้วหอกพุ่งต่อไปข้างหน้า แทงทะลุทั้งแนว', e: '🔱', soft: 0.5 },
  hammer: { th: 'ค้อนศึก', d: 'แตะเพื่อทุบเป็นวง ไม่สนทิศลูกศร', e: '🔨', soft: 1.5 }, twin: { th: 'ดาบคู่', d: 'ฟันสองรอยพร้อมกัน แต่คมน้อยลง 1', e: '⚔️', soft: -1 },
}
export const METAL = { copper: { th: 'ทองแดง', d: 'ตีง่าย ร้าวยาก', c: '#f59e0b', g: 0.85, risk: 0.45, base: 1 }, iron: { th: 'เหล็ก', d: 'กลาง ๆ', c: '#cbd5e1', g: 1, risk: 1, base: 0.5 }, star: { th: 'เหล็กดาวตก', d: 'คมมาก แต่ร้าวง่าย', c: '#a78bfa', g: 1.35, risk: 1.7, base: 0 } }
export const SEGS = 5, FULL = 3, WAYS = WP
/** the form of the blade, read from the five parts between grip and point; seg = how it looks when it is finished */
export const SHAPE = {
  even: { th: 'Straight', d: 'เกจ BLADE RUSH เต็มไวขึ้น', seg: [3, 3, 3, 3, 3] }, tip: { th: 'Crescent', d: 'ปลายกว้าง รอยฟันกินพื้นที่มากขึ้น', seg: [1.6, 1.9, 2.4, 3.6, 4] },
  root: { th: 'Cleaver', d: 'โคนหนา ฟันของแข็งขึ้นได้อีก 1 ขั้น', seg: [4, 3.7, 2.5, 1.9, 1.6] }, mid: { th: 'Leaf', d: 'กลางป่อง ของลอยช้าลง มีเวลาเล็ง', seg: [1.7, 2.7, 4.2, 2.7, 1.7] },
}
export function shapeOf(s) { const [a, b, m, c, d] = s.seg, r = (a + b) / 2, t = (c + d) / 2; return t - r > 0.55 ? 'tip' : r - t > 0.55 ? 'root' : m - Math.max(r, t) > 0.75 ? 'mid' : 'even' }
const form = (s, k) => s.part === 'cut' && s.blade?.shape === k
const padOf = (s) => 1 + 2.2 * has(s, 'long') + (form(s, 'tip') ? 2.6 : 0)
/** the three baths and what the blade does afterwards */
export const BATH = {
  fire: { th: 'น้ำมันเดือด', d: 'ไฟลามไปติดของข้าง ๆ', c: '#fb923c', e: '🔥', n: ['เพลิงอรุณ', 'ตะวันแดง', 'หงส์ไฟ', 'ถ่านคุ'] }, frost: { th: 'น้ำแข็งละลาย', d: 'ฟันแล้วทุกอย่างช้าลงครู่หนึ่ง', c: '#67e8f9', e: '❄️', n: ['หิมะแรก', 'จันทร์หนาว', 'ลมเหนือ', 'น้ำค้างแข็ง'] },
  bolt: { th: 'น้ำฝนพายุ', d: 'ทุก 3 ชิ้น สายฟ้ากระโดดไปฟันอีกชิ้น', c: '#c4b5fd', e: '⚡', n: ['เมฆคำราม', 'ฟ้าผ่ากลางวัน', 'พายุฤดูร้อน', 'อสนีบาต'] },
}
const FAME = ['ไร้เทียมทาน', 'พันปี', 'ผู้พิทักษ์', 'แห่งตำนาน']
/** the rounds that are not a throwing match */
export const ROUNDS = { log: { th: 'ONE CUT', d: 'รอสัญญาณ แล้วฟันครั้งเดียว' }, row: { th: 'BAMBOO ROW', d: 'ลากครั้งเดียวผ่านทุกวงเขียว' }, wall: { th: 'BREAK THE WALL', d: 'ฟันตามลูกศร ให้ทะลุ 3 ชั้น' } }
export const LAYERS = [{ k: 'straw', th: 'ฟาง', hp: 1.6 }, { k: 'wood', th: 'ไม้', hp: 2.4 }, { k: 'stone', th: 'หิน', hp: 3.2 }, { k: 'metal', th: 'เหล็ก', hp: 4 }]
export const RUSH = 3.4
const BOSS = { meadow: 'king_slime', forest: 'ent', mine: 'iron_golem', swamp: 'turtle_s', desert: 'sand_golem', snow: 'frost_knight', volcano: 'magma_golem', shadow: 'death_knight' }
/** opt.jobs: that many jobs (an activity) · opt.hard: harder things from the start · opt.wp: the weapon is already chosen */
export function init(seed, opt = {}) { const s = { goal: opt.jobs || 0, up: opt.jobs ? 3 + (opt.hard || 0) * 2 : 0, rs: seedOf(seed), t: 0, ev: [], job: 0, life: 5, max: 5, sharp: 1, score: 0, cuts: 0, best: 0, strikes: 0, things: [], queue: [], done: 0, quota: 0, swipe: 0, boons: {}, offer: null, phase: 'play', part: 'forge', pt: 0, over: false, id: 1, metal: 'iron', wp: WP[opt.wp] ? opt.wp : 'sword', el: null, rush: 0, rushT: 0, chill: 0, zap: 0, made: [], parries: 0, rushes: 0, spn: 0, fixed: !!WP[opt.wp], seg: [0, 0, 0, 0, 0] }; outfit(s, opt, BOONS, gain); s.tb = opt.bench || {}; s.cracks = 0; s.life = s.max = Math.max(2, s.max + s.kit.life + (s.tb.life || 0)); if (opt.up != null) s.up = opt.up; forge(s); return s }
const bossJob = (s) => (s.goal ? s.goal > 1 && s.job === s.goal : s.job % 4 === 0)
function forge(s) {
  s.job++; s.part = 'heat'; s.pt = 0; s.fire = 0.34; s.hot = 1; s.sp = null; s.rushT = 0; s.heat = HEAT + 2 + (s.tb.heat || 0) + law(s, 'heat'); s.n = 0; s.m = 0; s.dir = 1; s.seg = Array(SEGS).fill(0); s.even = 0; s.boss = null; s.shield = has(s, 'guard'); s.want = wantOf(s); s.base = (s.tb.sharp || 0) + has(s, 'edge') + (has(s, 'ember') ? s.want * 0.35 : 0) + Math.min(s.want * 0.35, (s.keep || 0) * 0.12 * has(s, 'polish')); s.sharp = sharpOf(s); s.beast = bossJob(s); s.kind = kindOf(s); s.wish = Object.keys(WP)[int(s, 4)]
  if (!s.fixed) { const l = Object.keys(WP).filter((k) => k !== s.wish), o = [s.wish]; while (o.length < 3) o.push(l.splice(int(s, l.length), 1)[0]); s.ways = o; s.phase = 'fork'; emit(s, 'fork') } emit(s, 'forge', { n: s.job })
}
/** the second job of a stage is of another kind; without an end the third as well, later on */
function kindOf(s) { if (s.beast) return 'beast'; const j = s.goal ? (s.goal > 2 && s.job === 2 ? 2 : 0) : s.job % 4; if (!(j === 2 || (j === 3 && s.job > 4))) return 'toss'; if (!s.order || s.spn % 3 === 0) { const l = Object.keys(ROUNDS); s.order = []; while (l.length) s.order.push(l.splice(int(s, l.length), 1)[0]) } return s.order[s.spn++ % 3] }
/** the bellows: every push makes the fire hotter; past white it flares up and falls back */
export function pump(s) { if (s.phase !== 'play' || s.part !== 'heat' || s.pt < 0.05) return false; s.fire += 0.15; if (s.fire > 1.04) { s.fire = 0.58; emit(s, 'flare') } else emit(s, 'pump', { f: s.fire }); return true }
export const heatOf = (f) => (f >= 0.86 ? 3 : f >= 0.62 ? 2 : 1)
/** out of the fire and onto the anvil; whoever does not care for the bellows gets a middling heat */
export function take(s) { if (s.phase !== 'play' || s.part !== 'heat') return false; s.hot = heatOf(s.fire); s.heat += s.hot - 1; s.part = 'forge'; s.pt = 0; emit(s, 'ready', { q: s.hot }); return true }
export function chooseWay(s, i) { if (s.phase !== 'fork' || !s.ways?.[i]) return; s.wp = s.ways[i]; s.ways = null; s.phase = 'play'; emit(s, 'way', { k: s.wp, wish: s.wp === s.wish }) }
/** before the first blow he may still change the metal */
export function setMetal(s, k) { if ((s.part !== 'forge' && s.part !== 'heat') || s.n || !METAL[k] || s.phase !== 'play') return false; s.metal = k; s.sharp = sharpOf(s); emit(s, 'metal', { m: k }); return true }
/** how sharp the blade should be to do this job in comfort */
export const wantOf = (s) => Math.min(11, 1 + Math.floor((s.job + s.up) * 0.75))
export const zoneW = (s) => 0.14 * (1 + (s.tb?.zone || 0)) * (s.hot > 2 ? 1.1 : 1) * (1 + 0.25 * has(s, 'zone')) * 0.965 ** s.n
export const speedOf = (s) => (law(s, 'swing', 0) + 0.5 + s.n * 0.045 + Math.min(0.3, s.job * 0.02)) * (1 - (s.tb?.swing || 0))
/** the blade = what each part has been given; a part without a blow makes the whole blade weak */
function sharpOf(s) { const M = METAL[s.metal], sum = s.seg.reduce((a, x) => a + x, 0), low = Math.min(...s.seg); return Math.round(Math.max(1, 0.9 + M.base + s.base + sum * 0.1 * M.g * s.P * s.want * 0.8 + (low >= 1 ? 0.5 : 0) + (low >= 2 ? 1 : 0)) * 10) / 10 }
export const segAt = (m) => clamp(Math.floor(m * SEGS), 0, SEGS - 1)
/** the danger of the next blow on a part: beaten parts are thin */
export const riskOf = (s, i = segAt(s.m)) => Math.min(0.9, (Math.max(0, s.n - 4) * 0.012 + Math.max(0, s.seg[i] - 1.4) ** 1.7 * 0.16) * METAL[s.metal].risk) * 0.7 ** has(s, 'cool')
export function strike(s) {
  if (s.phase !== 'play' || s.part !== 'forge' || s.pt < 0.18 || s.heat <= 0) return null
  const i = segAt(s.m), c = (i + 0.5) / SEGS, w = zoneW(s), d = Math.abs(s.m - c), q = d < w * 0.24 ? 2 : d < w * 0.5 ? 1 : 0, risk = riskOf(s, i) * (q === 2 ? 0.5 : q ? 1 : 1.6) + (q ? 0 : 0.03); s.n++; s.strikes++; s.heat--; s.pt = 0
  if (!(q === 2 && has(s, 'hand')) && rnd(s) < risk) { s.cracks++; s.seg[i] = Math.max(0, s.seg[i] - 1.5); s.sharp = sharpOf(s); emit(s, 'crack', { x: c, i }); chip(s, 'crack'); if (!s.over && s.heat <= 0) { s.part = 'bath'; s.pt = 0 } return 'crack' }
  const was = s.sharp, g = q === 2 ? 1 : q ? 0.62 : 0.22; if (q === 2) s.gold = (s.gold || 0) + 1; s.seg[i] = Math.min(FULL, s.seg[i] + g); s.sharp = sharpOf(s); const low = Math.min(...s.seg), e = low >= 2 ? 2 : low >= 1 ? 1 : 0; emit(s, 'strike', { q, i, x: c, g: Math.round((s.sharp - was) * 10) / 10 }); if (e > s.even) { s.even = e; if (e === 2) s.evens = (s.evens || 0) + 1; emit(s, 'even', { n: e }) } if (s.heat <= 0) { s.part = 'bath'; s.pt = 0; emit(s, 'cold') } return q
}
export function quench(s) { if (s.phase !== 'play' || s.part !== 'forge' || s.n < 1) return false; s.part = 'bath'; s.pt = 0; emit(s, 'quench'); return true }
/** into one of the baths; nobody has to choose: the one of last time is taken after a while */
export function dip(s, el) { if (s.phase !== 'play' || s.part !== 'bath' || !BATH[el]) return false; s.el = el; s.part = 'quench'; s.pt = 0; emit(s, 'dip', { el }); return true }
/** how good it became, and its name */
export const gradeBlade = (s) => { const r = s.sharp / Math.max(1, s.want), e = Math.min(...s.seg); return r >= 1.25 && e >= 2 ? 'S' : r >= 1.12 ? 'A' : r >= 0.95 ? 'B' : r >= 0.75 ? 'C' : 'D' }
function reveal(s) { const g = gradeBlade(s), B = BATH[s.el]; s.part = 'reveal'; s.pt = 0; s.blade = { shape: shapeOf(s), wp: s.wp, m: s.metal, el: s.el, g, sharp: s.sharp, th: `${WP[s.wp].th}${pick(s, B.n)}${g === 'S' || g === 'A' ? pick(s, FAME) : ''}` }; s.made.push(s.blade); emit(s, 'reveal', { g }) }
export function skip(s) { if (s.phase === 'play' && s.part === 'reveal' && s.pt > 0.3) { toss(s); return true } return false }
function chip(s, why) { s.life--; s.combo = 0; emit(s, 'chip', { why }); if (s.life <= 0) { s.life = 0; s.over = true; emit(s, 'over') } }
/** what the weapon in hand can go through */
export const powerOf = (s) => Math.round((s.sharp + WP[s.wp].soft + (form(s, 'root') ? 1 : 0)) * 10) / 10
/** the gauge is full: for a few seconds everything is slow and every stroke sends a wave across the field */
export function rush(s) { if (s.phase !== 'play' || s.part !== 'cut' || s.over || s.rush < 1) return false; s.rush = 0; s.rushT = RUSH; s.rushes++; emit(s, 'rush'); return true }
const fuel = (s, n) => { if (s.rushT > 0) return; const w = s.rush; s.rush = Math.min(1, s.rush + n * (form(s, 'even') ? 1.25 : 1)); if (w < 1 && s.rush >= 1) emit(s, 'full') }
const DIRS = [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]
function toss(s) {
  s.part = 'cut'; s.pt = 0; s.path = s.th = null; s.far = 0; s.done = 0; s.things = []; s.queue = []; s.combo = 0; s.keep = s.sharp; s.boss = null; if (s.beast) return beast(s); if (s.kind !== 'toss') return special(s)
  const n = 9 + Math.min(12, s.job), top = Math.max(2, s.want + 1.5), grain = Math.min(0.5, (s.job + s.up * 0.5 - 1) * 0.09 + law(s, 'grain')); let t = 0.5, cut = 0, i = 0
  while (i < n) { const g = Math.min(n - i, 1 + int(s, Math.min(4, 1 + Math.floor(s.job / 2)))), mid = between(s, 25, 75), line = rnd(s) < 0.35; for (let j = 0; j < g; j++) { const l = THINGS.filter((q) => q.h <= top), soft = l.filter((q) => q.h <= s.want), T = pick(s, rnd(s) < 0.78 ? soft : l), x = clamp(mid + (j - (g - 1) / 2) * 19, 12, 88); if (T.h <= s.want) cut++; s.queue.push({ ...T, dir: rnd(s) < grain ? pick(s, DIRS) : null, at: t + j * (line ? 0 : 0.09), x, vx: line ? 0 : (50 - x) * between(s, 0.05, 0.4) + law(s, 'wind') * (rnd(s) < 0.5 ? -1 : 1), vy: line ? -146 : -between(s, 134, 158) }); i++ } if (rnd(s) < Math.min(0.42, 0.05 + s.job * 0.04) + law(s, 'bomb')) s.queue.push({ k: 'bomb', h: 99, r: 7.5, at: t + between(s, 0, 0.3), x: between(s, 15, 85), vx: between(s, -8, 8), vy: -between(s, 130, 152) }); if (rnd(s) < 0.17) s.queue.push({ k: 'gv/b_powder', powder: true, h: 1, r: 8, at: t + 0.12, x: clamp(mid + between(s, -8, 8), 14, 86), vx: between(s, -6, 6), vy: -between(s, 138, 150) }); t += between(s, 0.75, 1.25) * Math.max(0.62, 1 - s.job * 0.025) + g * 0.12 }
  s.quota = Math.max(3, Math.round(cut * ((s.wp === s.wish ? 0.5 : 0.62) + Math.min(0.32, s.up * 0.036)))); s.cuttable = cut; emit(s, 'toss', { q: s.quota })
}
/** the other rounds. log: three great logs, each waits for the signal · row: poles with a green ring, all in one stroke · wall: four layers, a seam that moves */
function special(s) {
  const k = s.kind; s.sp = { k, i: -1, t: 0, st: 'done' }; if (k === 'log') { s.quota = 2; s.cuttable = 3 } if (k === 'row') { s.cuttable = 0; s.sp.rows = [0, 1, 2].map((i) => row(s, i)); s.cuttable = s.sp.rows.flat().filter((q) => !q.iron).length; s.quota = Math.round(s.cuttable * Math.min(0.8, 0.66 + s.up * 0.018)) } if (k === 'wall') { s.quota = 3; s.cuttable = 4; s.sp.left = Math.max(9, 13.5 - s.up * 0.36) } emit(s, 'round', { r: k }); nextSp(s)
}
function row(s, i) { const n = 5 + (s.up > 5 ? 1 : 0), a = between(s, 14, 22) * (rnd(s) < 0.5 ? -1 : 1), p = between(s, 0, 6), f = between(s, 0.8, 1.5), l = Array.from({ length: n }, (_, j) => ({ x: 14 + (72 * j) / (n - 1), y: clamp(84 + Math.sin(p + j * f) * a, 58, 112), r: 6.6, dir: null, h: 1 })); if (i > 0 || s.up > 3) l[1 + int(s, n - 2)].iron = true; return l }
function nextSp(s) {
  const q = s.sp; q.i++; q.t = 0; if (q.i >= (q.k === 'wall' ? 4 : 3)) { q.fin = true; q.st = 'fin'; return }
  if (q.k === 'log') { q.st = 'wait'; q.at = between(s, 1, 2.6); q.dir = pick(s, DIRS); q.win = clamp(1.3 + (powerOf(s) - s.want) * 0.07 - s.up * 0.024, 0.72, 1.7); q.early = 0 } else if (q.k === 'row') { q.st = 'go'; q.items = q.rows[q.i]; q.win = Math.max(2.1, 3.4 - s.up * 0.05); q.sw = -1 } else { q.st = 'go'; q.hp = q.max = LAYERS[q.i].hp; seam(s) } emit(s, 'next', { r: q.k, i: q.i })
}
function seam(s) { const q = s.sp, o = q.spot; let x, y, c = 0; do { x = between(s, 26, 74); y = between(s, 60, 104) } while (o && Math.hypot(x - o.x, y - o.y) < 16 && c++ < 9); q.spot = { x, y, r: 11, dir: pick(s, DIRS) } }
/** a stroke in one of these rounds; true = it met something */
function strokeSp(s, a, hits) {
  const q = s.sp, free = s.rushT > 0, turn = (d) => a == null || free || along(d, a); if (q.fin || q.st === 'done') return
  if (q.k === 'log') { const T = { x: 50, y: 80, r: 17 }; if (q.st === 'wait') { if (a != null && s.far < 9) return; if (q.t < 0.35 || q.sw === s.swipe) return; q.sw = s.swipe; q.early++; q.t = 0; q.at = between(s, 0.9, 2.2); emit(s, 'early', { x: 50, y: 80, n: q.early }); if (q.early > 1) endLog(s, false); return } if (!hits(T)) return; if (!turn(q.dir)) { if (q.bad !== s.swipe) { q.bad = s.swipe; emit(s, 'wrong', T) } return } const u = q.t / q.win, g = u < 0.34 ? 2 : u < 0.62 ? 1 : 0; q.rt = q.t; s.done++; s.cuts++; s.combo++; s.best = Math.max(s.best, s.combo); const pts = Math.round((60 + g * 45) * (1 + s.want * 0.06) * (1 + 0.25 * has(s, 'gold'))); s.score += pts; if (g === 2) s.gold = (s.gold || 0) + 1; fuel(s, 0.16 + g * 0.06); emit(s, 'iai', { x: 50, y: 80, a: a ?? q.dir, g, ms: Math.round(q.t * 1000), pts }); if (s.done === s.quota) emit(s, 'quota'); endLog(s, true); return }
  if (q.k === 'row') {
    for (const z of q.items) { if (z.cut || !hits({ ...z, r: z.iron ? z.r * 0.72 : z.r })) continue; if (z.iron) { if (free || z.bad) continue; z.bad = true; emit(s, 'clang', { x: z.x, y: z.y, h: '!' }); chip(s, 'hard'); if (s.over) return; continue } z.cut = s.t; z.a = a || 0; z.sw = s.swipe; s.done++; s.cuts++; s.combo++; s.best = Math.max(s.best, s.combo); const pts = Math.round(14 * (1 + Math.min(2, s.combo * 0.04)) * (1 + 0.25 * has(s, 'gold'))); s.score += pts; fuel(s, 0.05); emit(s, 'pole', { x: z.x, y: z.y, a: a || 0, pts, n: s.combo }); if (s.done === s.quota) emit(s, 'quota') }
    if (q.items.every((z) => z.cut || z.iron)) { const g = q.items.filter((z) => z.cut), one = g.every((z) => z.sw === g[0].sw) && !q.items.some((z) => z.bad); if (one) { s.score += 80 + s.job * 10; fuel(s, 0.12) } q.st = 'done'; q.t = 0; emit(s, 'rowdone', { one }) } return
  }
  const z = q.spot; if (!hits(z) || (q.sw === s.swipe && s.t - (q.lt || 0) < 0.12)) return; q.sw = s.swipe; if (!turn(z.dir)) { if (s.t - (q.bt || -9) > 0.25) { q.bt = s.t; s.combo = 0; emit(s, 'wrong', z) } return } q.lt = s.t; const f = clamp(powerOf(s) / Math.max(1, s.want), 0.6, 1.5) * (free ? 2 : 1); q.hp -= f; s.combo++; s.best = Math.max(s.best, s.combo); s.score += 12; fuel(s, 0.05); emit(s, 'dent', { x: z.x, y: z.y, a: a ?? z.dir, i: q.i, p: Math.max(0, q.hp / q.max) })
  if (q.hp <= 0) { s.done++; s.cuts++; s.score += 30 + q.i * 25; emit(s, 'layer', { x: z.x, y: z.y, i: q.i, a: a ?? z.dir, pts: 30 + q.i * 25 }); if (s.done === s.quota) emit(s, 'quota'); q.st = 'done'; q.t = 0 } else seam(s)
}
function endLog(s, ok) { const q = s.sp; q.ok = ok; q.st = 'done'; q.t = 0 }
function stepSp(s, dt) {
  const q = s.sp; if (q.fin) return; q.t += dt; if (q.k === 'wall' && (q.left -= dt) <= 0) { q.fin = true; emit(s, 'late'); return } if (q.st === 'done') { if (q.t > (q.k === 'log' ? 1.15 : 0.5)) nextSp(s); return }
  if (q.k === 'log') { if (q.st === 'wait' && q.t >= q.at) { q.st = 'go'; q.t = 0; emit(s, 'now', { dir: q.dir }) } else if (q.st === 'go' && q.t > q.win) { s.combo = 0; emit(s, 'late'); endLog(s, false) } } else if (q.k === 'row' && q.t > q.win) { s.combo = 0; emit(s, 'late'); q.st = 'done'; q.t = 0 }
}
/** the beast: plates that each want one direction, then the heart; it throws stones that must be cut before they land */
function beast(s) {
  const n = Math.min(6, 4 + Math.floor((s.up + s.job) / 5)), h = Math.max(1, s.want - 1), P = [[-15, -11], [15, -11], [-17, 9], [17, 9], [0, -19], [0, 17]].slice(0, n)
  s.boss = { mon: BOSS[s.map] || Object.values(BOSS)[Math.floor(s.job / 4) % 8], x: 50, y: 58, left: 32 + n * 2, throw: 2.4, next: 3.4, claw: null, stun: 0, plates: P.map(([dx, dy], i) => ({ dx, dy, dir: i % 3 === 2 ? null : pick(s, DIRS), h: h + (i % 2 ? 1 : 0), hp: 2 })), heart: 7 + Math.min(6, s.job + Math.round(s.up / 2)), full: 7 + Math.min(6, s.job + Math.round(s.up / 2)) }; s.cuttable = s.quota = n + 1; emit(s, 'beast', { n })
}
export const plateXY = (b, p) => [b.x + p.dx, b.y + p.dy]
const near = (a, b, c, d, x, y) => { const p = c - a, q = d - b, l = p * p + q * q || 1e-6, u = clamp(((x - a) * p + (y - b) * q) / l, 0, 1); return Math.hypot(a + p * u - x, b + q * u - y) }
/** where the finger has been in this swipe; the direction is read over a hand's breadth, because the first bits of a swipe wobble */
const BACK = 7
function trace(s, x0, y0, x1, y1) { const l = (s.path ??= [[x0, y0]]); l.push([x1, y1]); s.far = Math.max(s.far || 0, Math.hypot(x1 - l[0][0], y1 - l[0][1])); let i = l.length - 2; while (i > 0 && Math.hypot(x1 - l[i][0], y1 - l[i][1]) < BACK) i--; const p = l[i]; if (l.length > 16) l.shift(); return Math.atan2(y1 - p[1], x1 - p[0]) }
/** the spear shoots out ahead of the finger, along the way the finger really went */
function thrust(s, x, y, a) { const L = s.rushT > 0 ? 90 : 54; s.last = s.t; s.poke = s.swipe; const X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L, x0 = x - Math.cos(a) * 6, y0 = y - Math.sin(a) * 6; s.th = { x: x0, y: y0, x2: X, y2: Y, a, till: s.t + 0.14 }; emit(s, 'thrust', { x: x0, y: y0, x2: X, y2: Y }); sweep(s, a, onSpear(s)) }
const onSpear = (s) => { const q0 = s.th, pad = padOf(s); return (q) => near(q0.x, q0.y, q0.x2, q0.y2, q.x, q.y) <= q.r * 0.78 + pad }
/** several in one swipe: paid when the finger lifts, or at once when the run is over, so the score does not hang on when he lets go */
const many = (s) => { if (s.multi > 1) { const pts = Math.round(s.multi * s.multi * 12 * (1 + has(s, 'swift'))); s.score += pts; emit(s, 'multi', { n: s.multi, pts, x: s.lx, y: s.ly }) } s.multi = 0 }
export const lift = (s) => { if (s.wp === 'spear' && s.path?.length > 1 && s.poke !== s.swipe && s.far >= 1.5 && s.part === 'cut' && s.phase === 'play' && !s.over) { const l = s.path, z = l[l.length - 1]; thrust(s, z[0], z[1], Math.atan2(z[1] - l[0][1], z[0] - l[0][0])) } s.path = null; s.far = 0; s.th = null; s.swipe++; many(s) }
/** a cut along the arrow, either way round */
const along = (dir, a) => { let d = Math.abs(a - dir) % Math.PI; d = Math.min(d, Math.PI - d); return d < 0.68 }
/** the finger went from a to b while down */
export function slash(s, x0, y0, x1, y1) {
  if (s.phase !== 'play' || s.part !== 'cut' || s.over || s.wp === 'hammer') return; if (Math.hypot(x1 - x0, y1 - y0) < 1) return; const a = trace(s, x0, y0, x1, y1), pad = padOf(s), nx = -Math.sin(a), ny = Math.cos(a); if (s.boss?.claw && s.far >= 8) parry(s, a, (q) => near(x0, y0, x1, y1, q.x, q.y) <= q.r); if (s.over || s.part !== 'cut') return
  if (s.rushT > 0 && s.far >= 6) { const c = Math.cos(a) * 70, d = Math.sin(a) * 70; if (s.t - (s.wt ?? -9) > 0.1) { s.wt = s.t; emit(s, 'wave', { x: x1, y: y1, a }) } sweep(s, a, (q) => near(x1 - c, y1 - d, x1 + c, y1 + d, q.x, q.y) <= q.r + pad + 2); if (s.wp !== 'spear') return }
  // what the finger itself crosses is cut too: the trail he sees must be the trail that counts
  if (s.wp === 'spear') { if (s.far >= 5 && s.t - (s.last || -9) >= 0.24) thrust(s, x1, y1, a); if (!s.over && s.part === 'cut') sweep(s, a, (q) => near(x0, y0, x1, y1, q.x, q.y) <= q.r * 0.82 + pad); return }
  if (s.wp === 'twin') { const o = 4.6; sweep(s, a, (q) => near(x0 + nx * o, y0 + ny * o, x1 + nx * o, y1 + ny * o, q.x, q.y) <= q.r * 0.72 + pad * 0.7 || near(x0 - nx * o, y0 - ny * o, x1 - nx * o, y1 - ny * o, q.x, q.y) <= q.r * 0.72 + pad * 0.7); return }
  sweep(s, a, (q) => near(x0, y0, x1, y1, q.x, q.y) <= q.r * 0.82 + pad)
}
/** the hammer comes down where he taps */
export function smash(s, x, y) { if (s.phase !== 'play' || s.part !== 'cut' || s.over || s.wp !== 'hammer' || s.t - (s.last || -9) < 0.2) return false; s.last = s.t; const r = (11 + padOf(s)) * (s.rushT > 0 ? 2 : 1); if (s.boss?.claw) parry(s, null, (q) => Math.hypot(q.x - x, q.y - y) < r + q.r * 0.5); if (s.over) return true; emit(s, 'smash', { x, y, r }); sweep(s, null, (q) => Math.hypot(q.x - x, q.y - y) < r + q.r * 0.4); lift(s); return true }
/** its claw comes along the red line: swipe against it and it reels, swipe with it and the blow is at least held off */
export const CLAW = { x: 50, y: 110, r: 18 }
function parry(s, a, hits) {
  const B = s.boss, C = B.claw; if (!C || C.t < 0.12 || !hits(CLAW)) return; let d = a == null ? 0 : Math.abs(a - C.a - Math.PI) % (Math.PI * 2); d = Math.min(d, Math.PI * 2 - d); if (d > 1.1 && d < 2.05) return
  const full = d <= 1.1; B.claw = null; B.next = between(s, 3.6, 5) - Math.min(1.2, s.up * 0.07); if (!full) { emit(s, 'block', CLAW); return } s.parries++; B.stun = 1.5; B.throw = Math.max(B.throw, 1.7); s.score += 40; fuel(s, 0.14); emit(s, 'parry', { ...CLAW, a: C.a }); const p = B.plates.find((q) => q.hp > 0); if (p) { p.hp--; if (p.hp <= 0) broke(s, p, a || 0) } else hurt(s, a || 0)
}
function broke(s, p, a) { const B = s.boss, [x, y] = plateXY(B, p); s.done++; s.cuts++; s.combo++; s.best = Math.max(s.best, s.combo); s.score += p.h * 25; fuel(s, 0.1); emit(s, 'plate', { x, y, a, pts: p.h * 25, left: B.plates.filter((q) => q.hp > 0).length }) }
function hurt(s, a) { const B = s.boss; if (B.dead) return; B.heart--; s.score += 15; fuel(s, 0.05); emit(s, 'whack', { x: B.x, y: B.y, a, left: B.heart, heart: true }); if (B.heart <= 0) { B.dead = s.t; B.claw = null; s.done++; s.score += 60 * s.job; emit(s, 'fell', { x: B.x, y: B.y, a, pts: 60 * s.job }) } }
/** one thing is cut; how = what did it, when it was not the blade itself */
function cutOne(s, q, v, how = null, sc = 1) {
  q.cut = true; s.cuts++; if (!q.rock) s.done++; const was = s.done - (q.rock ? 0 : 1), pts = Math.round(q.h * 10 * sc); s.score += pts; fuel(s, how ? 0.03 : 0.062); emit(s, 'cut', { x: q.x, y: q.y, a: v, art: q.k, r: q.r, pts, combo: s.combo, multi: how ? 1 : s.multi, rot: q.rot, h: q.h, how }); if (!s.boss && was < s.quota && s.done >= s.quota) emit(s, 'quota')
  if (q.powder) { emit(s, 'pop', { x: q.x, y: q.y }); for (const z of s.things) if (!z.cut && z !== q && Math.hypot(z.x - q.x, z.y - q.y) < 32) { if (z.k === 'bomb') z.cut = true; else if (z.h <= powerOf(s) + 3) cutOne(s, z, v, 'pop') } }
}
/** what the bath gave to the blade */
function power(s, q, v) {
  if (s.el === 'frost') { s.chill = 0.75; return } if (s.el === 'fire') { let n = 0; for (const z of s.things) if (!z.cut && !z.burn && z !== q && z.k !== 'bomb' && z.h <= powerOf(s) && Math.hypot(z.x - q.x, z.y - q.y) < 27 && n++ < 1) { z.burn = 0.4; emit(s, 'light', { x: z.x, y: z.y }) } return }
  if (s.el === 'bolt' && ++s.zap % 3 === 0) { const z = s.things.filter((k) => !k.cut && k !== q && k.k !== 'bomb' && k.h <= powerOf(s) && k.y < H - 4).sort((m, n) => Math.hypot(m.x - q.x, m.y - q.y) - Math.hypot(n.x - q.x, n.y - q.y))[0]; if (z && Math.hypot(z.x - q.x, z.y - q.y) < 60) { emit(s, 'jump', { x: q.x, y: q.y, x2: z.x, y2: z.y }); cutOne(s, z, v, 'bolt') } }
}
function sweep(s, a, hits, still = false) {
  if (s.sp) { if (!still) strokeSp(s, a, hits); return } const B = s.boss, free = s.rushT > 0, pow = powerOf(s) + 0.001 + (free ? 99 : 0); if (B && !B.dead && !still) {
    let any = false; for (const p of B.plates) { if (p.hp <= 0) continue; const [x, y] = plateXY(B, p); if (!hits({ x, y, r: 8 })) continue; any = true; if (p.last === s.swipe && s.t - p.lt < 0.16) continue; p.last = s.swipe; p.lt = s.t; if (a != null && !free && p.dir != null && !along(p.dir, a)) { emit(s, 'wrong', { x, y }); continue } if (p.h > pow) { emit(s, 'clang', { x, y, h: p.h }); p.hp -= 0.5 } else p.hp--; if (s.el && ++s.zap % 5 === 0) { p.hp--; emit(s, 'elem', { x, y }) } if (p.hp <= 0) broke(s, p, a || 0); else emit(s, 'whack', { x, y, a: a || 0, left: p.hp }) }
    if (!any && B.plates.every((p) => p.hp <= 0) && hits({ x: B.x, y: B.y, r: 13 }) && !(B.last === s.swipe && s.t - B.lt < 0.1)) { B.last = s.swipe; B.lt = s.t; hurt(s, a || 0); if (s.el && !B.dead && ++s.zap % 5 === 0) { emit(s, 'elem', { x: B.x, y: B.y }); hurt(s, a || 0) } }
  }
  for (const q of s.things) {
    if (q.cut || !hits(q)) continue
    if (q.k === 'bomb') { if (free) continue; q.cut = true; emit(s, 'bomb', { x: q.x, y: q.y }); if (s.shield > 0) { s.shield--; emit(s, 'held', { x: q.x, y: q.y }) } else chip(s, 'bomb'); if (s.over) return; continue }
    if (q.h > pow) { if (q.clang) continue; q.clang = true; q.vy = -40; q.vx += Math.cos(a || 0) * 30; emit(s, 'clang', { x: q.x, y: q.y, h: q.h }); chip(s, 'hard'); if (s.over) return; continue }
    if (a != null && !free && q.dir != null && !along(q.dir + q.rot, a)) { if (s.t - (q.bad || -9) > 0.25) { q.bad = s.t; q.vy = Math.min(q.vy, -46); s.combo = 0; emit(s, 'wrong', { x: q.x, y: q.y }) } continue }
    s.combo++; s.best = Math.max(s.best, s.combo); s.multi = (s.multi || 0) + 1; s.lx = q.x; s.ly = q.y; const v = a || 0; cutOne(s, q, v, null, (q.dir != null ? 1.5 : 1) * (1 + Math.min(2, s.combo * 0.04)) * (1 + 0.25 * has(s, 'gold'))); if (s.multi === 3 && has(s, 'moon')) { emit(s, 'moon'); for (const z of s.things) if (!z.cut && z.k !== 'bomb' && z.h <= pow && z.y < H) cutOne(s, z, v, 'moon') } power(s, q, v)
  }
}
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); s.offer = null; s.phase = 'play'; emit(s, 'boon', { b: k }); forge(s) }
function gain(s, k) { s.boons[k] = has(s, k) + 1; if (k === 'life') { s.life++; s.max = Math.max(s.max, s.life) } }
export function step(s, dt = DT) {
  if (s.over) many(s); if (s.over || s.phase !== 'play') return; if (s.rushT > 0) { s.rushT = Math.max(0, s.rushT - dt); if (s.part === 'cut') dt *= 0.5; if (!s.rushT) emit(s, 'rushend') } s.t += dt; s.pt += dt
  if (s.part === 'heat') { s.fire = Math.max(0.2, s.fire - 0.11 * dt); if (s.pt > 5) take(s); return } if (s.part === 'bath') { if (s.pt > 5) dip(s, s.el || 'fire'); return } if (s.part === 'reveal') { if (s.pt > 2.1) toss(s); return }
  if (s.part === 'forge') { if (s.pt > 0.1) { s.m += s.dir * speedOf(s) * dt; if (s.m > 1) { s.m = 1; s.dir = -1 } if (s.m < 0) { s.m = 0; s.dir = 1 } } return }
  if (s.part === 'quench') { if (s.pt > 0.75) reveal(s); return } if (s.sp && !s.sp.fin) stepSp(s, dt)
  s.chill = Math.max(0, s.chill - dt); const slow = (s.chill > 0 ? 0.7 : 1) * (form(s, 'mid') ? 0.88 : 1) * (1 - 0.09 * has(s, 'slow')) * (1 - s.kit.calm) * law(s, 'pace', 1) * (1 + Math.min(0.5, s.up * 0.042)), h = dt * slow, B = s.boss; for (const q of s.queue) if (s.pt >= q.at) { q.in = true; s.things.push({ ...q, id: s.id++, y: q.y ?? H + 8, rot: q.dir != null ? 0 : between(s, -0.5, 0.5), w: q.dir != null ? between(s, -0.35, 0.35) : between(s, -2.4, 2.4) }) } if (s.queue.some((q) => q.in)) s.queue = s.queue.filter((q) => !q.in)
  if (B && !B.dead) { B.left -= dt; B.x = 50 + Math.sin(s.t * 0.9) * 13; B.y = 56 + Math.sin(s.t * 1.7) * 5; B.stun = Math.max(0, B.stun - dt); if (B.claw) { B.claw.t += dt; if (B.claw.t >= B.claw.d) { const C = B.claw; B.claw = null; B.next = between(s, 3.8, 5.2) - Math.min(1.2, s.up * 0.07); emit(s, 'claw', { ...CLAW, a: C.a }); chip(s, 'claw'); if (s.over) return } } else if (!B.stun && !s.rushT) { B.next -= h; if (B.next <= 0 && !s.things.some((q) => q.rock)) { B.act = s.t; B.claw = { t: 0, d: Math.max(0.8, 1.35 - s.up * 0.045), a: pick(s, [0, Math.PI, Math.PI / 4, (Math.PI * 3) / 4, -Math.PI / 2]) }; emit(s, 'tell', { ...CLAW, a: B.claw.a }) } }
    if (!B.claw && !B.stun) B.throw -= h; if (B.throw <= 0) { const rage = B.plates.every((p) => p.hp <= 0); B.throw = Math.max(0.85, (rage ? 1.9 : 2.5) - s.up * 0.13); B.act = s.t; for (let i = 0; i < 1 + (rnd(s) < 0.25 + s.up * 0.07 ? 1 : 0); i++) s.queue.push({ k: rnd(s) < 0.16 + law(s, 'bomb') * 0.5 ? 'bomb' : 'dw_boulder', rock: true, h: 1, r: 7.5, at: s.pt + i * 0.35, x: B.x, y: B.y, vx: between(s, -26, 26), vy: -52 }); emit(s, 'throw', { x: B.x, y: B.y }) } if (B.left <= 0) { B.dead = -1; emit(s, 'away') } }
  for (const q of s.things) if (q.burn && !q.cut && (q.burn -= dt) <= 0) { q.burn = 0; cutOne(s, q, 0.8, 'fire') }
  for (const q of s.things) { q.vy += 92 * h * (q.rock ? 0.62 : 1); q.x = q.rock ? clamp(q.x + q.vx * h, 8, 92) : q.x + q.vx * h; q.y += q.vy * h; q.rot += q.w * h; if (q.y > H + 16 && q.vy > 0) { q.gone = true; if (q.rock && q.k !== 'bomb') { emit(s, 'land', { x: q.x }); chip(s, 'rock'); if (s.over) return } else if (!q.cut && !q.rock && q.h <= powerOf(s) && q.k !== 'bomb') { s.combo = 0; emit(s, 'lost', { x: q.x }) } } } if (s.th) { if (s.th.till > s.t) sweep(s, s.th.a, (q) => q.k !== 'bomb' && onSpear(s)(q), true); else s.th = null; if (s.over) return } if (s.things.some((q) => q.gone || q.cut)) s.things = s.things.filter((q) => !q.gone && !q.cut)
  if (B ? B.dead && (B.dead < 0 || s.t - B.dead > 1) : s.sp ? s.sp.fin : !s.queue.length && !s.things.length && s.pt > 1) {
    s.things = []; s.queue = []; s.rushT = 0; const good = B ? B.dead > 0 : s.done >= s.quota
    if (s.goal && s.job >= s.goal) { good ? (s.won = true) : chip(s, 'short'); s.over = true; emit(s, s.won ? 'won' : 'over'); return }
    if (!good) { emit(s, 'short', { n: Math.max(1, s.quota - s.done) }); chip(s, 'short'); if (s.over) return } else { s.score += 50 * s.job; emit(s, 'paid', { n: 50 * s.job }) } offerNow(s, BOONS)
  }
}
/** tests: beats the thinnest part until the risk is too high, then cuts what it can */
export function bot(s, skill = 0.8) {
  if (s.phase === 'fork') { chooseWay(s, 0); return } if (s.phase !== 'play') return
  if (s.part === 'heat') { if (s.fire >= 0.88 || s.pt > 3.2 || skill < 0.4) take(s); else if (rnd(s) < 0.03 + skill * 0.05) pump(s); return } if (s.part === 'bath') { if (s.pt > 0.5) dip(s, Object.keys(BATH)[int(s, 3)]); return } if (s.part === 'reveal') { skip(s); return }
  if (s.part === 'forge') { const i = segAt(s.m), low = Math.min(...s.seg), r = riskOf(s, i), all = Math.min(...s.seg.map((_, j) => riskOf(s, j))); if (s.n > 3 && ((low >= 2 && s.sharp >= s.want + 0.5) || all > 0.07 + skill * 0.06)) { if (quench(s)) return } if (Math.abs(s.m - (i + 0.5) / SEGS) < zoneW(s) * (0.14 + (1 - skill) * 0.6) && (s.seg[i] <= low + 0.7 || rnd(s) > skill) && r < 0.12 + (1 - skill) * 0.2 && rnd(s) < 0.7) strike(s); return }
  if (s.part !== 'cut' || rnd(s) > 0.025 + skill * 0.045) return; if (s.rush >= 1 && rnd(s) < 0.3) rush(s); const B = s.boss, off = () => (rnd(s) - 0.5) * (1.15 - skill) * 26, aim = (x, y, d) => { x += off(); y += off(); if (s.wp === 'hammer') { smash(s, x, y); return } const a = (d ?? 0) + (rnd(s) > skill + 0.1 ? 1.2 : 0), l = s.wp === 'spear' ? 20 : 12; slash(s, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l); if (rnd(s) < 0.6) lift(s) }
  if (s.sp) { const z = s.sp; if (z.fin || z.st === 'done') return; if (z.k === 'log') { if (z.st === 'go' ? z.t > 0.22 + (1 - skill) * 0.55 : rnd(s) < 0.004) { aim(50, 80, z.dir); lift(s) } return } if (z.k === 'wall') { aim(z.spot.x, z.spot.y, z.spot.dir); lift(s); return } if (z.t < 0.5) return; const T = z.items.find((k) => !k.cut && (!k.iron || rnd(s) > skill + 0.08)); if (T) { const x = T.x + off() * 0.4, y = T.y + off() * 0.4; if (s.wp === 'hammer') smash(s, x, y); else { slash(s, x - 4, y - 5, x + 4, y + 5); lift(s) } } return }
  if (B?.claw && !B.dead) { const C = B.claw; if (C.t > 0.25 + (1 - skill) * 0.7 && rnd(s) < 0.25 + skill * 0.5) { if (s.wp === 'hammer') smash(s, CLAW.x, CLAW.y); else { const a = C.a + Math.PI + (rnd(s) - 0.5) * (1.2 - skill) * 2.4, c = Math.cos(a) * 12, d = Math.sin(a) * 12; lift(s); slash(s, CLAW.x - c, CLAW.y - d, CLAW.x, CLAW.y); slash(s, CLAW.x, CLAW.y, CLAW.x + c, CLAW.y + d); lift(s) } } return }
  const q = s.things.find((z) => (z.rock ? z.vy > 10 : z.y < 125 && z.vy > -70) && z.k !== 'bomb' && (z.h <= powerOf(s) || rnd(s) > skill + 0.18)); if (q) { aim(q.x, q.y, q.dir != null ? q.dir + q.rot : 0); return }
  if (B && !B.dead) { const p = B.plates.find((z) => z.hp > 0); if (p) { const [x, y] = plateXY(B, p); aim(x, y, p.dir) } else aim(B.x, B.y, 0) }
}
