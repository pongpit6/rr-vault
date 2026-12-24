/**
 * A fight where you met (owner 24 Dec 2026): no other page, the two sides stand on the map and move by themselves. The
 * V42 engine plus its LifeQuest layer still decides everything; the partner acts on its own, an order from the player is
 * its next move. "รอคำสั่ง" stops the clock at every turn instead. The bell boss is answered with its own rhythm.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Mon, Bar, standSize } from './shared'
import Hero, { Ico } from './Hero'
import Timing from './Timing'
import { step, morphs, forecast, queue } from '../../lib/dg/game'
import { layerW, FOES } from '../../lib/dg/world'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'
import { moveOf, burst, barrage } from './moves'
import { lunge, hurt, cast, hop, revive } from '../../lib/anim'
import { banner, floatText, shake, motionOn, fly } from '../../lib/juice'

export const ELEMENT = { Vaccine: '#38bdf8', Data: '#4ade80', Virus: '#c084fc', Free: '#fbbf24' }
export const ROLE_TH = { balanced: 'สมดุล', strike: 'จู่โจม', wall: 'ป้องกัน', speed: 'ความเร็ว', aid: 'สนับสนุน', control: 'ควบคุม' }
const STATUS = { burn: ['🔥', 'ติดไฟ: เสีย HP ทุกครั้งที่ออกท่า'], poison: ['☠️', 'ติดพิษ: เสีย HP ทุกครั้งที่ออกท่า'], chill: ['❄️', 'หนาว: ช้าลง 12%'], weaken: ['💧', 'อ่อนแรง: ดาเมจ −12%'], crack: ['💔', 'เกราะร้าว: DEF −15%'] }
/** what a foe will do on its next turn */
const INTENT = {
  attack: ['⚔️', 'โจมตี'], heavy: ['💥', 'ฟาดแรง ×1.75'], tell: ['✦', 'ท่าหมู่ แล้วจะส่งสัญญาณ'], burst: ['⚠️', 'คลื่นเต็มแรง! ตอบสัญญาณ หรือทำเกราะแตก'], broken: ['💫', 'มึนงง ขยับไม่ได้'],
  M1: ['🎯', 'เล็งตัวเร็วสุด'], M2: ['🛡️', 'บังให้เพื่อน'], M3: ['🌊', 'โจมตีทั้งทีม'], M4: ['⏳', 'ตีแล้วหน่วงคิว'], M5: ['💚', 'รักษาพวก (กำจัดก่อน)'], M6: ['🔨', 'ทุบโล่'], M7: ['🔋', 'ชาร์จ ท่าต่อไปจะแรง'], M8: ['👁️', 'ทำเครื่องหมาย'], M9: ['⚔️', 'ตีสองครั้ง'], M10: ['🌊', 'กวาดทั้งทีมและตั้งโล่'],
}
const nap = (ms) => new Promise((r) => setTimeout(r, ms))
const short = (n) => n.split(' • ').pop()

const TELLS = ['heavy', 'burst', 'M1', 'M6', 'M9', 'M10']

/** at, z: where on the map and how big a map pixel is · hud: element for the bars and buttons · size: the visible area */
export default function Fight({ world, g, team, ids, at, z, hud, size, stage3, book, img, wait, onWait, onEnd, onTiming, phones, punch = () => {} }) {
  const { gate, prof, cast: C } = world
  const enemies = useMemo(() => ids.map((id) => C[id]), [ids, C]), enemy = enemies[0], boss = enemy.kind === 'Boss'
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e6))
  const opt = useMemo(() => ({ team, ids, chapter: FOES[ids[0]].ch, mode: 'story', seed, x: layerW(g, team, prof, ids) }), [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const [view, setView] = useState(null), [choice, setChoice] = useState(null), [end, setEnd] = useState(null), [line, setLine] = useState('')
  const [beat, setBeat] = useState(null), [target, setTarget] = useState(0), [help, setHelp] = useState(false), [order, setOrder] = useState(null), [fast, setFast] = useState(false), [bell, setBell] = useState(null), [cut, setCut] = useState(null), [combo, setCombo] = useState(0)
  const freeze = useRef(0), chain = useRef(0)
  const picks = useRef([]), shown = useRef(0), running = useRef(false), alive = useRef(true), flags = useRef({}), pend = useRef(null)
  const timing = g.timing !== false
  flags.current = { fast, timing, wait, target }
  const allies = useRef([]), foe = useRef([]), stage = useRef(null), hero = useRef(null), walkA = useRef([]), walkF = useRef([])
  const nameOf = (k) => prof[k]?.name || k
  const T = (ms) => (motionOn().on ? ms / (flags.current.fast ? 2.2 : 1.15) : 40)

  const playFrame = useCallback(async (f) => {
    const { events: ev, state, before } = f, mine = state.who !== 'foe', has = (k) => ev.some((e) => e[1] === k)
    const move = ev.find((e) => ['normal', 'special', 'ultimate', 'guard'].includes(e[1])), tamer = ev.find((e) => e[1] === 'T'), hits = ev.filter((e) => e[1] === 'hit'), crit = has('critical')
    const srcList = mine ? before.team : before.targets, dstOld = mine ? before.targets : before.team, dstNew = mine ? state.targets : state.team
    const actorKey = move?.[2] || hits[0]?.[2], ai = Math.max(0, srcList.findIndex((x) => x[0] === actorKey && x[1] > 0))
    const me = tamer ? hero.current : (mine ? allies : foe).current[ai], targets = (mine ? foe : allies).current
    const struck = dstNew.map((x, i) => ({ i, lost: (dstOld[i]?.[1] ?? 0) - x[1], dead: x[1] <= 0 && (dstOld[i]?.[1] ?? 0) > 0 }))
    const mv = moveOf(prof[actorKey]), color = mv.color, S0 = 74 * z // a hit as big as a Digimon
    const land = (power) => {
      setView(state)
      if (has('parry')) { sfx('clash'); targets.forEach((el) => el && fx.ring(el, { color: '#fde047', r: 110, life: 420, width: 10 })); floatText(targets.find(Boolean), 'ปัดได้!', { color: '#fde047', size: 20, dy: 80, crit: true }) }
      struck.forEach((d) => {
        const el = targets[d.i], n = Math.max(0, d.lost); if (!n) return
        fx.impact(el, { power, crit, color }); hurt(el, { dir: mine ? 1 : -1, power: Math.min(2, power * 1.25) }); floatText(el, `${n}${crit ? '!' : ''}`, { color: mine ? '#fde047' : '#fca5a5', crit, size: Math.round((power > 1.5 ? 40 : crit ? 32 : 25) * (z > 1.5 ? 1.15 : 1)), dy: 70 })
        if (d.dead) { sfx('kill'); punch(1.16, 700); fx.sheet(el, 'boom', { size: S0 * 1.5, life: 700 }); fx.dissolve(el.querySelector('img') || el, { dir: mine ? 1 : -1, gap: 5, keep: true }); el.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 170, fill: 'forwards' }) }
      })
      if (struck.some((d) => d.lost > 0)) { freeze.current = performance.now() + (power > 1.5 ? 190 : crit ? 130 : 80); punch(power > 1.5 ? 1.2 : crit ? 1.12 : 1.05, power > 1.5 ? 620 : 300); shake(hud, power > 1.5 ? 2 : crit ? 1.2 : 0.55); if (mine) { chain.current += Math.max(1, hits.length); setCombo(chain.current) } else if (!has('parry')) { chain.current = 0; setCombo(0) } }
      if (hits.length && !has('parry')) sfx(crit ? 'crit' : mine ? 'hit' : 'hurt')
    }
    const after = async () => {
      if (has('break')) { const k = ev.find((e) => e[1] === 'break')[2], el = foe.current[Math.max(0, state.targets.findIndex((x) => x[0] === k))]; sfx('rumble'); shake(hud, 1.6); fx.ring(el, { color: '#fef08a', r: 190, life: 700, width: 12 }); fx.debris(el, { n: 18 }); banner('เกราะแตก!', { sub: 'หยุดนิ่ง 2 จังหวะ รับดาเมจ ×1.3', tone: 'gold', at: hud, ms: 1000 }); await nap(T(850)) }
      if (has('last')) { sfx('heal'); banner('ยังไม่ล้ม!', { tone: 'blue', at: hud, ms: 800 }); await nap(T(500)) }
      if (has('swap')) { allies.current.forEach(revive); sfx('whoosh'); await nap(T(250)) }
    }
    if (tamer) {
      const k = tamer[2]
      setLine({ counter: 'ตอบสัญญาณสำเร็จ ตั้งโล่กันคลื่นแล้ว', feed: 'ส่งแรงให้คู่หู พลังงาน +1 · Link +1', heal: 'ฟื้น HP ทั้งทีม 22%', form: 'วิวัฒนาการ!', jogress: 'JOGRESS!', swap: 'สลับตัว!' }[k] || '')
      if (k === 'counter') { sfx('shield'); allies.current.forEach((el) => el && fx.ring(el, { color: '#7dd3fc', r: 90, life: 600 })); banner('อ่านออก!', { sub: 'คลื่นถัดไปจะเบาลง', tone: 'blue', at: hud, ms: 800 }) }
      else if (k === 'heal') { sfx('heal'); allies.current.forEach((el) => el && fx.heal(el)) }
      else if (k === 'feed') { sfx('magic'); allies.current.forEach((el) => el && fx.sparkle(el, { color: '#fde047', n: 6 })) }
      else if (k === 'form') { sfx('levelup'); allies.current.forEach((el) => el && fx.rays(el, { r: 200, life: 1000 })); banner(nameOf(state.team[0][0]), { sub: 'วิวัฒนาการ 3 จังหวะ', at: hud, ms: 1200 }); setView(state); await nap(T(900)); return }
      else if (k === 'jogress') { banner('JOGRESS', { sub: 'ประสานพลัง', tone: 'purple', at: hud, ms: 1000 }); sfx('roar'); allies.current.forEach((el) => cast(el, { color: '#c084fc' })); await nap(T(600)); shake(hud, 1.6) }
      land(1.4); await nap(T(k === 'feed' ? 380 : 650)); await after(); return
    }
    if (has('recover')) { setView(state); setLine(`${nameOf(ev.find((e) => e[1] === 'recover')[2])} กำลังตั้งหลัก`); await nap(T(420)); return }
    if (has('blocked')) { setLine('โล่รับคลื่นไว้ได้'); sfx('block'); allies.current.forEach((el) => el && fx.ring(el, { color: '#7dd3fc', r: 80 })); shake(hud, 0.6); land(0.8); await nap(T(750)); await after(); return }
    if (has('burst')) {
      if (has('signature')) banner(gate.bossRule27(enemy.id)?.name || 'ท่าเฉพาะตัว', { tone: 'red', at: hud, ms: 1000 })
      setLine(`${nameOf(enemy.key)} ปล่อยคลื่นเต็มแรง`); sfx('roar'); cast(foe.current[0], { color: '#f87171' }); await nap(T(380)); fx.ring(foe.current[0], { color: '#f87171', r: 340, life: 600, width: 14 }); allies.current.forEach((el, i) => el && setTimeout(() => burst(el, moveOf(prof[enemy.key]), S0 * 1.7), i * 70)); sfx('boom'); land(1.8); await nap(T(800)); await after(); return
    }
    const pat = !mine && ev.find((e) => /^M\d+$/.test(e[1]))
    if (pat) { setLine(`${nameOf(pat[2])} · ${INTENT[pat[1]]?.[1] || ''}`); if (!hits.length) { sfx(pat[1] === 'M7' ? 'strain' : 'shield'); fx.ring(foe.current[Math.max(0, state.targets.findIndex((x) => x[0] === pat[2]))], { color: '#fca5a5', r: 70 }); setView(state); await nap(T(520)); return } }
    if (!move && !hits.length) { setView(state); await after(); await nap(T(120)); return }
    const kind = move?.[1] || 'normal'
    if (kind === 'guard') { setLine(`${nameOf(actorKey)} ตั้งรับ พลังงาน +2`); sfx('shield'); fx.ring(me, { color: '#bae6fd', r: 60 }); setView(state); await nap(T(420)); return }
    if (!pat) setLine(`${nameOf(actorKey)} · ${kind === 'normal' ? 'โจมตี' : short(move[3])}${crit ? ' · คริติคอล!' : has('graze') ? ' · เฉี่ยว' : ''}`)
    const to = targets[struck.find((d) => d.lost > 0)?.i ?? 0]
    const dodge = () => { if (has('graze') && to) { to.animate?.([{ translate: '0 0' }, { translate: `${mine ? 26 : -26}px -14px` }, { translate: '0 0' }], { duration: T(260), easing: 'ease-out' }); sfx('whoosh') } }
    if (kind === 'normal' || !motionOn().full) await new Promise((r) => { sfx('dash'); lunge(me, to, { reach: 0.84, ms: 430, onHit: () => { if (motionOn().full) { if (mv.kind === 'claw') burst(to, mv, S0, { flip: !mine }); else fx.sheet(to, 'boom', { size: S0 * 0.8, life: 420 }) } dodge(); land(0.9) } }).then(r); setTimeout(r, T(560)) })
    else if (kind === 'ultimate') {
      const sha = mine ? book.art(actorKey) : enemies.find((e) => e.key === actorKey)?.sha256
      setCut({ sha, name: short(move[3]), who: nameOf(actorKey), color, mine, k: Math.random() }); sfx('ult'); cast(me, { color, ms: 700 }); await nap(T(880)); setCut(null)
      await new Promise((r) => { fx.projectile(me, to, { kind: 'orb', color, ms: T(230), size: 30, arc: 6, onHit: () => barrage(to, mv, S0 * 1.25, T, () => { land(1.8); fx.glow(to, { color: '#ffffff', r: 260, life: 260 }) }).then(r) }); setTimeout(r, T(1900)) })
      await nap(T(320))
    }
    else {
      sfx('magic'); hop(me, { h: 22 }); cast(me, { color, ms: 380 }); await nap(T(330))
      await new Promise((r) => { fx.projectile(me, to, { kind: 'bolt', color, ms: T(270), size: 17, arc: 40, onHit: () => { sfx(mv.sound); burst(to, mv, S0 * 1.55, { flip: !mine }); dodge(); land(1.25); r() } }); setTimeout(r, T(700)) })
      await nap(T(160))
    }
    if (has('tell')) { sfx('strain'); setLine(enemy.tell); await nap(T(260)) }
    await nap(T(300)); await after()
  }, [enemy, gate, prof]) // eslint-disable-line react-hooks/exhaustive-deps

  const give = (o) => { pend.current = o; setOrder(o) }
  const advance = useCallback(async (pick) => {
    if (running.current) return
    running.current = true; setChoice(null); setBeat(null); setBell(null)
    if (pick !== undefined) picks.current.push(pick)
    for (;;) {
      const r = step(gate, opt, picks.current, shown.current); shown.current = r.shown
      for (const f of r.frames) { if (!alive.current) return; await playFrame(f) }
      if (!alive.current) return
      if (r.result) { setEnd(r.result); give(null); sfx(r.result.won ? 'win' : 'fail'); if (r.result.won) allies.current.forEach((el) => hop(el, { n: 2 })); break }
      const s = r.choice, o = pend.current, F = flags.current; setView(s)
      if (s.who === 'foe') {
        if (!F.timing || !TELLS.includes(s.x.foes[s.actor]?.intent)) { picks.current.push(null); continue }
        const a = allies.current[s.aim]?.getBoundingClientRect(), h = hud.getBoundingClientRect()
        setBeat({ kind: 'parry', n: picks.current.length, at: a ? { left: a.left - h.left + a.width / 2, top: a.top - h.top + a.height / 2 } : undefined }); break
      }
      if (s.who === 'T') {
        if (s.charged) { setBell({ n: picks.current.length }); setChoice(s); break }
        if (o?.t === 'T' && legal(s, o)) { give(null); picks.current.push(bare(o)); continue }
        if (F.wait) { setChoice(s); break }
        picks.current.push(null); continue
      }
      const tg = s.targets[F.target]?.[1] > 0 ? F.target : s.targets.findIndex((x) => x[1] > 0); if (tg !== F.target) setTarget(tg)
      if (o?.t === 'A' && s.actor === 0) {
        const p = prof[s.team[0][0]]
        if (o.move !== 'guard' && s.team[0][3] + p[o.move].energy < 0) { picks.current.push(null); continue } // not enough energy yet: the partner builds it up and the order stays
        give(null); const pk = { move: o.move, ...(o.move === 'guard' ? {} : { target: tg }) }
        if (o.move === 'guard' || !F.timing) { picks.current.push(pk); continue }
        setBeat({ kind: 'strike', pick: pk, n: picks.current.length }); break
      }
      if (F.wait) { setChoice(s); break }
      picks.current.push(null)
    }
    running.current = false
  }, [gate, opt, playFrame]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { alive.current = true; return () => { alive.current = false; running.current = false } }, [])
  useEffect(() => {
    picks.current = []; shown.current = 0; running.current = false; setEnd(null); setChoice(null); setView(null); setCut(null); setCombo(0); chain.current = 0; setBeat(null); setBell(null); setTarget(0); give(null)
    ;[...allies.current, ...foe.current].forEach(revive)
    setLine(enemy.intro || ''); sfx(boss ? 'roar' : 'strain')
    const t = setTimeout(() => advance(), 900)
    return () => clearTimeout(t)
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!wait && choice && !bell) advance(null) }, [wait]) // eslint-disable-line react-hooks/exhaustive-deps
  // both sides keep moving: short hops around their place, dust where they land; everything stands still for a blink when a hit lands
  useEffect(() => {
    fx.loadSheet(); if (!motionOn().full) return
    const U = new Map(); let raf, last = performance.now()
    const go = (t) => {
      const dt = Math.min(50, t - last); last = t
      if (t > freeze.current) for (const [side, list] of [['a', walkA.current], ['f', walkF.current]]) list.forEach((el, i) => {
        if (!el) return; const k = side + i, u = U.get(k) || { x: 0, y: 0, fx: 0, fy: 0, tx: 0, ty: 0, p: 1, wait: 300 + Math.random() * 700 }; U.set(k, u)
        if (u.p >= 1) { u.wait -= dt; if (u.wait <= 0) { u.fx = u.x; u.fy = u.y; u.tx = (Math.random() - 0.5) * 44 * z; u.ty = (Math.random() - 0.5) * 24 * z; u.p = 0; u.wait = 420 + Math.random() * 1100 } } else { u.p = Math.min(1, u.p + dt / 300); u.x = u.fx + (u.tx - u.fx) * u.p; u.y = u.fy + (u.ty - u.fy) * u.p; if (u.p >= 1) { const r = el.getBoundingClientRect(); if (r.width || r.height || r.left) fx.smoke({ x: r.left, y: r.bottom - 2 }, { n: 2, r: 4, life: 320, spread: 24, alpha: 0.35, rise: 6 }) } }
        const h = Math.sin(u.p * Math.PI) * 11 * z; el.style.transform = `translate(${u.x.toFixed(1)}px, ${(u.y - h).toFixed(1)}px) scale(${u.p < 1 ? '.96, 1.05' : '1, 1'})`
      })
      raf = requestAnimationFrame(go)
    }
    raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf)
  }, [z])
  // won: the light it held flies to the partner, and small fights close by themselves
  useEffect(() => {
    if (!end?.won) return
    const from = foe.current.find(Boolean), to = allies.current.find(Boolean); if (from && to) for (let i = 0; i < 6; i++) setTimeout(() => fly(from, to, '◆', { size: 20, ms: 520, onArrive: () => sfx('coin') }), 260 + i * 80)
    if (boss) return; const t = setTimeout(() => onEnd(true), 2100); return () => clearTimeout(t)
  }, [end]) // eslint-disable-line react-hooks/exhaustive-deps

  const X = view?.x, tm = view?.team || team.slice(0, 3).map((u) => [u.key, 1, 1, 2]), tg = view?.targets || enemies.map((e) => [e.key, 1, 1])
  const orderQ = useMemo(() => (X ? queue(X, 6) : []), [X])
  const beatDone = (q) => { const b = beat; if (!b) return; if (b.kind === 'parry' && q === 'good' && phones) q = 'perfect'; advance(b.kind === 'parry' ? { parry: q || 'miss' } : { ...b.pick, ...(q ? { q } : {}) }) }
  const send = (o) => { if (end) return; sfx('tap'); if (choice && !bell) { const mine = (choice.who === 'T') === (o.t === 'T'); if (mine && (o.t !== 'T' || legal(choice, o))) { if (o.t === 'A' && o.move !== 'guard' && timing) { setChoice(null); setBeat({ kind: 'strike', pick: { move: o.move, target }, n: picks.current.length }) } else { advance(o.t === 'A' && o.move !== 'guard' ? { ...bare(o), target } : bare(o)) } return } } give(order && order.move === o.move && order.key === o.key ? null : o) }

  const me = X?.team[0], pf = prof[tm[0][0]], en = tm[0][3], f0 = X?.foes[target] || X?.foes[0], link = view?.link ?? 2
  const evo = me && tm[0][1] > 0 && !me.used && !me.ttl ? morphs({ ...team[view.slots[0]], key: tm[0][0] }, prof).filter((k) => me.cap + Math.max(me.cost, prof[k].cost) <= 25).map((k) => ({ k, price: pf.stage === 'IV' ? 1 : 2 })) : []
  const bench = (view?.bench || []).map((x, j) => ({ x, j })).filter(({ x }) => x[1] > 0)
  const btn = (k, th) => { const mv = pf[k], c = me && f0 ? forecast(me, f0, pf, k) : null, need = Math.max(0, -mv.energy - en), on = order?.t === 'A' && order.move === k; return (
    <button key={k} type="button" className={`dw-ord ${k} ${on ? 'on' : ''} ${c?.lit.some((t) => !/เรา|บัง/.test(t)) ? 'lit' : ''}`} onClick={() => send({ t: 'A', move: k })} data-testid={`dg-${k}`}>
      <b>{th || short(mv.name)}</b><span>{c ? `~${c.dmg}` : ''} {c?.af > 1 ? <i className="up">▲</i> : c?.af < 1 ? <i className="down">▼</i> : null}</span><small>{need ? `รอพลัง ${need}` : mv.energy > 0 ? `⚡+${mv.energy}` : `⚡${mv.energy}`}{on ? ' · สั่งแล้ว' : ''}</small></button>) }
  const tags = (v) => <span className="dg-tags">{v && <>{Object.entries(v.st).map(([k, n]) => <i key={k} title={STATUS[k]?.[1]}>{STATUS[k]?.[0]}{n}</i>)}{v.mark && <i>👁️</i>}{v.ward > 0 && <i className="ward">🛡{v.ward}</i>}{v.block && <i>⛨</i>}</>}</span>
  const sx = Math.min(size.w * 0.25, 105 * z), big = (k, sha, isBoss) => standSize(img[sha] || '', isBoss ? 1.6 : ['V', 'VI', 'VI+'].includes(prof[k]?.stage) ? 1.25 : 1.12) * z
  return <>
    <div className="dw-arena" ref={stage} style={{ left: at.x * z, top: at.y * z }} data-testid="dw-fight" data-boss={boss ? 1 : 0}>
      <i className="dw-ring" style={{ width: sx * 3.1, height: sx * 1.5 }} aria-hidden="true" />
      {cut && <i className="dw-ultdark" aria-hidden="true" />}
      <span ref={hero} className="dw-u" style={{ left: -sx * 1.42, top: 6 * z }}><Hero look={g.w.look} stage={stage3} size={64 * z} act={order || beat?.kind === 'strike' ? 'atk' : 'idle'} /></span>
      {tm.map((x, i) => <span key={i} className={`dw-u ${choice?.who === 'ally' && choice.actor === i ? 'turn' : ''}`} style={{ left: -sx * (i ? 1.05 : 0.72), top: (i ? (i === 1 ? -30 : 34) : 8) * z }}><span ref={(e) => { walkA.current[i] = e }}><Mon innerRef={(e) => { allies.current[i] = e }} sha={book.art(x[0])} img={img} size={big(x[0], book.art(x[0])) * (i ? 0.85 : 1)} right /></span></span>)}
      {tg.map((x, i) => { const v = X?.foes[i], it = v && INTENT[v.intent]; return <button key={i} type="button" className={`dw-u foe ${tg.length > 1 && target === i ? 'aim' : ''}`} style={{ left: sx * (0.78 + i * 0.35), top: (tg.length > 1 ? (i ? 30 : -22) : 4) * z }} onClick={() => x[1] > 0 && setTarget(i)} data-testid="dg-foe" aria-label={nameOf(x[0])}>
        <span className="dw-tag">{it && x[1] > 0 && <em className={`dg-intent ${v.intent}`} data-testid="dg-intent">{it[0]} {it[1]}</em>}</span>
        <span ref={(e) => { walkF.current[i] = e }}><Mon innerRef={(e) => { foe.current[i] = e }} sha={enemies[i]?.sha256} img={img} size={big(x[0], enemies[i]?.sha256, boss)} /></span></button> })}
    </div>
    {createPortal(<div className="dw-fhud" data-testid="dg-battle">
      {cut && <div key={cut.k} className={`dw-cut ${cut.mine ? '' : 'foe'}`} style={{ '--c': cut.color }} aria-hidden="true"><i className="lines" /><span><Mon sha={cut.sha} img={img} size={Math.min(230, size.h * 0.3)} right={cut.mine} still /></span><b><small>{cut.who}</small>{cut.name}</b></div>}
      {combo > 1 && <div key={combo} className="dw-combo" data-testid="dw-combo"><b>{combo}</b> HIT</div>}
      <div className="dw-ftop">{tg.map((x, i) => { const v = X?.foes[i]; return <div key={i} className={`dw-fbar ${tg.length > 1 && target === i ? 'aim' : ''}`} onClick={() => x[1] > 0 && setTarget(i)}><small><b>{nameOf(x[0])}</b>{boss && <b className="dg-tag">BOSS</b>} <i style={{ color: ELEMENT[prof[x[0]]?.element] }}>{prof[x[0]]?.element}</i> <span data-testid="dg-foe-hp">{x[1]}/{x[2]}</span></small><Bar v={x[1]} max={x[2]} color="#f87171" h={boss ? 13 : 10} />{v && <span className={`dg-poise ${v.broken ? 'broken' : ''}`} data-testid="dg-poise"><i style={{ width: `${(100 * v.poise) / v.poiseMax}%` }} /></span>}{tags(v)}</div> })}
        <div className="dg-order" data-testid="dg-order">{orderQ.map((o, i) => <span key={i} className={`${o.who} ${i ? '' : 'first'}`}>{o.who === 'T' ? <Hero look={g.w.look} stage={stage3} size={26} still /> : <Mon sha={o.who === 'ally' ? book.art(tm[o.i][0]) : enemies[o.i]?.sha256} img={img} size={28} right={o.who === 'ally'} still />}</span>)}</div></div>
      {beat && <Timing key={beat.n + beat.kind} kind={beat.kind} at={beat.at} done={beatDone} />}
      {bell && <Signal key={bell.n} kind={enemy.id} text={enemy.tell} still={wait} wide={phones} onDone={(ok) => { if (ok) banner('ตอบถูกจังหวะ!', { tone: 'blue', at: hud, ms: 800 }); else { sfx('error'); banner('จังหวะไม่ตรง', { tone: 'red', at: hud, ms: 700 }) } advance({ move: ok ? 'counter' : 'feed' }) }} />}
      <div className="dw-fbot">
        <p className="dg-lineout" data-testid="dg-line">{line}</p>
        <div className="dw-mine">{tm.map((x, i) => <div key={i} className={i ? 'help' : ''}><small><b>{nameOf(x[0])}</b> {x[1]}/{x[2]}</small><Bar v={x[1]} max={x[2]} h={i ? 6 : 10} />{!i && <span className="dw-en" title="พลังงาน">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= x[3] ? 'on' : ''} />)}</span>}{!i && tags(me)}</div>)}</div>
        {!end && <><div className="dw-ords">{btn('normal', 'โจมตี')}{btn('special')}{btn('ultimate')}<button type="button" className={`dw-ord guard ${order?.move === 'guard' ? 'on' : ''}`} onClick={() => send({ t: 'A', move: 'guard' })} data-testid="dg-guard"><b>ตั้งรับ</b><span>⛨ {me?.chips?.guard ? 62 : 50}%</span><small>⚡+2</small></button></div>
          <div className="dw-tam"><span className="dg-link" title="Link: แรงผูกพันที่ใช้สั่งการ">Link {[1, 2, 3, 4, 5, 6].map((n) => <i key={n} className={n <= link ? 'on' : ''} />)}</span>
            <button type="button" className={`dg-chip ${order?.move === 'heal' ? 'on' : ''}`} disabled={link < 2} onClick={() => send({ t: 'T', move: 'heal' })} data-testid="dg-heal">💚 รักษา (2)</button>
            {evo.map(({ k, price }) => <button key={k} type="button" className={`dg-chip ${order?.key === k ? 'on' : ''}`} disabled={link < price} onClick={() => send({ t: 'T', move: 'form', slot: 0, key: k })} data-testid="dg-evo">🌀 {nameOf(k)} ({price})</button>)}
            {bench.map(({ x, j }) => <button key={j} type="button" className={`dg-chip ${order?.move === 'swap' && order.reserve === j ? 'on' : ''}`} onClick={() => send({ t: 'T', move: 'swap', slot: 0, reserve: j })} data-testid="dg-swap">⇄ {nameOf(x[0])}</button>)}
            {choice?.who === 'T' && !bell && <button type="button" className="dg-chip on" onClick={() => advance({ move: 'feed' })} data-testid="dg-feed">✨ ส่งแรง</button>}
            <span className="grow" />
            <button type="button" className={`dg-chip ${wait ? 'on' : ''}`} onClick={() => onWait(!wait)} data-testid="dw-wait">⏸ รอคำสั่ง</button><button type="button" className={`dg-chip ${fast ? 'on' : ''}`} onClick={() => setFast(!fast)} data-testid="dg-fast">×2</button><button type="button" className={`dg-chip ${timing ? 'on' : ''}`} onClick={() => onTiming(!timing)} data-testid="dg-timing-on">จังหวะ</button><button type="button" className="dg-chip" onClick={() => setHelp(true)} data-testid="dg-help">?</button><button type="button" className="dg-chip" onClick={() => onEnd(null)} data-testid="dg-flee">ถอย</button></div></>}
        {end && <div className="dg-actions" data-testid="dg-battle-end"><b className={end.won ? 'dg-ok' : ''}>{end.won ? 'ชนะแล้ว!' : 'แพ้รอบนี้ ไม่เสียอะไรเลย'}</b>{end.won ? <button type="button" className="dg-btn gold" onClick={() => onEnd(true)} data-testid="dg-claim">รับของ</button> : <><button type="button" className="dg-btn gold" onClick={() => setSeed(Math.floor(Math.random() * 1e6))} data-testid="dg-retry">สู้อีกครั้ง</button><button type="button" className="dg-btn" onClick={() => onEnd(false)}>ถอยมาตั้งหลัก</button></>}</div>}
      </div>
      {help && <Rules onClose={() => setHelp(false)} />}
    </div>, hud)}
  </>
}
const bare = (o) => { const p = { ...o }; delete p.t; return p }
const legal = (s, o) => (o.move === 'heal' ? s.link >= 2 : o.move === 'swap' ? s.bench[o.reserve]?.[1] > 0 : o.move === 'form' ? s.link >= 1 && !s.x.team[0].used && !s.x.team[0].ttl : true)

/** the bell's own rhythm: short, short, long. Tap twice, then hold. */
function Bell({ text, still, onDone }) {
  const [got, setGot] = useState([]), t0 = useRef(0), over = useRef(false), fin = useRef(onDone); fin.current = onDone
  const [down, setDown] = useState(false)
  useEffect(() => { if (still) return; const t = setTimeout(() => { if (!over.current) { over.current = true; fin.current(false) } }, 9000); return () => clearTimeout(t) }, [still])
  const press = (e) => { e.preventDefault(); if (over.current || t0.current) return; t0.current = performance.now(); setDown(true); sfx('strain') }
  const lift = () => {
    if (!t0.current || over.current) return
    const long = performance.now() - t0.current > 320, n = [...got, long]; t0.current = 0; setDown(false); setGot(n); sfx(long ? 'gong' : 'coin')
    const good = n.every((x, i) => x === (i === 2)); if (!good || n.length === 3) { over.current = true; setTimeout(() => fin.current(good), 350) }
  }
  useEffect(() => { const k = (e) => { if (e.code !== 'Space' && e.code !== 'Enter') return; e.preventDefault(); if (e.repeat) return; e.type === 'keydown' ? press(e) : lift() }; window.addEventListener('keydown', k); window.addEventListener('keyup', k); return () => { window.removeEventListener('keydown', k); window.removeEventListener('keyup', k) } })
  return <div className="dw-bell" data-testid="dw-bell"><b>⚠ {text}</b><span className="marks">{[0, 1, 2].map((i) => <i key={i} className={`${i === 2 ? 'long' : ''} ${got[i] == null ? '' : got[i] === (i === 2) ? 'ok' : 'bad'}`} />)}</span>
    <button type="button" className={down ? 'down' : ''} onPointerDown={press} onPointerUp={lift} onPointerLeave={lift} onContextMenu={(e) => e.preventDefault()} data-testid="dw-bell-btn"><Ico id="c_bell" size={56} />ตีตอบ</button><small>แตะสั้น · แตะสั้น · กดค้าง</small></div>
}

/** the clock that runs backwards: stop its hand at twelve three times; it turns round after each good stop */
function Clock({ text, still, wide, onDone }) {
  const [n, setN] = useState(0), [bad, setBad] = useState(false), hand = useRef(null), box = useRef(null), a = useRef(150), dir = useRef(-1), hits = useRef(0), over = useRef(false), fin = useRef(onDone), Z = wide ? 44 : 34; fin.current = onDone
  useEffect(() => { if (still) return; const t = setTimeout(() => { if (!over.current) { over.current = true; fin.current(false) } }, 11000); return () => clearTimeout(t) }, [still])
  useEffect(() => { let raf, last = performance.now(); const go = (t) => { const dt = Math.min(0.05, (t - last) / 1000); last = t; if (!over.current) a.current = (a.current + dir.current * (190 + hits.current * 32) * dt + 720) % 360; if (hand.current) hand.current.style.rotate = `${a.current}deg`; if (box.current) box.current.dataset.a = Math.round(a.current); raf = requestAnimationFrame(go) }; raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf) }, [])
  const press = (e) => {
    e.preventDefault(); if (over.current) return; const off = Math.min(a.current, 360 - a.current)
    if (off > Z) { over.current = true; setBad(true); sfx('error'); setTimeout(() => fin.current(false), 350); return }
    hits.current++; setN(hits.current); dir.current *= -1; a.current = dir.current > 0 ? Z + 14 : 360 - Z - 14; sfx(hits.current === 3 ? 'gong' : 'coin')
    if (hits.current === 3) { over.current = true; setTimeout(() => fin.current(true), 350) }
  }
  useEffect(() => { const k = (e) => { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) press(e) }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) })
  return <div className="dw-bell clock" ref={box} data-testid="dw-clock" data-z={Z}><b>⚠ {text}</b><button type="button" className={`face ${bad ? 'bad' : ''}`} onPointerDown={press} onContextMenu={(e) => e.preventDefault()} data-testid="dw-clock-btn" aria-label="หยุดเข็มที่เลข 12"><i className="zone" style={{ background: `conic-gradient(from ${-Z}deg, rgba(74,222,128,.75) ${Z * 2}deg, transparent 0)` }} /><em>12</em><i className="hand" ref={hand} /><i className="pin" /></button>
    <span className="marks">{[0, 1, 2].map((i) => <i key={i} className={i < n ? 'ok' : ''} />)}</span><small>แตะเมื่อเข็มอยู่ในแถบเขียว · 3 ครั้ง</small></div>
}
/** each boss is answered in its own way */
const Signal = (p) => (p.kind === 'BY' ? <Clock {...p} /> : <Bell {...p} />)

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
