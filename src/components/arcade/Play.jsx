/**
 * Every game the activities and the game menu open. Fishing's giants, the sky shooter and pinball play in Arcade.jsx; all the others
 * are the new games of lib/play (owner 24 Dec 2026). An activity still names its old game and gets the same { q, … } back.
 */
import { useState, lazy, Suspense } from 'react'
import Arcade from './Arcade'
import { NOW, PLAY, goalOf } from '../../lib/play'
import { MON_BY_ID } from '../../lib/farmData'
import { ringLook } from '../../lib/ring'
import { EmoText } from '../px'

const PlayGame = lazy(() => import('../play/PlayGame'))
/** which game a name means today */
export const playId = (game) => NOW[game] || (PLAY[game] ? game : null)

export default function ArcadePlay({ rpg, game, onDone, ...p }) {
  const id = playId(game), rec = rpg.farm?.act?.arcade?.[id || game]
  if (!id) return <Arcade game={game} record={rec} onEnd={(r) => rpg.arcadeRecord?.(game, p.opt?.map ? { ...r, map: p.opt.map } : r)} onDone={onDone} {...p} />
  const look = { ...p.look, name: p.look?.name || MON_BY_ID[p.look?.boss]?.name }, free = p.practice || !NOW[game], g = free ? null : goalOf(game, p.opt, look)
  return <Suspense fallback={null}><PlayGame game={id} seed={p.seed} opt={free ? (id === 'fling' ? { team: ringLook(rpg.farm?.ring) } : {}) : g.opt} look={free ? {} : look} best={rec?.best || 0} goal={g && { tx: g.tx, gain: p.gain, quit: p.quitText || 'ข้าม (ผลปกติ)' }} onRecord={(r) => rpg.arcadeRecord?.(id, r)} onDone={onDone} /></Suspense>
}
/** unlimited: nothing is paid and no turn is used; only the personal record is kept */
export function PracticeBtn({ rpg, game, label }) {
  const [on, setOn] = useState(false), id = playId(game) || game, rec = rpg.farm?.act?.arcade?.[id]
  return <>
    <button type="button" className="tbl-token" onClick={() => setOn(true)} data-testid={`practice-${game}`} title={`${label || 'ฝึกซ้อม'} ไม่จำกัด ไม่มีรางวัล`}><EmoText text="🎮" size={22} /><span>เล่นฟรี</span>{rec?.best ? <small className="num">สถิติ {rec.best.toLocaleString()}</small> : null}</button>
    {on && <ArcadePlay rpg={rpg} game={game} practice onDone={() => setOn(false)} />}
  </>
}
