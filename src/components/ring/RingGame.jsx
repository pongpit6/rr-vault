/**
 * สังเวียนมอน: raise monsters met in the hunt and take a team of three plus one to fight. Five pages: my team, arenas, tower,
 * monthly ladder, inviting. Rules in lib/ring.js, the fight in lib/play/fling.js, saving in rpg.js (ring…).
 */
import { En } from '../EnTitle'
import { ACT_NAME } from '../../lib/gameNames'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Portrait } from '../RpgBits'
import { Emo } from '../px'
import ItemIcon from '../ItemIcon'
import PlayGame from '../play/PlayGame'
import { settleRun } from '../arcade/Play'
import { kitOf, broughtOf, awakeCost, benchOf, AWAKE, OIL_XP } from '../../lib/bench'
import { gradeOf } from '../../lib/arcade/kit'
import SoundBtns from '../SoundBtns'
import TeamBoard from './TeamBoard'
import StagePage from '../play/StagePage'
import * as R from '../../lib/ring'
import { MAPS, MAP_BY_ID, MON_BY_ID, MATS } from '../../lib/farmData'
import { itemName } from '../../lib/farm'
import * as HF from '../../lib/herbFish'
import { inTank } from '../../lib/aqua'
import { todayBkk } from '../../lib/bkkDate'
import { useStore } from '../../store'
import { rewardPop, banner, motionOn } from '../../lib/juice'
import { pushTheme } from '../../lib/music'
import { sfx } from '../../lib/sfx'

const TABS = [['team', '🐾', 'Team'], ['arena', '🏟️', 'Arena'], ['stage', '⭐', 'Stages'], ['tower', '🗼', 'Tower'], ['ladder', '👑', 'Ranking'], ['invite', '🤝', 'Recruit']]
const LAND = (bg) => ({ map_meadow: 'meadow', map_forest: 'forest', map_mine: 'mine', map_desert: 'desert', map_snow: 'snow', map_volcano: 'volcano', map_shadow: 'shadow', map_swamp: 'swamp' })[bg] || 'meadow'
const spr = (id, glow) => `mon_${id}${glow ? '_glow' : ''}`
export const Elem = ({ el, size = 18 }) => <span className="rg-el" style={{ background: R.ELEM[el].c }} title={`ธาตุ${R.ELEM[el].th} ชนะธาตุ${R.ELEM[R.ELEM[el].beats].th}`}><Emo e={R.ELEM[el].e} size={size} /></span>
const Lv = ({ xp }) => { const l = R.lvOf(xp); return <span className="rg-xp" title={l.need ? `EXP ${l.into}/${l.need}` : 'เลเวลสูงสุด'}><i style={{ width: `${l.need ? (100 * l.into) / l.need : 100}%` }} /></span> }
const Stars = ({ n, size = 15 }) => <span className="rg-stars">{[0, 1, 2].map((i) => <Emo key={i} e="⭐" size={size} className={i < n ? '' : 'off'} />)}</span>
/** a fighter as a small tile */
const Face = ({ f, size = 54 }) => <span className="rg-face"><Portrait sprite={spr(f.id, f.glow)} size={size} /><Elem el={f.el} size={13} /><small>Lv {f.lv}</small></span>

/** the four of the team stroll in the ranch */
function Ranch({ team, own, onPick }) {
  const box = useRef(null), els = useRef([]), key = team.join()
  useEffect(() => {
    let raf, last = performance.now(); const st = team.map((_, i) => ({ x: 0.14 + i * 0.24, d: i % 2 ? 1 : -1, rest: i * 0.6 }))
    const go = (t) => { const dt = Math.min(0.05, (t - last) / 1000), w = box.current?.clientWidth || 360; last = t; st.forEach((a, i) => { if (a.rest > 0) a.rest -= dt; else { a.x += a.d * 0.05 * dt * (1 + i * 0.2); if (a.x < 0.06 || a.x > 0.92) { a.x = Math.max(0.06, Math.min(0.92, a.x)); a.d *= -1 } if (Math.random() < dt * 0.3) { a.rest = 1 + Math.random() * 2; if (Math.random() < 0.5) a.d *= -1 } } const e = els.current[i]; if (e) e.style.transform = `translate3d(${a.x * w - 42}px,${a.rest > 0 || !motionOn().full ? 0 : -Math.abs(Math.sin(t / 150 + i)) * 7}px,0)` }); raf = requestAnimationFrame(go) }
    raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="rg-ranch" ref={box} style={{ backgroundImage: 'url(./sprites/st_ranch.png)' }} data-testid="rg-ranch">{team.map((id, i) => <button key={id} type="button" ref={(e) => { els.current[i] = e }} onClick={() => onPick(id)} aria-label={MON_BY_ID[id].name} style={{ bottom: 4 + (i % 2) * 12 }}><Portrait sprite={spr(id, own[id]?.glow)} size={84} /></button>)}</div>
}

/** one monster: numbers as bars, food, the glowing form, a place in the team */
function MonSheet({ rpg, ring, id, onClose }) {
  const o = ring.own[id], f = R.mine(ring, id), l = R.lvOf(o.xp), hearts = R.heartsOf(o.bond), day = todayBkk(), fed = ring.fed?.d === day ? ring.fed.n[id] || 0 : 0, left = R.FEEDS - fed, inTeam = ring.team.includes(id), art = useRef(null), bn = benchOf(rpg.farm), cores = bn.it.core || 0, oil = bn.it.oil || 0, cost = awakeCost(o.aw || 0, hearts)
  const bag = rpg.farm.bag || {}, pd = rpg.farm.pond || {}, tank = useMemo(() => (pd.fish ? inTank(pd) : new Set()), [pd])
  const foods = Object.keys(MATS).filter((k) => (bag[k] || 0) > 0).map((k) => ({ k, n: bag[k], xp: R.foodXp(id, k) })).sort((a, b) => b.xp - a.xp || b.n - a.n).slice(0, 6)
  const fish = Object.entries(pd.fish || {}).filter(([u]) => !tank.has(u)).map(([u, x]) => ({ u, sp: HF.FISH_SP[x.sp], xp: Math.round((R.FISH_XP[HF.FISH_SP[x.sp]?.rarity] || 60) * (x.grade === 'perfect' ? 1.25 : 1)) })).filter((x) => x.sp).sort((a, b) => a.xp - b.xp).slice(0, 3)
  const eat = (food) => { const r = rpg.ringFeed(id, food); if (!r) { sfx('error'); return } const up = R.lvOf(o.xp + r.xp).lv > l.lv; if (up) { sfx('levelup'); banner(`Lv ${R.lvOf(o.xp + r.xp).lv}`, { sub: `${f.name} เก่งขึ้น`, at: document.body, ms: 1200 }) } art.current?.animate?.([{ transform: 'none' }, { transform: 'translateY(-14px) scale(1.08)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' }) }
  const bars = [['HP', f.max, 1400], ['โจมตี', f.atk, 95], ['ความเร็ว', 2.4 - f.gap, 1.4], ['ท่าช่วย', f.charge * f.sk, 13]]
  const swap = () => { if (inTeam) rpg.ringTeam(ring.team.filter((x) => x !== id)); else rpg.ringTeam(ring.team.length < R.TEAM ? [...ring.team, id] : [...ring.team.slice(0, 3), id]) }
  return (
    <div className="rg-sheet" role="dialog" aria-label={f.name} onClick={(e) => e.target === e.currentTarget && onClose()} data-testid="rg-sheet"><div>
      <header><span ref={art} className="rg-big" style={{ background: `radial-gradient(circle at 50% 70%, ${R.ELEM[f.el].c}88, #0b1220)` }}><Portrait sprite={spr(id, o.glow)} size={112} /></span>
        <div><b>{f.name}</b><span className="rg-line"><Elem el={f.el} /> {R.roleOf(id)} · {R.PERS[o.pers]?.th}</span><span className="rg-line">Lv {l.lv} <Lv xp={o.xp} /></span><span className="rg-line" title={`ผูกพัน ${hearts}/5`}>{[0, 1, 2, 3, 4].map((i) => <Emo key={i} e="❤" size={16} className={i < hearts ? '' : 'off'} />)}</span></div>
        <button type="button" className="rg-x" onClick={onClose} aria-label="ปิด">✕</button></header>
      <div className="rg-bars">{bars.map(([t, v, m]) => <span key={t}><small>{t}</small><i><u style={{ width: `${Math.min(100, (100 * v) / m)}%` }} /></i></span>)}</div>
      <p className="rg-skill"><Emo e={`rs_${f.ar}`} size={26} /><b>Skill: {R.SKILL[f.ar].th}</b> {R.SKILL[f.ar].tx}<small>นิสัย{R.PERS[o.pers]?.th}: {R.PERS[o.pers]?.fx}</small></p>
      <ul className="rg-hearts" data-testid="rg-hearts">{R.HEART_FX.map((t, i) => <li key={t} data-on={i < hearts ? 1 : 0}><Emo e="❤" size={16} className={i < hearts ? '' : 'off'} /><b>{i + 1}</b>{t}</li>)}</ul>
      <button type="button" className="rg-awake" disabled={cost == null || cores < cost} onClick={() => { const n = rpg.ringAwake(id); if (n) banner(`ปลุกพลังขั้น ${n}`, { sub: `${f.name} แข็งแกร่งขึ้น 5%`, at: document.body, ms: 1400 }) }} data-testid="rg-awake"><Emo e="em_glow" size={30} /><span><b>Awaken {o.aw || 0}/{AWAKE.length}</b><small>{cost == null ? 'ครบแล้ว โจมตีและชีวิต +25%' : `ขั้นต่อไป โจมตีและชีวิต +5% · แก่นมอน ${cores}/${cost}`}</small></span></button>
      <h4><En t="FEED" th="ให้อาหาร" />  <small>วันนี้อีก {left} มื้อ</small></h4>
      {left > 0 ? <div className="rg-food">{oil > 0 && <button type="button" onClick={() => eat({ oil: 1 })} data-testid="rg-food-oil"><Emo e="rl_flask" size={26} /><b>+{OIL_XP}</b><small>น้ำมันปลา ×{oil} ผูกพันไว 2 เท่า</small></button>}{foods.map((x) => <button key={x.k} type="button" onClick={() => eat({ mat: x.k })} data-testid={`rg-food-${x.k}`}><ItemIcon k={x.k} size={28} /><b>+{x.xp}</b><small>{itemName(x.k)} ×{x.n}</small></button>)}{fish.map((x) => <button key={x.u} type="button" onClick={() => eat({ fish: x.u })} data-testid="rg-food-fish"><Emo e="🐟" size={26} /><b>+{x.xp}</b><small>{x.sp.name}</small></button>)}{!foods.length && !fish.length && !oil && <p>ยังไม่มีวัสดุหรือปลา ของจากการล่าและตกปลาใช้เป็นอาหารได้</p>}</div> : <p className="rg-note">อิ่มแล้ว พรุ่งนี้มาป้อนใหม่</p>}
      <div className="rg-acts"><button type="button" className="px-btn rg-sec" onClick={swap} disabled={inTeam && ring.team.length < 2} data-testid="rg-inteam">{inTeam ? 'ออกจากทีม' : ring.team.length < R.TEAM ? 'เข้าทีม' : 'เข้าแทนตัวที่ 4'}</button>
        {o.glow ? <span className="rg-note">ร่างเรืองแสงแล้ว</span> : <button type="button" className="px-btn ready" disabled={!R.canGlow(o, id, rpg.farm.glowDex)} onClick={() => { if (rpg.ringGlow(id)) rewardPop({ title: 'GLOWING FORM!', items: [{ e: '✨', v: f.name }] }) }} data-testid="rg-glow">✨ ร่างเรืองแสง{!R.canGlow(o, id, rpg.farm.glowDex) ? ` (Lv ${(rpg.farm.glowDex?.[id] || 0) > 0 ? 20 : R.GLOW_LV})` : ''}</button>}</div>
    </div></div>
  )
}

/** what this team is good at, read from the elements of the four */
function TeamSum({ team }) {
  if (!team.length) return null; const els = Object.keys(R.ELEM).map((el) => [el, team.filter((f) => f.el === el).length]).filter(([, n]) => n), wins = [...new Set(els.map(([el]) => R.ELEM[el].beats))], miss = Object.keys(R.ELEM).filter((el) => !wins.includes(el)), lv = Math.round(team.reduce((a, f) => a + f.lv, 0) / team.length)
  return <div className="tb-sum" data-testid="team-sum"><span>เลเวลเฉลี่ย <b>{lv}</b></span><span>{els.map(([el, n]) => <i key={el}><Elem el={el} size={13} /> ×{n}</i>)}</span><span className="ok">ได้เปรียบธาตุ{wins.map((el) => R.ELEM[el].th).join(' ')}</span>{miss.length > 0 && <span className="no">ยังไม่มีตัวแก้ธาตุ{miss.map((el) => R.ELEM[el].th).join(' ')}</span>}</div>
}

/** before a fight: who stands there, and who of ours is the better match */
function Versus({ title, sub, foes, mine, stars, onGo, onClose }) {
  const good = mine.reduce((n, m) => n + (foes.some((f) => R.edge(m.el, f.el) > 1) ? 1 : 0), 0), lv = (l) => Math.round(l.reduce((a, f) => a + f.lv, 0) / l.length), d = lv(mine) - lv(foes)
  return <div className="rg-sheet" role="dialog" aria-label={title} onClick={(e) => e.target === e.currentTarget && onClose()} data-testid="rg-versus"><div>
    <header><div><b>{title}</b>{sub && <span className="rg-line">{sub}</span>}</div><button type="button" className="rg-x" onClick={onClose} aria-label="ปิด">✕</button></header>
    <div className="rg-vs"><div>{mine.map((f) => <Face key={f.id} f={f} />)}</div><b>VS</b><div>{foes.map((f, i) => <Face key={i} f={f} />)}</div></div>
    <p className="rg-note">{d >= 2 ? 'เลเวลเราสูงกว่า' : d <= -4 ? 'เลเวลเราต่ำกว่ามาก เลี้ยงเพิ่มก่อนจะดีกว่า' : d < 0 ? 'เลเวลเราต่ำกว่าเล็กน้อย ต้องเล่นดี' : 'เลเวลใกล้กัน'} · {good} ตัวของเราได้เปรียบธาตุ</p>
    {stars != null && <p className="rg-note"><Stars n={stars} /> ดาว 1 ชนะ · ดาว 2 หัวใจเหลือครึ่ง · ดาว 3 ดีดไม่เกิน {R.SHOTS3} ครั้ง</p>}
    <button type="button" className="px-btn ready rg-go" onClick={onGo} data-testid="rg-go">⚔️ FIGHT</button>
  </div></div>
}

export default function RingGame({ rpg, onClose }) {
  const ring = useMemo(() => ({ own: {}, team: [], arena: {}, tower: 0, ...(rpg.farm.ring || {}) }), [rpg.farm.ring]), showToast = useStore((s) => s.showToast)
  const [tab, setTab] = useState('team'), [pick, setPick] = useState(null), [vs, setVs] = useState(null), [fight, setFight] = useState(null), [map, setMap] = useState(null)
  const team = ring.team.map((id) => R.mine(ring, id)).filter(Boolean), any = Object.keys(ring.own).length > 0, mo = todayBkk().slice(0, 7), lad = R.ladderOf(ring, mo), dex = rpg.farm.dex || {}
  useEffect(() => pushTheme(fight ? 'battle' : 'town'), [fight])
  useEffect(() => { const k = (e) => { if (e.key === 'Escape' && !fight) { if (pick) setPick(null); else if (vs) setVs(null); else onClose() } }; window.addEventListener('keydown', k); const p = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { window.removeEventListener('keydown', k); document.body.style.overflow = p } }, [fight, pick, vs, onClose])
  const done = Math.min(R.HABIT_MAX, rpg.energy.parts.filter((p) => p.done).length), habLeft = Math.max(0, done - (ring.hab?.d === todayBkk() ? ring.hab.n : 0))
  const ready = R.LIST.filter((m) => R.askState(m.id, dex, ring.own).ok), dots = { team: habLeft > 0, invite: ready.length > 0 }
  const end = (res) => {
    const F = fight; setFight(null); if (!res) return
    const r = rpg.ringFight(F.where, res, F.foes); if (!r) return
    rewardPop({ title: r.champ ? 'แชมป์สังเวียนเดือนนี้!' : res.win ? 'YOU WIN!' : 'สู้ได้ดี', items: [{ e: '⭐', v: `EXP +${r.xp} ทั้งทีม` }, ...(r.stars ? [{ e: '🌟', v: `${r.stars} ดาว` }] : []), ...(r.badge ? [{ e: '🏅', v: `ตรา${MAP_BY_ID[F.where.arena].name}` }] : []), ...(r.tickets ? [{ e: '🎟️', v: `ตั๋ว +${r.tickets}` }] : [])], sound: res.win ? 'win' : 'coin' })
  }
  const start = (where, foes, name, bg) => { setVs(null); setFight({ where, foes, look: { name, bg }, seed: `${JSON.stringify(where)}:${Date.now() % 1e7}` }) }
  const mapId = map || MAPS.filter((m) => R.arenaOpen(ring, m.id, 0)).at(-1)?.id || 'meadow', floor = (ring.tower || 0) + 1

  return createPortal(
    <div className="rg" data-testid="ring">
      <header className="rg-top"><b>{ACT_NAME.ring}</b><span className="rg-line"><Emo e="⭐" size={16} /> {R.starsAll(ring)} · <Emo e="👑" size={16} /> {lad.crowns || 0}</span><SoundBtns id="ring-snd" className="rg-snd" size={20} /><button type="button" onClick={onClose} aria-label="ออก" data-testid="ring-close">✕</button></header>
      {!any ? <div className="rg-start" data-testid="rg-start"><div>{R.STARTERS.map((id) => <Portrait key={id} sprite={`mon_${id}`} size={92} />)}</div><b><En t="First Team" th="สามตัวนี้อยากไปกับคุณ" /> </b><p>เลี้ยงให้โต จัดทีมสี่ตัว แล้วดีดใส่ศัตรูในสนาม ตัวที่คุณชนะในการล่าบ่อย ๆ จะยอมมาอยู่ด้วยเพิ่มขึ้นเรื่อย ๆ</p><button type="button" className="px-btn ready rg-go" onClick={() => rpg.ringStart()} data-testid="rg-begin">รับทั้งสามตัว</button></div> : <>
        <nav className="rg-tabs" role="tablist">{TABS.map(([k, e, t]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} data-testid={`rg-tab-${k}`}><Emo e={e} size={22} /><span>{t}</span>{dots[k] && <i />}</button>)}</nav>
        <main className="rg-main">
          {tab === 'team' && <>
            <Ranch team={ring.team} own={ring.own} onPick={setPick} />
            {habLeft > 0 ? <button type="button" className="rg-hab" onClick={() => { const r = rpg.ringHabit(); if (r) rewardPop({ title: 'พลังจากวินัยวันนี้', items: [{ e: '💪', v: `${r.n} อย่าง` }, { e: '⭐', v: `EXP +${r.xp} ทั้งทีม` }] }) }} data-testid="rg-habit"><Emo e="💪" size={26} /><span><b>รับพลังจากวินัย</b><small>วันนี้ทำแล้ว {habLeft} อย่างที่ยังไม่ได้รับ · EXP +{habLeft * R.HABIT_XP} ทุกตัวในทีม</small></span></button> : <p className="rg-note">ทำนิสัยประจำวันจริงหนึ่งอย่าง ทั้งทีมได้ EXP +{R.HABIT_XP} (วันนี้รับแล้ว {done} อย่าง)</p>}
            <h3><En t="TEAM" th="จัดทีม" />  <small>ที่บ้าน {Object.keys(ring.own).length}/{R.LIST.length}</small></h3>
            <TeamBoard team={ring.team.filter((id) => ring.own[id])} pool={Object.keys(ring.own).sort((a, b) => ring.own[b].xp - ring.own[a].xp)} max={R.TEAM} sprite={(id) => spr(id, ring.own[id]?.glow)} names={(id) => MON_BY_ID[id].name}
              onChange={(l) => rpg.ringTeam(l)} onTap={(id) => (id ? setPick(id) : setTab('invite'))} foot={<TeamSum team={team} />}
              tile={(id, big) => { const f = R.mine(ring, id); return <><Portrait sprite={spr(id, f.glow)} size={big ? 72 : 56} /><Elem el={f.el} size={13} /><b>{f.name}</b><span>Lv {f.lv} · {R.roleOf(id)}</span><Lv xp={ring.own[id].xp} /></> }} />
          </>}
          {tab === 'arena' && <>
            <div className="lq-mapchips rg-maps">{MAPS.map((m) => { const ok = R.arenaOpen(ring, m.id, 0); return <button key={m.id} type="button" disabled={!ok} aria-pressed={mapId === m.id} aria-label={m.name} className={`px-tab ${mapId === m.id ? 'on' : ''}`} onClick={() => setMap(m.id)} data-testid={`rg-map-${m.id}`}><Emo e={ok ? m.emoji : '🔒'} size={20} />{R.badge(ring, m.id) && <Emo e="🏅" size={16} />}</button> })}</div>
            <div className="rg-road" style={{ backgroundImage: `linear-gradient(#0b122055, #0b1220dd), url(./sprites/map_${mapId}.png)` }}><b>{MAP_BY_ID[mapId].name}</b>
              {Array.from({ length: R.STAGES }, (_, st) => { const ok = R.arenaOpen(ring, mapId, st), foes = R.arenaTeam(mapId, st), n = ring.arena[mapId]?.[st] || 0; return <button key={st} type="button" disabled={!ok} className={st === 4 ? 'boss' : ''} onClick={() => setVs({ title: `${MAP_BY_ID[mapId].name} · ด่าน ${st + 1}`, sub: `ศัตรูราวเลเวล ${R.arenaLv(mapId, st)}`, foes, stars: n, go: () => start({ arena: mapId, st }, foes, `ด่าน ${st + 1}`, `map_${mapId}`) })} data-testid={`rg-stage-${st}`}><i>{ok ? (st === 4 ? '👑' : st + 1) : '🔒'}</i><span className="rg-mini">{foes.map((f, i) => <Portrait key={i} sprite={spr(f.id, f.glow)} size={38} dim={!ok} />)}</span><span><small>Lv {R.arenaLv(mapId, st)}</small><Stars n={n} /></span></button> })}</div>
            <p className="rg-note">ผ่านด่าน 3 ของแผนที่นี้ แผนที่ถัดไปจะเปิด · ผ่านด่าน 5 ได้ตราประจำแผนที่</p>
          </>}
          {tab === 'stage' && <StagePage rpg={rpg} game="fling" name="Monster Arena" unit="ชั้น" embedded />}
          {tab === 'tower' && (() => { const foes = R.towerTeam(floor), next = R.MILES.find((x) => x >= floor); return <div className="rg-tower" data-testid="rg-tower"><div className="rg-floor">{[2, 1, 0].map((k) => <span key={k} data-now={k === 0 ? 1 : 0}><b>ชั้น {floor + k}</b>{k === 0 ? foes.map((f, i) => <Face key={i} f={f} size={48} />) : <small>{(floor + k) % 10 === 0 ? 'บอสเฝ้าชั้น' : (floor + k) % 5 === 0 ? 'หัวหน้าเฝ้าชั้น' : '???'}</small>}</span>)}</div>
            <p className="rg-note">ขึ้นไปได้สูงสุด {ring.tower || 0} ชั้น · แพ้แล้วลองใหม่ได้ ไม่ตกชั้น{next ? ` · หมุดหมายต่อไปชั้น ${next}` : ''}</p><div className="rg-miles">{R.MILES.map((x) => <span key={x} data-on={(ring.tower || 0) >= x ? 1 : 0}><Emo e="🏅" size={24} />{x}</span>)}</div>
            <button type="button" className="px-btn ready rg-go" onClick={() => setVs({ title: `หอคอยชั้น ${floor}`, foes, go: () => start({ tower: floor }, foes, `ชั้น ${floor}`, 'map_shadow') })} data-testid="rg-climb">ขึ้นชั้น {floor}</button></div> })()}
          {tab === 'ladder' && <div className="rg-ladder" data-testid="rg-ladder"><p className="rg-note">ชาวเมืองสิบคนรออยู่ เดือนนี้ชนะครบเป็นแชมป์ ได้มงกุฎและตั๋ว {R.CHAMP_TICKETS} ใบ (นับในเพดานสัปดาห์) · ต้นเดือนเริ่มใหม่</p>
            {[...R.RIVALS].reverse().map((x) => { const n = R.RIVALS.indexOf(x), st = n < lad.rank ? 'won' : n === lad.rank ? 'now' : 'wait'; return <button key={x.id} type="button" data-st={st} disabled={st !== 'now'} onClick={() => { const foes = R.rivalTeam(mo, n, R.teamLv(ring)); setVs({ title: x.th, sub: `อันดับ ${R.TOP - n}`, foes, go: () => start({ ladder: n }, foes, x.th, 'bt_4') }) }} data-testid={`rg-rival-${n}`}><i>{R.TOP - n}</i><Portrait sprite={x.id} size={46} dim={st === 'wait'} /><b>{x.th}</b><span>{st === 'won' ? '✓ ชนะแล้ว' : st === 'now' ? 'ท้าสู้ ›' : ''}</span></button> })}
            {lad.rank >= R.TOP && <p className="rg-champ" data-testid="rg-champ"><Emo e="👑" size={30} /> แชมป์เดือนนี้คือคุณ</p>}</div>}
          {tab === 'invite' && <><p className="rg-note">ชนะมอนชนิดไหนในการล่าครบจำนวน มันจะยอมมาอยู่ด้วย ({Object.keys(ring.own).length}/{R.LIST.length})</p>
            {ready.length > 0 && <><h3><En t="RECRUIT" th="มอนที่ชวนได้ตอนนี้" />  <small>{ready.length}</small></h3><div className="rg-grid">{ready.slice(0, 24).map((m) => <button key={m.id} type="button" className="go" onClick={() => { if (rpg.ringInvite(m.id)) { banner(`${m.name} มาอยู่ด้วยแล้ว`, { sub: `ธาตุ${R.ELEM[R.elemOf(m.id)].th} · ${R.roleOf(m.id)}`, at: document.body, ms: 1500 }) } else showToast('ชวนไม่ได้ตอนนี้ ลองเลือกตัวอื่น') }} data-testid={`rg-ask-${m.id}`}><Portrait sprite={`mon_${m.id}`} size={56} /><Elem el={R.elemOf(m.id)} size={13} /><b>{m.name}</b><span>ชวน ›</span></button>)}</div>{ready.length > 24 && <p className="rg-note">และอีก {ready.length - 24} ตัว</p>}</>}
            {MAPS.map((m) => { const rest = m.mons.filter((x) => !ring.own[x.id] && !R.askState(x.id, dex, ring.own).ok); return rest.length > 0 && <div key={m.id}><h3>{m.name} <small>อยู่ด้วยแล้ว {m.mons.filter((x) => ring.own[x.id]).length}/{m.mons.length}</small></h3><div className="rg-grid small">{rest.map((x) => { const a = R.askState(x.id, dex, ring.own); return <span key={x.id}><Portrait sprite={`mon_${x.id}`} size={44} dim={!a.n} /><b>{a.n ? x.name : '???'}</b><span>{a.n}/{a.need}</span></span> })}</div></div> })}</>}
        </main></>}
      {pick && ring.own[pick] && <MonSheet rpg={rpg} ring={ring} id={pick} onClose={() => setPick(null)} />}
      {vs && <Versus {...vs} mine={team} onGo={vs.go} onClose={() => setVs(null)} />}
      {fight && <PlayGame key={fight.seed} game="fling" seed={fight.seed} opt={() => ({ team, foes: fight.foes, land: LAND(fight.look.bg), kit: { ...kitOf(rpg.farm, 'fling'), pow: 0 } })} brought={() => broughtOf(rpg.farm, 'fling')} onRoll={() => rpg.benchDo('useItem', ['glass', 1], { sound: null })} settle={(s, r) => settleRun(rpg, { game: 'fling', map: LAND(fight.look.bg), q: r.q, won: r.win, grade: gradeOf(r.q) })} goal={{ tx: 'ล้มลูกสมุน แล้วล้มตัวจริง', quit: 'ยอมแพ้ (ไม่ได้ EXP)' }} onDone={end} />}
    </div>, document.body)
}
