/**
 * สังเวียนประจัญบาน — one foe after another. Every blow is shown before it lands: high (duck, swipe down), low (jump, swipe up), thrust
 * (step back, swipe sideways). Answer the whole string and he stands open: hit him with taps. Late answers count as perfect and open
 * him longer. A raised guard throws you back. A gift after every win, a champion every fifth. Ends when you are down.
 */
import { DT, seedOf, rnd, between, int, emit } from './kit.js'

export const NEED = { high: 'duck', low: 'jump', push: 'back' }, LIVE = 0.42, PERFECT = 0.17
/** tempo: length of a tell · string: how many blows in a row · w: which blows he likes · trick: chance to change his mind */
export const FOES = [
  { id: 'goblin', th: 'ก็อบลินนักขโมย', tempo: 1, w: [3, 1, 1] }, { id: 'wolf', th: 'หมาป่าเทา', tempo: 0.9, w: [1, 3, 2] }, { id: 'bandit', th: 'หัวหน้าโจรป่า', tempo: 0.95, w: [2, 2, 2] }, { id: 'boar', th: 'หมูป่าดุ', tempo: 1.05, w: [0, 1, 4] },
  { id: 'king_slime', th: 'ราชาสไลม์', boss: true, tempo: 1.1, w: [2, 3, 2] }, { id: 'scorpion', th: 'แมงป่องทราย', tempo: 0.85, w: [3, 1, 3] }, { id: 'penguin', th: 'เพนกวินนักรบ', tempo: 0.9, w: [2, 3, 1] }, { id: 'owlbear', th: 'นกฮูกหมี', tempo: 1.1, w: [4, 1, 2] }, { id: 'imp', th: 'อิมป์ไฟ', tempo: 0.8, w: [1, 1, 3] },
  { id: 'ent', th: 'พฤกษาโบราณ', boss: true, tempo: 1.15, w: [3, 3, 2] }, { id: 'jackal', th: 'จิ้งจอกทอง', tempo: 0.82, w: [2, 2, 2] }, { id: 'yeti_jr', th: 'เยติน้อย', tempo: 1, w: [3, 2, 2] }, { id: 'mummy', th: 'มัมมี่', tempo: 1.2, w: [2, 1, 3] }, { id: 'armor', th: 'ชุดเกราะผีสิง', tempo: 1, w: [3, 2, 3] },
  { id: 'sphinx', th: 'สฟิงซ์', boss: true, tempo: 1, w: [2, 2, 3] }, { id: 'frost_knight', th: 'อัศวินน้ำแข็ง', tempo: 0.95, w: [3, 2, 3] }, { id: 'hellhound', th: 'หมานรก', tempo: 0.78, w: [1, 4, 3] }, { id: 'iron_golem', th: 'โกเลมเหล็ก', tempo: 1.2, w: [4, 2, 2] }, { id: 'death_knight', th: 'อัศวินมรณะ', tempo: 0.85, w: [3, 3, 3] },
  { id: 'red_dragon', th: 'มังกรเพลิง', boss: true, tempo: 0.95, w: [3, 3, 3] },
]
export const BOONS = {
  fist: { th: 'หมัดหนัก', d: 'ตีแรงขึ้น 25%', e: '💪' }, heart: { th: 'ใจสู้', d: 'พลังสูงสุด +15 และฟื้น 45', e: '❤' }, eye: { th: 'ตาไว', d: 'ท่าของคู่ต่อสู้ช้าลง 7%', e: 'rl_glasses', max: 4 }, counter: { th: 'สวนกลับ', d: 'หลบเฉียดฉิว สวนทันทีแรงเท่า 3 หมัด', e: '⚡', max: 3 },
  open: { th: 'ซ้ำให้น่วม', d: 'คู่ต่อสู้เปิดช่องนานขึ้น 0.3 วินาที', e: '⏳', max: 3 }, smash: { th: 'ทุบการ์ด', d: 'ตีใส่การ์ดได้ ไม่โดนดีดกลับ', e: '🔨', max: 1 }, iron: { th: 'หนังเหนียว', d: 'โดนแล้วเจ็บน้อยลง 14%', e: '🛡️', max: 4 }, blood: { th: 'กระหายเลือด', d: 'ตีครบ 12 ที ฟื้น 3', e: '💧', max: 3 },
  rage: { th: 'เลือดร้อน', d: 'เกจท่าไม้ตายเต็มไวขึ้น 30%', e: '🔥', max: 3 }, crit: { th: 'จุดตาย', d: 'ทุกหมัดที่ 5 แรง 3 เท่า', e: '🎯', max: 2 }, again: { th: 'ลุกอีกครั้ง', d: 'ล้มแล้วลุกได้ 1 หน พลังครึ่งหนึ่ง', e: 'sk_heal', max: 1 },
}
const has = (s, k) => s.boons[k] || 0
/** opt.match { th, spr, w, lv, hp, atk }: one opponent, one round · opt.raid { id, th, phase }: the month's boss, a gift at two thirds and one third of his life */
export function init(seed, opt = {}) { const s = { match: opt.match || null, raid: opt.raid || null, atk: opt.match?.atk || 1, rs: seedOf(seed), t: 0, ev: [], n: 0, wins: 0, hp: 100, max: 100, act: null, foe: null, ph: 'in', pt: 0, seq: [], i: 0, clean: true, perf: 0, combo: 0, best: 0, hits: 0, meter: 0, dodges: 0, perfects: 0, boons: {}, offer: null, phase: 'play', over: false, score: 0 }; if (s.match) { s.max = s.hp = s.match.hp || 100 } next(s); return s }
function next(s) {
  if (s.match || s.raid) { const m = s.match, r = s.raid; s.n = m ? 1 + (m.lv || 0) * 3 : 3 + (r.phase || 1) * 3; const hp = Math.round(m ? 230 + (m.lv || 0) * 55 : 620 + (r.phase || 1) * 90); s.foe = { id: m ? null : r.id, spr: m ? m.spr : null, th: (m || r).th, boss: !m, tempo: 1, w: m?.w || [3, 3, 3], hp, max: hp, rage: false, dmg: m ? 12 + (m.lv || 0) * 2.4 : 13 + (r.phase || 1) * 1.8, lap: 0 }; s.ph = 'in'; s.pt = 0; s.act = null; s.cut = 2; emit(s, 'foe', { th: s.foe.th, boss: !m, n: 1 }); return } const i = s.n % FOES.length, F = FOES[i], lap = Math.floor(s.n / FOES.length); s.n++; const hp = Math.round((F.boss ? 250 : 135) * 1.17 ** (s.n - 1)); s.foe = { ...F, hp, max: hp, rage: false, dmg: (F.boss ? 17 : 12) + s.n * 1.15, lap }; s.ph = 'in'; s.pt = 0; s.act = null; emit(s, 'foe', { th: F.th, boss: !!F.boss, n: s.n }) }
export const tellOf = (s) => Math.max(0.4, (1.02 - Math.min(0.42, (s.n - 1) * 0.021)) * s.foe.tempo * (s.foe.rage ? 0.86 : 1)) * (1 + 0.07 * has(s, 'eye'))
function plan(s) { const n = 1 + int(s, Math.min(4, 1 + Math.floor((s.n + 1) / 2.6) + (s.foe.boss ? 1 : 0))), k = ['high', 'low', 'push'], W = s.foe.w, sum = W[0] + W[1] + W[2]; s.seq = Array.from({ length: n }, (_, i) => { let r = rnd(s) * sum, j = 0; while ((r -= W[j]) > 0 && j < 2) j++; const o = { k: k[j], t: tellOf(s) * (i ? 0.78 : 1) * (s.n > 5 && rnd(s) < 0.2 ? 1.45 : 1) }; if (s.n > 3 && rnd(s) < Math.min(0.32, s.n * 0.018)) o.to = k[(j + 1 + int(s, 2)) % 3]; return o }); s.i = 0; s.clean = true; s.perf = 0; s.ph = 'tell'; s.pt = 0; emit(s, 'tell', s.seq[0]) }
export const dmgOf = (s) => 9 * s.atk * (1 + 0.25 * has(s, 'fist'))
function hurt(s, n, d = {}) { const f = s.foe; if (f.hp <= 0) return; n = Math.round(n); f.hp -= n; emit(s, 'hit', { n, ...d }); if (!f.rage && f.boss && f.hp < f.max * 0.5 && f.hp > 0) { f.rage = true; emit(s, 'rage') } if (s.raid && f.hp > 0 && f.hp < (f.max * s.cut) / 3) { s.cut--; s.ph = 'ko'; s.pt = 0; emit(s, 'down') } if (f.hp <= 0) { f.hp = 0; s.ph = 'ko'; s.pt = 0; s.wins++; s.score += 100 * s.n; emit(s, 'ko', { boss: !!f.boss }) } }
const fill = (s, n) => { const a = s.meter; s.meter = Math.min(100, s.meter + n * (1 + 0.3 * has(s, 'rage'))); if (a < 100 && s.meter >= 100) emit(s, 'full') }
/** a tap */
export function hit(s) {
  if (s.phase !== 'play' || s.over || s.ph === 'ko' || s.ph === 'in' || (s.act && s.act.t < (s.act.k === 'hit' ? 0.1 : s.act.k === 'stun' ? 0.55 : 0.34))) return false
  if (s.ph === 'tell') return false; s.act = { k: 'hit', t: 0, side: (s.hits % 2) * 2 - 1 }
  if (s.ph === 'guard' && !has(s, 'smash')) { s.act = { k: 'stun', t: 0 }; s.combo = 0; emit(s, 'guarded'); if (s.pt > 0.15) { s.pt = 9 } return true }
  const open = s.ph === 'open'; s.hits++; s.combo++; s.best = Math.max(s.best, s.combo); const crit = has(s, 'crit') && s.hits % (6 - has(s, 'crit')) === 0; if (has(s, 'blood') && s.hits % 12 === 0) heal(s, 3 * has(s, 'blood')); fill(s, open ? 1.6 : 0.8); hurt(s, dmgOf(s) * (open ? 1 + Math.min(1, s.combo * 0.02) : 0.35) * (crit ? 3 : 1), { open, crit }); return true
}
/** a swipe: duck, jump or back */
export function dodge(s, k) { if (s.phase !== 'play' || s.over || s.ph === 'ko' || (s.act && s.act.k !== 'hit' && s.act.t < (s.act.k === 'stun' ? 0.55 : 0.5))) return false; s.act = { k, t: 0 }; emit(s, 'dodge', { d: k }); return true }
export function ult(s) { if (s.phase !== 'play' || s.over || s.meter < 100 || !['open', 'idle', 'guard', 'tell'].includes(s.ph)) return false; s.meter = 0; s.ph = 'open'; s.pt = 0; s.len = 1.1; s.act = { k: 'ult', t: 0 }; emit(s, 'ult'); hurt(s, dmgOf(s) * 9, { ult: true }); return true }
const heal = (s, n) => { const a = s.hp; s.hp = Math.min(s.max, s.hp + n); if (s.hp > a) emit(s, 'heal', { n: Math.round(s.hp - a) }) }
function impact(s) {
  const m = s.seq[s.i], ok = s.act && s.act.k === NEED[m.k] && s.act.t <= LIVE
  if (ok) { const perfect = s.act.t <= PERFECT; s.dodges++; if (perfect) { s.perfects++; s.perf++; fill(s, 12) } else fill(s, 5); emit(s, 'miss', { perfect, b: m.k }); if (perfect && has(s, 'counter')) hurt(s, dmgOf(s) * 3 * has(s, 'counter'), { counter: true }); if (s.ph === 'ko') return }
  else { s.clean = false; const n = Math.round(s.foe.dmg * (s.foe.rage ? 1.15 : 1) * 0.86 ** has(s, 'iron')); s.hp -= n; s.combo = 0; s.act = { k: 'stun', t: 0.22 }; emit(s, 'harm', { n, b: m.k }); if (s.hp <= 0) { if (has(s, 'again') && !s.rose) { s.rose = true; s.hp = Math.round(s.max / 2); emit(s, 'rise') } else { s.hp = 0; s.over = true; emit(s, 'over'); return } } }
  s.i++; if (s.i < s.seq.length) { s.pt = ok ? 0 : -0.3; emit(s, 'tell', s.seq[s.i]); return } if (s.clean) { s.ph = 'open'; s.len = 1.15 + Math.min(0.9, s.perf * 0.3) + s.seq.length * 0.12 + 0.3 * has(s, 'open'); s.pt = 0; emit(s, 'open') } else { s.ph = 'idle'; s.pt = 0; s.len = between(s, 0.5, 0.9) }
}
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; s.boons[k] = has(s, k) + 1; if (k === 'heart') { s.max += 15; heal(s, 45) } s.offer = null; s.phase = 'play'; emit(s, 'boon', { b: k }); if (s.raid) { s.ph = 'in'; s.pt = 0.4; s.act = null } else next(s) }
export function step(s, dt = DT) {
  if (s.over || s.phase === 'pick') return; s.t += dt; s.pt += dt; if (s.act) { s.act.t += dt; if (s.act.t > (s.act.k === 'hit' ? 0.24 : s.act.k === 'ult' ? 0.7 : s.act.k === 'stun' ? 0.6 : 0.52)) s.act = null }
  if (s.ph === 'in' && s.pt > 1.15) { s.ph = 'idle'; s.pt = 0; s.len = 0.35; emit(s, 'go') }
  else if (s.ph === 'idle' && s.pt > s.len) { if (s.n > 1 && rnd(s) < 0.22) { s.ph = 'guard'; s.pt = 0; s.len = between(s, 0.7, 1.1); emit(s, 'guard') } else plan(s) }
  else if (s.ph === 'guard' && s.pt > s.len) plan(s)
  else if (s.ph === 'tell') { const m = s.seq[s.i]; if (m.to && s.pt > m.t * 0.42) { m.k = m.to; m.to = null; emit(s, 'feint', { b: m.k }) } if (s.pt >= m.t) impact(s) }
  else if (s.ph === 'open' && s.pt > s.len) { s.ph = 'idle'; s.pt = 0; s.len = between(s, 0.35, 0.8) * Math.max(0.6, 1 - s.n * 0.02) }
  else if (s.ph === 'ko' && s.pt > 1.25) { if ((s.match || s.raid) && s.foe.hp <= 0) { s.won = true; s.over = true; emit(s, 'won'); return } heal(s, 14); const l = Object.keys(BOONS).filter((k) => has(s, k) < (BOONS[k].max || 99)); s.offer = []; while (s.offer.length < 3 && l.length) s.offer.push(l.splice(int(s, l.length), 1)[0]); s.phase = 'pick'; emit(s, 'pick') }
}
/** tests: skill = chance to answer rightly; reaction about a quarter second */
export function bot(s, skill = 0.8) { if (s.phase !== 'play') return; if (s.ph === 'open' || s.ph === 'idle') { if (rnd(s) < 0.11) hit(s); if (s.meter >= 100 && s.ph === 'open') ult(s) } else if (s.ph === 'tell') { const m = s.seq[s.i]; if (m.think !== s.i + m.k) { m.think = s.i + m.k; m.go = rnd(s) < skill ? NEED[m.k] : ['duck', 'jump', 'back'][int(s, 3)]; m.when = Math.max(s.pt + 0.24, m.t - between(s, 0.05, 0.36)) } if (m.go && s.pt >= m.when) { dodge(s, m.go); m.go = null } } }
