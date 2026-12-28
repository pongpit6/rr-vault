/**
 * One status reader for every activity (V2 spec, "ตัวอ่านสถานะร่วม"). The hub tile, the Today page and the boards all
 * call getActivityView, so they can never disagree. It reads the engine state of the run (farm.act.runs), never a
 * label or a colour, and never campLast alone (campLast is written when a run starts, so it cannot prove a run ended).
 *
 * Returns { version, runId, phase, label, detail, primary, nextAt, reason }.
 * phase, checked top to bottom: 'event' (a decision is waiting) · 'claim' (finished, result to collect) ·
 * 'play' (open, can act now) · 'wait' (today is done, the run goes on tomorrow) · 'done' (finished for this period) ·
 * 'ready' (not started) · 'blocked' (cannot start; reason says why) · 'loading' (save not checked yet).
 */
import * as SV from './siege.js'
import * as XV from './trail.js'
import * as BV from './boss.js'
import * as GB from './board.js'
import { MODES, modeOf } from './modes.js'
import { isBack as v1Back } from '../missions.js'

const nextMidnight = (now) => { const b = new Date(now + 7 * 3600e3); b.setUTCHours(24, 0, 0, 0); return b.getTime() - 7 * 3600e3 } // Bangkok midnight
const V = (phase, label, extra = {}) => ({ version: 2, runId: extra.runId || null, phase, label, detail: extra.detail || '', primary: extra.primary || (phase === 'ready' ? 'เริ่ม' : phase === 'claim' ? 'ดูผล / รับ' : phase === 'play' ? 'เล่นต่อ' : phase === 'event' ? 'ตัดสินใจ' : 'ดู'), nextAt: extra.nextAt || null, rewardPreview: extra.rewardPreview || null, reason: extra.reason || null })

/** the five that are modes of a game (modes.js) */
function mode(id, f, ctx) {
  const m = modeOf(f, id, { today: ctx.today, week: ctx.week }), { st, d, r } = m, x = { runId: r?.id }, tom = { ...x, nextAt: nextMidnight(ctx.now) }
  if (m.phase === 'new') return V('ready', id === 'boss' ? 'พร้อมเริ่ม • ตีวันละครั้งทั้งเดือน' : `พร้อมเริ่ม • ${{ siege: 'ป้องกัน 3 คืน', tourney: '4 แมตช์', trail: 'ไม่เกิน 5 วัน', craft: 'ดาบ 3 เล่ม' }[id]}`)
  if (id === 'boss') { const pct = BV.pctOf(st); return m.phase === 'claim' ? V('claim', 'รับรางวัลได้', { ...x, detail: `ลดไป ${pct}%` }) : m.phase === 'done' ? V('done', 'ปราบแล้ว • บอสใหม่เดือนหน้า', { ...x, detail: `${pct}%` }) : m.phase === 'wait' ? V('wait', 'วันนี้สู้แล้ว • พรุ่งนี้สู้ต่อ', { ...tom, detail: `ลดไป ${pct}%` }) : V('play', 'สู้ได้วันนี้', { ...x, detail: `ลดไป ${pct}%` }) }
  if (m.phase === 'done') return V('done', 'จบรอบแล้ว • รอบใหม่วันจันทร์', { nextAt: ctx.nextMonday })
  const say = { siege: () => [`คืนที่ ${d + 1}/${SV.DAYS}`, `เมือง ${Math.max(0, st.town)}/${st.max}`], tourney: () => [`แมตช์ ${d + 1}/4`, `ชนะ ${st.wins}`], trail: () => [`วันที่ ${d + 1}/${XV.DAYS}`, `เบาะแส ${st.clues}/3`], craft: () => [`วันที่ ${Math.min(d, 3) + 1}/4`, `ดาบ ${st.l?.length || 0}/3`] }[id]()
  if (m.phase === 'claim') return V('claim', 'รับรางวัลได้', { ...x, detail: say[1] })
  if (m.phase === 'wait') return V('wait', 'วันนี้ครบแล้ว • พรุ่งนี้เล่นต่อ', { ...tom, detail: say[1] })
  return V('play', say[0], { ...x, detail: say[1] })
}

/**
 * @param gameId activity id
 * @param f data.farm (may be undefined while the save loads)
 * @param ctx { today 'YYYY-MM-DD' (Bangkok), week (Monday key), now ms, loaded bool }
 */
export function getActivityView(gameId, f, ctx) {
  if (!ctx?.loaded || !f) return V('loading', 'กำลังตรวจรอบ', { primary: null })
  const runs = f.act?.runs || {}, r = runs[gameId], now = ctx.now ?? Date.now()
  const base = { ...ctx, now, lastWeek: f.campLast?.[gameId], nextMonday: ctx.nextMonday }
  if (MODES[gameId]) return mode(gameId, f, { ...base, week: ctx.week })
  if (gameId === 'board') {
    const ms = Object.values(r?.missions || {}), v1 = Object.values(f.missions || {}).filter((m) => ['forage', 'caravan', 'trade'].includes(m.kind))
    const evs = ms.filter((m) => !GB.isBack(m, now) && GB.openEvent(m, now)).length
    const back = ms.filter((m) => GB.isBack(m, now)).length + v1.filter((m) => v1Back(m, now)).length
    if (evs > 0) return V('event', `รอตัดสินใจ • ${evs} เรื่อง`, { primary: 'ตอบเหตุการณ์' })
    if (back > 0) return V('claim', `กลับมาแล้ว ${back} • รับได้`)
    const going = ms.length + v1.length
    if (going) { const next = Math.min(...ms.map((m) => GB.plannedEnd(m))); return V('play', `กำลังเดินทาง ${going}`, { nextAt: Number.isFinite(next) ? next : null, primary: 'ดูงาน' }) }
    return V('ready', 'พร้อมเริ่ม • ส่งภารกิจ 1–5 วัน')
  }
  return V(ctx.fallbackPhase || 'ready', ctx.fallbackLabel || 'พร้อมเล่น')
}

/** for the tile chip */
export const PHASE_STYLE = { event: 'bg-amber-300 animate-pulse', claim: 'bg-amber-300 animate-pulse', play: 'bg-emerald-400', ready: 'bg-emerald-400', wait: 'bg-slate-200', done: 'bg-slate-200', blocked: 'bg-rose-200', loading: 'bg-slate-100' }
export const PHASE_ICON = { event: '❗', claim: '📦', play: '▶', ready: '●', wait: '⏳', done: '✓', blocked: '✕', loading: '…' }
