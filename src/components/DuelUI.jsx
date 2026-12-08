/**
 * Crystal Duel match screen (step 2). Rules + bot: src/lib/duel/model.js (Work's R3 model, 1:1);
 * the turn stepper is src/lib/duel/play.js. Loaded lazily from the activities hub.
 * Cards use the existing card frames (cardf_*) and the art path from the catalogue; new frames/art come from PixelLab later.
 */
import { useEffect, useRef, useState } from 'react'
import CARDS from '../lib/duel/cards.json'
import DECKS from '../lib/duel/decks.json'
import { attackPower, maxHp, manaCurve, card as simCard } from '../lib/duel/model.js'
import { newDuel, options, act, skipFollow, botTurn, botStep, settle, LEVELS, LANE_TH, ROUNDS, WIN_AT } from '../lib/duel/play.js'
import { DUELISTS } from '../lib/duel/npcs.js'
import { speakers } from '../lib/townChat'
import { Actor, Stage, Ink, Float } from './GameScene'
import { HowTo } from './HowTo'
import { EmoText } from './px'
import * as CL from '../lib/duel/collection.js'
import * as LG from '../lib/duel/league.js'
import * as SS from '../lib/duel/stats.js'
import { weekKey } from '../lib/town'
import { todayBkk } from '../lib/bkkDate'

const PX = { imageRendering: 'pixelated' }
const C = Object.fromEntries(CARDS.map((c) => [c.id, c]))
const RAR = Object.fromEntries(DECKS.rarity.map((r) => [r.id, r]))
const DECK_INFO = Object.fromEntries(DECKS.decks.map((d) => [d.id, d]))
const nm = (id) => C[id]?.name || id
const frameOf = (c) => (c.id.endsWith('_glow') ? 'glow' : c.rarity === 'epic' || c.rarity === 'legendary' ? 'boss' : c.rarity === 'rare' ? 'elite' : 'normal')
const WIDE = /\/(map|realm|town|ws|bld|ev|cr)_/
const TUT_KEY = 'duel_tutorial_done'
const SHEET = /_(idle|anim)\.png$/
/** card art; animation sheets (…_idle / …_anim, square frames in a row) show their first frame */
function Art({ src, className = '', style = {}, fit = 'contain', title }) {
  if (src && SHEET.test(src)) return <div title={title} className={className} style={{ ...PX, backgroundImage: `url(${src})`, backgroundSize: 'auto 100%', backgroundRepeat: 'no-repeat', backgroundPosition: 'left bottom', aspectRatio: '1', ...style }} />
  return <img src={src} alt="" title={title} className={className} style={{ ...PX, objectFit: fit, ...style }} />
}
const DUEL_DECK_TXT = `20 ใบพอดี · ยูนิตอย่างน้อย ${CL.DECK_MIN_UNITS} ใบ · ชื่อเดียวกันไม่เกิน ${CL.COPY_MAX} ใบ · ผู้บัญชาการ 1 ใบ (นอกเด็ค)`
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
  ['ระดับคู่แข่ง', [`${LEVELS[1].name}: ตัดสินใจพลาดบ่อยและไม่ต่อคอมโบ · ${LEVELS[2].name}: บอตตัวเดียวกับที่ใช้วัดสมดุลเกมทั้ง 31,680 เกม · ${LEVELS[3].name}/${LEVELS[4].name}: คิดล่วงหน้าว่าเราจะตอบโต้ยังไง (ผู้มาเยือน)`]],
  ['รางวัล (COIN ใช้ได้กับการ์ดเท่านั้น)', [`ชนะ: ${[1, 2, 3, 4].map((l) => `${LEVELS[l].name} ${CL.COIN_WIN[l]}`).join(' · ')} COIN · เสมอ ${CL.COIN_DRAW} · แพ้ ${CL.COIN_LOSS} · ชนะตาแรกของวัน +${CL.COIN_FIRST_WIN}`,
    `ได้เต็ม ${CL.FULL_MATCHES} ตาแรกของวัน ครึ่งเดียวถึงตาที่ ${CL.MAX_MATCHES} หลังจากนั้นไม่ได้ COIN แต่การ์ดยังดรอป`,
    `ชนะคนในเมือง: ครั้งแรกได้การ์ดที่ดีที่สุดในเด็คเขา · ครั้งต่อไปลุ้นการ์ดจากเด็คเขา ${[1, 2, 3, 4].map((l) => `${LEVELS[l].name} ${Math.round(CL.DROP_CHANCE[l] * 100)}%`).join(' · ')}`,
    `ผู้มาเยือน 1–2 คนต่อวัน (${LEVELS[3].name}หรือ${LEVELS[4].name}) รับหรือไม่รับคำท้าก็ได้ · ชนะแล้วลุ้นการ์ดประจำตัวเขา ${LEVELS[3].name} ${CL.SIG_CHANCE[3] * 100}% · ${LEVELS[4].name} ${CL.SIG_CHANCE[4] * 100}%`]],
  ['ลีกรายสัปดาห์', [`แรงก์ ${LG.RANKS.map((r) => r.name).join(' → ')} · วันละ ${LG.LEAGUE_DAY} ตา ใช้เด็คของเราเอง · ชนะ +${LG.PTS.win} เสมอ +${LG.PTS.draw} แพ้ ${LG.PTS.loss}`,
    `ทุกวันจันทร์สรุปผล: ${LG.RANKS.filter((r) => r.up != null).map((r) => `${r.name} ${r.up} แต้มเลื่อนขึ้น`).join(' · ')} · แต้มต่ำเกินลดแรงก์ (บรอนซ์ไม่ลด)`,
    `รางวัลเมื่อเล่นอย่างน้อย ${LG.REWARD_MIN} ตา: ${LG.RANKS.map((r) => `${r.name} ${r.coin} COIN${r.packs ? `+ซอง ${r.packs}` : ''}`).join(' · ')} · ตำนานได้ฉายา “${LG.RANKS.at(-1).title}”`]],
  ['การ์ดและเด็ค', [`ซอง ${CL.PACK_PRICE} COIN (${CL.PACK_SIZE} ใบ) แยกตามแผนที่/เผ่า/เมือง · เด็คสำเร็จรูป ${CL.PRESET_PRICE.toLocaleString()} COIN · เด็คเริ่มต้นฟรี 1 ชุด`,
    `การ์ดเดียวกันเก็บได้ ${CL.KEEP} ใบ ใบเกินกลายเป็นผงคริสตัล (${Object.entries(CL.DUST).map(([r, v]) => `${CL.RARITY_TH[r]} ${v}`).join(' · ')}) แล้วใช้ผงสร้างใบที่อยากได้`,
    `จัดเด็คเอง: ${DUEL_DECK_TXT}`]],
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
        {SHEET.test(c.art) ? <Art src={c.art} className="absolute bottom-0 left-1/2 -translate-x-1/2 h-full" /> : <Art src={c.art} fit={wide ? 'cover' : 'contain'} className="absolute inset-0 w-full h-full" style={{ objectPosition: 'center bottom' }} />}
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
          <Art src={c.art} className="absolute inset-x-1 top-0 bottom-3 m-auto" style={{ height: 54, ...(SHEET.test(c.art) ? { width: 54 } : {}), transform: side === 1 ? 'scaleX(-1)' : undefined, filter: x.freeze >= g.round ? 'hue-rotate(160deg) saturate(1.6)' : undefined }} />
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

/* ---------------- what a finished match paid ---------------- */
function RewardLine({ r }) {
  if (!r) return <div className="text-[11px] text-white">กำลังบันทึกผล…</div>
  if (r.none) return <div className="text-[11px] text-amber-200">ไม่ได้บันทึกผล (เริ่มแมตช์ใหม่จากอีกเครื่องหรือแท็บอื่นแล้ว)</div>
  return (
    <div className="bg-amber-50 border-2 border-amber-700 p-1.5 text-[11px] text-left max-w-[260px] mx-auto" data-testid="duel-reward">
      <EmoText text={`🎴 +${r.coin} COIN${r.dust ? ` · ผงคริสตัล +${r.dust}` : ''}`} size={12} />
      {r.got?.length > 0 && <div className="flex gap-1 mt-1 justify-center">{r.got.map((x, k) => <div key={k} className="relative"><DuelCard id={x.id} size={48} />{x.isNew && <span className="absolute -top-1 -right-1 text-[8px] bg-emerald-400 border border-slate-900 px-0.5 font-bold">ใหม่</span>}{x.dust > 0 && <span className="absolute -top-1 -right-1 text-[8px] bg-sky-300 border border-slate-900 px-0.5 font-bold">ผง+{x.dust}</span>}</div>)}</div>}
      {r.first && <div className="text-amber-800 mt-0.5">ชนะครั้งแรก: ได้การ์ดที่ดีที่สุดในเด็คของเขา</div>}
      {r.league && <div className="mt-0.5"><EmoText text={`${LG.RANKS[r.league.rank].icon} แต้มลีกสัปดาห์นี้ ${r.league.pts}${LG.RANKS[r.league.rank].up != null ? `/${LG.RANKS[r.league.rank].up}` : ''}`} size={11} /></div>}
    </div>
  )
}

/* ---------------- the match ---------------- */
function Match({ setup, onExit, onDone }) {
  const { live } = setup, foe = { ...setup.foe, deck: live.deck, level: live.level }, foeName = foe.name, foeSprite = foe.sprite
  const gRef = useRef(null)
  if (!gRef.current) {
    const g = newDuel({ me: live.my, foe: live.deck, level: live.level, seed: live.seed })
    g.p[0].autoReact = setup.autoReact
    gRef.current = g
  }
  const g = gRef.current
  const [reward, setReward] = useState(null), reported = useRef(false)
  useEffect(() => {
    if (!g.over || reported.current) return
    reported.current = true
    const played = Object.keys(g.p[0].events).filter((k) => k.startsWith('play:')).map((k) => k.slice(5))
    Promise.resolve(onDone(g.winner === 0 ? 'win' : g.winner === 1 ? 'loss' : 'draw', { played, rounds: g.round, score: [g.p[0].score, g.p[1].score] })).then((r) => setReward(r || { none: true }))
  })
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
              <RewardLine r={reward} />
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

/* ======================= step 3: collection, shop, decks, opponents ======================= */

const VISIT_LINES = {
  hi: (v) => `ข้าเดินทางมาจาก${v.region} ได้ยินว่าเมืองนี้มีนักดวลฝีมือดี ขอท้าหนึ่งตา! ถ้าชนะ ข้ามีการ์ด${nm(v.sig)}ติดตัวมาด้วยนะ`,
  win: 'ฝีมือสมคำร่ำลือจริง ๆ ข้าจะเล่าให้คนที่บ้านฟัง',
  lose: 'ตาหน้าอาจเป็นของเจ้า ข้าจะอยู่ในเมืองถึงเที่ยงคืนนะ',
}
const Coin = ({ n, size = 12 }) => <EmoText text={`🎴 ${n.toLocaleString()} COIN`} size={size} />

function StarterPick({ rpg }) {
  const [busy, setBusy] = useState(false)
  return (
    <div className="space-y-2" data-testid="duel-starter">
      <div className="text-[12px] bg-amber-50 border-2 border-amber-700/50 p-2 flex gap-2"><Actor who="npc_teacher" size={34} /><span>ยินดีต้อนรับสู่โต๊ะการ์ด! ครูมีเด็คเริ่มต้นให้ฟรี 1 ชุด เลือกแบบที่ชอบได้เลย การ์ดที่เหลือหาได้จากซอง การชนะคนในเมือง และผู้มาเยือน</span></div>
      {CL.STARTERS.map((id) => { const d = CL.PRESET_INFO[id]; return (
        <button key={id} type="button" disabled={busy} onClick={async () => { setBusy(true); await rpg.duelStarter(id); setBusy(false) }} data-testid={`starter-${id}`}
          className="px-inner p-2 w-full text-left flex gap-2 items-center active:scale-[.99]">
          <DuelCard id={CL.PRESET[id].leader} size={52} />
          <span className="text-[11px]"><b className="text-[12px] block">{d.name}</b>{d.opening}</span>
        </button>) })}
    </div>
  )
}

/* ---- ⚔ opponents ---- */
function Opponents({ rpg, d, onStart }) {
  const S = speakers(rpg), here = DUELISTS.filter((x) => S[x.id]), visitors = CL.visitorsOf(todayBkk())
  const [foe, setFoe] = useState(() => (tutDone() ? null : 'teacher'))
  const deck = d.decks.find((x) => x.id === d.active), bad = CL.deckProblem(deck, d.cards)
  const pickedVisitor = visitors.find((v) => v.id === foe), pickedTown = here.find((x) => x.id === foe)
  const rec = (k) => d.npc?.[k] || { w: 0, l: 0, d: 0 }
  const dayN = d.day?.d === todayBkk() ? d.day.n : 0
  return (
    <div className="space-y-2">
      {visitors.length > 0 && <b className="text-[12px] block">ผู้มาเยือนวันนี้ (อยู่ถึงเที่ยงคืน)</b>}
      {visitors.map((v) => { const st = d.vis?.[v.id]; return (
        <div key={v.id} className={`px-inner p-1.5 flex items-center gap-1.5 ${foe === v.id ? 'ring-2 ring-amber-400 bg-amber-50' : ''}`} data-testid={`visitor-${v.id}`}>
          <Actor who={v.sprite} size={36} />
          <div className="flex-1 min-w-0 text-[10px]"><b className="text-[11px] block truncate">{v.name}</b>{CL.PRESET_INFO[v.deck]?.name} · ระดับ{LEVELS[v.level].name} · การ์ดประจำตัว: <span style={{ color: CL.RARITY_COLOR[C[v.sig].rarity] }}>{nm(v.sig)}</span></div>
          {st === 'won' ? <span className="text-[10px] font-bold text-emerald-700">✓ ชนะแล้ว</span> : st === 'no' ? <span className="text-[10px] text-slate-500">ปฏิเสธแล้ว</span> : (
            <div className="flex flex-col gap-1"><button type="button" className="px-btn ready !py-0.5 text-[10px]" onClick={() => setFoe(v.id)} data-testid={`visit-accept-${v.id}`}>รับคำท้า</button><button type="button" className="px-btn !py-0.5 text-[10px]" onClick={() => { rpg.duelDecline(v.id); if (foe === v.id) setFoe(null) }} data-testid={`visit-decline-${v.id}`}>ไม่รับ</button></div>)}
        </div>) })}
      <b className="text-[12px] block">คนในเมือง</b>
      <div className="grid grid-cols-2 gap-1.5">
        {here.map((x) => { const r = rec(x.id); return (
          <button key={x.id} type="button" onClick={() => setFoe(x.id)} data-testid={`duelist-${x.id}`}
            className={`px-inner p-1.5 flex items-center gap-1.5 text-left ${foe === x.id ? 'ring-2 ring-amber-400 bg-amber-50' : ''}`}>
            <Actor who={S[x.id].sprite} size={34} />
            <span className="min-w-0"><b className="text-[11px] block truncate">{S[x.id].name}{x.tutor && !tutDone() ? ' · สอนเล่น' : ''}</b><span className="text-[10px] text-slate-500 block truncate">{CL.PRESET_INFO[x.deck]?.name} · {LEVELS[x.level].name}</span>{r.w + r.l + r.d > 0 && <span className="text-[9px] text-slate-500 block">ชนะ {r.w} แพ้ {r.l}{r.d ? ` เสมอ ${r.d}` : ''}</span>}{!r.w && <span className="text-[9px] text-amber-700 block">ชนะครั้งแรกได้การ์ดดีที่สุดของเขา</span>}</span>
          </button>) })}
      </div>
      {pickedTown && <div className="text-[11px] bg-white border-2 border-slate-900 p-1.5 flex gap-1.5"><Actor who={S[pickedTown.id].sprite} size={28} /><span>“{pickedTown.hi}”</span></div>}
      {pickedVisitor && <div className="text-[11px] bg-white border-2 border-slate-900 p-1.5 flex gap-1.5"><Actor who={pickedVisitor.sprite} size={28} /><span>“{VISIT_LINES.hi(pickedVisitor)}”</span></div>}
      <div className="text-[11px] px-inner p-1.5">เด็คที่ใช้: <b>{deck?.name || '—'}</b>{bad ? <span className="text-rose-600"> · {bad}</span> : ''} · แตะแท็บ "จัดเด็ค" เพื่อเปลี่ยน
        <div className="text-slate-500">วันนี้เล่นไปแล้ว {dayN} ตา · ได้ COIN เต็ม {CL.FULL_MATCHES} ตาแรก ครึ่งเดียวถึงตาที่ {CL.MAX_MATCHES} (การ์ดยังดรอปตามปกติ){d.day?.d === todayBkk() && d.day.won ? '' : ` · ชนะตาแรกของวัน +${CL.COIN_FIRST_WIN}`}</div></div>
      <button type="button" className="px-btn ready w-full justify-center !py-1.5 text-[13px]" disabled={!foe || !!bad} onClick={() => onStart(foe, pickedVisitor)} data-testid="duel-start"><EmoText text="⚔ เริ่มดวล" size={13} /></button>
    </div>
  )
}

/* ---- 🛒 shop: packs and preset decks ---- */
function Shop({ rpg, d }) {
  const [opened, setOpened] = useState(null), [busy, setBusy] = useState(false)
  const buy = async (line) => { setBusy(true); const r = await rpg.duelBuyPack(line); setBusy(false); if (r) setOpened({ ...r, line }) }
  return (
    <div className="space-y-2">
      {opened && (
        <div className="px-inner p-2 bg-indigo-50 space-y-1" data-testid="pack-open">
          <b className="text-[12px]">{CL.LINE_BY_ID[opened.line].name}</b>
          <div className="flex gap-1 justify-center flex-wrap">{opened.got.map((x, k) => (
            <div key={k} className="relative" style={{ animation: `tarotIn .45s steps(6) ${k * 0.18}s both` }}>
              <DuelCard id={x.id} size={60} />
              {x.isNew && <span className="absolute -top-1 -right-1 text-[8px] bg-emerald-400 border border-slate-900 px-0.5 font-bold">ใหม่</span>}
              {x.dust > 0 && <span className="absolute -top-1 -right-1 text-[8px] bg-sky-300 border border-slate-900 px-0.5 font-bold">ผง+{x.dust}</span>}
            </div>))}</div>
          <button type="button" className="px-btn !py-0.5 text-[11px] w-full justify-center" onClick={() => setOpened(null)}>เก็บเข้าคลัง</button>
        </div>)}
      <div className="text-[11px] text-slate-600">ซองละ {CL.PACK_SIZE} ใบ: ธรรมดา 3 · ดี 1 (ลุ้นหายาก {Math.round(CL.UNC_UP * 100)}%) · ช่องพิเศษ 1: {Object.entries(CL.TOP_ODDS).map(([r, p]) => `${CL.RARITY_TH[r]} ${+(p * 100).toFixed(1)}%`).join(' · ')} · ใบที่ {CL.KEEP + 1} ขึ้นไปของการ์ดเดียวกันกลายเป็นผงคริสตัล</div>
      <div className="grid grid-cols-2 gap-1.5">
        {CL.LINES.map((l) => (
          <button key={l.id} type="button" disabled={busy || d.coin < CL.PACK_PRICE} onClick={() => buy(l.id)} data-testid={`pack-${l.id}`}
            className="px-inner p-1.5 text-left text-[10px] disabled:opacity-50">
            <EmoText text={`${l.icon} `} size={12} /><b className="text-[11px]">{l.name}</b>
            <span className="block text-slate-500">{l.pool.length} แบบ · {CL.PACK_PRICE} COIN</span>
          </button>))}
      </div>
      <b className="text-[12px] block pt-1">เด็คสำเร็จรูป ({CL.PRESET_PRICE.toLocaleString()} COIN · ได้การ์ด 20 ใบ + ผู้บัญชาการ · ซื้อได้แบบละครั้ง)</b>
      <div className="grid grid-cols-2 gap-1">
        {Object.keys(CL.PRESET).map((id) => { const own = d.presets?.[id]; return (
          <button key={id} type="button" disabled={own || busy || d.coin < CL.PRESET_PRICE} onClick={async () => { setBusy(true); await rpg.duelBuyPreset(id); setBusy(false) }} data-testid={`preset-${id}`}
            className="px-inner p-1 flex items-center gap-1 text-left text-[10px] disabled:opacity-60">
            <Art src={C[CL.PRESET[id].leader]?.art} className="w-6 h-6 shrink-0" />
            <span className="min-w-0"><b className="block truncate">{CL.PRESET_INFO[id].name}</b><span className="text-slate-500">{own ? '✓ มีแล้ว' : `${CL.PRESET_PRICE.toLocaleString()} COIN`}</span></span>
          </button>) })}
      </div>
    </div>
  )
}

/* ---- 🃏 collection + crafting ---- */
const TYPES = ['ยูนิต', 'เวท', 'อุปกรณ์', 'สัตว์เลี้ยง', 'สนาม', 'ทรัพยากร', 'ภารกิจ', 'ตอบโต้', 'ผู้บัญชาการ']
function Collection({ rpg, d }) {
  const [show, setShow] = useState('own'), [type, setType] = useState(''), [rar, setRar] = useState(''), [q, setQ] = useState(''), [lim, setLim] = useState(48), [sel, setSel] = useState(null)
  const list = CARDS.filter((c) => (show === 'own' ? d.cards[c.id] : show === 'miss' ? !d.cards[c.id] : true) && (!type || c.type === type) && (!rar || c.rarity === rar) && (!q || c.name.includes(q)))
  const owned = Object.keys(d.cards).length
  const s = sel && C[sel], can = s && (d.cards[sel] || 0) < CL.KEEP, cost = s && CL.CRAFT[s.rarity]
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] text-slate-600">มีแล้ว {owned}/{CARDS.length} แบบ · <EmoText text={`✨ ผงคริสตัล ${d.dust}`} size={11} /> (ใช้สร้างการ์ดที่ต้องการ: {Object.entries(CL.CRAFT).map(([r, v]) => `${CL.RARITY_TH[r]} ${v}`).join(' · ')})</div>
      <div className="flex flex-wrap gap-1 text-[10px]">
        {[['own', 'ที่มี'], ['miss', 'ที่ยังไม่มี'], ['all', 'ทั้งหมด']].map(([k, l]) => <button key={k} type="button" onClick={() => { setShow(k); setLim(48) }} className={`px-1.5 py-0.5 border border-slate-900 ${show === k ? 'bg-amber-300' : 'bg-white'}`}>{l}</button>)}
        <select value={type} onChange={(e) => setType(e.target.value)} className="border border-slate-900 px-0.5"><option value="">ทุกประเภท</option>{TYPES.map((x) => <option key={x}>{x}</option>)}</select>
        <select value={rar} onChange={(e) => setRar(e.target.value)} className="border border-slate-900 px-0.5"><option value="">ทุกระดับ</option>{CL.RARITIES.map((r) => <option key={r} value={r}>{CL.RARITY_TH[r]}</option>)}</select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นชื่อ" className="border border-slate-900 px-1 w-20" />
      </div>
      {s && (
        <div className="px-inner p-1.5 flex gap-2 text-[11px]" data-testid="coll-detail">
          <DuelCard id={sel} size={70} />
          <div className="flex-1 min-w-0 space-y-0.5"><b>{s.name}</b> <span className="text-slate-500">{s.type}{s.tribe ? ` · ${s.tribe}` : ''}{s.region ? ` · ${s.region}` : ''}</span> · <span style={{ color: CL.RARITY_COLOR[s.rarity] }}>{CL.RARITY_TH[s.rarity]}</span>
            <div>{s.rules}</div><div className="text-slate-500">มี {d.cards[sel] || 0}/{CL.KEEP}</div>
            {can && <button type="button" className="px-btn !py-0.5 text-[11px]" disabled={d.dust < cost} onClick={() => rpg.duelCraft(sel)} data-testid="coll-craft"><EmoText text={`🔨 สร้าง (ผง ${cost})`} size={11} /></button>}
          </div>
        </div>)}
      <div className="grid grid-cols-5 gap-1" data-testid="coll-grid">{list.slice(0, lim).map((c) => (
        <div key={c.id} className="relative"><DuelCard id={c.id} size={62} dim={!d.cards[c.id]} sel={sel === c.id} onClick={() => setSel(c.id)} />{d.cards[c.id] > 0 && <span className="absolute top-0 right-0 text-[9px] font-bold bg-white border border-slate-900 px-0.5">×{d.cards[c.id]}</span>}</div>))}</div>
      {list.length > lim && <button type="button" className="px-btn w-full justify-center !py-0.5 text-[11px]" onClick={() => setLim(lim + 48)}>แสดงเพิ่ม ({list.length - lim})</button>}
      {!list.length && <div className="text-[11px] text-slate-500 text-center p-3">ไม่มีการ์ดตามตัวกรองนี้</div>}
    </div>
  )
}

/* ---- 📚 deck builder ---- */
function Decks({ rpg, d }) {
  const [editing, setEditing] = useState(null), [msg, setMsg] = useState(''), [type, setType] = useState('ยูนิต'), [q, setQ] = useState('')
  if (!editing) return (
    <div className="space-y-1.5">
      {d.decks.map((x) => { const bad = CL.deckProblem(x, d.cards); return (
        <div key={x.id} className={`px-inner p-1.5 flex items-center gap-1.5 ${d.active === x.id ? 'ring-2 ring-amber-400' : ''}`} data-testid={`mydeck-${x.id}`}>
          <Art src={C[x.leader]?.art} className="w-8 h-8 shrink-0" />
          <div className="flex-1 min-w-0 text-[10px]"><b className="text-[11px] block truncate">{x.name}</b><span className={bad ? 'text-rose-600' : 'text-slate-500'}>{bad || `${x.list.filter((id) => C[id].type === 'ยูนิต').length} ยูนิต · 👑 ${nm(x.leader)}`}</span></div>
          {d.active === x.id ? <span className="text-[10px] font-bold text-emerald-700">ใช้อยู่</span> : <button type="button" className="px-btn !py-0.5 text-[10px]" onClick={() => rpg.duelSetActive(x.id)}>ใช้เด็คนี้</button>}
          <button type="button" className="px-btn !py-0.5 text-[10px]" onClick={() => setEditing({ ...x, list: [...x.list] })} data-testid={`edit-${x.id}`}>แก้</button>
        </div>) })}
      <button type="button" className="px-btn w-full justify-center !py-1 text-[11px]" disabled={d.decks.length >= 8} onClick={() => { const a = d.decks.find((x) => x.id === d.active) || d.decks[0]; setEditing({ id: null, name: `${a.name} (สำเนา)`, list: [...a.list], leader: a.leader }) }} data-testid="deck-new">+ เด็คใหม่ (เริ่มจากสำเนาเด็คที่ใช้อยู่)</button>
    </div>
  )
  const inDeck = (id) => editing.list.filter((x) => x === id).length
  const bad = CL.deckProblem(editing, d.cards)
  const pool = Object.keys(d.cards).filter((id) => !CL.isLeader(id) && (!type || C[id].type === type) && (!q || C[id].name.includes(q))).sort((a, b) => C[a].mana - C[b].mana || C[a].name.localeCompare(C[b].name))
  const leaders = Object.keys(d.cards).filter(CL.isLeader)
  const counts = {}; for (const id of editing.list) counts[id] = (counts[id] || 0) + 1
  return (
    <div className="space-y-1.5" data-testid="deck-edit">
      <div className="flex gap-1 items-center"><input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="border border-slate-900 px-1 text-[12px] flex-1" maxLength={24} />
        <span className={`text-[11px] font-bold ${editing.list.length === 20 ? 'text-emerald-700' : 'text-rose-600'}`}>{editing.list.length}/20</span></div>
      <div className="text-[10px]">ผู้บัญชาการ: <select value={editing.leader} onChange={(e) => setEditing({ ...editing, leader: e.target.value })} className="border border-slate-900">{leaders.map((id) => <option key={id} value={id}>{nm(id)}</option>)}</select> <span className="text-slate-500">{C[editing.leader]?.rules}</span></div>
      <div className={`text-[11px] ${bad ? 'text-rose-600' : 'text-emerald-700'}`}>{bad || '✓ เด็คนี้ใช้ได้'}{msg ? ` · ${msg}` : ''}</div>
      <div className="px-inner p-1 flex flex-wrap gap-1" data-testid="deck-list">{Object.entries(counts).sort((a, b) => C[a[0]].mana - C[b[0]].mana).map(([id, n2]) => (
        <button key={id} type="button" onClick={() => { const i = editing.list.indexOf(id); const list = [...editing.list]; list.splice(i, 1); setEditing({ ...editing, list }) }} className="text-[10px] border border-slate-900 bg-white px-1" title="แตะเพื่อเอาออก">
          <span className="text-blue-700 font-bold">{C[id].mana}</span> {C[id].name}{n2 > 1 ? ` ×${n2}` : ''} ✕</button>))}</div>
      <div className="flex flex-wrap gap-1 text-[10px]"><select value={type} onChange={(e) => setType(e.target.value)} className="border border-slate-900"><option value="">ทุกประเภท</option>{TYPES.filter((x) => x !== 'ผู้บัญชาการ').map((x) => <option key={x}>{x}</option>)}</select><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นชื่อ" className="border border-slate-900 px-1 w-24" /><span className="text-slate-500">แตะการ์ดเพื่อใส่</span></div>
      <div className="grid grid-cols-5 gap-1 max-h-72 overflow-y-auto">{pool.map((id) => { const full = inDeck(id) >= Math.min(d.cards[id], CL.COPY_MAX) || editing.list.length >= 20; return (
        <div key={id} className="relative"><DuelCard id={id} size={60} dim={full} onClick={() => { if (!full) setEditing({ ...editing, list: [...editing.list, id] }) }} />{inDeck(id) > 0 && <span className="absolute top-0 right-0 text-[9px] font-bold bg-amber-300 border border-slate-900 px-0.5">{inDeck(id)}/{d.cards[id]}</span>}</div>) })}</div>
      <div className="flex gap-1">
        <button type="button" className="px-btn ready flex-1 justify-center !py-1 text-[12px]" disabled={!!bad} onClick={async () => { const r = await rpg.duelSaveDeck(editing); if (r?.bad) setMsg(r.bad); else { setMsg(''); setEditing(null) } }} data-testid="deck-save">บันทึกและใช้เด็คนี้</button>
        <button type="button" className="px-btn !py-1 text-[12px]" onClick={() => setEditing(null)}>ยกเลิก</button>
        {editing.id && d.decks.length > 1 && <button type="button" className="px-btn !py-1 text-[12px]" onClick={() => { rpg.duelDeleteDeck(editing.id); setEditing(null) }}>ลบ</button>}
      </div>
    </div>
  )
}

/* ---- 🏆 weekly league ---- */
const LEAGUE_LINES = { win: 'ยอมรับเลยว่าเก่ง แต้มนี้เจ้าสมควรได้', lose: 'ลีกยาวทั้งสัปดาห์ เดี๋ยวก็เก็บแต้มคืนได้' }
function League({ rpg, d, onStart }) {
  const week = weekKey(), today = todayBkk(), { L, settled } = LG.rollLeague(d.league, week)
  const pend = [...(d.leaguePending || []), ...(settled ? [settled] : [])].filter((s) => s.coin || s.packs || s.from !== s.to)
  const R = LG.RANKS[L.rank], left = LG.leagueLeft(L, today), next = left > 0 ? LG.leagueOpponent(L.week, today, L.rank, LG.LEAGUE_DAY - left) : null
  const deck = d.decks.find((x) => x.id === d.active), bad = CL.deckProblem(deck, d.cards)
  const [claimed, setClaimed] = useState(null)
  return (
    <div className="space-y-2" data-testid="duel-league">
      {pend.length > 0 && (
        <div className="px-inner p-2 bg-amber-50 border-2 border-amber-600 text-[11px] space-y-1" data-testid="league-pending">
          {pend.map((s) => <div key={s.week}><EmoText text={`สัปดาห์ ${s.week}: ${LG.RANKS[s.from].icon} ${LG.RANKS[s.from].name} ${s.pts} แต้ม (${s.n} ตา) → ${s.to > s.from ? `เลื่อนเป็น ${LG.RANKS[s.to].name}` : s.to < s.from ? `ลดเป็น ${LG.RANKS[s.to].name}` : 'อยู่แรงก์เดิม'} · ${s.coin || s.packs ? `รางวัล ${s.coin} COIN${s.packs ? ` + ซอง ${s.packs}` : ''}${s.title ? ` + ฉายา “${s.title}”` : ''}` : `ไม่ได้รางวัล (ต้องเล่นอย่างน้อย ${LG.REWARD_MIN} ตา)`}`} size={11} /></div>)}
          <button type="button" className="px-btn ready w-full justify-center !py-1 text-[12px]" onClick={async () => setClaimed(await rpg.duelLeagueClaim())} data-testid="league-claim">รับรางวัลลีก</button>
        </div>)}
      {claimed && <div className="px-inner p-1.5 text-[11px]"><EmoText text={`🎴 +${claimed.coin} COIN`} size={11} />{claimed.got.length > 0 && <div className="flex gap-1 flex-wrap mt-1">{claimed.got.map((x, k) => <DuelCard key={k} id={x.id} size={44} />)}</div>}</div>}
      <div className="px-inner p-2 flex items-center gap-2" data-testid="league-rank">
        <span className="text-[28px] leading-none"><EmoText text={R.icon} size={30} /></span>
        <div className="flex-1 text-[11px]">
          <b className="text-[14px]">แรงก์{R.name}</b> · สัปดาห์นี้ {L.pts} แต้ม (ชนะ {L.w} แพ้ {L.l}{L.d ? ` เสมอ ${L.d}` : ''})
          {R.up != null && <div className="h-2 bg-slate-200 border border-slate-900 mt-1"><div className="h-full bg-amber-400" style={{ width: `${Math.min(100, L.pts / R.up * 100)}%` }} /></div>}
          <div className="text-slate-500">{R.up != null ? `ครบ ${R.up} แต้มเลื่อนขึ้น` : 'แรงก์สูงสุดแล้ว'}{R.down ? ` · ต่ำกว่า ${R.down} แต้ม (เล่น ${LG.DEMOTE_MIN} ตาขึ้นไป) ลดแรงก์` : ''} · คู่แข่งระดับ{LEVELS[R.level].name}</div>
        </div>
      </div>
      <div className="text-[11px] text-slate-600">ชนะ +{LG.PTS.win} · เสมอ +{LG.PTS.draw} · แพ้ {LG.PTS.loss} (แต้มไม่ติดลบ) · วันละ {LG.LEAGUE_DAY} ตา · ใช้เด็คของเราเอง · สรุปผลทุกวันจันทร์</div>
      {next ? (
        <div className="px-inner p-1.5 flex items-center gap-1.5 text-[11px]" data-testid="league-next">
          <Actor who={next.sprite} size={34} />
          <div className="flex-1 min-w-0"><b>{next.name}</b><div className="text-slate-500">{CL.PRESET_INFO[next.deck]?.name} · ระดับ{LEVELS[next.level].name} · วันนี้เหลือ {left}/{LG.LEAGUE_DAY} ตา</div></div>
        </div>) : <div className="text-[11px] text-slate-500 px-inner p-1.5">วันนี้แข่งลีกครบ {LG.LEAGUE_DAY} ตาแล้ว พรุ่งนี้มาใหม่นะ</div>}
      {bad && <div className="text-[11px] text-rose-600">เด็คที่ใช้อยู่: {bad}</div>}
      <button type="button" className="px-btn ready w-full justify-center !py-1.5 text-[13px]" disabled={!next || !!bad} onClick={() => onStart(next)} data-testid="league-start"><EmoText text="🏆 แข่งลีก" size={13} /></button>
      <table className="w-full text-[10px] border border-slate-900 bg-white">
        <thead><tr className="bg-slate-100"><th className="text-left px-1">แรงก์</th><th>คู่แข่ง</th><th>เลื่อนขึ้น</th><th>รางวัลสัปดาห์</th></tr></thead>
        <tbody>{LG.RANKS.map((r, i) => <tr key={r.id} className={i === L.rank ? 'bg-amber-100 font-bold' : ''}><td className="px-1"><EmoText text={`${r.icon} ${r.name}`} size={10} /></td><td className="text-center">{LEVELS[r.level].name}</td><td className="text-center">{r.up ?? '—'}</td><td className="text-center">{r.coin} COIN{r.packs ? ` + ซอง ${r.packs}` : ''}{r.title ? ' + ฉายา' : ''}</td></tr>)}</tbody>
      </table>
      {d.titles && Object.keys(d.titles).length > 0 && <div className="text-[11px]">ฉายาที่ได้: {Object.keys(d.titles).join(' · ')}</div>}
    </div>
  )
}

/* ---- 📊 play statistics (live tuning) ---- */
function Stats({ d }) {
  const s = { ...SS.emptyStats(), ...(d.play || {}) }, [copied, setCopied] = useState(false)
  const pct = (r) => { const x = SS.rate(r); return x == null ? '–' : `${Math.round(x * 100)}%` }
  const deckName = (k) => (k.startsWith('preset:') ? `${CL.PRESET_INFO[k.slice(7)]?.name} (สำเร็จรูป)` : 'เด็คที่จัดเอง')
  const Row = ({ label, r }) => <tr><td className="px-1 truncate max-w-[150px]">{label}</td><td className="text-center">{SS.games(r)}</td><td className="text-center">{r.w}/{r.l}/{r.d}</td><td className="text-center font-bold">{pct(r)}</td></tr>
  const Table = ({ title, rows }) => rows.length ? (
    <table className="w-full text-[10px] border border-slate-900 bg-white"><thead><tr className="bg-slate-100"><th className="text-left px-1">{title}</th><th>ตา</th><th>ช/พ/ส</th><th>ชนะ%</th></tr></thead><tbody>{rows}</tbody></table>) : null
  const copy = async () => { try { await navigator.clipboard.writeText(SS.report(s, nm, (l) => LEVELS[l]?.name || l)); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { setCopied(false) } }
  return (
    <details className="px-inner p-2 text-[11px]" data-testid="duel-stats">
      <summary className="cursor-pointer font-bold text-[12px]"><EmoText text={`📊 สถิติการเล่น (${s.n} ตา)`} size={12} /></summary>
      {!s.n ? <div className="text-slate-500 mt-1">ยังไม่มีข้อมูล เล่นสักตาก่อนนะ</div> : <div className="space-y-1.5 mt-1">
        <div className="text-slate-600">เฉลี่ย {(s.rounds / s.n).toFixed(1)} รอบต่อเกม · ห่างกันเฉลี่ย {(s.margin / s.n).toFixed(1)} แต้ม (บวก = เรานำ) · ชนะ% นับเสมอเป็นครึ่ง แบบเดียวกับตารางของคุณ Work</div>
        <Table title="ระดับคู่แข่ง" rows={Object.entries(s.byLevel).map(([k, r]) => <Row key={k} label={LEVELS[k]?.name || k} r={r} />)} />
        <Table title="เด็คของเรา" rows={Object.entries(s.byDeck).sort((a, b) => SS.games(b[1]) - SS.games(a[1])).map(([k, r]) => <Row key={k} label={deckName(k)} r={r} />)} />
        <Table title="เด็คคู่แข่ง" rows={Object.entries(s.byOpp).sort((a, b) => SS.games(b[1]) - SS.games(a[1])).map(([k, r]) => <Row key={k} label={CL.PRESET_INFO[k]?.name || k} r={r} />)} />
        <div><b>การ์ดที่คุณ Work ให้จับตา</b> (ชนะ% ในเกมที่ได้ลงการ์ดนั้น)
          <div className="flex gap-1 flex-wrap mt-0.5">{SS.WATCH.map((id) => { const c = s.cards[id]; return <div key={id} className="flex flex-col items-center w-[62px]"><DuelCard id={id} size={52} dim={!d.cards?.[id]} /><span className="text-[9px] text-center">{c ? `${c.n} ตา · ${Math.round(c.w / c.n * 100)}%` : d.cards?.[id] ? 'ยังไม่ได้ลง' : 'ยังไม่มีใบนี้'}</span></div> })}</div></div>
        <Table title="การ์ดที่ลงบ่อย" rows={Object.entries(s.cards).sort((a, b) => b[1].n - a[1].n).slice(0, 10).map(([id, c]) => <Row key={id} label={nm(id)} r={{ w: c.w, l: c.n - c.w, d: 0 }} />)} />
        <button type="button" className="px-btn w-full justify-center !py-1 text-[11px]" onClick={copy} data-testid="stats-copy">{copied ? '✓ คัดลอกแล้ว ส่งให้คุณ Work ได้เลย' : 'คัดลอกรายงานส่งคุณ Work'}</button>
      </div>}
    </details>
  )
}

/* ---- the page ---- */
export default function DuelPage({ rpg }) {
  const d = { coin: 0, dust: 0, cards: {}, decks: [], presets: {}, npc: {}, vis: {}, stats: { w: 0, l: 0, d: 0 }, ...(rpg.farm?.duel || {}) }
  const S = speakers(rpg)
  const [tab, setTab] = useState('play'), [autoReact, setAutoReact] = useState(true), [match, setMatch] = useState(null), [err, setErr] = useState('')
  const startLeague = async () => {
    const live = await rpg.duelBegin({ league: true })
    if (!live) { setErr('แข่งลีกไม่ได้ตอนนี้: ตรวจเด็คหรือจำนวนตาวันนี้'); return }
    setErr('')
    setMatch({ live, foe: { name: live.name, sprite: live.sprite, ...LEAGUE_LINES }, league: true, autoReact, key: live.id })
  }
  const start = async (foeKey, visitor) => {
    const live = await rpg.duelBegin(visitor ? { visitor: foeKey } : { town: foeKey })
    if (!live) { setErr('เริ่มไม่ได้: ตรวจเด็คที่ใช้อยู่อีกครั้ง'); return }
    setErr('')
    const t = DUELISTS.find((x) => x.id === foeKey)
    const foe = visitor ? { name: visitor.name, sprite: visitor.sprite, win: VISIT_LINES.win, lose: VISIT_LINES.lose } : { name: S[t.id]?.name || t.id, sprite: S[t.id]?.sprite || 'npc_teacher', win: t.win, lose: t.lose }
    setMatch({ live, foe, foeKey, visitor, autoReact, tutorial: foeKey === 'teacher' && !tutDone(), key: live.id })
  }
  const done = (result, report) => {
    if (match?.tutorial) try { localStorage.setItem(TUT_KEY, '1') } catch { /* ignore */ }
    return rpg.duelFinish(match.live.id, result, report)
  }
  const exit = (res, again) => { if (again && match.league) startLeague(); else if (again && !(match.visitor && res === 0)) start(match.foeKey, match.visitor); else setMatch(null) }
  if (match) return <><HowTo id="duel" make={duelHowTo} /><Match key={match.key} setup={match} onExit={exit} onDone={done} /></>
  if (!d.starter) return <><HowTo id="duel" make={duelHowTo} /><StarterPick rpg={rpg} /></>
  const TABS = [['play', '⚔ ดวล'], ['league', '🏆 ลีก'], ['coll', '🃏 คลัง'], ['deck', '📚 เด็ค'], ['shop', '🛒 ร้าน']]
  return (
    <div className="space-y-2" data-testid="duel-lobby">
      <HowTo id="duel" make={duelHowTo} />
      <div className="flex items-center gap-2 text-[11px] px-inner p-1.5" data-testid="duel-wallet">
        <b><Coin n={d.coin} /></b><EmoText text={`✨ ผง ${d.dust}`} size={11} /><span className="flex-1" /><span className="text-slate-500">ชนะ {d.stats.w || 0} แพ้ {d.stats.l || 0}{d.stats.d ? ` เสมอ ${d.stats.d}` : ''}</span>
      </div>
      <div className="grid grid-cols-5 gap-1">{TABS.map(([k, l]) => <button key={k} type="button" onClick={() => setTab(k)} data-testid={`duel-tab-${k}`} className={`py-1 text-[11px] border-2 border-slate-900 font-bold ${tab === k ? 'bg-amber-300' : 'bg-white'}`}><EmoText text={l} size={11} /></button>)}</div>
      {err && <div className="text-[11px] text-rose-600">{err}</div>}
      {tab === 'play' && <>
        <Opponents rpg={rpg} d={d} onStart={start} />
        <Stats d={d} />
        <label className="flex items-center gap-1.5 text-[11px]"><input type="checkbox" checked={autoReact} onChange={(e) => setAutoReact(e.target.checked)} data-testid="duel-autoreact" /> ใช้การ์ดตอบโต้อัตโนมัติเมื่อช่วยยูนิตที่กำลังจะตายได้</label>
      </>}
      {tab === 'league' && <League rpg={rpg} d={d} onStart={startLeague} />}
      {tab === 'coll' && <Collection rpg={rpg} d={d} />}
      {tab === 'deck' && <Decks rpg={rpg} d={d} />}
      {tab === 'shop' && <Shop rpg={rpg} d={d} />}
    </div>
  )
}
