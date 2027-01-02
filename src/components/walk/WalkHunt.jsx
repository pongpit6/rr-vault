import { Expedition } from './Expedition'
import { addRoutes } from './routes'
import { strike } from './fieldSkills'
import { echo, mark, progress, chain, chainPatch, trailWin, TIERS, activeEvent } from '../../lib/walk/expedition'
/**
 * The walking hunt (owner 30 Dec 2026): he walks the town and the lands himself, meets the monsters where they live and fights on the spot, turn by turn.
 * The idle hunt and the camp wait meanwhile (lib/walk/lease.js). This file joins four things: the canvas (stage.js), the rules (lib/walk/fight.js), what stands where and what is
 * paid (rpg.walk…, lib/walk/field.js) and the panels. Positions and wounds are saved at every change of map, camp fire and fight.
 */
import { Suspense, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { bagDrop, gearDrop, queuePickup } from './loot'
import { Stage, openingLine, signCommand, blow, nick, fmtDmg, COLOUR } from './stage'
import { AIL_ICON, EL_ICON, PAS_ICON, MakerCrafts, QuestRows, SkillIcon, ThingIcon, TownWorks, questList } from './bits'
import * as FT from '../../lib/walk/fight'
import * as FI from '../../lib/walk/field'
import { companion } from '../../lib/walk/pet'
import * as HU from '../../lib/walk/hurt'
import { BRAINS, HELD, PASSIVE_TH, ANSWER, STAMP } from '../../lib/walk/mons'
import { openLand } from '../../lib/walk/open'
import * as WP from '../../lib/walk/warps'
import Warp from './Warp'
import { ZONE_OF } from '../../lib/land/water'
import { DISH } from '../../lib/land/kitchen'
import { ZONE, kindsFound, zoneOpen } from '../../lib/herbFish'
import { PLOTS, HALL_AT, DECOR_AT, WORKS_AT, PLACES, OVEN_AT } from '../../lib/walk/town'
import TownTrade, { asker, canGive as mayHand, fairWaits } from './TownTrade'
import { todayBkk } from '../../lib/bkkDate'
import { CLUES, MORE, QUARRY_BY_ID, quarryPack, trackOn, trail } from '../../lib/walk/quarry'
import { RUINS, SIGN, riddle } from '../../lib/walk/ruins'
import { FRIENDS, freshTalk, trustAll } from '../../lib/walk/fireside'
import { PartPic } from './PartPic'
import { FX, LIT, EXPOSE, PIECES } from '../../lib/walk/parts'
import { landOf } from '../../lib/land/land'
import { Evening, Log, Story, Tablet, Track } from './Deep'
import { Good } from '../land/bits'
import { cropOf } from '../../lib/land/crops'
import { BEAST } from '../../lib/land/herd'
import { FAIR, fairOf } from '../../lib/land/fair'
import { Plot, Hall, Place, Games, PLAY_WITH, waits, pictureOf } from './TownSpot'
import GameView from '../play/GameView'
import { MAPS, FOLK, exitTo, shutOf, mapsOf, arrive, VENT, WARP, build } from '../../lib/walk/lands'
import { SHORT, canGive, haveOf, needIcon, needName } from '../../lib/walk/need'
import { doorAt } from './radar'
import { PlaceMap, Island } from './MapSheet'
import { picOf } from './mappic'
import { CRAFTS, FIGHT_ITEMS, MAKERS, lasts } from '../../lib/walk/craft'
import { WORKS, worksStage } from '../../lib/questBook'
import { MON_BY_ID, itemName, NPC_INFO, mapUnlocked, MAP_BY_ID, bossUp, bossesUp, bossAfterOf } from '../../lib/farm'
import { normalsOf, bossOf } from '../../lib/farmData'
import { STANCES, STATS, PT_MAX, ptsOf, MON_COUNTER, STANCE_BY_ID } from '../../lib/combatStats'
import { BUILDINGS, LAND, NPC_BY_ID, RESIDENTS } from '../../lib/town'
import { DECOR_PIC } from '../../lib/walk/decor'
import { QUEST_GIVERS } from '../../lib/npcQuest'
import { heartsAt, HEARTS } from '../../lib/hearts'
import { isNight } from '../../lib/timeOfDay'
import { bigPic } from '../../lib/heroStage'
import { SETS, teamSet } from '../../lib/costumes'
import { bigOf } from '../../lib/bigSheets'
import { levelFromXp } from '../../lib/levels'
import { sfx, voice } from '../../lib/sfx'
import { pushTheme, setHeat } from '../../lib/music'
import { motionOn } from '../../lib/juice'
import ItemIcon from '../ItemIcon'
import SoundBtns from '../SoundBtns'
import { Emo, PxIcon, X } from '../px'
import { lazyPage } from '../../lib/lazyPage'
import { Face, Life, TH, thingTh } from './face'
import { makeJudge, Pad, Stamp, SHOWN, kick, tapMode } from './beat'
import './walk.css'
const { ResizeObserver, addEventListener, cancelAnimationFrame, clearInterval, clearTimeout, console, document, getComputedStyle, performance, removeEventListener, requestAnimationFrame, setInterval, setTimeout, window } = globalThis

const clock = (ms) => `${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, '0')}`
const statLeft = (rpg, p) => ptsOf(p.lv || 1) - STATS.reduce((u, k) => u + Math.min(PT_MAX, rpg.farm.statPts?.[p.id]?.[k] || 0), 0)
const PIC = Object.fromEntries(['knight', 'healer', 'mage', 'ranger'].map((k) => [k, () => bigPic(k)]))
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ShiftLeft: 'run', ShiftRight: 'run' }

/** one event, one picture: what the second round of moves and monsters added */
const word = (s, at, up, tx, c, z) => at && s.word(at[0], at[1] - up, tx, c, z)
const HOLDS = ['ape', 'horn', 'bark', 'glass', 'air', 'screen', 'charged', 'next', 'link', 'loot', 'bagged', 'rooted']
const NEWS = {
  ail: async (x, { s, at, look }) => { word(s, at, 32, FT.AILS[x.s], { poison: '#d8b4fe', scald: '#fdba74', cold: '#a5f3fc', hushed: '#e9d5ff', weak: '#cbd5e1', curse: '#c084fc', blind: '#fcd34d' }[x.s]); s.strip({ scald: 'burnsparks', cold: 'icecrystaltrap', hushed: 'confuseorbit', curse: 'soulwisp', blind: 'confuseorbit' }[x.s] || 'poisondrips', at[0], at[1] - 6, 46, 520); sfx({ scald: 'el_fire', cold: 'el_ice', hushed: 'hush', curse: 'curse', weak: 'lost', blind: 'hush' }[x.s] || 'el_poison'); look(); await s.wait(170) },
  steady: async (x, { s, at }) => { word(s, at, 32, 'ตั้งหลักได้แล้ว', '#86efac'); await s.wait(90) }, scald: async (x, { s, at, look }) => { s.strip('burnsparks', at[0], at[1], 44, 460); s.num(at[0], at[1] - 14, fmtDmg(x.n), 'hurt', 0.9); sfx('el_fire'); look(); await s.wait(190) },
  missed: async (x, { s, at }) => { word(s, at, 36, 'พลาด!', '#cbd5e1', 1.2); sfx('whoosh'); await s.wait(300) }, dodged: async (x, { s, at, v }) => { v.x += 16; word(s, at, 36, 'หลบได้!', '#cbd5e1', 1.2); sfx('dash'); await s.wait(300) },
  blocked: async (x, { s, V }) => { const b = V()[x.by], a = V()[x.for]; if (b && a) { b.tx = a.hx - 14; b.ty = a.hy + 2; b.back = s.t + 0.8; s.word(b.x, b.y - 66, 'บังให้เพื่อน', '#fdba74') } sfx('shield'); await s.wait(220) }, shared: async (x, { s, at, look }) => { s.num(at[0], at[1] - 18, fmtDmg(x.n), 'hurt', 1); word(s, at, 34, 'เจ็บร่วมผ่านโซ่', '#c4b5fd'); sfx('hurt'); look(); await s.wait(200) },
  fizzle: async () => {}, regrow: async (x, { s, at }) => { word(s, at, 40, 'โล่งอก +1', '#7dd3fc'); sfx('block'); await s.wait(160) }, burst: async (x, { s, at }) => { s.strip('firenova', at[0], at[1], 130, 620); s.shake = 1.1; word(s, at, 40, 'ระเบิด!', '#fdba74'); sfx('boom'); await s.wait(300) },
  getup: async (x, { s, at, v, look }) => { v.dead = false; v.a = 1; v.gone = false; s.strip('teleportcircle', at[0], at[1] + 8, 70, 760); word(s, at, 44, 'ลุกขึ้นมาอีก!', '#fca5a5', 1.15); sfx('rumble'); look(); await s.wait(460) },
  split: async (x, { s, S, at, look }) => { const u = FT.unit(S, x.id); s.join(u, { x: at[0], y: at[1] + 24 }).glow = u.glow; word(s, at, 44, 'แตกเป็นสองตัว!', '#86efac', 1.1); s.chips(at[0], at[1], 16, ['#86efac', '#bbf7d0'], 120); sfx('splash'); look(); await s.wait(380) },
  watch: async (x, { s, V }) => { const b = V()[x.by]; s.word(b.x, b.y - (b.big ? 112 : 70), 'มันกำลังรอดูคำตอบ', '#fdba74'); await s.wait(300) },
  fly: async (x, { s, V }) => { const b = V()[x.by]; s.word(b.x, b.y - 84, 'บินขึ้น! ดาบกับธนูเข้าเบา', '#bfdbfe'); sfx('whoosh'); await s.wait(320) }, mirror: async (x, { s, V }) => { const b = V()[x.by]; s.strip('parryflash', b.x, b.y - 30, 70, 460); s.word(b.x, b.y - 66, 'สะท้อนเวท', '#bfdbfe'); sfx('el_light'); await s.wait(300) },
  screen: async (x, { s, V }) => { const b = V()[x.by]; s.strip('guardspark', b.x, b.y - 28, 66, 520); s.word(b.x, b.y - 66, 'ยืนบังทั้งฝูง', '#fdba74'); sfx('shield'); await s.wait(300) }, gather: async (x, { s, V }) => { const b = V()[x.by]; s.strip('critflash', b.x, b.y - 28, 70, 560); s.word(b.x, b.y - 66, 'รวมพลัง ครั้งหน้าแรง 2 เท่า', '#fdba74'); sfx('charge'); await s.wait(380) },
  dig: async (x, { s, V }) => { const b = V()[x.by]; s.dust(b.x, b.y, 16, '#8a6244'); s.word(b.x, b.y - 60, 'มุดดินไปแล้ว', '#fdba74'); sfx('sink'); await s.wait(320) }, charge: async (x, { s, V }) => { const b = V()[x.by]; s.dashTo(x.by, b.hx + 22, b.hy); s.dust(b.x, b.y, 10, '#b79a80'); s.word(b.x, b.y - 66, 'ถอยตั้งหลัก!', '#fdba74'); sfx('growl_big'); await s.wait(360) },
  swap: async (x, { s, V }) => { const b = V()[x.by]; s.word(b.x, b.y - 66, x.t === 'p' ? 'จุดอ่อนเปลี่ยน: ดาบ ธนู' : 'จุดอ่อนเปลี่ยน: เวท', '#fef08a'); sfx('clash'); await s.wait(360) }, shell: async (x, { s, at }) => { s.strip('shieldshatter', at[0], at[1], 56, 300); word(s, at, 40, 'โล่ +2', '#7dd3fc'); sfx('shield'); await s.wait(260) },
  linked: async (x, { s, at, look }) => { word(s, at, 40, 'ถูกโซ่ผูก! ตีมันแล้วเจ็บด้วย', '#c4b5fd'); sfx('curse'); look(); await s.wait(420) },
  signal: async (x, { s, look }) => { s.word(s.fight.cx, s.fight.cy - 84, 'ปริศนา! ตอบให้ตรงลำดับ', '#fde047', 1.3); sfx('riddle'); s.shake = 0.7; look(); await s.wait(760) }, answer: async (x, { s, look }) => { s.word(s.fight.cx, s.fight.cy - 84, x.ok ? 'ถูกต้อง!' : 'ยังไม่ใช่', x.ok ? '#86efac' : '#cbd5e1', 1.2); sfx(x.ok ? 'answer' : 'early'); look(); await s.wait(240) },
  solved: async (x, { s, at, look }) => { s.strip('critflash', at[0], at[1], 130, 620); s.word(s.fight.cx, s.fight.cy - 84, 'ไขปริศนาได้!', '#fde047', 1.5); sfx('point'); s.shake = 0.9; look(); await s.wait(520) }, failed: async (x, { s, look }) => { s.word(s.fight.cx, s.fight.cy - 84, 'หมดเวลา มันจะปล่อยท่าใหญ่', '#fca5a5', 1.2); sfx('alert'); look(); await s.wait(520) },
  brave: async (x, { s, at, look }) => { if (x.n > 0) { word(s, at, 34, `ความกล้า +${x.n}`, '#fca5a5'); s.chips(at[0], at[1] - 10, 6, ['#f87171', '#fecaca'], 60); sfx('heart') } look() },
  defend: async (x, { look }) => { look() }, wait: async () => {}, use: async () => {},
  song: async (x, { s, S }) => { for (const u of FT.alive(S, 'us')) { const p = s.mid(u.id); s.strip('healburst', p[0], p[1], 46, 620) } const h = s.mid('healer'); s.word(h[0], h[1] - 34, 'เพลงเริ่มแล้ว', '#fde68a'); sfx('perfect'); await s.wait(320) },
  firm: async (x, { s, at }) => { word(s, at, 40, 'หยุดไม่อยู่!', '#fdba74'); s.strip('parryflash', at[0], at[1], 70, 420); sfx('block'); await s.wait(260) },
  hush: async (x, { s }) => { const h = s.fight?.V.healer; if (h) s.word(h.x, h.y - 60, 'เพลงหยุด', '#cbd5e1') },
  taunt: async (x, { s, at }) => { word(s, at, 34, 'หันมาทางนี้!', '#fca5a5'); s.strip('shockring', at[0], at[1], 70, 460); sfx('roar'); await s.wait(320) },
  trap: async (x, { s, v }) => { s.word(v.x, v.y - 60, 'วางกับดักแล้ว', '#bef264'); s.leaf(v.x, v.y - 4, 10, ['#4d7c0f', '#a3e635']); sfx('place'); await s.wait(260) },
  sprung: async (x, { s, at, v }) => { s.word(v.x, v.y - 62, 'ติดกับดัก!', '#bef264'); s.strip('rockeruption', at[0], v.y - 12, 60, 520); s.shake = 0.7; sfx('snap'); await s.wait(260) },
  seal: async (x, { s, at }) => { s.strip('teleportcircle', at[0], at[1] + 8, 60, 700); word(s, at, 34, 'สะสมพลัง', '#d8b4fe'); sfx('el_arcane'); await s.wait(300) },
  icy: async (x, { s, at }) => { s.strip('icecrystaltrap', at[0], at[1], 60, 620); sfx('el_ice'); await s.wait(240) },
  jump: async (x, { s }) => { const a = s.mid(x.from), b = s.mid(x.to); s.shot(a, b, 150, { arc: 18, c: '#fde047' }); await s.wait(150); s.strip('thunderstrike', b[0], b[1] - 14, 80, 380); sfx('el_thunder') },
  give: async (x, { s, at }) => { s.num(at[0], at[1] - 16, `-${fmtDmg(x.n)}`, 'hurt', 0.8); await s.wait(120) },
  seen: async (x, { s, at, look }) => { word(s, at, 34, 'อ่านท่าออกแล้ว', '#bef264'); sfx('point'); look(); await s.wait(260) },
  stood: async (x, { s, at }) => { s.strip('guardspark', at[0], at[1], 80, 700); word(s, at, 40, 'ยืนหยัด!', '#fde047'); s.shake = 0.9; sfx('perfect'); await s.wait(500) },
  horned: async (x, { s, at }) => { s.strip('parryflash', at[0], at[1], 60, 420); word(s, at, 40, 'เขาแข็ง แทบไม่เข้า', '#cbd5e1'); sfx('block'); await s.wait(220) },
  aped: async (x, { s, at }) => { s.strip('parryflash', at[0], at[1], 60, 420); word(s, at, 40, 'มันจำทางได้ เบาลง 70%', '#fdba74'); sfx('block'); await s.wait(260) },
  fooled: async (x, { s, at }) => { word(s, at, 40, 'มันจำผิดทาง!', '#86efac'); sfx('point') },
  copy: async (x, { s, V }) => { const b = V()[x.by]; s.word(b.x, b.y - 62, x.t === 'p' ? 'จำทางดาบกับธนูแล้ว' : 'จำทางเวทแล้ว', '#fdba74'); sfx('alert'); await s.wait(360) },
  thorns: async (x, { s, at }) => { s.num(at[0], at[1] - 16, fmtDmg(x.n), 'hurt', 0.9); word(s, at, 34, 'เปลือกสะท้อน', '#d9b38c'); sfx('hurt'); await s.wait(200) },
  drain: async (x, { s, V, look }) => { const b = V()[x.by]; s.word(b.x, b.y - 62, x.n ? `มานาหาย ${x.n}` : 'ไม่มีมานาให้เอา', '#93c5fd'); sfx('lost'); look(); await s.wait(300) },
  refund: async (x, { s, at, look }) => { word(s, at, 40, `ได้มานาคืน ${x.n}`, '#93c5fd'); s.chips(at[0], at[1], 14, ['#60a5fa', '#bfdbfe'], 110); sfx('pickup'); look(); await s.wait(240) },
  bomb: async (x, { s, at, look }) => { s.strip('soulwisp', at[0], at[1], 54, 700); word(s, at, 36, 'ไฟหลอกเกาะ! เหลือ 3', '#93c5fd'); sfx('el_shadow'); look(); await s.wait(420) },
  boom: async (x, { s, at }) => { s.strip('firenova', at[0], at[1], 96, 560); s.shake = 1; sfx('boom'); await s.wait(200) },
  doused: async (x, { s, at, look }) => { word(s, at, 36, 'ดับไฟหลอกแล้ว', '#a5f3fc'); sfx('el_ice'); look(); await s.wait(160) }, cured: async (x, { s, at, look }) => { word(s, at, 36, 'หายแล้ว', '#86efac'); sfx('el_water'); look(); await s.wait(140) },
  spore: async (x, { s, at }) => { s.strip('poisondrips', at[0], at[1], 110, 700); s.dust(at[0], at[1], 20, '#a855f7'); word(s, at, 40, 'สปอร์แตก!', '#d8b4fe'); sfx('el_poison'); await s.wait(420) },
  named: async (x, { s, at }) => { word(s, at, 40, 'ถูกชี้เป้า', '#fca5a5'); s.strip('critflash', at[0], at[1], 60, 460); sfx('alert'); await s.wait(420) },
  finish: async (x, { s, S, setCut }) => { const us = FT.alive(S, 'us').map((u) => u.id); setCut({ k: x.k, four: us.map((id) => [id, PIC[id]?.()]) }); sfx('ult'); await s.wait(motionOn().full ? 1050 : 500); setCut(null); if (x.k === 'fin') { for (const id of us) { s.lunge(id, FT.alive(S, 'foe')[0]?.id || S.units.find((u) => u.side === 'foe').id, 0.5); s.pose(id, 'atk', 700) } s.shake = 1.3; sfx('boom') } else for (const id of us) { const p = s.mid(id); s.strip('healburst', p[0], p[1], 60, 700) } await s.wait(260) },
}
/** the den of a boss that still sleeps: its name, what the button says, what one sees */
const DEN = {
  meadow: ['โพรงเมือก', 'ส่องดูโพรงเมือก', 'ข้างในมีมงกุฎเล็ก ๆ ลอยอยู่บนเมือกนิ่ง ๆ ฟองผุดขึ้นมาทีละฟอง'], forest: ['โพรงราก', 'ส่องดูโพรงราก', 'ข้างในมืดและเงียบ มีลมอุ่นพัดออกมาเป็นจังหวะเหมือนลมหายใจ'], mine: ['รังผลึก', 'ส่องดูรังผลึก', 'ผลึกม่วงรอบหลุมสั่นเบา ๆ แล้วมีเสียงใสดังตอบจากข้างล่าง'],
  swamp: ['บัลลังก์โคลน', 'ดูบัลลังก์โคลน', 'บัลลังก์ยังว่าง แต่โคลนรอบขาบัลลังก์ขยับเองทั้งที่ไม่มีลม'], desert: ['แท่นสฟิงซ์', 'ดูแท่นสฟิงซ์', 'รูปสลักหลับตาอยู่ พอเดินผ่าน เม็ดทรายบนแท่นไหลเรียงเป็นตัวหนังสือแล้วหายไป'], snow: ['รังมังกรน้ำแข็ง', 'ส่องดูรังมังกร', 'ไอเย็นลอยขึ้นจากกองกระดูกใต้น้ำแข็ง มีเงาใหญ่ขดตัวอยู่ข้างใน'],
  volcano: ['ปล่องมังกร', 'ส่องดูปล่องมังกร', 'ลาวาข้างล่างกระเพื่อมเป็นวง ทุกครั้งที่กระเพื่อม พื้นอุ่นขึ้นอีกนิด'], shadow: ['บัลลังก์เงา', 'ดูบัลลังก์เงา', 'ผลึกเหนือบัลลังก์หมุนช้า ๆ เงาของเราบนพื้นหันไปมองมันก่อนเราหัน'],
}, D_BOSS = (land) => bossOf(MAP_BY_ID[land]).name
// Keep the estimate separate from the rolled hit, including on narrow skill buttons.
function Damage({ hint: h }) {
  if (!h.n) return null
  if (h.screen || h.dodge) return <span className="wk-hit-note">{h.screen ? 'มีตัวบัง' : 'จะหลบ'}</span>
  const n = h.n, short = n < 10000 ? fmtDmg(n) : new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 3 }).format(n)
  return <span className="wk-hit-note" aria-label={`ดาเมจประมาณ ${fmtDmg(n)}`}>
    {h.weak && <em className="wk-hit-weak">WEAK</em>}
    {h.bad && <em className="wk-hit-resist">ต้าน</em>}
    <span className="wk-estimate" data-damage={n}>≈{short}</span>
  </span>
}

function weakTo(S, tgt) {
  return [tgt.wp && 'กายภาพ', tgt.wm && 'เวท', FT.elKnown(S, tgt) && FT.EL[tgt.el]].filter(Boolean).join(' · ')
}

export default function WalkHunt({ rpg, start = null, at: startAt = null, onClose }) {
  const R = useRef(rpg); R.current = rpg
  const [leftHand, setLeftHand] = useState(() => { try { return window.localStorage.getItem('wk_hand') === 'left' } catch { return false } })
  const [shortcuts, setShortcuts] = useState(false)
  const [sneak, setSneak] = useState(false)
  const cv = useRef(null), box = useRef(null), st = useRef(null), F = useRef(null), foot = useRef(null), mini = useRef(null), top = useRef(null), J = useRef(null); J.current ??= makeJudge()
  const [, redraw] = useReducer((n) => n + 1, 0), [map, setMap] = useState(null), [near, setNear] = useState(null), [hud, setHud] = useState(null), [panel, setPanel] = useState(null), [toasts, setToasts] = useState([]), [fade, setFade] = useState(false), [title, setTitle] = useState(null), [pad, setPad] = useState(null), [stamp, setStamp] = useState(null), [found, setFound] = useState(null), root = useRef(null), [nearness, setNearness] = useState(() => { try { const v = window.localStorage.getItem('wk_zoom'); return ['0', '1', '2'].includes(v) ? +v : 1 } catch { return 1 } }), zoomR = useRef(null), wheelT = useRef(0), [won, setWon] = useState(null), [drill, setDrill] = useState(false), [fishing, setFishing] = useState(null), [cut, setCut] = useState(null), [tab, setTab] = useState('main'), [peek, setPeek] = useState(null), [aimFor, setAimFor] = useState(null), [relay, setRelay] = useState(null), [end, setEnd] = useState(null), [bump, setBump] = useState(0), [fast, setFast] = useState(() => { try { return window.localStorage.getItem('wk_fast') === '1' } catch { return false } })
  const [game, setGame] = useState(null), [grown, setGrown] = useState(null), [growing, setGrowing] = useState(false), playing = useRef(false); playing.current = !!game
  const told = useRef({}), leaseId = useRef(null), hp = useRef(null), wd = useRef({}), lastDo = useRef({}), whoRef = useRef('knight'), alive = useRef(true), busy = useRef(false), toastN = useRef(0), mapRef = useRef(null)
  const [collecting, setCollecting] = useState(false), [pickups, setPickups] = useState([])
  const pickupLine = !hud && !panel && !end && !fade && !game && pickups[0]
  const showFound = found && !hud && !panel && !end && !collecting && !pickups.length && !fade && !game
  const pet = companion(rpg.petId, rpg.farm)
  const [pickup, setPickup] = useState(() => { try { return window.localStorage.getItem('wk_pet_pickup') !== '0' } catch { return true } })
  const togglePickup = () => {
    sfx('tap'); setPickup(!pickup)
    try { window.localStorage.setItem('wk_pet_pickup', pickup ? '0' : '1') } catch { /* private window */ }
  }
  const W = () => FI.walkOf(R.current.farm), joined = () => R.current.party.filter((p) => p.joined).map((p) => p.id)
  const say = (text, o = {}) => { const id = ++toastN.current; setToasts((l) => [...l.slice(-4), { id, text, ...o }]); setTimeout(() => alive.current && setToasts((l) => l.filter((x) => x.id !== id)), o.ms || 2600) }
  const save = (patch) => R.current.walkSave(patch)
  const lost = useRef(null), here = () => { const c = lost.current; if (c) return { map: c.map, x: c.x, y: c.y, hp: hp.current, wd: wd.current } /* they fell: from that moment they are at the camp, whatever becomes of this page */; const a = st.current?.me; return { map: mapRef.current, x: +(a.x / 32).toFixed(2), y: +(a.y / 32).toFixed(2), hp: hp.current, wd: wd.current } }
  /** HP and wounds of the four, always together (lib/walk/hurt.js) */
  const hid = useRef(0), keepAt = () => { const s = st.current; if (!mapRef.current) return; save({ at: s?.fight && F.current ? { ...here(), ...HU.after(FT.left(F.current), landNow()) } : here() }) } // put away in the middle of a fight: he is as hurt as he was at that moment
  const body = (b) => { hp.current = b.hp; wd.current = b.wd }, well = () => HU.whole(hp.current, wd.current, joined())

  /* ---------- what stands on the map ---------- */
  const entsOf = (id) => {
    const m = MAPS[id], w = W(), f = R.current.farm, now = Date.now(), P = (c) => [c[0] * 32, c[1] * 32], out = []
    for (const c of m.camps || []) if (id !== 'town') { const [x, y] = P([c[1], c[2]]), left = HU.burns(w, c[0], now), lit = left > 0; out.push({ key: `camp:${c[0]}`, camp: c[0], x, y, prop: lit ? 'fire1' : 'fire0', solid: 18, act: lit ? 'พักที่กองไฟ' : 'จุดไฟ', th: lit ? 'กองไฟ' : 'กองไฟดับ', glow: lit ? 96 : 0, until: lit ? now + left : 0, h: 50, wide: 40 }) }
    for (const c of m.chests || []) { const [x, y] = P([c[1], c[2]]), on = !!w.open[c[0]]; out.push({ key: `chest:${c[0]}`, chest: c[0], x, y, pic: on ? 'chest_open' : 'chest_closed', w: 34, h: 34, solid: 12, act: on ? null : 'เปิดหีบ', th: on ? null : 'หีบ' }) }
    ;(m.gather || []).forEach((g, i) => { const [x, y] = P([g[2], g[3]]); if (FI.backAt(w.gt[`${id}:${i}`], `${id}:${i}`, 'gather') <= now) out.push({ key: `gather:${i}`, gather: i, map: id, x, y, prop: g[0], act: 'เก็บ', th: itemName(g[1]), h: 40 }) })
    for (const s of m.seeds || []) if (!w.open[s[0]]) { const [x, y] = P([s[1], s[2]]); out.push({ key: `find:${s[0]}`, find: s[0], x, y, prop: 'seed', act: 'เก็บต้นกล้า', th: 'ต้นกล้าเรืองแสง', glow: 34, h: 30 }) }
    for (const s of m.sights || []) { const [x, y] = P([s[1], s[2]]); out.push({ key: `find:${s[0]}`, find: s[0], sight: s[3], x, y, act: w.open[s[0]] ? null : 'หยุดดู', th: s[3], h: 20, near: 14 }) }
    for (const g of m.gates || []) if (!w.open[g.id]) { const [x, y] = P([g.x, g.y]); out.push({ key: `gate:${g.id}`, gate: g, x, y: y + 16, prop: g.look === 'thorn' ? 'thorn' : null, act: g.by ? (joined().includes(g.by) ? 'ให้ไพร์เผาหนาม' : 'ดู') : 'ดู', th: g.th, h: 40, near: 22, wide: 50 }) }
    if (m.boss && !bossUp(f, m.land)) { const [x, y] = P([m.boss[1], m.boss[2]]); out.push({ key: 'den', den: 1, x, y: y - 18, act: DEN[m.land][1], th: DEN[m.land][0], h: 40, near: 16 }) }
    if (WARP[id]) out.push({ key: 'warp', warp: 1, awake: 1, x: WARP[id][0] * 32, y: WARP[id][1] * 32, act: 'วาร์ป', th: 'แท่นวาร์ป', glow: 78, h: 76, near: 26, wide: 40 })
    if (m.fish) out.push({ key: 'water', water: 1, x: m.fish[0] * 32 + 16, y: m.fish[1] * 32 + 20, act: 'ตกปลา', th: 'จุดตกปลา', h: 24, near: 18, wide: 44 })
    { const t = trackOn(R.current.farm, id, todayBkk()); if (t?.clue != null) out.push({ key: 'track', track: t, prop: CLUES[t.clue], x: t.x * 32, y: t.y * 32, act: 'ดูรอย', th: ['รอยเท้าใหม่', 'รอยเล็บ', 'พุ่มไม้หัก'][t.clue], h: 46, near: 14, wide: 34, mark: '!' }) }
    if (RUINS[id]) { const r = RUINS[id], done = R.current.farm.walk?.ru?.[r.land] === todayBkk(); for (const q of r.stones) out.push({ key: `stone:${q.k}`, stone: q.k, prop: `gl_${q.k}${done || lit().includes(q.k) ? 1 : 0}`, x: q.x * 32, y: q.y * 32, solid: 13, ...(done ? {} : { act: `แตะหิน${SIGN[q.k]}` }), th: `หิน${SIGN[q.k]}`, h: 54, near: 8, wide: 24 }); out.push({ key: 'tablet', tablet: r.land, prop: 'tablet', x: r.tablet[0] * 32, y: r.tablet[1] * 32, solid: 15, act: 'อ่านแผ่นหิน', th: 'แผ่นหินเก่า', h: 52, near: 12, wide: 28 }) }
    if (id === 'town') {
      const T = R.current.town
      T.plots.forEach((b, i) => { const [x, y] = PLOTS[i] || []; if (x) out.push({ key: `plot:${i}`, plot: i, x: x * 32, y: y * 32 + 14, act: b ? 'ดูตึก' : 'สร้างตึก', th: b ? `${BUILDINGS[b.type].name} Lv ${b.lv}` : 'แปลงว่าง', h: b ? 96 : 60, near: b ? 6 : 16 }) })
      out.push({ key: 'hall', hall: 1, x: HALL_AT[0] * 32, y: HALL_AT[1] * 32 + 14, act: 'เข้าศาลากลาง', th: 'ศาลากลาง', h: 110, near: 10, mark: R.current.collectReady ? '✓' : T.landLv < 5 && R.current.landReady ? '!' : null })
      for (const p of PLACES) if (!p.who) out.push({ key: `place:${p.id}`, place: p.id, x: p.x * 32, y: p.y * 32 + 14, act: p.act || 'ใช้โต๊ะช่าง', th: p.th, h: p.id === 'fair' ? 120 : 92, near: 10, mark: p.id === 'fair' && fairWaits(R.current.farm) ? '★' : null })
      out.push({ key: 'oven', oven: 1, x: OVEN_AT[0] * 32, y: OVEN_AT[1] * 32 + 14, act: 'ใช้เตาอบ', th: 'ร้านขนมปัง', h: 96, near: 8 })
      out.push({ key: 'dummy', dummy: 1, x: 25.2 * 32, y: 28.4 * 32, prop: 'dummy', solid: 12, act: 'ฝึกจังหวะ', th: 'เสาฝึก', h: 62, wide: 34 }); const b = P(m.board), k = P(m.works); out.push({ key: 'board', board: 1, x: b[0], y: b[1], act: 'ดูสมุดเควสต์', th: 'กระดานเควสต์', h: 80, near: 14, wide: 44, mark: questList(R.current).some((q) => q.ready) ? '✓' : null }); out.push({ key: 'works', works: 1, x: k[0], y: k[1] + 52, act: 'ช่วยสร้างลานเมือง', th: 'งานสร้างเมือง', h: 30, near: 18 }) }
    addRoutes(st.current,id,w,out,folkOf(id),extraOf(id),lookOf(id))
    return out
  }
  const extraOf = (id) => {
    if (RUINS[id]) return [{ k: 'ruingate', x: RUINS[id].gate[0] * 32, y: RUINS[id].gate[1] * 32 }]
    if (id !== 'town') return []; const f = R.current.farm, s = worksStage(f), w = W(), out = [], at = WORKS_AT, T = R.current.town, L = T.landLv;
    out.push({ k: pictureOf('hall', T.town.hall), x: HALL_AT[0] * 32, y: HALL_AT[1] * 32 }); for (const p of PLACES) out.push({ k: p.k, x: p.x * 32, y: p.y * 32 })
    T.plots.forEach((b, i) => { const p = PLOTS[i]; if (p) out.push({ k: b ? pictureOf(b.type, b.lv) : 'plotsign', x: p[0] * 32, y: p[1] * 32 + (b ? 0 : 6), plot: i }) })
    T.decor.filter((d) => DECOR_PIC[d]).forEach((d, i) => { const p = DECOR_AT[i]; if (p) out.push({ k: 'decor', img: DECOR_PIC[d], x: p[0] * 32, y: p[1] * 32 }) })
    WORKS.forEach((k, i) => { if (i < s) out.push({ k: k.prop === 'fountain' && L >= 5 ? 'cfountain' : k.prop, x: at[k.prop][0] * 32, y: at[k.prop][1] * 32 }) }); if (s < WORKS.length) { const p = at[WORKS[s].prop]; out.push({ k: 'heap', x: p[0] * 32, y: p[1] * 32 }) }
    if (w.kit?.arch) out.push({ k: 'arch', x: 30 * 32, y: 34.6 * 32 }); if (w.kit?.octo) out.push({ k: 'octo', x: 34.2 * 32, y: 33.4 * 32 }); if (w.q?.['d:fa2']) out.push({ k: 'seedbed', x: 9.6 * 32, y: 43.6 * 32 }); return out
  }
  /** how the town looks: his level of Land. While the scene of a new level runs the old look stays until it turns */
  /** the stones he has touched since he came to this map */
  const stones = useRef({ seq: [], day: '' }), lit = () => (stones.current.day === todayBkk() ? stones.current.seq : [])
  const held = useRef(null), lookOf = (id) => (id === 'town' ? held.current || R.current.town?.landLv || 1 : 1)
  const folkOf = (id) => {
    if (id !== 'town') return []; const town = R.current.town?.npcs || [], l = questList(R.current)
    return Object.entries(FOLK).filter(([, o]) => !o.hired || town.includes(o.hired)).map(([npc, o]) => ({ key: npc, id: npc, npc, pic: npc, x: o.x * 32, y: o.y * 32, th: QUEST_GIVERS[npc] || NPC_BY_ID[o.hired]?.name || RESIDENTS.find((r) => r.sprite === npc)?.name, act: 'คุย', h: 48, wide: 36, mark: l.some((q) => q.npc === npc && q.ready) || mayHand(R.current, npc) ? '✓' : l.some((q) => q.npc === npc && !q.done && q.rep === 'S' && q.field) ? '!' : PLAY_WITH[npc] && waits(R.current.farm, PLAY_WITH[npc]) ? '★' : null })).concat(PLACES.filter((p) => p.who).map((p) => ({ key: `place:${p.id}`, id: `place:${p.id}`, place: p.id, pic: p.who[0], x: (p.x + p.who[2]) * 32, y: p.y * 32 + 16, th: `${p.who[1]} · ${p.th}`, act: 'เล่น', h: 48, wide: 36, near: 8, mark: waits(R.current.farm, p.what) ? '★' : null })))
  }
  const packsOf = (id) => { const t = trackOn(R.current.farm, id, todayBkk()); return FI.standing(R.current.farm, id, Date.now(), R.current.handCtx().fx.card?.glow || 0).map((p) => ({ ...p, name: p.kind === 'pack' ? null : MON_BY_ID[p.mons[0]].name })).concat(t?.lair ? [quarryPack(t, todayBkk())] : []) }
  /** the ways out of a map with the names of the places behind them, and what still closes them */
  /** how many more until the boss and the elite of this land are there, for the round map */
  const countOf = (id) => {
    const land = MAPS[id]?.land, f = R.current.farm, w = W(); if (!land) return null; const after = bossAfterOf(f), up = bossesUp(f, land), bk = `${mapsOf(land).find((k) => MAPS[k].boss)}:boss`, bt = FI.backAt(w.sp[bk], bk, 'boss') - Date.now(), ek = `${mapsOf(land).find((k) => MAPS[k].elite)}:elite`, er = w.sp[ek], el = er ? FI.eliteAt(f, land, ek) - Date.now() : 0
    return { boss: up ? (bt > 0 ? `บอสกลับใน ${Math.ceil(bt / 6e4)} นาที` : `บอสพร้อมสู้${up > 1 ? ` ×${up}` : ''}`) : `บอสอีก ${Math.max(1, after * ((f.bossKills?.[land] || 0) + 1) - (f.kills?.[land] || 0))} ตัว`, up: up > 0 && bt <= 0, elite: el > 0 ? (FI.eliteLeft(f, land, ek) ? `หัวหน้าอีก ${FI.eliteLeft(f, land, ek)} ตัว` : `หัวหน้าใน ${Math.ceil(el / 6e4)} นาที`) : 'หัวหน้าเดินอยู่' }
  }
  const doorsOf = (id) => MAPS[id].exits.map((e) => { const l = MAPS[e.to].land, u = l ? mapUnlocked(MAP_BY_ID[l], { level: R.current.level, realmTier: R.current.realm.tier }) : { ok: true }; return { e, th: MAPS[e.to].th, lock: u.ok ? null : `เปิดเมื่อถึง${u.why}` } })
  const fresh = () => { const s = st.current, id = mapRef.current; if (!s || !id) return; s.doors = doorsOf(id); s.gear = W().up; s.setEnts(entsOf(id), folkOf(id), extraOf(id), shutOf(id, W().open)); if (!s.fight) s.setPacks(packsOf(id)); s.night = isNight() ? 1 : 0; aim() }
  /** the arrow points to where the open walk leads: his own aim on the map sheet, else nothing */
  const goal = useRef(null), aim = () => { const s = st.current, g = goal.current; if (!s) return; if (!g) { s.aim = null; return } if (g.map === mapRef.current) { s.aim = { x: g.x * 32, y: g.y * 32 }; return } const e = exitTo(mapRef.current, g.map); const q = e && doorAt(st.current.m || build(mapRef.current, lookOf(mapRef.current)), e); s.aim = q ? { x: q[0], y: q[1] } : null }
  const enter = (id, at, quick = false) => {
    const go = () => { if (!alive.current) return; stones.current = { seq: [], day: '' }; lost.current = null; const L = R.current.town?.landLv || 1, seen = W().tl || 1; if (id === 'town' && seen < L) { held.current = seen; setTimeout(() => alive.current && mapRef.current === 'town' && grew(seen, L), quick ? 1500 : 900) } mapRef.current = id; setMap(id); if (!MAPS[id].land) { st.current.sneak = false; setSneak(false) } st.current.doors = doorsOf(id); setTitle({ id, n: Date.now() }); setNear(null); const mates = joined().filter((m) => m !== 'knight'); if (W().escort) mates.push('scout'); st.current.broken = !W().open.g_bridge; st.current.load(id, { x: at.x * 32, y: at.y * 32 }, { look: lookOf(id), shut: shutOf(id, W().open), packs: packsOf(id), ents: entsOf(id), folk: folkOf(id), extra: extraOf(id), mates }); st.current.night = isNight() ? 1 : 0; if (id === 'town' && !well()) { body(HU.full(joined())); say('กลับถึงเมือง พักจน HP เต็ม แผลหายหมดแล้ว', { e: '💗' }) } const w0 = R.current.farm.walk || {}, old = !!w0.wp?.[id] || (WP.been(R.current.farm, id) && w0.at?.map !== id); save({ at: { ...here(), x: at.x, y: at.y }, camps: { ...W().camps, town: 1 }, wp: { ...W().wp, [id]: 1 } }); if (!old && !quick) setTimeout(() => alive.current && say(`แท่นวาร์ปของ${MAPS[id].th}ตื่นแล้ว กลับมาที่นี่ได้ทุกเมื่อ`, { img: 'wk_warpicon', ms: 3600 }), 900); if (at.warp) st.current.beamUp(false); aim(); setFade(false); redraw() }
    if (quick) return go(); st.current?.let(); setFade(true); sfx('dash'); setTimeout(go, 260)
  }

  /** from stone to stone: the party goes up here and comes down there */
  const warping = useRef(false), [going, setGoing] = useState(false), warpTo = async (id) => {
    if (warping.current || id === mapRef.current) return; warping.current = true; setGoing(true); setPanel(null); goal.current = null; const s = st.current; await s.beamUp(true); warping.current = false; if (!alive.current) return; setGoing(false); setPanel(null); if (s.fight) return
    if (id === 'home') { body(HU.full(joined())); save({ at: { ...here(), map: 'town', x: 30, y: 48.8 } }); lost.current = { map: 'town', x: 30, y: 48.8 }; onClose(); openLand('warp'); return } // at home they rest, as in the town
    enter(id, { ...WP.stepOut(id), warp: 1 })
  }

  // Both hands and paws use the same live node. Nothing else on the map is an automatic action.
  const gather = (e) => {
    const s = st.current
    if (!s || s.fight || s.paused || warping.current || mapRef.current !== e.map) return null
    // Periodic map refreshes replace entity objects while the same action button stays up.
    const node = s.ents.find((q) => q.key === e.key)
    if (!node) return null
    const r = R.current.walkGather(e.map, e.gather)
    s.ents = s.ents.filter((q) => q !== node)
    if (!r) return null
    if (motionOn().full) s.leaf(e.x, e.y - 14, 8, ['#4ade80', '#166534'])
    return { k: 'item', id: r.k, n: r.n, x: e.x, y: e.y, t: 0 }
  }

  /* ---------- start and stop ---------- */
  useEffect(() => {
    alive.current = true; const w = W(), at0 = w.at?.map && MAPS[w.at.map] ? w.at : { map: 'town', x: 30, y: 24.8 }, saved = at0.hp || {}; { const old = at0.wd || {}, slept = at0.t && Date.now() - at0.t >= HU.SLEPT, hurt = !HU.whole(saved, old, joined()); if (slept) { body(HU.full(joined())); if (hurt && at0.map !== 'town') setTimeout(() => alive.current && say('หายไปพักใหญ่ ทีมหายดีแล้ว HP เต็ม', { e: '💗', ms: 3400 }), 900) } else body({ hp: Object.fromEntries(joined().map((m) => [m, saved[m] > 0 ? saved[m] : 1])), wd: Object.fromEntries(joined().map((m) => [m, old[m] || 0])) }) }
    const s = (st.current = new Stage(cv.current, { onTouch: (p, first, attack) => meet.current(p, first, attack), onUse: (e) => use.current(e), onNear: (e) => setNear(e), onExit: (e, tell) => leave.current(e, tell), onUnit: (id, part) => pick.current(id, part), onGround: (k) => tellGround.current(k), onVent: () => burned.current(), onGather: gather, onCollect: setCollecting, onPick: (p) => picked.current(p), onRest: (l) => say(`เก็บที่เหลือให้แล้ว ${l.reduce((a, p) => a + p.n, 0)} ชิ้น`, { e: '🎒' }) })), fit = () => { const r = box.current.getBoundingClientRect(); s.size(r.width, r.height, Math.min(3, window.devicePixelRatio || 1)) }; s.zoom = nearness; fit(); const o = new ResizeObserver(fit); o.observe(box.current); if (import.meta.env.DEV) window.__walk = { J, s, F, FT, meet, use, enter, hp, R, open: setPanel, play: setGame } // for the browser tests
    const land = start && Object.keys(MAPS).find((k) => MAPS[k].land === start || k === start), open = !land || !MAPS[land].land || mapUnlocked(MAP_BY_ID[MAPS[land].land], { level: rpg.level, realmTier: rpg.realm.tier }).ok
    // the door outside is no way to get well: who is hurt out there goes on where he stands (else town and back would be a free camp fire)
    if (startAt?.warp && land && open) enter(land, startAt, true)
    else if (land === 'town' && MAPS[at0.map].land && !well()) { enter(at0.map, at0, true); setTimeout(() => alive.current && say(`ทีมยังเจ็บอยู่ใน${MAPS[at0.map].th} เดินกลับเมือง พักข้างกองไฟ หรือใช้ยาก่อน`, { ms: 4600 }), 700) }
    else if (land && open && MAPS[at0.map].land !== MAPS[land].land) { enter(land, MAPS[land].land ? arrive(land) : startAt || { x: 30, y: 24.8 }, true) } else enter(at0.map, land === at0.map && startAt ? startAt : at0, true)
    const key = (on) => (e) => { if (warping.current || playing.current) return; if (e.target.closest?.('input,textarea')) return; if (KEYS[e.code]) { if (!on) s.key(KEYS[e.code], false); else if (!s.fight && !s.paused) { e.preventDefault(); setShortcuts(false); s.key(KEYS[e.code], on) } return } if (!on || e.repeat) return; if (e.code === 'KeyQ' && !s.fight && !s.paused && !s.rod) { e.preventDefault(); setShortcuts(false); s.dash(); return } if (e.code === 'Escape') { e.preventDefault(); esc.current(); return } if (['Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract'].includes(e.code) && !e.ctrlKey && !e.metaKey) { zoomR.current?.(/Minus|Subtract/.test(e.code) ? -1 : 1); return } if (s.rod) return; if (['Space', 'KeyE', 'Enter'].includes(e.code)) { if (e.target.closest?.('button') && e.code !== 'KeyE' && !busy.current && !J.current.on) return; e.preventDefault(); if (J.current.on) J.current.down(e.timeStamp || performance.now(), e.code); else if (s.fight) skip.current?.(); else if (nearR.current && !s.paused) use.current(nearR.current) } else if (s.fight && /^Digit[1-5]$/.test(e.code)) hot.current(+e.code.slice(5) - 1) }
    const dn = key(true), up = (e) => { if (['Space', 'KeyE', 'Enter'].includes(e.code) && J.current.on) J.current.up(e.timeStamp || performance.now(), e.code); key(false)(e) }, off = () => s.let(), vis = () => { if (document.hidden) { s.let(); away.current?.(); keepAt(); hid.current = Date.now(); R.current.walkAway(leaseId.current) } else { R.current.walkTake(leaseId.current); if (hid.current && Date.now() - hid.current >= HU.SLEPT && !s.fight && !well()) { body(HU.full(joined())); save({ at: here() }); say('หายไปพักใหญ่ ทีมหายดีแล้ว HP เต็ม', { e: '💗', ms: 3400 }); redraw() } hid.current = 0 } }; addEventListener('keydown', dn); addEventListener('keyup', up); addEventListener('blur', off); document.addEventListener('visibilitychange', vis); const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    const me = (leaseId.current = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`); R.current.walkTake(me); const keep = setInterval(() => { if (!document.hidden) R.current.walkTake(me) }, 6e4)
    const id = setInterval(() => { if (!s.fight && !s.paused) fresh() }, 20e3)
    return () => { alive.current = false; clearInterval(id); clearInterval(keep); setTimeout(() => R.current.walkLeave(me), 0); keepAt(); if (s.fight) R.current.walkHold(null); s.stop(); o.disconnect(); removeEventListener('keydown', dn); removeEventListener('keyup', up); removeEventListener('blur', off); document.removeEventListener('visibilitychange', vis); document.body.style.overflow = prev; setHeat(0) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    st.current?.loot.setPet(pet, pickup)
    if (!pet && !told.current.noPet) {
      told.current.noPet = true
      try {
        if (window.localStorage.getItem('wk_pet_hint')) return
        window.localStorage.setItem('wk_pet_hint', '1')
      } catch { /* once this walk */ }
      say('เลือกเพื่อนมาช่วยเก็บของได้ที่ Party › Pets', { ms: 4800 })
    }
  }, [pet?.id, pet?.tier, pickup]) // eslint-disable-line react-hooks/exhaustive-deps
  const canWalk = !!map && !hud && !panel && !end && !fishing && !drill && !game && !fade && !going
  if (shortcuts && !canWalk) setShortcuts(false)
  useEffect(() => { const s = st.current, el = top.current; if (!s || !el) return; s.mini = mini.current
    const controls = root.current.querySelector('.wk-controls')
    const notice = root.current.querySelector(showFound ? '.wk-found' : '.wk-toasts')
    const f = () => {
      s.tools = controls?.getBoundingClientRect()
      s.notice = notice?.getBoundingClientRect()
      const bag = el.querySelector('[data-testid="walk-bag"]')?.getBoundingClientRect()
      if (bag) s.bag = { x: bag.x + bag.width / 2, y: bag.y + bag.height / 2 - 7 }
      s.brow = el.getBoundingClientRect().height; s.safeBottom = parseFloat(getComputedStyle(root.current).getPropertyValue('--south')) || 0; s.sill = (window.innerWidth < 900 ? 64 : 0) + s.safeBottom
    }
    f(); const o = new ResizeObserver(f); o.observe(el); if (notice) o.observe(notice); if (controls) o.observe(controls)
    return () => o.disconnect()
  }, [map, canWalk, showFound, leftHand, near]) // eslint-disable-line react-hooks/exhaustive-deps
  const inFight = !!hud, big = hud?.big; useEffect(() => { if (!map) return; const off = pushTheme(inFight ? (big ? 'boss' : 'battle') : map === 'town' ? 'town' : MAPS[map].land); setHeat(big ? 2 : 0); return off }, [map, inFight, big])
  useEffect(() => { if (st.current) st.current.paused = !!panel || !!end || fade || drill || going || !!game || growing }, [panel, end, fade, drill, going, game, growing]); useEffect(() => { if (st.current) st.current.asleep = !!game }, [game]); useEffect(() => { if (root.current) root.current.dataset.fish = fishing ? 1 : '' }, [fishing])
  useEffect(() => { if (st.current) st.current.speed = fast ? 2 : 1; try { window.localStorage.setItem('wk_fast', fast ? '1' : '0') } catch { /* private */ } }, [fast, map])
  useEffect(() => {
    const s = st.current, el = foot.current, info = root.current?.querySelector('.wk-info')
    if (!s || !el || !info) return
    const focus = root.current.querySelector('.wk-focus')
    const measure = () => {
      const field = box.current.getBoundingClientRect(), read = info.getBoundingClientRect(), pad = el.getBoundingClientRect()
      const rail = field.width < window.innerWidth - 30
      s.signTop = !rail && read.width > field.width * 0.7 ? read.bottom : top.current.getBoundingClientRect().bottom
      el.style.setProperty('--beat-top', s.signTop + 'px')
      focus.style.bottom = (window.innerHeight-pad.top)+'px'
      s.panel(rail ? 0 : field.bottom - pad.top + focus.offsetHeight)
    }
    const observer = new ResizeObserver(measure); [box.current, top.current, el, info, focus].forEach((q) => observer.observe(q))
    measure(); return () => observer.disconnect()
  }, [inFight])
  const sig = JSON.stringify([rpg.farm.walk?.atlas, rpg.farm.walk?.visits, rpg.farm.walk?.questTrail, rpg.farm.walk?.trailRun, rpg.farm.walk?.open, rpg.farm.walk?.camps, rpg.farm.walk?.q, rpg.farm.kills, rpg.farm.walk?.sp, rpg.farm.walk?.kit?.arch, rpg.farm.walk?.kit?.octo, rpg.farm.walk?.qr, rpg.farm.walk?.ru, rpg.town?.plots, rpg.town?.town?.hall, rpg.town?.decor, rpg.town?.npcs, rpg.collectReady]); useEffect(() => { const s = st.current; if (!s?.m) return; const b = !W().open.g_bridge; if (b !== s.broken) { s.broken = b; s.paint(s.m) } fresh() }, [sig]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- the town that grows ---------- */
  /** a game of a place of the town: played over the walk, afterwards he stands where he stood */
  const playGame = (on) => { setPanel(null); setGame(on) }
  /** the town changes before his eyes from one level of Land to another */
  const grew = async (from, to) => {
    const s = st.current; setPanel(null); if (!s || mapRef.current !== 'town') return; held.current = from; setGrowing(true); const was = s.k0; if (s.steps) s.k0 = s.steps[0]; await s.wait(700); if (!alive.current) return
    held.current = null; save({ tl: to }); sfx('ult'); s.doors = doorsOf('town'); const p = s.grow('town', { look: to, shut: shutOf('town', W().open), packs: [], ents: entsOf('town'), folk: folkOf('town'), extra: extraOf('town'), mates: s.mates }); s.night = isNight() ? 1 : 0
    for (const [ms, k] of [[200, 'boom'], [650, 'clash'], [1100, 'boom'], [1500, 'clash']]) setTimeout(() => { if (!alive.current) return; sfx(k); if (motionOn().full) for (let i = 0; i < 5; i++) s.dust(s.me.x + (Math.random() - 0.5) * 420, s.me.y + (Math.random() - 0.5) * 420, 5, '#cbbfa8') }, ms)
    await p; if (!alive.current) return; sfx('win'); setGrown({ lv: to }); setTimeout(() => { if (!alive.current) return; setGrowing(false); if (s.steps) s.k0 = was }, 900); setTimeout(() => alive.current && setGrown(null), 4200); redraw()
  }
  const built = ({ i, up }) => { const s = st.current; setPanel(null); sfx('build'); setTimeout(() => { if (!alive.current || !s) return; fresh(); (s.fresh ??= {})[i] = s.t; const [x, y] = PLOTS[i]; s.dust(x * 32, y * 32, 14, '#cbbfa8'); s.chips(x * 32, y * 32 - 40, 16, ['#fde047', '#fff7ad', '#c08457']); sfx('levelup'); const b = R.current.town.plots[i]; say(up ? `${BUILDINGS[b.type].name} ขึ้นเป็น Lv ${b.lv}` : `สร้าง${BUILDINGS[b.type].name}แล้ว`, { e: '🏠' }) }, 220) }

  /* ---------- the deeper hunt: tracks, the old stones, the fire, a ride ---------- */
  const follow = (t, to) => { setPanel(null); if (!R.current.walkTrack(t.land, t.clue, t.day)) { say('รอยนี้จางไปแล้ว ลองหารอยใหม่ของวันนี้'); fresh(); return } sfx('page'); const T = trail(t.land, todayBkk()), at = t.clue < 2 ? T.clues[t.clue + 1] : T.lair; goal.current = { map: to, x: at.at[0], y: at.at[1] }; setTimeout(() => { fresh(); aim() }, 60); say(t.clue < 2 ? `รอยต่อไปอยู่ที่${MAPS[to].th} ตามลูกศรบนแผนที่ไป` : `รังของ${t.q.th}อยู่ที่นี่ ย่องเข้าหลังได้ตีก่อน`, { e: '🐾', ms: 4200 }) }
  const touch1 = (k, e) => {
    const s = st.current, map0 = mapRef.current, r = RUINS[map0], day = todayBkk(), order = riddle(r.land, day).order, was = lit(), seq = [...was, k]; if (was.includes(k)) { sfx('tick'); return }
    if (order[seq.length - 1] !== k) { stones.current = { seq: [], day }; sfx('snap'); s.shake = 0.5; say('แสงดับหมดทุกก้อน ลองอ่านแผ่นหินอีกที', { ms: 2600 }); fresh(); return }
    stones.current = { seq, day }; sfx(['note1', 'note2', 'note3', 'perfect'][seq.length - 1]); s.chips(e.x, e.y - 30, 14, ['#5eead4', '#a7f3d0', '#fff']); fresh(); if (seq.length < 4) return
    setTimeout(() => { if (!alive.current || st.current !== s) return; const g = R.current.walkRuin(map0, day); if (!g || mapRef.current !== map0) return; const x = r.gate[0] * 32, y = r.gate[1] * 32; sfx('rumble'); s.shake = 1.1; s.dust(x, y, 18, '#cbbfa8'); s.chips(x, y - 40, 24, ['#5eead4', '#fde047', '#fff7ad']); setTimeout(() => sfx('fanfare'), 320); s.loot.spill(s, [...Object.entries(g.kit).map(([q, n]) => ({ k: 'thing', id: q, n, rare: 1 })), { k: 'seed', id: g.seed, n: g.n, rare: 1 }], x, y + 26, 0.9); fresh(); if (g.page != null) setTimeout(() => alive.current && !st.current?.fight && setPanel({ k: 'page', land: g.land, n: g.page + 1 }), 1500) }, 620)
  }
  const talkOf = () => (near?.camp && near.camp !== 'town' && HU.burns(W(), near.camp) > 0 ? FRIENDS.filter((w) => joined().includes(w)).map((w) => freshTalk(R.current.farm, w, todayBkk())).find(Boolean) : null)
  const mountOf = () => { const L = landOf(R.current.farm), k = L.sd?.k; return L.n.saddle > 0 && k && R.current.farm.ring?.own?.[k] && MON_BY_ID[k] ? { id: k, glow: !!R.current.farm.ring.own[k].glow } : null }, [riding, setRiding] = useState(false), rideOn = () => { const m = mountOf(), s = st.current; if (!m || !s) return; const on = !s.me.ride; s.me.ride = on ? m : null; setRiding(on); sfx(on ? 'dash' : 'pickup'); s.dust(s.me.x, s.me.y, 8, '#cbbfa8') }

  /* ---------- in the field ---------- */
  /** the first time in a visit that a ground behaves in its own way it says so once */
  const tellGround = useRef(null); tellGround.current = (k) => { const t = { mud: 'โคลน เดินช้าลง อ้อมได้ก็อ้อม', ice: 'น้ำแข็งลื่น ปล่อยปุ่มแล้วยังไถลต่อ', storm: 'พายุทรายมา มอนมองไม่ค่อยเห็นเรา ย่องได้ง่าย' }[k]; if (k === 'storm') sfx('wind'); else if (k === 'ice') sfx('slide'); if (!t || told.current[k]) return; told.current[k] = 1; say(t, { ms: 3400 }) }
  const burned = useRef(null); burned.current = () => { hp.current = Object.fromEntries(Object.entries(hp.current).map(([k, v]) => [k, Math.max(Math.min(v, 0.1), v - VENT.hurt)])); sfx('hurt'); say('โดนปล่องไฟ HP ลด 5% ดูแสงเตือนก่อนเดินผ่าน', { e: '🔥' }); redraw() }
  const nearR = useRef(null); nearR.current = near && !panel && !hud ? near : null
  const leave = useRef(null); leave.current = (e, tell = true) => {
    if (e.to === 'home') { sfx('dash'); keepAt(); onClose(); openLand('gate'); return true }
    if (MAPS[e.to].land) { const u = mapUnlocked(MAP_BY_ID[MAPS[e.to].land], { level: R.current.level, realmTier: R.current.realm.tier }); if (!u.ok) { if (tell) say(`ทางนี้เปิดเมื่อถึง${u.why}`, { e: '🔒' }); return false } } enter(e.to, { x: e.x, y: e.y }); return true
  }
  const use = useRef(null); use.current = (e) => {
    if (!e?.act || warping.current || st.current?.fight || st.current?.paused) return; const s = st.current; s.let()
    if (e.strike) { strike(s,e.strike); return }
    if (e.route) { setPanel({ k: 'survey', e, stage: st.current }); return }
    if (e.track) { sfx('open'); setPanel({ k: 'track', t: { ...e.track, day: todayBkk() } }); return } if (e.tablet) { sfx('page'); setPanel({ k: 'tablet', land: e.tablet }); return } if (e.stone) { touch1(e.stone, e); return }
    if (e.place) { sfx('open'); setPanel({ k: 'place', id: e.place }) } else if (e.oven) { sfx('open'); setPanel({ k: 'oven' }) } else if (e.plot != null) { sfx('open'); setPanel({ k: 'plot', i: e.plot }) } else if (e.hall) { sfx('open'); setPanel({ k: 'hall' }) }
    else if (e.npc) { sfx('open'); voice(e.npc, 4); setPanel({ k: 'talk', npc: e.npc }) } else if (e.dummy) practise.current(e); else if (e.board) { sfx('open'); setPanel({ k: 'quests' }) } else if (e.works) { sfx('open'); setPanel({ k: 'works' }) } else if (e.warp) { sfx('open'); setPanel({ k: 'warp' }) }
    else if (e.camp) { const left = HU.burns(W(), e.camp); if (left > 0) rest0(e); else if (!HU.known(W(), e.camp)) kindle(e, null); else { sfx('open'); setPanel({ k: 'fire', ent: e }) } }
    else if (e.water) { const z = ZONE_OF[MAPS[mapRef.current].land || 'town'], pd = R.current.farm.pond || {}; if (!zoneOpen(pd, z)) { say(`น้ำนี้ตกได้เมื่อพบปลาครบ ${ZONE[z].need} ชนิด ตอนนี้ ${kindsFound(pd)}`, { ms: 3400 }); return } sfx('open'); setFishing({ x: e.x, y: e.y, area: MAPS[mapRef.current].fish[2].map((v) => v * 32), place: MAPS[mapRef.current].land || 'town' }) }
    else if (e.gather != null) { const it = gather(e); if (it) { sfx('pickup'); s.loot.toss(s, it, e.x, e.y) } }
    else if (e.chest) { const r = R.current.walkFind(e.chest); if (r) { sfx('perfect'); s.chips(e.x, e.y - 18, 22, ['#fde047', '#f59e0b', '#fff7ad']); s.loot.spill(s, Object.entries(r).map(([k, n]) => ({ k: 'thing', id: k, n, rare: 1 })), e.x, e.y, 0.9) } setTimeout(fresh, 60) }
    else if (e.find) { if (R.current.walkFind(e.find)) { sfx('perfect'); s.chips(e.x, e.y - 14, 14, ['#bbf7d0', '#4ade80', '#fff']); say(e.sight ? `จำภาพ${e.sight}ไว้แล้ว` : 'เก็บต้นกล้าเรืองแสงแล้ว', { e: e.sight ? '👁️' : '🌱' }) } setTimeout(fresh, 60) }
    else if (e.gate) { if (e.gate.by && joined().includes(e.gate.by)) { sfx('el_fire'); s.strip('flamepillar', e.x, e.y - 22, 80, 900); s.strip('firenova', e.x, e.y - 20, 90, 700); R.current.walkFind(e.gate.id); say('หนามไหม้หมดแล้ว ทางลัดเปิด', { e: '🔥' }); setTimeout(fresh, 420) } else setPanel({ k: 'say', title: e.gate.th, text: e.gate.say }) }
    else if (e.den) { const f = R.current.farm, land = MAPS[mapRef.current].land, left = Math.max(1, bossAfterOf(f) * ((f.bossKills?.[land] || 0) + 1) - (f.kills?.[land] || 0)); setPanel({ k: 'say', title: DEN[land][0], text: `${DEN[land][2]} ล่าใน${SHORT[land]}อีก ${left} ตัว ${D_BOSS(land)}ถึงจะตื่น นับทั้งที่ล่าเองและที่ทีมล่าให้` }) }
  }
  /** beside a fire that burns: everybody is well again, as often as he likes while it lasts */
  const rest0 = (e) => { const s = st.current; body(HU.full(joined())); sfx('heal'); warm(e); save({ at: { ...here(), camp: e.camp } }); say('พักแล้ว HP เต็ม แผลหายหมด', { e: '🔥' }); redraw(); if (e.camp === 'f3a' && W().escort) arrived(s) }
  const warm = (e) => { const s = st.current; s.strip('flamepillar', e.x, e.y - 26, 54, 700); for (const id of joined()) { const p = s.spotOf(id); s.strip('healburst', p.x, p.y - 24, 40, 700) } }
  const arrived = (s) => { R.current.walkEscort(); s.mates = s.mates.filter((m) => m !== 'scout'); say('ส่งหน่วยสอดแนมถึงกองไฟแล้ว กลับไปรับรางวัลที่หัวหน้ากิลด์', { e: '📜', ms: 4200 }) }
  /** light it (the first time on a map with what lies there): three minutes, and everybody is well */
  const kindle = (e, need) => {
    const s = st.current, b = HU.full(joined()); if (!R.current.walkFire(e.camp, need, { ...here(), ...b })) { sfx('error'); say('ของไม่พอจุดไฟ'); return }
    body(b); setPanel(null); sfx('el_fire'); warm(e); say(need ? 'ไฟติดแล้ว HP เต็ม อยู่ได้ 3 นาที' : 'จุดไฟแล้ว HP เต็ม อยู่ได้ 3 นาที ดับแล้วต้องหาของมาจุดใหม่ แต่กลับมาที่นี่ได้เสมอ', { e: '🔥', ms: need ? 2600 : 4600 }); if (e.camp === 'f3a' && W().escort) arrived(s); setTimeout(fresh, 60); redraw()
  }
  // Counts and the equipment offer share the same space. Start each timer only when it is visible.
  const backlog = pickups.length > 1
  useEffect(() => {
    if (!pickupLine) return
    const id = setTimeout(() => setPickups((q) => q[0] === pickupLine ? q.slice(1) : q), backlog ? 1500 : pickupLine.rare ? 4200 : 2800)
    return () => clearTimeout(id)
  }, [pickupLine, backlog])
  useEffect(() => { if (!showFound) return; const id = setTimeout(() => setFound(null), 12e3); return () => clearTimeout(id) }, [found, showFound])
  /** a fire of this map goes out */
  const fireAt = map && (MAPS[map].camps || []).map((c) => (c[0] === 'town' ? 0 : HU.burns(rpg.farm.walk, c[0]) > 0 ? rpg.farm.walk.lit[c[0]][0] : 0)).find((t) => t > Date.now()); useEffect(() => { if (!fireAt) return; const id = setInterval(() => { redraw(); if (fireAt <= Date.now()) { clearInterval(id); if (!st.current?.fight) { fresh(); sfx('hiss'); say('กองไฟดับแล้ว', { ms: 2200 }) } } }, 1000); return () => clearInterval(id) }, [fireAt]) // eslint-disable-line react-hooks/exhaustive-deps
  /** things that work out here */
  const applyThing = (id, who = null) => {
    const s = st.current, all = joined(), up = W().up || {}, H = (v, l = all) => { const boost = up.stew > 0 ? 1.2 : 1, h = { ...hp.current }, w = { ...wd.current }; for (const m of l) { const q = HU.heal(h, w, m, v * boost); h[m] = q.hp; w[m] = q.wd } body({ hp: h, wd: w }); for (const m of l) { const p = s.spotOf(m); s.strip('healburst', p.x, p.y - 24, 42, 700) } sfx('heal') }
    const cure = HU.HEALS[id]; let patch = {}
    if (cure && (who ? HU.whole(hp.current, wd.current, [who]) : well())) { say('HP เต็มอยู่แล้ว เก็บไว้ก่อน'); return }
    if (id === 'bait') { const p = s.packs.filter((q) => q.kind === 'pack').sort((a, b) => Math.hypot(a.px - s.me.x, a.py - s.me.y) - Math.hypot(b.px - s.me.x, b.py - s.me.y))[0]; if (!p || Math.hypot(p.px - s.me.x, p.py - s.me.y) > 420) { say('แถวนี้ไม่มีมอนใกล้พอ'); return } if (!R.current.walkUse(['bait'])) return; s.lure(p); s.safe = Math.max(s.safe, 1); say('มอนได้กลิ่นแล้ว รอให้มันก้มกิน แล้วเดินเข้าหลัง', { thing: 'bait' }); setPanel(null); return }
    if (id === 'recall') { setPanel({ k: 'map', recall: true }); return }
    if (id === 'whistle' || id === 'notes') { if (up[id]) { say('เตรียมไว้สำหรับไฟต์ถัดไปแล้ว'); return } patch = { up: { ...up, [id]: 1 } } } if (id === 'stew' || id === 'whet' || id === 'mantle') { if (id !== 'stew' && up[id]) { say(`ยังเหลืออีก ${up[id]} ไฟต์`); return } patch = { up: { ...up, [id]: 3 } } }
    if (DISH[id]?.up) { const [k, n] = Object.entries(DISH[id].up)[0]; if ((up[k] || 0) >= n) { say(k === 'notes' ? 'เตรียมไว้สำหรับไฟต์ถัดไปแล้ว' : `ยังเหลืออีก ${up[k]} ไฟต์`); return } patch = { up: { ...up, [k]: n } } }
    if (CRAFTS[id]?.mins) { if (lasts(W(), id)) { say('ยังมีผลอยู่ เก็บไว้ก่อน'); return } patch = { up: { ...up, [id]: Date.now() + CRAFTS[id].mins * 6e4 } } }
    if (!R.current.walkUse([id], patch)) return
    if (CRAFTS[id]?.mins) s.gear = patch.up
    if (cure) { H(cure[0], cure[1] === 'all' ? all : [who || [...all].sort((a, b) => hp.current[a] - hp.current[b])[0]]); if (id === 'frame') s.strip('flamepillar', s.me.x + 26, s.me.y - 20, 44, 1100) } else sfx('perfect')
    say(`ใช้${thingTh(id)}แล้ว`, { thing: id }); save({ at: here() }); redraw()
  }

  /* ---------- a fight ---------- */
  const look = () => { const S = F.current; if (!S) return; setHud({ S, target: st.current.fight?.target, turn: S.turn, mana: S.mana, line: FT.order(S, 8), trial: S.trial && { ...S.trial }, hp: Object.fromEntries(S.units.filter((u) => u.side === 'us').map((u) => [u.id, [u.hp, u.max, u.poison > 0, u.ward > 0, !!u.def, u.bomb?.n || 0, Object.keys(FT.AILS).filter((k) => u[k] > 0 || u[k] === true)]])), big: S.units.some((u) => u.kind === 'boss'), busy: busy.current, items: S.items, n: S.turns }); const s = st.current; s.busy = busy.current; s.nextFoe = FT.order(S, 8).find((id) => id.startsWith('f') && id !== 'fall' && FT.unit(S, id)?.side === 'foe') }
  const meet = useRef(null); meet.current = async (p, first, attack) => {
    if (F.current || st.current?.fight) return
    if (W().questTrail?.kind==='escort' && activeEvent(W(),W().questTrail.map)) {
      save({questTrail:null})
      say('คาราวานหลบกลับไปแล้ว กลับไปเริ่มใหม่ได้')
    }
    const s = st.current, c = R.current.handCtx(), w = W(), up = { ...(w.up || {}) }; let mons = p.mons.map((id, i) => ({ id, glow: !!p.glow?.[i] }));
    if (up.whistle && p.kind === 'pack' && mons.length > 1) { mons = mons.slice(0, -1); p.all = p.mobs; p.mobs = p.mobs.slice(0, -1); delete up.whistle; save({ up }); say('นกหวีดแยกออกไปได้ 1 ตัว', { thing: 'whistle' }) }
    if (up.mantle && first !== 'us' && p.kind !== 'boss') { first = 'us'; if (--up.mantle < 1) delete up.mantle; save({ up }); say('ผ้าคลุมเงาพาเข้าหลังมอน', { thing: 'mantle' }) }
    const even = (w.level || 'even') === 'even', ids = mons.map((m) => m.id), base = FT.strength(c.power, normalsOf(MAP_BY_ID[MAPS[mapRef.current].land])[0], c.fx).them, power = even ? FI.evenPower(c.power, base, p.kind) : c.power
    s.me.v = 0; s.safe = 99; const enc = { id: p.id, key: p.key }, meta = { pack: p, enc, mons, even: power < c.power }
    if (!p.echo && !even && first === 'us' && !p.quarry && FT.outclassed(c.power, ids, c.fx)) { // one stroke, no fight
      s.paused = true; const res = payOut(meta); for (const m of p.mobs) { s.px(blow('fire', m.x, m.y - 24, m.y, 64, { crit: true })); s.num(m.x, m.y - 44, fmtDmg(c.power * 12), 'crit', 1.3) } sfx('crit'); s.shake = 0.7; await s.wait(380); if (!alive.current || st.current !== s) return; for (const m of p.mobs) s.strip('vanishpoof', m.x, m.y - 24, 60, 420); s.packs = s.packs.filter((q) => q !== p); s.paused = false; s.safe = 1.6; after(meta, res); if (res.xp > 0 && p.kind === 'pack') say(`EXP +${res.xp}`, { e: '✨', ms: 1900 }); return
    }
    const S = FT.begin({ power, fx: c.fx, party: c.party.map((m) => ({ ...m, hp: hp.current[m.id] ?? 1, wd: wd.current[m.id] || 0 })), foes: ids, stance: c.stance, first, ranks: c.skills, loadout: w.load || {}, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, shadow: c.shadow, reads: w.reads, notes: !!up.notes || !!p.quarry, known: p.quarry ? { ...R.current.farm.dex, [ids[0]]: 99 } : R.current.farm.dex || {}, named: p.echo || (p.quarry ? { name: QUARRY_BY_ID[p.quarry].th, ...MORE } : null), trust: trustAll(R.current.farm), glow: mons.map((m) => m.glow), whet: up.whet > 0, warm: lasts(w, 'cloak') }); lastDo.current = {}; setPeek(null); S.ups = up.stew > 0 ? 0.2 : 0
    if (attack==='perfect') S.mana = Math.min(FT.MANA.max, S.mana+1)
    if (up.notes || up.stew || up.whet) { if (up.whet && --up.whet < 1) delete up.whet; if (up.notes) delete up.notes; if (up.stew) { up.stew--; if (!up.stew) delete up.stew } save({ up }) }
    if (p.kind === 'boss' && !p.echo) R.current.walkHold(MAPS[mapRef.current].land); F.current = S; S.meta = meta; setTitle(null); busy.current = true; setTab('main'); setAimFor(null); s.begin(S, p); mons.forEach((m, i) => { s.fight.V[`f${i}`].glow = m.glow }); sfx(p.kind === 'boss' ? 'roar' : 'clash'); s.shake = 0.5; look()
    s.quiet = true; const B = bigOf(ids[0]); if (p.kind !== 'pack' || p.quarry) { setCut({ k: 'foe', pic: B ? null : `mon_${ids[0]}`, big: B, name: p.echo?.name || (p.quarry ? QUARRY_BY_ID[p.quarry].th : MON_BY_ID[ids[0]].name), sub: p.kind === 'boss' ? 'BOSS' : p.quarry ? 'QUARRY' : 'ELITE' }); await s.wait(1250); setCut(null) } else if (first) { s.word(s.fight.cx, s.fight.cy - 60, ...(attack==='perfect' ? ['ซุ่มโจมตี · มานา +1','#fde047'] : openingLine(S, first))); await s.wait(760) } else await s.wait(420)
    s.quiet = false; run()
  }
  /** until it is our turn, somebody has to be chosen, or it is over */
  const run = async () => {
    const s = st.current; for (let n = 0; n < 60; n++) {
      const S = F.current; if (!alive.current || !S || !s.fight) return; if (S.end) { busy.current = true; look(); await over(); return }
      if (S.relay) { busy.current = false; look(); const f = FT.unit(S, S.relay.foe); s.speed = fastR.current ? 1.4 : 1; setRelay({ from: S.relay.from, foe: f.name, fin: S.relay.fin, only: S.relay.only }); sfx('ult'); return }
      const u = FT.unit(S, S.turn); if (u.side === 'us') { busy.current = false; const t = FT.unit(S, s.fight.target); if (!t || t.hp <= 0 || t.gone || (t.under && FT.open(S).length)) s.fight.target = ([...FT.open(S)].sort((a, b) => a.hp - b.hp)[0] || FT.alive(S, 'foe')[0])?.id; if (S.extra) s.fight.target = FT.unit(S, S.extra.foe)?.hp > 0 ? S.extra.foe : s.fight.target; whoRef.current = u.id; setTab('main'); setAimFor(null); setPeek(null); look(); sfx('turn'); return }
      busy.current = true; look(); const p = u.plan, to = FT.aimOf(S, u); let good = 0
      if (!u.halt && to.length && p.m && (p.k === 'hit' || p.k === 'pack' || p.answer || p.withHit)) {
        const h = FT.unit(S, 'knight'), aim2 = !p.all && h?.hp > 0 && h.cover === to[0] ? 'knight' : to[0], kind = p.big ? (u.kind === 'normal' ? 'heavy' : 'boss') : 'light', v = s.fight.V[u.id], ms = { light: 580, heavy: 850, boss: 1050 }[kind]
        await s.wait(110); if (!alive.current || !s.fight) return; s.word(v.x, v.y - (v.big ? 112 : 70), p.say, p.big ? '#fdba74' : '#fecaca'); if (p.big) sfx('growl_big'); else sfx('growl')
        s.windup(u.id, ms); s.lean(aim2, p.big ? 1.15 : 1.08); s.dashTo(u.id, v.hx + (p.big ? 16 : 9), v.hy); const o = s.fight.V[aim2]; if (o && p.t !== 'm') s.dashTo(u.id, v.hx + (o.hx - v.hx) * (v.big ? 0.24 : 0.62), v.hy + (o.hy - v.hy) * (v.big ? 0.24 : 0.62) + 2, ms * 0.76); else if (o) setTimeout(() => s.fight && s.shot(s.mid(u.id), s.mid(aim2), 220 * s.speed, { pic: 16, arc: 6, z: p.big ? 34 : 24 }), ms - 220)
        good = await beat(kind, { k: 'def', say: 'กัน!', sub: p.big ? 'ท่าหนัก มันง้างนาน' : p.all ? 'โดนทั้งทีม' : `เล็ง${TH[aim2]}` })
      } else await s.wait(u.halt ? 260 : 380)
      if (!alive.current || !s.fight) return; const ev = FT.foeTurn(S, good); await play(ev, { by: u.id, good, hot: !!p.m }); s.home(u.id); s.lean(null); await s.wait(120)
    }
  }
  const fastR = useRef(fast); fastR.current = fast
  /** the panel becomes one button until the blow falls. → 0 missed, 1 GOOD, 2 PERFECT */
  const beat = async (kind, o) => {
    if (tapMode() === 'off') { await new Promise((ok) => setTimeout(ok, o.hold ? 420 : { base: 480, skill: 620, song: 620, light: 580, heavy: 850, boss: 1050 }[kind])); return 0 }
    const stage = st.current, f = stage.fight
    if (f) stage.ring(o.k === 'def' || o.k === 'song' ? f.S.turn : f.target, J.current)
    setStamp(null); setPad({ kind, ...o }); const g = await J.current.go(kind, o.hold, { told: tell(kind), held: o.held }); stage.rg = null; setPad(null); return g
  }
  /** The result shares the timing lane, above the hand. */
  const stampN = useRef(0), tell = (kind) => (g, side, u) => { const n = ++stampN.current; setStamp({ kind, g, side, u: u ?? 0, n }); sfx(['tap_miss', 'tap_good', 'tap_perfect'][g]); kick(root.current, g); setTimeout(() => alive.current && setStamp((q) => (q?.n === n ? null : q)), SHOWN) }
  /** any finger anywhere counts while a beat runs, but not the one that chose the move */
  useEffect(() => {
    const free = (e) => !e.target.closest?.('.wk-top'), dn = (e) => { if (e.button || !J.current.on || !free(e)) return; e.preventDefault(); e.stopPropagation(); J.current.down(e.timeStamp || performance.now(), e.pointerId) }, up = (e) => { if (J.current.on) J.current.up(e.timeStamp || performance.now(), e.pointerId, e.type === 'pointercancel') }
    addEventListener('pointerdown', dn, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); const j = J.current; return () => { removeEventListener('pointerdown', dn, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); j.stop() }
  }, [])
  /** the training post in town: one of every beat, nothing at stake (owner 30 Dec 2026: the tap felt hard to learn in a real fight) */
  const practise = useRef(null), drillN = useRef(0); useEffect(() => { if (panel && drill) { drillN.current++; J.current.stop(); setPad(null); setDrill(false) } }, [panel, drill])
  /** the page is put away while a beat runs: a practice ends, in a fight that one beat is let go */
  const away = useRef(null); away.current = () => { if (drill) { drillN.current++; setPad(null); setDrill(false) } J.current.stop() }
  practise.current = async (e) => {
    const s = st.current, my = ++drillN.current, on = () => alive.current && drillN.current === my && mapRef.current === 'town'; if (J.current.on || s.paused) return; if (tapMode() === 'off') { say('ปิดจังหวะกดไว้ เปิดได้ที่ กระเป๋า แล้วแท็บความยาก'); return }
    s.let(); setDrill(true); s.me.v = 0; const X = e.x, Y = e.y - 34, got = [0, 0, 0]; await new Promise((ok) => setTimeout(ok, 350))
    for (const [kind, o] of [['base', { k: 'atk', say: 'ฟัน!', sub: 'กดตอนขีดขาวเข้าแถบเหลือง' }], ['base', { k: 'atk', say: 'ฟัน!', sub: 'กดตรงไหนของจอก็ได้' }], ['light', { k: 'def', say: 'กัน!', sub: 'ท่าเบา มาเร็ว' }], ['heavy', { k: 'def', say: 'กัน!', sub: 'ท่าหนัก ง้างนาน' }], ['skill', { k: 'hold', hold: true, say: 'กดค้าง', sub: 'ปล่อยตอนเต็มแถบเหลือง' }]]) {
      if (!on()) return; sfx(o.k === 'def' ? 'swing' : 'draw'); setPad({ kind, ...o }); const g = await J.current.go(kind, o.hold, { told: tell(kind) }); if (!on()) return; setPad(null); got[g]++
      sfx(g === 2 ? (o.k === 'def' ? 'parry' : 'hit_perfect') : g ? (o.k === 'def' ? 'block' : 'hit_good') : 'hit'); s.strip(g === 2 ? 'multislash' : 'crossslash', X, Y, g === 2 ? 74 : 46, 380); s.shake = [0.1, 0.25, 0.5][g]; await new Promise((ok) => setTimeout(ok, 700))
    }
    if (!on()) return; setDrill(false); say(got[2] >= 3 ? `PERFECT ${got[2]} ครั้ง มือนิ่งมาก` : `PERFECT ${got[2]} GOOD ${got[1]} ฝึกใหม่ได้ไม่จำกัด`, { e: '🎯' })
  }
  const pick = useRef(null); pick.current = (id, part) => { const S = F.current; if (!S || !id || busy.current || S.relay) return; const u = FT.unit(S, id); if (aimFor) { if (!aimFor.ids.includes(id)) return; if (aimFor.item) thing(aimFor.item, id); else if (FT.aims(S, aimFor.key).some((q) => q.id === id)) doSkill(aimFor.key, id); return } if (u.side === 'foe' && u.hp > 0 && !u.gone) { st.current.fight.target = id; FT.aimAt(S, id, part); sfx('tap'); look() } }
  const known = () => { const S = F.current, u = S && FT.unit(S, S.turn); return u?.side === 'us' ? FT.carried(S.loadout, u.id, u.lv) : [] }
  /** keys 1 to 5: the four commands, or the skills when their list is open */
  const hot = useRef(null); hot.current = (i) => { if (busy.current || relay) return; if (tab === 'skill') { const k = known()[i]; if (k) press(k) } else if (tab === 'main') [() => press(FT.BASE[F.current?.turn]), () => open('skill'), guardUp, () => open('item')][i]?.() }
  const open = (k) => { if (busy.current || relay) return; if (k === 'skill' && F.current?.turn == null) return; sfx('tap'); setAimFor(null); setPeek(null); setTab(k) }
  /** the friend in most need of a move */
  const inNeed = (key, l) => { const S = F.current, foes = FT.alive(S, 'foe'), low = [...l].sort((a, b) => a.hp / a.max - b.hp / b.max)[0], hurt = foes.filter((u) => u.plan?.to && !u.halt && l.some((q) => q.id === u.plan.to)).sort((a, b) => (b.plan.m || 0) - (a.plan.m || 0))[0]?.plan.to; return key === 'guard' || key === 'twin' ? hurt || low.id : key === 'wall' ? (l.find((q) => q.bomb)?.id || hurt || low.id) : key === 'haste' ? (l.find((q) => q.id === 'mage') || l[0]).id : key === 'clean' ? (l.find((q) => q.bomb) || l.find((q) => q.poison > 0) || low).id : low.id }
  /** where a command would aim now */
  const aimNow = (key) => { const S = F.current, k = FT.SKILLS[key]; return !k ? null : k.on === 'foe' && !k.all ? st.current.fight?.target : k.on === 'ally' ? (aimFor?.key === key ? aimFor.best : inNeed(key, FT.aims(S, key).length ? FT.aims(S, key) : FT.alive(S, 'us'))) : null }
  /** the line as it would be, while a finger rests on a command */
  const look0 = (what) => { const S = F.current; if (!S || busy.current || relay) return; const to = aimNow(what); setPeek({ what, to, line: FT.preview(S, what, to) }) }
  const rest = (what) => ({ onPointerUp: () => setPeek(null), onPointerDown: () => look0(what), onPointerEnter: (e) => e.pointerType === 'mouse' && look0(what), onPointerLeave: () => setPeek(null), onPointerCancel: () => setPeek(null) })
  /** a move is pressed: enemies are aimed at already, a friend has to be chosen (the one in most need stands first) */
  const press = (key) => {
    const S = F.current; if (!S || busy.current || relay) return; const why = FT.barred(S, key); if (why) { sfx('error'); say({ mana: 'มานายังไม่พอ', brave: 'ความกล้ายังไม่พอ', once: 'ใช้ได้ไฟต์ละครั้ง', hushed: 'ถูกปิดสกิลอยู่ เทิร์นนี้ใช้ ATTACK, DEFEND หรือ ITEM', none: 'มอนมุดดินอยู่ ตีไม่ได้ ใช้ DEFEND หรือวางกับดัก' }[why] || 'ใช้ตอนนี้ไม่ได้'); return } const k = FT.SKILLS[key]
    if (k.on === 'ally') { const l = FT.aims(S, key); if (l.length === 1 || aimFor?.key === key) { doSkill(key, aimFor?.key === key ? aimFor.best : l[0].id); return } sfx('tap'); setAimFor({ key, best: inNeed(key, l), ids: l.map((q) => q.id) }); return }
    doSkill(key, k.on === 'foe' && !k.all ? st.current.fight.target : null)
  }
  /** DEFEND, and letting the next one go first */
  const guardUp = async () => { const S = F.current, s = st.current; if (!S || busy.current || relay) return; const id = S.turn, ev = FT.defend(S); if (!ev) return; busy.current = true; lastDo.current[id] = 'defend'; setAimFor(null); setPeek(null); s.word(s.fight.V[id].x, s.fight.V[id].y - 66, 'DEFEND', '#93c5fd'); s.strip('guardspark', s.fight.V[id].x + 12, s.fight.V[id].y - 24, 54, 560); sfx('shield'); look(); await play(ev, { by: id, delay: 300 }); run() }
  const waitTurn = async () => { const S = F.current; if (!S || busy.current || relay) return; const id = S.turn, ev = FT.wait(S); if (!ev) return; busy.current = true; setAimFor(null); setPeek(null); sfx('tick'); st.current.word(st.current.fight.V[id].x, st.current.fight.V[id].y - 66, 'รอก่อน', '#cbd5e1'); look(); await play(ev, { by: id }); run() }
  /** the same as last time, looked at anew: target, mana, whether it is allowed. Never a thing from the bag */
  const again = () => { const S = F.current, k = S && lastDo.current[S.turn]; if (!k || busy.current || relay) return; if (k === 'defend') { guardUp(); return } if (FT.barred(S, k)) { press(k); return } doSkill(k, aimNow(k)) }
  const doSkill = async (key, to) => {
    const S = F.current, s = st.current, k = FT.SKILLS[key], id = S.turn; if (busy.current) return; busy.current = true; lastDo.current[id] = key; setAimFor(null); setPeek(null); look(); const list = k.on === 'foe' && k.m ? (k.all ? FT.alive(S, 'foe').map((u) => u.id) : [to || FT.alive(S, 'foe')[0].id]) : []; s.word(s.fight.V[id].x, s.fight.V[id].y - 66, k.th, '#fde68a')
    if (S.meta.pack.kind === 'boss' && !S.meta.pack.echo && Date.now() - (S.held || 0) > 3e5) { S.held = Date.now(); R.current.walkHold(MAPS[mapRef.current].land) }
    // whose hand it is: the hero cuts, Finn draws his bow, Pyre gathers, Luna sings
    const song = id === 'healer' && !!k.heal, blows = list.length > 0 || k.fall, V = s.fight.V[id], mark = list[0] || to, T = mark && s.fight.V[mark]; let good = 0
    if (blows || song) {
      const holds = !song && (id === 'ranger' || id === 'mage') && k.mp > 0, kind = song ? 'song' : k.mp ? 'skill' : 'base', ms = { base: 480, skill: 620, song: 760 }[kind]
      sfx('tick'); s.lean(blows && mark ? mark : id, k.mp ? 1.13 : 1.08); s.windup(id, ms); if (id === 'knight') { s.dashTo(id, V.hx - 10, V.hy); if (T) s.dashTo(id, V.hx + (T.hx - V.hx) * (k.all ? 0.42 : 0.66), V.hy + (T.hy - V.hy) * (k.all ? 0.42 : 0.66) + 2, ms * 0.6) } else sfx(id === 'ranger' ? 'draw' : song ? 'hum' : 'charge')
      const say = { knight: 'ฟัน!', ranger: 'ยิง!', mage: 'ร่าย!', healer: song ? 'ร้อง!' : 'ร่าย!' }[id]
      const fly = () => { if (!s.fight || !T || k.fall) return; const from = [V.x + 14, V.y - 28], at = s.mid(mark); if (id === 'ranger') s.shot(from, at, 130 * s.speed, { arc: key === 'pierce' ? 0 : 6, c: key === 'pierce' ? '#fde047' : '#e2e8f0' }); else if (['ember', 'ash'].includes(key)) s.shot(from, at, 150 * s.speed, { pic: 12, arc: 10 }); else if (['spark', 'ray', 'frost', 'leap'].includes(key)) s.shot(from, at, 150 * s.speed, { pic: key === 'spark' ? 16 : key === 'ray' ? 10 : 13, arc: 6, z: 24 }) }
      const flies = id !== 'knight' && !song && !k.all; if (flies && !holds) setTimeout(fly, ms - 140)
      good = await beat(kind, { k: song ? 'song' : holds ? 'hold' : 'atk', hold: holds, say, sub: holds ? (id === 'ranger' ? 'ง้างสาย ปล่อยตอนเต็มแถบเหลือง' : 'รวมพลัง ปล่อยตอนเต็มแถบเหลือง') : 'แตะตรงไหนก็ได้' })
      if (!alive.current || !s.fight) return; if (flies && holds) { sfx(id === 'ranger' ? 'twang' : 'cast'); fly(); await new Promise((ok) => setTimeout(ok, 130)) } else sfx(id === 'knight' ? 'swing' : id === 'ranger' ? 'twang' : 'cast'); if (!s.fight) return; V.cut = 1; s.pose(id, 'atk', 340)
    } else { s.pose(id, 'atk', 560); sfx('cast'); await s.wait(300) }
    if (!alive.current || !s.fight) return; const ev = FT.act(S, key, to, good); if (!ev) { busy.current = false; s.lean(null); look(); return } await play(ev, { by: id, key, good }); if (s.fight) { V.cut = 0; s.home(id); s.lean(null) } run()
  }
  /** he calls a friend: one press, both strike */
  const doDuo = async (pal) => {
    const S = F.current, s = st.current; if (!S || busy.current || relay || !FT.pals(S).includes(pal)) return; busy.current = true; const id = S.turn, D = FT.duoOf(id, pal); setTab('main'); setAimFor(null); setPeek(null); look(); s.word(s.fight.V[id].x, s.fight.V[id].y - 66, D.th, '#fde047'); s.windup(id, 620); s.windup(pal, 620); sfx('charge')
    const good = await beat('skill', { k: 'atk', say: 'พร้อมกัน!', sub: `${TH[id]} กับ ${TH[pal]}` }); if (!alive.current || !s.fight) return; const ev = FT.duo(S, pal, s.fight.target, good); if (!ev) { busy.current = false; look(); return } await play(ev, { by: id, key: 'duo', good }); if (s.fight) { s.home(id); s.home(pal) } run()
  }
  const thing = async (id, to = null) => {
    const S = F.current, s = st.current; if (busy.current || !S) return; const c = CRAFTS[id]; if (c?.on && !to) { sfx('tap'); setAimFor({ item: id, ids: FT.alive(S, c.on === 'foe' ? 'foe' : 'us').map((u) => u.id), side: c.on }); if (c.on === 'foe') { thing(id, s.fight.target) } return }
    const ok = stock(id) > 0 && FT.item(FT.clone(S), id, to); if (!ok || !R.current.walkUse([id])) { sfx('error'); say(ok ? 'ของชิ้นนี้หมดแล้ว' : 'ใช้ตอนนี้ไม่ได้'); return } const ev = FT.item(S, id, to); setAimFor(null); setTab('main'); busy.current = true; look(); await play(ev, { by: S.turn, item: id }); busy.current = false; look()
  }
  const stock = (id) => (id === 'potion' ? R.current.farm.potions || 0 : W().kit[id] || 0)

  /** the list of events becomes a picture: one thing, one clear picture */
  // Resolve once, synchronously with the winning command, before any animation can be suspended.
  const settleWin = (S) => {
    const m = S.meta
    if (m.result) return m.result
    m.bled = joined().some((id) => (wd.current[id] || 0) > 0.05)
    body(HU.after(FT.left(S), landNow()))
    m.mons.forEach((x, i) => { x.gone = !!FT.unit(S, `f${i}`)?.gone })
    m.result = payOut(m, S)
    return m.result
  }
  const play = async (ev, o = {}) => {
    if (F.current?.end === 'win') settleWin(F.current)
    try { if (o.delay) await st.current.wait(o.delay); await show(ev, o) } catch (err) { console.error('walk show', err) }
    if (F.current) look()
  }
  const show = async (ev, o = {}) => {
    const s = st.current, V = () => s.fight?.V || {}, S = F.current; let hits = 0
    for (const x of ev || []) {
      if (!alive.current || !s.fight) return; const v = V()[x.to], at = v && s.mid(x.to)
      if (x.e === 'hit' && x.from && x.from !== 'fall' && S && FT.unit(S, x.to)?.side === 'foe') { const tl = (S.meta.tl ??= { best: 0, breaks: 0 }); if (x.n > tl.best) { tl.best = x.n; tl.by = x.from } } else if (x.e === 'break' && S) (S.meta.tl ??= { best: 0, breaks: 0 }).breaks++; if (S) { (S.meta.tl ??= { best: 0, breaks: 0 }).turns = S.turns; S.meta.tl.perfects = S.perfects || 0 }
      // A single cue for a part that takes the shield with it, or a stop that answers the sign.
      if (x.e === 'break' && ev.some((e) => e.e === 'snap' && e.to === x.to)) continue
      if (x.e === 'halt' && ev.some((e) => e.e === 'read' && e.to === x.to)) continue
      if (x.e === 'hit') {
        const k = o.key, [X, Y] = at, big = v.big ? 96 : 60; s.pose(x.to, 'hurt', 420); const big1 = x.crit || k === 'last' || k === 'heart' ? 1 : 0; if (!hits) s.impact(x.good || 0, big1); if (o.by === x.from && !o.fin) { v.x += [4, 9, 18][x.good || 0] }
        if (o.fin) s.px(blow(COLOUR[x.from] || 'fire', X, Y, v.y, big + 8, { crit: true })); else if (x.from === 'shadow') { s.strip('darkvortex', X, Y, big, 460); s.px(blow('void', X, Y, v.y, 64)) } else if (k === 'bash') s.strip('hammercrush', X, Y, big * 1.15, 420); else if (k === 'storm') s.strip('multislash', X, Y, big * 1.2, 460); else if (k === 'bolt') { s.strip('thunderstrike', X, Y - 14, big * 1.4, 420); sfx('el_thunder') } else if (k === 'heart') { s.strip('crossslash', X, Y, big * 1.3, 420); s.chips(X, Y, 14, ['#f87171', '#fecaca', '#fde047'], 120); sfx('crit') } else if (k === 'ash') { s.strip('firenova', X, Y, big * 1.3, 560); s.dust(X, Y + 10, 10, '#94a3b8'); sfx('boom') } else if (k === 'leap') { s.strip('thunderstrike', X, Y - 14, big * 1.3, 420); sfx('el_thunder') } else if (k === 'last') { s.strip('impact', X, Y, big * 1.2, 420); s.chips(X, Y, 12, ['#fde047', '#ef4444'], 130); sfx('crit') } else if (k === 'ember') { s.strip('flamepillar', X, Y, big * 1.1, 520); sfx('el_fire') } else if (k === 'frost') { s.strip('icepillar', X, Y, big, 560); sfx('el_ice') } else if (k === 'rain') { s.strip('starfall', X, Y - 10, big * 1.2, 520) } else if (k === 'pierce') s.px([nick('jade', X, Y, 1.6)]); else s.px(x.from === 'knight' || x.crit ? blow(COLOUR[x.from] || 'fire', X, Y, v.y, v.big ? 100 : 60, { crit: x.crit }) : [nick(COLOUR[x.from] || 'fire', X, Y, 1.3)])
        if (x.good && !hits) { if (x.good === 2) { if (x.from === 'knight') s.strip('multislash', X, Y, big * 1.6, 380); s.chips(X, Y, 20, ['#fde047', '#fff', '#f97316'], 170) } else { s.chips(X, Y, 9, ['#fff', '#94a3b8'], 110) } } s.num(X, Y - 18 - (hits % 3) * 9, fmtDmg(x.n), x.crit ? 'crit' : 'hit', x.crit ? 1.5 : x.weak ? 1.25 : 1); if (x.weak && !hits) s.word(X + 30, Y + 4, x.el ? 'WEAK! ธาตุตรง' : 'WEAK', '#7dd3fc'); if (x.res && !hits) s.word(X + 30, Y + 4, 'ต้านธาตุนี้', '#cbd5e1'); sfx(x.crit ? 'crit' : x.good === 2 ? 'hit_perfect' : x.good ? 'hit_good' : 'hit'); hits++; await s.wait(ev.filter((q) => q.e === 'hit').length > 2 ? 90 : 170)
      } else if (x.e === 'hurt') { const [X, Y] = at; if (o.by && !hits && !o.hot) { s.lunge(o.by, x.to, V()[o.by]?.big ? 0.22 : 0.6); s.pose(o.by, 'atk', 420); await s.wait(140) } if (o.hot && !hits) { V()[o.by].cut = 1; s.pose(o.by, 'atk', 300); s.impact(x.good || 0, S.units.find((u) => u.id === o.by)?.plan?.big ? 1 : 0) } if (x.good === 2) s.pose(x.to, 'atk', 260); else s.pose(x.to, 'hurt', 420); x.t === 'm' ? s.strip('blastwave', X, Y, 54, 420) : s.strip('crossslash', X, Y, 50, 380); s.shake = Math.max(s.shake, x.n > S.units.find((u) => u.id === x.to).max * 0.25 ? 0.8 : 0.35); s.num(X, Y - 18, fmtDmg(x.n), 'hurt', 1.15); if (x.good && !hits) { if (x.good === 2) { s.strip('shieldshatter', X + 14, Y, 70, 420); s.chips(X + 14, Y, 18, ['#fff', '#93c5fd', '#fde047'], 160); s.word(s.fight.cx, s.fight.cy - 76, 'ปัดได้!', '#fde047', 1.6); const b = V()[o.by]; if (b && o.hot && !b.big) { s.dashTo(o.by, b.hx + 20, b.hy) } } else { s.strip('guardspark', X + 10, Y, 46, 380); } }; sfx(x.good === 2 ? 'parry' : x.good ? 'block' : 'hurt'); hits++; look(); await s.wait(190) }
      else if (x.e === 'shield') { if (x.left > 0) { sfx('block') } }
      else if (x.e === 'break') { const [X, Y] = at; s.strip('shieldshatter', X, Y, v.big ? 110 : 74, 560); s.word(X, Y - 46, 'BREAK!', '#7dd3fc'); s.shake = 1; sfx('snap'); s.chips(X, Y, 18, ['#7dd3fc', '#e0f2fe', '#0ea5e9'], 130); await s.wait(360) }
      else if (x.e === 'combo') { const c = FT.COMBOS[x.c]; s.word(s.fight.cx, s.fight.cy - 78, c.th, '#fdba74'); sfx('perfect'); if (x.c === 'burn+ranger') s.strip('firenova', at[0], at[1], 90, 560); if (x.c === 'chill+knight') s.strip('iceshatter', at[0], at[1], 78, 520); await s.wait(260) }
      else if (x.e === 'state') { s.word(at[0], at[1] - 30, FT.STATES[x.s].th, '#fef08a'); await s.wait(80) } else if (x.e === 'late') { s.word(at[0], at[1] - 18, 'ช้าลง', '#c4b5fd'); s.strip(V()[x.to]?.u.side === 'us' ? 'sleepbubbles' : 'windblades', at[0], at[1], 48, 420); await s.wait(130) }
      else if (x.e === 'heal') { if (x.n > 0) { s.strip('healburst', at[0], at[1], 50, 620); s.num(at[0], at[1] - 16, `+${fmtDmg(x.n)}`, 'heal'); sfx('heal'); look(); await s.wait(130) } }
      else if (x.e === 'rise') { s.strip('teleportcircle', at[0], at[1] + 8, 64, 760); s.word(at[0], at[1] - 34, 'ลุกขึ้นแล้ว', '#86efac'); sfx('ult'); s.pose(x.to, 'idle', 1); look(); await s.wait(420) }
      else if (x.e === 'cover') { s.strip('guardspark', at[0] + 12, at[1], 54, 520); s.word(at[0], at[1] - 34, 'ฮีโร่บังให้', '#fdba74'); sfx('shield'); await s.wait(260) } else if (x.e === 'covered') { const k = V().knight, a = V()[x.for]; if (k && a) { k.tx = a.hx + 18; k.ty = a.hy; k.back = s.t + 0.7 / s.speed } sfx('dash'); await s.wait(150) }
      else if (x.e === 'stance') { s.strip('parryflash', at[0], at[1], 56, 460); sfx('shield'); await s.wait(240) } else if (x.e === 'bless') { for (const u of FT.alive(S, 'us')) { const p = s.mid(u.id); s.strip('guardspark', p[0], p[1], 44, 560) } sfx('shield'); await s.wait(320) } else if (x.e === 'hasten') { s.strip('windblades', at[0], at[1], 54, 460); s.word(at[0], at[1] - 34, 'ได้เล่นถัดไป', '#86efac'); sfx('dash'); await s.wait(240) }
      else if (x.e === 'oil') { s.strip(x.el === 'fire' ? 'flamepillar' : 'icecrystaltrap', at[0], at[1], 50, 420); s.word(at[0], at[1] - 32, x.el === 'fire' ? 'อาวุธติดไฟ' : 'อาวุธเยือกแข็ง', x.el === 'fire' ? '#fdba74' : '#7dd3fc'); sfx(x.el === 'fire' ? 'el_fire' : 'el_ice'); await s.wait(300) } else if (x.e === 'dry') s.word(s.fight.V[x.by].x, s.fight.V[x.by].y - 50, 'น้ำมันหมด', '#cbd5e1'); else if (x.e === 'whet') { s.word(at[0], at[1] - 44, 'คมทะลุโล่', '#fde047'); sfx('snap') } else if (x.e === 'lit') { s.word(at[0], at[1] - 40, 'โดนแสงไล่ออกมา', '#fde68a'); sfx('perfect'); await s.wait(260) }
      else if (x.e === 'ward') { if (!x.n) { s.strip('shieldshatter', at[0], at[1], 50, 260); s.word(at[0], at[1] - 32, 'ได้เกราะ', '#7dd3fc'); sfx('shield'); await s.wait(200) } } else if (x.e === 'down') { v.dead = true; if (S.end === 'win' && !FT.alive(S, 'foe').length && motionOn().full) s.slowTo = performance.now() + 420; s.strip('vanishpoof', at[0], at[1], v.big ? 120 : 66, 460); sfx('kill'); if (v.big) { s.shake = 1.4; s.strip('blastwave', at[0], at[1], 140, 620); await s.wait(700) } else await s.wait(200) }
      else if (x.e === 'fallen') { s.pose(x.to, 'faint', 600); s.word(at[0], at[1] - 34, `${TH[x.to]}ล้ม`, '#fca5a5'); sfx('fail'); look(); await s.wait(420) } else if (x.e === 'foe') { const b = V()[x.by]; if (!o.hot) s.word(b.x, b.y - (b.big ? 112 : 70), x.say, x.big ? '#fdba74' : '#fecaca'); if (!o.hot && !x.to && !x.all) { s.pose(x.by, 'atk', 460); await s.wait(330) } }
      else if (x.e === 'shut') { s.strip('guardspark', at[0], at[1], 54, 520); sfx('block'); await s.wait(200) } else if (x.e === 'poison' || x.e === 'burn') { s.strip(x.e === 'burn' ? 'burnsparks' : 'poisondrips', at[0], at[1], 44, 460); s.num(at[0], at[1] - 14, fmtDmg(x.n), x.e === 'burn' ? 'crit' : 'hurt', 0.9); sfx(x.e === 'burn' ? 'el_fire' : 'el_poison'); look(); await s.wait(200) } else if (x.e === 'poisoned') { s.word(at[0], at[1] - 26, 'ติดพิษ', '#d8b4fe'); s.strip('poisondrips', at[0], at[1], 44, 460) }
      else if (x.e === 'halt' || x.e === 'halted') { s.word(at[0], at[1] - 40, x.e === 'halt' ? 'หยุดท่าไว้แล้ว!' : 'ออกท่าไม่ได้', '#fdba74'); sfx('clash'); await s.wait(320) } else if (x.e === 'root') { s.strip('rockeruption', at[0], at[1] + 12, 130, 760); s.word(at[0], at[1] - 60, v.u.dry ? 'รากแห้งแล้ว ตีได้เต็มแรง' : 'หยั่งราก! ใช้ไฟหรือทุบโล่', '#fdba74'); s.shake = 1; sfx('rumble'); await s.wait(900) } else if (x.e === 'unroot') { s.word(at[0], at[1] - 60, 'รากขาดแล้ว', '#86efac') }
      else if (x.e === 'call') { const u = FT.unit(S, x.id); s.join(u, { x: s.fight.cx + 120, y: s.fight.cy + 10 }); s.strip('rockeruption', s.fight.V[u.id].tx, s.fight.V[u.id].ty - 10, 60, 560); sfx('roar'); await s.wait(360) } else if (x.e === 'steal') { s.word(V()[x.by].x, V()[x.by].y - 60, 'ฉกของไปแล้ว รีบล้มมันก่อนหนี', '#fde047'); sfx('pickup'); await s.wait(320) } else if (x.e === 'flee') { const b = V()[x.by]; b.tx = b.hx + 180; b.a = 1; b.dead = true; s.word(b.x, b.y - 50, 'หนีไปได้', '#cbd5e1'); sfx('dash'); await s.wait(420) }
      else if (x.e === 'fall') { const [X, Y] = at; s.shot([X - 130, Y - 190], [X, Y], 420, { pic: 15, arc: 0, z: 52 }); sfx('whoosh'); await s.wait(420); s.strip('firenova', X, Y, 130, 620); s.strip('groundcrack', X, V()[x.to].y, 90, 700, { under: true }); s.shake = 1.2; sfx('boom') } else if (x.e === 'shadow') { s.word(s.fight.cx, s.fight.cy - 60, 'ทหารเงาเข้าตี', '#c4b5fd'); const p = s.mid(x.to); s.parts.push({ k: 'pic', name: `${x.id}_atk`, sx: 192, sy: 0, sw: 64, sh: 64, x: p[0] - 34, y: p[1], z: 64, life: 0.5, max: 0.5 }); sfx('el_shadow'); await s.wait(260) }
      else if (x.e === 'pass') { setCut({ k: 'us', id: x.to, pic: PIC[x.to]?.(), name: TH[x.to], sub: x.txt || FT.RELAY[x.to] }); sfx('ult'); await s.wait(motionOn().full ? 780 : 380); setCut(null) } else if (x.e === 'learn') { s.word(at[0], at[1] - 56, 'มันจำท่านี้ได้แล้ว ใช้ซ้ำจะเบาลงครึ่ง', '#fdba74'); await s.wait(300) } else if (x.e === 'smoke') { for (const u of FT.alive(S, 'foe')) { const p = s.mid(u.id); s.strip('vanishpoof', p[0], p[1], 64, 620) } sfx('whoosh'); await s.wait(260) } else if (x.e === 'mana') look(); else if (x.e === 'duo') { setCut({ k: 'duo', four: [x.by, x.pal].map((q) => [q, PIC[q]?.()]), name: x.th }); sfx('ult'); await s.wait(motionOn().full ? 820 : 380); setCut(null); const a = V()[x.pal], b = V()[x.by]; for (const [q, i] of [[x.by, 0], [x.pal, 1]]) { s.pose(q, 'atk', 700); if (V()[q]) s.dashTo(q, s.fight.cx - 26 - i * 22, s.fight.cy + (i ? 20 : -14)) } sfx('dash'); await s.wait(240); setTimeout(() => { if (s.fight) { a && s.home(x.pal); b && s.home(x.by) } }, 1100) }
      else if (x.e === 'tie') { if (x.n >= FT.TIE) { s.word(s.fight.cx - 40, s.fight.cy - 88, 'TEAM READY', '#fde047', 1.2); sfx('perfect') } look() }
      else if (x.e === 'read') { sfx('perfect'); s.word(at[0], at[1] - 40, x.mana ? 'มานา +1' : `เปิดช่อง +${Math.round((FT.COUNTER - 1) * 100)}%`, '#86efac'); await s.wait(360) }
      else if (x.e === 'snap') { v.shard = { id: x.part, t: s.t }; sfx('crit'); s.word(at[0], at[1] - 52, `${x.th}หัก${x.timed ? ' +' + Math.round((EXPOSE - 1) * 100) + '%' : '!'}`, '#fde68a'); look(); await s.wait(520) }
      else if (NEWS[x.e]) await NEWS[x.e](x, { s, S, at, v, V, look, setCut, o }); else if (x.e === 'rush') { sfx('alert'); s.word(s.fight.cx + 40, s.fight.cy - 60, 'ทั้งฝูงเร็วขึ้น', '#fca5a5'); await s.wait(260) }
    }
    look()
  }
  const choose = async (id) => { const S = F.current; if (!S?.relay) return; setRelay(null); st.current.speed = fastR.current ? 2 : 1; busy.current = true; const ev = FT.pass(S, id); look(); await play(ev, { by: id === 'fin' ? null : id, fin: id === 'fin' }); run() }
  const landNow = () => MAPS[mapRef.current]?.land
  const flee = () => { const S = F.current, s = st.current; if (busy.current || !S) return; body(HU.after(FT.left(S), landNow())); if (S.meta.pack.kind === 'boss' && !S.meta.pack.echo) R.current.walkHold(null); s.end(false); F.current = null; setHud(null); sfx('dash'); say('ถอยออกมาแล้ว · เริ่มล่าต่อเนื่องใหม่'); save({ at: here(), ...chainPatch(W(),false) }) }
  const over = async () => {
    const S = F.current, s = st.current, m = S.meta, win = S.end === 'win'
    const res = win && settleWin(S)
    s.lean(null); setPad(null); await s.wait(win ? 380 : 700); if (!alive.current || !s.fight) return
    if (win) {
      await cheer(S, m, res)
      if (!alive.current || !s.fight) return; s.end(true); F.current = null; setHud(null); after(m, res); if (!m.bled && !told.current.wound && joined().some((k) => (wd.current[k] || 0) > 0.05)) { told.current.wound = 1; say('แถบแดงเข้มในหลอดคือบาดแผล สกิลรักษาไม่ได้ ใช้อาหาร ยา หรือกองไฟ', { ms: 5200 }) } return
    }
    body(HU.after(FT.left(S), landNow()))
    if (m.pack.kind === 'boss' && !m.pack.echo) R.current.walkHold(null); F.current = null; setHud(null); s.end(false); { const c = FI.homeCamp(W()); body(c.id === 'town' ? HU.full(joined()) : HU.risen(joined(), wd.current)); lost.current = c; save({ at: here(), ...chainPatch(W(),false) }) } if (W().escort) { save({ escort: 0 }); s.mates = s.mates.filter((x) => x !== 'scout') } setEnd({ k: 'lose', name: m.mons.map((x) => MON_BY_ID[x.id].name)[0], camp: FI.homeCamp(W()) })
  }
  /** the four cheer, a march of their own, EXP runs into the bars; a tap goes on at once */
  const skip = useRef(null), cheer = async (S, m, res) => {
    const s = st.current, big = m.pack.kind !== 'pack', set = SETS[teamSet(R.current.farm, S.units.filter((u) => u.side === 'us').map((u) => u.id))], ms = big ? 3600 : 2400; s.fight.won = s.t; for (const u of FT.alive(S, 'us')) { s.home(u.id); s.pose(u.id, 'win', 9e6) } const alive1 = FT.alive(S, 'us').map((u) => s.fight.V[u.id]); s.push = motionOn().full ? { z: 1.16, x: alive1.reduce((a, v) => a + v.hx - s.fight.cx, 0) / alive1.length * 0.7, y: 4 } : null
    setWon({ big, best: S.perfects || 0, set, rows: res?.rows, xp: res?.xp, stamped: res?.stamped }); sfx(big ? 'fanfare_big' : set ? `team_${set.tune}` : 'fanfare'); const off = pushTheme(null); for (let i = 0; i < 3; i++) setTimeout(() => s.fight && s.chips(s.fight.cx - 50 + i * 30, s.fight.cy - 60, 16, set ? set.c : ['#fde047', '#f87171', '#60a5fa', '#4ade80'], 130), 300 + i * 260)
    if (res?.xp > 0) s.orbs(res.spots, S.units.filter((u) => u.side === 'us').map((u) => [s.fight.V[u.id].hx, s.fight.V[u.id].hy - 26]))
    await new Promise((ok) => { skip.current = ok; setTimeout(ok, ms) }); skip.current = null; off?.(); setWon(null); s.push = null
  }
  /** the receipt, and what there is to show of it (S = the fight, none when one stroke was enough): bars of the four, quests that moved, the pieces and where they fall */
  const payOut = (m, S) => {
    if (m.pack.echo) {
      const won = !m.mons.every(x=>x.gone)
      save({at:here(), ...(won ? mark(W(),mapRef.current,'echo'+m.pack.echo.tier) : {})})
      return {echo:true,won,xp:0}
    }
    const s = st.current, f0 = R.current.farm, q0 = Object.fromEntries(questList(R.current).map((q) => [q.id, q])), ids = S ? S.units.filter((u) => u.side === 'us').map((u) => u.id) : joined(), alls = m.mons.every((x) => x.gone), r = m.pack.quarry ? R.current.walkQuarry(MAPS[mapRef.current].land, m.mons, { even: m.even, keeps: S?.keeps, right: S?.right, at: here(), day: m.enc.id.split(':')[2] }) : R.current.walkWin(m.enc, m.mons, { even: m.even, keeps: S?.keeps, right: S?.right, at: here() }); if (!r) { if (m.pack.kind === 'boss' && !m.pack.echo) R.current.walkHold(null); return { none: 1, ran: alls } }
    if (!alls) {
      const patch=trailWin(W(),mapRef.current)
      if (chain(patch)>chain(W())) {
        m.streak=chain(patch)
        m.unlock=TIERS[m.streak]
      }
      if (patch.questTrail?.ready && !W().questTrail?.ready) m.report=true
      save(patch)
    }
    const base = f0.lvBase || R.current.lvBase || {}, at = (f, id) => levelFromXp((base[id] || 0) + (f.mxp?.[id] || 0)), rows = ids.map((id) => { const a = at(f0, id), b = at(r.farm, id); return { id, l0: a.level, p0: a.into / a.need, l1: b.level, p1: b.into / b.need, xp: (r.farm.mxp?.[id] || 0) - (f0.mxp?.[id] || 0), left: b.need - b.into } })
    const stay = m.mons.map((x, i) => [x, i]).filter(([x]) => !x.gone), spots = stay.map(([, i]) => { const v = s.fight?.V[`f${i}`], o = m.pack.mobs[i] || m.pack.mobs[0]; return v ? [v.hx, v.hy] : [o.x, o.y] }), piles = r.loot.map((l, i) => ({ at: spots[i] || spots[0], l: [
      ...Object.entries(l.drops).map(([k, n]) => bagDrop(k, n)), ...(l.eq ? [gearDrop(l.eq)] : []), ...[l.card, l.glowCard && { ...l.glowCard, glow: 1 }, ...(l.pity || [])].filter(Boolean).map((c) => ({ k: 'card', id: c.id, glow: c.glow, n: 1, rare: 1 })), ...(i ? [] : (r.far || []).filter((q) => q.seed).map((q) => ({ k: 'seed', id: q.seed, n: q.n, rare: 1 }))), ...(i || !r.kit ? [] : Object.entries(r.kit).map(([k, n]) => ({ k: 'thing', id: k, n, rare: 1 })))] })), friend = r.far?.find((q) => q.beast)?.beast
    const keeps = (S?.keeps || []).filter((key) => !f0.walk?.keeps?.[key] && r.farm.walk?.keeps?.[key]).map((key) => PIECES[key].th)
    const stamped = Object.keys(S?.right || {}).find((id) => Object.keys(f0.walk?.reads?.[id] || {}).length < STAMP && Object.keys(r.farm.walk?.reads?.[id] || {}).length === STAMP)
    const quests = questList({ ...R.current, farm: r.farm }).filter((q) => !q.done && q.goal && (q.p ?? 0) > (q0[q.id]?.p ?? 0)).map((q) => ({ id: q.id, name: q.name, p: q.p, goal: q.goal, ready: q.ready && !q0[q.id]?.ready })); redraw(); return { rows, xp: r.xp, spots, piles, quests, friend, keeps, stamped }
  }
  /** back in the field: the things lie where the monsters stood. An elite or a boss gets a page of its own first */
  const after = (m, res) => {
    if (res?.echo) { fresh(); say(res.won?'บันทึกตรา '+m.pack.echo.name:'เงาหลบหนีไปได้'); return }
    if (m.report) { guideTo(st.current.points[2]); say('ชนะแล้ว · กลับไปส่งงานที่เครื่องหมาย ✓') }
    if (m.streak) say('ล่าต่อเนื่อง '+m.streak+'/15'+(m.unlock?' · '+m.unlock+' เปิดแล้วใน MAP › สำรวจ':''),{ms:m.unlock?4200:1500})
    const s = st.current; if (!res || res.none) { if (res?.ran) { say(m.pack.quarry ? 'มันหนีไปตั้งหลัก ยังอยู่แถวนี้' : 'มันหนีไปหมด'); if (!m.pack.quarry) R.current.walkRan(m.enc) } fresh(); return }
    const pour = () => { for (const p of res.piles) st.current?.loot.spill(st.current, p.l, p.at[0], p.at[1], m.pack.kind === 'boss' ? 1.7 : m.pack.kind === 'elite' ? 1.3 : 1); if (res.piles.some((p) => p.l.length) && !told.current.loot) { told.current.loot = 1; say(s.loot.pet?.enabled ? 'เพื่อนจะเก็บให้ เดินต่อได้เลย' : 'ของตกอยู่บนพื้น เดินชนเพื่อเก็บ', { ms: 3600 }) } }
    for (const q of res.quests) if (q.ready) say(`เควสต์ “${q.name}” ครบแล้ว กลับไปส่งได้`, { e: '📜', ms: 4200 })
    if (m.pack.quarry) { goal.current = null; aim(); say(`ล้ม${QUARRY_BY_ID[m.pack.quarry].th}แล้ว จดชื่อลงบันทึกนักล่า`, { e: '🐾', ms: 4600 }) }
    if (res.friend) setTimeout(() => alive.current && say(`${BEAST[res.friend].th}เดินตามคุณมา รับเลี้ยงได้ที่ที่ดินของเรา`, { e: '🐾', ms: 5200 }), 1800)
    s.safe = Math.max(s.safe, 2.4); setTimeout(fresh, 80); redraw(); if (m.pack.kind === 'pack') pour(); else setEnd({ k: 'win', kind: m.pack.kind, mon: m.mons[0].id, ...res, tl: m.tl || {}, pour })
  }
  /** one piece came into the bag: the same thing twice in a row is one line that counts up */
  const picked = useRef(null); picked.current = (p) => {
    if (p.k === 'eq' && (!p.id.act || p.id.act === 'keep')) import('../../lib/equip').then((m) => { const f = R.current.farm, it = f.eq?.bag?.find((x) => x.u === p.id.u), q = it && m.bestPlace(f, it, joined()); if (!q || !alive.current) return; setFound({ it, ...q, name: m.EQ_BY_ID[it.b].name, r: m.RARITY[it.r], n: Date.now() }) }).catch(() => {})
    sfx(p.rare ? 'perfect' : 'bag_in'); if (motionOn().full) setBump((n) => n + 1); const key = `${p.k}:${p.k === 'eq' ? p.id.u : p.id}${p.glow || ''}`, name = p.k === 'thing' ? CRAFTS[p.id]?.th || 'ยาฟื้นพลัง' : p.k === 'card' ? `การ์ด${MON_BY_ID[p.id].name}${p.glow ? ' เรืองแสง' : ''}` : p.k === 'eq' ? null : p.k === 'seed' ? `เมล็ด${cropOf(p.id).th}` : itemName(p.id)
    const line = { id: ++toastN.current, key, n: p.n, rare: p.rare, text: name, ...(p.k === 'item' ? { k: p.id } : p.k === 'seed' ? { good: p.id } : p.k === 'thing' ? { thing: p.id } : p.k === 'card' ? { px: p.glow ? 'em_cardglow' : 'em_card' } : { eq: p.id }) }
    setPickups((q) => queuePickup(q, line))
  }

  /* ---------- panels ---------- */
  const esc = useRef(null); esc.current = () => { if (shortcuts) setShortcuts(false); else if (aimFor) setAimFor(null); else if (hud && tab !== 'main') setTab('main'); else if (document.querySelector('.ui-sheet-wrap')) return; else if (panel) setPanel(null); else if (end) closeEnd(); else if (!hud) onClose() }
  const closeEnd = () => { const e = end; setEnd(null); if (e?.k === 'win') e.pour?.(); if (e?.k === 'lose') enter(e.camp.map, { x: e.camp.x, y: e.camp.y }) }
  const S = hud?.S, uTurn = S && FT.unit(S, hud.turn), mine = uTurn?.side === 'us' && !hud.busy && !relay, tgt = S && FT.unit(S, hud.target), alert = useMemo(() => questList(rpg).filter((q) => q.ready).length, [rpg.farm, rpg.npcQuests]) // eslint-disable-line react-hooks/exhaustive-deps
  /** the menu: three things of his choice on the screen, and whether something waits in there */
  const quick = rpg.farm.walk?.quick || ['bread', 'bandage', 'potion'], stockOut = (k) => (k === 'potion' ? rpg.farm.potions || 0 : rpg.farm.walk?.kit?.[k] || 0), slots = quick.filter((k) => HU.HEALS[k] && stockOut(k) > 0)
  const watch = S && FT.signOf(S), marked = watch || (tgt?.seen && tgt.hp > 0 && tgt)
  const switchHand = () => { try { window.localStorage.setItem('wk_hand', leftHand ? 'right' : 'left') } catch { /* private window */ } setLeftHand(!leftHand) }
  const foes = hud && S ? FT.alive(S, 'foe') : [], part = tgt && FT.aimedPart(S, tgt), hotPart = tgt?.parts?.find((p) => FT.lit(tgt, p))
  const weak = mine && !aimFor && tgt?.hp > 0 && !won ? weakTo(S, tgt) : ''
  const weakChip = weak && <span className="wk-weak-chip"><b>WEAK</b>{weak.replace('กายภาพ · เวท', 'กาย/เวท')}</span>
  const snapped = tgt?.parts?.find((p) => !p.hp && p.fx === S.keeps.at(-1))
  const partText = (p) => `${p.th}${FT.lit(tgt, p) ? ' ×' + LIT : ''} · HP ${fmtDmg(p.hp)}/${fmtDmg(p.max)} · ${p.fx === 'scarecrow:pitch' ? 'หุ่นจะใช้ฟางบาดใส่คนเดียวแทน' : FX[p.fx]}`
  // Show the command available to this hand, and point back to the target if he switched away.
  const need = mine && watch?.plan.answer
  const reply = mine && FT.needsGuard(S) ? 'defend' : need && signCommand(S, watch)
  const skillReply = reply && reply !== 'defend' && reply !== 'attack'
  const changeTarget = reply && reply !== 'defend' && need !== 'heal' && tgt !== watch
  const response = changeTarget ? 'เลือก ' + 'ABC'[watch.slot] : skillReply ? 'กด SKILL · ' + FT.SKILLS[reply].th : reply === 'attack' ? 'กด ATTACK' : ''
  const selectPart = (id) => { if (mine && tgt) pick.current(tgt.id, id) }
  const stanceHelp = (q) => ({ balanced: 'ไม่ได้ไม่เสีย', burst: 'ตีแรงขึ้น 15% เจ็บขึ้น 8%', guard: 'เจ็บน้อยลง 15% ตีเบาลง 5%', conserve: 'เริ่มไฟต์มีมานาเพิ่ม 2 ตีเบาลง 8%' })[q.id]
  const inspect = (text) => ({ onPointerDown: () => setPeek({ text }), onPointerEnter: (e) => e.pointerType === 'mouse' && setPeek({ text }), onPointerUp: () => setPeek(null), onPointerCancel: () => setPeek(null), onPointerLeave: () => setPeek(null) })
  const previewText = () => {
    if (peek.text) return peek.text
    const k = peek.what, q = FT.SKILLS[k]
    if (!q) return k === 'wait' ? 'ให้คนถัดไปเล่นก่อน' : 'รับดาเมจครึ่งเดียว · ' + (uTurn.lastKey === 'defend' ? 'กดซ้ำไม่ได้ผลเพิ่ม' : FT.DEFEND[uTurn.id])
    const h = FT.hint(S, k, peek.to), why = FT.barred(S, k)
    if (why) return q.th + ' · ' + ({ mana: 'มานายังไม่พอ', brave: 'ความกล้ายังไม่พอ', once: 'ใช้ไปแล้วไฟต์นี้', hushed: 'ถูกปิดสกิลอยู่', none: 'ไม่มีเป้าให้ตี' }[why] || 'ใช้ตอนนี้ไม่ได้')
    return [q.th, part && peek.to === tgt.id ? part.th : foes.length > 1 && peek.to === tgt?.id && tgt ? 'เป้า ' + 'ABC'[tgt.slot] : '', q.mp ? `มานา −${FT.costOf(S, k)}` : '', h.dodge ? 'มันจะหลบ' : h.screen ? 'มีตัวบัง' : h.n ? `ดาเมจ ≈${fmtDmg(h.n)}` : '', h.chain ? 'สลับธาตุ' : '', h.combo?.txt || q.txt].filter(Boolean).join(' · ')
  }
  const [gearN, setGearN] = useState(0); useEffect(() => { let on = true; import('../../lib/equip').then((m) => on && setGearN(m.bestGear(rpg.farm, rpg.party.filter((p) => p.joined).map((p) => p.id)).list.length)).catch(() => {}); return () => { on = false } }, [rpg.farm.eq]) // eslint-disable-line react-hooks/exhaustive-deps
  const todo = gearN > 0 || rpg.freePts > 0 || rpg.party.some((p) => (p.joined || p.id === 'knight') && ((rpg.memberPts?.[p.id] || 0) > 0 || statLeft(rpg, p) > 0))
  const guideTo = (p) => {
    goal.current = p ? {map,x:p.x/32,y:p.y/32,explore:true} : null
    aim();setPanel(null)
  }
  const applySurvey = (patch,msg,p) => {
    if (p || goal.current?.explore) guideTo(p)
    save({...patch,at:here()}); setPanel(null); say(msg); sfx('open')
  }
  const challenge = (tier) => {
    const o=echo(map,tier), s=st.current
    if (!o || chain(W())<tier || s.fight || s.rod || warping.current || map!==mapRef.current) return
    const px=s.me.x+50,py=s.me.y
    setPanel(null)
    meet.current({id:'echo:'+map+':'+tier, echo:o,kind:tier===15?'boss':'elite',px,py,mons:[o.mon],mobs:[{id:o.mon,x:px,y:py,d:-1,f:0}]},null)
  }
  const level = W().level || 'even', land = map && MAPS[map]
  /** three steps of nearness for the walk, kept on the device. Two fingers, the wheel, + and -, or the two buttons at the edge of the road */
  const zoom = (d) => { const s = st.current; if (!s || s.fight) return; const v = s.nearer(d); setNearness(v); try { window.localStorage.setItem('wk_zoom', String(v)) } catch { /* private window */ } }; zoomR.current = zoom
  const fing = useRef(new Map()), pinch = useRef(null), span = () => { const [a, b] = [...fing.current.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) }
  const lift = (e) => { fing.current.delete(e.pointerId); if (fing.current.size < 2) pinch.current = null }
  const touch = {
    onWheel: (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < 4 || performance.now() - (wheelT.current || 0) < 260) return
      wheelT.current = performance.now(); zoom(e.deltaY < 0 ? 1 : -1)
    },
    onPointerDown: (e) => {
      if (e.button) return
      setShortcuts(false)
      e.currentTarget.setPointerCapture?.(e.pointerId)
      const finger = e.pointerType === 'touch'
      if (finger) {
        fing.current.set(e.pointerId, [e.clientX, e.clientY])
        if (fing.current.size === 2 && canWalk) { pinch.current = span(); st.current?.let(); return }
        if (fing.current.size > 1) return
      }
      if (won) { skip.current?.(); return }
      const r = box.current.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
      const stick = canWalk && finger && y > r.height * 0.55 && (leftHand ? x > r.width / 2 : x < r.width / 2)
      st.current?.down(x, y, stick)
    },
    onPointerMove: (e) => {
      if (fing.current.has(e.pointerId)) fing.current.set(e.pointerId, [e.clientX, e.clientY])
      if (pinch.current) {
        if (fing.current.size === 2) {
          const n = span(), q = n / pinch.current
          if (q > 1.28 || q < 0.78) { zoom(q > 1 ? 1 : -1); pinch.current = n }
        }
        return
      }
      const r = box.current.getBoundingClientRect()
      st.current?.move(e.clientX - r.left, e.clientY - r.top)
    },
    onPointerUp: (e) => {
      const two = !!pinch.current || fing.current.size > 1
      lift(e)
      if (two) { st.current?.let(); return }
      const r = box.current.getBoundingClientRect()
      st.current?.up(e.clientX - r.left, e.clientY - r.top)
    },
    onPointerCancel: (e) => { lift(e); st.current?.let() },
  }
  return createPortal(<div className="wk" data-left={leftHand || undefined} inert={going} ref={root} data-testid="walk" data-map={map} data-game={game ? 1 : undefined} data-fight={hud ? 1 : undefined} data-busy={hud?.busy ? 1 : undefined} role="dialog" aria-modal="true" aria-label="ออกล่าเอง">
    {/* The shared achievement queue waits while the board is showing pickups or an open sheet. */}
    <div className="wk-box" ref={box} {...touch}><canvas ref={cv} data-testid="walk-canvas" data-board={collecting || panel?.k === 'bag' || pickups.length || showFound ? 'walk' : undefined} />
    </div>
    <header className="wk-top" ref={top}>
      {hud && S && <div className="wk-line" data-peek={peek ? 1 : undefined} data-testid="walk-line">{(peek?.line || hud.line).map((id, i) => { const u = FT.unit(S, id); if (!u && id !== 'fall') return null; return <span key={i} data-side={u ? u.side : 'us'} data-now={i === 0 ? 1 : undefined}>{id === 'fall' ? <SkillIcon id="meteor" size={30} /> : u.side === 'us' ? <Face id={id} size={30} /> : <Face src={`mon_${u.mon}`} id={id} size={30} />}{u?.side === 'foe' && foes.length > 1 && <em data-watch={watch === u || watch?.plan.pair === u.id || undefined}>{'ABC'[u.slot]}</em>}</span> })}</div>}
      <div className="wk-name"><b>{land?.en || 'Field Hunt'}</b><span>{land?.land ? <><i>{SHORT[land.land]} · </i>{land.th}</> : land?.th || 'ออกล่าเอง'}</span></div>
      <kbd className="wk-keys">{hud ? '1–4 · 1–5 SKILL · Space · Esc' : 'WASD · Shift · E · + / − · Esc'}</kbd>
      {!hud && <><button type="button" onClick={() => { sfx('open'); st.current?.let(); setPanel({ k: 'map' }) }} className="wk-nav" data-testid="walk-map"><PxIcon name="Map" size={20} />MAP</button><button type="button" onClick={() => { sfx('open'); st.current?.let(); setPanel({ k: 'quests' }) }} className="wk-nav" data-testid="walk-quests"><PxIcon name="qb_scroll" size={20} />QUEST{alert > 0 && <i>{alert}</i>}</button><button type="button" onClick={() => { sfx('open'); st.current?.let(); setFound(null); setPanel({ k: 'bag' }) }} className="wk-nav" data-testid="walk-bag"><PxIcon key={bump} name="Backpack" size={20} className={bump ? 'bump' : ''} />MENU{todo && <i className="dot" aria-label="มีของดีกว่าหรือแต้มเหลือ" />}</button></>}
      {hud && <button type="button" className={fast ? 'on' : ''} onClick={() => setFast(!fast)} data-testid="walk-fast">×2</button>}
      <SoundBtns /><button type="button" className="x" aria-label="ปิด" onClick={() => (hud ? say('ถอยก่อนแล้วค่อยออก') : onClose())} data-testid="walk-close"><X size={18} /></button>
    </header>

    {!hud && map && <button type="button" className="wk-mini" aria-label="แผนที่รอบตัว กดเพื่อดูเส้นทาง" onClick={() => { sfx('open'); st.current?.let(); setPanel({ k: 'map' }) }} data-testid="walk-mini"><canvas ref={mini} />{isNight() && <i aria-hidden="true" />}{MAPS[map].land && ((c) => <span className="wk-count" data-up={c.up ? 1 : undefined} data-testid="walk-count"><b>{c.boss}</b><small>{c.elite}</small></span>)(countOf(map))}</button>}
    {title && !hud && <div className="wk-title" key={title.n} aria-hidden="true"><b>{MAPS[title.id].en}</b><span>{MAPS[title.id].th}</span></div>}
    {!hud && map && <div className="wk-hp" aria-label="HP ของทีม">{joined().map((m) => <span key={m}><Face id={m} size={34} /><Life hp={hp.current?.[m] ?? 1} wd={wd.current?.[m] || 0} /></span>)}</div>}
    {showFound && <div className="wk-found" key={found.n} role="status" data-testid="walk-found"><img src={`./sprites/eq/${found.it.b}.png`} alt="" width="40" height="40" style={{ '--r': found.r.color }} /><span><b>{found.name}</b><small>ดีกว่าของ{TH[found.id]} พลัง +{Math.max(1, Math.round(found.gain))}</small></span><button type="button" className="wk-go" onClick={() => { if (R.current.equip(found.id, found.it.u, found.slot) !== false) { sfx('perfect'); say(`${TH[found.id]}ใส่${found.name}แล้ว`, { e: '🛡️' }) } setFound(null) }} data-testid="found-wear">ใส่เลย</button><button type="button" className="x" aria-label="ไว้ก่อน" onClick={() => setFound(null)}><X size={16} /></button></div>}
    {fishing && st.current && <Suspense fallback={null}><Fishing rpg={rpg} stage={st.current} spot={fishing} place={fishing.place} away={!!panel} onBook={() => setPanel({ k: 'fishbook' })} onClose={() => { sfx('close'); setFishing(null); setTimeout(fresh, 60) }} /></Suspense>}
    {canWalk && <div className="wk-controls" data-sneak={sneak || undefined}>
      {shortcuts && <div className="wk-rack" role="group" aria-label="ทางลัด" data-testid="walk-rack">
        <div className="ex-utility"><button type="button" data-testid="quick-survey" onClick={()=>setPanel({ k: 'survey', stage: st.current })}>สำรวจ {progress(rpg.farm.walk || {},map)}%</button>
          {land.land && <button type="button" data-testid="sneak" aria-pressed={sneak} onClick={()=>{const s=st.current;s.sneak=!s.sneak;setSneak(s.sneak);setShortcuts(false);say(s.sneak?'ย่องเบา · ลดระยะตรวจจับ':'เดินปกติ')}}>{sneak?'เดินปกติ':'ย่องเบา'}</button>}</div>
        {slots.length > 0 && !well() && <div className="wk-quick" role="group" aria-label="ช่องลัด">{slots.map((k) => <button key={k} type="button" aria-label={`ใช้${thingTh(k)}`} onClick={() => { setShortcuts(false); applyThing(k) }} data-testid={`quick-${k}`}><ThingIcon id={k} size={34} /><em>{stockOut(k)}</em></button>)}</div>}
        <div className="wk-zoom" role="group" aria-label="ซูม" data-town={MAPS[map].land ? undefined : 1}><button type="button" aria-label="ซูมออก" disabled={nearness <= 0} onClick={() => { sfx('tap'); zoom(-1) }} data-testid="zoom-out">−</button><button type="button" aria-label="ซูมเข้า" disabled={nearness >= 2} onClick={() => { sfx('tap'); zoom(1) }} data-testid="zoom-in">+</button>{mountOf() && <button type="button" className="wk-ride" aria-pressed={riding} onClick={() => { setShortcuts(false); rideOn() }} data-testid="walk-ride"><img src="./sprites/qr_saddle.png" alt="" />{riding ? 'ลงเดิน' : 'ขี่'}</button>}</div>
      </div>}
      <button type="button" className="wk-shortcuts" aria-expanded={shortcuts} data-testid="walk-shortcuts" onClick={() => { st.current?.let(); setShortcuts(!shortcuts); sfx('tap') }}>
        <PxIcon name="Backpack" size={20} />{shortcuts ? 'พับ' : sneak ? 'ย่องเบา' : 'ทางลัด'}
      </button>
      {talkOf() && <button type="button" className="wk-sit" onClick={() => { sfx('open'); st.current?.let(); setPanel({ k: 'evening', id: talkOf().id }) }} data-testid="walk-sit">นั่งคุยกับ{TH[talkOf().who]}</button>}
      {near?.act && <button type="button" className="wk-use" onClick={() => { setShortcuts(false); use.current(near) }} data-testid="walk-use">{near.camp && near.camp !== 'town' ? (HU.burns(W(), near.camp) > 0 ? `พัก ${clock(HU.burns(W(), near.camp))}` : 'จุดไฟ') : near.act}<kbd>E</kbd></button>}
    </div>}
    <div className="wk-toasts" aria-live="polite" data-low={hud ? 1 : undefined}>{(pickupLine ? [pickupLine] : showFound ? [] : toasts).map((t) => <span key={t.id} data-pickup={t.key} data-rare={t.rare ? 1 : undefined}>{t.eq ? <EqLine q={t.eq} /> : t.img ? <img src={`./sprites/${t.img}.png`} alt="" width="26" height="26" /> : t.px ? <PxIcon name={t.px} size={24} /> : t.k ? <ItemIcon k={t.k} size={24} /> : t.thing ? <ThingIcon id={t.thing} size={24} /> : t.good ? <Good k={t.good} size={24} /> : t.e ? <Emo e={t.e} size={20} /> : null}{t.text}{t.key && ` +${t.n}`}</span>)}</div>

    {!hud && (pad || stamp) && <section className="wk-panel" data-testid="walk-practice"><div style={{ minHeight: 230 }} />{pad && <Pad judge={J.current} pad={pad} />}{stamp && <Stamp key={stamp.n} at={stamp} />}</section>}
    {hud && S && <>
      <div className="wk-info" data-testid="walk-info">
        {won?.rows && <XpRows rows={won.rows} />}
        <div className="wk-team">{S.units.filter((u) => u.side === 'us').map((u) => { const [h, max, , ward, def, bomb, ails] = hud.hp[u.id], can = aimFor?.ids?.includes(u.id); return <button key={u.id} type="button" disabled={!can} data-mark={marked && FT.aimOf(S, marked).includes(u.id) || undefined} data-turn={mine && hud.turn === u.id ? 1 : undefined} data-aim={can ? 1 : undefined} data-best={aimFor?.best === u.id ? 1 : undefined} data-down={h <= 0 ? 1 : undefined} data-testid={`ally-${u.id}`} onClick={() => pick.current(u.id)}><Face id={u.id} size={24} /><span><b>{TH[u.id]}</b><Life hp={h / max} wd={Math.min(HU.WD_MAX, u.wd + u.took * (HU.WOUND[landNow()] || 0.2))} /><small>{fmtDmg(h)}{bomb ? ` ไฟหลอก ${bomb}` : ''}{ward ? ' เกราะ' : def ? ' กัน' : ''}</small></span>{ails.length > 0 && <span className="wk-ails">{ails.slice(0, 2).map((k) => <SkillIcon key={k} id={AIL_ICON[k]} size={14} />)}</span>}</button> })}</div>
      </div>
      <div className="wk-focus" data-testid="battle-focus" hidden={!!won}>
        {(() => { const id = mine ? hud.turn : whoRef.current, u = FT.unit(S, id); return <div className="wk-who" data-who={id}>{tgt && !aimFor && <div className="wk-selected"><b>{foes.length>1?'ABC'[tgt.slot]+' · ':''}{part?.th||tgt.name}</b>{weakChip}</div>}<Face id={id} size={40} /><span><b>{TH[id]}{S.extra && mine && <em>EXTRA</em>}</b><small>{hud.hp[id][6].length ? hud.hp[id][6].slice(0, 2).map((k) => `${FT.AILS[k]}: ${FT.AIL_TXT[k]}`).join(' · ') : id === 'knight' ? <>ความกล้า {'★'.repeat(u.courage || 0)}{'☆'.repeat(FT.COURAGE - (u.courage || 0))}</> : id === 'healer' ? (S.song ? `เพลงดังอีก ${S.song} เทิร์น หยุดถ้าเธอเจ็บ` : 'เพลงของเธอหยุดเมื่อเธอเจ็บ') : id === 'mage' ? (u.focus ? `สะสมพลัง +${Math.round((u.focus - 1) * 100)}%` : u.el ? `ธาตุล่าสุด ${FT.EL[u.el]} สลับธาตุแรงขึ้น 20%` : 'สลับธาตุแล้วแรงขึ้น 20%') : S.units.some((q) => q.trap) ? 'กับดักรออยู่' : 'วางกับดักได้ทีละอัน'}</small></span><strong>TEAM {S.tie || 0}/{FT.TIE}</strong><div className="mp" aria-label={`มานา ${hud.mana}`}><small>มานา {hud.mana}/{FT.MANA.max}</small><p>{Array.from({ length: FT.MANA.max }, (_, i) => <i key={i} data-on={i < hud.mana ? 1 : 0} />)}</p></div></div> })()}
        <div className="wk-read" aria-live="polite">
          {mine && peek ? <p className="wk-tip" data-testid="walk-preview">{previewText()}</p> :
            toasts.at(-1)?.text && !hud.trial && !watch && !part && !hotPart ? <p className="wk-tip">{toasts.at(-1).text}</p> :
            hud.trial ? <div className="wk-riddle" data-testid="walk-riddle"><b>ตอบให้ตรงลำดับ</b>{hud.trial.seq.map((q, i) => <span key={i} data-k={q} data-on={i < hud.trial.i ? 1 : i === hud.trial.i ? 'now' : undefined}>{{ p: 'ดาบ', m: 'เวท', d: 'กัน' }[q]}</span>)}<em>เหลือ {hud.trial.left} คำสั่ง</em></div> :
            watch ? <p className="wk-tip" data-testid="walk-sign"><b>{foes.length > 1 && 'ABC'[watch.slot] + ' · '}{watch.name} · {watch.plan.say}</b> {watch.plan.pair && <Face id={watch.plan.pair} src={`mon_${FT.unit(S, watch.plan.pair).mon}`} size={22} />} {response || ANSWER[watch.plan.answer][1]}</p> :
            snapped && !part && (tgt.halt || tgt.exposed) ? <p className="wk-tip" data-testid="walk-tip"><b>{snapped.th}หักแล้ว</b>{tgt.exposed ? `ตีครั้งถัดไปแรงขึ้น ${Math.round((tgt.exposed - 1) * 100)}%` : FX[snapped.fx]}</p> :
            part || hotPart ? <p className="wk-tip" data-testid="walk-tip">{partText(part || hotPart)}</p> :
            tgt?.hp > 0 && <p className="wk-tip" data-testid="walk-tip"><b>{tgt.name}</b>
              {[[tgt.wp && 4, 'แพ้ดาบ'], [tgt.wm && 10, 'แพ้เวท'], [FT.elKnown(S, tgt) && EL_ICON[tgt.el], 'แพ้ธาตุ'], [PAS_ICON[tgt.pas], PASSIVE_TH[tgt.pas]]].filter(([n]) => n).map(([n, t]) => <SkillIcon key={n} id={n} size={18} title={t} />)}
              {tgt.rooted && tgt.dry ? 'รากแห้งแล้ว ตีได้เต็มแรง' : tgt.under ? 'มุดดินอยู่ วางกับดักได้' : FT.screenOf(S, tgt) ? `${FT.screenOf(S, tgt).name}ยืนบังอยู่` : !tgt.seen ? 'ซ่อนท่าอยู่ ใช้ศรสอดแนมได้' : HOLDS.some((k) => tgt[k]) ? HELD[tgt.mon] : PASSIVE_TH[tgt.pas] || BRAINS[tgt.brain].txt}</p>}
        </div>
      </div>
      <section className="wk-panel" ref={foot} data-testid="walk-panel" data-tab={tab} onPointerDown={won ? () => skip.current?.() : undefined}>
        {pad && <Pad judge={J.current} pad={pad} />}{stamp && !won && <Stamp key={stamp.n} at={stamp} />}{won && <div className="wk-pad" data-k="song"><div className="say"><b>ไปต่อ</b><small>แตะตรงไหนก็ได้</small></div></div>}
        <div className="wk-targets" data-testid="walk-targets">
          {aimFor ? aimFor.ids.map((id) => <button key={id} type="button" data-best={id === aimFor.best || undefined} onClick={() => pick.current(id)} {...inspect(TH[id] || FT.unit(S, id).name)} data-testid={`pick-${id}`}><Face id={id} src={FT.unit(S, id).mon && `mon_${FT.unit(S, id).mon}`} size={24} />{TH[id] || 'ABC'[FT.unit(S, id).slot]}</button>) : <>
            {foes.map((f) => <button type="button" key={f.id} disabled={!mine} data-watch={watch && (watch.id === f.id || watch.plan.pair === f.id) || undefined} aria-label={`${foes.length > 1 ? 'ABC'[f.slot] + ' · ' : ''}${f.name}${f === tgt && weak ? ' แพ้' + weak : ''}`} aria-pressed={tgt === f && !part} onClick={() => pick.current(f.id, null)} data-testid={f.parts ? 'part-body' : `target-${f.id}`} {...inspect(`${f.name} · HP ${fmtDmg(f.hp)}/${fmtDmg(f.max)} · ${f.halt ? 'ถูกหยุด' : f.seen || f === watch ? f.plan.say : '???'}`)}><Face id={f.id} src={`mon_${f.mon}`} size={28} /><span data-testid={f.parts ? `target-${f.id}` : undefined}>{foes.length > 1 ? 'ABC'[f.slot] : 'BODY'}</span></button>)}
            {tgt?.parts && <div className="wk-parts" role="group" aria-label="เล็งจุด" data-testid="walk-parts">
              {tgt.parts.map((p) => <button key={p.id} type="button" disabled={!mine || p.hp <= 0} aria-label={p.hp ? p.th : p.th + 'หักแล้ว'} data-broken={!p.hp || undefined} aria-pressed={part === p} data-lit={FT.lit(tgt, p) || undefined} onClick={() => selectPart(p.id)} data-testid={`part-${p.id}`} {...inspect(partText(p))}><PartPic id={p.fx} size={foes.length > 1 ? 20 : 26} /><span>{p.hp ? p.th : 'หักแล้ว'}</span></button>)}
            </div>}
          </>}
        </div>
        {tab === 'main' && (() => { const id = mine ? hud.turn : whoRef.current, base = FT.BASE[id], q = FT.SKILLS[base], h = mine && tgt ? FT.hint(S, base, tgt.id) : {}, ld = lastDo.current[id], ldWhy = mine && ld && (ld === 'defend' ? (FT.canDefend(S) ? null : 'x') : FT.barred(S, ld)); return <div className="wk-cmds" data-wait={mine ? undefined : 1}>
          <button type="button" className="a" disabled={!mine} onClick={() => press(base)} {...rest(base)} data-combo={h.combo ? 1 : undefined} data-answer={(reply === 'attack' && !changeTarget) || undefined} data-testid="cmd-attack"><SkillIcon id={base} size={26} /><span><b>ATTACK</b><Damage hint={h} /><small>{h.combo ? `${h.combo.th} ${h.combo.txt}` : `${q.th} ได้มานา 1`}</small></span><kbd>1</kbd></button>
          <button type="button" className="s" disabled={!mine} {...inspect('เลือกสกิลของคนที่ถึงเทิร์น')} onClick={() => open('skill')} data-answer={(skillReply && !changeTarget) || undefined} data-testid="cmd-skill"><SkillIcon id={FT.carried(S.loadout, id, FT.unit(S, id).lv)[0]} size={26} /><span><b>SKILL</b><small>ท่าของ{TH[id]} {FT.carried(S.loadout, id, FT.unit(S, id).lv).length} ท่า</small></span><kbd>2</kbd></button>
          <button type="button" className="d" disabled={!mine || !FT.canDefend(S)} onClick={guardUp} {...rest('defend')} data-answer={(reply === 'defend') || undefined} data-testid="cmd-defend"><SkillIcon id="defend" size={26} /><span><b>DEFEND</b><small>เจ็บครึ่งเดียว {FT.unit(S, id).lastKey === 'defend' ? 'ซ้ำแล้วไม่ได้เพิ่ม' : FT.DEFEND[id]}</small></span><kbd>3</kbd></button>
          <button type="button" className="i" disabled={!mine} {...inspect('ใช้ของโดยไม่เสียเทิร์น')} onClick={() => open('item')} data-testid="cmd-item"><ThingIcon id="mist" size={26} /><span><b>ITEM</b><small>{hud.items >= FT.ITEM_MAX ? 'ใช้ครบแล้วไฟต์นี้' : `ใช้ได้อีก ${FT.ITEM_MAX - hud.items} ชิ้น ไม่เสียเทิร์น`}</small></span><kbd>4</kbd></button>
          <nav data-n="5"><button type="button" className="duo" data-full={(S.tie || 0) >= FT.TIE ? 1 : undefined} disabled={!mine || !FT.pals(S).length} {...inspect('เลือกเพื่อนออกท่าประสาน')} onClick={() => open('duo')} data-testid="cmd-duo">TEAM</button><button type="button" disabled={!mine || !FT.canWait(S)} onClick={waitTurn} {...rest('wait')} data-testid="cmd-wait">รอเพื่อน</button><button type="button" disabled={!mine || !ld || !!ldWhy} onClick={again} {...(ld ? rest(ld) : {})} data-testid="cmd-same">{ld && <SkillIcon id={ld} size={20} />}ท่าเดิม</button><button type="button" disabled={!mine || !S.swaps} {...inspect('เปลี่ยนท่าทีได้ครั้งเดียว')} onClick={() => open('stance')} data-testid="cmd-stance">ท่าที</button><button type="button" {...inspect('ถอยจากการต่อสู้')} onClick={flee} disabled={!mine} data-testid="walk-flee">ถอย</button></nav></div> })()}
        {tab === 'skill' && <div className="wk-acts">{known().map((k, i) => { const q = FT.SKILLS[k], why = mine ? FT.barred(S, k) : 'busy', h = mine && tgt ? FT.hint(S, k, tgt.id) : {}, tx = aimFor?.key === k ? 'แตะเพื่อน หรือกดซ้ำเลือกให้' : why === 'once' ? 'ใช้ไปแล้วไฟต์นี้' : why === 'hushed' ? 'ถูกปิดสกิลเทิร์นนี้' : why === 'brave' ? 'ความกล้ายังไม่ถึง 2' : h.combo ? `${h.combo.th} ${h.combo.txt}` : q.txt; return <button key={k} type="button" aria-disabled={why ? true : undefined} data-off={why ? 1 : undefined} data-combo={h.combo ? 1 : undefined} data-pick={aimFor?.key === k ? 1 : undefined} onClick={() => press(k)} {...rest(k)} data-answer={(reply === k && !changeTarget) || undefined} data-testid={`act-${k}`}><kbd>{i + 1}</kbd><SkillIcon id={k} size={26} /><span><b><span className="nm">{q.th}</span></b><Damage hint={h} /><small>{tx}</small></span><strong><u data-short={why === 'mana' ? 1 : 0}>{FT.costOf(S, k)}</u></strong></button> })}<button type="button" className="back" onClick={() => open('main')} data-testid="cmd-back" {...inspect('กลับไปเลือกคำสั่ง')}><X size={18} /><span><b>กลับ</b></span></button></div>}
        {tab === 'duo' && <div className="wk-duos" data-testid="walk-duos">{(mine ? FT.pals(S) : []).map((q) => { const D = FT.duoOf(hud.turn, q); return <button key={q} type="button" onClick={() => doDuo(q)} {...inspect(D.txt)} data-testid={`duo-${q}`}><Face id={q} size={40} /><span><b>{D.th}</b><small>{D.txt} คิวของ{TH[q]}ช้าลงครึ่งเทิร์น</small></span></button> })}</div>}
        {(tab === 'item' || tab === 'stance' || tab === 'duo') && <button type="button" className="wk-back" onClick={() => open('main')} data-testid="cmd-back" {...inspect('กลับไปเลือกคำสั่ง')}><X size={16} />กลับ</button>}
        {tab === 'item' && <div className="wk-items">{['potion', ...FIGHT_ITEMS].filter((id) => stock(id) > 0).map((id) => <button key={id} type="button" disabled={!mine || hud.items >= FT.ITEM_MAX} data-pick={aimFor?.item === id ? 1 : undefined} onClick={() => thing(id)} {...inspect(CRAFTS[id]?.txt || 'ปลุกคนล้มหรือฟื้น HP')} data-testid={`item-${id}`}><ThingIcon id={id} size={34} /><span><b>{id === 'potion' ? 'ยาฟื้นพลัง' : CRAFTS[id].th} <em>×{stock(id)}</em></b><small>{id === 'potion' ? 'ปลุกคนล้ม หรือฟื้น 60%' : CRAFTS[id].txt}</small></span></button>)}{!['potion', ...FIGHT_ITEMS].some((id) => stock(id) > 0) && <p className="wk-wait">ยังไม่มีของ ให้ช่างในเมืองคราฟได้</p>}<p className="wk-note">ใช้ได้ไฟต์ละ {FT.ITEM_MAX} ชิ้น เหลือ {FT.ITEM_MAX - hud.items} ไม่เสียเทิร์น</p></div>}
        {tab === 'stance' && <div className="wk-items">{STANCES.map((q) => <button key={q.id} type="button" disabled={!mine || !S.swaps || S.stance === q.id} data-pick={S.stance === q.id ? 1 : undefined} onClick={() => { if (FT.setStance(S, q.id)) { sfx('shield'); look() } }} {...inspect(stanceHelp(q))} data-testid={`stance-${q.id}`}><span><b>{q.name}</b><small>{stanceHelp(q)}</small></span></button>)}<p className="wk-note">{(() => { const b = S.units.find((u) => u.kind && u.kind !== 'normal' && !u.helper); return b && (R.current.farm.dex?.[b.mon] || 0) >= 3 ? `${b.name}แพ้ท่าที${STANCE_BY_ID[MON_COUNTER[b.mon]]?.name} ท่าของมันเบาลง 30%` : 'เปลี่ยนได้ไฟต์ละครั้ง หัวหน้าและบอสแพ้ท่าทีคนละแบบ' })()}</p></div>}
      </section>
      {relay && <div className="wk-relay" data-fin={relay.fin ? 1 : undefined} data-testid="walk-relay"><h3>{relay.fin ? 'TEAM FINISH' : 'PARTY RELAY'}<small>{relay.fin ? 'มอนเปิดช่องแล้ว รุมพร้อมกันได้ครั้งเดียวต่อไฟต์' : `โล่ของ${relay.foe}แตกแล้ว ส่งไม้ต่อให้ใคร`}</small></h3>
        {relay.fin && <section><button type="button" onClick={() => choose('fin')} data-testid="relay-fin"><SkillIcon id="finish" size={46} /><span><b>รุมพร้อมกัน</b><small>ทั้งทีมตีมอนทุกตัว</small></span></button><button type="button" className="r" onClick={() => choose('rally')} data-testid="relay-rally"><SkillIcon id="mend" size={46} /><span><b>ตั้งหลัก</b><small>ทุกคนฟื้น {FT.FINISH.heal * 100}%</small></span></button></section>}
        {!relay.only && <div>{S.units.filter((u) => u.side === 'us' && u.hp > 0 && u.id !== relay.from).map((u) => <button key={u.id} type="button" onClick={() => choose(u.id)} data-testid={`relay-${u.id}`}><span className="pic"><img src={`./sprites/${PIC[u.id]?.() || 'big/mate_mage'}.png`} alt="" /></span><b>{TH[u.id]}</b><small>{FT.relayTxt(S, u.id)}</small></button>)}</div>}
        <button type="button" className="keep" onClick={() => choose('keep')} data-testid="relay-keep">เก็บจังหวะไว้ ได้มานา {FT.KEEP}</button></div>}
    </>}
    {won && <div className="wk-win" data-testid="walk-won" data-set={won.set ? 1 : undefined}><b>VICTORY!</b>{won.set && <q style={{ '--c': won.set.c[0] }} data-testid="walk-team">{won.set.cry}</q>}<span>{won.stamped ? `ได้ตราในสมุดมอน · ${MON_BY_ID[won.stamped].name}` : won.big ? 'ชนะศึกใหญ่!' : 'ชนะแล้ว'}{won.best > 0 ? ` · PERFECT ${won.best} ครั้ง` : ''}</span></div>}
    {cut?.four && <div className="wk-four" data-k={cut.k} aria-hidden="true">{cut.four.map(([id, pic], i) => <span key={id} data-who={id} style={{ animationDelay: `${i * 70}ms` }}>{pic && <img src={`./sprites/${pic}.png`} alt="" />}</span>)}<b>{cut.name || (cut.k === 'fin' ? 'TEAM FINISH' : 'RALLY')}</b></div>}
    {cut && !cut.four && <div className="wk-cut" data-side={cut.k} aria-hidden="true">{cut.big ? <i style={{ backgroundImage: `url(./sprites/${cut.big}.png)` }} /> : cut.pic ? <img src={`./sprites/${cut.pic}.png`} alt="" className={cut.k === 'foe' ? 'mon' : ''} /> : null}<div><b>{cut.name}</b><small>{cut.sub}</small></div></div>}

    {game && <GameView rpg={rpg} on={game} onClose={() => { setGame(null); sfx('close') }} />}
    {grown && <button type="button" className="wk-grown" onClick={() => setGrown(null)} data-testid="walk-grown"><small>LAND</small><b>{grown.lv}</b><strong>{LAND[grown.lv].name}</strong><span>รายได้เมือง +{LAND[grown.lv].townPct}%{LAND[grown.lv].stamina ? ` · Stamina +${LAND[grown.lv].stamina}` : ''}</span></button>}
    {panel?.k === 'fishbook' && <Suspense fallback={null}><FishBook rpg={rpg} pd={{ fish: {}, dex: {}, pity: {}, ...(rpg.farm.pond || {}) }} onClose={() => setPanel(null)} /></Suspense>}
    {panel && panel.k !== 'fishbook' && <div className="wk-sheet" data-k={panel.k} data-testid={`walk-${panel.k}`} onClick={(e) => e.target === e.currentTarget && setPanel(null)}><div className="wk-card">
      <header><h2>{{ survey: <>สำรวจ<small>{MAPS[map].th}</small></>, map: <>Map<small>แผนที่ของที่นี่และทั้งทวีป</small></>, quests: <>Quest Book<small>สมุดเควสต์ของทั้งเกม</small></>, bag: <>Field Menu<small>ของใช้ ของสวมใส่ แต้ม และการต่อสู้</small></>, fire: <>Camp Fire<small>จุดไฟใหม่</small></>, works: <>Town Works<small>งานสร้างเมือง</small></>, warp: <>Warp Stone<small>แท่นวาร์ป เลือกที่ที่จะไป</small></>, oven: <>Bakery<small>เตาอบของร้านขนมปัง ใช้ของจากที่ดินเรา</small></>, say: panel.title, track: panel.t && <>Fresh Tracks<small>รอยที่ {panel.t.clue + 1} จาก 3</small></>, tablet: <>Old Stones<small>แผ่นหินเก่า</small></>, page: <>Old Story<small>เรื่องเล่าหลังประตูหิน</small></>, evening: <>Camp Talk<small>คุยกันข้างกองไฟ</small></>, plot: panel.k === 'plot' && (rpg.town.plots[panel.i] ? <>{BUILDINGS[rpg.town.plots[panel.i].type].name}<small>แปลงที่ {panel.i + 1} · Lv {rpg.town.plots[panel.i].lv}</small></> : <>Empty Plot<small>แปลงที่ {panel.i + 1} เลือกตึกที่จะสร้าง</small></>), hall: <>Town Hall<small>ศาลากลาง ดูแลการเติบโตของเมือง</small></>, place: panel.id === 'fair' ? <>{FAIR[fairOf(todayBkk())].en}<small>ลานประกวด วันนี้{FAIR[fairOf(todayBkk())].th}</small></> : PLACES.find((p) => p.id === panel.id)?.th, talk: QUEST_GIVERS[panel.npc] || NPC_BY_ID[FOLK[panel.npc]?.hired]?.name || RESIDENTS.find((r) => r.sprite === panel.npc)?.name }[panel.k]}</h2><button type="button" className="x" aria-label="ปิด" onClick={() => setPanel(null)} data-testid="walk-sheet-x"><X size={18} /></button></header>
      {panel.k === 'survey' && <Expedition s={panel.stage} id={map} w={FI.walkOf(rpg.farm)} e={panel.e} party={rpg.party.filter(p=>p.joined).map(p=>p.id)} apply={applySurvey} point={guideTo} challenge={challenge} cancel={msg=>{setPanel(null);if(msg)say(msg)}}/>}
      {panel.k === 'map' && !panel.recall && <button type="button" className="ex-action" data-testid="explore" onClick={()=>setPanel({ k: 'survey', stage: st.current })}>สำรวจ {land.th} · {progress(rpg.farm.walk || {},map)}% {land.land && ' · ล่าต่อเนื่อง '+chain(rpg.farm.walk || {})}</button>}
      {panel.k === 'say' && <><p className="wk-say">{panel.text}</p><button type="button" className="wk-go wide" onClick={() => setPanel(null)}>เข้าใจแล้ว</button></>}
      {panel.k === 'talk' && <Talk rpg={rpg} npc={panel.npc} say={say} onPlay={playGame} onStart={() => { save({ escort: 1 }); st.current.mates = [...st.current.mates.filter((m) => m !== 'scout'), 'scout']; setPanel(null); goal.current = { map: 'f3', x: 13, y: 25 }; aim(); say('หน่วยสอดแนมเดินไปกับเราแล้ว มุ่งหน้ากองไฟในแมพต้นไม้หัวใจป่า', { ms: 4200 }) }} />}
      {panel.k === 'quests' && <><nav className="ld-tabs"><button type="button" className={panel.log ? '' : 'on'} onClick={() => { sfx('tap'); setPanel({ k: 'quests' }) }} data-testid="quests-main">เควสต์</button><button type="button" className={panel.log ? 'on' : ''} onClick={() => { sfx('tap'); setPanel({ k: 'quests', log: 1 }) }} data-testid="quests-log">บันทึกนักล่า</button></nav>{panel.log ? <Log rpg={rpg} open={(id) => mapUnlocked(MAP_BY_ID[id], { level: rpg.level, realmTier: rpg.realm.tier })} onAim={(g) => { goal.current = g; aim(); setPanel(null); say(`ลูกศรชี้ไปที่${MAPS[g.map].th}แล้ว`, { e: '🧭' }) }} /> : <QuestRows rpg={rpg} />}</>}{panel.k === 'track' && <Track t={panel.t} onFollow={(to) => follow(panel.t, to)} />}{panel.k === 'tablet' && <Tablet land={panel.land} open={rpg.farm.walk?.ru?.[panel.land] === todayBkk()} seq={lit()} pages={Math.floor(rpg.farm.walk?.rn?.[panel.land] || 0)} />}{panel.k === 'page' && <><Story land={panel.land} n={panel.n} last /><button type="button" className="wk-go wide" onClick={() => setPanel(null)} data-testid="page-ok">ไปเก็บของหน้าประตู</button></>}{panel.k === 'evening' && <Evening id={panel.id} onDone={() => { const w = panel.id.split(':')[0]; setPanel(null); if (R.current.walkTalk(panel.id)) { sfx('heal'); say(`รู้จัก${TH[w]}มากขึ้นอีกนิด`, { e: '💗', ms: 3000 }) } redraw() }} />}{panel.k === 'works' && <TownWorks rpg={rpg} />}{panel.k === 'warp' && <Warp rpg={rpg} now={map} onGo={warpTo} />}
      {panel.k === 'plot' && <Plot rpg={rpg} i={panel.i} onDone={built} />}{panel.k === 'hall' && <Hall rpg={rpg} look={(l) => <TownLook lv={l} things={extraOf('town')} />} onLand={(l) => grew(l - 1, l)} onDone={() => { sfx('build'); say('ศาลากลางใหญ่ขึ้น มีแปลงใหม่รอสร้างแล้ว', { e: '🏛️' }); setPanel(null) }} />}{panel.k === 'oven' && <TownTrade rpg={rpg} k="cook" say={say} />}{panel.k === 'place' && panel.id === 'fair' && <TownTrade rpg={rpg} k="fair" say={say} />}{panel.k === 'place' && panel.id !== 'fair' && <Place rpg={rpg} id={panel.id} onPlay={playGame} />}
      {panel.k === 'bag' && <Suspense fallback={<p className="wk-note">กำลังเปิด</p>}><Menu pet={pet} pickup={pickup} togglePickup={togglePickup} leftHand={leftHand} switchHand={switchHand} rpg={rpg} hp={hp.current} wd={wd.current} applyThing={applyThing} level={level} onLevel={(v) => { save({ level: v }); redraw() }} load={W().load || {}} onLoad={(l) => save({ load: l })} team={joined()} quick={quick} onQuick={(l) => save({ quick: l })} tab0={panel.tab} /></Suspense>}
      {panel.k === 'fire' && <Kindle camp={panel.ent.camp} bag={rpg.farm.bag || {}} onLight={(need) => kindle(panel.ent, need)} />}
      {panel.k === 'map' && <Roads glowPct={rpg.handCtx().fx.card?.glow || 0} doors={doorsOf(map)} stage={st.current} openLand={(id) => mapUnlocked(MAP_BY_ID[id], { level: rpg.level, realmTier: rpg.realm.tier })} w={W()} now={map} farm={rpg.farm} recall={panel.recall} canGo={map === 'town' || panel.recall || (!!near?.camp && HU.burns(W(), near.camp) > 0)} goal={goal.current} onAim={(g) => { goal.current = g; aim(); setPanel(null) }} onGo={(c) => { if (panel.recall && !R.current.walkUse(['recall'])) return; setPanel(null); goal.current = null; enter(c.map, { x: c.x, y: c.y }) }} />}
    </div></div>}
    {end && <div className="wk-end" data-testid={`walk-${end.k}`} onClick={closeEnd}><div className="wk-card">
      {end.k === 'lose' ? <><h2>ทีมล้ม<small>ไม่เสียของอะไร กลับไปตั้งหลักที่{end.camp.id === 'town' ? 'เมือง' : 'กองไฟล่าสุด ทุกคนลุกขึ้นมาด้วย HP ครึ่งเดียว'}</small></h2><button type="button" className="wk-go wide" onClick={closeEnd} data-testid="walk-back">{end.camp.id === 'town' ? 'กลับไปพัก' : 'ลุกขึ้นใหม่'}</button></>
        : <><h2>{end.kind === 'boss' ? 'BOSS DOWN' : 'ELITE DOWN'}<small>ชนะ{MON_BY_ID[end.mon].name}{end.xp > 0 ? ` · EXP +${end.xp}` : ''}</small></h2>
          <XpRows rows={end.rows} />
          {end.keeps?.length > 0 && <p className="wk-note" data-testid="walk-keeps">Collection · Parts · {end.keeps.join(' · ')}</p>}
          {end.tl.turns > 0 && <dl className="wk-tally" data-testid="walk-tally">{[['ใช้', `${end.tl.turns || 0} เทิร์น`], ['PERFECT', `${end.tl.perfects || 0} ครั้ง`], ['โล่แตก', `${end.tl.breaks || 0} ครั้ง`], ['แรงสุด', end.tl.best ? `${fmtDmg(end.tl.best)} ${TH[end.tl.by] || ''}` : '-']].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>}
          {end.quests.length > 0 && <div className="wk-moved">{end.quests.slice(0, 4).map((q) => <p key={q.id} data-ready={q.ready ? 1 : undefined}><span>{q.name}</span><i><b style={{ width: `${Math.min(100, (q.p / q.goal) * 100)}%` }} /></i><em>{q.ready ? 'ครบแล้ว' : `${q.p}/${q.goal}`}</em></p>)}</div>}
          <div className="loot">{end.piles.flatMap((p) => p.l).map((p, i) => (p.k === 'eq' ? <EqLine key={i} q={p.id} /> : <span key={i} className={p.rare ? 'rare' : ''}>{p.k === 'card' ? <PxIcon name={p.glow ? 'em_cardglow' : 'em_card'} size={32} /> : p.k === 'seed' ? <Good k={p.id} size={32} /> : <ItemIcon k={p.id} size={32} />}<b>{p.k === 'card' ? `การ์ด${MON_BY_ID[p.id].name}` : p.k === 'seed' ? `เมล็ด${cropOf(p.id).th}` : itemName(p.id)}</b><em>{p.n}</em></span>))}</div><button type="button" className="wk-go wide" onClick={closeEnd} data-testid="walk-ok">{end.piles.some((p) => p.l.length) ? 'ไปเก็บของบนพื้น' : 'เดินต่อ'}</button></>}
    </div></div>}
    <div className="wk-fade" data-on={fade ? 1 : 0} aria-hidden="true" />
  </div>, document.body)
}
/** what may burn: wood, or the remains of everyday monsters of this land */
function Kindle({ camp, bag, onLight }) {
  return <div className="wk-kindle" data-testid="fire-choice"><p className="wk-say">ไฟดับแล้ว จุดใหม่ได้ 3 นาที ทุกคน HP เต็มและแผลหาย เลือกของที่จะใช้</p>
    {HU.fuel(camp).map((q) => { const [k, n] = Object.entries(q)[0], have = haveOf(k, bag), ok = canGive(q, bag); return <button key={k} type="button" className="wk-pickrow fuel" disabled={!ok} onClick={() => onLight(q)} data-testid={`fire-${k === 'wood' ? 'wood' : 'trophy'}`}><ItemIcon k={needIcon(k, bag)} size={36} /><span><b>{needName(k)} {n}</b><small>{ok ? `มีอยู่ ${have}` : `มีอยู่ ${have} ขาดอีก ${n - have}`}</small></span></button> })}
    <p className="wk-note">{HU.fuel(camp).some((q) => canGive(q, bag)) ? 'ไฟดับแล้วก็ยังวาร์ปมาที่นี่ และตั้งหลักที่นี่ได้' : 'ไม่มีของก็ไม่เป็นไร เก็บไม้ตามทาง ล่ามอนอีกหน่อย หรือกลับเมืองพักฟรี'}</p></div>
}
/** EXP running into the bars of the four, level by level */
function XpRows({ rows }) {
  const [u, setU] = useState(motionOn().on ? 0 : 1), rang = useRef(0)
  useEffect(() => { if (!motionOn().on) return; let id = 0; const t0 = performance.now() + 380, f = (now) => { const v = Math.max(0, Math.min(1, (now - t0) / 1000)), e = 1 - (1 - v) ** 2; setU(e); if (v < 1) id = requestAnimationFrame(f) }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id) }, [])
  const L = rows.map((r) => { const c = r.p0 + (r.l1 - r.l0 + r.p1 - r.p0) * u, lv = Math.min(r.l1, r.l0 + Math.floor(c + 1e-9)); return { ...r, lv, pct: lv === r.l1 && u === 1 ? r.p1 : c - Math.floor(c), up: lv > r.l0 } }), ups = L.reduce((a, r) => a + r.lv - r.l0, 0)
  useEffect(() => { if (ups > rang.current) { rang.current = ups; sfx('levelup') } }, [ups])
  return <div className="wk-xp" data-testid="walk-xp">{L.map((r) => <div key={r.id} data-up={r.up ? 1 : undefined}><Face id={r.id} size={32} /><span><b>{TH[r.id]} <small>Lv {r.lv}</small>{r.up && <em>LEVEL UP</em>}</b><i><u style={{ width: `${r.pct * 100}%` }} /></i></span><strong>{r.xp > 0 ? `+${Math.round(r.xp * u)}` : '+0'}</strong></div>)}</div>
}
function EqLine({ q }) { const [E, setE] = useState(null); useEffect(() => { let on = true; import('../../lib/equip').then((m) => on && setE({ it: m.EQ_BY_ID[q.b], r: m.RARITY[q.r] })); return () => { on = false } }, [q]); return <span className="rare"><b>{E?.it.name || 'อุปกรณ์'}</b><em>{E?.r.name}{q.act === 'salvage' ? ' แยกเป็นเศษ' : q.act === 'sell' ? ' ขายแล้ว' : ''}</em></span> }

const Menu = lazyPage(() => import('./Menu')), Fishing = lazyPage(() => import('../land/Fishing')), FishBook = lazyPage(() => import('../aqua/Book').then((m) => ({ default: m.FishBook })))
const CostumePage = lazyPage(() => import('../town/CostumePage'))
/** somebody of the town: his line, his heart, what he asks, what he makes */
/** the town of a level in small with his own buildings in it, for the choice at the hall */
function TownLook({ lv, things }) { const cv = useRef(null); useEffect(() => { let on = true; picOf(build('town', lv), 8, { things }, `hall:${things.map((o) => `${o.k}${o.img || ''}@${o.x | 0}:${o.y | 0}`).join()}`).then((c) => { const el = cv.current; if (!on || !el || !c) return; el.width = c.width; el.height = c.height; el.getContext('2d').drawImage(c, 0, 0) }); return () => { on = false } }, [lv]); return <canvas ref={cv} className="tw-look" aria-label={`เมือง Land ${lv}`} role="img" /> } // eslint-disable-line react-hooks/exhaustive-deps
function Talk({ rpg, npc, onStart, onPlay, say }) {
  const who = npc.slice(4), maker = MAKERS.includes(npc), n = QUEST_GIVERS[npc] ? heartsAt((rpg.hearts || []).find((h) => h.npc === npc)?.pts || 0) : 0, quests = questList(rpg, npc), [tab, setTab] = useState(quests.some((q) => !q.done) || !maker ? 'quest' : 'craft'), line = NPC_INFO[npc]?.line || NPC_BY_ID[who]?.line || RESIDENTS.find((r) => r.sprite === npc)?.line, face = ['alchemist', 'farmer', 'guild', 'merchant', 'shopgirl', 'smith', 'teacher'].includes(who)
  return <div className="wk-talk"><div className="who">{face ? <i className="face" style={{ backgroundImage: `url(./sprites/big/face_${npc}.png)` }} aria-hidden="true" /> : <img src={`./sprites/${npc}.png`} alt="" className="small" />}<div><p>{line}</p>{maker && <span className="hearts" aria-label={`หัวใจ ${n} จาก ${HEARTS}`}>{Array.from({ length: HEARTS }, (_, i) => <Emo key={i} e="💗" size={18} className={i < n ? '' : 'off'} />)}</span>}</div></div>
    {(maker || PLAY_WITH[npc] || asker(rpg, npc)) && <nav><button type="button" className={tab === 'quest' ? 'on' : ''} onClick={() => setTab('quest')} data-testid="talk-quest">เควสต์{quests.some((q) => q.ready) && <i />}</button>{maker && <button type="button" className={tab === 'craft' ? 'on' : ''} onClick={() => setTab('craft')} data-testid="talk-craft">คราฟ</button>}{npc === 'npc_shopgirl' && <button type="button" className={tab === 'wear' ? 'on' : ''} onClick={() => setTab('wear')} data-testid="talk-wear">ลองชุด</button>}{asker(rpg, npc) && <button type="button" className={tab === 'order' ? 'on' : ''} onClick={() => setTab('order')} data-testid="talk-order">ส่งของ{mayHand(rpg, npc) && <i />}</button>}{npc === 'npc_merchant' && <button type="button" className={tab === 'sell' ? 'on' : ''} onClick={() => setTab('sell')} data-testid="talk-sell">ขายผลผลิต</button>}{PLAY_WITH[npc] && <button type="button" className={tab === 'play' ? 'on' : ''} onClick={() => setTab('play')} data-testid="talk-play">เล่น{waits(rpg.farm, PLAY_WITH[npc]) && <i />}</button>}</nav>}
    {tab === 'sell' || tab === 'order' ? <TownTrade rpg={rpg} k={tab} npc={npc} say={say} /> : tab === 'play' ? <Games rpg={rpg} list={PLAY_WITH[npc]} onPlay={onPlay} /> : tab === 'wear' ? <Suspense fallback={null}><CostumePage rpg={rpg} onItem={null} /></Suspense> : tab === 'craft' && maker ? <MakerCrafts rpg={rpg} npc={npc} /> : quests.length > 0 ? <QuestRows rpg={rpg} giver={npc} onStart={onStart} /> : null}</div>
}
/** the roads he can walk land by land, his camp fires, what waits there */
function Roads({ glowPct = 0, w, now, farm, canGo, recall, goal, onGo, onAim, doors, stage, openLand }) {
  const cur = MAPS[now].land, [show, setShow] = useState(cur || 'town'), go = (id) => (MAPS[id].camps || []).filter((c) => w.camps?.[c[0]]), had = (id) => id === now || WP.been(farm, id)
  const Row = (id) => { const m = MAPS[id], here = id === now, camps = go(id), packs = m.land ? FI.standing(farm, id, Date.now(), glowPct) : [], boss = packs.find((p) => p.kind === 'boss'), elite = packs.find((p) => p.kind === 'elite'), glow = packs.some((p) => p.glow.some(Boolean)), known = had(id)
    return <div key={id} className="wk-road" data-here={here ? 1 : undefined} data-new={known ? undefined : 1}><i /><div className="min-w-0 flex-1"><b>{m.th}</b><small>{here ? 'อยู่ที่นี่' : !known ? 'ยังไม่เคยไป' : m.land ? `มอน ${packs.filter((p) => p.kind === 'pack').length} ฝูง${elite ? ' · หัวหน้าเดินอยู่' : ''}${boss ? ' · บอสตื่นแล้ว' : ''}${glow ? ' · มีตัวเรืองแสง' : ''}` : 'พัก คราฟ และส่งเควสต์'}</small></div>
      {camps.length > 0 && canGo && !here ? camps.map((c) => <button key={c[0]} type="button" className="wk-go" onClick={() => onGo({ map: id, x: c[1], y: c[2] + 1 })} data-testid={`go-${c[0]}`}>ไป</button>) : !here && !recall ? <button type="button" className="wk-go alt" onClick={() => onAim(goal?.map === id ? null : { map: id, x: (m.camps?.[0]?.[1] || 30), y: (m.camps?.[0]?.[2] || 24) + 0.8 })} data-testid={`aim-${id}`}>{goal?.map === id ? 'เลิกชี้ทาง' : 'ชี้ทาง'}</button> : null}</div> }
  const [tab, setTab] = useState(recall ? 'world' : 'here'), pin = { town: 7, home: 6, meadow: 6, forest: 3, mine: 20, swamp: 1, desert: 9, snow: 10, volcano: 11, shadow: 14 }
  const state = (id) => { if (id === 'town' || id === 'home') return { th: MAPS[id].th, i: pin[id] }; const ok = openLand(id); return { th: SHORT[id], i: pin[id], lock: ok.ok ? null : `เปิดเมื่อถึง${ok.why}` } }
  const ok = MAP_BY_ID[show] ? openLand(show) : { ok: true }
  return <div className="wk-roads">{recall ? <p className="wk-note">เลือกกองไฟที่จะกลับไป</p> : <nav className="mp-tabs"><button type="button" className={tab === 'here' ? 'on' : ''} onClick={() => { sfx('tap'); setTab('here') }} data-testid="map-here">Here<small>{MAPS[now].th}</small></button><button type="button" className={tab === 'world' ? 'on' : ''} onClick={() => { sfx('tap'); setTab('world') }} data-testid="map-world">World<small>ทั้งทวีป</small></button></nav>}
    {tab === 'here' && stage?.m ? <PlaceMap s={stage} th={MAPS[now].th} doors={doors} aim={goal?.map === now ? { x: goal.x * 32, y: goal.y * 32 } : null} onAim={(q) => onAim(q && { map: now, x: q.x / 32, y: q.y / 32 })} onDoor={(o) => { const [x, y] = doorAt(stage.m, o.e); onAim({ map: now, x: x / 32, y: y / 32 }) }} />
      : <><Island now={now} show={show} onShow={setShow} state={state} />{!ok.ok ? <p className="wk-note">{MAP_BY_ID[show].name} เปิดเมื่อถึง{ok.why}</p> : show === 'home' ? <div className="wk-road" data-here={now === 'home' ? 1 : undefined}><i /><div className="min-w-0 flex-1"><b>{MAPS.home.th}</b><small>อยู่ใต้เมือง เดินออกประตูทิศใต้ก็ถึง</small></div>{!recall && now !== 'home' && <button type="button" className="wk-go alt" onClick={() => onAim(goal?.map === 'home' ? null : { map: 'home', x: 21, y: 3 })} data-testid="aim-home">{goal?.map === 'home' ? 'เลิกชี้ทาง' : 'ชี้ทาง'}</button>}</div> : show === 'town' ? Row('town') : mapsOf(show).map(Row)}
        {!recall && <p className="wk-note">{canGo ? 'กดไป เพื่อไปกองไฟที่จุดไว้ได้ทันที' : 'ไปกองไฟที่เคยจุดได้เมื่ออยู่ในเมือง หรือยืนข้างกองไฟที่ติดอยู่ ส่วนแท่นวาร์ปพาไปทุกแมพที่เคยไป'}</p>}</>}</div>
}
