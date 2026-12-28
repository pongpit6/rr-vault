/**
 * สังเวียนประจัญบาน — one foe after another. Every blow is shown before it lands: high (duck, swipe down), low (jump, swipe up), thrust
 * (step back, swipe sideways). Answer the whole string and he stands open: hit him with taps. Late answers count as perfect and open
 * him longer. A tap at the last moment parries and ends the string at once, an early one only blocks; a grab cannot be blocked. When he is
 * open: tap = light, swipe = heavy, and some rows of them are finishers; every blow costs breath. A raised guard throws you back. A gift after every win, a champion every fifth. Ends when you are down.
 * Round four (27 Dec 2026): hold = a blow is charged in three steps and falls when he lets go. Let go in the flash of the third step = PERFECT. Who
 * still holds when the other one strikes takes more, who holds too long loses his breath.
 * Big round (28 Dec 2026): every foe has a balance of his own. Blows, broken guards, parries and close dodges wear it down; at the end he goes to his knees and one
 * swipe is the CRUSH. From time to time he gathers power: enough quick taps stop him, or a blow falls that no guard holds.
 */
import { DT, seedOf, rnd, between, int, emit } from './kit.js'
import { outfit, offerNow } from './outfit.js'

export const TRAIT = {
  king_slime: { k: 'soft', th: 'ตัวหยุ่น ตีเบาไม่ค่อยเจ็บ ใช้ตีหนัก' }, ent: { k: 'regrow', th: 'งอกกิ่งใหม่ ฟื้นพลังตอนพัก' }, crystal_wyrm: { k: 'shell', th: 'เกราะผลึก ตั้งการ์ดทุกครั้งที่ลุกขึ้น' }, bog_lord: { k: 'venom', th: 'โดนแล้วติดพิษ' },
  sphinx: { k: 'riddle', th: 'ซ่อนท่าไว้ เผยให้เห็นช้า' }, ice_dragon: { k: 'chill', th: 'หนาวจัด แรงฟื้นช้า' }, red_dragon: { k: 'blaze', th: 'ท่าต่อเนื่องยาว ตีแรง' }, shadow_lord: { k: 'shade', th: 'ร่างเลือนราง ชอบหลอก' },
}
/** rows of light (L) and heavy (H) blows that end in something special */
export const COMBO = [{ q: 'LLH', th: 'Open Slash', d: 'เปิดช่องนานขึ้น' }, { q: 'HH', th: 'Guard Crush', d: 'เกจ +25' }, { q: 'LLLH', th: 'Crescent Kick', d: 'แรงมาก' }, { q: 'LHLH', th: 'Dragon Roar', d: 'แรงสุด ฟื้นพลัง' }]
export const NEED = { high: 'duck', low: 'jump', push: 'back', grab: 'away' }, LIVE = 0.42, PERFECT = 0.17
/** tempo: length of a tell · string: how many blows in a row · w: which blows he likes · trick: chance to change his mind */
export const FOES = [
  { id: 'goblin', th: 'ก็อบลินนักขโมย', tempo: 1, w: [3, 1, 1] }, { id: 'wolf', th: 'หมาป่าเทา', tempo: 0.9, w: [1, 3, 2] }, { id: 'bandit', th: 'หัวหน้าโจรป่า', tempo: 0.95, w: [2, 2, 2] }, { id: 'boar', th: 'หมูป่าดุ', tempo: 1.05, w: [0, 1, 4] },
  { id: 'king_slime', th: 'ราชาสไลม์', boss: true, tempo: 1.1, w: [2, 3, 2] }, { id: 'scorpion', th: 'แมงป่องทราย', tempo: 0.85, w: [3, 1, 3] }, { id: 'penguin', th: 'เพนกวินนักรบ', tempo: 0.9, w: [2, 3, 1] }, { id: 'owlbear', th: 'นกฮูกหมี', tempo: 1.1, w: [4, 1, 2] }, { id: 'imp', th: 'อิมป์ไฟ', tempo: 0.8, w: [1, 1, 3] },
  { id: 'ent', th: 'พฤกษาโบราณ', boss: true, tempo: 1.15, w: [3, 3, 2] }, { id: 'jackal', th: 'จิ้งจอกทอง', tempo: 0.82, w: [2, 2, 2] }, { id: 'yeti_jr', th: 'เยติน้อย', tempo: 1, w: [3, 2, 2] }, { id: 'mummy', th: 'มัมมี่', tempo: 1.2, w: [2, 1, 3] }, { id: 'armor', th: 'ชุดเกราะผีสิง', tempo: 1, w: [3, 2, 3] },
  { id: 'sphinx', th: 'สฟิงซ์', boss: true, tempo: 1, w: [2, 2, 3] }, { id: 'frost_knight', th: 'อัศวินน้ำแข็ง', tempo: 0.95, w: [3, 2, 3] }, { id: 'hellhound', th: 'หมานรก', tempo: 0.78, w: [1, 4, 3] }, { id: 'iron_golem', th: 'โกเลมเหล็ก', tempo: 1.2, w: [4, 2, 2] }, { id: 'death_knight', th: 'อัศวินมรณะ', tempo: 0.85, w: [3, 3, 3] },
  { id: 'red_dragon', th: 'มังกรเพลิง', boss: true, tempo: 0.95, w: [3, 3, 3] },
]
export const BOONS = {
  fist: { th: 'Heavy Fist', d: 'ตีแรงขึ้น 25%', e: '💪' }, heart: { th: 'Fighting Spirit', d: 'พลังสูงสุด +15 และฟื้น 45', e: '❤' }, eye: { th: 'Sharp Eye', d: 'ท่าของคู่ต่อสู้ช้าลง 7%', e: 'rl_glasses', max: 4 }, counter: { th: 'Counter', d: 'หลบเฉียดฉิว สวนทันทีแรงเท่า 3 หมัด', e: '⚡', max: 3 },
  open: { th: 'Follow Up', d: 'คู่ต่อสู้เปิดช่องนานขึ้น 0.3 วินาที', e: '⏳', max: 3 }, smash: { th: 'Guard Break', d: 'ตีใส่การ์ดได้ ไม่โดนดีดกลับ', e: '🔨', max: 1 }, iron: { th: 'Thick Skin', d: 'โดนแล้วเจ็บน้อยลง 14%', e: '🛡️', max: 4 }, blood: { th: 'Bloodthirst', d: 'ตีครบ 12 ที ฟื้น 3', e: '💧', max: 3 },
  rage: { th: 'Hot Blood', d: 'เกจท่าไม้ตายเต็มไวขึ้น 30%', e: '🔥', max: 3 }, crit: { th: 'Critical Spot', d: 'ทุกหมัดที่ 5 แรง 3 เท่า', e: '🎯', max: 2 }, again: { th: 'Second Wind', d: 'ล้มแล้วลุกได้ 1 หน พลังครึ่งหนึ่ง', e: 'sk_heal', max: 1 },
  dragon: { th: 'Dragon Fist', d: 'จุดตายแรงเกือบ 5 เท่า และสะเทือนจนเปิดนานขึ้น', e: 'ev_punish', max: 1, mix: ['fist', 'crit'] }, shade: { th: 'Shadow Mirror', d: 'หลบได้ทุกแบบก็สวนกลับ ไม่ต้องเฉียดฉิว', e: '👥', max: 1, mix: ['eye', 'counter'] }, frenzy: { th: 'Blood Frenzy', d: 'ทุก 5 หมัดฟื้นพลัง 2 และเกจเต็มไวขึ้น', e: 'ev_noble', max: 1, mix: ['blood', 'rage'] }, ram: { th: 'Iron Bulwark', d: 'ทุบการ์ดแล้วคู่ต่อสู้เสียหลักทันที', e: 'rl_shield', max: 1, mix: ['iron', 'smash'] },
}
const has = (s, k) => s.boons[k] || 0
/** balance: what wears it down (of 100), how long he kneels, how hard the CRUSH falls · gathering power: seconds he needs, taps that stop him, what the blow does then */
export const WEAR = { L: 2.2, H: 6, C: 9, break: 24, parry: 20, dodge: 8, stop: 38 }, KNEEL = 2.8, CRUSH = 8, STOUT = 1.4, POWER = { t: 1.75, n: 4, dmg: 1.7 }
function wear(s, n) { const f = s.foe; if (s.stag || f.hp <= 0 || !['open', 'guard', 'tell', 'idle', 'power'].includes(s.ph)) return; f.bal = Math.max(0, (f.bal ?? 100) - n * (f.boss ? 0.62 : 1) * (W1(s) === 'hammer' ? 1.25 : 1) * (1 + (s.gear?.wear || 0))); f.balT = 1.6; if (f.bal <= 0) { f.bal = 100; s.ph = 'open'; s.pt = 0; s.len = KNEEL; s.stag = true; s.kneels = (s.kneels || 0) + 1; s.st = 100; s.gasp = 0; s.chain = ''; emit(s, 'kneel') } }
/** opt.match { th, spr, w, lv, hp, atk }: one opponent, one round · opt.raid { id, th, phase }: the month's boss, a gift at two thirds and one third of his life */
export function init(seed, opt = {}) { const s = { match: opt.match || null, raid: opt.raid || null, atk: opt.match?.atk || 1, rs: seedOf(seed), t: 0, ev: [], n: 0, wins: 0, hp: 100, max: 100, act: null, foe: null, ph: 'in', pt: 0, seq: [], i: 0, clean: true, perf: 0, combo: 0, best: 0, hits: 0, meter: 0, dodges: 0, perfects: 0, boons: {}, offer: null, phase: 'play', over: false, score: 0 }; if (s.match) { s.max = s.hp = s.match.hp || 100 } s.line = opt.line || null; s.up = opt.hard || 0; s.free = 0; s.bleed = 0; s.froze = 0; outfit(s, opt, BOONS, gain); s.st = 100; s.chain = ''; s.chT = 0; s.parries = 0; s.finishers = 0; s.max = Math.max(40, Math.round(s.max * (1 + 0.15 * s.kit.life))); s.hp = s.max; s.gear = opt.raid?.gear || {}; s.pas = opt.match?.pas || {}; s.meter = Math.min(90, (s.gear.meter || 0) + (s.pas.meter || 0)); next(s); return s }
const law = (s, k, d = 0) => s.law?.[k] ?? d, W1 = (s) => s.kit?.wpn?.k, EL = (s, e) => { const w = s.kit?.wpn; return !!w && (w.el === e || w.el2 === e) }
function next(s) {
  if (s.line) { const q = s.line[s.n], lv = s.up + s.n * 1.2, i = FOES.find((f) => f.id === q.id); s.n++; const hp = Math.round((q.boss ? 350 : q.elite ? 200 : 140) * STOUT * 1.15 ** lv); s.foe = { id: q.id, th: q.th, boss: !!q.boss, tempo: q.tempo || i?.tempo || 0.98, w: i?.w || q.w || [2, 2, 2], sig: q.sig || null, hp, max: hp, rage: false, dmg: (q.boss ? 15 : 11) + lv * 1.5, lap: 0, tier: 2 + lv, trait: TRAIT[q.id]?.k || null, form: 1 }; s.plans = 0; s.ph = 'in'; s.pt = 0; s.act = null; emit(s, 'foe', { th: q.th, boss: !!q.boss, n: s.n }); return }
  if (s.match || s.raid) { const m = s.match, r = s.raid; s.n = m ? 1 + (m.lv || 0) * 3 : 3 + (r.phase || 1) * 3; const hp = Math.round((m ? 230 + (m.lv || 0) * 55 : 620 + (r.phase || 1) * 90) * STOUT); s.foe = { id: m ? null : r.id, spr: m ? m.spr : null, th: (m || r).th, boss: !m, tempo: 1, w: m?.w || [3, 3, 3], hp, max: hp, rage: false, dmg: m ? 12 + (m.lv || 0) * 2.4 : 13 + (r.phase || 1) * 1.8, lap: 0, trait: r?.trait || null }; s.ph = 'in'; s.pt = 0; s.act = null; s.cut = 2; emit(s, 'foe', { th: s.foe.th, boss: !m, n: 1 }); return } const i = s.n % FOES.length, F = FOES[i], lap = Math.floor(s.n / FOES.length); s.n++; const hp = Math.round((F.boss ? 250 : 135) * STOUT * 1.17 ** (s.n - 1)); s.plans = 0; s.foe = { ...F, trait: TRAIT[F.id]?.k || null, form: 1, hp, max: hp, rage: false, dmg: (F.boss ? 17 : 12) + s.n * 1.15, lap }; s.ph = 'in'; s.pt = 0; s.act = null; emit(s, 'foe', { th: F.th, boss: !!F.boss, n: s.n }) }
const lvl = (s) => s.foe.tier || s.n
export const tellOf = (s) => (1 + s.kit.calm) * (1 + (s.gear?.tell || 0)) * law(s, 'tell', 1) * (EL(s, 'ice') ? 1.07 : 1) * Math.max(0.4, (1.02 - Math.min(0.42, (lvl(s) - 1) * 0.021)) * s.foe.tempo * (s.foe.rage ? 0.86 : 1)) * (1 + 0.07 * has(s, 'eye'))
function plan(s) {
  // every third string of a boss is his own: always the same one, so it can be learnt
  s.plans = (s.plans || 0) + 1; if (s.foe.sig && s.plans % 3 === 0) { const g = s.foe.form > 1 ? [...s.foe.sig].reverse().concat('grab') : s.foe.sig; s.seq = g.map((k, i) => ({ k, t: tellOf(s) * (i ? 0.7 : 1.15) })); s.i = 0; s.clean = true; s.perf = 0; s.ph = 'tell'; s.pt = 0; emit(s, 'sig'); emit(s, 'tell', s.seq[0]); return }
  const n = 1 + int(s, Math.min(5, 1 + law(s, 'str') + Math.floor((lvl(s) + 1) / 2.6) + (s.foe.boss ? 1 : 0) + (s.foe.trait === 'blaze' ? 1 : 0))), k = ['high', 'low', 'push'], W = s.foe.w, sum = W[0] + W[1] + W[2]; s.seq = Array.from({ length: n }, (_, i) => { let r = rnd(s) * sum, j = 0; while ((r -= W[j]) > 0 && j < 2) j++; const o = { k: k[j], t: tellOf(s) * (i ? 0.78 : 1) * (lvl(s) > 5 && rnd(s) < 0.2 ? 1.45 : 1) }; if (lvl(s) > 3 && rnd(s) < Math.min(0.32, lvl(s) * 0.018) + law(s, 'feint') + (s.foe.trait === 'shade' ? 0.15 : 0)) o.to = k[(j + 1 + int(s, 2)) % 3]; if (lvl(s) > 1.5 && !o.to && rnd(s) < 0.1 + (s.foe.form > 1 ? 0.12 : 0)) o.k = 'grab'; return o }); s.i = 0; s.clean = true; s.perf = 0; s.ph = 'tell'; s.pt = 0; emit(s, 'tell', s.seq[0]) }
/** a held blow: seconds to each step, how hard it falls, what it costs · FLASH: the perfect moment after the third step · LATE: held too long */
export const HOLD = 0.2, STEPS = [0.34, 0.66, 0.98], CHARGE = [1.6, 3.4, 6], CTIRE = [14, 20, 26], FLASH = 0.17, LATE = 1
export const stepOf = (t) => (t >= STEPS[2] ? 3 : t >= STEPS[1] ? 2 : t >= STEPS[0] ? 1 : 0)
/** the finger goes down and stays: nothing happens before HOLD, so a tap stays a tap */
export function hold(s) { if (s.phase !== 'play' || s.over || !['open', 'guard', 'idle'].includes(s.ph) || tired(s) || s.stag) return false; s.ch = 0; return true }
export const charging = (s) => s.ch != null && s.ch > HOLD
/** the finger goes up. True: it was a held blow · false: it was only a tap */
export function release(s) {
  const t = s.ch; s.ch = null; if (t == null || t <= HOLD) return false; const n = stepOf(t); if (!n || s.phase !== 'play' || s.over || ['ko', 'in', 'form'].includes(s.ph) || s.act?.k === 'stun') { emit(s, 'let'); return true }
  const perfect = n === 3 && t < STEPS[2] + FLASH; s.act = { k: 'heavy', t: 0 }; if (s.ph === 'power') { s.need -= n; return jolt(s) } if (s.ph === 'guard') { if (n < 2 && !has(s, 'smash')) { s.act = { k: 'stun', t: 0 }; s.combo = 0; emit(s, 'guarded'); return true } s.ph = 'open'; s.pt = 0; s.len = 0.9; emit(s, 'broke'); emit(s, 'open'); wear(s, WEAR.break) }
  s.charged = (s.charged || 0) + 1; if (perfect) s.nailed = (s.nailed || 0) + 1; s.chain = ''; s.chT = 0; emit(s, 'smash', { n, perfect }); strike(s, 'C', CHARGE[n - 1] * (perfect ? 1.45 : 1), CTIRE[n - 1]); if (n === 3 && s.ph === 'open') s.len += perfect ? 0.35 : 0.15; return true
}
export const dmgOf = (s) => 9 * s.atk * s.P * (1 + 0.25 * has(s, 'fist'))
function hurt(s, n, d = {}) { const f = s.foe; if (f.hp <= 0 || s.ph === 'form') return; n = Math.round(n * (d.counter ? 1 + (s.pas?.counter || 0) : 1)); f.hp -= n; emit(s, 'hit', { n, ...d }); if (!f.rage && f.boss && f.hp < f.max * 0.5) { f.rage = true; if (s.raid || s.match) emit(s, 'rage'); else { f.hp = Math.max(f.hp, Math.round(f.max * 0.3)); f.form = 2; s.ph = 'form'; s.pt = 0; s.chain = ''; s.act = null; emit(s, 'form') } } if (s.raid && f.hp > 0 && f.hp < (f.max * s.cut) / 3) { s.cut--; s.ph = 'ko'; s.pt = 0; emit(s, 'down') } if (f.hp <= 0) { f.hp = 0; s.ph = 'ko'; s.pt = 0; s.wins++; s.score += 100 * s.n; emit(s, 'ko', { boss: !!f.boss }) } }
const fill = (s, n) => { const a = s.meter; s.meter = Math.min(100, s.meter + n * (1 + 0.3 * has(s, 'rage') + 0.4 * has(s, 'frenzy') + (W1(s) === 'staff' ? 0.6 : 0) + (s.gear?.fill || 0))); if (a < 100 && s.meter >= 100) emit(s, 'full') }
const TIRE = { L: 5.5, H: 15, block: 12 }
const tired = (s) => s.gasp > 0
function breathe(s, n) { s.st -= n; if (s.st <= 0) { s.st = 0; s.gasp = 1.1; s.chain = ''; emit(s, 'gasp') } }
/** a tap: a light blow, or a block while his blow is on the way */
export function hit(s) {
  if (s.phase === 'play' && !s.over && s.ph === 'tell') return block(s)
  if (s.phase !== 'play' || s.over || s.ph === 'ko' || s.ph === 'in' || s.ph === 'form' || (tired(s) && s.ph !== 'power') || (s.act && s.act.t < (s.act.k === 'hit' ? (W1(s) === 'hammer' ? 0.21 : 0.1) : s.act.k === 'heavy' ? 0.26 : s.act.k === 'stun' ? 0.55 : 0.34))) return false
  s.act = { k: 'hit', t: 0, side: (s.hits % 2) * 2 - 1 }; if (s.ph === 'power') return jolt(s)
  if (s.ph === 'guard' && (has(s, 'ram') || W1(s) === 'hammer')) { s.ph = 'open'; s.pt = 0; s.len = has(s, 'ram') ? 1.3 : 0.8; emit(s, 'open') }
  if (s.ph === 'guard' && !has(s, 'smash')) { s.act = { k: 'stun', t: 0 }; s.combo = 0; s.chain = ''; emit(s, 'guarded'); if (s.pt > 0.15) { s.pt = 9 } return true }
  strike(s, 'L', 1); return true
}
/** a swipe at somebody who is open or hides behind his arms */
export function heavy(s) {
  s.ch = null
  if (s.ph === 'power') return hit(s)
  if (s.phase !== 'play' || s.over || !['open', 'guard'].includes(s.ph) || tired(s) || (s.act && s.act.t < (s.act.k === 'hit' ? 0.1 : s.act.k === 'heavy' ? 0.3 : s.act.k === 'stun' ? 0.55 : 0.34))) return false
  s.act = { k: 'heavy', t: 0 }; if (s.stag) return crush(s); if (s.ph === 'guard') { s.ph = 'open'; s.pt = 0; s.len = 0.9; s.chain = ''; emit(s, 'broke'); emit(s, 'open'); wear(s, WEAR.break) } strike(s, 'H', 2.5); return true
}
/** the one blow into a kneeling foe: he gets up afterwards, so the taps before it are free */
function crush(s) { s.stag = false; s.crushes = (s.crushes || 0) + 1; s.hits++; s.combo++; s.best = Math.max(s.best, s.combo); fill(s, 18); s.pt = 0; s.len = 0.45; emit(s, 'crush'); hurt(s, dmgOf(s) * CRUSH, { open: true, crush: true }); return true }
/** a tap at somebody who gathers power */
function jolt(s) { s.need--; s.combo++; s.best = Math.max(s.best, s.combo); emit(s, 'jolt', { left: s.need }); hurt(s, dmgOf(s) * 0.5, {}); if (s.need <= 0 && s.ph === 'power') { s.stops = (s.stops || 0) + 1; s.ph = 'open'; s.pt = 0; s.chain = ''; s.len = 1.25 + 0.3 * has(s, 'open'); emit(s, 'stopped'); emit(s, 'open'); wear(s, WEAR.stop) } return true }
function strike(s, q, mul, tire = TIRE[q]) {
  const open = s.ph === 'open', f = s.foe, w = W1(s); if (!s.stag) breathe(s, tire * (w === 'staff' ? 0.8 : 1)); s.hits++; s.combo++; s.best = Math.max(s.best, s.combo); s.chain = q === 'C' ? '' : (s.chT > 0 ? s.chain : '') + q; s.chT = q === 'C' ? 0 : 0.75; const C = open && COMBO.find((c) => c.q === s.chain); if (s.chain.length > 3 || C) s.chain = ''
  const crit = has(s, 'crit') && s.hits % (6 - has(s, 'crit')) === 0; if (has(s, 'blood') && s.hits % 12 === 0) heal(s, 3 * has(s, 'blood')); if (has(s, 'frenzy') && s.hits % 5 === 0) heal(s, 2); if (EL(s, 'light') && s.hits % 14 === 0) heal(s, 3); fill(s, (open ? 1.6 : 0.8) * Math.min(mul, 5)); if (crit && has(s, 'dragon') && open) s.len += 0.25
  const n = dmgOf(s) * mul * (q === 'L' ? 1 + (s.pas?.light || 0) : 1) * (w === 'hammer' && q === 'L' ? 2 : 1) * (f.trait === 'soft' ? (q === 'L' ? 0.6 : 1.3) : 1) * (open ? 1 + Math.min(1, s.combo * 0.02) : w === 'spear' ? 0.9 : 0.35) * (crit ? (q === 'C' ? 1.8 : has(s, 'dragon') ? 4.8 : 3) : 1) * (C ? { LLH: 1.2, HH: 1.3, LLLH: 2, LHLH: 2.6 }[C.q] : 1); if (open && EL(s, 'fire')) s.bleed = 3
  if (C) { s.finishers++; if (C.q === 'LLH') s.len += 0.45; if (C.q === 'HH') fill(s, 25); if (C.q === 'LHLH') heal(s, 6); s.st = Math.min(100, s.st + 14); emit(s, 'combo', { th: C.th, q: C.q }) }
  if (w === 'twin') { hurt(s, n * 0.62, { open, crit, heavy: q !== 'L', charge: q === 'C' }); if (f.hp > 0 && s.ph !== 'ko' && s.ph !== 'form') { s.combo++; hurt(s, n * 0.62, { open }) } } else hurt(s, n, { open, crit, heavy: q !== 'L', charge: q === 'C' }); if (EL(s, 'bolt') && f.hp > 0 && s.ph === 'open' && rnd(s) < 0.14) hurt(s, n, { open, crit: true }); wear(s, WEAR[q])
}
/** arms up: late enough is a parry */
function block(s) { if (tired(s) || (s.act && s.act.k !== 'hit' && s.act.t < 0.4)) return false; s.act = { k: 'block', t: 0 }; emit(s, 'block'); return true }
/** a swipe: duck, jump or back */
export function dodge(s, k) { s.ch = null; if (s.phase !== 'play' || s.over || s.ph === 'ko' || s.ph === 'form' || (s.act && s.act.k !== 'hit' && !(s.act.k === 'block' && s.act.t < 0.3) && s.act.t < (s.act.k === 'stun' ? 0.55 : 0.5))) return false; s.act = { k, t: 0 }; emit(s, 'dodge', { d: k }); return true }
export function ult(s) { if (s.phase !== 'play' || s.over || s.meter < 100 || !['open', 'idle', 'guard', 'tell', 'power'].includes(s.ph)) return false; s.meter = 0; s.ch = null; s.stag = false; s.ph = 'open'; s.pt = 0; s.len = 1.1; s.act = { k: 'ult', t: 0 }; s.ults = (s.ults || 0) + 1; const m = s.kit.move, D = dmgOf(s); emit(s, 'ult', { m })
  if (m === 'flurry') { for (let i = 0; i < 12 && s.foe.hp > 0 && s.ph !== 'ko'; i++) { s.combo++; s.best = Math.max(s.best, s.combo); hurt(s, D * 0.85, { open: true, ult: i === 11 }) } s.len = 1.5 } else if (m === 'drain') { hurt(s, D * 6, { ult: true }); heal(s, 35) } else if (m === 'freeze') { s.len = 3.9; hurt(s, D * 2, { ult: true }) } else if (m === 'burn') { hurt(s, D * 3, { ult: true }); s.bleed = 8; s.hot = 1.6 } else if (m === 'mirror') { hurt(s, D * 4, { ult: true }); s.free = 4 } else hurt(s, D * 9, { ult: true })
  return true }
const heal = (s, n) => { const a = s.hp; s.hp = Math.min(s.max, s.hp + n); if (s.hp > a) emit(s, 'heal', { n: Math.round(s.hp - a) }) }
function impact(s) {
  const m = s.seq[s.i]; if (s.free > 0) { s.free--; s.act = { k: m.k === 'grab' ? 'back' : NEED[m.k], t: 0.05 } } const a = s.act, up = a?.k === 'block' && m.k !== 'grab' && !m.big
  if (up && a.t <= PERFECT * 0.85 * law(s, 'eye', 1)) { s.parries++; s.perfects++; s.dodges++; s.st = Math.min(100, s.st + 25); fill(s, 16); s.act = null; emit(s, 'parry', { b: m.k }); hurt(s, dmgOf(s) * (2 + 2 * has(s, 'counter')), { counter: true }); if (s.ph === 'ko' || s.ph === 'form') return; s.ph = 'open'; s.pt = 0; s.chain = ''; s.len = 1.3 + 0.3 * has(s, 'open') + s.seq.length * 0.1; emit(s, 'open'); wear(s, WEAR.parry); return }
  if (up && a.t <= 0.7) { breathe(s, TIRE.block); const n = Math.max(1, Math.round(s.foe.dmg * 0.25 * law(s, 'hurt', 1))); s.hp = Math.max(1, s.hp - n); s.clean = false; emit(s, 'blocked', { n, b: m.k }); s.act = null; s.i++; if (s.i < s.seq.length) { s.pt = 0; emit(s, 'tell', s.seq[s.i]) } else { s.ph = 'idle'; s.pt = 0; s.len = between(s, 0.4, 0.7) } return }
  const ok = a && (m.k === 'grab' ? a.k === 'jump' || a.k === 'back' : a.k === NEED[m.k]) && a.t <= LIVE
  if (ok) { const perfect = s.act.t <= PERFECT * law(s, 'eye', 1); s.dodges++; if (!perfect && has(s, 'shade') && has(s, 'counter')) hurt(s, dmgOf(s) * 2 * has(s, 'counter'), { counter: true }); if (perfect && !has(s, 'counter') && s.kit.wpn?.k === 'sword') hurt(s, dmgOf(s) * 2, { counter: true }); if (perfect) { s.perfects++; s.perf++; fill(s, 12) } else fill(s, 5); emit(s, 'miss', { perfect, b: m.k }); if (perfect && has(s, 'counter')) hurt(s, dmgOf(s) * 3 * has(s, 'counter'), { counter: true }); if (s.ph === 'ko' || s.ph === 'form') return; s.st = Math.min(100, s.st + (perfect ? 18 : 6)); if (perfect) { wear(s, WEAR.dodge); if (s.stag) return } }
  else { s.clean = false; const held = charging(s); s.ch = null; if (held) emit(s, 'caught'); const iron = s.pas?.iron && !s.ironed ? ((s.ironed = true), 1 - s.pas.iron) : 1, n = Math.round(iron * (1 - (s.gear?.hurt || 0) - (s.pas?.hurt || 0)) * s.foe.dmg * (m.big ? POWER.dmg : 1) * (held ? 1.35 : 1) * (s.foe.rage ? 1.15 : 1) * 0.86 ** has(s, 'iron') * law(s, 'hurt', 1)); s.hp -= n; s.got = (s.got || 0) + 1; s.combo = 0; s.act = { k: 'stun', t: 0.22 }; s.chain = ''; if (s.foe.trait === 'venom') s.sick = 3; emit(s, 'harm', { n, b: m.k }); if (s.hp <= 0) { if (has(s, 'again') && !s.rose) { s.rose = true; s.hp = Math.round(s.max / 2); emit(s, 'rise') } else { s.hp = 0; s.over = true; emit(s, 'over'); return } } }
  s.i++; if (s.i < s.seq.length) { s.pt = ok ? 0 : -0.3; emit(s, 'tell', s.seq[s.i]); return } if (s.clean) { s.ph = 'open'; s.len = 1.15 + Math.min(0.9, s.perf * 0.3) + s.seq.length * 0.12 + 0.3 * has(s, 'open') + (EL(s, 'wind') ? 0.25 : 0); s.pt = 0; emit(s, 'open') } else { s.ph = 'idle'; s.pt = 0; s.len = between(s, 0.5, 0.9) }
}
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); s.offer = null; s.phase = 'play'; emit(s, 'boon', { b: k }); if (s.raid) { s.ph = 'in'; s.pt = 0.4; s.act = null } else next(s) }
function gain(s, k) { s.boons[k] = has(s, k) + 1; if (k === 'heart') { s.max += 15; heal(s, 45) } }
export function step(s, dt = DT) {
  if (s.over || s.phase === 'pick') return; s.t += dt; s.pt += dt; s.chT -= dt; if (s.ph !== 'open') s.stag = false; if (s.foe.bal < 100 && !s.stag) { s.foe.balT -= dt; if (s.foe.balT <= 0) s.foe.bal = Math.min(100, s.foe.bal + dt * 5) } if (s.gasp > 0) { s.gasp -= dt; if (s.gasp <= 0) s.st = 35 } else s.st = Math.min(100, s.st + dt * (s.act?.k === 'hit' || s.act?.k === 'heavy' ? 8 : 26) * (s.foe.trait === 'chill' ? 0.6 : 1) * (1 + (s.pas?.breath || 0)))
  if (s.pas?.wind && !s.winded && s.hp > 0 && s.hp < s.max * 0.3) { s.winded = true; heal(s, s.pas.wind) }
  if (s.sick > 0) { s.sick -= dt; s.sickT = (s.sickT || 0) + dt; if (s.sickT > 0.6) { s.sickT = 0; s.hp = Math.max(1, s.hp - 2); emit(s, 'sick') } } if (s.foe.trait === 'regrow' && (s.ph === 'idle' || s.ph === 'guard') && s.foe.hp > 0 && !(s.bleed > 0)) s.foe.hp = Math.min(s.foe.max * (s.foe.form > 1 ? 0.5 : 1), s.foe.hp + s.foe.max * 0.014 * dt)
  if (s.ch != null) { if (s.ph === 'ko' || s.ph === 'form' || s.ph === 'in') s.ch = null; else { const a = stepOf(s.ch); s.ch += dt; const b = stepOf(s.ch); if (b > a) emit(s, 'charge', { n: b }); if (s.ch > STEPS[2] + LATE) { s.ch = null; emit(s, 'late'); breathe(s, 45) } } }
  if (s.ph === 'form') { if (s.pt > 1.3) { s.ph = 'idle'; s.pt = 0; s.len = 0.3; s.plans = 2; s.foe.tempo *= 0.94; s.st = 100 } return } if (s.bleed > 0 && s.ph !== 'ko' && s.ph !== 'in') { s.bleed -= dt; s.tickT = (s.tickT || 0) + dt; if (s.tickT > 0.5) { s.tickT = 0; hurt(s, dmgOf(s) * 0.45 * (s.hot || 1), { burn: true }); if (s.bleed <= 0) s.hot = 1 } } if (s.act) { s.act.t += dt; if (s.act.t > (s.act.k === 'hit' ? 0.24 : s.act.k === 'heavy' ? 0.34 : s.act.k === 'block' ? 0.75 : s.act.k === 'ult' ? 0.7 : s.act.k === 'stun' ? 0.6 : 0.52)) s.act = null }
  if (s.ph === 'in' && s.pt > 1.15) { s.ph = 'idle'; s.pt = 0; s.len = 0.35; emit(s, 'go') }
  else if (s.ph === 'idle' && s.pt > s.len) { if ((s.n > 1 || s.foe.tier) && rnd(s) < 0.22 + law(s, 'guard')) { s.ph = 'guard'; s.pt = 0; s.len = between(s, 0.7, 1.1); emit(s, 'guard') } else if ((s.n > 1 || s.foe.tier) && (s.plans || 0) > 0 && !s.gather && rnd(s) < 0.2) { s.gather = 1; s.ph = 'power'; s.pt = 0; s.len = POWER.t * (1 + 0.07 * has(s, 'eye')) * (1 + s.kit.calm); s.need = POWER.n + (s.foe.boss ? 1 : 0); emit(s, 'power', { n: s.need }) } else { s.gather = 0; plan(s) } }
  else if (s.ph === 'power' && s.pt > s.len) { s.seq = [{ k: ['high', 'low', 'push'][int(s, 3)], t: tellOf(s) * 0.9, big: true }]; s.i = 0; s.clean = true; s.perf = 0; s.ph = 'tell'; s.pt = 0; emit(s, 'unleash'); emit(s, 'tell', s.seq[0]) }
  else if (s.ph === 'guard' && s.pt > s.len) plan(s)
  else if (s.ph === 'tell') { const m = s.seq[s.i]; if (m.to && s.pt > m.t * 0.42) { m.k = m.to; m.to = null; emit(s, 'feint', { b: m.k }) } if (s.pt >= m.t) impact(s) }
  else if (s.ph === 'open' && s.pt > s.len) { s.stag = false; s.chain = ''; if (s.foe.trait === 'shell') { s.ph = 'guard'; s.pt = 0; s.len = 1.1; emit(s, 'guard'); return } s.ph = 'idle'; s.pt = 0; s.len = between(s, 0.35, 0.8) * Math.max(0.6, 1 - s.n * 0.02) }
  else if (s.ph === 'ko' && s.pt > 1.25) { if ((s.match || s.raid || (s.line && s.n >= s.line.length)) && s.foe.hp <= 0) { s.won = true; s.over = true; emit(s, 'won'); return } heal(s, 14); offerNow(s, BOONS) }
}
/** tests: skill = chance to answer rightly; reaction about a quarter second; better players know the finishers */
export function bot(s, skill = 0.8, held = false) {
  if (s.phase !== 'play') return
  if (held && s.ch != null) { const want = s.aim ?? 0; if (s.ch >= want) release(s); return } if (held && s.ph === 'open' && s.pt < 0.12 && s.meter < 100 && s.len > 1.05 && s.st > 40) { if (hold(s)) { s.aim = STEPS[2] + 0.02 + rnd(s) * (1.05 - skill) * 0.6; return } }
  if (s.ph === 'power') { if (s.meter >= 100) ult(s); else if (rnd(s) < 0.03 + skill * 0.11) hit(s); return } if (s.stag) { if (s.len - s.pt < 0.35 + (1 - skill) * 1.4) heavy(s); else if (rnd(s) < 0.11) hit(s); return }
  if (s.ph === 'guard') { if (rnd(s) < 0.02 + skill * 0.05) heavy(s) } else if (s.ph === 'open') { if (s.meter >= 100) ult(s); if (rnd(s) > 0.11 || (s.st < 18 && rnd(s) < skill)) return; const want = skill > 0.6 ? (s.len - s.pt > 0.9 ? 'LHLH' : 'LLH') : '', q = want[s.chT > 0 ? s.chain.length : 0]; if (q === 'H' || (!q && rnd(s) < 0.2)) heavy(s); else hit(s) } else if (s.ph === 'idle') { if (rnd(s) < 0.03) hit(s) }
  else if (s.ph === 'tell') { const m = s.seq[s.i]; if (m.think !== s.i + m.k) { m.think = s.i + m.k; const n = m.k === 'grab' ? 'back' : NEED[m.k]; s.ch = null; m.go = rnd(s) < skill ? (skill > 0.85 && m.k !== 'grab' && rnd(s) < 0.3 ? 'block' : n) : ['duck', 'jump', 'back', 'block'][int(s, 4)]; m.when = Math.max(s.pt + 0.24, m.t - between(s, 0.05, m.go === 'block' ? 0.22 : 0.36)) } if (m.go && s.pt >= m.when) { m.go === 'block' ? block(s) : dodge(s, m.go); m.go = null } }
}
