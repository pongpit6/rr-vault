/** where an activity stands, for a row, a card or the world map: { id, phase, tx } (moved out of GameHome.jsx, 27 Dec 2026: the map reads it too) */
import { getActivityView } from './activities/view'
import { plotState, POND_CASTS } from './herbFish'
import { HOT } from './gameMap'
import { todayBkk } from './bkkDate'
import { weekKey } from './town'

export function actState(f, id) {
  const now = Date.now(), ctx = { loaded: !!f, today: todayBkk(), week: weekKey(), now }
  if (id === 'garden') { const pl = Object.values(f?.herb?.plots || {}).filter(Boolean), st = pl.map((p) => plotState(p, now)), r = st.filter((x) => x.ready).length, c = st.filter((x) => x.care?.state === 'open').length; return { id, phase: r ? 'claim' : c ? 'play' : pl.length ? 'wait' : 'ready', tx: r ? `เก็บได้ ${r} แปลง` : c ? `ดูแลได้ ${c} แปลง` : pl.length ? `กำลังโต ${pl.length} แปลง` : 'แปลงว่าง ปลูกได้' } }
  if (id === 'fish') { const d = f?.pond?.day, n = Math.max(0, POND_CASTS - (d?.d === ctx.today ? d.n : 0)); return { id, phase: n ? (n < POND_CASTS ? 'play' : 'ready') : 'wait', tx: n ? `วันนี้ตกได้อีก ${n} ครั้ง` : 'วันนี้ตกครบแล้ว' } }
  if (id === 'ring') { const n = f?.ring?.team?.length || 0; return { id, phase: 'ready', tx: n ? `ทีม ${n} ตัวพร้อมสู้` : 'เริ่มเลี้ยงมอนได้เลย' } }
  const v = getActivityView(id, f, ctx); return { id, phase: v.phase, tx: v.phase === 'ready' ? 'พร้อมเริ่ม' : [v.label?.replace(' • ', ' · '), v.detail].filter(Boolean).join(' · ') }
}
export const isHot = (s) => s.phase in HOT
