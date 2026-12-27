/**
 * The new games by id, which old activity game each one replaces, and how a run is graded. An activity asks for a short run with a
 * goal and gets { q 0..1, … } back, exactly what the old game gave: every reward and cap behind it stays as it was.
 * The free runs of the game hall never end by a goal and pay nothing: only a personal record.
 */
import * as ride from './kart.js' // the sled until 26 Dec 2026; its id stays, stars and prizes hang on it
import * as delve from './delve.js'
import * as fort from './fort.js'
import * as brawl from './brawl.js'
import * as blade from './blade.js'
import * as fling from './fling.js'
import * as pot from './pot.js'
import * as keep from './keep.js'
import { gradeRaid } from './raid.js'
import { gradeSneak } from './sneak.js'
import { clamp } from './kit.js'
import { ACT_NAME } from '../gameNames.js'

export const PLAY = { ride, delve, fort, brawl, blade, fling, pot }
/** some games play by richer rules when there is something to reach (a stage, an activity); without an end they stay as they were */
export const STAGE_PLAY = { fort: keep }
export const rulesOf = (id, goal) => (goal && STAGE_PLAY[id]) || PLAY[id]
export const PLAY_IC = { ride: '🐫', delve: '🏮', fort: '🏰', brawl: '👑', blade: '🔨', fling: '🐾', pot: '🌿' }
/** old arcade game → the one played now */
export const NOW = { siege: 'fort', boss: 'brawl', duel: 'brawl', dungeon: 'delve', forge: 'blade', garden: 'pot', shop: 'pot', caravan: 'ride' }
const LV = { beginner: 0, challenger: 1, master: 2, grand: 3 }
/** the options an activity used to give, as a goal of the new game and one line that says it */
export function goalOf(old, opt = {}, look = {}) {
  const hard = Math.max(0, Math.min(3, opt.hard || 0))
  if (old === 'siege') return { opt: { waves: 5, hard: hard * 0.8, map: look.map }, tx: 'กันให้ครบ 5 ระลอก' }
  if (old === 'boss') return { opt: { raid: { id: look.boss || 'king_slime', th: look.name || ACT_NAME.boss, phase: opt.phase || 1 } }, tx: 'ลด HP บอสให้มากที่สุด' }
  if (old === 'duel') { const [q, h, g, e, c] = opt.w || [3, 3, 3, 3, 3], lv = (LV[opt.bracket] ?? 1) + (opt.k || 0) * 0.4; return { opt: { match: { th: look.name || 'คู่ต่อสู้', spr: look.npc || 'npc_guard', w: [2 + h, 1 + g * 0.6 + c, 1 + q * 0.6 + e], lv, hp: opt.hp || 100, atk: opt.atk || 1 } }, tx: `ล้ม${look.name || 'คู่ต่อสู้'}ให้ได้` } }
  if (old === 'dungeon') return { opt: { floors: 3, hard }, tx: 'ลงให้ถึงชั้น 3 แล้วกลับออกมา' }
  if (old === 'forge') return { opt: { jobs: 1, hard, wp: opt.wp }, tx: 'ตีดาบให้คม แล้วฟันให้ครบ' }
  if (old === 'garden') return { opt: { serve: 10, hard: 1 + Math.min(2, hard) }, tx: 'ปรุงให้ลูกค้าครบ 10 คน' }
  if (old === 'shop') return { opt: { serve: 12, hard: 1 + Math.min(2, hard) }, tx: 'ขายให้ลูกค้าครบ 12 คน' }
  if (old === 'caravan') return { opt: { laps: 2, hard }, tx: 'เข้าเส้นชัยใน 3 อันดับแรก' }
  return { opt, tx: '' }
}
/** how well a run with a goal went; an unfinished one counts for as far as it came */
export function gradeRun(id, s) {
  const c = (x) => clamp(x, 0, 1), w = !!s.won
  if (id === 'fort') return { q: w ? 0.7 + 0.3 * c(s.gate / s.max) : 0.65 * c((s.wave - 1) / (s.goal || 4)), lines: [w ? 'กันเมืองไว้ได้' : `ต้านได้ ${Math.max(0, s.wave - 1)} ระลอก`, `ประตูเหลือ ${s.gate} · ล้ม ${s.kills}`] }
  if (id === 'brawl') { const cut = c(1 - s.foe.hp / s.foe.max), me = c(s.hp / s.max); if (s.line) return { q: w ? 0.62 + 0.38 * me : 0.45 * c((s.wins + cut * 0.9) / s.line.length), lines: [w ? 'ล้มครบทุกคน' : `ล้มได้ ${s.wins} จาก ${s.line.length} คน`, `หลบ ${s.dodges} · เฉียดฉิว ${s.perfects} · คอมโบ ${s.best}`] }; if (s.match) return { q: w ? 0.6 + 0.4 * me : 0.45 * cut, outcome: w ? 'win' : 'loss', left: [w ? Math.max(0.01, me) : 0, w ? 0 : Math.max(0.01, 1 - cut)], lines: [w ? 'YOU WIN!' : 'DEFEATED', `หลบ ${s.dodges} · เฉียดฉิว ${s.perfects} · คอมโบ ${s.best}`] }; return { q: c(0.72 * cut + 0.28 * me * cut), lines: [`ลด HP บอส ${Math.round(cut * 100)}%`, `หลบ ${s.dodges} · เฉียดฉิว ${s.perfects} · คอมโบ ${s.best}`] } }
  if (id === 'delve') return { q: w ? 0.72 + 0.18 * c(s.hp / s.max) + (s.hits ? 0 : 0.1) : 0.5 * Math.min(1, (s.floor - 1) / Math.max(1, s.goal || 3)), lines: [w ? (s.map ? 'ผ่านครบทุกชั้น' : 'พบเบาะแสและออกมาได้') : `ถึงชั้น ${s.floor}`, `หัวใจเหลือ ${s.hp} · ล้ม ${s.kills}`] }
  if (id === 'blade') return { q: w ? 0.62 + 0.2 * c(s.life / s.max) + 0.18 * c(s.done / Math.max(1, s.cuttable || 1)) : 0.5 * c(s.done / Math.max(1, s.quota || 9)), lines: [w ? 'งานเสร็จสวย' : 'งานยังไม่ผ่าน', `คม ${s.sharp} · ฟันขาด ${s.cuts} · ดาบเหลือ ${s.life}`] }
  if (id === 'pot') { const n = s.served + s.lost, share = s.served / Math.max(1, n); return { q: w ? 0.45 + 0.25 * share + 0.3 * c(s.score / (s.goal * (s.map ? 1000 : 230))) : 0.5 * c(s.served / (s.goal || 8)), lines: [`ส่งได้ ${s.served} · รอไม่ไหว ${s.lost}`, `ต่อเนื่องสูงสุด x${s.bestChain}`] } }
  if (id === 'ride') { const r = s.done?.rank || s.rank || 6, k = s.ks[0]; return { q: w ? [0.92, 0.8, 0.64][r - 1] + 0.08 * c(s.coins / 40) : 0.45 * c(((k.lap - 1) / (s.laps || 3)) * (1 - (r - 4) * 0.08)), lines: [s.done ? `เข้าเส้นชัยอันดับ ${r} จาก 6` : 'ยังไม่ถึงเส้นชัย', `รอบเร็วสุด ${s.lapBest ? s.lapBest.toFixed(1) : '-'} วิ · เทอร์โบ ${s.turbos} · เหรียญ ${s.coins}`] } }
  if (id === 'fling') return { q: w ? 0.6 + 0.4 * c(s.hp / s.maxHp) : 0.5 * c((s.floor - 1) / Math.max(2, s.goal || 2)), win: w, hp: c(s.hp / s.maxHp), shots: s.shots, lines: [w ? 'YOU WIN!' : 'DEFEATED', `ดีด ${s.shots} ครั้ง · คอมโบ ${s.best}`] }
  if (id === 'raid') return gradeRaid(s)
  if (id === 'sneak') return gradeSneak(s)
  return { q: 0, lines: [] }
}
/** a run without an end, measured against a good one: what a harvest from ลานเกม is graded by */
const FULL = { ride: (s) => (s.race - 1) / 5, delve: (s) => (s.floor - 1) / 8, fort: (s) => (s.wave - 1) / 15, brawl: (s) => s.wins / 14, blade: (s) => (s.job - 1) / 14, pot: (s) => s.served / 26, fling: (s) => (s.floor - 1) / 9 }
export const gradeFree = (id, s) => ({ q: clamp(FULL[id](s), 0, 1), won: FULL[id](s) >= 0.35, lines: [] })
