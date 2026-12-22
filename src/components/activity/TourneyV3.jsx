/**
 * Arena Duel V3 board (spec §8, §18.8). Two fighters face each other; both HP bars carry exact numbers, ST and Focus
 * pips sit under them. The NPC has already committed its move before you choose: the tell banner shows exactly what
 * the bracket allows (exact move / true group / honest odds). Pick a move, see the estimate, confirm. Both hits land
 * together. Keys: 1 Q · 2 H · 3 G · 4 E · 5 C · 6 F · 7 U · 8–0 extra moves · Enter confirm · Space skip.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import * as TV from '../../lib/activities/tourney'
import { progOf, levelOf } from '../../lib/activities/progress'
import { daysBetween } from '../../lib/campaigns'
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
import { lunge, hurt, faint, revive, cast, hop } from '../../lib/anim'
import TourneyStrike from './TourneyStrike'
import ArcadePlay, { PracticeBtn } from '../arcade/Play'

const MEDAL_TH = { gold: '🥇 แชมป์', silver: '🥈 เงิน', bronze: '🥉 ทองแดง' }
const KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0']
const NPC_FX = { darkknight: 'brightness(.55) saturate(.6)', wanderer: 'sepia(.4)', assassin: 'hue-rotate(200deg)' }
const Pips = ({ n, max, on, label }) => <span className="inline-flex items-center gap-0.5" aria-label={`${label} ${n}/${max}`}>{Array.from({ length: max }, (_, i) => <i key={i} className={`w-2 h-2 rounded-sm border border-slate-900 ${i < n ? on : 'bg-slate-600/60'}`} />)}</span>

/** V2 review: the turn that cost the most, and what each other move would have done against the same NPC move */
function reviewLines(run, tn, ms) {
  if (!tn || !ms) return []
  const k = tn.actions.length ? Math.max(...tn.actions.map((a) => a.k)) : 0, w = TV.worstTurn(run, tn.actions, k)
  if (!w || w.net <= 0) return []
  const alts = TV.playerOf(run.tr, run.style).moves.filter((m) => m !== w.mine).map((m) => [m, TV.tryInstead(run, w, m)]).filter(([, r]) => r).sort((a, b) => a[1].net - b[1].net).slice(0, 3)
  return [`🔁 ทบทวน: เทิร์น ${w.t + 1} เสียสุทธิ ${w.net} HP (คุณ ${TV.MOVES[w.mine].th} · คู่แข่ง ${TV.MOVES[w.npc].th})`, ...alts.map(([m, r]) => `· ถ้าใช้ ${TV.MOVES[m].th}: เสียสุทธิ ${r.net} (${r.net < w.net ? 'ดีกว่า' : 'ไม่ดีกว่า'})`)]
}
export default function TourneyV3({ rpg, onClose, title = 'ทัวร์นาเมนต์' }) {
  const f = rpg.farm || {}, tn = f.act?.runs?.tourney || null, wk = weekKey()
  const prog = progOf(f.act || {}, 'tourney'), wkp = f.act?.week?.tourney?.wk === wk ? f.act.week.tourney : { xp: 0, tk: 0 }
  const usedWeek = f.campLast?.tourney === wk && !tn, v1 = !!f.camps?.tourney
  const [bracket, setBracket] = useState('beginner'), [style, setStyle] = useState('offensive'), [pas, setPas] = useState([])
  const pSlots = TV.passiveSlots(levelOf(prog.xp))
  const run = tn?.run || TV.newTourney({ week: wk, bracket, style, tr: prog.tracks })
  const today = tn ? daysBetween(tn.startDay, todayBkk()) : 0
  const st = tn ? TV.state(run, tn.actions, today) : null
  const cur = st?.matches[today] && !st.matches[today].over && !st.out ? st.matches[today] : null
  const lastM = st?.matches.at(-1)
  const P = TV.playerOf(run.tr, run.style)
  const nm = useMemo(() => (cur ? TV.npcMove(run, cur) : null), [cur, run])
  const tell = cur && nm ? TV.tellOf(run, cur, nm) : null
  const [sel, setSel] = useState(null), [anim, setAnim] = useState(null), [res, setRes] = useState(null), [extra, setExtra] = useState(false)
  const [pref] = useMotionPref(), timers = useRef([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const show = anim?.ms || cur || lastM
  const N = show ? TV.NPCS[show.npcId] : null
  const moves = extra ? P.moves.filter((m) => TV.EXTRA.includes(m)) : P.moves.filter((m) => TV.BASIC.includes(m))
  const why = (m) => { if (!cur) return ''; const M = TV.MOVES[m]; if (cur.me.st < M.st) return `ST ไม่พอ (${M.st})`; if (cur.me.f < M.f) return `สมาธิไม่พอ (${M.f})`; return '' }
  const est = (m) => { // estimate against what is shown (never the hidden move)
    if (!cur || why(m)) return null
    const cands = tell.kind === 'exact' ? [tell.m] : TV.npcPolicy(run, cur).map((p) => p.m).filter((x) => tell.kind === 'prob' || TV.MOVES[x].grp === tell.grp)
    const outs = (cands.length ? cands : TV.BASIC).filter((x) => TV.affordable(cur.npc, x)).map((x) => TV.resolveTurn(run, cur, m, x)).filter(Boolean)
    if (!outs.length) return null
    const give = outs.map((o) => cur.npc.hp - o.npc.hp), take = outs.map((o) => cur.me.hp - o.me.hp)
    const r = (a) => (Math.min(...a) === Math.max(...a) ? `${a[0]}` : `${Math.min(...a)}–${Math.max(...a)}`)
    return `ทำ ${r(give)} · โดน ${r(take)}`
  }
  // an attack is struck through the opponent's guard first (TourneyStrike.jsx): a clean hit adds +1 if it lands
  const [strike, setStrike] = useState(null)
  // the real-time match (arcade/duel.js): one try a match; leaving it falls back to the turn-based match below
  const [rt, setRt] = useState(null)
  const canRt = cur && !cur.over && cur.turn === 0 && !cur.rtx
  const rtGo = () => { if (!canRt) return; const o = TV.rtOpt(run, cur.k); if (rpg.tourneyV3Rt('start')) { setSel(null); setRt({ opt: o, k: cur.k, npc: TV.NPCS[cur.npcId] }) } }
  const rtEnd = (r) => { setRt(null); if (!r?.outcome) return; const x = rpg.tourneyV3Rt({ o: r.outcome, me: r.left[0], npc: r.left[1] }); if (x) setRes({ match: x.ms, ...x }) }
  const confirm = () => {
    if (!sel || why(sel) || strike) return
    if ((TV.MOVES[sel]?.dmg || 0) > 0) { sfx('open'); setStrike({ m: sel, seed: `${tn?.id}:${today}:${cur?.turn ?? 0}` }); return }
    land(null)
  }
  const land = (sk) => {
    setStrike(null)
    if (!sel || why(sel)) return
    const r = rpg.tourneyV3Move(sel, sk); if (!r) return
    setSel(null); timers.current.forEach(clearTimeout); timers.current = []
    const h = r.ms.hist.at(-1), w = dur('hit', pref)
    if (!w) { if (r.ms.over) setRes({ match: r.ms, ...r }); return }
    setAnim({ ms: cur, step: 'wind', h })
    sfx(TV.MOVES[h.me]?.grp === 'atk' ? 'whoosh' : 'shield')
    fxHit(h, r.ms)
    timers.current.push(setTimeout(() => setAnim({ ms: cur, step: 'hit', h }), 150))
    timers.current.push(setTimeout(() => setAnim({ ms: r.ms, step: 'float', h }), 150 + Math.max(220, w)))
    timers.current.push(setTimeout(() => { setAnim(null); if (r.ms.over) setRes({ match: r.ms, ...r }) }, 150 + Math.max(220, w) + 900))
  }
  // juice: both hits land together — the bigger hit decides the sound; a dodge or guard clangs; a knockout rumbles
  const fxHit = (h, ms) => {
    const q = (x) => document.querySelector(`[data-board] [data-testid=${x}]`), sc = q('act-scene'), npcEl = q('tn-npc'), meEl = q('tn-me')
    const meAtk = TV.MOVES[h.me]?.grp === 'atk', npcAtk = TV.MOVES[h.npc]?.grp === 'atk'
    const big = Math.max(h.meHit || 0, h.npcHit || 0)
    const land = () => {
      if (h.meHit) { fx.impact(npcEl, { power: 0.6 + h.meHit / 4, crit: h.meHit >= 6 }); hurt(npcEl, { dir: 1, power: 0.6 + h.meHit / 5 }) }
      else if (meAtk) { sfx('block'); fx.ring(npcEl, { color: '#93c5fd', r: 60, width: 6 }); fx.spark(npcEl, { n: 10, colors: ['#e0f2fe', '#ffffff'], speed: 300 }) }
      if (h.npcHit) { fx.impact(meEl, { power: 0.6 + h.npcHit / 4, color: '#f87171' }); hurt(meEl, { dir: -1, power: 0.6 + h.npcHit / 5 }); flashEl(sc, 'rgba(244,63,94,.3)') }
      else if (npcAtk) { sfx('block'); fx.ring(meEl, { color: '#93c5fd', r: 60, width: 6 }); fx.spark(meEl, { n: 10, colors: ['#e0f2fe', '#ffffff'], speed: 300 }) }
      if (big) { sfx(big >= 6 ? 'crit' : 'hit'); if (big >= 6) setTimeout(() => sfx('clash'), 60); shake(sc, Math.min(2, 0.5 + big / 5)) }
      if (ms?.over) setTimeout(() => {
        const win = ms.result === 'win'
        sfx(win ? 'kill' : 'rumble'); faint(win ? npcEl : meEl, { dir: win ? 1 : -1 })
        if (win) setTimeout(() => hop(meEl, { h: 22, n: 2 }), 400)
        banner(win ? 'ชนะ!' : 'แพ้…', { tone: win ? 'gold' : 'red', sub: win ? N?.th && `ล้ม ${N.th} ได้` : '', y: 0.3 })
      }, 300)
    }
    if (!meAtk) cast(meEl, { color: '#60a5fa', ms: 380 })
    if (!npcAtk) cast(npcEl, { color: '#60a5fa', ms: 380 })
    if (meAtk && npcAtk) { lunge(meEl, npcEl, { reach: 0.42, onHit: () => { fx.spark({ x: (meEl.getBoundingClientRect().right + npcEl.getBoundingClientRect().left) / 2, y: meEl.getBoundingClientRect().top + 40 }, { n: 22, speed: 520 }); land() } }); lunge(npcEl, meEl, { reach: 0.42 }) }
    else if (meAtk) lunge(meEl, npcEl, { reach: 0.7, trail: h.meHit >= 6 ? '#fde047' : '#e0f2fe', onHit: land })
    else if (npcAtk) lunge(npcEl, meEl, { reach: 0.7, trail: '#fca5a5', onHit: land })
    else setTimeout(land, 200)
  }
  useEffect(() => { revive(document.querySelector('[data-board] [data-testid=tn-npc]')); revive(document.querySelector('[data-board] [data-testid=tn-me]')) }, [cur?.k, cur?.turn])
  useEffect(() => { if (cur && cur.turn === 0 && N) banner(`แมตช์ ${cur.k + 1}/4`, { tone: 'blue', sub: `พบกับ ${N.th}`, y: 0.3, sound: 'open' }) }, [cur?.k]) // eslint-disable-line react-hooks/exhaustive-deps
  const skip = () => { if (!anim) return; timers.current.forEach(clearTimeout); const a = anim; setAnim(null); if (a.ms.over) setRes({ match: a.ms }) }
  const claim = () => { const r = rpg.tourneyV3Claim(); if (r) setRes({ claim: r }) }
  const keys = {
    ...Object.fromEntries([...TV.BASIC, ...TV.EXTRA].map((m, i) => [KEYS[i], () => { if (!cur || anim) return; if (!P.moves.includes(m)) return; if (TV.EXTRA.includes(m)) setExtra(true); else setExtra(false); setSel(m) }])),
    Enter: () => (anim ? skip() : !tn ? rpg.tourneyV3Start(bracket, style, pas) : cur ? confirm() : st?.over ? claim() : null),
    Space: () => skip(),
  }

  /* ---------------- scene ---------------- */
  const side = (who, X, right) => X && (
    <div className={`absolute top-10 ${right ? 'right-1 text-right' : 'left-1'} w-[46%] z-10`} data-testid={`tn-bar-${who}`}>
      <div className="text-[11px] font-black text-white truncate" style={{ textShadow: '1px 1px 0 #000' }}>{who === 'me' ? 'คุณ' : N?.th} <span className="num">{X.hp}/{X.maxHp}</span></div>
      <div className="relative h-2.5 bg-slate-900/80 border border-slate-900 rounded overflow-hidden"><div className="hp-lag" style={{ width: `${(X.hp / X.maxHp) * 100}%`, ...(right ? { left: 'auto', right: 0 } : {}) }} /><div className={`hp-now h-full ${who === 'me' ? 'bg-emerald-500' : 'bg-rose-500'}`} style={{ width: `${(X.hp / X.maxHp) * 100}%`, ...(right ? { left: 'auto', right: 0 } : {}) }} /></div>
      <div className={`flex gap-2 mt-0.5 ${right ? 'justify-end' : ''}`}><Pips n={X.st} max={X.maxSt} on="bg-sky-400" label="ST" /><Pips n={X.f} max={X.maxF} on="bg-violet-400" label="สมาธิ" /></div>
    </div>)
  const big = typeof window !== 'undefined' && window.innerWidth >= 700 && window.innerHeight >= 500, fsz = big ? 168 : 100
  const pose = (m) => (anim && (anim.step === 'hit') && TV.MOVES[m]?.grp === 'atk' ? 'atk' : 'idle')
  const scene = (
    <div className="absolute inset-0">
      {show && side('me', show.me, false)}{show && side('npc', show.npc, true)}
      {show && <>
        <div className="absolute left-[18%] bottom-[14%]" data-testid="tn-me"><Actor who="hero" size={fsz} act={anim ? pose(anim.h.me) : 'idle'} /></div>
        <div className="absolute right-[18%] bottom-[14%]" style={{ filter: NPC_FX[show.npcId] }} data-testid="tn-npc"><Actor who={N.sprite} size={fsz} face="left" act={anim ? pose(anim.h.npc) : 'idle'} /></div>
      </>}
      {anim?.step === 'float' && <>
        <div className="absolute left-[22%] top-[50%] z-20"><span className="act-float text-[22px] font-black text-rose-300" style={{ textShadow: '2px 2px 0 #000' }} data-testid="tn-float-me">{anim.h.npcHit ? `−${anim.h.npcHit}` : TV.MOVES[anim.h.me].grp === 'def' || anim.h.redMe ? 'กันได้' : ''}</span></div>
        <div className="absolute right-[22%] top-[50%] z-20"><span className="act-float text-[22px] font-black text-amber-300" style={{ textShadow: '2px 2px 0 #000' }} data-testid="tn-float-npc">{anim.h.meHit ? `−${anim.h.meHit}` : 'ไม่โดน'}</span></div>
      </>}
      {anim && <div className="absolute inset-x-0 top-[38%] text-center z-20"><span className="bg-black/70 text-white rounded px-2 py-1 text-[14px] font-bold">{TV.MOVES[anim.h.me].icon} {TV.MOVES[anim.h.me].th} ⟷ {TV.MOVES[anim.h.npc].icon} {TV.MOVES[anim.h.npc].th}</span></div>}
      {tell && !anim && <div className="absolute inset-x-2 top-[38%] z-10 text-center" data-testid="tn-tell"><span className={`inline-block rounded-lg border-2 border-slate-900 px-2 py-1 text-[13px] font-bold ${tell.glow ? 'bg-violet-200' : 'bg-white/95'}`}>
        {N.th}: {tell.kind === 'exact' ? <>{TV.MOVES[tell.m].icon} {TV.MOVES[tell.m].th}</> : tell.kind === 'group' ? <>{TV.GROUP_TH[tell.grp]}{tell.glow ? ' · พลังเรืองแสง!' : ''}</> : <>{Object.entries(tell.prob).filter(([, p]) => p > 0.005).sort((a, b) => b[1] - a[1]).map(([g, p]) => `${TV.GROUP_TH[g]} ${Math.round(p * 100)}%`).join(' · ')}{tell.glow ? ' · พลังเรืองแสง!' : ''}</>}</span></div>}
    </div>)
  const hud = cur && <>
    <HudChip icon="🏟️" label="แมตช์" value={`${cur.k + 1}/4`} testid="tn-match" />
    <HudChip icon="⏱️" label="เทิร์น" value={cur.sd ? 'ต่อเวลา' : `${cur.turn + 1}/7`} tone={cur.sd ? 'warn' : 'plain'} testid="tn-turn" />
  </>

  /* ---------------- panel ---------------- */
  const startBox = !tn && <div className="space-y-2">
    <div className="text-[13px]">{v1 ? 'มีทัวร์นาเมนต์แบบเดิมค้างอยู่' : usedWeek ? 'สัปดาห์นี้แข่งไปแล้ว' : '4 แมตช์แบบแพ้คัดออก วันละ 1 แมตช์ 7 เทิร์น คู่แข่งเลือกท่าไว้ก่อนคุณเสมอ'}</div>
    <b className="text-[13px]">รุ่นการแข่ง</b>
    <div className="grid grid-cols-2 gap-1" role="radiogroup" aria-label="รุ่น">{Object.entries(TV.BRACKETS).map(([k, B]) => <button key={k} type="button" role="radio" aria-checked={bracket === k} className={`px-tab !flex-col !items-start min-h-[48px] ${bracket === k ? 'on' : ''}`} onClick={() => setBracket(k)} data-testid={`tn-br-${k}`}><b className="text-[13px]">{B.th}</b><span className="text-[10px]">{B.reveal === 'exact' ? 'เห็นท่าคู่แข่งตรง ๆ' : B.reveal === 'group' ? 'เห็นกลุ่มท่า' : 'เห็นโอกาสแต่ละกลุ่ม'}</span></button>)}</div>
    <b className="text-[13px]">สไตล์ของคุณ (ล็อกทั้งศึก)</b>
    <div className="grid grid-cols-2 gap-1" role="radiogroup" aria-label="สไตล์">{Object.entries(TV.STYLES).map(([k, S]) => <button key={k} type="button" role="radio" aria-checked={style === k} className={`px-tab !flex-col !items-start min-h-[48px] ${style === k ? 'on' : ''}`} onClick={() => setStyle(k)} data-testid={`tn-st-${k}`}><b className="text-[13px]">{S.th}</b><span className="text-[10px]">{S.what}</span></button>)}</div>
    <b className="text-[13px]">ท่าติดตัว ({pas.length}/{pSlots}) {pSlots === 0 ? '· ปลดช่องแรกที่ความชำนาญ Lv10' : pSlots === 1 ? '· ช่องที่สองที่ Lv20' : ''}</b>
    <div className="grid grid-cols-2 gap-1" data-testid="tn-passives">{TV.PASSIVE_IDS.map((id) => { const P2 = TV.PASSIVES[id], on = pas.includes(id); return <button key={id} type="button" disabled={!pSlots} aria-pressed={on} className={`px-tab !flex-col !items-start min-h-[48px] ${on ? 'on' : ''}`} onClick={() => setPas(on ? pas.filter((x) => x !== id) : [...pas, id].slice(-pSlots))} data-testid={`tn-p-${id}`}><b className="text-[12px]">{P2.icon} {P2.th}</b><span className="text-[10px]">{P2.what}</span></button> })}</div>
    <div className="text-[12px]" data-testid="tn-roster">คู่แข่งสัปดาห์นี้: {run.roster.map((id) => TV.NPCS[id].th).join(' → ')}</div></div>
  const opp = (cur || lastM) && N && <div className="px-inner p-2 text-[12px]" data-testid="tn-opp">{run.passives?.length > 0 && <div className="mb-0.5">ท่าติดตัวของคุณ: {run.passives.map((id) => `${TV.PASSIVES[id].icon} ${TV.PASSIVES[id].th}`).join(' · ')}</div>}<b className="text-[14px]">{N.th}</b> · นิสัย “{N.tell}” · {N.perk}{run.bracket === 'beginner' && N.role ? ' (รุ่นมือใหม่ไม่ใช้ความสามารถพิเศษ)' : ''}
    {show.hist.length > 0 && <div className="mt-0.5 text-slate-700">ล่าสุด: {show.hist.slice(-3).map((h) => `${TV.MOVES[h.me].th}/${TV.MOVES[h.npc].th}`).join(' · ')}</div>}</div>
  const bracketBar = st && <div className="flex gap-1" data-testid="tn-bracket">{run.roster.map((id, k) => { const m = st.matches[k]; return <span key={k} className={`flex-1 rounded border-2 px-1 py-0.5 text-[11px] text-center ${m?.over ? (m.result === 'win' ? 'bg-emerald-100 border-emerald-600' : m.result === 'draw' ? 'bg-amber-100 border-amber-600' : 'bg-rose-100 border-rose-600') : k === today ? 'border-amber-500 bg-white' : 'border-slate-300 bg-slate-50 text-slate-500'}`}>{k + 1}. {TV.NPCS[id].th}{m?.over ? ` ${m.result === 'win' ? '✔' : m.result === 'draw' ? '½' : '✕'}` : ''}</span> })}</div>
  const grid = cur && <div className="space-y-1">
    {P.moves.some((m) => TV.EXTRA.includes(m)) && <div className="flex gap-1">{[[false, 'ท่าหลัก'], [true, 'ท่าเสริม']].map(([v, l]) => <button key={l} type="button" className={`px-tab min-h-[36px] !text-[12px] ${extra === v ? 'on' : ''}`} onClick={() => setExtra(v)} data-testid={`tn-tab-${v ? 'extra' : 'basic'}`}>{l}</button>)}</div>}
    <div className="grid grid-cols-2 gap-1.5" data-testid="tn-moves">{moves.map((m) => { const M = TV.MOVES[m], w = why(m), i = [...TV.BASIC, ...TV.EXTRA].indexOf(m), e = !w && sel === m ? est(m) : null
      return <button key={m} type="button" disabled={!!w} onClick={() => setSel(m)} title={w || undefined} data-testid={`tn-mv-${m}`} className={`px-btn !flex-col !gap-0 min-h-[56px] ${sel === m ? 'ring-2 ring-amber-500' : ''}`}>
        <span className="text-[13px] font-bold"><EmoText text={M.icon} size={14} /> {M.th}{M.st ? ` · ${M.st}ST` : ''}{M.f ? ` · ${M.f}สมาธิ` : ''} <kbd className="hidden md:inline text-[10px] font-mono bg-white/70 border border-slate-400 rounded px-1">{(i + 1) % 10}</kbd></span>
        <span className="text-[10px] leading-tight">{w || e || M.what}</span></button> })}</div></div>
  const doneToday = st && !cur && !st.over && <div className="px-inner p-2 text-[13px]" data-testid="tn-wait">แมตช์วันนี้จบแล้ว ({lastM?.result === 'win' ? 'ชนะ' : lastM?.result === 'draw' ? 'เสมอ ผ่านเข้ารอบ' : 'แพ้'}) · แมตช์ถัดไปเปิดพรุ่งนี้</div>
  const panel = <div className="space-y-2 text-[14px]">{startBox}{bracketBar}{canRt && <button type="button" className="px-btn ready w-full justify-center min-h-[56px] font-black text-[16px]" onClick={rtGo} data-testid="tn-rt">⚔️ ขึ้นสังเวียนสู้จริง</button>}{cur && cur.turn === 0 && <div className="text-[12px] text-slate-600">{canRt ? 'สู้จริงได้แมตช์ละครั้ง หรือเลือกท่าแบบวางแผนด้านล่างแทนก็ได้' : 'ออกจากสังเวียนกลางคัน: แมตช์นี้ต่อด้วยแบบวางแผน'}</div>}{(!cur || cur.turn === 0) && <PracticeBtn rpg={rpg} game="duel" opt={{ bracket: tn ? run.bracket : bracket, k: 1, w: (N || TV.NPCS[run.roster[0]]).w }} look={{ npc: (N || TV.NPCS[run.roster[0]]).sprite, name: (N || TV.NPCS[run.roster[0]]).th, bg: 'bt_4' }} label="ซ้อมประลอง" />}{opp}{doneToday}{st?.over && <div className="px-inner p-2 text-[13px] font-bold" data-testid="tn-over">ศึกจบแล้ว: ชนะ {st.wins} เสมอ {st.draws}</div>}{grid}</div>
  const primary = !tn ? <ActBtn primary size="lg" disabled={usedWeek || v1} why={v1 ? 'มีศึกแบบเดิมค้างอยู่' : 'สัปดาห์นี้แข่งแล้ว'} onClick={() => rpg.tourneyV3Start(bracket, style, pas)} kbd="Enter" testid="tn-start">🏟️ ลงแข่ง</ActBtn>
    : anim ? <ActBtn size="lg" onClick={skip} kbd="Space" testid="tn-skip">ข้ามแอนิเมชัน</ActBtn>
    : cur ? <ActBtn primary size="lg" disabled={!sel} why="เลือกท่าก่อน" onClick={confirm} kbd="Enter" testid="tn-go">{sel ? `ยืนยัน: ${TV.MOVES[sel].th}` : 'เลือกท่า'}</ActBtn>
    : st?.over ? <ActBtn primary size="lg" onClick={claim} kbd="Enter" testid="tn-claim">🏆 สรุปศึกและรับรางวัล</ActBtn> : null
  const tree = <UpgradeTree game="tourney" prog={prog} week={wkp} activeRun={!!tn} onUpgrade={(t) => rpg.actUpgradeTrack('tourney', t)} />
  const book = <div className="space-y-2" data-testid="tn-book"><b>สถิติชนะคู่แข่ง 12 คน</b><div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">{TV.NPC_IDS.map((id) => { const n2 = prog.best?.[id] || 0; return <div key={id} className={`rounded border-2 p-1.5 text-[12px] ${n2 ? 'bg-white border-slate-400' : 'bg-slate-100 border-slate-300 text-slate-500'}`}><b>{TV.NPCS[id].th}</b><span className="block">{n2 ? `ชนะ ${n2} ครั้ง` : 'ยังไม่เคยชนะ'} · {TV.NPCS[id].tell}</span></div> })}</div>
    <div className="text-[12px]">สไตล์ที่ใช้: {Object.entries(TV.STYLES).map(([k, S]) => `${S.th} ${prog.masteryByContent?.[k] || 0}`).join(' · ')} แมตช์</div></div>
  const howto = <div className="space-y-1.5 text-[14px]"><b>วิธีเล่น</b><ol className="list-decimal pl-5 space-y-1"><li>คู่แข่งเลือกท่าไว้ก่อนคุณเสมอ ป้ายบอกท่าเป็นความจริงตามรุ่น</li><li>ทั้งสองฝ่ายออกท่าพร้อมกัน: ฟันเร็วตัดการรวมสมาธิ · การ์ดลด 4 · หลบกันฟันหนัก/ท่าไม้ตาย · สวนกลับลงโทษคนที่บุก</li><li>ST ฟื้นทุกเทิร์น +1 (การ์ด/รวมสมาธิ +2) · สมาธิครบ 3 ใช้ท่าไม้ตาย</li><li>ครบ 7 เทิร์นวัด HP เหลือ → ดาเมจที่ทำ → สมาธิ → ST ถ้ายังเท่าต่อเวลา 1 เทิร์น</li><li>ชนะ 4 แมตช์ = แชมป์ · เสมอได้ครึ่งแต้มและผ่านเข้ารอบ · แพ้ตกรอบ</li></ol></div>
  const resM = res?.match
  return (
    <ActivityShell id="tourney" title={title} status={tn ? `${TV.BRACKETS[run.bracket].th} · ${TV.STYLES[run.style].th}` : 'เลือกรุ่นและสไตล์'} onClose={onClose} bg="bt_1" hud={hud} keys={keys}
      onCancel={() => { if (anim) { skip(); return true } if (sel) { setSel(null); return true } return false }}
      shortcuts={[['1–7', 'ท่าหลัก'], ['8–0', 'ท่าเสริม'], ['Enter', 'ยืนยัน'], ['Space', 'ข้ามแอนิเมชัน']]}
      scene={scene} panel={panel} primary={primary} tabs={{ upgrade: tree, collection: book, howto }}
      overlay={rt ? <ArcadePlay rpg={rpg} game="duel" seed={`${tn?.id}:${rt.k}`} opt={rt.opt} look={{ npc: rt.npc.sprite, name: rt.npc.th, bg: 'bt_4' }} quitText="ยอมออก (ไปเล่นแบบวางแผน)" skipText="เล่นแบบวางแผนแทน" gain="ผลบนสังเวียนคือผลของแมตช์นี้" onDone={rtEnd} /> : strike ? <TourneyStrike seed={strike.seed} npcSprite={TV.NPCS[cur?.npcId]?.sprite || "hero"} moveTh={TV.MOVES[strike.m]?.th || ''} onDone={land} /> : res && (res.claim ? <ResultSheet outcome={res.claim.medal ? 'win' : 'fail'} medal={res.claim.medal} title={res.claim.medal ? `ทัวร์นาเมนต์ · ${MEDAL_TH[res.claim.medal]}` : 'ตกรอบ'} why={[`ชนะ ${res.claim.st.wins} · เสมอ ${res.claim.st.draws} · แต้ม ${res.claim.st.credits}`, 'แชมป์ = ชนะครบ 4 · เงิน ≥3 แต้ม · ทองแดง ≥2 แต้ม']} reward={[`🎟️ ตั๋ว +${res.claim.added}${res.claim.over ? ` (เกินเพดานสัปดาห์ ${res.claim.over})` : ''}`, `📦 วัสดุ +${res.claim.mats}`]} actions={[{ label: 'ตกลง', primary: true, onClick: () => setRes(null), testid: 'tn-ok' }]} />
        : <ResultSheet outcome={resM.result === 'win' ? 'win' : resM.result === 'draw' ? 'partial' : 'fail'} title={resM.result === 'win' ? `ชนะ ${TV.NPCS[resM.npcId].th}!` : resM.result === 'draw' ? 'เสมอ · ผ่านเข้ารอบ (ครึ่งแต้ม)' : `แพ้ ${TV.NPCS[resM.npcId].th}`}
          why={[`HP ${resM.me.hp} : ${resM.npc.hp} · ดาเมจที่ทำ ${resM.me.dealt} : ${resM.npc.dealt}`, resM.how === 'ko' ? 'น็อกเอาต์' : resM.how === 'sd' ? 'ตัดสินในเทิร์นต่อเวลา' : 'ครบ 7 เทิร์น ตัดสินตาม HP/ดาเมจ/สมาธิ/ST', ...reviewLines(run, tn, resM)]}
          reward={[{ e: '⏳', v: 'จบศึก', tip: 'ตั๋วและวัสดุจ่ายตอนจบศึก', tone: 'info' }]} progress={res.xp != null ? { xp: res.xp, tk: res.tk, over: res.xpOver, levelUp: res.levelUp } : undefined} actions={[{ label: 'ตกลง', primary: true, onClick: () => setRes(null), testid: 'tn-ok' }]} />)} />)
}
