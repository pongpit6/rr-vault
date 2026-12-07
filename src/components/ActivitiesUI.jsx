/**
 * Visual versions of the activities (owner 7 Dec 2026). Rules, rewards and data are unchanged (games2.js / minigames.js);
 * this file only draws them on pixel stages with the existing art (GameScene.jsx).
 */
import { useEffect, useRef, useState } from 'react'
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
            className={`px-inner p-1 flex flex-col items-center shrink-0 w-16 text-[9px] leading-tight ${sel === k && !wallMode ? 'ring-2 ring-amber-500 bg-amber-50' : ''}`}>
            <Actor who={KD_MEMBER[k] != null ? MEM_SPRITE[k] : k} size={30} />
            <b className="truncate w-full text-center">{MEM[k] || SHADOW_BY_ID[k]?.name}</b>
            <span className="text-slate-500">{place[k] != null ? `เลน${KD_LANES[place[k]]}` : 'ยังไม่ลง'} +{KD_MEMBER[k] ?? KD_SHADOW}</span>
          </button>))}
        <button type="button" aria-pressed={wallMode} onClick={() => setWallMode(!wallMode)} data-testid="kd-wall-mode"
          className={`px-inner p-1 flex flex-col items-center shrink-0 w-16 text-[9px] ${wallMode ? 'ring-2 ring-amber-500 bg-amber-50' : ''}`}>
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
        <button key={i} type="button" role="tab" aria-selected={ph === i} onClick={() => setPh(i)} className={`flex-1 px-inner p-1 text-[10px] text-left ${ph === i ? 'ring-2 ring-amber-500 bg-amber-50' : ''}`} data-testid={`bp-tab-${i}`}>
          <b>เฟส {i + 1}</b> ⚔≥{p.dmg} {TAG_IC[p.tag]}<span className="block text-slate-500 truncate">{plan[i].map((k) => BP_CMDS[k].name).join(' + ') || 'ยังไม่เลือก'}</span></button>))}</div>
      <div className="text-[11px] text-slate-600">เฟส {ph + 1}: {bp.phases[ph].text} · เลือก 2 คำสั่ง (คนละคน)</div>
      <div className="grid grid-cols-2 gap-1.5">{Object.entries(BP_CMDS).map(([k, c]) => {
        const on = plan[ph].includes(k)
        return (
          <button key={k} type="button" aria-pressed={on} onClick={() => toggle(k)} data-testid={`bp-${ph}-${k}`}
            className={`px-inner p-1 flex items-center gap-1.5 text-left text-[11px] ${on ? 'ring-2 ring-amber-500 bg-amber-50' : ''}`}>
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
import { TreasureCard, SparCard, ScoutCard } from './MiniGamesKit'
import { CardPuzzleCard, WorkshopCard, CampExpeditionCard } from './Games2Kit'
import { CP_STAGES } from '../lib/games2'

export function ActivitiesHub({ rpg }) {
  const [open, setOpen] = useState(null)
  const f = rpg.farm || {}, w = rpg.weekly || {}
  const landLv = rpg.town?.landLv || 1
  const medal = (m) => (m ? `${MEDAL_IC[m]} ได้เหรียญ${MEDAL_TH[m]}แล้ว` : null)
  const spWins = f.spar?.week === w.week ? Object.values(f.spar?.wins || {}).reduce((a, b) => a + b, 0) : 0
  const cpN = Object.keys(f.cpuz || {}).length
  const G = [
    { id: 'kd', name: 'ป้องกันอาณาจักร', when: 'สัปดาห์ละครั้ง', bg: `land${landLv}_day`, sky: `land${landLv}_day_sky`, actors: [['hero', 30], [`mon:${w.kd?.waves?.[0]?.[1]?.mons?.[0] || 'wolf'}`, 30, 'left']], status: f.kdef?.id === w.kd?.id ? medal(f.kdef.best) : 'พร้อมเล่น', C: KingdomDefenseScene },
    { id: 'boss', name: 'บอสประจำเดือน', when: 'เดือนละครั้ง', bg: 'bt_2', actors: [['mage', 28], [`mon:${w.boss?.boss || 'king_slime'}`, 40, 'left']], status: f.bpuzzle?.id === w.boss?.id && f.bpuzzle?.paid ? medal(f.bpuzzle.best) : 'พร้อมเล่น', C: BossPhasesScene },
    { id: 'hunt', name: 'ล่าสมบัติ', when: 'สัปดาห์ละ 1 คดี', bg: 'map_forest', dark: true, actors: [[`mon:${w.hunt?.suspects?.[0] || 'fox_fire'}`, 30, 'left'], [`mon:${w.hunt?.suspects?.[1] || 'bat'}`, 30, 'left']], status: f.thunt?.id === w.hunt?.id && (f.thunt?.solved || (f.thunt?.opened?.length || 0) + (f.thunt?.wrong?.length || 0) >= 6) ? (f.thunt.solved ? 'ไขคดีแล้ว' : 'ปิดคดีแล้ว') : 'พร้อมเล่น', C: TreasureCard },
    { id: 'cp', name: 'ปริศนาการ์ด', when: '24 ด่าน', bg: 'map_meadow', actors: [['hero', 30], ['mon:slime_g', 30, 'left']], status: cpN ? `ผ่านแล้ว ${cpN}/${CP_STAGES.length} ด่าน` : 'พร้อมเล่น', C: CardPuzzleCard },
    { id: 'spar', name: 'ลานประลอง', when: 'ชนะได้รางวัล 2 ครั้ง/คน/สัปดาห์', bg: 'bt_1', actors: [['hero', 32], ['npc_guard', 30, 'left']], status: spWins ? `ชนะสัปดาห์นี้ ${spWins} ครั้ง` : 'พร้อมเล่น', C: SparCard },
    { id: 'ws', name: 'ใบสั่งงานโรงช่าง', when: 'สัปดาห์ละชิ้น', bg: 'ws_smith', actors: [['npc_smith', 30]], status: f.ws?.id === w.ws?.id ? medal(f.ws.medal) : 'พร้อมเล่น', C: WorkshopCard },
    { id: 'scout', name: 'สัตว์เลี้ยงสำรวจ', when: 'สัปดาห์ละครั้ง', bg: 'map_meadow', actors: [[(w.ownedPets || ['pet_fox'])[0], 28], [(w.ownedPets || [])[1] || 'pet_fox', 28]], status: f.scout?.id === w.scout?.id ? `ผ่าน ${f.scout.n}/4 จุด` : 'พร้อมเล่น', C: ScoutCard },
    { id: 'ce', name: 'คณะสำรวจแคมป์', when: 'สัปดาห์ละครั้ง', bg: 'ws_garden', actors: [['ranger', 30], ['camp_tent', 36]], status: f.cexp?.id === w.ce?.id ? (f.cexp.medal ? medal(f.cexp.medal) : 'กลับมาแล้ว') : 'พร้อมเล่น', C: CampExpeditionCard },
  ]
  const g = G.find((x) => x.id === open)
  return (
    <div className="grid grid-cols-2 gap-2" data-testid="minigames">
      {G.map((x) => (
        <button key={x.id} type="button" onClick={() => setOpen(x.id)} data-testid={`game-tile-${x.id}`} className="px-card p-0 overflow-hidden text-left active:scale-[.98] transition">
          <Stage bg={x.bg} sky={x.sky} h={84} dark={x.dark}>
            <div className="absolute inset-x-0 bottom-1 flex items-end justify-around">{x.actors.map(([who, sz, face], i) => <Actor key={i} who={who} size={sz} face={face || 'right'} />)}</div>
            <span className={`absolute right-1 top-1 text-[9px] font-bold px-1 py-0.5 border border-slate-900 ${x.status === 'พร้อมเล่น' ? 'bg-emerald-400' : 'bg-amber-200'}`}>{x.status === 'พร้อมเล่น' ? '● พร้อมเล่น' : '✓'}</span>
          </Stage>
          <div className="px-2 py-1.5"><b className="text-[12px] block leading-tight">{x.name}</b><span className="text-[10px] text-slate-500 block truncate">{x.status === 'พร้อมเล่น' ? x.when : x.status}</span></div>
        </button>))}
      {g && <Sheet open onClose={() => setOpen(null)} title={g.name} wide><g.C rpg={rpg} /></Sheet>}
    </div>
  )
}
