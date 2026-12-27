/** Town Raid: the door on the town pages and the game behind it. The rules are in lib/play/raid.js, what it gives in lib/raidDay.js. */
import { Suspense, lazy, useState } from 'react'
import { Portrait } from './RpgBits'
import { landTod } from './LandScene'
import { landNow } from './arcade/Play'
import { MAP_BY_ID } from '../lib/farmData'
import { liveRaid, raidsToday, raidOpt } from '../lib/raidDay'
import { sfx } from '../lib/sfx'
import { useActiveTheme } from '../lib/theme'

const PlayGame = lazy(() => import('./play/PlayGame'))
const at = (r) => new Date(r.at).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' })
/** always = also shown on a quiet day, as a drill */
export function RaidDoor({ rpg, always = false, className = '' }) {
  const [on, setOn] = useState(null), f = rpg.farm, live = liveRaid(f), today = raidsToday(f), dark = useActiveTheme() === 'pixel-night'
  if (!live && !always && !on) return null
  const map = live?.map || landNow(rpg), M = MAP_BY_ID[map] || MAP_BY_ID.meadow, start = () => { sfx('open'); setOn({ raid: live, map, tod: landTod({ dark }) }) }
  return <>
    <button type="button" className={`raid-door ${className}`} data-live={live ? 1 : 0} onClick={start} data-testid="raid-door" style={{ backgroundImage: `linear-gradient(90deg,#0b1220f2 38%,#0b122077), url(./sprites/land${rpg.town.landLv || 1}_${landTod({ dark })}.png)` }}>
      <span className="mons">{(live?.mons || M.mons.slice(0, 3).map((m) => m.id)).slice(0, 3).map((m, i) => <Portrait key={i} sprite={`mon_${m}`} size={32} />)}</span>
      <span className="tx"><b>Town Raid</b><small>{live ? `${M.name} ${at(live)} · ยามล้ม ${live.won}/${live.mons.length}` : today.length ? 'วันนี้กันเมืองครบแล้ว' : 'วันนี้ยังไม่มีมอนบุก'}</small><small>{live ? 'ลงไปกันเมืองเองได้' : 'ซ้อมได้ตลอด'} มีโอกาสได้เศษอุปกรณ์</small></span>
      <em>{live ? 'DEFEND' : 'PLAY'}</em></button>
    {on && <RaidPlay rpg={rpg} {...on} onClose={() => setOn(null)} />}
  </>
}
export function RaidPlay({ rpg, raid = null, map = 'meadow', tod = 'day', onClose }) {
  const M = MAP_BY_ID[map] || MAP_BY_ID.meadow, n = rpg.town.plots?.filter((p) => p?.type).length || 0
  return <Suspense fallback={null}><PlayGame game="raid" opt={() => raidOpt(rpg.farm, rpg.town, raid, map)} look={{ map: M.id, mons: raid?.mons, land: rpg.town.landLv || 1, tod }}
    goal={{ tx: `กันมอนจาก${M.name} อย่าให้เผาบ้าน`, again: true, quit: 'EXIT', back: 'EXIT', gain: n ? 'บ้านในสนามพังได้ แต่เมืองจริงไม่เสียหาย' : 'ยังไม่มีอาคารในเมือง สร้างแล้วจะออกมาช่วยกันเมือง' }}
    settle={(s, r) => { const x = rpg.raidRun({ id: raid?.id || null, map: M.id, won: !!s.won, grade: r.grade }); return x ? { shards: x.shards, total: x.total, won: !!s.won, only: true } : null }} onRoll={() => rpg.benchDo('useItem', ['glass', 1], { sound: null })} onDone={() => onClose()} /></Suspense>
}
