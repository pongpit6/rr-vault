/**
 * Crystal Duel match screen (step 2). Rules + bot: src/lib/duel/model.js (Work's R3 model, 1:1);
 * the turn stepper is src/lib/duel/play.js. Loaded lazily from the activities hub.
 * Cards use the existing card frames (cardf_*) and the art path from the catalogue; new frames/art come from PixelLab later.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import CARDS from '../lib/duel/cards.json'
import DECKS from '../lib/duel/decks.json'
import { attackPower, maxHp, manaCurve, card as simCard } from '../lib/duel/model.js'
import { newDuel, options, act, skipFollow, botTurn, botStep, settle, LEVELS, LANE_TH, ROUNDS, WIN_AT, DECK_BY_ID } from '../lib/duel/play.js'
import { DUELISTS } from '../lib/duel/npcs.js'
import { speakers } from '../lib/townChat'
import { Actor, Stage, Ink, Float } from './GameScene'
import { HowTo } from './HowTo'
import { EmoText } from './px'

const PX = { imageRendering: 'pixelated' }
const C = Object.fromEntries(CARDS.map((c) => [c.id, c]))
const RAR = Object.fromEntries(DECKS.rarity.map((r) => [r.id, r]))
const DECK_INFO = Object.fromEntries(DECKS.decks.map((d) => [d.id, d]))
const nm = (id) => C[id]?.name || id
const frameOf = (c) => (c.id.endsWith('_glow') ? 'glow' : c.rarity === 'epic' || c.rarity === 'legendary' ? 'boss' : c.rarity === 'rare' ? 'elite' : 'normal')
const WIDE = /\/(map|realm|town|ws|bld|ev|cr)_/
const TUT_KEY = 'duel_tutorial_done'
const qtxt = (q) => q ? ` · 📜 ${nm(q.id)} ${q.progress ?? 0}/${simCard(q.id)?.spec?.n ?? 2}` : ''
const tutDone = () => { try { return localStorage.getItem(TUT_KEY) === '1' } catch { return false } }

/* ---------------- how to play (numbers come from the engine) ---------------- */
export const duelHowTo = () => [
  ['เป้าหมาย', [`กระดานมี 3 เลน (ซ้าย กลาง ขวา) · เล่นได้ไม่เกิน ${ROUNDS} รอบ · ตั้งแต่รอบ 2 ทุกเลนที่มียูนิตของเราอยู่ฝ่ายเดียว = 1 แต้มต่อรอบ`,
    `ใครนำและมีอย่างน้อย ${WIN_AT} แต้มชนะทันที · ครบ ${ROUNDS} รอบ แต้มมากกว่าชนะ เท่ากัน = เสมอ`]],
  ['มานาและการ์ด', [`มานาต่อรอบ: ${manaCurve.join(' / ')} (ไม่สะสมข้ามรอบ) · เด็ค 20 ใบ เริ่มถือ 5 ใบ (เปลี่ยนการ์ดแพงให้อัตโนมัติ) · ตั้งแต่รอบ 2 จั่วรอบละ 1 · ถือได้ไม่เกิน 8`,
    'ตัวเลขมุมซ้ายบน = มานา · ⚔ ซ้ายล่าง = พลังโจมตี · ❤ ขวาล่าง = HP · สีขอบ = ความหายาก']],
  ['ตาเดิน', ['สลับกันทำทีละ 1 อย่าง: ลงการ์ด · โจมตี · ย้ายยูนิต (1 มานา ไปช่องติดกันที่ว่าง) · ใช้ผู้บัญชาการ (ครั้งเดียวต่อเกม) · หรือผ่าน',
    'ผ่านแล้วยังเล่นต่อได้ถ้าอีกฝ่ายยังทำอะไรอยู่ · รอบจบเมื่อผ่านติดกันทั้งสองฝ่าย',
    'การ์ดบางใบให้ทำต่อได้อีก (คอมโบ) รวมไม่เกิน 3 อย่างต่อตา · จะทำต่อหรือกด "จบคอมโบ" ก็ได้']],
  ['การต่อสู้', ['ยูนิตที่พร้อม (✦) โจมตีศัตรูในเลนเดียวกันได้ ศัตรูสวนกลับทันทีแม้จะตาย · ยูนิตที่เพิ่งลงต้องรอรอบหน้า',
    'ลดความเสียหายตามลำดับ: เกราะ (ครั้งแรกของรอบ −1) → โล่ 🛡 (ใช้หมดทั้งก้อน) → การ์ดตอบโต้ → HP',
    'การ์ดตอบโต้ใช้อัตโนมัติเมื่อจะช่วยยูนิตที่กำลังจะตายได้ ถ้าอยากเก็บไว้ ปิดสวิตช์ "ใช้การ์ดตอบโต้อัตโนมัติ"']],
  ['ระดับคู่แข่ง', [`${LEVELS[1].name}: ตัดสินใจพลาดบ่อยและไม่ต่อคอมโบ · ${LEVELS[2].name}: บอตตัวเดียวกับที่ใช้วัดสมดุลเกมทั้ง 31,680 เกม`,
    'ตอนนี้เล่นด้วยเด็คสำเร็จรูป 12 แบบ ยังไม่มีรางวัล · ซองการ์ด เหรียญ COIN และลีกรายสัปดาห์จะตามมาในขั้นถัดไป']],
]

/* ---------------- one card (hand / detail) ---------------- */
export function DuelCard({ id, size = 72, dim = false, sel = false, onClick, testid }) {
  const c = C[id]; if (!c) return null
  const h = Math.round(size * 4 / 3), f = Math.max(9, size / 7), rar = RAR[c.rarity]
  const wide = WIDE.test(c.art)
  return (
    <button type="button" onClick={onClick} data-testid={testid} className={`relative shrink-0 select-none transition ${sel ? '-translate-y-2' : ''}`}
      style={{ width: size, height: h, filter: dim ? 'grayscale(.8) brightness(.7)' : undefined, outline: sel ? '2px solid #fbbf24' : undefined }}>
      <div className="absolute overflow-hidden" style={{ left: '6.5%', right: '7%', top: '10%', bottom: '31%', background: '#334155' }}>
        <img src={c.art} alt="" className="absolute inset-0 w-full h-full" style={{ ...PX, objectFit: wide ? 'cover' : 'contain', objectPosition: 'center bottom' }} />
      </div>
      <img src={`./sprites/cardf_${frameOf(c)}.png`} alt="" className="absolute inset-0 w-full h-full pointer-events-none" style={PX} />
      <span className="absolute font-black text-white grid place-items-center border border-slate-900" style={{ left: 1, top: 1, width: f * 1.6, height: f * 1.6, fontSize: f, borderRadius: '50%', background: '#2563eb', textShadow: '1px 1px 0 #000' }}>{c.mana}</span>
      <span className="absolute" style={{ right: 3, top: 3, width: f * 0.8, height: f * 0.8, background: rar?.color, border: '1px solid #0f172a', transform: 'rotate(45deg)' }} title={rar?.nameTh} />
      <div className="absolute left-[8%] right-[9%] text-center truncate font-semibold leading-none" style={{ top: '72%', fontSize: Math.max(8, size / 10), color: '#fdf4e3', padding: '2px 3px', backgroundImage: 'url(./sprites/card_plate.png)', backgroundSize: '100% 100%', ...PX }}>{c.name}</div>
      {c.atk != null && <span className="absolute font-black text-white px-0.5 bg-rose-600 border border-slate-900 leading-tight" style={{ left: 1, bottom: '29%', fontSize: f }}><EmoText text={`⚔${c.atk}`} size={f} /></span>}
      {c.hp != null && <span className="absolute font-black text-white px-0.5 bg-emerald-600 border border-slate-900 leading-tight" style={{ right: 1, bottom: '29%', fontSize: f }}><EmoText text={`❤${c.hp}`} size={f} /></span>}
      <span className="absolute inset-x-0 text-center text-amber-100 font-bold leading-none" style={{ bottom: '4%', fontSize: Math.max(7, size / 12), textShadow: '1px 1px 0 #000' }}>{c.type}</span>
    </button>
  )
}

/* ---------------- a unit on the board ---------------- */
function Unit({ g, side, lane, hot, picked, onClick, floats }) {
  const p = g.p[side], q = g.p[1 - side], x = p.board[lane]
  const field = p.field?.lane === lane ? p.field.id : null
  const slot = (
    <button type="button" onClick={onClick} disabled={!onClick} data-testid={`slot-${side}-${lane}`}
      className={`relative w-full h-[74px] border-2 ${hot ? 'border-amber-300 animate-pulse' : picked ? 'border-amber-400' : 'border-slate-900/40'} ${x ? '' : 'bg-slate-900/15'}`}>
      {x && (() => {
        const c = C[x.id], atk = attackPower(p, q, lane), mhp = maxHp(x)
        return (<>
          <img src={c.art} alt="" className="absolute inset-x-1 top-0 bottom-3 m-auto" style={{ ...PX, objectFit: 'contain', height: 54, transform: side === 1 ? 'scaleX(-1)' : undefined, filter: x.freeze >= g.round ? 'hue-rotate(160deg) saturate(1.6)' : undefined }} />
          <span className="absolute left-0 bottom-0 text-[10px] font-black text-white px-0.5 bg-rose-600 border border-slate-900"><EmoText text={`⚔${atk}`} size={10} /></span>
          <span className={`absolute right-0 bottom-0 text-[10px] font-black text-white px-0.5 border border-slate-900 ${x.hp < mhp ? 'bg-amber-600' : 'bg-emerald-600'}`}><EmoText text={`❤${x.hp}`} size={10} /></span>
          {x.shield > 0 && <span className="absolute right-0 top-0 text-[10px] font-black bg-sky-200 px-0.5 border border-slate-900"><EmoText text={`🛡${x.shield}`} size={10} /></span>}
          {x.ready && side === 0 && <span className="absolute left-0.5 top-0 text-amber-300 text-[12px]" style={{ textShadow: '1px 1px 0 #000' }} title="พร้อมโจมตี">✦</span>}
          {x.freeze >= g.round && <span className="absolute left-0.5 top-3 text-[10px]" title="ถูกแช่แข็ง (ย้ายไม่ได้)"><EmoText text="❄" size={10} /></span>}
          {x.item && <img src={C[x.item]?.art} alt={nm(x.item)} title={nm(x.item)} className="absolute right-0 top-4 w-4 h-4 bg-amber-100 border border-slate-900" style={{ ...PX, objectFit: 'contain' }} />}
          <Ink className="absolute inset-x-0 -bottom-0.5 text-[8px] leading-none truncate px-5">{c.name}</Ink>
        </>)
      })()}
      {floats.map((f) => <Float key={f.k} text={f.t} color={f.c} style={{ position: 'absolute', left: '50%', top: 8, transform: 'translateX(-50%)' }} />)}
    </button>
  )
  return (
    <div className="relative">
      {slot}
      {field && <div className="text-[8px] text-center truncate bg-amber-100/90 border border-amber-900/50 leading-tight" title={C[field]?.rules}><EmoText text={`🏞 ${nm(field)}`} size={9} /></div>}
    </div>
  )
}

/* ---------------- labels ---------------- */
/** which side a card option's lane points at (damage/freeze cards aim at the enemy) */
const ENEMY_T = /enemy|Enemy/
export function aimSide(o) {
  const c = simCard(o.id)
  if (!c || o.i == null) return null
  if (ENEMY_T.test(c.spec?.target || '') || /^(hit|hawk|meteor)/.test(c.ability || '')) return 1
  return 0
}
function optLabel(o, g) {
  if (o.kind === 'pass') return 'ผ่าน'
  if (o.kind === 'attack') return `⚔ โจมตีเลน${LANE_TH[o.i]}`
  if (o.kind === 'move') return `↔ ย้าย ${LANE_TH[o.i]} → ${LANE_TH[o.j]}${o.cost ? ` (${o.cost} มานา)` : ' (ฟรี)'}`
  const c = C[o.id], bits = []
  const at = o.i != null && g ? g.p[aimSide(o) ?? 0].board[o.i] : null
  if (o.i != null) bits.push(c.type === 'ยูนิต' ? `ลงเลน${LANE_TH[o.i]}` : at ? `→ ${nm(at.id)}${aimSide(o) ? ' (ศัตรู)' : ''} เลน${LANE_TH[o.i]}` : `เลน${LANE_TH[o.i]}`)
  if (o.j != null) bits.push(`ย้ายไป${LANE_TH[o.j]}`)
  if (o.from) bits.push(`เรียก ${nm(o.from)}`)
  return `${bits.join(' · ') || 'ใช้เลย'} (${o.cost} มานา)`
}
function logLine(e, foeName) {
  const who = e.side === 0 ? 'เรา' : foeName
  if (e.type === 'round') return `— รอบ ${e.round} —`
  if (e.type === 'score') return e.round > 1 ? `จบรอบ ${e.round}: เรา +${e.got[0]} · ${foeName} +${e.got[1]} (รวม ${e.score[0]}–${e.score[1]})` : `จบรอบ 1 (รอบแรกยังไม่นับแต้ม)`
  if (e.type === 'end') return e.winner === -1 ? `เสมอ ${e.score[0]}–${e.score[1]}` : e.winner === 0 ? `เราชนะ ${e.score[0]}–${e.score[1]}!` : `${foeName}ชนะ ${e.score[1]}–${e.score[0]}`
  const a = e.a, combo = e.step ? ' (คอมโบ)' : ''
  if (a.kind === 'pass') return `${who}ผ่าน`
  if (a.kind === 'attack') return `${who}โจมตีเลน${LANE_TH[a.i]}${combo}`
  if (a.kind === 'move') return `${who}ย้ายยูนิต ${LANE_TH[a.i]} → ${LANE_TH[a.j]}${combo}`
  return `${who}ใช้ ${nm(a.id)}${a.i != null ? ` เลน${LANE_TH[a.i]}` : ''}${combo}`
}

/* ---------------- coach for the first match ---------------- */
function coach(g, opts) {
  if (g.side !== 0) return 'คู่แข่งกำลังคิด… ดูบันทึกด้านล่างว่าเขาทำอะไร'
  if (g.follow) return 'การ์ดใบนี้ให้ทำต่อได้อีก (คอมโบ) เลือกจากปุ่ม หรือกด "จบคอมโบ"'
  const me = g.p[0]
  if (opts.some((o) => o.kind === 'attack')) return 'ยูนิตที่มี ✦ พร้อมโจมตี แตะยูนิตของเราแล้วเลือก ⚔ ศัตรูจะสวนกลับด้วยพลังของมัน ระวังเสียตัว'
  if (opts.some((o) => o.kind === 'card' && C[o.id]?.type === 'ยูนิต') && me.board.some((x) => !x)) return 'แตะการ์ดยูนิตในมือ แล้วเลือกเลนที่ว่าง · เลนที่มีตัวเราอยู่ฝ่ายเดียวได้ 1 แต้มทุกรอบ (ตั้งแต่รอบ 2)'
  if (opts.length <= 1) return 'ไม่มีอะไรให้ทำแล้ว กด "ผ่าน" · รอบจบเมื่อผ่านติดกันทั้งสองฝ่าย แล้วนับแต้ม'
  return 'ลองใช้การ์ดเวท/อุปกรณ์ช่วยยูนิต หรือกดผ่านเพื่อเก็บมานา (มานาไม่สะสมข้ามรอบนะ)'
}

/* ---------------- the match ---------------- */
function Match({ setup, onExit, rpg }) {
  const S = speakers(rpg), foe = DUELISTS.find((d) => d.id === setup.foe), foeName = S[foe.id]?.name || foe.id, foeSprite = S[foe.id]?.sprite || 'npc_teacher'
  const gRef = useRef(null)
  if (!gRef.current) {
    const g = newDuel({ me: setup.deck, foe: foe.deck, level: foe.level, seed: setup.seed })
    g.p[0].autoReact = setup.autoReact
    gRef.current = g
  }
  const g = gRef.current
  const [, setTick] = useState(0), redraw = () => setTick((t) => t + 1)
  const [pick, setPick] = useState(null) // {hand: idx} | {unit: lane} | {leader: true}
  const [floats, setFloats] = useState([])
  const lastN = useRef(0)

  // bot pacing: one action every ~0.7 s
  useEffect(() => {
    if (!botTurn(g)) return
    const t = setTimeout(() => { botStep(g); settle(g); redraw() }, 700)
    return () => clearTimeout(t)
  })
  // floating numbers from the latest action
  useEffect(() => {
    const fresh = g.log.filter((e) => e.n > lastN.current && e.diff)
    if (!fresh.length) return
    lastN.current = g.log.at(-1).n
    const add = fresh.flatMap((e) => e.diff.map((d) => ({ k: `${e.n}-${d.s}-${d.i}-${d.kind}`, s: d.s, i: d.i,
      t: d.kind === 'hp' ? (d.n > 0 ? `+${d.n}` : `${d.n}`) : d.kind === 'dead' ? '💥' : d.kind === 'shield' ? `🛡${d.n}` : '✨',
      c: d.kind === 'hp' && d.n > 0 ? '#4ade80' : d.kind === 'hp' ? '#f87171' : '#fde68a' })))
    setFloats((f) => [...f, ...add])
    setTimeout(() => setFloats((f) => f.filter((x) => !add.includes(x))), 1300) // not cleared on re-render: each batch removes itself
  })

  const opts = options(g), me = g.p[0], op = g.p[1]
  const tutorial = setup.tutorial
  const handOpts = (id) => opts.filter((o) => o.kind === 'card' && o.id === id)
  const sel = pick?.hand != null ? me.hand[pick.hand] : pick?.leader ? me.leader : null
  const shown = sel ? handOpts(sel) : pick?.unit != null ? opts.filter((o) => (o.kind === 'attack' || o.kind === 'move') && o.i === pick.unit) : []
  const onOwn = (o) => o.kind === 'card' && ['ยูนิต', 'อุปกรณ์', 'สัตว์เลี้ยง'].includes(C[o.id]?.type) && o.i != null && o.j == null && !o.from
  const aimed = (o) => o.kind === 'card' && !onOwn(o) && o.i != null && o.j == null && !o.from && aimSide(o) != null
  const hotLanes = new Set(shown.map((o) => (onOwn(o) ? `0-${o.i}` : aimed(o) ? `${aimSide(o)}-${o.i}` : o.kind === 'attack' ? `1-${o.i}` : o.kind === 'move' ? `0-${o.j}` : null)).filter(Boolean))
  const doAct = (o) => { act(g, o); settle(g); setPick(null); redraw() }
  const tapSlot = (side, lane) => {
    if (g.side !== 0) return
    // a selected card/unit with exactly one option on this slot plays it
    const hit = shown.filter((o) => (o.kind === 'attack' && side === 1 && o.i === lane) || (o.kind === 'move' && side === 0 && o.j === lane) || (onOwn(o) && side === 0 && o.i === lane) || (aimed(o) && aimSide(o) === side && o.i === lane))
    if (hit.length === 1) return doAct(hit[0])
    if (side === 0 && me.board[lane]) setPick(pick?.unit === lane ? null : { unit: lane })
  }
  const unitHasOpt = (lane) => opts.some((o) => (o.kind === 'attack' || o.kind === 'move') && o.i === lane)
  const fl = (s, i) => floats.filter((f) => f.s === s && f.i === i)

  const over = g.over, res = g.winner
  return (
    <div className="space-y-1.5" data-testid="duel-match">
      {/* foe bar */}
      <div className="flex items-center gap-2 px-inner p-1.5 text-[11px]">
        <Actor who={foeSprite} size={34} face="left" />
        <div className="flex-1 min-w-0"><b>{foeName}</b> · {DECK_INFO[foe.deck]?.name} · <span className="text-slate-500">ระดับ{LEVELS[foe.level].name}</span>
          <div className="text-slate-600"><EmoText text={`💧${op.mana} · ✋${op.hand.length} · 📚${op.deck.length} · ⚰${op.grave.length}${qtxt(op.quest)}${op.leaderUsed ? '' : ' · 👑 ยังไม่ใช้'}`} size={11} /></div></div>
        <div className="text-center"><div className="text-[9px] text-slate-500">รอบ {g.round}/{ROUNDS}</div><b className="text-[18px]" data-testid="duel-score">{me.score}–{op.score}</b></div>
      </div>

      {/* board */}
      <Stage bg="bt_1" h={214} testid="duel-board">
        <div className="absolute inset-0 bg-slate-900/25" />
        <div className="absolute inset-1 grid grid-cols-3 gap-1">
          {[0, 1, 2].map((lane) => {
            const mine = !!me.board[lane] && !op.board[lane], theirs = !!op.board[lane] && !me.board[lane]
            return (
              <div key={lane} className="flex flex-col justify-between">
                <Unit g={g} side={1} lane={lane} hot={hotLanes.has(`1-${lane}`)} onClick={() => tapSlot(1, lane)} floats={fl(1, lane)} />
                <div className={`text-center text-[9px] font-bold leading-none py-0.5 ${mine ? 'bg-emerald-400/90' : theirs ? 'bg-rose-400/90' : 'bg-slate-200/80'}`}>
                  {LANE_TH[lane]}{mine ? ' · ของเรา' : theirs ? ' · ของเขา' : ''}
                </div>
                <Unit g={g} side={0} lane={lane} hot={hotLanes.has(`0-${lane}`) || (!pick && g.side === 0 && unitHasOpt(lane) && tutorial)} picked={pick?.unit === lane} onClick={() => tapSlot(0, lane)} floats={fl(0, lane)} />
              </div>)
          })}
        </div>
        {over && (
          <div className="absolute inset-0 bg-slate-900/70 grid place-items-center text-center p-3" data-testid="duel-result">
            <div className="space-y-1">
              <Ink className="text-[20px] block"><EmoText text={`${res === 0 ? '🏆 ชนะ!' : res === 1 ? 'แพ้' : 'เสมอ'} ${me.score}–${op.score}`} size={20} /></Ink>
              <div className="flex items-center justify-center gap-2"><Actor who={foeSprite} size={40} face="left" /><span className="bg-white text-[11px] p-1.5 border-2 border-slate-900 max-w-[220px] text-left">{res === 0 ? foe.win : foe.lose}</span></div>
              <div className="flex gap-1.5 justify-center pt-1"><button type="button" className="px-btn ready text-[12px]" onClick={() => onExit(res, true)} data-testid="duel-again">เล่นอีกตา</button><button type="button" className="px-btn text-[12px]" onClick={() => onExit(res, false)} data-testid="duel-exit">กลับ</button></div>
            </div>
          </div>)}
      </Stage>

      {/* my bar */}
      <div className="flex items-center gap-1.5 text-[11px]">
        <span className="px-1.5 py-0.5 bg-blue-600 text-white font-bold border border-slate-900" data-testid="duel-mana"><EmoText text={`💧 ${me.mana}`} size={11} /></span>
        <span className="text-slate-600"><EmoText text={`📚${me.deck.length} · ⚰${me.grave.length}${qtxt(me.quest)}${me.discount ? ` · ลด ${me.discount}` : ''}`} size={11} /></span>
        <span className="flex-1" />
        {!over && g.side === 0 && !g.follow && <button type="button" className="px-btn !py-1 text-[12px]" onClick={() => doAct({ kind: 'pass' })} data-testid="duel-pass">ผ่าน</button>}
        {!over && g.side === 0 && g.follow && <button type="button" className="px-btn !py-1 text-[12px]" onClick={() => { skipFollow(g); setPick(null); redraw() }} data-testid="duel-endcombo">จบคอมโบ</button>}
        {!over && g.side === 1 && <span className="text-[11px] text-slate-500 animate-pulse">ตาของ{foeName}…</span>}
      </div>

      {tutorial && !over && <div className="text-[11px] bg-amber-100 border-2 border-amber-700/50 p-1.5 flex gap-1.5 items-start" data-testid="duel-coach"><Actor who="npc_teacher" size={26} /><span>{coach(g, opts)}</span></div>}

      {/* combo follow-up choices */}
      {!over && g.side === 0 && g.follow && (
        <div className="flex flex-wrap gap-1" data-testid="duel-follow">{opts.map((o, k) => <button key={k} type="button" className="px-btn ready !py-1 text-[11px]" onClick={() => doAct(o)}><EmoText text={`${o.kind === 'card' ? `${nm(o.id)} · ` : ''}${optLabel(o, g)}`} size={11} /></button>)}</div>)}

      {/* hand + commander */}
      <div className="flex gap-1 overflow-x-auto pt-2 pb-1" data-testid="duel-hand">
        {me.hand.map((id, k) => <DuelCard key={`${id}-${k}`} id={id} size={64} testid={`hand-${k}`} sel={pick?.hand === k} dim={g.side === 0 && !g.follow && !handOpts(id).length} onClick={() => setPick(pick?.hand === k ? null : { hand: k })} />)}
        <div className="shrink-0 w-px bg-slate-300 mx-0.5" />
        <div className="relative">
          <DuelCard id={me.leader} size={64} testid="hand-leader" sel={!!pick?.leader} dim={me.leaderUsed || (g.side === 0 && !handOpts(me.leader).length)} onClick={() => setPick(pick?.leader ? null : { leader: true })} />
          <span className="absolute -top-1 left-1/2 -translate-x-1/2 text-[8px] bg-amber-300 border border-slate-900 px-0.5 font-bold"><EmoText text={me.leaderUsed ? 'ใช้แล้ว' : '👑 ผู้บัญชาการ'} size={8} /></span>
        </div>
      </div>

      {/* what the selection can do */}
      {(sel || pick?.unit != null) && (
        <div className="px-inner p-1.5 text-[11px] space-y-1" data-testid="duel-detail">
          {sel ? <div><b>{nm(sel)}</b> <span className="text-slate-500">· {C[sel].type}{C[sel].tribe ? ` · ${C[sel].tribe}` : ''} · <span style={{ color: RAR[C[sel].rarity]?.color }}>{RAR[C[sel].rarity]?.nameTh}</span></span><div>{C[sel].rules || '—'}</div></div>
            : <div><b>{nm(me.board[pick.unit]?.id)}</b><div>{C[me.board[pick.unit]?.id]?.rules || '—'}</div>{me.board[pick.unit]?.item && <div className="text-slate-600">ติด: {nm(me.board[pick.unit].item)} — {C[me.board[pick.unit].item]?.rules}</div>}</div>}
          <div className="flex flex-wrap gap-1">
            {shown.map((o, k) => <button key={k} type="button" className="px-btn ready !py-1 text-[11px]" onClick={() => doAct(o)} data-testid={`opt-${k}`}><EmoText text={optLabel(o, g)} size={11} /></button>)}
            {!shown.length && <span className="text-slate-500">{g.side !== 0 ? 'รอตาของเรา' : sel && C[sel] && simCard(sel)?.type === 'reaction' ? 'การ์ดตอบโต้ใช้เองตอนยูนิตเราจะถูกโจมตีตาย' : sel && (simCard(sel)?.cost ?? 0) > me.mana ? 'มานาไม่พอ' : g.follow ? 'คอมโบนี้ใช้ได้แค่การ์ดในปุ่มด้านบน' : 'ตอนนี้ยังไม่มีเป้าหมายที่ใช้ได้'}</span>}
          </div>
        </div>)}

      {/* log */}
      <div className="px-inner p-1.5 text-[10px] text-slate-600 max-h-24 overflow-y-auto flex flex-col-reverse" data-testid="duel-log">
        {[...g.log].reverse().slice(0, 14).map((e) => <div key={e.n} className={e.type !== 'act' ? 'font-bold text-slate-800' : e.side === 1 ? 'text-rose-700' : ''}>{logLine(e, foeName)}</div>)}
      </div>
    </div>
  )
}

/* ---------------- lobby: pick an opponent and a deck ---------------- */
export default function DuelPage({ rpg }) {
  const S = speakers(rpg)
  const here = DUELISTS.filter((d) => S[d.id])
  const [foe, setFoe] = useState(() => (tutDone() ? null : 'teacher'))
  const [deck, setDeck] = useState('rush')
  const [autoReact, setAutoReact] = useState(true)
  const [match, setMatch] = useState(null)
  const [rec, setRec] = useState({ w: 0, l: 0, d: 0 })
  const decks = useMemo(() => DECKS.decks, [])
  const start = (f = foe, again = false) => setMatch({ foe: f, deck, autoReact, seed: (Math.random() * 2 ** 31) | 0, tutorial: f === 'teacher' && !tutDone(), key: Date.now(), again })
  const exit = (res, again) => {
    setRec((r) => ({ ...r, [res === 0 ? 'w' : res === 1 ? 'l' : 'd']: r[res === 0 ? 'w' : res === 1 ? 'l' : 'd'] + 1 }))
    if (match?.tutorial) try { localStorage.setItem(TUT_KEY, '1') } catch { /* ignore */ }
    if (again) start(match.foe, true); else setMatch(null)
  }
  if (match) return <><HowTo id="duel" make={duelHowTo} /><Match key={match.key} setup={match} onExit={exit} rpg={rpg} /></>
  const f = DUELISTS.find((d) => d.id === foe)
  return (
    <div className="space-y-2" data-testid="duel-lobby">
      <HowTo id="duel" make={duelHowTo} />
      <div className="text-[11px] text-slate-600">เกมการ์ด 3 เลน ใช้การ์ดชุดเดียวกับสมุดการ์ด · ตอนนี้เล่นกับคนในเมืองด้วยเด็คสำเร็จรูป (ยังไม่มีรางวัล){rec.w + rec.l + rec.d ? ` · รอบนี้ ชนะ ${rec.w} แพ้ ${rec.l} เสมอ ${rec.d}` : ''}</div>
      <b className="text-[12px] block">1. เลือกคู่แข่ง</b>
      <div className="grid grid-cols-2 gap-1.5">
        {here.map((d) => (
          <button key={d.id} type="button" onClick={() => setFoe(d.id)} data-testid={`duelist-${d.id}`}
            className={`px-inner p-1.5 flex items-center gap-1.5 text-left ${foe === d.id ? 'ring-2 ring-amber-400 bg-amber-50' : ''}`}>
            <Actor who={S[d.id].sprite} size={34} />
            <span className="min-w-0"><b className="text-[11px] block truncate">{S[d.id].name}{d.tutor && !tutDone() ? ' · สอนเล่น' : ''}</b><span className="text-[10px] text-slate-500 block truncate">{DECK_INFO[d.deck]?.name} · {LEVELS[d.level].name}</span></span>
          </button>))}
      </div>
      {f && <div className="text-[11px] bg-white border-2 border-slate-900 p-1.5 flex gap-1.5"><Actor who={S[f.id].sprite} size={28} /><span>“{f.hi}”</span></div>}
      <b className="text-[12px] block">2. เลือกเด็คของเรา</b>
      <div className="grid grid-cols-2 gap-1">
        {decks.map((d) => (
          <button key={d.id} type="button" onClick={() => setDeck(d.id)} data-testid={`deck-${d.id}`}
            className={`px-inner p-1 flex items-center gap-1 text-left text-[10px] ${deck === d.id ? 'ring-2 ring-amber-400 bg-amber-50' : ''}`}>
            <img src={C[d.commanderId]?.art} alt="" className="w-6 h-6" style={{ ...PX, objectFit: 'contain' }} />
            <span className="min-w-0"><b className="block truncate">{d.name}</b><span className="text-slate-500 block truncate"><EmoText text={`${DECK_BY_ID[d.id]?.list.length} ใบ · 👑 ${nm(d.commanderId)}`} size={10} /></span></span>
          </button>))}
      </div>
      {DECK_INFO[deck] && <div className="text-[10px] text-slate-600 px-inner p-1.5 space-y-0.5"><div><b>เปิดเกม:</b> {DECK_INFO[deck].opening}</div><div><b>ปิดเกม:</b> {DECK_INFO[deck].finisher}</div><div><b>ถ้าโดนสวน:</b> {DECK_INFO[deck].counter}</div></div>}
      <label className="flex items-center gap-1.5 text-[11px]"><input type="checkbox" checked={autoReact} onChange={(e) => setAutoReact(e.target.checked)} data-testid="duel-autoreact" /> ใช้การ์ดตอบโต้อัตโนมัติเมื่อช่วยยูนิตที่กำลังจะตายได้</label>
      <button type="button" className="px-btn ready w-full justify-center !py-1.5 text-[13px]" disabled={!foe} onClick={() => start()} data-testid="duel-start"><EmoText text="⚔ เริ่มดวล" size={13} /></button>
    </div>
  )
}
