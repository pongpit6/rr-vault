/** where an activity stands, for a row, a card or the world map: { id, phase, tx } (moved out of GameHome.jsx, 27 Dec 2026: the map reads it too) */
import { getActivityView } from './activities/view'
import { landOf, look, xy } from './land/land'
import { HOT } from './gameMap'
import { todayBkk } from './bkkDate'
import { weekKey } from './town'

export function actState(f, id) {
  const now = Date.now(), ctx = { loaded: !!f, today: todayBkk(), week: weekKey(), now }
  if (id === 'garden') { const L = landOf(f), l = Object.entries(L.c).filter(([, c]) => c.p).map(([k]) => look(L, ...xy(k), now)), r = l.filter((v) => v.ripe).length, w = l.filter((v) => v.want || v.dry).length; return { id, phase: r ? 'claim' : 'ready', tx: r ? `เก็บได้ ${r} แปลง` : w ? `รอดูแล ${w} แปลง` : l.length ? `กำลังโต ${l.length} แปลง` : 'แปลงว่าง ปลูกได้' } }
  if (id === 'fish') { const n = Object.keys(f?.pond?.dex || {}).length; return { id, phase: 'ready', tx: n ? `พบแล้ว ${n} จาก 50 ชนิด` : 'เริ่มตกได้เลย' } }
  if (id === 'ring') { const n = f?.ring?.team?.length || 0; return { id, phase: 'ready', tx: n ? `ทีม ${n} ตัวพร้อมสู้` : 'เริ่มเลี้ยงมอนได้เลย' } }
  const v = getActivityView(id, f, ctx); return { id, phase: v.phase, tx: v.phase === 'ready' ? 'พร้อมเริ่ม' : [v.label?.replace(' • ', ' · '), v.detail].filter(Boolean).join(' · ') }
}
export const isHot = (s) => s.phase in HOT
