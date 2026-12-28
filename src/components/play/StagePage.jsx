/** One game in ลานเกม: eight lands with stars, what he takes along, and the run without an end. Everything on one screen. */
import Turn3D from '../Turn3D'
import { KIND, BRANCH } from '../../lib/play/keep'
import { towerArt } from '../../lib/bigSheets'
import { En } from '../EnTitle'
import { useEffect, useRef, useState } from 'react'
import { Emo } from '../px'
import ArcadePlay from '../arcade/Play'
import { flyLook } from '../arcade/flyLook'
import { giantLook } from '../aqua/giantLook'
import { stageOf } from '../../lib/play/stages'
import { MAP_BY_ID } from '../../lib/farmData'
import { todayBkk } from '../../lib/bkkDate'
import { LANDS, TOOLS, POTIONS, MOVES, WEAPONS, ELEMENTS, ITEMS, GIVES, STAR_FX, benchOf, starSet, starsAt, starsIn, starTier, stageWhy, toolOf, moveOf, trackRanks, runsLeft, costText, has, UPS, treeOf, CHASE, SHARD_N, SHARD_P, shardTier } from '../../lib/bench'
import { TREES } from '../../lib/starTree'
import { GAME_CARDS } from '../../lib/gameMap'
import { ModeCard, ModeExtras } from './ModeCard'
import { modeOf } from '../../lib/activities/modes'
import { chaseOf, beaten } from '../../lib/chase'
import { weekKey } from '../../lib/town'
import './play.css'
import { sfx } from '../../lib/sfx'
import { recKey } from '../../lib/gameNames'
import { StarTree, TeamPick, treeLine, teamLine } from './StarTree'

export const Stars = ({ s, size = 18 }) => <span className="bn-stars">{['a', 'b', 'c'].map((k) => <Emo key={k} e="⭐" size={size} className={s?.[k] ? '' : 'off'} />)}</span>
const ONE = 'pin:one', readOne = () => { try { return localStorage.getItem(ONE) === '1' } catch { return false } }

/** what he already has for this game and how far each can still go: ■■□ */
const Pips = ({ lv, max }) => <span className="bn-pips"><span>{Array.from({ length: Math.min(max, 6) }, (_, i) => <i key={i} data-on={i < lv ? 1 : 0} />)}</span><em data-full={lv >= max ? 1 : 0}>{lv >= max ? 'MAX' : `Lv ${lv}/${max}`}</em></span>
function Upgrades({ f, game, onBench, rpg }) {
  const b = benchOf(f), ups = Object.entries(UPS).filter(([, u]) => u.game === game), tree = treeOf(f, game), ranks = trackRanks(f, game)
  return <section className="bn-ups" data-testid="bn-ups"><h3><En t="UPGRADES" th="อัปเกรดของเกมนี้" /></h3>
    {ups.map(([id, u]) => { const l = b.up[id] || 0; return <button key={id} type="button" onClick={() => onBench?.('ups')} data-testid={`bn-up-${id}`}><Emo e={u.e} size={26} /><span><b>{u.th}</b><small>{l ? `ตอนนี้ ${u.d(l)}` : 'ยังไม่ได้อัป'}{l < u.cost.length ? ` · ขั้นต่อไป ${u.d(l + 1)}` : ''}</small></span><Pips lv={l} max={u.cost.length} /></button> })}
    {(TREES[game] || []).map((t, i) => <div key={t.th}><Emo e={t.e} size={26} /><span><b>Star Tree: {t.th}</b><small>{tree[i] ? t.l.slice(0, tree[i]).map((x) => x.d).join(' · ') : `ขั้นแรก ${t.l[0].d}`}</small></span><Pips lv={tree[i] || 0} max={t.l.length} /></div>)}
    {ranks > 0 && <div><Emo e="em_glow" size={26} /><span><b>All Runs Bonus</b><small>แรงขึ้น {Math.min(25, ranks)}% ทุกรอบ จากขั้นอัปเกรดของงานประจำรอบ (สูงสุด 25%)</small></span></div>}
    {(GAME_CARDS.find((c) => c.g === game)?.modes || []).map((id) => <ModeExtras key={id} rpg={rpg} id={id} />)}
  </section>
}
/** the modes of this game (ModeCard.jsx), and the mark of the week */
function Quests({ rpg, game }) {
  const card = GAME_CARDS.find((c) => c.g === game), chase = chaseOf(rpg.farm?.act, weekKey()).rows.find((r) => r.g === game), [run, setRun] = useState(false), sky = game === 'sky' || game === 'pinball'; if (!card?.modes?.length && !chase) return null
  return <section className="bn-quests" data-testid="bn-quests"><h3><En t="EVENTS" th="งานประจำรอบ เล่นในเกมนี้เลย" /></h3>
    {(card?.modes || []).map((id) => <ModeCard key={id} rpg={rpg} id={id} />)}
    {chase && <button type="button" data-hot={beaten(chase) ? 0 : 1} onClick={() => { sfx('open'); setRun(true) }} data-testid={`chase-${game}`}><Emo e="🏆" size={34} /><span><b>Weekly Target</b><small>{beaten(chase) ? `ทำได้ ${chase.best.toLocaleString()} ผ่านแล้ว` : chase.mark ? `ทำให้เกิน ${chase.mark.toLocaleString()}` : chase.best ? `ดีที่สุด ${chase.best.toLocaleString()}` : 'เล่นตั้งสถิติ 1 รอบ'}</small><small>ทำครบ 3 เกม ได้เศษอุปกรณ์ {CHASE.shards} กับชิ้นส่วนชุด {CHASE.parts}</small></span><em>PLAY</em></button>}
    {run && <ArcadePlay rpg={rpg} game={game} seed={`chase:${weekKey()}:${game}:${rpg.farm?.act?.arcade?.[recKey(game)]?.plays || 0}`} opt={sky ? { hard: 0, map: 'meadow' } : { hard: 1 }} look={game === 'angler' ? giantLook('z0') : sky ? flyLook('meadow', rpg.pet?.sprite) : {}} practice onDone={() => setRun(false)} />}
  </section>
}
/** the best blades he has made hang here; they are for the eye only */
function BladeRack({ rack }) {
  const box = useRef(null), l = rack || [], key = l.map((x) => x.th + x.sharp).join()
  useEffect(() => { let on = true; import('./viewBlade').then(({ drawBlade }) => { if (on) box.current?.querySelectorAll('canvas').forEach((c, i) => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); drawBlade(g, l[i], l[i].wp === 'spear' ? 24 : 4, 32, 250) }) }); return () => { on = false } }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return <section className="bn-rack" data-testid="bn-rack" ref={box}><h3><En t="MY BLADES" th="ดาบเล่มเอกที่เคยตี" /></h3>{l.length ? l.map((x, i) => <div key={i}><canvas width="300" height="64" aria-hidden /><span><b>{x.th}</b><small>เกรด {x.g} · คม {x.sharp}</small></span></div>) : <p>ยังไม่มีสักเล่ม ตีใน Blade Forge แล้วเล่มที่ดีที่สุด 6 เล่มจะแขวนไว้ตรงนี้</p>}</section>
}
/** the towers as solid models: pick one, turn it round. Looks only, the numbers are in the book below */
function TowerStand() {
  const [k, setK] = useState('bow'), [l, setL] = useState(1), T = KIND[k], steps = [1, 2, 3, ...T.br], at = steps.includes(l) ? l : 1, art = (q, n) => `./sprites/${typeof n === 'number' ? towerArt(q, n) : towerArt(null, 1, n)}.png`, th = typeof at === 'number' ? `${T.th} Lv ${at}` : BRANCH[at].th
  return <div className="t3-stand" data-testid="tower-stand"><Turn3D src={art(k, at)} kind="round" size={168} name={th} color={T.c} back={<img src={art(k, at)} alt="" style={{ height: 134, imageRendering: 'pixelated' }} />} testid="tower-turn" />
    <div><b>{th}</b><div className="t3-row">{Object.keys(KIND).map((id) => <button key={id} type="button" aria-pressed={k === id} aria-label={KIND[id].th} title={KIND[id].th} onClick={() => { sfx('click'); setK(id) }} data-testid={`tower-${id}`}><img src={art(id, 1)} alt="" /></button>)}</div>
      <div className="t3-row">{steps.map((n) => <button key={n} type="button" aria-pressed={at === n} aria-label={typeof n === 'number' ? `Lv ${n}` : BRANCH[n].th} onClick={() => { sfx('click'); setL(n) }} data-testid={`tower-lv-${n}`}><img src={art(k, n)} alt="" /></button>)}</div><small>ลากเพื่อหมุนดูรอบป้อม</small></div></div>
}
/** ตำราป้อม as in the game itself */
function TowerBook() { const box = useRef(null); useEffect(() => { let on = true; import('./viewKeep').then((m) => on && box.current?.replaceChildren(m.bookOf(null))); return () => { on = false } }, []); return <div><TowerStand /><div className="bn-tree pl-sheet" ref={box} data-testid="bn-book" /></div> }

/** three tabs, so a page shows one thing at a time: the jobs of the week, the stages, what is upgraded */
export default function StagePage({ rpg, game, name, unit, onBench, mode = null, embedded = false }) {
  const f = rpg.farm, b = benchOf(f), open = rpg.openLands, first = LANDS.find((m) => !stageWhy(f, game, m, open) && !starsAt(f, game, m)) || LANDS.filter((m) => !stageWhy(f, game, m, open)).at(-1) || 'meadow'
  const [map, setMap] = useState(first), [potion, setPotion] = useState(null), [pet, setPet] = useState(false), [brew, setBrew] = useState('power'), [play, setPlay] = useState(null), [tray, setTray] = useState(null), [one, setOne] = useState(readOne)
  const card = GAME_CARDS.find((c) => c.g === game), goals = chaseOf(f?.act, weekKey()).rows.find((r) => r.g === game), hot = (card?.modes || []).filter((id) => ['play', 'claim', 'new'].includes(modeOf(f, id, { today: todayBkk(), week: weekKey() }).phase)).length + (goals && !beaten(goals) ? 1 : 0)
  const tabs = [...(card?.modes || goals ? [['events', 'Events']] : []), ['stages', 'Stages'], ['ups', 'Upgrades']], [tab, setTab] = useState(mode ? 'events' : 'stages')
  useEffect(() => { if (mode) setTab('events') }, [mode])
  const st = stageOf(game, map), s = starSet(f, game, map), ctx = rpg.benchCtx(), left = runsLeft(f, ctx.day, ctx.habits), n = starsIn(f, game), tier = starTier(n), fx = STAR_FX[game], tool = toolOf(f, game), w = b.wp[b.on], ranks = trackRanks(f, game), armed = game === 'delve' || game === 'brawl', petOk = rpg.petJoy && b.got.petRun !== todayBkk(), rec = f.act?.arcade?.[recKey(game)], drink = potion && b.pot[potion] > 0 ? potion : null
  const lookOf = (m) => (game === 'angler' ? giantLook(`z${LANDS.indexOf(m) % 5}`) : ['sky', 'pinball'].includes(game) ? flyLook(m, rpg.pet?.sprite) : {}), go = (prep) => { sfx('open'); setPlay({ prep, key: Date.now(), map: prep?.map || map }) }
  const slot = (k, e, t, d, on) => <button type="button" className="bn-slot" aria-expanded={tray === k} data-on={on ? 1 : 0} onClick={() => { sfx('click'); setTray(tray === k ? null : k) }} data-testid={`bn-slot-${k}`}><Emo e={e} size={30} /><span><b>{t}</b><small>{d}</small></span></button>
  const pickTool = (t) => { const r = !t.cost || b.own[`${game}:${t.id}`] ? rpg.benchDo('useTool', [game, t.id], { sound: 'click' }) : rpg.benchDo('buyTool', [game, t.id], { sound: 'levelup' }); if (!r) sfx('error') }
  return (
    <div className="bn-stage" data-testid={`stage-${game}`} data-embed={embedded ? 1 : 0}>
      {tabs.length > 1 && <nav className="bn-tabs" role="tablist" data-testid="bn-tabs">{tabs.map(([k, th]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { sfx('click'); setTab(k) }} data-testid={`bn-tab-${k}`}>{th}{k === 'events' && hot > 0 && <i>{hot}</i>}</button>)}</nav>}
      {tab === 'events' && <Quests rpg={rpg} game={game} />}
      {tab === 'stages' && <div className="bn-main">
      <section className="bn-hero" style={{ backgroundImage: `linear-gradient(#0b122055, #0b1220f2 82%), url(./sprites/map_${map}.png)` }}>
        <div className="bn-top"><span /><span className="bn-left" data-testid="bn-left"><Emo e="pl_basket" size={18} /> เก็บของได้อีก {left} รอบ</span></div>
        {embedded && <h2>{name}</h2>}<b className="bn-land">{MAP_BY_ID[map].name}{st.name ? ` · ${st.name}` : ''}</b><Stars s={s} size={26} />
        <ul><li data-on={s?.a ? 1 : 0}><Emo e="⭐" size={15} className={s?.a ? '' : 'off'} />{st.tx}</li><li data-on={s?.b ? 1 : 0}><Emo e="⭐" size={15} className={s?.b ? '' : 'off'} />ได้เกรด A ขึ้นไป</li><li data-on={s?.c ? 1 : 0}><Emo e="⭐" size={15} className={s?.c ? '' : 'off'} />{st.mission.th}</li></ul>
        <p className="bn-law"><Emo e={MAP_BY_ID[map].emoji} size={18} />{st.law}</p>
      </section>
      <div className="bn-maps">{LANDS.map((m) => { const why = stageWhy(f, game, m, open); return <button key={m} type="button" disabled={!!why} aria-pressed={map === m} title={why || MAP_BY_ID[m].name} onClick={() => { sfx('tap'); setMap(m) }} data-testid={`bn-map-${m}`}><Emo e={why ? '🔒' : MAP_BY_ID[m].emoji} size={24} /><Stars s={starSet(f, game, m)} size={11} /></button> })}</div>
      <div className="bn-prep">
        {tool && slot('tool', { ride: 'gv/k_tire', fort: 'em_tower', pot: 'pl_pot', blade: 'it_hammer', fling: 'em_sign', sky: 'mat_feather', pinball: 'it_ball', angler: 'it_rod' }[game], tool.th, tool.d, tool.cost)}
        {armed && slot('wpn', w ? WEAPONS[w.k].e : 'gr_weapon0', w ? w.name || `${WEAPONS[w.k].th}${ELEMENTS[w.el].th}` : 'มือเปล่า', w ? `${WEAPONS[w.k].d} · ${ELEMENTS[w.el].game}` : 'ยังไม่มีอาวุธ ตีได้ที่ Workshop', !!w)}
        {game === 'brawl' && slot('move', 'sk_fireball', `Finisher: ${MOVES[moveOf(f)].th}`, MOVES[moveOf(f)].d, moveOf(f) !== 'slash')}
        {game === 'pot' && slot('brew', POTIONS[brew].e, `Brew: ${POTIONS[brew].th}`, `ตอนล่า ${POTIONS[brew].hunt} · ในเกม ${POTIONS[brew].game}`, true)}
        {game === 'fling' && slot('team', '🐾', 'Team Order', teamLine(f), true)}
        {slot('tree', '⭐', `Star Tree · ${n}`, treeLine(f, game), n >= 2)}
        {game === 'fort' && slot('book', '📖', 'Tower Book', 'ป้อม 5 แบบ ทำอะไรได้ แพ้อะไร อัปได้กี่ขั้น', false)}
        {slot('potion', drink ? POTIONS[drink].e : 'rl_flask', drink ? POTIONS[drink].th : 'No Potion', drink ? POTIONS[drink].game : 'แตะเพื่อเลือกยาก่อนเล่น', !!drink)}
        {petOk && <button type="button" className="bn-slot" data-on={pet ? 1 : 0} aria-pressed={pet} onClick={() => { sfx('click'); setPet(!pet) }} data-testid="bn-pet"><Emo e="🐾" size={30} /><span><b>{pet ? `${rpg.pet.name}ไปด้วย` : `พา${rpg.pet.name}ไปด้วย`}</b><small>เริ่มพร้อมของขวัญ 1 อย่าง วันละ 1 รอบ</small></span></button>}
      </div>
      {tray === 'tree' && <StarTree rpg={rpg} game={game} />}
      {tray === 'team' && <TeamPick rpg={rpg} />}
      {tray === 'book' && <TowerBook />}
      {tray && !['tree', 'team', 'book'].includes(tray) && <div className="bn-tray" data-testid="bn-tray">
        {tray === 'tool' && TOOLS[game].map((t) => { const own = !t.cost || b.own[`${game}:${t.id}`]; return <button key={t.id} type="button" aria-pressed={tool.id === t.id} disabled={!own && !has(b, t.cost)} onClick={() => pickTool(t)} data-testid={`bn-tool-${t.id}`}><b>{t.th}</b><small>{t.d}</small>{!own && <em>{costText(t.cost)}</em>}</button> })}
        {tray === 'wpn' && (Object.entries(b.wp).length ? Object.entries(b.wp).map(([u, x]) => <button key={u} type="button" aria-pressed={b.on === u} onClick={() => rpg.benchDo('wearWeapon', [u], { sound: 'click' })}><b><Emo e={WEAPONS[x.k].e} size={20} /> {x.name || WEAPONS[x.k].th} <Emo e={ELEMENTS[x.el].e} size={16} /></b><small>{WEAPONS[x.k].d}</small></button>) : <button type="button" onClick={() => onBench('weapon')} data-testid="bn-go-weapon"><b>ไปตีอาวุธ</b><small>ใช้แร่เงา เหล็กกล้า และรูนธาตุ</small></button>)}
        {tray === 'move' && Object.entries(MOVES).map(([k, m]) => { const own = !m.cost || b.own[`move:${k}`]; return <button key={k} type="button" aria-pressed={moveOf(f) === k} disabled={!own && !has(b, m.cost)} onClick={() => { if (!rpg.benchDo(own ? 'useTool' : 'buyTool', ['move', k], { sound: own ? 'click' : 'levelup' })) sfx('error') }} data-testid={`bn-move-${k}`}><b>{m.th}</b><small>{m.d}</small>{!own && <em>{costText(m.cost)}</em>}</button> })}
        {tray === 'brew' && Object.entries(POTIONS).map(([k, x]) => <button key={k} type="button" aria-pressed={brew === k} onClick={() => { setBrew(k); setTray(null) }} data-testid={`bn-brew-${k}`}><b><Emo e={x.e} size={18} /> {x.th}</b><small>ล่า: {x.hunt} · เกม: {x.game}</small></button>)}
        {tray === 'potion' && [[null, { th: 'ไม่ดื่ม', game: 'เก็บไว้ก่อน' }], ...Object.entries(POTIONS)].map(([k, x]) => <button key={k || 'none'} type="button" aria-pressed={drink === k} disabled={!!k && !(b.pot[k] > 0)} onClick={() => { setPotion(k); setTray(null) }} data-testid={`bn-potion-${k || 'none'}`}><b>{k && <Emo e={x.e} size={18} />} {x.th}{k ? ` ×${b.pot[k] || 0}` : ''}</b><small>{x.game}</small></button>)}
      </div>}
      {game === 'pinball' && <button type="button" className="bn-one" aria-pressed={one} onClick={() => { setOne(!one); try { localStorage.setItem(ONE, one ? '0' : '1') } catch { /* private window */ } }} data-testid="pin-one"><Emo e={one ? '✅' : '👆'} size={20} />เล่นนิ้วเดียว {one ? 'เปิดอยู่' : 'ปิดอยู่'}</button>}
      <p className="bn-note"><Emo e={ITEMS[GIVES[game][0]]?.e || 'rl_flask'} size={18} /> ได้{GIVES[game][0] === 'potion' ? 'ยาที่เลือก' : [...new Set(GIVES[game])].map((k) => ITEMS[k].th).join('หรือ')} และชิ้นส่วนชุด{MAP_BY_ID[map].name}{ranks ? ` · อัปเกรดกิจกรรม ${ranks} ขั้น แรงขึ้น ${Math.min(25, ranks)}%` : ''}</p>
      <p className="bn-note" data-testid="bn-shards"><Emo e="💠" size={18} /> ผ่านด่านนี้มีโอกาสได้ <b>เศษอุปกรณ์ {SHARD_N[shardTier(map)].join('–')}</b> ทุกรอบ ไม่จำกัด (เกรด A {SHARD_P.A * 100}% · S แน่นอน)</p>
      <p className="bn-note"><Emo e="⭐" size={18} /> {n}/24 ดวง {tier ? <b>{fx.th(fx.v[tier - 1])}</b> : null}{tier < 3 ? ` อีก ${[8, 16, 24][tier] - n} ดวง ได้${fx.th(fx.v[tier])} ถาวร` : ' ครบแล้ว'} <span>(โบนัสตอนล่านับจากดาวทั้งหมด ไม่หายเมื่อวางในผัง)</span></p>
      </div>}
      {tab === 'ups' && <>{game === 'blade' && <BladeRack rack={b.rack} />}
      <Upgrades f={f} game={game} onBench={onBench} rpg={rpg} /></>}
      {tab === 'stages' && <div className="bn-go"><button type="button" className="px-btn ready" onClick={() => go({ map, potion: drink, pet, brew })} data-testid="bn-play">▶ PLAY</button><button type="button" className="px-btn" onClick={() => go({ potion: drink, pet, brew })} data-testid="bn-free">ENDLESS<small>{rec?.best ? `สถิติ ${rec.best.toLocaleString()} ${unit}` : 'เก็บสถิติ'}</small></button></div>}
      {play && <ArcadePlay key={play.key} rpg={rpg} game={game} prep={play.prep} practice={!play.prep.map} seed={`${game}:${play.map}:${play.key % 1e7}`} opt={{ map: play.map, ...(game === 'pinball' ? { one } : {}), ...(game === 'angler' ? { hard: 1 } : {}) }} look={lookOf(play.map)} onDone={() => { setPlay(null); setPet(false) }} />}
    </div>
  )
}
