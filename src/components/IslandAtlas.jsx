import { Suspense, lazy, useState } from 'react'
import { Sheet } from './ui'
import { LoreBlock } from './Lore'
import { Emo, PxIcon } from './px'
import { rowsAt, waiting, huntNow } from '../lib/worldLife'
import { routePatch } from '../lib/gameRoutes'
import { liveRaid } from '../lib/raidDay'
import { useStore } from '../store'
import { openAct } from '../lib/openAct'
import { sfx } from '../lib/sfx'
import { landTod } from './LandScene'
import MapLife from './MapLife'
import { Help } from './IconChips'
import { En } from './EnTitle'
import { openWalk } from '../lib/walk/open'
import { LANDS_OPEN } from '../lib/walk/lands'

const PLACES = [
  { id: 'town', name: 'หมู่บ้านเริ่มต้น', location: 'หุบเขาตอนใต้', image: 'town_bg_morning' },
  { id: 'meadow', name: 'ทุ่งหญ้าลมเย็น', location: 'ตะวันออกของหมู่บ้าน' },
  { id: 'forest', name: 'ป่าลึกเงาไม้', location: 'ถัดจากทุ่งไปตะวันออก' },
  { id: 'mine', name: 'ถ้ำเหมืองร้าง', location: 'หน้าผาทางเหนือของป่า' },
  { id: 'swamp', name: 'หนองน้ำหมอกม่วง', location: 'ใต้เหมือง · ตะวันออกเฉียงใต้ของป่า' },
  { id: 'desert', name: 'ทะเลทรายทองคำ', location: 'พ้นช่องผาตะวันออกเฉียงเหนือ' },
  { id: 'snow', name: 'ภูเขาหิมะนิรันดร์', location: 'เหนือทะเลทราย' },
  { id: 'volcano', name: 'ภูเขาไฟเพลิงกาฬ', location: 'ตะวันตกของแนวเขาหิมะ' },
  { id: 'shadow', name: 'ปราสาทเงา', location: 'ที่ราบสูงระหว่างหิมะกับภูเขาไฟ' },
  { id: 'core', name: 'เขตแกนผลึกเวท', location: 'ร่องผาเหนือปราสาทเงา · เลยขอบแผนที่กิลด์' },
]

/** where each place sits on the PixelLab world map (share of width / height) */
const PIN = { town: [0.24, 0.72], meadow: [0.43, 0.6], forest: [0.73, 0.58], mine: [0.68, 0.385], swamp: [0.78, 0.81], desert: [0.885, 0.29], snow: [0.73, 0.1], volcano: [0.18, 0.21], shadow: [0.43, 0.22], core: [0.49, 0.05] }
const art = (p) => './sprites/' + (p.image || 'map_' + p.id) + '.png'

const RaidPlay = lazy(() => import('./RaidKit').then((m) => ({ default: m.RaidPlay })))
/** WORLD MAP: the island as it is today. A tap on a place shows what can be done there, each row goes straight to it; "อ่านเรื่อง" (or a second tap) tells its story. */
export default function IslandAtlas({ open: isOpen = () => true, rpg = null }) {
  const [hover, setHover] = useState(null), [selected, setSelected] = useState(null), [raid, setRaid] = useState(null)
  const cur = hover && PLACES.find((p) => p.id === hover), wait = waiting(rpg), rows = cur ? (isOpen(cur.id) ? rowsAt(rpg, cur.id) : []) : wait, here = rpg ? huntNow(rpg) : []
  const tap = (p) => { if (hover === p.id) setSelected(p); else { sfx('tap'); setHover(p.id) } }
  const page = (tab, sub, extra) => { const st = useStore.getState(); st.setUi({ ...routePatch(tab, sub, st.ui.rpgSub || {}), ...(extra || {}) }); window.scrollTo?.(0, 0) }
  const goTo = (r) => {
    sfx('open'); const q = r.go
    if (q.kind === 'raid') { const x = liveRaid(rpg.farm); if (x) setRaid({ raid: x, map: x.map, tod: landTod({}) }) } else if (q.kind === 'act') openAct(q.id); else if (q.kind === 'hunt') { rpg.setFarm({ map: q.map, mapMode: 'pick' }); page('adv', 'hunt') } else page(q.tab, q.sub)
  }
  return (
    <section className="px-card p-3 mb-3" data-testid="island-atlas">
      <div className="flex items-center gap-2 mb-1"><PxIcon name="Map" size={18} /><b className="text-sm flex-1"><En t="World Map" th="แผนที่ทวีป" /></b></div>
      <Help label="วิธีดูแผนที่" testid="atlas-how" className="mb-2">แตะจุดบนแผนที่เพื่อดูว่าวันนี้ที่นั้นทำอะไรได้ แล้วกดแถวเพื่อไปได้เลย · แตะจุดเดิมอีกครั้งเพื่ออ่านเรื่อง · วงเขียวคือที่ที่ทีมกำลังล่า เส้นประคือทางของคณะสำรวจ · ที่ที่ยังไปไม่ถึงมีหมอกปิดอยู่</Help>
      <div className="relative border-2 border-slate-800 select-none" style={{ aspectRatio: '384 / 240' }} data-testid="world-map">
        <img src="./sprites/world_map.png" alt="แผนที่ทวีป" className="absolute inset-0 w-full h-full" style={{ imageRendering: 'pixelated' }} draggable={false} />
        <MapLife rpg={rpg} isOpen={isOpen} />
        {PLACES.map((p) => {
          const [x, y] = PIN[p.id], ok = isOpen(p.id), on = hover === p.id, hot = wait.filter((r) => r.place === p.id)
          return (
            <button type="button" key={p.id} onMouseEnter={() => setHover(p.id)} onFocus={(e) => { if (e.target.matches(':focus-visible')) setHover(p.id) }} onClick={() => tap(p)}
              className="absolute -translate-x-1/2 -translate-y-full tap-big flex flex-col items-center" style={{ left: `${x * 100}%`, top: `${y * 100}%`, zIndex: on ? 20 : 10 }} aria-label={`${p.name}${hot.length ? ` มีอะไรรออยู่ ${hot.length} อย่าง` : ''}`} data-testid={'atlas-' + p.id}>
              {hot.length > 0 && <span className="atlas-hot" data-testid={`atlas-hot-${p.id}`}><Emo e={hot[0].e} size={20} />{hot.length > 1 && <i>{hot.length}</i>}</span>}
              <span className={`${on ? '' : 'hidden sm:block'} text-[9px] sm:text-[10px] font-bold px-1 leading-tight border whitespace-nowrap ${on ? 'bg-amber-300 border-slate-900 text-slate-900' : ok ? 'bg-white/90 border-slate-800 text-slate-800' : 'bg-slate-300/90 border-slate-500 text-slate-500'}`}>{p.name}</span>
              <span className={`w-3 h-3 sm:w-2.5 sm:h-2.5 border-2 border-slate-900 mt-px ${on ? 'bg-amber-400 animate-pulse' : !ok ? 'bg-slate-400' : here.includes(p.id) ? 'bg-emerald-400' : 'bg-rose-500'}`} />
            </button>
          )
        })}
      </div>
      <div className="mt-2 px-inner p-1.5 flex items-center gap-2 min-h-[64px]" data-testid={cur ? 'atlas-peek' : 'atlas-peek-empty'} aria-live="polite">
        {cur ? <>
          <img src={art(cur)} alt="" className="w-24 h-14 object-cover border-2 border-slate-900 shrink-0" style={{ imageRendering: 'pixelated', filter: isOpen(cur.id) ? 'none' : 'grayscale(1) brightness(.75)' }} />
          <div className="flex-1 min-w-0"><div className="text-[14px] font-bold leading-tight">{cur.name}{!isOpen(cur.id) && <span className="text-slate-400 font-normal"> · ยังไปไม่ถึง</span>}</div><div className="text-[12px] text-slate-500 leading-tight line-clamp-2">{cur.location}</div></div>
          <div className="flex flex-col gap-1.5 shrink-0">
            {rpg && isOpen(cur.id) && (cur.id === 'town' || LANDS_OPEN.includes(cur.id)) && <button type="button" className="wk-go" onClick={() => openWalk(cur.id)} disabled={!!rpg.farm.camp?.on} data-testid="atlas-walk">เดินเข้าไป</button>}
            <button type="button" className="px-more" onClick={() => setSelected(cur)} data-testid="atlas-read">อ่านเรื่อง</button>
          </div>
        </> : <div className="text-[13px] text-slate-500 px-1">{wait.length ? `วันนี้มีอะไรรออยู่ ${wait.length} อย่าง แตะแถวเพื่อไปได้เลย` : 'แตะจุดบนแผนที่เพื่อดูว่าที่นั้นทำอะไรได้'}</div>}
      </div>
      {rows.length > 0 && <div className="atlas-rows" data-testid="atlas-rows">{rows.slice(0, cur ? 8 : 6).map((r) => <button key={`${r.place || ''}${r.id}`} type="button" data-hot={r.hot ? 1 : 0} onClick={() => goTo(r)} data-testid={`atlas-go-${r.id}`}><Emo e={r.e} size={28} /><span><b>{r.th}</b><small>{!cur && r.place !== 'town' ? `${PLACES.find((p) => p.id === r.place)?.name} · ` : ''}{r.tx}</small></span><em>GO</em></button>)}</div>}
      {cur && isOpen(cur.id) && !rows.length && rpg && <p className="text-[12.5px] text-slate-500 px-1 mt-2">{cur.id === 'core' ? 'เลือกลงล่าที่นี่ได้จากหน้า Hunt' : 'วันนี้ที่นี่เงียบดี'}</p>}
      {raid && <Suspense fallback={null}><RaidPlay rpg={rpg} {...raid} onClose={() => setRaid(null)} /></Suspense>}
      {selected && <Sheet open onClose={() => { setSelected(null); setHover(null) }} title={selected.name}>
        <img src={art(selected)} alt={selected.name} className="w-full h-32 object-cover border-2 border-slate-800 mb-3" style={{ imageRendering: 'pixelated' }} />
        <div className="text-xs text-slate-500">{selected.location}</div>
        <LoreBlock category="places" id={selected.id} defaultOpen />
      </Sheet>}
    </section>
  )
}
