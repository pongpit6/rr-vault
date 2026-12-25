import { useState } from 'react'
import { Sheet } from './ui'
import { LoreBlock } from './Lore'
import { PxIcon } from './px'
import { Help } from './IconChips'
import { En } from './EnTitle'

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

/** WORLD MAP: one island picture; point at a place (or tap it) to see its scene, tap again or "อ่านเรื่อง" to read it */
export default function IslandAtlas({ open: isOpen = () => true }) {
  const [hover, setHover] = useState(null), [selected, setSelected] = useState(null)
  const cur = hover && PLACES.find((p) => p.id === hover)
  const tap = (p) => { if (hover === p.id) setSelected(p); else setHover(p.id) }
  return (
    <section className="px-card p-3 mb-3" data-testid="island-atlas">
      <div className="flex items-center gap-2 mb-1"><PxIcon name="Map" size={18} /><b className="text-sm flex-1"><En t="World Map" th="แผนที่ทวีป" /></b></div>
      <Help label="วิธีดูแผนที่" testid="atlas-how" className="mb-2">ชี้หรือแตะจุดบนแผนที่เพื่อดูฉากของที่นั้น แตะอีกครั้งเพื่ออ่านเรื่อง · จุดสีเทาคือที่ที่ปาร์ตี้ยังไปไม่ถึง</Help>
      <div className="relative border-2 border-slate-800 select-none" style={{ aspectRatio: '384 / 240' }} data-testid="world-map">
        <img src="./sprites/world_map.png" alt="แผนที่ทวีป" className="absolute inset-0 w-full h-full" style={{ imageRendering: 'pixelated' }} draggable={false} />
        {PLACES.map((p) => {
          const [x, y] = PIN[p.id], ok = isOpen(p.id), on = hover === p.id
          return (
            <button type="button" key={p.id} onMouseEnter={() => setHover(p.id)} onFocus={(e) => { if (e.target.matches(':focus-visible')) setHover(p.id) }} onClick={() => tap(p)}
              className="absolute -translate-x-1/2 -translate-y-full tap-big flex flex-col items-center" style={{ left: `${x * 100}%`, top: `${y * 100}%`, zIndex: on ? 20 : 10 }} aria-label={p.name} data-testid={'atlas-' + p.id}>
              <span className={`${on ? '' : 'hidden sm:block'} text-[9px] sm:text-[10px] font-bold px-1 leading-tight border whitespace-nowrap ${on ? 'bg-amber-300 border-slate-900 text-slate-900' : ok ? 'bg-white/90 border-slate-800 text-slate-800' : 'bg-slate-300/90 border-slate-500 text-slate-500'}`}>{p.name}</span>
              <span className={`w-3 h-3 sm:w-2.5 sm:h-2.5 border-2 border-slate-900 mt-px ${on ? 'bg-amber-400 animate-pulse' : ok ? 'bg-rose-500' : 'bg-slate-400'}`} />
            </button>
          )
        })}
      </div>
      <div className="mt-2 px-inner p-1.5 flex items-center gap-2 min-h-[64px]" data-testid={cur ? 'atlas-peek' : 'atlas-peek-empty'} aria-live="polite">
        {cur ? <>
          <img src={art(cur)} alt="" className="w-24 h-14 object-cover border-2 border-slate-900 shrink-0" style={{ imageRendering: 'pixelated', filter: isOpen(cur.id) ? 'none' : 'grayscale(1) brightness(.75)' }} />
          <div className="flex-1 min-w-0"><div className="text-[11px] font-bold leading-tight">{cur.name}{!isOpen(cur.id) && <span className="text-slate-400 font-normal"> · ยังไปไม่ถึง</span>}</div><div className="text-[10px] text-slate-500 leading-tight line-clamp-2">{cur.location}</div></div>
          <button type="button" className="px-more shrink-0" onClick={() => setSelected(cur)} data-testid="atlas-read">อ่านเรื่อง</button>
        </> : <div className="text-[11px] text-slate-400 px-1">ชี้หรือแตะจุดบนแผนที่เพื่อดูฉากของที่นั้น</div>}
      </div>
      {selected && <Sheet open onClose={() => { setSelected(null); setHover(null) }} title={selected.name}>
        <img src={art(selected)} alt={selected.name} className="w-full h-32 object-cover border-2 border-slate-800 mb-3" style={{ imageRendering: 'pixelated' }} />
        <div className="text-xs text-slate-500">{selected.location}</div>
        <LoreBlock category="places" id={selected.id} defaultOpen />
      </Sheet>}
    </section>
  )
}
