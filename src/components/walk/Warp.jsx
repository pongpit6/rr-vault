/** The page of a warp stone: every place with a stone, drawn as its own ground. Where he has been he may go; the rest stays dark. From the hunt and from his own land alike. */
import { useEffect, useRef } from 'react'
import { chart } from './radar'
import { build, LANDS_OPEN, MAPS, WARP } from '../../lib/walk/lands'
import { places } from '../../lib/walk/warps'
import { standing } from '../../lib/walk/field'
import { MAP_BY_ID, MAPS as LANDS, mapUnlocked } from '../../lib/farm'
import { SHORT } from '../../lib/walk/need'
import { sfx } from '../../lib/sfx'

function Plot({ id }) {
  const cv = useRef(null); useEffect(() => { const c = cv.current, m = build(id), s = chart(m), g = c.getContext('2d'), k = Math.max(c.width / s.width, c.height / s.height), w = s.width * k, h = s.height * k, [x, y] = WARP[id], ox = Math.min(0, Math.max(c.width - w, c.width / 2 - x * 4 * k)), oy = Math.min(0, Math.max(c.height - h, c.height / 2 - y * 4 * k)); g.imageSmoothingEnabled = false; g.drawImage(s, ox, oy, w, h); const X = Math.round(ox + x * 4 * k), Y = Math.round(oy + y * 4 * k); g.fillStyle = '#160c26'; g.fillRect(X - 5, Y - 5, 10, 10); g.fillStyle = '#2dd4bf'; g.fillRect(X - 3, Y - 3, 6, 6) }, [id])
  return <canvas ref={cv} width="112" height="64" aria-hidden="true" />
}
export default function Warp({ rpg, now, onGo }) {
  const f = rpg.farm, open = (land) => mapUnlocked(MAP_BY_ID[land], { level: rpg.level, realmTier: rpg.realm.tier }), all = places(f, open), by = Object.fromEntries(all.map((p) => [p.id, p])), glow = rpg.handCtx().fx.card?.glow || 0
  const cell = (id) => { const p = by[id], here = id === now, packs = p.ok && p.land ? standing(f, id, Date.now(), glow) : [], tags = [packs.some((q) => q.kind === 'boss') && ['บอสตื่น', 'b'], packs.some((q) => q.kind === 'elite') && ['หัวหน้า', 'e'], packs.some((q) => q.glow.some(Boolean)) && ['เรืองแสง', 'g']].filter(Boolean).slice(0, 2)
    return <button key={id} type="button" className="wk-stone" data-here={here ? 1 : undefined} data-dark={p.been ? undefined : 1} disabled={!p.ok || here} onClick={() => { sfx('tap'); onGo(id) }} data-testid={`warp-${id}`}>{p.been ? <Plot id={id} /> : <span className="dark" aria-hidden="true">?</span>}<b>{p.been ? p.th : 'ยังไม่เคยไป'}</b>{here ? <em className="h">อยู่ที่นี่</em> : tags.length > 0 && <span className="t">{tags.map(([t, c]) => <em key={t} className={c}>{t}</em>)}</span>}</button> }
  const n = all.filter((p) => p.been).length
  return <div className="wk-warp" data-testid="warp-page"><p className="wk-note">เหยียบแมพไหนครั้งแรก แท่นของแมพนั้นตื่นทันที ตื่นแล้ว {n}/{all.length} แท่น วาร์ปฟรี ไม่จำกัดครั้ง</p>
    <div className="row two">{cell('town')}{by.home.been ? cell('home') : <button type="button" className="wk-stone" onClick={() => { sfx('tap'); onGo('home') }} data-testid="warp-home"><Plot id="home" /><b>{by.home.th}</b><em className="h">ผืนแรกฟรี</em></button>}</div>
    {LANDS.filter((l) => LANDS_OPEN.includes(l.id)).map(({ id: l }) => { const u = open(l); return <section key={l}><h3>{SHORT[l]}{!u.ok && <small>เปิดเมื่อถึง{u.why}</small>}</h3>{u.ok && <div className="row">{Object.keys(MAPS).filter((k) => MAPS[k].land === l).map(cell)}</div>}</section> })}</div>
}
