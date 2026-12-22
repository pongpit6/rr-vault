/** เส้นทางชีวิต: 108 years as a road through eight lands, one per ruling star. The weather above and the ground colour show each stretch; you stand where you are now. */
import { useEffect, useRef, useState } from 'react'
import { PxIcon } from '../px'
import { Portrait } from '../RpgBits'
import { PLANET, pairScore, subPeriods } from '../../lib/fortune/taksa'
import { WEATHER, taksaLevel } from '../../lib/fortune/daily'

const LAND = { 1: 'map_desert', 2: 'map_snow', 3: 'map_volcano', 4: 'map_forest', 7: 'map_mine', 5: 'map_meadow', 8: 'map_shadow', 6: 'map_meadow_evening' }
const PX = 30, Y = 365.2425 * 864e5
export default function LifeRoad({ mains, birthMs, bp, now = Date.now(), onOpen, dateText }) {
  const box = useRef(null)
  const age = (ms) => (ms - birthMs) / Y, list = mains.flatMap((m) => subPeriods(m).map((s) => ({ ...s, lvl: taksaLevel(pairScore(s.main, s.planet, bp)) })))
  const cur = Math.max(0, list.findIndex((s) => s.start <= now && now < s.end)), [sel, setSel] = useState(cur), it = list[sel], x = (ms) => age(ms) * PX
  const center = (i, smooth) => { const b = box.current, s = list[i]; if (b && s) b.scrollTo({ left: x((s.start + s.end) / 2) - b.clientWidth / 2, behavior: smooth ? 'smooth' : 'instant' }) }
  useEffect(() => { center(cur, false) }, [bp, birthMs]) // eslint-disable-line
  const step = (d) => { const i = Math.max(0, Math.min(list.length - 1, sel + d)); setSel(i); center(i, true) }
  const w = WEATHER[it.lvl], end = mains[mains.length - 1].end
  return <div className="ftn-road" data-testid="life-road">
    <div ref={box} className="road" onClick={(e) => { const r = box.current.getBoundingClientRect(), a = birthMs + ((e.clientX - r.left + box.current.scrollLeft) / PX) * Y, i = list.findIndex((s) => a >= s.start && a < s.end); if (i >= 0) setSel(i) }}>
      <div className="lane" style={{ width: x(end) }}>
        {mains.map((m) => <div key={m.ageFrom} className="land" style={{ left: x(m.start), width: x(m.end) - x(m.start), backgroundImage: `url(./sprites/${LAND[m.planet]}.png)` }} data-past={m.end <= now ? 1 : 0}><span><PxIcon name={PLANET[m.planet].icon} size={26} />{PLANET[m.planet].name}<small>อายุ {m.ageFrom}–{m.ageTo}</small></span></div>)}
        {list.map((s, i) => { const L = x(s.start), W = x(s.end) - L; return <div key={i} className="bit" style={{ left: L, width: W, '--c': WEATHER[s.lvl].color }} data-on={i === sel ? 1 : 0}>{W >= 24 && <PxIcon name={WEATHER[s.lvl].icon} size={Math.min(26, W)} />}</div> })}
        {Array.from({ length: Math.floor(age(end) / 5) + 1 }, (_, i) => <em key={i} style={{ left: i * 5 * PX }}>{i * 5}</em>)}
        <div className="me" style={{ left: x(now) }}><b>คุณอยู่ตรงนี้</b><Portrait sprite="hero" size={52} /></div>
      </div>
    </div>
    <div className="card" style={{ '--c': w.color }} data-testid="road-card">
      <button type="button" onClick={() => step(-1)} disabled={sel === 0} aria-label="ช่วงก่อนหน้า" data-testid="road-prev">◀</button>
      <button type="button" className="mid" onClick={() => onOpen(it)} data-testid="road-open"><PxIcon name={w.icon} size={36} /><span><small>{sel === cur ? 'ตอนนี้' : it.start > now ? 'ข้างหน้า' : 'ผ่านมาแล้ว'} · อายุ {Math.floor(age(it.start))}–{Math.floor(age(it.end))} · {dateText(it.start)} – {dateText(it.end)}</small><b>{w.th}</b><em>{PLANET[it.main].name}เสวย {PLANET[it.planet].name}แทรก แตะเพื่ออ่าน</em></span></button>
      <button type="button" onClick={() => step(1)} disabled={sel === list.length - 1} aria-label="ช่วงถัดไป" data-testid="road-next">▶</button>
    </div>
    {sel !== cur && <button type="button" className="px-more mt-2" onClick={() => { setSel(cur); center(cur, true) }}>กลับมาตอนนี้</button>}
  </div>
}
