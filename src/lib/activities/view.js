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
import * as TV from './tourney.js'
import * as CV from './craft.js'
import * as BV from './boss.js'
import * as GB from './board.js'
import { isBack as v1Back } from '../missions.js'
import { daysBetween } from '../campaigns.js'

const D_OF = { siege: SV.DAYS, trail: XV.DAYS, tourney: 4 }
const nextMidnight = (now) => { const b = new Date(now + 7 * 3600e3); b.setUTCHours(24, 0, 0, 0); return b.getTime() - 7 * 3600e3 } // Bangkok midnight
const V = (phase, label, extra = {}) => ({ version: 2, runId: extra.runId || null, phase, label, detail: extra.detail || '', primary: extra.primary || (phase === 'ready' ? 'เริ่ม' : phase === 'claim' ? 'ดูผล / รับ' : phase === 'play' ? 'เล่นต่อ' : phase === 'event' ? 'ตัดสินใจ' : 'ดู'), nextAt: extra.nextAt || null, rewardPreview: extra.rewardPreview || null, reason: extra.reason || null })

/** a weekly multi-day run (siege, trail, tourney, craft) */
function weekly(id, r, ctx) {
  const { today, week, now } = ctx
  if (!r) return ctx.lastWeek === week ? V('done', 'จบรอบแล้ว • รอบใหม่วันจันทร์', { nextAt: ctx.nextMonday }) : V('ready', `พร้อมเริ่ม • ${id === 'craft' ? '3–4' : D_OF[id]} วัน`)
  const d = daysBetween(r.startDay, today), runId = r.id
  if (id === 'siege') {
    const st = SV.state(r.run, r.actions, d), D = SV.DAYS
    if (st.over) return V('claim', 'ดูผล / รับได้', { runId, detail: `เมือง ${Math.max(0, st.town)}/${st.max}` })
    if (st.day > d) return V('wait', `วันนี้ครบแล้ว • พรุ่งนี้วันที่ ${d + 2}`, { runId, nextAt: nextMidnight(now), detail: `เมือง ${st.town}/${st.max}`, primary: 'ดูแผนพรุ่งนี้' })
    return V('play', `เล่นต่อ • วัน ${d + 1}/${D}`, { runId, detail: `เมือง ${st.town}/${st.max}${st.phase === 'mid' ? ' • ระลอกสองรออยู่' : ''}` })
  }
  if (id === 'trail') {
    const st = XV.state(r.run, r.actions, d)
    if (st.done || st.failed) return V('claim', 'ดูผล / รับได้', { runId })
    if (st.day > d || (st.ap || 0) + (st.spare || 0) <= 0) return V('wait', `วันนี้ครบแล้ว • พรุ่งนี้วันที่ ${d + 2}`, { runId, nextAt: nextMidnight(now) })
    return V('play', `เล่นต่อ • วัน ${d + 1}/${XV.DAYS}`, { runId, detail: `AP ${st.ap}${st.spare ? ` + สำรอง ${st.spare}` : ''}` })
  }
  if (id === 'tourney') {
    const st = TV.state(r.run, r.actions, d)
    if (st.over) return V('claim', 'ดูผล / รับได้', { runId, detail: `ชนะ ${st.wins}${st.draws ? ` เสมอ ${st.draws}` : ''}` })
    const cur = st.matches[d]
    if (cur?.over) return V('wait', `วันนี้ครบแล้ว • พรุ่งนี้แมตช์ที่ ${d + 2}`, { runId, nextAt: nextMidnight(now) })
    return V('play', `เล่นต่อ • แมตช์ ${d + 1}/4`, { runId })
  }
  if (id === 'craft') {
    const st = CV.state(r.run, r.actions, d)
    if (st.over) return V('claim', 'ดูผล / รับได้', { runId })
    if (st.left <= 0) return V('wait', `วันนี้ครบแล้ว • พรุ่งนี้วันที่ ${d + 2}`, { runId, nextAt: nextMidnight(now) })
    return V('play', `เล่นต่อ • วัน ${d + 1}/${r.run.days}`, { runId, detail: `เหลือ ${st.left} ขั้นตอน` })
  }
  return V('ready', 'พร้อมเริ่ม')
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
  if (['siege', 'trail', 'tourney', 'craft'].includes(gameId)) return weekly(gameId, r, base)
  if (gameId === 'boss') {
    const month = ctx.today.slice(0, 7)
    if (!r || r.month !== month) return V('ready', 'พร้อมเริ่ม • ตีวันละครั้งทั้งเดือน')
    const d = Number(ctx.today.slice(8, 10)) - 1, st = BV.state(r.run, r.actions, d)
    const pct = BV.pctOf(st)
    if (st.hp <= 0) return V('done', `ปราบแล้ว • บอสใหม่เดือนหน้า`, { runId: r.id, detail: `${pct}%`, primary: 'ประวัติและฝึกซ้อม' })
    if (r.actions.some((a) => a.d === d)) return V('wait', 'วันนี้ตีแล้ว • พรุ่งนี้ตีต่อ', { runId: r.id, detail: `หลักชัย ${pct}%`, nextAt: nextMidnight(now) })
    return V('play', `เล่นต่อ • ตีได้วันนี้`, { runId: r.id, detail: `หลักชัย ${pct}%` })
  }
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
