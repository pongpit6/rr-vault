/* ตั้งแคมป์: the camp scene (drawn over the current map's backdrop, by time of day) and the camp card (rest / routines /
 * life skills). Rules: lib/camp.js. Art: PixelLab tent, fire, routine props and sit-down poses (camp_* in /sprites). */
import { En } from './EnTitle'
import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { SHEETS } from '../lib/spriteSheets'
import { heroSheet, sitSheet } from '../lib/heroStage'
import { todOf, phaseArt } from '../lib/timeOfDay'
import { ROUTINES, ROUTINE_BY_ID, perkAt, LS_MAX, CAMP_SUP_DAYS, LS_XP, WORK_MS, WORK_DAY, REST_H, REST_SLEEP_H, REST_DAY_MAX, workingNow } from '../lib/camp'
import { MATS } from '../lib/farmData'
import { CAMP_LORE } from '../lib/eqLore'
import { Portrait } from './RpgBits'
import { Sheet } from './ui'
import { Help } from './IconChips'
import { Emo } from './px'
import { bkkDayOf, bkkDayEnd, bkNow } from '../lib/bkkDate'
import { Dots } from './Dots'

const W = 400, H = 180, GY = 168
const MAP_GROUND = { meadow: 93, forest: 82, mine: 88, swamp: 95, desert: 95, snow: 112, volcano: 100, shadow: 102, core: 88 }
/** sit-down loops, 5 frames of 64×64: four by PixelLab, the hero's other 30 outfits by GPT after our own pictures (28 Dec 2026) */
const SIT = 5
const sitOf = sitSheet
/* the work scenes (PixelLab, one per routine, 4 times of day): feet row (of 120) and the spots that move.
   fx: [type, x, y, size/extra] with x, y as fractions of the picture. glow = lamp/fire/crystal light, spark = rising embers,
   smoke = rising puffs, twinkle = crystal glints, dust = motes in a light beam, shimmer = light on water.
   amb: [PixelLab ambient sprite, count, size, motion, times of day] */
export const WS = {
  mine: { ground: 101, fx: [['glow', 0.14, 0.42, 16, '#fbbf24'], ['glow', 0.755, 0.43, 16, '#fbbf24'], ['glow', 0.955, 0.43, 16, '#fbbf24'], ['twinkle', 0.68, 0.24], ['twinkle', 0.92, 0.12], ['twinkle', 0.47, 0.61], ['twinkle', 0.02, 0.7], ['glow', 0.68, 0.26, 14, '#7dd3fc'], ['glow', 0.47, 0.62, 12, '#7dd3fc'], ['shimmer', 0.33, 0.5, 0.05], ['shimmer', 0.3, 0.6, 0.06]], amb: [['am_bird', 2, 18, 'fly', 'md'], ['am_bat', 2, 16, 'fly', 'en'], ['am_firefly', 4, 12, 'flutter', 'n']] },
  train: { ground: 101, fx: [['glow', 0.46, 0.27, 40, '#38bdf8'], ['glow', 0.34, 0.35, 20, '#38bdf8'], ['glow', 0.585, 0.36, 20, '#38bdf8'], ['twinkle', 0.46, 0.18], ['twinkle', 0.5, 0.36], ['twinkle', 0.36, 0.3], ['glow', 0.15, 0.46, 14, '#fbbf24'], ['glow', 0.855, 0.32, 14, '#fbbf24']], amb: [['am_bird', 2, 18, 'fly', 'md'], ['am_butterfly', 2, 15, 'flutter', 'd'], ['am_firefly', 5, 12, 'flutter', 'n']] },
  pray: { ground: 101, fx: [['glow', 0.07, 0.36, 14, '#fbbf24'], ['glow', 0.265, 0.37, 14, '#fbbf24'], ['glow', 0.07, 0.66, 14, '#fbbf24'], ['glow', 0.765, 0.52, 14, '#fbbf24'], ['shimmer', 0.8, 0.66, 0.08], ['shimmer', 0.9, 0.69, 0.06], ['shimmer', 0.59, 0.47, 0.03]], amb: [['am_petal', 6, 12, 'fall', 'mde'], ['am_butterfly', 2, 15, 'flutter', 'md'], ['am_dragonfly', 1, 16, 'fly', 'de'], ['am_firefly', 6, 12, 'flutter', 'n']] },
  study: { ground: 102, indoor: true, fx: [['glow', 0.3, 0.26, 18, '#fbbf24'], ['glow', 0.69, 0.26, 18, '#fbbf24'], ['glow', 0.765, 0.44, 10, '#fde68a'], ['glow', 0.79, 0.42, 10, '#fde68a'], ['glow', 0.965, 0.53, 16, '#60a5fa'], ['twinkle', 0.965, 0.5], ['dust', 0.33, 0.35, 0.14], ['dust', 0.4, 0.5, 0.12]], amb: [['am_moth', 1, 12, 'flutter', 'en']] },
  smith: { ground: 98, fx: [['glow', 0.84, 0.62, 30, '#f97316'], ['spark', 0.84, 0.6], ['smoke', 0.89, 0.07], ['glow', 0.955, 0.4, 14, '#fbbf24'], ['shimmer', 0.24, 0.66, 0.06], ['shimmer', 0.585, 0.6, 0.01]], amb: [['am_bird', 2, 18, 'fly', 'md'], ['am_chicken', 1, 16, 'walk', 'md'], ['am_ember', 3, 10, 'rise', 'mden'], ['am_firefly', 4, 12, 'flutter', 'n']] },
  farm: { ground: 96, fx: [['shimmer', 0.42, 0.55, 0.1], ['shimmer', 0.5, 0.6, 0.1], ['shimmer', 0.38, 0.62, 0.08], ['glow', 0.1, 0.5, 12, '#fbbf24']], amb: [['am_butterfly', 3, 15, 'flutter', 'md'], ['am_bird', 2, 18, 'fly', 'md'], ['am_dragonfly', 2, 16, 'fly', 'de'], ['am_duck', 1, 16, 'walk', 'md'], ['am_firefly', 8, 12, 'flutter', 'n']] },
  garden: { ground: 101, fx: [['shimmer', 0.11, 0.66, 0.03], ['glow', 0.82, 0.58, 12, '#fde68a']], amb: [['am_butterfly', 4, 15, 'flutter', 'md'], ['am_bee', 3, 11, 'flutter', 'd'], ['am_leaf', 4, 12, 'fall', 'mde'], ['am_bird', 1, 18, 'fly', 'md'], ['am_firefly', 8, 12, 'flutter', 'n']] },
  cook: { ground: 101, fx: [['glow', 0.13, 0.48, 26, '#f97316'], ['spark', 0.13, 0.45], ['smoke', 0.085, 0.2], ['glow', 0.255, 0.42, 14, '#fbbf24'], ['glow', 0.945, 0.42, 14, '#fbbf24']], amb: [['am_butterfly', 2, 15, 'flutter', 'md'], ['am_bird', 2, 18, 'fly', 'md'], ['am_cat', 1, 16, 'walk', 'mde'], ['am_firefly', 6, 12, 'flutter', 'n']] },
}
const PH = { morning: 'm', day: 'd', evening: 'e', night: 'n' }

/** a backdrop picture placed like the hunt: feet row `ground` (of 120) sits on the scene's ground line */
const bgTop = (ground) => GY - 2 * ground
/** code effects of a work scene (only light, sparks, smoke, glints: the objects are PixelLab art) */
function SceneFx({ ws, tod, top }) {
  const pos = (x, y) => ({ left: `${x * 100}%`, top: `${((top + y * 240) / H) * 100}%` })
  const night = tod === 'night' || tod === 'evening'
  return (
    <>
      {ws.fx.map(([t, x, y, a, c], i) => {
        if (t === 'glow') { const d = (a / W) * 100 * (night ? 1.6 : 1); return <span key={i} className="ws-glow" style={{ ...pos(x, y), width: `${d}%`, aspectRatio: '1', background: `radial-gradient(circle, ${c}${night ? 'cc' : '77'}, transparent 70%)`, animationDelay: `${(i % 5) * 0.37}s` }} /> }
        if (t === 'spark') return Array.from({ length: 6 }, (_, j) => <span key={`${i}-${j}`} className="ws-spark" style={{ ...pos(x + (j - 2.5) * 0.006, y), background: j % 2 ? '#fde047' : '#fb923c', '--dx': `${(j - 2.5) * 3}px`, animationDelay: `${j * 0.21}s` }} />)
        if (t === 'smoke') return Array.from({ length: 4 }, (_, j) => <span key={`${i}-${j}`} className="ws-smoke" style={{ ...pos(x, y), animationDelay: `${j * 0.9}s` }} />)
        if (t === 'twinkle') return <span key={i} className="ws-twinkle" style={{ ...pos(x, y), animationDelay: `${(i % 7) * 0.31}s` }} />
        if (t === 'dust') return Array.from({ length: 8 }, (_, j) => <span key={`${i}-${j}`} className="ws-dust" style={{ ...pos(x + ((j * 37) % 100) / 100 * a, y + ((j * 53) % 100) / 100 * a), animationDelay: `${j * 0.5}s` }} />)
        if (t === 'shimmer') return <span key={i} className="ws-shimmer" style={{ ...pos(x, y), width: `${a * 100}%`, animationDelay: `${(i % 4) * 0.6}s` }} />
        return null
      })}
    </>
  )
}
/** PixelLab ambient creatures moved by time (the same sprites as the hunt maps) */
function Ambient({ list, tod, now }) {
  const t = now / 1000, out = []
  for (const [sp, n, size, mo, ph] of list) {
    if (ph && !ph.includes(PH[tod])) continue
    for (let i = 0; i < n; i++) {
      const k = i * 1.7 + sp.length
      let x = 0, y = 0, flip = false
      if (mo === 'fly') { x = ((t * 22 + i * 157 + sp.length * 31) % 480) - 40; y = 20 + ((i * 29) % 40) + Math.sin(t * 1.3 + k) * 5 }
      else if (mo === 'flutter') { x = 40 + ((i * 97 + sp.length * 13) % 320) + Math.sin(t * 0.6 + k) * 24; y = 70 + ((i * 41) % 70) + Math.sin(t * 1.7 + k) * 8; flip = Math.cos(t * 0.6 + k) < 0 }
      else if (mo === 'fall') { x = 30 + ((i * 89) % 340) + Math.sin(t * 0.9 + k) * 12; y = ((t * 16 + i * 47) % 200) - 20 }
      else if (mo === 'rise') { x = 330 + ((i * 13) % 20) + Math.sin(t * 2 + k) * 4; y = 150 - ((t * 14 + i * 31) % 90) }
      else if (mo === 'walk') { const span = 120, p = ((t * 6 + i * 60) % (2 * span)); x = 60 + (p < span ? p : 2 * span - p); y = GY - size + 2; flip = p >= span }
      out.push(<img key={`${sp}-${i}`} src={`./sprites/${sp}.png`} alt="" className="absolute pointer-events-none" style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(size / W) * 100}%`, imageRendering: 'pixelated', transform: flip ? 'scaleX(-1)' : undefined }} />)
    }
  }
  return <>{out}</>
}

const useNow = (ms) => { const [t, setT] = useState(Date.now()); useEffect(() => { const iv = setInterval(() => setT(Date.now()), ms); return () => clearInterval(iv) }, [ms]); return t }

/** an animated 64px-strip sprite, sized to h (px of the 400×180 scene, scaled with the scene) */
function Strip({ src, n, seq, fps = 6, x, h = 46, flip = false, now }) {
  const order = seq || Array.from({ length: n }, (_, i) => i), f = order[Math.floor((now / 1000) * fps) % order.length]
  return (
    <div className="absolute pointer-events-none" style={{ left: `${(x / W) * 100}%`, bottom: `${((H - GY) / H) * 100}%`, width: `${(h / W) * 100}%`, aspectRatio: '1', transform: `translateX(-50%)${flip ? ' scaleX(-1)' : ''}`,
      backgroundImage: `url(./sprites/${src}.png)`, backgroundSize: `${n * 100}% 100%`, backgroundPosition: `${(f / Math.max(1, n - 1)) * 100}% 0`, imageRendering: 'pixelated' }} />
  )
}
const Prop = ({ k, x, h = 34, now, anim }) => anim
  ? <Strip src={`camp_${k}`} n={anim} x={x} h={h} now={now} fps={8} />
  : <img src={`./sprites/camp_${k}.png`} alt="" className="absolute -translate-x-1/2 pointer-events-none" style={{ left: `${(x / W) * 100}%`, bottom: `${((H - GY) / H) * 100}%`, width: `${(h / W) * 100}%`, imageRendering: 'pixelated' }} />

/** which sheet a member uses (the hero follows the worn outfit or skin) */
const sheetOf = (sprite, kind) => { const nm = heroSheet(`${sprite}_${kind}`); return SHEETS[nm] ? nm : `${sprite}_${kind}` }

/** the camp scene: tent, fire and the members resting (pose by time of day). Workers are at their work place (WorkGrid). */
export function CampScene({ rpg, mapId }) {
  const now = useNow(120), tod = todOf().id, camp = rpg.camp
  const members = rpg.party.filter((p) => p.joined)
  const resting = members.filter((p) => !workingNow(camp, p.id, now))
  const away = members.length - resting.length
  const pose = (p) => {
    if (tod === 'night') return 'sleep'
    if (tod === 'morning') return 'idle'
    return ['hero', 'mage', 'ranger', 'healer'].includes(p.sprite) ? 'sit' : 'idle' // tests/check-blow.mjs: every outfit has its strip
  }
  const sleepers = resting.filter((p) => pose(p) === 'sleep').length
  const ground = MAP_GROUND[mapId] || 100, top = bgTop(ground)
  return (
    <div className="relative w-full overflow-hidden" style={{ aspectRatio: `${W} / ${H}`, background: '#bae6fd' }} data-testid="camp-scene" data-tod={tod}>
      <img src={`./sprites/${phaseArt(`map_${mapId}`, tod)}.png`} alt="" className="absolute left-0 w-full" style={{ top: `${(top / H) * 100}%`, height: `${(240 / H) * 100}%`, imageRendering: 'pixelated' }} />
      {tod === 'night' && <div className="absolute inset-0 bg-indigo-950/25 pointer-events-none" />}
      <Prop k="tent" x={70} h={70} now={now} />
      {sleepers > 0 && <div className="absolute text-[11px] font-bold text-white drop-shadow animate-pulse" style={{ left: '22%', bottom: '58%' }}>Z z z</div>}
      <Prop k="bench" x={150} h={40} now={now} />
      <Prop k="fire" x={200} h={26} now={now} anim={7} />
      <Ambient list={[['am_butterfly', 2, 15, 'flutter', 'md'], ['am_bird', 1, 18, 'fly', 'md'], ['am_firefly', 6, 12, 'flutter', 'en'], ['am_moth', 1, 12, 'flutter', 'n']]} tod={tod} now={now} />
      {Array.from({ length: 5 }, (_, j) => <span key={j} className="ws-spark" style={{ left: `${((198 + (j - 2) * 2) / W) * 100}%`, top: `${((GY - 14) / H) * 100}%`, background: j % 2 ? '#fde047' : '#fb923c', '--dx': `${(j - 2) * 3}px`, animationDelay: `${j * 0.27}s` }} />)}
      {tod !== 'day' && <div className="absolute rounded-full pointer-events-none" style={{ left: '42%', bottom: '2%', width: '16%', aspectRatio: '1', background: 'radial-gradient(circle, rgba(251,191,36,.35), transparent 70%)' }} />}
      {resting.map((p, i) => {
        const x = [140, 168, 235, 258][i], ps = pose(p)
        if (ps === 'sleep') return null
        if (ps === 'sit') return <Strip key={p.id} src={sitOf(p.sprite)} n={SIT} fps={3} x={x} now={now} flip={x > 200} />
        const nm = sheetOf(p.sprite, 'idle'), sp = SHEETS[nm] || SHEETS[`${p.sprite}_idle`]
        return <Strip key={p.id} src={nm} n={sp?.n || 5} seq={sp?.seq} fps={4} x={x} now={now} flip={x > 200} />
      })}
      <div className="absolute left-2 top-2 px-font text-[10px] bg-white/85 px-1.5 py-0.5">ตั้งแคมป์ · {{ morning: 'เช้า', day: 'กลางวัน', evening: 'เย็น', night: 'กลางคืน' }[tod]}</div>
      <div className="absolute left-2 bottom-2 text-[10px] bg-emerald-800/85 text-white px-1.5 py-0.5" data-testid="camp-rest-count">{resting.length ? `พักอยู่ที่แคมป์ ${resting.length} คน` : 'ทุกคนออกไปทำงาน แคมป์ว่าง'}{away && resting.length ? ` · อีก ${away} คนไปทำงาน` : ''}</div>
    </div>
  )
}

/** one work place: its PixelLab backdrop by time of day, light effects, creatures and whoever works there now */
function WorkScene({ rpg, rid, now, big = false, onOpen }) {
  const tod = todOf().id, camp = rpg.camp, ws = WS[rid], L = CAMP_LORE[rid]
  const crew = rpg.party.filter((p) => p.joined && workingNow(camp, p.id, now) === rid)
  const top = bgTop(ws.ground)
  const clock = crew.map((p) => camp.wt?.[p.id]).find((w) => w?.rid === rid)
  const next = clock ? new Date(clock.next).getTime() : null
  const Tag = onOpen ? 'button' : 'div'
  return (
    <Tag type={onOpen ? 'button' : undefined} onClick={onOpen} className="relative w-full overflow-hidden block text-left" style={{ aspectRatio: `${W} / ${H}`, background: '#0f172a' }} data-testid={`work-scene-${rid}`}>
      <img src={`./sprites/${phaseArt(`ws_${rid}`, tod)}.png`} alt="" className="absolute left-0 w-full" style={{ top: `${(top / H) * 100}%`, height: `${(240 / H) * 100}%`, imageRendering: 'pixelated' }} />
      <SceneFx ws={ws} tod={tod} top={top} />
      {(big || crew.length > 0) && <Ambient list={ws.amb} tod={tod} now={now} />}
      {crew.map((p, i) => {
        const nm = sheetOf(p.sprite, 'atk'), sp = SHEETS[nm] || SHEETS[`${p.sprite}_idle`]
        return <Strip key={p.id} src={nm} n={sp?.n || 5} seq={sp?.seq} fps={5} x={170 + i * 52} h={big ? 46 : 58} now={now} />
      })}
      {!crew.length && <div className="absolute inset-0 bg-slate-950/55 flex items-center justify-center text-[11px] text-slate-100 font-semibold pointer-events-none">ยังไม่มีใครมาทำงานที่นี่</div>}
      <div className="absolute left-1.5 top-1.5 text-[10px] font-semibold bg-slate-900/80 text-white px-1.5 py-0.5 pointer-events-none">{L?.place || ROUTINE_BY_ID[rid].name}</div>
      {crew.length > 0 && <div className="absolute left-1.5 bottom-1.5 right-1.5 text-[10px] bg-emerald-800/85 text-white px-1.5 py-0.5 truncate pointer-events-none" data-testid={`work-crew-${rid}`}>{crew.map((p) => p.name).join(', ')} · วันนี้ {clock && clock.day === dayKeyOf(now) ? clock.n : 0}/{WORK_DAY}{next ? ` · อีก ${dur(next - now)}` : ''}</div>}
    </Tag>
  )
}
const dayKeyOf = (ms) => bkkDayOf(ms)

/** the 8 work places, two a row, under the camp; tap one to look closer */
export function WorkGrid({ rpg }) {
  const now = useNow(150), [open, setOpen] = useState(null), c = rpg.camp
  if (!c?.on) return null
  const R = open && ROUTINE_BY_ID[open], L = open && CAMP_LORE[open]
  const crew = open ? rpg.party.filter((p) => p.joined && workingNow(c, p.id, now) === open) : []
  const itemName = (k) => (k === 'meal' ? 'อาหาร' : k === 'eqshard' ? 'เศษอุปกรณ์' : MATS[k]?.name || k)
  return (
    <section className="px-card p-2.5 space-y-2" data-testid="work-grid">
      <div className="text-[12px] font-semibold px-0.5">Workplaces <span className="font-normal text-slate-500">· แตะฉากเพื่อดูใกล้ ๆ · ส่งคนไปทำงานได้ที่การ์ดแคมป์</span></div>
      <div className="grid grid-cols-2 gap-1.5">{ROUTINES.map((r) => <WorkScene key={r.id} rpg={rpg} rid={r.id} now={now} onOpen={() => setOpen(r.id)} />)}</div>
      {open && (
        <Sheet open onClose={() => setOpen(null)} title={`${L?.place || R.name} · ${R.name}`}>
          <div className="space-y-2 text-sm" data-testid="work-place-sheet">
            <div className="px-inner overflow-hidden"><WorkScene rpg={rpg} rid={open} now={now} big /></div>
            {crew.length ? crew.map((p) => { const w = c.wses?.[p.id]; return <div key={p.id} className="text-[12px]"><b>{p.name}</b> · ทำไปแล้ว {w?.n || 0} ครั้ง · +{w?.xp || 0} EXP · ได้ {Object.entries(w?.got || {}).map(([k, v]) => `${itemName(k)} ${v}`).join(' · ') || 'ยังไม่มี'}</div> }) : <div className="text-[12px] text-slate-500">ยังไม่มีใครมาทำงานที่นี่ เลือกคนในการ์ดแคมป์ “ใครทำอะไร”</div>}
            {L && <div className="px-inner p-2 text-[12px] text-slate-600">{L.story}<div className="mt-1 italic">{L.who}: “{L.line}”</div></div>}
            <div className="text-[11px] text-slate-500">ได้ของ: {R.out.map(([k, pr]) => `${itemName(k)} ${Math.round(pr * 100)}%`).join(', ') || '—'} · EXP ×2 เมื่อ{R.habitName}จริงวันนั้น · ทำครบ {WORK_DAY} ครั้งแล้วกลับมาพักที่แคมป์</div>
          </div>
        </Sheet>
      )}
    </section>
  )
}

/** the camp controls: on/off, supplies, who works where, life skills */
export function CampCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const c = rpg.camp, members = rpg.party.filter((p) => p.joined)
  const itemName = (k) => (k === 'meal' ? 'อาหาร' : k === 'eqshard' ? 'เศษอุปกรณ์' : MATS[k]?.name || k)
  return (
    <section className="px-card p-3 space-y-2" data-testid="camp-card">
      <div className="flex items-center gap-2">
        <b className="flex-1 text-sm"><En t="Camp" th="ตั้งแคมป์พักทีม" /></b>
        <button className={`px-btn !py-1 text-xs ${c.on ? '' : 'grad-bg text-white'}`} onClick={() => { const on = rpg.campToggle(); if (on != null) showToast(on ? 'ตั้งแคมป์แล้ว ทีมหยุดล่า' : 'เก็บแคมป์แล้ว ทีมออกล่า Idle') }} data-testid="camp-toggle">{c.on ? 'เก็บแคมป์ ให้ทีมล่า Idle' : 'ตั้งแคมป์'}</button>
      </div>
      <Help label="แคมป์ทำงานยังไง" testid="camp-how">ตั้งแคมป์แล้วทีมหยุดล่า Idle และพักฟื้น (ออกล่าเองได้ ไม่ต้องเก็บแคมป์ ระหว่างนั้นการพักหยุดรอ): ได้พลังกาย +1 ทุก {REST_H} ชม. (+1 ทุกชั่วโมงถ้ากด “เข้านอน” ในหน้านิสัย) สูงสุดวันละ {REST_DAY_MAX} ตามสัดส่วนคนที่พัก · พลังรายวันที่เหลือตอนเที่ยงคืนเก็บเป็นเสบียง (สูงสุด {CAMP_SUP_DAYS} วัน) · ส่งคนไปทำงานไม่ใช้พลังกาย ทำทุก 1.5 ชม. วันละ {WORK_DAY} ครั้งต่อคน · เก็บแคมป์เมื่อไหร่ ทีมลุยด้วยพลังที่เก็บไว้</Help>
      {c.on && <CampProgress rpg={rpg} />}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]" data-testid="camp-stats">
        {!c.on && <span>เสบียง <b className="num">{c.sup || 0}</b>/{c.cap}</span>}
        <span>อาหาร <b className="num">{c.meals}</b> จาน (พลัง +{c.mealPct}% ต่อการล่า)</span>
      </div>
      <div className="flex flex-wrap items-center gap-1 text-[11px]" data-testid="stamina-order" title="ลำดับใช้พลังกายตอนล่า">
        <span className="lq-chip">① <Emo e="☀" size={13} /> <b className="num">{rpg.staminaDaily ?? 0}</b></span><span className="opacity-60">→</span>
        <span className="lq-chip">② <Emo e="🎒" size={13} /> <b className="num">{c.sup || 0}</b></span><span className="opacity-60">→</span>
        <span className="lq-chip">③ <Emo e="⏳" size={13} /> <b className="num">{rpg.staminaBank ?? 0}</b></span>
        <span className="lq-chip lq-chip-gold"><Emo e="⚡" size={13} /> <b className="num">{rpg.staminaLeft ?? 0}</b></span>
        <span className="lq-chip lq-chip-mana"><Emo e="🔮" size={13} /> <b className="num">{rpg.manaLeft ?? 0}</b></span>
      </div>
      {c.away && <div className="text-[11px] px-inner p-2">ระหว่างไม่อยู่ ทำงาน {c.away.n} ครั้ง · ได้ {Object.entries(c.away.got).map(([k, v]) => `${itemName(k)} ${v}`).join(' · ') || '-'}</div>}
      <div className="space-y-1" data-testid="camp-work">
        <div className="text-[11px] font-semibold"><En t="Jobs" th="ใครทำอะไร" /> {!c.on && <span className="font-normal text-slate-500">(ทำงานเฉพาะตอนตั้งแคมป์)</span>}</div>
        {members.map((p) => (
          <div key={p.id}>
          <div className="flex items-center gap-2 text-[12px]">
            <Portrait sprite={p.sprite} size={22} /><span className="w-12 shrink-0">{p.name}</span>
            <select className="field !py-0.5 text-[12px] flex-1" value={c.work?.[p.id] || ''} onChange={(e) => rpg.campWork(p.id, e.target.value || null)} data-testid={`camp-work-${p.id}`}>
              <option value="">พักผ่อน</option>
              {ROUTINES.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          {c.on && c.work?.[p.id] && <WorkBar rpg={rpg} p={p} />}
          </div>))}
      </div>
      <details className="px-inner p-2" data-testid="camp-skills">
        <summary className="text-[12px] font-semibold cursor-pointer"><En t="Life Skills">ทักษะชีวิต เลเวล 1–{LS_MAX}</En></summary>
        <div className="mt-1.5 space-y-1.5">{c.skills.map((s) => (
          <div key={s.id} className="text-[11px]" data-testid={`ls-${s.id}`}>
            <div className="flex items-center gap-1"><b className="flex-1">{s.name}</b><span>Lv {s.lv}</span></div>
            <div className="px-xp"><div style={{ width: `${s.need ? (s.into / s.need) * 100 : 100}%` }} /></div>
            <div className="flex flex-wrap gap-1 text-slate-500"><span className="lq-chip">{s.lv > 1 ? s.perk(perkAt(s, s.lv)) : '—'}</span><span className="lq-chip" title={`เลเวล ${LS_MAX}`}>★{LS_MAX} {s.perk(perkAt(s, LS_MAX))}</span><span className={`lq-chip ${rpg.traces?.[s.habit] ? 'lq-chip-gold' : ''}`} title={`${s.habitName}จริงวันนั้น EXP ×2`}>{rpg.traces?.[s.habit] ? '✓' : '○'} {s.habitName} ×2</span></div>
          </div>))}</div>
        <div className="text-[10px] text-slate-400 mt-1">ทำงาน 1 ครั้ง = {LS_XP} EXP · ไม่มี GOLD หรือเศษทองจากแคมป์</div>
      </details>
      {(c.log || []).length > 0 && <div className="text-[11px] text-slate-500" data-testid="camp-log">ล่าสุด: {(c.log || []).slice(-4).reverse().map((w) => `${rpg.party.find((p) => p.id === w.member)?.name} ${ROUTINE_BY_ID[w.rid]?.name.split(' ')[0]}${Object.keys(w.got).length ? ` → ${Object.entries(w.got).map(([k, v]) => `${itemName(k)} ${v}`).join(', ')}` : ''}`).join(' · ')}</div>}
    </section>
  )
}

const dur = (ms) => { const m = Math.max(0, Math.floor(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} ชม. ${m % 60} นาที` : `${m} นาที` }
const Bar = ({ pct, color = '#10b981', testid }) => <div className="h-2 bg-slate-200 rounded-sm overflow-hidden" data-testid={testid}><div className="h-full transition-all" style={{ width: `${Math.max(0, Math.min(100, pct * 100))}%`, background: color }} /></div>
/** resting: how long the camp has stood, the next hourly point, and what goes into supplies at midnight */
function CampProgress({ rpg }) {
  const now = useNow(1000), c = rpg.camp
  const since = c.since ? now - new Date(c.since).getTime() : 0
  const mid = bkkDayEnd(bkkDayOf(now))
  const dayPct = 1 - (mid - now) / 864e5
  const nextH = Math.max(0, rpg.hourlyNextAt - now)
  // the next rest point: what is carried over plus the time since it was counted, at the current rate
  const rate = c.share * (c.asleep ? 1 / REST_SLEEP_H : 1 / REST_H) / 36e5
  const accNow = (c.restAcc || 0) + (now - new Date(c.restAt || c.since || now).getTime()) * rate
  const restPct = c.restGot >= c.restMax ? 1 : accNow % 1
  const restLeft = c.restGot >= c.restMax ? null : rate > 0 ? (1 - (accNow % 1)) / rate : 0
  return (
    <div className="px-inner p-2 space-y-1.5 text-[11px]" data-testid="camp-progress">
      <div className="flex justify-between"><span>ตั้งแคมป์มาแล้ว <b>{dur(since)}</b></span><span>เสบียง <b>{c.sup || 0}</b>/{c.cap}</span></div>
      <div className="flex justify-between font-semibold text-emerald-800" data-testid="camp-ready"><span>เก็บไว้แล้ว {rpg.staminaLeft} พลังกาย พร้อมลุย</span></div>
      <div className="flex justify-between text-slate-600" data-testid="camp-rest"><span>พักฟื้นวันนี้ <b>+{c.restGot}</b>/{c.restMax}{c.asleep ? ' · กำลังนอน ×2' : ''}{c.share < 1 ? ` · พัก ${Math.round(c.share * 100)}% ของทีม` : ''}</span><span>{restLeft == null ? 'ครบวันนี้แล้ว' : c.share > 0 ? `+1 อีก ${dur(restLeft)}` : 'ทุกคนทำงาน'}</span></div>
      <Bar pct={restPct} color="#10b981" testid="camp-bar-rest" />
      <div className="flex justify-between text-slate-600"><span>เที่ยงคืนนี้พลังรายวันที่เหลือ <b>{rpg.dailyLeft}</b> จะเข้าเสบียง</span><span>อีก {dur(mid - now)}</span></div>
      <Bar pct={dayPct} color="#6366f1" testid="camp-bar-day" />
      <div className="flex justify-between text-slate-600"><span>พลังรายชั่วโมง +1 (คลังตอนนี้ {rpg.hourlyBank})</span><span>อีก {dur(nextH)}</span></div>
      <Bar pct={1 - nextH / 36e5} color="#f59e0b" testid="camp-bar-hour" />
    </div>
  )
}
/** one worker: progress to the next action, the running tally since they started; tap for the full tally */
function WorkBar({ rpg, p }) {
  const now = useNow(500), [open, setOpen] = useState(false), c = rpg.camp
  const w = c.wses?.[p.id], R = ROUTINE_BY_ID[c.work[p.id]], clock = c.wt?.[p.id]?.rid === R.id ? c.wt[p.id] : null
  const next = clock ? new Date(clock.next).getTime() : now + WORK_MS
  const today = bkNow(now).toDateString(), doneToday = clock && bkNow(next - WORK_MS).toDateString() === today ? clock.n : 0
  const full = doneToday >= WORK_DAY
  const pct = 1 - Math.max(0, next - now) / WORK_MS
  const s = rpg.camp.skills.find((x) => x.id === R.id)
  const noFood = R.id === 'cook' && !(rpg.farm.bag?.herb > 0) && !(rpg.farm.bag?.fruit > 0)
  const itemName = (k) => (k === 'meal' ? 'อาหาร' : k === 'eqshard' ? 'เศษอุปกรณ์' : MATS[k]?.name || k)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="w-full text-left pl-8 pr-1 py-1 space-y-0.5" data-testid={`camp-workbar-${p.id}`}>
        <div className="flex justify-between text-[10px] text-slate-600"><span>{R.name} · ทำมา {dur(now - new Date(w?.since || now).getTime())} · {w?.n || 0} ครั้ง · +{w?.xp || 0} EXP</span><span>{noFood ? 'ไม่มีวัตถุดิบ' : full ? `ครบ ${WORK_DAY} ครั้งแล้ว · พักอยู่แคมป์` : `วันนี้ ${doneToday}/${WORK_DAY} · อีก ${dur(next - now)}`}</span></div>
        <Bar pct={noFood || full ? 0 : pct} color={noFood || full ? '#cbd5e1' : '#10b981'} />
      </button>
      {open && (
        <Sheet open onClose={() => setOpen(false)} title={`${p.name} · ${R.name}`}>
          <div className="space-y-2 text-sm" data-testid="camp-work-sheet">
            {CAMP_LORE[R.id] && <div className="px-inner p-2 text-[12px] text-slate-600" data-testid="camp-lore"><b>{CAMP_LORE[R.id].place}</b> · {CAMP_LORE[R.id].story}<div className="mt-1 italic">{CAMP_LORE[R.id].who}: “{CAMP_LORE[R.id].line}”</div></div>}
            <div>เริ่มตั้งแต่ {w?.since ? new Date(w.since).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }) : '-'} · ทำไปแล้ว <b>{w?.n || 0}</b> ครั้ง (ไม่ใช้พลังกาย)</div>
            <div>EXP ทักษะที่ได้ <b>+{w?.xp || 0}</b> · ตอนนี้เลเวล {s.lv}{s.need ? ` (${s.into}/${s.need})` : ' (สูงสุด)'}</div>
            <div className="px-xp"><div style={{ width: `${s.need ? (s.into / s.need) * 100 : 100}%` }} /></div>
            <div>ของที่ได้รอบนี้: {Object.entries(w?.got || {}).map(([k, v]) => `${itemName(k)} ${v}`).join(' · ') || 'ยังไม่มี'}</div>
            <div className="text-[12px] text-slate-500"><Dots>{rpg.traces?.[R.habit] ? `วันนี้${R.habitName}แล้ว ได้ EXP ×2` : `${R.habitName}จริงวันนี้ เพื่อรับ EXP ×2`} · ทำงานทุก 1.5 ชม. วันละ {WORK_DAY} ครั้ง ระหว่างตั้งแคมป์ · คนที่ทำงานไม่นับเป็นคนพัก</Dots></div>
          </div>
        </Sheet>
      )}
    </>
  )
}
