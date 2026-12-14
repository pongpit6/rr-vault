/**
 * Crystal Duel FB-01 match screen (Playmat V2). Rules + bots: src/lib/duel/fb/engine.js (port of the FB-01
 * reference engine, Approved A); one human seat through src/lib/duel/fb/match.js.
 * Layout: opponent HUD on top, 3 lanes (field row + unit row per side) in the middle, our HUD + hand at the bottom.
 * Portrait phones keep the 3 columns (no forced rotation); landscape / desktop adds a side rail (log, quests).
 * Every number shown comes from the engine state: real cost, effective ATK with its sources, armor, shield, statuses.
 */
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import CARDS from '../lib/duel/cards.json'
import DECKS from '../lib/duel/decks.json'
import { newMatch, answer, cancel, cancelable, LEVELS, POLICY_TH, LANE_TH, WIN_AT, MAX_ROUNDS, dieOf, botGoesFirst } from '../lib/duel/fb/match.js'
import { Actor, Float } from './GameScene'
import { EmoText } from './px'
import { C, RAR, nm, kindTh, Art, DuelCard } from './DuelCard'
import { sfx } from '../lib/sfx'

const ENGINE_CARDS = Object.fromEntries(CARDS.map((c) => [c.id, c]))
const PRESET = Object.fromEntries(DECKS.presets.map((d) => [d.id, d]))
const LANES = [0, 1, 2]
const KIND_TH = { base: 'ค่าพื้นฐาน', stack: 'พลังสะสมติดตัว (สูงสุด +3)', round: 'บัฟชั่วคราวรอบนี้', aura: 'ออร่า/ความสามารถต่อเนื่อง' }
const DELAY = { roundStart: 1100, turnStart: 450, deploy: 420, attach: 380, field: 380, tactic: 520, attack: 380, combat: 520, damage: 360, death: 420, reaction: 900, move: 360, swap: 380, bounce: 400, withdraw: 380, revive: 420, leader: 650, archive: 600, quest: 300, questStart: 380, score: 1500, draw: 220, mill: 450, heal: 320, end: 0, turnEnd: 120 }

/* ---------------- text ---------------- */
const whoOf = (side, H, foeName) => (side === H ? 'เรา' : foeName)
export function feedLine(e, H, foeName) {
  const w = whoOf(e.side ?? e.pid, H, foeName), L = (l) => `เลน${LANE_TH[l]}`
  switch (e.type) {
    case 'roundStart': return `— รอบ ${e.round} — ${e.first === H ? 'เรา' : foeName}เริ่มก่อน · มานา เรา ${e.mana[H]} / ${foeName} ${e.mana[1 - H]}`
    case 'turnStart': return `เทิร์น${whoOf(e.pid, H, foeName)}`
    case 'deploy': return `${w}ลง ${nm(e.card)} ${L(e.lane)}${e.via === 'ninja' ? ' (สลับเงานินจา)' : e.via ? ` (จาก ${nm(e.via)})` : ''}`
    case 'attach': return `${w}ติด ${nm(e.card)} ให้ยูนิต${L(e.lane)}`
    case 'field': return `${w}วางสนาม ${nm(e.card)} ${L(e.lane)}`
    case 'questStart': return `${w}เริ่มภารกิจ ${nm(e.card)}`
    case 'quest': return `📜 ภารกิจ ${nm(e.card)} ${e.progress}/${e.target}${e.progress >= e.target ? ' สำเร็จ!' : ''}`
    case 'tactic': return `${w}ใช้ ${nm(e.card)}`
    case 'attack': return `⚔ ${w}: ${nm(e.card)} โจมตี ${nm(e.target)} (${L(e.lane)})`
    case 'combat': return `ปะทะ ${L(e.lane)}: ผู้ป้องกัน −${e.toDef} · ผู้โจมตีโดนสวน −${e.toAtk}`
    case 'damage': return `${nm(e.card)} (${w}) โดน ${e.n}`
    case 'heal': return `${nm(e.card)} (${w}) ฟื้น +${e.n}`
    case 'death': return `💀 ${nm(e.card)} ของ${w}${e.banish ? 'ถูกเนรเทศ' : 'ตาย'}`
    case 'reaction': return `🛡 ${w}ตอบโต้ด้วย ${nm(e.card)}`
    case 'move': return `${w}ย้าย ${nm(e.card)} ${LANE_TH[e.from]}→${LANE_TH[e.to]}`
    case 'swap': return `${w}สลับยูนิตเลน${LANE_TH[e.lanes[0]]}กับ${LANE_TH[e.lanes[1]]}`
    case 'bounce': return `${nm(e.card)} ของ${w}ถูกเด้งกลับมือ`
    case 'withdraw': return `${w}ถอน ${nm(e.card)} กลับขึ้นมือ`
    case 'revive': return `${w}ชุบชีวิต ${nm(e.card)} ${L(e.lane)}`
    case 'leader': return `👑 ${w}ใช้ผู้นำ ${nm(e.card)}`
    case 'archive': return `${w}ใช้ Archive คืน ${e.n} ใบไว้ใต้กอง`
    case 'draw': return e.out ? `${w}ต้องจั่วแต่กองหมด!` : e.source === 'turn' ? `${w}จั่ว ${e.n}` : e.source === 'comeback' ? `${w}จั่วเพิ่ม 1 (ตามหลัง)` : `${w}จั่ว ${e.n} จากเอฟเฟกต์`
    case 'mill': return `กองจั่วของ${w}ถูกทิ้ง ${e.n} ใบ`
    case 'score': return e.round > 1 ? `จบรอบ ${e.round}: เรา +${e.gained[H]} · ${foeName} +${e.gained[1 - H]} (รวม ${e.score[H]}–${e.score[1 - H]})` : 'จบรอบ 1 (รอบแรกยังไม่นับแต้ม)'
    case 'end': return endText(e, H, foeName)
    default: return null
  }
}
const REASON_TH = { score: 'ถึงแต้มชนะ', tiebreak: 'ครบ 7 รอบ ตัดสินด้วยแต้ม/จำนวนยูนิต/HP รวม', deck_out: 'กองจั่วหมด (Deck-out)', draw: 'เสมอ' }
function endText(e, H, foeName) {
  const s = `${e.score[H]}–${e.score[1 - H]}`
  if (e.winner === -1 || e.winner == null) return `เสมอ ${s}`
  return e.winner === H ? `เราชนะ ${s}! (${REASON_TH[e.reason] || e.reason})` : `${foeName}ชนะ ${s} (${REASON_TH[e.reason] || e.reason})`
}

/* ---------------- small pieces ---------------- */
function Chip({ children, className = '', title, onClick, testid }) {
  const T = onClick ? 'button' : 'span'
  return <T type={onClick ? 'button' : undefined} title={title} onClick={onClick} data-testid={testid} className={`inline-flex items-center gap-0.5 px-1 rounded border border-slate-900 text-[11px] font-bold leading-tight ${className}`}>{children}</T>
}
function Bar({ n, max, color }) {
  return <span className="inline-flex gap-[2px]">{Array.from({ length: max }, (_, k) => <span key={k} className="inline-block w-[7px] h-[9px] border border-slate-900" style={{ background: k < n ? color : 'transparent' }} />)}</span>
}

function UnitTile({ u, mine, hot, onClick, float, lunge, testid }) {
  const c = C[u.id], up = u.atk > (c?.atk ?? 0), down = u.atk < (c?.atk ?? 0)
  return (
    <button type="button" onClick={onClick} data-testid={testid}
      className={`relative w-full h-full rounded-md border-2 overflow-hidden text-left ${hot ? 'border-amber-300 duel-hot bg-amber-300/25' : mine ? 'border-emerald-300/60 bg-emerald-950/40' : 'border-rose-300/60 bg-rose-950/40'} ${lunge ? (mine ? 'duel-lunge-up' : 'duel-lunge-down') : ''}`}>
      <div key={u.uid} className="absolute inset-0 duel-enter" style={{ '--from': mine ? '40px' : '-40px' }}>
        <Art src={c?.art} className="absolute inset-x-0 top-0 h-[62%] w-full" style={{ objectPosition: 'center bottom', filter: u.frozen ? 'hue-rotate(160deg) saturate(1.5)' : undefined }} />
        <div className="absolute inset-x-0 bottom-0 bg-slate-950/85 px-0.5 pb-0.5">
          <div className="text-[10px] text-white font-bold truncate leading-tight">{c?.name}</div>
          <div className="flex items-center gap-0.5">
            <span className={`text-[12px] font-black px-0.5 rounded ${up ? 'bg-lime-400 text-lime-950' : down ? 'bg-slate-400 text-slate-950' : 'bg-rose-600 text-white'}`} title="พลังโจมตีตอนนี้">⚔{u.atk}</span>
            <span className={`text-[12px] font-black px-0.5 rounded ${u.hp < u.max ? 'bg-red-700 text-white duel-hurt' : u.max > (c?.hp ?? 0) ? 'bg-lime-400 text-lime-950' : 'bg-emerald-600 text-white'}`} title={`HP ${u.hp}/${u.max}`}>❤{u.hp}{u.hp < u.max ? `/${u.max}` : ''}</span>
          </div>
        </div>
        <div className="absolute left-0.5 top-0.5 flex flex-col gap-0.5 items-start">
          {u.ready && !u.attacked && <span className="text-[10px] font-black bg-amber-300 text-slate-950 px-0.5 rounded border border-slate-900" title="พร้อมโจมตี">✦พร้อม</span>}
          {u.attacked && <span className="text-[10px] font-black bg-slate-300 px-0.5 rounded border border-slate-900" title="โจมตีไปแล้วรอบนี้">✓ตีแล้ว</span>}
          {!u.ready && !u.attacked && <span className="text-[10px] font-bold bg-slate-700 text-white px-0.5 rounded border border-slate-900" title="ยังไม่พร้อม (เพิ่งลง/ย้าย)">ไม่พร้อม</span>}
          {u.shield > 0 && <span className="text-[10px] font-black bg-sky-200 px-0.5 rounded border border-slate-900" title="โล่">🛡{u.shield}</span>}
          {u.armor > 0 && <span className="text-[10px] font-black bg-zinc-200 px-0.5 rounded border border-slate-900" title="เกราะ (ลดการโจมตีครั้งแรกของรอบ)">⛨{u.armor}</span>}
          {u.frozen && <span className="text-[10px] font-black bg-cyan-200 px-0.5 rounded border border-slate-900" title="ถูกตรึง: ย้ายไม่ได้">❄</span>}
          {u.poison && <span className="text-[10px] font-black bg-violet-300 px-0.5 rounded border border-slate-900" title="พิษ: เสีย 1 HP ตอนจบรอบ">☠</span>}
        </div>
        {u.att.length > 0 && <div className="absolute right-0.5 top-0.5 flex flex-col gap-0.5">{u.att.map((id, k) => <Art key={k} src={C[id]?.art} title={`ติด: ${nm(id)}`} className="w-5 h-5 bg-amber-100 border border-slate-900 rounded" />)}</div>}
      </div>
      {float && <Float key={float.k} text={float.t} color={float.c} style={{ position: 'absolute', left: '50%', top: 6, transform: 'translateX(-50%)', fontSize: 18, zIndex: 4 }} />}
    </button>
  )
}

function FieldSlot({ id, mine, hot, onClick, testid }) {
  return (
    <button type="button" onClick={onClick} data-testid={testid}
      className={`relative w-full h-full rounded border text-[10px] leading-tight overflow-hidden flex items-center gap-1 px-0.5 ${hot ? 'border-amber-300 duel-hot bg-amber-300/25' : id ? (mine ? 'border-emerald-300/50 bg-emerald-900/40' : 'border-rose-300/50 bg-rose-900/40') : 'border-dashed border-white/20 bg-black/10'}`}>
      {id ? <><Art src={C[id]?.art} className="w-6 h-6 shrink-0" /><span className="text-white/90 truncate">{nm(id)}</span></> : <span className="text-white/35 mx-auto">สนาม</span>}
    </button>
  )
}

/* ---------------- dice ---------------- */
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
function DieFace({ n, size = 96 }) {
  return <div className="grid grid-cols-3 grid-rows-3 bg-white border-4 border-slate-900 rounded-xl p-2 shadow-lg" style={{ width: size, height: size }}>{Array.from({ length: 9 }, (_, k) => <span key={k} className="grid place-items-center">{PIPS[n].includes(k) && <span className="rounded-full bg-slate-900" style={{ width: size / 6, height: size / 6 }} />}</span>)}</div>
}
function DiceRoll({ foe, seed, onStart, onExit }) {
  const [guess, setGuess] = useState(null), [phase, setPhase] = useState('guess'), [face, setFace] = useState(1)
  const die = dieOf(seed), right = guess && (die % 2 === 1) === (guess === 'odd'), botFirst = botGoesFirst(seed)
  useEffect(() => {
    if (phase !== 'roll') return
    let k = 0
    const t = setInterval(() => { k++; setFace(1 + ((k * 5 + die) % 6)); if (k >= 12) { clearInterval(t); setFace(die); setPhase('done'); sfx(right ? 'coin' : 'hit') } }, 100)
    return () => clearInterval(t)
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(
    <div className="fixed inset-0 z-[95] flex flex-col items-center justify-center gap-4 p-3 select-none text-white text-center" style={{ background: 'radial-gradient(circle at 50% 45%, #1e3a5f, #0b1220 70%)' }} data-testid="duel-dice">
      <div className="text-[20px] font-black flex items-center gap-2"><Actor who="hero" size={36} />ทอยเต๋าเลือกคนเริ่ม<Actor who={foe.sprite} size={36} face="left" /></div>
      <div className="h-[130px] grid place-items-center"><div key={phase} className={phase === 'roll' ? 'duel-die-roll' : phase === 'done' ? 'duel-die-land' : ''}><DieFace n={phase === 'guess' ? 6 : face} /></div></div>
      {phase === 'guess' && <>
        <div className="text-[15px]">ทายก่อนทอย: <b>คี่</b> หรือ <b>คู่</b>? ทายถูก = เราเลือกเล่นก่อน/หลัง</div>
        <div className="flex gap-2">{[['odd', 'คี่ (1 3 5)'], ['even', 'คู่ (2 4 6)']].map(([k, t]) => <button key={k} type="button" className={`px-btn text-[16px] !px-5 ${guess === k ? 'ready' : ''}`} onClick={() => setGuess(k)} data-testid={`dice-${k}`}>{t}</button>)}</div>
        <button type="button" className="px-btn ready text-[18px] !px-8" disabled={!guess} onClick={() => setPhase('roll')} data-testid="dice-roll">🎲 ทอย!</button>
      </>}
      {phase === 'roll' && <div className="text-[16px] text-white/80">กำลังกลิ้ง...</div>}
      {phase === 'done' && <div className="flex flex-col items-center gap-2 duel-pop" data-testid="dice-result" data-right={right ? 1 : 0}>
        <div className="text-[18px] font-black">ออก {die} ({die % 2 ? 'คี่' : 'คู่'}) · {right ? 'ทายถูก! เลือกได้เลย' : `ทายผิด · ${foe.name} เลือก`}</div>
        {right ? <div className="flex gap-2">
          <button type="button" className="px-btn ready text-[16px] !px-5" onClick={() => onStart(true)} data-testid="dice-first">⚡ เล่นก่อน (+1 มานารอบแรก)</button>
          <button type="button" className="px-btn text-[16px] !px-5" onClick={() => onStart(false)} data-testid="dice-second">🛡 เล่นทีหลัง</button>
        </div> : <>
          <div className="text-[15px]">{foe.name} {botFirst ? 'ขอเล่นก่อน → เราเล่นทีหลัง' : 'ให้เราเล่นก่อน'}</div>
          <button type="button" className="px-btn ready text-[16px] !px-5" onClick={() => onStart(!botFirst)} data-testid="dice-go">ไปต่อ</button>
        </>}
        <div className="text-[12px] text-white/60">รอบคี่ฝ่ายที่เล่นก่อนเริ่ม · รอบคู่อีกฝ่ายเริ่ม · ฝ่ายเริ่มก่อนได้มานา +1 เฉพาะรอบ 1</div>
      </div>}
      <button type="button" className="px-btn text-[13px]" onClick={() => onExit(null, false)}>กลับ (ไม่นับผล)</button>
    </div>, document.body)
}

/* ---------------- mulligan ---------------- */
function Mulligan({ g, foe, onAnswer, onInfo, onExit }) {
  const [marked, setMarked] = useState(() => new Set())
  const hand = g.need.hand
  const toggle = (k) => setMarked((m) => { const n = new Set(m); if (n.has(k)) n.delete(k); else n.add(k); return n })
  return (
    <div className="fixed inset-0 z-[95] flex flex-col items-center justify-center gap-2 p-2 select-none overflow-y-auto" style={{ background: 'radial-gradient(circle at 50% 40%, #3b1f5c, #140b1c 70%)' }} data-testid="duel-mulligan">
      <div className="text-center text-white">
        <div className="text-[19px] font-black flex items-center gap-2 justify-center"><Actor who={foe.sprite} size={34} face="left" />ไพ่เปิดมือ 5 ใบ · เลือกใบที่อยากเปลี่ยน</div>
        <div className="text-[13px] text-white/75">แตะการ์ด = ทำเครื่องหมายเปลี่ยน · ⓘ ดูเต็ม · เปลี่ยนได้ 0–5 ใบครั้งเดียว (จั่วใบใหม่ก่อน แล้วสับใบที่คืนเข้ากอง)</div>
      </div>
      <div className="flex flex-wrap gap-2 justify-center">
        {hand.map((id, k) => { const c = C[id], on = marked.has(k); return (
          <div key={k} className="duel-deal flex flex-col items-center" style={{ animationDelay: `${k * 0.15}s`, width: 140 }}>
            <button type="button" onClick={() => toggle(k)} className={`relative transition ${on ? 'translate-y-2 opacity-60' : ''}`} data-testid={`mull-${k}`} data-on={on ? 1 : 0}>
              <DuelCard id={id} size={110} as="div" />
              {on && <span className="absolute inset-0 grid place-items-center text-[60px] font-black text-rose-500 duel-pop" style={{ textShadow: '3px 3px 0 #000' }}>✕</span>}
            </button>
            <div className={`mt-1 w-full rounded border-2 p-1 text-[11px] leading-snug ${on ? 'bg-rose-100 border-rose-500' : 'bg-amber-50 border-slate-900'}`} data-testid={`mull-text-${k}`}>
              <div className="flex items-start gap-1"><b className="flex-1 text-[12px]">{c?.name}</b><button type="button" className="text-[13px] leading-none px-1 bg-sky-200 border border-slate-900 rounded" onClick={() => onInfo({ what: 'card', id })} aria-label="รายละเอียด">ⓘ</button></div>
              <div className="text-slate-600 text-[10px]">{kindTh(c)}{c?.tribe ? ` · ${c.tribe}` : ''}</div>
              <div className="max-h-[90px] overflow-y-auto">{c?.rules || '—'}</div>
            </div>
          </div>) })}
      </div>
      <div className="flex flex-wrap gap-2 justify-center">
        <button type="button" className="px-btn ready text-[16px] !px-5" onClick={() => onAnswer([...marked])} data-testid="mull-go">{marked.size ? `เปลี่ยน ${marked.size} ใบ` : 'เก็บไว้ทั้งหมด'}</button>
        <button type="button" className="px-btn text-[15px]" onClick={() => onAnswer([0, 1, 2, 3, 4])} data-testid="mull-all">เปลี่ยนทั้งหมด</button>
        <button type="button" className="px-btn text-[13px]" onClick={() => onExit(null, false)}>กลับ (ไม่นับผล)</button>
      </div>
    </div>
  )
}

/* short landscape screens (phones turned sideways, small laptops): board left, HUD + hand right */
function useWide() {
  const get = () => typeof window !== 'undefined' && window.innerWidth > window.innerHeight * 1.25 && window.innerHeight < 700
  const [w, setW] = useState(get)
  useEffect(() => { const f = () => setW(get()); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f) }, [])
  return w
}

/* ---------------- the match ---------------- */
export function FbMatch({ setup, onExit, onDone }) {
  const { live } = setup
  const seedRef = useRef(live.seed ?? ((Math.random() * 2 ** 31) | 0))
  const gRef = useRef(null)
  const [first, setFirst] = useState(null)
  const [, force] = useReducer((x) => x + 1, 0)
  if (first == null) return <DiceRoll foe={setup.foe} seed={seedRef.current} onStart={setFirst} onExit={onExit} />
  if (!gRef.current) {
    const foeDeck = PRESET[live.deck] ?? DECKS.presets[0]
    const policy = setup.policy || LEVELS[live.level]?.policy || 'legacy'
    gRef.current = newMatch({ cards: ENGINE_CARDS, human: { id: 'me', list: live.my.list, leader: live.my.leader }, foe: { id: foeDeck.id, list: foeDeck.list, leader: foeDeck.leader }, seed: seedRef.current, first, policy })
    gRef.current.autoReact = !!setup.autoReact
  }
  return <Table g={gRef.current} setup={setup} onExit={onExit} onDone={onDone} redraw={force} />
}

function Table({ g, setup, onExit, onDone, redraw }) {
  const foe = setup.foe, foeName = foe.name, H = g.seat
  const evs = g.events
  const [shown, setShown] = useState(0)
  const [sel, setSel] = useState(null) // detail sheet: {what:'hand',i} | {what:'unit',side,lane} | {what:'field',side,lane} | {what:'card',id} | {what:'grave',side} | {what:'leader',side} | {what:'quest',side,k}
  const [aim, setAim] = useState(null) // leader target picking: {k:'leader'}
  const [log, setLog] = useState(false), [leave, setLeave] = useState(false)
  const [reward, setReward] = useState(null), reported = useRef(false)
  const caught = shown >= evs.length
  const wide = useWide()
  const view = caught ? g.view : (evs[Math.max(0, shown - 1)]?.snap ?? g.view)
  const cur = !caught && shown > 0 ? evs[shown - 1] : null
  // playback: one engine event at a time (state snapshot per event)
  useEffect(() => {
    if (caught) return
    const ev = evs[shown]
    const t = setTimeout(() => setShown((s) => Math.min(evs.length, s + 1)), DELAY[ev?.type] ?? 200)
    return () => clearTimeout(t)
  }, [shown, evs.length, caught]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (cur?.type === 'death') sfx('hit'); else if (cur?.type === 'combat') sfx('hit'); else if (cur?.type === 'score' && cur.gained?.[H] > 0) sfx('coin') }, [cur?.seq]) // eslint-disable-line react-hooks/exhaustive-deps
  // finish
  useEffect(() => {
    if (!g.over || !caught || reported.current) return
    reported.current = true
    const r = g.result, res = r.winner === H ? 'win' : r.winner === -1 || r.winner == null ? 'draw' : 'loss'
    Promise.resolve(onDone(res, { played: r.played, rounds: r.rounds, score: [r.score[H], r.score[1 - H]] })).then((x) => setReward(x || { none: true }))
  })
  const act = (kind, v) => { setSel(null); setAim(null); answer(g, kind, v); redraw() }
  const need = caught ? g.need : null
  const opts = need?.kind === 'action' ? need.options : null
  const me = view?.me, op = view?.foe
  const lines = useMemo(() => evs.slice(0, shown).map((e) => [e.seq, feedLine(e, H, foeName), e]).filter((x) => x[1]), [shown, evs, H, foeName])
  if (!view) return null
  if (need?.kind === 'mulligan') return createPortal(<><Mulligan g={g} foe={foe} onAnswer={(v) => act('mulligan', v)} onInfo={setSel} onExit={onExit} />{sel && <Sheet view={view} sel={sel} setSel={setSel} foeName={foeName} opts={null} act={act} />}</>, document.body)

  // board highlights for the current pick
  const hotUnit = (side, lane) => {
    if (aim?.k === 'leader') return side === 'me' && opts?.leader.targets?.includes(lane)
    if (!need) return false
    if (['pick:ally', 'pick:enemy', 'pick:attach'].includes(need.kind)) return need.options.some(([o, l]) => (o === H ? 'me' : 'foe') === side && l === lane)
    if (['deployLane', 'pick:lane'].includes(need.kind)) return side === 'me' && need.options.includes(lane)
    return false
  }
  const hotField = (side, lane) => need?.kind === 'fieldLane' && side === 'me' && need.options.includes(lane)
  const tapUnit = (side, lane) => {
    if (aim?.k === 'leader' && side === 'me' && opts?.leader.targets?.includes(lane)) return act('action', { k: 'leader', target: lane })
    if (need && ['pick:ally', 'pick:enemy', 'pick:attach'].includes(need.kind)) { const o = need.options.find(([ow, l]) => (ow === H ? 'me' : 'foe') === side && l === lane); if (o) return act(need.kind, o) }
    if (need && ['deployLane', 'pick:lane'].includes(need.kind) && side === 'me' && need.options.includes(lane)) return act(need.kind, lane)
    const u = (side === 'me' ? me : op).units[lane]
    if (u) setSel({ what: 'unit', side, lane })
  }
  const tapField = (side, lane) => {
    if (hotField(side, lane)) return act('fieldLane', lane)
    const f = (side === 'me' ? me : op).fields[lane]
    if (f) setSel({ what: 'field', side, lane })
  }
  const floatFor = (side, lane) => {
    if (!cur) return null
    const s = (cur.side ?? cur.pid) === H ? 'me' : 'foe'
    if (cur.type === 'damage' && s === side && cur.lane === lane) return { k: cur.seq, t: `-${cur.n}`, c: '#f87171' }
    if (cur.type === 'heal' && s === side && cur.lane === lane) return { k: cur.seq, t: `+${cur.n}`, c: '#86efac' }
    if (cur.type === 'combat' && cur.lane === lane) { const atkSide = s, n = side === atkSide ? cur.toAtk : cur.toDef; return n ? { k: cur.seq, t: `-${n}`, c: '#f87171' } : null }
    if (cur.type === 'reaction' && s === side && cur.lane === lane) return { k: cur.seq, t: '🛡', c: '#7dd3fc' }
    return null
  }
  const lungeAt = (side, lane) => cur?.type === 'attack' && ((cur.side === H) === (side === 'me')) && cur.lane === lane
  const lanePts = (l) => (me.units[l] && !op.units[l] ? 'me' : op.units[l] && !me.units[l] ? 'foe' : me.units[l] ? 'both' : 'none')
  const banner = cur && (cur.type === 'roundStart' || cur.type === 'score' || cur.type === 'reaction' || cur.type === 'leader' || cur.type === 'tactic') ? feedLine(cur, H, foeName) : null
  const myTurn = !!opts
  const listPick = need && !['action', 'pick:ally', 'pick:enemy', 'pick:attach', 'deployLane', 'pick:lane', 'fieldLane'].includes(need.kind)

  const Side = ({ s, v }) => (
    <div className={`flex items-center gap-1 flex-wrap text-[11px] text-white ${s === 'foe' ? '' : ''}`}>
      {s === 'foe' ? <Actor who={foe.sprite} size={30} face="left" /> : <Actor who="hero" size={30} />}
      <b className="text-[12px] max-w-[90px] truncate">{s === 'foe' ? foeName : 'เรา'}</b>
      <Chip className="bg-amber-300 text-slate-950" title={`แต้ม (ชนะที่ ${WIN_AT})`} testid={`score-${s}`}>★ {v.score}/{WIN_AT}</Chip>
      <Chip className="bg-sky-300 text-slate-950" title="มานาที่เหลือรอบนี้ (ใช้ตอบโต้ได้)" testid={`mana-${s}`}><img src="./sprites/duel_mana.png" alt="" className="w-3.5 h-3.5" style={{ imageRendering: 'pixelated' }} />{v.mana}</Chip>
      {v.discount > 0 && <Chip className="bg-lime-300 text-slate-950" title="ส่วนลดการ์ดใบถัดไป (สูงสุด 2)">−{v.discount}</Chip>}
      {v.pendingDiscount > 0 && <Chip className="bg-lime-100 text-slate-950" title="ส่วนลดที่รอใช้เทิร์นถัดไปของตัวเอง (R06b)">⏳−{v.pendingDiscount}</Chip>}
      <Chip className="bg-slate-200 text-slate-950" title="ไพ่ในมือ (สูงสุด 8)">✋{v.handN}</Chip>
      <Chip className="bg-slate-200 text-slate-950" title="กองจั่ว"><img src="./sprites/duel_cardback.png" alt="" className="w-2.5 h-3.5" style={{ imageRendering: 'pixelated' }} />{v.deckN}</Chip>
      <Chip className="bg-stone-300 text-slate-950" title="สุสาน (แตะดู)" onClick={() => setSel({ what: 'grave', side: s })} testid={`grave-${s}`}><img src="./sprites/duel_grave.png" alt="" className="w-3.5 h-3.5" style={{ imageRendering: 'pixelated' }} />{v.grave.length}</Chip>
      {v.banished.length > 0 && <Chip className="bg-purple-200 text-slate-950" title="ถูกเนรเทศ">✧{v.banished.length}</Chip>}
      <Chip className={v.leader.used ? 'bg-slate-500 text-white line-through' : 'bg-yellow-200 text-slate-950'} title="ผู้นำ (ใช้ได้ครั้งเดียวต่อเกม)" onClick={() => setSel({ what: 'leader', side: s })} testid={`leader-${s}`}>👑{nm(v.leader.id).slice(0, 10)}</Chip>
      {[0, 1].map((k) => { const q = v.quests[k]; return <Chip key={k} className={q ? 'bg-orange-200 text-slate-950' : 'bg-transparent text-white/40 border-white/30'} title={q ? `ภารกิจ ${nm(q.id)} ${q.progress}/${q.target}` : 'ช่องภารกิจว่าง'} onClick={q ? () => setSel({ what: 'quest', side: s, k }) : undefined} testid={`quest-${s}-${k}`}>📜{q ? `${q.progress}/${q.target}` : 'ว่าง'}</Chip> })}
    </div>
  )

  const foeBlock = (
    <>
          {/* opponent HUD */}
          <div className="flex items-start justify-between gap-1">
            <Side s="foe" v={op} />
            <div className="flex gap-1 shrink-0">
              <button type="button" className="px-btn !py-0.5 text-[11px] lg:hidden" onClick={() => setLog(true)} data-testid="log-open">📜 บันทึก</button>
              <button type="button" className="px-btn !py-0.5 text-[11px]" onClick={() => setLeave(true)} data-testid="duel-leave">ออก</button>
            </div>
          </div>
          <div className="text-[10px] text-white/60 leading-tight" data-testid="duel-policy">บอต: {LEVELS[setup.live.level]?.name ?? ''} · {POLICY_TH[g.policy]}</div>
          {/* round / phase strip */}
          <div className="flex items-center gap-1 text-[11px] flex-wrap" data-testid="duel-hud">
            <Chip className="bg-indigo-300 text-slate-950">รอบ {view.round}/{MAX_ROUNDS}</Chip>
            <Chip className="bg-white/80 text-slate-950">เริ่มก่อน: {view.first === H ? 'เรา' : foeName}</Chip>
            <Chip className={view.active === H ? 'bg-emerald-300 text-slate-950' : 'bg-rose-300 text-slate-950'}>{view.active == null ? 'ช่วงนับแต้ม' : view.active === H ? 'เทิร์นเรา' : `เทิร์น${foeName}`}</Chip>
            {view.round >= 3 && <Chip className="bg-stone-200 text-slate-950" title="ทิ้งกองจั่วคู่แข่งได้สูงสุด 2 ใบต่อรอบ ตั้งแต่รอบ 3">Mill ≤2/รอบ</Chip>}
          </div>
    </>)
  const gridBlock = (
          <div className="flex-1 min-h-[260px] grid grid-cols-3 gap-1 rounded-lg p-[3%]" data-testid="duel-playmat" style={{ gridTemplateRows: 'minmax(22px,.35fr) minmax(90px,1.6fr) auto minmax(90px,1.6fr) minmax(22px,.35fr)', backgroundImage: 'url(./sprites/duel_board2.png)', backgroundSize: '100% 100%', imageRendering: 'pixelated' }}>
            {LANES.map((l) => <div key={`ff${l}`}><FieldSlot id={op.fields[l]} hot={false} onClick={() => tapField('foe', l)} testid={`field-foe-${l}`} /></div>)}
            {LANES.map((l) => <div key={`fu${l}`} className="min-h-0">{op.units[l] ? <UnitTile u={op.units[l]} hot={hotUnit('foe', l)} onClick={() => tapUnit('foe', l)} float={floatFor('foe', l)} lunge={lungeAt('foe', l)} testid={`unit-foe-${l}`} /> : <div className="w-full h-full rounded-md border-2 border-dashed border-rose-300/25" data-testid={`unit-foe-${l}`} />}</div>)}
            {LANES.map((l) => { const p = lanePts(l); return <div key={`lb${l}`} className={`text-center text-[10px] font-bold rounded py-0.5 ${p === 'me' ? 'bg-emerald-500/70' : p === 'foe' ? 'bg-rose-500/70' : p === 'both' ? 'bg-amber-500/50' : 'bg-white/10'}`} data-testid={`lane-${l}`} title="ถ้าจบรอบตอนนี้">{LANE_TH[l]} · {p === 'me' ? 'เรา +1' : p === 'foe' ? `${foeName.slice(0, 6)} +1` : p === 'both' ? 'ชิงกัน' : 'ว่าง'}</div> })}
            {LANES.map((l) => <div key={`mu${l}`} className="min-h-0">{me.units[l] ? <UnitTile u={me.units[l]} mine hot={hotUnit('me', l)} onClick={() => tapUnit('me', l)} float={floatFor('me', l)} lunge={lungeAt('me', l)} testid={`unit-me-${l}`} /> : <button type="button" onClick={() => tapUnit('me', l)} className={`w-full h-full rounded-md border-2 border-dashed ${hotUnit('me', l) ? 'border-amber-300 duel-hot bg-amber-300/25' : 'border-emerald-300/25'}`} data-testid={`unit-me-${l}`} />}</div>)}
            {LANES.map((l) => <div key={`mf${l}`}><FieldSlot id={me.fields[l]} mine hot={hotField('me', l)} onClick={() => tapField('me', l)} testid={`field-me-${l}`} /></div>)}
          </div>
  )
  const meBlock = (
    <>
          {/* our HUD + commands */}
          <div className="flex items-center justify-between gap-1 flex-wrap">
            <Side s="me" v={me} />
            <div className="flex gap-1 items-center">
              {!caught && <button type="button" className="px-btn !py-0.5 text-[11px]" onClick={() => setShown(evs.length)} data-testid="duel-skip">⏩ ข้าม</button>}
              {myTurn && opts.archive && <button type="button" className="px-btn !py-0.5 text-[11px]" onClick={() => act('action', { k: 'archive' })} data-testid="duel-archive" title="Archive ฉุกเฉิน: จ่าย 2 คืนการ์ดล่าสุดในสุสาน 3 ใบไว้ใต้กอง (ครั้งเดียวต่อเกม)">♻ Archive</button>}
              {myTurn && <button type="button" className="px-btn ready !py-1 text-[13px]" onClick={() => act('action', { k: 'end' })} data-testid="duel-end">จบเทิร์น</button>}
            </div>
          </div>
          {/* prompt line */}
          <div className="text-[12px] min-h-[18px] text-amber-200 leading-tight" data-testid="duel-prompt">
            {!caught ? (cur ? feedLine(cur, H, foeName) : '...') : g.over ? endText({ ...g.result }, H, foeName)
              : aim ? <>แตะยูนิตเราที่เรืองแสงเพื่อใช้ผู้นำ <button type="button" className="underline" onClick={() => setAim(null)}>ยกเลิก</button></>
              : need && !opts && !listPick ? <>{pickPrompt(need)} {cancelable(g) && <button type="button" className="underline ml-1" onClick={() => { cancel(g); redraw() }} data-testid="pick-cancel">ยกเลิก</button>}</>
              : myTurn ? (setup.tutorial ? coachTip(view, opts) : `มานา ${opts.mana} · แตะการ์ดในมือ/ยูนิตเพื่อดูและสั่ง · การ์ดกลยุทธ์ใบที่ 2+ ในเทิร์น +1 มานา`) : ''}
          </div>
    </>)
  const handBlock = (
          <div className={`flex gap-1 pb-1 ${wide ? 'flex-wrap overflow-y-auto content-start' : 'overflow-x-auto min-h-[96px]'}`} data-testid="duel-hand">
            {(me.hand || []).map((id, i) => { const o = opts?.hand[i]; return (
              <div key={`${id}-${i}`} className="relative shrink-0">
                <DuelCard id={id} size={68} cost={o?.cost} dim={!!opts && !o?.ok} onClick={() => setSel({ what: 'hand', i, id })} testid={`hand-${i}`} />
                {o?.ok && <span className="absolute -top-1 -right-1 text-[9px] font-black bg-emerald-400 text-slate-950 px-0.5 rounded border border-slate-900">เล่นได้</span>}
              </div>) })}
            {(me.hand || []).length === 0 && <div className="text-[11px] text-white/50 self-center">ไม่มีการ์ดในมือ</div>}
          </div>
  )
  const railBlock = (
    <div className="hidden lg:flex w-[260px] shrink-0 flex-col bg-black/30 border-l border-white/10 p-1.5 gap-1 text-[11px]">
      <b>บันทึกเกม</b>
      <div className="flex-1 overflow-y-auto space-y-0.5" data-testid="duel-log-rail">{[...lines].reverse().slice(0, 80).map(([n, t, e]) => <div key={n} className={e.type === 'roundStart' || e.type === 'score' ? 'font-bold text-amber-200' : (e.side ?? e.pid) === H ? '' : 'text-rose-200'}>{t}</div>)}</div>
    </div>)
  return createPortal(
    <div className="fixed inset-0 z-[90] flex flex-col select-none text-white overflow-hidden" style={{ background: 'linear-gradient(#1b1430, #0f1d2b 50%, #14281c)' }} data-testid="duel-board" data-round={view.round} data-myturn={myTurn ? 1 : 0} data-layout={wide ? 'wide' : 'tall'}>
      {wide ? (
        <div className="flex-1 min-h-0 flex">
          <div className="flex-1 min-w-0 flex flex-col p-1 gap-1">{gridBlock}</div>
          <div className="w-[min(46%,420px)] shrink-0 flex flex-col p-1.5 gap-1 overflow-y-auto bg-black/25 border-l border-white/10">
            {foeBlock}{meBlock}{handBlock}
          </div>
          {railBlock}
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex">
          <div className="flex-1 min-w-0 flex flex-col p-1.5 gap-1 overflow-y-auto">
            {foeBlock}{gridBlock}{meBlock}{handBlock}
          </div>
          {railBlock}
        </div>
      )}
      {banner && <div key={cur.seq} className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 bg-slate-950/90 border-2 border-amber-300 rounded text-[15px] font-black text-amber-100 duel-pop pointer-events-none text-center max-w-[92%]" data-testid="duel-banner">{banner}</div>}
      {listPick && <ChoiceSheet need={need} view={view} H={H} foeName={foeName} act={act} />}
      {sel && <Sheet view={view} sel={sel} setSel={setSel} foeName={foeName} opts={opts} act={act} setAim={setAim} />}
      {log && <div className="absolute inset-0 bg-black/70 z-[5] p-2 flex flex-col" onClick={() => setLog(false)} data-testid="duel-log">
        <div className="bg-slate-900 border-2 border-slate-600 rounded p-2 flex-1 overflow-y-auto text-[12px] space-y-0.5" onClick={(e) => e.stopPropagation()}>
          <div className="flex justify-between mb-1"><b>บันทึกเกม</b><button type="button" className="px-btn !py-0 text-[11px]" onClick={() => setLog(false)}>ปิด</button></div>
          {[...lines].reverse().map(([n, t, e]) => <div key={n} className={e.type === 'roundStart' || e.type === 'score' ? 'font-bold text-amber-200' : (e.side ?? e.pid) === H ? '' : 'text-rose-200'}>{t}</div>)}
        </div></div>}
      {leave && <div className="absolute inset-0 bg-black/70 z-[6] grid place-items-center p-3"><div className="bg-amber-50 text-slate-900 border-2 border-slate-900 rounded p-3 text-[13px] space-y-2 max-w-[320px]">
        <div>ออกจากเกมนี้? เกมจะไม่นับผล</div>
        <div className="flex gap-2"><button type="button" className="px-btn" onClick={() => onExit(null, false)} data-testid="leave-yes">ออก</button><button type="button" className="px-btn ready" onClick={() => setLeave(false)}>เล่นต่อ</button></div></div></div>}
      {g.over && caught && <div className="absolute inset-0 bg-black/70 z-[7] grid place-items-center p-3" data-testid="duel-result">
        <div className="bg-amber-50 text-slate-900 border-2 border-slate-900 rounded p-3 text-[13px] space-y-2 max-w-[340px] text-center duel-pop">
          <div className="flex justify-center"><Actor who={foe.sprite} size={48} /></div>
          <div className="text-[18px] font-black">{endText(g.result, H, foeName)}</div>
          <div>“{g.result.winner === H ? foe.lose : foe.win}”</div>
          {reward && !reward.none && <div className="text-[12px]"><EmoText text={`🎴 +${reward.coin} COIN`} size={12} />{reward.got?.length > 0 && <div className="flex gap-1 justify-center mt-1 flex-wrap">{reward.got.map((x, k) => <DuelCard key={k} id={x.id} size={44} as="div" />)}</div>}{reward.league && <div>ลีก: {reward.league.pts} แต้มสัปดาห์นี้</div>}</div>}
          <div className="flex gap-2 justify-center"><button type="button" className="px-btn ready" onClick={() => onExit(g.result.winner === H ? 0 : 1, true)} data-testid="result-again">เล่นอีก</button><button type="button" className="px-btn" onClick={() => onExit(null, false)} data-testid="result-exit">กลับ</button></div>
        </div></div>}
    </div>, document.body)
}

/* tutorial match (the teacher): one plain hint for what is worth doing now */
function coachTip(view, o) {
  const me = view.me
  if (o.attacks.length) return `🎓 ยูนิตเลน${LANE_TH[o.attacks[0].lane]}พร้อมแล้ว แตะยูนิตแล้วกด "โจมตี" ทั้งคู่ทำดาเมจใส่กันพร้อมกัน`
  const unit = o.hand.find((h) => h.ok && C[h.id]?.kind === 'unit')
  if (unit && me.units.some((u) => !u)) return `🎓 ลง ${nm(unit.id)} ในเลนว่าง: จบรอบที่มีตัวเราอยู่ฝ่ายเดียว = 1 แต้ม (ถึง ${WIN_AT} แต้มชนะ)`
  if (o.leader.ok) return `🎓 ลองแตะ 👑 ผู้นำของเรา ใช้ได้ครั้งเดียวต่อเกม (${o.leader.cost} มานา)`
  const any = o.hand.find((h) => h.ok)
  if (any) return `🎓 ${nm(any.id)} เล่นได้ (${any.cost} มานา) แตะเพื่ออ่านก่อน · มานาที่เหลือใช้ตอบโต้ตอนโดนตีได้`
  return '🎓 ไม่มีอะไรคุ้มทำแล้ว กด "จบเทิร์น" ได้เลย · มานาที่เหลือยังใช้การ์ดตอบโต้ในรอบนี้ได้'
}

function pickPrompt(need) {
  const what = { 'pick:ally': 'เลือกยูนิตพวกเราที่เรืองแสง', 'pick:enemy': 'เลือกยูนิตศัตรูที่เรืองแสง', 'pick:attach': 'เลือกยูนิตที่จะติดการ์ดนี้', deployLane: 'เลือกเลนที่จะลงยูนิต', fieldLane: 'เลือกช่องสนามที่จะวาง (ทับสนามเดิมได้)', 'pick:lane': 'เลือกเลนปลายทาง' }[need.kind]
  return what ? `${what}${need.op ? ` (${need.op})` : ''}` : ''
}

/* ---------------- choices that are not on the board ---------------- */
function ChoiceSheet({ need, view, H, foeName, act }) {
  const me = view.me
  const Card = ({ id, onClick, testid, note }) => <button type="button" onClick={onClick} className="flex items-center gap-1.5 w-full text-left bg-white border border-slate-400 rounded p-1" data-testid={testid}><DuelCard id={id} size={44} as="div" /><span className="text-[12px] min-w-0"><b>{nm(id)}</b>{note && <span className="text-slate-500"> · {note}</span>}<span className="block text-slate-600 line-clamp-2">{C[id]?.rules}</span></span></button>
  let title = '', body = null
  switch (need.kind) {
    case 'reaction': {
      const t = view[need.target[0] === H ? 'me' : 'foe'].units[need.target[1]]
      title = `ตอบโต้? ${t ? nm(t.id) : 'ยูนิตเรา'} (เลน${LANE_TH[need.target[1]]}) กำลังจะโดน ${need.dmg}${need.combat ? ' จากการโจมตี' : ' จากเอฟเฟกต์'}${t ? ` · HP ${t.hp}${t.shield ? ` โล่ ${t.shield}` : ''}${t.armor ? ` เกราะ ${t.armor}` : ''}` : ''}`
      body = <>{need.legal.map((i, k) => <Card key=
{i} id={need.options[k]} note={`มานา ${C[need.options[k]]?.mana} (เหลือ ${me.mana})`} onClick={() => act('reaction', i)} testid={`react-${k}`} />)}
        <button type="button" className="px-btn w-full justify-center" onClick={() => act('reaction', null)} data-testid="react-skip">ไม่ใช้</button></>
      break
    }
    case 'ninja': {
      title = `นินจา: เลือก 1 อย่าง (ครั้งเดียวต่อรอบ)`
      body = <>
        {need.followOk && need.spellIdx.map((i, k) => <Card key={`s${i}`} id={need.spells[k]} note="ใช้เวทมานา 1 ต่อทันที (ไม่เสียภาษี)" onClick={() => act('ninja', { mode: 'spell', i })} testid={`ninja-spell-${k}`} />)}
        {need.mana >= 2 && need.shadowIdx.map((i, k) => <Card key={`w${i}`} id={need.shadows[k]} note="จ่าย 2 สลับทหารเงาตัวนี้ลงแทน (นินจากลับขึ้นมือ)" onClick={() => act('ninja', { mode: 'swap_shadow', i })} testid={`ninja-swap-${k}`} />)}
        {need.canWithdraw && <button type="button" className="px-btn w-full justify-center" onClick={() => act('ninja', { mode: 'withdraw' })} data-testid="ninja-withdraw">ถอนนินจากลับขึ้นมือ (ฟรี)</button>}
        <button type="button" className="px-btn w-full justify-center" onClick={() => act('ninja', { mode: 'decline' })} data-testid="ninja-decline">ไม่ใช้</button></>
      break
    }
    case 'handCap': title = 'มือเกิน 8 ใบ — เลือกใบที่จะทิ้งลงสุสาน'; body = need.hand.map((id, i) => <Card key={i} id={id} onClick={() => act('handCap', i)} testid={`discard-${i}`} />); break
    case 'predrawArchive': title = `ก่อนจั่ว: ใช้ Archive ฉุกเฉินไหม? (จ่าย 2 คืนการ์ดล่าสุดในสุสาน 3 ใบไว้ใต้กอง) · กองเหลือ ${need.deck} ต้องจั่ว ${need.need}`
      body = <div className="flex gap-2"><button type="button" className="px-btn ready flex-1 justify-center" onClick={() => act('predrawArchive', true)} data-testid="archive-yes">ใช้</button><button type="button" className="px-btn flex-1 justify-center" onClick={() => act('predrawArchive', false)} data-testid="archive-no">ไม่ใช้</button></div>; break
    case 'pick:grave': title = 'เลือกยูนิตจากสุสาน'; body = need.legal.map((i, k) => <Card key={i} id={need.options[k]} onClick={() => act('pick:grave', i)} testid={`grave-pick-${k}`} />); break
    case 'pick:hand': title = 'เลือกยูนิตจากมือ'; body = need.legal.map((i, k) => <Card key={i} id={need.options[k]} onClick={() => act('pick:hand', i)} testid={`hand-pick-${k}`} />); break
    case 'pick:divine': title = 'ดู 5 ใบบนสุด เลือก 1 ใบขึ้นมือ (ที่เหลือไว้ใต้กอง)'; body = need.options.map((id, i) => <Card key={i} id={id} onClick={() => act('pick:divine', i)} testid={`divine-${i}`} />); break
    case 'pick:search': title = 'ค้นยูนิตเผ่าเดียวกันจากกองจั่ว'; body = need.options.map((id) => <Card key={id} id={id} onClick={() => act('pick:search', id)} testid={`search-${id}`} />); break
    case 'pick:gear': title = 'เลือกอุปกรณ์ของศัตรูที่จะเอาออก'; body = need.idx.map((i, k) => <Card key={i} id={need.options[k]} onClick={() => act('pick:gear', i)} testid={`gear-${k}`} />); break
    case 'pick:swap': title = 'เลือกคู่เลนที่จะสลับ'; body = need.options.map(([a, b], i) => <button key={i} type="button" className="px-btn w-full justify-center" onClick={() => act('pick:swap', i)} data-testid={`swap-${i}`}>สลับ {LANE_TH[a]} ↔ {LANE_TH[b]}</button>); break
    case 'pick:move': title = 'เลือกยูนิตและเลนที่จะย้าย'; body = need.options.map(([a, b], i) => <button key={i} type="button" className="px-btn w-full justify-center" onClick={() => act('pick:move', [a, b])} data-testid={`move-${i}`}>{nm(me.units[a]?.id)} {LANE_TH[a]} → {LANE_TH[b]}</button>); break
    case 'bandit': title = 'เลือกโหมด'; body = need.options.map((m) => <button key={m} type="button" className="px-btn w-full justify-center" onClick={() => act('bandit', m)} data-testid={`bandit-${m}`}>{m === 'strip' ? `ให้${foeName}ทิ้งการ์ด 1 ใบ (เขาเลือกเอง)` : 'ทิ้งการ์ดเรา 1 ใบแล้วจั่ว 2'}</button>); break
    case 'recycle': title = 'เลือกโหมด'; body = need.options.map((m) => <button key={m} type="button" className="px-btn w-full justify-center" onClick={() => act('recycle', m)} data-testid={`recycle-${m}`}>{m === 'archive' ? 'คืนการ์ดใบล่าสุดในสุสานไว้ใต้กอง' : 'ภารกิจที่ทำอยู่ทุกใบ +2 ขั้น'}</button>); break
    default: title = need.kind; body = (need.options || []).map((o, i) => <button key={i} type="button" className="px-btn w-full justify-center" onClick={() => act(need.kind, o)}>{String(o)}</button>)
  }
  return (
    <div className="absolute inset-x-0 bottom-0 z-[4] max-h-[60%] overflow-y-auto overflow-x-hidden bg-amber-50 text-slate-900 border-t-2 border-slate-900 px-2 py-2 space-y-1" data-testid={`choice-${need.kind}`}>
      <div className="text-[13px] font-bold">{title}</div>
      {body}
    </div>
  )
}

/* ---------------- detail sheet (hand card, unit, field, quest, leader, grave) ---------------- */
function Sheet({ view, sel, setSel, foeName, opts, act, setAim }) {
  const side = sel.side === 'foe' ? view.foe : view.me, mine = sel.side !== 'foe'
  const close = () => setSel(null)
  let id = sel.id, extra = null
  if (sel.what === 'hand') {
    const o = opts?.hand[sel.i]
    id = view.me.hand?.[sel.i]
    extra = o ? (
      <div className="space-y-1">
        <div className="text-[12px] bg-white border border-slate-300 rounded p-1.5" data-testid="cost-preview">ราคาพิมพ์ {o.printed}{o.tax ? ' · ภาษีกลยุทธ์ใบที่ 2+ +1' : ''}{o.off > 0 ? ` · ส่วนลด −${o.off}` : ''} → <b>จ่ายจริง {o.cost}</b> (มี {opts.mana})</div>
        {o.ok ? <button type="button" className="px-btn ready w-full justify-center !py-1.5 text-[14px]" onClick={() => act('action', { k: 'play', i: o.i, id: o.id })} data-testid="play-card">เล่นการ์ดนี้ ({o.cost} มานา)</button>
          : <div className="text-[12px] text-rose-700" data-testid="play-why">เล่นไม่ได้ตอนนี้: {o.reason}</div>}
      </div>) : <div className="text-[12px] text-slate-500">ยังไม่ใช่เทิร์นเรา</div>
  } else if (sel.what === 'unit') {
    const u = side.units[sel.lane]; if (!u) { close(); return null }
    id = u.id
    const atks = mine && opts ? opts.attacks.filter((a) => a.lane === sel.lane) : []
    const mvs = mine && opts ? opts.moves.filter((m) => m.lane === sel.lane) : []
    extra = (
      <div className="space-y-1">
        <div className="bg-white border border-slate-300 rounded p-1.5 text-[12px]" data-testid="detail-atk">
          <b>⚔ พลังโจมตีตอนนี้ {u.atk}</b>
          {u.atkParts.map((z, k) => <div key={k} className={z.kind === 'base' ? 'text-slate-700' : 'text-lime-800'}>{z.kind === 'base' ? z.n : `+${z.n}`} {KIND_TH[z.kind]}{z.from && z.kind !== 'base' ? ` จาก “${nm(z.from)}”` : ''}</div>)}
        </div>
        <div className="bg-white border border-slate-300 rounded p-1.5 text-[12px]" data-testid="detail-hp">
          <b>❤ HP {u.hp}/{u.max}</b>{u.max > (C[u.id]?.hp ?? 0) ? ` (สูงสุดเพิ่มจากการ์ดพิมพ์ +${u.max - C[u.id].hp})` : ''}
          {u.shield > 0 && <div>🛡 โล่ {u.shield}: กันความเสียหายครั้งถัดไปได้ {u.shield} แล้วหายทั้งก้อน (หมดตอนเริ่มรอบใหม่)</div>}
          {u.armor > 0 && <div>⛨ เกราะ {u.armor}: ลดการโจมตีครั้งแรกของรอบ (ต่ำสุดเหลือ 1) จาก {u.armorFrom.map((x) => `“${nm(x)}”`).join(', ')}</div>}
          <div className="text-slate-600">{u.attacked ? '✓ โจมตีแล้วรอบนี้' : u.ready ? '✦ พร้อมโจมตี' : 'ยังไม่พร้อม'}{u.moved ? ' · ย้ายแล้วรอบนี้' : ''}{u.frozen ? ` · ❄ ถูกตรึงถึงจบรอบ ${u.frozenUntil}` : ''}{u.poison ? ' · ☠ พิษ (เสีย 1 HP ตอนจบรอบ ย้ายเลนเพื่อล้าง)' : ''}{u.freeMove ? ' · ย้ายฟรี' : ''}</div>
        </div>
        {u.att.map((a, k) => <button key={k} type="button" className="w-full flex items-center gap-1.5 bg-white border border-slate-300 rounded p-1 text-left" onClick={() => setSel({ what: 'card', id: a })}><DuelCard id={a} size={36} as="div" /><span className="text-[12px]"><b>ติดอยู่: {nm(a)}</b><span className="block text-slate-600 line-clamp-2">{C[a]?.rules}</span></span></button>)}
        <div className="text-[11px] text-slate-500">ของติดตัว {u.att.length}/2 (สัตว์เลี้ยงไม่เกิน 1)</div>
        {atks.map((a) => { const t = view.foe.units[a.lane]; return <button key="atk" type="button" className="px-btn ready w-full justify-center !py-1.5" onClick={() => act('action', a)} data-testid="do-attack">⚔ โจมตี {nm(t?.id)} (⚔{t?.atk} ❤{t?.hp}{t?.shield ? ` 🛡${t.shield}` : ''}{t?.armor ? ` ⛨${t.armor}` : ''})</button> })}
        {mvs.map((m) => <button key={m.to} type="button" className="px-btn w-full justify-center" onClick={() => act('action', m)} data-testid={`do-move-${m.to}`}>ย้ายไปเลน{LANE_TH[m.to]} ({m.cost ? '1 มานา' : 'ฟรี'})</button>)}
        {mine && opts && !atks.length && !mvs.length && <div className="text-[11px] text-slate-500">ตอนนี้โจมตี/ย้ายตัวนี้ไม่ได้</div>}
      </div>)
  } else if (sel.what === 'field') {
    id = side.fields[sel.lane]
    extra = <div className="text-[12px] bg-white border border-slate-300 rounded p-1.5">สนามของ{mine ? 'เรา' : foeName} เลน{LANE_TH[sel.lane]} · มีผลกับยูนิตฝั่งเดียวกันในเลนนี้ · สนามไม่ยึดเลนเอง · วางใบใหม่ทับได้ (ใบเดิมลงสุสาน)</div>
  } else if (sel.what === 'quest') {
    const q = side.quests[sel.k]; if (!q) { close(); return null }
    id = q.id
    extra = <div className="text-[12px] bg-white border border-slate-300 rounded p-1.5">ความคืบหน้า {q.progress}/{q.target} · ทำครบแล้วได้รางวัลและช่องภารกิจว่าง (ถือได้ 2 ช่อง)</div>
  } else if (sel.what === 'leader') {
    id = side.leader.id
    const L = mine ? opts?.leader : null
    extra = (
      <div className="space-y-1">
        <div className="text-[12px] bg-white border border-slate-300 rounded p-1.5">ผู้นำอยู่นอกเด็ค ใช้ได้ครั้งเดียวต่อเกม ตั้งแต่รอบ 1 · {side.leader.used ? 'ใช้ไปแล้ว' : 'ยังไม่ได้ใช้'}</div>
        {L && (L.ok ? (L.modes ? L.modes.map((m) => <button key={m} type="button" className="px-btn ready w-full justify-center" onClick={() => act('action', { k: 'leader', mode: m })} data-testid={`leader-${m}`}>{m === 'archive' ? 'คืนการ์ดล่าสุดในสุสาน 4 ใบไว้ใต้กอง' : 'ภารกิจที่ทำอยู่ทุกใบ +2'} ({L.cost} มานา)</button>)
          : L.targets ? <button type="button" className="px-btn ready w-full justify-center" onClick={() => { setAim({ k: 'leader' }); setSel(null) }} data-testid="leader-aim">ใช้ผู้นำ — เลือกยูนิตเป้าหมาย ({L.cost} มานา)</button>
            : <button type="button" className="px-btn ready w-full justify-center" onClick={() => act('action', { k: 'leader' })} data-testid="leader-use">ใช้ผู้นำ ({L.cost} มานา)</button>)
          : <div className="text-[12px] text-rose-700" data-testid="leader-why">ใช้ไม่ได้ตอนนี้: {L.reason}</div>)}
      </div>)
  } else if (sel.what === 'grave') {
    return (
      <div className="absolute inset-0 z-[5] bg-black/70 p-2 flex flex-col" onClick={close} data-testid="grave-view">
        <div className="bg-amber-50 text-slate-900 border-2 border-slate-900 rounded p-2 overflow-y-auto" onClick={(e) => e.stopPropagation()}>
          <div className="flex justify-between"><b className="text-[13px]">สุสานของ{mine ? 'เรา' : foeName} ({side.grave.length}){side.banished.length ? ` · เนรเทศ ${side.banished.length}` : ''}</b><button type="button" className="px-btn !py-0 text-[11px]" onClick={close}>ปิด</button></div>
          <div className="flex flex-wrap gap-1 mt-1">{[...side.grave].reverse().map((x, k) => <DuelCard key={k} id={x} size={56} onClick={() => setSel({ what: 'card', id: x })} />)}</div>
          {side.banished.length > 0 && <><b className="text-[12px] block mt-1">ถูกเนรเทศ</b><div className="flex flex-wrap gap-1">{side.banished.map((x, k) => <DuelCard key={k} id={x} size={48} onClick={() => setSel({ what: 'card', id: x })} />)}</div></>}
        </div>
      </div>)
  }
  const c = C[id]; if (!c) return null
  return (
    <div className="absolute inset-0 z-[5] bg-black/55 flex items-end lg:items-center justify-center" onClick={close} data-testid="card-detail">
      <div className="bg-amber-50 text-slate-900 border-2 border-slate-900 rounded-t-lg lg:rounded-lg w-full lg:w-[560px] max-h-[80%] overflow-y-auto p-2 flex gap-2 duel-pop" onClick={(e) => e.stopPropagation()}>
        <div className="shrink-0"><DuelCard id={id} size={104} as="div" cost={sel.what === 'hand' ? opts?.hand[sel.i]?.cost : undefined} /></div>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start justify-between gap-1"><div><b className="text-[15px]">{c.name}</b><div className="text-[11px] text-slate-600">{kindTh(c)}{c.tribe ? ` · เผ่า${c.tribe}` : ''} · <span style={{ color: RAR[c.rarity]?.color }}>{RAR[c.rarity]?.nameTh}</span> · มานา {c.mana}{c.atk != null ? ` · ⚔${c.atk} ❤${c.hp}` : ''}</div></div>
            <button type="button" className="text-[18px] leading-none" onClick={close} data-testid="detail-close" aria-label="ปิด">✕</button></div>
          <div className="text-[13px] bg-white border border-amber-700/40 rounded p-1.5" data-testid="detail-rules">{c.rules || '—'}</div>
          {c.placeholder && <div className="text-[10px] text-slate-500">ภาพการ์ดชั่วคราว (รอวาดใหม่)</div>}
          {extra}
        </div>
      </div>
    </div>)
}
