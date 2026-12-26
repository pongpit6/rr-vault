/**
 * Treasure Expedition V3 board (spec §6, §18.6). A parchment map graph over the family's backdrop: camp, paths, the
 * hero marker, clue spots (?), seals, the objective site, and the shortcut (dashed blue) once unlocked. Nodes are real
 * buttons (≥44 px) so the map works by tap, mouse, Tab/arrows and Enter; a reachable-node list sits under the map.
 * The notebook keeps every clue found; the objective panel changes per family. Nothing on a node (art, label, data
 * attribute, tooltip) depends on the hidden answer. Keys: I inspect · N consult · P pet · D final action (asks first).
 */
import { En } from '../EnTitle'
import { actFx } from '../../lib/juice'
import * as fx from '../../lib/fx'
import { hop } from '../../lib/anim'
import { useMemo, useState } from 'react'
import * as XV from '../../lib/activities/trail'
import { progOf } from '../../lib/activities/progress'
import { daysBetween } from '../../lib/campaigns'
import { weekKey } from '../../lib/town'
import { todayBkk } from '../../lib/bkkDate'
import { Actor } from '../GameScene'
import { EmoText } from '../px'
import { ActivityShell, HudChip, ActBtn, ResultSheet } from './ActivityShell'
import { UpgradeTree } from './MasteryKit'
import ArcadePlay from '../arcade/Play'
import DigHand, { DIG_OF, digOn, setDig } from './DigHand'
import { useMotionPref } from './motion'

const MEDAL_TH = { gold: '🥇 Gold', silver: '🥈 Silver', bronze: '🥉 Bronze' }
const FINAL_TH = { treasure: 'ขุด', relic: 'เปิดแท่น', cipher: 'ใส่รหัส', mystery: 'ชี้ตัวคนร้าย', tracking: 'ขุดล้อมรัง', temple: 'เปิดผนึก' }
const SITE_ICON = { relic: '🏛️', cipher: '🗿', mystery: '🏛️', tracking: '🕳️' }
const bitsTxt = (sig) => [0, 1, 2].map((b) => XV.BIT_TH[b][(sig >> (2 - b)) & 1]).join(' · ')

export default function TrailV3({ rpg, onClose, title = 'Treasure Trail' }) {
  const f = rpg.farm || {}, tr = f.act?.runs?.trail || null, wk = weekKey()
  const prog = progOf(f.act || {}, 'trail'), wkp = f.act?.week?.trail?.wk === wk ? f.act.week.trail : { xp: 0, tk: 0 }
  const usedWeek = f.campLast?.trail === wk && !tr, v1 = !!f.camps?.trail
  const run = tr?.run || XV.newExpedition({ week: wk, tr: prog.tracks, pets: rpg.petId ? 1 : 0 })
  const today = tr ? daysBetween(tr.startDay, todayBkk()) : 0
  const st = tr ? XV.state(run, tr.actions, today) : { ...XV.startState(run), C: XV.contentOf(run) }
  const C = st.C, map = XV.MAP_BY[run.map], O = XV.OBJECTIVES[run.obj], Pm = XV.paramsOf(run)
  const adj = useMemo(() => XV.adjOf(map, Pm.shortcuts), [map, Pm.shortcuts])
  const live = !!tr && !st.done && !st.failed && st.day === today && today < XV.DAYS
  const L = live ? XV.legal(run, st, C) : []
  const can = (a) => L.find((l) => l.a === a)
  const [focus, setFocus] = useState(null), [ask, setAsk] = useState(null), [draft, setDraft] = useState([0, 1, 2]), [suspect, setSuspect] = useState(null), [res, setRes] = useState(null), [walk, setWalk] = useState(null), [cross, setCross] = useState([])
  const cands = XV.candidates(C, st.known, st.cut)
  const marks = XV.marked(C, st.known)
  const siteKnown = C.obj === 'relic' ? true : C.obj === 'tracking' ? st.known.includes('t2') : C.obj === 'cipher' || C.obj === 'mystery'
  // inspecting = exploring the ruin by lantern (lib/play/delve.js); the clue is found either way, a good run gives a step back
  const [search, setSearch] = useState(null), [dig, setDigging] = useState(null), [byHand, setByHand] = useState(digOn), [pref] = useMotionPref()
  const act = (x, searched = false) => { if (x.a === 'inspect' && !searched) { setAsk(null); setSearch(x); return } if ((x.a === 'final' || x.a === 'seal') && DIG_OF[C.obj] && byHand) { setAsk(null); setDigging({ x, obj: C.obj, seed: 1 + st.node * 7 + st.day * 31 + st.log.length }); return } const r = rpg.trailV3Act(x); if (!r) { actFx('bad'); return } trailFx(x, r); if (x.a === 'move') { setWalk({ from: st.node, to: x.to, k: Date.now() }); setTimeout(() => setWalk(null), 420) } setAsk(null); setFocus(null) }
  /** the work is done: the same action as ever; true when it was the right place */
  const dug = () => { const r = rpg.trailV3Act(dig.x); setFocus(null); if (!r) { actFx('bad'); return false } return !!r.done || r.seals.length > st.seals.length }
  const apAll = (st.ap || 0) + (st.spare || 0)
  const tapNode = (i) => { setFocus(i); if (live && adj[st.node].includes(i) && apAll >= 1) setAsk({ a: 'move', to: i }) }
  // V2 "ไปที่นี่": walk the shortest path one step at a time, stop at new information or when AP runs out
  const goTo = (to) => { const path = XV.pathTo(run, st.node, to); let known = st.known.length; for (const n of path) { const r = rpg.trailV3Act({ a: 'move', to: n }); if (!r) break; const ns = r.st || r; if ((ns.known?.length ?? known) > known) break; known = ns.known?.length ?? known } setFocus(null) }
  const finalX = () => (C.obj === 'cipher' ? { a: 'final', answer: draft.join('') } : C.obj === 'mystery' ? { a: 'final', answer: suspect } : C.obj === 'temple' ? { a: 'seal' } : { a: 'final' })
  const claim = () => { const r = rpg.trailV3Claim(); if (r) setRes(r) }
  // juice: steps tap, digs thud, clues and relic pieces sparkle, opening a seal rumbles
  const trailFx = (x, r) => { const ns = r.st || r, found = (ns.known?.length || 0) > (st.known?.length || 0) || (ns.seals?.length || 0) > (st.seals?.length || 0); actFx(x.a === 'move' ? (found ? 'found' : 'move') : x.a === 'seal' || x.a === 'final' ? 'seal' : x.a === 'dig' || x.a === 'search' ? (found ? 'found' : 'dig') : 'answer', { text: found ? '✨' : null, shakeIt: x.a === 'seal' || x.a === 'final' ? 1.2 : x.a === 'dig' ? 0.4 : 0 })
    // round 5: dust under the hero's feet, earth flying from a dig, light pouring out of a find or a seal
    const hero = document.querySelector('[data-board] [data-testid=tr-hero]'), wait = x.a === 'move' ? 400 : 0
    setTimeout(() => {
      if (!hero) return
      const r = hero.getBoundingClientRect(), feet = { x: r.left + r.width / 2, y: r.bottom }
      if (x.a === 'move') fx.smoke(feet, { n: 5, r: 5, spread: 30, rise: 6, color: '#d6d3d1', alpha: 0.5, life: 500 })
      if (x.a === 'dig' || x.a === 'search') { hop(hero, { h: 8 }); fx.debris(feet, { n: 14, colors: ['#78350f', '#a16207', '#d6d3d1'], speed: 240, size: 4 }); fx.smoke(feet, { n: 6, r: 8, color: '#a8a29e', alpha: 0.45 }) }
      if (found) { hop(hero, { h: 16, n: 2 }); fx.rays(feet, { color: '#fde047', r: 140, life: 1000 }); fx.sparkle({ x: feet.x, y: feet.y - 20 }, { color: '#fde047', n: 16, spread: 40 }) }
      if (x.a === 'seal' || x.a === 'final') { fx.ring(feet, { color: '#c084fc', r: 120, width: 8, life: 700 }); fx.rays(feet, { color: '#c084fc', r: 220, n: 16, life: 1300 }); fx.spark(feet, { n: 30, colors: ['#e9d5ff', '#c084fc', '#ffffff'], speed: 420 }) }
    }, wait)
  }
  /** WASD: the first press picks the road that way, the same press again walks it (a step costs AP) */
  const step = (dx, dy) => {
    if (!live || walk) return; const [x0, y0] = map.xy[st.node]; let best = null; for (const i of adj[st.node]) { const x = map.xy[i][0] - x0, y = map.xy[i][1] - y0, c = (x * dx + y * dy) / (Math.hypot(x, y) || 1); if (c > 0.35 && (!best || c > best.c)) best = { i, c } }
    if (!best) { actFx('bad'); return } if (ask?.a === 'move' && ask.to === best.i) act(ask); else tapNode(best.i)
  }
  const keys = {
    KeyI: () => can('inspect') && act({ a: 'inspect' }), KeyN: () => can('consult') && setAsk({ a: 'consult' }), KeyP: () => can('pet') && act({ a: 'pet' }),
    KeyG: () => (can('final') || can('seal')) && setAsk(finalX()),
    ...Object.fromEntries([['KeyW', 'ArrowUp', 0, -1], ['KeyA', 'ArrowLeft', -1, 0], ['KeyS', 'ArrowDown', 0, 1], ['KeyD', 'ArrowRight', 1, 0]].flatMap(([a, b, x, y]) => { const f = () => step(x, y); return [[a, f], [b, f]] })),
    Enter: () => (ask ? act(ask) : !tr ? rpg.trailV3Start() : (st.done || st.failed) ? claim() : null),
  }

  /* ---------------- scene: the map ---------------- */
  const W = 100, H = 100
  const nodeState = (i) => {
    const here = i === st.node, nb = live && adj[st.node].includes(i), mk = marks.includes(i) && C.facts.some((x) => x.node === i && !st.known.includes(x.id))
    const ex = C.obj === 'treasure' && C.cands.includes(i) && !cands.includes(i), wrong = st.wrong.includes(i)
    const seal = C.obj === 'temple' ? C.seals.indexOf(i) : -1
    const site = siteKnown && C.site === i
    return { here, nb, mk, ex, wrong, seal, site }
  }
  const pos = (i) => map.xy[i]
  const heroAt = walk ? pos(walk.to) : pos(st.node)
  const scene = (
    <div className="absolute inset-0 pt-8 pb-1 px-1" aria-label={`แผนที่${map.th}`}>
      <div className="relative w-full h-full rounded-lg border-2 border-amber-900/70" style={{ background: 'rgba(253,240,200,.78)' }}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden>
          {map.e.map(([a, b], k) => { const live2 = live && ((a === st.node && adj[a].includes(b)) || (b === st.node && adj[b].includes(a))); return <line key={k} x1={pos(a)[0] * W} y1={pos(a)[1] * H} x2={pos(b)[0] * W} y2={pos(b)[1] * H} stroke={live2 ? '#b45309' : '#78350f'} strokeOpacity={live2 ? 0.95 : 0.45} strokeWidth={live2 ? 1.4 : 0.8} vectorEffect="non-scaling-stroke" /> })}
          {Pm.shortcuts > 0 && map.cut && <line x1={pos(map.cut[0])[0] * W} y1={pos(map.cut[0])[1] * H} x2={pos(map.cut[1])[0] * W} y2={pos(map.cut[1])[1] * H} stroke="#2563eb" strokeWidth={2} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />}
        </svg>
        {map.xy.map(([x, y], i) => { const s = nodeState(i)
          return <button key={i} type="button" onClick={() => tapNode(i)} data-testid={`tr-node-${i}`} aria-label={`${map.names[i]}${s.here ? ' (อยู่ที่นี่)' : ''}${s.nb ? ' · เดินได้' : ''}${s.mk ? ' · มีเบาะแส' : ''}${s.ex ? ' · ตัดออกแล้ว' : ''}`}
            className={`absolute -translate-x-1/2 -translate-y-1/2 grid place-items-center rounded-full border-2 min-w-[44px] min-h-[44px] text-[15px] leading-none ${s.here ? 'border-amber-500 bg-amber-200' : s.nb ? 'border-amber-700 bg-white gb-pulse' : 'border-slate-700/60 bg-white/80'} ${focus === i ? 'ring-2 ring-sky-500' : ''} ${s.ex || s.wrong ? 'opacity-45' : ''}`}
            style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>
            <span aria-hidden>{i === 0 ? '⛺' : s.wrong ? '✖️' : s.seal >= 0 ? (st.seals.includes(s.seal) ? '✅' : XV.SYMS[s.seal]) : s.site ? SITE_ICON[C.obj] || '📍' : s.mk ? '❓' : C.obj === 'treasure' && C.cands.includes(i) ? (s.ex ? '·' : '◇') : '•'}</span>
            <span className="absolute top-full mt-0.5 whitespace-nowrap text-[10px] font-bold bg-white/85 rounded px-0.5 pointer-events-none">{map.names[i]}</span>
          </button> })}
        <div className="absolute -translate-x-1/2 -translate-y-full pointer-events-none transition-all" style={{ left: `${heroAt[0] * 100}%`, top: `calc(${heroAt[1] * 100}% - 14px)`, transitionDuration: '380ms' }} data-testid="tr-hero"><Actor who="hero" size={typeof window !== 'undefined' && window.innerWidth >= 900 && window.innerHeight >= 600 ? 56 : 38} act={walk ? 'walk' : 'idle'} /></div>
      </div>
    </div>)
  const hud = tr && <>
    <HudChip icon="📅" title="วัน" value={`Day ${Math.min(st.day + 1, 5)}/5`} testid="tr-day" />
    {live && <HudChip icon="👣" title="AP" value={`${st.ap}/${Pm.ap}${st.spare ? ` +สำรอง ${st.spare}` : ''}`} tone={apAll ? 'good' : 'warn'} testid="tr-ap" />}
    <HudChip icon={O.icon} title="เป้าหมาย" value={O.th} tone="mana" />
  </>

  /* ---------------- panel ---------------- */
  const notebook = (
    <div className="px-inner p-2 text-[13px]" data-testid="tr-notebook"><b>Notebook ({st.known.length}/{C.facts.length})</b>
      {st.known.length === 0 ? <div className="text-slate-500 text-[12px]">ยังไม่มีเบาะแส · จุด ❓ บนแผนที่คือที่ที่สำรวจได้</div>
        : <ul className="mt-0.5 space-y-0.5">{C.facts.filter((x) => st.known.includes(x.id)).map((x) => <li key={x.id}><button type="button" className={`text-left ${cross.includes(x.id) ? 'line-through text-slate-400' : ''}`} onClick={() => setCross(cross.includes(x.id) ? cross.filter((y) => y !== x.id) : [...cross, x.id])} title="แตะเพื่อขีดฆ่าในสมุดของคุณ (ไม่มีผลกับเกม)">📝 {x.text} <span className="text-[10px] text-slate-500">({map.names[x.node]})</span></button></li>)}</ul>}
    </div>)
  const objPanel = (() => {
    if (C.obj === 'treasure') return <div className="px-inner p-2 text-[12px]" data-testid="tr-cands"><b className="text-[13px]">Possible Spots {cands.length}/{C.cands.length}</b>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-0.5 mt-0.5">{C.cands.map((x) => <span key={x} className={cands.includes(x) ? '' : 'line-through text-slate-400'}>{cands.includes(x) ? '◇' : '·'} {map.names[x]} <span className="text-[10px] text-slate-600">({bitsTxt(C.sig[x])})</span></span>)}</div></div>
    if (C.obj === 'relic') return <div className="px-inner p-2 text-[12px]" data-testid="tr-relic"><b className="text-[13px]">Pieces</b><div className="flex gap-1 mt-0.5">{[0, 1, 2].map((i) => <span key={i} className={`flex-1 text-center rounded border-2 py-1 ${st.known.includes(`p${i}`) ? 'bg-amber-200 border-amber-600' : 'border-dashed border-slate-400 text-slate-400'}`}>🏺 {i + 1}</span>)}</div><div className="mt-0.5">แท่นปลายทาง: {map.names[C.site]}</div></div>
    if (C.obj === 'cipher') return <div className="px-inner p-2 text-[12px]" data-testid="tr-cipher"><b className="text-[13px]">Code (เป็นไปได้ {cands.length}/6)</b>
      <div className="flex gap-1 mt-0.5">{draft.map((sy, i) => <span key={i} className="flex-1 flex items-center justify-center gap-0.5 rounded border-2 border-slate-700 bg-white py-0.5"><button type="button" className="px-tab !min-h-[32px] !px-1" aria-label="เลื่อนซ้าย" onClick={() => { if (!i) return; const d2 = [...draft]; [d2[i - 1], d2[i]] = [d2[i], d2[i - 1]]; setDraft(d2) }}>◀</button><span className="text-[18px]">{XV.SYMS[sy]}</span><button type="button" className="px-tab !min-h-[32px] !px-1" aria-label="เลื่อนขวา" onClick={() => { if (i === 2) return; const d2 = [...draft]; [d2[i + 1], d2[i]] = [d2[i], d2[i + 1]]; setDraft(d2) }}>▶</button></span>)}</div>
      <div className="mt-0.5">แท่นศิลา: {map.names[C.site]}{st.wrong.length ? ` · ใส่ผิดแล้ว: ${st.wrong.map((w) => w.split('').map((d) => XV.SYMS[d]).join('')).join(', ')}` : ''}</div></div>
    if (C.obj === 'mystery') return <div className="px-inner p-2 text-[12px]" data-testid="tr-mystery"><b className="text-[13px]"><En t="Suspects" th="ผู้ต้องสงสัย มีพยานโกหก 1 คน" /> </b>
      <div className="grid grid-cols-2 gap-1 mt-0.5">{XV.SUSPECTS.map(([, th], i) => <button key={i} type="button" className={`px-tab min-h-[40px] !text-[12px] ${suspect === i ? 'on' : ''} ${cands.includes(i) ? '' : 'line-through opacity-60'}`} onClick={() => setSuspect(i)} data-testid={`tr-sus-${i}`}>{th}</button>)}</div><div className="mt-0.5">ห้องโถง: {map.names[C.site]}</div></div>
    if (C.obj === 'tracking') return <div className="px-inner p-2 text-[12px]" data-testid="tr-track"><b className="text-[13px]">Tracks</b> {[0, 1, 2].map((i) => (st.known.includes(`t${i}`) ? '🐾' : '◌')).join(' ')} {st.known.includes('t2') ? `· รังอยู่ที่ ${map.names[C.site]}` : `· จุดแรก: ${map.names[C.chain[0]]}`}</div>
    if (C.obj === 'temple') return <div className="px-inner p-2 text-[12px]" data-testid="tr-temple"><b className="text-[13px]">Opened Seals</b> {st.seals.map((x) => XV.SYMS[x]).join(' → ') || '—'} · ลำดับที่ยังเป็นไปได้ {cands.length}/6
      <div>ผนึก: {C.seals.map((n2, i) => `${XV.SYMS[i]} ${map.names[n2]}`).join(' · ')}</div>{st.wrong.length > 0 && <div className="text-rose-700">เปิดผิดลำดับ {st.wrong.length} ครั้ง (เสีย AP)</div>}</div>
    return null
  })()
  const here = live && <div className="space-y-1" data-testid="tr-actions">
    <div className="text-[13px]"><b>{map.names[st.node]}</b>{focus != null && focus !== st.node ? ` · เลือก ${map.names[focus]}${adj[st.node].includes(focus) ? '' : ' (ไม่ติดกัน)'}` : ''}</div>
    {live && focus != null && focus !== st.node && !adj[st.node].includes(focus) && (() => { const path = XV.pathTo(run, st.node, focus); return path.length > 0 && <div className="flex items-center gap-2 text-[12px]" data-testid="tr-goto-box"><ActBtn onClick={() => goTo(focus)} disabled={apAll < 1} why="AP ไม่พอ" testid="tr-goto">🧭 ไปที่นี่</ActBtn><span>{path.length} ก้าว · มี {apAll} AP{path.length > apAll ? ` (เดินได้ ${apAll} ก้าววันนี้)` : ''} · หยุดเมื่อเจอข้อมูลใหม่</span></div> })()}
    {live && !st.done && !st.failed && <div className="text-[12px] text-slate-600" data-testid="tr-dayline">เหลือ {apAll} ก้าว{(run.rv || 0) >= 2 ? ` · พรุ่งนี้มี ${Pm.ap + Math.min(2, st.ap)}` : ''} · ขุด/ตัดสินใช้ {Pm.finalCost}</div>}
    <div className="grid grid-cols-2 gap-1">
      <ActBtn onClick={() => act({ a: 'inspect' })} disabled={!can('inspect') || apAll < can('inspect').cost} why={!can('inspect') ? 'ไม่มีเบาะแสที่นี่' : 'AP ไม่พอ'} kbd="I" testid="tr-inspect">🔎 สำรวจ{can('inspect')?.cost === 0 ? ' (ฟรี)' : ' · 1'}</ActBtn>
      <ActBtn onClick={() => setAsk({ a: 'consult' })} disabled={!can('consult') || apAll < 1} why={st.consult ? 'ถามไปแล้ว' : st.node === 0 ? 'ถามที่ค่ายไม่ได้' : 'AP ไม่พอ'} kbd="N" testid="tr-consult">💬 ถามชาวบ้าน · 1</ActBtn>
      {Pm.pet > 0 && <ActBtn onClick={() => act({ a: 'pet' })} disabled={!can('pet') || apAll < 1} why={apAll < 1 ? 'AP ไม่พอ' : 'ใช้ครบแล้ว'} kbd="P" testid="tr-pet">🐾 สัตว์ช่วยดม ({Pm.pet - st.pet}) · 1</ActBtn>}
      {Pm.hints > 0 && <ActBtn onClick={() => act({ a: 'hint' })} disabled={!can('hint')} why="ใช้คำใบ้ครบแล้ว" testid="tr-hint">📖 ตำรารหัส ({Pm.hints - st.hints})</ActBtn>}
      <ActBtn primary onClick={() => setAsk(finalX())} disabled={!(can('final') || can('seal')) || apAll < (can('final') || can('seal'))?.cost || (C.obj === 'mystery' && suspect == null)} why={C.obj === 'mystery' && suspect == null ? 'เลือกผู้ต้องสงสัยก่อน' : !(can('final') || can('seal')) ? 'ต้องอยู่ที่จุดหมาย' : 'AP ไม่พอ'} kbd="G" testid="tr-final">{O.icon} {FINAL_TH[C.obj]} · {(can('final') || can('seal'))?.cost ?? Pm.finalCost}</ActBtn>
    </div>
    <div className="text-[12px] text-slate-600">เดินได้: {adj[st.node].map((i) => <button key={i} type="button" className="underline mx-0.5 min-h-[32px]" onClick={() => tapNode(i)} data-testid={`tr-go-${i}`}>{map.names[i]}</button>)}</div>
  </div>
  const askBox = ask && <div className="px-inner p-2 space-y-1 border-amber-500" data-testid="tr-ask" role="dialog" aria-label="ยืนยัน">
    <b className="text-[14px]">{ask.a === 'move' ? `เดินไป ${map.names[ask.to]}` : ask.a === 'consult' ? 'ถามชาวบ้าน (ได้ครั้งเดียวทั้งศึก)' : `${FINAL_TH[C.obj]}${C.obj === 'treasure' ? `ที่ ${map.names[st.node]}` : C.obj === 'cipher' ? ` ${ask.answer.split('').map((d) => XV.SYMS[d]).join('')}` : C.obj === 'mystery' ? `: ${XV.SUSPECTS[ask.answer]?.[1]}` : ''}`}</b>
    <div className="text-[12px]">{ask.a === 'move' ? `ใช้ 1 AP · เหลือ ${st.ap - 1}` : ask.a === 'consult' ? 'ใช้ 1 AP · ได้เบาะแสที่ยังไม่รู้ 1 ข้อ' : `ใช้ ${(can('final') || can('seal'))?.cost} AP${['treasure', 'cipher', 'mystery'].includes(C.obj) ? ` · ตอนนี้ยังเป็นไปได้ ${cands.length} ตัวเลือก` : ''} · ถ้าผิด เสียแค่ AP`}</div>
    <div className="grid grid-cols-2 gap-1"><ActBtn onClick={() => setAsk(null)}>ยกเลิก</ActBtn><ActBtn primary onClick={() => act(ask)} kbd="Enter" testid="tr-ask-yes">ยืนยัน</ActBtn></div>
    {(ask.a === 'final' || ask.a === 'seal') && DIG_OF[C.obj] && <button type="button" className="px-tab w-full min-h-[44px] !text-[13px]" onClick={() => { setDig(!byHand); setByHand(!byHand) }} aria-pressed={byHand} data-testid="tr-byhand">{byHand ? '⛏️ ลงมือเอง: เปิดอยู่' : '⛏️ ลงมือเอง: ปิดอยู่'}</button>}</div>
  const startBox = !tr && <div className="text-[13px]">{v1 ? 'มีการตามรอยแบบเดิมค้างอยู่' : usedWeek ? 'สัปดาห์นี้ออกสำรวจไปแล้ว' : `5 วัน วันละ ${Pm.ap} AP (ไม่สะสม) · ${O.what}`}</div>
  const panel = <div className="space-y-2 text-[14px]">
    <div className="px-inner p-2" data-testid="tr-obj"><b className="text-[15px]">{O.icon} {O.th}</b> <span className="text-[12px]">· {map.th}</span><div className="text-[12px] text-slate-700">{O.what}</div></div>
    
    {startBox}{askBox}{here}{tr && !live && !st.done && !st.failed && <div className="px-inner p-2 text-[13px]" data-testid="tr-wait">AP วันนี้หมดแล้ว พรุ่งนี้ได้ {Pm.ap} AP ใหม่</div>}{objPanel}{notebook}</div>
  const primary = !tr ? <ActBtn primary size="lg" disabled={usedWeek || v1} why={v1 ? 'มีการตามรอยแบบเดิมค้างอยู่' : 'สัปดาห์นี้ออกสำรวจแล้ว'} onClick={() => rpg.trailV3Start()} kbd="Enter" testid="tr-start">🧭 ออกสำรวจ</ActBtn>
    : (st.done || st.failed) ? <ActBtn primary size="lg" onClick={claim} kbd="Enter" testid="tr-claim">🏁 สรุปการสำรวจ</ActBtn> : null
  const tree = <UpgradeTree game="trail" prog={prog} week={wkp} activeRun={!!tr} onUpgrade={(t) => rpg.actUpgradeTrack('trail', t)} />
  const book = <div className="space-y-2" data-testid="tr-book"><b><En t="Trail Records" th="12 แผนที่ × 6 ภารกิจ แสดง AP ที่ใช้น้อยที่สุด" /> </b><div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">{XV.MAPS.map((m) => <div key={m.id} className={`rounded border-2 p-1.5 text-[12px] ${prog.masteryByContent?.[m.id] ? 'bg-white border-slate-400' : 'bg-slate-100 border-slate-300 text-slate-500'}`}><b>{m.th}</b><span className="block">{XV.OBJ_IDS.map((o) => (prog.best?.[`${m.id}:${o}`] ? XV.OBJECTIVES[o].icon : '·')).join('')}</span></div>)}</div></div>
  const howto = <div className="space-y-1.5 text-[14px]"><b>How to Play</b><ol className="list-decimal pl-5 space-y-1"><li>ออกสำรวจ 5 วัน ได้แต้มเดิน (AP) วันละ {Pm.ap} ใช้ไม่หมดไม่เก็บข้ามวัน · เดิน สำรวจ หรือถามชาวบ้านใช้อย่างละ 1 (ถามได้ครั้งเดียว)</li><li>เมื่อมั่นใจแล้ว ไปที่จุดหมายแล้วลงมือ ({FINAL_TH[C.obj]}) ใช้ {Pm.finalCost} AP ถ้าผิดเสียแค่ AP ลองใหม่ได้ คำตอบไม่เปลี่ยน</li>{DIG_OF[C.obj] && <li>ตอนลงมือ ได้ขุดหรือกะเทาะหินเอง ผลเหมือนกดปุ่มทุกอย่าง กด “ทำให้เลย” เพื่อข้าม หรือปิดไว้ในหน้ายืนยัน</li>}<li>ทุกด่านคิดหาคำตอบได้จากเบาะแสภายใน 10 AP ไม่ต้องเดา และไม่ต้องมีอัปเกรดหรือสัตว์เลี้ยง</li><li>สำเร็จวันที่ 2 ได้ 6 ตั๋ว (ทอง) · วัน 3–4 เงิน · วัน 5 ทองแดง</li></ol></div>
  return (
    <ActivityShell id="trail" title={title} status={`${map.th} · ${O.th}`} onClose={onClose} bg={map.bg} hud={hud} keys={keys}
      onCancel={() => { if (ask) { setAsk(null); return true } if (focus != null) { setFocus(null); return true } return false }}
      shortcuts={[['W A S D', 'เลือกทาง กดซ้ำเพื่อเดิน'], ['Enter', 'ยืนยัน'], ['I', 'สำรวจ'], ['N', 'ถามชาวบ้าน'], ['P', 'สัตว์ช่วย'], ['G', FINAL_TH[C.obj]]]}
      scene={scene} panel={panel} primary={primary} tabs={{ upgrade: tree, collection: book, howto }}
      overlay={dig ? <DigHand obj={dig.obj} seed={dig.seed} bg={map.bg} calm={pref.speed === 0 || pref.reduced} onDone={dug} onClose={() => setDigging(null)} onCancel={() => setDigging(null)} /> : search ? <ArcadePlay rpg={rpg} game="dungeon" seed={`${tr?.id}:${st.day}:${st.node}:${st.known.length}`} opt={{ hard: Math.min(2, st.day) }} look={{ bg: map.bg }} gain={`ถ้าทำได้ดี ได้แต้มเดินคืน 1 (เหลืออีก ${Math.max(0, XV.LAMP_MAX - (st.lamp || 0))} ครั้ง) · ข้ามก็ได้เบาะแสปกติ`} onDone={(r) => { const x = search; setSearch(null); act({ ...x, q: r?.q || 0 }, true) }} /> : res && <ResultSheet outcome={res.medal ? 'win' : 'fail'} medal={res.medal} title={res.medal ? `สำเร็จวันที่ ${res.st.day + 1} · ${MEDAL_TH[res.medal]}` : 'การสำรวจจบลง'}
        why={[`${O.icon} ${O.th} · ${map.th}`, `ใช้ AP ${res.used} · ผิด ${res.st.wrong.length} ครั้ง`, `คำตอบ: ${C.obj === 'treasure' || C.obj === 'tracking' ? map.names[C.answer] : C.obj === 'cipher' || C.obj === 'temple' ? C.answer.split('').map((d) => XV.SYMS[d]).join(' ') : C.obj === 'mystery' ? XV.SUSPECTS[C.answer][1] : 'เปิดแท่นปลายทาง'}`]}
        reward={[`🎟️ ตั๋ว +${res.added}${res.over ? ` (เกินเพดานสัปดาห์ ${res.over})` : ''}`, `📦 วัสดุ +${res.mats}`]}
        progress={{ xp: res.xp, tk: res.tk, over: res.xpOver, levelUp: res.levelUp }} actions={[{ label: 'OK', primary: true, onClick: () => setRes(null), testid: 'tr-ok' }]} />} />)
}
