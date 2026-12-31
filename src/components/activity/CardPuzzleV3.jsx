/**
 * Card Puzzle V3 board (spec §7, §18.7). Not Crystal Duel: its own cards and frames. Enemy and this turn's intent at
 * the top, hero (and ally) at the left, objective pinned. Build the turn as an ordered queue (tap a card, then a target
 * when there are two enemies); the preview shows what the queue does now — never the solution. Keys: 1–9 card ·
 * Delete remove last · Enter end turn · R rewind · H hint · Esc deselect.
 */
import { En } from '../EnTitle'
import { actFx, floatText, shake, flashEl, motionOn } from '../../lib/juice'
import * as fx from '../../lib/fx'
import { strike, hurt, faint, revive, lunge, cast, hop } from '../../lib/anim'
import { useEffect, useMemo, useState } from 'react'
import { sfx } from '../../lib/sfx'
import * as CP from '../../lib/activities/cardpuzzle'
import { progOf } from '../../lib/activities/progress'
import { MAPS } from '../../lib/farmData'
import { todayBkk } from '../../lib/bkkDate'
import { weekKey } from '../../lib/town'
import { Actor } from '../GameScene'
import { EmoText } from '../px'
import { ActivityShell, HudChip, ActBtn, ResultSheet } from './ActivityShell'
import { UpgradeTree } from './MasteryKit'

const MED = { gold: '🥇', silver: '🥈', bronze: '🥉' }
const MODE_TH = { classic: 'คลาสสิก (ทุกคนได้โจทย์เหมือนกัน)', adventure: 'ผจญภัย (ใช้อัปเกรด)', master: 'มาสเตอร์ (ศัตรูตี +1)', practice: 'ฝึกซ้อม (ไม่ใช้สิทธิ์ ไม่มีรางวัล)' }
const T_COL = { atk: 'bg-rose-100 border-rose-500', block: 'bg-sky-100 border-sky-500', heal: 'bg-emerald-100 border-emerald-500', mark: 'bg-amber-100 border-amber-500', break: 'bg-stone-200 border-stone-600', shatter: 'bg-stone-200 border-stone-600', ally: 'bg-indigo-100 border-indigo-500', energy: 'bg-violet-100 border-violet-500', cleanse: 'bg-teal-100 border-teal-500', regen: 'bg-lime-100 border-lime-600', echo: 'bg-pink-100 border-pink-500' }
const goalTxt = (st) => (['survive'].includes(st.o) ? `ทอง: HP ≥ ${st.g}` : st.o === 'rescue' ? `ทอง: พันธมิตร ≥ ${st.g}` : `ทอง: ภายใน ${st.g} เทิร์น`)

const hintText = (h) => h.level === 1 ? `คำใบ้: ${h.text}` : h.card ? `คำใบ้: ใบถัดไป “${CP.CARDS[h.card].th}”${h.to != null ? ` → เป้า ${h.to + 1}` : ''}${h.medal ? ` (ทางนี้ไปถึง${{ gold: 'ทอง', silver: 'เงิน', bronze: 'ทองแดง' }[h.medal]})` : ''}` : h.cut ? 'คำใบ้: ยังค้นไม่จบในรอบนี้ ลองกดอีกครั้งหลังเล่นอีกใบ' : 'คำใบ้: จากตรงนี้ไม่มีทางชนะแล้ว ลองฝึกจากต้นเทิร์น'
export default function CardPuzzleV3({ rpg, onClose, title = 'Card Puzzle' }) {
  const f = rpg.farm || {}, wk = weekKey(), today = todayBkk()
  const prog = progOf(f.act || {}, 'cp'), wkp = f.act?.week?.cp?.wk === wk ? f.act.week.cp : { xp: 0, tk: 0 }
  const tries = CP.CP_TRIES - (f.cpTries?.day === today ? f.cpTries.n : 0)
  const open = MAPS.map((m) => m.id) // unlock uses the real open maps inside rpg; here: show order/locks by medals and the map list
  const openMaps = rpg.openMapIds ? rpg.openMapIds() : open
  const z = rpg.cpV3State ? rpg.cpV3State() : null
  const [ch, setCh] = useState(1), [pick, setPick] = useState(null), [mode, setMode] = useState('classic'), [lib, setLib] = useState([])
  const [q, setQ] = useState([]), [selCard, setSelCard] = useState(null), [res, setRes] = useState(null), [msg, setMsg] = useState(null)
  const P = CP.setupOf(pick ? CP.STAGE_BY[pick] : CP.STAGES[0], 'adventure', prog.tracks, CP.LIBRARY)
  const fight = z && !z.s.over ? z : null
  const st = fight?.st, s = fight?.s, setup = fight?.setup
  const hand = fight ? [...CP.BASIC, ...st.L, ...setup.lib] : []
  const preview = useMemo(() => (fight && q.length ? CP.playTurn(st, setup, s, q) : null), [fight, q, st, setup, s])
  const energyNow = fight ? Math.max(1, setup.energy + s.nextE - s.curse) : 0, spent = q.reduce((a, x) => a + CP.CARDS[x.c].cost, 0)
  const avail = (c) => { if (!fight) return 'ไม่มีศึก'; const C = CP.CARDS[c]; if (q.some((x) => x.c === c)) return 'อยู่ในคิวแล้ว'; if (!C.basic && s.used.includes(c)) return 'ใช้แล้วในศึกนี้'; if (C.cost > energyNow - spent) return 'พลังไม่พอ'; if (!s.foes.length && ['atk', 'break', 'shatter', 'echo'].includes(C.t)) return 'ด่านนี้โจมตีไม่ได้'; if (C.t === 'ally' && s.ally == null) return 'เฉพาะด่านคุ้มกัน'; return '' }
  const needsTarget = (c) => fight && s.foes.filter((x) => x.hp > 0).length > 1 && ((CP.CARDS[c].t === 'atk' && !CP.CARDS[c].all) || ['break', 'shatter', 'echo'].includes(CP.CARDS[c].t))
  const add = (c, to = 0) => { if (avail(c)) return; if (needsTarget(c) && selCard !== c) { setSelCard(c); return } setQ([...q, { c, to }]); setSelCard(null) }
  const endTurn = () => {
    if (!fight) return; const before = s, plan = q; const r = rpg.cpV3Turn(q); if (!r) return; if (r.bad) { actFx('bad'); setMsg(r.bad); return }
    actFx('resolve'); setQ([]); setMsg(null)
    const t = turnFx(plan, before, r.s)
    if (r.done) setTimeout(() => setRes(r), t)
  }
  // round 5: the turn plays out card by card — the hero strikes, shields, heals; then the foes strike back
  const turnFx = (plan, a, b) => {
    if (!motionOn().full) return 0
    const q1 = (sel) => document.querySelector(`[data-board] ${sel}`), hero = q1('[data-testid=cp-hero] [data-actor]'), foe = (i) => q1(`[data-testid=cp-foe-${i}] [data-actor]`)
    const alive = (a.foes || []).map((x, i) => (x.hp > 0 ? i : -1)).filter((i) => i >= 0), STEP = plan.length > 1 ? 380 : 300
    // the setup and the hit it was for: naming the pair makes a good order feel like a combo
    const PAIR = { mark: 'เข้าจุดอ่อน!', break: 'ทะลุเกราะ!', echo: 'สะท้อนซ้ำ!', shatter: 'แตกกระจาย!', energy: 'พลังล้น!' }, scene = q1('[data-testid=act-scene]')
    let marked = null
    plan.forEach((x, k) => setTimeout(() => {
      const C = CP.CARDS[x.c]; if (!C) return
      // the card itself leaps out of the hand; every next card of the turn hits harder and raises the counter
      if (hero) { const r = hero.getBoundingClientRect(); floatText({ x: r.left + r.width / 2, y: r.top - 6 }, C.th || C.name || '', { color: '#fef3c7', size: 14, dy: 34 }) }
      if (k > 0) { const s = scene?.getBoundingClientRect(); if (s) floatText({ x: s.left + s.width / 2, y: s.top + s.height * 0.32 }, `คอมโบ ×${k + 1}`, { color: ['#fde047', '#fb923c', '#f472b6', '#c084fc'][Math.min(3, k - 1)], size: 22 + k * 5, crit: k > 1 }); fx.ring(hero, { color: '#fde047', r: 40 + k * 22, width: 4 + k * 2 }); if (k > 1) sfx('perfect') }
      if (C.t === 'atk' && marked) { const w = PAIR[marked], f = foe(C.all ? alive[0] : x.to); setTimeout(() => { floatText(f, w, { color: '#fb923c', size: 20, crit: true }); fx.impact(f, { power: 1.8, crit: true, color: '#fb923c' }); flashEl(scene, 'rgba(253,186,116,.35)'); shake(scene, 1.1) }, 170); marked = null } else if (PAIR[C.t]) marked = C.t
      if (C.t === 'atk') { const tg = C.all ? alive : [x.to]; tg.forEach((i, j) => setTimeout(() => strike(hero, foe(i), { who: C.pierce || C.all ? 'mage' : 'hero', power: 0.5 + (C.v || 3) / 5, crit: (C.v || 0) >= 6, onHit: () => hurt(foe(i), { dir: 1, power: 0.5 + (C.v || 3) / 6 }) }), j * 90)) }
      else if (C.t === 'break' || C.t === 'echo') { fx.debris(foe(x.to), { n: 14, colors: ['#94a3b8', '#e2e8f0', '#64748b'], speed: 320 }); fx.ring(foe(x.to), { color: '#e2e8f0', r: 50 }); sfx('clash') }
      else if (C.t === 'mark') { fx.ring(foe(x.to) || foe(alive[0]), { color: '#fb923c', r: 46, flat: 0.4, width: 5, life: 600 }); fx.sparkle(foe(x.to) || foe(alive[0]), { color: '#fb923c', n: 8, spread: 30 }) }
      else if (C.t === 'block') { cast(hero, { color: '#60a5fa' }); fx.ring(hero, { color: '#93c5fd', r: 56, width: 7, life: 520 }) }
      else if (C.t === 'heal' || C.t === 'regen') fx.heal(hero)
      else if (C.t === 'ally') fx.heal(q1('[data-testid=cp-ally]'), { color: '#818cf8' })
      else if (C.t === 'energy') { fx.glow(hero, { color: '#fde047', r: 70, life: 420 }); fx.sparkle(hero, { color: '#fde047', n: 10 }) }
      else if (C.t === 'cleanse') { fx.sparkle(hero, { color: '#ffffff', n: 14 }); fx.rays(hero, { color: '#e0f2fe', r: 120, life: 700 }) }
    }, k * STEP))
    const T = plan.length * STEP + 150
    // defeated foes break apart; survivors strike back
    setTimeout(() => {
      const down = (a.foes || []).filter((x, i) => { const dmg = (x.hp || 0) - Math.max(0, b.foes?.[i]?.hp ?? 0); if (dmg > 0) floatText(foe(i), `−${dmg}`, { color: '#fde047', size: 20 + Math.min(16, dmg), crit: dmg >= 6 }); if (x.hp > 0 && b.foes?.[i]?.hp <= 0) { fx.rays(foe(i), { color: '#fde047', r: 150, n: 12, life: 700 }); faint(foe(i), { dir: 1 }); return true } return false }).length
      if (down) { sfx('kill'); shake(scene, 1.2 + down * 0.4); flashEl(scene, 'rgba(255,255,255,.55)') }
      if (down && (b.foes || []).every((x) => x.hp <= 0)) { const s = scene?.getBoundingClientRect(); if (s) floatText({ x: s.left + s.width / 2, y: s.top + s.height * 0.45 }, plan.length > 2 ? 'FINISH!' : 'ปิดฉาก!', { color: '#fde047', size: 34, crit: true }); hop(hero, { h: 26, n: 2 }) }
      const hitters = (b.foes || []).map((x, i) => (x.hp > 0 ? i : -1)).filter((i) => i >= 0), lost = (a.hp || 0) - (b.hp || 0)
      if (!b.over || lost > 0) hitters.forEach((i, j) => setTimeout(() => lunge(foe(i), hero, { reach: 0.55, trail: '#fca5a5', onHit: () => {
        if (lost > 0) { hurt(hero, { dir: -1, power: 0.6 + lost / 6 }); fx.impact(hero, { power: 0.6 + lost / 6, color: '#f87171' }); if (!j) { floatText(hero, `−${lost}`, { color: '#fca5a5', size: 20 }); shake(q1('[data-testid=act-scene]'), 0.8) } }
        else fx.ring(hero, { color: '#93c5fd', r: 50, width: 6 })
      } }), 260 + j * 160))
    }, T)
    return T + 900
  }
  useEffect(() => { document.querySelectorAll('[data-board] [data-testid^=cp-foe-] [data-actor]').forEach((e) => { if (!e.closest('.opacity-40')) revive(e) }) }, [fight?.x?.turns?.length, st?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const start = (m) => { const r = rpg.cpV3Start(m === 'weekly' ? null : pick, m, lib); if (r) { actFx('start'); setQ([]); setRes(null) } }
  const keys = {
    ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`Digit${i + 1}`, () => hand[i] && add(hand[i])])),
    Delete: () => setQ(q.slice(0, -1)), Backspace: () => setQ(q.slice(0, -1)),
    Enter: () => (fight ? endTurn() : null),
    KeyR: () => fight && setup.rewind > fight.x.rewinds && fight.x.turns.length && rpg.cpV3Rewind() && setQ([]),
    KeyH: () => { if (!fight) return; const h = rpg.cpV3Hint(); if (h) setMsg(hintText(h)) },
  }
  const intent = fight ? CP.intentOf(st, s, setup) : null

  /* ---------------- scene ---------------- */
  const big = typeof window !== 'undefined' && window.innerWidth >= 900 && window.innerHeight >= 600
  const show = preview && !preview.bad ? preview : s
  const scene = fight ? (
    <div className="absolute inset-0 pt-8">
      <div className="absolute left-[4%] bottom-[10%] flex flex-col items-center" data-testid="cp-hero">
        <div className="text-[11px] font-black text-white bg-black/60 rounded px-1 mb-0.5">❤️ {s.hp}{preview && !preview.bad && preview.hp !== s.hp ? ` → ${Math.max(0, preview.hp)}` : ''}{s.curse ? ` · 🕯️${s.curse}` : ''}</div>
        <Actor who="hero" size={big ? 104 : 64} />
        {s.ally != null && <div className="text-[11px] font-black text-white bg-indigo-700/80 rounded px-1 mt-0.5" data-testid="cp-ally">🤝 พันธมิตร {s.ally}</div>}
      </div>
      <div className="absolute right-[3%] bottom-[10%] flex gap-2 items-end">
        {s.foes.length ? s.foes.map((x, i) => { const sh = show.foes?.[i] || x; return <button key={i} type="button" onClick={() => selCard && add(selCard, i)} className={`flex flex-col items-center rounded-lg ${selCard && x.hp > 0 ? 'ring-2 ring-amber-400 gb-pulse' : ''} ${x.hp <= 0 ? 'opacity-40' : ''}`} data-testid={`cp-foe-${i}`} aria-label={`ศัตรู ${i + 1} HP ${x.hp}`}>
          <span className="text-[11px] font-black text-white bg-black/60 rounded px-1">HP {Math.max(0, x.hp)}{sh.hp !== x.hp ? ` → ${Math.max(0, sh.hp)}` : ''}{x.arm ? ` · 🛡${x.arm}${sh.arm !== x.arm ? `→${sh.arm}` : ''}` : ''}</span>
          <Actor who={`mon:${st.foes ? st.foes[i].foe || st.foe : st.foe}`} size={(s.foes.length > 1 ? 56 : 76) * (big ? 1.6 : 1)} face="left" />
        </button> }) : <div className="text-[13px] font-bold text-white bg-black/60 rounded px-2 py-1">🌪️ ภัยที่ล้มไม่ได้</div>}
      </div>
      {s.mark > 0 && <div className="absolute right-[3%] top-9 text-[12px] font-black bg-amber-400 rounded px-1">🎯 เครื่องหมาย {s.mark}</div>}
      <div className="absolute left-1/2 top-9 -translate-x-1/2 bg-white/95 border-2 border-slate-900 rounded px-2 py-0.5 text-[12px] font-bold whitespace-nowrap" data-testid="cp-intent">⚔️ จะตี {intent.hits.join(' + ')}{intent.ally != null ? ` · พันธมิตรโดน ${intent.ally}` : ''}{intent.curse ? ` · คำสาป +${intent.curse}` : ''}</div>
    </div>) : <div className="absolute inset-0 grid place-items-center"><span className="bg-black/60 text-white rounded px-3 py-2 text-[15px] font-bold">🃏 เลือกด่านแล้วเริ่ม</span></div>
  const hud = fight && <>
    <HudChip icon="⏱️" title="เทิร์น" value={`${s.t + 1}/${st.lim}`} testid="cp-turn" />
    <HudChip icon="⚡" title="พลัง" value={`${energyNow - spent}/${energyNow}`} tone="mana" testid="cp-energy" />
    <HudChip icon={CP.OBJ[st.o].icon} title="เป้าหมาย" value={CP.OBJ[st.o].th.split(':')[0]} tone="good" />
  </>

  /* ---------------- panel ---------------- */
  const card = (c, i) => { const C = CP.CARDS[c], w = avail(c), inQ = q.findIndex((x) => x.c === c)
    return <button key={c} type="button" disabled={!!w && inQ < 0} onClick={() => (inQ >= 0 ? setQ(q.filter((x) => x.c !== c)) : add(c))} title={w || undefined} data-testid={`cp-card-${c}`}
      className={`relative rounded-lg border-2 p-1 text-left min-h-[64px] ${T_COL[C.t]} ${selCard === c ? 'ring-2 ring-amber-500' : ''} ${w && inQ < 0 ? 'opacity-45' : ''}`}>
      <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-black grid place-items-center">{C.cost}</span>
      {inQ >= 0 && <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-amber-500 text-[#2b1a08] text-[11px] font-black grid place-items-center">{inQ + 1}</span>}
      <b className="block text-[12px] leading-tight pl-3">{C.th}</b><span className="block text-[10px] leading-tight">{CP.cardText(c)}</span>
      <span className="block text-[9px] text-slate-600">{C.basic ? 'พื้นฐาน · ทุกเทิร์น' : C.lib ? 'คลังการ์ด · ครั้งเดียว' : 'ยืม · ครั้งเดียว'}{w && inQ < 0 ? ` · ${w}` : ''} <kbd className="hidden md:inline font-mono">{i + 1}</kbd></span></button> }
  const fightPanel = fight && <div className="space-y-2">
    <div className="px-inner p-2 text-[12px]" data-testid="cp-obj"><b className="text-[13px]">{CP.OBJ[st.o].icon} {CP.OBJ[st.o].th}</b><div>{goalTxt(st)} · {MODE_TH[fight.x.mode]}{fight.x.weekly ? ' · ปริศนาประจำสัปดาห์' : ''}</div></div>
    {selCard && <div className="text-[12px] font-bold text-amber-800">เลือกเป้าหมายของ “{CP.CARDS[selCard].th}” (แตะศัตรู)</div>}
    <div className="grid grid-cols-3 sm:grid-cols-3 gap-1.5" data-testid="cp-hand">{hand.map(card)}</div>
    <div className="px-inner p-1.5 text-[12px]" data-testid="cp-queue"><b>Turn Order:</b> {q.length ? q.map((x, i) => <span key={i} className="inline-flex items-center gap-0.5 mx-0.5 bg-white border border-slate-500 rounded px-1">{i + 1}. {CP.CARDS[x.c].th}{s.foes.length > 1 && (CP.CARDS[x.c].t === 'atk' || CP.CARDS[x.c].t === 'break') ? `→${x.to + 1}` : ''}
      <button type="button" aria-label="เลื่อนขึ้น" className="px-1" onClick={() => { if (!i) return; const n2 = [...q]; [n2[i - 1], n2[i]] = [n2[i], n2[i - 1]]; setQ(n2) }}>▲</button><button type="button" aria-label="ลบ" className="px-1" onClick={() => setQ(q.filter((_, j) => j !== i))}>✕</button></span>) : 'ยังไม่มี (จบเทิร์นเลยก็ได้)'}
      {preview?.bad && <div className="text-rose-700">{preview.bad}</div>}{preview && !preview.bad && preview.over && <div className="font-bold">{preview.win ? '✅ ลำดับนี้ชนะ' : `❌ ${preview.why}`}</div>}</div>
    {msg && <div className="text-[12px] text-amber-800 font-bold" data-testid="cp-msg">{msg}</div>}
    <div className="grid grid-cols-3 gap-1"><ActBtn onClick={() => setQ([])} testid="cp-clear">ล้างแผน</ActBtn><ActBtn onClick={() => { if (rpg.cpV3Rewind()) setQ([]) }} disabled={!(setup.rewind > fight.x.rewinds && fight.x.turns.length)} why={setup.rewind ? 'ย้อนครบแล้ว/ยังไม่มีเทิร์น' : 'ต้องอัปเกรดย้อนเวลา (ไม่ใช้ในคลาสสิก)'} kbd="R" testid="cp-rewind">↩️ ย้อน ({Math.max(0, setup.rewind - fight.x.rewinds)})</ActBtn><ActBtn onClick={keys.KeyH} disabled={fight.x.hints >= setup.hints} why="ใช้คำใบ้ครบแล้ว" kbd="H" testid="cp-hint">💡 คำใบ้ ({setup.hints - fight.x.hints})</ActBtn></div>
    <ActBtn onClick={() => { const r = rpg.cpV3GiveUp(); if (r && !r.left) setRes(r) }} testid="cp-giveup">{fight?.x.turns.length ? 'ยอมแพ้ (ไม่ได้รางวัล)' : 'ออก (ไม่เสียสิทธิ์)'}</ActBtn>
  </div>
  const stages = CP.STAGES.filter((x) => x.ch === ch)
  const chTh = (c) => (c <= 8 ? MAPS[c - 1].name : CP.NEW_CHAPTERS[c - 9].th)
  const selectPanel = !fight && <div className="space-y-2">
    <div className="text-[12px]">สิทธิ์เล่นวันนี้ {tries}/{CP.CP_TRIES} (ฝึกซ้อมไม่ใช้สิทธิ์) · เหรียญจ่ายตั๋วเฉพาะส่วนที่ดีขึ้น</div>
    <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="บท">{Array.from({ length: CP.CHAPTERS }, (_, i) => i + 1).map((c) => <button key={c} type="button" role="tab" aria-selected={ch === c} className={`px-tab shrink-0 min-h-[40px] !text-[12px] ${ch === c ? 'on' : ''}`} onClick={() => setCh(c)} data-testid={`cp-ch-${c}`}>บท {c}</button>)}</div>
    <b className="text-[13px]">{chTh(ch)}</b>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">{stages.map((x) => { const lk = !CP.unlocked(x.id, f.cpuz || {}, openMaps); return <button key={x.id} type="button" disabled={lk} onClick={() => setPick(x.id)} data-testid={`cp-st-${x.id}`} className={`px-btn !flex-row !justify-start gap-2 min-h-[52px] text-left ${pick === x.id ? 'ring-2 ring-amber-500' : ''}`}>
      <Actor who={`mon:${x.foe}`} size={30} face="left" /><span className="text-[12px] leading-tight"><b>Stage {x.k + 1} {CP.OBJ[x.o].icon}</b> {f.cpuz?.[x.id] ? MED[f.cpuz[x.id]] : ''}{lk ? ' 🔒' : ''}<br />{CP.OBJ[x.o].th.split(':')[0]} · {goalTxt(x)}</span></button> })}</div>
    {pick && <><b className="text-[13px]">Mode</b><div className="grid grid-cols-2 gap-1" role="radiogroup">{Object.entries(MODE_TH).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={mode === k} className={`px-tab min-h-[44px] !text-[11px] ${mode === k ? 'on' : ''}`} onClick={() => setMode(k)} data-testid={`cp-mode-${k}`}>{l}</button>)}</div>
      {(mode === 'adventure' || mode === 'master') && P.lib.length > 0 && <div><b className="text-[12px]">Cards (เลือกได้ {P.lib.length})</b><div className="grid grid-cols-3 gap-1">{CP.LIBRARY.map((c) => <button key={c} type="button" className={`px-tab !text-[11px] min-h-[40px] ${lib.includes(c) ? 'on' : ''}`} onClick={() => setLib(lib.includes(c) ? lib.filter((x) => x !== c) : [...lib, c].slice(-P.lib.length))}>{CP.CARDS[c].th}</button>)}</div></div>}</>}
    <ActBtn onClick={() => start('weekly')} disabled={tries <= 0} why="สิทธิ์วันนี้หมดแล้ว" testid="cp-weekly">🗓️ ปริศนาประจำสัปดาห์ {f.cpWeekly?.week === wk ? MED[f.cpWeekly.medal] : ''}</ActBtn>
  </div>
  const panel = <div className="space-y-2 text-[14px]">{fightPanel}{selectPanel}</div>
  const primary = fight ? <ActBtn primary size="lg" onClick={endTurn} kbd="Enter" testid="cp-end">END TURN ({q.length} ใบ)</ActBtn>
    : <ActBtn primary size="lg" disabled={!pick || (mode !== 'practice' && tries <= 0)} why={!pick ? 'เลือกด่านก่อน' : 'สิทธิ์วันนี้หมดแล้ว'} onClick={() => start(mode)} testid="cp-start">🃏 เริ่มด่าน</ActBtn>
  const tree = <UpgradeTree game="cp" prog={prog} week={wkp} activeRun={!!fight} onUpgrade={(t) => rpg.actUpgradeTrack('cp', t)} />
  const book = <div className="space-y-1" data-testid="cp-book"><b><En t="Medals" th="เหรียญทั้ง 60 ด่าน" /> </b>{Array.from({ length: CP.CHAPTERS }, (_, i) => i + 1).map((c) => <div key={c} className="text-[12px]">บท {c} {chTh(c)}: {CP.STAGES.filter((x) => x.ch === c).map((x) => (f.cpuz?.[x.id] ? MED[f.cpuz[x.id]] : '▫️')).join(' ')}</div>)}</div>
  const howto = <div className="space-y-1.5 text-[14px]"><b>How to Play</b><ol className="list-decimal pl-5 space-y-1"><li>การ์ดพื้นฐาน 3 ใบใช้ได้ทุกเทิร์น การ์ดยืม 3 ใบใช้ได้ครั้งเดียวทั้งศึก พลังเทิร์นละ 3</li><li>จัดลำดับการ์ดในเทิร์น ลำดับมีผล (เช่น ใส่เครื่องหมายก่อนโจมตี ทำลายเกราะก่อนฟัน)</li><li>ศัตรูบอกล่วงหน้าว่าจะตีเท่าไร ไม่มีการสุ่ม</li><li>คลาสสิกใช้อัปเกรดไม่ได้ ส่วนผจญภัยและมาสเตอร์ใช้ได้ เหรียญคลาสสิกกับผจญภัยใช้ร่วมกัน</li><li>ทุกด่านทำเหรียญทองได้จริงในโหมดคลาสสิก</li></ol></div>
  return (
    <ActivityShell id="cp" title={title} status={fight ? `${chTh(st.ch)} · ด่าน ${st.k + 1}` : `สิทธิ์ ${tries}/${CP.CP_TRIES}`} onClose={() => { rpg.cpV3Leave?.(); onClose?.() }} bg={fight ? `bt_${Math.min(4, Math.max(1, Math.ceil(st.ch / 3)))}` : 'st_cards'} hud={hud} keys={keys}
      onCancel={() => { if (selCard) { setSelCard(null); return true } if (q.length) { setQ([]); return true } return false }}
      shortcuts={[['1–9', 'เลือกการ์ด'], ['Delete', 'ลบใบสุดท้าย'], ['Enter', 'จบเทิร์น'], ['R', 'ย้อนเทิร์น'], ['H', 'คำใบ้']]}
      scene={scene} panel={panel} primary={primary} tabs={{ upgrade: tree, collection: book, howto }}
      overlay={res && <ResultSheet outcome={res.medal ? 'win' : 'fail'} medal={res.medal} title={res.medal ? `ผ่านด่าน · ${MED[res.medal]}` : 'ยังไม่ผ่าน'}
        why={[res.s?.why || (res.medal ? 'ทำเป้าหมายสำเร็จ' : ''), `เทิร์น ${res.s?.t} · HP ${res.s?.hp}${res.s?.ally != null ? ` · พันธมิตร ${res.s.ally}` : ''}`].filter(Boolean)}
        reward={[res.newBest ? `🎟️ ตั๋ว +${res.added} (เหรียญดีขึ้น)` : 'ไม่มีรางวัลเพิ่ม (เหรียญไม่ดีขึ้น/ฝึกซ้อม)']}
        progress={res.xp ? { xp: res.xp, tk: res.tk, over: res.xpOver, levelUp: res.levelUp } : undefined} actions={[{ label: 'OK', primary: true, onClick: () => setRes(null), testid: 'cp-ok' }]} />} />)
}
