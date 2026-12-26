/**
 * Every game the activities and the game menu open. Fishing's giants, the sky shooter and pinball play in Arcade.jsx; all the others
 * are the new games of lib/play (owner 24 Dec 2026). An activity still names its old game and gets the same { q, … } back.
 * What he brings into a run and what a run gives is counted here, in one place (lib/bench.js).
 */
import { recKey } from '../../lib/gameNames'
import { useRef, useState, lazy, Suspense } from 'react'
import Arcade from './Arcade'
import { NOW, PLAY, goalOf, gradeFree } from '../../lib/play'
import { stageOf } from '../../lib/play/stages'
import { gradeOf } from '../../lib/arcade/kit'
import { MON_BY_ID } from '../../lib/farmData'
import { ringLook, mine, powerOf } from '../../lib/ring'
import { kitOf, broughtOf, gainRows, LANDS, POTIONS, benchOf } from '../../lib/bench'
import { EmoText } from '../px'

const PlayGame = lazy(() => import('../play/PlayGame')), GameHall = lazy(() => import('../play/GameHall'))
/** which game a name means today */
export const playId = (game) => NOW[game] || (PLAY[game] ? game : null)
/** where the gear parts of a run without a land of its own come from: the furthest land he may hunt in */
export const landNow = (rpg) => (rpg.openLands || []).filter((m) => LANDS.includes(m)).at(-1) || 'meadow'
/** his two best raised monsters watch the towers */
const guardsOf = (rpg) => { const r = rpg.farm?.ring; return (r?.team || []).slice(0, 2).map((id) => { const f = mine(r, id); return f && { id, spr: f.glow ? `${id}_glow` : id, pow: Math.min(3, (0.6 + powerOf(f) / 260) * (f.start ? 1.15 : 1)) } }).filter(Boolean) }
/** one run counted: stars, today's harvest; returns the rows the end card shows */
export function settleRun(rpg, r) { const x = rpg.benchRun?.(r); return x ? { rows: x.gain ? gainRows(x.gain) : [], left: x.left, fresh: x.fresh, won: !!r.won, shards: x.shards, total: x.total } : null }

/** quiet = the hammering of a workshop order: no harvest of its own.
 * prep: { map, potion, pet, brew } = a stage chosen in ลานเกม; without it a free run, or a goal of an activity */
export default function ArcadePlay({ rpg, game, onDone, prep = null, quiet = false, ...p }) {
  const id = playId(game), rec = rpg.farm?.act?.arcade?.[recKey(id || game)]
  const once = useRef({ at: 0, v: null }) // one potion a start, even if the frame is mounted twice in a row
  const brought = (g) => {
    if (Date.now() - once.current.at < 500) return once.current.v
    let potion = null, pet = false; if (prep?.potion && benchOf(rpg.farm).pot[prep.potion] > 0 && rpg.benchDo('usePotion', [prep.potion], { sound: null })) potion = prep.potion; if (prep?.pet && rpg.petRunUse()) pet = true; const v = { kit: kitOf(rpg.farm, g, { potion, pet }), potion }; once.current = { at: Date.now(), v }; return v }
  const more = useRef(0), [kit0] = useState(() => (id ? null : { ...brought(game) }))
  if (!id) {
    const free = p.practice, map = prep?.map || p.opt?.map || landNow(rpg)
    return <Arcade game={game} record={rec} onEnd={(r) => { rpg.arcadeRecord?.(game, p.opt?.map ? { ...r, map: p.opt.map } : r); return settleRun(rpg, { game, map, stage: !!prep?.map, q: r.q, won: r.won ?? r.q >= 0.35, grade: r.grade, mission: r.mission, more: POTIONS[kit0.potion]?.kit.more || 0 }) }} onDone={onDone} {...p} practice={free || !!prep} stage={prep?.map ? stageOf(game, prep.map) : null} opt={{ ...p.opt, ...(prep?.map ? stageOf(game, prep.map).opt : {}), kit: kit0.kit }} />
  }
  const look = { ...p.look, name: p.look?.name || MON_BY_ID[p.look?.boss]?.name }, st = prep?.map ? stageOf(id, prep.map) : null, free = !st && (p.practice || !NOW[game]), g = st || free ? null : goalOf(game, p.opt, look), land = prep?.map || landNow(rpg)
  const pick = benchOf(rpg.farm).team, team = pick.length === 4 ? pick.map((q) => { const m = mine(rpg.farm?.ring || {}, q); return m ? { id: m.id, glow: m.glow, ar: m.ar, el: m.el } : PLAY.fling.TEAM[q] ? q : null }).filter(Boolean) : ringLook(rpg.farm?.ring), lv = rpg.farm?.ring?.team?.length ? rpg.farm.ring.team.map((q) => mine(rpg.farm.ring, q)).filter(Boolean).reduce((a, f, _, l) => a + (f.lv * 0.006 + (f.aw || 0) * 0.05) / l.length, 0) : 0
  const opt = () => { const b = brought(id); more.current = POTIONS[b.potion]?.kit.more || 0; if (id === 'fling') b.kit.pow = Math.round((b.kit.pow + Math.min(0.6, lv)) * 100) / 100; return { ...(st ? st.opt : g ? g.opt : {}), ...(id === 'fling' ? { team } : {}), ...(id === 'fort' ? { guards: guardsOf(rpg) } : {}), kit: b.kit } }
  const settle = (s, r) => { const x = r ? { q: r.q, won: !!s.won || r.q >= 0.6, grade: r.grade } : (({ q, won }) => ({ q, won, grade: gradeOf(q) }))(gradeFree(id, s)); return settleRun(rpg, { game: id, map: land, stage: !!st, ...x, won: st ? !!s.won : x.won, mission: st ? st.mission.done(s) : false, made: s.made, brew: prep?.brew || benchOf(rpg.farm).use.brew, more: more.current }) }
  return <Suspense fallback={null}><PlayGame game={id} seed={p.seed} opt={opt} look={st ? { bg: `map_${prep.map}` } : free ? {} : look} best={rec?.best || 0} settle={quiet ? null : settle} brought={() => broughtOf(rpg.farm, id, { potion: once.current.v?.potion })} onRoll={() => rpg.benchDo('useItem', ['glass', 1], { sound: null })}
    goal={st ? { tx: st.tx, law: st.law, mission: st.mission, again: true, quit: 'เลิกเล่น (ไม่ได้ของรอบนี้)' } : g && { tx: g.tx, gain: p.gain, quit: p.quitText || 'ข้าม (ผลปกติ)' }} onRecord={(r) => rpg.arcadeRecord?.(id, r)} onDone={onDone} /></Suspense>
}
/** from a board to the stages of its game (the pond → the giant fish) */
export function StageDoor({ rpg, game, e, th }) {
  const [on, setOn] = useState(false)
  return <>
    <button type="button" className="tbl-token" onClick={() => setOn(true)} data-testid={`door-${game}`}><EmoText text={e} size={22} /><span>{th}</span></button>
    {on && <Suspense fallback={null}><GameHall rpg={rpg} start={game} onClose={() => setOn(false)} /></Suspense>}
  </>
}
