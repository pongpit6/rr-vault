/** What a game, a mode, a board or the workshop shows while it is open: one place for the Games page and for the places of the walked town. on = gameMap.openOf(id) or { swarm: map } */
import { Suspense, lazy } from 'react'
import { ActBoard } from '../ActivitiesUI'
import { HeistPage } from '../HeistKit'
import { MAP_BY_ID } from '../../lib/farmData'

const GameHall = lazy(() => import('./GameHall')), PlayGame = lazy(() => import('./PlayGame'))
export default function GameView({ rpg, on, onClose }) {
  if (!on) return null
  if (on.heist) return <HeistPage rpg={rpg} onClose={onClose} />
  if (on.swarm) return <Suspense fallback={null}><PlayGame game="swarm" opt={{ map: on.swarm, hard: Math.round((Math.max(0, (MAP_BY_ID[on.swarm]?.tier || 8) - 1) / 7) * 60) / 100 }} best={rpg.farm?.act?.arcade?.swarm?.best || 0} onRecord={(r) => rpg.arcadeRecord('swarm', r)} onDone={onClose} /></Suspense>
  if (on.act) return <ActBoard rpg={rpg} id={on.act} onClose={onClose} />
  if (on.game || on.bench) return <Suspense fallback={null}><GameHall rpg={rpg} start={on.game || null} mode={on.mode || null} tab={on.bench || null} onClose={onClose} /></Suspense>
  return null
}
