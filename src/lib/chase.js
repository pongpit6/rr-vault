/**
 * สถิติประจำสัปดาห์ (owner 22 Dec 2026): three of the nine hands-on games are picked each week; the mark to beat is your own best of
 * the last week you played that game. Beating all three lights the week's star. Honour only: it pays nothing.
 * act.arcade[game].wk = { w, best, mark } · act.chase = { wk, stars }
 */
import { rng } from './arcade/kit'
export const CHASE_GAMES = ['siege', 'boss', 'duel', 'dungeon', 'forge', 'garden', 'caravan', 'shop', 'angler']
export const GAME_TH = { siege: 'ป้องกันเมือง', boss: 'ศึกบอส', duel: 'ดวลในสนาม', dungeon: 'สำรวจโบราณสถาน', forge: 'ตีเหล็ก', garden: 'ช่วยสวน', caravan: 'ขับคาราวาน', shop: 'ร้านคนแน่น', angler: 'ปลายักษ์' }
export function gamesOfWeek(week) { const r = rng(`chase:${week}`), l = [...CHASE_GAMES], out = []; while (out.length < 3) out.push(l.splice(r.int(l.length), 1)[0]); return out }
/** this week's row of one game, starting a new week with last week's best as the mark */
export function weekRow(rec, week) { const k = rec?.wk; return k?.w === week ? k : { w: week, best: 0, mark: k?.best || 0 } }
/** record a round: mutates nothing, returns the new record fields */
export function chaseScore(rec, week, score) { const k = weekRow(rec, week); return { ...k, best: Math.max(k.best, Math.round(score)) } }
export const beaten = (row) => row.best > 0 && row.best > row.mark
export function chaseOf(act, week) { const rows = gamesOfWeek(week).map((g) => ({ g, ...weekRow(act?.arcade?.[g], week) })); return { rows, done: rows.every(beaten), stars: act?.chase?.stars || 0, won: act?.chase?.wk === week } }
