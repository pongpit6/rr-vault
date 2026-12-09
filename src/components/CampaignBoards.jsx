/**
 * Game boards for the multi-day campaigns (campaigns.js rules unchanged): siege, monthly boss and tournament here,
 * treasure trail and craft commission below. One move a Bangkok day; locking it plays the day out on the board
 * (monsters march, the party strikes, rounds are revealed) before the result banner.
 * Art: existing backdrops, monster/party/NPC sheets and fx; new pieces wait for PixelLab (claude/backlog.md §5).
 */
import { useEffect, useRef, useState } from 'react'
import { Actor, Fx } from './GameScene'
import { EmoText, PxIcon } from './px'
import { GameBoard, BoardModal, BBtn, Chip } from './GameBoard'
import { todayBkk } from '../lib/bkkDate'
import { itemName } from '../lib/farm'
import { MAPS } from '../lib/farmData'
import {
  CAMPAIGNS, dayState, SIEGE_TOWN, SIEGE_LANES, SIEGE_MEMBER, SIEGE_ROLE, SIEGE_WALL, siegeWave, siegeState,
  trailState, TRAIL_TICKETS, CRAFT_STEPS, CRAFT_GRADE, craftGrade, craftState,
  MOVES, tourneyRivals, tourneyState, TOURNEY_TICKETS, CHAMPION_TITLE,
  BOSS_HP, BOSS_TACTICS, BOSS_STANCE, BOSS_TELL, BOSS_MILESTONES, bossDay, bossState, bossBase, monName,
} from '../lib/campaigns'
import { huntClues } from '../lib/minigames'
import { sfx } from '../lib/sfx'

const MEM = { knight: 'ฮีโร่', healer: 'ลูน่า', mage: 'ไพร์', ranger: 'ฟิน' }
const MEM_SPRITE = { knight: 'hero', healer: 'healer', mage: 'mage', ranger: 'ranger' }
const MEDAL = { gold: '🥇 ทอง', silver: '🥈 เงิน', bronze: '🥉 ทองแดง' }
const MOVE_IC = { atk: '⚔️', def: '🛡️', foc: '✨' }
const Big = ({ t, s }) => <span className="inline-block leading-none" style={{ fontSize: s }}><EmoText text={t} size={s} /></span>
const mapOfMon = (id) => MAPS.find((m) => m.mons.some((x) => x.id === id))?.id

/** timed steps for a played-out day: [[ms, fn], ...]; cleared on unmount */
function useTimeline() {
  const ts = useRef([])
  useEffect(() => () => ts.current.forEach(clearTimeout), [])
  return (steps) => { ts.current.forEach(clearTimeout); ts.current = steps.map(([ms, fn]) => setTimeout(fn, ms)) }
}
/** a big result banner in the middle of the board */
function Banner({ title, sub, good, testid = 'camp-banner' }) {
  return (
    <div className="absolute left-1/2 -translate-x-1/2 gb-banner text-center" style={{ top: 150, zIndex: 28, width: 520 }} data-testid={testid}>
      <div className={`rounded-xl border-[3px] border-slate-900 px-4 py-3 shadow-2xl ${good ? 'bg-emerald-100' : good === false ? 'bg-rose-100' : 'bg-amber-50'}`}>
        <div className="text-[28px] font-black leading-tight"><EmoText text={title} size={28} /></div>
        {sub && <div className="text-[16px] mt-1"><EmoText text={sub} size={16} /></div>}
      </div>
    </div>)
}
const Float = ({ text, x, y, color = '#fff', size = 26, delay = 0 }) => <div className="absolute px-float pointer-events-none" style={{ left: x, top: y, color, fontSize: size, zIndex: 27, animationDelay: `${delay}s` }}>{text}</div>
/** a wide HP bar */
function Bar({ v, max, w = 300, color = '#e11d48', label }) {
  return (
    <div className="flex items-center gap-2" style={{ width: w }}>
      <div className="flex-1 h-5 bg-slate-900/80 border-2 border-slate-900 rounded-sm overflow-hidden"><div style={{ width: `${Math.max(0, Math.min(1, v / max)) * 100}%`, height: '100%', background: color, transition: 'width .8s ease-out' }} /></div>
      {label != null && <b className="text-[15px] text-white" style={{ textShadow: '2px 2px 0 #000' }}>{label}</b>}
    </div>)
}

/* ----------------------- the shared campaign frame ----------------------- */
export function CampaignBoard({ rpg, kind, title, status, onClose, bg, bgFilter, sky, dark, children }) {
  const f = rpg.farm || {}, run = f.camps?.[kind], C = CAMPAIGNS[kind], today = todayBkk()
  const per = C.period === 'month' ? today.slice(0, 7) : rpg.weekly?.week
  const [res, setRes] = useState(null), [log, setLog] = useState(false)
  const stale = kind === 'boss' && run && run.period !== per
  const ds = run && !stale ? dayState(run, today) : null
  const modal = <>
    {res && <ResultModal kind={kind} res={res} onClose={() => setRes(null)} />}
    {log && run && <BoardModal title="📜 บันทึกแต่ละวัน" onClose={() => setLog(false)} testid="camp-log"><div className="space-y-1 text-[15px]">{historyOf(kind, run).map((r, i) => <div key={i} className="bg-white border rounded px-2 py-1">{r}</div>)}{!historyOf(kind, run).length && <div className="text-slate-500">ยังไม่มี</div>}</div></BoardModal>}
  </>
  return (
    <GameBoard id={kind} title={title || C.name} bg={bg} bgFilter={bgFilter} sky={sky} dark={dark} status={status} onClose={onClose} modal={modal}>
      <div data-testid={`camp-${kind}`}>
        {(!run || stale) ? <StartPanel rpg={rpg} kind={kind} done={f.campLast?.[kind] === per} /> : <>
          <div className="absolute flex items-center gap-1 flex-wrap" style={{ left: 12, top: 54, zIndex: 20, maxWidth: 640 }} data-testid="camp-days">
            {Array.from({ length: Math.min(ds.D, 31) }, (_, i) => { const p = run.picks?.[i], played = p != null, past = i < ds.idx || (i === ds.idx && played) || ds.over, now = i === ds.idx && !ds.over; return (
              <span key={i} className={`grid place-items-center border-2 border-slate-900 rounded font-black ${ds.D > 10 ? 'w-[18px] h-[18px] text-[10px]' : 'w-9 h-9 text-[15px]'} ${played ? 'bg-emerald-400' : now ? 'bg-amber-300 gb-pulse' : past ? 'bg-slate-400' : 'bg-white/90'}`}>{played ? '✓' : past ? '–' : now ? '!' : i + 1}</span>) })}
            <Chip className="ml-1">{`วันที่ ${Math.min(ds.idx + 1, ds.D)}/${ds.D}`}</Chip>
          </div>
          <BBtn testid="camp-log-open" onClick={() => setLog(true)} className="absolute !py-1" style={{ right: 14, top: 54, zIndex: 20 }} size={14}>📜 บันทึก</BBtn>
          {children({ run, ds })}
          {ds.over && <div className="absolute left-1/2 -translate-x-1/2" style={{ bottom: 20, zIndex: 25 }}><BBtn on testid="camp-claim" className="!py-3 !px-6 gb-pulse" size={20} onClick={() => { const r = rpg.campClaim(kind); if (r) { setRes(r); sfx('coin') } }}>{kind === 'boss' ? '📕 ปิดบันทึกบอสเดือนนี้' : '🎁 จบแล้ว รับรางวัล'}</BBtn></div>}
          {!ds.over && !ds.open && <div className="absolute left-1/2 -translate-x-1/2" style={{ bottom: 18, zIndex: 25 }}><Chip className="!text-[16px]" testid="camp-wait">วันนี้เล่นแล้ว · กลับมาพรุ่งนี้หลังเที่ยงคืน</Chip></div>}
        </>}
      </div>
    </GameBoard>
  )
}
function StartPanel({ rpg, kind, done }) {
  const C = CAMPAIGNS[kind], [err, setErr] = useState('')
  return (
    <div className="absolute left-1/2 -translate-x-1/2 gb-banner" style={{ top: 120, width: 560, zIndex: 25 }}>
      <div className="bg-amber-50/95 border-[3px] border-slate-900 rounded-xl p-4 shadow-2xl text-center space-y-2">
        <div className="text-[44px] leading-none"><Big t={C.icon} s={44} /></div>
        <b className="text-[24px] block">{C.name}</b>
        <div className="text-[16px]">{C.what}</div>
        <div className="text-[13px] text-slate-600">เล่นได้วันละ 1 ครั้ง (ตัดวันตอนเที่ยงคืน) · เห็นแค่สถานการณ์ของวันนี้ · ตาที่ล็อกแล้วแก้ไม่ได้ · วันที่ไม่เข้ามาถือว่าข้าม · รางวัลเป็นตั๋วผจญภัยและวัสดุ</div>
        {err && <div className="text-rose-700 font-bold">{err}</div>}
        <BBtn on disabled={done} testid={`camp-start-${kind}`} className="w-full !py-3" size={20} onClick={() => { if (!rpg.campStart(kind)) setErr('เริ่มไม่ได้'); else sfx('coin') }}>{done ? (C.period === 'month' ? 'เดือนนี้เริ่มไปแล้ว' : 'สัปดาห์นี้เล่นไปแล้ว รอสัปดาห์หน้า') : `▶ เริ่ม${C.name}`}</BBtn>
      </div>
    </div>)
}
function ResultModal({ kind, res, onClose }) {
  const [open, setOpen] = useState(false)
  useEffect(() => { const t = setTimeout(() => setOpen(true), 500); return () => clearTimeout(t) }, [])
  return (
    <BoardModal title={`${CAMPAIGNS[kind].icon} ${CAMPAIGNS[kind].name}`} onClose={onClose} w={520} testid="camp-result">
      <div className="flex flex-col items-center gap-2 text-center">
        <img src={`./sprites/chest_${open ? 'open' : 'closed'}.png`} alt="" width={120} height={120} className={open ? 'gb-banner' : 'gb-hit'} style={{ imageRendering: 'pixelated' }} />
        {open && <div className="gb-banner space-y-1">
          <b className="text-[22px] block">{res.medal ? `ได้เหรียญ${MEDAL[res.medal]}` : 'จบแล้ว'}</b>
          <div className="text-[17px]"><EmoText text={`🎟️ ${res.added ?? 0} ใบ${res.mats ? ` · ${itemName(res.mat)} ${res.mats}` : ''}${Object.entries(res.items || {}).map(([k, v]) => ` · ${itemName(k)} ${v}`).join('')}`} size={17} /></div>
          {res.tickets > (res.added ?? 0) && <div className="text-[14px] text-amber-700">ตั๋ว {res.tickets - res.added} ใบเกินเพดานสัปดาห์ จึงไม่ได้รับ</div>}
          {kind === 'tourney' && res.medal === 'gold' && <div className="text-[16px]">ได้ฉายา “{CHAMPION_TITLE}”</div>}
        </div>}
        <BBtn on onClick={onClose} className="!px-8">ตกลง</BBtn>
      </div>
    </BoardModal>)
}
function historyOf(kind, run) {
  if (kind === 'siege') return siegeState(run).days.map((d, i) => `วันที่ ${i + 1}: ${d.skipped ? 'ไม่ได้จัดแนว' : 'จัดแนวแล้ว'} · เมืองเสีย ${d.lost} เหลือ ${d.town}`)
  if (kind === 'boss') return bossState(run).days.map((d, i) => (d.skipped ? `วันที่ ${i + 1}: ไม่ได้ตี` : `วันที่ ${i + 1}: ${BOSS_TACTICS[d.t].name} · บอส${BOSS_STANCE[d.stance]} · -${d.dmg}`))
  if (kind === 'tourney') return tourneyState(run).days.map((d, i) => `วันที่ ${i + 1} vs ${d.rival.name}: ${d.forfeit ? 'ไม่มาแข่ง (ตกรอบ)' : `${d.me}–${d.them}${d.tie ? ' ดวลตัดสิน' : ''} ${d.won ? 'ชนะ' : 'แพ้'}`}`)
  if (kind === 'craft') return craftState(run).days.map((d, i) => `วันที่ ${i + 1} (วัสดุ${CRAFT_GRADE[d.g]}): ${d.skipped ? 'ไม่ได้เข้าโรงช่าง' : d.log.join(' · ')}`)
  if (kind === 'trail') { const st = trailState(run); return [...st.clues.map((c) => `เบาะแส ${c.label}: ${c.text}`), ...st.wrong.map((w) => `ทายผิด: ${monName(w)}`), ...(st.solved ? [`เจอแล้ว: ${monName(run.case.target)}`] : [])] }
  return []
}

/* ======================= 🏰 siege: three lanes before the town wall ======================= */
const LANE_Y = [236, 316, 396], DEF_X = 300, MON_X = 720
export function SiegeBoard(p) {
  return <CampaignBoard {...p} kind="siege" bg="stage_siege">{({ run, ds }) => <Siege rpg={p.rpg} run={run} ds={ds} />}</CampaignBoard>
}
function Siege({ rpg, run, ds }) {
  const st = siegeState(run), wave = siegeWave(run, ds.idx)
  const [place, setPlace] = useState({ knight: 1, healer: 1, mage: 0, ranger: 2 }), [wall, setWall] = useState(null)
  const [sel, setSel] = useState(null), [wallMode, setWallMode] = useState(false)
  const [anim, setAnim] = useState(null) // { step: 'march'|'clash'|'hit'|'done', day }
  const play = useTimeline()
  const playedToday = run.picks?.[ds.idx] != null, last = st.days.at(-1)
  const day = anim?.day || (playedToday ? last : null)
  const showWave = day ? day.wave : wave, showPlace = playedToday ? run.picks[ds.idx].place : place
  const step = anim?.step || (playedToday ? 'done' : 'plan')
  const tapLane = (l) => {
    if (step !== 'plan') return
    if (wallMode) { setWall(wall === l ? null : l); setWallMode(false); return }
    if (sel) { setPlace({ ...place, [sel]: l }); setSel(null); sfx('click') }
  }
  const lock = () => {
    const r = rpg.campMove('siege', { place, wall }); if (!r) return
    const s2 = siegeState(r), d = s2.days.at(-1)
    setAnim({ step: 'march', day: d }); sfx('hit')
    play([[1100, () => setAnim((a) => ({ ...a, step: 'clash' }))], [2000, () => { setAnim((a) => ({ ...a, step: 'hit' })); if (d.lost) sfx('hit') }], [3100, () => setAnim((a) => ({ ...a, step: 'done' }))], [5200, () => setAnim(null)]])
  }
  const town = step === 'plan' || step === 'march' || step === 'clash' ? (day ? day.town + day.lost : st.town) : day ? day.town : st.town
  return (
    <>
      {/* town HP */}
      <div className="absolute flex items-center gap-2" style={{ left: 12, top: 100, zIndex: 20 }}><Big t="🏰" s={30} /><div className={step === 'hit' && day?.lost ? 'gb-hit' : ''}><Bar v={town} max={SIEGE_TOWN} w={300} color="#22c55e" label={`เมือง ${town}/${SIEGE_TOWN}`} /></div></div>
      {step === 'hit' && day?.lost > 0 && <Float text={`-${day.lost}`} x={250} y={92} color="#fda4af" size={30} />}
      {/* lanes */}
      {SIEGE_LANES.map((ln, l) => {
        const w = showWave[l], here = Object.entries(showPlace).filter(([, x]) => x === l).map(([m]) => m), walls = st.walls[l] + (step === 'plan' && wall === l ? SIEGE_WALL : 0)
        const marching = step === 'march' || step === 'clash' || step === 'hit' || step === 'done'
        return (
          <div key={l}>
            <button type="button" onClick={() => tapLane(l)} className={`absolute rounded-lg border-2 ${(sel || wallMode) && step === 'plan' ? 'border-amber-300 bg-amber-200/25 gb-pulse' : 'border-white/25 bg-black/15'}`} style={{ left: 250, top: LANE_Y[l] - 38, width: 696, height: 76, zIndex: 9 }} data-testid={`siege-lane-${l}`} />
            <div className="absolute" style={{ left: 256, top: LANE_Y[l] - 36, zIndex: 12 }}><Chip className="!text-[12px]">{ln}</Chip></div>
            {walls > 0 && <div className={`absolute ${step === 'hit' && day?.dmg[l] ? 'gb-hit' : ''}`} style={{ left: 254, top: LANE_Y[l] - 12, zIndex: 11 }}><span className="bg-stone-600 border-2 border-slate-900 text-white font-black rounded px-1 text-[13px]"><EmoText text={`🧱+${walls}`} size={13} /></span></div>}
            {/* defenders */}
            <div className="absolute flex items-end" style={{ left: DEF_X + 20, top: LANE_Y[l] - 62, zIndex: 14 }}>
              {here.map((m) => <button key={m} type="button" disabled={step !== 'plan'} onClick={(e) => { e.stopPropagation(); setSel(sel === m ? null : m); setWallMode(false) }} className={`-ml-4 ${sel === m ? 'gb-pulse' : ''} ${step === 'clash' ? 'gb-lunge' : ''}`} style={{ '--lx': '60px', filter: sel === m ? 'drop-shadow(0 0 6px #fde047)' : undefined }} data-testid={`siege-m-${m}`}><Actor who={MEM_SPRITE[m]} size={74} act={step === 'clash' ? 'atk' : 'idle'} /></button>)}
            </div>
            {/* monsters */}
            <div className="absolute flex items-end pointer-events-none" style={{ left: marching ? MON_X - 230 : MON_X, top: LANE_Y[l] - 56, zIndex: 13, transition: 'left 1s ease-in' }}>
              {Array.from({ length: Math.min(4, w.n) }, (_, i) => <div key={i} className={`-ml-6 ${step === 'clash' ? 'gb-hit' : ''}`}><Actor who={`mon:${w.mon}`} size={64} face="left" act={marching ? 'atk' : 'idle'} /></div>)}
            </div>
            <div className="absolute pointer-events-none" style={{ left: 822, top: LANE_Y[l] - 34, zIndex: 15 }}><Chip className="!text-[13px]">{`มอน ${w.n}${day ? ` · แรง ${w.str}` : ' · แรง ?'}`}</Chip></div>
            {/* clash result */}
            {(step === 'clash' || step === 'hit' || step === 'done') && day && <>
              <div className="absolute pointer-events-none" style={{ left: 500, top: LANE_Y[l] - 20, zIndex: 18 }}><Fx name="fx_boom_anim" size={60} /></div>
              <div className="absolute gb-banner pointer-events-none" style={{ left: 470, top: LANE_Y[l] + 10, zIndex: 19 }}><Chip className={`!text-[14px] ${day.dmg[l] ? '!bg-rose-700/90' : '!bg-emerald-700/90'}`}>{`กัน ${day.def[l]} vs แรง ${w.str}${day.dmg[l] ? ` → ทะลุ ${day.dmg[l]}` : ' → กันได้!'}`}</Chip></div>
            </>}
          </div>)
      })}
      {/* plan controls */}
      {step === 'plan' && ds.open && <>
        <div className="absolute flex gap-1.5 items-end" style={{ left: 12, bottom: 14, zIndex: 20 }}>
          {Object.keys(SIEGE_MEMBER).map((m) => <button key={m} type="button" onClick={() => { setSel(sel === m ? null : m); setWallMode(false) }} className={`rounded-lg border-2 px-1.5 py-1 text-left ${sel === m ? 'border-amber-400 bg-amber-200' : 'border-slate-900 bg-amber-50/95'}`} style={{ width: 130, height: 62 }} data-testid={`siege-pick-${m}`}>
            <b className="text-[14px] block">{MEM[m]} → {SIEGE_LANES[place[m]]}</b><span className="text-[11px] text-slate-600 leading-tight block">{SIEGE_ROLE[m]}</span></button>)}
        </div>
        <div className="absolute flex gap-1.5" style={{ right: 14, bottom: 14, zIndex: 20, width: 380 }}>
          <BBtn on={wallMode} testid="siege-wall" className="flex-1" onClick={() => { setWallMode(!wallMode); setSel(null) }} size={15}>{wall != null ? `🧱 กำแพง: ${SIEGE_LANES[wall]}` : `🧱 สร้างกำแพง +${SIEGE_WALL}`}</BBtn>
          <BBtn on testid="camp-lock" onClick={lock} size={18} className="flex-1 !py-2.5">🔒 ล็อก & รับคลื่น</BBtn>
        </div>
        <div className="absolute" style={{ left: 480, top: 140, zIndex: 20 }}><Chip className="!text-[13px]">{sel ? `แตะเลนที่จะส่ง${MEM[sel]}ไป` : wallMode ? 'แตะเลนที่จะสร้างกำแพง' : `คลื่นวันที่ ${ds.idx + 1}: แรงจริง ≈ 2 + จำนวนมอน + วันที่ + สุ่ม 0–2`}</Chip></div>
      </>}
      {step === 'done' && day && <Banner title={day.lost ? `เมืองเสีย ${day.lost}` : '🛡 ป้องกันได้ทั้งหมด!'} sub={`เมืองเหลือ ${day.town}/${SIEGE_TOWN}`} good={!day.lost} />}
      <div className="absolute" style={{ right: 14, top: 100, zIndex: 20 }}><Chip className="!text-[12px]">🥇 ≥16 ตั๋ว 6 · 🥈 ≥10 ตั๋ว 4 · 🥉 &gt;0 ตั๋ว 2</Chip></div>
    </>)
}

/* ======================= 👹 monthly boss: one strike a day ======================= */
export function BossBoard(p) {
  const boss = p.rpg.farm?.camps?.boss?.boss, m = boss && mapOfMon(boss)
  const NIGHT = ['meadow', 'forest', 'swamp', 'desert', 'snow', 'volcano']
  return <CampaignBoard {...p} kind="boss" bg={m ? (NIGHT.includes(m) ? `map_${m}_night` : `map_${m}`) : 'map_shadow'}>{({ run, ds }) => <Boss rpg={p.rpg} run={run} ds={ds} />}</CampaignBoard>
}
const PARTY = ['hero', 'mage', 'healer', 'ranger']
function Boss({ rpg, run, ds }) {
  const st = bossState(run), dayInfo = bossDay(run, ds.idx), base = bossBase(rpg.power, run.bossPower)
  const [anim, setAnim] = useState(null), play = useTimeline()
  const played = run.picks?.[ds.idx] != null, last = st.days.at(-1)
  const day = anim?.day || (played && last && !last.skipped ? last : null), step = anim?.step || (day ? 'done' : 'plan')
  const hp = step === 'plan' || step === 'run' ? (day ? day.hp + day.dmg : st.hp) : st.hp
  const strike = (t) => {
    const r = rpg.campMove('boss', t); if (!r) return
    const d = bossState(r).days.at(-1)
    setAnim({ step: 'run', day: d, t }); sfx('click')
    play([[700, () => { setAnim((a) => ({ ...a, step: 'hit' })); sfx('hit') }], [1700, () => setAnim((a) => ({ ...a, step: 'reveal' }))], [2700, () => setAnim((a) => ({ ...a, step: 'done' }))], [5200, () => setAnim(null)]])
  }
  return (
    <>
      <div className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-1" style={{ top: 100, zIndex: 20 }}>
        <b className="text-[18px] text-white" style={{ textShadow: '2px 2px 0 #000' }}>{monName(run.boss)}</b>
        <div className="relative"><Bar v={hp} max={BOSS_HP} w={560} label={`${Math.round((1 - hp / BOSS_HP) * 100)}%`} />
          {BOSS_MILESTONES.map((m) => <span key={m.at} className="absolute -bottom-5 -translate-x-1/2 text-[11px] font-bold text-white whitespace-nowrap" style={{ left: `${(m.at / 100) * 490}px`, textShadow: '1px 1px 0 #000' }}><EmoText text={`${st.pct >= m.at ? '✓' : '▲'} ${m.at}% 🎟️${m.tickets}`} size={11} /></span>)}</div>
      </div>
      {/* party */}
      <div className="absolute flex items-end" style={{ left: 40, top: 270, zIndex: 12 }}>
        {PARTY.map((w, i) => <div key={w} className={step === 'run' && i < 2 ? 'gb-lunge' : ''} style={{ '--lx': '260px', marginLeft: i ? -30 : 0 }}><Actor who={w} size={i ? 110 : 130} act={step === 'run' || step === 'hit' ? 'atk' : 'idle'} /></div>)}
      </div>
      {/* the boss */}
      <div className={`absolute ${step === 'hit' ? 'gb-hit' : ''}`} style={{ left: 600, top: 170, zIndex: 11 }}><Actor who={`mon:${run.boss}`} size={250} face="left" /></div>
      {step === 'hit' && <><div className="absolute" style={{ left: 660, top: 230, zIndex: 18 }}><PxIcon name="sk_slash" size={130} className="duel-slash" /></div><Float text={`-${day.dmg}`} x={720} y={200} color="#fda4af" size={40} /></>}
      {/* tell / reveal bubble */}
      {(ds.open || day) && <div className="absolute gb-banner" style={{ left: 380, top: 250, zIndex: 19, maxWidth: 360 }} data-testid="boss-tell">
        <span className="bg-white border-[3px] border-slate-900 rounded-xl px-3 py-1.5 text-[16px] font-bold inline-block">{(step === 'reveal' || step === 'done') && day ? <EmoText text={`ที่จริงบอส${BOSS_STANCE[day.stance]}!`} size={16} /> : <EmoText text={`ท่าทางเหมือนจะ${BOSS_STANCE[dayInfo.tell]}… (ตรงจริง ${Math.round(BOSS_TELL * 100)}%)`} size={16} />}</span></div>}
      {step === 'plan' && ds.open && st.hp > 0 && <>
        <div className="absolute flex gap-2" style={{ left: 300, bottom: 16, zIndex: 20 }}>
          {Object.entries(BOSS_TACTICS).map(([k, t]) => <button key={k} type="button" onClick={() => strike(k)} className="w-[170px] rounded-xl border-[3px] border-slate-900 bg-amber-50 p-2 text-center shadow-xl hover:-translate-y-1 transition" data-testid={`boss-${k}`}>
            <Big t={t.icon} s={40} /><b className="block text-[17px]">{t.name}</b><span className="text-[12px] text-slate-600 leading-tight block">{k === 'heavy' ? 'แรงใส่ตอนร่ายเวท' : k === 'weak' ? 'ดีกับคลั่ง/หุ้มเกราะ' : t.what}</span></button>)}
        </div>
        <div className="absolute" style={{ left: 12, bottom: 16, zIndex: 20 }}><Chip className="!text-[13px]">{`ดาเมจพื้นฐานวันนี้ ${base}`}</Chip></div>
      </>}
      {step === 'done' && day && <Banner title={`ทำดาเมจ ${day.dmg}`} sub={`${BOSS_TACTICS[anim?.t || day.t]?.name || ''} · บอส${BOSS_STANCE[day.stance]} · เหลือ ${st.hp}/${BOSS_HP}`} good={day.dmg >= base} />}
      {st.hp <= 0 && <Banner title={`ปราบ${monName(run.boss)}ได้แล้ว!`} sub="รอบอสตัวใหม่เดือนหน้า" good />}
    </>)
}

/* ======================= 🏆 tournament: three locked moves, revealed round by round ======================= */
export function TourneyBoard(p) {
  return <CampaignBoard {...p} kind="tourney" bg="bt_1">{({ run, ds }) => <Tourney rpg={p.rpg} run={run} ds={ds} />}</CampaignBoard>
}
const ROUND_TH = ['รอบแรก', 'รอบสอง', 'รองชนะเลิศ', 'ชิงชนะเลิศ']
function MoveCard({ k, hidden, win, testid, onClick, small }) {
  return <button type="button" onClick={onClick} data-testid={testid} className={`rounded-xl border-[3px] grid place-items-center shadow-lg ${hidden ? 'bg-indigo-800 border-indigo-300' : win > 0 ? 'bg-emerald-100 border-emerald-600' : win < 0 ? 'bg-rose-100 border-rose-600' : 'bg-amber-50 border-slate-900'} ${!hidden && k ? 'gb-banner' : ''}`} style={{ width: small ? 70 : 92, height: small ? 92 : 118 }}>
    {hidden ? <Big t="❔" s={36} /> : k ? <span className="text-center"><Big t={MOVE_IC[k]} s={small ? 32 : 42} /><b className="block text-[14px]">{MOVES[k]}</b></span> : <span className="text-white/60 text-[13px]">ว่าง</span>}</button>
}
function Tourney({ rpg, run, ds }) {
  const st = tourneyState(run), rivals = tourneyRivals(run), R = rivals[Math.min(ds.idx, 3)]
  const [mv, setMv] = useState([]), [anim, setAnim] = useState(null), play = useTimeline()
  const played = run.picks?.[ds.idx] != null, last = st.days.at(-1)
  const match = anim?.m || (played && last && !last.forfeit ? last : null)
  const shown = anim ? anim.n : match ? 3 : 0 // rounds revealed
  const rival = match?.rival || R
  const lock = () => {
    const r = rpg.campMove('tourney', mv); if (!r) return
    const m = tourneyState(r).days.at(-1); setMv([])
    setAnim({ m, n: 0 }); sfx('click')
    play([1, 2, 3].map((n) => [n * 1300, () => { setAnim((a) => ({ ...a, n })); sfx(m.rounds[n - 1].w > 0 ? 'coin' : m.rounds[n - 1].w < 0 ? 'hit' : 'click') }]).concat([[4600, () => setAnim((a) => ({ ...a, n: 4 }))], [7200, () => setAnim(null)]]))
  }
  const cur = shown >= 1 && shown <= 3 ? match.rounds[shown - 1] : null
  const me = match ? match.rounds.slice(0, Math.min(shown, 3)).filter((x) => x.w > 0).length : 0, them = match ? match.rounds.slice(0, Math.min(shown, 3)).filter((x) => x.w < 0).length : 0
  return (
    <>
      {/* bracket */}
      <div className="absolute flex gap-1" style={{ left: 12, top: 100, zIndex: 20 }}>{rivals.map((x, i) => { const d = st.days[i]; return <Chip key={i} className={`!text-[12px] ${i === ds.idx && !st.out ? '!bg-amber-600' : d?.won ? '!bg-emerald-700' : d ? '!bg-rose-800' : ''}`}>{`${ROUND_TH[i]}: ${x.name}${d ? (d.won ? ' ✓' : ' ✗') : ''}`}</Chip> })}</div>
      {/* fighters */}
      <div className={`absolute ${cur?.w > 0 ? 'gb-lunge' : cur?.w < 0 ? 'gb-hit' : ''}`} key={`me-${shown}`} style={{ left: 70, top: 220, zIndex: 12, '--lx': '120px' }}><Actor who="hero" size={170} act={cur?.w > 0 ? 'atk' : 'idle'} /></div>
      <div className={`absolute ${cur?.w < 0 ? 'gb-lunge' : cur?.w > 0 ? 'gb-hit' : ''}`} key={`r-${shown}`} style={{ left: 700, top: 230, zIndex: 12, '--lx': '-120px', transform: 'scaleX(-1)' }}><Actor who={rival.sprite} size={160} /></div>
      {!st.out && ds.open && !match && <div className="absolute" style={{ left: 640, top: 160, zIndex: 19, width: 260 }}><span className="bg-white border-[3px] border-slate-900 rounded-xl px-3 py-1.5 text-[15px] font-bold inline-block"><EmoText text={`${rival.name}: “${rival.trait}”`} size={15} /></span></div>}
      {/* score */}
      {match && <div className="absolute left-1/2 -translate-x-1/2 text-center" style={{ top: 150, zIndex: 20 }}><span className="bg-slate-900/85 text-white rounded-lg px-4 py-1 text-[30px] font-black" data-testid="tour-score">{me} – {them}</span></div>}
      {/* the three slots: mine above, theirs below */}
      <div className="absolute flex flex-col gap-2 items-center" style={{ left: 330, top: 210, zIndex: 16 }}>
        <div className="flex gap-2">{[0, 1, 2].map((i) => <MoveCard key={`m${i}`} k={match ? match.rounds[i].mine : mv[i]} win={match && i < shown ? match.rounds[i].w : 0} testid={`tour-slot-${i}`} onClick={() => !match && setMv(mv.filter((_, j) => j !== i))} />)}</div>
        {match && <div className="flex gap-2">{[0, 1, 2].map((i) => <MoveCard key={`t${i}`} small k={match.rounds[i].theirs} hidden={i >= shown} win={i < shown ? -match.rounds[i].w : 0} />)}</div>}
      </div>
      {!match && ds.open && !st.out && <>
        <div className="absolute flex gap-2" style={{ left: 300, bottom: 16, zIndex: 20 }}>
          {Object.entries(MOVES).map(([k, v]) => <button key={k} type="button" disabled={mv.length >= 3} onClick={() => { setMv([...mv, k]); sfx('click') }} className="w-[110px] rounded-xl border-[3px] border-slate-900 bg-amber-50 py-2 text-center shadow-xl disabled:opacity-50" data-testid={`tour-${k}`}><Big t={MOVE_IC[k]} s={38} /><b className="block text-[16px]">{v}</b></button>)}
        </div>
        <div className="absolute flex flex-col gap-1.5" style={{ right: 14, bottom: 16, zIndex: 20, width: 200 }}>
          <Chip className="!text-[12px]">⚔️ ชนะ ✨ · 🛡️ ชนะ ⚔️ · ✨ ชนะ 🛡️</Chip>
          <BBtn on disabled={mv.length !== 3} testid="camp-lock" onClick={lock} size={18} className="!py-2.5">🔒 ล็อก & แข่ง</BBtn>
        </div>
      </>}
      {shown >= 4 || (match && !anim) ? <Banner title={match.won ? (match.tie ? 'เสมอ แต่ชนะดวลตัดสิน!' : 'ชนะ! เข้ารอบต่อไป') : match.tie ? 'เสมอ แพ้ดวลตัดสิน' : 'แพ้แมตช์นี้'} sub={st.champion ? `🏆 ${CHAMPION_TITLE}!` : `ชนะแล้ว ${st.wins} แมตช์ · ตั๋ว ${TOURNEY_TICKETS.join('/')}`} good={match.won} /> : null}
      {st.out && !match && <Banner title={st.champion ? `🏆 ${CHAMPION_TITLE}!` : `ตกรอบ (ชนะ ${st.wins} แมตช์)`} good={st.champion} />}
    </>)
}

/* ======================= 🗺️ treasure trail: a map with eight marks ======================= */
export function TrailBoard(p) {
  return <CampaignBoard {...p} kind="trail" bg="map_forest" dark>{({ run, ds }) => <Trail rpg={p.rpg} run={run} ds={ds} />}</CampaignBoard>
}
const PINS = [[22, 40], [152, 18], [290, 52], [422, 28], [40, 222], [172, 196], [300, 236], [430, 206]] // inside the 552×402 map
function Trail({ rpg, run, ds }) {
  const st = trailState(run), cs = run.case, all = huntClues(cs.target)
  const [sel, setSel] = useState(null), [dig, setDig] = useState(null), [glass, setGlass] = useState(null), play = useTimeline()
  const guess = () => {
    const id = sel, r = rpg.campMove('trail', { guess: id }); if (!r) return
    const ok = trailState(r).solved; setSel(null)
    setDig({ id, ok, step: 'dig' }); sfx('click')
    play([[1200, () => { setDig({ id, ok, step: 'open' }); sfx(ok ? 'coin' : 'hit') }], [3800, () => setDig(null)]])
  }
  const clue = (k) => { const r = rpg.campMove('trail', { clue: k }); if (!r) return; setGlass(k); sfx('click'); play([[1600, () => setGlass(null)]]) }
  return (
    <>
      {/* parchment map */}
      <div className="absolute rounded-xl border-[4px] border-[#6b4423] shadow-2xl" style={{ left: 40, top: 96, width: 560, height: 410, zIndex: 8, background: 'radial-gradient(circle at 40% 40%, #fdf2d0, #e8cf98 75%, #c9a865)' }}>
        <svg className="absolute inset-0 pointer-events-none" width="552" height="402"><path d="M40,60 C160,10 260,120 340,70 S520,90 500,200 S300,260 220,330 S80,300 60,220" stroke="#8b5a2b" strokeWidth="3" strokeDasharray="8 7" fill="none" opacity=".55" /></svg>
        {cs.suspects.map((id, i) => {
          const [x, y] = PINS[i], wrong = st.wrong.includes(id), hit = st.solved && id === cs.target
          return (
            <button key={id} type="button" disabled={!ds.open || wrong || st.solved} onClick={() => setSel(sel === id ? null : id)} className={`absolute flex flex-col items-center ${sel === id ? 'gb-pulse' : ''}`} style={{ left: x, top: y, width: 110, opacity: wrong ? 0.35 : 1 }} data-testid={`trail-sus-${id}`}>
              <div className={`rounded-full border-[3px] grid place-items-center ${sel === id ? 'border-amber-500 bg-amber-200' : hit ? 'border-emerald-600 bg-emerald-200' : 'border-[#6b4423] bg-[#fff8e6]'}`} style={{ width: 74, height: 74 }}><Actor who={`mon:${id}`} size={60} /></div>
              <span className="text-[12px] font-bold bg-[#fff8e6] border border-[#6b4423] rounded px-1 mt-0.5 truncate max-w-full">{monName(id)}</span>
              {wrong && <span className="absolute top-2 text-[54px] font-black text-rose-700 leading-none">✕</span>}
            </button>)
        })}
        {dig && <div className="absolute" style={{ left: PINS[cs.suspects.indexOf(dig.id)][0] + 26, top: PINS[cs.suspects.indexOf(dig.id)][1] - 34, zIndex: 5 }}>
          {dig.step === 'dig' ? <span className="inline-block gb-spin"><Big t="⛏" s={46} /></span> : dig.ok ? <img src="./sprites/chest_open.png" alt="" width={84} height={84} className="gb-dig" style={{ imageRendering: 'pixelated' }} /> : <span className="gb-dig inline-block"><Big t="💨" s={52} /></span>}</div>}
        {st.solved && !dig && <img src="./sprites/chest_open.png" alt="" width={70} height={70} className="absolute gb-bob" style={{ left: PINS[cs.suspects.indexOf(cs.target)][0] + 30, top: PINS[cs.suspects.indexOf(cs.target)][1] - 46, imageRendering: 'pixelated' }} />}
      </div>
      {/* party walking the trail */}
      <div className="absolute flex items-end" style={{ left: 600, top: 330, zIndex: 9 }}><Actor who="hero" size={110} /><div className="-ml-6"><Actor who="ranger" size={96} /></div></div>
      {/* clue notebook */}
      <div className="absolute bg-amber-50/95 border-[3px] border-slate-900 rounded-xl p-2 shadow-xl" style={{ left: 620, top: 96, width: 320, height: 220, zIndex: 15 }} data-testid="trail-notes">
        <b className="text-[15px]">🔍 เบาะแสที่เปิดแล้ว {st.clues.length}/{all.length}</b>
        <div className="space-y-1 mt-1 overflow-y-auto" style={{ maxHeight: 176 }}>{st.clues.map((c) => <div key={c.k} className={`text-[13px] bg-white border rounded px-1.5 py-0.5 ${glass === c.k ? 'gb-banner border-amber-500' : ''}`}><b>{c.label}:</b> {c.text}</div>)}{!st.clues.length && <div className="text-[13px] text-slate-500">ยังไม่มี · เปิดเบาะแสวันละ 1 หรือทายเลย</div>}</div>
      </div>
      {glass && <div className="absolute gb-banner" style={{ left: 760, top: 300, zIndex: 22 }}><Big t="🔎" s={64} /></div>}
      {ds.open && !st.solved && !dig && <div className="absolute" style={{ left: 40, right: 20, bottom: 12, zIndex: 20 }}>
        {sel ? <BBtn on testid="trail-guess" className="w-full !py-2.5" size={18} onClick={guess}>{`⛏ ขุดที่ ${monName(sel)} (ใช้ตาของวันนี้ · ถูกได้ 🎟️ ${TRAIL_TICKETS[ds.idx] ?? 1})`}</BBtn>
          : <div className="flex gap-1.5 flex-wrap">{all.filter((c) => !st.opened.includes(c.k)).map((c) => <BBtn key={c.k} testid={`trail-clue-${c.k}`} size={14} className="!py-1.5" onClick={() => clue(c.k)}>{`🔍 ${c.label}`}</BBtn>)}<Chip className="!text-[12px]">หรือแตะหมุดบนแผนที่เพื่อขุด</Chip></div>}
      </div>}
      {dig?.step === 'open' && <Banner title={dig.ok ? 'เจอขุมทรัพย์แล้ว!' : 'ว่างเปล่า… ผิดตัว'} sub={dig.ok ? `${monName(cs.target)} ซ่อนไว้ที่นี่` : 'พรุ่งนี้ลองใหม่'} good={dig.ok} />}
    </>)
}

/* ======================= 🔨 craft commission: the anvil ======================= */
export function CraftBoard(p) {
  return <CampaignBoard {...p} kind="craft" bg="ws_smith">{({ run, ds }) => <Craft rpg={p.rpg} run={run} ds={ds} />}</CampaignBoard>
}
function Craft({ rpg, run, ds }) {
  const st = craftState(run), g = craftGrade(run, ds.idx)
  const [steps, setSteps] = useState([]), [anim, setAnim] = useState(null), play = useTimeline()
  const meter = (label, v, max, color, testid) => <div className="bg-slate-900/75 rounded-lg px-2 py-1" data-testid={testid}><div className="flex justify-between text-white text-[14px] font-bold"><span>{label}</span><span>{v}/{max}</span></div><div className="h-4 bg-slate-700 border-2 border-slate-900 rounded-sm overflow-hidden"><div style={{ width: `${Math.min(100, (v / max) * 100)}%`, height: '100%', background: color, transition: 'width .8s ease-out' }} /></div></div>
  const lock = () => {
    const r = rpg.campMove('craft', steps); if (!r) return
    const d = craftState(r).days.at(-1), done = steps
    setSteps([]); setAnim({ i: 0, done, d }); sfx('hit')
    play([[900, () => { setAnim((a) => ({ ...a, i: 1 })); sfx('hit') }], [1800, () => setAnim((a) => ({ ...a, i: 2 }))], [4200, () => setAnim(null)]])
  }
  const hammering = anim && anim.i < 2
  return (
    <>
      <div className="absolute" style={{ left: 12, top: 100, zIndex: 20 }}><Chip className="!text-[15px]">{`📜 ใบสั่งทำ: ${st.item} (${st.D} วัน)`}</Chip></div>
      {ds.open && <div className="absolute" style={{ right: 14, top: 100, zIndex: 20 }}><Chip className="!text-[15px]">{`วัสดุวันนี้: ${CRAFT_GRADE[g]} (เกรด ${g})`}</Chip></div>}
      <div className="absolute space-y-1.5" style={{ left: 12, top: 140, width: 300, zIndex: 20 }}>
        {meter('ความคืบหน้า', st.curProg, st.prog, '#38bdf8', 'craft-prog')}{meter('คุณภาพ', st.curQual, st.qual, '#f59e0b', 'craft-qual')}
      </div>
      {/* smith + anvil */}
      <div className="absolute" style={{ left: 430, top: 210, zIndex: 12 }}><Actor who="npc_smith" size={170} act={hammering ? 'atk' : 'idle'} /></div>
      <div className="absolute" style={{ left: 560, top: 330, zIndex: 13 }}>
        <div className="relative" style={{ width: 150, height: 90 }}>
          <div className="absolute bottom-0 left-6 w-24 h-10 bg-slate-700 border-[3px] border-slate-900" /><div className="absolute bottom-9 left-0 w-[150px] h-8 bg-slate-500 border-[3px] border-slate-900 rounded-sm" />
          {hammering && <><span key={anim.i} className="absolute -top-10 left-12 gb-hit inline-block"><Big t="🔨" s={52} /></span><span key={`s${anim.i}`} className="absolute -top-4 left-16 gb-splash inline-block"><Big t="✨" s={40} /></span></>}
        </div>
      </div>
      <div className="absolute" style={{ left: 170, top: 300, zIndex: 11 }}><Actor who="hero" size={120} /></div>
      {anim && anim.i < 2 && <Float key={anim.i} text={anim.d.log[anim.i] || ''} x={640} y={250} color="#fde68a" size={20} />}
      {anim?.i === 2 && <Banner title="ทำงานวันนี้แล้ว" sub={anim.d.log.join(' · ')} good />}
      {ds.open && !anim && <>
        <div className="absolute flex gap-2" style={{ left: 12, bottom: 14, zIndex: 20 }}>
          {Object.entries(CRAFT_STEPS).map(([k, s]) => <button key={k} type="button" disabled={steps.length >= 2} onClick={() => { setSteps([...steps, k]); sfx('click') }} className="w-[150px] rounded-xl border-[3px] border-slate-900 bg-amber-50 p-2 text-center shadow-xl disabled:opacity-50" data-testid={`craft-${k}`}>
            <Big t={s.icon} s={34} /><b className="block text-[16px]">{s.name}</b><span className="text-[12px] text-slate-600 leading-tight block">{s.what}</span></button>)}
        </div>
        <div className="absolute flex flex-col gap-1.5" style={{ right: 14, bottom: 14, zIndex: 20, width: 260 }}>
          <div className="flex gap-1.5 justify-end">{[0, 1].map((i) => <button key={i} type="button" onClick={() => setSteps(steps.filter((_, j) => j !== i))} className="w-[110px] h-[54px] rounded-lg border-[3px] border-dashed border-slate-900 bg-amber-50/90 grid place-items-center text-[14px] font-bold" data-testid={`craft-slot-${i}`}>{steps[i] ? <EmoText text={`${CRAFT_STEPS[steps[i]].icon} ${CRAFT_STEPS[steps[i]].name}`} size={14} /> : `ขั้นที่ ${i + 1}`}</button>)}</div>
          <BBtn on disabled={steps.length !== 2} testid="camp-lock" onClick={lock} size={18} className="!py-2.5">🔨 ลงมือวันนี้</BBtn>
        </div>
      </>}
    </>)
}
