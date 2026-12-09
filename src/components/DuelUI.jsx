/**
 * Crystal Duel match screen (step 2). Rules + bot: src/lib/duel/model.js (Work's R3 model, 1:1);
 * the turn stepper is src/lib/duel/play.js. Loaded lazily from the activities hub.
 * Cards use the existing card frames (cardf_*) and the art path from the catalogue; new frames/art come from PixelLab later.
 */
import { Fragment, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import CARDS from '../lib/duel/cards.json'
import DECKS from '../lib/duel/decks.json'
import { attackPower, maxHp, manaCurve, card as simCard } from '../lib/duel/model.js'
import { newDuel, options, act, skipFollow, botTurn, botStep, settle, statParts, mulligan as doMulligan, react as doReact, discard as doDiscard, allyPick, dieOf, botStartPick, LEVELS, LANE_TH, ROUNDS, WIN_AT } from '../lib/duel/play.js'
import { BOT } from '../lib/duel/model.js'
import { DUELISTS } from '../lib/duel/npcs.js'
import { speakers } from '../lib/townChat'
import { Actor, Stage, Ink, Float } from './GameScene'
import { HowTo } from './HowTo'
import { EmoText, PxIcon } from './px'
import * as CL from '../lib/duel/collection.js'
import * as LG from '../lib/duel/league.js'
import * as SS from '../lib/duel/stats.js'
import { weekKey } from '../lib/town'
import { todayBkk } from '../lib/bkkDate'
import { sfx } from '../lib/sfx'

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
  ['ก่อนเริ่ม: ทอยเต๋า', ['ทายคี่หรือคู่ แล้วกดทอยเอง · ทายถูก = เราเลือกเล่นก่อนหรือหลัง · ทายผิด = คู่แข่งเลือก · ลำดับสลับกันทุกรอบ', 'จากนั้นแจกไพ่ 5 ใบ อ่านข้อความการ์ดได้ครบ (ⓘ ดูเต็ม) แล้วเลือกใบที่อยากเปลี่ยน']],
  ['บาดเจ็บ และเพื่อนข้าง ๆ', ['บาดเจ็บ = ยูนิตที่ HP ต่ำกว่าเต็ม: เลข ❤ เป็นสีแดงและมีป้าย "เจ็บ" · การ์ดในมือที่ต้องการเป้าบาดเจ็บจะขึ้นป้าย "มีเป้าเจ็บ" เมื่อใช้ได้', 'การ์ดที่ให้ผลกับ "เพื่อนในเลนติดกัน 1 ตัว": ถ้ามีเพื่อนทั้งซ้ายและขวา เกมให้เราแตะเลือกเอง']],
  ['มานาและการ์ด', [`มานาต่อเทิร์น: ${manaCurve.join(' / ')} (เติมใหม่ทุกเทิร์น ไม่สะสม) · เด็ค 20 ใบ เริ่มถือ 5 ใบ แล้วเลือกเปลี่ยนได้ 0–5 ใบครั้งเดียว`,
    'ต้นเทิร์นตั้งแต่รอบ 2 จั่ว 1 ใบ ถ้ามือเหลือน้อยกว่า 3 จั่วจนครบ 3 · ถือได้ไม่เกิน 8 · ตั้งแต่จบรอบ 4 ถ้าคู่แข่งได้แต้มในรอบนั้น เราจั่วเพิ่ม 1',
    'ตัวเลขมุมซ้ายบน = มานา · ⚔ ซ้ายล่าง = พลังโจมตี · ❤ ขวาล่าง = HP · สีขอบ = ความหายาก']],
  ['Phase ในแต่ละรอบ', ['🌅 Start: เติมมานา · จั่ว · ยูนิตเราพร้อมตี', '⚔ Main: เทิร์นของเรา ทำได้หลายอย่างตามมานา แล้วกด "จบเทิร์น" · จากนั้นเป็นเทิร์นคู่แข่ง · แถบไอคอนใต้สนามบอกว่าทำอะไรได้ (เขียว = ได้ · จาง = ไม่ได้ พร้อมเหตุผล) แตะไอคอนให้การ์ดที่ใช้ได้เรืองแสง', '🌇 End: เมื่อทั้งสองฝ่ายจบเทิร์น นับแต้มทีละเลน']],
  ['ในเทิร์นของเรา', ['ลงการ์ด · ยูนิตแต่ละตัวโจมตีได้ 1 ครั้งและย้ายได้ 1 ครั้ง (ย้าย 1 มานา ไปช่องติดกันที่ว่าง) · ใช้ผู้บัญชาการ (ครั้งเดียวต่อเกม) · ยูนิตที่เพิ่งลงตีได้เทิร์นหน้า',
    'การ์ดบางใบให้ทำต่อทันที (คอมโบ) สูงสุด 3 อย่างต่อชุด · ทำต่อหรือ "ข้ามคอมโบ" ก็ได้ แล้วเล่นต่อในเทิร์นได้',
    'แตะการ์ดแล้วเลือกปุ่ม หรือลากไปวางบนช่องที่กะพริบ · แตะค้าง = ดูรายละเอียด · แตะการ์ดใบไหนก็ได้ (ของเรา ของคู่แข่ง เควส ผบ. สนาม สุสาน) เพื่อดูความสามารถ ATK/HP ตอนนี้ และบัฟมาจากใคร']],
  ['การต่อสู้', ['ยูนิตที่พร้อม (✦) โจมตีศัตรูในเลนเดียวกัน ศัตรูสวนกลับทันทีแม้จะตาย',
    'ลดความเสียหายตามลำดับ: เกราะ (ครั้งแรกของรอบ −1) → โล่ 🛡 → การ์ดตอบโต้ → HP',
    'การ์ดตอบโต้: ตอนเทิร์นคู่แข่ง เมื่อยูนิตเราจะโดนดาเมจ จะมีหน้าต่างบอกดาเมจ ให้เลือกใช้หรือ "ไม่ใช้" (เปิดสวิตช์ "ตอบโต้อัตโนมัติ" ได้)',
    'ยูนิตหนึ่งตัวใส่ของได้ 2 ชิ้น (สัตว์เลี้ยงไม่เกิน 1) · ☠ พิษ เสีย 1 HP ตอนจบรอบ · พลังสะสมติดตัวสูงสุด +3']],
  ['กองจั่ว', ['ต้นเทิร์นถ้ากองจั่วเราว่าง = แพ้ (Deck Out) · การ์ดบางใบส่งไพ่หัวกองคู่แข่งลงสุสาน ตั้งแต่รอบ 3 ไม่เกิน 2 ใบต่อรอบ',
    'บางการ์ดให้ดู 5 ใบบนสุดเลือก 1 · ค้นยูนิตเผ่าเดียวกัน · คืนชีพจากสุสาน · สลับเลน']],
  ['ระดับคู่แข่ง', [`${LEVELS[1].name}: ตัดสินใจพลาดบ่อยและไม่ต่อคอมโบ · ${LEVELS[2].name}: บอตตัวเดียวกับที่คุณ Work ใช้วัดสมดุล 42,000 เกม · ${LEVELS[3].name}/${LEVELS[4].name}: ดูกระดานหลังแต่ละทางเลือกก่อนตัดสินใจ และ${LEVELS[4].name}ใช้เด็คที่แรงที่สุด (ผู้มาเยือน)`]],
  ['รางวัล (COIN ใช้ได้กับการ์ดเท่านั้น)', [`ชนะ: ${[1, 2, 3, 4].map((l) => `${LEVELS[l].name} ${CL.COIN_WIN[l]}`).join(' · ')} COIN · เสมอ ${CL.COIN_DRAW} · แพ้ ${CL.COIN_LOSS} · ชนะตาแรกของวัน +${CL.COIN_FIRST_WIN}`,
    `ได้เต็ม ${CL.FULL_MATCHES} ตาแรกของวัน ครึ่งเดียวถึงตาที่ ${CL.MAX_MATCHES} หลังจากนั้นไม่ได้ COIN แต่การ์ดยังดรอป`,
    `ชนะคนในเมือง: ครั้งแรกได้การ์ดที่ดีที่สุดในเด็คเขา · ครั้งต่อไปลุ้นการ์ดจากเด็คเขา ${[1, 2, 3, 4].map((l) => `${LEVELS[l].name} ${Math.round(CL.DROP_CHANCE[l] * 100)}%`).join(' · ')}`,
    `ผู้มาเยือน 1–2 คนต่อวัน (${LEVELS[3].name}หรือ${LEVELS[4].name}) รับหรือไม่รับคำท้าก็ได้ · ชนะแล้วลุ้นการ์ดประจำตัวเขา ${LEVELS[3].name} ${CL.SIG_CHANCE[3] * 100}% · ${LEVELS[4].name} ${CL.SIG_CHANCE[4] * 100}%`]],
  ['ลีกรายสัปดาห์', [`แรงก์ ${LG.RANKS.map((r) => r.name).join(' → ')} · วันละ ${LG.LEAGUE_DAY} ตา ใช้เด็คของเราเอง · ชนะ +${LG.PTS.win} เสมอ +${LG.PTS.draw} แพ้ ${LG.PTS.loss}`,
    `ทุกวันจันทร์สรุปผล: ${LG.RANKS.filter((r) => r.up != null).map((r) => `${r.name} ${r.up} แต้มเลื่อนขึ้น`).join(' · ')} · แต้มต่ำเกินลดแรงก์ (บรอนซ์ไม่ลด)`,
    `รางวัลเมื่อเล่นอย่างน้อย ${LG.REWARD_MIN} ตา: ${LG.RANKS.map((r) => `${r.name} ${r.coin} COIN${r.packs ? `+ซอง ${r.packs}` : ''}`).join(' · ')} · ตำนานได้ฉายา “${LG.RANKS.at(-1).title}”`]],
  ['การ์ดและเด็ค', [`ซอง ${CL.PACK_PRICE} COIN (${CL.PACK_SIZE} ใบ) แยกตามแผนที่/เผ่า/เมือง/ไพ่ยิปซี · เด็คสำเร็จรูป ${CL.PRESET_PRICE.toLocaleString()} COIN · เด็คเริ่มต้นฟรี 1 ชุด`,
    `การ์ดเดียวกันเก็บได้ ${CL.KEEP} ใบ ใบเกินกลายเป็นผงคริสตัล (${Object.entries(CL.DUST).map(([r, v]) => `${CL.RARITY_TH[r]} ${v}`).join(' · ')}) แล้วใช้ผงสร้างใบที่อยากได้`,
    `จัดเด็คเอง: ${DUEL_DECK_TXT}`]],
]

/* ---------------- one card (hand / detail) ---------------- */
export function DuelCard({ id, size = 72, dim = false, sel = false, onClick, testid, live, as = 'button' }) {
  const c = C[id]; if (!c) return null
  const h = Math.round(size * 4 / 3), f = Math.max(12, size / 6.5), rar = RAR[c.rarity]
  const wide = WIDE.test(c.art), Tag = as
  // live = { atk, hp, up, hurt } shows the unit's current numbers (green = buffed, amber = damaged)
  const atk = live ? live.atk : c.atk, hp = live ? live.hp : c.hp
  return (
    <Tag type={as === 'button' ? 'button' : undefined} onClick={onClick} data-testid={testid} className={`relative shrink-0 select-none transition block ${sel ? '-translate-y-2' : ''}`}
      style={{ width: size, height: h, filter: dim ? 'grayscale(.8) brightness(.7)' : undefined, outline: sel ? '2px solid #fbbf24' : undefined }}>
      <div className="absolute overflow-hidden" style={{ left: '6.5%', right: '7%', top: '10%', bottom: '31%', background: '#334155' }}>
        {SHEET.test(c.art) ? <Art src={c.art} className="absolute bottom-0 left-1/2 -translate-x-1/2 h-full" /> : <Art src={c.art} fit={wide ? 'cover' : 'contain'} className="absolute inset-0 w-full h-full" style={{ objectPosition: 'center bottom' }} />}
      </div>
      <img src={`./sprites/cardf_${frameOf(c)}.png`} alt="" className="absolute inset-0 w-full h-full pointer-events-none" style={PX} />
      <span className="absolute font-black text-white grid place-items-center border border-slate-900" style={{ left: 1, top: 1, width: f * 1.6, height: f * 1.6, fontSize: f, borderRadius: '50%', background: '#2563eb', textShadow: '1px 1px 0 #000' }}>{c.mana}</span>
      <span className="absolute" style={{ right: 3, top: 3, width: f * 0.8, height: f * 0.8, background: rar?.color, border: '1px solid #0f172a', transform: 'rotate(45deg)' }} title={rar?.nameTh} />
      <div className="absolute left-[8%] right-[9%] text-center truncate font-semibold leading-none" style={{ top: '72%', fontSize: Math.max(10, size / 8.5), color: '#fdf4e3', padding: '2px 3px', backgroundImage: 'url(./sprites/card_plate.png)', backgroundSize: '100% 100%', ...PX }}>{c.name}</div>
      {atk != null && <span className={`absolute font-black text-white px-0.5 border leading-tight ${live?.up ? 'bg-lime-500 border-lime-200 text-lime-950' : live?.down ? 'bg-slate-500 border-slate-900' : 'bg-rose-600 border-slate-900'}`} style={{ left: 1, bottom: '29%', fontSize: f }}><EmoText text={`⚔${atk}`} size={f} /></span>}
      {hp != null && <span className={`absolute font-black text-white px-0.5 border leading-tight ${live?.hurt ? 'bg-red-700 border-red-200 duel-hurt' : live?.hpUp ? 'bg-lime-500 border-lime-200 text-lime-950' : 'bg-emerald-600 border-slate-900'}`} style={{ right: 1, bottom: '29%', fontSize: f }}><EmoText text={`❤${hp}`} size={f} /></span>}
      <span className="absolute inset-x-0 text-center text-amber-100 font-bold leading-none" style={{ bottom: '3%', fontSize: Math.max(9, size / 11), textShadow: '1px 1px 0 #000' }}>{c.type}</span>
    </Tag>
  )
}

/* ---------------- labels ---------------- */
/** which side a card option's lane points at (damage/freeze cards aim at the enemy) */
const ENEMY_T = /enemy|Enemy/
const AT_ENEMY = new Set(['breakGear', 'bounceGear', 'bounceTarot', 'slimeFreeze', 'poisonGrave'])
export function aimSide(o) {
  const c = simCard(o.id)
  if (!c || o.i == null) return null
  if (ENEMY_T.test(c.spec?.target || '') || /^(hit|hawk|meteor)/.test(c.ability || '') || AT_ENEMY.has(c.ability)) return 1
  return 0
}
function optLabel(o, g) {
  if (o.kind === 'pass') return 'จบเทิร์น'
  if (o.kind === 'ninjaRetreat') return `ถอนนินจาเลน${LANE_TH[o.i]}กลับมือ (ฟรี)`
  if (o.kind === 'ninjaSwap') return `สลับนินจาเป็น ${nm(o.id)} (${o.cost} มานา)`
  if (o.kind === 'attack') return `⚔ โจมตีเลน${LANE_TH[o.i]}`
  if (o.kind === 'move') return `↔ ย้าย ${LANE_TH[o.i]} → ${LANE_TH[o.j]}${o.cost ? ` (${o.cost} มานา)` : ' (ฟรี)'}`
  const c = C[o.id], bits = []
  const at = o.i != null && g ? g.p[aimSide(o) ?? 0].board[o.i] : null
  if (o.i != null) bits.push(c.type === 'ยูนิต' ? `ลงเลน${LANE_TH[o.i]}` : at ? `→ ${nm(at.id)}${aimSide(o) ? ' (ศัตรู)' : ''} เลน${LANE_TH[o.i]}` : `เลน${LANE_TH[o.i]}`)
  if (o.j != null) bits.push(`ย้ายไป${LANE_TH[o.j]}`)
  const ab = simCard(o.id)?.ability
  if (o.mode === 'archive') bits.push('คืนไพ่ล่าสุดจากสุสานใต้กอง (สูงสุด 4)')
  else if (o.mode === 'strip') bits.push('ให้คู่แข่งทิ้ง 1 ใบ')
  else if (o.mode === 'quest') bits.push('เร่งภารกิจ +2')
  else if (o.mode === 'cycle') bits.push(`ทิ้ง ${nm(o.from)} แล้วจั่ว`)
  else if (o.mode === 'recycle') bits.push(`วาง ${nm(o.from)} ใต้กอง`)
  else if (o.from) bits.push(`${{ divine: 'หยิบ', searchKin: 'ค้น', rise: 'คืนชีพ', reviveCenter: 'คืนชีพ', deployAlly: 'ลงจากมือ', recall2: 'เรียกกลับมือ' }[ab] || 'เลือก'} ${nm(o.from)}`)
  else if (ab === 'quest2') bits.push('เร่งภารกิจ +2')
  return `${bits.join(' · ') || 'ใช้เลย'} (${o.cost} มานา)`
}
function logLine(e, foeName) {
  const who = e.side === 0 ? 'เรา' : foeName
  if (e.type === 'round') return `— รอบ ${e.round} —`
  if (e.type === 'turn') return `เทิร์น${who}${e.drawn ? ` · จั่ว ${e.drawn}` : ''}`
  if (e.type === 'turnEnd') return `${who}จบเทิร์น`
  if (e.type === 'react') return e.id ? `${who}ตอบโต้ด้วย ${nm(e.id)}` : `${who}ไม่ใช้ตอบโต้`
  if (e.type === 'comeback') return `${who}จั่วเพิ่ม 1 (ตามหลัง)`
  if (e.type === 'setup') return `เปลี่ยนการ์ดเริ่ม: เรา ${e.mulligans[0]} · ${foeName} ${e.mulligans[1]}`
  if (e.type === 'score') return e.round > 1 ? `จบรอบ ${e.round}: เรา +${e.got[0]} · ${foeName} +${e.got[1]} (รวม ${e.score[0]}–${e.score[1]})` : `จบรอบ 1 (รอบแรกยังไม่นับแต้ม)`
  if (e.type === 'end') return e.reason === 'deck_out' ? (e.winner === -1 ? 'เสมอ (กองจั่วหมดทั้งคู่)' : e.winner === 0 ? `${foeName}กองจั่วหมด เราชนะ!` : 'กองจั่วเราหมด แพ้') : e.winner === -1 ? `เสมอ ${e.score[0]}–${e.score[1]}` : e.winner === 0 ? `เราชนะ ${e.score[0]}–${e.score[1]}!` : `${foeName}ชนะ ${e.score[1]}–${e.score[0]}`
  const a = e.a, combo = e.step ? ' (คอมโบ)' : ''
  if (a.kind === 'pass') return `${who}จบเทิร์น`
  if (a.kind === 'ninjaRetreat') return `${who}ถอนนินจากลับมือ`
  if (a.kind === 'ninjaSwap') return `${who}สลับนินจาเป็น ${nm(a.id)}`
  if (a.kind === 'attack') return `${who}โจมตีเลน${LANE_TH[a.i]}${combo}`
  if (a.kind === 'move') return `${who}ย้ายยูนิต ${LANE_TH[a.i]} → ${LANE_TH[a.j]}${combo}`
  return `${who}ใช้ ${nm(a.id)}${a.i != null ? ` เลน${LANE_TH[a.i]}` : ''}${combo}`
}

/* ---------------- phases and "what can I do this turn" ---------------- */
// R5.1 (Work's model): each side plays one full turn per round (any number of actions, then "end turn");
// after both turns the round ends and the lanes score. Start (draw, mana, units ready) → Main (my turn / their turn) → End.
const PHASES = [{ k: 'start', ic: 'em_dawn', t: 'Start' }, { k: 'main', ic: 'Swords', t: 'Main' }, { k: 'end', ic: 'em_dusk', t: 'End' }]
const KIND_OF = (id, leader) => (id === leader ? 'leader' : C[id]?.type === 'ยูนิต' ? 'unit' : simCard(id)?.type === 'reaction' ? 'react' : 'spell')
const RIGHTS = [
  { k: 'unit', ic: 'em_card', t: 'ลงยูนิต' },
  { k: 'spell', ic: 'Sparkles', t: 'เวท/ไอเทม' },
  { k: 'attack', ic: 'sk_slash', t: 'โจมตี' },
  { k: 'move', ic: 'ArrowLeftRight', t: 'ย้าย' },
  { k: 'leader', ic: 'em_crown', t: 'ผบ.' },
  { k: 'react', ic: 'sk_shield', t: 'ตอบโต้' },
]
const costNow = (p, id) => { const c = simCard(id)?.cost ?? 0; return c > 0 && p.discount ? Math.max(1, c - p.discount) : c }
/** one entry per kind of action: how many options there are now, or why none */
function rightsOf(g, opts) {
  const me = g.p[0], hand = me.hand
  const cardOpts = (k) => opts.filter((o) => o.kind === 'card' && KIND_OF(o.id, me.leader) === k)
  const whyCards = (k) => {
    const have = hand.filter((id) => KIND_OF(id, me.leader) === k)
    if (!have.length) return 'ไม่มีในมือ'
    if (have.every((id) => costNow(me, id) > me.mana)) return '💧ไม่พอ'
    if (k === 'unit' && me.board.every(Boolean)) return 'ช่องเต็ม'
    return 'ไม่มีเป้า'
  }
  return RIGHTS.map((r) => {
    if (r.k === 'unit' || r.k === 'spell') { const o = cardOpts(r.k); return { ...r, n: new Set(o.map((x) => x.id)).size, why: o.length ? '' : whyCards(r.k) } }
    if (r.k === 'attack' || r.k === 'move') { const o = opts.filter((x) => x.kind === r.k); return { ...r, n: new Set(o.map((x) => x.i)).size, why: o.length ? '' : !me.board.some(Boolean) ? 'ไม่มียูนิต' : r.k === 'attack' ? (me.board.some((x) => x?.attacked) ? 'ตีแล้ว' : 'ยังไม่พร้อม') : '💧/ใช้แล้ว' } }
    if (r.k === 'leader') { const o = cardOpts('leader'); return { ...r, n: o.length ? 1 : 0, why: o.length ? '' : me.leaderUsed ? 'ใช้แล้ว' : costNow(me, me.leader) > me.mana ? '💧ไม่พอ' : 'ยังไม่ได้' } }
    const n = hand.filter((id) => KIND_OF(id, me.leader) === 'react').length // reactions are used in the enemy's turn (a window asks)
    return { ...r, n, auto: true, why: n ? '' : 'ไม่มีในมือ' }
  })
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

/* ---------------- the match: a 16:9 card table (owner 8 Dec 2026) ----------------
 * Layout is drawn in a fixed 960×540 stage and scaled to the screen. Board art: PixelLab duel_board / duel_cardback /
 * duel_grave / duel_mana. On a touch phone held upright the table waits for a landscape turn. Cards can be tapped
 * (then pick an option) or dragged onto a lit slot. */
const SW = 960, SH = 540
const LANE_X = (i) => 262 + i * 150, SLOT_W = 140, SLOT_H = 108
const SLOT_Y = [278, 126] // side 0 (me) / side 1 (foe)
const LANE_Y = 240
const DECK = [{ x: 742, y: 312 }, { x: 742, y: 128 }] // card-back piles
const GRAVE = [{ x: 790, y: 330 }, { x: 790, y: 146 }]
const slotCenter = (s, i) => ({ x: LANE_X(i) + SLOT_W / 2, y: SLOT_Y[s] + SLOT_H / 2 })
const slotAt = (x, y) => { for (const s of [0, 1]) for (const i of [0, 1, 2]) if (x >= LANE_X(i) && x <= LANE_X(i) + SLOT_W && y >= SLOT_Y[s] && y <= SLOT_Y[s] + SLOT_H) return { s, i }; return null }
const HAND_W = 76, HAND_H = Math.round(76 * 4 / 3)
function handPos(k, n) {
  const mid = (n - 1) / 2, gap = Math.min(64, 520 / Math.max(1, n)), d = k - mid
  return { x: 480 + d * gap - HAND_W / 2, y: 432 + d * d * 2.2, r: d * 5 }
}
function foeHandPos(k, n) {
  const mid = (n - 1) / 2, gap = Math.min(30, 240 / Math.max(1, n)), d = k - mid
  return { x: 480 + d * gap - 20, y: -22 - d * d * 1.2, r: -d * 5 }
}
const BURN = ['เวท', 'ทรัพยากร', 'ตอบโต้'] // cards that go to the grave right after use

function useStageScale() {
  const get = () => ({ k: Math.min(window.innerWidth / SW, window.innerHeight / SH), portrait: window.innerHeight > window.innerWidth, touch: !!window.matchMedia?.('(pointer: coarse)').matches })
  const [v, setV] = useState(get)
  useEffect(() => { const on = () => setV(get()); window.addEventListener('resize', on); window.addEventListener('orientationchange', on); return () => { window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on) } }, [])
  return v
}

function Pile({ x, y, n, label, testid }) {
  return (
    <div className="absolute" style={{ left: x, top: y, width: 46 }} data-testid={testid} title={`${label} ${n} ใบ`}>
      {Array.from({ length: Math.min(4, Math.ceil(n / 5)) }, (_, k) => <img key={k} src="./sprites/duel_cardback.png" alt="" className="absolute" style={{ ...PX, width: 46, height: 61, left: k * 1.5, top: -k * 1.5 }} />)}
      {!n && <div className="absolute border-2 border-dashed border-amber-200/40 rounded" style={{ width: 46, height: 61 }} />}
      <div className="absolute text-center w-full" style={{ top: 63 }}><Ink className="text-[14px] leading-none whitespace-nowrap">{label} {n}</Ink></div>
    </div>
  )
}
function GraveIcon({ x, y, n, top, onClick, testid }) {
  return (
    <button type="button" onClick={onClick} className="absolute flex flex-col items-center" style={{ left: x, top: y, width: 44 }} data-testid={testid} title="สุสาน (แตะเพื่อดู)">
      <img src="./sprites/duel_grave.png" alt="" style={{ ...PX, width: 40, height: 40 }} />
      <Ink className="text-[14px] leading-none whitespace-nowrap">สุสาน {n}</Ink>
    </button>
  )
}

function BoardUnit({ g, side, lane, hot, picked, glow, onClick, onPointerDown, floats, fx }) {
  const p = g.p[side], x = p.board[lane]
  const lunge = fx?.lunge && fx.lunge.s === side && fx.lunge.i === lane, hit = fx?.lunge && fx.lunge.s !== side && fx.lunge.i === lane
  const sp = x ? statParts(g, side, lane) : null
  return (
    <button type="button" onClick={onClick} onPointerDown={onPointerDown} data-testid={`slot-${side}-${lane}`}
      className={`absolute rounded-md border-2 ${glow ? 'duel-glow-box' : ''} ${hot ? 'border-amber-300 bg-amber-300/25 duel-hot' : picked ? 'border-amber-400 bg-amber-200/20' : x ? 'border-black/25 bg-black/10' : 'border-dashed border-white/25 bg-black/10'}`}
      style={{ left: LANE_X(lane), top: SLOT_Y[side], width: SLOT_W, height: SLOT_H, touchAction: 'none' }}>
      {!x && <span className="absolute inset-0 grid place-items-center pointer-events-none"><span className="rounded-full border-2 border-dashed" style={{ width: 54, height: 54, borderColor: side ? 'rgba(251,113,133,.35)' : 'rgba(110,231,183,.35)' }} /></span>}
      {x && (
        <div key={`${x.id}-${lane}`} className={`absolute inset-0 duel-enter ${lunge ? (side ? 'duel-lunge-down' : 'duel-lunge-up') : ''} ${hit ? 'anim-shake' : ''}`} style={{ '--from': side ? '-60px' : '60px' }}>
          <div className="absolute left-1/2 -translate-x-1/2" style={{ top: 1, filter: sp.frozen ? 'hue-rotate(160deg) saturate(1.4)' : undefined }}>
            <DuelCard id={x.id} size={76} as="div" live={{ atk: sp.atkTotal, hp: sp.hpNow, up: sp.atkTotal > C[x.id].atk, down: sp.atkTotal < C[x.id].atk, hurt: sp.hpNow < sp.hpMax, hpUp: sp.hpMax > C[x.id].hp && sp.hpNow >= sp.hpMax }} />
          </div>
          {/* status chips beside the card */}
          <div className="absolute left-0.5 top-1 flex flex-col gap-0.5 items-start">
            {sp.ready && side === 0 && <span className="text-amber-300 text-[18px] leading-none" style={{ textShadow: '1px 1px 0 #000' }} title="พร้อมโจมตี">✦</span>}
            {sp.attacked && side === 0 && <span className="text-[11px] font-black bg-slate-300 px-0.5 border border-slate-900 rounded" title="ตีไปแล้วเทิร์นนี้">✓⚔</span>}
            {sp.shield > 0 && <span className="text-[12px] font-black bg-sky-200 px-0.5 border border-slate-900 rounded"><EmoText text={`🛡${sp.shield}`} size={12} /></span>}
            {sp.frozen && <span title="ถูกตรึง (ย้ายไม่ได้)"><EmoText text="❄" size={14} /></span>}
            {sp.hpNow < sp.hpMax && <span className="text-[11px] font-black bg-rose-600 text-white px-0.5 border border-slate-900 rounded" title="บาดเจ็บ: HP ต่ำกว่าเต็ม" data-testid={`hurt-${side}-${lane}`}>เจ็บ</span>}
            {sp.poison > 0 && <span className="text-[11px] font-black bg-violet-300 px-0.5 border border-slate-900 rounded" title="พิษ: เสีย 1 HP ตอนจบรอบ">☠{sp.poison}</span>}
            {sp.atkTotal !== C[x.id].atk && <span className={`text-[12px] font-black px-0.5 rounded border border-slate-900 ${sp.atkTotal > C[x.id].atk ? 'bg-lime-300' : 'bg-slate-300'}`}>{sp.atkTotal > C[x.id].atk ? '+' : ''}{sp.atkTotal - C[x.id].atk}⚔</span>}
          </div>
          {sp.gear.length > 0 && <div className="absolute right-0.5 top-1 flex flex-col gap-0.5">{sp.gear.map((id) => <Art key={id} src={C[id]?.art} title={`ติด: ${nm(id)}`} className="w-7 h-7 bg-amber-100 border border-slate-900 rounded" />)}</div>}
        </div>)}
      {x && hit && <div key={`slash-${fx.lunge.n}`} className="absolute inset-0 grid place-items-center pointer-events-none" style={{ zIndex: 5 }}><PxIcon name="sk_slash" size={72} className="duel-slash" /></div>}
      {floats.map((f) => <Float key={f.k} text={f.t} color={f.c} style={{ position: 'absolute', left: '50%', top: 18, transform: 'translateX(-50%)', fontSize: 18 }} />)}
    </button>
  )
}

/* ---------------- card detail popup: any card on the table (both sides), in hand, commander, quest, field, item, grave ---------------- */
const KIND_TH = { round: 'บัฟรอบนี้', stack: 'พลังสะสม (ติดตัว สูงสุด +3)', item: 'ของที่ใส่', self: 'ความสามารถตัวเอง', ally: 'เพื่อนเผ่าเดียวกัน', field: 'สนาม', perm: 'เพิ่มถาวร' }
function PartRow({ z, unit }) {
  const base = z.kind === 'base'
  return (
    <div className={`flex items-center gap-1 text-[13px] ${base ? 'text-slate-700' : z.n > 0 ? 'text-lime-800' : 'text-rose-700'}`}>
      <span className={`font-black w-7 text-right ${base ? '' : 'bg-lime-100 rounded'}`}>{base ? z.n : `${z.n > 0 ? '+' : ''}${z.n}`}</span>
      <span>{base ? `ค่าพื้นฐานของ${nm(unit)}` : `${KIND_TH[z.kind] || ''}${z.from ? ` จาก “${nm(z.from)}”` : ' (ไม่ทราบที่มา)'}`}</span>
    </div>)
}
function DetailBox({ g, d, onClose, onOpen, actions, foeName, z = 88 }) {
  // d = { id, s?, i? (a unit on the table), what: 'unit'|'hand'|'leader'|'quest'|'field'|'item'|'grave' }
  const downOn = useRef(false)
  const c = C[d.id]; if (!c) return null
  const owner = d.s == null ? '' : d.s === 0 ? 'ของเรา' : `ของ${foeName}`
  const sp = d.what === 'unit' ? statParts(g, d.s, d.i) : null
  const P = d.s != null ? g.p[d.s] : null
  return (
    <div className="absolute inset-0 bg-black/55 grid place-items-center duel-fade" style={{ zIndex: z }} data-testid="card-detail"
      onPointerDown={(e) => { downOn.current = e.target === e.currentTarget }} onClick={(e) => { if (e.target === e.currentTarget && downOn.current) onClose(); downOn.current = false }}>
      <div className="relative bg-amber-50 border-2 border-slate-900 rounded-lg shadow-xl p-3 flex gap-3 duel-pop" style={{ width: 640, maxHeight: 470 }} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="absolute right-2 top-1.5 text-[18px] leading-none text-slate-700" onClick={onClose} data-testid="detail-close" aria-label="ปิด">✕</button>
        <div className="shrink-0 flex flex-col items-center gap-1">
          <DuelCard id={d.id} size={180} as="div" live={sp ? { atk: sp.atkTotal, hp: sp.hpNow, up: sp.atkTotal > c.atk, down: sp.atkTotal < c.atk, hurt: sp.hpNow < sp.hpMax, hpUp: sp.hpMax > c.hp } : undefined} />
          {owner && <span className="text-[12px] text-slate-500">{owner}{d.what === 'unit' ? ` · เลน${LANE_TH[d.i]}` : ''}</span>}
        </div>
        <div className="flex-1 min-w-0 overflow-y-auto pr-1 space-y-1.5" style={{ maxHeight: 440 }}>
          <div><b className="text-[18px]">{c.name}</b><div className="text-[13px] text-slate-600">{c.type}{c.tribe ? ` · เผ่า${c.tribe}` : ''}{c.region ? ` · ${c.region}` : ''} · <span style={{ color: RAR[c.rarity]?.color }}>{RAR[c.rarity]?.nameTh}</span> · มานา {c.mana}</div></div>
          <div className="text-[14px] bg-white border border-amber-700/40 rounded p-1.5">{c.rules || '—'}</div>
          {/บาดเจ็บ/.test(c.rules || '') && <div className="text-[13px] bg-rose-50 border border-rose-300 rounded p-1.5" data-testid="detail-injured"><b className="text-rose-700">บาดเจ็บ</b> = ยูนิตที่ HP ต่ำกว่าเต็ม · บนสนามเลข ❤ เป็นสีแดงและมีป้าย <span className="bg-rose-600 text-white px-1 rounded font-bold">เจ็บ</span></div>}
          {sp && <>
            <div className="bg-white border border-slate-300 rounded p-1.5" data-testid="detail-atk">
              <div className="text-[14px] font-bold"><EmoText text={`⚔ พลังโจมตีตอนนี้ ${sp.atkTotal}`} size={14} /></div>
              {sp.atk.map((z, k) => <PartRow key={k} z={z} unit={d.id} />)}
            </div>
            <div className="bg-white border border-slate-300 rounded p-1.5" data-testid="detail-hp">
              <div className="text-[14px] font-bold"><EmoText text={`❤ HP ${sp.hpNow}/${sp.hpMax}${sp.hpNow < sp.hpMax ? ` (เสียไป ${sp.hpMax - sp.hpNow})` : ''}`} size={14} /></div>
              {sp.hp.map((z, k) => <PartRow key={k} z={z} unit={d.id} />)}
              {sp.shield > 0 && <div className="text-[13px] text-sky-800"><EmoText text={`🛡 โล่ ${sp.shield} (กันความเสียหายครั้งถัดไป หมดตอนจบรอบ)${sp.shieldParts.length ? ` จาก ${sp.shieldParts.map((z) => `“${nm(z.from)}”`).join(', ')}` : ''}`} size={13} /></div>}
              <div className="text-[14px] text-slate-600">{sp.attacked ? '✓ ตีไปแล้วเทิร์นนี้' : sp.ready ? '✦ พร้อมโจมตี' : 'ยังโจมตีไม่ได้ (เพิ่งลงสนาม)'}{sp.moved ? ' · ย้ายแล้วเทิร์นนี้' : ''}{sp.frozen ? ' · ❄ ถูกตรึง ย้ายไม่ได้' : ''}{sp.poison ? ` · ☠ พิษ ${sp.poison} (เสีย 1 HP ตอนจบรอบ)` : ''}</div>
            </div>
            {sp.gear.map((gid) => <button key={gid} type="button" className="w-full flex items-center gap-2 bg-white border border-slate-300 rounded p-1.5 text-left" onClick={() => onOpen({ id: gid, what: 'item', s: d.s })} data-testid="detail-item">
              <DuelCard id={gid} size={44} as="div" /><span className="text-[14px]"><b>ใส่อยู่: {nm(gid)}</b><span className="block text-slate-600 line-clamp-2">{C[gid]?.rules}</span><span className="text-amber-700">แตะเพื่อดูการ์ดนี้</span></span></button>)}
            {sp.gear.length < 2 && <div className="text-[13px] text-slate-500">ช่องของที่ใส่ {sp.gear.length}/2 (สัตว์เลี้ยงไม่เกิน 1)</div>}
          </>}
          {d.what === 'quest' && P?.quest && <div className="text-[14px] bg-white border border-slate-300 rounded p-1.5">ความคืบหน้า {P.quest.progress ?? 0}/{simCard(d.id)?.spec?.n ?? 2} · ทำครบแล้วการ์ดเควสลงสุสานและได้รางวัลตามข้อความด้านบน</div>}
          {d.what === 'leader' && P && <div className="text-[14px] bg-white border border-slate-300 rounded p-1.5">ผู้บัญชาการอยู่นอกเด็ค ใช้ได้ครั้งเดียวต่อเกม · {P.leaderUsed ? 'ใช้ไปแล้ว' : 'ยังไม่ได้ใช้'}</div>}
          {d.what === 'field' && P?.field && <div className="text-[14px] bg-white border border-slate-300 rounded p-1.5">สนามของฝั่ง{d.s === 0 ? 'เรา' : foeName} อยู่ที่เลน{LANE_TH[P.field.lane]} · แต่ละฝั่งมีสนามได้ 1 ใบ ลงใบใหม่จะแทนใบเดิม</div>}
          {actions}
          <button type="button" className="px-btn w-full justify-center !py-1 text-[14px]" onClick={onClose}>ปิด</button>
        </div>
      </div>
    </div>
  )
}

/* ---------------- mulligan: the 5 opening cards dealt one by one, full text readable, pick any to swap once ---------------- */
function Mulligan({ g, setup, onExit, onDone }) {
  const [marked, setMarked] = useState(() => new Set())
  const [detail, setDetail] = useState(null)
  const hand = g.need.hand, foe = setup.foe
  const toggle = (k) => setMarked((m) => { const n = new Set(m); if (n.has(k)) n.delete(k); else n.add(k); return n })
  const go = (idx) => { doMulligan(g, idx); onDone() }
  return createPortal(
    <div className="fixed inset-0 z-[95] flex flex-col items-center justify-center gap-2 p-2 select-none overflow-y-auto" style={{ background: 'radial-gradient(circle at 50% 40%, #3b1f5c, #140b1c 70%)' }} data-testid="duel-mulligan">
      <div className="text-center text-white">
        <div className="text-[20px] font-black flex items-center gap-2 justify-center"><Actor who={foe.sprite} size={34} face="left" />ไพ่เปิดมือ 5 ใบ · เลือกใบที่อยากเปลี่ยน</div>
        <div className="text-[13px] text-white/75">แตะการ์ด = ทำเครื่องหมายเปลี่ยน · ⓘ = ดูรายละเอียดเต็ม · เปลี่ยนได้ 0–5 ใบ ครั้งเดียว</div>
      </div>
      <div className="flex flex-wrap gap-2 justify-center">
        {hand.map((id, k) => { const c = C[id], on = marked.has(k); return (
          <div key={k} className="duel-deal flex flex-col items-center" style={{ animationDelay: `${k * 0.2}s`, width: 150 }}>
            <button type="button" onClick={() => toggle(k)} className={`relative transition ${on ? 'translate-y-2 opacity-60' : ''}`} data-testid={`mull-${k}`} data-on={on ? 1 : 0}>
              <DuelCard id={id} size={120} as="div" />
              {on && <span className="absolute inset-0 grid place-items-center text-[64px] font-black text-rose-500 duel-pop" style={{ textShadow: '3px 3px 0 #000' }}>✕</span>}
            </button>
            <div className={`mt-1 w-full rounded border-2 p-1 text-[12px] leading-snug ${on ? 'bg-rose-100 border-rose-500' : 'bg-amber-50 border-slate-900'}`} data-testid={`mull-text-${k}`}>
              <div className="flex items-start gap-1"><b className="flex-1 text-[12px]">{c?.name}</b><button type="button" className="text-[13px] leading-none px-1 bg-sky-200 border border-slate-900 rounded" onClick={() => setDetail({ id, what: 'hand' })} data-testid={`mull-info-${k}`} aria-label="รายละเอียด">ⓘ</button></div>
              <div className="text-slate-600 text-[11px]">{c?.type}{c?.tribe ? ` · ${c.tribe}` : ''}</div>
              <div className="max-h-[96px] overflow-y-auto">{c?.rules || '—'}</div>
            </div>
          </div>) })}
      </div>
      <div className="flex flex-wrap gap-2 justify-center duel-fade" style={{ animationDelay: '1.1s' }}>
        <button type="button" className="px-btn ready text-[16px] !px-5" onClick={() => go([...marked])} data-testid="mull-go">{marked.size ? `เปลี่ยน ${marked.size} ใบ` : 'เก็บไว้ทั้งหมด'}</button>
        <button type="button" className="px-btn text-[15px]" onClick={() => go([0, 1, 2, 3, 4])} data-testid="mull-all">เปลี่ยนทั้งหมด</button>
        <button type="button" className="px-btn text-[13px]" onClick={() => onExit(null, false)}>กลับ (ไม่นับผล)</button>
      </div>
      {detail && <div className="fixed inset-0" style={{ zIndex: 2 }}><DetailBox g={g} d={detail} foeName={foe.name} onClose={() => setDetail(null)} onOpen={setDetail} /></div>}
    </div>, document.body)
}

/* ---------------- dice before the match: guess odd/even, roll it yourself; right = you pick first or second ---------------- */
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
function DieFace({ n, size = 96, className = '' }) {
  return (
    <div className={`grid grid-cols-3 grid-rows-3 bg-white border-4 border-slate-900 rounded-xl shadow-[4px_4px_0_#0f172a] ${className}`} style={{ width: size, height: size, padding: size * 0.1 }} data-testid="die" data-n={n}>
      {Array.from({ length: 9 }, (_, k) => <span key={k} className="grid place-items-center">{PIPS[n]?.includes(k) && <span className="rounded-full" style={{ width: size * 0.17, height: size * 0.17, background: n === 1 ? '#dc2626' : '#0f172a' }} />}</span>)}
    </div>)
}
function DiceRoll({ setup, seed, onStart, onExit }) {
  const [guess, setGuess] = useState(null) // 'odd' | 'even'
  const [phase, setPhase] = useState('guess') // guess → roll → done
  const [face, setFace] = useState(1)
  const die = dieOf(seed), right = guess && (die % 2 === 1) === (guess === 'odd'), foe = setup.foe
  const botPick = botStartPick(seed)
  useEffect(() => {
    if (phase !== 'roll') return
    let k = 0
    const t = setInterval(() => { k++; setFace(1 + ((k * 5 + die) % 6)); if (k >= 12) { clearInterval(t); setFace(die); setPhase('done'); sfx(right ? 'coin' : 'hit') } }, 100)
    return () => clearInterval(t)
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(
    <div className="fixed inset-0 z-[95] flex flex-col items-center justify-center gap-4 p-3 select-none text-white" style={{ background: 'radial-gradient(circle at 50% 45%, #1e3a5f, #0b1220 70%)' }} data-testid="duel-dice">
      <div className="text-[20px] font-black flex items-center gap-2"><Actor who="hero" size={36} />ทอยเต๋าเลือกคนเริ่ม<Actor who={foe.sprite} size={36} face="left" /></div>
      <div className="h-[130px] grid place-items-center">
        <div key={phase} className={phase === 'roll' ? 'duel-die-roll' : phase === 'done' ? 'duel-die-land' : ''}><DieFace n={phase === 'guess' ? 6 : face} /></div>
      </div>
      {phase === 'guess' && <>
        <div className="text-[15px]">ทายก่อนทอย: หน้าเต๋าจะออก <b>คี่</b> หรือ <b>คู่</b>? ทายถูก = เราเลือกเล่นก่อน/หลัง</div>
        <div className="flex gap-2">
          {[['odd', 'คี่ (1 3 5)'], ['even', 'คู่ (2 4 6)']].map(([k, t]) => <button key={k} type="button" className={`px-btn text-[16px] !px-5 ${guess === k ? 'ready' : ''}`} onClick={() => setGuess(k)} data-testid={`dice-${k}`}>{t}</button>)}
        </div>
        <button type="button" className="px-btn ready text-[18px] !px-8" disabled={!guess} onClick={() => setPhase('roll')} data-testid="dice-roll">🎲 ทอย!</button>
      </>}
      {phase === 'roll' && <div className="text-[16px] text-white/80">กำลังกลิ้ง...</div>}
      {phase === 'done' && <div className="flex flex-col items-center gap-2 duel-pop" data-testid="dice-result" data-right={right ? 1 : 0}>
        <div className="text-[18px] font-black">ออก {die} ({die % 2 ? 'คี่' : 'คู่'}) · {right ? 'ทายถูก! เลือกได้เลย' : `ทายผิด · ${foe.name} เลือก`}</div>
        {right ? <div className="flex gap-2">
          <button type="button" className="px-btn ready text-[16px] !px-5" onClick={() => onStart(0)} data-testid="dice-first">⚡ เล่นก่อน</button>
          <button type="button" className="px-btn text-[16px] !px-5" onClick={() => onStart(1)} data-testid="dice-second">🛡 เล่นทีหลัง</button>
        </div> : <>
          <div className="text-[15px]">{foe.name} ขอ{botPick ? 'เล่นก่อน' : 'ให้เราเล่นก่อน'} → เรา{botPick ? 'เล่นทีหลัง' : 'เล่นก่อน'}</div>
          <button type="button" className="px-btn ready text-[16px] !px-5" onClick={() => onStart(botPick)} data-testid="dice-go">ไปต่อ</button>
        </>}
        <div className="text-[12px] text-white/60">ลำดับเริ่มสลับทุกรอบ (รอบ 1 ใครก่อน รอบ 2 อีกฝ่ายก่อน)</div>
      </div>}
      <button type="button" className="px-btn text-[13px]" onClick={() => onExit(null, false)}>กลับ (ไม่นับผล)</button>
    </div>, document.body)
}

function Match(props) {
  const { setup } = props, { live } = setup
  const gRef = useRef(null), seedRef = useRef(live.seed ?? ((Math.random() * 2 ** 31) | 0))
  const [start, setStart] = useState(null)
  const [, setTick] = useState(0)
  if (start == null) return <DiceRoll setup={setup} seed={seedRef.current} onStart={setStart} onExit={props.onExit} />
  if (!gRef.current) gRef.current = newDuel({ me: live.my, foe: live.deck, level: live.level, seed: seedRef.current, start })
  const g = gRef.current
  if (g.need?.kind === 'mulligan') return <Mulligan g={g} setup={setup} onExit={props.onExit} onDone={() => setTick((t) => t + 1)} />
  return <Board g={g} {...props} />
}

function Board({ g, setup, onExit, onDone }) {
  const { live } = setup, foe = { ...setup.foe, deck: live.deck, level: live.level }, foeName = foe.name, foeSprite = foe.sprite
  const { k: k0, portrait, touch } = useStageScale()
  // the installed app is locked to portrait (manifest), and some phones lock rotation: then the board itself turns 90°
  const [turned, setTurned] = useState(() => { try { return localStorage.getItem('duel_turned') === '1' } catch { return false } })
  const rotated = touch && portrait && turned, hold = touch && portrait && !turned
  const scale = rotated ? Math.min(window.innerWidth / SH, window.innerHeight / SW) : k0
  const [reward, setReward] = useState(null), reported = useRef(false)
  useEffect(() => {
    if (!g.over || reported.current) return
    reported.current = true
    const played = Object.keys(g.p[0].events).filter((x) => x.startsWith('play:')).map((x) => x.slice(5))
    Promise.resolve(onDone(g.winner === 0 ? 'win' : g.winner === 1 ? 'loss' : 'draw', { played, rounds: g.round, score: [g.p[0].score, g.p[1].score] })).then((r) => setReward(r || { none: true }))
  })
  const [, setTick] = useState(0), redraw = () => setTick((t) => t + 1)
  const [pick, setPick] = useState(null) // {hand: idx} | {unit: lane} | {leader: true}
  const [floats, setFloats] = useState([])
  const [fx, setFx] = useState({}) // lunge, banner, show (played card), ghosts (cards flying to a grave)
  const [graveOpen, setGraveOpen] = useState(null)
  const [detail, setDetail] = useState(null) // the card shown in the detail box
  const [drag, setDrag] = useState(null) // {src, x, y, moved}
  const [leave, setLeave] = useState(false), [showLog, setShowLog] = useState(false)
  const [bq, setBq] = useState([]) // banners in order: End Phase → Start Phase → whose turn
  const [focus, setFocus] = useState(null) // a "what can I do" icon the player tapped: light up those cards
  const bqN = useRef(0)
  const lastN = useRef(0), seen = useRef([new Set(), new Set()]), stageRef = useRef(null), suppressClick = useRef(false)

  // bot pacing: one decision every ~0.75 s (time to watch the animations)
  useEffect(() => {
    if (!botTurn(g) || hold || bq.length) return
    const t = setTimeout(() => { botStep(g); settle(g); redraw() }, 750)
    return () => clearTimeout(t)
  })
  // reaction window with "use reactions automatically" on: Work's rule answers (save a unit that would die)
  useEffect(() => { if (g.need?.kind === 'reaction' && setup.autoReact) { doReact(g, BOT); redraw() } })
  // banner queue: each shows for a moment, then the next
  const DUR = { end: 1800, start: 1300, turn: 900 }
  useEffect(() => {
    if (!bq.length) return
    const t = setTimeout(() => setBq((q) => q.slice(1)), DUR[bq[0].kind])
    return () => clearTimeout(t)
  }, [bq]) // eslint-disable-line react-hooks/exhaustive-deps
  // effects from new log entries: floating numbers, attacks, played cards, cards to the grave, round banner
  useEffect(() => {
    const fresh = g.log.filter((e) => e.n > lastN.current)
    if (!fresh.length) return
    lastN.current = g.log.at(-1).n
    const add = [], ghosts = []
    let lunge = null, show = null
    const queue = []
    for (const e of fresh) {
      if (e.type === 'round') queue.push({ kind: 'start', round: e.round })
      if (e.type === 'turn') queue.push({ kind: 'turn', side: e.side })
      if (e.type === 'react' && e.id) add.push({ k: `${e.n}-r`, s: e.side, i: e.lane, t: `🛡 ${nm(e.id)}`, c: '#7dd3fc' })
      if (e.type === 'score') {
        // which lane scored for whom (the board after scoring is the board that scored)
        const own = [0, 1, 2].map((i) => (g.p[0].board[i] && !g.p[1].board[i] ? 0 : g.p[1].board[i] && !g.p[0].board[i] ? 1 : null))
        const ok = e.round > 1 && own.filter((x) => x === 0).length === e.got[0] && own.filter((x) => x === 1).length === e.got[1]
        queue.push({ kind: 'end', round: e.round, got: e.got, lanes: ok ? own : null })
      }
      if (e.type !== 'act') continue
      if (e.a.kind === 'attack') lunge = { s: e.side, i: e.a.i, n: e.n }
      if (e.a.kind === 'card') {
        show = { id: e.a.id, side: e.side, n: e.n }
        if (BURN.includes(C[e.a.id]?.type)) ghosts.push({ id: e.a.id, from: { x: 480, y: 250 }, to: GRAVE[e.side], k: `${e.n}-b`, delay: 700 })
      }
      for (const d of e.diff || []) {
        add.push({ k: `${e.n}-${d.s}-${d.i}-${d.kind}`, s: d.s, i: d.i, t: d.kind === 'hp' ? (d.n > 0 ? `+${d.n}` : `${d.n}`) : d.kind === 'dead' ? '💥' : d.kind === 'shield' ? `🛡${d.n}` : '✨', c: d.kind === 'hp' && d.n > 0 ? '#4ade80' : d.kind === 'hp' ? '#f87171' : '#fde68a' })
        if (d.kind === 'dead') ghosts.push({ id: d.id, from: slotCenter(d.s, d.i), to: GRAVE[d.s], k: `${e.n}-${d.s}-${d.i}`, delay: 250 })
      }
    }
    setFloats((f) => [...f, ...add])
    setTimeout(() => setFloats((f) => f.filter((x) => !add.includes(x))), 1300)
    setFx((o) => ({ ...o, ...(lunge ? { lunge } : {}), ...(show ? { show } : {}), ghosts: [...(o.ghosts || []), ...ghosts] }))
    if (lunge) setTimeout(() => setFx((o) => (o.lunge?.n === lunge.n ? { ...o, lunge: null } : o)), 450)
    if (queue.length) { setBq((q) => [...q, ...queue.map((x) => ({ ...x, n: ++bqN.current }))]); setFocus(null) }
    if (show) setTimeout(() => setFx((o) => (o.show?.n === show.n ? { ...o, show: null } : o)), 900)
    if (ghosts.length) setTimeout(() => setFx((o) => ({ ...o, ghosts: (o.ghosts || []).filter((x) => !ghosts.includes(x)) })), 1700)
  })

  const opts = options(g), me = g.p[0], op = g.p[1], myAct = g.need?.kind === 'action'
  const tutorial = setup.tutorial
  const handOpts = (id) => opts.filter((o) => o.kind === 'card' && o.id === id)
  const optsFor = (pk) => { const s = pk?.hand != null ? me.hand[pk.hand] : pk?.leader ? me.leader : null; return s ? handOpts(s) : pk?.unit != null ? opts.filter((o) => (o.kind === 'attack' || o.kind === 'move') && o.i === pk.unit) : [] }
  const sel = pick?.hand != null ? me.hand[pick.hand] : pick?.leader ? me.leader : null
  const shown = optsFor(pick)
  const onOwn = (o) => o.kind === 'card' && ['ยูนิต', 'อุปกรณ์', 'สัตว์เลี้ยง'].includes(C[o.id]?.type) && o.i != null && o.j == null && !o.from
  const aimed = (o) => o.kind === 'card' && !onOwn(o) && o.i != null && o.j == null && !o.from && aimSide(o) != null
  const hotOf = (list) => new Set(list.map((o) => (onOwn(o) ? `0-${o.i}` : aimed(o) ? `${aimSide(o)}-${o.i}` : o.kind === 'attack' ? `1-${o.i}` : o.kind === 'move' ? `0-${o.j}` : null)).filter(Boolean))
  const allyQ = g.need?.kind === 'ally' ? g.need : null
  const hurtOn = (side) => [0, 1, 2].some((i) => { if (!g.p[side].board[i]) return false; const z = statParts(g, side, i); return z.hpNow < z.hpMax })
  const hurtNow = [hurtOn(0), hurtOn(1)]
  /** a hand card whose text needs an injured unit, and one is on the table now */
  const hurtReady = (id) => { const r = C[id]?.rules || ''; if (!/บาดเจ็บ/.test(r)) return null; return /ศัตรู[^,.]*บาดเจ็บ|บาดเจ็บ[^,.]*ศัตรู/.test(r) ? hurtNow[1] : hurtNow[0] || hurtNow[1] }
  const hotLanes = allyQ ? new Set(allyQ.lanes.map((l) => `0-${l}`)) : hotOf(drag?.moved ? optsFor(drag.src) : shown)
  const doAct = (o) => { act(g, o); settle(g); setPick(null); setDetail(null); setFocus(null); redraw() }
  const hitsOn = (list, side, lane) => list.filter((o) => (o.kind === 'attack' && side === 1 && o.i === lane) || (o.kind === 'move' && side === 0 && o.j === lane) || (onOwn(o) && side === 0 && o.i === lane) || (aimed(o) && aimSide(o) === side && o.i === lane))
  const tapSlot = (side, lane) => {
    if (suppressClick.current) { suppressClick.current = false; return }
    if (allyQ) { if (side === 0 && allyQ.lanes.includes(lane)) { allyPick(g, lane); settle(g); redraw() } return }
    const hit = myAct ? hitsOn(shown, side, lane) : []
    if (hit.length === 1) return doAct(hit[0])
    const x = g.p[side].board[lane]
    if (!x) return
    if (side === 0 && myAct) setPick({ unit: lane }); else setPick(null)
    setDetail({ id: x.id, what: 'unit', s: side, i: lane })
  }
  const fl = (s, i) => floats.filter((f) => f.s === s && f.i === i)
  // ---- drag & drop (hand cards, the commander, own units) ----
  const toStage = (e) => { const r = stageRef.current.getBoundingClientRect(); return rotated ? { x: (e.clientY - r.top) / scale, y: (r.right - e.clientX) / scale } : { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale } }
  const dragRef = useRef(null)
  const openFor = (src) => {
    if (src.hand != null) setDetail({ id: me.hand[src.hand], what: 'hand', s: 0 })
    else if (src.leader) setDetail({ id: me.leader, what: 'leader', s: 0 })
  }
  const startDrag = (src) => (e) => {
    if (g.over || e.button > 0) return
    if (!myAct) { if (e.type === 'pointerdown' && src.unit == null) { const up = () => { window.removeEventListener('pointerup', up); openFor(src) }; window.addEventListener('pointerup', up) } return }
    const p0 = toStage(e)
    dragRef.current = { src, x: p0.x, y: p0.y, x0: p0.x, y0: p0.y, moved: false }
    setDetail(null)
    setDrag(dragRef.current)
    // press and hold (no movement) = open the detail box
    const holdT = setTimeout(() => { const d = dragRef.current; if (!d || d.moved) return; dragRef.current = { ...d, long: true }; if (src.unit != null) { suppressClick.current = true; setTimeout(() => { suppressClick.current = false }, 400); setDetail({ id: me.board[src.unit].id, what: 'unit', s: 0, i: src.unit }) } else openFor(src) }, 450)
    const move = (ev) => {
      const d = dragRef.current; if (!d) return
      const p = toStage(ev)
      dragRef.current = { ...d, x: p.x, y: p.y, moved: d.moved || Math.hypot(p.x - d.x0, p.y - d.y0) > 10 }
      setDrag(dragRef.current)
    }
    const up = (ev) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel)
      clearTimeout(holdT)
      const d = dragRef.current; dragRef.current = null; setDrag(null)
      if (!d || d.long) return
      if (d.moved) {
        suppressClick.current = true; setTimeout(() => { suppressClick.current = false }, 60)
        const p = toStage(ev), at = slotAt(p.x, p.y), hit = at ? hitsOn(optsFor(d.src), at.s, at.i) : []
        if (hit.length === 1) doAct(hit[0])
        else { setPick(d.src); openFor(d.src) } // dropped elsewhere, or more than one choice there: show the options instead
      } else if (d.src.unit == null) { setPick(d.src); openFor(d.src) }
    }
    const cancel = () => { clearTimeout(holdT); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); dragRef.current = null; setDrag(null) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel)
  }

  // hand keys (id#copy) — a key not seen before is a newly drawn card that flies in from the deck
  const keysOf = (hand) => { const c = {}; return hand.map((id) => `${id}#${(c[id] = (c[id] ?? -1) + 1)}`) }
  const myKeys = keysOf(me.hand), foeKeys = keysOf(op.hand)
  const fresh0 = myKeys.filter((k) => !seen.current[0].has(k)), fresh1 = foeKeys.filter((k) => !seen.current[1].has(k))
  useEffect(() => { seen.current = [new Set(myKeys), new Set(foeKeys)] })

  const over = g.over, res = g.winner
  const R = LEVELS[foe.level]
  const cur = bq[0], phase = cur?.kind === 'end' ? 'end' : cur?.kind === 'start' ? 'start' : 'main'
  const myTurn = !over && myAct
  const rights = myTurn ? rightsOf(g, opts) : RIGHTS.map((r) => ({ ...r, n: 0, why: '' }))
  const focusOn = (id) => myTurn && focus && KIND_OF(id, me.leader) === focus && handOpts(id).length > 0
  const unitFocus = (lane) => myTurn && (focus === 'attack' || focus === 'move') && opts.some((o) => o.kind === focus && o.i === lane)
  // first match: a bouncing arrow at the next thing to do (instead of a text box)
  const tip = tutorial && myTurn && !bq.length && !detail ? (() => {
    if (g.follow) return { x: 836, y: 112, t: 'คอมโบต่อได้' }
    const h = [...hotLanes][0]
    if (pick && h) { const [s2, i2] = h.split('-').map(Number); return { x: slotCenter(s2, i2).x, y: SLOT_Y[s2] - 4, t: 'วางที่นี่' } }
    const k = me.hand.findIndex((id) => KIND_OF(id, me.leader) === 'unit' && handOpts(id).length)
    if (k >= 0) { const hp = handPos(k, me.hand.length); return { x: hp.x + HAND_W / 2, y: hp.y + 58, t: 'ลากลงช่อง' } }
    const at = opts.find((o) => o.kind === 'attack')
    if (at) return { x: slotCenter(0, at.i).x, y: SLOT_Y[0] - 4, t: 'แตะเพื่อโจมตี' }
    return { x: 892, y: 446, t: 'จบเทิร์น' }
  })() : null
  const table = (
    <div className="fixed inset-0 z-[95] flex items-center justify-center select-none" style={{ background: '#140b1c' }} data-testid="duel-match">
      {hold ? (
        <div className="text-center text-white p-6 space-y-3" data-testid="duel-rotate">
          <div className="duel-rotate-ic"><EmoText text="📱" size={56} /></div>
          <div className="text-[16px] font-bold">หมุนโทรศัพท์เป็นแนวนอนเพื่อเล่น</div>
          <div className="text-[12px] text-white/70">กระดาน Crystal Duel ออกแบบเป็นจอแนวนอน 16:9 เหมือนนั่งเล่นบนโต๊ะจริง</div>
          <div className="text-[12px] text-amber-200 bg-white/10 rounded p-2 text-left">ถ้าหมุนเครื่องแล้วจอไม่หมุนตาม (แอปที่ติดตั้งไว้บนหน้าจอจะล็อกแนวตั้ง หรือเปิดล็อกการหมุนจออยู่) กดปุ่มนี้ บอร์ดจะหมุนให้เอง แล้วถือเครื่องแนวนอนเล่นได้เลย</div>
          <button type="button" className="px-btn ready text-[13px]" onClick={() => { setTurned(true); try { localStorage.setItem('duel_turned', '1') } catch { /* ignore */ } }} data-testid="duel-turn">หมุนบอร์ดให้ แล้วเล่นแนวนอน</button>
          <div><button type="button" className="px-btn text-[12px]" onClick={() => onExit(null, false)}>กลับ (แมตช์นี้จะไม่นับผล)</button></div>
        </div>
      ) : (
        <div style={{ width: SW * scale, height: SH * scale, position: 'relative', flexShrink: 0, transform: rotated ? 'rotate(90deg)' : undefined }}>
          <div ref={stageRef} onDragStart={(e) => e.preventDefault()} className="absolute left-0 top-0 overflow-hidden duel-nodrag" style={{ width: SW, height: SH, transform: `scale(${scale})`, transformOrigin: 'top left' }} data-testid="duel-board">
            <img src="./sprites/duel_board2.png" alt="" className="absolute inset-0 w-full h-full" style={PX} />

            {/* foe: info, hand (face down), commander, quest, deck, grave */}
            <div className="absolute flex items-center gap-1.5 bg-black/45 rounded px-1.5 py-1" style={{ left: 8, top: 8, maxWidth: 220 }}>
              <Actor who={foeSprite} size={40} face="left" />
              <div className="text-[14px] text-white leading-tight min-w-0"><b className="block truncate">{foeName}</b><span className="text-white/80 block truncate text-[12px]">{DECK_INFO[foe.deck]?.name} · {R?.name}</span><EmoText text={`💧${op.mana}${op.discount ? ` · ลด ${op.discount}` : ''} · ✋${op.hand.length}`} size={13} /></div>
            </div>
            {op.hand.map((id, k) => { const p = foeHandPos(k, op.hand.length), key = foeKeys[k], nw = fresh1.includes(key); return (
              <div key={key} className="absolute" style={{ left: p.x, top: p.y, transform: `rotate(${p.r}deg)`, transition: 'left .3s, top .3s, transform .3s' }}>
                <img src="./sprites/duel_cardback.png" alt="" className={nw ? 'duel-draw' : ''} style={{ ...PX, width: 40, height: 53, '--dx': `${DECK[1].x - p.x}px`, '--dy': `${DECK[1].y - p.y}px` }} />
              </div>) })}
            <div className="absolute" style={{ left: 136, top: 128 }}><DuelCard id={op.leader} size={52} dim={op.leaderUsed} testid="foe-leader" onClick={() => setDetail({ id: op.leader, what: 'leader', s: 1 })} /><span className="absolute -top-2 left-1/2 -translate-x-1/2 text-[11px] bg-amber-300 border border-slate-900 px-0.5 font-bold whitespace-nowrap"><EmoText text={op.leaderUsed ? 'ใช้แล้ว' : '👑 ผบ.'} size={11} /></span></div>
            <QuestTag q={op.quest} x={128} y={204} onClick={() => op.quest && setDetail({ id: op.quest.id, what: 'quest', s: 1 })} />
            <Pile x={DECK[1].x} y={DECK[1].y} n={op.deck.length} label="เด็ค" testid="foe-deck" />
            <GraveIcon x={GRAVE[1].x} y={GRAVE[1].y} n={op.grave.length} top={op.grave.at(-1)} onClick={() => setGraveOpen(1)} testid="foe-grave" />

            {/* lanes */}
            {[0, 1, 2].map((lane) => {
              const mine = !!me.board[lane] && !op.board[lane], theirs = !!op.board[lane] && !me.board[lane]
              const fMe = me.field?.lane === lane ? me.field.id : null, fOp = op.field?.lane === lane ? op.field.id : null
              return (
                <div key={lane} className={`absolute rounded flex items-center justify-center gap-1 text-[14px] font-bold ${mine ? 'bg-emerald-500/85 text-emerald-950' : theirs ? 'bg-rose-500/85 text-rose-950' : 'bg-black/35 text-white/80'}`} style={{ left: LANE_X(lane), top: LANE_Y, width: SLOT_W, height: 30 }} data-testid={`lane-${lane}`}>
                  <span><EmoText text={`${LANE_TH[lane]}${mine ? ' · ⭐เรา' : theirs ? ' · ⭐เขา' : ''}`} size={13} /></span>
                  {(fMe || fOp) && <span role="button" onClick={() => setDetail({ id: fMe || fOp, what: 'field', s: fMe ? 0 : 1 })} className="absolute -bottom-4 left-0 right-0 text-center truncate text-[11px] text-amber-100 cursor-pointer" style={{ textShadow: '1px 1px 0 #000' }} data-testid={`field-${lane}`}><EmoText text={`🏞 ${nm(fMe || fOp)}`} size={11} /></span>}
                </div>)
            })}
            {[1, 0].map((s) => [0, 1, 2].map((lane) => (
              <BoardUnit key={`${s}-${lane}`} g={g} side={s} lane={lane} fx={fx} floats={fl(s, lane)} hot={hotLanes.has(`${s}-${lane}`)} picked={s === 0 && pick?.unit === lane} glow={s === 0 && unitFocus(lane)}
                onClick={() => tapSlot(s, lane)} onPointerDown={s === 0 && me.board[lane] ? startDrag({ unit: lane }) : undefined} />)))}

            {/* score & round */}
            <div className="absolute text-center bg-black/50 rounded px-1 py-1.5" style={{ left: 10, top: 230, width: 96 }}>
              <div className="text-[13px] text-white/90 font-bold">รอบ {g.round}/{ROUNDS}</div>
              <div key={`${me.score}-${op.score}`} className="text-[22px] font-black text-white leading-none duel-bump" data-testid="duel-score">{me.score}–{op.score}</div>
              <div className="text-[12px] text-white/80"><EmoText text={`🏁 ${WIN_AT} แต้มชนะ`} size={12} /></div>
            </div>

            {/* me: commander, quest, deck, grave, mana */}
            <QuestTag q={me.quest} x={128} y={282} mine onClick={() => me.quest && setDetail({ id: me.quest.id, what: 'quest', s: 0 })} />
            <div className="absolute" style={{ left: 136, top: 318 }}>
              <div onPointerDown={startDrag({ leader: true })} style={{ touchAction: 'none' }} className={myTurn && focus === 'leader' ? 'duel-glow' : ''}><DuelCard id={me.leader} size={52} testid="hand-leader" sel={!!pick?.leader} dim={me.leaderUsed || (myAct && !handOpts(me.leader).length)} /></div>
              <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-[11px] bg-amber-300 border border-slate-900 px-0.5 font-bold whitespace-nowrap pointer-events-none"><EmoText text={me.leaderUsed ? 'ใช้แล้ว' : '👑 ผบ.'} size={11} /></span>
            </div>
            <GraveIcon x={GRAVE[0].x} y={GRAVE[0].y} n={me.grave.length} top={me.grave.at(-1)} onClick={() => setGraveOpen(0)} testid="my-grave" />
            <Pile x={DECK[0].x} y={DECK[0].y + 20} n={me.deck.length} label="เด็ค" testid="my-deck" />
            <div className="absolute flex flex-col gap-0.5" style={{ left: 10, top: 430 }} data-testid="duel-mana">
              <div className="flex">{Array.from({ length: 7 }, (_, k) => <img key={`${k}-${k < me.mana ? 1 : 0}`} src="./sprites/duel_mana.png" alt="" className={k < me.mana ? 'duel-mana-in' : k < MANA_OF(g.round) ? 'duel-mana-out' : ''} style={{ animationDelay: k < me.mana ? `${k * 60}ms` : undefined, ...PX, width: 22, height: 22, filter: k < me.mana ? undefined : k < (MANA_OF(g.round)) ? 'grayscale(1) brightness(.5)' : 'grayscale(1) brightness(.2) opacity(.4)' }} />)}</div>
              <Ink className="text-[15px]">💧 {me.mana}/{MANA_OF(g.round)}{me.discount ? ` · ลด ${me.discount}` : ''}</Ink>
            </div>

            {/* my hand: a curved fan; new cards fly in from the deck */}
            <div data-testid="duel-hand">
              {me.hand.map((id, k) => {
                const p = handPos(k, me.hand.length), key = myKeys[k], nw = fresh0.includes(key), on = pick?.hand === k, dragging = drag?.moved && drag.src.hand === k
                const playable = myAct && !g.follow && handOpts(id).length > 0
                return (
                  <div key={key} className="absolute duel-hc" onPointerDown={startDrag({ hand: k })} data-pick={on ? 1 : 0}
                    style={{ left: p.x, top: on ? p.y - 46 : p.y, transform: `rotate(${on ? 0 : p.r}deg)`, zIndex: on ? 40 : 10 + k, transition: 'left .25s, top .2s, transform .2s', opacity: dragging ? 0.35 : 1, touchAction: 'none' }}>
                    <div className={nw ? 'duel-draw' : ''} style={{ '--dx': `${DECK[0].x - p.x}px`, '--dy': `${DECK[0].y + 20 - p.y}px`, animationDelay: nw ? `${fresh0.indexOf(key) * 0.12}s` : undefined }}>
                      <div className={focusOn(id) ? 'duel-glow' : ''} style={{ opacity: myTurn && focus && !focusOn(id) ? 0.45 : 1, transform: focusOn(id) ? 'translateY(-12px)' : undefined, transition: 'transform .2s, opacity .2s' }}><DuelCard id={id} size={HAND_W} testid={`hand-${k}`} sel={on} dim={myAct && !g.follow && !playable} />{hurtReady(id) != null && <span className={`absolute -top-2 left-1/2 -translate-x-1/2 text-[10px] font-black px-1 rounded border border-slate-900 whitespace-nowrap pointer-events-none ${hurtReady(id) ? 'bg-rose-600 text-white duel-hurt' : 'bg-slate-300 text-slate-600'}`} data-testid={`hand-hurt-${k}`}>{hurtReady(id) ? 'มีเป้าเจ็บ' : 'รอเป้าเจ็บ'}</span>}</div>
                    </div>
                  </div>)
              })}
            </div>
            {drag?.moved && (() => { const id = drag.src.hand != null ? me.hand[drag.src.hand] : drag.src.leader ? me.leader : me.board[drag.src.unit]?.id; return id ? <div className="absolute pointer-events-none" style={{ left: drag.x - 34, top: drag.y - 45, zIndex: 60, transform: 'rotate(-4deg)' }}><DuelCard id={id} size={68} /></div> : null })()}

            {/* turn buttons */}
            <div className="absolute flex flex-col items-end gap-1" style={{ right: 12, top: 452 }}>
              {!over && myAct && !g.follow && <button type="button" className={`px-btn ready !py-2 !px-4 text-[17px] font-black flex items-center gap-1 ${opts.length <= 1 ? 'duel-phase-on' : ''}`} onClick={() => doAct({ kind: 'pass' })} data-testid="duel-pass"><PxIcon name="em_dusk" size={18} />จบเทิร์น</button>}
              {!over && myAct && g.follow && <button type="button" className="px-btn !py-2 !px-4 text-[15px]" onClick={() => { skipFollow(g); setPick(null); redraw() }} data-testid="duel-endcombo">ข้ามคอมโบ</button>}
            </div>
            <button type="button" className="absolute text-[13px] text-white/85 bg-black/55 rounded px-1.5 py-0.5" style={{ right: 10, top: 8 }} onClick={() => (leave || over ? onExit(over ? res : null, false) : (setLeave(true), setTimeout(() => setLeave(false), 2500)))} data-testid="duel-leave">{leave ? 'แตะอีกครั้งเพื่อออก (ไม่นับผล)' : '✕ ออก'}</button>

            {/* phase strip: Start → Main → End, whose turn, combo */}
            <div className="absolute flex items-center justify-center gap-1" style={{ left: 212, top: 94, width: 530, zIndex: 30 }} data-testid="duel-phase" data-phase={phase}>
              {PHASES.map((ph, k) => <Fragment key={ph.k}>
                <span className={`flex items-center gap-1 text-[13px] font-bold rounded px-1.5 py-0.5 border ${phase === ph.k ? 'bg-amber-300 text-slate-900 border-slate-900 duel-phase-on' : 'bg-black/50 text-white/55 border-transparent'}`}><PxIcon name={ph.ic} size={13} />{ph.t} Phase</span>
                {k < 2 && <span className="text-white/60 text-[13px]">›</span>}
              </Fragment>)}
              {!over && phase === 'main' && <span key={`t${g.side}`} className={`ml-2 flex items-center gap-1 text-[14px] font-black rounded px-1.5 py-0.5 border-2 border-slate-900 duel-pop ${g.side ? 'bg-rose-400 text-rose-950' : 'bg-emerald-400 text-emerald-950'}`} data-testid="duel-turn-chip"><Actor who={g.side ? foeSprite : 'hero'} size={16} face={g.side ? 'left' : 'right'} />{g.side ? `เทิร์นของ${foeName}` : 'เทิร์นของเรา'}</span>}
              {!over && g.follow && <span className="flex items-center gap-0.5 text-[13px] font-bold bg-violet-300 border border-slate-900 rounded px-1 duel-pop" data-testid="duel-combo"><PxIcon name="Zap" size={12} />คอมโบ {[0, 1, 2].map((k) => <span key={k} className={k <= g.step ? 'text-violet-900' : 'text-violet-900/30'}>●</span>)}</span>}
            </div>

            {/* what I may do this turn (lit = can, faded = why not); tap one to light up those cards */}
            {!over && <div className="absolute flex gap-1 justify-center" style={{ left: 212, top: 388, width: 530, zIndex: 20 }} data-testid="duel-rights">
              {rights.map((r) => { const on = r.n > 0; return (
                <button key={r.k} type="button" onClick={() => on && !r.auto && setFocus((f) => (f === r.k ? null : r.k))} data-testid={`right-${r.k}`} data-on={on ? 1 : 0}
                  className={`flex flex-col items-center justify-center rounded border-2 leading-none ${focus === r.k ? 'border-amber-300 bg-amber-300/30' : on ? (r.auto ? 'border-sky-300/70 bg-sky-900/60' : 'border-emerald-300/80 bg-emerald-900/65') : 'border-white/10 bg-black/45'}`}
                  style={{ width: 84, height: 42 }}>
                  <span className="flex items-center gap-0.5" style={{ filter: on ? undefined : 'grayscale(1) opacity(.5)' }}><PxIcon name={r.ic} size={18} /><span className={`text-[13px] font-bold ${on ? 'text-white' : 'text-white/65'}`}>{r.t}</span></span>
                  <span className={`text-[12px] mt-0.5 font-bold ${on ? (r.auto ? 'text-sky-200' : 'text-emerald-200') : 'text-amber-200/80'}`}>{!myTurn ? '·' : on ? (r.auto ? `ถือ ${r.n}` : `×${r.n}`) : <EmoText text={r.why} size={12} />}</span>
                </button>) })}
              {!myTurn && <div className="absolute inset-0 grid place-items-center pointer-events-none"><span className="text-[14px] text-white bg-black/75 rounded px-2 py-0.5 flex items-center gap-1"><Actor who={foeSprite} size={16} face="left" />รอ{foeName}เล่น…</span></div>}
            </div>}

            {/* log */}
            <button type="button" className="absolute text-[13px] text-white/85 bg-black/55 rounded px-1.5 py-0.5" style={{ right: 10, top: 40 }} onClick={() => setShowLog((v) => !v)} data-testid="duel-log-btn"><EmoText text="📜 บันทึก" size={13} /></button>
            {showLog && (
              <div className="absolute text-[13px] text-white/95 bg-black/85 rounded p-1.5 flex flex-col-reverse overflow-hidden border border-white/20" style={{ right: 10, top: 66, width: 250, height: 300, zIndex: 85 }} onClick={() => setShowLog(false)} data-testid="duel-log">
                {[...g.log].filter((e) => e.type !== 'turnEnd').reverse().slice(0, 16).map((e) => <div key={e.n} className={`leading-tight ${e.type !== 'act' ? 'font-bold text-amber-200' : e.side === 1 ? 'text-rose-200' : ''}`}>{logLine(e, foeName)}</div>)}
              </div>)}

            {/* coach (first match) */}
            {allyQ && <div className="absolute text-center duel-pop" style={{ left: 212, top: 230, width: 530, zIndex: 80 }} data-testid="duel-ally">
              <span className="inline-block bg-amber-100 border-2 border-slate-900 rounded px-2 py-1 text-[15px] font-bold shadow"><EmoText text={`👉 แตะเพื่อนฝั่งเรา ${allyQ.lanes.map((l) => `เลน${LANE_TH[l]}`).join(' หรือ ')} ที่จะได้รับผลจาก “${nm(allyQ.id)}”`} size={15} /></span>
            </div>}
            {tip && <div key={`${tip.x}-${tip.y}`} className="absolute pointer-events-none flex flex-col items-center duel-bob" style={{ left: tip.x - 50, top: tip.y - 54, width: 100, zIndex: 72 }} data-testid="duel-tip">
              <span className="text-[14px] font-bold bg-amber-300 border-2 border-slate-900 rounded px-1.5 whitespace-nowrap">{tip.t}</span><PxIcon name="ArrowDown" size={28} /></div>}

            {/* combo follow-ups (a card granted another action) */}
            {myAct && g.follow && !over && !detail && (
              <div className="absolute bg-white/95 border-2 border-slate-900 rounded p-1.5 text-[13px] space-y-1" style={{ left: 700, top: 112, width: 254, zIndex: 50 }} data-testid="duel-follow">
                <b>คอมโบ: ทำต่อได้อีก</b>
                <div className="flex flex-col gap-1">{opts.map((o, k) => <button key={k} type="button" className="px-btn ready !py-1 text-[13px] justify-center" onClick={() => doAct(o)}><EmoText text={`${o.kind === 'card' ? `${nm(o.id)} · ` : ''}${optLabel(o, g)}`} size={13} /></button>)}</div>
              </div>)}

            {/* the card detail box */}
            {detail && (() => {
              const mineNow = myAct && !over && ((detail.what === 'hand' && sel === detail.id) || (detail.what === 'leader' && detail.s === 0 && pick?.leader) || (detail.what === 'unit' && detail.s === 0 && pick?.unit === detail.i))
              const acts = mineNow ? (
                <div className="space-y-1" data-testid="duel-detail">
                  {shown.length ? <b className="text-[12px]">ทำอะไรได้ตอนนี้</b> : null}
                  <div className="flex flex-col gap-1">{shown.map((o, k) => <button key={k} type="button" className="px-btn ready !py-1.5 text-[14px] justify-center" onClick={() => doAct(o)} data-testid={`opt-${k}`}><EmoText text={optLabel(o, g)} size={14} /></button>)}</div>
                  {!shown.length && <div className="text-[11px] text-slate-500">{detail.what !== 'unit' && simCard(detail.id)?.type === 'reaction' ? 'การ์ดตอบโต้: ตอนเทิร์นคู่แข่ง เมื่อยูนิตเราจะโดนดาเมจ จะมีหน้าต่างให้เลือกใช้' : detail.what !== 'unit' && (simCard(detail.id)?.cost ?? 0) > me.mana ? 'มานาไม่พอ' : g.follow ? 'ตอนนี้ทำได้เฉพาะคอมโบ' : 'ตอนนี้ยังไม่มีเป้าหมายที่ใช้ได้'}</div>}
                </div>) : !myAct && detail.s === 0 && !over ? <div className="text-[12px] text-slate-500">รอเทิร์นของเราก่อนจึงจะใช้ได้</div> : null
              return <DetailBox g={g} d={detail} foeName={foeName} z={detail.what === 'grave' ? 93 : 88} onClose={() => setDetail(null)} onOpen={(d2) => setDetail(d2)} actions={acts} />
            })()}

            {/* played card showcase, cards flying to a grave, round banner */}
            {fx.show && <div key={fx.show.n} className="absolute duel-show pointer-events-none" style={{ left: 480 - 45, top: 250 - 60, zIndex: 70 }}><DuelCard id={fx.show.id} size={90} /><div className="text-center"><Ink className="text-[11px]">{fx.show.side ? foeName : 'เรา'}ใช้</Ink></div></div>}
            {(fx.ghosts || []).map((x) => <div key={x.k} className="absolute duel-ghost pointer-events-none" style={{ left: x.from.x - 22, top: x.from.y - 30, zIndex: 65, '--tx': `${x.to.x - x.from.x + 2}px`, '--ty': `${x.to.y - x.from.y + 6}px`, animationDelay: `${x.delay}ms` }}><DuelCard id={x.id} size={44} /></div>)}
            {cur?.kind === 'turn' && !over && <div key={cur.n} className="absolute duel-ribbon pointer-events-none flex items-center justify-center gap-3" data-testid="duel-turn-banner"
              style={{ left: 0, right: 0, top: 198, height: 84, zIndex: 76, background: `linear-gradient(90deg, transparent, ${cur.side ? 'rgba(190,18,60,.88)' : 'rgba(5,150,105,.88)'} 22%, ${cur.side ? 'rgba(190,18,60,.88)' : 'rgba(5,150,105,.88)'} 78%, transparent)` }}>
              <Actor who={cur.side ? foeSprite : 'hero'} size={64} face={cur.side ? 'left' : 'right'} />
              <span className="text-[30px] font-black text-white" style={{ textShadow: '2px 2px 0 #000' }}>{cur.side ? `เทิร์นของ${foeName}` : 'เทิร์นของเรา'}</span>
            </div>}
            {cur?.kind === 'start' && <div key={cur.n} className="absolute duel-banner-long pointer-events-none text-center" style={{ left: 0, right: 0, top: 200, zIndex: 76 }} data-testid="duel-start-banner">
              <div className="inline-flex flex-col items-center bg-slate-950/95 rounded border-2 border-amber-400 px-6 py-2 gap-1 shadow-2xl">
                <span className="flex items-center gap-2 text-amber-200 text-[24px] font-black"><PxIcon name="em_dawn" size={28} />รอบ {cur.round}/{ROUNDS} · Start Phase</span>
                <span className="flex gap-3 text-[13px] text-white"><EmoText text={`${cur.round > 1 ? '🃏 จั่ว +1 · ' : ''}💧 มานา ${MANA_OF(cur.round)} · ✨ ยูนิตพร้อมตี`} size={14} /></span>
              </div></div>}
            {cur?.kind === 'end' && <>
              <div key={cur.n} className="absolute duel-banner-long pointer-events-none text-center" style={{ left: 0, right: 0, top: 200, zIndex: 76 }} data-testid="duel-end-banner">
                <div className="inline-flex flex-col items-center bg-slate-950/95 rounded border-2 border-amber-400 px-6 py-2 gap-1 shadow-2xl">
                  <span className="flex items-center gap-2 text-amber-200 text-[24px] font-black"><PxIcon name="em_dusk" size={28} />End Phase · จบรอบ {cur.round}</span>
                  <span className="text-[14px] text-white font-bold">{cur.round > 1 ? <>เรา <span className="text-emerald-300">+{cur.got[0]}</span> · {foeName} <span className="text-rose-300">+{cur.got[1]}</span></> : 'รอบแรกยังไม่นับแต้ม'}</span>
                </div></div>
              {(cur.lanes || []).map((w, i) => w == null ? null : <div key={`${cur.n}-${i}`} className="absolute duel-scorefly pointer-events-none text-[26px] font-black" style={{ left: LANE_X(i) + SLOT_W / 2 - 18, top: LANE_Y - 8, zIndex: 77, color: w ? '#fb7185' : '#4ade80', textShadow: '2px 2px 0 #000', '--tx': `${58 - (LANE_X(i) + SLOT_W / 2 - 18)}px`, '--ty': `${262 - LANE_Y}px`, animationDelay: `${300 + i * 200}ms` }}>+1</div>)}
            </>}

            {/* reaction window: an enemy effect is about to damage our unit */}
            {g.need?.kind === 'reaction' && !setup.autoReact && (() => { const r = g.need, after = (o) => Math.max(0, r.damage - o.prevent); return (
              <div className="absolute inset-0 bg-black/55 grid place-items-center" style={{ zIndex: 89 }} data-testid="duel-reaction">
                <div className="bg-sky-50 border-2 border-slate-900 rounded-lg p-3 space-y-2 duel-pop" style={{ width: 560 }}>
                  <div className="flex items-center gap-3">
                    <DuelCard id={r.target} size={86} as="div" />
                    <div className="text-[15px]"><b className="text-[18px] flex items-center gap-1"><PxIcon name="sk_shield" size={22} />ตอบโต้ได้!</b>
                      <EmoText text={`${nm(r.target)} (เลน${LANE_TH[r.lane]}) กำลังจะโดน 💥 ${r.damage} · ❤ ${r.hp}`} size={15} />
                      <div className={`font-black ${r.damage >= r.hp ? 'text-rose-600' : 'text-slate-600'}`}>{r.damage >= r.hp ? 'ถ้าไม่ใช้ ยูนิตนี้ตาย' : `ถ้าไม่ใช้ เหลือ ❤ ${r.hp - r.damage}`}</div></div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {r.options.map((o) => <button key={o.id} type="button" className="px-btn ready !py-1.5 text-[15px] justify-start gap-2" onClick={() => { doReact(g, o.id); redraw() }} data-testid={`react-${o.id}`}>
                      <DuelCard id={o.id} size={40} as="div" /><EmoText text={`${nm(o.id)} · 💧${o.cost} · ลด ${o.prevent} → โดน ${after(o)}${o.draw ? ` · จั่ว ${o.draw}` : ''}${after(o) < r.hp && r.damage >= r.hp ? ' · รอด!' : ''}`} size={15} /></button>)}
                    <button type="button" className="px-btn !py-1.5 text-[15px] justify-center" onClick={() => { doReact(g, null); redraw() }} data-testid="react-none">ไม่ใช้</button>
                  </div>
                </div>
              </div>) })()}
            {/* an enemy effect makes us discard one card */}
            {g.need?.kind === 'discard' && (
              <div className="absolute inset-0 bg-black/55 grid place-items-center" style={{ zIndex: 89 }} data-testid="duel-discard">
                <div className="bg-amber-50 border-2 border-slate-900 rounded-lg p-3 space-y-2 duel-pop text-center">
                  <b className="text-[17px]">คู่แข่งบีบให้ทิ้งการ์ด 1 ใบ · เลือกใบที่จะทิ้ง</b>
                  <div className="flex flex-wrap gap-1.5 justify-center">{g.need.hand.map((id, k) => <button key={k} type="button" onClick={() => { doDiscard(g, id); redraw() }} data-testid={`discard-${k}`}><DuelCard id={id} size={80} as="div" /></button>)}</div>
                </div>
              </div>)}

            {/* graveyard viewer */}
            {graveOpen != null && (
              <div className="absolute inset-0 bg-black/60 grid place-items-center" style={{ zIndex: 90 }} onClick={() => setGraveOpen(null)} data-testid="grave-view">
                <div className="bg-white rounded border-2 border-slate-900 p-2 max-w-[700px]" onClick={(e) => e.stopPropagation()}>
                  <b className="text-[13px]">สุสานของ{graveOpen ? foeName : 'เรา'} ({g.p[graveOpen].grave.length} ใบ)</b>
                  <div className="flex flex-wrap gap-1 mt-1 max-h-[360px] overflow-y-auto">{g.p[graveOpen].grave.map((id, k) => <DuelCard key={k} id={id} size={58} onClick={() => setDetail({ id, what: 'grave', s: graveOpen })} />)}{!g.p[graveOpen].grave.length && <span className="text-[11px] text-slate-500">ยังว่าง</span>}</div>
                  <button type="button" className="px-btn w-full justify-center !py-1 text-[11px] mt-1" onClick={() => setGraveOpen(null)}>ปิด</button>
                </div>
              </div>)}

            {/* result */}
            {over && (
              <div className="absolute inset-0 bg-black/70 grid place-items-center text-center" style={{ zIndex: 95 }} data-testid="duel-result">
                <div className="space-y-2">
                  <Ink className="text-[30px] block"><EmoText text={`${res === 0 ? '🏆 ชนะ!' : res === 1 ? 'แพ้' : 'เสมอ'} ${me.score}–${op.score}`} size={30} /></Ink>
                  <div className="flex items-center justify-center gap-2"><Actor who={foeSprite} size={56} face="left" /><span className="bg-white text-[12px] p-2 border-2 border-slate-900 max-w-[300px] text-left">{res === 0 ? foe.win : foe.lose}</span></div>
                  <RewardLine r={reward} />
                  <div className="flex gap-2 justify-center pt-1"><button type="button" className="px-btn ready text-[14px]" onClick={() => onExit(res, true)} data-testid="duel-again">เล่นอีกตา</button><button type="button" className="px-btn text-[14px]" onClick={() => onExit(res, false)} data-testid="duel-exit">กลับ</button></div>
                </div>
              </div>)}
          </div>
        </div>)}
    </div>
  )
  return createPortal(table, document.body)
}
function QuestTag({ q, x, y, mine, onClick }) {
  return (
    <div onClick={onClick} role={q ? 'button' : undefined} className={`${q ? 'cursor-pointer ' : ''}absolute rounded border px-1 py-0.5 text-[11px] leading-tight ${q ? 'bg-amber-100/95 border-amber-700 text-amber-950' : 'border-dashed border-white/25 text-white/45'}`} style={{ left: x, top: y, width: 108 }} title={q ? C[q.id]?.rules : 'ช่องเควส'}>
      {q ? <EmoText text={`📜 ${nm(q.id)} ${q.progress ?? 0}/${simCard(q.id)?.spec?.n ?? 2}`} size={11} /> : <EmoText text="📜 เควส" size={11} />}
    </div>
  )
}
const MANA_OF = (round) => manaCurve[Math.max(0, Math.min(manaCurve.length - 1, round - 1))]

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
  const done = (result, report) => {
    if (match?.tutorial) try { localStorage.setItem(TUT_KEY, '1') } catch { /* ignore */ }
    return rpg.duelFinish(match.live.id, result, report)
  }
  const exit = (res, again) => { if (again && match.league) startLeague(); else if (again && !(match.visitor && res === 0)) start(match.foeKey, match.visitor); else setMatch(null) }
  if (match) return <><HowTo id="duel" make={duelHowTo} closed /><Match key={match.key} setup={match} onExit={exit} onDone={done} /></>
  if (!d.starter) return <><HowTo id="duel" make={duelHowTo} closed /><StarterPick rpg={rpg} /></>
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
        <Opponents rpg={rpg} d={d} onStart={start} />
        <Stats d={d} />
        <label className="flex items-center gap-1.5 text-[11px]"><input type="checkbox" checked={autoReact} onChange={(e) => setAutoReact(e.target.checked)} data-testid="duel-autoreact" /> ตอบโต้อัตโนมัติ (ไม่ต้องถามทุกครั้ง ใช้เมื่อช่วยยูนิตที่กำลังจะตายได้)</label>
      </>}
      {tab === 'league' && <League rpg={rpg} d={d} onStart={startLeague} />}
      {tab === 'coll' && <Collection rpg={rpg} d={d} />}
      {tab === 'deck' && <Decks rpg={rpg} d={d} />}
      {tab === 'shop' && <Shop rpg={rpg} d={d} />}
    </div>
  )
}
