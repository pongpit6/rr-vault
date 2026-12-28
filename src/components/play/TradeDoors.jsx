/** Doors to the boards that live in a place, not in a game: the trader, the ticket shop, the workshop, the herb garden (town) and the mission board (camp). */
import { Suspense, lazy, useEffect, useState } from 'react'
import { useStore } from '../../store'
import { Emo } from '../px'
import { ActBoard } from '../ActivitiesUI'
import { actState, isHot } from '../../lib/actState'
import { ACT_INFO } from '../../lib/gameMap'
import { claimsOf, runsLeft } from '../../lib/bench'
import { merchantLv } from '../../lib/merchant'
import { sfx } from '../../lib/sfx'

const GameHall = lazy(() => import('./GameHall'))
export default function TradeDoors({ rpg, ids }) {
  const [on, setOn] = useState(null), f = rpg.farm || {}, ctx = rpg.benchCtx?.() || {}
  const ask = useStore((s) => s.ui.placeOpen)
  useEffect(() => { if (ask && ids.includes(ask)) { setOn(ask); useStore.getState().setUi({ placeOpen: null }) } }, [ask]) // eslint-disable-line react-hooks/exhaustive-deps
  const row = (id) => {
    if (id === 'bench') { const n = claimsOf(f, rpg.benchClaims?.() || {}).length; return { e: 'it_hammer', th: 'Workshop', tx: n ? `รอรับ ${n} อย่าง` : `ของจากเกม อาวุธ ยา และประกอบชุด · เก็บของได้อีก ${runsLeft(f, ctx.day, ctx.habits)} รอบ`, hot: n > 0 } }
    if (id === 'merchant') return { ...ACT_INFO[id], tx: `Lv ${merchantLv(f.merchant?.xp)} · ${ACT_INFO[id].when} · ได้${ACT_INFO[id].give}` }
    if (id === 'shop') return { ...ACT_INFO[id], tx: `มีตั๋ว ${f.tickets?.bal || 0} ใบ · แลก${ACT_INFO[id].give}` }
    const s = actState(f, id); return { ...ACT_INFO[id], tx: s.tx, hot: isHot(s) }
  }
  return <div className="gh-hot doors" data-testid="trade-doors">
    {ids.map((id) => { const r = row(id); return <button key={id} type="button" data-ph={r.hot ? 'claim' : 'ready'} onClick={() => { sfx('open'); setOn(id) }} data-testid={`door-${id}`}><Emo e={r.e} size={30} /><span><b>{r.th}</b><small>{r.tx}</small></span><em>OPEN</em></button> })}
    {on === 'bench' ? <Suspense fallback={null}><GameHall rpg={rpg} tab="items" onClose={() => setOn(null)} /></Suspense> : on && <ActBoard rpg={rpg} id={on} onClose={() => setOn(null)} />}
  </div>
}
