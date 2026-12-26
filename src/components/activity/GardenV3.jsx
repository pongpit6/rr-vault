/**
 * Herbal Garden V3 board (spec §18.11). Beds in the garden scene (3, up to 6 with upgrades; 4–6 are the nursery),
 * one selected bed shown in full below/right: growth, water/light/nutrients/pests against what the herb likes,
 * today's score and the quality forecast, 2 care actions a day with their effect shown on the button.
 * Plants never die. Weather and growth come from the saved state and the clock, not from animations.
 * Keys: 1–6 choose a bed · W/D/S/L/F/P pick a care (preview) · Enter confirm · H harvest · G seeds.
 */
import { En } from '../EnTitle'
import { Chips, Info, practiceChip } from '../IconChips'
import { useEffect, useMemo, useState } from 'react'
import * as HF from '../../lib/herbFish'
import * as GV from '../../lib/activities/garden'
import { progOf, rankOf } from '../../lib/activities/progress'
import { weekKey } from '../../lib/town'
import { todayBkk } from '../../lib/bkkDate'
import { Actor } from '../GameScene'
import { Emo, EmoText } from '../px'
import { ActivityShell, HudChip, ActBtn, ResultSheet } from './ActivityShell'
import { UpgradeTree } from './MasteryKit'
import { actFx } from '../../lib/juice'
import * as FX from '../../lib/fx'
import { lunge, hop } from '../../lib/anim'
import { useMotionPref, dur } from './motion'
import ArcadePlay from '../arcade/Play'
import { HerbBook } from '../aqua/Book'
import Greenhouse from '../aqua/Greenhouse'
import { FlowerPic, HerbPic } from '../aqua/Pic'
import { flowerKinds } from '../../lib/aqua'
import { benchOf } from '../../lib/bench'
import GardenHand, { handOn, setHand } from './GardenHand'

const STAGE_ICON = ['🫘', '🌱', '🌿', '🪴']
const left = (ms) => { const h = Math.max(0, Math.ceil(ms / 3600000)); return h >= 24 ? `${Math.floor(h / 24)} วัน ${h % 24} ชม.` : `${h} ชม.` }
const Meter = ({ label, icon, v, min, max, ideal, testid }) => (
  <div className="flex items-center gap-2 text-[13px]" data-testid={testid}>
    <span className="w-20 shrink-0"><EmoText text={icon} size={14} /> {label}</span>
    <div className="flex gap-0.5 flex-1">{Array.from({ length: max - min + 1 }, (_, i) => { const x = min + i; return <span key={x} className={`flex-1 h-5 border border-slate-900 rounded-sm grid place-items-center text-[10px] font-bold ${x === v ? 'bg-sky-500 text-white' : 'bg-white'} ${x === ideal ? 'ring-2 ring-emerald-500 ring-inset' : ''}`}>{x === ideal ? '★' : ''}</span> })}</div>
    <span className="w-14 text-right text-[12px]">{v === ideal ? 'พอดี' : v < ideal ? 'น้อยไป' : 'มากไป'}</span>
  </div>)

export default function GardenV3({ rpg, onClose, title = 'Herb Garden' }) {
  const f = rpg.farm || {}, hb = { plots: {}, inv: {}, found: {}, ...(f.herb || {}) }
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t) }, [])
  const prog = progOf(f.act || {}, 'garden'), tr = prog.tracks || {}, wk = f.act?.week?.garden?.wk === weekKey() ? f.act.week.garden : { xp: 0, tk: 0 }
  const count = GV.plotCount(tr), day = todayBkk(), wx = GV.WEATHER[GV.weatherOf(day)]
  const plots = useMemo(() => Array.from({ length: count }, (_, i) => { const pl = hb.plots[`p${i}`]; return pl?.v === 3 ? GV.advance(pl, now, [hb.plots[`p${i - 1}`]?.herb, hb.plots[`p${i + 1}`]?.herb]) : pl || null }), [hb.plots, now, count])
  const [sel, setSel] = useState(0), [pick, setPick] = useState(null), [seeds, setSeeds] = useState(false), [res, setRes] = useState(null), [fx, setFx] = useState(null), [filter, setFilter] = useState('all'), [rare, setRare] = useState(false), nSeed = benchOf(rpg.farm).it.seed || 0, freeSeed = rare && nSeed > 0
  const [pref] = useMotionPref(), [work, setWork] = useState(null), [byHand, setByHand] = useState(handOn), hand = (kind, run, herb = P?.herb) => (byHand ? setWork({ kind, run, herb }) : run()) // a finger works in the bed first; the keyboard and "ทำให้เลย" go straight on
  const P = plots[sel], H = P ? HF.HERB[P.herb] : null, legacy = P && P.v !== 3
  const L = P?.v === 3 ? GV.legalCare(P, now) : {}, ready = P && now >= (P.readyAt || (P.at + (H?.hours || 0) * 3600000))
  // the garden game (lib/play/pot.js) tends every bed at once, once a day; the single cares below stay one tap
  const [page, setPage] = useState(null) // the greenhouse and the herb book
  const [tend, setTend] = useState(false), rushed = hb.rush === todayBkk(), growing = plots.filter((p) => p?.v === 3 && now < p.readyAt).length
  const doCare = (k) => {
    if (!P || P.v !== 3) return
    const r = rpg.gardenV3Care(sel, k); setPick(null)
    if (r?.ok) { actFx(k === 'water' ? 'water' : 'care'); bedFx(k === 'water' ? 'water' : 'care'); setFx({ k, n: Date.now() }); setTimeout(() => setFx(null), Math.max(150, dur('heal', pref))) }
  }
  const doHarvest = () => { const r = rpg.gardenV3Harvest(sel); if (r?.ok) { actFx('harvest', { text: r.yield ? `🌿×${r.yield}` : null }); bedFx('harvest'); setTimeout(() => setRes(r), 650) } }
  const doPlant = (id) => { if (rpg.gardenV3Plant(sel, id, freeSeed)) { actFx('plant'); bedFx('plant'); setSeeds(false) } else actFx('bad') }
  // round 5: the farmer steps up to the bed; water rains down, soil flies, a harvest bursts out of the ground
  const bedFx = (k) => {
    const bed = document.querySelector(`[data-board] [data-testid=bed-${sel}]`), farmer = document.querySelector('[data-board] [data-testid=garden-farmer]')
    if (!bed) return
    const r = bed.getBoundingClientRect(), soil = { x: r.left + r.width / 2, y: r.bottom - r.height * 0.2 }
    if (k === 'harvest') lunge(farmer, bed, { reach: 0.3, ms: 420 }); else hop(farmer, { h: 12 })
    if (k === 'water') for (let i = 0; i < 5; i++) setTimeout(() => { FX.debris({ x: soil.x + (Math.random() - 0.5) * r.width * 0.5, y: r.top + r.height * 0.2 }, { n: 6, colors: ['#7dd3fc', '#38bdf8', '#e0f2fe'], speed: 60, size: 3, floor: 40 + r.height * 0.45, life: 700 }) }, i * 70)
    if (k === 'water') setTimeout(() => FX.ring(soil, { color: '#7dd3fc', r: r.width * 0.35, flat: 0.3, width: 3 }), 300)
    if (k === 'care') { FX.sparkle(soil, { color: '#86efac', n: 12, spread: r.width * 0.3 }); FX.glow(soil, { color: '#4ade80', r: 60, life: 500, alpha: 0.6 }) }
    if (k === 'plant') { FX.debris(soil, { n: 12, colors: ['#78350f', '#92400e', '#a16207'], speed: 220, size: 4 }); FX.smoke(soil, { n: 5, r: 7, color: '#a8a29e', alpha: 0.4, rise: 15 }) }
    if (k === 'harvest') setTimeout(() => { FX.debris(soil, { n: 16, colors: ['#22c55e', '#86efac', '#15803d', '#78350f'], speed: 340, size: 4 }); FX.rays(soil, { color: '#fde047', r: 150, life: 900 }); FX.sparkle(soil, { color: '#fde047', n: 16, spread: r.width * 0.4 }) }, 220)
  }
  const keys = {
    ...Object.fromEntries(Array.from({ length: count }, (_, i) => [`Digit${i + 1}`, () => { setSel(i); setPick(null) }])),
    ...Object.fromEntries(Object.entries(GV.CARE).map(([k, c]) => [c.key, () => setPick(k)])),
    Enter: () => (pick && !L[pick] ? doCare(pick) : null),
    KeyH: () => (P?.v === 3 && ready ? doHarvest() : null),
    KeyG: () => (!P ? setSeeds(true) : null),
  }
  const sug = P?.v === 3 && !ready ? GV.suggest(P, now) : null
  const qv = P?.v === 3 ? GV.quality(P) : null, today = P?.v === 3 ? GV.scoreOf(P, P.firstCare === P.day) : null
  const pr = H ? GV.profileOf(P.herb) : null

  // ---- the scene: beds in rows of 3 on the garden backdrop; upgrades show as props
  const scene = (
    <div className="absolute inset-0">
      {rankOf(prog, 'greenhouse') >= 2 && <div className="absolute inset-x-[16%] top-[24%] h-[7%] rounded-t-[50%] border-2 border-b-0 border-sky-100/90 bg-sky-100/25 pointer-events-none" aria-hidden title="โรงเรือน" />}
      {rankOf(prog, 'irrigation') >= 3 && <div className="absolute inset-x-[6%] bottom-[8%] h-1.5 bg-slate-500 rounded pointer-events-none" aria-hidden><span className="absolute -top-4 left-1/3 text-[12px]">💧</span><span className="absolute -top-4 left-2/3 text-[12px]">💧</span></div>}
      <div className="absolute left-[3%] bottom-[10%] pointer-events-none" aria-hidden data-testid="garden-farmer"><Actor who="npc_farmer" size={typeof window !== 'undefined' && window.innerWidth >= 900 && window.innerHeight >= 600 ? 104 : 60} /></div>
      <div className={`absolute right-[3%] left-[18%] bottom-[6%] top-[30%] grid gap-1.5 ${count > 3 ? 'grid-rows-2' : 'grid-rows-1'} grid-cols-3`} data-testid="garden-beds">
        {plots.map((pl, i) => { const h = pl && HF.HERB[pl.herb], st = pl?.v === 3 ? GV.stageOf(pl, now) : pl ? 1 : -1, rdy = pl && now >= (pl.readyAt || pl.at + h.hours * 3600000)
          return (
            <button key={i} type="button" onClick={() => { setSel(i); setPick(null) }} data-testid={`bed-${i}`} aria-label={`แปลง ${i + 1}${pl ? ` ${h.name}` : ' ว่าง'}${rdy ? ' พร้อมเก็บ' : ''}`}
              className={`relative rounded-lg min-h-[44px] flex flex-col items-center justify-end ${sel === i ? 'outline outline-[3px] outline-amber-300 bg-white/15' : 'outline-dashed outline-2 outline-white/40'}`}>
              <span aria-hidden className={`absolute inset-x-[6%] bottom-0 h-[34%] rounded-b-lg rounded-t-[40%] border-2 border-amber-950/70 ${GV.isNursery(i) ? 'bg-amber-600/90' : 'bg-amber-900/90'}`} style={{ boxShadow: 'inset 0 4px 0 rgba(0,0,0,.25)' }} />
              {GV.isNursery(i) && <span className="absolute top-0.5 left-1/2 -translate-x-1/2 text-[9px] font-bold bg-amber-100/95 text-amber-900 rounded px-1 whitespace-nowrap">ฝึกปลูก • ไม่มีผลผลิต</span>}
              {pl ? <>
                <span className={`relative leading-none mb-[18%] ${fx && sel === i ? 'fx-pop' : ''}`} style={{ fontSize: `clamp(${[16, 22, 28, 34][st]}px, ${[4, 6, 8, 10][st]}vmin, ${[26, 40, 56, 72][st]}px)`, filter: 'drop-shadow(1px 2px 0 rgba(0,0,0,.45))' }}>{STAGE_ICON[st]}</span>
                {pl.v === 3 && <span className="absolute left-0.5 top-3 text-[10px] font-bold text-white">{'💧'.repeat(Math.min(3, pl.water))}</span>}
                {pl.v === 3 && pl.pest > 0 && <span className="absolute right-0.5 top-3 text-[12px]">🐛</span>}
                {rdy && <span className="absolute top-0.5 right-0.5 text-[11px] font-black bg-emerald-500 text-white rounded px-1 border border-slate-900">เก็บได้</span>}
              </> : <span className="relative text-[12px] text-white font-bold mb-[8%] bg-black/45 rounded px-1">ว่าง · ปลูก</span>}
              <span className="absolute left-0.5 bottom-0.5 text-[10px] font-black bg-black/60 text-white rounded px-0.5">{i + 1}</span>
            </button>) })}
      </div>
      {fx && <div className="absolute inset-0 grid place-items-center pointer-events-none"><span className="text-[30px] fx-pop">{GV.CARE[fx.k].icon}</span></div>}
    </div>)
  const hud = <><HudChip icon={wx.icon} label="Weather" value={wx.th} testid="garden-weather" /><HudChip icon="🌿" label="Plots" value={`${plots.filter(Boolean).length}/${count}`} /></>

  // ---- the selected bed
  const seedList = HF.HERBS.filter((h) => (filter === 'all' || h.eff === filter) && HF.tierOpen(hb, h.rarity)).sort((a, b) => a.buy - b.buy || a.hours - b.hours)
  const panel = seeds ? (
    <div className="space-y-2" data-testid="seed-picker">
      <div className="flex items-center gap-2"><b className="text-[15px] flex-1">Seeds for Plot {sel + 1}{GV.isNursery(sel) ? ' (แปลงฝึกปลูก: ได้ความชำนาญ ไม่ได้สมุนไพร)' : ''}</b><ActBtn onClick={() => setSeeds(false)} testid="seed-close" className="!w-auto px-3">ปิด</ActBtn></div>
      {nSeed > 0 && <button type="button" className={`px-tab w-full justify-center min-h-[44px] !text-[13px] ${freeSeed ? 'on' : ''}`} aria-pressed={freeSeed} onClick={() => setRare(!rare)} data-testid="seed-rare"><Emo e="pl_seed" size={20} /> ใช้เมล็ดหายาก {nSeed} เมล็ด: ปลูกต้นนี้ไม่จ่าย FIAT</button>}
      <div className="flex gap-1 overflow-x-auto pb-1">{['all', ...Object.keys(HF.HERB_EFFECT)].map((k) => <button key={k} type="button" onClick={() => setFilter(k)} className={`px-tab shrink-0 min-h-[40px] !text-[12px] ${filter === k ? 'on' : ''}`}>{k === 'all' ? 'ทั้งหมด' : HF.HERB_EFFECT[k].th}</button>)}</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">{seedList.map((h) => { const prf = GV.profileOf(h.id), tt = GV.HERB_TRAITS[h.id]; return (
        <button key={h.id} type="button" disabled={!freeSeed && (rpg.wallet?.fiat ?? 0) < h.buy} onClick={() => hand('plant', () => doPlant(h.id), h.id)} data-testid={`seed-${h.id}`} className="text-left rounded-lg border-2 border-slate-300 bg-white p-1.5 min-h-[56px] disabled:opacity-50">
          <div className="flex items-center gap-1"><HerbPic id={h.id} size={30} /><b className="text-[13px] flex-1 truncate">{h.name}</b><span className="text-[12px] font-bold">{freeSeed ? 'ฟรี' : `${h.buy} FIAT`}</span></div>
          <div className="text-[11px] text-slate-700">{HF.RARITY_TH[h.rarity]} · โต {left(h.hours * 3600000)} · {prf.th} (น้ำ {prf.w} แสง {prf.l}) · {tt.map((t) => GV.TRAITS[t].th).join(', ')}</div>
          <div className="text-[11px] text-emerald-800">{HF.HERB_EFFECT[h.eff].text}</div>
        </button>) })}</div>
      <div className="flex items-center gap-1"><Chips size={13} items={[{ e: '🔒', v: `🌿 ${HF.harvestedKinds(hb)} ชนิด`, tip: `ชนิดที่ยังล็อก: เก็บเกี่ยวให้ครบชนิดก่อนตามเดิม (${HF.harvestedKinds(hb)} ชนิดแล้ว)` }]} /><Info label="ปลดชนิดใหม่">{`ชนิดที่ยังล็อก: เก็บเกี่ยวให้ครบชนิดก่อนตามเดิม (${HF.harvestedKinds(hb)} ชนิดแล้ว)`}</Info></div>
    </div>
  ) : !P ? (
    <div className="space-y-2 text-[14px]" data-testid="bed-empty"><b>แปลง {sel + 1} ว่างอยู่</b><div>{GV.isNursery(sel) ? 'แปลงฝึกปลูก: ได้ความชำนาญอย่างเดียว ไม่ได้สมุนไพรไปขายหรือใช้' : 'เลือกเมล็ดแล้วปลูกได้เลย (จ่ายด้วย FIAT)'}</div></div>
  ) : legacy ? (
    <div className="space-y-2 text-[14px]" data-testid="bed-legacy"><b>{H.name}</b> · ปลูกไว้ตั้งแต่ระบบเก่า: ดูแลและเก็บเกี่ยวแบบเดิม
      {(() => { const st = HF.plotState(P, now); return <div>{st.ready ? 'โตเต็มที่แล้ว' : `อีก ${left(st.left)}`} · ดูแลแล้ว {st.done}/{st.need}{st.care?.state === 'open' && (() => { const cc = HF.careCard(`p${sel}`, P, HF.bkkDay(now)); return <div className="mt-1 px-inner p-2"><div>{cc.q}</div><div className="font-bold">{cc.show}</div><div className="grid grid-cols-1 gap-1 mt-1">{cc.options.map((o, k) => <ActBtn key={k} onClick={() => rpg.herbCare(`p${sel}`, k)}>{o}</ActBtn>)}</div></div> })()}</div> })()}
    </div>
  ) : (
    <div className="space-y-2 text-[14px]" data-testid="bed-detail">
      <div className="flex items-center gap-2"><b className="text-[16px] flex-1">{H.name}</b><span className="text-[12px] bg-slate-200 rounded px-1">{HF.RARITY_TH[H.rarity]}</span>{P.nursery && <span className="text-[12px] bg-amber-200 rounded px-1">อนุบาล</span>}</div>
      <div className="text-[12px] text-slate-700">{pr.th}: ชอบน้ำ {pr.w} แสง {pr.l} · นิสัย: {(GV.HERB_TRAITS[P.herb] || []).map((t) => `${GV.TRAITS[t].th} (${GV.TRAITS[t].what})`).join(' · ')}</div>
      <div><div className="flex justify-between text-[12px]"><span>{GV.STAGE_TH[GV.stageOf(P, now)]}</span><span>{ready ? 'โตเต็มที่' : `อีก ${left(P.readyAt - now)}`}</span></div><div className="h-2.5 bg-slate-200 border border-slate-900/30"><div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, Math.round(((now - P.at) / (P.readyAt - P.at)) * 100))}%` }} /></div></div>
      <Meter label="Water" icon="💧" v={P.water} min={0} max={4} ideal={pr.w} testid="m-water" />
      <Meter label="Light" icon="☀️" v={P.light} min={1} max={3} ideal={pr.l} testid="m-light" />
      <Meter label="Soil" icon="🧪" v={Math.min(4, P.nutrients)} min={0} max={4} ideal={(GV.HERB_TRAITS[P.herb] || []).includes('feeder') ? 3 : 2} testid="m-nutrients" />
      <div className="flex items-center gap-2 text-[13px]"><span className="w-20"><EmoText text="🐛" size={14} /> แมลง</span><b>{P.pest ? `${P.pest} รัง` : 'ไม่มี'}</b></div>
      <div className="px-inner p-2 text-[13px]" data-testid="garden-score">คะแนนวันนี้ <b className="num">{today}</b> · คุณภาพคาดการณ์ <b>{qv.band[2]}</b> ({qv.score}{qv.bonus ? `, รวมโบนัส +${qv.bonus}` : ''}) · นับแล้ว {P.n} วัน{!P.nursery && <> · ผลผลิต {qv.score >= 75 ? 3 : 2} ชิ้น</>}</div>
      {!ready && <>
        <div className="flex items-center gap-2 text-[13px]"><b>Care Today</b><span className="flex gap-1" aria-label={`เหลือ ${GV.AP_DAY - P.ap} ครั้ง`}>{Array.from({ length: GV.AP_DAY }, (_, i) => <i key={i} className={`inline-block w-3 h-3 rounded-full border border-slate-900 ${i < GV.AP_DAY - P.ap ? 'bg-emerald-500' : 'bg-white'}`} />)}</span><span>เหลือ {GV.AP_DAY - P.ap}/{GV.AP_DAY}</span>{sug && <span className="ml-auto text-[12px] text-emerald-800">แนะนำ: {GV.CARE[sug.k].th}</span>}{!sug && GV.AP_DAY - P.ap > 0 && <span className="ml-auto text-[12px] text-emerald-700" data-testid="care-fine">✓ พอดีแล้ว</span>}</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5" data-testid="care-buttons">{Object.entries(GV.CARE).map(([k, c]) => { const why = L[k], after = why ? null : GV.scoreOf(GV.care(P, k, now).plot, true)
          return <button key={k} type="button" disabled={!!why} onClick={() => { setPick(null); hand(k, () => doCare(k)) }} data-testid={`care-${k}`} title={why || undefined}
            className={`px-btn !flex-col !gap-0 justify-center min-h-[56px] w-full ${pick === k ? 'ring-2 ring-amber-500' : ''} ${sug?.k === k ? 'ready' : ''}`}>
            <span className="text-[14px] font-bold"><EmoText text={c.icon} size={15} /> {c.th} <kbd className="hidden md:inline text-[10px] font-mono bg-white/70 border border-slate-400 rounded px-1">{c.key.slice(3)}</kbd></span>
            <span className="text-[11px] leading-tight">{why || `คะแนน ${today} → ${after}`}</span></button> })}</div>
      </>}
    </div>)
  const primary = seeds ? null : !P ? <ActBtn primary size="lg" onClick={() => setSeeds(true)} kbd="G" testid="garden-plant">🌱 เลือกเมล็ดปลูก</ActBtn>
    : P.v === 3 && ready ? <ActBtn primary size="lg" onClick={() => hand('harvest', doHarvest)} kbd="H" testid="garden-harvest">🧺 เก็บเกี่ยว ({P.nursery ? 'อนุบาล' : `${qv.score >= 75 ? 3 : 2} ชิ้น`})</ActBtn>
    : legacy && HF.plotState(P, now).ready ? <ActBtn primary size="lg" onClick={() => rpg.herbHarvest(`p${sel}`)} testid="garden-harvest-old">🧺 เก็บเกี่ยว</ActBtn>
    : pick && !L[pick] ? <ActBtn primary size="lg" onClick={() => doCare(pick)} kbd="Enter" testid="garden-confirm">{`ยืนยัน: ${GV.CARE[pick].th}`}</ActBtn> : null
  const book = (
    <div className="space-y-2" data-testid="herb-booktab">
      <button type="button" className="px-btn ready w-full justify-center min-h-[56px] font-black" onClick={() => setPage('book')}><EmoText text="📖" size={22} /> Herb Book {HF.harvestedKinds(hb)}/50</button>
      <b className="text-[13px]"><En t="Mastery" th="ความชำนาญ" /> </b>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">{HF.HERBS.filter((h) => hb.found[h.id]?.harvested).map((h) => { const m = prog.masteryByContent?.[h.id] || 0; return (
        <div key={h.id} className="rounded border-2 p-1.5 text-[12px] bg-white border-slate-400 flex items-center gap-1.5"><HerbPic id={h.id} size={34} /><span className="min-w-0"><b className="block truncate">{h.name}</b>ดีสุด {prog.best?.[h.id] ?? '-'} · {['ฝึกหัด', 'ทองแดง', 'เงิน', 'ทอง'][m >= 10 ? 3 : m >= 7 ? 2 : m >= 3 ? 1 : 0]}</span></div>) })}</div></div>)
  const tree = <UpgradeTree game="garden" prog={prog} week={wk} onUpgrade={(t) => rpg.actUpgradeTrack('garden', t)}
    preview={(t, rk) => <span className="text-[16px]">{t === 'plots' ? '🟫'.repeat(GV.plotCount({ plots: rk })) : t === 'irrigation' ? (rk >= 3 ? '🚿💧' : '🪣') : t === 'greenhouse' ? (rk >= 2 ? '🏠🌿' : '🌿') : t === 'pest' ? (rk >= 3 ? '🕸️' : '🐛') : t === 'fertilizer' ? '🧪'.repeat(1 + Math.floor(rk / 2)) : '🌱'.repeat(1 + Math.floor(rk / 2))}</span>} />
  const howto = <div className="space-y-1.5 text-[14px]"><b>How to Play</b><ol className="list-decimal pl-5 space-y-1"><li>เลือกแปลงว่าง แล้วเลือกเมล็ดที่จะปลูก</li><li>ทุกวันดูแลได้แปลงละ 2 ครั้ง: รดน้ำ ระบายน้ำ บังแดด เปิดแดด ใส่ปุ๋ย กำจัดแมลง แต่ละปุ่มบอกคะแนนก่อนและหลังทำ</li><li>อากาศทำให้น้ำและแสงเปลี่ยนทุกวัน ปุ๋ยลดวันละ 1 และอาจมีแมลงมา คะแนนของแต่ละวันนับตอนเที่ยงคืน</li><li>คุณภาพคือคะแนนเฉลี่ยทุกวัน: ระดับยอดเยี่ยมขึ้นไปเก็บได้ 3 ชิ้น ต่ำกว่านั้นได้ 2 ชิ้น ต้นไม้ไม่ตายแม้ไม่ได้เข้ามา</li><li>ลงมือเองได้: พรวนดิน หย่อนเมล็ด รดน้ำ เก็บหนอน ปัดเคียวเกี่ยว ผลเท่ากับกด “ทำให้เลย” ทุกอย่าง</li><li>แปลง 4–6 (ได้จากอัปเกรด) เป็นแปลงฝึกปลูก ได้ความชำนาญอย่างเดียว</li></ol></div>
  return (
    <ActivityShell id="garden" title={title} status={`${wx.icon} ${wx.th}`} onClose={onClose} bg="stage_garden" hud={hud} keys={keys}
      onCancel={() => { if (pick) { setPick(null); return true } if (seeds) { setSeeds(false); return true } return false }}
      shortcuts={[['1–6', 'เลือกแปลง'], ['W D S L F P', 'เลือกการดูแล'], ['Enter', 'ยืนยัน'], ['H', 'เก็บเกี่ยว'], ['G', 'เลือกเมล็ด']]}
      scene={scene} panel={seeds ? panel : <div className="space-y-2">{growing > 0 && !rushed ? <button type="button" className="px-btn ready w-full justify-center min-h-[52px] font-bold" onClick={() => setTend(true)} data-testid="garden-rush">🌱 ออกไปดูแลสวน (เล่นวันละครั้ง)</button> : rushed ? <div className="px-inner p-1.5 text-[12px]" data-testid="garden-rushed">✅ วันนี้ออกไปดูแลสวนแล้ว</div> : null}<div className="grid grid-cols-2 gap-1.5"><button type="button" className={`px-btn justify-center min-h-[52px] font-bold ${[hb.cross, hb.cross2].some((x) => x && now >= x.at + 172800000) ? 'ready' : ''}`} onClick={() => setPage('green')} data-testid="garden-green"><FlowerPic k="pink|double" size={34} /> Greenhouse {flowerKinds(hb) || ''}</button><button type="button" className="px-btn justify-center min-h-[52px] font-bold" onClick={() => setPage('book')} data-testid="garden-openbook"><EmoText text="📖" size={22} /> Herb Book {HF.harvestedKinds(hb)}/50</button></div>{panel}{(P?.v === 3 || !P) && <button type="button" className={`px-tab w-full justify-center min-h-[40px] !text-[13px] ${byHand ? 'on' : ''}`} aria-pressed={byHand} onClick={() => { setHand(!byHand); setByHand(!byHand) }} data-testid="garden-byhand"><img src="./sprites/gv/g_hoe.png" alt="" className="w-5 h-5 object-contain" style={{ imageRendering: 'pixelated' }} /> ลงมือทำเอง: {byHand ? 'ON' : 'OFF'}</button>}</div>} primary={primary} tabs={{ upgrade: tree, collection: book, howto }}
      overlay={work ? <GardenHand kind={work.kind} herb={work.herb} stage={P?.v === 3 ? GV.stageOf(P, now) : 0} calm={pref.speed === 0 || pref.reduced} onDone={() => { const w = work; setWork(null); w.run() }} onCancel={() => setWork(null)} /> : page === 'green' ? <Greenhouse rpg={rpg} onClose={() => setPage(null)} /> : page === 'book' ? <HerbBook hb={hb} onClose={() => setPage(null)} /> : tend ? <ArcadePlay rpg={rpg} game="garden" seed={`garden:${todayBkk()}`} opt={{ hard: Math.min(2, growing >> 1) }} gain={`เกรด A = คุณภาพทุกต้นที่ปลูกอยู่ +2 · B = +1 (ต้นละไม่เกิน +${GV.HAND_MAX})`} onDone={(r) => { setTend(false); if (r) { const o = rpg.gardenV3Rush(r.q); if (o?.add && o.n) actFx('perfect', { text: `คุณภาพ +${o.add} ทั้งสวน` }) } }} /> : res && <ResultSheet outcome="win" title={`เก็บเกี่ยว ${HF.HERB[res.id]?.name}`} why={[`🌿 คุณภาพ ${res.quality.band[2]} (${res.quality.score})`, `📅 เฉลี่ยจากการดูแล ${res.quality.mean}${res.quality.bonus ? ` + โบนัสความรู้/ความชำนาญ ${res.quality.bonus}` : ''}`, ...(res.first ? ['📖 ชนิดใหม่ในสมุดสมุนไพร!'] : []), ...(res.perfectNew ? ['🌟 ติดตราภาพสีทองในสมุด (คุณภาพ 90+ ครั้งแรก)'] : [])]}
        reward={res.nursery ? [practiceChip('แปลงฝึกปลูก: ไม่ได้สมุนไพร ไม่ได้ EXP และตรา และไม่ลงสมุด')] : [`🧺 ${HF.HERB[res.id]?.name} ×${res.yield} เข้ากระเป๋าสมุนไพร`]}
        progress={res.nursery ? undefined : { xp: res.xp, tk: res.tk, over: res.over, levelUp: res.levelUp }} actions={[{ label: '🌱 ปลูกซ้ำ', onClick: () => { rpg.gardenV3Plant(res.i, res.id); setRes(null) }, testid: 'garden-replant' }, { label: 'OK', primary: true, onClick: () => setRes(null), testid: 'garden-ok' }]} />} />)
}
