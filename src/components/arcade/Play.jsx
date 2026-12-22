/** Arcade games inside the activity boards: a paid run (records kept) and the free practice button. */
import { useState } from 'react'
import Arcade from './Arcade'
import { EmoText } from '../px'

export default function ArcadePlay({ rpg, game, onDone, ...p }) {
  return <Arcade game={game} record={rpg.farm?.act?.arcade?.[game]} onEnd={(r) => rpg.arcadeRecord?.(game, r)} onDone={onDone} {...p} />
}
/** unlimited practice: nothing is paid and no turn is used; only the personal record is kept */
export function PracticeBtn({ rpg, game, opt, look, label }) {
  const [on, setOn] = useState(false), rec = rpg.farm?.act?.arcade?.[game]
  return <>
    <button type="button" className="px-btn arc-practice min-h-[44px] text-[13px] font-bold" onClick={() => setOn(true)} data-testid={`practice-${game}`}><EmoText text={`🎮 ${label || 'ฝึกซ้อม'} (ไม่จำกัด)`} size={16} />{rec?.best ? <span className="num text-amber-700">สถิติ {rec.best.toLocaleString()} · {rec.grade}</span> : null}</button>
    {on && <ArcadePlay rpg={rpg} game={game} seed={`practice:${Date.now() % 1e6 | 0}`} opt={opt} look={look} practice onDone={() => setOn(false)} />}
  </>
}
