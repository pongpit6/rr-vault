/** Buildings: the street itself. Tap a house or an empty lot; the sheet with prices is the one from TownTab. Town Projects stand as silhouettes until built. */
import { useState } from 'react'
import { Tn, Scene, Rail, Pick, Go, Fiat, spr, useSay } from './Stage'
import { landArt } from './DecorPage'
import { En } from '../EnTitle'
import { Info } from '../IconChips'
import { Emo } from '../px'
import { GuideBtn } from '../guideStore'
import { BUILDINGS, HALL } from '../../lib/town'
import { PROJECTS, hasProject } from '../../lib/legacy'
import { withNpc, npcService } from '../../lib/services'
import { sfx } from '../../lib/sfx'
import { crew, smoke } from '../../lib/fx'

export function Street({ rpg, sel, onSelect }) {
  const T = rpg.town, tap = (i) => { sfx('open'); onSelect(i) }, stars = (n) => <em aria-label={`ระดับ ${n}`}>{'★'.repeat(n)}</em>
  return <section className="tn-card" data-testid="street">
    <div className="tn-head"><b><En t="Buildings" th="อาคารในเมือง" /></b><small>{T.built.length}/{T.plotCount} แปลง</small><Info label="แปลงเพิ่มได้อย่างไร">แปลงเพิ่มเมื่อขยายศาลากลาง และเมื่อดินแดนเลื่อนระดับตามมูลค่าสุทธิ</Info><GuideBtn to="town.buildings" /></div>
    <Tn><Scene bg={landArt(T.landLv)} h={210} pos="50% 100%" className="tn-row"><div className="tn-street">
      <button type="button" aria-pressed={sel === 'hall'} onClick={() => tap('hall')} data-testid="plot-hall"><img src={spr(`bld_hall_${T.town.hall}`)} alt="" />{HALL.name}{stars(T.town.hall)}</button>
      {T.plots.map((b, i) => <button key={i} type="button" aria-pressed={sel === i} onClick={() => tap(i)} data-testid={`plot-${i}`}>{b ? <><img src={spr(`bld_${b.type}_${b.lv}`)} alt="" />{BUILDINGS[b.type].name}{stars(b.lv)}</> : <><span className="tn-lot">+</span>แปลงว่าง</>}</button>)}
    </div></Scene><p className="tn-hint">แตะบ้านเพื่ออัปเกรด แตะแปลงว่างเพื่อสร้าง</p></Tn>
  </section>
}
const PIC = { archive: 'gv/b_archive', institute: 'gv/b_institute', fame: 'gv/b_fame', museum: 'gv/b_museum', cathedral: 'gv/b_cathedral' }
export function Projects({ rpg }) {
  const town = rpg.town?.town || {}, land = rpg.town?.landLv || 1, cost = (p) => withNpc(p.fiat, 'banker', rpg.town), cut = npcService('banker', rpg.town)
  const [on, setOn] = useState((PROJECTS.find((p) => !hasProject(town, p.id)) || PROJECTS[0]).id), [say, setSay] = useSay(null), p = PROJECTS.find((x) => x.id === on), built = hasProject(town, p.id), price = cost(p)
  const why = built ? 'สร้างแล้ว ✓' : land < p.land ? <>ต้องเมือง Lv {p.land} · <Fiat v={price} /></> : `ขาด ${(price - rpg.wallet.fiat).toLocaleString()} FIAT`
  return <>
    <div className="tn-head"><b><En t="Town Projects" th="โครงการใหญ่ของเมือง" /></b><small>เมือง Lv {land}</small><Info label="โครงการเมือง">{`สร้างครั้งเดียว ไม่บังคับ ไม่จำเป็นต่อเนื้อเรื่องหลัก${cut ? ` · นายธนาคารลดราคาให้ ${cut}%` : ''}`}</Info></div>
    <Tn split className="mt-2"><Rail big label="โครงการเมือง" on={on} onPick={(i) => { setOn(i); setSay(null) }} items={PROJECTS.map((x) => { const b = hasProject(town, x.id); return { id: x.id, label: x.name, art: <img src={spr(PIC[x.id])} alt="" className={`pj-th ${b ? '' : 'tn-shade'}`} />, done: b, tag: b ? '✓' : land < x.land ? <><Emo e="🔒" size={14} /> Lv {x.land}</> : cost(x).toLocaleString(), testid: `project-${x.id}` } })} />
      <Pick k={p.id} art={<img src={spr(PIC[p.id])} alt="" width="112" className={built ? '' : 'tn-shade'} style={{ imageRendering: 'pixelated' }} />} name={p.name} sub={say} subColor="#6ee7b7" action={<Go ok={!built && land >= p.land && rpg.wallet.fiat >= price} why={why} onClick={() => { if (!rpg.buildProject(p.id)) return sfx('error'); sfx('build'); const art = document.querySelector('.tn-pick-art'), at = (ms, fn) => setTimeout(() => art?.isConnected && fn(), ms); crew(art, { h: 120 }); for (const ms of [200, 370, 540, 710]) at(ms, () => sfx('clash')); at(850, () => { sfx('win'); smoke(art, { n: 10 }) }); setSay('สร้างเสร็จแล้ว!') }} testid={`project-build-${p.id}`}>สร้าง <Fiat v={price} /></Go>}>{p.what.split(' · ').map((w) => <p key={w}>{w}</p>)}</Pick></Tn>
  </>
}
