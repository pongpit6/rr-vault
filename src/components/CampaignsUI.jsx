/**
 * Multi-day campaign scenes (campaigns.js). One move a Bangkok day; only today's situation is shown.
 * Stand-in art: existing sprites/backdrops (PixelLab list in claude/backlog.md §5).
 */
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { Actor, Fx, Stage, Hp, Float, Ink } from './GameScene'
import { Sheet } from './ui'
import { todayBkk } from '../lib/bkkDate'
import { itemName } from '../lib/farm'
import {
  CAMPAIGNS, dayState, runDays, rewardOf,
  SIEGE_TOWN, SIEGE_LANES, SIEGE_MEMBER, SIEGE_ROLE, SIEGE_WALL, siegeWave, siegeState,
  trailState, TRAIL_TICKETS, CRAFT_STEPS, CRAFT_GRADE, craftGrade, craftState,
  MOVES, tourneyRivals, tourneyState, TOURNEY_TICKETS, CHAMPION_TITLE,
  BOSS_HP, BOSS_TACTICS, BOSS_STANCE, BOSS_TELL, BOSS_MILESTONES, bossDay, bossState, bossBase, COMMON_OF, monName,
} from '../lib/campaigns'
import { huntClues } from '../lib/minigames'

const MEM = { knight: 'ฮีโร่', healer: 'ลูน่า', mage: 'ไพร์', ranger: 'ฟิน' }
const MEM_SPRITE = { knight: 'hero', healer: 'healer', mage: 'mage', ranger: 'ranger' }
const MEDAL = { gold: '🥇 ทอง', silver: '🥈 เงิน', bronze: '🥉 ทองแดง' }
const MOVE_IC = { atk: '⚔️', def: '🛡️', foc: '✨' }
const BG = { siege: 'bt_1', trail: 'map_forest', craft: 'ws_smith', tourney: 'bt_2', boss: 'bt_2' }

/** the day strip: ✓ played · – skipped · ● today · ○ later */
function DayPips({ run, ds }) {
  return (
    <div className="flex gap-1 flex-wrap" data-testid="camp-days">
      {Array.from({ length: Math.min(ds.D, 31) }, (_, i) => {
        const p = run.picks?.[i], played = p != null, past = i < ds.idx || (i === ds.idx && played) || ds.over
        return <span key={i} className={`w-5 h-5 text-[10px] grid place-items-center border border-slate-900 ${played ? 'bg-emerald-300' : i === ds.idx && !ds.over ? 'bg-amber-300 animate-pulse' : past ? 'bg-slate-300' : 'bg-white'}`}>{played ? '✓' : past ? '–' : i === ds.idx && !ds.over ? '●' : i + 1}</span>
      })}
    </div>
  )
}

/** shared frame: start / today's move / claim */
export function CampaignScene({ rpg, kind }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, run = f.camps?.[kind], C = CAMPAIGNS[kind], today = todayBkk()
  const per = C.period === 'month' ? today.slice(0, 7) : rpg.weekly?.week
  const [res, setRes] = useState(null)
  const staleBoss = kind === 'boss' && run && run.period !== per
  if (!run || staleBoss) {
    const done = f.campLast?.[kind] === per
    return (
      <div className="space-y-2" data-testid={`camp-${kind}`}>
        <Stage bg={BG[kind]} h={110}><div className="absolute inset-x-0 bottom-2 flex justify-center gap-4"><Actor who="hero" size={48} />{kind === 'boss' ? <Actor who="mon:king_slime" size={56} face="left" /> : kind === 'craft' ? <Actor who="npc_smith" size={44} face="left" /> : kind === 'tourney' ? <Actor who="npc_guard" size={44} face="left" /> : <Actor who="mon:wolf" size={40} face="left" />}</div></Stage>
        <p className="text-[12px]">{C.icon} {C.what}</p>
        <p className="text-[11px] text-slate-500">เล่นได้วันละ 1 ครั้ง (ตัดวันตอนเที่ยงคืน) · เห็นแค่สถานการณ์ของวันนี้ · ตาที่เล่นแล้วแก้ไม่ได้ · ถ้าวันไหนไม่เข้ามา ถือว่าข้ามวันนั้น · รางวัลเป็นตั๋วผจญภัยและวัสดุเล็กน้อย</p>
        <button className="px-btn ready w-full justify-center !py-1.5 text-[13px]" disabled={done} data-testid={`camp-start-${kind}`}
          onClick={() => { const r = rpg.campStart(kind); showToast(r ? `${C.icon} เริ่ม${C.name}แล้ว` : 'เริ่มไม่ได้') }}>{done ? (C.period === 'month' ? 'เดือนนี้เริ่มไปแล้ว' : 'สัปดาห์นี้เล่นไปแล้ว รอสัปดาห์หน้า') : `เริ่ม${C.name}`}</button>
        {res && <ResultSheet kind={kind} res={res} onClose={() => setRes(null)} />}
      </div>
    )
  }
  const ds = dayState(run, today), Body = BODY[kind]
  return (
    <div className="space-y-2" data-testid={`camp-${kind}`}>
      <div className="flex items-center justify-between gap-2"><DayPips run={run} ds={ds} /><span className="text-[10px] text-slate-500 shrink-0">วันที่ {Math.min(ds.idx + 1, ds.D)}/{ds.D}</span></div>
      <Body rpg={rpg} run={run} ds={ds} />
      {ds.over && kind !== 'boss' && <button className="px-btn ready w-full justify-center !py-1.5 text-[13px]" data-testid="camp-claim" onClick={() => setRes(rpg.campClaim(kind))}>🎁 จบแล้ว รับรางวัล</button>}
      {ds.over && kind === 'boss' && <button className="px-btn w-full justify-center !py-1 text-[12px]" data-testid="camp-claim" onClick={() => setRes(rpg.campClaim(kind))}>ปิดบันทึกบอสเดือนนี้</button>}
      {!ds.over && !ds.open && <p className="text-[11px] text-center text-slate-500" data-testid="camp-wait">วันนี้เล่นแล้ว · กลับมาพรุ่งนี้หลังเที่ยงคืน</p>}
      {res && <ResultSheet kind={kind} res={res} onClose={() => setRes(null)} />}
    </div>
  )
}

function ResultSheet({ kind, res, onClose }) {
  return (
    <Sheet open onClose={onClose} title={`${CAMPAIGNS[kind].icon} ${CAMPAIGNS[kind].name}`}>
      <div className="flex flex-col items-center gap-2 py-2 text-center" data-testid="camp-result">
        <img src={`./sprites/chest_${res.medal ? 'open' : 'closed'}.png`} alt="" width={56} height={56} style={{ imageRendering: 'pixelated' }} />
        <b className="text-sm">{res.medal ? `ได้เหรียญ${MEDAL[res.medal]}` : 'จบแล้ว'}</b>
        <p className="text-[12px]">🎟️ {res.added ?? 0} ใบ{res.mats ? ` · ${itemName(res.mat)} ${res.mats}` : ''}{Object.entries(res.items || {}).map(([k, v]) => ` · ${itemName(k)} ${v}`).join('')}</p>
        {res.tickets > (res.added ?? 0) && <p className="text-[11px] text-amber-700">ตั๋ว {res.tickets - res.added} ใบเกินเพดานสัปดาห์ จึงไม่ได้รับ</p>}
        {kind === 'tourney' && res.medal === 'gold' && <p className="text-[12px]">ได้ฉายา “{CHAMPION_TITLE}”</p>}
        <button className="px-btn ready !py-1 !px-4" onClick={onClose}>ตกลง</button>
      </div>
    </Sheet>
  )
}

/* ======================= 🏰 siege ======================= */
function SiegeBody({ rpg, run, ds }) {
  const showToast = useStore((s) => s.showToast)
  const st = siegeState(run), wave = siegeWave(run, ds.idx)
  const [place, setPlace] = useState({ knight: 1, healer: 1, mage: 0, ranger: 2 }), [wall, setWall] = useState(null)
  const last = st.days[st.days.length - 1], playedToday = run.picks?.[ds.idx] != null
  const showWave = playedToday ? last.wave : wave
  return (
    <>
      <Stage bg="bt_1" h={170} testid="siege-stage">
        <div className="absolute inset-x-2 top-1 flex justify-between z-10"><Ink className="text-[11px]">🏰 เมือง</Ink><Hp v={st.town} max={SIEGE_TOWN} w={110} label={`${st.town}/${SIEGE_TOWN}`} /></div>
        <div className="absolute inset-x-1 bottom-1 grid grid-cols-3 gap-1">
          {SIEGE_LANES.map((ln, l) => (
            <div key={l} className="flex flex-col items-center">
              <div className="flex -space-x-3">{Array.from({ length: Math.min(3, showWave[l].n) }, (_, i) => <Actor key={i} who={`mon:${showWave[l].mon}`} size={26} face="left" />)}</div>
              <Ink className="text-[10px]">{ln} · มอน {showWave[l].n}{playedToday ? ` · แรง ${last.wave[l].str} vs กัน ${last.def[l]}` : ''}</Ink>
              {playedToday && last.dmg[l] > 0 && <Float text={`-${last.dmg[l]}`} color="#fda4af" style={{ position: 'static' }} />}
              <div className="flex -space-x-2">{Object.entries(playedToday ? run.picks[ds.idx].place : place).filter(([, x]) => x === l).map(([m]) => <Actor key={m} who={MEM_SPRITE[m]} size={26} />)}</div>
              {st.walls[l] > 0 && <span className="text-[9px] bg-slate-900/70 text-white px-1">🧱 +{st.walls[l]}</span>}
            </div>))}
        </div>
      </Stage>
      {ds.open && <>
        <p className="text-[11px] text-slate-600">คลื่นวันที่ {ds.idx + 1}: เห็นจำนวนมอนแต่ละเลน ความแรงจริงมีสุ่ม +0–2 · ความแรง ≈ 2 + จำนวนมอน + วันที่ + ระดับดินแดน</p>
        <div className="space-y-1">{Object.keys(SIEGE_MEMBER).map((m) => (
          <div key={m} className="flex items-center gap-1 text-[11px]"><Actor who={MEM_SPRITE[m]} size={22} /><b className="w-12">{MEM[m]}</b><span className="flex-1 text-slate-500 truncate">{SIEGE_ROLE[m]}</span>
            {SIEGE_LANES.map((ln, l) => <button key={l} className={`px-chip !text-[10px] ${place[m] === l ? 'bg-amber-300' : ''}`} onClick={() => setPlace({ ...place, [m]: l })} data-testid={`siege-${m}-${l}`}>{ln}</button>)}</div>))}</div>
        <div className="flex items-center gap-1 text-[11px]"><span className="flex-1">🧱 สร้างกำแพงวันนี้ (+{SIEGE_WALL} ถาวร)</span>{SIEGE_LANES.map((ln, l) => <button key={l} className={`px-chip !text-[10px] ${wall === l ? 'bg-amber-300' : ''}`} onClick={() => setWall(wall === l ? null : l)} data-testid={`siege-wall-${l}`}>{ln}</button>)}</div>
        <button className="px-btn ready w-full justify-center !py-1.5 text-[13px]" data-testid="camp-lock" onClick={() => { const r = rpg.campMove('siege', { place, wall }); if (!r) showToast('ล็อกไม่ได้'); else { const s2 = siegeState(r), d = s2.days[s2.days.length - 1]; showToast(d.lost ? `คลื่นทะลุมา เมืองเสีย ${d.lost}` : 'ป้องกันได้ทั้งหมด!') } }}>🔒 ล็อกแนวป้องกันวันนี้</button>
      </>}
      <History rows={st.days.map((d, i) => `วันที่ ${i + 1}: ${d.skipped ? 'ไม่ได้จัดแนว' : 'จัดแนวแล้ว'} · เมืองเสีย ${d.lost} เหลือ ${d.town}`)} />
      <p className="text-[10px] text-slate-500">จบ 3 วัน: เมืองเหลือ ≥16 = 🥇 ตั๋ว 6 · ≥10 = 🥈 ตั๋ว 4 · มากกว่า 0 = 🥉 ตั๋ว 2 · เมืองแตก ตั๋ว 1</p>
    </>
  )
}

/* ======================= 🗺️ trail ======================= */
function TrailBody({ rpg, run, ds }) {
  const showToast = useStore((s) => s.showToast)
  const st = trailState(run), cs = run.case, all = huntClues(cs.target)
  const [sel, setSel] = useState(null)
  const lock = (pick) => { const r = rpg.campMove('trail', pick); if (!r) return showToast('ทำไม่ได้'); setSel(null); if (pick.guess) showToast(trailState(r).solved ? 'เจอขุมทรัพย์แล้ว!' : 'ผิดตัว…') }
  return (
    <>
      <Stage bg="map_forest" h={92} dark><div className="absolute inset-x-0 bottom-1 flex justify-center gap-3"><Actor who="hero" size={42} /><Actor who="ranger" size={38} />{st.solved && <img src="./sprites/chest_open.png" alt="" width={40} height={40} style={{ imageRendering: 'pixelated' }} />}</div>
        <Ink className="absolute left-1.5 top-1 text-[11px]">{st.solved ? `เจอแล้ว! ${monName(cs.target)}` : `ทายถูกวันนี้ได้ 🎟️ ${TRAIL_TICKETS[ds.idx] ?? 1}`}</Ink></Stage>
      <div className="grid grid-cols-4 gap-1">{cs.suspects.map((id) => {
        const wrong = st.wrong.includes(id), hit = st.solved && id === cs.target
        return <button key={id} disabled={!ds.open || wrong} onClick={() => setSel(sel === id ? null : id)} data-testid={`trail-sus-${id}`}
          className={`px-inner p-1 flex flex-col items-center text-[9px] leading-tight ${sel === id ? 'ring-2 ring-amber-500 bg-amber-50' : ''} ${wrong ? 'opacity-30 line-through' : ''} ${hit ? 'bg-emerald-100' : ''}`}><Actor who={`mon:${id}`} size={30} /><span className="truncate w-full text-center">{monName(id)}</span></button>
      })}</div>
      <div className="space-y-1">{st.clues.map((c) => <div key={c.k} className="px-inner p-1.5 text-[11px]"><b>{c.label}:</b> {c.text}</div>)}</div>
      {ds.open && <>
        {sel ? <button className="px-btn ready w-full justify-center !py-1.5 text-[13px]" data-testid="trail-guess" onClick={() => lock({ guess: sel })}>🔒 ทายว่าเป็น {monName(sel)} (ใช้ตาของวันนี้)</button>
          : <div className="grid grid-cols-2 gap-1">{all.filter((c) => !st.opened.includes(c.k)).map((c) => <button key={c.k} className="px-btn justify-center !py-1 text-[11px]" data-testid={`trail-clue-${c.k}`} onClick={() => lock({ clue: c.k })}>🔍 {c.label}</button>)}</div>}
        <p className="text-[10px] text-slate-500">วันละ 1 อย่าง: เปิดเบาะแส หรือ แตะผู้ต้องสงสัยแล้วทาย · ทายถูกวันที่ 1–5 ได้ตั๋ว {TRAIL_TICKETS.join('/')} · หาไม่เจอได้ 1</p>
      </>}
    </>
  )
}

/* ======================= 🔨 craft ======================= */
function CraftBody({ rpg, run, ds }) {
  const showToast = useStore((s) => s.showToast)
  const st = craftState(run), g = craftGrade(run, ds.idx)
  const [steps, setSteps] = useState([])
  const bar = (label, v, max, color) => <div className="text-[11px]"><div className="flex justify-between"><span>{label}</span><b>{v}/{max}</b></div><div className="h-2.5 border border-slate-900 bg-white"><div style={{ width: `${Math.min(100, (v / max) * 100)}%`, height: '100%', background: color }} /></div></div>
  return (
    <>
      <Stage bg="ws_smith" h={100}><div className="absolute inset-x-0 bottom-1 flex justify-center gap-4"><Actor who="hero" size={44} /><Actor who="npc_smith" size={44} face="left" /></div>
        <Ink className="absolute left-1.5 top-1 text-[11px]">ใบสั่งทำ: {st.item} ({st.D} วัน)</Ink>{ds.open && <Ink className="absolute right-1.5 top-1 text-[11px]">วัสดุวันนี้: {CRAFT_GRADE[g]} (เกรด {g})</Ink>}</Stage>
      {bar('ความคืบหน้า', st.curProg, st.prog, '#38bdf8')}{bar('คุณภาพ', st.curQual, st.qual, '#f59e0b')}
      {ds.open && <>
        <div className="grid grid-cols-3 gap-1">{Object.entries(CRAFT_STEPS).map(([k, s]) => <button key={k} disabled={steps.length >= 2} className="px-btn flex-col justify-center !py-1.5 text-[11px]" data-testid={`craft-${k}`} onClick={() => setSteps([...steps, k])}><span className="text-lg">{s.icon}</span>{s.name}<span className="text-[9px] text-slate-500 leading-tight">{s.what}</span></button>)}</div>
        <div className="flex items-center gap-1 text-[12px]">วันนี้: {steps.length ? steps.map((k, i) => <span key={i} className="px-chip">{CRAFT_STEPS[k].icon} {CRAFT_STEPS[k].name}</span>) : <span className="text-slate-400">เลือก 2 ขั้นตอน</span>}{steps.length > 0 && <button className="px-chip !text-[10px]" onClick={() => setSteps([])}>ล้าง</button>}</div>
        <button className="px-btn ready w-full justify-center !py-1.5 text-[13px]" disabled={steps.length !== 2} data-testid="camp-lock" onClick={() => { const r = rpg.campMove('craft', steps); if (r) { setSteps([]); showToast(craftState(r).days.at(-1).log.join(' · ')) } }}>🔒 ทำงานวันนี้</button>
      </>}
      <History rows={st.days.map((d, i) => `วันที่ ${i + 1} (วัสดุ${CRAFT_GRADE[d.g]}): ${d.skipped ? 'ไม่ได้เข้าโรงช่าง' : d.log.join(' · ')}`)} />
      <p className="text-[10px] text-slate-500">เสร็จและคุณภาพถึงเป้า = 🥇 ตั๋ว 5 + หมึก 1 · ขาดไม่เกิน 2 = 🥈 ตั๋ว 3 · เสร็จ = 🥉 ตั๋ว 2 · ไม่เสร็จ ตั๋ว 1</p>
    </>
  )
}

/* ======================= 🏆 tournament ======================= */
function TourneyBody({ rpg, run, ds }) {
  const showToast = useStore((s) => s.showToast)
  const st = tourneyState(run), rivals = tourneyRivals(run), R = rivals[Math.min(ds.idx, 3)]
  const [mv, setMv] = useState([]), last = st.days[st.days.length - 1]
  const showLast = run.picks?.[ds.idx] != null && last && !last.forfeit
  return (
    <>
      <Stage bg="bt_2" h={150} testid="tourney-stage">
        <Ink className="absolute left-1.5 top-1 text-[11px]">{['รอบแรก', 'รอบสอง', 'รองชนะเลิศ', 'ชิงชนะเลิศ'][Math.min(ds.idx, 3)]} · ชนะแล้ว {st.wins}</Ink>
        <div className="absolute left-[16%] bottom-3"><Actor who="hero" size={60} act={showLast && last.won ? 'atk' : 'idle'} /></div>
        <div className="absolute right-[16%] bottom-3 flex flex-col items-center">{!st.out && ds.open && <div className="px-bubble" style={{ top: -8, width: 140, maxWidth: 'none' }}>{R.trait}</div>}<div style={{ transform: 'scaleX(-1)' }}><Actor who={R.sprite} size={54} /></div></div>
        {showLast && <div className="absolute inset-x-0 bottom-0 text-center bg-slate-900/60 py-0.5"><Ink className="text-[12px]">{last.rounds.map((r) => `${MOVE_IC[r.mine]}${r.w > 0 ? '>' : r.w < 0 ? '<' : '='}${MOVE_IC[r.theirs]}`).join('  ')} · {last.won ? (last.tie ? 'เสมอ แต่ชนะดวลตัดสิน!' : 'ชนะ!') : last.tie ? 'เสมอ แพ้ดวลตัดสิน' : 'แพ้'}</Ink></div>}
      </Stage>
      {st.out && <p className="text-[12px] text-center">{st.champion ? `🏆 ${CHAMPION_TITLE}!` : `ตกรอบ (ชนะ ${st.wins} แมตช์)`}</p>}
      {ds.open && !st.out && <>
        <p className="text-[11px] text-slate-600">วันนี้เจอ <b>{R.name}</b> · ล็อกท่า 3 ยกล่วงหน้า (⚔️ ชนะ ✨ · 🛡️ ชนะ ⚔️ · ✨ ชนะ 🛡️) · ยิ่งรอบลึก คู่แข่งยิ่งอ่านยาก</p>
        <div className="grid grid-cols-3 gap-1">{Object.entries(MOVES).map(([k, v]) => <button key={k} disabled={mv.length >= 3} className="px-btn flex-col justify-center !py-1.5 text-[12px]" data-testid={`tour-${k}`} onClick={() => setMv([...mv, k])}><span className="text-xl">{MOVE_IC[k]}</span>{v}</button>)}</div>
        <div className="flex items-center gap-1 text-[12px]">ยก 1–3: {mv.map((k, i) => <span key={i} className="px-chip">{MOVE_IC[k]}</span>)}{mv.length > 0 && <button className="px-chip !text-[10px]" onClick={() => setMv([])}>ล้าง</button>}</div>
        <button className="px-btn ready w-full justify-center !py-1.5 text-[13px]" disabled={mv.length !== 3} data-testid="camp-lock" onClick={() => { const r = rpg.campMove('tourney', mv); if (r) { setMv([]); const s2 = tourneyState(r); showToast(s2.out ? 'แพ้แมตช์นี้' : 'ชนะ! เข้ารอบต่อไป') } }}>🔒 ล็อกท่าแมตช์วันนี้</button>
      </>}
      <History rows={st.days.map((d, i) => `วันที่ ${i + 1} vs ${d.rival.name}: ${d.forfeit ? 'ไม่มาแข่ง (ตกรอบ)' : `${d.me}–${d.them}${d.tie ? ' ดวลตัดสิน' : ''} ${d.won ? 'ชนะ' : 'แพ้'}`}`)} />
      <p className="text-[10px] text-slate-500">ชนะ 0–4 แมตช์ ได้ตั๋ว {TOURNEY_TICKETS.join('/')} · ชนะครบ 4 ได้ฉายา “{CHAMPION_TITLE}” · ไม่มาแข่งวันไหน = ตกรอบ</p>
    </>
  )
}

/* ======================= 👹 monthly boss ======================= */
function BossBody({ rpg, run, ds }) {
  const showToast = useStore((s) => s.showToast)
  const st = bossState(run), day = bossDay(run, ds.idx), base = bossBase(rpg.power, run.bossPower)
  const last = st.days[st.days.length - 1], played = run.picks?.[ds.idx] != null
  return (
    <>
      <Stage bg="bt_2" h={160} testid="boss-stage">
        <div className="absolute inset-x-2 top-1 flex justify-between items-center z-10"><Ink className="text-[11px]">{monName(run.boss)}</Ink><Hp v={st.hp} max={BOSS_HP} w={130} label={`${st.pct}%`} /></div>
        <div className="absolute left-[14%] bottom-3 flex -space-x-3"><Actor who="hero" size={48} act={played ? 'atk' : 'idle'} /><Actor who="mage" size={40} /></div>
        <div className="absolute right-[12%] bottom-2 flex flex-col items-center">{ds.open && <div className="px-bubble" style={{ top: -6, width: 150, maxWidth: 'none' }} data-testid="boss-tell">ท่าทางเหมือนจะ{BOSS_STANCE[day.tell]}…</div>}<div className={played ? 'shake' : ''}><Actor who={`mon:${run.boss}`} size={72} face="left" /></div></div>
        {played && last && !last.skipped && <Float text={`-${last.dmg}`} color="#fda4af" style={{ right: '20%', top: 40 }} />}
        {played && last && !last.skipped && <Fx name="fx_slash" size={40} style={{ right: '22%', top: 60 }} />}
      </Stage>
      <div className="flex gap-1 text-[10px]">{BOSS_MILESTONES.map((m) => <span key={m.at} className={`flex-1 text-center px-chip ${st.pct >= m.at ? 'bg-emerald-300' : ''}`}>{m.at}% 🎟️{m.tickets}{m.mats ? `+วัสดุ ${m.mats}` : ''}</span>)}</div>
      {ds.open && st.hp > 0 && <>
        <p className="text-[11px] text-slate-600">ความเสียหายพื้นฐานวันนี้ {base} (จากพลังทีมเทียบบอส) · ลางบอกตรงจริง {Math.round(BOSS_TELL * 100)}% · ⚔️ แรงใส่ตอนร่ายเวท · 🎯 ดีกับตอนคลั่ง/หุ้มเกราะ · 🛡️ วันนี้เบาแต่พรุ่งนี้ ×1.5</p>
        <div className="grid grid-cols-3 gap-1">{Object.entries(BOSS_TACTICS).map(([k, t]) => <button key={k} className="px-btn flex-col justify-center !py-1.5 text-[12px]" data-testid={`boss-${k}`} onClick={() => { const r = rpg.campMove('boss', k); if (r) { const s2 = bossState(r), d = s2.days.at(-1); showToast(`บอส${BOSS_STANCE[d.stance]} · ทำดาเมจ ${d.dmg}`) } }}><span className="text-xl">{t.icon}</span>{t.name}</button>)}</div>
      </>}
      {st.hp <= 0 && <p className="text-[12px] text-center">ปราบ{monName(run.boss)}ได้แล้ว! รอบอสตัวใหม่เดือนหน้า</p>}
      <History rows={st.days.map((d, i) => (d.skipped ? `วันที่ ${i + 1}: ไม่ได้ตี` : `วันที่ ${i + 1}: ${BOSS_TACTICS[d.t].name} · บอส${BOSS_STANCE[d.stance]} · -${d.dmg}`)).slice(-6)} />
    </>
  )
}

function History({ rows }) {
  if (!rows.length) return null
  return <details className="px-inner p-1.5 text-[11px]"><summary className="cursor-pointer">บันทึก ({rows.length})</summary>{rows.map((r, i) => <div key={i} className="text-slate-600">{r}</div>)}</details>
}

const BODY = { siege: SiegeBody, trail: TrailBody, craft: CraftBody, tourney: TourneyBody, boss: BossBody }
/** hub tile status */
export function campStatus(f, kind, per) {
  const run = f.camps?.[kind]
  if (!run || (kind === 'boss' && run.period !== per)) return f.campLast?.[kind] === per ? 'จบแล้ว รอรอบหน้า' : 'พร้อมเล่น'
  const ds = dayState(run, todayBkk())
  if (ds.over) return kind === 'boss' ? `ปราบแล้ว ${bossState(run).pct}%` : '📦 จบแล้ว รับรางวัล'
  return ds.open ? `❗ ตาวันนี้ (วันที่ ${ds.idx + 1}/${ds.D})` : `เล่นวันนี้แล้ว (${ds.idx + 1}/${ds.D})`
}
// stable wrappers for the hub (inline arrows would remount)
export const SiegePage = (p) => <CampaignScene {...p} kind="siege" />
export const TrailPage = (p) => <CampaignScene {...p} kind="trail" />
export const CraftPage = (p) => <CampaignScene {...p} kind="craft" />
export const TourneyPage = (p) => <CampaignScene {...p} kind="tourney" />
export const BossPage = (p) => <CampaignScene {...p} kind="boss" />
export { runDays, rewardOf, COMMON_OF }

/* ======================= 🎣 fishing ======================= */
import { CASTS, castOf, FISH_BY, FISH, GRADE_TH, COOK_DAY, COOK_PTS, COOK_FIAT, COOK_SUP } from '../lib/fishing'
import { withNpc, npcService } from '../lib/services'
export function FishingScene({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, today = todayBkk(), fi = f.fishing?.day === today ? f.fishing : { n: 0, cooked: 0, pts: f.fishing?.pts || 0 }
  const left = CASTS - fi.n, cast = left > 0 ? castOf(today, fi.n) : null
  const [swing, setSwing] = useState(false), [res, setRes] = useState(null), pos = useRef(0), bar = useRef(null), raf = useRef(0)
  useEffect(() => {
    if (!swing || !cast) return
    const t0 = performance.now()
    const step = (t) => { const x = ((t - t0) / 1000) * 0.7 * cast.speed; const p = 1 - Math.abs((x % 2) - 1); pos.current = p; if (bar.current) bar.current.style.left = `calc(${p * 100}% - 3px)`; raf.current = requestAnimationFrame(step) }
    raf.current = requestAnimationFrame(step); return () => cancelAnimationFrame(raf.current)
  }, [swing, cast?.fish, fi.n])
  const tapAt = useRef(0)
  const tap = () => { cancelAnimationFrame(raf.current); tapAt.current = Date.now(); setSwing(false); const r = rpg.fishCast(pos.current); if (r) setRes(r) }
  const cost = withNpc(COOK_FIAT, 'fisher', rpg.town), off = npcService('fisher', rpg.town)
  const cap = rpg.camp?.cap || 0, sup = f.camp?.sup || 0
  return (
    <div className="space-y-2" data-testid="fishing">
      <Stage bg="map_swamp" h={140} testid="fish-stage">
        <div className="absolute left-[12%] bottom-3"><Actor who="npc_fisher" size={52} /></div>
        <img src="./sprites/dc_koi.png" alt="" width={48} height={48} className="absolute right-[14%] bottom-4" style={{ imageRendering: 'pixelated' }} />
        <Ink className="absolute left-1.5 top-1 text-[11px]">เหลือ {left}/{CASTS} ครั้งวันนี้ · ปลาในข้อง {fi.pts || 0} แต้ม</Ink>
        {cast && <Ink className="absolute right-1.5 top-1 text-[11px]">เงาปลา: {cast.shadow}</Ink>}
        {res && <Float key={fi.n} text={res.pts ? `${FISH_BY[res.fish].icon} ${FISH_BY[res.fish].name} ${GRADE_TH[res.grade]} +${res.pts}` : `${GRADE_TH.miss}… ${FISH_BY[res.fish].name} หนีไป`} color={res.pts ? '#86efac' : '#fda4af'} style={{ left: '50%', top: 40, transform: 'translateX(-50%)' }} />}
      </Stage>
      {cast ? <>
        <div className="relative h-7 border-2 border-slate-900 bg-sky-200" data-testid="fish-line">
          <div className="absolute inset-y-0 bg-emerald-300/80" style={{ left: `${(cast.at - cast.zone / 2) * 100}%`, width: `${cast.zone * 100}%` }} />
          <div className="absolute inset-y-0 bg-emerald-600" style={{ left: `${(cast.at - cast.zone / 4) * 100}%`, width: `${(cast.zone / 2) * 100}%` }} />
          <div ref={bar} className="absolute -inset-y-1 w-1.5 bg-rose-600 border border-slate-900" style={{ left: 0 }} />
        </div>
        {swing ? <button className="px-btn ready w-full justify-center !py-2 text-[14px]" onPointerDown={tap} data-testid="fish-tap">🎣 ตอนนี้!</button>
          : <button className="px-btn w-full justify-center !py-2 text-[13px]" onClick={() => { if (Date.now() - tapAt.current < 500) return; setRes(null); setSwing(true) }} data-testid="fish-cast">🎣 เหวี่ยงเบ็ด</button>}
        <p className="text-[10px] text-slate-500">กดตอนเข็มแดงอยู่ในแถบเขียว · เขียวเข้ม = เป๊ะ (ได้แต้มเต็ม) · เขียวอ่อน = ได้ (แต้ม −1) · ปลาใหญ่แถบแคบและเข็มเร็ว</p>
      </> : <p className="text-[12px] text-center text-slate-500" data-testid="fish-done">วันนี้ตกครบ {CASTS} ครั้งแล้ว กลับมาพรุ่งนี้</p>}
      <div className="px-inner p-2 text-[11px] space-y-1">
        <div>🍲 ทำเสบียงแคมป์: ปลา {COOK_PTS} แต้ม + {cost} FIAT{off ? ` (ชาวประมงลด ${off}%)` : ''} → เสบียง +{COOK_SUP} · วันละ {COOK_DAY} ครั้ง (ทำแล้ว {fi.cooked || 0}) · เสบียงตอนนี้ {sup}/{cap}</div>
        <button className="px-btn w-full justify-center !py-1 text-[12px]" disabled={(fi.cooked || 0) >= COOK_DAY || (fi.pts || 0) < COOK_PTS || sup + COOK_SUP > cap} data-testid="fish-cook" onClick={() => showToast(rpg.cookFish() ? `ได้เสบียงแคมป์ +${COOK_SUP}` : 'ทำไม่ได้')}>ทำเสบียง</button>
        <div className="text-slate-500">เสบียงแคมป์ใช้แทนพลังกายตอนออกล่า (หลังพลังกายของวันนี้) · ปลา: {FISH.map((x) => `${x.icon}${x.name} ${x.pts}`).join(' · ')}</div>
      </div>
    </div>
  )
}

/* ======================= 🏪 merchant skill ======================= */
import { merchantLv, merchantNext, PERKS, MERCHANT_MAX, sellPct, hasShop, SHOP_MAX, SHOP_PCT } from '../lib/merchant'
import { itemPrice } from '../lib/farm'
export function MerchantScene({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm || {}, xp = f.merchant?.xp || 0, lv = merchantLv(xp), nx = merchantNext(xp), today = todayBkk()
  const tro = Object.entries(f.bag || {}).filter(([k, v]) => k.startsWith('t:') && v > 0 && itemPrice(k) > 0).sort((a, b) => itemPrice(b[0]) * Math.min(SHOP_MAX, b[1]) - itemPrice(a[0]) * Math.min(SHOP_MAX, a[1])).slice(0, 8)
  return (
    <div className="space-y-2" data-testid="merchant">
      <Stage bg="ws_cook" h={100}><div className="absolute inset-x-0 bottom-2 flex justify-center gap-4"><Actor who="hero" size={44} /><Actor who="npc_merchant" size={44} face="left" /></div>
        <Ink className="absolute left-1.5 top-1 text-[12px]">ทักษะพ่อค้า Lv {lv}/{MERCHANT_MAX} · ราคาขาย +{sellPct(lv)}%</Ink></Stage>
      <div className="text-[11px]"><div className="flex justify-between"><span>ยอดขายสะสม (XP)</span><b>{xp.toLocaleString()}{nx ? ` / ${nx.need.toLocaleString()}` : ' (เต็ม)'}</b></div>
        <div className="h-2.5 border border-slate-900 bg-white"><div style={{ width: `${nx ? Math.min(100, ((xp - nx.from) / (nx.need - nx.from)) * 100) : 100}%`, height: '100%', background: '#f59e0b' }} /></div></div>
      <div className="space-y-0.5">{PERKS.map((p) => <div key={p.lv} className={`text-[11px] ${lv >= p.lv ? '' : 'text-slate-400'}`}>{lv >= p.lv ? '✅' : '🔒'} Lv{p.lv}: {p.text}</div>)}</div>
      <p className="text-[10px] text-slate-500">ได้ XP จาก FIAT ทุกบาทที่ขายได้: ขายของในกระเป๋า แผงขายอุปกรณ์ คำขอพ่อค้า คาราวานค้าขาย และร้านของตัวเอง</p>
      {hasShop(lv) && <div className="px-inner p-2 space-y-1" data-testid="merchant-shop"><b className="text-[12px]">🏬 ร้านของคุณ {f.merchant?.shopDay === today ? '(วันนี้ขายแล้ว)' : `ขายได้วันละครั้ง ถึง ${SHOP_MAX} ชิ้น +${SHOP_PCT}%`}</b>
        {f.merchant?.shopDay !== today && <div className="grid grid-cols-2 gap-1">{tro.map(([k, v]) => <button key={k} className="px-btn !py-1 text-[10px] justify-start" onClick={() => { const g = rpg.shopSell(k); showToast(g ? `ร้านขายได้ ${g.toLocaleString()} FIAT` : 'ขายไม่ได้') }}>{itemName(k)} ×{Math.min(SHOP_MAX, v)}</button>)}</div>}</div>}
    </div>
  )
}
