/**
 * งานเลี้ยงท้ายวัน (owner 27 Dec 2026): from 18:00 the town sits down together and counts what he did today, one thing after another; the more kinds of things,
 * the bigger the feast. It pays nothing and shows no amounts of money, only how many entries were written down.
 */
import { bkNow } from './bkkDate'

export const FEAST_FROM = 18, FEAST_AUTO = 19
/** games and quests of today (the rest is already in the save) */
export const todayOf = (f, day) => (f?.today?.d === day ? f.today : { d: day, games: 0, quests: 0 })
export const tally = (f, k, day, n = 1) => { const t = todayOf(f, day); return { ...f, today: { ...t, [k]: (t[k] || 0) + n } } }
const HAB = ['read', 'exercise', 'meditate', 'vocab', 'nocarb', 'nospend']
/** what is counted: [{ id, n, th, unit, e }] · only what was really done */
export function deedsOf(rpg, day) {
  const tr = rpg?.traces || {}, f = rpg?.farm || {}, t = todayOf(f, day), hab = HAB.filter((k) => tr[k]).length + (tr.sleep != null && tr.sleep >= 6 ? 1 : 0), games = Math.max(t.games || 0, f.bench?.day?.d === day ? f.bench.day.n || 0 : 0)
  return [{ id: 'habits', n: hab, th: 'นิสัยที่ทำได้', unit: 'อย่าง', e: '🌱' }, { id: 'entries', n: tr.entries || 0, th: 'บันทึกรายการเงิน', unit: 'รายการ', e: 'mat_page' }, { id: 'saved', n: tr.saved || tr.paid ? 1 : 0, th: tr.saved ? 'ออมหรือลงทุน' : 'จ่ายหนี้', unit: '', e: '🐷' }, { id: 'hunts', n: f.day?.date === day ? f.day.runs || 0 : 0, th: 'ออกล่า', unit: 'รอบ', e: '⚔️' }, { id: 'games', n: games, th: 'เล่นเกม', unit: 'รอบ', e: '🎮' }, { id: 'quests', n: t.quests || 0, th: 'ช่วยชาวเมือง', unit: 'เควสต์', e: '📜' }].filter((x) => x.n > 0)
}
export const FEASTS = [{ th: 'ชากับขนมปัง', en: 'TEA TIME', d: 'พักให้สบาย พรุ่งนี้ค่อยว่ากัน' }, { th: 'ซุปหม้อใหญ่', en: 'WARM SUPPER', d: 'วันนี้ทำไปแล้วไม่น้อยเลย' }, { th: 'งานเลี้ยงกลางเมือง', en: 'TOWN FEAST', d: 'ทั้งเมืองมานั่งโต๊ะเดียวกัน' }, { th: 'เทศกาลของท่าน', en: 'GRAND FEAST', d: 'พลุทั้งคืนนี้จุดให้ท่าน' }]
/** 0–3 by the kinds of things done, and three habits or more count as one kind more */
export const feastLevel = (deeds) => { const h = deeds.find((x) => x.id === 'habits')?.n || 0, k = deeds.length + (h >= 3 ? 1 : 0) + (h >= 6 ? 1 : 0); return k >= 6 ? 3 : k >= 4 ? 2 : k >= 2 ? 1 : 0 }
export const feastOpen = (now = Date.now()) => bkNow(now).getHours() >= FEAST_FROM
/** it opens by itself once a day, late enough, and only when there is something to count */
export const feastDue = (f, deeds, day, now = Date.now()) => bkNow(now).getHours() >= FEAST_AUTO && deeds.length > 0 && f?.feastSeen !== day
