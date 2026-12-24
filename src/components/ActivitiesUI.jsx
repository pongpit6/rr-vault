/**
 * Visual versions of the activities (owner 7 Dec 2026). Rules, rewards and data are unchanged (games2.js / minigames.js);
 * this file only draws them on pixel stages with the existing art (GameScene.jsx).
 */
import ScoreChase from './ScoreChase'
import { GameStage } from './GameStage'
import { Chips } from './IconChips'
import { SiegeBoard, BossBoard, TrailBoard, TourneyBoard, CraftBoard } from './CampaignBoards'
import * as HF from '../lib/herbFish'
import { Suspense, useEffect, useRef, useState } from 'react'
import { lazyPage } from '../lib/lazyPage'
import { useStore } from '../store'
import { Actor, Fx, Stage, Hp, Float, Ink } from './GameScene'
import { kdRun, KD_LANES, KD_MEMBER, KD_MEMBER_ROLE, KD_SHADOW, KD_SUPPLY, KD_WALL, KD_TOWN, KD_REWARD } from '../lib/games2'
import { BP_CMDS, BP_MANA, BP_MEDAL, bossResolve } from '../lib/minigames'
import { MAP_BY_ID, MON_BY_ID, SHADOW_BY_ID, itemName } from '../lib/farm'

export const MEDAL_TH = { gold: 'ทอง', silver: 'เงิน', bronze: 'ทองแดง' }
export const MEDAL_IC = { gold: '🥇', silver: '🥈', bronze: '🥉' }
export const MEM = { knight: 'ฮีโร่', healer: 'ลูน่า', mage: 'ไพร์', ranger: 'ฟิน' }
export const MEM_SPRITE = { knight: 'hero', healer: 'healer', mage: 'mage', ranger: 'ranger' }
export const rw = (r) => [r.fiat ? `${r.fiat} FIAT` : '', ...Object.entries(r.items || {}).map(([k, v]) => `${itemName(k)} ${v}`), r.mats ? `วัสดุ ${r.mats}` : ''].filter(Boolean).join(' + ')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/* ======================= 🏰 Kingdom Defense ======================= */
export function KingdomDefenseScene({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const sg = rpg.weekly?.kd, f = rpg.farm || {}
  const shadows = (f.shadowWorn || []).filter((id) => !SHADOW_BY_ID[id]?.deg && (f.shadows || {})[id])
  const [place, setPlace] = useState({ knight: 1, healer: 1, mage: 0, ranger: 2 })
  const [walls, setWalls] = useState([[], [], [], [], []])
  const [w, setW] = useState(0), [sel, setSel] = useState('knight'), [wallMode, setWallMode] = useState(false), [playing, setPlaying] = useState(false), [tick, setTick] = useState(0)
  if (!sg) return null
  const r = kdRun(sg, place, walls), rec = f.kdef?.id === sg.id ? f.kdef : null
  const used = walls.flat().length, landLv = rpg.town?.landLv || 1
  const wallsAt = (l) => walls.slice(0, w + 1).flat().filter((x) => x === l).length
  const fell = !r.win && r.log && w >= r.log.length - 1 && r.log.length <= w + 1 && r.town === 0
  const log = r.log?.[w], townNow = w === 0 ? KD_TOWN : r.log?.[w - 1]?.town ?? 0
  const tapLane = (l) => {
    if (playing) return
    if (wallMode) { if (used >= KD_SUPPLY) return showToast('เสบียงหมดแล้ว'); setWalls((ws) => ws.map((a, j) => (j === w ? [...a, l] : a))); return }
    setPlace((p) => { const n = { ...p }; if (KD_MEMBER[sel] == null && n[sel] === l) delete n[sel]; else n[sel] = l; return n })
  }
  const play = async () => { setPlaying(true); for (let i = 0; i < sg.waves.length; i++) { setW(i); setTick((t) => t + 1); await sleep(1100) } setPlaying(false) }
  return (
    <div className="space-y-2" data-testid="kingdom-defense">
      <div className="text-[11px] text-slate-600">มอนสเตอร์บุก {sg.waves.length} คลื่นจาก 3 ทาง · แตะตัวละครด้านล่าง แล้วแตะเลนเพื่อวาง · เสบียง {KD_SUPPLY} สร้างกำแพง +{KD_WALL} · เมือง {KD_TOWN} HP · ลองใหม่ได้ไม่จำกัด</div>
      <Stage sky={`land${landLv}_day_sky`} bg={`land${landLv}_day`} h={250} testid="kd-stage">
        <div className="absolute left-1.5 top-1 flex items-center gap-1 z-10"><Ink className="text-[11px]">🏰 เมือง</Ink><Hp v={townNow} max={KD_TOWN} color="#22c55e" w={90} label={`${townNow}/${KD_TOWN}`} /></div>
        <div className="absolute right-1.5 top-1 z-10 flex items-center gap-1">
          <button className="px-chip !py-0 !px-1.5 !text-[10px]" disabled={w === 0 || playing} onClick={() => setW(w - 1)}>◀</button>
          <Ink className="text-[11px]">คลื่น {w + 1}/{sg.waves.length}</Ink>
          <button className="px-chip !py-0 !px-1.5 !text-[10px]" disabled={w >= sg.waves.length - 1 || playing} onClick={() => setW(w + 1)}>▶</button>
        </div>
        {sg.waves[w].map((wave, l) => {
          const lane = log?.lanes?.[l], hurt = lane?.hurt || 0, defs = Object.entries(place).filter(([, v]) => v === l).map(([k]) => k)
          return (
            <button key={l} type="button" onClick={() => tapLane(l)} data-testid={`kd-lane-${l}`} className="absolute left-0 right-0 flex items-end border-y border-white/20"
              style={{ top: 26 + l * 74, height: 70, background: hurt ? 'rgba(225,29,72,.32)' : 'rgba(15,23,42,.24)' }}>
              <Ink className="absolute left-1 top-0.5 text-[9px]">{KD_LANES[l]}</Ink>
              <div className="flex items-end gap-0.5 pl-1 pb-1" style={{ width: '42%' }}>
                {defs.map((k) => <Actor key={k} who={KD_MEMBER[k] != null ? MEM_SPRITE[k] : k} size={KD_MEMBER[k] != null ? 34 : 30} act={playing && lane && !hurt ? 'atk' : 'idle'} />)}
              </div>
              <div className="flex items-end pb-1">{Array.from({ length: wallsAt(l) }, (_, i) => <img key={i} src="./sprites/pr_gate.png" alt="กำแพง" width={26} height={26} style={{ imageRendering: 'pixelated' }} />)}</div>
              <div className="absolute flex flex-col items-center" style={{ left: '50%', top: 4 }}>
                <Ink className="text-[10px]">🛡{lane?.def ?? '-'} · ⚔{wave.str}</Ink>
                {hurt > 0 && <span className="text-[10px] font-bold text-rose-300" style={{ textShadow: '1px 1px 0 #000' }}>ทะลุ −{hurt}</span>}
              </div>
              <div key={`${w}-${tick}`} className="absolute right-1 bottom-1 flex items-end gap-0 walk-in">{wave.mons.map((id, i) => <Actor key={i} who={`mon:${id}`} size={30} face="left" />)}</div>
              {hurt > 0 && <Float key={`f${w}-${tick}-${l}`} text={`−${hurt}`} color="#fda4af" style={{ left: 30, top: 10 }} />}
            </button>)
        })}
        {fell && <div className="absolute inset-0 grid place-items-center bg-slate-900/50 z-20"><Ink className="text-lg">เมืองแตกในคลื่น {r.log.length}</Ink></div>}
      </Stage>
      <div className="flex gap-1 overflow-x-auto pb-1" data-testid="kd-tray">
        {[...Object.keys(KD_MEMBER), ...shadows].map((k) => (
          <button key={k} type="button" aria-pressed={sel === k && !wallMode} onClick={() => { setSel(k); setWallMode(false) }} data-testid={`kd-unit-${k}`}
            className={`px-inner p-1 flex flex-col items-center shrink-0 w-16 text-[9px] leading-tight ${sel === k && !wallMode ? '!border-amber-500 bg-amber-50' : ''}`}>
            <Actor who={KD_MEMBER[k] != null ? MEM_SPRITE[k] : k} size={30} />
            <b className="truncate w-full text-center">{MEM[k] || SHADOW_BY_ID[k]?.name}</b>
            <span className="text-slate-500">{place[k] != null ? `เลน${KD_LANES[place[k]]}` : 'ยังไม่ลง'} +{KD_MEMBER[k] ?? KD_SHADOW}</span>
          </button>))}
        <button type="button" aria-pressed={wallMode} onClick={() => setWallMode(!wallMode)} data-testid="kd-wall-mode"
          className={`px-inner p-1 flex flex-col items-center shrink-0 w-16 text-[9px] ${wallMode ? '!border-amber-500 bg-amber-50' : ''}`}>
          <img src="./sprites/pr_gate.png" alt="" width={30} height={30} style={{ imageRendering: 'pixelated' }} /><b>กำแพง</b><span className="text-slate-500">เสบียง {KD_SUPPLY - used}</span></button>
      </div>
      <div className="text-[10px] text-slate-500">{wallMode ? `โหมดกำแพง: แตะเลนเพื่อสร้างกำแพงก่อนคลื่น ${w + 1} (ใช้เสบียง 1)` : `${MEM[sel] || SHADOW_BY_ID[sel]?.name}: ${KD_MEMBER_ROLE[sel] || 'ทหารเงา ช่วยป้องกันเลนที่ยืน'}`}{used > 0 && <button className="underline ml-2" onClick={() => setWalls([[], [], [], [], []])}>รื้อกำแพงทั้งหมด</button>}</div>
      <div className="px-inner p-2 text-[12px]" data-testid="kd-result">{r.bad ? <span className="text-rose-700">{r.bad}</span> : r.win ? <b className="text-emerald-700">แผนนี้ป้องกันได้ · เมืองเหลือ {r.town}/{KD_TOWN} · เหรียญ{MEDAL_TH[r.medal]} {MEDAL_IC[r.medal]}</b> : <span className="text-rose-700">แผนนี้เมืองแตกในคลื่น {r.log?.length} · ลองย้ายคนไปเลนที่แดง หรือสร้างกำแพง</span>}
        <span className="block text-[10px] text-slate-500">รางวัลชนะครั้งแรกของสัปดาห์: ทอง (เมือง ≥16) {rw(KD_REWARD.gold)} · เงิน (≥10) {rw(KD_REWARD.silver)} · ทองแดง {rw(KD_REWARD.bronze)}{rec ? ` · สัปดาห์นี้ได้เหรียญ${MEDAL_TH[rec.best]}แล้ว` : ''}</span></div>
      <div className="grid grid-cols-2 gap-1.5">
        <button className="px-btn justify-center !py-1.5 text-[12px]" disabled={playing} onClick={play} data-testid="kd-play">▶ ดูการบุกทั้ง 5 คลื่น</button>
        <button className={`px-btn justify-center !py-1.5 text-[12px] ${r.win ? 'ready' : ''}`} disabled={!r.win || playing} data-testid="kd-go"
          onClick={() => { const x = rpg.kingdomDefend(place, walls); if (x?.win) showToast(x.paid ? `ป้องกันสำเร็จ! เหรียญ${MEDAL_TH[x.medal]} ได้รางวัล` : `ป้องกันสำเร็จ เหรียญ${MEDAL_TH[x.medal]}`) }}>ยืนยันแผนนี้</button>
      </div>
    </div>
  )
}

/* ======================= 👹 Monthly boss phases ======================= */
const CMD_FX = { slash: 'fx_slash', shield: 'fx_shield', heal: 'fx_heal_anim', silence: 'fx_circle_anim', fireball: 'fx_fireball_anim', shatter: 'fx_boom_anim', mark: 'fx_arrow', volley: 'fx_arrow' }
const TAG_IC = { guard: '🛡️', heal: '💚', interrupt: '🤫', break: '💥', mark: '🎯' }
export function BossPhasesScene({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const bp = rpg.weekly?.boss, f = rpg.farm || {}
  const [plan, setPlan] = useState([[], [], []]), [ph, setPh] = useState(0), [anim, setAnim] = useState(null)
  if (!bp) return null
  const boss = MON_BY_ID[bp.boss], tier = MAP_BY_ID[boss.map].tier, bt = `bt_${Math.min(4, Math.max(1, Math.ceil(tier / 2)))}`
  const rec = f.bpuzzle?.id === bp.id ? f.bpuzzle : null
  const full = plan.every((p) => p.length === 2), r = bossResolve(bp, full ? plan : plan.slice(0, Math.max(0, plan.findIndex((p) => p.length < 2))))
  const mp = plan.flat().reduce((t, k) => t + BP_CMDS[k].mp, 0)
  const totalHp = bp.phases.reduce((t, x) => t + x.dmg, 0), shownPh = anim ? anim.i : -1
  const upTo = anim ? anim.i + (anim.hit ? 1 : 0) : 0
  const hpNow = totalHp - r.res.slice(0, upTo).reduce((t, x, i) => t + (x.ok ? bp.phases[i].dmg : 0), 0)
  const toggle = (k) => setPlan((pl) => pl.map((p, j) => { if (j !== ph) return p; if (p.includes(k)) return p.filter((x) => x !== k); const q = p.filter((x) => BP_CMDS[x].who !== BP_CMDS[k].who); return q.length < 2 ? [...q, k] : q }))
  const go = async () => {
    const out = bossResolve(bp, plan)
    for (let i = 0; i < 3; i++) { setAnim({ i, hit: false }); await sleep(450); setAnim({ i, hit: true }); await sleep(750); if (!out.res[i]?.ok) break }
    const x = rpg.bossTry(plan); setAnim(null)
    showToast(x.cleared ? `ปราบได้! เหรียญ${MEDAL_TH[x.medal.id] || x.medal.name}${x.paid ? ` ได้ ${rw({ items: x.medal.reward })}` : ''}` : 'ยังไม่ผ่าน ลองปรับแผนดู')
  }
  const acting = anim ? plan[anim.i].map((k) => BP_CMDS[k].who) : []
  return (
    <div className="space-y-2" data-testid="boss-puzzle">
      <div className="text-[11px] text-slate-600">3 เฟส · แต่ละเฟสเลือก 2 คำสั่งจากสมาชิกต่างคน · ดาเมจต้องถึงเกณฑ์และทำเงื่อนไขของเฟส · มานารวม {BP_MANA} · ไม่มีดวง ลองใหม่ได้ไม่จำกัด</div>
      <Stage bg={bt} h={210} testid="bp-stage">
        <div className="absolute left-1.5 right-1.5 top-1 flex items-center gap-1 z-10">{bp.phases.map((p, i) => {
          const res = r.res[i], done = anim ? (i < anim.i || (i === anim.i && anim.hit)) && res : res
          return <div key={i} className={`flex-1 px-1 py-0.5 border-2 text-[9px] font-bold text-center ${i === ph && !anim ? 'border-amber-400' : 'border-slate-900'} ${done ? (res.ok ? 'bg-emerald-500/80' : 'bg-rose-500/80') : 'bg-slate-900/60'}`}><Ink>เฟส {i + 1} ⚔{p.dmg} {TAG_IC[p.tag]}</Ink></div>
        })}</div>
        <div className="absolute right-3 bottom-3 flex flex-col items-center">
          <Hp v={hpNow} max={totalHp} w={96} label={boss.name} />
          <div className={anim?.hit ? 'shake' : ''}><Actor who={`mon:${bp.boss}`} size={96} face="left" /></div>
          {anim?.hit && plan[anim.i].filter((k) => !['shield', 'heal'].includes(k)).map((k, j) => <Fx key={`${anim.i}${k}`} name={CMD_FX[k]} size={56} style={{ left: 10 + j * 22, bottom: 30 }} />)}
          {anim?.hit && r.res[anim.i] && <Float key={`d${anim.i}`} text={r.res[anim.i].ok ? `−${r.res[anim.i].dmg}` : `${r.res[anim.i].dmg} ไม่พอ`} color={r.res[anim.i].ok ? '#fde047' : '#fda4af'} style={{ left: '50%', top: 10 }} />}
        </div>
        <div className="absolute left-2 bottom-3 grid grid-cols-2 gap-x-1">{Object.keys(MEM).map((m) => (
          <div key={m} className={`relative ${acting.includes(m) && anim?.hit === false ? 'lunge' : ''}`}>
            <Actor who={MEM_SPRITE[m]} size={44} act={acting.includes(m) ? 'atk' : 'idle'} />
            {anim?.hit && plan[anim.i].some((k) => BP_CMDS[k].who === m && ['shield', 'heal'].includes(k)) && <Fx name={CMD_FX[plan[anim.i].find((k) => BP_CMDS[k].who === m)]} size={40} style={{ left: 2, top: 0 }} />}
          </div>))}</div>
        <Ink className="absolute left-2 top-7 text-[10px] z-10">💧 มานา {BP_MANA - mp}/{BP_MANA}</Ink>
      </Stage>
      <div className="flex gap-1" role="tablist">{bp.phases.map((p, i) => (
        <button key={i} type="button" role="tab" aria-selected={ph === i} onClick={() => setPh(i)} className={`flex-1 px-inner p-1 text-[10px] text-left ${ph === i ? '!border-amber-500 bg-amber-50' : ''}`} data-testid={`bp-tab-${i}`}>
          <b>เฟส {i + 1}</b> ⚔≥{p.dmg} {TAG_IC[p.tag]}<span className="block text-slate-500 truncate">{plan[i].map((k) => BP_CMDS[k].name).join(' + ') || 'ยังไม่เลือก'}</span></button>))}</div>
      <div className="text-[11px] text-slate-600">เฟส {ph + 1}: {bp.phases[ph].text} · เลือก 2 คำสั่ง (คนละคน)</div>
      <div className="grid grid-cols-2 gap-1.5">{Object.entries(BP_CMDS).map(([k, c]) => {
        const on = plan[ph].includes(k)
        return (
          <button key={k} type="button" aria-pressed={on} onClick={() => toggle(k)} data-testid={`bp-${ph}-${k}`}
            className={`px-inner p-1 flex items-center gap-1.5 text-left text-[11px] ${on ? '!border-amber-500 bg-amber-50' : ''}`}>
            <Actor who={MEM_SPRITE[c.who]} size={30} />
            <span className="min-w-0"><b>{c.name}</b> {c.tag && TAG_IC[c.tag]}<span className="block text-[10px] text-slate-500">{MEM[c.who]} · {c.dmg ? `⚔${c.dmg}` : 'ไม่มีดาเมจ'}{c.mp ? ` · 💧${c.mp}` : ''}{k === 'mark' ? ' · เฟสหน้า +2' : ''}</span></span>
          </button>)
      })}</div>
      <div className="text-[10px] text-slate-500">เหรียญ (จ่ายครั้งแรกที่ผ่านในเดือน): {BP_MEDAL.map((m) => `${MEDAL_IC[m.id]} มานา ≤${m.max} = ${rw({ items: m.reward })}`).join(' · ')}{rec?.paid ? ` · เดือนนี้ได้${MEDAL_IC[rec.best]}แล้ว` : ''}</div>
      <button className={`px-btn w-full justify-center !py-1.5 text-[12px] ${full ? 'ready' : ''}`} disabled={!full || !!anim} data-testid="bp-try" onClick={go}>⚔ ลงมือตามแผน</button>
    </div>
  )
}

/* ======================= hub: one tile per activity ======================= */
import { Sheet } from './ui'
import { CP_STAGES } from '../lib/games2'

// stable page components (an inline arrow here would remount the page on every render and drop its state)
import { MerchantScene, campStatus, SiegePage, TrailPage, CraftPage, TourneyPage, BossPage } from './CampaignsUI'
const BoardPage = (p) => <MissionBoard {...p} pool="board" />
// Crystal Duel loads its 892-card data only when opened
const DuelLazy = lazyPage(() => import('./DuelUI'))
const DuelPage = (p) => <Suspense fallback={<div className="text-[12px] text-slate-500 p-4 text-center">กำลังสับการ์ด…</div>}><DuelLazy {...p} /></Suspense>
import { HerbGarden, FishPond } from './HerbFishUI'
import FishV3 from './activity/FishV3'
import GardenV3 from './activity/GardenV3'
import CraftV3 from './activity/CraftV3'
import SiegeV3 from './activity/SiegeV3'
import BossV3 from './activity/BossV3'
import TourneyV3 from './activity/TourneyV3'
import TrailV3 from './activity/TrailV3'
import BoardV3 from './activity/BoardV3'
import CardPuzzleV3 from './activity/CardPuzzleV3'
import MerchantV3 from './activity/MerchantV3'
import { actOn } from '../lib/activities/core'
import { DigitalGateTile, useDgOwner } from './DigitalGateTile'
import { PLAY_TH } from '../lib/play'
import { teamLv as ringLv } from '../lib/ring'
const DigitalGate = lazyPage(() => import('./dg/DigitalGate'))
const RingGame = lazyPage(() => import('./ring/RingGame')), HallLazy = lazyPage(() => import('./play/GameHall'))
const GameHall = (p) => <Suspense fallback={null}><HallLazy {...p} /></Suspense>
const GardenPage = HerbGarden

/** กิจกรรม tab groups (gameRoutes.js play.<sub>) */
/* V2 less text: what each activity gives (green), what it uses (red) and how often (grey), as chips on the tile.
   Numbers come from the rule constants; the old sentence stays in the tooltip. */
const G_EXP = { e: '⭐', v: 'EXP', tip: 'ความชำนาญกิจกรรม (EXP และตรา)', tone: 'gain' }
const G_TK = { e: '🎟️', v: '', tip: 'ตั๋วผจญภัย (เพดาน 30/สัปดาห์)', tone: 'gain' }
const G_MAT = { item: 'mat_wood', v: '', tip: 'วัสดุ', tone: 'gain' }
const WEEK = { e: '📅', v: '1/สัปดาห์', tip: 'เริ่มได้สัปดาห์ละ 1 ครั้ง', tone: 'info' }
export const TILE_CHIPS = {
  siege: [G_TK, G_MAT, G_EXP, WEEK, { e: '⏳', v: '3 วัน', tip: '3 วัน วันละ 1 คลื่น' }],
  boss: [G_TK, G_MAT, G_EXP, { e: '🗓', v: '1/เดือน', tip: 'บอสเปลี่ยนทุกเดือน ตีได้วันละครั้ง' }],
  trail: [G_TK, G_MAT, G_EXP, WEEK, { e: '⏳', v: '5 วัน', tip: '5 วัน วันละ 1 เบาะแส' }],
  tourney: [G_TK, G_MAT, G_EXP, WEEK, { e: '⏳', v: '4 วัน', tip: '4 วัน วันละ 1 แมตช์' }],
  craft: [G_TK, G_MAT, G_EXP, WEEK, { e: '⏳', v: '3–4 วัน', tip: '3–4 วัน วันละ 2 ขั้นตอน' }],
  duel: [{ e: '🎴', v: 'COIN', tip: 'COIN ของ Crystal Duel และการ์ดดรอป', tone: 'gain' }, { e: '🃏', v: '', tip: 'การ์ด', tone: 'gain' }, { e: '📘', v: '3 บทฝึก', tip: 'บทฝึกยืมเด็คครู ไม่มีรางวัล' }],
  ring: [{ e: '🐾', v: 'เลี้ยง', tip: 'ชวนมอนที่เคยชนะมาเลี้ยงและจัดทีม' }, { e: '⚔', v: '40 ด่าน', tip: '8 แผนที่ × 5 ด่าน หอคอย และอันดับรายเดือน' }, G_TK],
  hall: [{ e: '🎮', v: `${Object.keys(PLAY_TH).length} เกม`, tip: Object.values(PLAY_TH).join(' · ') }, { e: '🎒', v: 'ของจากเกม', tip: 'วันละ 3 รอบแรกได้ของ ชิ้นส่วนชุด และเศษอุปกรณ์ ทำนิสัยจริงได้รอบเพิ่ม', tone: 'gain' }, { e: '🔁', v: 'ไม่จำกัด', tip: 'ครบรอบเก็บของแล้วเล่นต่อได้เรื่อย ๆ' }],
  sky: [{ e: '🔁', v: 'ไม่จำกัด', tip: 'เล่นกี่รอบก็ได้ ไม่ใช้สิทธิ์' }, { e: '🏆', v: 'สถิติ', tip: 'เก็บดาวของแต่ละแผนที่ รอบที่นับของวันนี้ได้ฝุ่นดาวและชิ้นส่วนชุด', tone: 'gain' }],
  pinball: [{ e: '🔁', v: 'ไม่จำกัด', tip: 'เล่นกี่รอบก็ได้ ไม่ใช้สิทธิ์' }, { e: '🏆', v: 'สถิติ', tip: 'เก็บดาวของแต่ละโต๊ะ รอบที่นับของวันนี้ได้เศษผลึกและชิ้นส่วนชุด', tone: 'gain' }],
  cp: [G_TK, G_EXP, { e: '🔁', v: `${CP_TRIES}/วัน`, tip: `วันละ ${CP_TRIES} ครั้ง (โหมดฝึกไม่จำกัด)` }],
  fish: [{ e: '🐟', v: '', tip: 'ปลาเข้ากล่องปลา', tone: 'gain' }, G_EXP, { e: '🎣', v: `${HF.POND_CASTS}/วัน`, tip: `วันละ ${HF.POND_CASTS} เบ็ด · หมดแล้วฝึกฟรีได้`, tone: 'cost' }],
  board: [{ e: '🎒', v: '', tip: 'ของจากภารกิจ', tone: 'gain' }, { e: '💵', v: '', tip: 'FIAT จากคาราวาน', tone: 'gain' }, G_TK, G_EXP, { e: '⏳', v: '1–5 วัน', tip: 'ส่งสัตว์เลี้ยงหรือคาราวาน 1–5 วัน' }],
  garden: [{ e: '🌿', v: '', tip: 'สมุนไพรเข้ากระเป๋า', tone: 'gain' }, G_EXP, { e: '💵', v: 'เมล็ด', tip: 'ซื้อเมล็ดด้วย FIAT', tone: 'cost' }, { e: '⏳', v: '1–7 วัน', tip: 'โต 1–7 วัน' }],
  merchant: [{ e: '💵', v: 'FIAT', tip: 'ขายของได้ FIAT', tone: 'gain' }, { e: '⭐', v: 'XP', tip: 'XP พ่อค้าและความชำนาญ', tone: 'gain' }, { e: '🎒', v: '', tip: 'ใช้ของในกระเป๋า', tone: 'cost' }, { e: '🤝', v: '1/วัน', tip: 'ต่อรองได้วันละ 1 ครั้ง' }],
  shop: [{ e: '🎟️', v: '', tip: 'ใช้ตั๋วแลก', tone: 'cost' }, { e: '🎁', v: '', tip: 'ของ / หีบสุ่ม', tone: 'gain' }, { e: '🪙', v: '1/เดือน', tip: 'GOLD แลกได้เดือนละ 1', tone: 'gain' }],
}

export const PLAY_GROUPS = { weekly: ['siege', 'boss', 'trail', 'tourney', 'craft'], games: ['hall', 'ring', 'duel', 'sky', 'pinball', 'fish'], jobs: ['board', 'garden', 'merchant', 'shop'] }
export function ActivitiesHub({ rpg, group = 'all' }) {
  const [open, setOpen] = useState(null)
  // "ทำได้ทันที" on วันนี้ (and any other shortcut) opens a board directly: ui.actOpen = game id, used once
  const askOpen = useStore((s) => s.ui.actOpen)
  useEffect(() => { if (askOpen) { setOpen(askOpen); useStore.getState().setUi({ actOpen: null }) } }, [askOpen])
  // owner 15 Dec 2026: play only the new boards — old-rule runs are closed once (nothing paid is taken back)
  const fv = rpg.farm || {}, hasLegacy = ['siege', 'trail', 'craft', 'tourney', 'boss'].some((id) => fv.camps?.[id]) || !!fv.cpFight
  useEffect(() => { if (hasLegacy && rpg.retireLegacy) rpg.retireLegacy() }, [hasLegacy]) // eslint-disable-line react-hooks/exhaustive-deps
  const v3 = (id) => actOn(id)
  const retired = fv.legacyRetired && Date.now() - fv.legacyRetired.at < 3 * 86400000 && !fv.legacyRetiredSeen
  const f = rpg.farm || {}, w = rpg.weekly || {}
  const landLv = rpg.town?.landLv || 1
  const medal = (m) => (m ? `${MEDAL_IC[m]} ได้เหรียญ${MEDAL_TH[m]}แล้ว` : null)
  const cpIds = new Set(CPV3.STAGES.map((x) => x.id)), cpN = Object.keys(f.cpuz || {}).filter((k) => cpIds.has(k)).length // V2: count real V3 Classic ids only
  // one status reader for hub and boards (activities/view.js); the tile shows its label, the chip its phase
  const views = {}, vs = (id) => { const x = getActivityView(id, f, { loaded: !!rpg.farm, today: todayBkk(), week: weekKey(), now: Date.now() }); views[id] = x; return x.label }
  const G = [
    { id: 'siege', name: 'ล้อมเมือง', when: '3 วัน · วันละ 1 คลื่น', bg: `land${landLv}_day`, sky: `land${landLv}_day_sky`, scene: 'stage_siege', actors: [['hero', 30], ['mon:wolf', 30, 'left']], cast: [['hero', 30], ['mon:wolf', 26, 'left'], ['mon:goblin', 28, 'left']], status: vs('siege'), C: SiegeBoard, board: true },
    { id: 'boss', name: 'บอสประจำเดือน', when: 'ตีวันละครั้งทั้งเดือน', bg: 'bt_2', actors: [['mage', 28], [`mon:${f.camps?.boss?.boss || 'king_slime'}`, 40, 'left']], status: vs('boss'), C: BossBoard, board: true },
    { id: 'trail', name: 'ตามรอยขุมทรัพย์', when: '5 วัน · วันละ 1 เบาะแส', bg: 'st_map', dark: true, actors: [['ranger', 30], ['mon:bat', 28, 'left']], status: vs('trail'), C: TrailBoard, board: true },
    { id: 'duel', name: 'Crystal Duel', when: 'เกมการ์ด 3 เลน · ดวลกับคนในเมือง', bg: 'bt_1', actors: [['hero', 30], ['npc_teacher', 30, 'left']], status: 'พร้อมเล่น', C: DuelPage },
    { id: 'ring', name: 'สังเวียนมอน', when: 'เลี้ยงมอน จัดทีม พาไปสู้ · เล่นไม่จำกัด', bg: 'st_ring', actors: [['mon:slime_g', 30], ['mon:rabbit', 30], ['mon:king_slime', 34, 'left']], status: (() => { const t = f.ring?.team; return t?.length ? `ทีม Lv.${ringLv(f.ring)}` : 'พร้อมเล่น' })(), full: true },
    { id: 'hall', name: 'ลานเกม', when: '10 เกม · เก็บของ ตีอาวุธ ประกอบชุด', bg: 'map_snow', actors: [['hero', 30], ['mon:bandit', 30, 'left']], status: 'พร้อมเล่น', full: true },
    { id: 'sky', name: 'ฝูงเงาบุกฟ้า', when: 'บินยิงฝูงเงา 8 แผนที่ · เล่นไม่จำกัด', bg: 'land3_night', sky: 'land3_night_sky', actors: [['hero', 28], ['mon:bat', 28, 'left']], status: 'พร้อมเล่น', full: true },
    { id: 'pinball', name: 'พินบอลผลึกเวท', when: 'พินบอล 8 โต๊ะ · เล่นไม่จำกัด', bg: 'pin_mine', actors: [['hero', 28], ['mon:iron_golem', 34, 'left']], status: 'พร้อมเล่น', full: true },
    { id: 'cp', name: 'ปริศนาการ์ด', when: `${CPV3.STAGES.length} ด่าน · ${CPV3.CHAPTERS} บท`, bg: 'st_cards', actors: [['hero', 30], ['mon:slime_g', 30, 'left']], status: cpN ? `ผ่านแล้ว ${cpN}/${CPV3.STAGES.length} ด่าน` : 'พร้อมเล่น', C: CardPuzzleBoard, board: true },
    { id: 'tourney', name: 'ทัวร์นาเมนต์', when: '4 วัน · วันละ 1 แมตช์', bg: 'st_arena', actors: [['hero', 32], ['npc_guard', 30, 'left']], status: vs('tourney'), C: TourneyBoard, board: true },
    { id: 'craft', name: 'งานสั่งทำโรงช่าง', when: '3–4 วัน · วันละ 2 ขั้นตอน', bg: 'ws_smith', actors: [['npc_smith', 30]], status: vs('craft'), C: CraftBoard, board: true },
    { id: 'board', name: 'กระดานภารกิจ', when: 'ส่งสัตว์เลี้ยง/คาราวาน 1–5 วัน', bg: 'st_guild', actors: [[(w.ownedPets || ['pet_fox'])[0], 28], ['camp_tent', 34]], status: vs('board'), C: MissionBoardBoard, board: true },
    { id: 'garden', name: 'สวนสมุนไพร', when: 'ซื้อเมล็ด 50 ชนิด · โต 1–7 วัน', bg: 'ws_garden', scene: 'stage_garden', actors: [['npc_farmer', 30]], cast: [['hero', 30], ['npc_farmer', 30, 'left']], status: (() => { const hb = f.herb || {}, now = Date.now(), pl = Object.values(hb.plots || {}).filter(Boolean); const ready = pl.filter((p) => HF.plotState(p, now).ready).length, care = pl.filter((p) => HF.plotState(p, now).care?.state === 'open').length; return ready ? `🌾 เก็บได้ ${ready}` : care ? `💧 ดูแลได้ ${care}` : pl.length ? `กำลังโต ${pl.length}` : 'พร้อมเล่น' })(), C: GardenPage, board: true },
    { id: 'fish', name: 'ตกปลาและสมุดปลา', when: 'วันละ 5 เบ็ด · 5 แหล่งน้ำ 50 ชนิด', bg: 'map_swamp', scene: 'stage_fish', actors: [['npc_fisher', 30]], cast: [['npc_fisher', 30], ['hero', 30, 'left']], status: (() => { const pd = f.pond || {}, n = pd.day?.d === todayBkk() ? pd.day.n : 0; return n >= HF.POND_CASTS ? `ตกครบแล้ว · ${HF.kindsFound(pd)}/50 ชนิด` : n ? `เหลือ ${HF.POND_CASTS - n} เบ็ด` : 'พร้อมเล่น' })(), C: FishPond, board: true },
    { id: 'merchant', name: 'ทักษะพ่อค้า', when: 'ขายของ = XP พ่อค้า', bg: 'st_shop', actors: [['npc_merchant', 30]], status: `Lv ${merchantLv(f.merchant?.xp)}${merchantLv(f.merchant?.xp) >= 10 && f.merchant?.shopDay !== todayBkk() ? ' · 🏬 ร้านเปิดได้' : ''}`, C: MerchantBoard, board: true },
    { id: 'shop', name: 'ร้านแลกตั๋ว', when: 'ตั๋ว → ของ / หีบสุ่ม / GOLD เดือนละ 1', bg: 'st_ticket', actors: [['npc_merchant', 30]], status: (f.tickets?.bal || 0) >= 10 ? `🎟️ ${f.tickets.bal} พร้อมแลก` : `🎟️ ${f.tickets?.bal || 0}`, C: TicketShopBoard, board: true },
  ]
  const g = G.find((x) => x.id === open)
  const dgOwner = useDgOwner() // Digital Gate shows only for the owner's signed-in account (its data is private)
  return (
    <div className="play-tiles grid grid-cols-2 lg:grid-cols-3 gap-2 lg:gap-3" data-testid="minigames">
      <div className="col-span-full"><TicketBar rpg={rpg} /></div>
      {group === 'all' && <ScoreChase rpg={rpg} />}
      {(() => { const j = f.act?.journal, wkNow = weekKey(), days = j?.wk === wkNow ? j.days : {}, n = Object.keys(days).length, st = (j?.stickers || []).filter((x) => x.wk === wkNow)[0], name = (id) => G.find((x) => x.id === id)?.name || id
        return <div className="col-span-full px-inner px-2.5 py-1.5 text-[12px] flex items-center gap-2" data-testid="journal"><span>📔 สมุดเดินทาง</span><span className="flex gap-0.5">{Array.from({ length: 7 }, (_, i) => <i key={i} className={`inline-block w-3 h-3 rounded-full border border-slate-900 ${i < n ? 'bg-amber-400' : 'bg-white'}`} />)}</span><span className="flex-1 text-slate-600 truncate">{st ? `ได้สติกเกอร์ ${name(st.game)} แล้ว` : `ประทับวันละ 1 ดวงจากการเล่นจริง · ครบ 3 วันได้สติกเกอร์ (${n}/3)`}</span><span className="text-slate-500">{(j?.stickers || []).length} 🏷️</span></div> })()}
      {(() => { const RANK = { event: 0, claim: 1, play: 2 }, cont = G.filter((x) => views[x.id] && views[x.id].phase in RANK).sort((a, b) => RANK[views[a.id].phase] - RANK[views[b.id].phase]).slice(0, 2)
        return cont.length > 0 && <div className="col-span-full space-y-1" data-testid="continue-list"><b className="text-[13px]">ทำต่อ</b>{cont.map((x) => <button key={x.id} type="button" onClick={() => setOpen(x.id)} className="w-full px-inner px-2.5 py-2 flex items-center gap-2 text-left min-h-[48px]" data-testid={`continue-${x.id}`}><span className={`text-[11px] font-bold px-1 border border-slate-900 ${PHASE_STYLE[views[x.id].phase]}`}>{PHASE_ICON[views[x.id].phase]}</span><span className="flex-1 text-[13px]"><b>{x.name}</b> · {views[x.id].label}{views[x.id].detail ? <span className="text-slate-500"> · {views[x.id].detail}</span> : null}</span><span className="text-[12px] font-semibold text-amber-800">{views[x.id].primary} ›</span></button>)}</div> })()}
      {retired && <div className="col-span-full px-inner p-2 text-[12px] flex items-start gap-2" data-testid="legacy-retired"><span className="flex-1"><b>เปลี่ยนเป็นกิจกรรมแบบใหม่ทั้งหมดแล้ว</b> รอบแบบเดิมที่ค้างอยู่ถูกปิด รางวัลที่ได้ไปแล้วไม่หาย และเริ่มรอบใหม่ได้เลยสัปดาห์นี้ (บอสนับหลักชัยที่รับแล้วต่อให้)</span><button type="button" className="px-tab min-h-[36px]" onClick={() => rpg.setFarm?.({ legacyRetiredSeen: true })} data-testid="legacy-ok">รับทราบ</button></div>}
      {dgOwner && (group === 'all' || group === 'games') && <DigitalGateTile onOpen={() => setOpen('gate')} />}
      {open === 'gate' && <Suspense fallback={null}><DigitalGate onClose={() => setOpen(null)} /></Suspense>}
      {G.filter((x) => !PLAY_GROUPS[group] || PLAY_GROUPS[group].includes(x.id)).map((x) => (
        <button key={x.id} type="button" onClick={() => setOpen(x.id)} data-testid={`game-tile-${x.id}`} className="px-card p-0 overflow-hidden text-left active:scale-[.98] transition">
          <Stage bg={x.bg} sky={x.sky} h={84} dark={x.dark}>
            <div className="absolute inset-x-0 bottom-1 flex items-end justify-around">{x.actors.map(([who, sz, face], i) => <Actor key={i} who={who} size={sz} face={face || 'right'} />)}</div>
            <span data-testid={`tile-phase-${x.id}`} data-phase={views[x.id]?.phase || ''} className={`absolute right-1 top-1 text-[9px] font-bold px-1 py-0.5 border border-slate-900 ${views[x.id] ? PHASE_STYLE[views[x.id].phase] : x.status === 'พร้อมเล่น' ? 'bg-emerald-400' : /❗|📦|🌾/.test(x.status) ? 'bg-amber-300 animate-pulse' : 'bg-slate-200'}`}>{views[x.id] ? `${PHASE_ICON[views[x.id].phase]} ${views[x.id].label.split(' • ')[0]}` : x.status === 'พร้อมเล่น' ? '● พร้อมเล่น' : /❗|📦|🌾/.test(x.status) ? x.status.split(' ')[0] : '✓'}</span>
          </Stage>
          <div className="px-2 py-1.5" title={x.when}><b className="text-[12px] block leading-tight">{x.name}</b>{TILE_CHIPS[x.id] ? <Chips items={TILE_CHIPS[x.id]} size={12} className="mt-0.5" testid={`tile-chips-${x.id}`} /> : <span className="text-[10px] text-slate-500 block truncate">{x.when}</span>}{!String(x.status).startsWith('พร้อม') && <span className="text-[10px] text-slate-500 block truncate">{x.status}</span>}</div>
        </button>))}
      {g && g.id === 'fish' && v3('fish') ? <FishV3 rpg={rpg} title={g.name} onClose={() => { setOpen(null) }} /> : g && g.id === 'garden' && v3('garden') ? <GardenV3 rpg={rpg} title={g.name} onClose={() => { setOpen(null) }} /> : g && g.id === 'craft' && v3('craft') ? <CraftV3 rpg={rpg} title={g.name} onClose={() => { setOpen(null) }} /> : g && g.id === 'siege' && v3('siege') ? <SiegeV3 rpg={rpg} title={g.name} onClose={() => { setOpen(null) }} /> : g && g.id === 'boss' && v3('boss') ? <BossV3 rpg={rpg} title={g.name} onClose={() => { setOpen(null) }} /> : g && g.id === 'tourney' && v3('tourney') ? <TourneyV3 rpg={rpg} title={g.name} onClose={() => { setOpen(null) }} /> : g && g.id === 'trail' && v3('trail') ? <TrailV3 rpg={rpg} title={g.name} onClose={() => { setOpen(null) }} /> : g && g.id === 'board' && v3('board') ? <BoardV3 rpg={rpg} title={g.name} onClose={() => { setOpen(null) }} /> : g && g.id === 'cp' && v3('cp') ? <CardPuzzleV3 rpg={rpg} title={g.name} onClose={() => { setOpen(null) }} /> : g && g.id === 'merchant' && v3('merchant') ? <MerchantV3 rpg={rpg} title={g.name} onClose={() => { setOpen(null) }} /> : g && g.board && <g.C rpg={rpg} title={g.name} status={g.status === 'พร้อมเล่น' ? g.when : g.status} onClose={() => { setOpen(null) }} />}
      {(open === 'hall' || open === 'sky' || open === 'pinball') && <GameHall rpg={rpg} start={open === 'hall' ? null : open} onClose={() => setOpen(null)} />}
      {open === 'ring' && <Suspense fallback={null}><RingGame rpg={rpg} onClose={() => setOpen(null)} /></Suspense>}
      {g && !g.board && !g.full && <GameStage id={g.id} title={g.name} bg={g.scene || g.bg} sky={g.scene ? undefined : g.sky} dark={g.dark} actors={g.cast || g.actors} status={g.status === 'พร้อมเล่น' ? g.when : g.status} onClose={() => setOpen(null)}><g.C rpg={rpg} /></GameStage>}
    </div>
  )
}

/* ======================= 🗝️ Treasure hunt ======================= */
import { huntClues, huntState, HUNT_BUDGET, HUNT_MEDAL, MOVES, SPAR, SPAR_BY, SPAR_PAID, sparRound, sparScore, CHAMPION } from '../lib/minigames'
export function TreasureScene({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const cs = rpg.weekly?.hunt, f = rpg.farm || {}, [jump, setJump] = useState(null)
  if (!cs) return null
  const rec = f.thunt?.id === cs.id ? f.thunt : { opened: [], wrong: [] }, st = huntState(cs, rec), clues = huntClues(cs.target)
  const guess = (id) => { const r = rpg.huntGuess(id); if (!r) return; setJump(id); setTimeout(() => setJump(null), 700); showToast(r.ok ? `ถูกต้อง! เหรียญ${MEDAL_TH[r.medal.id]}: ${rw({ items: r.medal.reward })}` : `ไม่ใช่${MON_BY_ID[id].name}`) }
  return (
    <div className="space-y-2" data-testid="treasure">
      <div className="text-[11px] text-slate-600">มอนสเตอร์ 1 ใน 8 ตัวแอบฝังหีบสมบัติไว้ · เปิดเบาะแสหรือทายผิดใช้ตะเกียง 1 ดวง · แตะมอนสเตอร์ที่คิดว่าเป็นตัวการ</div>
      <Stage bg="map_forest_night" h={200} testid="th-stage">
        <div className="absolute left-1.5 top-1 flex items-center gap-0.5 z-10">{Array.from({ length: HUNT_BUDGET }, (_, i) => <img key={i} src="./sprites/pr_lantern_y.png" alt="" width={18} height={18} style={{ imageRendering: 'pixelated', filter: i < st.left ? undefined : 'grayscale(1) brightness(.4)' }} />)}<Ink className="text-[10px] ml-1">เหลือ {st.left}</Ink></div>
        {st.done && <div className="absolute right-2 top-1 z-10 flex items-center gap-1"><img src={`./sprites/chest_${st.solved ? 'open' : 'closed'}.png`} alt="" width={34} height={34} style={{ imageRendering: 'pixelated' }} /><Ink className="text-[11px]">{st.solved ? `เหรียญ${MEDAL_TH[st.medal.id]} ${MEDAL_IC[st.medal.id]}` : `ตัวการคือ${MON_BY_ID[cs.target].name}`}</Ink></div>}
        <div className="absolute inset-x-1 bottom-1 grid grid-cols-4 gap-y-1">{cs.suspects.map((id) => {
          const wrong = st.wrong.includes(id), hit = st.done && id === cs.target
          return (
            <button key={id} type="button" disabled={st.done || wrong} onClick={() => guess(id)} data-testid={`suspect-${id}`} className="relative flex flex-col items-center">
              <div className={jump === id ? (id === cs.target ? 'lunge' : 'shake') : ''}><Actor who={`mon:${id}`} size={44} face="left" dim={wrong} /></div>
              {wrong && <span className="absolute top-2 text-rose-500 text-2xl font-black" style={{ textShadow: '1px 1px 0 #000' }}>✕</span>}
              {hit && <img src="./sprites/chest_open.png" alt="" width={22} height={22} className="absolute -top-1 right-2 fx-pop" style={{ imageRendering: 'pixelated', animationIterationCount: 3 }} />}
              <Ink className="text-[8px] leading-none truncate max-w-full">{MON_BY_ID[id].name}</Ink>
            </button>)
        })}</div>
      </Stage>
      <div className="grid grid-cols-2 gap-1.5">{clues.map((c) => {
        const open = st.opened.includes(c.k) || st.done
        return (
          <button key={c.k} type="button" disabled={open} onClick={() => rpg.huntOpen(c.k)} data-testid={`clue-${c.k}`}
            className="p-1.5 text-left text-[11px] border-2 border-amber-900/60" style={{ background: open ? '#fdf3d7' : '#e7d3a6', boxShadow: '2px 2px 0 rgba(120,53,15,.35)' }}>
            <b className="text-amber-900">📜 {c.label}</b><span className="block text-slate-700">{open ? c.text : 'แตะเพื่อเปิด · ใช้ตะเกียง 1'}</span>
          </button>)
      })}</div>
      <div className="text-[10px] text-slate-500">เหรียญ: {HUNT_MEDAL.map((m) => `${MEDAL_IC[m.id]} ใช้ ≤${m.max} = ${rw({ items: m.reward })}`).join(' · ')}</div>
    </div>
  )
}

/* ======================= 🤺 Sparring ======================= */
const MOVE_FX = { atk: 'fx_slash', def: 'fx_shield', foc: 'fx_star' }
const MOVE_IC = { atk: '⚔️', def: '🛡️', foc: '✨' }
export function SparScene({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, wk = rpg.weekly?.week, sp = f.spar?.week === wk ? f.spar : { wins: {}, ever: f.spar?.ever || {}, cur: null }
  const [pick, setPick] = useState(sp.cur?.npc || 'guard'), [flash, setFlash] = useState(null)
  const c = sp.cur?.npc === pick ? sp.cur : null, sc = c ? sparScore(c.id, c.npc, c.mine) : null, live = c && !sc.over
  const S = SPAR_BY[pick], hint = live ? sparRound(c.id, c.npc, c.mine.length).hint : null
  const lastR = sc?.rounds?.[sc.rounds.length - 1]
  const move = (k) => { const r = rpg.sparMove(k); if (!r) return; setFlash(Date.now()); if (r.over) showToast(r.won ? 'ชนะการประลอง!' : 'แพ้ ลองใหม่ได้') }
  const busy = sp.cur && !sparScore(sp.cur.id, sp.cur.npc, sp.cur.mine).over && sp.cur.npc !== pick
  return (
    <div className="space-y-2" data-testid="spar">
      <div className="flex gap-1">{SPAR.map((x) => (
        <button key={x.npc} type="button" aria-pressed={pick === x.npc} onClick={() => setPick(x.npc)} data-testid={`spar-pick-${x.npc}`}
          className={`flex-1 px-inner p-1 flex flex-col items-center text-[9px] leading-tight ${pick === x.npc ? '!border-amber-500 bg-amber-50' : ''}`}>
          <Actor who={`npc_${x.npc}`} size={28} /><b>ลีก {x.league}</b><span className="text-slate-500">{sp.ever?.[x.npc] ? '🏅' : ''} {Math.min(sp.wins?.[x.npc] || 0, SPAR_PAID)}/{SPAR_PAID}</span></button>))}</div>
      <Stage bg="bt_1" h={180} testid="spar-stage">
        <div className="absolute inset-x-2 top-1 flex justify-between z-10"><Ink className="text-[11px]">คุณ {'★'.repeat(sc?.me || 0)}{'☆'.repeat(2 - Math.min(2, sc?.me || 0))}</Ink><Ink className="text-[11px]">{S.name} {'★'.repeat(sc?.them || 0)}{'☆'.repeat(2 - Math.min(2, sc?.them || 0))}</Ink></div>
        <div className="absolute left-[18%] bottom-4 flex flex-col items-center">
          <div key={`m${flash}`} className={lastR && flash ? (lastR.w > 0 ? 'lunge' : lastR.w < 0 ? 'shake' : '') : ''}><Actor who="hero" size={64} act={lastR && flash && lastR.w > 0 ? 'atk' : 'idle'} /></div>
          {lastR && flash && <Fx key={`a${flash}`} name={MOVE_FX[lastR.mine]} size={36} style={{ left: 40, top: 10 }} />}
        </div>
        <div className="absolute right-[18%] bottom-4 flex flex-col items-center">
          {live && <div className="px-bubble" style={{ left: '30%', top: -6, width: 130, maxWidth: 'none' }} data-testid="spar-tell">ดูเหมือนจะ{MOVES[hint]} {MOVE_IC[hint]}</div>}
          <div key={`t${flash}`} className={lastR && flash ? (lastR.w < 0 ? 'lunge' : lastR.w > 0 ? 'shake' : '') : ''} style={{ transform: 'scaleX(-1)' }}><Actor who={`npc_${pick}`} size={56} /></div>
          {lastR && flash && <Fx key={`b${flash}`} name={MOVE_FX[lastR.theirs]} size={36} style={{ right: 40, top: 10 }} />}
        </div>
        {lastR && flash && <Float key={`r${flash}`} text={`${MOVE_IC[lastR.mine]} vs ${MOVE_IC[lastR.theirs]} ${lastR.w > 0 ? 'ชนะรอบ!' : lastR.w < 0 ? 'เสียรอบ' : 'เสมอ'}`} color={lastR.w > 0 ? '#86efac' : lastR.w < 0 ? '#fda4af' : '#fff'} style={{ left: '50%', top: 30 }} />}
        {sc?.over && <div className="absolute inset-x-0 bottom-0 text-center bg-slate-900/60 py-1 z-10"><Ink className="text-sm">{sc.won ? `ชนะ ${sc.me}–${sc.them}!` : `แพ้ ${sc.me}–${sc.them}`}</Ink></div>}
      </Stage>
      <div className="text-[10px] text-slate-500 text-center">⚔️ บุก ชนะ ✨ รวมสมาธิ · 🛡️ ตั้งรับ ชนะ ⚔️ บุก · ✨ รวมสมาธิ ชนะ 🛡️ ตั้งรับ · ท่าทีของ{S.name}ตรงจริงราว {Math.round(S.acc * 100)}%</div>
      {live ? <div className="grid grid-cols-3 gap-1.5">{Object.entries(MOVES).map(([k, v]) => (
        <button key={k} className="px-btn flex-col justify-center !py-2 text-[12px]" onClick={() => move(k)} data-testid={`spar-move-${k}`}><span className="text-xl">{MOVE_IC[k]}</span>{v}</button>))}</div>
        : <button className="px-btn w-full justify-center !py-1.5 text-[12px] ready" disabled={busy} onClick={() => { rpg.sparStart(pick); setFlash(null) }} data-testid={`spar-start-${pick}`}>{busy ? 'จบการประลองที่ค้างอยู่ก่อน' : `ท้าประลอง ${S.name} (ชนะได้ ${S.fiat} FIAT · ${Math.min(sp.wins?.[pick] || 0, SPAR_PAID)}/${SPAR_PAID} ครั้งสัปดาห์นี้)`}</button>}
      <div className="text-[10px] text-slate-500">ชนะครั้งแรกในแต่ละลีกได้ฉายา · ชนะครบ 4 ลีก = “{CHAMPION}”{SPAR.every((x) => sp.ever?.[x.npc]) ? ' ✓' : ''}</div>
    </div>
  )
}

/* ======================= 🃏 Card puzzle ======================= */
import { MonCard } from './MonCard'
import { CP_BASIC, CP_HAND, CP_HP, CP_ENERGY, CP_TURNS, CP_TYPE_TH, CP_TRIES, CP_TK, cpCard, cpPlay } from '../lib/games2'
import { MAPS } from '../lib/farmData'
const TYPE_FX = { atk: 'fx_slash', block: 'fx_shield', heal: 'fx_heal_anim', mark: 'fx_arrow' }
const TYPE_IC = { atk: '⚔️', block: '🛡️', heal: '💚', mark: '🎯' }
export function CardPuzzleScene({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, fight = f.cpFight, today = todayBkk()
  const tries = f.cpTries?.day === today ? f.cpTries.n : 0
  const [mapId, setMapId] = useState(fight ? CP_STAGES.find((x) => x.id === fight.sid)?.map || MAPS[0].id : MAPS[0].id)
  const [sid, setSid] = useState(fight?.sid || null), [hand, setHand] = useState([]), [cur, setCur] = useState([]), [anim, setAnim] = useState(null)
  const st = CP_STAGES.find((x) => x.id === (fight?.sid || sid))
  const owned = [...Object.entries(f.cards || {}).map(([id, lv]) => ['c:' + id, cpCard(id, lv, false, st?.map), id, lv, false]), ...Object.keys(f.glowCards || {}).map((id) => ['g:' + id, cpCard(id, 10, true, st?.map), id, 10, true])].sort((a, b) => b[1].v - a[1].v)
  const handKeys = fight ? fight.hand : hand
  const handCards = handKeys.map((k) => { const o = owned.find(([kk]) => kk === k); return o && { ...o[1], id: k } }).filter(Boolean)
  const all = [...CP_BASIC, ...handCards]
  const now = fight && st ? cpPlay(st, handCards, fight.turns) : null
  const usedAlbum = new Set((fight?.turns || []).flat().filter((id) => !CP_BASIC.some((c) => c.id === id)))
  const energyLeft = CP_ENERGY - cur.reduce((s, id) => s + (all.find((c) => c.id === id)?.cost || 0), 0)
  const shown = anim || { hp: now ? now.hp : CP_HP, foe: now ? now.foe : st?.hp }
  const pickStage = (s) => { if (fight) return; setSid(s.id); setHand([]); setCur([]); setAnim(null) }
  const start = () => { const r = rpg.cpStart(st.id, hand); if (!r) showToast(tries >= CP_TRIES ? 'วันนี้ลองครบแล้ว' : 'เริ่มไม่ได้'); setCur([]) }
  const playTurn = async () => {
    const before = { hp: shown.hp, foe: shown.foe }, acts = cur
    const r = rpg.cpTurn(acts); if (!r) return
    if (r.bad) return showToast(r.bad)
    const last = r.log[r.log.length - 1]
    setAnim({ t: r.log.length - 1, ...before, acts, phase: 'go' }); await sleep(650)
    setAnim({ t: r.log.length - 1, hp: last.hp, foe: last.foe, acts, phase: 'hit', dmg: last.dmg }); await sleep(800)
    setAnim(null); setCur([])
    if (r.done) showToast(r.win ? `ชนะใน ${r.turns} เทิร์น! เหรียญ${MEDAL_TH[r.medal]}${r.added ? ` · 🎟️ +${r.added}` : ''}` : 'แพ้… ลองใหม่ได้ (นับเป็น 1 ครั้ง)')
  }
  return (
    <div className="space-y-2" data-testid="card-puzzle">
      <div className="px-inner px-2 py-1 text-[11px] flex justify-between"><span>ลองได้วันละ {CP_TRIES} ครั้ง · เล่นทีละเทิร์น ไม่มีการบอกผลล่วงหน้า</span><b data-testid="cp-tries">เหลือ {Math.max(0, CP_TRIES - tries)}</b></div>
      <div className="grid grid-cols-4 gap-1">{MAPS.map((m) => {
        const ss = CP_STAGES.filter((s) => s.map === m.id)
        return (
          <button key={m.id} type="button" onClick={() => setMapId(m.id)} className={`relative overflow-hidden border-2 ${mapId === m.id ? 'border-amber-500' : 'border-slate-800'}`} style={{ height: 40 }} data-testid={`cp-map-${m.id}`}>
            <img src={`./sprites/map_${m.id}.png`} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ imageRendering: 'pixelated' }} />
            <Ink className="absolute left-0.5 top-0 text-[8px] truncate max-w-full">{m.name}</Ink>
            <span className="absolute right-0.5 bottom-0 text-[9px]">{ss.map((s) => (f.cpuz?.[s.id] ? MEDAL_IC[f.cpuz[s.id]] : '▫️')).join('')}</span>
          </button>)
      })}</div>
      <div className="grid grid-cols-3 gap-1">{CP_STAGES.filter((s) => s.map === mapId).map((s) => (
        <button key={s.id} type="button" disabled={!!fight && fight.sid !== s.id} onClick={() => pickStage(s)} data-testid={`cp-stage-${s.id}`} className={`px-inner p-1 flex items-center gap-1 text-[10px] ${st?.id === s.id ? '!border-amber-500 bg-amber-50' : ''}`}>
          <Actor who={`mon:${s.foe}`} size={28} face="left" /><span className="leading-tight"><b>ด่าน {s.n}</b><br />HP {s.hp} · ตี {s.hit} {f.cpuz?.[s.id] ? MEDAL_IC[f.cpuz[s.id]] : ''}</span></button>))}</div>
      {st && <>
        <Stage bg={`map_${st.map}`} h={170} testid="cp-stage">
          <div className="absolute left-3 bottom-3 flex flex-col items-center"><Hp v={shown.hp} max={CP_HP} color="#22c55e" w={70} label={`${shown.hp}`} />
            <div className={anim?.phase === 'go' ? 'lunge' : anim?.phase === 'hit' && anim.dmg ? 'shake' : ''}><Actor who="hero" size={60} act={anim?.phase === 'go' ? 'atk' : 'idle'} /></div>
            {anim?.phase === 'hit' && anim.acts.map((id) => all.find((c) => c.id === id)).filter((c) => c && c.type !== 'atk').map((c, i) => <Fx key={`${anim.t}${c.id}`} name={TYPE_FX[c.type]} size={40} style={{ left: 8 + i * 14, top: 16 }} />)}
            {anim?.phase === 'hit' && anim.dmg > 0 && <Float key={`h${anim.t}`} text={`−${anim.dmg}`} color="#fda4af" style={{ left: '50%', top: 10 }} />}</div>
          <div className="absolute right-3 bottom-3 flex flex-col items-center"><Hp v={Math.max(0, shown.foe)} max={st.hp} w={80} label={`${Math.max(0, shown.foe)}/${st.hp}`} />
            <div className={anim?.phase === 'hit' ? 'shake' : ''}><Actor who={`mon:${st.foe}`} size={72} face="left" /></div>
            {anim?.phase === 'hit' && anim.acts.some((id) => all.find((c) => c.id === id)?.type === 'atk') && <Fx key={`f${anim.t}`} name="fx_slash" size={48} style={{ left: 10, top: 20 }} />}</div>
          <Ink className="absolute left-2 top-1 text-[10px]">{fight ? `เทิร์น ${(fight.turns.length || 0) + 1}/${CP_TURNS}` : `พลัง ${CP_ENERGY}/เทิร์น · ไม่เกิน ${CP_TURNS} เทิร์น`} · ศัตรูตี {st.hit} (เลือดต่ำกว่าครึ่ง +{st.rage})</Ink>
        </Stage>
        {!fight && <>
          <div className="text-[11px] font-semibold">เลือกการ์ดจากอัลบั้ม ({hand.length}/{CP_HAND}) {!owned.length && <span className="font-normal text-amber-700">· ยังไม่มีการ์ด ใช้การ์ดพื้นฐานได้</span>}</div>
          {owned.length > 0 && <div className="flex gap-1.5 overflow-x-auto pb-1">{owned.slice(0, 30).map(([k, c, id, lv, glow]) => (
            <button key={k} type="button" aria-pressed={hand.includes(k)} data-testid={`cp-card-${k}`} onClick={() => setHand((h) => (h.includes(k) ? h.filter((x) => x !== k) : h.length < CP_HAND ? [...h, k] : h))}
              className={`shrink-0 flex flex-col items-center ${hand.includes(k) ? 'ring-2 ring-amber-500' : 'opacity-80'}`}>
              <MonCard mon={MON_BY_ID[id]} glow={glow} lv={lv} size={54} />
              <span className="text-[9px] font-bold">{TYPE_IC[c.type]}{c.v} ⚡{c.cost}</span></button>))}</div>}
          <button className="px-btn ready w-full justify-center !py-1.5 text-[13px]" disabled={tries >= CP_TRIES} onClick={start} data-testid="cp-start">{tries >= CP_TRIES ? 'วันนี้ลองครบแล้ว' : `⚔️ เริ่มสู้ (ใช้ 1 ครั้ง)`}</button>
        </>}
        {fight && <>
          <div className="text-[10px] text-slate-500">แตะการ์ดที่จะลงเทิร์นนี้ · พลังเหลือ {energyLeft} · การ์ดพื้นฐานใช้ได้ทุกเทิร์น การ์ดอัลบั้มใช้ได้ครั้งเดียวต่อการสู้</div>
          <div className="grid grid-cols-3 gap-1">{all.map((c) => {
            const on = cur.includes(c.id), spent = !c.basic && usedAlbum.has(c.id), tooMuch = !on && c.cost > energyLeft
            return (
              <button key={c.id} type="button" aria-pressed={on} disabled={spent || tooMuch || !!anim} onClick={() => setCur((t) => (t.includes(c.id) ? t.filter((x) => x !== c.id) : [...t, c.id]))} data-testid={`cp-play-${c.id}`}
                className={`p-1 text-[10px] border-2 text-left leading-tight ${on ? 'border-sky-500 bg-sky-50' : 'border-amber-900/50'} ${spent || tooMuch ? 'opacity-40' : ''}`} style={{ background: on ? undefined : '#fdf3d7' }}>
                <b>{TYPE_IC[c.type]} {c.name}</b><span className="block">{CP_TYPE_TH[c.type]} {c.v} · ⚡{c.cost}{c.basic ? ' · พื้นฐาน' : ''}</span></button>)
          })}</div>
          <div className="flex gap-1">
            <button className="px-btn ready flex-1 justify-center !py-1.5 text-[13px]" disabled={!!anim} onClick={playTurn} data-testid="cp-turn">▶ ลงเทิร์นนี้{cur.length ? '' : ' (ไม่ลงการ์ด)'}</button>
            <button className="px-btn !py-1.5 text-[11px]" disabled={!!anim} onClick={() => { if (rpg.cpGiveUp()) showToast('ยอมแพ้ (นับเป็น 1 ครั้ง)') }} data-testid="cp-giveup">ยอมแพ้</button>
          </div>
        </>}
        <div className="text-[10px] text-slate-500">ชนะใน 2 / 3 / 4 เทิร์น = 🥇 / 🥈 / 🥉 · เหรียญที่ดีขึ้นได้ตั๋ว (ทอง {CP_TK.gold} · เงิน {CP_TK.silver} · ทองแดง {CP_TK.bronze} ได้ส่วนต่างจากเหรียญเดิม)</div>
      </>}
    </div>
  )
}

/* ======================= 🔨 Workshop order ======================= */
import { WS_ACTS, WS_STEPS, WS_DUR, WS_TOOLS, wsRun, WS_REWARD, CE_PACE, CE_HAZ, CE_FIT, ceRun, CE_REWARD } from '../lib/games2'
import { PET_TALENT, OBSTACLE, scoutRun, SCOUT_PER, SCOUT_ALL, SCOUT_USES } from '../lib/minigames'
import { SHOP, PET_DEFAULT } from '../lib/party'
const WS_IC = { work: '🔨', polish: '✨', fine: '🪡', focus: '🧘', repair: '🔧' }
const Bar2 = ({ label, v, max, color, mark }) => (
  <div className="flex items-center gap-1 text-[10px]"><Ink className="w-16">{label}</Ink>
    <div className="relative flex-1 h-2.5 bg-slate-900/70 border border-slate-900"><div style={{ width: `${Math.min(100, (v / max) * 100)}%`, height: '100%', background: color, transition: 'width .3s steps(6)' }} />{mark != null && <div className="absolute top-[-3px] bottom-[-3px] w-0.5 bg-white" style={{ left: `${Math.min(100, (mark / max) * 100)}%` }} />}</div>
    <Ink className="w-10 text-right">{v}{mark != null ? `/${mark}` : ''}</Ink></div>)
export function WorkshopScene({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const o = rpg.weekly?.ws, f = rpg.farm || {}, [acts, setActs] = useState([]), [spark, setSpark] = useState(0)
  if (!o) return null
  const done = f.ws?.id === o.id, r = wsRun(o, acts), last = acts[acts.length - 1]
  const add = (k) => { setActs((x) => [...x, k]); setSpark(Date.now()) }
  return (
    <div className="space-y-2" data-testid="workshop-order">
      <div className="text-[11px] text-slate-600">ช่างตีเหล็กรับทำ <b>{o.name}</b> · วางลำดับงานไม่เกิน {WS_STEPS} ขั้นให้ความคืบหน้าครบ · ทองต้องได้คุณภาพตามเป้าและเครื่องมือไม่พัง</div>
      <Stage bg="ws_smith" h={180} testid="ws-stage">
        <div className="absolute inset-x-2 top-1 space-y-0.5 z-10">
          <Bar2 label="คืบหน้า" v={r.p} max={Math.max(o.p, r.p)} color="#38bdf8" mark={o.p} />
          <Bar2 label="คุณภาพ" v={r.q} max={Math.max(o.q + 2, r.q)} color="#facc15" mark={o.q} />
          <Bar2 label="เครื่องมือ" v={r.d} max={WS_DUR} color={r.d <= 1 ? '#f43f5e' : '#4ade80'} />
          <Ink className="text-[10px]">🧘 สมาธิ {r.focus} · 🔧 ซ่อมได้อีก {r.tool} · ขั้น {acts.length}/{WS_STEPS}</Ink>
        </div>
        <div className="absolute left-1/2 bottom-3 -translate-x-1/2 flex items-end gap-1">
          <div key={`s${spark}`} className={spark && last ? 'lunge' : ''}><Actor who="npc_smith" size={52} /></div>
          <div className="relative"><img src="./sprites/camp_anvil.png" alt="" width={48} height={48} style={{ imageRendering: 'pixelated' }} />
            {spark > 0 && last && <Fx key={spark} name={last === 'repair' ? 'fx_heal_anim' : last === 'focus' ? 'fx_halo_anim' : 'fx_hit'} size={36} style={{ left: 6, top: -10 }} />}
            {spark > 0 && last && <Float key={`f${spark}`} text={`${WS_IC[last]} ${WS_ACTS[last].name}`} color="#fde68a" style={{ left: '50%', top: -16 }} />}</div>
        </div>
        {(done || r.medal) && <Ink className="absolute right-2 bottom-2 text-[12px]">{done ? `ส่งแล้ว ${MEDAL_IC[f.ws.medal]}` : `ตอนนี้ได้ ${MEDAL_IC[r.medal]}`}</Ink>}
      </Stage>
      <div className="flex gap-0.5">{Array.from({ length: WS_STEPS }, (_, i) => <span key={i} className={`flex-1 h-6 grid place-items-center text-[12px] border ${acts[i] ? 'bg-amber-100 border-amber-500' : 'border-slate-300'}`}>{acts[i] ? WS_IC[acts[i]] : ''}</span>)}</div>
      {r.bad && <div className="text-[11px] text-rose-700">{r.bad}</div>}
      {done ? <div className="text-[12px] text-emerald-700">สัปดาห์นี้ส่งงานแล้ว ได้เหรียญ{MEDAL_TH[f.ws.medal]}</div> : <>
        <div className="grid grid-cols-5 gap-1">{Object.entries(WS_ACTS).map(([k, a]) => (
          <button key={k} className="px-btn flex-col justify-center !px-1 !py-1 text-[10px] leading-tight" disabled={acts.length >= WS_STEPS} onClick={() => add(k)} data-testid={`ws-${k}`}>
            <span className="text-lg">{WS_IC[k]}</span>{a.name}<span className="opacity-80 text-[8px]">{[a.p && `+${a.p}คืบ`, a.q && `+${a.q}คุณ`, a.d && `${a.d > 0 ? '+' : ''}${a.d}ทน`, a.focus && `${a.focus > 0 ? '+' : ''}${a.focus}สมาธิ`].filter(Boolean).join(' ')}</span></button>))}</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button className="px-btn justify-center !py-1 text-[12px]" disabled={!acts.length} onClick={() => setActs((x) => x.slice(0, -1))}>↶ ย้อน</button>
          <button className={`px-btn justify-center !py-1 text-[12px] ${r.medal && !r.bad ? 'ready' : ''}`} disabled={!r.medal || !!r.bad} data-testid="ws-submit"
            onClick={() => { const x = rpg.workshopSubmit(acts); if (x?.medal) showToast(`ส่งงานแล้ว เหรียญ${MEDAL_TH[x.medal]}`) }}>ส่งงาน</button>
        </div>
        <div className="text-[10px] text-slate-500">รางวัล: 🥇 {rw(WS_REWARD.gold)} · 🥈 {rw(WS_REWARD.silver)} · 🥉 {rw(WS_REWARD.bronze)}</div>
      </>}
    </div>
  )
}

/* ======================= 🐾 Pet scouting ======================= */
const OB_IC = { scent: '👃', fly: '🪨', seal: '🧊', narrow: '🕳️', jump: '🕳️', water: '🌊', push: '🪨', bridge: '🌌' }
const petName = (id) => (id === 'pet_fox' ? PET_DEFAULT.name : SHOP.find((x) => x.id === id)?.name || id)
export function ScoutScene({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const tr = rpg.weekly?.scout, owned = rpg.weekly?.ownedPets || ['pet_fox'], f = rpg.farm || {}
  const [pair, setPair] = useState([]), [step, setStep] = useState(-1)
  if (!tr) return null
  const need = Math.min(2, owned.length), done = f.scout?.id === tr.id
  const res = done ? scoutRun(tr, f.scout.pair) : pair.length === need ? scoutRun(tr, pair) : null
  const walkers = done ? f.scout.pair : pair
  const toggle = (id) => setPair((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < need ? [...p, id] : p))
  const go = async () => { for (let i = 0; i < 4; i++) { setStep(i); await sleep(650) } const x = rpg.scoutGo(pair); setStep(4); if (x) showToast(`ผ่าน ${x.n}/4 จุด${x.n ? ` ได้ ${rw({ items: x.haul })}` : ''}`) }
  const at = step < 0 ? 0 : Math.min(step, 3)
  return (
    <div className="space-y-2" data-testid="pet-scout">
      <div className="text-[11px] text-slate-600">สัปดาห์ละครั้ง · ส่งสัตว์เลี้ยง {need} ตัวไปตามเส้นทาง 4 จุด · แต่ละตัวผ่านอุปสรรคที่ถนัดได้ {SCOUT_USES} ครั้ง · ผ่านจุดละได้วัสดุ {SCOUT_PER} · ผ่านครบได้ {rw({ items: SCOUT_ALL })}</div>
      <Stage bg="map_meadow" h={150} testid="scout-stage">
        <div className="absolute left-[6%] right-[6%] bottom-10 border-t-4 border-dashed border-amber-100/70" />
        {tr.obs.map((o, i) => {
          const shown = done || step >= i, ok = res?.cleared?.[i]
          return (
            <div key={i} className="absolute flex flex-col items-center" style={{ left: `${16 + i * 21}%`, bottom: 36, transform: 'translateX(-50%)' }}>
              <span className={`text-2xl ${shown && res ? (ok ? '' : 'grayscale') : ''}`}>{OB_IC[o]}</span>
              <Ink className="text-[8px] whitespace-nowrap">{OBSTACLE[o]}</Ink>
              {shown && res && (step >= i || done) && <span className="text-[14px] font-black" style={{ color: ok ? '#4ade80' : '#f43f5e', textShadow: '1px 1px 0 #000' }}>{ok ? '✓' : '✕'}</span>}
            </div>)
        })}
        <div className="absolute bottom-1 flex gap-0.5 transition-all duration-500" style={{ left: `${done || step >= 4 ? 84 : 4 + at * 21}%` }}>{walkers.map((p) => <Actor key={p} who={p} size={30} />)}</div>
        {done && <Ink className="absolute right-2 top-1 text-[11px]">ผ่าน {f.scout.n}/4 · {rw({ items: f.scout.haul }) || 'ไม่มีของ'}</Ink>}
      </Stage>
      {!done && <>
        <div className="grid grid-cols-4 gap-1">{owned.map((id) => (
          <button key={id} type="button" aria-pressed={pair.includes(id)} onClick={() => toggle(id)} data-testid={`scout-pet-${id}`}
            className={`px-inner p-1 flex flex-col items-center text-[9px] leading-tight ${pair.includes(id) ? '!border-emerald-500 bg-emerald-50' : ''}`}>
            <Actor who={id} size={30} /><b className="truncate w-full text-center">{petName(id)}</b><span>{OB_IC[PET_TALENT[id]]} {OBSTACLE[PET_TALENT[id]]}</span></button>))}</div>
        {owned.length < 2 && <div className="text-[11px] text-amber-700">มีสัตว์เลี้ยงตัวเดียว ไปสำรวจคนเดียวได้ (ซื้อเพิ่มที่ ตลาดและเมือง → ร้านค้า)</div>}
        <button className={`px-btn w-full justify-center !py-1.5 text-[12px] ${pair.length === need ? 'ready' : ''}`} disabled={pair.length !== need || step >= 0} onClick={go} data-testid="scout-go">🐾 ออกสำรวจ{res ? ` (คาดว่าผ่าน ${res.n}/4)` : ''}</button>
      </>}
    </div>
  )
}

/* ======================= 🏕️ Camp expedition ======================= */
const HAZ_IC = { cliff: '🧗', beast: '🐗', fog: '🌫️', sick: '🤒' }
export function CampExpeditionScene({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const t = rpg.weekly?.ce, f = rpg.farm || {}
  const [picks, setPicks] = useState([['knight', 'std'], ['mage', 'std'], ['ranger', 'std']]), [reveal, setReveal] = useState(-1), [out, setOut] = useState(null)
  if (!t) return null
  const done = f.cexp?.id === t.id, dup = new Set(picks.map((p) => p[0])).size < 3
  const set = (i, j, v) => setPicks((p) => p.map((x, k) => (k === i ? (j === 0 ? [v, x[1]] : [x[0], v]) : x)))
  const go = async () => { const preview = ceRun(t, picks); setOut(preview); for (let i = 0; i < 3; i++) { setReveal(i); await sleep(800) } const r = rpg.campExpedition(picks); if (r) showToast(`คืบหน้า ${r.prog} · ${r.medal ? `เหรียญ${MEDAL_TH[r.medal]}` : 'ไม่ได้เหรียญ'}`) }
  return (
    <div className="space-y-2" data-testid="camp-expedition">
      <div className="text-[11px] text-slate-600">สัปดาห์ละครั้ง · ระหว่างทางมี 3 เหตุการณ์ ส่งสมาชิกคนละเหตุการณ์และเลือกจังหวะ · คนที่ถนัดเรื่องนั้นมีโอกาสผ่านมากขึ้น +{Math.round(CE_FIT * 100)}%</div>
      <Stage bg="ws_garden" h={130} testid="ce-stage">
        <div className="absolute left-2 bottom-2 flex items-end"><img src="./sprites/camp_tent.png" alt="" width={56} height={56} style={{ imageRendering: 'pixelated' }} /><img src="./sprites/camp_fire.png" alt="" width={28} height={28} style={{ imageRendering: 'pixelated' }} /></div>
        {t.events.map((e, i) => {
          const r = out?.res?.[i] || null, shown = reveal >= i && r
          return (
            <div key={i} className="absolute flex flex-col items-center" style={{ left: `${40 + i * 20}%`, bottom: 8, transform: 'translateX(-50%)' }}>
              <span className="text-2xl">{HAZ_IC[e]}</span>
              <div className={shown ? (r.ok ? 'lunge' : 'shake') : ''}><Actor who={MEM_SPRITE[picks[i][0]]} size={36} act={shown && r.ok ? 'atk' : 'idle'} /></div>
              {shown && <Float key={`c${i}`} text={r.ok ? `+${CE_PACE[r.pace].p}` : `−${CE_PACE[r.pace].harm} สภาพ`} color={r.ok ? '#86efac' : '#fda4af'} style={{ left: '50%', top: 0 }} />}
            </div>)
        })}
        {(done || reveal >= 2) && <Ink className="absolute right-2 top-1 text-[11px]">{done ? `คืบหน้า ${f.cexp.prog} ${f.cexp.medal ? MEDAL_IC[f.cexp.medal] : ''}` : out ? `คืบหน้า ${out.prog} ${out.medal ? MEDAL_IC[out.medal] : ''}` : ''}</Ink>}
      </Stage>
      {done ? <div className="text-[12px] text-emerald-700">สัปดาห์นี้คณะกลับมาแล้ว คืบหน้า {f.cexp.prog}{f.cexp.medal ? ` · เหรียญ${MEDAL_TH[f.cexp.medal]}` : ' · ไม่ได้เหรียญ'}</div> : <>
        <div className="grid grid-cols-3 gap-1.5">{t.events.map((e, i) => (
          <div key={i} className="px-inner p-1.5 text-[10px] space-y-1" data-testid={`ce-event-${i}`}>
            <b>{HAZ_IC[e]} {CE_HAZ[e].name}</b><span className="block text-slate-500">ถนัด: {MEM[CE_HAZ[e].fit]}</span>
            <div className="grid grid-cols-4 gap-0.5">{Object.keys(MEM).map((m) => (
              <button key={m} type="button" aria-pressed={picks[i][0] === m} onClick={() => set(i, 0, m)} title={MEM[m]} className={`border ${picks[i][0] === m ? 'border-amber-500 bg-amber-100' : 'border-transparent'}`}><Actor who={MEM_SPRITE[m]} size={22} /></button>))}</div>
            {Object.entries(CE_PACE).map(([k, p]) => (
              <button key={k} type="button" aria-pressed={picks[i][1] === k} onClick={() => set(i, 1, k)} className={`w-full text-left px-1 border ${picks[i][1] === k ? 'border-sky-500 bg-sky-100 font-bold' : 'border-slate-200'}`}>
                {p.name} +{p.p} · {Math.round(Math.min(0.97, p.chance + (CE_HAZ[e].fit === picks[i][0] ? CE_FIT : 0)) * 100)}%</button>))}
          </div>))}</div>
        {dup && <div className="text-[11px] text-rose-700">แต่ละคนไปได้เหตุการณ์เดียว</div>}
        <button className="px-btn w-full justify-center !py-1.5 text-[12px] ready" disabled={dup || reveal >= 0} onClick={go} data-testid="ce-go">🏕️ ออกเดินทาง</button>
        <div className="text-[10px] text-slate-500">🥇 คืบหน้า ≥7 และสภาพคณะ ≥4: {rw(CE_REWARD.gold)} · 🥈 ≥5: {rw(CE_REWARD.silver)} · 🥉 ≥3: {rw(CE_REWARD.bronze)}</div>
      </>}
    </div>
  )
}

/* ======================= 🗺️ mission board, 🌿 garden, 🎟️ exchange ======================= */
import { KINDS, PLANS, TERRAIN, PET_TALENT as MPET, BOARD_SLOTS, GARDEN_PLOTS, TICKET_WEEK, EXCHANGE, CHEST, COMMON, terrainOf, caravanFit, eventOf, openEvents, isBack, overdue, plannedEnd, progressOf, ticketsLeftWeek, ticketsPending, limitKey } from '../lib/missions'
import { todayBkk } from '../lib/bkkDate'
import { getActivityView, PHASE_STYLE, PHASE_ICON } from '../lib/activities/view'
import * as CPV3 from '../lib/activities/cardpuzzle'
import { weekKey } from '../lib/town'
const when = (ms) => new Date(ms).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const left = (t) => { const h = Math.max(0, Math.round((t - Date.now()) / 3600000)); return h >= 24 ? `อีก ${Math.floor(h / 24)} วัน ${h % 24} ชม.` : `อีก ${h} ชม.` }
const itemsText = (items) => Object.entries(items || {}).map(([k, v]) => `${itemName(k)} ${v}`).join(' + ')

export function TicketBar({ rpg }) {
  const t = rpg.farm?.tickets || {}, wk = rpg.weekly?.week
  return <div className="px-inner px-2.5 py-1.5 flex items-center gap-2 text-[12px]" data-testid="ticket-bar"><span className="text-lg">🎟️</span><b>ตั๋วผจญภัย {t.bal || 0}</b><span className="text-slate-500 text-[11px]">· สัปดาห์นี้รับแล้ว {TICKET_WEEK - ticketsLeftWeek(t, wk)}/{TICKET_WEEK}</span>{ticketsPending(t) > 0 && <span className="text-amber-700 text-[11px] font-semibold" data-testid="ticket-pending" title="รางวัลครั้งเดียวที่เกินเพดานสัปดาห์ จะเข้ากระเป๋าเองเมื่อขึ้นสัปดาห์ใหม่">· ค้างรับ {ticketsPending(t)}</span>}</div>
}

function MissionSlot({ rpg, ms, onResult }) {
  const [ask, setAsk] = useState(null)
  const K = KINDS[ms.kind], back = isBack(ms), late = overdue(ms), evs = openEvents(ms), p = progressOf(ms)
  const who = ms.kind === 'forage' ? ms.who : ms.kind === 'caravan' ? ms.who : null
  return (
    <div className="px-card p-0 overflow-hidden" data-testid={`mission-${ms.kind}`}>
      <Stage bg={K.bg} h={86}>
        <div className="absolute bottom-1 transition-all duration-700" style={{ left: `${4 + Math.min(1, p) * 70}%` }}>{who ? <Actor who={who} size={34} /> : <span className="text-3xl">{ms.kind === 'trade' ? '🛒' : p < 0.34 ? '🌱' : p < 0.67 ? '🌿' : '🪴'}</span>}</div>
        <Ink className="absolute left-1.5 top-1 text-[11px]">{K.icon} {K.name} · {PLANS[ms.plan].icon} {K.plans[ms.plan].name || PLANS[ms.plan].name}{ms.fit ? ' · ✓ถนัด' : ''}</Ink>
        <div className="absolute inset-x-1.5 top-6"><div className="h-2 bg-slate-900/60 border border-slate-900"><div style={{ width: `${p * 100}%`, height: '100%', background: back ? '#22c55e' : '#38bdf8' }} /></div></div>
        {evs.length > 0 && !back && <button className="absolute right-1.5 bottom-1.5 px-chip !text-[11px] bg-amber-300 animate-pulse" onClick={() => setAsk(evs[0])} data-testid="mission-event">❗ มีเหตุการณ์</button>}
        {back && <button className="absolute right-1.5 bottom-1.5 px-btn ready !py-0.5 !px-2 text-[11px]" onClick={() => onResult(rpg.claimMission(ms.id), ms)} data-testid="mission-claim">📦 รับของ</button>}
      </Stage>
      <div className="px-2 py-1 text-[10px] text-slate-600">{back ? 'กลับมาแล้ว!' : late ? 'ช้ากว่ากำหนด… อาจเจอปัญหาระหว่างทาง' : `กำหนดกลับ ${when(plannedEnd(ms))} (${left(plannedEnd(ms))})`}</div>
      {ask && (() => { const ev = eventOf(ms, ask)
        return <Sheet open onClose={() => setAsk(null)} title={`เหตุการณ์วันที่ ${ask}`}>
          <div className="space-y-2" data-testid="event-sheet"><div className="flex items-center gap-2">{who ? <Actor who={who} size={40} /> : <span className="text-3xl">🌿</span>}<p className="text-sm">{ev.q}</p></div>
            {[['a', ev.a], ['b', ev.b]].map(([k, [label]]) => <button key={k} className="px-btn w-full justify-center !py-2 text-[13px]" data-testid={`event-${k}`} onClick={() => { rpg.answerEvent(ms.id, ask, k); setAsk(null) }}>{label}</button>)}
            <p className="text-[10px] text-slate-500">ถ้าไม่ตอบ ระบบเลือกข้อแรก (ปลอดภัยกว่า) ให้อัตโนมัติ · ผลจะรู้ตอนกลับมา</p></div></Sheet> })()}
    </div>
  )
}

const petNameOf = (id) => SHOP.find((x) => x.id === id)?.name || (id === PET_DEFAULT.id ? PET_DEFAULT.name : id)
function StartMission({ rpg, pool, onClose }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, kinds = Object.entries(KINDS).filter(([, k]) => k.pool === pool)
  const [kind, setKind] = useState(kinds[0][0]), [plan, setPlan] = useState('bal'), [who, setWho] = useState(null)
  const K = KINDS[kind], busy = new Set(Object.values(f.missions || {}).map((m) => m.who))
  const terr = kind === 'forage' ? terrainOf(kind, plan, todayBkk()) : null
  const cands = kind === 'forage' ? (rpg.weekly?.ownedPets || ['pet_fox']).map((id) => ({ id, fit: MPET[id] === terr, name: id }))
    : kind === 'caravan' ? Object.keys(f.shadows || {}).filter((id) => !SHADOW_BY_ID[id]?.deg && !(f.shadowWorn || []).includes(id)).map((id) => ({ id, fit: caravanFit(plan, SHADOW_BY_ID[id]?.key), name: SHADOW_BY_ID[id]?.name })) : []
  const P = K.plans[plan]
  return (
    <Sheet open onClose={onClose} title={pool === 'garden' ? 'ปลูกในแปลง' : 'ส่งภารกิจ'}>
      <div className="space-y-2" data-testid="start-mission">
        {kinds.length > 1 && <div className="flex gap-1">{kinds.map(([k, x]) => <button key={k} className={`flex-1 px-inner p-1.5 text-[12px] ${kind === k ? '!border-amber-500 bg-amber-50 font-bold' : ''}`} onClick={() => { setKind(k); setWho(null) }} data-testid={`kind-${k}`}>{x.icon} {x.name}</button>)}</div>}
        <div className="grid grid-cols-3 gap-1">{Object.entries(K.plans).map(([k, p]) => (
          <button key={k} className={`px-inner p-1.5 text-left text-[10px] leading-tight ${plan === k ? '!border-amber-500 bg-amber-50' : ''}`} onClick={() => setPlan(k)} data-testid={`plan-${k}`}>
            <b className="text-[11px]">{PLANS[k].icon} {p.name || PLANS[k].name}</b><span className="block">{p.days[0] === p.days[1] ? p.days[0] : `${p.days[0]}–${p.days[1]}`} วัน</span>
            <span className="block text-slate-600">{p.mult ? `ราคาขาย ×${p.mult}` : <>{p.mat ? itemName(p.mat) : 'วัสดุ'} ~{Math.round(p.mats * 0.7)}–{Math.round(p.mats * 1.3)}</>}{p.tk ? ` · 🎟️${p.tk}` : ' · ไม่มีตั๋ว'}</span>
            <span className="block text-slate-500">เสี่ยงพลาด {Math.round(p.fail * 100)}%{p.rare ? ` · ของหายาก ${Math.round(p.rare * 100)}%` : ''}</span></button>))}</div>
        {terr && <div className="text-[11px] px-inner p-1.5">วันนี้เส้นทางแผน{PLANS[plan].name}ต้องผ่าน <b>{TERRAIN[terr]}</b> · สัตว์ที่ถนัด{TERRAIN[terr]}{(() => { const m = Object.entries(MPET).find(([, t]) => t === terr); return m ? ` (${petNameOf(m[0])})` : '' })()} จะกลับเร็วขึ้น 1 วันและพลาดน้อยลง · เปลี่ยนแผน เส้นทางก็เปลี่ยน</div>}
        {kind === 'caravan' && <div className="text-[11px] px-inner p-1.5">ส่งทหารเงาที่<b>ไม่ได้ออกรบ</b> · ทางเสี่ยงเหมาะกับเงาสายต่อสู้ ทางอื่นเหมาะกับเงาสายหาของ</div>}
        {cands.length > 0 && <div className="grid grid-cols-4 gap-1">{cands.map((c) => (
          <button key={c.id} disabled={busy.has(c.id)} className={`px-inner p-1 flex flex-col items-center text-[9px] leading-tight ${who === c.id ? '!border-emerald-500 bg-emerald-50' : ''} ${busy.has(c.id) ? 'opacity-40' : ''}`} onClick={() => setWho(c.id)} data-testid={`who-${c.id}`}>
            <Actor who={c.id} size={28} /><b className="truncate w-full text-center">{kind === 'forage' ? petNameOf(c.id) : c.name}</b>{kind === 'forage' && <span className="truncate w-full text-center text-slate-500">ถนัด: {TERRAIN[MPET[c.id]]}</span>}{c.fit && <b className="text-emerald-700">✓ ถนัด</b>}{busy.has(c.id) && <span>ไม่อยู่</span>}</button>))}</div>}
        {kind === 'caravan' && !cands.length && <div className="text-[11px] text-amber-700">ยังไม่มีทหารเงาที่ว่าง (ทุกตัวออกรบอยู่ หรือยังไม่มี)</div>}
        {kind === 'trade' && <TradeCargo rpg={rpg} plan={plan} who={who} setWho={setWho} />}
        <button className="px-btn ready w-full justify-center !py-1.5 text-[13px]" disabled={(kind !== 'garden' && !who)} data-testid="mission-go"
          onClick={() => { const r = rpg.startMission(kind, plan, who); if (r) { showToast(`${K.icon} ออกเดินทางแล้ว กลับราว ${when(plannedEnd(r))}`); onClose() } else showToast('ส่งไม่ได้') }}>{pool === 'garden' ? '🌱 ปลูก' : '🚩 ส่งออกเดินทาง'}</button>
      </div>
    </Sheet>
  )
}

function ResultSheet({ res, ms, onClose }) {
  if (!res) return null
  return (
    <Sheet open onClose={onClose} title={res.failed ? 'กลับมาแบบไม่ราบรื่น' : 'กลับมาพร้อมของ!'}>
      <div className="flex flex-col items-center gap-2 py-2" data-testid="mission-result">
        <img src={`./sprites/chest_${res.failed ? 'closed' : 'open'}.png`} alt="" width={64} height={64} className="fx-pop" style={{ imageRendering: 'pixelated', animationIterationCount: 1, animationFillMode: 'none' }} />
        <p className="text-sm text-center">{KINDS[ms.kind].icon} {res.failed ? 'ระหว่างทางเจอปัญหา ได้ของกลับมาบางส่วน' : 'ภารกิจสำเร็จ'}<br /><b>{[res.fiat ? `💰 ${res.fiat.toLocaleString()} FIAT` : '', itemsText(res.items)].filter(Boolean).join(' + ')}</b>{res.added ? ` + 🎟️ ${res.added}` : ''}</p>
        {res.over > 0 && <p className="text-[11px] text-amber-700">ตั๋ว {res.over} ใบเกินเพดานสัปดาห์นี้ ({TICKET_WEEK}) จึงไม่ได้รับ</p>}
        <p className="text-[10px] text-slate-500">ดวง ×{res.luck.toFixed(2)} · โอกาสพลาดของแผนนี้ {Math.round(res.fail * 100)}%</p>
        <button className="px-btn ready !py-1 !px-4" onClick={onClose}>ตกลง</button>
      </div>
    </Sheet>
  )
}

export function MissionBoard({ rpg, pool = 'board' }) {
  const f = rpg.farm || {}, list = Object.values(f.missions || {}).filter((m) => KINDS[m.kind].pool === pool).sort((a, b) => a.startAt - b.startAt)
  const cap = pool === 'garden' ? GARDEN_PLOTS : BOARD_SLOTS
  const [start, setStart] = useState(false), [res, setRes] = useState(null), [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 60000); return () => clearInterval(t) }, [])
  return (
    <div className="space-y-2" data-testid={pool === 'garden' ? 'garden' : 'mission-board'}>
      <TicketBar rpg={rpg} />
      <div className="text-[11px] text-slate-600">{pool === 'garden' ? `แปลงปลูก ${cap} แปลง · เมล็ดโตเร็วได้น้อย โตช้าได้เยอะ · ทุกวันมีเรื่องให้ดูแล ไม่ตอบระบบรดน้ำให้เอง` : `ส่งพร้อมกันได้ ${cap} ภารกิจ · ใช้เวลา 1–5 วันจริง · ระวัง = เร็วได้น้อย · เสี่ยง = นานได้เยอะแต่อาจพลาด · มีเหตุการณ์ให้ตัดสินใจวันละเรื่อง`}</div>
      {list.map((ms) => <MissionSlot key={ms.id} rpg={rpg} ms={ms} onResult={(r, m) => r && setRes({ r, m })} />)}
      {list.length < cap && <button className="px-card w-full p-3 text-center text-[13px] border-dashed" onClick={() => setStart(true)} data-testid="mission-new">＋ {pool === 'garden' ? 'ปลูกในแปลงว่าง' : 'ส่งภารกิจใหม่'} ({cap - list.length} ช่องว่าง)</button>}
      {(f.msLog || []).filter((x) => KINDS[x.kind].pool === pool).slice(-4).reverse().map((x, i) => <div key={i} className="text-[10px] text-slate-500">{new Date(x.at).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short' })} · {KINDS[x.kind].icon} {PLANS[x.plan].name}: {x.failed ? 'พลาด · ' : ''}{itemsText(x.items)}{x.tickets ? ` · 🎟️${x.tickets}` : ''}</div>)}
      {start && <StartMission rpg={rpg} pool={pool} onClose={() => setStart(false)} />}
      {res && <ResultSheet res={res.r} ms={res.m} onClose={() => setRes(null)} />}
    </div>
  )
}

export function TicketShop({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, t = f.tickets || {}, wk = weekKey(), mo = todayBkk().slice(0, 7)
  const [pick, setPick] = useState('herb'), [opened, setOpened] = useState(null)
  return (
    <div className="space-y-2" data-testid="ticket-shop">
      <TicketBar rpg={rpg} />
      <div className="text-[11px] text-slate-600">ตั๋วได้จากกิจกรรม รวมกันไม่เกินสัปดาห์ละ {TICKET_WEEK} ใบ · แลก FIAT ได้น้อยตั้งใจไว้ ให้ของจากมอนยังมีค่า · วัสดุที่เลือกได้: <select className="border px-1" value={pick} onChange={(e) => setPick(e.target.value)} data-testid="pick-mat">{COMMON.map((k) => <option key={k} value={k}>{itemName(k)}</option>)}</select></div>
      {opened && <div className="px-inner p-2 flex items-center gap-2 bg-amber-50"><img src="./sprites/chest_open.png" alt="" width={40} height={40} className="fx-pop" style={{ imageRendering: 'pixelated', animationIterationCount: 1, animationFillMode: 'none' }} /><b className="text-[13px]">หีบผจญภัย: {opened}</b></div>}
      <div className="grid grid-cols-2 gap-1.5">{EXCHANGE.map((x) => {
        const used = x.limit && f.exch?.[x.id]?.key === limitKey(x.limit.per, wk, mo) ? f.exch[x.id].n : 0, owned = x.give.cosmetic && rpg.cosmetics?.[x.give.cosmetic]
        const can = (t.bal || 0) >= x.cost && (!x.limit || used < x.limit.n) && !owned
        return (
          <button key={x.id} disabled={!can} className={`px-inner p-1.5 text-left text-[11px] ${x.id === 'gold' ? 'bg-amber-50' : ''}`} data-testid={`ex-${x.id}`}
            onClick={() => { const r = rpg.exchangeTickets(x.id, pick); if (r?.chest) setOpened(r.chest.text); else if (r) showToast(`แลก${x.name}แล้ว`) }}>
            <b>{x.id === 'chest' ? '🎁 ' : x.id === 'gold' ? '🪙 ' : ''}{x.name}</b><span className="block text-slate-600">🎟️ {x.cost}{x.limit ? ` · ${x.limit.per === 'week' ? 'สัปดาห์ละ' : x.limit.per === 'month' ? 'เดือนละ' : 'ได้'} ${x.limit.n} ครั้ง${x.limit.per !== 'ever' ? ` (ใช้ ${used})` : ''}` : ''}{owned ? ' · มีแล้ว' : ''}</span>
            {x.id === 'chest' && <span className="block text-[9px] text-slate-500">{CHEST.map((c) => `${Math.round(c.p * 100)}% ${c.text}`).join(' · ')}</span>}</button>)
      })}</div>
    </div>
  )
}

/* ======================= 🛒 trade caravan cargo ======================= */
import { TRADE_MAX } from '../lib/missions'
import { itemPrice } from '../lib/farm'
import { merchantLv, sellPct } from '../lib/merchant'
function TradeCargo({ rpg, plan, who, setWho }) {
  const f = rpg.farm || {}, lv = merchantLv(f.merchant?.xp), P = KINDS.trade.plans[plan]
  const list = Object.entries(f.bag || {}).filter(([k, v]) => k.startsWith('t:') && v > 0 && itemPrice(k) > 0).sort((a, b) => itemPrice(b[0]) * b[1] - itemPrice(a[0]) * a[1]).slice(0, 12)
  if (!list.length) return <div className="text-[11px] text-amber-700">ยังไม่มีถ้วยรางวัลในกระเป๋าให้ขนไปขาย</div>
  const est = who ? Math.round(itemPrice(who.k) * who.n * (1 + sellPct(lv) / 100) * P.mult) : 0
  return (
    <div className="space-y-1" data-testid="trade-cargo">
      <div className="text-[11px]">เลือกถ้วยรางวัล 1 ชนิด (สูงสุด {TRADE_MAX} ชิ้น) · ของออกจากกระเป๋าตอนส่ง · ราคาล็อกตอนออกเดินทาง{lv ? ` · ทักษะพ่อค้า +${sellPct(lv)}%` : ''}</div>
      <div className="grid grid-cols-2 gap-1">{list.map(([k, v]) => { const n = Math.min(TRADE_MAX, v)
        return <button key={k} className={`px-inner p-1 text-left text-[10px] leading-tight ${who?.k === k ? '!border-emerald-500 bg-emerald-50' : ''}`} onClick={() => setWho({ k, n })} data-testid={`trade-${k}`}><b className="block truncate">{itemName(k)}</b>มี {v} · ขน {n} · ปกติ {itemPrice(k) * n} FIAT</button> })}</div>
      {who && <div className="text-[11px] px-inner p-1.5">ถ้าไปถึง: ราว {Math.round(est * 0.9)}–{Math.round(est * 1.1)} FIAT · ถ้าพลาด ของหายครึ่งหนึ่ง อีกครึ่งกลับมาไม่ได้ขาย</div>}
    </div>
  )
}

/* ======================= boards (owner 9 Dec 2026: every mini-game on its own board) ======================= */
import { GameBoard, BoardModal, BBtn, Chip, Parch } from './GameBoard'
import { EmoText, PxIcon } from './px'
import { sfx } from '../lib/sfx'
const BigE = ({ t, s }) => <span className="inline-block leading-none" style={{ fontSize: s }}><EmoText text={t} size={s} /></span>
function BigHp({ v, max, color, label, w = 220 }) {
  return <div className="flex items-center gap-1.5" style={{ width: w }}><div className="flex-1 h-4 bg-slate-900/80 border-2 border-slate-900 rounded-sm overflow-hidden"><div style={{ width: `${Math.max(0, Math.min(1, v / max)) * 100}%`, height: '100%', background: color, transition: 'width .6s ease-out' }} /></div><b className="text-[15px] text-white" style={{ textShadow: '2px 2px 0 #000' }}>{label}</b></div>
}
/** a playing card of the puzzle (basic or album) */
function PuzzleCard({ c, on, dim, onClick, testid, style, className = '' }) {
  return (
    <button type="button" onClick={onClick} disabled={dim} data-testid={testid} style={style}
      className={`relative w-[104px] h-[132px] rounded-xl border-[3px] shadow-lg flex flex-col items-center justify-center transition ${on ? 'border-sky-500 bg-sky-50 -translate-y-6' : 'border-amber-900 bg-[#fdf3d7]'} ${dim ? 'opacity-40' : ''} ${className}`}>
      <span className="absolute -top-2 -left-2 w-8 h-8 rounded-full bg-indigo-600 border-2 border-slate-900 text-white font-black grid place-items-center text-[15px]">{c.cost}</span>
      <BigE t={TYPE_IC[c.type]} s={40} />
      <b className="text-[13px] leading-tight text-center px-1 line-clamp-2 mt-0.5">{c.name}</b>
      <span className="text-[12px] text-slate-700">{CP_TYPE_TH[c.type]} {c.v}</span>
      {c.basic && <span className="absolute bottom-1 text-[10px] text-slate-500">พื้นฐาน</span>}
    </button>)
}
export function CardPuzzleBoard({ rpg, title, status, onClose }) {
  const f = rpg.farm || {}, fight = f.cpFight, today = todayBkk()
  const tries = f.cpTries?.day === today ? f.cpTries.n : 0
  const [mapId, setMapId] = useState(fight ? CP_STAGES.find((x) => x.id === fight.sid)?.map || MAPS[0].id : MAPS[0].id)
  const [sid, setSid] = useState(fight?.sid || null), [hand, setHand] = useState([]), [cur, setCur] = useState([]), [anim, setAnim] = useState(null)
  const [album, setAlbum] = useState(false), [msg, setMsg] = useState(null)
  const st = CP_STAGES.find((x) => x.id === (fight?.sid || sid))
  const owned = [...Object.entries(f.cards || {}).map(([id, lv]) => ['c:' + id, cpCard(id, lv, false, st?.map), id, lv, false]), ...Object.keys(f.glowCards || {}).map((id) => ['g:' + id, cpCard(id, 10, true, st?.map), id, 10, true])].sort((a, b) => b[1].v - a[1].v)
  const handKeys = fight ? fight.hand : hand
  const handCards = handKeys.map((k) => { const o = owned.find(([kk]) => kk === k); return o && { ...o[1], id: k } }).filter(Boolean)
  const all = [...CP_BASIC, ...handCards]
  const now = fight && st ? cpPlay(st, handCards, fight.turns) : null
  const usedAlbum = new Set((fight?.turns || []).flat().filter((id) => !CP_BASIC.some((c) => c.id === id)))
  const energyLeft = CP_ENERGY - cur.reduce((s, id) => s + (all.find((c) => c.id === id)?.cost || 0), 0)
  const shown = anim || { hp: now ? now.hp : CP_HP, foe: now ? now.foe : st?.hp }
  const say = (t, good) => { setMsg({ t, good, k: Date.now() }); setTimeout(() => setMsg(null), 2600) }
  const start = () => { const r = rpg.cpStart(st.id, hand); if (!r) say(tries >= CP_TRIES ? 'วันนี้ลองครบแล้ว' : 'เริ่มไม่ได้', false); setCur([]) }
  const playTurn = async () => {
    const before = { hp: shown.hp, foe: shown.foe }, acts = cur
    const r = rpg.cpTurn(acts); if (!r) return
    if (r.bad) return say(r.bad, false)
    const last = r.log[r.log.length - 1], t = r.log.length - 1
    setAnim({ t, ...before, acts, phase: 'go' }); sfx('click'); await sleep(650)
    setAnim({ t, hp: before.hp, foe: last.foe, acts, phase: 'hit', dealt: Math.max(0, before.foe - last.foe) }); sfx('hit'); await sleep(750)
    if (!r.done || !r.win) { setAnim({ t, hp: last.hp, foe: last.foe, acts, phase: 'counter', dmg: last.dmg }); await sleep(750) }
    setAnim(null); setCur([])
    if (r.done) { say(r.win ? `ชนะใน ${r.turns} เทิร์น! เหรียญ${MEDAL_TH[r.medal]}${r.added ? ` · 🎟️ +${r.added}` : ''}` : 'แพ้… ลองใหม่ได้ (นับเป็น 1 ครั้ง)', r.win); sfx(r.win ? 'coin' : 'hit') }
  }
  const atk = anim?.acts?.some((id) => all.find((c) => c.id === id)?.type === 'atk')
  return (
    <GameBoard id="cp" title={title || 'ปริศนาการ์ด'} bg={`map_${st?.map || mapId}`} status={status} onClose={onClose}
      modal={album && <BoardModal title={`🃏 เลือกการ์ดจากอัลบั้ม (${hand.length}/${CP_HAND})`} onClose={() => setAlbum(false)} w={820} testid="cp-album"
        footer={<BBtn on className="w-full" onClick={() => setAlbum(false)}>ตกลง</BBtn>}>
        {!owned.length ? <div className="text-[15px] text-slate-500 text-center p-4">ยังไม่มีการ์ดในอัลบั้ม · ใช้การ์ดพื้นฐานสู้ได้</div>
          : <div className="grid grid-cols-6 gap-2">{owned.slice(0, 36).map(([k, c, id, lv, glow]) => (
            <button key={k} type="button" aria-pressed={hand.includes(k)} data-testid={`cp-card-${k}`} onClick={() => setHand((h) => (h.includes(k) ? h.filter((x) => x !== k) : h.length < CP_HAND ? [...h, k] : h))}
              className={`flex flex-col items-center rounded-lg p-1 ${hand.includes(k) ? 'ring-4 ring-amber-500 bg-amber-100' : ''}`}>
              <MonCard mon={MON_BY_ID[id]} glow={glow} lv={lv} size={84} />
              <span className="text-[13px] font-bold"><EmoText text={`${TYPE_IC[c.type]}${c.v} ⚡${c.cost}`} size={13} /></span></button>))}</div>}
      </BoardModal>}>
      <div data-testid="card-puzzle">
        <div className="absolute flex gap-1.5" style={{ left: 12, top: 54, zIndex: 20 }}>
          <Chip testid="cp-tries">{`🎴 ลองได้อีก ${Math.max(0, CP_TRIES - tries)}/${CP_TRIES} วันนี้`}</Chip>
          {st && <Chip>{fight ? `เทิร์น ${(fight.turns.length || 0) + 1}/${CP_TURNS}` : `⚡ ${CP_ENERGY}/เทิร์น · ไม่เกิน ${CP_TURNS} เทิร์น`}</Chip>}
          {st && <Chip>{`ศัตรูตี ${st.hit} (เลือดต่ำกว่าครึ่ง +${st.rage})`}</Chip>}
        </div>
        {/* stage picker */}
        {!fight && <Parch className="p-2" style={{ left: 12, top: 96, width: 250, zIndex: 18 }} testid="cp-picker">
          <div className="grid grid-cols-4 gap-1">{MAPS.map((m) => { const ss = CP_STAGES.filter((s) => s.map === m.id); return (
            <button key={m.id} type="button" onClick={() => setMapId(m.id)} className={`relative overflow-hidden rounded border-2 ${mapId === m.id ? 'border-amber-500' : 'border-slate-800'}`} style={{ height: 44 }} data-testid={`cp-map-${m.id}`}>
              <img src={`./sprites/map_${m.id}.png`} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ imageRendering: 'pixelated' }} />
              <span className="absolute inset-x-0 bottom-0 text-[10px] bg-black/50 text-white">{ss.map((s) => (f.cpuz?.[s.id] ? MEDAL_IC[f.cpuz[s.id]] : '▫️')).join('')}</span></button>) })}</div>
          <div className="space-y-1 mt-1.5">{CP_STAGES.filter((s) => s.map === mapId).map((s) => (
            <button key={s.id} type="button" onClick={() => { setSid(s.id); setHand([]); setCur([]) }} data-testid={`cp-stage-${s.id}`} className={`w-full rounded-lg border-2 p-1 flex items-center gap-1.5 text-left ${st?.id === s.id ? 'border-amber-500 bg-amber-100' : 'border-slate-900/30 bg-white'}`}>
              <Actor who={`mon:${s.foe}`} size={40} face="left" /><span className="text-[13px] leading-tight"><b>ด่าน {s.n}</b> {f.cpuz?.[s.id] ? MEDAL_IC[f.cpuz[s.id]] : ''}<br />HP {s.hp} · ตี {s.hit}</span></button>))}</div>
        </Parch>}
        {!st && <div className="absolute" style={{ left: 420, top: 240, zIndex: 18 }}><Chip className="!text-[18px]">👈 เลือกแผนที่และด่าน</Chip></div>}
        {st && <>
          {/* the fight */}
          <div className="absolute flex flex-col items-center gap-1" style={{ left: fight ? 150 : 300, top: 150, zIndex: 12, transition: 'left .4s' }}>
            <BigHp v={shown.hp} max={CP_HP} color="#22c55e" label={`${shown.hp}/${CP_HP}`} w={180} />
            <div className={anim?.phase === 'go' ? 'gb-lunge' : anim?.phase === 'counter' && anim.dmg ? 'gb-hit' : ''} style={{ '--lx': '140px' }}><Actor who="hero" size={150} act={anim?.phase === 'go' ? 'atk' : 'idle'} /></div>
            {anim?.phase === 'counter' && anim.dmg > 0 && <div className="absolute px-float" style={{ left: 90, top: 30, color: '#fda4af', fontSize: 32 }}>−{anim.dmg}</div>}
            {anim?.phase === 'hit' && anim.acts.map((id) => all.find((c) => c.id === id)).filter((c) => c && c.type !== 'atk').map((c, i) => <Fx key={`${anim.t}${c.id}`} name={TYPE_FX[c.type]} size={70} style={{ left: 40 + i * 30, top: 60 }} />)}
          </div>
          <div className="absolute flex flex-col items-center gap-1" style={{ left: 640, top: 140, zIndex: 11 }}>
            <BigHp v={Math.max(0, shown.foe)} max={st.hp} color="#e11d48" label={`${Math.max(0, shown.foe)}/${st.hp}`} w={200} />
            <div className={anim?.phase === 'hit' ? 'gb-hit' : anim?.phase === 'counter' ? 'gb-lunge' : ''} style={{ '--lx': '-140px' }}><Actor who={`mon:${st.foe}`} size={180} face="left" /></div>
            {anim?.phase === 'hit' && atk && <div className="absolute" style={{ left: 60, top: 70 }}><PxIcon name="sk_slash" size={110} className="duel-slash" /></div>}
            {anim?.phase === 'hit' && anim.dealt > 0 && <div className="absolute px-float" style={{ left: 120, top: 30, color: '#fde68a', fontSize: 32 }}>−{anim.dealt}</div>}
          </div>
          {/* cards flying to the foe */}
          {anim?.phase === 'go' && anim.acts.map((id, i) => { const c = all.find((x) => x.id === id); return c ? <div key={id} className="absolute gb-fly pointer-events-none" style={{ left: 360 + i * 110, top: 400, zIndex: 25, '--tx': `${700 - 360 - i * 110}px`, '--ty': '-200px', '--arc': '80px', '--dur': '.6s' }}><PuzzleCard c={c} /></div> : null })}
          {/* hand */}
          {fight ? <>
            <div className="absolute flex gap-2 items-end" style={{ left: 270, bottom: 14, zIndex: 20 }} data-testid="cp-hand">
              {all.map((c) => { const on = cur.includes(c.id), spent = !c.basic && usedAlbum.has(c.id), tooMuch = !on && c.cost > energyLeft
                return <PuzzleCard key={c.id} c={c} on={on} dim={spent || tooMuch || !!anim} testid={`cp-play-${c.id}`} onClick={() => { setCur((t) => (t.includes(c.id) ? t.filter((x) => x !== c.id) : [...t, c.id])); sfx('click') }} /> })}
            </div>
            <div className="absolute flex flex-col gap-1.5 items-start" style={{ left: 12, bottom: 16, zIndex: 20, width: 240 }}>
              <div className="flex gap-1 items-center bg-black/60 rounded-lg px-2 py-1">{Array.from({ length: CP_ENERGY }, (_, i) => <span key={i} className={`w-7 h-7 rounded-full border-2 border-slate-900 ${i < energyLeft ? 'bg-amber-300' : 'bg-slate-600'}`} />)}<b className="text-white text-[15px] ml-1">⚡ {energyLeft}</b></div>
              <div className="flex gap-1.5 w-full">
                <BBtn on className="flex-1 !py-2.5" size={17} disabled={!!anim} onClick={playTurn} testid="cp-turn">{cur.length ? '▶ ลงเทิร์น' : '▶ ผ่านเทิร์น'}</BBtn>
                <BBtn size={13} disabled={!!anim} onClick={() => { if (rpg.cpGiveUp()) say('ยอมแพ้ (นับเป็น 1 ครั้ง)', false) }} testid="cp-giveup">ยอมแพ้</BBtn>
              </div>
            </div>
          </> : <div className="absolute flex flex-col gap-2 items-end" style={{ right: 14, bottom: 16, zIndex: 20, width: 330 }}>
            <div className="flex gap-1">{CP_BASIC.map((c) => <PuzzleCard key={c.id} c={c} className="scale-75 -m-3" />)}</div>
            <BBtn onClick={() => setAlbum(true)} testid="cp-open-album" className="w-full" size={15}>{`🃏 การ์ดอัลบั้ม ${hand.length}/${CP_HAND}${owned.length ? '' : ' (ยังไม่มี)'}`}</BBtn>
            <BBtn on className="w-full !py-2.5" size={18} disabled={tries >= CP_TRIES} onClick={start} testid="cp-start">{tries >= CP_TRIES ? 'วันนี้ลองครบแล้ว' : '⚔️ เริ่มสู้ (ใช้ 1 ครั้ง)'}</BBtn>
          </div>}
        </>}
        <div className="absolute" style={{ right: 14, top: 54, zIndex: 20 }}><Chip className="!text-[12px]">{`ชนะใน 2/3/4 เทิร์น = 🥇/🥈/🥉 · ตั๋ว ${CP_TK.gold}/${CP_TK.silver}/${CP_TK.bronze}`}</Chip></div>
        {msg && <div key={msg.k} className="absolute left-1/2 -translate-x-1/2 gb-banner" style={{ top: 100, zIndex: 30 }} data-testid="cp-msg"><span className={`rounded-xl border-[3px] border-slate-900 px-4 py-2 text-[20px] font-black inline-block ${msg.good ? 'bg-emerald-100' : msg.good === false ? 'bg-rose-100' : 'bg-amber-50'}`}><EmoText text={msg.t} size={20} /></span></div>}
      </div>
    </GameBoard>
  )
}

/* mission board: three routes from the camp; travellers walk by real progress */
const ROUTE_Y = [200, 310, 420]
export function MissionBoardBoard({ rpg, title, status, onClose }) {
  const f = rpg.farm || {}, list = Object.values(f.missions || {}).filter((m) => KINDS[m.kind].pool === 'board').sort((a, b) => a.startAt - b.startAt)
  const [start, setStart] = useState(false), [res, setRes] = useState(null), [ask, setAsk] = useState(null), [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 60000); return () => clearInterval(t) }, [])
  const t = f.tickets || {}
  return (
    <GameBoard id="board" title={title || 'กระดานภารกิจ'} bg="map_desert" status={status} onClose={onClose}
      modal={ask && (() => { const ms = list.find((x) => x.id === ask.id), ev = ms && eventOf(ms, ask.d), who = ms && (ms.kind === 'forage' || ms.kind === 'caravan') ? ms.who : null
        return ev ? <BoardModal title={`❗ เหตุการณ์วันที่ ${ask.d}`} onClose={() => setAsk(null)} w={620} testid="event-sheet">
          <div className="space-y-3"><div className="flex items-center gap-3">{who ? <Actor who={who} size={80} /> : <BigE t="🌿" s={60} />}<p className="text-[18px]">{ev.q}</p></div>
            <div className="grid grid-cols-2 gap-2">{[['a', ev.a], ['b', ev.b]].map(([k, [label]]) => <BBtn key={k} on={k === 'a'} className="!py-3" size={16} testid={`event-${k}`} onClick={() => { rpg.answerEvent(ms.id, ask.d, k); setAsk(null) }}>{label}</BBtn>)}</div>
            <p className="text-[13px] text-slate-500">ถ้าไม่ตอบ ระบบเลือกข้อแรก (ปลอดภัยกว่า) ให้อัตโนมัติ · ผลจะรู้ตอนกลับมา</p></div></BoardModal> : null })()}>
      <div data-testid="mission-board">
        <div className="absolute" style={{ left: 12, top: 54, zIndex: 20 }}><Chip>{`🎟️ ตั๋ว ${t.bal || 0} · สัปดาห์นี้ได้ ${TICKET_WEEK - ticketsLeftWeek(t, weekKey())}/${TICKET_WEEK}`}</Chip></div>
        {/* camp and the routes */}
        <div className="absolute" style={{ left: 18, top: 250, zIndex: 8 }}><img src="./sprites/camp_tent.png" alt="" width={140} height={140} style={{ imageRendering: 'pixelated' }} /></div>
        {Array.from({ length: BOARD_SLOTS }, (_, i) => {
          const ms = list[i], y = ROUTE_Y[i]
          if (!ms) return <button key={i} type="button" onClick={() => setStart(true)} className="absolute rounded-xl border-[3px] border-dashed border-white/70 bg-black/25 text-white font-black text-[18px] gb-pulse" style={{ left: 190, top: y - 36, width: 740, height: 72, zIndex: 9 }} data-testid={i === list.length ? 'mission-new' : undefined}><EmoText text="＋ ส่งภารกิจใหม่บนเส้นทางนี้" size={18} /></button>
          const K = KINDS[ms.kind], back = isBack(ms), evs = openEvents(ms), p = Math.min(1, progressOf(ms)), who = ms.kind === 'forage' || ms.kind === 'caravan' ? ms.who : null
          const x = 200 + p * 640
          return (
            <div key={ms.id} data-testid={`mission-${ms.kind}`}>
              <svg className="absolute pointer-events-none" style={{ left: 180, top: y - 6, zIndex: 8 }} width="760" height="20"><line x1="0" y1="10" x2="740" y2="10" stroke="#78350f" strokeWidth="4" strokeDasharray="10 8" opacity=".7" /><line x1="0" y1="10" x2={p * 740} y2="10" stroke="#fde68a" strokeWidth="5" /></svg>
              <div className="absolute" style={{ left: 850, top: y - 54, zIndex: 9 }}><BigE t={ms.kind === 'trade' ? '🏪' : ms.kind === 'caravan' ? '🏜' : '🌲'} s={44} /></div>
              <div className={`absolute ${back ? 'gb-bob' : 'gb-step'}`} style={{ left: x - 40, top: y - 86, zIndex: 12, transition: 'left 1.2s ease-in-out' }}>{who ? <Actor who={who} size={84} /> : <BigE t={ms.kind === 'trade' ? '🛒' : '🎒'} s={60} />}</div>
              <div className="absolute" style={{ left: 190, top: y + 12, zIndex: 13 }}><Chip className="!text-[13px]">{`${K.icon} ${K.name} · ${PLANS[ms.plan].icon} ${K.plans[ms.plan].name || PLANS[ms.plan].name}${ms.fit ? ' · ✓ถนัด' : ''} · ${back ? 'กลับมาแล้ว!' : overdue(ms) ? 'ช้ากว่ากำหนด…' : `กลับ ${when(plannedEnd(ms))}`}`}</Chip></div>
              {evs.length > 0 && !back && <button type="button" className="absolute gb-pulse" style={{ left: x - 10, top: y - 124, zIndex: 15 }} onClick={() => setAsk({ id: ms.id, d: evs[0] })} data-testid="mission-event"><span className="bg-amber-300 border-[3px] border-slate-900 rounded-full w-11 h-11 grid place-items-center text-[26px] font-black">!</span></button>}
              {back && <div className="absolute" style={{ left: 760, top: y + 4, zIndex: 15 }}><BBtn on className="gb-pulse" testid="mission-claim" onClick={() => { const r = rpg.claimMission(ms.id); if (r) { setRes({ r, m: ms }); sfx('coin') } }}>📦 รับของ</BBtn></div>}
            </div>)
        })}
        {start && <StartMission rpg={rpg} pool="board" onClose={() => setStart(false)} />}
        {res && <ResultSheet res={res.r} ms={res.m} onClose={() => setRes(null)} />}
      </div>
    </GameBoard>
  )
}

/** shop-like activities on a counter scene: the shopkeeper on the left, the goods on a big parchment */
export function ShopBoard({ rpg, title, status, onClose, id, C, who = 'npc_merchant', bg = 'st_ticket' }) {
  return (
    <GameBoard id={id} title={title} bg={bg} status={status} onClose={onClose}>
      <div className="absolute" style={{ left: 40, top: 230, zIndex: 8 }}><Actor who={who} size={200} /></div>
      <div className="absolute" style={{ left: 60, top: 170, zIndex: 9 }}><span className="bg-white border-[3px] border-slate-900 rounded-xl px-3 py-1.5 text-[16px] font-bold inline-block gb-banner">{id === 'shop' ? 'แลกตั๋วผจญภัยได้ที่นี่!' : 'ขายของมากขึ้น เก่งขึ้น!'}</span></div>
      <Parch className="p-3 overflow-y-auto" style={{ left: 330, top: 60, width: 610, height: 466, zIndex: 15 }}><div style={{ zoom: 1.3 }}><C rpg={rpg} /></div></Parch>
    </GameBoard>
  )
}
export const MerchantBoard = (p) => <ShopBoard {...p} id="merchant" C={MerchantScene} />
export const TicketShopBoard = (p) => <ShopBoard {...p} id="shop" C={TicketShop} />
