/** One game in ลานเกม: eight lands with stars, what he takes along, and the run without an end. Everything on one screen. */
import { useState } from 'react'
import { Emo } from '../px'
import ArcadePlay from '../arcade/Play'
import { flyLook } from '../arcade/flyLook'
import { giantLook } from '../aqua/giantLook'
import { stageOf } from '../../lib/play/stages'
import { MAP_BY_ID } from '../../lib/farmData'
import { todayBkk } from '../../lib/bkkDate'
import { LANDS, TOOLS, POTIONS, MOVES, WEAPONS, ELEMENTS, ITEMS, GIVES, STAR_FX, benchOf, starSet, starsAt, starsIn, starTier, stageWhy, toolOf, moveOf, trackRanks, runsLeft, costText, has } from '../../lib/bench'
import { sfx } from '../../lib/sfx'
import { StarTree, TeamPick, treeLine, teamLine } from './StarTree'

export const Stars = ({ s, size = 18 }) => <span className="bn-stars">{['a', 'b', 'c'].map((k) => <Emo key={k} e="⭐" size={size} className={s?.[k] ? '' : 'off'} />)}</span>
const ONE = 'pin:one', readOne = () => { try { return localStorage.getItem(ONE) === '1' } catch { return false } }

export default function StagePage({ rpg, game, name, unit, onBack, onBench }) {
  const f = rpg.farm, b = benchOf(f), open = rpg.openLands, first = LANDS.find((m) => !stageWhy(f, game, m, open) && !starsAt(f, game, m)) || LANDS.filter((m) => !stageWhy(f, game, m, open)).at(-1) || 'meadow'
  const [map, setMap] = useState(first), [potion, setPotion] = useState(null), [pet, setPet] = useState(false), [brew, setBrew] = useState('power'), [play, setPlay] = useState(null), [tray, setTray] = useState(null), [one, setOne] = useState(readOne)
  const st = stageOf(game, map), s = starSet(f, game, map), ctx = rpg.benchCtx(), left = runsLeft(f, ctx.day, ctx.habits), n = starsIn(f, game), tier = starTier(n), fx = STAR_FX[game], tool = toolOf(f, game), w = b.wp[b.on], ranks = trackRanks(f, game), armed = game === 'delve' || game === 'brawl', petOk = rpg.petJoy && b.got.petRun !== todayBkk(), rec = f.act?.arcade?.[game], drink = potion && b.pot[potion] > 0 ? potion : null
  const lookOf = (m) => (game === 'angler' ? giantLook(`z${LANDS.indexOf(m) % 5}`) : ['sky', 'pinball'].includes(game) ? flyLook(m, rpg.pet?.sprite) : {}), go = (prep) => { sfx('open'); setPlay({ prep, key: Date.now(), map: prep?.map || map }) }
  const slot = (k, e, t, d, on) => <button type="button" className="bn-slot" aria-expanded={tray === k} data-on={on ? 1 : 0} onClick={() => { sfx('click'); setTray(tray === k ? null : k) }} data-testid={`bn-slot-${k}`}><Emo e={e} size={30} /><span><b>{t}</b><small>{d}</small></span></button>
  const pickTool = (t) => { const r = !t.cost || b.own[`${game}:${t.id}`] ? rpg.benchDo('useTool', [game, t.id], { sound: 'click' }) : rpg.benchDo('buyTool', [game, t.id], { sound: 'levelup' }); if (!r) sfx('error') }
  return (
    <div className="bn-stage" data-testid={`stage-${game}`}>
      <section className="bn-hero" style={{ backgroundImage: `linear-gradient(#0b122055, #0b1220f2 82%), url(./sprites/map_${map}.png)` }}>
        <div className="bn-top"><button type="button" className="bn-back" onClick={onBack} data-testid="bn-back">‹ เกมทั้งหมด</button><span className="bn-left" data-testid="bn-left"><Emo e="pl_basket" size={18} /> เก็บของได้อีก {left} รอบ</span></div>
        <h2>{name}</h2><b className="bn-land">{MAP_BY_ID[map].name}{st.name ? ` · ${st.name}` : ''}</b><Stars s={s} size={26} />
        <ul><li data-on={s?.a ? 1 : 0}><Emo e="⭐" size={15} className={s?.a ? '' : 'off'} />{st.tx}</li><li data-on={s?.b ? 1 : 0}><Emo e="⭐" size={15} className={s?.b ? '' : 'off'} />ได้เกรด A ขึ้นไป</li><li data-on={s?.c ? 1 : 0}><Emo e="⭐" size={15} className={s?.c ? '' : 'off'} />{st.mission.th}</li></ul>
        <p className="bn-law"><Emo e={MAP_BY_ID[map].emoji} size={18} />{st.law}</p>
      </section>
      <div className="bn-maps">{LANDS.map((m) => { const why = stageWhy(f, game, m, open); return <button key={m} type="button" disabled={!!why} aria-pressed={map === m} title={why || MAP_BY_ID[m].name} onClick={() => { sfx('tap'); setMap(m) }} data-testid={`bn-map-${m}`}><Emo e={why ? '🔒' : MAP_BY_ID[m].emoji} size={24} /><Stars s={starSet(f, game, m)} size={11} /></button> })}</div>
      <div className="bn-prep">
        {tool && slot('tool', { ride: 'mat_wood', fort: 'em_tower', pot: 'pl_pot', blade: 'it_hammer', fling: 'em_sign', sky: 'mat_feather', pinball: 'it_ball', angler: 'it_rod' }[game], tool.th, tool.d, tool.cost)}
        {armed && slot('wpn', w ? WEAPONS[w.k].e : 'gr_weapon0', w ? w.name || `${WEAPONS[w.k].th}${ELEMENTS[w.el].th}` : 'มือเปล่า', w ? `${WEAPONS[w.k].d} · ${ELEMENTS[w.el].game}` : 'ยังไม่มีอาวุธ ตีได้ที่คลังช่าง', !!w)}
        {game === 'brawl' && slot('move', 'sk_fireball', `ท่าไม้ตาย: ${MOVES[moveOf(f)].th}`, MOVES[moveOf(f)].d, moveOf(f) !== 'slash')}
        {game === 'pot' && slot('brew', POTIONS[brew].e, `ปรุง: ${POTIONS[brew].th}`, `ตอนล่า ${POTIONS[brew].hunt} · ในเกม ${POTIONS[brew].game}`, true)}
        {game === 'fling' && slot('team', '🐾', 'ทีม 4 ตัวและลำดับ', teamLine(f), true)}
        {slot('tree', '⭐', `ผังดาว ${n} ดวง`, treeLine(f, game), n >= 2)}
        {slot('potion', drink ? POTIONS[drink].e : 'rl_flask', drink ? POTIONS[drink].th : 'ไม่ดื่มยา', drink ? POTIONS[drink].game : 'แตะเพื่อเลือกยาก่อนเล่น', !!drink)}
        {petOk && <button type="button" className="bn-slot" data-on={pet ? 1 : 0} aria-pressed={pet} onClick={() => { sfx('click'); setPet(!pet) }} data-testid="bn-pet"><Emo e="🐾" size={30} /><span><b>{pet ? `${rpg.pet.name}ไปด้วย` : `พา${rpg.pet.name}ไปด้วย`}</b><small>เริ่มพร้อมของขวัญ 1 อย่าง วันละ 1 รอบ</small></span></button>}
      </div>
      {tray === 'tree' && <StarTree rpg={rpg} game={game} />}
      {tray === 'team' && <TeamPick rpg={rpg} />}
      {tray && !['tree', 'team'].includes(tray) && <div className="bn-tray" data-testid="bn-tray">
        {tray === 'tool' && TOOLS[game].map((t) => { const own = !t.cost || b.own[`${game}:${t.id}`]; return <button key={t.id} type="button" aria-pressed={tool.id === t.id} disabled={!own && !has(b, t.cost)} onClick={() => pickTool(t)} data-testid={`bn-tool-${t.id}`}><b>{t.th}</b><small>{t.d}</small>{!own && <em>{costText(t.cost)}</em>}</button> })}
        {tray === 'wpn' && (Object.entries(b.wp).length ? Object.entries(b.wp).map(([u, x]) => <button key={u} type="button" aria-pressed={b.on === u} onClick={() => rpg.benchDo('wearWeapon', [u], { sound: 'click' })}><b><Emo e={WEAPONS[x.k].e} size={20} /> {x.name || WEAPONS[x.k].th} <Emo e={ELEMENTS[x.el].e} size={16} /></b><small>{WEAPONS[x.k].d}</small></button>) : <button type="button" onClick={() => onBench('weapon')} data-testid="bn-go-weapon"><b>ไปตีอาวุธ</b><small>ใช้แร่เงา เหล็กกล้า และรูนธาตุ</small></button>)}
        {tray === 'move' && Object.entries(MOVES).map(([k, m]) => { const own = !m.cost || b.own[`move:${k}`]; return <button key={k} type="button" aria-pressed={moveOf(f) === k} disabled={!own && !has(b, m.cost)} onClick={() => { if (!rpg.benchDo(own ? 'useTool' : 'buyTool', ['move', k], { sound: own ? 'click' : 'levelup' })) sfx('error') }} data-testid={`bn-move-${k}`}><b>{m.th}</b><small>{m.d}</small>{!own && <em>{costText(m.cost)}</em>}</button> })}
        {tray === 'brew' && Object.entries(POTIONS).map(([k, x]) => <button key={k} type="button" aria-pressed={brew === k} onClick={() => { setBrew(k); setTray(null) }} data-testid={`bn-brew-${k}`}><b><Emo e={x.e} size={18} /> {x.th}</b><small>ล่า: {x.hunt} · เกม: {x.game}</small></button>)}
        {tray === 'potion' && [[null, { th: 'ไม่ดื่ม', game: 'เก็บไว้ก่อน' }], ...Object.entries(POTIONS)].map(([k, x]) => <button key={k || 'none'} type="button" aria-pressed={drink === k} disabled={!!k && !(b.pot[k] > 0)} onClick={() => { setPotion(k); setTray(null) }} data-testid={`bn-potion-${k || 'none'}`}><b>{k && <Emo e={x.e} size={18} />} {x.th}{k ? ` ×${b.pot[k] || 0}` : ''}</b><small>{x.game}</small></button>)}
      </div>}
      {game === 'pinball' && <button type="button" className="bn-one" aria-pressed={one} onClick={() => { setOne(!one); try { localStorage.setItem(ONE, one ? '0' : '1') } catch { /* private window */ } }} data-testid="pin-one"><Emo e={one ? '✅' : '👆'} size={20} />เล่นนิ้วเดียว {one ? 'เปิดอยู่' : 'ปิดอยู่'}</button>}
      <p className="bn-note"><Emo e={ITEMS[GIVES[game][0]]?.e || 'rl_flask'} size={18} /> ได้{GIVES[game][0] === 'potion' ? 'ยาที่เลือก' : [...new Set(GIVES[game])].map((k) => ITEMS[k].th).join('หรือ')} ชิ้นส่วนชุด{MAP_BY_ID[map].name} และเศษอุปกรณ์{ranks ? ` · อัปเกรดกิจกรรม ${ranks} ขั้น แรงขึ้น ${Math.min(25, ranks)}%` : ''}</p>
      <p className="bn-note"><Emo e="⭐" size={18} /> {n}/24 ดวง {tier ? <b>{fx.th(fx.v[tier - 1])}</b> : null}{tier < 3 ? ` อีก ${[8, 16, 24][tier] - n} ดวง ได้${fx.th(fx.v[tier])} ถาวร` : ' ครบแล้ว'} <span>(โบนัสตอนล่านับจากดาวทั้งหมด ไม่หายเมื่อวางในผัง)</span></p>
      <div className="bn-go"><button type="button" className="px-btn ready" onClick={() => go({ map, potion: drink, pet, brew })} data-testid="bn-play">▶ เล่นด่านนี้</button><button type="button" className="px-btn" onClick={() => go({ potion: drink, pet, brew })} data-testid="bn-free">ไม่มีจบ<small>{rec?.best ? `สถิติ ${rec.best.toLocaleString()} ${unit}` : 'เก็บสถิติ'}</small></button></div>
      {play && <ArcadePlay key={play.key} rpg={rpg} game={game} prep={play.prep} practice={!play.prep.map} seed={`${game}:${play.map}:${play.key % 1e7}`} opt={{ map: play.map, ...(game === 'pinball' ? { one } : {}), ...(game === 'angler' ? { hard: 1 } : {}) }} look={lookOf(play.map)} onDone={() => { setPlay(null); setPet(false) }} />}
    </div>
  )
}
