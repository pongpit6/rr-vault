/**
 * Digital Gate battle. The V42 engine plus its LifeQuest layer (lib/dg/engine.js) decides everything; this screen shows
 * what the numbers are doing (turn order, intents, statuses, armour gauge, forecast of every move) and lets the player
 * act: choose moves and targets, strike in time, parry, break the armour, answer the boss's warning, swap, evolve.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Actor } from '../GameScene'
import { Mon, Bar } from './shared'
import Timing from './Timing'
import { BACKDROP } from './scenery'
import { step, morphs, answers, layerOf, forecast, queue } from '../../lib/dg/game'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'
import { lunge, hurt, faint, cast, hop, revive } from '../../lib/anim'
import { banner, floatText, shake, motionOn } from '../../lib/juice'

export const ELEMENT = { Vaccine: '#38bdf8', Data: '#4ade80', Virus: '#c084fc', Free: '#fbbf24' }
export const ROLE_TH = { balanced: 'สมดุล', strike: 'จู่โจม', wall: 'ป้องกัน', speed: 'ความเร็ว', aid: 'สนับสนุน', control: 'ควบคุม' }
const STATUS = { burn: ['🔥', 'ติดไฟ: เสีย HP ทุกครั้งที่ออกท่า'], poison: ['☠️', 'ติดพิษ: เสีย HP ทุกครั้งที่ออกท่า'], chill: ['❄️', 'หนาว: ช้าลง 12%'], weaken: ['💧', 'อ่อนแรง: ดาเมจ −12%'], crack: ['💔', 'เกราะร้าว: DEF −15%'] }
/** what a foe will do on its next turn */
const INTENT = {
  attack: ['⚔️', 'โจมตี'], heavy: ['💥', 'ฟาดแรง ×1.75'], tell: ['✦', 'ท่าหมู่ แล้วจะส่งสัญญาณ'], burst: ['⚠️', 'คลื่นเต็มแรง! ตอบสัญญาณ หรือทำเกราะแตก'], broken: ['💫', 'มึนงง ขยับไม่ได้'],
  M1: ['🎯', 'เล็งตัวเร็วสุด'], M2: ['🛡️', 'บังให้เพื่อน'], M3: ['🌊', 'โจมตีทั้งทีม'], M4: ['⏳', 'ตีแล้วหน่วงคิว'], M5: ['💚', 'รักษาพวก (กำจัดก่อน)'], M6: ['🔨', 'ทุบโล่'], M7: ['🔋', 'ชาร์จ ท่าต่อไปจะแรง'], M8: ['👁️', 'ทำเครื่องหมาย'], M9: ['⚔️', 'ตีสองครั้ง'], M10: ['🌊', 'กวาดทั้งทีมและตั้งโล่'],
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const short = (n) => n.split(' • ').pop()

export default function Battle({ world, game, team, enemies, ch, zone, book, img, onWin, onExit, onTiming }) {
  const { gate, prof, bosses, labels } = world
  const enemy = enemies[0], boss = enemy.kind !== 'Monster', secret = enemy.kind === 'Secret'
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e6))
  const layer = useMemo(() => layerOf(game, team, prof), [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const opt = useMemo(() => ({ team, ids: enemies.map((e) => e.id), chapter: ch, mode: secret ? 'secret' : boss && game.clear >= ch ? 'replay' : 'story', cycle: boss ? game.cycle : 0, seed, x: layer }), [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const [view, setView] = useState(null), [choice, setChoice] = useState(null), [end, setEnd] = useState(null), [line, setLine] = useState('')
  const [auto, setAuto] = useState(false), [fast, setFast] = useState(false), [beat, setBeat] = useState(null), [target, setTarget] = useState(0), [help, setHelp] = useState(false)
  const picks = useRef([]), shown = useRef(0), running = useRef(false), alive = useRef(true), flags = useRef({})
  const timing = game.timing !== false
  flags.current = { auto, fast, timing }
  const allies = useRef([]), foe = useRef([]), stage = useRef(null), hero = useRef(null), once = useRef({ joined: false })
  const nameOf = (k) => prof[k]?.name || k
  const T = (ms) => (motionOn().on ? ms / (flags.current.fast ? 2.2 : 1) : 40)

  const playFrame = useCallback(async (f) => {
    const { events: ev, state, before } = f, mine = state.who !== 'foe', has = (k) => ev.some((e) => e[1] === k)
    const move = ev.find((e) => ['normal', 'special', 'ultimate', 'guard'].includes(e[1])), tamer = ev.find((e) => e[1] === 'T'), hits = ev.filter((e) => e[1] === 'hit'), crit = has('critical')
    const srcList = mine ? before.team : before.targets, dstOld = mine ? before.targets : before.team, dstNew = mine ? state.targets : state.team
    const actorKey = move?.[2] || hits[0]?.[2], ai = Math.max(0, srcList.findIndex((x) => x[0] === actorKey && x[1] > 0))
    const me = tamer ? hero.current : (mine ? allies : foe).current[ai], targets = (mine ? foe : allies).current
    const struck = dstNew.map((x, i) => ({ i, lost: (dstOld[i]?.[1] ?? 0) - x[1], dead: x[1] <= 0 && (dstOld[i]?.[1] ?? 0) > 0 }))
    const color = ELEMENT[prof[actorKey]?.element] || '#fde047'
    const land = (power) => {
      setView(state)
      if (has('parry')) { sfx('clash'); targets.forEach((el) => el && fx.ring(el, { color: '#fde047', r: 110, life: 420, width: 10 })); floatText(targets.find(Boolean), 'ปัดได้!', { color: '#fde047', size: 20, dy: 80, crit: true }) }
      struck.forEach((d) => {
        const el = targets[d.i], n = Math.max(0, d.lost); if (!n) return
        fx.impact(el, { power, crit, color }); hurt(el, { dir: mine ? 1 : -1, power: Math.min(2, power) }); floatText(el, `${n}${crit ? '!' : ''}`, { color: mine ? '#fde047' : '#fca5a5', crit, size: crit ? 26 : 20 })
        if (d.dead) { sfx('kill'); faint(el, { dir: mine ? 1 : -1 }) }
      })
      if (hits.length && !has('parry')) sfx(crit ? 'crit' : mine ? 'hit' : 'hurt')
    }
    const after = async () => {
      if (has('break')) { const k = ev.find((e) => e[1] === 'break')[2], el = foe.current[Math.max(0, state.targets.findIndex((x) => x[0] === k))]; sfx('rumble'); shake(stage.current, 1.6); fx.ring(el, { color: '#fef08a', r: 190, life: 700, width: 12 }); fx.debris(el, { n: 18 }); banner('เกราะแตก!', { sub: 'หยุดนิ่ง 2 จังหวะ รับดาเมจ ×1.3', tone: 'gold', at: stage.current, ms: 1000 }); await wait(T(850)) }
      if (has('last')) { sfx('heal'); banner('ยังไม่ล้ม!', { tone: 'blue', at: stage.current, ms: 800 }); await wait(T(500)) }
      if (has('swap')) { allies.current.forEach(revive); sfx('whoosh'); await wait(T(250)) }
    }
    if (tamer) {
      const k = tamer[2]
      setLine({ counter: 'ตอบสัญญาณสำเร็จ ตั้งโล่กันคลื่นแล้ว', feed: 'ส่งแรงให้คู่หู พลังงาน +1 · Link +1', heal: 'ฟื้น HP ทั้งทีม 22%', form: 'วิวัฒนาการ!', jogress: 'JOGRESS!', swap: 'สลับตัว!' }[k] || '')
      if (k === 'counter') { sfx('shield'); allies.current.forEach((el) => el && fx.ring(el, { color: '#7dd3fc', r: 90, life: 600 })); banner('อ่านออก!', { sub: 'คลื่นถัดไปจะเบาลง', tone: 'blue', at: stage.current, ms: 800 }) }
      else if (k === 'heal') { sfx('heal'); allies.current.forEach((el) => el && fx.heal(el)) }
      else if (k === 'feed') { sfx('magic'); allies.current.forEach((el) => el && fx.sparkle(el, { color: '#fde047', n: 6 })) }
      else if (k === 'form') { sfx('levelup'); allies.current.forEach((el) => el && fx.rays(el, { r: 200, life: 1000 })); banner(nameOf(state.team[0][0]), { sub: 'วิวัฒนาการ 3 จังหวะ', at: stage.current, ms: 1200 }); setView(state); await wait(T(900)); return }
      else if (k === 'jogress') { banner('JOGRESS', { sub: 'ประสานพลัง', tone: 'purple', at: stage.current, ms: 1000 }); sfx('roar'); allies.current.forEach((el) => cast(el, { color: '#c084fc' })); await wait(T(600)); shake(stage.current, 1.6) }
      land(1.4); await wait(T(k === 'feed' ? 380 : 650)); await after(); return
    }
    if (has('recover')) { setView(state); setLine(`${nameOf(ev.find((e) => e[1] === 'recover')[2])} กำลังตั้งหลัก`); await wait(T(420)); return }
    if (has('blocked')) { setLine('โล่รับคลื่นไว้ได้'); sfx('block'); allies.current.forEach((el) => el && fx.ring(el, { color: '#7dd3fc', r: 80 })); shake(stage.current, 0.6); land(0.8); await wait(T(750)); await after(); return }
    if (has('burst')) {
      if (has('signature')) banner(gate.bossRule27(enemy.id)?.name || 'ท่าเฉพาะตัว', { tone: 'red', at: stage.current, ms: 1000 })
      setLine(`${nameOf(enemy.key)} ปล่อยคลื่นเต็มแรง`); sfx('roar'); cast(foe.current[0], { color: '#f87171' }); await wait(T(380)); shake(stage.current, 1.8); fx.ring(foe.current[0], { color: '#f87171', r: 320, life: 600, width: 12 }); land(1.8); await wait(T(800)); await after(); return
    }
    const pat = !mine && ev.find((e) => /^M\d+$/.test(e[1]))
    if (pat) { setLine(`${nameOf(pat[2])} · ${INTENT[pat[1]]?.[1] || ''}`); if (!hits.length) { sfx(pat[1] === 'M7' ? 'strain' : 'shield'); fx.ring(foe.current[Math.max(0, state.targets.findIndex((x) => x[0] === pat[2]))], { color: '#fca5a5', r: 70 }); setView(state); await wait(T(520)); return } }
    if (!move && !hits.length) { setView(state); await after(); await wait(T(120)); return }
    const kind = move?.[1] || 'normal'
    if (kind === 'guard') { setLine(`${nameOf(actorKey)} ตั้งรับ พลังงาน +2`); sfx('shield'); fx.ring(me, { color: '#bae6fd', r: 60 }); setView(state); await wait(T(420)); return }
    if (!pat) setLine(`${nameOf(actorKey)} · ${kind === 'normal' ? 'โจมตี' : short(move[3])}${crit ? ' · คริติคอล!' : has('graze') ? ' · เฉี่ยว' : ''}`)
    const to = targets[struck.find((d) => d.lost > 0)?.i ?? 0]
    if (kind === 'normal' || !motionOn().full) await new Promise((r) => { lunge(me, to, { trail: '#e0f2fe', onHit: () => land(0.9) }).then(r); setTimeout(r, T(520)) })
    else {
      if (kind === 'ultimate') { banner(short(move[3]), { tone: mine ? 'gold' : 'red', at: stage.current, ms: 900, y: 0.2 }); sfx('levelup') } else sfx('magic')
      cast(me, { color, ms: kind === 'ultimate' ? 560 : 340 }); await wait(T(kind === 'ultimate' ? 480 : 260))
      await new Promise((r) => { fx.projectile(me, to, { kind: kind === 'ultimate' ? 'orb' : 'bolt', color, ms: T(300), size: kind === 'ultimate' ? 22 : 11, arc: kind === 'ultimate' ? 10 : 34, onHit: () => { if (kind === 'ultimate') { shake(stage.current, 1.3); fx.ring(to, { color, r: 130 }) } land(kind === 'ultimate' ? 1.8 : 1.2); r() } }); setTimeout(r, T(700)) })
    }
    if (has('tell')) { await wait(T(300)); sfx('strain'); banner('⚠ สัญญาณเตือน', { sub: enemy.tell, tone: 'red', at: stage.current, ms: 1100 }) }
    await wait(T(300)); await after()
  }, [enemy, gate, prof]) // eslint-disable-line react-hooks/exhaustive-deps

  const advance = useCallback(async (pick) => {
    if (running.current) return
    running.current = true; setChoice(null); setBeat(null)
    if (pick !== undefined) picks.current.push(pick)
    for (;;) {
      const r = step(gate, opt, picks.current, shown.current); shown.current = r.shown
      for (const f of r.frames) { if (!alive.current) return; await playFrame(f) }
      if (!alive.current) return
      if (r.result) { setEnd(r.result); sfx(r.result.won ? 'win' : 'fail'); if (r.result.won) allies.current.forEach((el) => hop(el, { n: 2 })); break }
      const s = r.choice, warn = s.who === 'T' && s.charged; setView(s)
      if ((flags.current.auto && !warn) || (s.who === 'foe' && !flags.current.timing)) { picks.current.push(null); continue }
      if (s.who === 'foe') { const a = allies.current[s.aim]?.getBoundingClientRect(), z = stage.current?.querySelector('.dg-arena')?.getBoundingClientRect(); setBeat({ kind: 'parry', n: picks.current.length, at: a && z ? { left: a.left - z.left + a.width / 2, top: a.top - z.top + a.height / 2 } : undefined }); break }
      setTarget((t) => (s.targets[t]?.[1] > 0 ? t : s.targets.findIndex((x) => x[1] > 0))); setChoice(s); break
    }
    running.current = false
  }, [gate, opt, playFrame])

  useEffect(() => { alive.current = true; return () => { alive.current = false; running.current = false } }, [])
  useEffect(() => {
    picks.current = []; shown.current = 0; running.current = false; once.current = { joined: false }; setEnd(null); setChoice(null); setView(null); setBeat(null); setTarget(0)
    ;[...allies.current, ...foe.current].forEach(revive)
    setLine(boss ? enemy.intro || '' : enemies.length > 1 ? 'ผู้เฝ้าทางมาเป็นคู่!' : 'เจอตัวในพื้นที่!'); if (boss) sfx('roar')
    const t = setTimeout(() => advance(), 500)
    return () => clearTimeout(t)
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (auto && (choice || beat) && !(choice?.who === 'T' && choice.charged)) advance(null) }, [auto]) // eslint-disable-line react-hooks/exhaustive-deps

  const bg = BACKDROP[zone.theme] || 'bt_1', X = view?.x
  const tm = view?.team || team.slice(0, 3).map((u) => [u.key, 1, 1, 2]), tg = view?.targets || enemies.map((e) => [e.key, 1, 1])
  const opts = useMemo(() => (choice?.who === 'T' && choice.charged && boss ? answers(enemy, bosses, `${seed}:${picks.current.length}`) : null), [choice, boss, enemy, bosses, seed])
  const order = useMemo(() => (X ? queue(X) : []), [X])
  const doMove = (move, tgt) => { const pick = { move, ...(tgt != null ? { target: tgt } : {}) }; if (move === 'guard' || !timing) advance(pick); else { setChoice(null); setBeat({ kind: 'strike', pick, n: picks.current.length }) } }
  const beatDone = (q) => { const b = beat; if (!b) return; advance(b.kind === 'parry' ? { parry: q || 'miss' } : { ...b.pick, ...(q ? { q } : {}) }) }

  let acts = null
  if (choice?.who === 'T') {
    const st = choice, liveN = st.team.filter((x) => x[1] > 0), pair = liveN.slice(0, 2), slotUnit = (i) => team[st.slots[i]]
    const evo = st.team.flatMap((x, i) => { const u = slotUnit(i), v = st.x.team[i]; if (!u || x[1] <= 0 || v.used || v.ttl) return []; const price = prof[x[0]].stage === 'IV' ? 1 : 2; return morphs({ ...u, key: x[0] }, prof).filter((k) => v.cap + Math.max(v.cost, prof[k].cost) <= 25).map((k) => ({ i, k, price })) })
    const bench = (st.bench || []).map((x, j) => ({ x, j })).filter(({ x }) => x[1] > 0)
    const canJ = ch >= 9 && !once.current.joined && pair.every((x) => x[3] >= 1) && pair.every((x) => (team.find((u, n) => st.slots[st.team.indexOf(x)] === n)?.bond || 0) >= 3)
    acts = <>
      {opts && <div className="dg-answers" data-testid="dg-answers"><p>⚠ {enemy.tell}</p>{opts.map((a) => <button key={a.t} type="button" className="dg-btn" data-ok={a.ok ? 1 : 0} onClick={() => { if (a.ok) advance({ move: 'counter' }); else { sfx('error'); banner('ไม่ใช่!', { tone: 'red', at: stage.current, ms: 700 }); advance({ move: 'feed' }) } }}>{a.t}</button>)}</div>}
      <div className="dg-moves">
        {!opts && <button type="button" className="dg-move gold" onClick={() => advance({ move: 'feed' })} data-testid="dg-feed"><b>ส่งแรง</b><small>ตัวที่พลังงานน้อยสุด +1 · Link +1</small></button>}
        <button type="button" className="dg-move" disabled={st.link < 2} onClick={() => advance({ move: 'heal' })} data-testid="dg-heal"><b>รักษา</b><small>ทั้งทีม +22% HP · ใช้ Link 2</small></button>
        {evo.map(({ i, k, price }) => <button key={i + k} type="button" className="dg-move" disabled={st.link < price} onClick={() => advance({ move: 'form', slot: i, key: k })} data-testid="dg-evo"><b>🌀 {nameOf(k)}</b><small>{nameOf(st.team[i][0])} วิวัฒน์ 3 จังหวะ · Link {price}</small></button>)}
        {canJ && <button type="button" className="dg-move" disabled={st.link < 4} onClick={() => { once.current.joined = true; advance({ move: 'jogress' }) }}><b>{liveN.length > 1 ? 'Jogress' : 'เสียงสะท้อน'}</b><small>โจมตีพร้อมกัน + โล่ · Link 4</small></button>}
        {bench.map(({ x, j }) => st.team.map((y, i) => y[1] > 0 && <button key={`${j}${i}`} type="button" className="dg-move" onClick={() => advance({ move: 'swap', slot: i, reserve: j })} data-testid="dg-swap"><b>⇄ {nameOf(x[0])}</b><small>แทน {nameOf(y[0])}</small></button>))}
      </div></>
  } else if (choice) {
    const me = choice.x.team[choice.actor], p = prof[me.key], en = choice.team[choice.actor][3], f = choice.x.foes[target] || choice.x.foes[0]
    const moveBtn = ({ k, cost, id }) => { const c = forecast(me, f, p, k), mv = p[k]; return (
      <button key={k} type="button" className={`dg-move ${k} ${c.lit.some((t) => !/เรา|บัง/.test(t)) ? 'lit' : ''}`} disabled={en + mv.energy < 0} onClick={() => doMove(k, target)} data-testid={id} style={{ '--el': ELEMENT[p.element] }}>
        <b>{k === 'normal' ? 'โจมตี' : short(mv.name)} <em>{cost}</em></b>
        <span>~{c.dmg} {c.af > 1 ? <i className="up">ได้เปรียบ ▲</i> : c.af < 1 ? <i className="down">เสียเปรียบ ▼</i> : null} <i title="ตีเกจเกราะ">🔨{c.poise}</i></span>
        <small>{c.lit.length ? c.lit.join(' · ') : mv.effect ? labels[mv.effect] || '' : 'พลังงาน +2'}</small></button>) }
    acts = <div className="dg-moves">
      {moveBtn({ k: 'normal', cost: '⚡+2', id: 'dg-normal' })}{moveBtn({ k: 'special', cost: `⚡${p.special.energy}`, id: 'dg-special' })}{moveBtn({ k: 'ultimate', cost: `⚡${p.ultimate.energy}`, id: 'dg-ultimate' })}
      <button type="button" className="dg-move" onClick={() => doMove('guard')} data-testid="dg-guard"><b>ตั้งรับ <em>⚡+2</em></b><span>ลดดาเมจครั้งถัดไป {me.chips?.guard ? '62' : '50'}%</span></button>
    </div>
  }
  const tags = (v) => <span className="dg-tags">{v && <>{Object.entries(v.st).map(([k, n]) => <i key={k} title={STATUS[k]?.[1]}>{STATUS[k]?.[0]}{n}</i>)}{v.mark && <i title="เครื่องหมาย: โดนแรงขึ้น 20%">👁️</i>}{v.ward > 0 && <i className="ward" title="โล่">🛡{v.ward}</i>}{v.block && <i title="ตั้งรับ">🧱</i>}{v.cover && <i title="มีเพื่อนบัง">🙈</i>}{v.ttl > 0 && <i>🌀{v.ttl}</i>}</>}</span>
  return (
    <div className="dg-battle" data-testid="dg-battle" ref={stage}>
      <div className="dg-order" data-testid="dg-order">{order.map((o, i) => <span key={i} className={`${o.who} ${i ? '' : 'first'}`} title={o.who === 'T' ? 'คุณ' : ''}>{o.who === 'T' ? <Actor who="hero" size={26} /> : <Mon sha={o.who === 'ally' ? book.art(tm[o.i][0]) : enemies[o.i]?.sha256} img={img} size={28} right={o.who === 'ally'} still />}</span>)}<button type="button" className="dg-chip sm" onClick={() => setHelp(true)} data-testid="dg-help">📖 กลไก</button></div>
      <div className="dg-arena" style={{ backgroundImage: `url(./sprites/${bg}.png)` }}>
        <div className="dg-tint" style={{ background: `linear-gradient(${zone.colors[0]}55, transparent)` }} aria-hidden="true" />
        <div className="dg-foes">{tg.map((x, i) => { const v = X?.foes[i], it = v && INTENT[v.intent]; return <div key={i} className={`dg-unit foe ${choice?.who === 'ally' && target === i && tg.length > 1 ? 'aim' : ''}`} onClick={() => x[1] > 0 && setTarget(i)} data-testid="dg-foe">
          {it && x[1] > 0 && <span className={`dg-intent ${v.intent}`} data-testid="dg-intent">{it[0]} {it[1]}</span>}
          <small>{nameOf(x[0])}{boss && <b className="dg-tag">{secret ? 'ลับ' : 'BOSS'}</b>} <i style={{ color: ELEMENT[prof[x[0]]?.element] }}>{prof[x[0]]?.element}</i></small>
          <Bar v={x[1]} max={x[2]} color="#f87171" h={boss ? 12 : 9} />{v && <span className={`dg-poise ${v.broken ? 'broken' : ''}`} title="เกจเกราะ" data-testid="dg-poise"><i style={{ width: `${(100 * v.poise) / v.poiseMax}%` }} /></span>}
          <span className="dg-hpn" data-testid="dg-foe-hp">{x[1]}/{x[2]}</span>{tags(v)}
          <Mon innerRef={(e) => { foe.current[i] = e }} sha={enemies[i]?.sha256 || book.art(x[0])} img={img} size={boss ? 132 : 96} /></div> })}</div>
        <div className="dg-allies" data-n={tm.length}><span ref={hero} className="dg-tamer"><Actor who="hero" size={62} /></span>{tm.map((x, i) => <div key={i} className={`dg-unit ${i ? 'help' : ''} ${choice?.who === 'ally' && choice.actor === i ? 'turn' : ''}`}><small>{nameOf(x[0])}</small><Bar v={x[1]} max={x[2]} /><span className="dg-hpn">{x[1]}/{x[2]}</span><span className="dg-en" title="พลังงาน">{[0, 1, 2, 3, 4].map((n) => <i key={n} className={n < x[3] ? 'on' : ''} />)}</span>{tags(X?.team[i])}<Mon innerRef={(e) => { allies.current[i] = e }} sha={book.art(x[0])} img={img} size={i ? 72 : 100} right /></div>)}</div>
        {beat && <Timing key={beat.n + beat.kind} kind={beat.kind} at={beat.at} done={beatDone} />}
      </div>
      <div className="dg-console">
        <div className="dg-sum"><b>{choice ? (choice.who === 'T' ? 'ตาของคุณ (Tamer)' : `ตาของ ${nameOf(choice.team[choice.actor][0])}`) : end ? '' : '…'}</b><span className="dg-link" title="Link: แรงผูกพันที่ใช้สั่งการ">Link {[1, 2, 3, 4, 5, 6].map((n) => <i key={n} className={n <= (view?.link ?? 2) ? 'on' : ''} />)}</span>
          <button type="button" className={`dg-chip sm ${auto ? 'on' : ''}`} onClick={() => setAuto(!auto)} data-testid="dg-auto">Auto</button><button type="button" className={`dg-chip sm ${fast ? 'on' : ''}`} onClick={() => setFast(!fast)} data-testid="dg-fast">×2</button><button type="button" className={`dg-chip sm ${timing ? 'on' : ''}`} onClick={() => onTiming(!timing)} data-testid="dg-timing-on" title="แตะให้ตรงจังหวะตอนตีและตอนปัดป้อง">จังหวะ</button>
          {!end && <button type="button" className="dg-chip sm" onClick={onExit} data-testid="dg-flee">ถอย</button>}</div>
        <p className="dg-lineout" data-testid="dg-line">{line}</p>
        {!end && acts}
        {end && <div className="dg-actions" data-testid="dg-battle-end"><b className={end.won ? 'dg-ok' : ''}>{end.won ? 'ชนะแล้ว!' : end.timeout ? 'ครบ 150 จังหวะ ยังไม่รู้ผล' : 'แพ้รอบนี้ ไม่เสียอะไรเลย ลองจัดชิปหรือแต้มฝึกใหม่ได้ที่แท็บพลัง'}</b>
          {end.won ? <button type="button" className="dg-btn gold" onClick={onWin} data-testid="dg-claim">รับผล</button> : <><button type="button" className="dg-btn gold" onClick={() => setSeed(Math.floor(Math.random() * 1e6))} data-testid="dg-retry">สู้อีกครั้ง</button><button type="button" className="dg-btn" onClick={onExit}>ถอยก่อน</button></>}</div>}
      </div>
      {help && <Rules onClose={() => setHelp(false)} />}
    </div>
  )
}

/** the mechanics in one sheet */
export function Rules({ onClose }) {
  return <div className="dg-sheet" role="dialog" aria-label="กลไกการต่อสู้" data-testid="dg-rules" onClick={(e) => e.target === e.currentTarget && onClose()}><div className="dg-sheet-in dg-rules">
    <div className="dg-sheet-head"><b>กลไกการต่อสู้</b><button type="button" className="dg-close" onClick={onClose} aria-label="ปิด">✕</button></div>
    <h4>แพ้ทาง</h4><p><b style={{ color: ELEMENT.Vaccine }}>Vaccine</b> ▶ <b style={{ color: ELEMENT.Virus }}>Virus</b> ▶ <b style={{ color: ELEMENT.Data }}>Data</b> ▶ <b style={{ color: ELEMENT.Vaccine }}>Vaccine</b> · ได้เปรียบ ×1.15 และตีเกราะแรง 2 เท่า · เสียเปรียบ ×0.87</p>
    <h4>เกจเกราะ</h4><p>โจมตี 1 · ท่าประจำ 2 · ท่าไม้ตาย 3 · จังหวะเป๊ะ +1 · ปัดป้องเป๊ะ −2 ถึง −3 เมื่อหมดเกจศัตรูหยุด 2 จังหวะ รับดาเมจ ×1.3 และคลื่นที่ชาร์จไว้ถูกยกเลิก</p>
    <h4>จังหวะ</h4><p>ตี: เป๊ะ ×1.15 และคริ +6% · ดี ×1.05 · พลาด ×0.9 &nbsp;|&nbsp; ปัดป้อง: เป๊ะ รับ 45% และพลังงาน +1 · ดี รับ 75% · ปิดปุ่ม "จังหวะ" ได้ถ้าอยากเล่นสบาย ๆ</p>
    <h4>คอมโบ</h4><p>ท่าที่ปุ่มเรืองแสงคือท่าที่ได้โบนัสตอนนี้ เช่น ติดไฟแล้วใช้ท่าจุดระเบิด ×1.25, มีเครื่องหมาย ×1.2, เป้าเหลือน้อยแล้วปิดฉาก ×1.2</p>
    <h4>สถานะ</h4><p>{Object.values(STATUS).map(([e, t]) => <span key={t} className="dg-lootchip">{e} {t}</span>)}</p>
    <h4>สูตรดาเมจ</h4><p className="dg-formula">ATK × 100 ÷ (100 + DEF) × ท่า% × แพ้ทาง × คอมโบ × จังหวะ × คริ 1.35<br />HP = 145 + P×0.41 + Lv×7 · ATK = 23 + P×0.12 + Lv×1.9 · DEF = 14 + P×0.07 + Lv×1.1 (คูณบทบาทและโบนัส)</p>
  </div></div>
}
