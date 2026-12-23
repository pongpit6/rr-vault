/**
 * Crystal Duel lobby (opponents, league, collection, decks, shop) + how-to. The match itself is DuelBoard.jsx
 * on the FB-01 engine (src/lib/duel/fb/engine.js · Approved A). Loaded lazily from the activities hub.
 */
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import CARDS from '../lib/duel/cards.json'
import { LEVELS, POLICY_TH, WIN_AT, MANA_CURVE, MAX_ROUNDS, HAND_CAP } from '../lib/duel/fb/match.js'
import { DUELISTS } from '../lib/duel/npcs.js'
import { speakers } from '../lib/townChat'
import { Actor } from './GameScene'
import { HowTo } from './HowTo'
import { EmoText } from './px'
import { C, nm, kindTh, Art, DuelCard, cardIcon } from './DuelCard'
import { Card3D, CardViewer } from './Card3D'
import { duelFace } from '../lib/duel/cardArt'
import { FbMatch } from './DuelBoard'
import * as CL from '../lib/duel/collection.js'
import * as LG from '../lib/duel/league.js'
import * as SS from '../lib/duel/stats.js'
import { weekKey } from '../lib/town'
import { todayBkk } from '../lib/bkkDate'

export { DuelCard }
const TUT_KEY = 'duel_tutorial_done'
const DUEL_DECK_TXT = `20 ใบพอดี · ยูนิตอย่างน้อย ${CL.DECK_MIN_UNITS} ใบ · การ์ดกลุ่มเดียวกัน (รวมร่างเรืองแสง/ขั้นสัตว์เลี้ยง) ไม่เกิน ${CL.COPY_MAX} ใบ · ผู้นำ 1 ใบ (นอกเด็ค)`
const tutDone = () => { try { return localStorage.getItem(TUT_KEY) === '1' } catch { return false } }

/* ---------------- how to play (FB-01; numbers from the engine / data) ---------------- */
export const duelHowTo = () => [
  ['เป้าหมาย', [`กระดาน 3 เลน (ซ้าย กลาง ขวา) · สูงสุด ${MAX_ROUNDS} รอบ · ตั้งแต่รอบ 2 จบรอบแต่ละเลนที่มียูนิตเราอยู่ฝ่ายเดียว = 1 แต้ม (สนามอย่างเดียวไม่ยึดเลน)`,
    `แต้มถึง ${WIN_AT} และมากกว่าคู่แข่ง = ชนะทันที · ถ้าเท่ากัน ${WIN_AT}–${WIN_AT} ขึ้นไปเล่นต่อ · ครบ ${MAX_ROUNDS} รอบ ตัดสินด้วยแต้ม → จำนวนยูนิต → HP รวม`]],
  ['เริ่มเกม', ['ทอยเต๋าทายคี่/คู่ ทายถูกเลือกเล่นก่อนหรือหลัง · รอบคี่ฝ่ายที่เล่นก่อนเริ่ม รอบคู่อีกฝ่ายเริ่ม', 'จั่ว 5 ใบ เลือกเปลี่ยน 0–5 ใบครั้งเดียว (จั่วใบใหม่ก่อน แล้วสับใบที่คืนเข้ากอง)']],
  ['มานา (เติมครั้งเดียวต่อรอบ)', [`ต้นรอบทั้งสองฝ่ายได้มานา ${MANA_CURVE.join('/')} · ฝ่ายเริ่มก่อนได้ +1 เฉพาะรอบ 1 · มานาที่เหลือใช้ "ตอบโต้" ได้ตลอดรอบนั้น (ทั้งก่อนและหลังเทิร์นเรา) แต่ไม่สะสมข้ามรอบ`,
    'การ์ดกลยุทธ์ (เวท/ทรัพยากร) ใบที่ 2 ขึ้นไปในเทิร์นเดียวกัน +1 มานา · ส่วนลดสูงสุด 2 ใช้กับการ์ดราคา 2+ (จ่ายต่ำสุด 1) · เลขมานาบนการ์ดในมือเป็นราคาจริงตอนนี้ (เขียว = ถูกลง แดง = แพงขึ้น)']],
  ['จั่วการ์ด', [`รอบ 1 ไม่จั่ว · ตั้งแต่รอบ 2 ต้นเทิร์นจั่วอย่างน้อย 1 (มือน้อยกว่า 3 จั่วจนครบ 3) · ถือได้ไม่เกิน ${HAND_CAP} ใบ`,
    'ต้องจั่วแต่กองไม่พอ = แพ้ (Deck-out) · ตั้งแต่รอบ 3 การ์ดบางใบทิ้งกองจั่วคู่แข่งได้ไม่เกิน 2 ใบต่อรอบ',
    'Archive ฉุกเฉิน (ครั้งเดียวต่อเกม): ถูกทิ้งกองไปแล้ว 2+ ใบ และกองเหลือ ≤3 จ่าย 2 คืนการ์ดล่าสุดในสุสาน 3 ใบไว้ใต้กอง — ใช้ก่อนจั่วต้นเทิร์นได้ด้วย',
    'ตั้งแต่รอบ 4 ถ้าเราตามหลังและคู่แข่งเพิ่งได้แต้มรอบนั้น เราจั่วเพิ่ม 1']],
  ['ในเทิร์นของเรา (ทำสลับลำดับได้)', ['ลงยูนิตในเลนว่าง (ยังไม่พร้อมตีจนรอบหน้า) · ติดของให้ยูนิต (สูงสุด 2 ชิ้น สัตว์เลี้ยง 1) · วางสนามในช่องสนามของเลน (ทับใบเดิมได้) · เริ่มภารกิจ (ถือได้ 2 ช่อง)',
    'ยูนิตที่พร้อม (✦) โจมตีศัตรูเลนตรงข้ามได้รอบละครั้ง · ย้ายไปเลนติดกันที่ว่าง 1 มานา (ย้ายฟรีถ้ามีความสามารถ) ทำให้ไม่พร้อมและล้างพิษ',
    'ใช้ผู้นำได้ครั้งเดียวต่อเกม ตั้งแต่รอบ 1 · แตะการ์ด/ยูนิตเพื่อดูความสามารถ ราคาจริง และปุ่มสั่ง · การ์ดที่ต้องเลือกเป้าหมาย เกมจะไฮไลต์ช่องที่เลือกได้ให้แตะ']],
  ['การต่อสู้', ['ฝ่ายถูกโจมตีเลือกใช้การ์ดตอบโต้ได้ก่อนแลกดาเมจ (1 ใบต่อการกระทำ) · แล้วทั้งคู่ทำความเสียหายกันพร้อมกัน',
    'ลดดาเมจตามลำดับ: เกราะ ⛨ (การโจมตีครั้งแรกของรอบ ต่ำสุดเหลือ 1) → โล่ 🛡 (กันได้ตามค่า แล้วหายทั้งก้อน) → HP · ดาเมจจากเอฟเฟกต์ข้ามเกราะแต่ไม่ข้ามโล่',
    '❄ ตรึง = ย้ายไม่ได้ (ยังตีได้) · ☠ พิษ = เสีย 1 HP ตอนจบรอบ · พลังสะสมติดตัวสูงสุด +3 · "เลนติดกัน 1 ตัว" ถ้ามีสองตัวเราเลือกเอง']],
  ['ระดับคู่แข่ง (บอตใช้กติกาเดียวกับเรา ไม่โกง ไม่เห็นมือเรา)', Object.values(LEVELS).map((l) => `${l.name}: ${POLICY_TH[l.policy]}`)],
  ['รางวัล (COIN ใช้ได้กับการ์ดเท่านั้น)', [`ชนะ: ${[1, 2, 3, 4].map((l) => `${LEVELS[l].name} ${CL.COIN_WIN[l]}`).join(' · ')} COIN · เสมอ ${CL.COIN_DRAW} · แพ้ ${CL.COIN_LOSS} · ชนะตาแรกของวัน +${CL.COIN_FIRST_WIN}`,
    `ได้เต็ม ${CL.FULL_MATCHES} ตาแรกของวัน ครึ่งเดียวถึงตาที่ ${CL.MAX_MATCHES} หลังจากนั้นไม่ได้ COIN แต่การ์ดยังดรอป`,
    `ชนะคนในเมือง: ครั้งแรกได้การ์ดที่ดีที่สุดในเด็คเขา · ครั้งต่อไปลุ้นการ์ดจากเด็คเขา ${[1, 2, 3, 4].map((l) => `${LEVELS[l].name} ${Math.round(CL.DROP_CHANCE[l] * 100)}%`).join(' · ')}`,
    `ผู้มาเยือน 1–2 คนต่อวัน (${LEVELS[3].name}หรือ${LEVELS[4].name}) · ชนะแล้วลุ้นการ์ดประจำตัว ${LEVELS[3].name} ${CL.SIG_CHANCE[3] * 100}% · ${LEVELS[4].name} ${CL.SIG_CHANCE[4] * 100}%`]],
  ['ลีกรายสัปดาห์', [`แรงก์ ${LG.RANKS.map((r) => r.name).join(' → ')} · วันละ ${LG.LEAGUE_DAY} ตา ใช้เด็คของเราเอง · ชนะ +${LG.PTS.win} เสมอ +${LG.PTS.draw} แพ้ ${LG.PTS.loss}`,
    `ทุกวันจันทร์สรุปผล: ${LG.RANKS.filter((r) => r.up != null).map((r) => `${r.name} ${r.up} แต้มเลื่อนขึ้น`).join(' · ')} · แต้มต่ำเกินลดแรงก์ (บรอนซ์ไม่ลด)`,
    `รางวัลเมื่อเล่นอย่างน้อย ${LG.REWARD_MIN} ตา: ${LG.RANKS.map((r) => `${r.name} ${r.coin} COIN${r.packs ? `+ซอง ${r.packs}` : ''}`).join(' · ')} · ตำนานได้ฉายา “${LG.RANKS.at(-1).title}”`]],
  ['การ์ดและเด็ค', [`ซอง ${CL.PACK_PRICE} COIN (${CL.PACK_SIZE} ใบ) · เด็คสำเร็จรูป ${Object.keys(CL.PRESET).length} แบบ แบบละ ${CL.PRESET_PRICE.toLocaleString()} COIN · เด็คเริ่มต้นฟรี 1 ชุด`,
    `การ์ดเดียวกันเก็บได้ ${CL.KEEP} ใบ ใบเกินกลายเป็นผงคริสตัล (${Object.entries(CL.DUST).map(([r, v]) => `${CL.RARITY_TH[r]} ${v}`).join(' · ')}) แล้วใช้ผงสร้างใบที่อยากได้`,
    `จัดเด็คเอง: ${DUEL_DECK_TXT}`]],
]

/* ======================= collection, shop, decks, opponents ======================= */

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
          <span className="text-[11px]"><b className="text-[12px] block">{d.name}</b>{d.combo}</span>
        </button>) })}
    </div>
  )
}

/* ---- 📘 V2 lesson chapters: lent decks, no rewards ---- */
function Lessons({ d, onStart }) {
  const done = d.tutDone || {}, n = CL.TUTORIALS.filter((t) => done[t.id]).length
  return (
    <details className="px-inner p-1.5 text-[11px]" open={n < CL.TUTORIALS.length} data-testid="duel-lessons">
      <summary className="font-bold cursor-pointer"><EmoText text={`📘 บทฝึก ${n}/${CL.TUTORIALS.length}`} size={12} /> <span className="font-normal text-slate-500">ยืมเด็คครูเล่น ไม่ต้องมีการ์ด · ไม่ได้รางวัล ไม่นับสถิติ</span></summary>
      <div className="space-y-1.5 mt-1">{CL.TUTORIALS.map((t) => (
        <div key={t.id} className="bg-white border border-slate-400 p-1.5 flex gap-1.5 items-start" data-testid={`lesson-${t.id}`}>
          <DuelCard id={CL.PRESET[t.deck].leader} size={40} as="div" />
          <div className="flex-1 min-w-0"><b className="block">{t.name}{done[t.id] ? <span className="text-emerald-700"> · ✓{done[t.id] === 'win' ? ' ชนะแล้ว' : ' เล่นแล้ว'}</span> : ''}</b>
            <span className="text-slate-500 block">เด็คเรา: {CL.PRESET_INFO[t.deck].name} · คู่ฝึก: {CL.PRESET_INFO[t.foe].name} (ง่าย)</span>
            <ol className="list-decimal pl-4 text-slate-700">{t.steps.map((x, i) => <li key={i}>{x}</li>)}</ol></div>
          <button type="button" className="px-btn ready !py-0.5 text-[11px] shrink-0" onClick={() => onStart(t.id)} data-testid={`lesson-start-${t.id}`}>เริ่มบทฝึก</button>
        </div>))}</div>
    </details>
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
  const [opened, setOpened] = useState(null), [busy, setBusy] = useState(false), [big, setBig] = useState(null)
  const buy = async (line) => { setBusy(true); const r = await rpg.duelBuyPack(line); setBusy(false); if (r) setOpened({ ...r, line }) }
  return (
    <div className="space-y-2">
      {opened && (
        <div className="px-inner p-2 bg-indigo-50 space-y-1" data-testid="pack-open">
          <b className="text-[12px]">{CL.LINE_BY_ID[opened.line].name}</b> <span className="text-[11px] text-slate-600">แตะการ์ดเพื่อหมุนดูใบใหญ่</span>
          {big && <CardViewer face={duelFace(C[big])} onClose={() => setBig(null)} />}
          <div className="flex gap-1 justify-center flex-wrap">{opened.got.map((x, k) => (
            <div key={k} className="relative" style={{ animation: `tarotIn .45s steps(6) ${k * 0.18}s both` }}>
              <DuelCard id={x.id} size={60} onClick={() => setBig(x.id)} testid={`pack-card-${k}`} />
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
      <b className="text-[12px] block pt-1">เด็คสำเร็จรูป ({CL.PRESET_PRICE.toLocaleString()} COIN · ได้การ์ด 20 ใบ + ผู้นำ · ซื้อได้แบบละครั้ง)</b>
      <div className="grid grid-cols-2 gap-1">
        {Object.keys(CL.PRESET).map((id) => { const own = d.presets?.[id]; return (
          <button key={id} type="button" disabled={own || busy || d.coin < CL.PRESET_PRICE} onClick={async () => { setBusy(true); await rpg.duelBuyPreset(id); setBusy(false) }} data-testid={`preset-${id}`}
            className="px-inner p-1 flex items-start gap-1 text-left text-[10px] disabled:opacity-60">
            <Art src={cardIcon(CL.PRESET[id].leader)} className="w-6 h-6 shrink-0" />
            <span className="min-w-0"><b className="block truncate">{CL.PRESET[id].tier !== 'Preset 15' && <span className="text-[8px] bg-emerald-400 border border-slate-900 px-0.5 mr-0.5">ใหม่</span>}{CL.PRESET_INFO[id].name}</b><span className="text-slate-500">{own ? '✓ มีแล้ว' : `${CL.PRESET_PRICE.toLocaleString()} COIN`}</span><span className="block text-slate-500 line-clamp-2">{CL.PRESET[id].combo}</span></span>
          </button>) })}
      </div>
    </div>
  )
}

/* ---- 🃏 collection + crafting ---- */
const TYPES = [...new Set(CARDS.map((c) => c.type))]
function Collection({ rpg, d }) {
  const [show, setShow] = useState('own'), [type, setType] = useState(''), [rar, setRar] = useState(''), [q, setQ] = useState(''), [lim, setLim] = useState(48), [sel, setSel] = useState(null), [big, setBig] = useState(null)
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
          <button type="button" className="shrink-0 self-start text-center" onClick={() => setBig(sel)} title="ดูใบใหญ่ หมุนได้รอบ" data-testid="coll-big"><DuelCard id={sel} size={84} as="div" /><span className="block mt-1 px-btn !py-1 justify-center text-[12px]">หมุนดู</span></button>
          {big && <CardViewer face={duelFace(C[big])} onClose={() => setBig(null)} />}
          <div className="flex-1 min-w-0 space-y-0.5"><b>{s.name}</b> <span className="text-slate-500">{kindTh(s)}{s.tribe ? ` · ${s.tribe}` : ''}{s.region ? ` · ${s.region}` : ''}</span> · <span style={{ color: CL.RARITY_COLOR[s.rarity] }}>{CL.RARITY_TH[s.rarity]}</span>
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
  const [editing, setEditing] = useState(null), [msg, setMsg] = useState('')
  if (!editing) return (
    <div className="space-y-1.5">
      {d.decks.map((x) => { const bad = CL.deckProblem(x, d.cards); return (
        <div key={x.id} className={`px-inner p-1.5 flex items-center gap-1.5 ${d.active === x.id ? 'ring-2 ring-amber-400' : ''}`} data-testid={`mydeck-${x.id}`}>
          <Art src={cardIcon(x.leader)} className="w-8 h-8 shrink-0" />
          <div className="flex-1 min-w-0 text-[10px]"><b className="text-[11px] block truncate">{x.name}</b><span className={bad ? 'text-rose-600' : 'text-slate-500'}>{bad || `${x.list.filter(CL.isUnit).length} ยูนิต · 👑 ${nm(x.leader)}`}</span></div>
          {d.active === x.id ? <span className="text-[10px] font-bold text-emerald-700">ใช้อยู่</span> : <button type="button" className="px-btn !py-0.5 text-[10px]" onClick={() => rpg.duelSetActive(x.id)}>ใช้เด็คนี้</button>}
          <button type="button" className="px-btn !py-0.5 text-[10px]" onClick={() => setEditing({ ...x, list: [...x.list] })} data-testid={`edit-${x.id}`}>แก้</button>
        </div>) })}
      <button type="button" className="px-btn w-full justify-center !py-1 text-[11px]" disabled={d.decks.length >= 8} onClick={() => { const a = d.decks.find((x) => x.id === d.active) || d.decks[0]; setEditing({ id: null, name: `${a.name} (สำเนา)`, list: [...a.list], leader: a.leader }) }} data-testid="deck-new">+ เด็คใหม่ (เริ่มจากสำเนาเด็คที่ใช้อยู่)</button>
    </div>
  )
  return <DeckEditor rpg={rpg} d={d} editing={editing} setEditing={setEditing} msg={msg} setMsg={setMsg} />
}

/** width of an element, for card sizes that fill the row (pool grid) */
function useWidth() {
  const [w, setW] = useState(0), [el, setEl] = useState(null)
  useEffect(() => { if (!el) return; const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width))); ro.observe(el); return () => ro.disconnect() }, [el])
  return [setEl, w]
}
const MANA_CHIPS = [['', 'ทุกมานา'], ['0', '0–1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6+']]
const manaOk = (c, m) => !m || (m === '0' ? c.mana <= 1 : m === '6' ? c.mana >= 6 : c.mana === +m)

/**
 * Deck builder (owner 15 Dec 2026: cards were too small and a tap added a card without showing what it does).
 * A tap only opens the card; adding/removing are their own buttons. PC: the card stays open in a side panel next to
 * the pool. Phone: a bottom sheet. The deck is shown as card thumbnails with counts, and every problem is listed.
 */
function DeckEditor({ rpg, d, editing, setEditing, msg, setMsg }) {
  const [type, setType] = useState(''), [q, setQ] = useState(''), [mana, setMana] = useState(''), [rar, setRar] = useState(''), [onlyAdd, setOnlyAdd] = useState(false)
  const [sel, setSel] = useState(null), [sheet, setSheet] = useState(false)
  const [poolRef, pw] = useWidth()
  const cols = Math.max(3, Math.min(8, Math.floor((pw + 6) / 112))), size = pw ? Math.min(140, Math.floor((pw - 6 * (cols - 1)) / cols)) : 100
  const inDeck = (id) => editing.list.filter((x) => x === id).length
  const problems = CL.deckProblems(editing, d.cards)
  const pool = Object.keys(d.cards).filter((id) => C[id] && !CL.isLeader(id) && (!type || C[id].type === type) && (!rar || C[id].rarity === rar) && manaOk(C[id], mana) && (!q || C[id].name.includes(q)) && (!onlyAdd || !CL.addBlock(editing, d.cards, id)))
    .sort((a, b) => C[a].mana - C[b].mana || C[a].name.localeCompare(C[b].name))
  const leaders = Object.keys(d.cards).filter(CL.isLeader)
  const counts = {}; for (const id of editing.list) counts[id] = (counts[id] || 0) + 1
  const deckIds = Object.keys(counts).sort((a, b) => C[a].mana - C[b].mana || C[a].name.localeCompare(C[b].name))
  const units = editing.list.filter(CL.isUnit).length
  const add = (id) => { if (!CL.addBlock(editing, d.cards, id)) setEditing({ ...editing, list: [...editing.list, id] }) }
  const remove = (id) => { const i = editing.list.indexOf(id); if (i < 0) return; const list = [...editing.list]; list.splice(i, 1); setEditing({ ...editing, list }) }
  const open = (id) => { setSel(id); setSheet(true) }
  const detail = sel && C[sel] ? <CardDetail id={sel} d={d} editing={editing} inDeck={inDeck(sel)} onAdd={() => add(sel)} onRemove={() => remove(sel)} onLeader={() => setEditing({ ...editing, leader: sel })} /> : null
  return createPortal(
    <div className="fixed inset-0 z-[70] overflow-y-auto overscroll-contain" style={{ background: '#fdf8ec' }} data-testid="deck-page">
    <div className="max-w-[1180px] mx-auto px-3 pt-2 pb-3 space-y-2" data-testid="deck-edit">
      <div className="flex items-center gap-2 sticky top-0 z-10 py-1.5" style={{ background: '#fdf8ec' }}><b className="text-[17px] flex-1">📚 จัดเด็ค</b><button type="button" className="px-btn min-h-[40px] !px-3 text-[13px]" onClick={() => setEditing(null)} data-testid="deck-close">✕ ปิด</button></div>
      {/* summary: name, 20 cards, 12 units, every problem */}
      <div className="px-inner p-2 space-y-1">
        <div className="flex gap-1 items-center"><input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="border border-slate-900 px-1.5 py-1 text-[14px] flex-1 min-w-0" maxLength={24} aria-label="ชื่อเด็ค" /></div>
        <div className="flex gap-2 text-[13px] flex-wrap">
          <span className={`font-bold ${editing.list.length === 20 ? 'text-emerald-700' : 'text-rose-600'}`} data-testid="deck-count">การ์ด {editing.list.length}/20</span>
          <span className={`font-bold ${units >= CL.DECK_MIN_UNITS ? 'text-emerald-700' : 'text-rose-600'}`} data-testid="deck-units">ยูนิต {units}/{CL.DECK_MIN_UNITS}+</span>
        </div>
        <div className={`text-[12px] ${problems.length ? 'text-rose-600' : 'text-emerald-700'}`} data-testid="deck-problems">{problems.length ? problems.map((p, i) => <div key={i}>• {p}</div>) : '✓ เด็คนี้ใช้ได้'}{msg ? <div>{msg}</div> : null}</div>
      </div>
      {/* leader: card faces, tap to read, set from the card panel */}
      <div>
        <div className="text-[12px] font-semibold mb-1">ผู้นำ (นอกเด็ค) · ตอนนี้: {nm(editing.leader)}</div>
        <div className="flex gap-1.5 overflow-x-auto pb-1" data-testid="deck-leaders">{leaders.map((id) => (
          <div key={id} className="relative shrink-0"><DuelCard id={id} size={68} sel={sel === id} onClick={() => open(id)} testid={`leader-${id}`} />{editing.leader === id && <span className="absolute -top-1 left-1 text-[10px] font-bold bg-amber-300 border border-slate-900 px-1">👑 ใช้อยู่</span>}</div>))}</div>
      </div>
      <div className="md:grid md:grid-cols-[minmax(0,1fr)_340px] md:gap-3">
        <div className="space-y-2 min-w-0">
          {/* the deck as cards */}
          <div>
            <div className="text-[12px] font-semibold mb-1">ในเด็ค · แตะเพื่อดูหรือเอาออก</div>
            <div className="flex flex-wrap gap-1.5 px-inner p-1.5 min-h-[60px]" data-testid="deck-list">{deckIds.length ? deckIds.map((id) => (
              <div key={id} className="relative"><DuelCard id={id} size={56} sel={sel === id} onClick={() => open(id)} testid={`deck-card-${id}`} />{counts[id] > 1 && <span className="absolute bottom-0 right-0 text-[11px] font-bold bg-amber-300 border border-slate-900 px-1">×{counts[id]}</span>}</div>))
              : <span className="text-[12px] text-slate-500 p-2">ยังไม่มีการ์ด แตะการ์ดด้านล่างแล้วกด "ใส่เด็ค"</span>}</div>
          </div>
          {/* filters */}
          <div className="space-y-1">
            <div className="flex gap-1 overflow-x-auto pb-0.5" data-testid="deck-mana-filter">{MANA_CHIPS.map(([k, l]) => <button key={k} type="button" onClick={() => setMana(k)} className={`shrink-0 px-2 min-h-[36px] text-[12px] border border-slate-900 ${mana === k ? 'bg-blue-600 text-white font-bold' : 'bg-white'}`}>{l}</button>)}</div>
            <div className="flex flex-wrap gap-1 text-[12px] items-center">
              <select value={type} onChange={(e) => setType(e.target.value)} className="border border-slate-900 min-h-[36px] px-1" aria-label="ประเภท"><option value="">ทุกประเภท</option>{TYPES.map((x) => <option key={x}>{x}</option>)}</select>
              <select value={rar} onChange={(e) => setRar(e.target.value)} className="border border-slate-900 min-h-[36px] px-1" aria-label="ระดับ"><option value="">ทุกระดับ</option>{CL.RARITIES.map((r) => <option key={r} value={r}>{CL.RARITY_TH[r]}</option>)}</select>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นชื่อ" className="border border-slate-900 px-1.5 min-h-[36px] w-28" />
              <label className="flex items-center gap-1 min-h-[36px]"><input type="checkbox" checked={onlyAdd} onChange={(e) => setOnlyAdd(e.target.checked)} data-testid="deck-only-add" />เฉพาะที่ใส่ได้</label>
            </div>
          </div>
          {/* pool: big cards; a tap opens the card */}
          <div ref={poolRef} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} data-testid="deck-pool">{pool.map((id) => { const n = inDeck(id), blocked = CL.addBlock(editing, d.cards, id); return (
            <div key={id} className="relative justify-self-center">
              <DuelCard id={id} size={size} dim={!!blocked && !n} sel={sel === id} onClick={() => open(id)} testid={`pool-${id}`} />
              <span className="absolute top-0 right-0 text-[11px] font-bold bg-white border border-slate-900 px-1">{n ? <span className="text-blue-700">{n}</span> : 0}/{d.cards[id]}</span>
            </div>) })}{!pool.length && <div className="text-[12px] text-slate-500 p-3">ไม่มีการ์ดตามตัวกรองนี้</div>}</div>
        </div>
        {/* PC: the open card stays beside the pool */}
        <aside className="hidden md:block">
          <div className="sticky top-14 px-inner p-3 max-h-[calc(100vh-72px)] overflow-y-auto" data-testid="deck-side">{detail || <div className="text-[13px] text-slate-500 p-4 text-center">แตะการ์ดเพื่อดูความสามารถ</div>}</div>
        </aside>
      </div>
      {/* phone: bottom sheet */}
      {sheet && detail && <div className="md:hidden fixed inset-0 z-[80] flex flex-col justify-end" data-testid="deck-sheet">
        <div className="absolute inset-0 bg-black/40" onClick={() => setSheet(false)} />
        <div className="relative bg-[#fdf8ec] border-t-2 border-slate-900 max-h-[72vh] overflow-y-auto p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <button type="button" className="absolute right-2 top-2 px-btn !py-1 !px-2 text-[13px]" onClick={() => setSheet(false)} data-testid="deck-sheet-close" aria-label="ปิด">✕</button>
          {detail}
        </div>
      </div>}
      <div className="flex gap-1 sticky bottom-0 bg-[#fdf8ec] py-1">
        <button type="button" className="px-btn ready flex-1 justify-center min-h-[44px] text-[13px]" disabled={problems.length > 0} onClick={async () => { const r = await rpg.duelSaveDeck(editing); if (r?.bad) setMsg(r.bad); else { setMsg(''); setEditing(null) } }} data-testid="deck-save">บันทึกและใช้เด็คนี้</button>
        <button type="button" className="px-btn min-h-[44px] text-[13px]" onClick={() => setEditing(null)}>ยกเลิก</button>
        {editing.id && d.decks.length > 1 && <button type="button" className="px-btn min-h-[44px] text-[13px]" onClick={() => { rpg.duelDeleteDeck(editing.id); setEditing(null) }}>ลบ</button>}
      </div>
      <DeckAdvice list={editing.list} leader={editing.leader} />
    </div>
    </div>, document.body)
}

/** one card, large, with everything needed to decide: cost, stats, full ability, how many you have, add / remove */
function CardDetail({ id, d, editing, inDeck, onAdd, onRemove, onLeader }) {
  const [big, setBig] = useState(false)
  const c = C[id], leader = CL.isLeader(id), block = !leader && CL.addBlock(editing, d.cards, id)
  return (
    <div className="space-y-2" data-testid="deck-detail">
      {big && <CardViewer face={duelFace(c)} onClose={() => setBig(false)} />}
      <div className="flex gap-2 items-start">
        <div className="shrink-0 text-center"><Card3D face={duelFace(c)} width={164} onTap={() => setBig(true)} testid="deck-card3d" /><button type="button" className="px-btn !py-1 text-[12px]" onClick={() => setBig(true)} data-testid="deck-big">ดูใบใหญ่</button></div>
        <div className="flex-1 min-w-0 space-y-1">
          <b className="text-[16px] leading-tight block">{c.name}</b>
          <div className="text-[12px] text-slate-600">{kindTh(c)}{c.tribe ? ` · ${c.tribe}` : ''}{c.region ? ` · ${c.region}` : ''}</div>
          <div className="text-[12px] font-semibold" style={{ color: CL.RARITY_COLOR[c.rarity] }}>{CL.RARITY_TH[c.rarity]}</div>
          <div className="flex gap-1 flex-wrap text-[13px] font-bold">
            <span className="px-1.5 border border-slate-900 bg-blue-600 text-white">มานา {c.mana}</span>
            {c.atk != null && <span className="px-1.5 border border-slate-900 bg-rose-600 text-white">โจมตี {c.atk}</span>}
            {c.hp != null && <span className="px-1.5 border border-slate-900 bg-emerald-600 text-white">HP {c.hp}</span>}
          </div>
        </div>
      </div>
      <div className="px-inner p-2 text-[14px] leading-relaxed whitespace-pre-line" data-testid="deck-detail-rules">{c.rules || 'ไม่มีความสามารถพิเศษ'}</div>
      <div className="text-[13px]">มี <b>{d.cards[id] || 0}</b> ใบ{leader ? '' : <> · ในเด็ค <b className="text-blue-700">{inDeck}</b> ใบ</>}</div>
      {leader ? (
        editing.leader === id ? <div className="text-[13px] font-bold text-emerald-700">👑 ผู้นำของเด็คนี้</div>
          : <button type="button" className="px-btn ready w-full justify-center min-h-[44px] text-[14px]" onClick={onLeader} data-testid="deck-set-leader">👑 ตั้งเป็นผู้นำ</button>
      ) : <>
        <div className="flex gap-1.5">
          <button type="button" className="px-btn ready flex-1 justify-center min-h-[44px] text-[14px]" disabled={!!block} onClick={onAdd} data-testid="deck-add">+ ใส่เด็ค</button>
          <button type="button" className="px-btn flex-1 justify-center min-h-[44px] text-[14px]" disabled={!inDeck} onClick={onRemove} data-testid="deck-remove">− เอาออก</button>
        </div>
        {block && <div className="text-[12px] text-rose-600" data-testid="deck-block">{block}</div>}
      </>}
    </div>
  )
}

/* deck advice: unit count, mana curve, card types, and the preset it is closest to (its play notes) */
function DeckAdvice({ list, leader }) {
  const units = list.filter(CL.isUnit).length, curve = [0, 0, 0, 0, 0, 0], kinds = {}
  for (const id of list) { curve[Math.min(5, Math.max(0, (C[id]?.mana ?? 0) - 1))]++; kinds[C[id]?.type] = (kinds[C[id]?.type] || 0) + 1 }
  const best = Object.values(CL.PRESET).map((p) => [p, p.list.filter((id) => list.includes(id)).length + (p.leader === leader ? 3 : 0)]).sort((a, b) => b[1] - a[1])[0]
  const cheap = curve[0] + curve[1]
  return (
    <div className="px-inner p-1.5 text-[10px] space-y-0.5" data-testid="deck-advice">
      <div>ยูนิต <b className={units < CL.DECK_MIN_UNITS ? 'text-rose-600' : ''}>{units}</b>/{CL.DECK_MIN_UNITS}+ · {Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(' · ')}</div>
      <div className="flex items-end gap-0.5 h-14 overflow-hidden">{curve.map((n, k) => <div key={k} className="flex flex-col items-center w-6"><span className="text-[9px] leading-none">{n}</span><div className="w-4 bg-sky-500 border border-slate-900" style={{ height: Math.min(34, n * 3) }} /><span>{k === 5 ? '6+' : k + 1}</span></div>)}<span className="ml-1 text-slate-500">เส้นมานา</span></div>
      {cheap < 6 && <div className="text-amber-700">การ์ดมานา 1–2 มีน้อย ({cheap}) รอบแรกอาจลงยูนิตไม่ทัน (รอบ 1 มี 3–4 มานา)</div>}
      {best && best[1] >= 8 && <div className="text-slate-600">ใกล้เคียงเด็ค “{best[0].name}”: {best[0].combo} · ระวัง: {best[0].caution}</div>}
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
      {LG.stakesOf(L) && <div className="px-inner p-1.5 text-[12px] font-semibold bg-sky-50" data-testid="league-stakes">{LG.stakesOf(L).line}</div>}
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
  const s = { ...SS.emptyStats(), ...SS.currentStats(d.play) }, [copied, setCopied] = useState(false)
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
  const [tab, setTab] = useState('play'), [autoReact, setAutoReact] = useState(false), [match, setMatch] = useState(null), [err, setErr] = useState('')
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
  const startLesson = async (id) => {
    const live = await rpg.duelBegin({ tutorial: id })
    if (!live) { setErr('เริ่มบทฝึกไม่ได้'); return }
    setErr('')
    const t = CL.TUTORIAL_BY_ID[id]
    setMatch({ live, foe: { name: S.teacher?.name || 'ครู', sprite: S.teacher?.sprite || 'npc_teacher', win: 'เก่งมาก! บทนี้ผ่านแล้ว ลองใช้กับเด็คของตัวเองดูนะ', lose: 'ไม่เป็นไร บทฝึกเล่นซ้ำได้ไม่จำกัด' }, lesson: id, lessonName: t.name, autoReact: false, key: live.id })
  }
  const done = (result, report) => {
    if (match?.tutorial) try { localStorage.setItem(TUT_KEY, '1') } catch { /* ignore */ }
    return rpg.duelFinish(match.live.id, result, report)
  }
  const exit = (res, again) => { if (again && match.lesson) startLesson(match.lesson); else if (again && match.league) startLeague(); else if (again && !(match.visitor && res === 0)) start(match.foeKey, match.visitor); else setMatch(null) }
  if (match) return <><HowTo id="duel" make={duelHowTo} closed /><FbMatch key={match.key} setup={match} onExit={exit} onDone={done} /></>
  if (!d.starter) return <><HowTo id="duel" make={duelHowTo} closed /><StarterPick rpg={rpg} /><div className="mt-2"><Lessons d={d} onStart={startLesson} /></div></>
  const TABS = [['play', '⚔ ดวล'], ['league', '🏆 ลีก'], ['coll', '🃏 คลัง'], ['deck', '📚 เด็ค'], ['shop', '🛒 ร้าน']]
  return (
    <div className="space-y-2" data-testid="duel-lobby">
      <HowTo id="duel" make={duelHowTo} closed />
      <div className="flex items-center gap-2 text-[11px] px-inner p-1.5" data-testid="duel-wallet">
        <b><Coin n={d.coin} /></b><EmoText text={`✨ ผง ${d.dust}`} size={11} /><span className="flex-1" /><span className="text-slate-500">ชนะ {d.stats.w || 0} แพ้ {d.stats.l || 0}{d.stats.d ? ` เสมอ ${d.stats.d}` : ''}</span>
      </div>
      <div className="grid grid-cols-5 gap-1">{TABS.map(([k, l]) => <button key={k} type="button" onClick={() => setTab(k)} data-testid={`duel-tab-${k}`} className={`py-1 text-[11px] border-2 border-slate-900 font-bold ${tab === k ? 'bg-amber-300' : 'bg-white'}`}><EmoText text={l} size={11} /></button>)}</div>
      {err && <div className="text-[11px] text-rose-600">{err}</div>}
      {tab === 'play' && <>
        <Lessons d={d} onStart={startLesson} />
        <Opponents rpg={rpg} d={d} onStart={start} />
        <Stats d={d} />
        <label className="flex items-center gap-1.5 text-[11px]"><input type="checkbox" checked={autoReact} onChange={(e) => setAutoReact(e.target.checked)} data-testid="duel-autoreact" /> ตอบโต้อัตโนมัติ (ไม่ถามทุกครั้ง ใช้ตามการตัดสินแบบบอตพื้นฐาน)</label>
      </>}
      {tab === 'league' && <League rpg={rpg} d={d} onStart={startLeague} />}
      {tab === 'coll' && <Collection rpg={rpg} d={d} />}
      {tab === 'deck' && <Decks rpg={rpg} d={d} />}
      {tab === 'shop' && <Shop rpg={rpg} d={d} />}
    </div>
  )
}
