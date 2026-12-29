/**
 * A fight where you met (owner 24 Dec 2026): no other page, the two sides stand on the map and move by themselves. The
 * V42 engine plus its LifeQuest layer still decides everything; the partner acts on its own, an order from the player is
 * its next move. "รอคำสั่ง" stops the clock at every turn instead. The bell boss is answered with its own rhythm.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Mon, Bar, standSize } from './shared'
import Hero, { Ico } from './Hero'
import Field, { halfOf } from './Field'
import { artOf } from './art'
import { step, morphs, forecast, queue } from '../../lib/dg/game'
import { layerW, FOES, HAND } from '../../lib/dg/world'
import { legal, isVoid, bare, paysFor, incoming } from '../../lib/dg/orders'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'
import { moveOf, burst, barrage } from './moves'
import { lunge, hurt, hop, revive } from '../../lib/anim'
import { banner, floatText, shake, motionOn } from '../../lib/juice'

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
/** every hit of a foe comes across the field and can be guarded · those that come running instead of shooting · how long the wind-up is (ms) */
const RUNS = ['M6', 'M9', 'heavy'], LONG = { attack: 880, M4: 880, heavy: 1200, burst: 1200, tell: 1100 }
/** the first few times on this device the line on top says what to do */
const hints = { n: null, left() { if (this.n == null) try { this.n = +localStorage.getItem('lq.dg.hints') || 0 } catch { this.n = 0 } return this.n < 8 }, used() { this.n = (this.n || 0) + 1; try { localStorage.setItem('lq.dg.hints', this.n) } catch { /* private mode */ } } }
const AT = 0.68, PERFECT = 72, GOOD = 172, FROM = 0.3, OVER = 0.8 // of a beat: when to answer · ms around it · the shot leaves · the shot is there
const STRIKE = 950

/** at, z: where on the map and how big a map pixel is · hud: element for the bars and buttons · size: the visible area */
export default function Fight({ world, g, team, ids, at, z, hud, size, stage3, book, img, wait, tough = null, sneak = false, onWait, onWin, onEnd, onTiming, phones, punch = () => {} }) {
  const { gate, prof, cast: C } = world
  const enemies = useMemo(() => ids.map((id) => C[id]), [ids, C]), enemy = enemies[0], boss = enemy.kind === 'Boss'
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e6))
  const opt = useMemo(() => { const x = layerW(g, team, prof, ids); for (const k of [tough, g.timing !== false && HAND]) if (k) { x.hp *= k.hp; x.atk *= k.atk } return { team, ids, chapter: FOES[ids[0]].ch, mode: 'story', seed, x: sneak ? { ...x, team: { ...x.team, energy: (x.team?.energy || 0) + 1 } } : x } }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const [view, setView] = useState(null), [choice, setChoice] = useState(null), [end, setEnd] = useState(null), [line, setLine] = useState('')
  const [beat, setBeat] = useState(null), [target, setTarget] = useState(0), [help, setHelp] = useState(false), [more, setMore] = useState(false), [orders, setOrders] = useState({}), [fast, setFast] = useState(false), [bell, setBell] = useState(null), [cut, setCut] = useState(null), [combo, setCombo] = useState(0), [drag, setDrag] = useState(null)
  const freeze = useRef(0), chain = useRef(0)
  const picks = useRef([]), shown = useRef(0), running = useRef(false), alive = useRef(true), flags = useRef({}), pend = useRef({})
  const timing = g.timing !== false, hand = useMemo(() => timing, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  // `hand`: with or without the timing is settled when a fight begins, the foes are as strong as that
  flags.current = { fast, timing: hand, wait, target }
  const allies = useRef([]), foe = useRef([]), stage = useRef(null), hero = useRef(null), walkA = useRef([]), walkF = useRef([]), under = useRef(null), over = useRef(null), field = useRef(null), mark = useRef(null), now = useRef(null), came = useRef(null), last = useRef(null)
  const nameOf = (k) => prof[k]?.name || k, win = useRef(null); win.current = onWin // what is won is written the moment it is won; the button only closes the scene
  const T = (ms) => (motionOn().on ? ms / (flags.current.fast ? 2.2 : 1.15) : 40)

  /* ---------- the ground: everybody inside the frame, whatever the screen ---------- */
  const half = halfOf(size.w, z), FW = half * 2 + 40, FH = 210, Y0 = 140
  const wide = (k, sha, isBoss) => Math.min(half * (isBoss ? 0.98 : 0.76), standSize(img[sha] || '', isBoss ? 1.6 : ['V', 'VI', 'VI+'].includes(prof[k]?.stage) ? 1.25 : 1.12))
  const homeA = (i) => [[-half * 0.3, 8], [-half * 0.66, -26], [-half * 0.34, -46]][i] || [-half * 0.66, 34], homeF = (i, n) => (n > 1 ? [[half * 0.46, -26], [half * 0.62, 26]][i] : [half * 0.54, 4])
  /** where somebody is on the ground, in map pixels: x, y of the feet, height */
  const pos = (el) => { const c = over.current?.getBoundingClientRect(), r = el?.getBoundingClientRect(); if (!c?.width || !r) return { x: FW / 2, y: Y0, h: 50 }; const k = c.width / FW; return { x: (r.left + r.width / 2 - c.left) / k, y: (r.bottom - c.top) / k - 3, h: (r.height / k) * 0.84, w: (r.width / k) * 0.84 } }
  const mid = (p) => ({ x: p.x, y: p.y - p.h * 0.42 })
  useEffect(() => { const f = new Field(under.current, over.current, FW, FH, Y0); field.current = f; enemies.forEach((e) => f.warm(moveOf(prof[e.key]).color)); f.warm(moveOf(prof[team[0].key]).color) }, [FW]) // eslint-disable-line react-hooks/exhaustive-deps

  const playFrame = useCallback(async (f) => {
    const { events: ev, state, before } = f, mine = state.who !== 'foe', has = (k) => ev.some((e) => e[1] === k), F = field.current
    const move = ev.find((e) => ['normal', 'special', 'ultimate', 'guard'].includes(e[1])), tamer = ev.find((e) => e[1] === 'T'), hits = ev.filter((e) => e[1] === 'hit'), crit = has('critical')
    const srcList = mine ? before.team : before.targets, dstOld = mine ? before.targets : before.team, dstNew = mine ? state.targets : state.team
    const actorKey = move?.[2] || hits[0]?.[2], ai = Math.max(0, srcList.findIndex((x) => x[0] === actorKey && x[1] > 0))
    const me = tamer ? hero.current : (mine ? allies : foe).current[ai], targets = (mine ? foe : allies).current
    const struck = dstNew.map((x, i) => ({ i, lost: (dstOld[i]?.[1] ?? 0) - x[1], dead: x[1] <= 0 && (dstOld[i]?.[1] ?? 0) > 0 }))
    const mv = moveOf(prof[actorKey]), S0 = 74 * z, here = mine ? null : came.current; if (!mine) came.current = null // the answer to this attack was already given on the field
    /** pic: how the blow looks; the numbers and the bodies move with it */
    const land = (power, { own = false } = {}) => {
      setView(state)
      if (here?.q === 'perfect') { const a = pos(targets[struck.find((d) => d.lost > 0)?.i ?? 0]), b = pos(foe.current[ai]); if (!here.body) { const s = F.shot(mv.kind, { x: here.x, y: here.y }, mid(b), 1.2); s.auto = 0.24; s.arc = 4; s.done = () => { F.hit(b, mv.kind, mv.color, { own: true }); hurt(foe.current[ai], { dir: 1, power: 1.3 }); sfx('clash') } } else { hurt(foe.current[ai], { dir: 1, power: 1.8 }); F.crumbs('rock', a.x + a.w / 2, a.y - a.h / 2, 10, a.y) } }
      struck.forEach((d) => {
        const el = targets[d.i], n = Math.max(0, d.lost); if (!n) return; const p = pos(el), soft = here?.q === 'perfect' || here?.q === 'good'
        if (soft) { if (d.i !== (here.aim ?? 0)) F.crumbs(mv.kind, p.x, p.y - p.h * 0.4, 6, p.y) } else F.hit(p, mv.kind, mv.color, { crit, big: power > 1.5, own: own || mv.kind === 'claw' })
        hurt(el, { dir: mine ? 1 : -1, power: soft ? 0.5 : Math.min(2.2, power * 1.35) }); floatText(el, `${n}${crit ? '!' : ''}`, { color: mine ? '#fde047' : soft ? '#bae6fd' : '#fca5a5', crit, size: Math.round((power > 1.5 ? 40 : crit ? 32 : soft ? 19 : 25) * (z > 1.5 ? 1.15 : 1)), dy: 70 })
        if (d.dead) { sfx('kill'); punch(1.16, 700); fx.dissolve(el.querySelector('img') || el, { dir: mine ? 1 : -1, gap: 5, keep: true }); el.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 170, fill: 'forwards' }) }
      })
      if (struck.some((d) => d.lost > 0)) { freeze.current = performance.now() + (power > 1.5 ? 190 : crit ? 130 : 80); punch(power > 1.5 ? 1.2 : crit ? 1.12 : 1.05, power > 1.5 ? 620 : 300); shake(hud, power > 1.5 ? 2 : crit ? 1.2 : 0.55); if (mine) { chain.current += Math.max(1, hits.length); setCombo(chain.current) } else if (!here || here.q === 'miss') { chain.current = 0; setCombo(0) } }
      if (hits.length && here?.q !== 'perfect') sfx(crit ? 'crit' : mine ? 'hit' : here?.q === 'good' ? 'block' : 'hurt')
    }
    const after = async () => {
      if (has('break')) { const k = ev.find((e) => e[1] === 'break')[2], el = foe.current[Math.max(0, state.targets.findIndex((x) => x[0] === k))]; sfx('snap'); sfx('rumble'); shake(hud, 1.6); F.plates(pos(el)); banner('เกราะแตก!', { sub: 'หยุดนิ่ง 2 จังหวะ รับดาเมจ ×1.3', tone: 'gold', at: hud, ms: 900 }); await nap(T(560)) }
      if (has('last')) { sfx('heal'); banner('ยังไม่ล้ม!', { tone: 'blue', at: hud, ms: 800 }); await nap(T(500)) }
      if (has('swap')) { allies.current.forEach(revive); sfx('whoosh'); await nap(T(250)) }
    }
    if (tamer) {
      const k = tamer[2]
      setLine({ counter: 'ตอบสัญญาณสำเร็จ ตั้งโล่กันคลื่นแล้ว', feed: 'ส่งแรงให้คู่หู พลังงาน +1 · Link +1', heal: 'ฟื้น HP ทั้งทีม 22%', form: 'วิวัฒนาการ!', jogress: 'JOGRESS!', swap: 'สลับตัว!' }[k] || '')
      if (k === 'counter') { sfx('shield'); allies.current.forEach((el) => { if (!el) return; const p = pos(el); F.shield(p.x + p.w * 0.4, p.y - p.h * 0.45, 1.1, 1, false) }); banner('อ่านออก!', { sub: 'คลื่นถัดไปจะเบาลง', tone: 'blue', at: hud, ms: 800 }) }
      else if (k === 'heal') { sfx('heal'); allies.current.forEach((el) => el && fx.heal(el)) }
      else if (k === 'feed') { sfx('magic'); const a = pos(hero.current?.querySelector('.dw-hero')), low = state.team.findIndex((x, i) => x[3] > before.team[i]?.[3]), b = allies.current[low < 0 ? 0 : low]; if (b) { const s = F.shot('light', mid(a), mid(pos(b)), 0.7); s.auto = 0.26; s.arc = 26 } }
      else if (k === 'form') {
        const i = Math.max(0, state.team.findIndex((x, j) => x[0] !== before.team[j]?.[0])), el = allies.current[i], from = artOf(book.art(before.team[i][0])), to = artOf(book.art(state.team[i][0])), nm = nameOf(state.team[i][0]), c = moveOf(prof[state.team[i][0]]).color
        sfx('ult'); punch(1.16, 2500); setCut({ evo: true, k: Math.random() }); const p = pos(el), S = (key) => wide(key, book.art(key)) * (i ? 0.85 : 1)
        await new Promise((ok) => { const t = setTimeout(ok, 3200); F.evolve(p, from, to, [S(before.team[i][0]), S(state.team[i][0])], c, () => { el.style.visibility = 'hidden' }, () => { clearTimeout(t); ok() }); setTimeout(() => sfx('levelup'), T(1050)) })
        const was = el.querySelector('img')?.src; setView(state); for (let n = 0; n < 16 && el.querySelector('img')?.src === was; n++) await nap(30); F.evoOver(); el.style.visibility = ''; setCut(null); hop(el, { h: 26 }); sfx('roar'); setTimeout(() => { sfx('boom'); shake(hud, 1.8); const q = pos(el); F.mark('rock', q.x, q.y, 104); F.crumbs('rock', q.x, q.y, 22, q.y + 8, 190); foe.current.forEach((x) => x && hurt(x, { dir: 1, power: 0.7 })) }, 260); banner(nm, { sub: 'วิวัฒนาการ 3 จังหวะ', at: hud, ms: 1200 }); await nap(T(1000)); return
      }
      else if (k === 'jogress') { banner('JOGRESS', { sub: 'ประสานพลัง', tone: 'purple', at: hud, ms: 1000 }); sfx('roar'); allies.current.forEach((el) => el && hop(el, { h: 24 })); await nap(T(600)); shake(hud, 1.6) }
      land(1.4); await nap(T(k === 'feed' ? 380 : 650)); await after(); return
    }
    if (has('recover')) { setView(state); setLine(`${nameOf(ev.find((e) => e[1] === 'recover')[2])} กำลังตั้งหลัก`); await nap(T(420)); return }
    if (has('blocked')) { setLine('โล่รับคลื่นไว้ได้'); sfx('block'); allies.current.forEach((el) => { if (!el) return; const p = pos(el); F.shield(p.x + p.w * 0.45, p.y - p.h * 0.45, 1.2) }); shake(hud, 0.6); land(0.8); await nap(T(750)); await after(); return }
    if (has('burst')) {
      if (has('signature')) banner(gate.bossRule27(enemy.id)?.name || 'ท่าเฉพาะตัว', { tone: 'red', at: hud, ms: 1000 })
      setLine(`${nameOf(enemy.key)} ปล่อยคลื่นเต็มแรง`); sfx('roar'); if (!here) { hop(foe.current[0], { h: 24 }); await nap(T(380)) } allies.current.forEach((el, i) => el && setTimeout(() => burst(el, moveOf(prof[enemy.key]), S0 * 1.7), i * 70)); sfx('boom'); land(1.8, { own: true }); await nap(T(800)); await after(); return
    }
    const pat = !mine && ev.find((e) => /^M\d+$/.test(e[1]))
    if (pat) { setLine(`${nameOf(pat[2])} · ${INTENT[pat[1]]?.[1] || ''}`); if (!hits.length) { const el = foe.current[Math.max(0, state.targets.findIndex((x) => x[0] === pat[2]))]; sfx(pat[1] === 'M7' ? 'strain' : 'shield'); hop(el, { h: 10 }); if (pat[1] === 'M2' || pat[1] === 'M7') { const p = pos(el); F.shield(p.x - p.w * 0.4, p.y - p.h * 0.45, 0.9, -1, false) } setView(state); await nap(T(520)); return } }
    if (!move && !hits.length) { setView(state); await after(); await nap(T(120)); return }
    const kind = move?.[1] || 'normal'
    if (kind === 'guard') { setLine(`${nameOf(actorKey)} ตั้งรับ พลังงาน +2`); sfx('shield'); const p = pos(me); F.shield(p.x + (mine ? 1 : -1) * p.w * 0.42, p.y - p.h * 0.45, 1, mine ? 1 : -1, false); setView(state); await nap(T(420)); return }
    if (!pat) setLine(`${nameOf(actorKey)} · ${kind === 'normal' ? 'โจมตี' : short(move[3])}${crit ? ' · คริติคอล!' : has('graze') ? ' · เฉี่ยว' : ''}`)
    if (here) { land(kind === 'ultimate' ? 1.6 : kind === 'special' || pat ? 1.15 : 0.9); await nap(T(here.q === 'perfect' ? 420 : 340)); if (has('tell')) { sfx('strain'); setLine(enemy.tell); await nap(T(260)) } await after(); return }
    const to = targets[struck.find((d) => d.lost > 0)?.i ?? 0]
    const dodge = () => { if (has('graze') && to) { to.animate?.([{ translate: '0 0' }, { translate: `${mine ? 26 : -26}px -14px` }, { translate: '0 0' }], { duration: T(260), easing: 'ease-out' }); sfx('whoosh') } }
    if (kind === 'normal' || !motionOn().full) await new Promise((r) => { sfx('dash'); lunge(me, to, { reach: 0.84, ms: 430, onHit: () => { dodge(); land(0.9) } }).then(r); setTimeout(r, T(560)) })
    else if (kind === 'ultimate') {
      const sha = mine ? book.art(actorKey) : enemies.find((e) => e.key === actorKey)?.sha256
      setCut({ sha, name: short(move[3]), who: nameOf(actorKey), color: mv.color, mine, k: Math.random() }); sfx('ult'); await nap(T(880)); setCut(null)
      const s = F.shot(mv.kind, mid(pos(me)), mid(pos(to)), 2.4); s.auto = T(230) / 1000; s.arc = 4; await nap(T(230)); await barrage(to, mv, S0 * 1.25, T, () => land(1.8, { own: true })); await nap(T(320))
    }
    else { sfx('magic'); hop(me, { h: 22 }); await nap(T(280)); const s = F.shot(mv.kind, mid(pos(me)), mid(pos(to)), 1.4); s.auto = T(250) / 1000; s.arc = 22; await nap(T(250)); sfx(mv.sound); burst(to, mv, S0 * 1.55, { flip: !mine }); dodge(); land(1.25, { own: true }); await nap(T(160)) }
    if (has('tell')) { sfx('strain'); setLine(enemy.tell); await nap(T(260)) }
    await nap(T(300)); await after()
  }, [enemy, gate, prof, FW]) // eslint-disable-line react-hooks/exhaustive-deps

  /** one word for the partner (A) and one for himself (T) can wait at the same time */
  const give = (t, o = null) => { pend.current = t ? { ...pend.current, [t]: o } : {}; setOrders(pend.current) }
  /** can the partner pay for a move now? */
  const pays = (s, move) => paysFor(s, move, prof)
  const advance = useCallback(async (pick) => {
    if (running.current) return
    running.current = true; setChoice(null); setBeat(null); setBell(null)
    if (pick !== undefined) picks.current.push(pick)
    for (;;) {
      let r; try { r = step(gate, opt, picks.current, shown.current) } catch (e) { // the engine refused a word: the fight goes on without it
        const i = picks.current.length - 1; if (i < 0 || picks.current[i] == null) { running.current = false; throw e } picks.current[i] = null; give(); continue }
      shown.current = r.shown
      for (const f of r.frames) { if (!alive.current) return; await playFrame(f) }
      if (!alive.current) return
      if (r.result) { if (r.result.won) win.current?.(); setEnd(r.result); give(); sfx(r.result.won ? 'win' : 'fail'); if (r.result.won) allies.current.forEach((el) => hop(el, { n: 2 })); break }
      if (r.frames.length) last.current = r.frames.at(-1).state; else if (r.choice.who !== 'foe') last.current = r.choice
      const s = r.choice, { A, T: mine } = pend.current, F = flags.current; setView(s)
      if (s.who === 'foe') {
        const how = incoming(last.current, s)
        if (!F.timing) { picks.current.push(null); continue }
        setBeat({ kind: 'parry', how, foe: s.actor, ally: s.aim, n: picks.current.length }); break
      }
      if (s.who === 'T') {
        if (s.charged) { setBell({ n: picks.current.length }); setChoice(s); break }
        if (mine && isVoid(s, mine)) give('T')
        else if (mine && legal(s, mine)) { give('T'); picks.current.push(bare(mine)); continue }
        if (F.wait) { setChoice(s); break }
        picks.current.push(null); continue
      }
      const tg = s.targets[F.target]?.[1] > 0 ? F.target : s.targets.findIndex((x) => x[1] > 0); if (tg !== F.target) setTarget(tg)
      if (s.actor === 0) {
        const set = A && pays(s, A.move) ? A : null // not enough energy yet: the partner builds it up and the order stays
        if (set?.move === 'guard') { give('A'); picks.current.push({ move: 'guard' }); continue }
        if (F.wait) { if (set) { give('A'); picks.current.push({ move: set.move, target: tg, q: 'good' }); continue } setChoice(s); break }
        if (F.timing) { setBeat({ kind: 'strike', foe: tg, set: set?.move || null, s, n: picks.current.length }); break }
        if (set) { give('A'); picks.current.push({ move: set.move, target: tg }); continue }
      } // the helpers always act on their own
      picks.current.push(null)
    }
    running.current = false
  }, [gate, opt, playFrame]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { alive.current = true; return () => { alive.current = false; running.current = false } }, [])
  useEffect(() => {
    picks.current = []; shown.current = 0; running.current = false; came.current = null; last.current = null; setEnd(null); setChoice(null); setView(null); setCut(null); setCombo(0); chain.current = 0; setBeat(null); setBell(null); setTarget(0); give()
    ;[...allies.current, ...foe.current].forEach(revive)
    setLine(enemy.intro || ''); sfx(boss ? 'roar' : 'strain')
    if (sneak) setTimeout(() => { banner('AMBUSH!', { sub: 'เข้าถึงตัวก่อน เริ่มด้วยพลังงาน +1', tone: 'gold', at: hud, ms: 900 }); hurt(foe.current[0], { dir: 1, power: 1.4 }) }, 260)
    const t = setTimeout(() => advance(), sneak ? 1100 : 800)
    return () => clearTimeout(t)
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!wait && choice && !bell) advance(null) }, [wait]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- one beat: the foe winds up and comes, or the partner waits for the word ---------- */
  useEffect(() => { if (!beat) { now.current = null; return } now.current = { ...beat, t0: performance.now(), ms: beat.kind === 'strike' ? STRIKE : LONG[beat.how] || 960, t: 0, body: beat.kind === 'parry' && motionOn().on && (RUNS.includes(beat.how) || (['attack', 'M1', 'M4'].includes(beat.how) && (moveOf(prof[enemies[beat.foe].key]).kind === 'claw' || beat.n % 3 === 0))) } }, [beat]) // eslint-disable-line react-hooks/exhaustive-deps
  const settle = (B) => { const F = field.current; F.spot = F.aim = null; F.dirty = true; if (B.shot) B.shot.gone = true; const a = allies.current[0], f = foe.current[B.foe]; if (B.kind === 'strike' && a) a.style.scale = ''; if (B.kind === 'parry' && f) { const at0 = f.style.translate || '0 0'; f.style.scale = ''; f.style.translate = ''; if (B.body && motionOn().full) f.animate?.([{ translate: at0 }, { translate: '0 0' }], { duration: T(320), easing: 'ease-out' }) } }
  const grade = (B) => { const d = Math.abs(B.t - AT) * B.ms, W = phones && B.kind === 'parry' ? 1.5 : 1; return d <= PERFECT * W ? 'perfect' : d <= GOOD * W ? 'good' : 'miss' }
  const say = (el, q) => { if (el && q) floatText(el, { perfect: 'PERFECT!', good: 'GOOD', miss: 'MISS' }[q], { color: { perfect: '#fde047', good: '#bbf7d0', miss: '#fca5a5' }[q], size: q === 'perfect' ? 24 : 17, dy: 128 }) }
  /** the beat is over. q = how well, null = nothing was done */
  const over1 = (q, move) => {
    const B = now.current; if (!B || B.over) return; B.over = true; now.current = null
    if (q && q !== 'miss') hints.used()
    if (B.kind === 'parry') {
      const a = allies.current[B.ally], p = pos(a), out = q || (TELLS.includes(B.how) ? 'miss' : 'auto'); came.current = { q: q || 'miss', body: B.body, aim: B.ally, x: p.x + p.w * 0.5, y: p.y - p.h * 0.45 }
      if (q === 'perfect' || q === 'good') { field.current.shield(p.x + p.w * 0.46, p.y - p.h * 0.45, q === 'perfect' ? 1.25 : 1); sfx(q === 'perfect' ? 'perfect' : 'block'); if (q === 'perfect') { freeze.current = performance.now() + 90; shake(hud, 0.8) } }
      if (q) say(a, q); settle(B); advance({ parry: out })
    } else {
      const mv = move || B.set, ok = mv && pays(B.s, mv); if (ok && q) { say(allies.current[0], q); sfx(q === 'perfect' ? 'perfect' : q === 'good' ? 'tap' : 'error') } settle(B); if (ok) give('A')
      advance(ok ? (mv === 'guard' ? { move: 'guard' } : { move: mv, target: flags.current.target, ...(q ? { q } : {}) }) : null)
    }
  }
  const answer = () => { const B = now.current; if (!B || B.kind !== 'parry' || B.done || B.t < 0.12) return; const q = grade(B); if (q === 'miss' && B.t < AT) { B.done = 'miss'; sfx('error'); return } over1(q) } // too early: the shield is down again when it comes
  const loop = useRef(null); loop.current = (t) => {
    const F = field.current, B = now.current; F?.tick(t); if (!B || !F) return; B.t = (t - B.t0) / B.ms; const el = mark.current; if (el) { el.dataset.t = B.t.toFixed(3); el.dataset.kind = B.kind }
    if (B.kind === 'parry') {
      const f = foe.current[B.foe], a = allies.current[B.ally]; if (!f || !a) return over1(null); B.a ??= pos(a); B.f ??= pos(f); const p = B.a, near = p.x + p.w * 0.5, W = Math.min(1, B.t / FROM), u = Math.max(0, (B.t - FROM) / (OVER - FROM)), hit = (AT - FROM) / (OVER - FROM), from = B.body ? B.f.x - B.f.w * 0.4 : B.f.x - B.f.w * 0.3, X = near + (from - near) * (1 - u / hit) // on the chalk line at AT
      F.spot = { x: near, y: p.y - 4, hot: Math.abs(B.t - AT) * B.ms <= PERFECT }; if (!B.snd && B.t > FROM) { B.snd = 1; sfx(B.body ? 'dash' : 'whoosh') } if (!B.pre) { B.pre = 1; sfx('strain') }
      if (motionOn().on) { f.style.scale = B.t < FROM ? `${1 + W * 0.1} ${1 - W * 0.13}` : '1 1'; const back = Math.sin(W * Math.PI * 0.5) * Math.max(0, Math.min(11, FW - 22 - B.f.x - B.f.w / 2)) * z; f.style.translate = B.t < FROM ? `${back}px 0` : B.body ? `${Math.min(back, (X - from) * z)}px ${-Math.abs(Math.sin(u * 9)) * 5 * z}px` : '0 0' }
      if (!B.body) { if (B.t > FROM && !B.shot) { B.shot = F.shot(moveOf(prof[enemies[B.foe].key]).kind, { x: from, y: B.f.y - B.f.h * 0.45 }, { x: p.x, y: p.y - p.h * 0.45 }, B.how === 'heavy' || B.how === 'burst' ? 2.2 : B.how === 'tell' ? 1.8 : 1.25); B.shot.arc = 8 } if (B.shot) { const q = B.shot; q.u = Math.min(1, (X - q.a.x) / (q.b.x - q.a.x || 1)) } }
      if (B.t >= OVER) over1(B.done || null)
    } else {
      const f = foe.current[flags.current.target]; if (!f) return over1(null); const p = pos(f); F.aim = { x: p.x, y: p.y, w: p.w, h: p.h, k: B.t < AT ? 1 + (1 - B.t / AT) * 0.95 : 1 + Math.sin((B.t - AT) * 20) * 0.03, hot: Math.abs(B.t - AT) * B.ms <= PERFECT }
      const a = allies.current[0]; if (a && motionOn().on) a.style.scale = `${1 + Math.min(1, B.t / AT) * 0.07} ${1 - Math.min(1, B.t / AT) * 0.1}`; if (B.t >= 1) over1(null)
    }
  }
  // both sides keep moving: short hops around their place; they stand while something comes or lands
  useEffect(() => {
    fx.loadSheet(); const full = motionOn().full
    const U = new Map(); let raf, last = performance.now()
    const go = (t) => {
      const dt = Math.min(50, t - last); last = t; loop.current?.(t)
      if (full && t > freeze.current && !now.current) for (const [side, list] of [['a', walkA.current], ['f', walkF.current]]) list.forEach((el, i) => {
        if (!el) return; const k = side + i, u = U.get(k) || { x: 0, y: 0, fx: 0, fy: 0, tx: 0, ty: 0, p: 1, wait: 300 + Math.random() * 700 }; U.set(k, u); const room = Math.max(4, Math.min(20, half - Math.abs((side === 'a' ? homeA(i) : homeF(i, ids.length))[0]) - el.offsetWidth / z / 2 - 3)) * z
        if (u.p >= 1) { u.wait -= dt; if (u.wait <= 0) { u.fx = u.x; u.fy = u.y; u.tx = (Math.random() - 0.5) * 2 * room; u.ty = (Math.random() - 0.5) * 20 * z; u.p = 0; u.wait = 420 + Math.random() * 1100 } } else { u.p = Math.min(1, u.p + dt / 300); u.x = u.fx + (u.tx - u.fx) * u.p; u.y = u.fy + (u.ty - u.fy) * u.p; if (u.p >= 1) { const r = el.getBoundingClientRect(); if (r.width || r.height || r.left) fx.smoke({ x: r.left + r.width / 2, y: r.bottom - 3 }, { n: 2, r: 4, life: 380, spread: 24, alpha: 0.4, rise: 8, color: '#d8cfa8' }) } }
        const h = Math.sin(u.p * Math.PI) * 11 * z; el.style.transform = `translate(${u.x.toFixed(1)}px, ${(u.y - h).toFixed(1)}px) scale(${u.p < 1 ? '.96, 1.05' : '1, 1'})`
      })
      raf = requestAnimationFrame(go)
    }
    raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf)
  }, [z, half]) // eslint-disable-line react-hooks/exhaustive-deps
  // won: a small fight closes by itself; what it leaves falls on the ground where it stood
  useEffect(() => { if (!end?.won || boss) return; const t = setTimeout(() => onEnd(true), motionOn().on ? 1000 : 500); return () => clearTimeout(t) }, [end]) // eslint-disable-line react-hooks/exhaustive-deps

  const X = view?.x, tm = view?.team || team.slice(0, 3).map((u) => [u.key, 1, 1, 2]), tg = view?.targets || enemies.map((e) => [e.key, 1, 1])
  const orderQ = useMemo(() => (X ? queue(X, 5) : []), [X])
  const me = X?.team[0], pf = prof[tm[0][0]], en = tm[0][3], f0 = X?.foes[target] || X?.foes[0], link = view?.link ?? 2
  /** the word to the partner or to himself. In the opening it is done at once and its moment counts; otherwise it is kept for the next turn */
  const send = (o, tgt = target) => {
    if (end) return
    if (o.t === 'A' && tgt !== target) { setTarget(tgt); flags.current.target = tgt }
    const B = now.current
    if (o.t === 'A' && B?.kind === 'strike') { if (!pays(B.s, o.move)) { sfx('error'); floatText(allies.current[0], `ต้องมีพลัง ${-pf[o.move].energy}`, { color: '#fca5a5', size: 15 }); return } hero.current?.animate?.([{ translate: '0 0' }, { translate: '8px -3px' }, { translate: '0 0' }], { duration: 220 }); return over1(grade(B), o.move) }
    sfx('tap')
    if (choice && !bell) { const mine = (choice.who === 'T') === (o.t === 'T'); if (mine && (o.t === 'T' ? legal(choice, o) : pays(choice, o.move))) { advance(o.t === 'A' && o.move !== 'guard' ? { ...bare(o), target: tgt, q: 'good' } : bare(o)); return } if (mine && o.t === 'A') { sfx('error'); floatText(allies.current[0], `ต้องมีพลัง ${-pf[o.move].energy}`, { color: '#fca5a5', size: 15 }); return } }
    const was = pend.current[o.t]; give(o.t, was && was.move === o.move && was.key === o.key && was.reserve === o.reserve && tgt === target ? null : o)
  }
  /** GUARD: the shield against what is coming; with nothing coming it is an order like the others */
  const guard = () => { if (now.current?.kind === 'parry') answer(); else send({ t: 'A', move: 'guard' }) }
  const keys = useRef(null); keys.current = (e) => {
    if (e.repeat || help || bell || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '')) return; const m = { Digit1: 'normal', Digit2: 'special', Digit3: 'ultimate' }[e.code], B = now.current
    if (e.code === 'Space' || e.code === 'Enter') { if (end) return; e.preventDefault(); document.activeElement?.blur?.(); if (B?.kind === 'strike') return B.set ? over1(grade(B), B.set) : send({ t: 'A', move: pays(B.s, 'special') ? 'special' : 'normal' }); guard() } else if (m) { e.preventDefault(); send({ t: 'A', move: m }) } else if (e.code === 'KeyQ' && link >= 2) send({ t: 'T', move: 'heal' })
  }
  useEffect(() => { const k = (e) => keys.current(e); const u = (e) => { if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '')) e.preventDefault() }; window.addEventListener('keydown', k); window.addEventListener('keyup', u); return () => { window.removeEventListener('keydown', k); window.removeEventListener('keyup', u) } }, []) // a button that was clicked before must not be pressed again by the space bar

  /* ---------- dragging a move onto the field ---------- */
  const hold = useRef(null)
  const down = (e, k) => { if (end) return; e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); hold.current = { k, x: e.clientX, y: e.clientY, id: e.pointerId, far: false } }
  const pull = (e) => { const h = hold.current; if (!h || h.id !== e.pointerId) return; if (!h.far && Math.hypot(e.clientX - h.x, e.clientY - h.y) < 14) return; h.far = true; const r = hud.getBoundingClientRect(), c = over.current.getBoundingClientRect(), q = c.width / FW, i = nearest(e); field.current.lane = { a: mid(pos(allies.current[0])), b: { x: (e.clientX - c.left) / q, y: (e.clientY - c.top) / q }, c: moveOf(pf).color }; field.current.dirty = true; if (i !== flags.current.target) { flags.current.target = i; setTarget(i) } setDrag({ k: h.k, x: e.clientX - r.left, y: e.clientY - r.top }) }
  const nearest = (e) => { let b = flags.current.target, d = 1e9; tg.forEach((x, i) => { if (x[1] <= 0) return; const r = foe.current[i]?.getBoundingClientRect(); if (!r) return; const n = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); if (n < d) { d = n; b = i } }); return b }
  const drop = (e, k) => { const h = hold.current; if (!h || h.id !== e.pointerId) return; hold.current = null; field.current.lane = null; field.current.dirty = true; setDrag(null); if (e.type === 'pointercancel') return; send({ t: 'A', move: k }, h.far ? nearest(e) : target) }

  const evo = me && tm[0][1] > 0 && !me.used && !me.ttl ? morphs({ ...team[view.slots[0]], key: tm[0][0] }, prof).filter((k) => me.cap + Math.max(me.cost, prof[k].cost) <= 25).map((k) => ({ k, price: pf.stage === 'IV' ? 1 : 2 })) : []
  const bench = (view?.bench || []).map((x, j) => ({ x, j })).filter(({ x }) => x[1] > 0)
  const btn = (k, th, key) => { const mv = pf[k], c = me && f0 ? forecast(me, f0, pf, k) : null, need = Math.max(0, -mv.energy - en), on = orders.A?.move === k; return (
    <button key={k} type="button" className={`dw-ord ${k} ${on ? 'on' : ''} ${need ? 'need' : ''} ${c?.lit.some((t) => !/เรา|บัง/.test(t)) ? 'lit' : ''}`} onPointerDown={(e) => down(e, k)} onPointerMove={pull} onPointerUp={(e) => drop(e, k)} onPointerCancel={(e) => drop(e, k)} onClick={(e) => { if (e.detail === 0) send({ t: 'A', move: k }) }} onContextMenu={(e) => e.preventDefault()} data-testid={`dg-${k}`}>
      <b>{th || short(mv.name)}</b><span>{c ? `~${c.dmg}` : ''} {c?.af > 1 ? <i className="up">▲</i> : c?.af < 1 ? <i className="down">▼</i> : null}</span><small aria-label={mv.energy > 0 ? `ได้พลังงาน ${mv.energy}` : `ใช้พลังงาน ${-mv.energy}`}>{mv.energy > 0 ? <em>⚡+{mv.energy}</em> : Array.from({ length: -mv.energy }, (_, i) => <i key={i} className={`pip ${i < en ? 'on' : ''}`} />)}</small><kbd>{key}</kbd></button>) }
  const tags = (v) => <span className="dg-tags">{v && <>{Object.entries(v.st).map(([k, n]) => <i key={k} title={STATUS[k]?.[1]}>{STATUS[k]?.[0]}{n}</i>)}{v.mark && <i>👁️</i>}{v.ward > 0 && <i className="ward">🛡{v.ward}</i>}{v.block && <i>⛨</i>}</>}</span>
  const px = ([x, y]) => ({ left: x * z, top: y * z }), sheet = { width: FW * z, height: FH * z, left: (-FW / 2) * z, top: -Y0 * z }, coming = beat?.kind === 'parry', open = beat?.kind === 'strike'
  return <>
    <div className="dw-arena" ref={stage} style={{ left: at.x * z, top: at.y * z }} data-testid="dw-fight" data-boss={boss ? 1 : 0} data-half={half}>
      <canvas ref={under} className="dw-field" style={sheet} aria-hidden="true" />
      {cut && <i className="dw-ultdark" aria-hidden="true" />}
      <span ref={hero} className="dw-u" style={px([-half + 21, 26])}><Hero look={g.w.look} stage={stage3} size={64 * z} act={orders.A || orders.T || open || drag ? 'atk' : 'idle'} /></span>
      {tm.map((x, i) => <span key={i} className={`dw-u ${choice?.who === 'ally' && choice.actor === i ? 'turn' : ''} ${cut?.evo ? 'front' : ''}`} style={px(homeA(i))}><span ref={(e) => { walkA.current[i] = e }}><Mon innerRef={(e) => { allies.current[i] = e }} sha={book.art(x[0])} img={img} size={wide(x[0], book.art(x[0])) * (i ? 0.85 : 1) * z} right /></span></span>)}
      {tg.map((x, i) => { const v = X?.foes[i], it = v && INTENT[v.intent]; return <button key={i} type="button" className={`dw-u foe ${tg.length > 1 && target === i ? 'aim' : ''}`} style={px(homeF(i, tg.length))} onClick={() => x[1] > 0 && setTarget(i)} data-testid="dg-foe" aria-label={nameOf(x[0])}>
        <span className="dw-tag">{it && x[1] > 0 && !coming && !cut && <em className={`dg-intent ${v.intent}`} data-testid="dg-intent">{it[0]} {it[1]}</em>}</span>
        <span ref={(e) => { walkF.current[i] = e }}><Mon innerRef={(e) => { foe.current[i] = e }} sha={enemies[i]?.sha256} img={img} size={wide(x[0], enemies[i]?.sha256, boss) * z} /></span></button> })}
      <canvas ref={over} className="dw-field" style={sheet} aria-hidden="true" />
    </div>
    {createPortal(<div className={`dw-fhud ${coming ? 'coming' : ''}`} data-testid="dg-battle" onPointerDown={(e) => { if (coming && !e.target.closest('button')) { e.preventDefault(); answer() } }}>
      {beat && <i ref={mark} hidden data-testid="dg-timing" data-kind={beat.kind} data-t="0" />}
      {cut && !cut.evo && <div key={cut.k} className={`dw-cut ${cut.mine ? '' : 'foe'}`} style={{ '--c': cut.color }} aria-hidden="true"><i className="lines" /><span><Mon sha={cut.sha} img={img} size={Math.min(230, size.h * 0.3)} right={cut.mine} still /></span><b><small>{cut.who}</small>{cut.name}</b></div>}
      {combo > 1 && <div key={combo} className="dw-combo" data-testid="dw-combo"><b>{combo}</b> HIT</div>}
      {drag && <span className="dw-drag" style={{ left: drag.x, top: drag.y }} aria-hidden="true">{drag.k === 'normal' ? 'โจมตี' : short(pf[drag.k].name)}</span>}
      <div className="dw-ftop">{tg.map((x, i) => { const v = X?.foes[i]; return <div key={i} className={`dw-fbar ${tg.length > 1 && target === i ? 'aim' : ''}`} onClick={() => x[1] > 0 && setTarget(i)}><small><b>{nameOf(x[0])}</b>{boss && <b className="dg-tag">BOSS</b>} <i style={{ color: ELEMENT[prof[x[0]]?.element] }}>{prof[x[0]]?.element}</i> <span data-testid="dg-foe-hp">{x[1]}/{x[2]}</span></small><Bar v={x[1]} max={x[2]} color="#f87171" h={11} />{v?.poiseMax ? <Bar v={v.broken ? v.poiseMax : v.poise} max={v.poiseMax} color={v.broken ? '#fde047' : '#e2e8f0'} h={5} /> : null}{tags(v)}</div> })}
        <div className="dw-fline"><p className="dg-lineout" data-testid="dg-line">{beat && hints.left() ? (beat.kind === 'parry' ? 'กด GUARD ตอนมันถึงเส้นขาว' : 'ปัดท่าใส่ศัตรูตอนกรอบหดพอดีตัว') : line}</p><div className="dg-order" data-testid="dg-order">{orderQ.map((o, i) => <span key={i} className={`${o.who} ${i ? '' : 'first'}`}>{o.who === 'T' ? <Hero look={g.w.look} stage={stage3} size={24} still /> : <Mon sha={o.who === 'ally' ? book.art(tm[o.i][0]) : enemies[o.i]?.sha256} img={img} size={24} right={o.who === 'ally'} still />}</span>)}</div></div></div>
      {bell && <Signal key={bell.n} kind={enemy.id} text={enemy.tell} still={wait} wide={phones} onDone={(ok) => { if (ok) banner('ตอบถูกจังหวะ!', { tone: 'blue', at: hud, ms: 800 }); else { sfx('error'); banner('จังหวะไม่ตรง', { tone: 'red', at: hud, ms: 700 }) } advance({ move: ok ? 'counter' : 'feed' }) }} />}
      <div className="dw-fbot">
        <div className="dw-mine">{tm.map((x, i) => <div key={i} className={i ? 'help' : ''}><small><b>{nameOf(x[0])}</b> {x[1]}/{x[2]}</small><Bar v={x[1]} max={x[2]} h={i ? 6 : 10} />{!i && <span className="dw-en" title="พลังงาน">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= x[3] ? 'on' : ''} />)}</span>}{!i && tags(me)}</div>)}
          {!end && <span className="dw-quick"><span className="dg-link" title="Link: แรงผูกพันที่ใช้สั่งการ">Link <b>{link}</b></span>
            <button type="button" className={`dg-chip ${orders.T?.move === 'heal' ? 'on' : ''}`} disabled={link < 2} onClick={() => send({ t: 'T', move: 'heal' })} data-testid="dg-heal" aria-label="รักษา ใช้ Link 2">💚<small>2</small></button>
            <button type="button" className={`dg-chip ${more ? 'on' : ''}`} onClick={() => setMore(!more)} data-testid="dw-more" aria-expanded={more} aria-label="คำสั่งอื่น">⋯</button></span>}</div>
        {!end && <>
          {evo.length > 0 && link >= evo[0].price && <div className="dw-evo">{evo.map(({ k, price }) => <button key={k} type="button" className={orders.T?.key === k ? 'on' : ''} disabled={link < price} onClick={() => send({ t: 'T', move: 'form', slot: 0, key: k, price, cost: prof[k].cost, from: tm[0][0] })} data-testid="dg-evo"><Mon sha={book.art(k)} img={img} size={34} right still /><b>EVOLVE</b><small>{nameOf(k)} · Link {price}</small></button>)}</div>}
          {more && <div className="dw-tam">
            {bench.map(({ x, j }) => <button key={j} type="button" className={`dg-chip ${orders.T?.move === 'swap' && orders.T.reserve === j ? 'on' : ''}`} onClick={() => send({ t: 'T', move: 'swap', slot: 0, reserve: j, who: x[0] })} data-testid="dg-swap">⇄ {nameOf(x[0])}</button>)}
            <button type="button" className={`dg-chip ${wait ? 'on' : ''}`} onClick={() => onWait(!wait)} data-testid="dw-wait">⏸ รอคำสั่ง</button><button type="button" className={`dg-chip ${fast ? 'on' : ''}`} onClick={() => setFast(!fast)} data-testid="dg-fast">×2</button><button type="button" className={`dg-chip ${timing ? 'on' : ''}`} onClick={(e) => { onTiming(!timing); floatText(e.currentTarget, 'มีผลศึกหน้า', { size: 14 }) }} data-testid="dg-timing-on">จังหวะ</button><button type="button" className="dg-chip" onClick={() => setHelp(true)} data-testid="dg-help">?</button><button type="button" className="dg-chip" onClick={() => onEnd(null)} data-testid="dg-flee">ถอย</button></div>}
          {choice?.who === 'T' && !bell && <div className="dw-tam"><span className="dg-muted">ตาของคุณ</span><button type="button" className="dg-chip on" onClick={() => advance({ move: 'feed' })} data-testid="dg-feed">✨ ส่งแรง</button></div>}
          <div className={`dw-ords ${open ? 'open' : ''}`}>{btn('normal', 'โจมตี', 1)}{btn('special', null, 2)}{btn('ultimate', null, 3)}<button type="button" className={`dw-ord guard ${coming ? 'now' : ''} ${orders.A?.move === 'guard' ? 'on' : ''}`} onPointerDown={(e) => { e.preventDefault(); guard() }} onClick={(e) => { if (e.detail === 0) guard() }} onContextMenu={(e) => e.preventDefault()} data-testid="dg-guard"><i className="shield" style={{ backgroundImage: 'url(./sprites/dg_bits.png)' }} /><b>GUARD</b><kbd>Space</kbd></button></div></>}
        {end && <div className="dg-actions" data-testid="dg-battle-end"><b className={end.won ? 'dg-ok' : ''}>{end.won ? 'ชนะแล้ว!' : 'แพ้รอบนี้ ไม่เสียอะไรเลย'}</b>{end.won ? <button type="button" className="dg-btn gold" onClick={() => onEnd(true)} data-testid="dg-claim">รับของ</button> : <><button type="button" className="dg-btn gold" onClick={() => setSeed(Math.floor(Math.random() * 1e6))} data-testid="dg-retry">สู้อีกครั้ง</button><button type="button" className="dg-btn" onClick={() => onEnd(false)} data-testid="dg-leave">กลับเมือง</button></>}</div>}
      </div>
      {help && <Rules onClose={() => setHelp(false)} />}
    </div>, hud)}
  </>
}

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
    <h4>วิธีสู้</h4><p><b>ศัตรูเข้ามา:</b> กด GUARD (หรือแตะสนาม หรือ Space) ตอนมันถึงเส้นขาวหน้าคู่หู ตรงพอดีเราเจ็บน้อยลงมาก ได้พลังงาน +1 และท่าที่สะท้อนกลับไปกระแทกเกราะศัตรู (ไม่ลด HP) กดเร็วไปโล่จะตกก่อน<br /><b>ตาคู่หู:</b> กรอบสี่มุมหดเข้าหาศัตรู ปัดท่าใส่ศัตรูหรือแตะท่าตอนกรอบพอดีตัว สั่งไว้ก่อนก็ได้ คู่หูจะรอจนพลังงานพอ<br /><b>ไม่กดอะไรเลย</b> คู่หูสู้เองได้ แต่บอสจะยากกว่ามาก</p>
    <h4>แพ้ทาง</h4><p><b style={{ color: ELEMENT.Vaccine }}>Vaccine</b> ▶ <b style={{ color: ELEMENT.Virus }}>Virus</b> ▶ <b style={{ color: ELEMENT.Data }}>Data</b> ▶ <b style={{ color: ELEMENT.Vaccine }}>Vaccine</b> · ได้เปรียบ ×1.15 และตีเกราะแรง 2 เท่า · เสียเปรียบ ×0.87</p>
    <h4>เกจเกราะ</h4><p>โจมตี 1 · ท่าประจำ 2 · ท่าไม้ตาย 3 · จังหวะเป๊ะ +1 · ปัดป้องเป๊ะ −2 ถึง −3 เมื่อหมดเกจศัตรูหยุด 2 จังหวะ รับดาเมจ ×1.3 และคลื่นที่ชาร์จไว้ถูกยกเลิก</p>
    <h4>จังหวะ</h4><p>ตี: เป๊ะ ×1.15 และคริ +6% · ดี ×1.05 · พลาด ×0.9 &nbsp;|&nbsp; ปัดป้อง: เป๊ะ รับ 45% และพลังงาน +1 · ดี รับ 75% · ปิดปุ่ม "จังหวะ" ได้ถ้าอยากเล่นสบาย ๆ (ศัตรูจะเบาลงด้วย มีผลศึกหน้า)</p>
    <h4>คอมโบ</h4><p>ท่าที่ปุ่มเรืองแสงคือท่าที่ได้โบนัสตอนนี้ เช่น ติดไฟแล้วใช้ท่าจุดระเบิด ×1.25, มีเครื่องหมาย ×1.2, เป้าเหลือน้อยแล้วปิดฉาก ×1.2</p>
    <h4>สถานะ</h4><p>{Object.values(STATUS).map(([e, t]) => <span key={t} className="dg-lootchip">{e} {t}</span>)}</p>
    <h4>สูตรดาเมจ</h4><p className="dg-formula">ATK × 100 ÷ (100 + DEF) × ท่า% × แพ้ทาง × คอมโบ × จังหวะ × คริ 1.35<br />HP = 145 + P×0.41 + Lv×7 · ATK = 23 + P×0.12 + Lv×1.9 · DEF = 14 + P×0.07 + Lv×1.1 (คูณบทบาทและโบนัส)</p>
  </div></div>
}
