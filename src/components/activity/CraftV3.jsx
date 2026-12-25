/**
 * Master Craftsman V3 board (spec §18.9). Workshop scene per family (smithy, wood bench, leather table, jeweller's
 * desk, rune table), the anvil and the workpiece that goes rough → shaped → finished with real progress, heat glow.
 * Gauges P/Q/D/heat, the order's three checkpoints, the client's rule, and six commands named for the family with
 * their exact effect shown before you choose. Shape and fine offer an optional strike timing (+1 quality) — or
 * assisted spots, or skip; the reward rules are the same. Keys: 1–6 command · Enter confirm · Space strike.
 */
import { En } from '../EnTitle'
import { useEffect, useRef, useState } from 'react'
import * as CV from '../../lib/activities/craft'
import { daysBetween } from '../../lib/campaigns'
import { progOf, visualTier } from '../../lib/activities/progress'
import { weekKey } from '../../lib/town'
import { todayBkk } from '../../lib/bkkDate'
import { Actor } from '../GameScene'
import { EmoText } from '../px'
import { ActivityShell, HudChip, ActBtn, ResultSheet } from './ActivityShell'
import { UpgradeTree } from './MasteryKit'
import { actFx } from '../../lib/juice'
import * as FX from '../../lib/fx'
import { lunge, hop } from '../../lib/anim'
import { useMotionPref, dur } from './motion'
import { RuneEngrave } from '../LangLens'
import ArcadePlay from '../arcade/Play'
import { Dots } from '../Dots'

const PIECE = { sword: '🗡️', hammer: '🔨', spear: '🔱', ishield: '🛡️', helmet: '⛑️', mail: '🥋', wshield: '🛡️', orebox: '📦', wrod: '🎣', gloves: '🧤', bag: '👜', strap: '🎗️', ring: '💍', necklace: '📿', srod: '🎣', lamp: '🏮', staff: '🪄', charm: '🧿' }
const STAGE_FX = ['grayscale(1) brightness(.85) blur(.5px)', 'grayscale(.6)', 'grayscale(.2)', 'none']
const Gauge = ({ label, icon, v, max, mark, tone, testid, hint }) => (
  <div className="px-inner p-1.5" data-testid={testid}>
    <div className="flex items-center gap-1 text-[12px]"><EmoText text={icon} size={13} /><b>{label}</b><span className="ml-auto num font-bold text-[14px]">{v}{max ? `/${max}` : ''}</span></div>
    <div className="relative h-2.5 bg-slate-200 border border-slate-900/40 rounded mt-0.5"><div className={`h-full ${tone}`} style={{ width: `${Math.min(100, (v / (max || 1)) * 100)}%` }} />{mark != null && <i className="absolute top-[-3px] bottom-[-3px] w-0.5 bg-slate-900" style={{ left: `${Math.min(100, (mark / (max || 1)) * 100)}%` }} />}</div>
    {hint && <div className="text-[11px] text-slate-600 mt-0.5 leading-tight">{hint}</div>}
  </div>)

export default function CraftV3({ rpg, onClose, title = 'Craft Orders' }) {
  const f = rpg.farm || {}, cr = f.act?.runs?.craft || null, wk = weekKey()
  const prog = progOf(f.act || {}, 'craft'), wkp = f.act?.week?.craft?.wk === wk ? f.act.week.craft : { xp: 0, tk: 0 }
  const usedWeek = f.campLast?.craft === wk && !cr, v1 = !!f.camps?.craft
  const preview = !cr ? CV.newOrder({ week: wk, tr: prog.tracks, famMastery: prog.masteryByContent }) : null
  const run = cr?.run || preview, O = CV.ORDER_BY[run.order], F = CV.FAMILY[O.fam], C = CV.CLIENTS[run.client]
  const d = cr ? Math.min(daysBetween(cr.startDay, todayBkk()), run.days) : 0
  const st = cr ? CV.state(run, cr.actions, d) : CV.startState(run)
  const g = CV.gradeOf(run, Math.min(d, run.days - 1))
  const [forge, setForge] = useState(null), [sel, setSel] = useState(null), [timing, setTiming] = useState(null), [mode, setMode] = useState('timing'), [fx, setFx] = useState(null), [res, setRes] = useState(null), [confirmSubmit, setConfirmSubmit] = useState(false)
  const [pref] = useMotionPref(), raf = useRef(0), t0 = useRef(0), [pos, setPos] = useState(0)
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  const commit = (cmd, tm) => {
    cancelAnimationFrame(raf.current); setTiming(null); setSel(null)
    const r = rpg.craftV3Do(cmd, tm); if (r?.ok) { actFx(cmd === 'heat' ? 'heat' : cmd === 'quench' ? 'quench' : cmd === 'polish' ? 'polish' : cmd === 'rest' ? 'answer' : 'strike', { shakeIt: cmd === 'shape' || cmd === 'fine' ? (tm === 'perfect' ? 0.9 : 0.5) : 0 }); if (tm === 'perfect') setTimeout(() => actFx('perfect', { text: 'PERFECT!', crit: true }), 90); forgeFx(cmd, tm); setFx({ cmd, tm, n: Date.now() }); setTimeout(() => setFx(null), Math.max(200, dur(cmd === 'heat' ? 'glow' : cmd === 'quench' ? 'steam' : cmd === 'polish' ? 'sheen' : 'strike', pref) + 300)) }
  }
  // round 5: the smith swings at the piece, sparks fly, the forge breathes fire, steam rolls off the quench
  const forgeFx = (cmd, tm) => {
    const q = (x) => document.querySelector(`[data-board] [data-testid=${x}]`), piece = q('craft-piece'), smith = q('craft-smith'), forge = q('craft-forge')
    if (cmd === 'shape' || cmd === 'fine') lunge(smith, piece, { reach: 0.35, ms: 360, onHit: () => {
      FX.spark(piece, { n: tm === 'perfect' ? 40 : 24, colors: ['#fde047', '#fb923c', '#ffffff', '#f97316'], speed: tm === 'perfect' ? 620 : 460, gravity: 1100, up: 0.6, size: 2.5 })
      FX.glow(piece, { color: '#fb923c', r: 70, life: 260 }); FX.ring(piece, { color: '#fed7aa', r: 60, flat: 0.5, width: 4 })
      if (tm === 'perfect') FX.rays(piece, { color: '#fde047', r: 180, n: 12, life: 900 })
      hop(piece, { h: 6 })
    } })
    else if (cmd === 'heat') { FX.glow(forge, { color: '#f97316', r: 110, life: 600 }); for (let i = 0; i < 4; i++) setTimeout(() => FX.spark(forge, { n: 8, colors: ['#fb923c', '#fde047', '#ef4444'], speed: 160, gravity: -260, up: 1.2, life: 900, size: 2 }), i * 90); FX.glow(piece, { color: '#f97316', r: 50, life: 700, alpha: 0.8 }) }
    else if (cmd === 'quench') { FX.smoke(piece, { n: 18, color: '#f1f5f9', r: 14, spread: 70, rise: 90, life: 1100, alpha: 0.7 }); FX.glow(piece, { color: '#38bdf8', r: 60, life: 400 }) }
    else if (cmd === 'polish') { FX.sparkle(piece, { color: '#ffffff', n: 14, spread: 40 }); FX.slash(piece, { color: '#e0f2fe', r: 34, width: 5, life: 360 }) }
    else hop(smith, { h: 10 })
  }
  const choose = (cmd) => {
    if (!cr || st.over) return
    const e = CV.effect(run, st, cmd); if (!e.ok || st.used >= run.apDay) return
    // the strike is played on the anvil (lib/play/blade.js); 'assist' keeps the three-button helper, 'skip' the base effect
    if ((cmd === 'shape' || cmd === 'fine') && mode === 'timing') { setSel(cmd); setForge({ cmd, band: e.band }); return }
    if ((cmd === 'shape' || cmd === 'fine') && mode === 'assist') { setSel(cmd); setTiming({ cmd, ready: false }); setTimeout(() => { t0.current = performance.now(); setTiming({ cmd, ready: true }); const loop = (now) => { setPos(CV.timingPos(now - t0.current)); raf.current = requestAnimationFrame(loop) }; if (mode === 'timing') raf.current = requestAnimationFrame(loop) }, 400); return }
    setSel(cmd)
  }
  const strike = () => { if (!timing?.ready || mode !== 'timing') return; commit(timing.cmd, CV.judgeTiming(run, pos)) }
  const claim = () => { const r = rpg.craftV3Claim(); if (r) { actFx('found'); setRes(r) } }
  const keys = {
    ...Object.fromEntries(CV.CMDS.map((c) => [CV.CMD_KEY[c], () => choose(c)])),
    Enter: () => (!cr && !usedWeek && !v1 ? rpg.craftV3Start() : sel && !timing ? commit(sel, null) : st.over && cr ? claim() : null),
    Space: Object.assign(() => strike(), { repeat: false }),
  }
  const bigScene = typeof window !== 'undefined' && window.innerWidth >= 900 && window.innerHeight >= 600
  const tier = visualTier(prog.tracks?.hammer || 0), heatGlow = Math.min(1, st.H / 5)
  const stage = CV.pieceStage(run, st)
  const scene = (
    <div className="absolute inset-0" aria-hidden>
      <div className="absolute left-1/2 bottom-[9%] -translate-x-1/2" style={{ width: 'clamp(150px, 30%, 250px)' }}>
        <div className="absolute right-[88%] bottom-[2%]" data-testid="craft-smith"><Actor who={F.npc} size={bigScene ? 132 : 80} act={fx && fx.cmd !== 'heat' ? 'atk' : 'idle'} /></div>
        <img src="./sprites/camp_anvil.png" alt="" className="w-full block" style={{ imageRendering: 'pixelated', filter: tier === 'master' ? 'drop-shadow(0 0 8px #fbbf24)' : tier === 'advanced' ? 'drop-shadow(0 0 6px #a78bfa)' : tier === 'reinforced' ? 'drop-shadow(0 0 5px #60a5fa)' : undefined }} />
        <div className={`absolute left-1/2 bottom-[60%] -translate-x-1/2 z-10 leading-none ${fx && !pref.reduced ? 'fx-pop' : ''}`} style={{ fontSize: 'clamp(30px, 8vmin, 56px)', filter: `${STAGE_FX[stage]} drop-shadow(0 0 1.5px #fff) drop-shadow(0 0 1.5px #fff) drop-shadow(0 0 ${Math.round(heatGlow * 14)}px rgba(249,115,22,${heatGlow.toFixed(2)}))` }} data-testid="craft-piece" data-stage={stage}>{PIECE[O.id]}</div>
        <div className="absolute left-[92%] bottom-[4%] text-[clamp(24px,6vmin,44px)]" title="เตา" data-testid="craft-forge">{st.H >= 3 ? '🔥' : st.H >= 1 ? '🕯️' : '🪨'}</div>
      </div>
      {fx && <div className="absolute left-1/2 top-[18%] -translate-x-1/2 text-[24px] font-black text-white whitespace-nowrap" style={{ textShadow: '2px 2px 0 #000' }}><span className="act-float">{CV.CMD_ICON[fx.cmd]} {fx.tm === 'perfect' ? 'PERFECT!' : F.alias[fx.cmd]}</span></div>}
    </div>)
  const hud = <>
    <HudChip icon="📅" label="Day" value={cr ? `${Math.min(d + 1, run.days)}/${run.days}` : `—/${run.days}`} testid="craft-day" />
    {cr && !st.over && <HudChip icon="✋" label="Steps" value={`${st.left}/${run.apDay}`} tone={st.left ? 'good' : 'warn'} testid="craft-ap" />}
    {cr && !st.over && <HudChip icon="🪨" label="วัสดุวันนี้" value={['', 'ธรรมดา', 'ดี', 'เยี่ยม'][g]} tone="mana" testid="craft-grade" />}
  </>
  const cps = F.cp.map(([cmd, th, ideal], i) => <div key={i} className={`flex items-center gap-1 text-[13px] ${i < st.cp ? 'text-emerald-700 font-bold' : i === st.cp ? '' : 'text-slate-500'}`}>{i < st.cp ? '✅' : i === st.cp ? '▶️' : '⬜'} {th} <span className="text-[11px]">({F.alias[cmd]}{ideal ? ` ที่ไฟ ${O.H[0]}–${O.H[1]}` : ''})</span></div>)
  const gauges = (
    <div className="grid grid-cols-2 gap-1.5" data-testid="craft-gauges">
      <Gauge label="Progress" icon="🔨" v={st.P} max={O.P} tone="bg-sky-500" testid="g-p" hint={st.P >= O.P ? 'ครบแล้ว ส่งงานได้' : `ต้องอีก ${O.P - st.P}`} />
      <Gauge label="Quality" icon="✨" v={st.Q} max={Math.max(O.Q + 2, st.Q)} mark={O.Q + (run.client === 'perfection' ? 1 : 0)} tone="bg-amber-400" testid="g-q" hint={`ทองต้อง ${O.Q + (run.client === 'perfection' ? 1 : 0)}`} />
      <Gauge label="Durability" icon="🛡️" v={st.D} max={run.maxD} mark={Math.max(O.D, run.client === 'durable' ? 4 : 0)} tone={st.D <= 2 ? 'bg-rose-500' : 'bg-emerald-500'} testid="g-d" hint={st.D <= 2 ? 'ใกล้แตก! ซ่อมหรือชุบ' : `ทองต้อง ≥${Math.max(O.D, run.client === 'durable' ? 4 : 0)}`} />
      <Gauge label={O.fam === 'metal' || O.fam === 'armor' || O.fam === 'jewelry' ? 'Heat' : 'Material'} icon="🔥" v={st.H} max={5} tone="bg-orange-500" testid="g-h" hint={`พอดี ${O.H[0]}–${O.H[1]} · ตอนนี้${st.H < O.H[0] ? 'เย็นไป' : st.H > O.H[1] ? 'ร้อนไป' : 'พอดี'}`} />
    </div>)
  const cmdGrid = cr && !st.over && (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5" data-testid="craft-cmds">{CV.CMDS.map((c, i) => { const e = CV.effect(run, st, c), why = st.used >= run.apDay ? 'วันนี้ทำครบแล้ว' : e.why
      const tag = F.cp[st.cp], next = tag && tag[0] === c && (!tag[2] || e.band === 'ideal')
      return <button key={c} type="button" disabled={!!why} onClick={() => choose(c)} data-testid={`cmd-${c}`} title={why || undefined}
        className={`px-btn !flex-col !gap-0 justify-center min-h-[60px] w-full ${sel === c ? 'ring-2 ring-amber-500' : ''} ${next && !why ? 'ready' : ''}`}>
        <span className="text-[14px] font-bold"><EmoText text={CV.CMD_ICON[c]} size={15} /> {F.alias[c]} <kbd className="hidden md:inline text-[10px] font-mono bg-white/70 border border-slate-400 rounded px-1">{i + 1}</kbd></span>
        <span className="text-[11px] leading-tight">{why || [e.dP && `คืบ +${e.dP}`, e.dQ && `คุณภาพ +${e.dQ}`, e.dD && `ทน ${e.dD > 0 ? '+' : ''}${e.dD}`, `ไฟ→${e.H}`].filter(Boolean).join(' · ')}{next && !why ? ' · ✔ ขั้นหลัก' : ''}</span></button> })}</div>)
  const timingBox = timing && (
    <div className="px-inner p-2 space-y-1.5" data-testid="craft-timing">
      <b className="text-[14px]">{F.alias[timing.cmd]}: {mode === 'timing' ? (timing.ready ? 'กดตีตอนค้อนอยู่กลางช่อง (+1 คุณภาพ)' : 'เตรียม…') : 'เลือกตำแหน่งตี (โหมดช่วยเหลือ)'}</b>
      {mode === 'timing' ? <>
        <div className="relative h-8 bg-slate-300 border-2 border-slate-900 rounded overflow-hidden" onPointerDown={strike}>
          <div className="absolute inset-y-0 bg-emerald-500" style={{ left: `${(0.5 - CV.timingWidth(run)) * 100}%`, width: `${CV.timingWidth(run) * 200}%` }} />
          <div className="absolute inset-y-0 w-2 bg-slate-900" style={{ left: `calc(${pos * 100}% - 4px)` }} />
        </div>
        <div className="grid grid-cols-2 gap-1.5"><ActBtn primary size="lg" onClick={strike} disabled={!timing.ready} kbd="Space" testid="craft-strike">ตี!</ActBtn><ActBtn onClick={() => commit(timing.cmd, null)} testid="craft-skip-timing">ข้าม (ไม่มีโบนัส)</ActBtn></div>
      </> : <div className="grid grid-cols-3 gap-1.5">{['ซ้าย', 'กลาง', 'ขวา'].map((l, i) => <ActBtn key={l} onClick={() => commit(timing.cmd, i === 1 ? 'perfect' : null)} testid={`craft-assist-${i}`}>{l}</ActBtn>)}</div>}
    </div>)
  const panel = (
    <div className="space-y-2 text-[14px]">
      
      <div className="px-inner p-2" data-testid="craft-order">
        <div className="flex items-center gap-2"><span className="text-[26px]">{PIECE[O.id]}</span><div className="flex-1"><b className="text-[15px]">{O.th}</b> <span className="text-[12px]">· {F.icon} {F.th} · {run.days} วัน</span><div className="text-[12px] text-slate-700">{C.th}: {C.what}</div></div></div>
        <div className="mt-1 space-y-0.5">{cps}</div>
        <div className="text-[11px] text-slate-600 mt-1">พิเศษของงานนี้: {F.alias[O.perk.cmd]} {O.perk.P ? `คืบหน้า +${O.perk.P}` : O.perk.Q ? `คุณภาพ +${O.perk.Q}` : `ความทน +${O.perk.D}`}{O.perk.ideal ? ' (เฉพาะตอนไฟพอดี)' : ''}</div>
      </div>
      {gauges}
      {cr && !st.over && <div className="flex gap-1 items-center text-[12px]"><span>จังหวะตี:</span>{[['timing', 'ตีบนทั่ง'], ['assist', 'ช่วยเหลือ'], ['skip', 'ไม่ใช้']].map(([k, l]) => <button key={k} type="button" className={`px-tab min-h-[36px] !text-[12px] ${mode === k ? 'on' : ''}`} onClick={() => setMode(k)} data-testid={`craft-mode-${k}`}>{l}</button>)}</div>}
      {timingBox || cmdGrid}
      {cr && !st.over && (() => { const gw = CV.goldWhy(run, st); return <div className={`text-[12px] ${gw.length ? 'text-amber-800' : 'text-emerald-700'}`} data-testid="craft-goldwhy">{gw.length ? `ทองยังขาด: ${gw.join(' · ')}` : '✓ ตอนนี้ผ่านเกณฑ์ทอง'}</div> })()}
      {cr && !st.over && st.done && <div className="text-[12px] px-inner p-1.5 bg-emerald-50" data-testid="craft-ready"><Dots>ความคืบหน้าครบแล้ว · ถ้าส่งตอนนี้ได้ {({ gold: '🥇 ทอง', silver: '🥈 เงิน', bronze: '🥉 ทองแดง' })[CV.medalOf(run, { ...st, submitted: d })]} · หรือทำต่อเพื่อเพิ่มคุณภาพก็ได้ (ต้องกดส่งเอง)</Dots></div>}
      {cr && !st.over && st.left > 0 && st.log.some((l) => l.d === d) && <button type="button" className="px-tab min-h-[40px] !text-[12px]" onClick={() => rpg.craftV3Rest()} data-testid="craft-rest">จบวันนี้ (ทิ้ง {st.left} ขั้นตอน · ทำต่อพรุ่งนี้)</button>}
      {cr && st.log.length > 0 && <div className="text-[12px] text-slate-600" data-testid="craft-log">ล่าสุด: {st.log.slice(-3).map((l) => `วัน ${l.d + 1} ${F.alias[l.cmd]}${l.cp ? ' ✔' : ''}`).join(' · ')}</div>}
      {!cr && <div className="text-[13px]">{v1 ? 'มี Craft Orders แบบเดิมค้างอยู่ ทำให้จบก่อน' : usedWeek ? 'สัปดาห์นี้รับงานไปแล้ว งานใหม่มาวันจันทร์' : 'รับงานแล้ววันละ 2 ขั้นตอน วัสดุแต่ละวันคุณภาพไม่เท่ากัน ดูก่อนตัดสินใจได้เสมอ'}</div>}
      {confirmSubmit && <div className="px-inner p-2 space-y-1" data-testid="craft-submit-confirm"><b>ส่งงานก่อนกำหนด?</b><div className="text-[13px]">ขั้นตอนที่เหลือจะหายไป · ผลตอนนี้: {({ gold: '🥇 ทอง', silver: '🥈 เงิน', bronze: '🥉 ทองแดง' })[CV.medalOf(run, { ...st, submitted: d })] || 'ไม่มีเหรียญ'}</div><div className="grid grid-cols-2 gap-1.5"><ActBtn onClick={() => setConfirmSubmit(false)}>ยังก่อน</ActBtn><ActBtn primary onClick={() => { rpg.craftV3Submit(); setConfirmSubmit(false) }} testid="craft-submit-yes">ส่งเลย</ActBtn></div></div>}
    </div>)
  const primary = !cr ? <ActBtn primary size="lg" disabled={usedWeek || v1} why={v1 ? 'มีงานแบบเดิมค้างอยู่' : 'สัปดาห์นี้รับงานแล้ว'} onClick={() => rpg.craftV3Start()} kbd="Enter" testid="craft-start">🔨 รับงานนี้</ActBtn>
    : st.over ? <ActBtn primary size="lg" onClick={claim} kbd="Enter" testid="craft-claim">📦 ส่งมอบและรับรางวัล</ActBtn>
    : sel && !timing ? <ActBtn primary size="lg" onClick={() => commit(sel, null)} kbd="Enter" testid="craft-confirm">{`ยืนยัน: ${F.alias[sel]}`}</ActBtn>
    : st.done && !confirmSubmit ? <ActBtn size="lg" onClick={() => setConfirmSubmit(true)} testid="craft-submit">📦 ส่งงาน</ActBtn> : null
  const tree = <UpgradeTree game="craft" prog={prog} week={wkp} activeRun={!!cr} onUpgrade={(t) => rpg.actUpgradeTrack('craft', t)}
    preview={(t, rk) => <span className="text-[16px]" style={{ filter: `drop-shadow(0 0 ${rk * 1.5}px ${['#94a3b8', '#94a3b8', '#60a5fa', '#60a5fa', '#a78bfa', '#fbbf24'][rk]})` }}>{({ hammer: '🔨', anvil: '🪨', forge: '🔥', polish: '🧽', precision: '🔍', table: '🪑' })[t]}{'·'.repeat(rk)}</span>} />
  const book = <div className="space-y-2" data-testid="craft-book"><b><En t="Finished Works" th="สมุดชิ้นงานและเหรียญสูงสุด" /> </b><div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">{CV.ORDERS.map((x) => { const b = prog.best?.[x.id] || 0; return <div key={x.id} className={`rounded border-2 p-1.5 text-[12px] ${b ? 'bg-white border-slate-400' : 'bg-slate-100 border-slate-300 text-slate-500'}`}><span className="text-[18px]">{PIECE[x.id]}</span> <b>{x.th}</b><span className="block">{CV.FAMILY[x.fam].th} · {['ยังไม่เคยทำ', '🥉', '🥈', '🥇'][b]}</span></div> })}</div></div>
  const howto = <div className="space-y-1.5 text-[14px]"><b>How to Play</b><ol className="list-decimal pl-5 space-y-1"><li>รับงาน 1 ชิ้นต่อสัปดาห์ ทำวันละ 2 ขั้นตอน (อัปเกรดโต๊ะช่างแล้วทำได้ 3)</li><li>ขึ้นรูปตอนไฟพอดีได้ผลดีที่สุด เย็นหรือร้อนเกินไปความทนจะลด และเหล็กจะเย็นลงทุกวัน</li><li>ถ้าอยากได้ทอง ต้องทำ 3 ขั้นหลักตามลำดับ และให้คุณภาพกับความทนถึงเกณฑ์ ลูกค้าบางคนมีเงื่อนไขเพิ่ม</li><li>ขึ้นรูปและงานละเอียดมีจังหวะตีให้ลอง (+1 คุณภาพ) จะใช้โหมดช่วยเหลือหรือข้ามก็ได้</li><li>ความทนเหลือ 0 ชิ้นงานจะแตก · ความคืบหน้าครบแล้วส่งงานได้ทันที</li></ol></div>
  return (
    <ActivityShell id="craft" title={title} status={`${O.th} · ${C.th}`} onClose={onClose} bg={F.prop} hud={hud} keys={keys}
      onCancel={() => { if (forge) { setForge(null); setSel(null); return true } if (timing) { cancelAnimationFrame(raf.current); setTiming(null); setSel(null); return true } if (sel) { setSel(null); return true } return false }}
      shortcuts={[['1–6', 'เลือกคำสั่ง'], ['Enter', 'ยืนยัน / รับงาน'], ['Space', 'ตีตามจังหวะ']]}
      scene={scene} panel={panel} primary={primary} tabs={{ upgrade: tree, collection: book, howto }} timing={!!timing?.ready && mode === 'timing'} onPause={() => { cancelAnimationFrame(raf.current); setTiming(null) }}
      overlay={forge ? <ArcadePlay rpg={rpg} game="forge" seed={`${cr?.id}:${d}:${st.used}:${forge.cmd}`} opt={{ dur: 24, hard: O.Q >= 9 ? 2 : O.Q >= 7 ? 1 : 0 }} gain={`${F.alias[forge.cmd]}: เกรด B ขึ้นไป = คุณภาพ +1 · ข้าม = ผลปกติ`} onDone={(r) => { const c = forge.cmd; setForge(null); commit(c, (r?.q || 0) >= 0.6 ? 'perfect' : null) }} /> : res && <ResultSheet outcome={res.medal ? 'win' : 'fail'} medal={res.medal} title={res.medal ? `ส่งมอบ${res.order.th}แล้ว` : res.st.broken ? 'ชิ้นงานแตก' : 'งานยังไม่เสร็จ'}
        why={[`🔨 คืบหน้า ${res.st.P}/${res.order.P} · ✨ คุณภาพ ${res.st.Q} · 🛡️ ความทน ${res.st.D}`, `✔ ขั้นหลัก ${res.st.cp}/3`, `👤 ${CV.CLIENTS[res.client].th}: ${CV.CLIENTS[res.client].what}`]}
        reward={[`🎟️ ตั๋ว +${res.added}${res.over ? ` (เกินเพดานสัปดาห์ ${res.over})` : ''}`, `📦 วัสดุ +${res.mats}`, ...Object.entries(res.items || {}).map(([k, v]) => `✨ ${k === 'ink' ? 'หมึกเวท' : k} +${v}`)]}
        progress={{ xp: res.xp, tk: res.tk, over: res.xpOver, levelUp: res.levelUp }} actions={[{ label: 'OK', primary: true, onClick: () => setRes(null), testid: 'craft-ok' }]}>{res.medal ? <RuneEngrave /> : null}</ResultSheet>} />)
}
