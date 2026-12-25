/**
 * Monthly Raid V3 board (spec §5, §18.5). The arena of the boss's own map; the party stands 2×2 on the left, the boss
 * on the right with a persistent intent bubble (true telegraph). Queue up to 3 ordered actions; the panel shows the
 * exact expected damage with every multiplier before you commit (one raid a Bangkok day).
 * Keys: 1–9,0 add the numbered action · Delete removes the last · Enter starts the raid · Space skips playback.
 */
import { En } from '../EnTitle'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as BV from '../../lib/activities/boss'
import { progOf, contentRank } from '../../lib/activities/progress'
import { MON_BY_ID, MAP_BY_ID } from '../../lib/farm'
import { weekKey } from '../../lib/town'
import { todayBkk } from '../../lib/bkkDate'
import { Actor } from '../GameScene'
import { EmoText } from '../px'
import { ActivityShell, HudChip, ActBtn, ResultSheet } from './ActivityShell'
import { UpgradeTree } from './MasteryKit'
import { useMotionPref, dur } from './motion'
import { sfx } from '../../lib/sfx'
import { shake, flashEl, banner } from '../../lib/juice'
import * as fx from '../../lib/fx'
import { strike, hurt, faint, revive, lunge, cast } from '../../lib/anim'
import ArcadePlay from '../arcade/Play'

const ORDER = BV.ACTION_IDS // 1..9,0
const KEY = (i) => `Digit${(i + 1) % 10}`
const PH_TINT = { 1: undefined, 2: 'saturate(1.1) hue-rotate(-12deg)', 3: 'saturate(1.3) hue-rotate(-30deg) brightness(.9)' }

export default function BossV3({ rpg, onClose, title = 'Monthly Boss' }) {
  const f = rpg.farm || {}, bs = f.act?.runs?.boss || null, month = todayBkk().slice(0, 7), d = Number(todayBkk().slice(8, 10)) - 1
  const live = bs && bs.month === month ? bs : null
  const prog = progOf(f.act || {}, 'boss'), wk = weekKey(), wkp = f.act?.week?.boss?.wk === wk ? f.act.week.boss : { xp: 0, tk: 0 }
  const v1 = f.camps?.boss && f.camps.boss.period === month
  const run = live?.run || BV.newRaid({ month, boss: null })
  const mr = contentRank(prog.masteryByContent?.[run.profile] || 0)
  const st = live ? BV.state(run, live.actions, d, mr) : BV.startState()
  const gear = BV.gearOf(prog.tracks), P = BV.PROF_BY[run.profile]
  const doneToday = !!live?.actions.some((a) => a.d === d), cleared = st.hp <= 0
  const [mode, setMode] = useState('standard')
  const base = BV.baseOf(rpg.power, run.bossPower, BV.floorOf(live ? run : { mode }))
  const [sug, setSug] = useState(null)
  const [q, setQ] = useState([]), [anim, setAnim] = useState(null), [res, setRes] = useState(null)
  const [pref] = useMotionPref(), timers = useRef([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const why = BV.queueWhy(q, gear, st)
  const pv = useMemo(() => (live && !doneToday && !cleared && q.length && !why ? BV.raid(run, st, d, q, base, gear, mr).out : null), [live, doneToday, cleared, q, why, run, st, d, base, gear, mr])
  const ph = BV.phaseOf(st.hp), stance = BV.stanceOf(run, d, ph), fc = BV.forecast(run, d, st, gear.tome)
  const mp = BV.mpOf(gear, st), mpUsed = q.reduce((a, x) => a + BV.ACTIONS[x].mp, 0)
  const lastOut = st.days.at(-1)
  const bossId = run.boss || null, boss = bossId ? MON_BY_ID[bossId] : null
  const tier = boss ? MAP_BY_ID[boss.map]?.tier || 1 : 1, bt = tier >= 7 ? 'st_lair' : `bt_${Math.min(4, Math.max(1, Math.ceil(tier / 2)))}`

  const look = { boss: boss?.id, bg: bt }
  const add = (a) => { if (!live || doneToday || cleared || anim) return; if (q.includes(a)) { sfx('close'); setQ(q.filter((x) => x !== a)); return } const nq = [...q, a]; if (!BV.queueWhy(nq, gear, st)) { sfx('place'); setQ(nq) } else sfx('error') }
  const move = (i, dir) => { const j = i + dir; if (j < 0 || j >= q.length) return; const nq = [...q]; [nq[i], nq[j]] = [nq[j], nq[i]]; setQ(nq) }
  // the day's raid is fought by hand first (lib/play/brawl.js); how well it went adds damage, skipping adds none
  const [fight, setFight] = useState(false)
  const go = () => { if (!q.length || why || fight || anim) return; sfx('open'); setFight(true) }
  const land = (sk = 0) => {
    setFight(false)
    if (!q.length || why) return
    const r = rpg.bossV3Raid(q, sk); if (!r) return
    setQ([]); timers.current.forEach(clearTimeout); timers.current = []
    const per = dur('spell', pref)
    if (!per) { setRes(r); return }
    r.out.steps.forEach((s, i) => timers.current.push(setTimeout(() => { setAnim({ r, i, step: 'act' }); fxAct(s) }, i * (per + 80))))
    const tEnd = r.out.steps.length * (per + 80)
    timers.current.push(setTimeout(() => { setAnim({ r, i: -1, step: 'dmg' }); fxDmg(r.out, r) }, tEnd))
    timers.current.push(setTimeout(() => { setAnim({ r, i: -1, step: 'react' }); fxReact(r.out) }, tEnd + dur('result', pref)))
    timers.current.push(setTimeout(() => { setAnim(null); setRes(r) }, tEnd + dur('result', pref) + 700))
  }
  // juice: every queued action has its own sound and spark on the boss; the total lands with a shake, a Break rumbles
  const bossEl = () => document.querySelector('[data-board] [data-testid=bs-boss]'), sceneEl = () => document.querySelector('[data-board] [data-testid=act-scene]')
  const memEl = (m) => document.querySelector(`[data-board] [data-mem=${m}]`)
  const fxAct = (s) => {
    const A = BV.ACTIONS[s.a] || {}, m = A.m, me = memEl(m)
    const atk = (A.raw || 0) > 0 || A.br
    sfx(!atk ? (m === 'healer' ? 'heal' : 'shield') : m === 'knight' ? 'slash' : m === 'mage' ? 'magic' : m === 'ranger' ? 'whoosh' : 'hit')
    if (s.combo?.length) setTimeout(() => { sfx('perfect'); fx.rays(me, { color: '#fde047', r: 120, n: 10, life: 700 }) }, 120)
    if (atk) strike(me, bossEl(), { who: m, power: 0.6 + (A.raw || 1) * 0.15, onHit: () => { shake(bossEl(), 0.4); hurt(bossEl(), { dir: 1, power: 0.5 }) } })
    else if (m === 'healer') { cast(me, { color: '#4ade80' }); ['knight', 'mage', 'ranger', 'healer'].forEach((x, i) => setTimeout(() => fx.heal(memEl(x)), 120 + i * 60)) }
    else { cast(me, { color: '#60a5fa' }); ['knight', 'mage', 'ranger', 'healer'].forEach((x) => fx.ring(memEl(x), { color: '#93c5fd', r: 40, width: 5, life: 520 })) }
  }
  const fxDmg = (o, r) => {
    const b = bossEl()
    sfx(o.exposed ? 'crit' : 'hit'); shake(sceneEl(), o.exposed ? 1.8 : 1); flashEl(sceneEl(), o.exposed ? 'rgba(253,224,71,.45)' : 'rgba(255,255,255,.35)')
    fx.impact(b, { power: o.exposed ? 2.4 : 1.5, crit: o.exposed, color: '#fb923c' }); hurt(b, { dir: 1, power: o.exposed ? 2 : 1.3 })
    if (o.exposed) { setTimeout(() => sfx('rumble'), 140); banner('BREAK!', { tone: 'purple', sub: 'BREAK! ×1.3', ms: 1000, y: 0.3 }); fx.debris(b, { n: 26, colors: ['#e9d5ff', '#c084fc', '#ffffff', '#a5f3fc'], speed: 420, size: 5 }) }
    const before = o.before ?? 100, after = o.hp ?? r?.st?.hp ?? before
    const crossed = [70, 30].find((x) => before > x && after <= x)
    if (after <= 0) setTimeout(() => { sfx('kill'); faint(b, { dir: 1 }); banner('BOSS DEFEATED!', { tone: 'gold', sound: 'win', y: 0.3 }) }, 420)
    else if (crossed) setTimeout(() => banner(`PHASE ${crossed === 70 ? 2 : 3}!`, { tone: 'red', sub: 'บอสเปลี่ยนท่าที', sound: 'roar', y: 0.3 }), 500)
  }
  const fxReact = (o) => {
    const b = bossEl()
    if (o.regen > 0) { sfx('heal'); fx.heal(b, { n: 16 }); return }
    sfx('roar'); shake(b, 0.8)
    // the boss lunges at the party: a red shock wave, the party flinches (no number changes here)
    const front = memEl('knight')
    lunge(b, front, { reach: 0.35, ms: 420, trail: '#f87171', onHit: () => { fx.ring(front, { color: '#f87171', r: 90, width: 6 }); ['knight', 'mage', 'ranger', 'healer'].forEach((x, i) => setTimeout(() => hurt(memEl(x), { dir: -1, power: 0.6 }), i * 40)) } })
  }
  useEffect(() => { if (!anim) revive(bossEl()) }, [anim]) // eslint-disable-line react-hooks/exhaustive-deps
  const skip = () => { if (!anim) return; timers.current.forEach(clearTimeout); const r = anim.r; setAnim(null); setRes(r) }
  const keys = {
    ...Object.fromEntries(ORDER.map((a, i) => [KEY(i), () => add(a)])),
    Delete: () => setQ(q.slice(0, -1)), Backspace: () => setQ(q.slice(0, -1)),
    Enter: () => (anim ? skip() : !live && !v1 ? rpg.bossV3Start(mode) : go()),
    Space: () => skip(),
  }
  const hpShow = anim ? (anim.step === 'act' ? anim.r.out.before : anim.r.st.hp) : st.hp
  const acting = anim?.step === 'act' ? BV.ACTIONS[anim.r.out.steps[anim.i].a] : null

  /* ---------------- scene ---------------- */
  const party = ['knight', 'mage', 'ranger', 'healer']
  const small = typeof window !== 'undefined' && (window.innerWidth < 700 || window.innerHeight < 500), bossSz = small ? 110 : 220, memSz = small ? 52 : 96
  const scene = (
    <div className="absolute inset-0" style={{ filter: PH_TINT[ph] }}>
      <div className="absolute inset-x-2 top-9 z-10" data-testid="bs-hpbar">
        <div className="relative h-4 bg-slate-900/80 border-2 border-slate-900 rounded overflow-hidden">
          <div className="hp-lag" style={{ width: `${hpShow}%` }} />
          <div className="absolute inset-y-0 left-0 bg-rose-500 transition-all" style={{ width: `${hpShow}%`, transitionDuration: `${dur('result', pref)}ms` }} />
          {[30, 70].map((x) => <i key={x} className="absolute inset-y-0 w-0.5 bg-white/80" style={{ left: `${x}%` }} />)}
          <span className="absolute inset-0 text-center text-[11px] font-black text-white leading-[14px]" style={{ textShadow: '1px 1px 0 #000' }}>{boss?.name || 'BOSS'} {hpShow}/100 · Phase {ph}</span>
        </div>
        <div className="flex gap-0.5 mt-1" aria-label={`Break ${st.brk}/6`}>{Array.from({ length: 6 }, (_, i) => <i key={i} className={`h-2 flex-1 rounded-sm border border-slate-900 ${i < Math.floor(st.brk) ? 'bg-amber-400' : i < st.brk ? 'bg-amber-200' : 'bg-slate-700/70'}`} />)}<span className="text-[10px] font-bold text-white bg-black/60 rounded px-1 ml-1">Break</span></div>
      </div>
      <div className="absolute left-[4%] bottom-[14%] grid grid-cols-2 gap-x-1" aria-label="ปาร์ตี้">
        {party.map((m) => <div key={m} data-mem={m}><Actor who={BV.MEMBER_SPRITE[m]} size={memSz} act={acting?.m === m ? 'atk' : 'idle'} /></div>)}
      </div>
      {boss && <div className="absolute right-[5%] bottom-[12%]" data-testid="bs-boss"><Actor who={`mon:${boss.id}`} size={bossSz} face="left" /></div>}
      <div className="absolute right-[4%] top-[34%] bg-white/95 border-2 border-slate-900 rounded-lg px-2 py-1 text-[13px] font-bold max-w-[48%]" data-testid="bs-intent">
        <EmoText text={BV.STANCE[stance].icon} size={14} /> {BV.STANCE[stance].th}<span className="block text-[11px] font-normal">{BV.STANCE[stance].tip}</span></div>
      {anim?.step === 'act' && <div key={anim.i} className="absolute left-1/2 top-[45%] -translate-x-1/2 text-[20px] font-black text-white whitespace-nowrap" style={{ textShadow: '2px 2px 0 #000' }}><span className="act-float">{acting.icon} {acting.th}{anim.r.out.steps[anim.i].combo.length ? ` · ${anim.r.out.steps[anim.i].combo.join(' ')}` : ''}</span></div>}
      {anim?.step === 'dmg' && <div className="absolute z-20 right-[18%] top-[40%] text-[30px] font-black text-amber-300" style={{ textShadow: '2px 2px 0 #000' }} data-testid="bs-dmg"><span className="act-float">−{anim.r.out.dmg}{anim.r.out.exposed ? ' BREAK!' : ''}</span></div>}
      {anim?.step === 'react' && anim.r.out.regen > 0 && <div className="absolute right-[18%] top-[40%] text-[20px] font-black text-emerald-300"><span className="act-float">+{anim.r.out.regen}</span></div>}
    </div>)
  const hud = live && <>
    <HudChip icon="💧" label="Mana" value={`${mp - mpUsed}/${mp}`} tone="mana" testid="bs-mp" />
    <HudChip icon="😮‍💨" label="Fatigue" value={`${st.fatigue}/3`} tone={st.fatigue >= 2 ? 'bad' : st.fatigue ? 'warn' : 'plain'} testid="bs-fat" />
    {st.charge > 0 && <HudChip icon="✨" label="Charge" value={`×${st.charge}`} tone="good" />}
    {st.poison > 0 && <HudChip icon="☠️" label="Poison" value={st.poison} tone="bad" />}
  </>

  /* ---------------- panel ---------------- */
  const queue = live && !doneToday && !cleared && (
    <div className="px-inner p-2 space-y-1" data-testid="bs-queue"><div className="flex items-center gap-1"><b className="text-[13px] flex-1">Move Queue ({q.length}/3) · ทำตามลำดับ</b><button type="button" className="px-tab min-h-[36px] !text-[12px]" data-testid="bs-suggest" onClick={() => { const g = BV.suggestQueue(run, st, d, gear); setSug(g); if (!q.length) setQ(g.list) }}>💡 ลองจัดคิว</button></div>
      {sug && <div className="text-[11px] bg-sky-50 border border-sky-300 p-1.5 space-y-0.5" data-testid="bs-suggest-why">{sug.list.map((a, i) => <div key={a}>{i + 1}. {BV.ACTIONS[a].icon} {BV.ACTIONS[a].th} — {sug.why[i]}</div>)}<div>มานาเหลือ {sug.mpLeft}{sug.warn ? ` · ⚠ ${sug.warn}` : ''}</div>{q.length > 0 && JSON.stringify(q) !== JSON.stringify(sug.list) && <div className="flex gap-1"><button type="button" className="px-tab min-h-[32px] !text-[11px]" onClick={() => { setQ(sug.list); setSug(null) }}>ใช้คิวนี้แทน</button><button type="button" className="px-tab min-h-[32px] !text-[11px]" onClick={() => setSug(null)}>ไม่ใช้</button></div>}</div>}
      <div className="grid grid-cols-3 gap-1">{[0, 1, 2].map((i) => { const a = q[i]; return a ? <div key={i} className="rounded border-2 border-slate-900 bg-amber-100 p-1 text-[12px] text-center" data-testid={`bs-q-${i}`}>
        <b>{i + 1}. {BV.ACTIONS[a].icon} {BV.ACTIONS[a].th}</b>{pv?.steps[i]?.combo.length ? <span className="block text-[10px] text-emerald-700">{pv.steps[i].combo.join(' ')}</span> : null}
        <span className="flex justify-center gap-0.5 mt-0.5"><button type="button" className="px-tab !min-h-[32px] !px-1.5 !text-[12px]" onClick={() => move(i, -1)} aria-label="เลื่อนขึ้น">◀</button><button type="button" className="px-tab !min-h-[32px] !px-1.5 !text-[12px]" onClick={() => setQ(q.filter((_, j) => j !== i))} aria-label="ลบ">✕</button><button type="button" className="px-tab !min-h-[32px] !px-1.5 !text-[12px]" onClick={() => move(i, 1)} aria-label="เลื่อนลง">▶</button></span></div>
        : <div key={i} className="rounded border-2 border-dashed border-slate-400 p-1 text-[12px] text-center text-slate-500 grid place-items-center min-h-[52px]">ว่าง</div> })}</div>
      {pv && <div className="text-[12px]" data-testid="bs-preview">คาดดาเมจ <b className="text-[15px]">{pv.dmg}</b> = ฐาน {pv.base} × ท่ารวม {pv.rawSum} × ท่าทีบอส {pv.sm}{pv.fatMult < 1 ? ` × ล้า ${pv.fatMult}` : ''}{pv.exposed ? ' × Break 1.3' : ''}{pv.chargeMult > 1 ? ` × ชาร์จ ${pv.chargeMult}` : ''}{pv.poisonMult < 1 ? ` × พิษ ${pv.poisonMult.toFixed(2)}` : ''}{pv.phantom < 1 ? ' × เงา 0.8' : ''}{pv.weapon > 1 ? ` × อาวุธ ${pv.weapon.toFixed(2)}` : ''} (เพดาน {gear.cap}) · หลังจบ ล้า {pv.fatigue} · Break {pv.brk}</div>}
    </div>)
  const grid = live && !doneToday && !cleared && (
    <div className="grid grid-cols-2 gap-1.5" data-testid="bs-actions">{ORDER.map((a, i) => { const A = BV.ACTIONS[a], inQ = q.includes(a), w2 = inQ ? '' : BV.queueWhy([...q, a], gear, st)
      return <button key={a} type="button" disabled={!!w2 && !inQ} onClick={() => add(a)} data-testid={`bs-act-${a}`} title={w2 || undefined}
        className={`px-btn !flex-col !gap-0 min-h-[56px] ${inQ ? 'ring-2 ring-amber-500' : ''}`}>
        <span className="text-[13px] font-bold"><EmoText text={A.icon} size={14} /> {A.th} {A.mp ? `· ${A.mp}💧` : ''} <kbd className="hidden md:inline text-[10px] font-mono bg-white/70 border border-slate-400 rounded px-1">{(i + 1) % 10}</kbd></span>
        <span className="text-[10px] leading-tight">{BV.MEMBERS[A.m]} · {w2 || A.what}</span></button> })}</div>)
  const info = (
    <div className="px-inner p-2 text-[13px] space-y-0.5" data-testid="bs-info">
      <div><b className="text-[15px]">{boss?.name || 'บอสของเดือน'}</b> · ฉายา <b>{P.th}</b></div>
      <div className="text-[12px] text-slate-700">{P.rule}</div>
      <div className="text-[12px]">วันนี้: {BV.STANCE[stance].icon} {BV.STANCE[stance].th}{fc.tomorrow ? ` · พรุ่งนี้: ${BV.STANCE[fc.tomorrow].icon} ${BV.STANCE[fc.tomorrow].th}` : ' · (อัปเกรดตำราศึกถึงขั้น 3 จะเห็นท่าของพรุ่งนี้)'}</div>
      {fc.phases && <div className="text-[11px] text-slate-600">วงจร: {fc.phases.map((c, i) => `Phase ${i + 1} ${c.map((x) => BV.STANCE[x].th).join('→')}`).join(' · ')}</div>}
      {live && <div className="text-[12px]">ตีไปแล้ว {st.raids} วัน · ดาเมจสูงสุด {st.bestDmg} · หลักชัย {live.paid.map((x) => `${x}%`).join(' ') || '—'}</div>}
    </div>)
  // V2 practice after the kill: pick a phase (HP 100/70/30), queue moves and see the damage on a copy; nothing is saved
  const [prHp, setPrHp] = useState(null), [prQ, setPrQ] = useState([])
  const practice = live && cleared && (() => {
    const pst = prHp ? { ...BV.startState(), hp: prHp, minHp: prHp } : null, pd = d, pwhy = pst ? BV.queueWhy(prQ, gear, pst) : ''
    const out = pst && prQ.length && !pwhy ? BV.raid(run, pst, pd, prQ, base, gear, mr).out : null
    return <div className="px-inner p-2 space-y-1 text-[12px]" data-testid="bs-practice"><b className="text-[13px]"><En t="🎯 Practice" th="ฝึกซ้อม ไม่บันทึกและไม่มีรางวัล" /> </b>
      <div className="flex gap-1">{[100, 70, 30].map((h) => <button key={h} type="button" className={`px-tab min-h-[36px] ${prHp === h ? 'on' : ''}`} onClick={() => { setPrHp(h); setPrQ([]) }} data-testid={`bs-pr-${h}`}>HP {h}</button>)}</div>
      {pst && <><div className="flex flex-wrap gap-1">{BV.ACTION_IDS.map((a) => <button key={a} type="button" className={`px-tab min-h-[36px] !text-[12px] ${prQ.includes(a) ? 'on' : ''}`} onClick={() => setPrQ(prQ.includes(a) ? prQ.filter((x) => x !== a) : BV.queueWhy([...prQ, a], gear, pst) ? prQ : [...prQ, a])}>{BV.ACTIONS[a].icon} {BV.ACTIONS[a].th}</button>)}</div>
        <div>{pwhy || (out ? `คาดดาเมจ ${out.dmg} · ท่าทีบอส ${BV.STANCE[BV.stanceOf(run, pd, BV.phaseOf(prHp))].th}` : 'เลือกท่าเพื่อดูผล')}</div></>}
    </div>
  })()
  const status = cleared ? <div className="px-inner p-2 text-[14px] font-bold text-emerald-700" data-testid="bs-cleared">🏆 ปราบบอสเดือนนี้แล้วใน {st.raids} วัน</div>
    : doneToday ? <div className="px-inner p-2 text-[13px]" data-testid="bs-done">วันนี้ตีแล้ว: −{lastOut?.dmg} ({lastOut && BV.STANCE[lastOut.stance].th}) · พรุ่งนี้มาต่อ{st.charge ? ` · ชาร์จ ×${st.charge} รออยู่` : ''}</div> : null
  const panel = <div className="space-y-2 text-[14px]">{info}{practice}{!live && <div className="text-[13px]">{v1 ? 'เดือนนี้เริ่มบอสแบบเดิมไว้แล้ว ใช้กติกาเดิมจนจบเดือน' : 'บอสใหม่ทุกเดือน ตีได้วันละ 1 ครั้ง ดาเมจสะสมทั้งเดือน ทุกครั้งที่ HP บอสลดไปอีก 25% รับรางวัลได้ทันที'}</div>}
    {!live && !v1 && <div className="space-y-1" data-testid="bs-mode"><b className="text-[13px]"><En t="Mode" th="เลือกแล้วเปลี่ยนไม่ได้จนจบเดือน" /> </b><div className="grid grid-cols-2 gap-1">{Object.entries(BV.MODES).map(([k, M]) => <button key={k} type="button" onClick={() => setMode(k)} data-testid={`bs-mode-${k}`} aria-pressed={mode === k} className={`px-tab !flex !flex-col !items-start min-h-[56px] text-left !p-2 ${mode === k ? 'on' : ''}`}><b className="text-[13px]">{mode === k ? '✓ ' : ''}{M.th}</b><span className="text-[11px] leading-tight">{M.what}</span></button>)}</div>
      <div className="text-[12px] text-slate-600" data-testid="bs-left">เหลือ {BV.raidsLeft(month, todayBkk(), false)} ครั้งรวมวันนี้</div></div>}
    {live && <div className="text-[12px] text-slate-600" data-testid="bs-left">โหมด{BV.MODES[run.mode]?.th || 'เดิม (ขั้นต่ำ 0.60)'} · เหลือ {BV.raidsLeft(month, todayBkk(), doneToday)} ครั้งรวมวันนี้</div>}{status}{queue}{grid}</div>
  const primary = !live ? <ActBtn primary size="lg" disabled={!!v1} why="เดือนนี้ใช้กติกาเดิม" onClick={() => rpg.bossV3Start(mode)} kbd="Enter" testid="bs-start">⚔️ เริ่มศึกบอสเดือนนี้ ({BV.MODES[mode].th})</ActBtn>
    : anim ? <ActBtn size="lg" onClick={skip} kbd="Space" testid="bs-skip">SKIP</ActBtn>
    : !doneToday && !cleared ? <ActBtn primary size="lg" disabled={!q.length || !!why} why={why || 'เลือกท่าอย่างน้อย 1 ท่า'} onClick={go} kbd="Enter" testid="bs-go">⚔️ ตีบอสวันนี้{pv ? ` (−${pv.dmg})` : ''} · ใช้สิทธิ์ 1/วัน</ActBtn> : null
  const tree = <UpgradeTree game="boss" prog={prog} week={wkp} activeRun={false} onUpgrade={(t) => rpg.actUpgradeTrack('boss', t)} />
  const book = <div className="space-y-2" data-testid="bs-book"><b><En t="Boss Records" th="บอส 12 ฉายา และสถิติปราบเร็วที่สุด" /> </b><div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">{BV.PROFILES.map((p) => { const b = prog.best?.[p.id]; return <div key={p.id} className={`rounded border-2 p-1.5 text-[12px] ${b ? 'bg-white border-slate-400' : 'bg-slate-100 border-slate-300 text-slate-500'}`}><b>{p.th}</b><span className="block">{b ? `ปราบใน ${b} วัน` : prog.masteryByContent?.[p.id] ? `สู้ ${prog.masteryByContent[p.id]} วัน` : 'ยังไม่เคยเจอ'}</span></div> })}</div></div>
  const howto = <div className="space-y-1.5 text-[14px]"><b>How to Play</b><ol className="list-decimal pl-5 space-y-1"><li>บอสมี HP 100 ดาเมจสะสมทั้งเดือน ตีได้วันละครั้ง ครั้งละไม่เกิน 3 ท่า (สมาชิกคนละไม่เกิน 2)</li><li>ป้ายเหนือบอสบอกท่าทีวันนี้ตามจริงเสมอ: ตั้งการ์ด→ทุบเกราะ · คลั่ง→ตั้งรับ · ชาร์จ→ขัดจังหวะ · ลูกน้อง→ฟาดกวาด</li><li>ใช้ท่าติดเป้าหรือทุบเกราะก่อน แล้วตามด้วยท่าโจมตี ดาเมจจะแรงขึ้น · บางท่าสะสมเกจ Break (ทำลายเกราะ) ครบ 6 แล้วดาเมจวันนั้น ×1.3</li><li>ยิ่งล้า ดาเมจยิ่งลด หายล้าได้ด้วยท่าตั้งรับหรือรักษา หรือพักไม่ตี 1 วันหายล้า 1</li><li>ทุกครั้งที่ HP บอสลดไปอีก 25% ได้ตั๋วทันที จุดละครั้งเดียว</li></ol></div>
  return (
    <ActivityShell id="boss" title={title} status={`${P.th} · Phase ${ph}`} onClose={onClose} bg={bt} hud={hud} keys={keys}
      onCancel={() => { if (fight) { setFight(false); return true } if (anim) { skip(); return true } if (q.length) { setQ([]); return true } return false }}
      shortcuts={[['1–9, 0', 'เพิ่มท่าตามเลข'], ['Delete', 'ลบท่าสุดท้าย'], ['Enter', 'ตีบอส'], ['Space', 'ข้ามแอนิเมชัน']]}
      scene={scene} panel={panel} primary={primary} tabs={{ upgrade: tree, collection: book, howto }}
      overlay={fight ? <ArcadePlay rpg={rpg} game="boss" seed={`${month}:${d}:${ph}`} opt={{ stance, phase: ph }} look={look} gain={`สู้ดี = ดาเมจวันนี้เพิ่มสูงสุด ${Math.round(BV.SKILL_BONUS * 100)}% · ข้าม = ผลปกติ`} onDone={(r) => land(r ? Math.min(1, r.q * 1.2) : 0)} /> : res && <ResultSheet outcome={res.st.hp <= 0 ? 'win' : 'partial'} medal={res.st.hp <= 0 ? 'gold' : null} title={res.st.hp <= 0 ? `ปราบ${boss?.name || 'บอส'}สำเร็จ!` : `ตีบอสไป ${res.out.dmg}`}
        why={[`ท่าที ${BV.STANCE[res.out.stance].th} · ท่า ${res.out.list.map((a) => BV.ACTIONS[a].th).join(' → ')}`, ...(res.out.sk ? [`⚔️ ฝีมือในศึก ${Math.round(res.out.sk * 100)}% · ดาเมจ ×${res.out.skMult}`] : []), `ดาเมจ ${res.out.dmg} (ท่ารวม ${res.out.rawSum} × บอส ${res.out.sm}${res.out.exposed ? ' × Break 1.3' : ''}) · HP ${res.out.before} → ${res.st.hp}${res.out.regen ? ` (+${res.out.regen} ฟื้น)` : ''}`, `ล้า ${res.st.fatigue}/3 · Break ${res.st.brk}/6${res.st.charge ? ` · พรุ่งนี้ชาร์จ ×${res.st.charge}` : ''}`]}
        reward={res.due.length ? [`🏁 หลักชัย ${res.due.map((m) => `${m.at}%`).join(' ')}`, `🎟️ ตั๋ว +${res.added}`, ...(res.mats ? [`📦 วัสดุ +${res.mats}`] : [])] : ['ยังไม่ถึงหลักชัยถัดไป']}
        progress={{ xp: res.xp, tk: res.tk, over: res.xpOver, levelUp: res.levelUp }} actions={[{ label: 'OK', primary: true, onClick: () => setRes(null), testid: 'bs-ok' }]} />} />)
}
