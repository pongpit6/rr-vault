/**
 * Digital Gate battle. V42's engine decides everything (lib/dg/engine.js); this screen lets the player choose, one
 * decision at a time, and plays each step out with the LifeQuest effects. A boss's warning is a question: the right
 * answer blocks the heavy wave, a wrong one only wastes the tamer's turn. Auto fights, but stops at boss warnings.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Actor } from '../GameScene'
import { Mon, Bar } from './shared'
import { BACKDROP } from './scenery'
import { step, morphs, answers, areaLevel, bondLevel } from '../../lib/dg/game'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'
import { lunge, hurt, faint, cast, hop, revive } from '../../lib/anim'
import { banner, floatText, shake, motionOn } from '../../lib/juice'

const ELEMENT = { Vaccine: '#38bdf8', Data: '#4ade80', Virus: '#c084fc', Free: '#fbbf24' }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export default function Battle({ world, game, team, enemy, ch, zone, book, img, onWin, onExit }) {
  const { gate, prof, bosses } = world
  const boss = enemy.kind !== 'Monster', secret = enemy.kind === 'Secret'
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e6))
  const opt = useMemo(() => ({ team, ids: [enemy.id], chapter: ch, mode: secret ? 'secret' : boss && game.clear >= ch ? 'replay' : 'story', cycle: boss ? game.cycle : 0, seed }), [team, enemy, ch, secret, boss, game.clear, game.cycle, seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const [view, setView] = useState(null) // engine state on screen
  const [choice, setChoice] = useState(null), [end, setEnd] = useState(null), [line, setLine] = useState(''), [auto, setAuto] = useState(false), [fast, setFast] = useState(false)
  const picks = useRef([]), shown = useRef(0), running = useRef(false), alive = useRef(true), flags = useRef({}); flags.current = { auto, fast }
  const allies = useRef([]), foe = useRef([]), stage = useRef(null), hero = useRef(null), done = useRef({ morph: false, joined: false })
  const nameOf = (k) => prof[k]?.name || k
  const T = (ms) => (motionOn().on ? ms / (flags.current.fast ? 2.2 : 1) : 40)

  const playFrame = useCallback(async (f) => {
    const { events: ev, state, before } = f, mine = state.who !== 'foe'
    const move = ev.find((e) => ['normal', 'special', 'ultimate', 'guard'].includes(e[1])), tamer = ev.find((e) => e[1] === 'T'), hits = ev.filter((e) => e[1] === 'hit'), crit = ev.some((e) => e[1] === 'critical')
    const has = (k) => ev.some((e) => e[1] === k)
    const srcList = mine ? before.team : before.targets, dstOld = mine ? before.targets : before.team, dstNew = mine ? state.targets : state.team
    const actorKey = move?.[2] || hits[0]?.[2]
    const ai = Math.max(0, srcList.findIndex((x) => x[0] === actorKey && x[1] > 0))
    const me = tamer ? hero.current : (mine ? allies : foe).current[ai], targets = (mine ? foe : allies).current
    const struck = dstNew.map((x, i) => ({ i, lost: (dstOld[i]?.[1] ?? 0) - x[1], dead: x[1] <= 0 && (dstOld[i]?.[1] ?? 0) > 0 }))
    const shots = hits.filter((h) => h[4] > 0), color = ELEMENT[prof[actorKey]?.element] || '#fde047'
    const land = (power) => {
      setView(state)
      struck.forEach((d) => {
        const el = targets[d.i], n = d.lost > 0 ? d.lost : 0
        if (!n) return
        fx.impact(el, { power, crit, color }); hurt(el, { dir: mine ? 1 : -1, power: Math.min(2, power) }); floatText(el, `${n}${crit ? '!' : ''}`, { color: mine ? '#fde047' : '#fca5a5', crit })
        if (d.dead) { sfx('kill'); faint(el, { dir: mine ? 1 : -1 }) }
      })
      if (shots.length) sfx(crit ? 'crit' : mine ? 'hit' : 'hurt')
    }
    if (tamer) {
      const k = tamer[2]
      setLine({ counter: 'ตอบสัญญาณสำเร็จ! ตั้งโล่กันคลื่น', feed: 'ส่งแรงให้คู่หู พลังงาน +1', heal: 'ฟื้นพลังทีม', form: 'วิวัฒนาการ!', jogress: 'JOGRESS!' }[k] || '')
      if (k === 'counter') { sfx('shield'); allies.current.forEach((el) => el && fx.ring(el, { color: '#7dd3fc', r: 90, life: 600 })); banner('อ่านออก!', { sub: 'คลื่นถัดไปจะเบาลง', tone: 'blue', at: stage.current, ms: 800 }) }
      else if (k === 'heal') { sfx('heal'); allies.current.forEach((el) => el && fx.heal(el)) }
      else if (k === 'feed') { sfx('magic'); allies.current.forEach((el) => el && fx.sparkle(el, { color: '#fde047', n: 6 })) }
      else if (k === 'form') { sfx('levelup'); allies.current.forEach((el) => el && fx.rays(el, { r: 200, life: 1000 })); banner(nameOf(state.team[0][0]), { sub: 'วิวัฒนาการ 3 จังหวะ', at: stage.current, ms: 1200 }); setView(state); await wait(T(900)); return }
      else if (k === 'jogress') { banner('JOGRESS', { sub: 'ประสานพลัง', tone: 'purple', at: stage.current, ms: 1000 }); sfx('roar'); allies.current.forEach((el) => cast(el, { color: '#c084fc' })); await wait(T(600)); shake(stage.current, 1.6) }
      land(1.4); await wait(T(k === 'feed' ? 380 : 650)); return
    }
    if (has('blocked')) { setLine('โล่รับคลื่นไว้ได้'); sfx('block'); allies.current.forEach((el) => el && fx.ring(el, { color: '#7dd3fc', r: 80 })); shake(stage.current, 0.6); land(0.8); await wait(T(750)); return }
    if (has('burst')) {
      const sig = ev.find((e) => e[1] === 'signature')
      if (sig) banner(gate.bossRule27(enemy.id)?.name || 'ท่าเฉพาะตัว', { tone: 'red', at: stage.current, ms: 1000 })
      setLine(`${nameOf(enemy.key)} ปล่อยคลื่นเต็มแรง`); sfx('roar'); cast(foe.current[0], { color: '#f87171' }); await wait(T(420)); shake(stage.current, 1.8); fx.ring(foe.current[0], { color: '#f87171', r: 320, life: 600, width: 12 }); land(1.8); await wait(T(800)); return
    }
    if (!move && !hits.length) { setView(state); await wait(T(120)); return }
    const kind = move?.[1] || 'normal'
    if (kind === 'guard') { setLine(`${nameOf(actorKey)} ตั้งรับ`); sfx('shield'); fx.ring(me, { color: '#bae6fd', r: 60 }); setView(state); await wait(T(420)); return }
    setLine(`${nameOf(actorKey)} · ${kind === 'normal' ? 'โจมตี' : move[3]}`)
    const to = targets[struck.find((d) => d.lost > 0)?.i ?? 0]
    if (kind === 'normal' || !motionOn().full) await new Promise((r) => { lunge(me, to, { trail: '#e0f2fe', onHit: () => land(0.9) }).then(r); setTimeout(r, T(520)) })
    else {
      if (kind === 'ultimate') { banner(move[3], { tone: mine ? 'gold' : 'red', at: stage.current, ms: 900, y: 0.2 }); sfx('levelup') } else sfx('magic')
      cast(me, { color, ms: kind === 'ultimate' ? 560 : 340 }); await wait(T(kind === 'ultimate' ? 480 : 260))
      await new Promise((r) => { fx.projectile(me, to, { kind: kind === 'ultimate' ? 'orb' : 'bolt', color, ms: T(300), size: kind === 'ultimate' ? 22 : 11, arc: kind === 'ultimate' ? 10 : 34, onHit: () => { if (kind === 'ultimate') { shake(stage.current, 1.3); fx.ring(to, { color, r: 130 }) } land(kind === 'ultimate' ? 1.8 : 1.2); r() } }); setTimeout(r, T(700)) })
    }
    if (has('tell')) { await wait(T(300)); sfx('strain'); banner('⚠ สัญญาณเตือน', { sub: enemy.tell, tone: 'red', at: stage.current, ms: 1100 }) }
    await wait(T(320))
  }, [enemy, gate, prof]) // eslint-disable-line react-hooks/exhaustive-deps

  const advance = useCallback(async (pick) => {
    if (running.current) return
    running.current = true; setChoice(null)
    if (pick !== undefined) picks.current.push(pick)
    for (;;) {
      const r = step(gate, opt, picks.current, shown.current); shown.current = r.shown
      if (r.choice && !r.frames.length) setView((v) => v || r.choice)
      for (const f of r.frames) { if (!alive.current) return; await playFrame(f) }
      if (!alive.current) return
      if (r.result) { setEnd(r.result); sfx(r.result.won ? 'win' : 'fail'); if (r.result.won) allies.current.forEach((el) => hop(el, { n: 2 })); break }
      const s = r.choice; setView(s)
      if (flags.current.auto && !(s.who === 'T' && s.charged)) { picks.current.push(null); continue }
      setChoice(s); break
    }
    running.current = false
  }, [gate, opt, playFrame])

  useEffect(() => { alive.current = true; return () => { alive.current = false; running.current = false } }, [])
  // a new fight (or a retry with a new seed)
  useEffect(() => {
    picks.current = []; shown.current = 0; running.current = false; done.current = { morph: false, joined: false }; setEnd(null); setChoice(null); setView(null)
    ;[...allies.current, ...foe.current].forEach(revive)
    setLine(boss ? enemy.intro || '' : 'เจอตัวในพื้นที่!'); if (boss) sfx('roar')
    const t = setTimeout(() => advance(), 500)
    return () => clearTimeout(t)
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (auto && choice && !(choice.who === 'T' && choice.charged)) advance(null) }, [auto]) // eslint-disable-line react-hooks/exhaustive-deps

  const bg = BACKDROP[zone.theme] || 'bt_1'
  const tm = view?.team || team.map((u) => [u.key, 1, 1, 2]), tg = view?.targets || [[enemy.key, 1, 1]]
  const evo = team.length ? morphs(team[0], prof) : []
  const opts = useMemo(() => (choice?.who === 'T' && choice.charged && boss ? answers(enemy, bosses, `${seed}:${picks.current.length}`) : null), [choice, boss, enemy, bosses, seed])
  const say = (move, extra) => () => advance({ move, ...extra })
  const lv = Math.max(team[0]?.L || 1, secret ? 1 : areaLevel(ch))
  let acts = null
  if (choice?.who === 'T') {
    const st = choice, live = st.team.filter((x) => x[1] > 0), price = prof[st.team[0][0]].stage === 'IV' ? 1 : 2
    const canJ = ch >= 9 && !done.current.joined && live.slice(0, 2).every((x) => x[3] >= 1) && team.slice(0, 2).every((u) => u.bond >= 3)
    acts = <>
      {opts && <div className="dg-answers" data-testid="dg-answers"><p>⚠ {enemy.tell}</p>{opts.map((a) => <button key={a.t} type="button" className="dg-btn" data-ok={a.ok ? 1 : 0} onClick={() => { if (a.ok) advance({ move: 'counter' }); else { sfx('error'); banner('ไม่ใช่!', { tone: 'red', at: stage.current, ms: 700 }); advance({ move: 'feed' }) } }}>{a.t}</button>)}</div>}
      <div className="dg-moves">
        {!opts && <button type="button" className="dg-btn gold" onClick={say('feed')} data-testid="dg-feed">ส่งแรง +1</button>}
        <button type="button" className="dg-btn" disabled={st.link < 2} onClick={say('heal')} data-testid="dg-heal">💚 รักษา −2</button>
        {!done.current.morph && st.slots[0] === 0 && st.team[0][1] > 0 && evo.map((k) => <button key={k} type="button" className="dg-btn" disabled={st.link < price} onClick={() => { done.current.morph = true; advance({ move: 'form', slot: 0, key: k }) }}>🌀 {nameOf(k)} −{price}</button>)}
        {canJ && <button type="button" className="dg-btn" disabled={st.link < 4} onClick={() => { done.current.joined = true; advance({ move: 'jogress' }) }}>{live.length > 1 ? 'Jogress' : 'เสียงสะท้อน'} −4</button>}
      </div></>
  } else if (choice) {
    const [k, , , en] = choice.team[choice.actor], p = prof[k]
    acts = <div className="dg-moves">
      <button type="button" className="dg-btn" onClick={say('normal')} data-testid="dg-normal">⚔ โจมตี +2</button>
      <button type="button" className="dg-btn" disabled={en < 2} onClick={say('special')} data-testid="dg-special">✦ {p.special.name.split(' • ')[0]} −2</button>
      <button type="button" className={`dg-btn ${en >= 4 ? 'gold' : ''}`} disabled={en < 4} onClick={say('ultimate')} data-testid="dg-ultimate">★ {p.ultimate.name.split(' • ')[0]} −4</button>
      <button type="button" className="dg-btn" onClick={say('guard')}>🛡 ตั้งรับ +2</button>
    </div>
  }
  return (
    <div className="dg-battle" data-testid="dg-battle" ref={stage}>
      <div className="dg-arena" style={{ backgroundImage: `url(./sprites/${bg}.png)` }}>
        <div className="dg-tint" style={{ background: `linear-gradient(${zone.colors[0]}55, transparent)` }} aria-hidden="true" />
        <div className="dg-foes">{tg.map((x, i) => <div key={i} className="dg-unit foe"><small>{nameOf(x[0])}{boss && <b className="dg-tag">{secret ? 'ลับ' : 'BOSS'}</b>} <i style={{ color: ELEMENT[prof[x[0]]?.element] }}>{prof[x[0]]?.element}</i></small><Bar v={x[1]} max={x[2]} color="#f87171" h={boss ? 12 : 8} /><span className="dg-hpn" data-testid="dg-foe-hp">{x[1]}/{x[2]}</span><Mon innerRef={(e) => { foe.current[i] = e }} sha={enemy.sha256 || book.art(x[0])} img={img} size={boss ? 132 : 96} /></div>)}</div>
        <div className="dg-allies" data-n={tm.length}><span ref={hero} className="dg-tamer"><Actor who="hero" size={62} /></span>{tm.map((x, i) => <div key={i} className={`dg-unit ${i ? 'help' : ''} ${choice?.who === 'ally' && choice.actor === i ? 'turn' : ''}`}><small>{nameOf(x[0])}</small><Bar v={x[1]} max={x[2]} /><span className="dg-hpn">{x[1]}/{x[2]} ⚡{Math.max(0, x[3] || 0)}</span><Mon innerRef={(e) => { allies.current[i] = e }} sha={book.art(x[0])} img={img} size={i ? 72 : 100} right /></div>)}</div>
      </div>
      <div className="dg-console">
        <div className="dg-sum"><b>{choice ? (choice.who === 'T' ? 'ตาของคุณ (Tamer)' : `ตาของ ${nameOf(choice.team[choice.actor][0])}`) : end ? '' : '…'}</b><span className="dg-lootchip" title="แรงผูกพันที่ใช้สั่งการ">Link {view?.link ?? 2}/6</span><span className="dg-muted">Lv.{lv} · ผูกพัน {bondLevel(game.bond[team[0]?.life.id])}/5</span>
          <button type="button" className={`dg-chip sm ${auto ? 'on' : ''}`} onClick={() => setAuto(!auto)} data-testid="dg-auto">Auto</button><button type="button" className={`dg-chip sm ${fast ? 'on' : ''}`} onClick={() => setFast(!fast)} data-testid="dg-fast">×2</button></div>
        <p className="dg-lineout" data-testid="dg-line">{line}</p>
        {!end && acts}
        {end && <div className="dg-actions" data-testid="dg-battle-end"><b className={end.won ? 'dg-ok' : ''}>{end.won ? 'ชนะแล้ว!' : end.timeout ? 'ครบ 150 จังหวะ ยังไม่รู้ผล' : 'แพ้รอบนี้ ไม่เสียอะไรเลย'}</b>
          {end.won ? <button type="button" className="dg-btn gold" onClick={onWin} data-testid="dg-claim">รับผล</button> : <><button type="button" className="dg-btn gold" onClick={() => setSeed(Math.floor(Math.random() * 1e6))} data-testid="dg-retry">สู้อีกครั้ง</button><button type="button" className="dg-btn" onClick={onExit}>ถอยก่อน</button></>}</div>}
        {!end && <button type="button" className="dg-btn sm dg-flee" onClick={onExit} data-testid="dg-flee">ถอย</button>}
      </div>
    </div>
  )
}
