/**
 * An activity is a mode of its game (docs/activities-v3/ONE_GAME_PLAN.md, 28 Dec 2026): the one adapter between the five engines and the
 * four games. A day is: launch (what the game plays) → the run → factOf → actionOf (the one action the engine replays). Pure: no store, no clock.
 * Paying, receipts and tries are in rpg.js; the page is components/play/ModeCard.jsx.
 */
import * as SV from './siege.js'
import * as BV from './boss.js'
import * as TV from './tourney.js'
import * as XV from './trail.js'
import * as CV from './craft.js'
import { daysBetween } from '../campaigns.js'

/** which game each is played in, and how often a day may be started again when a run was left in the middle */
export const MODES = { siege: 'fort', boss: 'brawl', tourney: 'brawl', trail: 'delve', craft: 'blade' }
export const MODE_IDS = Object.keys(MODES), TRIES = 3
/** a run that was paid stays paid, whatever an older copy on another device says */
export const isGone = (act, id) => !!(id && act?.settled?.[id])
export const runOf = (f, id) => { const r = f?.act?.runs?.[id]; return r && !isGone(f.act, r.id) ? r : null }
export const dayOf = (id, r, today) => daysBetween(id === 'boss' ? `${r.month}-01` : r.startDay, today)
export const triesOf = (r, d) => r?.tries?.[d] || 0

/** steps of the boss's HP that are reached and not paid: only when the days of two devices were put together (gameMerge.js) */
export const owed = (act, r, st) => BV.dueOf(st, r.paid || []).filter((x) => !act?.settled?.[`${r.id}:${x.at}`])
/** the engine's state of a run today */
export function stateOf(id, r, d) {
  if (id === 'siege') return SV.state(r.run, r.actions, d)
  if (id === 'boss') return BV.state(r.run, r.actions, d)
  if (id === 'tourney') return TV.state(r.run, r.actions, d)
  if (id === 'trail') return XV.state(r.run, r.actions, d)
  return CV.orderState(r.run, r.actions, d)
}
/** 'new' · 'play' (today is open) · 'wait' (today is done) · 'claim' · 'done' (over for this period) */
export function modeOf(f, id, { today, week }) {
  const r = runOf(f, id), month = today.slice(0, 7)
  if (id === 'boss') {
    if (!r || (r.month !== month && !owed(f.act, r, stateOf(id, r, 40)).length)) return { id, phase: 'new', r: null }
    const d = dayOf(id, r, today), st = stateOf(id, r, d); return { id, r, d, st, tries: triesOf(r, d), phase: owed(f.act, r, st).length ? 'claim' : st.hp <= 0 ? 'done' : r.actions.some((a) => a.d === d) ? 'wait' : 'play' }
  }
  if (!r) return { id, phase: f?.campLast?.[id] === week ? 'done' : 'new', r: null }
  const d = dayOf(id, r, today), st = stateOf(id, r, d), base = { id, r, d, st, tries: triesOf(r, d) }
  if (id === 'siege') return { ...base, phase: st.over ? 'claim' : st.day > d ? 'wait' : 'play' }
  if (id === 'tourney') return { ...base, phase: st.over ? 'claim' : st.matches[d]?.over ? 'wait' : 'play' }
  if (id === 'trail') return { ...base, phase: st.done || st.failed ? 'claim' : st.used ? 'wait' : 'play' }
  return { ...base, phase: st.over ? 'claim' : st.left > 0 ? 'play' : 'wait' }
}

/** what the game plays today: { opt, look, tx, say }. mon(id) → name, for the boss */
export function launch(id, r, d, { door = null, mon = (x) => x, landOf = () => 'meadow' } = {}) {
  const run = r.run, st = stateOf(id, r, d)
  if (id === 'siege') { const opt = SV.nightOpt(run, st, st.day), A = SV.ARMY_LAW[run.camp]; return { opt, look: { land: opt.map }, tx: `คืนที่ ${st.day + 1} จาก ${SV.DAYS} กันให้ครบ ${opt.waves} ระลอก`, say: A.say } }
  if (id === 'boss') { const ph = BV.phaseOf(st.hp), N = BV.natureOf(run, st); return { opt: { raid: { id: run.boss, th: mon(run.boss), phase: ph, trait: N.trait, gear: BV.ringGear(r.tr) }, law: N.law }, look: { boss: run.boss, bg: `map_${landOf(run.boss)}` }, tx: 'ลด HP บอสให้มากที่สุด', say: N.say } }
  if (id === 'tourney') { const k = d, N = TV.NPCS[run.roster[k]], o = TV.rtOpt(run, k), [q, h, g, e, c] = o.w, lv = { beginner: 0, challenger: 1, master: 2, grand: 3 }[run.bracket] + k * 0.4; return { opt: { match: { th: N.th, spr: N.sprite, w: [2 + h, 1 + g * 0.6 + c, 1 + q * 0.6 + e], lv, hp: o.hp, atk: o.atk, pas: TV.pasOf(run) } }, look: { npc: N.sprite, name: N.th, bg: `map_${['meadow', 'desert', 'snow', 'shadow'][k]}` }, tx: `แมตช์ ${k + 1} จาก 4 ล้ม${N.th}ให้ได้`, say: N.tell } }
  if (id === 'trail') { const M = XV.MAP_BY[run.map]; return { opt: XV.diveOpt(run, st, door), look: { bg: M.bg }, tx: door == null ? 'ลงให้ถึงชั้น 3 หาเบาะแสแล้วกลับออกมา' : `เปิดประตู${M.names[door]} ล้มผู้เฝ้าให้ได้`, say: door == null ? 'ผ่านด้วยเกรด A ขึ้นไป ได้เบาะแส 2 ข้อ' : 'แพ้ผู้เฝ้า วันนี้จะหมดไป แต่กลับมาเปิดใหม่ได้' } }
  const n = st.l.length; return { opt: { jobs: 1, hard: 2 + n, wp: CV.wpOf(run), bench: CV.benchOf(run) }, look: {}, tx: `${CV.BLADE_TH[run.order]} เล่มที่ ${n + 1} จาก ${CV.PIECES}`, say: `ลูกค้า${CV.WISH[run.client].th}` }
}
/** the numbers of a finished run the engines need (never read from texts) */
export function factOf(id, s, q, cityLoss = 0) {
  const won = !!s.won
  if (id === 'siege') return { won, q, lost: cityLoss, x: { ward: s.wards || 0, built: s.bought || 0 } }
  if (id === 'boss') return { won, q }
  if (id === 'tourney') return { won, q, me: won ? Math.max(0.01, s.hp / s.max) : 0, npc: won ? 0 : Math.max(0.01, s.foe.hp / s.foe.max) }
  if (id === 'trail') return { won, q }
  return { won, q, sharp: s.sharp, want: s.want || 0, life: s.life, cracks: s.cracks || 0, strikes: s.n || 0, grade: null }
}
const r2 = (x) => Math.round(Math.max(0, Math.min(1, +x || 0)) * 100) / 100
/** the action of a day. fact = null: the team went without him. ctx: { base, tr, mr } for the boss, { door } for the trail */
export function actionOf(id, r, d, fact, ctx = {}) {
  const team = fact ? {} : { team: 1 }, q = r2(fact?.q)
  if (id === 'siege') return { d, a: 'night', won: !!fact?.won, lost: Math.round(fact?.lost || 0), q, x: fact?.x || {}, ...team }
  if (id === 'boss') return { d, a: 'fight', q: fact ? q : BV.FIGHT.team, base: ctx.base, tr: { ...(ctx.tr || {}) }, mr: ctx.mr || 0, ...team }
  if (id === 'tourney') return { k: d, d, rt: fact ? { o: fact.won ? 'win' : 'loss', me: r2(fact.me), npc: r2(fact.npc) } : TV.teamMatch(r.run, d) }
  if (id === 'trail') return ctx.door != null ? { d, a: 'door', door: ctx.door, won: !!fact?.won, q, ...team } : { d, a: 'dive', won: !!fact?.won, q, ...team }
  return { d, a: 'piece', n: stateOf(id, r, d).l.length, won: !!fact?.won, q: fact ? q : 0.5, ...(fact ? { sharp: fact.sharp, want: fact.want, life: fact.life, cracks: fact.cracks, strikes: fact.strikes } : { won: true }), grade: fact?.grade || 'C', ...team }
}
/** one key a day (and a blade): two devices can never both keep an action of the same day */
export const slotOf = (id, a) => (id === 'tourney' ? `k${a.k}` : id === 'craft' ? `d${a.d}:${a.n || 0}` : `d${a.d}`)
/** put the action into the run; null when the day is taken */
export function commit(id, r, a) {
  if (r.actions.some((x) => (x.a === a.a || x.rt) && slotOf(id, x) === slotOf(id, a) && (x.a || x.rt))) return null
  if (id === 'siege' && r.actions.some((x) => x.a === 'night' && x.d === a.d)) return null
  if (id === 'boss' && r.actions.some((x) => x.d === a.d)) return null
  if (id === 'trail' && r.actions.some((x) => x.d === a.d && (x.a === 'dive' || x.a === 'door'))) return null
  return { ...r, actions: [...r.actions, { ...a, u: `${a.a || 'rt'}:${slotOf(id, a)}` }] }
}
