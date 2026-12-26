/**
 * Fishing V3 board (spec §18.12). States: idle → cast (rod swing, splash) → wait (bobber) → bite (6 s hook meter)
 * → reel (hold / toggle / assisted, 250 ms ticks) → result. The engine (lib/activities/fish.js) decides everything;
 * this file only reads the saved cast (farm.pond.v3), drives the input clock and draws the scene.
 * - Hold: press and hold the big reel button / mouse / Space; release to relax. Toggle: tap/Space switches pull↔relax.
 *   Assisted: choose ดึง / ผ่อน / สลับ for the next 4 ticks with a preview, no time limit.
 * - The reel clock only runs while the tab is visible; leaving pauses and needs "เล่นต่อ".
 * - Upgrades show in the scene: rod colour/glow, thicker line, bright float, wider green band, a clutch badge.
 */
import { En } from '../EnTitle'
import { Chips, Help, Info, practiceChip } from '../IconChips'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as HF from '../../lib/herbFish'
import * as FV from '../../lib/activities/fish'
import { progOf, visualTier } from '../../lib/activities/progress'
import { todayBkk, leftText } from '../../lib/bkkDate'
import { weekKey } from '../../lib/town'
import { Actor } from '../GameScene'
import { Emo, EmoText } from '../px'
import { ActivityShell, HudChip, ActBtn, ResultSheet } from './ActivityShell'
import { UpgradeTree } from './MasteryKit'
import { useHold } from './input'
import { useMotionPref, dur } from './motion'
import { sfx } from '../../lib/sfx'
import { rewardPop, burst, fly, floatText, shake, flashEl, motionOn } from '../../lib/juice'
import { bestMoment, touchedAt } from '../../lib/arcade/touch'
import Aquarium, { pondOf } from '../aqua/Aquarium'
import { FishBook } from '../aqua/Book'
import { FishPic } from '../aqua/Pic'
import { fishUrl } from '../aqua/art'
import { giantLook } from '../aqua/giantLook'
import { CatchShow, PierAir } from './Pier'
import ArcadePlay, { StageDoor } from '../arcade/Play'
import * as AQ from '../../lib/aqua'
import { benchOf, gainRows } from '../../lib/bench'

const ROD_C = { basic: '#7c4a1e', reinforced: '#2563eb', advanced: '#7c3aed', master: '#f59e0b' }
const nextMidnightBkk = () => { const b = new Date(Date.now() + 7 * 3600e3); b.setUTCHours(24, 0, 0, 0); return b.getTime() - 7 * 3600e3 }
const RAR_TH = HF.RARITY_TH
const sz = (rar) => ({ common: 'เล็ก', uncommon: 'กลาง', rare: 'ใหญ่', epic: 'ใหญ่มาก' }[rar])

/** the pond scene, laid out in the art's own 960×540 space (stage_fish, object-cover + bottom) so the hero stands on the pier */
const ZONE_TINT = ['none', 'hue-rotate(-25deg) saturate(1.1)', 'hue-rotate(70deg) saturate(1.2)', 'sepia(.5) saturate(1.3)', 'hue-rotate(185deg) brightness(.95)']
function useBox() {
  const ref = useRef(null), [b, setB] = useState({ w: 0, h: 0 })
  useEffect(() => { const el = ref.current?.parentElement; if (!el) return; const ro = new ResizeObserver(() => setB({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); return () => ro.disconnect() }, [])
  return [ref, b]
}
const act2sp = { current: 'f_danio_rerio' } // the fish on the line, for the leap picture
/** big shadows gliding under the water; tap the water to choose where to cast (nearer the marked shadow = a quicker bite) */
const SHADOWS = [[52, 84, 9, 0, 1], [40, 90, 13, -4, 0.6], [62, 80, 16, -9, 0.75]]
/** where a rod pulled back by (dx, dy) lets the float land, 0…1 of the scene */
const throwTo = (dx, dy, w, h, X, Y) => { const d = Math.min(1, Math.hypot(dx, dy) / Math.max(90, Math.min(w, h) * 0.42)), up = Math.max(0, Math.min(1, 0.25 + dy / Math.max(90, h * 0.4))); return { d, x: Math.min(w - 78, X(440 + 480 * d)) / w, y: Math.max(Y(352), Math.min(h - 20, Y(505 - 140 * up))) / h } }
function PondScene({ phase, r, held, tr, pref, aim, onAim, onCast, onHook, onEarly, act, rar, lean = 0, side = 0, nib = 0, rain = false, hookW = 0 }) {
  const [ref, { w, h }] = useBox(), [pull, setPull] = useState(null), dn = useRef(null)
  const sc = Math.max(w / 960, h / 540) || 1, ox = (w - 960 * sc) / 2, oy = h - 540 * sc
  const X = (x) => ox + x * sc, Y = (y) => oy + y * sc
  const tier = visualTier(tr.rod || 0), lineW = 1.5 + Math.min(2, Math.floor((tr.line || 0) / 2)), floatGlow = (tr.float || 0) >= 3
  const tension = r?.T ?? 50, bob = phase === 'wait' ? 'act-bob' : phase === 'bite' ? 'act-bite' : ''
  const back = pull && pull.on ? pull : null, bend = phase === 'reel' ? Math.max(0, tension - 30) * 0.55 : phase === 'bite' ? 10 : 0
  const tip = back ? { x: X(250 - 60 * back.d), y: Y(140 + 20 * back.d) } : { x: X(352 + lean * 26 + bend * 0.25), y: Y(150 - (held ? 12 : 0) + bend) }, base = { x: X(300), y: Y(250) }
  const bob0 = aim ? { x: Math.min(w - 20, Math.max(X(430), aim.x * w)), y: Math.min(h - 18, Math.max(Y(345), aim.y * h)) } : { x: X(600), y: Y(390) }
  const land = back ? { x: back.x * w, y: back.y * h } : null, hard = phase === 'reel' && tension > 78
  const jump = act === 'jump'
  const fishX = phase === 'reel' ? Math.min(w - 30, bob0.x + (tension - 50) * 1.2 * sc + 24 * sc + side * 105 * sc) : bob0.x + 40 * sc, fishY = Math.min(h - 10, bob0.y + 20 * sc)
  const bobP = phase === 'reel' ? { x: fishX - 24 * sc, y: fishY - 14 * sc } : bob0
  const sag = phase === 'reel' ? (tension > 70 ? 10 : tension < 30 ? 90 : 45) : 70
  return (
    <div ref={ref} className="absolute inset-0" aria-hidden style={{ touchAction: phase === 'idle' ? 'none' : undefined }} data-testid="fish-scene"
      onPointerDown={(e) => { if (phase === 'bite') { onHook?.(e); return } if (phase === 'wait') { onEarly?.(); return } if (phase !== 'idle' || !onAim) return; dn.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture?.(e.pointerId) }}
      onPointerMove={(e) => { const q = dn.current; if (!q || !onCast || phase !== 'idle') return; const dx = e.clientX - q.x, dy = e.clientY - q.y; if (Math.hypot(dx, dy) < 22) { if (pull) setPull(null); return } setPull({ on: true, ...throwTo(dx, dy, w, h, X, Y) }) }}
      onPointerUp={(e) => { const q = dn.current; dn.current = null; if (!q || phase !== 'idle') return; if (pull) { const p = { x: pull.x, y: pull.y }; setPull(null); onCast?.(p); return } const b = e.currentTarget.getBoundingClientRect(), y = (e.clientY - b.top) / b.height, x = (e.clientX - b.left) / b.width; if (y * h > Y(335) && x * w > X(420)) onAim({ x, y }) }} onPointerCancel={() => { dn.current = null; setPull(null) }}>
      <PierAir rain={rain} calm={pref.reduced} top={Math.max(0.3, Math.min(0.8, Y(335) / Math.max(1, h)))} />
      {(phase === 'idle' || phase === 'cast' || phase === 'wait') && SHADOWS.map(([a, b, d, dl, k], i) => <i key={i} className={`fish-swim ${pref.reduced ? 'still' : ''} ${i === 0 && (rar === 'rare' || rar === 'epic') ? `glow-${rar}` : ''}`} data-swim={i} style={{ left: `${a}%`, top: `${b - (i % 2) * 6}%`, width: 150 * sc * k * (i ? 0.75 : { common: 0.6, uncommon: 0.8, rare: 1.05, epic: 1.35 }[rar] || 0.8), height: 44 * sc * k, animationDuration: `${d}s`, animationDelay: `${dl}s` }} />)}
      {phase === 'idle' && !land && <span className="fish-aim" style={{ left: bob0.x, top: bob0.y }} data-testid="fish-aim" />}
      {land && <span className="fish-aim big" style={{ left: land.x, top: land.y }} />}
      {phase === 'idle' && !land && onCast && <span className="fish-pull" style={{ left: Math.max(112, X(300)), top: Y(300) }}>ลากถอยหลังแล้วปล่อย = เหวี่ยง</span>}
      {phase === 'wait' && nib > 0 && !pref.reduced && <i key={nib} className="fish-swim fish-nibble" style={{ left: bob0.x, top: bob0.y + 14 * sc, width: 90 * sc, height: 26 * sc }} />}
      <div className="absolute" style={{ left: X(120), top: Y(150) }}><Actor who="npc_fisher" size={108 * sc} /></div>
      <div className="absolute" style={{ left: X(230), top: Y(128) }} data-hero><Actor who="hero" size={132 * sc} act={phase === 'cast' ? 'atk' : 'idle'} /></div>
      <svg className="absolute inset-0 pointer-events-none" width={w} height={h}>
        <path d={`M${base.x} ${base.y} Q ${base.x + (tip.x - base.x) * 0.35 - bend * 0.2 * sc} ${base.y + (tip.y - base.y) * 0.85 - bend * 0.9 * sc} ${tip.x} ${tip.y}`} stroke="#0b1220" fill="none" strokeWidth={Math.max(5, 9 * sc)} strokeLinecap="round" /><path d={`M${base.x} ${base.y} Q ${base.x + (tip.x - base.x) * 0.35 - bend * 0.2 * sc} ${base.y + (tip.y - base.y) * 0.85 - bend * 0.9 * sc} ${tip.x} ${tip.y}`} stroke={ROD_C[tier]} fill="none" strokeWidth={Math.max(3, 6 * sc)} strokeLinecap="round" />
        {land && <path d={`M${tip.x} ${tip.y} Q ${(tip.x + land.x) / 2} ${Math.min(tip.y, land.y) - 150 * sc * (0.5 + back.d * 0.7)} ${land.x} ${land.y}`} stroke="#fde047" fill="none" strokeWidth="4" strokeDasharray="3 11" strokeLinecap="round" />}
        {tier === 'master' && <circle cx={tip.x} cy={tip.y} r={Math.max(3, 5 * sc)} fill="#fde68a" />}
        {phase !== 'idle' && <path d={`M${tip.x} ${tip.y} Q ${(tip.x + bobP.x) / 2} ${Math.max(tip.y, bobP.y) + sag * sc} ${bobP.x} ${bobP.y}`} stroke={hard ? '#fca5a5' : '#f8fafc'} fill="none" strokeWidth={lineW + (hard ? 1 : 0)} className={hard && !pref.reduced ? 'fish-tremble' : ''} />}
      </svg>
      {phase !== 'idle' && <div className={`absolute ${pref.reduced ? '' : bob}`} style={{ left: bobP.x, top: bobP.y, transform: 'translate(-50%,-50%)' }} data-bobber>
        <div className={phase === 'cast' && !pref.reduced && pref.speed !== 0 ? 'juice-cast' : ''} style={{ '--fx': `${tip.x - bobP.x}px`, '--fy': `${tip.y - bobP.y}px`, animationDuration: `${dur('cast', pref)}ms` }}><div className="rounded-full border-2 border-slate-900" style={{ width: Math.max(12, 22 * sc), height: Math.max(15, 28 * sc), background: 'linear-gradient(180deg,#ef4444 50%,#fff 50%)', boxShadow: floatGlow ? '0 0 8px 3px rgba(250,204,21,.9)' : undefined }} /></div>
        {phase === 'wait' && !pref.reduced && <span className="absolute left-1/2 top-3 -translate-x-1/2 w-10 h-2 rounded-[50%] border-2 border-white/70 act-ripple" />}
      </div>}
      {phase === 'bite' && hookW > 0 && <span className="fish-ring" style={{ left: bob0.x, top: bob0.y }}><i style={{ width: 44 + hookW * 200, height: 44 + hookW * 200 }} /><i className="in" style={{ width: 44 + hookW * 100, height: 44 + hookW * 100 }} /><b data-ring /></span>}
      {phase === 'reel' && side !== 0 && <span className={`fish-side ${side < 0 ? 'l' : 'r'}`} data-ok={lean === -side ? 1 : 0} style={{ left: fishX, top: fishY - 58 * sc }} data-testid="fish-side">{side < 0 ? '◀◀' : '▶▶'}</span>}
      {(phase === 'bite' || phase === 'reel') && <div data-fishshadow className="absolute rounded-[50%] bg-slate-900/45 transition-[left] duration-300" style={{ left: fishX, top: fishY, width: 120 * sc, height: 36 * sc, transform: 'translate(-50%,-50%)', boxShadow: rar === 'epic' ? '0 0 22px 6px rgba(253,224,71,.75)' : rar === 'rare' ? '0 0 18px 4px rgba(192,132,252,.7)' : undefined }} />}
      {phase === 'reel' && jump && !pref.reduced && <img src={fishUrl(act2sp.current)} alt="" className="fish-leap" style={{ left: fishX, top: fishY, width: 130 * sc }} />}
      {phase === 'bite' && <div className="absolute left-1/2 top-[18%] -translate-x-1/2 text-[22px] font-black text-amber-200 fx-pop" style={{ textShadow: '2px 2px 0 #000' }}>BITE!</div>}
      {(tr.clutch || 0) >= 5 && <span className="absolute right-1 bottom-1 text-[11px] font-bold bg-black/60 text-amber-200 rounded px-1">🛡️ เบรกรอก</span>}
    </div>)
}

/** tension gauge: 0–100 with the real safe band, number and a label (never colour only) */
function Tension({ enc, r }) {
  const T = r?.T ?? 50, [lo, hi] = enc.band, lab = T >= 85 ? ['ตึงอันตราย', 'bg-rose-600'] : T <= 15 ? ['หย่อนอันตราย', 'bg-rose-600'] : T >= lo && T <= hi ? ['ปลอดภัย', 'bg-emerald-600'] : T > hi ? ['ตึง', 'bg-amber-500'] : ['หย่อน', 'bg-amber-500']
  return (
    <div className="space-y-1" data-testid="fish-tension" data-t={T} aria-live="off">
      <div className="flex items-center gap-2 text-[13px]"><b>Line Tension</b><span className={`text-white rounded px-1.5 text-[12px] font-bold ${lab[1]}`}>{lab[0]}</span><span className="num ml-auto font-bold">{T}</span></div>
      <div className="relative h-6 bg-slate-300 border-2 border-slate-900 rounded overflow-hidden">
        <div className="absolute inset-y-0 bg-emerald-400/80" style={{ left: `${lo}%`, width: `${hi - lo}%` }} />
        <div className="absolute inset-y-0 bg-rose-500/70" style={{ left: '90%', right: 0 }} /><div className="absolute inset-y-0 bg-rose-500/70" style={{ left: 0, width: '6%' }} />
        <div className="absolute inset-y-[-2px] w-1.5 bg-slate-900" style={{ left: `calc(${T}% - 3px)` }} />
      </div>
      <div className="flex justify-between text-[11px] text-slate-600"><span>หย่อน</span><span>ช่วงปลอดภัย {lo}–{hi}</span><span>ตึง</span></div>
      <div className="flex items-center gap-2 text-[13px]"><b>Distance</b><div className="flex-1 h-3.5 bg-slate-200 border border-slate-900 rounded overflow-hidden"><div className="h-full bg-sky-500" style={{ width: `${Math.round(r?.P ?? 0)}%` }} /></div><span className="num font-bold w-10 text-right" data-testid="fish-progress">{Math.round(r?.P ?? 0)}%</span></div>
    </div>)
}

/* juice (owner 18 Dec 2026): sounds, splashes, shakes and the catch flying to the hero. Presentation only. */
const q = (sel) => document.querySelector(`[data-board] ${sel}`)
const WATER = ['#e0f2fe', '#7dd3fc', '#38bdf8', '#fff']
const splashAt = (sel, n = 14, spread = 60) => { const el = q(sel); if (!el) return false; burst(el, { n, colors: WATER, spread, size: 6, up: 1.1, ms: 700 }); return true }

const giantGain = (pd, z) => (!pd.giants?.[z] ? 'ชนะครั้งแรก = ถ้วย เกล็ดมุก 3 และเศษอุปกรณ์ 5' : pd.giants[z].wk !== weekKey() ? 'ชนะ = เกล็ดมุก 2 (สัปดาห์ละครั้ง) และสถิติขนาดในสมุด' : 'ชนะ = สถิติขนาดในสมุด เกล็ดมุกของสัปดาห์นี้ได้แล้ว')
export default function FishV3({ rpg, onClose, title = 'ตกปลา' }) {
  const [page, setPage] = useState(null), [giant, setGiant] = useState(null) // the aquarium, the book, a giant fight
  const f = rpg.farm || {}, pd = { fish: {}, dex: {}, pity: {}, zone: 'z0', ...(f.pond || {}) }
  const day = todayBkk(), dd = pd.day?.d === day ? pd.day : { n: 0 }, left = HF.POND_CASTS - dd.n
  const prog = progOf(f.act || {}, 'fish'), tr = prog.tracks || {}, wk = f.act?.week?.fish?.wk === weekKey() ? f.act.week.fish : { xp: 0, tk: 0 }
  // V2 "ฝึกฟรี": a cast held only in memory (no cast used, no fish, no EXP, no book, no pity). Same engine and input clock.
  const [practice, setPractice] = useState(false), pRef = useRef(null), [, bumpP] = useState(0)
  const api = useMemo(() => {
    if (!practice) return { cur: () => rpg.farm?.pond?.v3, start: rpg.fishV3Start, bite: rpg.fishV3Bite, hook: rpg.fishV3Hook, reel: rpg.fishV3Reel, quit: rpg.fishV3Quit }
    const set = (x) => { pRef.current = x; bumpP((n) => n + 1) }
    const end = (cc, forced) => { const r = cc.hook && cc.hook !== 'miss' ? FV.reel(cc.enc, cc.hook, cc.inputs) : null; const out = forced === 'hook' ? { caught: false, why: 'hook' } : forced === 'quit' ? { caught: false, why: 'quit' } : FV.outcome(cc.enc, cc.hook, r); set(null); return { done: true, receipt: { ...out, sp: out.caught ? cc.enc.sp : null, rarity: out.caught ? cc.enc.rarity : null, hook: cc.hook, ratio: r ? Math.round(r.ratio * 100) : 0, practice: true, xp: 0, tk: 0 } } }
    return {
      cur: () => pRef.current,
      start: (b, m) => { const n = Date.now() % 100000, cast = HF.pondCast({ ...pd, pity: {} }, `practice:${n}`, n, pd.zone); const e = FV.encounter({ cast, day: 'practice', n, zid: pd.zone, bait: b, mode: m, tr, masteryN: 0 }); set({ enc: e, hook: null, inputs: [], at: Date.now() }); return e },
      bite: () => { const cc = pRef.current; if (!cc || cc.biteAt) return cc?.biteAt || null; const at = Date.now(); set({ ...cc, biteAt: at }); return at },
      hook: (pos) => { const cc = pRef.current; if (!cc || cc.hook) return null; const hk = pos && typeof pos === 'object' ? (pos.assist === FV.assistRight(cc.enc) ? 'perfect' : 'miss') : FV.judgeHook(cc.enc, pos == null ? null : Math.max(0, Math.min(1, +pos))); if (hk === 'miss') return end({ ...cc, hook: hk }, 'hook'); set({ ...cc, hook: hk }); return { hook: hk } },
      reel: (inputs) => { const cc = pRef.current; if (!cc || !cc.hook || cc.hook === 'miss') return null; const all = [...cc.inputs, ...(inputs || []).slice(cc.inputs.length)].slice(0, FV.TICKS).map(FV.inputOf); const r = FV.reel(cc.enc, cc.hook, all); const cut = r.end ? all.slice(0, r.ticks) : all; if (r.end) return end({ ...cc, inputs: cut }, null); set({ ...cc, inputs: cut }); return { r } },
      quit: () => { const cc = pRef.current; if (!cc) return null; return end(cc, 'quit') },
    }
  }, [practice, rpg]) // eslint-disable-line react-hooks/exhaustive-deps
  const c = practice ? pRef.current : pd.v3, enc = c?.enc
  const [magic, setMagic] = useState(false), nBait = benchOf(rpg.farm).it.bait || 0
  const [bait, setBait] = useState('standard'), [mode, setMode] = useState(() => { try { return localStorage.getItem('vault:fishMode') || 'hold' } catch { return 'hold' } })
  const [phase, setPhase] = useState(c ? (c.hook ? 'paused' : 'paused') : 'idle')
  const [ins, setIns] = useState(c?.inputs || []), [hookMs, setHookMs] = useState(0), [toggleOn, setToggleOn] = useState(false)
  const [result, setResult] = useState(null), [pausedWhy, setPausedWhy] = useState(c ? 'resume' : null)
  const [pref] = useMotionPref()
  const [goTab, setGoTab] = useState(null), [aim, setAim] = useState(null)
  const insRef = useRef(ins); insRef.current = ins
  const hookRef = useRef(c?.hook || null); if (c?.hook) hookRef.current = c.hook
  const encRef = useRef(enc); if (enc) encRef.current = enc
  const clock = useRef({ last: 0, acc: 0, raf: 0 }), needleEl = useRef(null), tenth = useRef(-1)
  const [held, bind, release] = useHold({ active: phase === 'reel' && mode === 'hold', onInterrupt: (why) => pause(why) })
  const heldNow = mode === 'toggle' ? toggleOn : held
  const heldRef = useRef(false); heldRef.current = heldNow
  // the rod: a thumb that slides to a side while it holds, or the arrow keys
  const [lean, setLean] = useState(0), leanRef = useRef(0), x0 = useRef(null), tilt = (v) => { if (leanRef.current !== v) { leanRef.current = v; setLean(v) } }
  const [nib, setNib] = useState(0), biteT = useRef(0), early = useRef(0), nibT = useRef(0), [show, setShow] = useState(null)
  useEffect(() => () => { clearTimeout(biteT.current); clearTimeout(nibT.current) }, [])
  const r = useMemo(() => (enc && c?.hook && c.hook !== 'miss' ? FV.reel(enc, c.hook, ins) : null), [enc, c?.hook, ins])
  useEffect(() => { try { localStorage.setItem('vault:fishMode', mode) } catch { /* private */ } }, [mode])
  const stop = () => cancelAnimationFrame(clock.current.raf)
  useEffect(() => () => stop(), [])
  function pause(why) { if (phase === 'reel' || phase === 'bite') { stop(); release?.(); setPausedWhy(why || 'pause'); setPhase('paused'); flush() } }
  useEffect(() => { const v = () => document.hidden && pause('hidden'); document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v) })
  const flush = () => { const res = api.reel(insRef.current); if (res?.done) finish(res.receipt) }
  const finish = (rc) => {
    stop(); setIns([]); setToggleOn(false)
    if (rc.caught) {
      sfx('catch'); splashAt('[data-fishshadow]', 22, 90) || splashAt('[data-bobber]', 22, 90)
      { const from = q('[data-fishshadow]') || q('[data-bobber]'), to = q('[data-hero]'); if (from && to) fly(from, to, '🐟', { size: 40, ms: 700 }) }
      if (rc.grade === 'perfect') floatText(q('[data-hero]'), 'PERFECT!', { color: '#fde047', crit: true, size: 22 })
      if (rc.record) setTimeout(() => floatText(q('[data-hero]'), 'NEW RECORD!', { color: '#86efac', size: 18 }), 250)
    } else {
      sfx(rc.why === 'snap' ? 'snap' : 'plop'); shake(q('[data-testid=act-scene]'), rc.why === 'snap' ? 1.6 : 0.6)
      floatText(q('[data-bobber]') || q('[data-testid=act-scene]'), rc.why === 'snap' ? 'LINE BROKEN!' : rc.why === 'slack' ? 'หลุด…' : 'พลาด…', { color: '#fca5a5', size: 18 })
    }
    const full = motionOn().full && !pref.reduced, wait = full ? (rc.caught ? 650 : 500) : 0; tilt(0)
    setTimeout(() => { setPhase('idle'); if (full && rc.caught) setShow(rc); else setResult(rc) }, wait)
  }

  // ---- start a cast: swing → splash → wait for the bite (seeded delay) → bite window
  const startCast = () => {
    const e = api.start(bait, mode, magic); if (!e) return; if (magic && nBait < 2) setMagic(false)
    setIns([]); setPhase('cast'); setPausedWhy(null); sfx('cast')
    setTimeout(() => { setPhase('wait'); sfx('splash'); requestAnimationFrame(() => splashAt('[data-bobber]', 12, 45)) }, Math.max(dur('cast', pref), 60))
    // casting near the big shadow brings it sooner (only the waiting time; the fish of this cast is fixed)
    const sw = q('[data-swim="0"]')?.getBoundingClientRect(), ap = q('[data-testid=fish-aim]')?.getBoundingClientRect(), sc = q('[data-testid=act-scene]')?.getBoundingClientRect()
    const near = sw && ap && sc ? Math.max(0, 1 - Math.hypot(sw.left + sw.width / 2 - ap.left - ap.width / 2, sw.top + sw.height / 2 - ap.top - ap.height / 2) / (sc.width * 0.3)) : 0
    if (near > 0.6) setTimeout(() => floatText(q('[data-bobber]'), 'ใกล้เงาพอดี!', { color: '#86efac', size: 18 }), Math.max(dur('cast', pref), 60) + 80)
    const cast = Math.max(dur('cast', pref), 60), wait = e.biteMs * (1 - 0.55 * near) + (pref.reduced ? 0 : 900); early.current = 0; setNib(0)
    waitBite(cast + wait); if (!pref.reduced) nibT.current = setTimeout(() => nibble(), cast + wait * 0.42)
  }
  const waitBite = (ms) => { clearTimeout(biteT.current); biteT.current = setTimeout(() => beginBite(), ms) }
  /** it only tastes: the float dips a little. Striking now scares it off for a moment, twice at most; the fish of this cast stays the same */
  const nibble = () => { setNib((v) => v + 1); sfx('blip') }
  const tooEarly = () => { if (phase !== 'wait' || early.current >= 2) return; early.current++; sfx('plop'); floatText(q('[data-bobber]'), 'ยังไม่กัด ใจเย็นก่อน', { color: '#fca5a5', size: 18 }); waitBite(1100); clearTimeout(nibT.current); nibT.current = setTimeout(() => nibble(), 450) }
  const beginBite = () => {
    const at = api.bite(); setPhase('bite'); runHook(at || Date.now())
    sfx('bite'); requestAnimationFrame(() => { shake(q('[data-testid=act-scene]'), 0.8); splashAt('[data-bobber]', 10, 40); floatText(q('[data-bobber]'), '!', { color: '#fde047', crit: true, size: 30 }) })
  }
  const runHook = (at) => {
    stop()
    const loop = () => {
      const ms = Date.now() - at, k = Math.floor(ms / 100); if (k !== tenth.current) { tenth.current = k; setHookMs(ms) } // the needle is moved without a React render, so it is never behind
      if (needleEl.current && encRef.current) needleEl.current.style.left = `calc(${FV.hookPos(encRef.current, ms) * 100}% - 4px)`
      { const rg = q('[data-ring]'), en = encRef.current; if (rg && en) { const d = Math.abs(FV.hookPos(en, ms) - en.hookAt), z = 44 + d * 400; rg.style.width = rg.style.height = `${z}px`; rg.dataset.on = d <= en.hookW / 4 ? 2 : d <= en.hookW / 2 ? 1 : 0 } }
      if (ms >= FV.HOOK_MS) { const res = api.hook(null); if (res?.done) finish(res.receipt); return }
      clock.current.raf = requestAnimationFrame(loop)
    }
    clock.current.raf = requestAnimationFrame(loop)
  }
  const tapHook = (arg) => {
    if (phase !== 'bite') return
    stop()
    // a touch is judged at the moment the finger landed, against the best needle position of the last 0.09 s (what the screen was showing)
    const ev = arg?.timeStamp != null ? arg : null, en = encRef.current, at = api.cur()?.biteAt
    const pos = arg != null && !ev ? arg : en && at ? FV.hookPos(en, bestMoment(touchedAt(ev) - at, (ms) => Math.abs(FV.hookPos(en, ms) - en.hookAt))) : null
    const res = api.hook(pos); if (!res) return
    if (res.done) return finish(res.receipt)
    hookRef.current = res.hook
    sfx(res.hook === 'perfect' ? 'perfect' : 'hook'); flashEl(q('[data-testid=act-scene]'), res.hook === 'perfect' ? 'rgba(253,224,71,.45)' : 'rgba(255,255,255,.4)')
    floatText(q('[data-bobber]'), res.hook === 'perfect' ? 'PERFECT!' : 'HOOKED!', { color: res.hook === 'perfect' ? '#fde047' : '#86efac', crit: res.hook === 'perfect', size: 20 })
    if (res.hook === 'perfect') burst(q('[data-bobber]'), { n: 16, spread: 70 })
    setPhase('ready'); setTimeout(() => { if (mode !== 'assist') startReel() }, Math.max(400, dur('reveal', pref)))
  }
  // ---- the reel clock: active time only, 250 ms ticks, at most 4 per frame, checkpoint every 4 ticks
  const startReel = () => {
    setPhase('reel'); setPausedWhy(null); stop()
    clock.current.last = performance.now(); clock.current.acc = 0
    const loop = (now) => {
      clock.current.acc += Math.min(1000, now - clock.current.last) * (now < (clock.current.slow || 0) ? 0.4 : 1); clock.current.last = now // a leap passes in slow motion
      let steps = 0, list = insRef.current
      while (clock.current.acc >= FV.TICK_MS && steps < 4) { clock.current.acc -= FV.TICK_MS; steps++; list = [...list, !heldRef.current ? 0 : leanRef.current && leanRef.current === -FV.sideAt(encRef.current, list.length) ? 2 : 1] }
      if (steps) {
        const st = FV.reel(encRef.current, hookRef.current, list)
        setIns(list); insRef.current = list
        reelFx(st, list)
        if (st.end) { const res = api.reel(list); if (res?.done) finish(res.receipt); return }
        if (list.length % 4 === 0) api.reel(list)
      }
      clock.current.raf = requestAnimationFrame(loop)
    }
    clock.current.raf = requestAnimationFrame(loop)
  }
  const reelFx = (st, list) => {
    const T = st?.T ?? 50, en = encRef.current, hi = en?.band?.[1] ?? 70, L = st?.log || []
    if (L.length > 1 && L.at(-1).pull <= -4 && L.at(-2).pull > -4 && !pref.reduced) { clock.current.slow = performance.now() + 700; sfx('splash') }
    if (list[list.length - 1]) sfx('reel')
    if (T >= Math.min(90, hi + 12)) { sfx('strain'); if (list.length % 2 === 0) shake(q('[data-testid=act-scene]'), 0.35) }
    if (list.length % 5 === 0) splashAt('[data-fishshadow]', 6, 35)
  }
  const assistStep = (k) => {
    if (!encRef.current || !hookRef.current) return
    if (phase === 'ready') setPhase('reel')
    const list = [...insRef.current, ...FV.ASSIST[k]]; setIns(list); insRef.current = list
    reelFx(FV.reel(encRef.current, hookRef.current, list), list)
    const res = api.reel(list); if (res?.done) finish(res.receipt)
  }
  const resume = () => {
    const cur = api.cur(); if (!cur) { setPhase('idle'); return }
    setIns(cur.inputs || [])
    if (!cur.hook) { if (cur.biteAt) { setPhase('bite'); runHook(cur.biteAt) } else beginBite(); return }
    if (mode === 'assist') { setPhase('reel'); setPausedWhy(null) } else startReel()
  }
  const quit = () => { stop(); const res = api.quit(); if (res?.done) finish(res.receipt) }

  // ---- keys: Space = hook on a fresh press / hold to reel (hold mode, via useHold) / toggle; Enter = cast; 1–3 assisted
  const keys = {
    Enter: () => (phase === 'idle' && left > 0 ? startCast() : phase === 'paused' ? resume() : null),
    Space: Object.assign((e) => (phase === 'bite' ? tapHook(e) : phase === 'reel' && mode === 'toggle' ? setToggleOn((x) => !x) : null), { repeat: false }),
    Digit1: () => (phase === 'reel' && mode === 'assist' ? assistStep('pull') : phase === 'bite' && mode === 'assist' ? tapHook({ assist: 0 }) : null),
    Digit2: () => (phase === 'reel' && mode === 'assist' ? assistStep('relax') : phase === 'bite' && mode === 'assist' ? tapHook({ assist: 1 }) : null),
    Digit3: () => (phase === 'reel' && mode === 'assist' ? assistStep('alt') : phase === 'bite' && mode === 'assist' ? tapHook({ assist: 2 }) : null),
  }
  if (phase === 'reel' && mode !== 'assist') { keys.ArrowLeft = () => tilt(leanRef.current === -1 ? 0 : -1); keys.ArrowRight = () => tilt(leanRef.current === 1 ? 0 : 1) }
  if (mode === 'hold' && phase === 'reel') delete keys.Space // Space is a hold handled by useHold
  const timing = phase === 'bite' || phase === 'reel'
  const Z = HF.ZONE[pd.zone] || HF.ZONES[0], zi = HF.ZONES.indexOf(Z)
  const showBehavior = enc && (c?.hook || (tr.float || 0) >= 3)

  const hud = <>
    <HudChip icon="🎣" label="Casts" value={`${left}/${HF.POND_CASTS}`} testid="fish-casts" />
    <HudChip icon="🗺️" value={Z.name} />
    {enc && <HudChip icon={showBehavior ? FV.BEHAVIOR[enc.behavior].icon : '❔'} label="Fish" value={showBehavior ? FV.BEHAVIOR[enc.behavior].th : `เงา${sz(enc.rarity)}`} tone="mana" testid="fish-behavior" />}
    {phase === 'reel' && r && <HudChip icon="⏱️" value={`${Math.max(0, Math.ceil((FV.TICKS - ins.length) * FV.TICK_MS / 1000))} วิ`} tone={FV.TICKS - ins.length < 12 ? 'warn' : 'plain'} />}
  </>
  const hookBar = phase === 'bite' && enc && (
    <div className="space-y-1" data-testid="fish-hook">
      <div className="text-[13px] font-bold">แตะตอนวงขาวหุบมาทับวงเขียวที่ทุ่น · เหลือ {Math.max(0, ((FV.HOOK_MS - hookMs) / 1000)).toFixed(1)} วิ</div>
      <div className="relative h-8 bg-slate-300 border-2 border-slate-900 rounded overflow-hidden" onPointerDown={(e) => mode !== 'assist' && tapHook(e)}>
        <div className="absolute inset-y-0 bg-emerald-300" style={{ left: `${(enc.hookAt - enc.hookW / 2) * 100}%`, width: `${enc.hookW * 100}%` }} />
        <div className="absolute inset-y-0 bg-emerald-600" style={{ left: `${(enc.hookAt - enc.hookW / 4) * 100}%`, width: `${enc.hookW * 50}%` }} />
        {mode !== 'assist' && <div ref={needleEl} className="absolute inset-y-0 w-2 bg-slate-900" data-testid="fish-needle" />}
      </div>
    </div>)
  const lastPull = phase === 'reel' && r?.log?.length ? r.log.at(-1).pull : 0, fishAct = lastPull <= -4 ? 'jump' : lastPull >= 5 ? 'run' : null
  if (enc) act2sp.current = enc.sp
  const side = phase === 'reel' && enc && mode !== 'assist' ? FV.sideAt(enc, ins.length) : 0
  const zGiant = AQ.GIANTS[pd.zone], gOpen = AQ.giantOpen(pd, pd.zone), tanks = AQ.inTank(pd).size
  const panel = (
    <div className="space-y-2 text-[14px]">
      {phase === 'idle' && <div className="grid grid-cols-2 gap-1.5">
        <button type="button" className="px-btn justify-center min-h-[52px] font-bold" onClick={() => setPage('aqua')} data-testid="fish-aqua"><FishPic sp="f_carassius_auratus" size={34} /> Aquarium {tanks || ''}</button>
        <button type="button" className="px-btn justify-center min-h-[52px] font-bold" onClick={() => setPage('book')} data-testid="fish-openbook"><EmoText text="📖" size={22} /> Fish Book {HF.kindsFound(pd)}/50</button>
        <button type="button" className={`px-btn col-span-2 justify-center min-h-[52px] font-bold ${gOpen && !pd.giants?.[pd.zone] ? 'ready' : ''}`} disabled={!gOpen} onClick={() => setGiant(pd.zone)} data-testid="fish-giant"><FishPic sp={zGiant.sp} size={44} dim={!pd.giants?.[pd.zone]} /> {gOpen ? `Giant Catch: ${zGiant.th}` : `Giant Catch · พบปลาในน้ำนี้ ${AQ.fishPage(pd, pd.zone)}/${AQ.GIANT_NEED} ชนิด`}</button>
        </div>}
      {phase === 'reel' && side !== 0 && !fishAct && <div className="fish-cue side" data-ok={lean === -side ? 1 : 0}>{lean === -side ? 'ดีมาก! เบนคันสวนทาง ดึงได้เร็วขึ้น' : side < 0 ? 'ปลาวิ่งซ้าย เลื่อนนิ้วไปขวา ▶' : '◀ ปลาวิ่งขวา เลื่อนนิ้วไปซ้าย'}</div>}
      {phase === 'reel' && fishAct && <div className={`fish-cue ${fishAct}`} data-testid="fish-cue">{fishAct === 'jump' ? 'กระโดด! ดึงไว้' : 'พุ่งแรง! ผ่อนสาย'}</div>}
      {phase === 'idle' && <>
        <div className="flex gap-1 overflow-x-auto pb-1" data-testid="fish-zones">{HF.ZONES.map((z) => { const open = HF.zoneOpen(pd, z.id); return <button key={z.id} type="button" disabled={!open} onClick={() => rpg.pondZone(z.id)} className={`px-tab shrink-0 min-h-[44px] !text-[13px] ${pd.zone === z.id ? 'on' : ''}`} title={open ? z.name : `ต้องพบปลา ${z.need} ชนิด`}>{open ? z.name : `🔒 ${z.need} ชนิด`}</button> })}</div>
        <div><b className="text-[13px]"><En t="Bait" th="เหยื่อใช้ฟรี ไม่ต้องซื้อ" /> </b><div className="grid grid-cols-3 gap-1 mt-1" role="radiogroup">{Object.entries(FV.BAIT).map(([k, b]) => <button key={k} type="button" role="radio" aria-checked={bait === k} onClick={() => setBait(k)} data-testid={`bait-${k}`} className={`rounded-lg border-2 p-1.5 text-left min-h-[64px] ${bait === k ? 'border-amber-500 bg-amber-100' : 'border-slate-300 bg-white'}`}><b className="text-[13px] block">{b.th}</b><span className="text-[11px] leading-tight block text-slate-700">{b.what}</span></button>)}</div>{nBait > 0 && !practice && <button type="button" className={`px-tab w-full justify-center min-h-[44px] !text-[13px] mt-1 ${magic ? 'on' : ''}`} aria-pressed={magic} onClick={() => setMagic(!magic)} data-testid="bait-magic"><Emo e="it_rod" size={20} /> เกี่ยวเหยื่อวิเศษเพิ่ม (มี {nBait}): ครั้งนี้มีโอกาสได้ปลาหายากขึ้น</button>}</div>
        {pd.pin && HF.FISH_SP?.[pd.pin] && <div className="px-inner p-1.5 text-[12px]" data-testid="fish-target">📌 เป้าหมาย: <b>{pd.dex[pd.pin] ? HF.FISH_SP[pd.pin].name : '???'}</b> · พบที่ {HF.FISH_SP[pd.pin].zone}{pd.dex[pd.pin] ? ` · จับแล้ว ${pd.dex[pd.pin].n}` : ''}</div>}
        <div><b className="text-[13px]"><En t="Reel Style" th="เลือกก่อนเหวี่ยง ได้รางวัลเท่ากัน" /> </b><div className="grid grid-cols-3 gap-1 mt-1" role="radiogroup">{[['hold', 'กดค้าง'], ['toggle', 'แตะสลับ'], ['assist', 'ช่วยเหลือ']].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => setMode(k)} data-testid={`mode-${k}`} className={`px-tab justify-center min-h-[44px] ${mode === k ? 'on' : ''}`}>{l}</button>)}</div>
          <div className="text-[12px] text-slate-600 mt-1">{mode === 'hold' ? 'กดค้างปุ่มใหญ่ (หรือ Space) = ดึง · ปล่อย = ผ่อน' : mode === 'toggle' ? 'แตะปุ่มใหญ่ (หรือ Space) สลับ ดึง/ผ่อน ไม่ต้องกดค้าง' : 'เลือกทีละ 4 จังหวะ: ดึง / ผ่อน / สลับ พร้อมเห็นผลล่วงหน้า ไม่มีเวลาจำกัด'}</div></div>
        <div className="flex items-center gap-1 flex-wrap"><Chips size={13} items={[{ e: '⭐', v: '+20/ตัว', tip: 'จับปลาได้ 1 ตัว ความชำนาญ +20 EXP', tone: 'gain' }, { e: '📅', v: `${wk.xp}/180`, tip: `EXP สัปดาห์นี้ ${wk.xp}/180` }]} /><Info label="ตกปลา">จับปลาได้ 1 ตัว ความชำนาญ +20 EXP (สูงสุด 180 ต่อสัปดาห์) · อัปเกรดไม่เปลี่ยนโอกาสเจอปลาแต่ละชนิด</Info></div>
      </>}
      {phase === 'cast' && <div className="text-[15px] font-bold">เหวี่ยงเบ็ด…</div>}
      {phase === 'wait' && <div className="text-[15px] font-bold" data-testid="fish-wait">รอปลากิน… ทุ่นกระตุกเบา ๆ คือแค่ชิม รอให้จมก่อนค่อยตวัด</div>}
      {hookBar}
      {phase === 'bite' && mode === 'assist' && <div className="grid grid-cols-3 gap-1.5" data-testid="fish-assist-hook">{FV.ASSIST_SPOTS.map((p, i) => <ActBtn key={i} onClick={() => tapHook({ assist: i })} kbd={String(i + 1)} testid={`assist-hook-${i}`}>{['ซ้าย', 'กลาง', 'ขวา'][i]}</ActBtn>)}</div>}
      {phase === 'ready' && <div className="text-[16px] font-black text-emerald-700" data-testid="fish-ready">ติดเบ็ด! {c?.hook === 'perfect' ? 'จังหวะ PERFECT' : 'จังหวะดี'} · เตรียมดึง</div>}
      {(phase === 'reel' || (phase === 'ready' && mode === 'assist')) && enc && <>
        <Tension enc={enc} r={r} />
        {enc.float >= 2 && r && <div className="text-[12px] text-sky-800" data-testid="fish-forecast">ทุ่นบอกแรงปลา 2 จังหวะถัดไป: {FV.forecast(enc, ins.length).map((x) => (x > 0 ? `ดึงออก ${x}` : x < 0 ? `ผ่อน ${-x}` : 'นิ่ง')).join(' · ')}</div>}
        {mode === 'assist' && (() => { const pv = FV.assistPreview(enc, c.hook, ins); return <div className="grid grid-cols-3 gap-1.5" data-testid="fish-assist">{[['pull', 'ดึง'], ['relax', 'ผ่อน'], ['alt', 'สลับ']].map(([k, l], i) => <button key={k} type="button" onClick={() => assistStep(k)} data-testid={`assist-${k}`} className="px-btn !flex-col !gap-0 justify-center min-h-[64px] w-full"><b className="text-[16px]">{l} <kbd className="hidden md:inline text-[11px] font-mono bg-white/70 border border-slate-400 rounded px-1">{i + 1}</kbd></b><span className="text-[12px] leading-tight">ตึง → {pv[k].T}</span><span className="text-[12px] leading-tight font-bold">{pv[k].end === 'caught' ? 'จับได้!' : pv[k].end === 'snap' ? '⚠️ สายขาด' : pv[k].end === 'slack' ? '⚠️ หลุด' : `ดึง ${pv[k].P}%`}</span></button>)}</div> })()}
      </>}
      {phase === 'paused' && <div className="px-inner p-2 space-y-1" data-testid="fish-paused"><b>PAUSED</b><div className="text-[13px]">{pausedWhy === 'resume' ? 'มีรอบที่ค้างอยู่จากครั้งก่อน เล่นต่อจากเดิมได้' : 'เกมหยุดเวลาไว้ตอนออกจากหน้าจอ กดเล่นต่อเมื่อพร้อม'}</div></div>}
      {pd.v3last && phase === 'idle' && <div className="text-[12px] text-slate-600">ครั้งล่าสุด: {pd.v3last.caught ? `จับได้ ${HF.FISH_SP[pd.v3last.sp]?.name} (${pd.v3last.weightG.toLocaleString()} กรัม)` : FV.WHY_TH[pd.v3last.why]}</div>}
    </div>)
  const primary = phase === 'idle' && practice ? <div className="flex gap-1.5 w-full"><ActBtn primary size="lg" disabled={!HF.zoneOpen(pd, pd.zone)} why="แหล่งน้ำนี้ยังไม่เปิด" onClick={startCast} kbd="Enter" testid="fish-practice-cast">🎯 เหวี่ยงฝึก (ไม่นับโควตาวันนี้)</ActBtn><ActBtn onClick={() => setPractice(false)} testid="fish-practice-off">ออกจากโหมดฝึก</ActBtn></div>
    : phase === 'idle' && left <= 0 ? <div className="flex gap-1.5 w-full items-center"><span className="text-[12px] flex-1" data-testid="fish-out">วันนี้เหวี่ยงครบแล้ว · เหวี่ยงได้ใหม่ {leftText(nextMidnightBkk(), Date.now())}</span><ActBtn primary size="lg" onClick={() => setPractice(true)} testid="fish-practice">🎯 ฝึกฟรี</ActBtn></div>
    : phase === 'idle' ? <ActBtn primary size="lg" disabled={left <= 0 || !HF.zoneOpen(pd, pd.zone)} why={left <= 0 ? `วันนี้เหวี่ยงครบ ${HF.POND_CASTS} ครั้งแล้ว · เหวี่ยงได้ใหม่ ${leftText(nextMidnightBkk(), Date.now())}` : 'แหล่งน้ำนี้ยังไม่เปิด'} onClick={startCast} kbd="Enter" testid="fish-cast">{left > 0 ? `🎣 เหวี่ยงเบ็ด • เหลือ ${left} → ${left - 1}` : '🎣 วันนี้เหวี่ยงครบแล้ว'}</ActBtn>
    : phase === 'bite' && mode !== 'assist' ? <ActBtn primary size="xl" onDown={(e) => tapHook(e)} kbd="Space" testid="fish-hook-btn">ตวัด!</ActBtn>
    : phase === 'reel' && mode === 'hold' ? <button type="button" {...bind} onPointerDown={(e) => { x0.current = e.clientX; tilt(0); bind.onPointerDown(e) }} onPointerMove={(e) => { if (!heldRef.current || x0.current == null) return; const d = e.clientX - x0.current; tilt(d < -24 ? -1 : d > 24 ? 1 : 0) }} onPointerUp={(e) => { x0.current = null; tilt(0); bind.onPointerUp(e) }} data-testid="fish-reel" className={`w-full min-h-[100px] rounded-xl border-[3px] border-slate-900 text-[19px] font-black select-none ${held ? 'bg-sky-500 text-white' : 'bg-sky-100'}`}>{held ? (lean < 0 ? '◀ กำลังดึง เบนคันไปซ้าย' : lean > 0 ? 'กำลังดึง เบนคันไปขวา ▶' : 'กำลังดึง… เลื่อนนิ้วซ้ายขวาเพื่อเบนคัน') : 'กดค้างเพื่อดึง / ปล่อยเพื่อผ่อน'}</button>
    : phase === 'reel' && mode === 'toggle' ? <ActBtn primary={toggleOn} size="xl" onDown={() => setToggleOn((x) => !x)} kbd="Space" testid="fish-toggle">{toggleOn ? 'กำลังดึง (แตะเพื่อผ่อน)' : 'กำลังผ่อน (แตะเพื่อดึง)'}</ActBtn>
    : phase === 'paused' ? <div className="grid grid-cols-2 gap-2"><ActBtn primary size="lg" onClick={resume} kbd="Enter" testid="fish-resume">CONTINUE</ActBtn><ActBtn size="lg" onClick={quit} testid="fish-quit">ปล่อยตัวนี้ไป</ActBtn></div>
    : null
  const book = (
    <div className="space-y-2" data-testid="fish-booktab">
      <button type="button" className="px-btn ready w-full justify-center min-h-[56px] font-black" onClick={() => setPage('book')} data-testid="fish-openbook2"><EmoText text="📖" size={22} /> Fish Book {HF.kindsFound(pd)}/50</button>
      <button type="button" className="px-btn w-full justify-center min-h-[52px] font-bold" onClick={() => setPage('aqua')}><FishPic sp="f_carassius_auratus" size={34} /> Aquarium · กล่องปลา {Object.keys(pd.fish).length} ตัว</button>
      <div className="grid grid-cols-2 gap-1 text-[12px]" data-testid="fish-frames">{HF.ZONES.map((z) => <span key={z.id} className="px-inner px-2 py-1">{z.name} <b className="num">{AQ.fishPage(pd, z.id)}/10</b></span>)}</div>
    </div>)
  const tree = <UpgradeTree game="fish" prog={prog} week={wk} activeRun={!!c} onUpgrade={(t) => rpg.actUpgradeTrack('fish', t)}
    preview={(t, rk) => t === 'rod' ? <div className="h-4 rounded" style={{ background: ROD_C[visualTier(rk)] }} title="สีคันเบ็ด" /> : t === 'line' ? <div className="bg-slate-800" style={{ height: 1 + Math.min(2, Math.floor(rk / 2)) }} /> : t === 'float' ? <div className="w-4 h-5 rounded-full border-2 border-slate-900 mx-auto" style={{ background: 'linear-gradient(180deg,#ef4444 50%,#fff 50%)', boxShadow: rk >= 3 ? '0 0 8px 3px rgba(250,204,21,.9)' : 'none' }} /> : null} />
  const howto = <div className="space-y-1.5 text-[14px]"><b>How to Play</b><ol className="list-decimal pl-5 space-y-1"><li>เลือกแหล่งน้ำ เหยื่อ และวิธีดึงรอก แล้วกดเหวี่ยงเบ็ด (เหวี่ยงได้วันละ 5 ครั้ง)</li><li>จะเหวี่ยงเองก็ได้: ลากนิ้วถอยหลังบนฉาก ดูเส้นโค้ง แล้วปล่อย</li><li>ทุ่นกระตุกเบา ๆ คือปลาแค่ชิม รีบตวัดปลาจะตกใจถอยไปครู่หนึ่ง · รอทุ่นจมและขึ้น “BITE!” ก่อน</li><li>แตะตอนวงขาวหุบมาทับวงเขียวที่ทุ่น (มีเวลา 6 วินาที) วงเขียวเข้มด้านในคือจังหวะ PERFECT</li><li>ตอนดึง ปลาจะวิ่งซ้ายขวา เลื่อนนิ้วบนปุ่ม (หรือกดลูกศรซ้ายขวา) ไปทางตรงข้าม จะดึงได้เร็วขึ้น ไม่ทำก็ไม่เสียอะไร</li><li>คุมเข็มความตึงให้อยู่ในช่วงสีเขียว: ดึงแล้วสายตึงขึ้น ผ่อนแล้วสายหย่อนลง ปลาแต่ละชนิดกระชากไม่เหมือนกัน</li><li>ตึงเกิน 95 ติดกัน 3 จังหวะ สายขาด · ต่ำกว่า 5 ติดกัน 3 จังหวะ ปลาหลุด · ดึงครบ 100% ภายใน 12 วินาที จับได้</li><li>ได้ผล “PERFECT” เมื่อตวัดตรงจังหวะพอดี และคุมเข็มในช่วงสีเขียวได้ 80% ของเวลา</li></ol><div className="text-[13px] text-slate-600">โหมดช่วยเหลือได้รางวัลเท่ากัน · อัปเกรดทำให้ช่วงปลอดภัยกว้างขึ้น ดึงเร็วขึ้น และเห็นนิสัยปลาก่อน</div></div>
  const sp = result?.sp && HF.FISH_SP[result.sp]
  return (
    <ActivityShell practice={<StageDoor rpg={rpg} game="angler" e="🎣" th="Giant Catch" />} goTab={goTab} id="fish" title={title} status={`วันนี้เหลือ ${left} ครั้ง`} onClose={() => { if (timing) pause('exit'); onClose?.() }} bg={`fish_z${zi}`} bgFilter={ZONE_TINT[zi] === 'none' ? undefined : ZONE_TINT[zi]}
      hud={hud} timing={timing} onPause={pause} keys={keys}
      shortcuts={[['Enter', 'เหวี่ยงเบ็ด / เล่นต่อ'], ['Space', 'ตวัด · กดค้างดึง (โหมดกดค้าง) · สลับ (โหมดแตะ)'], ['1–3', 'ปุ่มโหมดช่วยเหลือ']]}
      scene={<PondScene phase={phase === 'ready' || phase === 'paused' ? (c?.hook ? 'reel' : c ? 'wait' : 'idle') : phase} r={r} held={heldNow} tr={tr} pref={pref} aim={aim} onHook={mode !== 'assist' ? tapHook : null} onAim={(p) => { setAim(p); sfx('tap') }} onCast={phase === 'idle' && !show && !result && (practice || left > 0) && HF.zoneOpen(pd, pd.zone) ? (p) => { setAim(p); setTimeout(startCast, 30) } : null} onEarly={tooEarly} act={fishAct} rar={enc?.rarity} lean={lean} side={side} nib={nib} rain={['rain', 'storm'].includes(rpg.weather)} hookW={mode !== 'assist' && enc ? enc.hookW : 0} />}
      panel={panel} primary={primary}
      tabs={{ upgrade: tree, collection: book, howto }}
      overlay={giant ? <ArcadePlay rpg={rpg} game="angler" seed={`giant:${giant}:${Date.now() % 1e5 | 0}`} opt={{ hard: AQ.GIANTS[giant].hard }} look={giantLook(giant)} gain={giantGain(pd, giant)} skipText="กลับ" quitText="กลับ" onDone={(res) => { const z = giant; setGiant(null); const g = res && rpg.pondGiant(z, res); if (g) { floatText({ x: innerWidth / 2, y: innerHeight * 0.4 }, `${AQ.GIANTS[z].th} ${g.kg} กก.${g.best ? ' สถิติใหม่!' : ''}`, { size: 24, crit: true }); if (g.gain) rewardPop({ title: 'Giant Catch · ของที่ได้', items: gainRows(g.gain).map(([e, v]) => ({ e, v })) }); setPage('book') } }} /> : page === 'aqua' ? <Aquarium rpg={rpg} onClose={() => setPage(null)} /> : show ? <CatchShow rc={show} onDone={() => { const rc = show; setShow(null); if (rc) setResult(rc) }} /> : page === 'book' ? <FishBook rpg={rpg} pd={pondOf(rpg)} onClose={() => setPage(null)} onGiant={(z) => { setPage(null); setGiant(z) }} /> : result && <ResultSheet outcome={result.caught ? 'win' : 'fail'} title={`${result.practice ? '🎯 ฝึก: ' : ''}${result.caught ? `จับได้ ${sp?.name || ''}` : 'ปลาหลุด'}`} medal={null}
        why={result.caught ? [`🐟 ${sp?.name} · ${RAR_TH[sp?.rarity] || ''} · ${result.grade === 'perfect' ? 'PERFECT' : 'ดี'}`, `⚖️ น้ำหนัก ${result.weightG.toLocaleString()} กรัม${result.record ? ' · สถิติใหม่ของชนิดนี้!' : ''}`, `🎯 ตวัด ${result.hook === 'perfect' ? 'PERFECT' : 'ดี'} · อยู่ในช่วงปลอดภัย ${result.ratio}%`, ...(result.isNew ? ['📖 ชนิดใหม่ในสมุดปลา!'] : [])] : [`❌ ${FV.WHY_TH[result.why] || 'พลาด'}`, result.why === 'snap' ? '💡 ผ่อนเมื่อเข็มเข้าใกล้สีแดงขวา' : result.why === 'slack' ? '💡 ดึงเมื่อเข็มลงไปทางซ้ายมาก' : result.why === 'hook' ? '💡 กดตอนเข็มอยู่ในโซนเขียว' : '']}
        reward={result.practice ? [practiceChip('โหมดฝึก: ไม่ได้ปลา ไม่มี EXP/ตรา ไม่ลงสมุด และไม่นับโควตา')] : result.caught ? [{ e: '🐟', v: '+1', tip: 'ปลาเข้ากล่องปลาแล้ว (ขาย/ทำเสบียง/ปล่อย ได้ตามเดิม)', tone: 'gain' }] : []}
        progress={result.practice ? undefined : { xp: result.xp, tk: result.tk, over: result.over, levelUp: result.levelUp }}
        actions={[{ label: result.practice ? 'ฝึกต่อ' : left > 0 ? 'เหวี่ยงต่อ' : 'ตกลง', primary: true, onClick: () => setResult(null), testid: 'fish-again' }, { label: 'อัปเกรด', onClick: () => { setResult(null); setGoTab({ t: 'upgrade', n: Date.now() }) }, testid: 'fish-to-upgrade' }]} />} />)
}
