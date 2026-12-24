/**
 * สังเวียนมอน (owner 22 Dec 2026: raise monsters and take a team to fight). Rules only: who can be invited, how they grow, what
 * they eat, who stands in each arena, the monthly ladder and the tower. The fight itself is lib/play/fling.js.
 * Saved in rpg data farm.ring: { own: { id: { at, xp, bond, pers, glow } }, team: [id ×4], arena: { map: { stage: stars } },
 * tower, ladder: { mo, rank, crowns }, fed: { d, n: {id} }, hab: { d, n } }. Numbers merge by the larger one across devices.
 * It pays honour: stars, badges, crowns, and 3 tickets a month for the champion, inside the weekly ticket cap.
 */
import { MAPS, MON_BY_ID, MAP_BY_ID } from './farmData'
import { MON_ARCH, ARCH, monStats } from './combatStats'
import { rng } from './arcade/kit'

export const MAX_LV = 60, TEAM = 4, FEEDS = 5, STARTERS = ['slime_g', 'rabbit', 'mushroom'], CHAMP_TICKETS = 3
/** three elements in a circle: each beats the next */
export const ELEM = { leaf: { th: 'ใบไม้', e: 'el_leaf', c: '#22c55e', beats: 'water' }, water: { th: 'น้ำ', e: 'el_water', c: '#0ea5e9', beats: 'fire' }, fire: { th: 'ไฟ', e: 'el_fire', c: '#f97316', beats: 'leaf' } }
const RING = ['leaf', 'water', 'fire'], HOME = { meadow: 0, forest: 0, mine: 2, swamp: 1, desert: 2, snow: 1, volcano: 2, shadow: 1, core: 0 }
export const LIST = [...MAPS.flatMap((m) => m.mons), MON_BY_ID.core_knight, MON_BY_ID.core_warden]
const POS = Object.fromEntries(LIST.map((m, i) => [m.id, i]))
export const elemOf = (id) => { const m = MON_BY_ID[id]; return RING[(HOME[m.map] + (m.kind === 'normal' && POS[id] % 3 === 2 ? 1 : 0)) % 3] }
export { edge } from './play/elem.js'
/** what a personality changes */
export const PERS = { brave: { th: 'กล้าหาญ', fx: 'พลังโจมตี +8%' }, sturdy: { th: 'อดทน', fx: 'พลังชีวิต +8%' }, quick: { th: 'ใจร้อน', fx: 'พุ่งเร็วขึ้น' }, wise: { th: 'ช่างคิด', fx: 'ท่าช่วยเพื่อนแรงขึ้น 10%' }, lucky: { th: 'ขี้เล่น', fx: 'โอกาสตีแรง +8%' } }
/** one skill per archetype */
export const SKILL = {
  B: { th: 'ฟันกากบาท', tx: 'เพื่อนแตะแล้วฟันยาวทั้งแนวตั้งและแนวนอน', atk: 1 }, S: { th: 'รัวเร็ว', tx: 'เพื่อนแตะแล้วยิงกระสุนไล่เป้า 6 นัด', atk: 1 }, R: { th: 'พุ่งทุบ', tx: 'เพื่อนแตะแล้วส่งให้พุ่งแรงและเจ็บขึ้น', atk: 1 }, T: { th: 'โล่หมู่', tx: 'เพื่อนแตะแล้วตานี้โดนเบาลง' },
  C: { th: 'ระเบิดเวท', tx: 'เพื่อนแตะแล้วระเบิดวงกว้างรอบตัว', atk: 1, all: 1 }, P: { th: 'แสงเยียวยา', tx: 'เพื่อนแตะแล้วฟื้นหัวใจทีม' }, X: { th: 'หมอกพิษ', tx: 'เพื่อนแตะแล้วศัตรูใกล้ ๆ เจ็บและตีช้าลง 1 ตา', atk: 1 }, E: { th: 'หายตัว', tx: 'ทะลุศัตรู และส่งแรงให้เพื่อนที่แตะ' },
  G: { th: 'แผ่นดินไหว', tx: 'เพื่อนแตะแล้วศัตรูทุกตัวโดนพร้อมกัน', atk: 1, all: 1 }, H: { th: 'คำรามศึก', tx: 'เพื่อนแตะแล้วนัดนั้นแรงขึ้น' },
}
export const archOf = (id) => MON_ARCH[id] || 'B'
export const roleOf = (id) => ARCH[archOf(id)].name

/* ---------- growing ---------- */
export const needXp = (lv) => Math.round(30 + lv * 14 + lv * lv * 1.1)
export function lvOf(xp = 0) { let lv = 1, x = xp; while (lv < MAX_LV && x >= needXp(lv)) { x -= needXp(lv); lv++ } return { lv, into: Math.floor(x), need: lv >= MAX_LV ? 0 : needXp(lv) } }
export const xpFor = (lv) => { let t = 0; for (let i = 1; i < lv; i++) t += needXp(i); return t }
export const heartsOf = (bond = 0) => Math.min(5, Math.floor(bond / 12))
export const SKILL2 = 3 // hearts that make the skill stronger
/** every heart is worth something (owner 24 Dec 2026) */
export const HEART_FX = ['พลังโจมตี +3%', 'พลังชีวิต +5%', 'สกิลแรงขึ้น 25%', 'เริ่มสู้พร้อมเกจ 1 ใน 3', 'ปลุกพลังถูกลง 25% และเฝ้าป้อมเก่งขึ้น']
export const GLOW_LV = 30
/** the glowing form: level 30, or level 20 for a kind whose glowing one was beaten in the hunt */
export const canGlow = (o, id, glowDex = {}) => !o.glow && (lvOf(o.xp).lv >= GLOW_LV || (lvOf(o.xp).lv >= 20 && (glowDex[id] || 0) > 0))
/** the fighter that steps into the ring */
export function fighter(id, { lv = 1, glow = 0, pers = null, bond = 0, aw = 0 } = {}) { // aw: awakened with monster cores, 5% a step
  const v = monStats(id), m = MON_BY_ID[id], ht = heartsOf(bond), k = (1 + aw * 0.05) * (1 + (lv - 1) * 0.07) * (glow ? 1.12 : 1) * ({ elite: 1.04, boss: 1.08 }[m.kind] || 1), magic = v.mag > v.atk
  return {
    id, name: m.name, lv, glow: glow ? 1 : 0, el: elemOf(id), ar: archOf(id), magic, pers,
    max: Math.round((230 + v.ten * 36 + v.def * 11 + v.res * 8) * k * (pers === 'sturdy' ? 1.08 : 1) * (ht >= 2 ? 1.05 : 1)), atk: (9 + Math.max(v.atk, v.mag) * 2.6) * k * (pers === 'brave' ? 1.08 : 1) * (ht >= 1 ? 1.03 : 1), start: ht >= 4 ? 1 : 0, aw,
    def: v.def, res: v.res, gap: (2.15 - v.spd * 0.2) * (pers === 'quick' ? 0.92 : 1), charge: (7.2 + v.spd * 0.35 + v.mag * 0.25) * (pers === 'wise' ? 1.1 : 1), crit: 0.06 + (pers === 'lucky' ? 0.08 : 0), sk: heartsOf(bond) >= SKILL2 ? 1.25 : 1,
  }
}
export const mine = (ring, id) => { const o = ring.own?.[id]; return o ? fighter(id, { lv: lvOf(o.xp).lv, glow: o.glow, pers: o.pers, bond: o.bond, aw: o.aw || 0 }) : null }
/** how his team looks and helps in the free game: kinds and skills only, everybody equally strong, so records compare */
export const ringLook = (ring) => (ring?.team || []).map((id) => mine(ring, id)).filter(Boolean).map((f) => ({ id: f.id, glow: f.glow, ar: f.ar, el: f.el }))
export const powerOf = (f) => Math.round((f.max * 0.12 + f.atk * 5 / f.gap * 1.6) * 1.0)

/* ---------- inviting ---------- */
/** wins against a kind before it may be invited */
export const NEED = { normal: 10, elite: 12, boss: 8 }
export const askState = (id, dex = {}, own = {}) => { const need = NEED[MON_BY_ID[id].kind], n = dex[id] || 0; return { own: !!own[id], need, n, ok: !own[id] && n >= need } }
export const persOf = (id, day) => Object.keys(PERS)[rng(`${id}:${day}`).int(5)]
export const newOne = (id, day, xp = 0) => ({ at: day, xp, bond: 0, pers: persOf(id, day), glow: 0 })
/** an invited one starts a little under the team, so it can join at once */
export const joinXp = (ring) => { const l = (ring.team || []).map((id) => ring.own?.[id]).filter(Boolean).map((o) => lvOf(o.xp).lv); return l.length ? xpFor(Math.max(1, Math.round(l.reduce((a, b) => a + b, 0) / l.length) - 4)) : 0 }

/* ---------- food and habits ---------- */
/** EXP of one piece: materials of its own land taste best; a fish is a feast */
export function foodXp(id, k) { const m = MON_BY_ID[id], own = (m.mats?.[k] || 0) > 0, land = (MAP_BY_ID[m.map].mats || []).includes(k); return own ? 60 : land ? 40 : 22 }
export const FISH_XP = { common: 60, uncommon: 90, rare: 140, epic: 220 }
export const HABIT_XP = 25 // each real habit done today, for every one of the team
export const HABIT_MAX = 8

/* ---------- arenas, tower, ladder ---------- */
export const STAGES = 5
const BASE = { meadow: 1, forest: 8, mine: 15, swamp: 22, desert: 29, snow: 36, volcano: 43, shadow: 50 }
const pickOf = (r, l) => l.splice(r.int(l.length), 1)[0]
export function arenaTeam(map, st) {
  const m = MAP_BY_ID[map], r = rng(`ring:${map}:${st}`), norm = m.mons.filter((x) => x.kind === 'normal').map((x) => x.id), lv = BASE[map] + st * 1.5, t = [pickOf(r, norm), pickOf(r, norm), pickOf(r, norm)]
  if (st >= 2) t.push(pickOf(r, norm)); if (st === 3) t[1] = m.mons.find((x) => x.kind === 'elite').id; if (st === 4) { t[1] = m.mons.find((x) => x.kind === 'boss').id; t[2] = m.mons.find((x) => x.kind === 'elite').id }
  return t.map((id, i) => fighter(id, { lv: Math.max(1, Math.round(lv + (st === 4 && i === 1 ? 2 : 0))), glow: st === 4 && i === 1 ? 1 : 0 }))
}
export const arenaLv = (map, st) => Math.max(1, Math.round(BASE[map] + st * 1.5))
/** stage st of a map opens after the one before it; a map opens after the third stage of the map before */
export const arenaOpen = (ring, map, st) => { const A = ring.arena || {}; if (st > 0) return (A[map]?.[st - 1] || 0) > 0; const i = MAPS.findIndex((m) => m.id === map); return i <= 0 || (A[MAPS[i - 1].id]?.[2] || 0) > 0 }
export const badge = (ring, map) => (ring.arena?.[map]?.[4] || 0) > 0
export const starsAll = (ring) => Object.values(ring.arena || {}).reduce((t, m) => t + Object.values(m).reduce((a, b) => a + b, 0), 0)
/** what a finished fight earns: 1 won, 2 with half the life left, 3 and in few throws */
export const SHOTS3 = 11
export const starsOf = (r) => (r.win ? 1 + (r.hp >= 0.5 ? 1 : 0) + (r.hp >= 0.5 && r.shots <= SHOTS3 ? 1 : 0) : 0)
export function towerTeam(f) { const r = rng(`tower:${f}`), pool = LIST.filter((m) => m.kind === (f % 10 === 0 ? 'boss' : f % 5 === 0 ? 'elite' : 'normal')).map((m) => m.id), all = LIST.filter((m) => m.kind === 'normal').map((m) => m.id), lv = Math.round(2 + f * 1.15); return [pickOf(r, pool), pickOf(r, all), pickOf(r, all), ...(f > 5 ? [pickOf(r, all)] : [])].map((id) => fighter(id, { lv, glow: f > 25 ? 1 : 0 })) }
/** ten townspeople; each keeps the kinds that suit them. The month shuffles their teams, never their order. */
export const RIVALS = [
  { id: 'npc_farmer', th: 'ชาวนา', maps: ['meadow'] }, { id: 'npc_baker', th: 'คนทำขนมปัง', maps: ['meadow', 'forest'] }, { id: 'npc_fisher', th: 'ชาวประมง', maps: ['swamp'] }, { id: 'npc_bard', th: 'นักกวีพเนจร', maps: ['forest', 'desert'] }, { id: 'npc_guard', th: 'ทหารยาม', maps: ['mine', 'forest'] },
  { id: 'npc_merchant', th: 'พ่อค้า', maps: ['desert', 'mine'] }, { id: 'npc_teacher', th: 'ครูบรรณารักษ์', maps: ['snow', 'swamp'] }, { id: 'npc_alchemist', th: 'นักเล่นแร่แปรธาตุ', maps: ['volcano', 'swamp'] }, { id: 'npc_smith', th: 'ช่างตีเหล็ก', maps: ['volcano', 'mine'] }, { id: 'npc_guild', th: 'หัวหน้ากิลด์นักล่า', maps: ['shadow', 'snow', 'volcano'], last: true },
]
export const TOP = RIVALS.length
/** rival n (0 = first) of the month, a little under to a little over the player's own team */
export function rivalTeam(mo, n, myLv) { const R = RIVALS[n], r = rng(`ladder:${mo}:${n}`), pool = R.maps.flatMap((m) => MAP_BY_ID[m].mons.map((x) => x)).filter((x) => x.kind === 'normal').map((x) => x.id), lv = Math.max(1, Math.round(myLv - 3 + n * 0.55)), t = [pickOf(r, pool), pickOf(r, pool), pickOf(r, pool), pickOf(r, pool)]; if (n >= 5) t[1] = MAP_BY_ID[R.maps[0]].mons.find((x) => x.kind === 'elite').id; if (R.last) t[1] = MAP_BY_ID[R.maps[0]].mons.find((x) => x.kind === 'boss').id; return t.map((id) => fighter(id, { lv, glow: n >= 7 ? 1 : 0 })) }
export const ladderOf = (ring, mo) => (ring.ladder?.mo === mo ? ring.ladder : { mo, rank: 0, crowns: ring.ladder?.crowns || 0 })
export const teamLv = (ring) => { const l = (ring.team || []).map((id) => ring.own?.[id]).filter(Boolean).map((o) => lvOf(o.xp).lv); return l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : 1 }
/** EXP for everyone who came, win or lose */
export const fightXp = (foes, win, n = 0) => Math.round(foes.reduce((t, f) => t + 14 + f.lv * 5, 0) * (win ? 1 : 0.4) * (n ? 0.6 : 1))
export const MILES = [5, 10, 20, 30, 40, 50]
