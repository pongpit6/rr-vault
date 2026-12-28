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
import { newMatch, answer, cancel, cancelable, LEVELS, POLICY_TH, LANE_TH, WIN_AT, MAX_ROUNDS, MANA_CURVE, dieOf, botGoesFirst } from '../lib/duel/fb/match.js'
import { Actor, Float, Ink } from './GameScene'
import { EmoText, PxIcon } from './px'
import { C, PX, nm, Art, DuelCard, CardFacts, CardTip, cardIcon } from './DuelCard'
import { CardFocus } from './Card3D'
import SoundBtns from './SoundBtns'
import { duelFace } from '../lib/duel/cardArt'
import { sfx } from '../lib/sfx'
import { burst } from '../lib/juice'
import { pushTheme, setHeat } from '../lib/music'
import * as stage from './duelFx'
import { leadArt } from './duelLeader'

const ENGINE_CARDS = Object.fromEntries(CARDS.map((c) => [c.id, c]))
const PRESET = Object.fromEntries(DECKS.presets.map((d) => [d.id, d]))
const LANES = [0, 1, 2]
const KIND_TH = { base: 'ค่าพื้นฐาน', stack: 'พลังสะสมติดตัว (สูงสุด +3)', round: 'บัฟชั่วคราวรอบนี้', aura: 'ออร่า/ความสามารถต่อเนื่อง' }
const DELAY = { roundStart: 1300, turnStart: 900, deploy: 700, attach: 600, field: 600, tactic: 800, attack: 460, combat: 560, damage: 420, death: 650, reaction: 900, move: 420, swap: 420, bounce: 450, withdraw: 420, revive: 600, leader: 800, archive: 600, quest: 320, questStart: 600, score: 2600, draw: 260, mill: 450, heal: 360, end: 0, turnEnd: 120, leaderEnd: 200 }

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
  return (
    <div className="flex flex-col items-center gap-2 p-3 select-none text-white text-center rounded-lg border-2 border-amber-300/70 bg-slate-950/85" data-testid="duel-dice">
      <div className="text-[18px] font-black flex items-center gap-2"><Actor who="hero" size={32} />ทอยเต๋าเลือกคนเริ่ม<Face who={foe.sprite} size={40} /></div>
      <div className="h-[104px] grid place-items-center"><div key={phase} className={phase === 'roll' ? 'duel-die-roll' : phase === 'done' ? 'duel-die-land' : ''}><DieFace n={phase === 'guess' ? 6 : face} size={78} /></div></div>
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
    </div>)
}

/** everybody plays at a table of his own (looks only, DECISION_LOG #121): the townsfolk at home, the league on its stage, a visitor at the one that fits his deck */
const TOWN_TABLE = { teacher: 'school', farmer: 'farm', tailor: 'silk', merchant: 'caravan', smith: 'forge', alchemist: 'lab', guild: 'guild' }
const DECK_TABLE = { forge: 'forge', arcanaForge: 'forge', dragons: 'forge', spell: 'lab', arcana: 'lab', hybrid_swamp_burn: 'lab', materials: 'caravan', hybrid_desert_dragon: 'caravan', rush: 'caravan', quests: 'guild', r64_royal_crystal: 'guild', fort: 'guild', pets: 'farm', r64_tribal_pack: 'farm', field: 'farm', glow: 'silk' }
export const tableOf = (s) => (s.lesson ? 'school' : s.league ? 'arena' : TOWN_TABLE[s.foeKey] || DECK_TABLE[s.live?.deck] || null)
const tableArt = (s, tall) => { const t = tableOf(s); return t ? `./sprites/big/tab${tall ? 'p' : 'l'}_${t}.png` : './sprites/duel_board2.png' }
/** the opponent's face (looks only): 0 calm, 1 ahead, 2 behind, 3 beaten. Whoever has no portrait stands there as before */
const FACES = new Set(['npc_teacher', 'npc_farmer', 'npc_shopgirl', 'npc_merchant', 'npc_smith', 'npc_alchemist', 'npc_guild', ...Array.from({ length: 8 }, (_, i) => `buyer_${i}`)])
export const faceArt = (who) => (FACES.has(who) ? `./sprites/big/face_${who}.png` : null)
function Face({ who, mood = 0, size = 46 }) { const a = faceArt(who); return a ? <span key={mood} className="duel-face shrink-0" data-testid="duel-face" data-mood={mood} style={{ width: size, height: size, backgroundImage: `url("${a}")`, backgroundPosition: `${(mood / 3) * 100}% 0` }} /> : <Actor who={who} size={size} face="left" /> }
const moodOf = (g, H, cast) => (g.over ? (g.result?.winner === H ? 3 : g.result?.winner === -1 || g.result?.winner == null ? 0 : 1) : !cast ? 0 : cast.over === 'me' ? 2 : cast.over === 'foe' ? 1 : cast.tone === 'me' ? 2 : cast.tone === 'foe' ? 1 : 0)
/** the table itself; its frame lies a shade darker than the cards and the words on it */
function TableArt({ setup, L }) {
  const [x0, y0, x1, y1] = L.tall ? [12 / 540, 200 / 960, 528 / 540, 738 / 960] : [240 / 960, 92 / 540, 722 / 960, 416 / 540], p = (n) => `${n * 100}%`
  return <><img src={tableArt(setup, L.tall)} alt="" data-testid="duel-table-art" data-table={tableOf(setup) || 'cave'} className="absolute inset-0 w-full h-full" style={PX} />{tableOf(setup) && <div className="absolute pointer-events-none" style={{ left: p(x0), top: p(y0), width: p(x1 - x0), height: p(y1 - y0), boxShadow: '0 0 0 2000px rgba(12,8,20,.4)' }} />}</>
}
/** a screen of another shape than the table: the same table, dark, instead of black bands */
const backOf = (s, tall) => ({ background: `linear-gradient(rgba(12,8,20,.72), rgba(12,8,20,.72)), url("${tableArt(s, tall)}") center / cover, #140b1c`, imageRendering: 'pixelated' })

/** the table before the match: the same playmat, decks and leaders as in play, with the dice in the middle, so nothing is swapped when it starts */
function DiceTable({ setup, foeDeck, seed, onStart, onExit }) {
  const { L, k: scale } = useStage(), tall = L.tall
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center select-none keep-day" style={backOf(setup, L.tall)} data-testid="duel-pre">
      <div style={{ width: L.W * scale, height: L.H * scale, position: 'relative', flexShrink: 0 }}>
        <div className="absolute left-0 top-0 overflow-hidden duel-nodrag text-white" style={{ width: L.W, height: L.H, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          <TableArt setup={setup} L={L} />
          <div className="absolute flex items-center gap-1.5 bg-black/55 rounded px-1.5 py-1" style={{ left: L.foeInfo.x, top: L.foeInfo.y, maxWidth: L.foeInfo.w }}><Face who={setup.foe.sprite} /><b className="text-[14px] truncate">{setup.foe.name}</b></div>
          <div className="absolute" style={{ left: L.leader.foe.x, top: L.leader.foe.y }}><DuelCard id={foeDeck.leader} size={52} as="div" /></div>
          <div className="absolute" style={{ left: L.leader.me.x, top: L.leader.me.y }}><DuelCard id={setup.live.my.leader} size={52} as="div" /></div>
          <Pile x={L.deck.foe.x} y={L.deck.foe.y} n={20} label="เด็ค" foe /><Pile x={L.deck.me.x} y={L.deck.me.y} n={20} label="เด็ค" />
          <div className="absolute" style={tall ? { left: 40, width: 460, top: 300 } : { left: 250, width: 460, top: 92 }}><DiceRoll foe={setup.foe} seed={seed} onStart={onStart} onExit={onExit} /></div>
          <div className="absolute flex gap-1" style={{ right: L.W - L.top.x, top: L.top.y, zIndex: 30 }}><SoundBtns className="bg-black/55 rounded px-1.5 py-1" id="duel-snd" /></div>
        </div>
      </div>
    </div>, document.body)
}

/* ---------------- the match ---------------- */
export function FbMatch({ setup, onExit, onDone }) {
  const { live } = setup
  const seedRef = useRef(live.seed ?? ((Math.random() * 2 ** 31) | 0))
  const gRef = useRef(null)
  const [first, setFirst] = useState(null)
  const [, force] = useReducer((x) => x + 1, 0)
  const foeDeck = PRESET[live.deck] ?? DECKS.presets[0]
  useEffect(() => { for (const u of [faceArt(setup.foe.sprite), leadArt(live.my?.leader), leadArt(foeDeck.leader)]) if (u) new Image().src = u }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => pushTheme('duel'), []) // the duel's own tune, from the dice to the last card
  if (first == null) return <DiceTable setup={setup} foeDeck={foeDeck} seed={seedRef.current} onStart={setFirst} onExit={onExit} />
  if (!gRef.current) {
    const policy = setup.policy || LEVELS[live.level]?.policy || 'legacy'
    gRef.current = newMatch({ cards: ENGINE_CARDS, human: { id: 'me', list: live.my.list, leader: live.my.leader }, foe: { id: foeDeck.id, list: foeDeck.list, leader: foeDeck.leader }, seed: seedRef.current, first, policy })
    gRef.current.autoReact = !!setup.autoReact
  }
  return <Table g={gRef.current} setup={setup} onExit={onExit} onDone={onDone} redraw={force} />
}

/* ---------------- the card table ----------------
 * Drawn on a fixed stage and scaled to the screen, like the earlier 16:9 table (owner 8 Dec 2026):
 * the crystal-altar playmat, full cards on the board, a curved hand that can be dragged onto lit slots,
 * face-down cards for the opponent, piles, grave, mana gems, the played card shown big, cards flying to the
 * grave, attack lunges and slashes, turn ribbons and round banners. Landscape uses a 960×540 table; an upright
 * phone gets a 540×960 table with the same pieces (no forced rotation). */
const LAND = {
  W: 960, H: 540, laneX: (i) => 262 + i * 150, slotW: 140, slotH: 108, unitY: { me: 278, foe: 126 }, fieldY: { me: 388, foe: 100 }, fieldH: 22,
  laneY: 240, laneH: 30, card: 76, foeInfo: { x: 8, y: 8, w: 236 }, foeHand: { cx: 480, y: -22, gap: 30 },
  deck: { me: { x: 742, y: 312 }, foe: { x: 742, y: 128 } }, grave: { me: { x: 800, y: 330 }, foe: { x: 800, y: 146 } },
  leader: { me: { x: 136, y: 330 }, foe: { x: 136, y: 126 } }, quests: { me: { x: 128, y: 282 }, foe: { x: 128, y: 200 } }, cast: { x: 262, y: 72, w: 440, f: 13 },
  score: { x: 10, y: 230, w: 104 }, mana: { x: 10, y: 446 }, hand: { cx: 480, y: 432, w: 76, span: 520, dy: 2.2 },
  prompt: { x: 262, y: 412, w: 440 }, end: { x: 948, y: 452 }, top: { x: 952, y: 8 },
}
const PORT = {
  tall: true, W: 540, H: 960, laneX: (i) => 24 + i * 168, slotW: 156, slotH: 200, unitY: { me: 494, foe: 238 }, fieldY: { me: 700, foe: 206 }, fieldH: 28,
  laneY: 446, laneH: 40, card: 124, foeInfo: { x: 8, y: 8, w: 300 }, foeHand: { cx: 270, y: 66, gap: 28 },
  deck: { me: { x: 408, y: 736 }, foe: { x: 408, y: 128 } }, grave: { me: { x: 470, y: 744 }, foe: { x: 470, y: 136 } },
  leader: { me: { x: 8, y: 736 }, foe: { x: 8, y: 128 } }, quests: { me: { x: 68, y: 740 }, foe: { x: 68, y: 132 } }, cast: { x: 66, y: 784, w: 336, f: 15 },
  score: { x: 196, y: 126, w: 150 }, mana: { x: 196, y: 740 }, hand: { cx: 270, y: 836, w: 92, span: 500, dy: 2.6 },
  prompt: { x: 8, y: 808, w: 380 }, end: { x: 532, y: 808 }, top: { x: 532, y: 8 },
}
/** a phone taller than the table: the room under it goes to the hand (bigger cards) and to the buttons, instead of a black band */
const portFor = (w, h) => {
  const a = Math.max(0, Math.min(130, Math.floor(h / (w / 540) - 960))), P = PORT, dn = (o, n) => ({ ...o, y: Math.round(o.y + n) }), hw = Math.round(92 + a * 0.16); if (a < 12) return P
  return { ...P, H: 960 + a, deck: { ...P.deck, me: dn(P.deck.me, a * 0.1) }, grave: { ...P.grave, me: dn(P.grave.me, a * 0.1) }, leader: { ...P.leader, me: dn(P.leader.me, a * 0.1) }, quests: { ...P.quests, me: dn(P.quests.me, a * 0.1) }, mana: dn(P.mana, a * 0.1),
    cast: dn(P.cast, a * 0.2), prompt: dn(P.prompt, a * 0.32), end: dn(P.end, a * 0.36), hand: { ...P.hand, w: hw, y: Math.round(958 + a - (hw * 4) / 3) } }
}
const BURN_KINDS = new Set(['spell', 'resource', 'reaction'])
const SHOW_TYPES = new Set(['deploy', 'tactic', 'attach', 'field', 'questStart', 'leader', 'reaction'])

function useStage() {
  const get = () => {
    const w = window.innerWidth, h = window.innerHeight, L = h > w * 1.1 ? portFor(w, h) : LAND
    return { L, k: Math.min(w / L.W, h / L.H) }
  }
  const [v, setV] = useState(get)
  useEffect(() => { const on = () => setV(get()); window.addEventListener('resize', on); window.addEventListener('orientationchange', on); return () => { window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on) } }, [])
  return v
}
const handPos = (L, k, n, big = false) => { const mid = (n - 1) / 2, gap = Math.min(L.hand.w * 0.86, L.hand.span / Math.max(1, n)) * (big ? (L.tall ? 0.97 : 1.39) : 1), d = k - mid; return { x: L.hand.cx + d * gap - L.hand.w / 2, y: L.hand.y + d * d * L.hand.dy, r: d * 5 } }
const foeHandPos = (L, k, n) => { const mid = (n - 1) / 2, gap = Math.min(L.foeHand.gap, 240 / Math.max(1, n)), d = k - mid; return { x: L.foeHand.cx + d * gap - 20, y: L.foeHand.y - d * d * 1.2, r: -d * 5 } }
const BIG = (L) => (L.tall ? 1 : 1.34) // the opening hand is held closer, so it can be read before choosing
/** what the round would give right now, in words */
function forecast(view, lanePts, H) {
  const a = LANES.filter((l) => lanePts(l) === 'me').length, b = LANES.filter((l) => lanePts(l) === 'foe').length, x = view.me.score + a, y = view.foe.score + b
  if (view.round < 1) return null
  if (view.round < 2) return { tone: 'none', text: 'รอบแรกยังไม่นับแต้ม เริ่มนับตั้งแต่รอบ 2' }
  const last = view.round >= MAX_ROUNDS, over = x !== y && (Math.max(x, y) >= WIN_AT || last), won = over && x > y
  return { tone: a > b ? 'me' : b > a ? 'foe' : 'even', a, b, over: over ? (won ? 'me' : 'foe') : null, text: `จบรอบตอนนี้: เรา +${a} · เขา +${b}  →  ${x}–${y}${over ? (won ? ' เราชนะเกม!' : ' เขาชนะเกม!') : a > b ? ' เราได้รอบนี้' : b > a ? ' เขาได้รอบนี้' : ' ไม่มีใครนำ'}`, H }
}
const LANE_SAY = { me: 'เราได้ +1', foe: 'เขาได้ +1', both: 'ยันกันอยู่ 0', none: 'ว่าง' }
const keysOf = (hand) => { const c = {}; return hand.map((id) => `${id}#${(c[id] = (c[id] ?? -1) + 1)}`) }

function QuestTag({ q, x, y, w, onClick, testid }) {
  return (
    <div onClick={onClick} role={q ? 'button' : undefined} data-testid={testid} className={`${q ? 'cursor-pointer ' : ''}absolute rounded border px-1 py-0.5 text-[11px] leading-tight truncate ${q ? 'bg-amber-100/95 border-amber-700 text-amber-950' : 'border-dashed border-white/35 bg-black/45 text-white/70'}`} style={{ left: x, top: y, width: w }} title={q ? C[q.id]?.rules : 'ช่องภารกิจ'}>
      {q ? <EmoText text={`📜 ${nm(q.id)} ${q.progress}/${q.target}`} size={11} /> : <EmoText text="📜 ภารกิจ (ว่าง)" size={11} />}
    </div>
  )
}
function Pile({ x, y, n, label, testid, foe }) {
  return (
    <div className="absolute" style={{ left: x, top: y, width: 46 }} data-testid={testid} title={`${label} ${n} ใบ`}>
      {Array.from({ length: Math.min(4, Math.ceil(n / 5)) }, (_, k) => <img key={k} src={`./sprites/card/cb_${foe ? 'b' : 'a'}.png`} alt="" className="absolute" style={{ width: 46, height: 61, left: k * 1.5, top: -k * 1.5 }} />)}
      {!n && <div className="absolute border-2 border-dashed border-amber-200/40 rounded" style={{ width: 46, height: 61 }} />}
      <div className="absolute text-center w-full" style={{ top: 63 }}><Ink className="text-[13px] leading-none whitespace-nowrap">{label} {n}</Ink></div>
    </div>
  )
}
function BoardUnit({ L, side, lane, u, hot, onClick, onPointerDown, onHover, float, lunge, slashed, testid }) {
  const c = u ? C[u.id] : null
  return (
    <button type="button" onClick={onClick} onPointerDown={onPointerDown} onPointerEnter={onHover} onPointerLeave={onHover} data-testid={testid} data-slot={`${side}-u-${lane}`}
      className={`absolute rounded-md border-2 ${hot ? 'border-amber-300 bg-amber-300/25 duel-hot' : u ? 'border-black/25 bg-black/10' : 'border-dashed border-white/25 bg-black/10'}`}
      style={{ left: L.laneX(lane), top: L.unitY[side], width: L.slotW, height: L.slotH, touchAction: 'none' }}>
      {!u && <span className="absolute inset-0 grid place-items-center pointer-events-none"><span className="rounded-full border-2 border-dashed" style={{ width: L.card * 0.7, height: L.card * 0.7, borderColor: side === 'foe' ? 'rgba(251,113,133,.35)' : 'rgba(110,231,183,.35)' }} /></span>}
      {u && (
        <div key={u.uid} className={`absolute inset-0 duel-enter pointer-events-none ${lunge ? (side === 'foe' ? 'duel-lunge-down' : 'duel-lunge-up') : ''} ${slashed ? 'anim-shake' : ''}`} style={{ '--from': side === 'foe' ? '-60px' : '60px' }}>
          <div className="absolute left-1/2 -translate-x-1/2" style={{ top: 1, filter: u.frozen ? 'hue-rotate(160deg) saturate(1.4)' : undefined }}>
            <DuelCard id={u.id} size={L.card} as="div" live={{ atk: u.atk, hp: u.hp, up: u.atk > (c?.atk ?? 0), down: u.atk < (c?.atk ?? 0), hurt: u.hp < u.max, hpUp: u.max > (c?.hp ?? 0) && u.hp >= u.max }} />
          </div>
          <div className="absolute left-0.5 flex flex-col gap-0.5 items-start" style={{ top: L.tall ? 44 : 4 }}>
            {side === 'me' && (u.attacked ? <Badge k="sword" dim title="ตีไปแล้วรอบนี้" /> : u.ready && <Badge k="sword" hot title="พร้อมโจมตี" />)}
            {u.shield > 0 && <Badge k="shield" n={u.shield} title={`โล่ ${u.shield}`} />}
            {u.armor > 0 && <Badge k="armor" n={u.armor} title={`เกราะ ${u.armor}`} />}
            {u.frozen && <Badge k="ice" title="ถูกตรึง (ย้ายไม่ได้)" />}
            {u.hp < u.max && <Badge k="hurt" title="บาดเจ็บ: HP ต่ำกว่าเต็ม" />}
            {u.poison && <Badge k="poison" title="พิษ: เสีย 1 HP ตอนจบรอบ" />}
          </div>
          {u.att.length > 0 && <div className="absolute right-0.5 top-1 flex flex-col gap-0.5">{u.att.map((id, k) => <Art key={k} src={cardIcon(id)} title={`ติด: ${nm(id)}`} className="w-7 h-7 bg-amber-100 border border-slate-900 rounded" />)}</div>}
        </div>)}
      {u && !!slashed && <div key={`slash-${slashed}`} className="absolute inset-0 grid place-items-center pointer-events-none" style={{ zIndex: 5 }}><PxIcon name="sk_slash" size={L.card * 0.95} className="duel-slash" /></div>}
      {float && <Float key={float.k} text={float.t} color={float.c} style={{ position: 'absolute', left: '50%', top: 18, transform: 'translateX(-50%)', fontSize: 20, zIndex: 6 }} />}
    </button>
  )
}
/** a status on a unit: its picture, and how much of it (public/sprites/big/status.png) */
const BADGE = ['armor', 'shield', 'ice', 'poison', 'sword', 'hurt']
const Badge = ({ k, n, title, hot, dim }) => <span className={`du-badge${hot ? ' hot' : ''}${dim ? ' dim' : ''}`} title={title} data-status={k}><i style={{ backgroundImage: 'url("./sprites/big/status.png")', backgroundPosition: `${BADGE.indexOf(k) * 20}% 0` }} />{n != null && <b>{n}</b>}</span>
function FieldChip({ L, side, lane, id, hot, onClick }) {
  return (
    <button type="button" onClick={onClick} data-testid={`field-${side}-${lane}`} data-slot={`${side}-f-${lane}`}
      className={`absolute rounded border flex items-center gap-1 px-1 overflow-hidden text-[11px] leading-none ${hot ? 'border-amber-300 duel-hot bg-amber-300/30' : id ? 'bg-amber-100/90 border-amber-700 text-amber-950' : 'border-dashed border-white/20 text-white/35'}`}
      style={{ left: L.laneX(lane), top: L.fieldY[side], width: L.slotW, height: L.fieldH }}>
      {id ? <><Art src={cardIcon(id)} className="w-4 h-4 shrink-0" /><span className="truncate font-bold">{nm(id)}</span></> : <span className="mx-auto">🏞 สนาม</span>}
    </button>
  )
}

function Table({ g, setup, onExit, onDone, redraw }) {
  const foe = setup.foe, foeName = foe.name, H = g.seat
  const evs = g.events
  const { L, k: scale } = useStage()
  const [shown, setShown] = useState(0)
  const [sel, setSel] = useState(null)
  const [aim, setAim] = useState(null)
  const [fxLv, setFxLv] = useState(stage.getLevel())
  const [log, setLog] = useState(false), [leave, setLeave] = useState(false)
  const [drag, setDrag] = useState(null)
  const [reward, setReward] = useState(null), reported = useRef(false)
  const [tip, setTip] = useState(null) // the card under the mouse: { id, x, y (stage), cost, note }
  const [marks, setMarks] = useState(() => new Set()), [back, setBack] = useState(null) // opening hand: cards to swap, and those flying back to the deck
  const stageRef = useRef(null), dragRef = useRef(null), seen = useRef([new Set(), new Set()]), suppress = useRef(false)
  const caught = shown >= evs.length
  const base = useRef(0) // events already played when the last answer was given: only newer ones animate
  if (caught) base.current = evs.length
  const view = caught ? g.view : (evs[Math.max(0, shown - 1)]?.snap ?? g.view)
  const live = !caught && shown > base.current ? evs[shown - 1] : null
  // the last event of a batch keeps its animation for its own time after the batch is caught up
  const [tail, setTail] = useState(null), prev = useRef(null)
  useEffect(() => {
    if (live) { prev.current = live; return }
    if (prev.current) { const t0 = prev.current; prev.current = null; setTail(t0); const t = setTimeout(() => setTail((x) => (x === t0 ? null : x)), (DELAY[t0.type] ?? 300) + stage.extraDelay(t0, H)); return () => clearTimeout(t) }
  }, [live?.seq, caught]) // eslint-disable-line react-hooks/exhaustive-deps
  const cur = live || tail
  useEffect(() => {
    if (caught) return
    const ev = evs[shown]
    const slow = ev && SHOW_TYPES.has(ev.type) && (ev.side ?? ev.pid) !== H ? 1.6 : 1
    const t = setTimeout(() => setShown((s) => Math.min(evs.length, s + 1)), (DELAY[ev?.type] ?? 200) * slow * (stage.levelNow() === 'fast' ? 0.65 : 1) + stage.extraDelay(ev, H))
    return () => clearTimeout(t)
  }, [shown, evs.length, caught]) // eslint-disable-line react-hooks/exhaustive-deps
  // juice round 3: every played event has its own sound; hits shake the table, deaths puff, a won round sparkles
  useEffect(() => {
    const t = cur?.type; if (!t) return
    const table = document.querySelector('[data-testid=duel-board]')
    stage.sound(cur, H)
    if (t === 'score') { if (cur.gained?.[H] > 0) burst(table, { n: 18, spread: 120, colors: ['#fde047', '#22d3ee', '#fff'] }); stage.play(cur, { H, table }); return }
    // 22 Dec 2026: slams, charges, shatters, element spells and entrances (duelFx.js); presentation only
    stage.play(cur, { H, table })
  }, [cur?.seq]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(() => stage.remember(document.querySelector('[data-testid=duel-board]')), 60); return () => clearTimeout(t) }, [shown, L])
  useEffect(() => {
    if (!g.over || !caught || reported.current) return
    reported.current = true
    const r = g.result, res = r.winner === H ? 'win' : r.winner === -1 || r.winner == null ? 'draw' : 'loss'
    Promise.resolve(onDone(res, { played: r.played, rounds: r.rounds, score: [r.score[H], r.score[1 - H]] })).then((x) => setReward(x || { none: true }))
  })
  const need = caught ? g.need : null
  const opts = need?.kind === 'action' ? need.options : null
  const me = view?.me, op = view?.foe
  const lines = useMemo(() => evs.slice(0, shown).map((e) => [e.seq, feedLine(e, H, foeName), e]).filter((x) => x[1]), [shown, evs, H, foeName])
  const myKeys = keysOf(me?.hand || []), foeKeys = Array.from({ length: op?.handN || 0 }, (_, k) => `b${k}`)
  const fresh0 = myKeys.filter((k) => !seen.current[0].has(k))
  useEffect(() => { seen.current = [new Set(myKeys), new Set(foeKeys)] })
  const act = (kind, v) => { setSel(null); setAim(null); setTip(null); answer(g, kind, v); redraw() }
  const tense = !view ? 0 : Math.max(view.me.score, view.foe.score) >= WIN_AT - 1 || view.round >= MAX_ROUNDS ? 2 : view.round >= 4 || Math.max(view.me.score, view.foe.score) >= 3 ? 1 : 0
  useEffect(() => { setHeat(tense); return () => setHeat(0) }, [tense]) // the tune gets fuller towards the end
  if (!view) return null
  // the opening hand is chosen right here: a tap marks a card, the marked ones fly back into the deck
  const mull = need?.kind === 'mulligan'
  const mark = (k) => { sfx('tap'); setMarks((m) => { const n = new Set(m); if (n.has(k)) n.delete(k); else n.add(k); return n }) }
  const swap = (list) => {
    if (list.length) { setBack(list.map((k) => { const p = handPos(L, k, me.hand.length, true); return { k, x: p.x, y: p.y } })); setTimeout(() => setBack(null), 620); sfx('deal') }
    setMarks(new Set()); act('mulligan', list)
  }

  const sideOf = (pid) => (pid === H ? 'me' : 'foe')
  const boardPick = need && ['pick:ally', 'pick:enemy', 'pick:attach', 'deployLane', 'pick:lane', 'fieldLane'].includes(need.kind)
  const hotUnit = (side, lane) => {
    if (aim?.k === 'leader') return side === 'me' && opts?.leader.targets?.includes(lane)
    if (drag?.moved && opts) return dropTargets(drag.src).some((t) => t.side === side && t.row === 'u' && t.lane === lane)
    if (!need) return false
    if (['pick:ally', 'pick:enemy', 'pick:attach'].includes(need.kind)) return need.options.some(([o, l]) => sideOf(o) === side && l === lane)
    if (['deployLane', 'pick:lane'].includes(need.kind)) return side === 'me' && need.options.includes(lane)
    return false
  }
  const hotField = (side, lane) => (need?.kind === 'fieldLane' && side === 'me' && need.options.includes(lane)) || (drag?.moved && opts && dropTargets(drag.src).some((t) => t.side === side && t.row === 'f' && t.lane === lane))
  // where a dragged hand card / unit may land (a lit slot); the drop plays it and answers the matching pick
  function dropTargets(src) {
    if (!opts) return []
    if (src.unit != null) {
      const out = opts.attacks.filter((a) => a.lane === src.unit).map((a) => ({ side: 'foe', row: 'u', lane: a.lane, v: a }))
      for (const m of opts.moves.filter((x) => x.lane === src.unit)) out.push({ side: 'me', row: 'u', lane: m.to, v: m })
      return out
    }
    const o = opts.hand[src.hand]; if (!o?.ok) return []
    const c = C[o.id], k = c?.kind, e = g._e
    if (k === 'unit') return [0, 1, 2].filter((l) => !me.units[l]).map((l) => ({ side: 'me', row: 'u', lane: l, pick: l }))
    if (k === 'item') { const p = e.players[H]; return e.attach_targets(p, ENGINE_CARDS[o.id]).map((u) => ({ side: 'me', row: 'u', lane: u.lane, pick: [H, u.lane] })) }
    if (k === 'field') { const p = e.players[H]; return e.legal_lanes(p, ENGINE_CARDS[o.id]).flatMap((l) => [{ side: 'me', row: 'f', lane: l, pick: l }, { side: 'me', row: 'u', lane: l, pick: l }]) }
    // tactics / quests: anywhere on the table plays it; targets are asked after
    return [0, 1, 2].flatMap((l) => [{ side: 'me', row: 'u', lane: l }, { side: 'foe', row: 'u', lane: l }])
  }
  const playDropped = (src, t) => {
    setSel(null); setAim(null)
    if (src.unit != null) { answer(g, 'action', t.v); redraw(); return }
    const o = opts.hand[src.hand]
    answer(g, 'action', { k: 'play', i: o.i, id: o.id })
    // the lane / target the card was dropped on answers the engine's next question, when it is one of the options
    const n = g.need
    if (t.pick != null && n) {
      if ((n.kind === 'deployLane' || n.kind === 'fieldLane') && n.options.includes(t.pick)) answer(g, n.kind, t.pick)
      else if (n.kind === 'pick:attach' && n.options.some(([a, b]) => a === t.pick[0] && b === t.pick[1])) answer(g, n.kind, n.options.find(([a, b]) => a === t.pick[0] && b === t.pick[1]))
    } else if (n && ['pick:ally', 'pick:enemy'].includes(n.kind)) {
      const want = [t.side === 'me' ? H : 1 - H, t.lane], hit = n.options.find(([a, b]) => a === want[0] && b === want[1])
      if (hit) answer(g, n.kind, hit)
    }
    redraw()
  }
  const toStage = (e) => { const r = stageRef.current.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale } }
  const slotUnder = (e) => { const el = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.dataset?.slot); if (!el) return null; const [side, row, lane] = el.dataset.slot.split('-'); return { side, row, lane: +lane } }
  const openFor = (src) => { if (src.hand != null) setSel({ what: 'hand', i: src.hand, id: me.hand[src.hand] }); else if (src.unit != null) setSel({ what: 'unit', side: 'me', lane: src.unit }) }
  const startDrag = (src) => (e) => {
    if (g.over || e.button > 0) return
    const p0 = toStage(e)
    dragRef.current = { src, x: p0.x, y: p0.y, x0: p0.x, y0: p0.y, moved: false }
    const move = (ev) => {
      const d = dragRef.current; if (!d) return
      const p = toStage(ev)
      dragRef.current = { ...d, x: p.x, y: p.y, moved: d.moved || Math.hypot(p.x - d.x0, p.y - d.y0) > 10 }
      if (dragRef.current.moved && opts) setDrag(dragRef.current)
    }
    const up = (ev) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel)
      const d = dragRef.current; dragRef.current = null; setDrag(null)
      if (!d) return
      if (d.moved && opts) {
        suppress.current = true; setTimeout(() => { suppress.current = false }, 80)
        const at = slotUnder(ev), t = at && dropTargets(d.src).find((x) => x.side === at.side && x.row === at.row && x.lane === at.lane)
        if (t) playDropped(d.src, t); else openFor(d.src)
      } else if (d.src.hand != null) openFor(d.src)
    }
    const cancel = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); dragRef.current = null; setDrag(null) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel)
  }
  /** mouse over a card: the short version beside it (a finger has no hover: it holds, or taps) */
  const hover = (id, x, y, more) => (e) => { if (e.pointerType !== 'mouse') return; setTip(e.type === 'pointerleave' || !id || dragRef.current?.moved ? null : { id, x, y, ...more }) }
  const tapUnit = (side, lane) => {
    if (suppress.current) { suppress.current = false; return }
    if (aim?.k === 'leader' && side === 'me' && opts?.leader.targets?.includes(lane)) return act('action', { k: 'leader', target: lane })
    if (need && ['pick:ally', 'pick:enemy', 'pick:attach'].includes(need.kind)) { const o = need.options.find(([ow, l]) => sideOf(ow) === side && l === lane); if (o) return act(need.kind, o) }
    if (need && ['deployLane', 'pick:lane'].includes(need.kind) && side === 'me' && need.options.includes(lane)) return act(need.kind, lane)
    if ((side === 'me' ? me : op).units[lane]) setSel({ what: 'unit', side, lane })
  }
  /** opening hand: a tap marks the card and shows what it does; holding it (or the right button) opens the big card */
  const holdOrMark = (k, id, p) => (e) => {
    e.preventDefault(); const touch = e.pointerType !== 'mouse'
    if (e.button === 2) { setTip(null); setSel({ what: 'card', id }); return }
    let held = false; const t = setTimeout(() => { held = true; setTip(null); setSel({ what: 'card', id }) }, 450)
    const up = (ev) => { clearTimeout(t); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); if (held || ev.type !== 'pointerup') return; mark(k); if (touch) setTip(marks.has(k) ? null : { id, x: p.x + L.hand.w / 2, y: p.y - 40 }) }
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
  }
  const tapField = (side, lane) => {
    if (need?.kind === 'fieldLane' && side === 'me' && need.options.includes(lane)) return act('fieldLane', lane)
    if ((side === 'me' ? me : op).fields[lane]) setSel({ what: 'field', side, lane })
  }
  const floatFor = (side, lane) => {
    if (!cur) return null
    const s = sideOf(cur.side ?? cur.pid)
    if (cur.type === 'damage' && s === side && cur.lane === lane) return { k: cur.seq, t: `-${cur.n}`, c: '#f87171' }
    if (cur.type === 'heal' && s === side && cur.lane === lane) return { k: cur.seq, t: `+${cur.n}`, c: '#86efac' }
    if (cur.type === 'combat' && cur.lane === lane) { const n = side === s ? cur.toAtk : cur.toDef; return n ? { k: cur.seq, t: `-${n}`, c: '#f87171' } : null }
    if (cur.type === 'reaction' && s === side && cur.lane === lane) return { k: cur.seq, t: '🛡', c: '#7dd3fc' }
    if (cur.type === 'death' && s === side && cur.lane === lane) return { k: cur.seq, t: '💥', c: '#fde68a' }
    return null
  }
  const lungeAt = (side, lane) => cur?.type === 'attack' && sideOf(cur.side) === side && cur.lane === lane
  const slashAt = (side, lane) => (cur?.type === 'attack' || cur?.type === 'combat') && sideOf(cur.side) !== side && cur.lane === lane ? cur.seq : 0
  const lanePts = (l) => (me.units[l] && !op.units[l] ? 'me' : op.units[l] && !me.units[l] ? 'foe' : me.units[l] ? 'both' : 'none')
  const myTurn = !!opts
  const listPick = need && !['action', 'mulligan'].includes(need.kind) && !boardPick
  // if the round ended now: a lane gives one point to a side that stands in it alone (the first round never scores)
  const cast = forecast(view, lanePts, H)
  const manaMax = MANA_CURVE[Math.min(6, Math.max(0, view.round - 1))] + (view.round === 1 && H === 0 ? 1 : 0)
  // the card just played (shown big in the middle), and cards leaving to a grave
  const show = cur && SHOW_TYPES.has(cur.type) ? cur : null
  const ghost = cur?.type === 'death' ? { id: cur.card, from: { x: L.laneX(cur.lane) + L.slotW / 2, y: L.unitY[sideOf(cur.side)] + L.slotH / 2 }, to: L.grave[sideOf(cur.side)] }
    : cur?.type === 'tactic' && BURN_KINDS.has(C[cur.card]?.kind) ? { id: cur.card, from: { x: L.W / 2, y: L.laneY }, to: L.grave[sideOf(cur.side)], delay: 600 } : null
  const mid = L.laneY + L.laneH / 2
  const shownLabel = show && ({ deploy: 'ลง', tactic: 'ใช้', attach: 'ติดของ', field: 'วางสนาม', questStart: 'เริ่มภารกิจ', leader: 'ใช้ผู้นำ', reaction: 'ตอบโต้' }[show.type])
  const showId = show && (show.type === 'leader' ? show.card : show.card)

  const table = (
    <div className="fixed inset-0 z-[90] flex items-center justify-center select-none keep-day" style={backOf(setup, L.tall)} data-testid="duel-board" data-round={view.round} data-myturn={myTurn ? 1 : 0} data-layout={L.tall ? 'tall' : 'wide'}>
      <div style={{ width: L.W * scale, height: L.H * scale, position: 'relative', flexShrink: 0 }}>
        <div ref={stageRef} onDragStart={(e) => e.preventDefault()} className="absolute left-0 top-0 overflow-hidden duel-nodrag text-white" style={{ width: L.W, height: L.H, transform: `scale(${scale})`, transformOrigin: 'top left' }} data-testid="duel-playmat">
          <TableArt setup={setup} L={L} />

          {/* foe: info, face-down hand, leader, quests, deck, grave */}
          <div className="absolute flex items-center gap-1.5 bg-black/55 rounded px-1.5 py-1" style={{ left: L.foeInfo.x, top: L.foeInfo.y, maxWidth: L.foeInfo.w }}>
            <Face who={foe.sprite} mood={moodOf(g, H, cast)} />
            <div className="text-[14px] leading-tight min-w-0"><b className="block truncate">{foeName}</b>
              <span className="text-white/75 block truncate text-[11px]" data-testid="duel-policy">{LEVELS[setup.live.level]?.name ?? ''} · {POLICY_TH[g.policy].split(' — ')[0]}</span>
              <span className="text-[12px] flex items-center gap-1" data-testid="mana-foe"><img src="./sprites/duel_mana.png" alt="" className="w-3.5 h-3.5" style={PX} />{op.mana}{op.discount ? ` · ลด ${op.discount}` : ''} · ✋{op.handN}</span></div>
          </div>
          {foeKeys.map((key, k) => { const p = foeHandPos(L, k, op.handN); return (
            <div key={key} className="absolute" style={{ left: p.x, top: p.y, transform: `rotate(${p.r}deg)`, transition: 'left .3s, top .3s, transform .3s' }}>
              <img src="./sprites/card/cb_b.png" alt="" style={{ width: 40, height: 53 }} />
            </div>) })}
          <div className="absolute" style={{ left: L.leader.foe.x, top: L.leader.foe.y }} onPointerEnter={hover(op.leader.id, L.leader.foe.x + 26, L.leader.foe.y + 74, { down: true })} onPointerLeave={hover()}><DuelCard id={op.leader.id} size={52} dim={op.leader.used} testid="leader-foe" onClick={() => setSel({ what: 'leader', side: 'foe' })} /><span className="absolute left-1/2 -translate-x-1/2 text-[11px] text-slate-950 bg-amber-300 border border-slate-900 px-0.5 font-bold whitespace-nowrap pointer-events-none" style={{ top: 50 }}><EmoText text={op.leader.used ? 'ใช้แล้ว' : '👑 ผู้นำ'} size={11} /></span></div>
          {[0, 1].map((k) => <QuestTag key={k} q={op.quests[k]} x={L.quests.foe.x} y={L.quests.foe.y + k * 23} w={L.tall ? 120 : 108} onClick={op.quests[k] ? () => setSel({ what: 'quest', side: 'foe', k }) : undefined} testid={`quest-foe-${k}`} />)}
          <Pile x={L.deck.foe.x} y={L.deck.foe.y} n={op.deckN} label="เด็ค" testid="deck-foe" foe />
          <button type="button" className="absolute flex flex-col items-center" style={{ left: L.grave.foe.x, top: L.grave.foe.y, width: 50 }} onClick={() => setSel({ what: 'grave', side: 'foe' })} data-testid="grave-foe" title="สุสาน (แตะเพื่อดู)">
            <img src="./sprites/duel_grave.png" alt="" style={{ ...PX, width: 40, height: 40 }} /><Ink className="text-[13px] leading-none whitespace-nowrap">สุสาน {op.grave.length}</Ink></button>

          {/* fields, units, lane bars */}
          {LANES.map((l) => <FieldChip key={`ff${l}`} L={L} side="foe" lane={l} id={op.fields[l]} hot={hotField('foe', l)} onClick={() => tapField('foe', l)} />)}
          {LANES.map((l) => <FieldChip key={`mf${l}`} L={L} side="me" lane={l} id={me.fields[l]} hot={hotField('me', l)} onClick={() => tapField('me', l)} />)}
          {LANES.map((l) => { const p = lanePts(l); return (
            <div key={`lb${l}`} className={`absolute rounded flex items-center justify-center text-[14px] font-bold ${p === 'me' ? 'bg-emerald-500/85 text-emerald-950' : p === 'foe' ? 'bg-rose-500/85 text-rose-950' : p === 'both' ? 'bg-amber-400/70 text-amber-950' : 'bg-black/35 text-white/80'}`}
              style={{ left: L.laneX(l), top: L.laneY, width: L.slotW, height: L.laneH }} data-testid={`lane-${l}`} title="ใครได้แต้มจากเลนนี้ ถ้าจบรอบตอนนี้">
              {LANE_TH[l]}: {view.round < 2 && (p === 'me' || p === 'foe') ? { me: 'เราคุม', foe: 'เขาคุม' }[p] : LANE_SAY[p]}</div>) })}
          {cast && !g.over && !(view.active == null && view.round > 1) && <div className={`absolute rounded text-center font-bold leading-none whitespace-pre flex items-center justify-center border ${cast.tone === 'me' ? 'bg-emerald-600 border-emerald-200 text-white' : cast.tone === 'foe' ? 'bg-rose-700 border-rose-200 text-white' : 'bg-slate-900/85 border-white/30 text-amber-100'} ${cast.over ? 'duel-warn' : ''}`} style={{ left: L.cast.x, top: L.cast.y, width: L.cast.w, height: L.cast.f + 9, fontSize: L.cast.f }} data-testid="duel-cast" data-tone={cast.tone}>{cast.text}</div>}
          {['foe', 'me'].map((side) => LANES.map((lane) => { const v = side === 'me' ? me : op; return (
            <BoardUnit key={`${side}-${lane}`} L={L} side={side} lane={lane} u={v.units[lane]} hot={hotUnit(side, lane)} float={floatFor(side, lane)} lunge={lungeAt(side, lane)} slashed={slashAt(side, lane)} testid={`unit-${side}-${lane}`}
              onClick={() => tapUnit(side, lane)} onPointerDown={side === 'me' && v.units[lane] && myTurn ? startDrag({ unit: lane }) : undefined}
              onHover={v.units[lane] ? hover(v.units[lane].id, L.laneX(lane) + L.slotW / 2, side === 'me' ? L.unitY.me - 4 : L.unitY.foe + L.slotH + 4, { down: side === 'foe' }) : undefined} />) }))}

          {/* round & score */}
          <div className="absolute text-center bg-black/55 rounded px-1 py-1" style={{ left: L.score.x, top: L.score.y, width: L.score.w }} data-testid="duel-hud">
            <div className="text-[13px] text-white/90 font-bold">รอบ {view.round}/{MAX_ROUNDS}</div>
            <div key={`${me.score}-${op.score}`} className="text-[22px] font-black leading-none duel-bump" data-testid="duel-score">{me.score}–{op.score}</div>
            <div className="text-[11px] text-white/80"><EmoText text={`🏁 ${WIN_AT} แต้มชนะ`} size={11} /></div>
            <div className={`mt-0.5 text-[11px] font-black rounded px-0.5 ${view.active == null ? 'bg-white/20' : view.active === H ? 'bg-emerald-400 text-emerald-950' : 'bg-rose-400 text-rose-950'}`}>{mull ? 'เลือกไพ่' : view.active == null ? 'นับแต้ม' : view.active === H ? 'เทิร์นเรา' : 'เทิร์นคู่แข่ง'}</div>
          </div>

          {/* me: leader, quests, mana, deck, grave */}
          {[0, 1].map((k) => <QuestTag key={k} q={me.quests[k]} x={L.quests.me.x} y={L.quests.me.y + k * 23} w={L.tall ? 120 : 108} onClick={me.quests[k] ? () => setSel({ what: 'quest', side: 'me', k }) : undefined} testid={`quest-me-${k}`} />)}
          <div className="absolute" style={{ left: L.leader.me.x, top: L.leader.me.y }} onPointerEnter={hover(me.leader.id, L.leader.me.x + 26, L.leader.me.y - 6)} onPointerLeave={hover()}>
            <div className={myTurn && opts.leader.ok ? 'duel-glow' : ''}><DuelCard id={me.leader.id} size={52} dim={me.leader.used || (myTurn && !opts.leader.ok)} testid="leader-me" onClick={() => setSel({ what: 'leader', side: 'me' })} /></div>
            <span className="absolute left-1/2 -translate-x-1/2 text-[11px] text-slate-950 bg-amber-300 border border-slate-900 px-0.5 font-bold whitespace-nowrap pointer-events-none" style={{ top: 50 }}><EmoText text={me.leader.used ? 'ใช้แล้ว' : '👑 ผู้นำ'} size={11} /></span>
          </div>
          <div className="absolute flex flex-col gap-0.5" style={{ left: L.mana.x, top: L.mana.y }} data-testid="mana-me">
            <div className="flex">{Array.from({ length: Math.max(manaMax, me.mana) }, (_, k) => <img key={`${k}-${k < me.mana ? 1 : 0}`} src="./sprites/duel_mana.png" alt="" className={k < me.mana ? 'duel-mana-in' : 'duel-mana-out'} style={{ animationDelay: k < me.mana ? `${k * 60}ms` : undefined, ...PX, width: 22, height: 22, filter: k < me.mana ? undefined : 'grayscale(1) brightness(.5)' }} />)}</div>
            <Ink className="text-[14px]">💧 {me.mana}/{manaMax}{me.discount ? ` · ลด ${me.discount}` : ''}{me.pendingDiscount ? ` · รอลด ${me.pendingDiscount}` : ''}</Ink>
          </div>
          <Pile x={L.deck.me.x} y={L.deck.me.y} n={me.deckN} label="เด็ค" testid="deck-me" />
          <button type="button" className="absolute flex flex-col items-center" style={{ left: L.grave.me.x, top: L.grave.me.y, width: 50 }} onClick={() => setSel({ what: 'grave', side: 'me' })} data-testid="grave-me" title="สุสาน (แตะเพื่อดู)">
            <img src="./sprites/duel_grave.png" alt="" style={{ ...PX, width: 40, height: 40 }} /><Ink className="text-[13px] leading-none whitespace-nowrap">สุสาน {me.grave.length}</Ink></button>

          {/* prompt */}
          <div className="absolute text-[12px] leading-tight text-amber-100 bg-black/55 rounded px-1 py-0.5" style={{ left: L.prompt.x, top: L.prompt.y, width: L.prompt.w }} data-testid="duel-prompt">
            {!caught ? (cur ? feedLine(cur, H, foeName) : '...') : g.over ? endText({ ...g.result }, H, foeName)
              : aim ? <>แตะยูนิตเราที่เรืองแสงเพื่อใช้ผู้นำ <button type="button" className="underline" onClick={() => setAim(null)}>ยกเลิก</button></>
              : boardPick ? <>{pickPrompt(need)} {cancelable(g) && <button type="button" className="underline ml-1" onClick={() => { cancel(g); redraw() }} data-testid="pick-cancel">ยกเลิก</button>}</>
              : myTurn ? (setup.lesson ? lessonTip(setup.lesson, view, opts) : setup.tutorial ? coachTip(view, opts) : L.tall ? 'ลากการ์ดลงช่อง · ลากยูนิตไปตี/ย้ายเลน · แตะดู' : 'ลากการ์ดลงช่องที่สว่าง หรือแตะเพื่อดู · ลากยูนิตไปตีศัตรูตรงหน้า/ย้ายเลน') : ''}
          </div>

          {/* my hand: a curved fan; new cards fly in from the deck */}
          <div data-testid="duel-hand" onContextMenu={(e) => e.preventDefault()}>
            {(me.hand || []).map((id, k) => {
              const p = handPos(L, k, me.hand.length, mull), key = myKeys[k], nw = fresh0.includes(key), o = opts?.hand[k], dragging = drag?.moved && drag.src.hand === k, on = mull && marks.has(k), z = mull ? BIG(L) : 1
              const peek = { cost: o?.cost, note: o && !o.ok ? `เล่นไม่ได้ตอนนี้: ${o.reason}` : null }
              return (
                <div key={key} className="absolute duel-hc" onPointerDown={mull ? holdOrMark(k, id, p) : startDrag({ hand: k })} onPointerEnter={hover(id, p.x + L.hand.w / 2, p.y - 20 - L.hand.w * (z - 1) * 1.33, peek)} onPointerLeave={hover()}
                  style={{ left: p.x, top: p.y - (on ? 26 : 0), transform: `rotate(${p.r}deg) scale(${z})`, transformOrigin: '50% 100%', zIndex: 10 + k, transition: 'left .25s, top .2s, transform .25s', opacity: dragging ? 0.35 : 1, touchAction: 'none', cursor: 'pointer' }}>
                  <div className={nw ? 'duel-draw' : ''} style={{ '--dx': `${L.deck.me.x - p.x}px`, '--dy': `${L.deck.me.y - p.y}px`, animationDelay: nw ? `${fresh0.indexOf(key) * 0.12}s` : undefined }} data-on={on ? 1 : 0}>
                    <DuelCard id={id} size={L.hand.w} as="div" cost={o?.cost} dim={on || (!!opts && !o?.ok)} testid={mull ? `mull-${k}` : `hand-${k}`} />
                    {o?.ok && <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 text-[10px] font-black bg-emerald-400 text-slate-950 px-1 rounded border border-slate-900 whitespace-nowrap pointer-events-none">เล่นได้</span>}
                    {on && <span className="absolute inset-0 grid place-items-center pointer-events-none"><b className="text-[44px] leading-none text-rose-500 duel-pop" style={{ textShadow: '2px 2px 0 #000, -2px 2px 0 #000, 2px -2px 0 #000, -2px -2px 0 #000' }}>✕</b></span>}
                  </div>
                </div>)
            })}
          </div>
          {back?.map((q) => <div key={`bk${q.k}`} className="absolute duel-ghost pointer-events-none" style={{ left: q.x, top: q.y, zIndex: 40, '--tx': `${L.deck.me.x - q.x}px`, '--ty': `${L.deck.me.y - q.y}px`, animationDelay: `${q.k * 50}ms` }}><img src="./sprites/card/cb_a.png" alt="" style={{ width: L.hand.w, height: Math.round(L.hand.w * 4 / 3) }} /></div>)}
          {mull && <div className="absolute rounded-lg border-2 border-amber-300 bg-slate-950/88 px-3 py-2 text-center" style={L.tall ? { left: 40, width: 460, top: 560 } : { left: 262, width: 440, top: 206 }} data-testid="duel-mulligan">
            <div className="font-black text-amber-200" style={{ fontSize: L.tall ? 22 : 18 }}>{marks.size ? `จะเปลี่ยน ${marks.size} ใบ` : 'อยากเปลี่ยนไพ่ใบไหนไหม'}</div>
            <div className="text-white/85" style={{ fontSize: L.tall ? 16 : 13 }}>แตะการ์ดบนมือที่ไม่อยากได้ แตะซ้ำเพื่อยกเลิก เปลี่ยนได้ครั้งเดียว{L.tall ? ' · กดค้างเพื่อดูใบใหญ่' : ' · คลิกขวาหรือกดค้างเพื่อดูใบใหญ่'}</div>
          </div>}
          {tip && !sel && !drag?.moved && (() => { const w = 216, z = L.tall ? 1.45 : 1, x = Math.max(6, Math.min(L.W - w * z - 6, tip.x - (w * z) / 2)); return <CardTip id={tip.id} cost={tip.cost} note={tip.note} style={{ left: x, transform: `scale(${z})`, ...(tip.down ? { top: tip.y, transformOrigin: '0 0' } : { bottom: L.H - tip.y, transformOrigin: '0 100%' }) }} /> })()}
          {drag?.moved && (() => { const id = drag.src.hand != null ? me.hand[drag.src.hand] : me.units[drag.src.unit]?.id; return id ? <div className="absolute pointer-events-none" style={{ left: drag.x - L.hand.w / 2, top: drag.y - L.hand.w * 0.66, zIndex: 60, transform: 'rotate(-4deg)' }}><DuelCard id={id} size={L.hand.w} as="div" /></div> : null })()}

          {/* buttons */}
          <div className="absolute flex flex-col items-end gap-1" style={{ right: L.W - L.end.x, ...(L.tall && mull ? { top: 668 } : { top: L.end.y }), zIndex: 30 }}>
            {mull && marks.size === 0 && <button type="button" className="px-btn !py-1 text-[13px]" onClick={() => setMarks(new Set([0, 1, 2, 3, 4]))} data-testid="mull-all">เลือกทั้งหมด</button>}
            {mull && <button type="button" className="px-btn ready !py-2 !px-4 text-[17px] font-black" onClick={() => swap([...marks].sort())} data-testid="mull-go">{marks.size ? `เปลี่ยน ${marks.size} ใบ` : 'เก็บไว้ทั้งหมด'}</button>}
            {!caught && <button type="button" className="px-btn !py-1 text-[13px]" onClick={() => setShown(evs.length)} data-testid="duel-skip">⏩ ข้าม</button>}
            {myTurn && opts.archive && <button type="button" className="px-btn !py-1 text-[13px]" onClick={() => act('action', { k: 'archive' })} data-testid="duel-archive" title="Archive ฉุกเฉิน: จ่าย 2 คืนการ์ดล่าสุดในสุสาน 3 ใบไว้ใต้กอง">♻ Archive</button>}
            {myTurn && <button type="button" className="px-btn ready !py-2 !px-4 text-[17px] font-black flex items-center gap-1" onClick={() => act('action', { k: 'end' })} data-testid="duel-end"><PxIcon name="em_dusk" size={18} />จบเทิร์น</button>}
          </div>
          <div className="absolute flex gap-1" style={{ right: L.W - L.top.x, top: L.top.y, zIndex: 30 }}>
            <button type="button" className="text-[13px] bg-black/55 rounded px-1.5 py-0.5" onClick={() => { setFxLv(stage.nextLevel()); sfx('tap') }} data-testid="duel-fx" title="ความแรงของเอฟเฟกต์ (ไม่เปลี่ยนผลเกม)">✨ {L.tall ? { full: 'เต็ม', fast: 'เร็ว', off: 'ปิด' }[fxLv] : stage.LEVEL_TH[fxLv]}</button>
            <SoundBtns className={`bg-black/55 rounded ${L.tall ? 'px-2 py-1' : 'px-1.5 py-0.5'}`} id="duel-snd" size={L.tall ? 22 : 16} />
            <button type="button" className="text-[13px] bg-black/55 rounded px-1.5 py-0.5" onClick={() => setLog(true)} data-testid="log-open">📜 บันทึก</button>
            <button type="button" className="text-[13px] bg-black/55 rounded px-1.5 py-0.5" onClick={() => setLeave(true)} data-testid="duel-leave">✕ ออก</button>
          </div>

          {/* played card showcase, a card flying to the grave, turn ribbon, round banners */}
          {show && <div key={`show${show.seq}`} className="absolute duel-show pointer-events-none text-center" style={{ left: L.W / 2 - L.card * 0.65, top: mid - L.card * 0.95, zIndex: 70 }} data-testid="duel-show"><DuelCard id={showId} size={L.card * 1.3} as="div" /><Ink className="text-[12px]">{sideOf(show.side) === 'me' ? 'เรา' : foeName}{shownLabel}</Ink></div>}
          {ghost && <div key={`gh${cur.seq}`} className="absolute duel-ghost pointer-events-none" style={{ left: ghost.from.x - 22, top: ghost.from.y - 30, zIndex: 65, '--tx': `${ghost.to.x - ghost.from.x + 4}px`, '--ty': `${ghost.to.y - ghost.from.y + 4}px`, animationDelay: `${ghost.delay || 150}ms` }}><DuelCard id={ghost.id} size={44} as="div" /></div>}
          {cur?.type === 'turnStart' && <div key={`t${cur.seq}`} className="absolute duel-ribbon pointer-events-none flex items-center justify-center gap-3" data-testid="duel-turn-banner"
            style={{ left: 0, right: 0, top: mid - 42, height: 84, zIndex: 76, background: `linear-gradient(90deg, transparent, ${cur.pid !== H ? 'rgba(190,18,60,.88)' : 'rgba(5,150,105,.88)'} 22%, ${cur.pid !== H ? 'rgba(190,18,60,.88)' : 'rgba(5,150,105,.88)'} 78%, transparent)` }}>
            <Actor who={cur.pid !== H ? foe.sprite : 'hero'} size={64} face={cur.pid !== H ? 'left' : 'right'} />
            <span className="text-[28px] font-black" style={{ textShadow: '2px 2px 0 #000' }}>{cur.pid !== H ? `เทิร์นของ${foeName}` : 'เทิร์นของเรา'}</span>
          </div>}
          {cur?.type === 'roundStart' && <div key={`r${cur.seq}`} className="absolute duel-banner-long pointer-events-none text-center" style={{ left: 0, right: 0, top: mid - 40, zIndex: 76 }} data-testid="duel-start-banner">
            <div className="inline-flex flex-col items-center bg-slate-950/95 rounded border-2 border-amber-400 px-6 py-2 gap-1 shadow-2xl">
              <span className="flex items-center gap-2 text-amber-200 text-[24px] font-black"><PxIcon name="em_dawn" size={28} />รอบ {cur.round}/{MAX_ROUNDS}</span>
              <span className="text-[13px]"><EmoText text={`💧 มานา เรา ${cur.mana[H]} · ${foeName} ${cur.mana[1 - H]} · ${cur.first === H ? 'เราเริ่มก่อน' : `${foeName}เริ่มก่อน`}`} size={13} /></span>
            </div></div>}
          {cur?.type === 'score' && <>
            <div key={`s${cur.seq}`} className="absolute duel-banner-long pointer-events-none text-center" style={{ left: 0, right: 0, top: L.tall ? (mid - 80) / 1.32 : mid - 40, zIndex: 76, zoom: L.tall ? 1.32 : 1 }} data-testid="duel-end-banner">
              <div className="inline-flex flex-col items-center bg-slate-950/95 rounded border-2 border-amber-400 px-6 py-2 gap-1 shadow-2xl">
                <span className="flex items-center gap-2 text-amber-200 text-[24px] font-black"><PxIcon name="em_dusk" size={28} />จบรอบ {cur.round}</span>
                {cur.round > 1 ? <>
                  <b className={`text-[22px] leading-tight ${cur.gained[H] > cur.gained[1 - H] ? 'text-emerald-300' : cur.gained[1 - H] > cur.gained[H] ? 'text-rose-300' : 'text-white'}`} data-testid="round-winner">{cur.gained[H] > cur.gained[1 - H] ? 'รอบนี้เป็นของเรา!' : cur.gained[1 - H] > cur.gained[H] ? `รอบนี้เป็นของ${foeName}` : 'รอบนี้ไม่มีใครนำ'}</b>
                  <span className="flex gap-1 text-[13px] font-bold">{LANES.map((l) => { const p = lanePts(l); return <span key={l} className={`px-1.5 py-0.5 rounded ${p === 'me' ? 'bg-emerald-500 text-emerald-950' : p === 'foe' ? 'bg-rose-500 text-rose-950' : 'bg-white/20 text-white'}`}>{LANE_TH[l]} {p === 'me' ? 'เรา +1' : p === 'foe' ? 'เขา +1' : 'ไม่ได้แต้ม'}</span> })}</span>
                  <span className="text-[15px] font-bold">แต้มรวม เรา {cur.score[H]} – {cur.score[1 - H]} เขา · ใครถึง {WIN_AT} ก่อนชนะ</span>
                </> : <span className="text-[14px] font-bold">รอบแรกยังไม่นับแต้ม</span>}
              </div></div>
            {cur.round > 1 && LANES.map((i) => { const p = lanePts(i); return p === 'me' || p === 'foe' ? <div key={`${cur.seq}-${i}`} className="absolute duel-scorefly pointer-events-none text-[26px] font-black" style={{ left: L.laneX(i) + L.slotW / 2 - 18, top: L.laneY - 8, zIndex: 77, color: p === 'foe' ? '#fb7185' : '#4ade80', textShadow: '2px 2px 0 #000', '--tx': `${L.score.x + 30 - (L.laneX(i) + L.slotW / 2 - 18)}px`, '--ty': `${L.score.y + 20 - L.laneY}px`, animationDelay: `${300 + i * 200}ms` }}>+1</div> : null })}
          </>}
        </div>
      </div>
      {listPick && <ChoiceSheet need={need} view={view} H={H} foeName={foeName} act={act} />}
      {sel && <Sheet view={view} sel={sel} setSel={setSel} foeName={foeName} opts={opts} act={act} setAim={setAim} />}
      {log && <div className="absolute inset-0 bg-black/70 z-[5] p-2 flex flex-col text-white" onClick={() => setLog(false)} data-testid="duel-log">
        <div className="bg-slate-900 border-2 border-slate-600 rounded p-2 flex-1 overflow-y-auto text-[12px] space-y-0.5 max-w-[640px] w-full mx-auto" onClick={(e) => e.stopPropagation()}>
          <div className="flex justify-between mb-1"><b>บันทึกเกม</b><button type="button" className="px-btn !py-0 text-[11px]" onClick={() => setLog(false)}>ปิด</button></div>
          {[...lines].reverse().map(([n, t, e]) => <div key={n} className={e.type === 'roundStart' || e.type === 'score' ? 'font-bold text-amber-200' : (e.side ?? e.pid) === H ? '' : 'text-rose-200'}>{t}</div>)}
        </div></div>}
      {leave && <div className="absolute inset-0 bg-black/70 z-[6] grid place-items-center p-3"><div className="bg-amber-50 text-slate-900 border-2 border-slate-900 rounded p-3 text-[13px] space-y-2 max-w-[320px]">
        <div>ออกจากเกมนี้? เกมจะไม่นับผล</div>
        <div className="flex gap-2"><button type="button" className="px-btn" onClick={() => onExit(null, false)} data-testid="leave-yes">ออก</button><button type="button" className="px-btn ready" onClick={() => setLeave(false)}>เล่นต่อ</button></div></div></div>}
      {g.over && caught && <div className="absolute inset-0 bg-black/70 z-[7] grid place-items-center p-3" data-testid="duel-result">
        <div className="bg-amber-50 text-slate-900 border-2 border-slate-900 rounded p-3 text-[13px] space-y-2 max-w-[340px] text-center duel-pop">
          <div className="flex justify-center"><Face who={foe.sprite} mood={moodOf(g, H, cast)} size={96} /></div>
          <div className="text-[18px] font-black">{g.result.winner === H ? '🏆 ' : ''}{endText(g.result, H, foeName)}</div>
          <div>“{g.result.winner === H ? foe.win : foe.lose}”</div>
          {reward && !reward.none && <div className="text-[12px]"><EmoText text={`🎴 +${reward.coin} COIN`} size={12} />{reward.got?.length > 0 && <div className="flex gap-1 justify-center mt-1 flex-wrap">{reward.got.map((x, k) => <DuelCard key={k} id={x.id} size={44} as="div" />)}</div>}{reward.league && <div>ลีก: {reward.league.pts} แต้มสัปดาห์นี้</div>}</div>}
          <div className="flex gap-2 justify-center"><button type="button" className="px-btn ready" onClick={() => onExit(g.result.winner === H ? 0 : 1, true)} data-testid="result-again">เล่นอีก</button><button type="button" className="px-btn" onClick={() => onExit(null, false)} data-testid="result-exit">กลับ</button></div>
        </div></div>}
    </div>
  )
  return createPortal(table, document.body)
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

/* V2 lesson chapters: point at the card type this chapter teaches, then fall back to the general coach */
const LESSON_KIND = { t1: 'item', t2: 'spell', t3: 'field' }
function lessonTip(id, view, o) {
  const want = LESSON_KIND[id], card = o.hand.find((h) => h.ok && C[h.id]?.kind === want)
  const units = view.me.units.filter(Boolean).length
  if (id === 't1') {
    if (!units) { const u = o.hand.find((h) => h.ok && C[h.id]?.kind === 'unit'); if (u) return `📘 บท 1: ลง ${nm(u.id)} ในเลนว่างก่อน ของติดตัวต้องมียูนิตให้ติด` }
    if (card) return `📘 บท 1: ลากหรือแตะ ${nm(card.id)} แล้วเลือกยูนิตของเรา (${o.hand.find((h) => h.id === card.id)?.cost ?? ''} มานา) ค่าพลังจะขึ้นทันที`
  }
  if (id === 't2') {
    if (card) return `📘 บท 2: แตะ ${nm(card.id)} แล้วเลือกเป้าที่เรืองแสง · ศัตรูเหลือมานา ${view.foe.mana ?? 0} อาจตอบโต้ได้`
    const r = o.hand.find((h) => C[h.id]?.kind === 'reaction'); if (r) return `📘 บท 2: เก็บมานาไว้ ${C[r.id]?.mana ?? ''} สำหรับ ${nm(r.id)} ตอนศัตรูตีเรา ระบบจะถามให้ตอบโต้`
  }
  if (id === 't3' && card) return `📘 บท 3: วาง ${nm(card.id)} ที่ช่องสนามของเลนที่เรามีตัว แล้วดูว่าเลนไหนเราได้เปรียบ`
  return coachTip(view, o)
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
          {u.shield > 0 && <div>🛡 โล่ {u.shield}: กันดาเมจครั้งถัดไปได้ {u.shield} แล้วหายทั้งก้อน (หมดตอนเริ่มรอบใหม่)</div>}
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
    <CardFocus face={duelFace(c)} onClose={close} testid="card-detail" closeTestid="detail-close">
      <CardFacts id={id} cost={sel.what === 'hand' ? opts?.hand[sel.i]?.cost : undefined} rulesTestid="detail-rules" />
      <div className="mt-2">{extra}</div>
    </CardFocus>)
}
