/** Arcade games inside the activity boards: a paid run (records kept) and the free practice button. */
import { useState } from 'react'
import Arcade from './Arcade'
import { EmoText } from '../px'

export default function ArcadePlay({ rpg, game, onDone, ...p }) {
  return <Arcade game={game} record={rpg.farm?.act?.arcade?.[game]} onEnd={(r) => rpg.arcadeRecord?.(game, p.opt?.map ? { ...r, map: p.opt.map } : r)} onDone={onDone} {...p} />
}
/** unlimited practice: nothing is paid and no turn is used; only the personal record is kept */
export function PracticeBtn({ rpg, game, opt, look, label }) {
  const [on, setOn] = useState(false), rec = rpg.farm?.act?.arcade?.[game]
  return <>
    <button type="button" className="tbl-token" onClick={() => setOn(true)} data-testid={`practice-${game}`} title={`${label || 'ฝึกซ้อม'} ไม่จำกัด ไม่มีรางวัล`}><EmoText text="🎮" size={22} /><span>ฝึกซ้อม</span>{rec?.best ? <small className="num">สถิติ {rec.best.toLocaleString()} · {rec.grade}</small> : null}</button>
    {on && <ArcadePlay rpg={rpg} game={game} seed={`practice:${Date.now() % 1e6 | 0}`} opt={opt} look={look} practice onDone={() => setOn(false)} />}
  </>
}
