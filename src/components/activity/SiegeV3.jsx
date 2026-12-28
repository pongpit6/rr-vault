/**
 * Kingdom Defense V3 board (spec §4, §18.4). The town sits on the left, three roads come in from the right; every
 * lane has a back slot (near the town) and a front slot (near the enemy). Enemies are the real monsters of an open
 * map with an S/W/B/F/C/E badge and ×N. Each lane shows threat vs defence and the expected leak before you commit.
 * Input parity: tap/click a unit then a slot (or drag), tap a build then a lane; keys 1–4 pick a unit, arrows move
 * the slot cursor, Enter places, B cycles builds, E opens the emergency, Space skips playback. Nothing auto-advances
 * past a decision; skipping playback never skips a choice.
 */
import { En } from '../EnTitle'
import { Chips, Info } from '../IconChips'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as SV from '../../lib/activities/siege'
import { progOf, visualTier } from '../../lib/activities/progress'
import { daysBetween } from '../../lib/campaigns'
import { weekKey } from '../../lib/town'
import { todayBkk } from '../../lib/bkkDate'
import { Actor } from '../GameScene'
import { EmoText } from '../px'
import { ActivityShell, HudChip, ActBtn, ResultSheet } from './ActivityShell'
import { UpgradeTree } from './MasteryKit'
import { useMotionPref, dur } from './motion'
import { sfx } from '../../lib/sfx'
import { floatText, shake, flashEl, banner } from '../../lib/juice'
import * as fx from '../../lib/fx'
import { strike, hurt, hop } from '../../lib/anim'
import ArcadePlay from '../arcade/Play'

const MEDAL_TH = { gold: '🥇 Gold', silver: '🥈 Silver', bronze: '🥉 Bronze' }
const TYPE_BG = { S: 'bg-slate-600', W: 'bg-lime-700', B: 'bg-stone-700', F: 'bg-sky-700', C: 'bg-violet-700', E: 'bg-rose-700' }
const monOf = (run, t) => { const k = SV.TYPE_MON[t], m = run.mons || {}; return typeof k === 'number' ? m.normal?.[k] : m[k] }

export default function SiegeV3({ rpg, onClose, title = 'Siege' }) {
  const f = rpg.farm || {}, sg = f.act?.runs?.siege || null, wk = weekKey()
  const prog = progOf(f.act || {}, 'siege'), wkp = f.act?.week?.siege?.wk === wk ? f.act.week.siege : { xp: 0, tk: 0 }
  const usedWeek = f.campLast?.siege === wk && !sg, v1 = !!f.camps?.siege
  const [diff, setDiff] = useState('normal')
  const run = sg?.run || SV.newCampaign({ week: wk, diff, tr: prog.tracks })
  const today = sg ? daysBetween(sg.startDay, todayBkk()) : 0
  const st = sg ? SV.state(run, sg.actions, today) : SV.startState(run)
  const P = SV.paramsOf(run), C = SV.CAMP_BY[run.camp]
  const lastPlace = [...(sg?.actions || [])].reverse().find((a) => a.a === 'plan')?.place
  const [place, setPlace] = useState(() => ({ ...(lastPlace || SV.DEFAULT_PLACE) }))
  const [builds, setBuilds] = useState([]), [em, setEm] = useState([]), [sel, setSel] = useState(null), [tool, setTool] = useState(null), [cursor, setCursor] = useState(2)
  const [emPick, setEmPick] = useState(null) // { id, unit? }
  const [anim, setAnim] = useState(null), [res, setRes] = useState(null), [drag, setDrag] = useState(null)
  const [pref] = useMotionPref(), timers = useRef([])
  const sceneRef = useRef(null), [laneH, setLaneH] = useState(60)
  useEffect(() => { const el = sceneRef.current; if (!el) return; const ro = new ResizeObserver(() => setLaneH(Math.max(40, (el.clientHeight - 32) / 3))); ro.observe(el); return () => ro.disconnect() }, [])
  const spr = Math.round(Math.max(28, Math.min(72, laneH * 0.62))), slotW = Math.round(Math.max(44, Math.min(96, laneH * 0.8)))
  const portrait = typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const phase = !sg ? 'start' : st.over ? 'over' : st.day !== today || today >= SV.DAYS ? 'wait' : st.phase
  const curPlace = phase === 'mid' ? applyRepos(st.place, em) : phase === 'plan' ? place : st.place || place
  const w = (st.day || 0) * 2 + (phase === 'mid' ? 1 : 0)
  const pv = useMemo(() => (phase === 'plan' || phase === 'mid' ? SV.preview(run, st, curPlace, builds, phase === 'mid' ? em.filter((e) => e.id !== 'reposition') : [], phase === 'mid' ? 1 : 0) : null), [phase, run, st, curPlace, builds, em])
  const fc = phase === 'plan' || phase === 'mid' ? SV.forecastOf(run, w) : null
  const shownSub = anim?.sub || (phase === 'wait' || phase === 'over' ? st.subs.at(-1) : null)
  const tmpState = phase === 'plan' ? { ...st, used: 0, builds: 0, temp: { kind: [null, null, null], trap: [0, 0, 0], tower: [0, 0, 0], medic: [0, 0, 0], reinforce: [0, 0, 0], shadowDef: [0, 0, 0], shadowCut: [0, 0, 0] } } : st
  const draftState = useMemo(() => { let x = { ...tmpState, walls: [...(tmpState.walls || [0, 0, 0])], temp: tmpState.temp ? { ...tmpState.temp, kind: [...tmpState.temp.kind] } : null }; for (const b of builds) { x = { ...x, used: x.used + SV.costOf(run, b.b), builds: x.builds + 1 }; if (b.b === 'wall') x.walls = x.walls.map((v, i) => (i === b.lane ? v + 1 : v)); else x.temp = { ...x.temp, kind: x.temp.kind.map((k, i) => (i === b.lane ? b.b : k)) } } return x }, [tmpState, builds])
  const supplyLeft = phase === 'plan' || phase === 'mid' ? P.supply - draftState.used : 0

  function applyRepos(pl, list) { let p = { ...pl }; for (const e of list) if (e.id === 'reposition') { const from = p[e.unit], who = SV.UNITS.find((u) => p[u] === e.to); p = { ...p, [e.unit]: e.to, ...(who ? { [who]: from } : {}) } } return p }
  const putUnit = (u, slot) => {
    if (phase === 'plan') { sfx('place'); const who = SV.UNITS.find((x) => place[x] === slot); setPlace({ ...place, [u]: slot, ...(who && who !== u ? { [who]: place[u] } : {}) }); setSel(null); return }
    if (phase === 'mid' && emPick?.id === 'reposition') { const e = { id: 'reposition', unit: u, to: slot }; if (!SV.emergWhy(run, { ...st, emUsed: em.map((x) => x.id) }, e)) { setEm([...em, e]); setEmPick(null); setSel(null) } }
  }
  const tapSlot = (slot) => {
    setCursor(slot)
    const here = SV.UNITS.find((u) => curPlace[u] === slot)
    if (sel) return putUnit(sel, slot)
    if (here && (phase === 'plan' || emPick?.id === 'reposition')) setSel(here)
  }
  const tapLane = (lane) => {
    if (tool) { if (!SV.buildWhy(run, draftState, tool, lane)) { sfx('build'); setBuilds([...builds, { b: tool, lane }]); setTool(null) } else sfx('error'); return }
    if (emPick && emPick.id !== 'reposition') { const e = { ...emPick, lane }; if (!SV.emergWhy(run, { ...st, emUsed: em.map((x) => x.id) }, e)) { sfx('magic'); setEm([...em, e]); setEmPick(null) } }
  }
  const play = (sub, after) => {
    timers.current.forEach(clearTimeout); timers.current = []
    const steps = [['walk', 400], ['clash', 350], ['hit', 250], ['sum', 200]]
    if (!dur('walk', pref)) { setAnim(null); after?.(); return }
    let t = 0; for (const [step, ms] of steps) { const at = t; timers.current.push(setTimeout(() => { setAnim({ sub, step }); stepFx(sub, step) }, at)); t += ms * (pref.speed === 2 ? 0.5 : 1) }
    timers.current.push(setTimeout(() => { setAnim(null); after?.() }, t + 900))
  }
  // juice: drums as the waves march, steel where they meet the line, the wall shakes when something gets through
  const stepFx = (sub, step) => {
    const q = (sel) => document.querySelector(`[data-board] ${sel}`), lane = (l) => q(`[data-testid=sg-lane-${l}]`), townEl = q('[data-sg-town]')
    const unitsIn = (l) => [...(lane(l)?.querySelectorAll('[data-actor]') || [])].filter((e) => !e.dataset.actor.startsWith('mon:'))
    const foesIn = (l) => q(`[data-testid=sg-enemy-${l}]`)?.parentElement
    if (step === 'walk') {
      sfx('march'); banner(`คลื่น ${sub.day + 1}.${sub.s + 1}`, { tone: 'red', sub: sub.lanes.map((g, l) => (g ? `${SV.LANES[l]} ${g.t}×${g.n}` : null)).filter(Boolean).join(' · '), ms: 850, y: 0.2 })
      sub.lanes.forEach((g, l) => { const f = foesIn(l); if (f) setTimeout(() => fx.smoke(f, { n: 5, r: 7, spread: 50, rise: 6, color: '#d6d3d1', alpha: 0.4, life: 600 }), 150) })
    }
    if (step === 'clash') {
      sfx('clash')
      sub.lanes.forEach((g, l) => {
        const foes = foesIn(l); if (!foes || !g) return
        unitsIn(l).forEach((u, i) => setTimeout(() => strike(u, foes, { power: 0.8, onHit: () => hurt(foes, { dir: 1, power: 0.7 }) }), i * 90))
      })
    }
    if (step === 'hit') {
      const lost = sub.lost || 0
      if (lost) {
        sfx('hurt'); shake(q('[data-testid=act-scene]'), Math.min(2, 0.6 + lost / 4)); flashEl(townEl, 'rgba(244,63,94,.55)'); floatText(townEl, `−${lost}`, { color: '#fca5a5', crit: lost >= 4, size: 22 })
        sub.lanes.forEach((g, l) => { if (g?.leak > 0) { const f = foesIn(l); if (f) fx.projectile(f, townEl, { kind: 'orb', color: '#f87171', ms: 320, arc: 40, size: 8 }) } })
        setTimeout(() => { fx.impact(townEl, { power: Math.min(2.2, 0.8 + lost / 3), color: '#f87171', chips: ['#78716c', '#a8a29e', '#57534e', '#f97316'] }); fx.smoke(townEl, { n: 10, color: '#57534e', r: 12, alpha: 0.5, rise: 50 }); hurt(townEl, { dir: -1, power: 0.6 }) }, 300)
      } else {
        sfx('block')
        sub.lanes.forEach((g, l) => { const el = lane(l); if (!el) return; const r = el.getBoundingClientRect(); floatText({ x: r.left + r.width * 0.3, y: r.top + r.height / 2 }, 'BLOCK!', { color: '#86efac', size: 15 }); unitsIn(l).forEach((u) => { fx.ring(u, { color: '#86efac', r: 34, width: 4 }); hop(u, { h: 10 }) }) })
      }
    }
    if (step === 'sum') { sfx(sub.lost ? 'error' : 'coin'); if (!sub.lost) fx.sparkle(q('[data-testid=sg-sum]'), { color: '#86efac', n: 14, spread: 90 }) }
  }
  const skip = () => { if (anim) { timers.current.forEach(clearTimeout); setAnim(null) } }
  const start1 = (q = null) => { if (q === null) { setFight(0); return } setFight(null); const r = rpg.siegeV3Plan(place, builds, q); if (r) { setBuilds([]); setSel(null); setTool(null); play(r.subs.at(-1)) } }
  // each subwave is fought by hand on the real lanes first (lib/play/fort.js); a clean defence stops leaks, skipping = the plan alone
  const [fight, setFight] = useState(null)
  const mon = (t) => monOf(run, t), look = { mon }
  const start2 = (q = null) => { if (q === null) { setFight(1); return } setFight(null); const reposFirst = em.filter((e) => e.id === 'reposition'), rest = em.filter((e) => e.id !== 'reposition'); const r = rpg.siegeV3Mid(builds, [...reposFirst, ...rest], q); if (r) { setBuilds([]); setEm([]); setEmPick(null); setSel(null); setPlace({ ...(r.place || place) }); play(r.subs.at(-1)) } }
  const claim = () => { const r = rpg.siegeV3Claim(); if (r) setRes(r) }
  const keys = {
    ...Object.fromEntries(SV.UNITS.map((u, i) => [`Digit${i + 1}`, () => (phase === 'plan' || emPick?.id === 'reposition') && setSel(sel === u ? null : u)])),
    ArrowLeft: () => setCursor((c) => (c & 1 ? c : Math.max(0, c - 2))), ArrowRight: () => setCursor((c) => Math.min(5, c + 2)),
    ArrowUp: () => setCursor((c) => c & ~1), ArrowDown: () => setCursor((c) => c | 1),
    KeyB: () => (phase === 'plan' || phase === 'mid') && setTool((t) => { const ks = Object.keys(SV.BUILD), i = ks.indexOf(t); return i === ks.length - 1 ? null : ks[i + 1] }),
    KeyE: () => phase === 'mid' && setEmPick((x) => (x ? null : { id: 'reinforce' })),
    Enter: () => { if (anim) return skip(); if (sel) return putUnit(sel, cursor); if (tool) return tapLane(cursor >> 1); if (phase === 'start') return start(); if (phase === 'plan') return start1(); if (phase === 'mid') return start2(); if (phase === 'over') return claim() },
    Space: () => skip(),
  }
  const start = () => rpg.siegeV3Start(diff)
  const town = anim ? (anim.step === 'hit' || anim.step === 'sum' ? anim.sub.town : anim.sub.town + anim.sub.lost) : st.town
  const tier = visualTier(prog.tracks?.city || 0)

  /* ---------------- scene ---------------- */
  const laneRow = (lane) => {
    const sub = shownSub, g = sub ? sub.lanes[lane] : null, fg = fc?.[lane], lr = pv?.[lane]
    const walls = (phase === 'plan' || phase === 'mid' ? draftState.walls : st.walls)[lane]
    const tempK = phase === 'plan' || phase === 'mid' ? draftState.temp?.kind?.[lane] : null
    const t = g ? g.t : fg?.t, nLabel = g ? `×${g.n}` : fg ? (fg.lo === fg.hi ? `×${fg.lo}` : `×${fg.lo}–${fg.hi}`) : ''
    const nShow = g ? Math.min(3, g.n) : fg ? Math.min(3, fg.lo) : 0
    const walking = anim?.step === 'walk', clash = anim?.step === 'clash' || anim?.step === 'hit'
    const leak = g?.leak ?? lr?.leak
    return (
      <div key={lane} className={`relative flex-1 min-h-0 border-b border-white/20 ${tool || (emPick && emPick.id !== 'reposition') ? 'bg-amber-200/20' : ''}`} onClick={() => tapLane(lane)} data-testid={`sg-lane-${lane}`}>
        <span className="absolute left-1 top-0.5 text-[11px] font-bold text-white bg-black/55 rounded px-1 z-10">{SV.LANES[lane]}</span>
        {walls > 0 && <span className="absolute left-[15%] bottom-1 z-10 text-[12px] font-black bg-stone-600 text-white border-2 border-slate-900 rounded px-1" data-testid={`sg-wall-${lane}`}><EmoText text={`🧱${walls > 1 ? '×2' : ''}`} size={13} /></span>}
        {tempK && <span className="absolute left-[15%] top-0.5 z-10 text-[13px]" title={SV.BUILD[tempK].th}><EmoText text={SV.BUILD[tempK].icon} size={16} /></span>}
        {[1, 0].map((back) => { const slot = SV.slotOf(lane, back === 1), u = SV.UNITS.find((x) => curPlace[x] === slot)
          return <button key={back} type="button" onClick={(e) => { e.stopPropagation(); tapSlot(slot) }} data-testid={`sg-slot-${slot}`} aria-label={`${SV.LANES[lane]} ${back ? 'แนวหลัง' : 'แนวหน้า'}${u ? ` · ${SV.UNIT_TH[u]}` : ''}`}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (drag) putUnit(drag, slot); setDrag(null) }}
            className={`absolute top-1/2 -translate-y-1/2 rounded-md border-2 grid place-items-center ${cursor === slot ? 'border-amber-300' : 'border-white/50'} ${sel && !u ? 'bg-emerald-300/30 gb-pulse' : 'bg-black/20'}`}
            style={{ left: back ? '22%' : `calc(22% + ${slotW + 6}px)`, width: slotW, height: Math.max(44, Math.min(laneH - 6, slotW * 1.15)) }}>
            {u ? <span draggable={phase === 'plan'} onDragStart={() => setDrag(u)} className={`relative ${sel === u ? 'drop-shadow-[0_0_6px_#fbbf24]' : ''} ${clash && !back ? 'fx-pop' : ''}`}><Actor who={SV.UNIT_SPRITE[u]} size={spr} act={clash ? 'atk' : 'idle'} /><span className="absolute -top-1 -right-2 text-[10px] bg-white rounded px-0.5 border border-slate-900">{SV.UNIT_ICON[u]}</span></span>
              : <span className="text-white text-[10px] font-bold [text-shadow:0_1px_2px_#000]">{back ? 'หลัง' : 'หน้า'}</span>}
          </button> })}
        {t && <div className="absolute bottom-0.5 flex items-end gap-0.5 transition-all pointer-events-none" style={{ right: walking ? '-25%' : clash || anim?.step === 'sum' ? '22%' : '1%', transitionDuration: `${dur('walk', pref)}ms`, opacity: phase === 'wait' && !anim ? 0.55 : 1 }}>
          {Array.from({ length: nShow }, (_, i) => <span key={i} style={{ marginLeft: i ? -Math.round(spr * 0.4) : 0 }}><Actor who={`mon:${monOf(run, t)}`} size={spr} face="left" /></span>)}
          <span className={`ml-0.5 text-[11px] font-black text-white rounded px-1 ${TYPE_BG[t]}`} data-testid={`sg-enemy-${lane}`}>{t}{nLabel}</span>
        </div>}
        {(lr || g) && <span className={`absolute right-1 top-0.5 z-10 text-[11px] font-bold rounded px-1 ${leak > 0 ? 'bg-rose-700 text-white' : 'bg-emerald-700 text-white'}`} data-testid={`sg-lanepv-${lane}`}>ภัย {(g || lr).threat} · กัน {(g || lr).def}{(g || lr).red ? ` · ลด ${(g || lr).red}` : ''} → {leak > 0 ? `รั่ว ${leak}` : 'กันอยู่'}</span>}
        {anim?.step === 'hit' && g?.leak > 0 && <span className="absolute left-[6%] top-1/2 -translate-y-1/2 text-[18px] font-black text-rose-300 fx-pop" style={{ textShadow: '2px 2px 0 #000' }}>−{g.leak}</span>}
      </div>)
  }
  const scene = (
    <div ref={sceneRef} className="absolute inset-0 pt-8 flex" aria-label="สนามรบ 3 เลน">
      <div className="w-[13%] shrink-0 relative grid place-items-center" aria-hidden>
        <img data-sg-town src={`./sprites/bld_tower_${tier === 'master' ? 3 : tier === 'basic' ? 1 : 2}.png`} alt="" className={`w-[90%] max-w-[90px] ${anim?.step === 'hit' && anim.sub.lost ? 'gb-hit' : ''}`} style={{ imageRendering: 'pixelated' }} />
      </div>
      <div className="flex-1 flex flex-col">{[0, 1, 2].map(laneRow)}</div>
      {anim?.step === 'sum' && <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-black/75 text-white rounded-lg px-3 py-2 text-[15px] font-bold z-20" data-testid="sg-sum"><span className="act-float">คลื่น {anim.sub.day + 1}.{anim.sub.s + 1}: {anim.sub.lost ? `เมืองเสีย ${anim.sub.lost}` : 'กันได้หมด!'}</span></div>}
    </div>)
  const hud = <>
    <HudChip icon="🏰" label="City" value={`${town}/${st.max}`} tone={town <= st.max * 0.5 ? 'bad' : town < st.max * 0.8 ? 'warn' : 'good'} testid="sg-hp" />
    <HudChip icon="📅" title="วัน/คลื่น" value={sg ? `Day ${Math.min(st.day + 1, 3)}/3 · ${phase === 'mid' ? 2 : 1}` : 'Day —/3'} testid="sg-day" />
    {(phase === 'plan' || phase === 'mid') && <HudChip icon="📦" title="เสบียง" value={`${supplyLeft}/${P.supply}`} tone="mana" testid="sg-supply" />}
  </>

  /* ---------------- panel ---------------- */
  const tray = (phase === 'plan' || emPick?.id === 'reposition') && (
    <div className="flex gap-1 overflow-x-auto" data-testid="sg-tray">{SV.UNITS.map((u, i) => <button key={u} type="button" draggable onDragStart={() => setDrag(u)} onClick={() => setSel(sel === u ? null : u)} data-testid={`sg-unit-${u}`}
      className={`px-btn !py-1 !px-2 min-h-[48px] shrink-0 ${sel === u ? 'ring-2 ring-amber-500' : ''}`}><Actor who={SV.UNIT_SPRITE[u]} size={30} /><span className="text-[12px] leading-tight text-left">{SV.UNIT_TH[u]}<span className="block text-[10px] text-slate-600">หน้า {SV.CONTRIB.front[u]} · หลัง {SV.CONTRIB.back[u]}</span></span><kbd className="hidden md:inline text-[10px] font-mono bg-white/70 border border-slate-400 rounded px-1">{i + 1}</kbd></button>)}</div>)
  const buildPalette = (phase === 'plan' || phase === 'mid') && (
    <div className="space-y-1" data-testid="sg-builds"><b className="text-[13px]"><En t="Structures" th="สิ่งก่อสร้าง เลือกแล้วแตะเลน" /> </b>
      <div className="grid grid-cols-2 gap-1">{Object.entries(SV.BUILD).map(([k, B]) => { const why = [0, 1, 2].every((l) => SV.buildWhy(run, draftState, k, l)) ? SV.buildWhy(run, draftState, k, 0) : ''
        return <button key={k} type="button" disabled={!!why} onClick={() => setTool(tool === k ? null : k)} data-testid={`sg-build-${k}`} title={why || undefined} className={`px-btn !flex-col !gap-0 min-h-[52px] ${tool === k ? 'ring-2 ring-amber-500' : ''}`}>
          <span className="text-[13px] font-bold"><EmoText text={B.icon} size={14} /> {B.th} · {SV.costOf(run, k)}📦</span><span className="text-[10px] leading-tight">{why || `${B.what(P)}${phase === 'mid' && k !== 'wall' ? ' · ใช้ได้อีกระลอกเดียววันนี้' : ''}`}</span></button> })}</div>
      {builds.length > 0 && <div className="flex flex-wrap gap-1 text-[12px]">{builds.map((b, i) => <button key={i} type="button" className="px-tab min-h-[36px] !text-[12px]" onClick={() => setBuilds(builds.filter((_, j) => j !== i))}>{SV.BUILD[b.b].icon} {SV.LANES[b.lane]} ✕</button>)}</div>}
    </div>)
  const emBox = phase === 'mid' && (
    <div className="space-y-1" data-testid="sg-emerg"><b className="text-[13px]">Emergency Orders · เหลือ {P.emerg - em.length} (ไม่ใช้ก็ได้)</b>
      <div className="grid grid-cols-2 gap-1">{Object.entries(SV.EMERG).map(([k, E]) => { const probe = k === 'reposition' ? { id: k, unit: 'knight', to: (curPlace.knight + 1) % 6 } : k === 'shadow' ? { id: k, lane: 0, mode: 'def' } : { id: k, lane: [0, 1, 2].find((l) => !SV.emergWhy(run, { ...st, emUsed: em.map((x) => x.id) }, { id: k, lane: l })) ?? 0 }
        const why = SV.emergWhy(run, { ...st, emUsed: em.map((x) => x.id) }, probe)
        return <button key={k} type="button" disabled={!!why} onClick={() => setEmPick(emPick?.id === k ? null : { id: k, ...(k === 'shadow' ? { mode: 'def' } : {}) })} data-testid={`sg-em-${k}`} title={why || undefined} className={`px-btn !flex-col !gap-0 min-h-[52px] ${emPick?.id === k ? 'ring-2 ring-amber-500' : ''}`}>
          <span className="text-[13px] font-bold"><EmoText text={E.icon} size={14} /> {E.th}</span><span className="text-[10px] leading-tight">{why || (k === 'reposition' ? 'เลือกหน่วยแล้วแตะช่อง' : E.what)}</span></button> })}</div>
      {emPick?.id === 'shadow' && <div className="flex gap-1">{[['def', '+2 ป้องกัน'], ['cut', '−2 ภัย']].map(([m, l]) => <button key={m} type="button" className={`px-tab min-h-[36px] ${emPick.mode === m ? 'on' : ''}`} onClick={() => setEmPick({ ...emPick, mode: m })}>{l}</button>)}</div>}
      {emPick && <div className="text-[12px] text-amber-800 font-bold">{emPick.id === 'reposition' ? 'เลือกหน่วย แล้วแตะช่องปลายทาง' : 'แตะเลนในฉาก'}</div>}
      {em.length > 0 && <div className="flex flex-wrap gap-1 text-[12px]">{em.map((e, i) => <button key={i} type="button" className="px-tab min-h-[36px] !text-[12px]" onClick={() => setEm(em.filter((_, j) => j !== i))}>{SV.EMERG[e.id].icon} {e.id === 'reposition' ? `${SV.UNIT_TH[e.unit]}→${SV.LANES[e.to >> 1]}${e.to & 1 ? 'หลัง' : 'หน้า'}` : SV.LANES[e.lane]} ✕</button>)}</div>}
    </div>)
  const fcBox = fc && <div className="px-inner p-2 text-[12px]" data-testid="sg-forecast"><b className="text-[13px]"><En t="Wave Forecast" th="พยากรณ์คลื่นวันนี้" /> </b>{[0, 1].filter((s) => phase === 'plan' || s === 1).map((s) => { const f2 = SV.forecastOf(run, st.day * 2 + s); return <div key={s}>คลื่น {s + 1}: {f2.map((g, l) => `${SV.LANES[l]} ${SV.ETYPE[g.t].th} ${g.lo === g.hi ? g.lo : `${g.lo}–${g.hi}`}`).join(' · ')}</div> })}
    <div className="text-slate-600 mt-0.5">{[...new Set(fc.map((g) => g.t))].map((t) => `${t}=${SV.ETYPE[t].th}: ${SV.ETYPE[t].what}`).join(' · ')}</div></div>
  const log = st.subs.length > 0 && <div className="text-[12px] text-slate-700" data-testid="sg-log">{st.subs.map((x) => `วัน ${x.day + 1}.${x.s + 1} −${x.lost}`).join(' · ')}</div>
  const startBox = phase === 'start' && <div className="space-y-2">
    <div className="text-[13px]">{v1 ? 'มี Siege แบบเดิมค้างอยู่ ทำให้จบก่อน' : usedWeek ? 'สัปดาห์นี้ป้องกันเมืองไปแล้ว ศึกใหม่มาวันจันทร์' : 'ศึก 3 วัน วันละ 2 คลื่น วางทีมก่อนคลื่นแรก ใช้คำสั่งฉุกเฉินก่อนคลื่นที่สอง'}</div>
    <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="ระดับความยาก">{Object.entries(SV.DIFF).map(([k, D]) => <button key={k} type="button" role="radio" aria-checked={diff === k} className={`px-tab justify-center min-h-[44px] ${diff === k ? 'on' : ''}`} onClick={() => setDiff(k)} data-testid={`sg-diff-${k}`}>{D.th}</button>)}</div>
    <div className="flex items-center gap-1 flex-wrap"><Chips size={13} items={[{ e: '⚔', v: 'ยาก +1', tip: 'ยาก: ศัตรู +1 ทุกกลุ่ม', tone: 'warn' }, { e: '⚔', v: 'เชี่ยวชาญ +1 · 🌾−1', tip: 'เชี่ยวชาญ: ศัตรู +1 และเสบียง −1', tone: 'warn' }, { e: '🎁', v: '=', tip: 'รางวัลเท่ากันทุกระดับ' }]} /><Info label="ระดับความยาก">ยาก: ศัตรู +1 ทุกกลุ่ม · เชี่ยวชาญ: +1 และเสบียง −1 · ล็อกตอนเริ่ม รางวัลเท่ากันทุกระดับ</Info></div></div>
  // V2: day 2 opens with last night's loss and the weakest lane; day 3 shows the HP needed to keep gold
  const brief = sg && !st.over && st.day > 0 && phase === 'plan' && (() => {
    const prev = st.subs.filter((x) => x.day === st.day - 1), lost = prev.reduce((a, x) => a + x.lost, 0)
    const byLane = [0, 1, 2].map((l) => ({ l, leak: prev.reduce((a, x) => a + x.lanes[l].leak, 0), gap: Math.min(...prev.map((x) => x.lanes[l].def - x.lanes[l].threat)) }))
    const weak = lost > 0 ? byLane.reduce((a, b) => (b.leak > a.leak ? b : a)) : byLane.reduce((a, b) => (b.gap < a.gap ? b : a))
    const laneTh = ['บน', 'กลาง', 'ล่าง'][weak.l]
    return <div className="px-inner p-2 text-[13px] bg-amber-50" data-testid="sg-brief"><b>เมื่อคืนเสีย {lost} HP</b> • จุดที่อ่อนที่สุด: เลน{laneTh} {lost > 0 ? `(รั่ว ${weak.leak})` : `(ป้องกันเหลือ ${weak.gap >= 0 ? '+' : ''}${weak.gap})`}
      {st.day === SV.DAYS - 1 && <div className="text-[12px] mt-0.5" data-testid="sg-gold-line">วันสุดท้าย: ถ้าอยากได้เหรียญทอง ต้องเหลือ HP อย่างน้อย {Math.ceil(0.8 * st.max)} (ตอนนี้ {st.town})</div>}</div>
  })()
  const panel = (
    <div className="space-y-2 text-[14px]">
      <div className="px-inner p-2" data-testid="sg-camp"><b className="text-[15px]">🏰 {C.th}</b> <span className="text-[12px]">· {SV.DIFF[run.diff].th}</span><div className="text-[12px] text-slate-700">{C.what}</div></div>
      
      {startBox}{brief}{fcBox}
      {sel && <div className="text-[12px] font-bold text-amber-800">เลือก {SV.UNIT_TH[sel]} แล้ว · แตะช่องในเลนเพื่อวาง</div>}
      {buildPalette}{emBox}
      {phase === 'wait' && <div className="px-inner p-2 text-[13px]" data-testid="sg-wait">วันนี้รับครบ 2 คลื่นแล้ว เมืองเหลือ {st.town}/{st.max} · กำแพงคงอยู่ พรุ่งนี้จัดทีมใหม่ได้ฟรี</div>}
      {log}
    </div>)
  const primary = phase === 'start' ? <ActBtn primary size="lg" disabled={usedWeek || v1} why={v1 ? 'มีศึกแบบเดิมค้างอยู่' : 'สัปดาห์นี้ป้องกันแล้ว'} onClick={start} kbd="Enter" testid="sg-start">🏰 เริ่มป้องกันเมือง</ActBtn>
    : anim ? <ActBtn size="lg" onClick={skip} kbd="Space" testid="sg-skip">SKIP</ActBtn>
    : phase === 'plan' ? <ActBtn primary size="lg" onClick={() => start1()} kbd="Enter" testid="sg-go1">⚔️ เริ่มคลื่นที่ 1{pv ? ` (คาดเสีย ${pv.reduce((a, x) => a + x.leak, 0)})` : ''}</ActBtn>
    : phase === 'mid' ? <ActBtn primary size="lg" onClick={() => start2()} kbd="Enter" testid="sg-go2">⚔️ รับคลื่นที่ 2{pv ? ` (คาดเสีย ${pv.reduce((a, x) => a + x.leak, 0)})` : ''}</ActBtn>
    : phase === 'over' ? <ActBtn primary size="lg" onClick={claim} kbd="Enter" testid="sg-claim">🏅 สรุปศึกและรับรางวัล</ActBtn> : null
  const tree = <UpgradeTree game="siege" prog={prog} week={wkp} activeRun={!!sg} onUpgrade={(t) => rpg.actUpgradeTrack('siege', t)} />
  const book = <div className="space-y-2" data-testid="sg-book"><b><En t="City Flags" th="ธง 12 ศึก แสดงเหรียญที่ดีที่สุด" /> </b><div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">{SV.CAMPAIGNS.map((c) => { const b = prog.best?.[c.id] || 0; return <div key={c.id} className={`rounded border-2 p-1.5 text-[12px] ${b ? 'bg-white border-slate-400' : 'bg-slate-100 border-slate-300 text-slate-500'}`}><b>{c.th}</b><span className="block">{['ยังไม่เคยเจอ', '🥉', '🥈', '🥇'][b]}</span><span className="block text-[13px]" data-testid={`sg-flags-${c.id}`}>{Object.entries(SV.FLAGS).map(([fk, F]) => <span key={fk} title={`${F.th}: ${F.how}`} style={{ opacity: prog.flags?.[c.id]?.includes(fk) ? 1 : 0.2 }}>{F.icon}</span>)}</span></div> })}</div>
    <b><En t="Collected Flags" th="ภาพสะสม ได้ศึกละครั้ง เมื่อเล่นเองครบ 6 ระลอก" /> </b><div className="text-[12px] space-y-0.5">{Object.values(SV.FLAGS).map((F) => <div key={F.th}><EmoText text={F.icon} size={13} /> <b>{F.th}</b> — {F.how}</div>)}</div>
    <b><En t="Unit Mastery" th="ความชำนาญของแต่ละหน่วย" /> </b><div className="text-[12px]">{SV.UNITS.map((u) => `${SV.UNIT_TH[u]} ${prog.masteryByContent?.[u] || 0} ศึก`).join(' · ')} · ขั้น 1 ที่ 3 ศึก, ขั้น 3 ที่ 10 ศึก</div></div>
  const howto = <div className="space-y-1.5 text-[14px]"><b>How to Play</b><ol className="list-decimal pl-5 space-y-1"><li>ป้องกันเมือง 3 วัน วันละ 2 คลื่น HP เมืองนับต่อเนื่องทั้งศึก</li><li>วางสมาชิก 4 คนลง 6 ช่อง (3 เลน มีช่องหน้ากับหลัง) แต่ละเลนบอกแรงศัตรู / แรงป้องกัน / ส่วนที่จะหลุดเข้าเมือง ก่อนกดยืนยัน</li><li>ใช้เสบียงของวันสร้างกำแพง (อยู่ถาวร) หรือกับดัก หอธนู เต็นท์พยาบาล (อยู่แค่วันนั้น) สร้างได้วันละ 2 ครั้ง</li><li>หลังคลื่นแรกใช้คำสั่งฉุกเฉิน 1 อย่าง (ย้ายตำแหน่ง เสริมกำลัง ซ่อมกำแพง หรือทหารเงา)</li><li>วันที่ไม่ได้เข้ามา ทีมจะยืนตำแหน่งเริ่มต้นเอง · HP เมืองเหลือ 80% ขึ้นไปได้ทอง 50% ขึ้นไปได้เงิน</li></ol></div>
  return (
    <ActivityShell id="siege" title={title} status={`${C.th} · ${SV.DIFF[run.diff].th}`} onClose={onClose} bg="stage_siege" hud={hud} keys={keys} tray={tray} sceneH={portrait ? Math.round(Math.max(220, Math.min(340, window.innerHeight * 0.38))) : undefined}
      onCancel={() => { if (anim) { skip(); return true } if (sel || tool || emPick) { setSel(null); setTool(null); setEmPick(null); return true } return false }}
      shortcuts={[['1–4', 'เลือกหน่วย'], ['ลูกศร', 'เลือกช่อง'], ['Enter', 'วาง / เริ่มคลื่น'], ['B', 'สิ่งก่อสร้าง'], ['E', 'ฉุกเฉิน'], ['Space', 'ข้ามแอนิเมชัน']]}
      scene={scene} panel={panel} primary={primary} tabs={{ upgrade: tree, collection: book, howto }}
      overlay={fight != null ? <ArcadePlay rpg={rpg} game="siege" seed={`${sg?.id || run.week}:${st.day}:${fight}`} opt={{ lanes: SV.waveOf(run, st.day * 2 + fight).map((g) => ({ t: g.t, n: g.n })), hard: Math.min(3, { normal: 0, hard: 1, expert: 2 }[run.diff] + (st.day > 1 ? 1 : 0)), walls: st.walls }} look={look} gain="กันได้ดี ศัตรูหลุดเข้าเมืองน้อยลงสูงสุด 2 · ข้ามก็ได้ผลตามแผน" onDone={(r) => (fight ? start2 : start1)(r?.q || 0)} /> : res && <ResultSheet outcome={res.medal ? 'win' : 'fail'} medal={res.medal} title={res.medal ? `ป้องกันเมืองสำเร็จ · ${MEDAL_TH[res.medal]}` : 'เมืองแตก'}
        why={[`🏰 HP เมือง ${res.st.town}/${res.st.max} (${Math.round((res.st.town / res.st.max) * 100)}%)`, `🌊 รับ ${res.st.subs.length}/6 คลื่น · เสียรวม ${res.st.subs.reduce((a, x) => a + x.lost, 0)}`, `ทอง ≥${Math.ceil(0.8 * res.st.max)} HP · เงิน ≥${Math.ceil(0.5 * res.st.max)} · ทองแดง เมืองยังอยู่`]}
        reward={[`🎟️ ตั๋ว +${res.added}${res.pending ? ` · ค้างรับ ${res.pending} (เข้าสัปดาห์หน้า)` : ''}`, `📦 วัสดุ +${res.mats}`, ...(res.flags || []).map((x) => `${SV.FLAGS[x].icon} ธงใหม่: ${SV.FLAGS[x].th}`)]}
        progress={{ xp: res.xp, tk: res.tk, over: res.xpOver, levelUp: res.levelUp }} actions={[{ label: 'OK', primary: true, onClick: () => setRes(null), testid: 'sg-ok' }]} />} />)
}
