import { EnTitle, En } from './EnTitle'
import { bkNow } from '../lib/bkkDate'
import { Help, Info } from './IconChips'
import { sellPct, merchantLv } from '../lib/merchant'
import { MasteryPanel, ResearchBox } from './ProgressionKit'
import { ShadowTrainBox, FrontBox } from './DrillKit'
import EffectTags from './EffectTags'
import { CARD_BY_ID, cardArt, effectLines, LUCK_TEXT } from '../lib/fortune/tarot'
import { useEffect, useState, useRef } from 'react'
import { Swords, Backpack, Hammer, BookOpen, Zap, Lock, Gift, Sparkles, ScrollText, Castle as Castle2, Ghost, Gem, ChevronUp, ChevronDown, ChevronRight } from './px'
import { Emo, PxIcon, hasPx } from './px'
import { Portrait } from './RpgBits'
import { SHEETS } from '../lib/spriteSheets'
import FarmScene from './FarmScene'
import CardAlbum, { PityBar } from './CardAlbum'
import * as HA from '../lib/huntAdvice'
import HuntFull from './HuntFull'
import { GLOW_CARD, CARD_DROP, abilityOf, cardPct, pityNeed } from '../lib/cards'
import { glowBoosted } from '../lib/rarity'
import { CORE_LORE, CORE_STORY, CORE_STEPS, CORE_CAST } from '../lib/crystalLore'
import { TierChip, DropList, TierFrame } from './Rarity'
import { useStore } from '../store'
import { LANG_TH } from '../lib/course'
import ItemGrid, { DetailHead } from './ItemGrid'
import { SHADOW_BY_ID, STAMINA_BASE, STAMINA_BONUS_MAX, CORE, coreOpen, coreWinRate, aranOpen, ARAN_COST, winChance, MAPS, MAP_BY_ID, MON_BY_ID, MATS, TREE, rankCost, RECIPES, mapUnlocked, itemName, itemPrice, itemIcon, RELICS, RELIC_BY_ID, NPC_INFO, SHADOWS, SHADOW_SLOT_LV, enhStep, ENH_FX, SHARDS_PER_GOLD, MAP_MODES, huntMaps, mapWinRate, LOOT, RARE_ODDS, rareOf, matUse, happyBonusChance, HUNT_XP_KIND, dayKey } from '../lib/farm'
import { monPower, BOSS_AFTER, trophyPrice, bossOf, eliteOf, normalsOf, mirrorMon, toggleFaceFix, faceFixes, clearFaceFixes } from '../lib/farmData'
import { MAP_LORE, MON_LORE, STORY, STORY_STEPS } from '../lib/farmLore'
import { TROPHY_LORE, MAT_LORE } from '../lib/itemLore'
import BagGrid from './BagGrid'
import ItemIcon from './ItemIcon'
import NightmareCard, { nmPower } from './Nightmare'
import { nmStar, auraOf, nmOf, NM_BOSS_AFTER } from '../lib/nightmare'
import { EQ_BY_ID, RARITY, EQ_ITEMS, EQ_DROP, KIND_NAME, powerOf, loreOf } from '../lib/equip'
import { EqIcon, EqInfoSheet } from './EquipKit'
import { CampScene, CampCard, WorkGrid } from './CampKit'
import QuestWheel, { WheelOdds, givesText as givesTextOf } from './QuestWheel'
import { WQ_SLOT_NAME, questBand, WQ_FIAT } from '../lib/npcQuest'
import { QUEST_GIVERS, rewardText, missingN, masteryOf, MASTERY_NAME, MASTERY_FX, MASTERY, STORY_QUESTS, npcUpCost, NPC_MAPS } from '../lib/npcQuest'
import { NPC_BY_ID as HIRE_NPC, NPC_MAX_LV as NPC_TOP } from '../lib/town'
import { Sheet } from './ui'
import { PowerSheet, StanceBar, MonRadar, MonAbility } from './PowerKit'
import { contractOffers, contractProgress } from '../lib/contracts'
import { ARCH } from '../lib/combatStats'
import { LoreBlock, LoreButton } from './Lore'
import { AWAKE_NEED } from '../lib/legend'
import { UNISON } from '../lib/parallel'
import { SPECIALS } from '../lib/specials'
import { todOf, isFullMoon, NIGHT } from '../lib/timeOfDay'
import { MON_GLOW_LORE, MAP_NIGHT, MOON_LEGEND } from '../lib/glowLore'
import { rewardPop } from '../lib/juice'
import { HuntLens } from './LangLens'
import { Dots } from './Dots'
const NIGHT_BG = ['meadow', 'forest', 'swamp', 'desert', 'snow', 'volcano'] // maps with a painted night backdrop

const Bar = ({ pct, color = '#14b8a6' }) => <div className="px-xp !h-2"><div style={{ width: `${Math.max(0, Math.min(1, pct)) * 100}%`, background: color }} /></div>
function Card({ icon: I, title, right, children, testid }) {
  return (
    <section className="px-card p-4" data-testid={testid}>
      <div className="flex items-center gap-2 mb-3"><I size={16} /><h2 className="lq-h2 flex-1"><EnTitle t={title} /></h2>{right}</div>
      {children}
    </section>
  )
}

const CardIco = ({ size = 14 }) => <PxIcon name="em_card" size={size} />

/* The old ล่ามอนสเตอร์ tab is split across the new game tabs (VaultRpg.jsx): ผจญภัย (Hunt, CampSub), ตลาด (Bag, Workshop),
 * เควสต์ (ChestsAndBoard), คลังสะสม (Dex, CardAlbum, Story). */
export function CampSub({ rpg }) { const wide = useWide(); return <div className="space-y-3"><CampCard rpg={rpg} />{!wide && <WorkGrid rpg={rpg} />}</div> }

/** where today's stamina came from, line by line (daily part resets at midnight; the hourly bank keeps) */
function Energy({ rpg }) {
  const e = rpg.energy, [open, setOpen] = useState(false)
  const mins = Math.ceil(rpg.nextHourIn / 60000), chance = Math.round(happyBonusChance(rpg.town.happiness) * 100)
  const disc = Math.min(STAMINA_BONUS_MAX, e.pts), used = e.stamina - rpg.staminaDaily
  const Row = ({ label, v, sub, tone = 'text-emerald-700', testid }) => <div className="flex items-baseline gap-2 py-0.5" data-testid={testid}><span className="flex-1 min-w-0">{label}{sub && <span className="text-[10px] text-slate-400"> · {sub}</span>}</span><b className={`num shrink-0 ${tone}`}>{v}</b></div>
  return (
    <Card icon={Zap} title="ENERGY · พลังกายและมานา" testid="farm-energy">
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div><div className="flex justify-between"><b>Stamina</b><span className="num" data-testid="stamina-left">{rpg.staminaLeft}</span></div><Bar pct={rpg.staminaDaily / Math.max(1, e.stamina)} color="#f97316" />
          <div className="text-[10px] text-slate-500 mt-0.5">รายวันเหลือ {rpg.staminaDaily}/{e.stamina} · คลังรายชั่วโมง {rpg.staminaBank}</div></div>
        <div><div className="flex justify-between"><b>Mana</b><span className="num">{rpg.manaLeft}/{e.mana}</span></div><Bar pct={rpg.manaLeft / Math.max(1, e.mana)} color="#6366f1" /><div className="text-[10px] text-slate-500 mt-0.5">สกิลแบบสุ่มใช้เองอัตโนมัติ</div></div>
      </div>
      <Help label="ที่มาของพลังกาย" className="mt-2" testid="ledger-fold"><div className="px-inner mt-1 p-2 text-xs" data-testid="stamina-ledger">
        <div className="text-[10px] font-bold text-slate-500 mb-0.5">พลังกายรายวัน (รีเซ็ตเที่ยงคืน)</div>
        <Row label="ฐานทุกวัน" v={`+${STAMINA_BASE}`} />
        <Row label="วินัยวันนี้" sub={`ทำแล้ว ${e.parts.filter((p) => p.done).length}/${e.parts.length} อย่าง · สูงสุด +${STAMINA_BONUS_MAX}`} v={`+${disc}`} tone={disc ? 'text-emerald-700' : 'text-slate-400'} testid="ledger-discipline" />
        {e.fit > 0 && <Row label="ร่างกายฟิต 7 วัน" v={`+${e.fit}`} />}
        {(e.extra || []).map(([l, v]) => <Row key={l} label={l} v={`+${v}`} />)}
        {used > 0 && <Row label="ใช้ล่าไปแล้ว" v={`−${used}`} tone="text-slate-500" />}
        <div className="text-[10px] font-bold text-slate-500 mt-1.5 mb-0.5">คลังรายชั่วโมง (สะสมได้ไม่จำกัด ใช้เมื่อพลังกายรายวันหมด)</div>
        <Row label="ทุกชั่วโมง +1" sub={`วันนี้ได้แล้ว ${rpg.hourToday || 0} · ครั้งถัดไปอีก ${mins} นาที`} v={`+${rpg.hourToday || 0}`} testid="ledger-hour" />
        <Row label="โบนัสความสุขของเมือง" sub={`โอกาส ${chance}% ทุกชั่วโมง (ความสุข ${rpg.town.happiness}%)`} v={`+${rpg.happyBonusToday || 0}`} tone={rpg.happyBonusToday ? 'text-emerald-700' : 'text-slate-400'} testid="ledger-happy" />
        <Row label="โบนัสไพ่ยิปซีวันนี้" sub={rpg.tarot ? 'ไพ่ใหญ่มีโอกาสให้ฟรีทุกชั่วโมง' : 'ยังไม่ได้จั่วไพ่'} v={`+${rpg.tarotStamToday || 0}`} tone={rpg.tarotStamToday ? 'text-emerald-700' : 'text-slate-400'} testid="ledger-tarot" />
      </div></Help>
      <button className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1" onClick={() => setOpen(!open)} data-testid="ledger-how">{open ? <ChevronUp size={12} /> : <ChevronDown size={12} />} วินัยแต่ละอย่างให้กี่แต้ม</button>
      {open && <div className="flex flex-wrap gap-1 mt-1">
        {e.parts.map((p) => <span key={p.id} className={`text-[10px] px-1.5 py-0.5 border ${p.done ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-400'}`}>{p.done ? '✓' : '+'}{p.pts} {p.name}</span>)}
        <div className="text-[10px] text-slate-500 w-full mt-1">วินัยยาก (ออกกำลังกาย ไม่กินแป้ง จ่ายหนี้ ออม) วันนี้ {e.hard} อย่าง → ดรอปวัสดุดีขึ้น · มานา = 3 + แต้มวินัย ÷ 2</div>
      </div>}
    </Card>
  )
}

const fmtAgo = (iso) => { const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000); return m < 60 ? `${m} นาที` : m < 1440 ? `${Math.round(m / 60)} ชั่วโมง` : `${Math.round(m / 1440)} วัน` }

/** milestone cards granted outside the hunt log (wins counted before the update, town defence) */
function PityNote({ rpg }) {
  const list = rpg.farm.pityNote
  if (!list?.length) return null
  return (
    <section className="px-card p-3 bg-emerald-50" data-testid="pity-note">
      <div className="flex items-center gap-2"><PxIcon name="em_card" size={22} /><b className="text-sm flex-1">ได้การ์ดหลักชัย {list.length} ใบ</b><button className="px-btn !py-0.5 !px-2 text-[11px]" onClick={() => rpg.setFarm({ pityNote: null })} data-testid="pity-ok">รับทราบ</button></div>
      <div className="text-xs mt-1">ล่ามอนตัวเดียวกันชนะครบ 200 ตัว (หัวหน้า 100 · บอส 50) ได้การ์ดของตัวนั้น 1 ใบแน่นอน นับรวมที่ล่ามาก่อนหน้านี้ด้วย</div>
      <div className="flex flex-wrap gap-1 mt-1">{list.map((c, i) => <span key={i} className={`px-inner px-1.5 py-0.5 text-[11px] flex items-center gap-1 ${c.glow ? 'text-fuchsia-700' : 'text-indigo-700'}`}><Emo k={c.glow ? 'em_cardglow' : 'em_card'} size={14} />{MON_BY_ID[c.id]?.name}{c.glow ? ' (เรืองแสง)' : ''}{c.res === 'new' ? ' · ใหม่' : c.res === 'up' ? ' · ขั้น +1' : ''}</span>)}</div>
    </section>
  )
}

/** V2 hunt goal: a suggested map for a goal; the pin changes only when the player confirms */
function HuntGoal({ rpg, fx }) {
  const [goal, setGoal] = useState(null), [want, setWant] = useState('')
  const open = MAPS.filter((m) => mapUnlocked(m, { level: rpg.level, realmTier: rpg.realm.tier }).ok)
  const storyMap = (open.find((m) => !(rpg.farm.bossKills?.[m.id] > 0)) || open.at(-1))?.id
  const a = goal && HA.advise(goal, { maps: open, power: rpg.power, fx, pinned: rpg.farm.map, wantItem: want, storyMap })
  const mats = [...new Set(open.flatMap((m) => m.mats || []))]
  return <div className="mb-2 space-y-1" data-testid="hunt-goal">
    <div className="flex gap-1 flex-wrap text-[12px]"><span className="self-center">เป้าหมาย:</span>{Object.entries(HA.GOALS).map(([k, g]) => <button key={k} type="button" className={`px-tab min-h-[36px] ${goal === k ? 'on' : ''}`} onClick={() => setGoal(goal === k ? null : k)} data-testid={`hunt-goal-${k}`}>{g.icon} {g.th}</button>)}</div>
    {goal === 'item' && <select value={want} onChange={(e) => setWant(e.target.value)} className="border border-slate-900 text-[12px] min-h-[36px]" data-testid="hunt-goal-item"><option value="">เลือกของที่ต้องการ</option>{mats.map((k) => <option key={k} value={k}>{itemName(k)}</option>)}</select>}
    {a && <div className={`px-inner p-2 text-[12px] ${a.risky ? 'bg-amber-50' : 'bg-emerald-50'}`} data-testid="hunt-goal-pick">{a.pick ? <><b>แนะนำ: {a.pick.map.name}</b> · {a.reason}{a.pick.map.id !== rpg.farm.map && <button type="button" className="px-btn !py-0.5 !px-2 text-[11px] ml-1" onClick={() => rpg.setFarm({ map: a.pick.map.id, mapMode: 'pick' })} data-testid="hunt-goal-apply">ปักหมุดแผนที่นี้</button>}{a.keep && <span className="ml-1 text-emerald-700">✓ ใช้หมุดเดิม</span>}</> : a.reason}<Help className="mt-0.5">คำนวณจากโอกาสชนะและ EXP ต่อตัวในแผนที่ ผลจริงมีการสุ่ม อาจต่างได้</Help></div>}
  </div>
}

/** what the party did while you were away */
function AwayCard({ rpg }) {
  const a = rpg.farm.away
  if (!a) return null
  return (
    <section className="px-card p-3 bg-amber-50" data-testid="away-card">
      <div className="flex items-center gap-2"><PxIcon name="em_moneybag" size={22} /><b className="text-sm flex-1">ระหว่างที่คุณไม่อยู่ ({fmtAgo(a.from)})</b><button className="px-btn !py-0.5 !px-2 text-[11px]" onClick={() => rpg.setFarm({ away: null })} data-testid="away-ok">รับทราบ</button></div>
      {a.stam && (a.stam.hour + a.stam.happy + a.stam.tarot) > 0 && <div className="text-xs mt-1 flex items-center gap-1 flex-wrap" data-testid="away-stam"><Zap size={13} /> ได้พลังกาย <b>+{a.stam.hour + a.stam.happy + a.stam.tarot}</b> <span className="text-slate-500">(รายชั่วโมง {a.stam.hour}{a.stam.happy ? ` · ความสุขของเมือง ${a.stam.happy}` : ''}{a.stam.tarot ? ` · ไพ่ยิปซี ${a.stam.tarot}` : ''})</span></div>}
      <div className="text-xs mt-1">ทีมออกล่า <b>{a.n}</b> รอบ ชนะ <b>{a.wins}</b> · ได้ {Object.keys(a.drops).length ? <DropList drops={a.drops} /> : 'ไม่ได้ของ'}{a.eq ? <> · อุปกรณ์ <b>{a.eq}</b> ชิ้น</> : null}</div>
      {a.cards?.length > 0 && <div className="text-xs mt-1 flex items-center gap-1 flex-wrap"><Emo k="em_card" size={14} /> ได้การ์ด: {a.cards.map((c) => `${MON_BY_ID[c.id]?.name}${c.glow ? ' (เรืองแสง)' : ''}${c.pity ? ' · หลักชัย' : ''}`).join(', ')}</div>}
      {a.night > 0 && <div className="text-xs mt-1 flex items-center gap-1 flex-wrap"><Emo k={a.moon ? 'em_fullmoon' : 'em_night'} size={14} /> ล่ายามราตรี <b>{a.night}</b> รอบ{a.moon ? ' (คืนเพ็ญ)' : ''}{a.glow?.length ? <> · <Emo k="em_glow" size={14} /> เจอตัวเรืองแสง: {a.glow.map((id) => MON_BY_ID[id]?.name).join(', ')}</> : ''}</div>}
    </section>
  )
}

/** เขตแกนผลึกเวท on the map grid: locked until the Shadow Lord falls; a picked destination only */
function CoreCard({ rpg, on, fx }) {
  const f = rpg.farm, open = coreOpen(f), rate = Math.round(coreWinRate(rpg.power, fx) * 100)
  return (
    <button disabled={!open} onClick={() => rpg.setFarm({ map: 'core', mapMode: 'pick' })} data-testid="map-core"
      className={`px-inner p-2 text-left col-span-2 sm:col-span-4 ${on ? 'ring-2 ring-cyan-400' : ''} ${open ? '' : 'opacity-50'}`} style={open ? { background: 'linear-gradient(90deg,#0c3a48,#2d1b58)' } : undefined}>
      <div className="text-sm font-semibold"><Emo e={CORE.emoji} size={16} /> {CORE.name} <span className="text-[10px] text-cyan-700 font-normal">· ฝูง 2–5 ตัว · ร่างเรืองแสงทั้งหมด</span></div>
      <div className="text-[10px] text-slate-500"><Dots>{open ? `ชนะตัวแรกของฝูง ~${rate}% (ตัวถัดไปยากขึ้นเพราะทีมล้า) · ชนะแล้ว ${(f.core?.wins || 0).toLocaleString()} ตัว · ต้องเลือกเอง โหมดอัตโนมัติจะไม่พามา` : <><Lock size={10} /> ปลดล็อก: ชนะเจ้าแห่งเงาในปราสาทเงา</>}</Dots></div>
    </button>
  )
}

/** wide screens: true at the desktop breakpoint, where the hunt scene moves to the left column beside the tabs */
export function useWide(q = '(min-width: 1024px)') {
  const [m, setM] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches)
  useEffect(() => { const mq = window.matchMedia?.(q); if (!mq) return; const on = () => setM(mq.matches); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on) }, [q])
  return m
}
/** the live hunt: scene, boss progress, today's card, buffs and the latest fights (left column on desktop, inside the hunt tab on phones) */
export function HuntBattleCard({ rpg, sceneOnly = false }) {
  const [full, setFull] = useState(false), sceneBox = useRef(null)
  const setUiH = useStore((s) => s.setUi)
  useEffect(() => { if (sceneOnly) return; setUiH({ huntOpen: true }); return () => setUiH({ huntOpen: false }) }, [sceneOnly]) // eslint-disable-line -- only the real hunt tab fights at the live pace; the small scene elsewhere does not
  const f = rpg.farm
  const fx = { ...rpg.relicFx }
  const maps = huntMaps(f, { level: rpg.level, realmTier: rpg.realm.tier, power: rpg.power, fx })
  const recent = f.recent || []
  const lastL = recent[recent.length - 1]
  const inCore = f.map === 'core' && (f.mapMode || 'pick') === 'pick' && coreOpen(f)
  const map = inCore ? { ...CORE, mons: [] } : MAP_BY_ID[lastL?.map] || maps[0]
  const [shown, setShown] = useState(null), [eqInfo, setEqInfo] = useState(null), [pw, setPw] = useState(false)
  const last = MON_BY_ID[shown] || (lastL ? MON_BY_ID[lastL.mon] : map.mons[0] || MAPS[7].mons[14])
  const star = nmStar(f, map, rpg.level) // แผนที่ฝันร้าย
  const kills = f.kills[map.id] || 0, bossNext = BOSS_AFTER * ((f.bossKills?.[map.id] || 0) + 1)
  return (
    <section className="px-card overflow-hidden" data-testid={sceneOnly ? 'hunt-mini' : 'farm-battle'}>
        <div className="relative" ref={sceneBox}>
          {rpg.camp?.on ? <CampScene rpg={rpg} mapId={map.id === 'core' ? 'mine' : map.id} /> : <FarmScene nm={star} aura={auraOf(f)?.c} pet={rpg.pet.sprite} petStage={rpg.growth?.pet?.stage || 1} mapId={map.id} party={rpg.party} power={rpg.power} skills={f.skills || {}} shadows={(f.shadowWorn || []).filter((id) => !SHADOW_BY_ID[id]?.deg)} parallel={rpg.parallel?.on.map((p) => p.id) || []} recent={recent} live={rpg.staminaLeft > 0} onMon={setShown} hue={rpg.skin?.hue || 0} idleMon={(map.mons[0] || MAPS[7].mons[14]).id} />}
          {!rpg.camp?.on && <button onClick={() => setFull(true)} className="absolute right-2 top-[30px] px-1.5 py-0.5 text-[10px] font-bold bg-slate-900/80 text-white" data-testid="hunt-full-open">⛶ Full Screen</button>}
          {full && <HuntFull onClose={() => setFull(false)} title={`${map.name} · พลังทีม ${rpg.power}`} nm={star} aura={auraOf(f)?.c} pet={rpg.pet.sprite} petStage={rpg.growth?.pet?.stage || 1} mapId={map.id} party={rpg.party} power={rpg.power} skills={f.skills || {}} shadows={(f.shadowWorn || []).filter((id) => !SHADOW_BY_ID[id]?.deg)} parallel={rpg.parallel?.on.map((p) => p.id) || []} recent={recent} live={rpg.staminaLeft > 0} onMon={setShown} hue={rpg.skin?.hue || 0} idleMon={(map.mons[0] || MAPS[7].mons[14]).id} />}
          {!rpg.camp?.on && <button onClick={() => setPw(true)} className="absolute left-2 top-2 px-font text-[10px] bg-white/85 px-1.5 py-0.5 underline decoration-dotted" data-testid="power-open" title="ดูว่าพลังมาจากไหน">พลังทีม {rpg.power}</button>}
          <PowerSheet rpg={rpg} mon={last} open={pw} onClose={() => setPw(false)} />
          <PhaseBadge />
          {!rpg.camp?.on && <div className="absolute right-2 top-2 text-[11px] bg-white/85 px-1.5 py-0.5"><b>{last.name}</b> · พลัง {star ? nmPower(last, star, map.tier) : monPower(last)}{star > 0 && <span className="text-violet-700 font-bold"> · ฝันร้าย {star}★</span>}{last.kind !== 'normal' && <span className="text-rose-600"> · {last.kind === 'boss' ? 'บอส' : 'หัวหน้า'}</span>}</div>}
          {!rpg.staminaLeft && <div className="absolute left-2 top-[50px] whitespace-nowrap text-[10px] bg-slate-900/80 text-white px-1.5 py-0.5" data-testid="replay-badge">{recent.length ? '▶ รีเพลย์การล่าล่าสุด' : 'ซ้อมกับหุ่นฝึก'} · พลังกายหมด +1 ในอีก {Math.ceil(rpg.nextHourIn / 60000)} นาที</div>}
        </div>
        {!sceneOnly && !rpg.camp?.on && <div className="px-3 pt-3"><HuntLens sceneRef={sceneBox} /></div>}
        {!sceneOnly && <div className="p-3 space-y-2">
          {inCore && <div className="text-[11px] text-slate-500" data-testid="core-stats"><Dots>{CORE.name}: เจอฝูงละ 2–5 ตัว ทุกตัวเป็นร่างเรืองแสงจากทุกถิ่น · ใช้พลังกาย 1 ต่อตัวที่สู้ · ฝูงที่เจอ {(f.core?.packs || 0).toLocaleString()} · ชนะ {(f.core?.wins || 0).toLocaleString()} ตัว · อัศวินเศษผลึกนำฝูงบางครั้ง · ผู้พิทักษ์แกนผลึกจะออกมาพร้อมผู้ติดตาม 2 ตัวเมื่อชนะครบ {BOSS_AFTER * ((f.core?.warden || 0) + 1)} ตัว (ล้มแล้ว {f.core?.warden || 0} ครั้ง)</Dots></div>}
          {inCore && <Bar pct={Math.min(1, ((f.core?.wins || 0) - BOSS_AFTER * (f.core?.warden || 0)) / BOSS_AFTER)} color="#22d3ee" />}
          {inCore ? null
            : star ? <><div className="text-[11px] text-slate-500">ฝันร้าย {star} ดาว: บอส “{bossOf(map).name}” ออกหลังชนะครบ {NM_BOSS_AFTER} ตัว (ตอนนี้ {Math.min(NM_BOSS_AFTER, nmOf(f).k[map.id] || 0)})</div><Bar pct={(nmOf(f).k[map.id] || 0) / NM_BOSS_AFTER} color="#a855f7" /></>
            : <><div className="text-[11px] text-slate-500">{map.name}: บอส “{bossOf(map).name}” จะออกมาเมื่อล่าครบ {bossNext} ตัว (ตอนนี้ {kills})</div>
          <Bar pct={kills / bossNext} color="#ef4444" /></>}
          {!rpg.camp?.on && <button type="button" onClick={() => setFull(true)} className="px-btn ready w-full justify-center min-h-[52px] font-bold" data-testid="hunt-tap"><Emo e="⚔️" size={20} /> เข้าไปสู้เองแบบเต็มจอ</button>}
          <TarotStrip t={rpg.tarot} />
          <div className="flex gap-1 flex-wrap text-[10px]" data-testid="farm-passives">
            {TREE.filter((t) => (f.skills?.[t.id] || 0) > 0).map((t) => <span key={t.id} className="px-inner px-1.5 py-0.5 flex items-center gap-1"><Emo k={t.icon} size={14} />{t.name} {t.kind === 'chance' ? `${Math.round(t.chance(f.skills[t.id]) * 100)}%` : `ขั้น ${f.skills[t.id]}`}</span>)}
            {(f.worn || []).map((id) => <span key={id} className="px-inner px-1.5 py-0.5 flex items-center gap-1 bg-amber-50"><Emo k={id} size={14} />{RELIC_BY_ID[id]?.name}</span>)}
            {(f.potions || 0) > 0 && <span className="px-1.5 py-0.5 bg-emerald-50"><Emo e="🧪" size={12} /> ยา ×{f.potions}</span>}
            {!Object.values(f.skills || {}).some(Boolean) && !(f.worn || []).length && <span className="text-slate-400">สกิลและของติดตัวทำงานเองระหว่างสู้ · ลงแต้มที่ Party › Skills · รับของติดตัวจาก Town › NPCs (ให้ชาวเมืองประดิษฐ์)</span>}
          </div>
          <div className="space-y-0.5 text-[11px]" data-testid="farm-log">
            {[...recent].reverse().slice(0, 12).map((l) => {
              const m = MON_BY_ID[l.mon]
              return <div key={l.seq} className={l.win ? 'text-slate-700' : 'text-rose-500'}><span className="text-slate-400">{l.at ? new Date(l.at).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' }) : ''}</span> <Emo e={l.win ? '⚔️' : '💥'} size={12} /> {l.night && <Emo k={l.moon ? 'em_fullmoon' : 'em_night'} size={12} />}{l.glow && <span className="text-amber-500 font-semibold"><Emo k="em_glow" size={12} />เรืองแสง </span>}{l.win ? 'ชนะ' : 'แพ้'} {m?.name}{l.eq && <span role="button" className="font-semibold underline decoration-dotted cursor-pointer" onClick={() => setEqInfo(l.eq)} style={{ color: RARITY[l.eq.r].color }} data-testid="log-eq"> ได้{EQ_BY_ID[l.eq.b]?.name} ({RARITY[l.eq.r].name}){l.eq.act === 'sell' ? ' · ขายแล้ว' : l.eq.act === 'salvage' ? ' · ย่อยแล้ว' : ''}</span>}{l.card && <span className="text-indigo-600 font-semibold"> <Emo k="em_card" size={12} />การ์ด{l.card.res === 'new' ? 'ใหม่' : l.card.res === 'up' ? ' อัปขั้น' : 'ซ้ำ'}!</span>}{l.glowCard && <span className="text-fuchsia-600 font-semibold"> <Emo k="em_cardglow" size={12} />การ์ดเรืองแสง!</span>}{l.pity?.map((c) => <span key={`${c.id}${c.glow}`} className="text-emerald-700 font-semibold" data-testid="log-pity"> <Emo k={c.glow ? 'em_cardglow' : 'em_card'} size={12} />การ์ดหลักชัย{c.glow ? 'เรืองแสง' : ''}!</span>)}{l.note ? ` (${l.note})` : ''}{Object.keys(l.drops).length ? <> → <DropList drops={l.drops} /></> : ''}</div>
            })}
            {!recent.length && <div className="text-slate-400">ยังไม่มีการล่า ทีมจะเริ่มเองเมื่อมีพลังกาย</div>}
          </div>
        </div>}
        {eqInfo && <EqInfoSheet b={eqInfo.b} r={eqInfo.r} onClose={() => setEqInfo(null)} />}
    </section>
  )
}

export function Hunt({ rpg, route = null }) {
  const f = rpg.farm
  const setUi = useStore((s) => s.setUi)
  const fx = { ...rpg.relicFx }
  const maps = huntMaps(f, { level: rpg.level, realmTier: rpg.realm.tier, power: rpg.power, fx })
  const recent = f.recent || []
  const lastL = recent[recent.length - 1]
  const inCore = f.map === 'core' && (f.mapMode || 'pick') === 'pick' && coreOpen(f)
  const map = inCore ? { ...CORE, mons: [] } : MAP_BY_ID[lastL?.map] || maps[0]
  const wide = useWide()
  const mode = f.mapMode || 'pick'
  const [setup, setSetup] = useState(wide), [allMaps, setAllMaps] = useState(false) // phones: the fight first, the settings one tap away
  const shut = MAPS.filter((m) => !mapUnlocked(m, { level: rpg.level, realmTier: rpg.realm.tier }).ok)
  return (
    <div className="space-y-3">
      <PityNote rpg={rpg} />
      <AwayCard rpg={rpg} />
      {!wide && <HuntBattleCard rpg={rpg} />}
      <Energy rpg={rpg} />
      {route}
      {rpg.camp?.on && <button type="button" className="px-inner w-full p-2 text-[12px] text-left" onClick={() => useStore.getState().setUi({ rpgTab: 'adv', rpgSub: { ...(useStore.getState().ui.rpgSub || {}), adv: 'camp' } })} data-testid="hunt-camp-link">ตั้งแคมป์อยู่ · ทีมหยุดล่าและพักฟื้น แตะเพื่อดูแคมป์</button>}
      <Card icon={Swords} title="HUNT · ล่าอัตโนมัติ" testid="farm-maps">
        <Help className="mb-2" label="ล่ายังไง" testid="hunt-how"><div className="text-[12px] text-slate-500">ทีมออกล่าเองเมื่อมีพลังกาย ไม่ต้องกดอะไร · เปิดหน้านี้ไว้สู้ทุก 8 วินาที ปิดแอปก็ยังล่าต่อ (ราว 5 นาทีต่อครั้ง) · ชนะแล้วทุกคนในทีมได้ EXP ตามระดับแผนที่ (หัวหน้า ×{HUNT_XP_KIND.elite} บอส ×{HUNT_XP_KIND.boss} ตัวเรืองแสง ×2) · วันนี้ได้ {rpg.huntXpToday.toLocaleString()} EXP · กลางคืน 19:00–05:00 มอนแข็งขึ้น {Math.round((NIGHT.monPow - 1) * 100)}% แต่ของหายาก ×{NIGHT.rare} และมีโอกาสเจอตัวเรืองแสง {Math.round(NIGHT.glow * 100)}% (ได้ของประจำตัวทุกครั้ง และวัสดุออกง่ายขึ้น) · คืนพระจันทร์เต็มดวง โบนัสกลางคืน ×{NIGHT.moonMult} · ทีมล่าให้ตอนคุณหลับ ไม่ต้องอดนอน</div></Help>
        {!wide && <button type="button" className="lq-setup" aria-expanded={setup} onClick={() => setSetup(!setup)} data-testid="hunt-setup"><Emo e="⚙️" size={18} /><span>ท่าทีและเป้าหมาย<small>{MAP_MODES.find((m) => m.id === mode).name}</small></span><i aria-hidden="true" /></button>}
        {(wide || setup) && <><StanceBar rpg={rpg} />
        <div className="flex flex-wrap gap-1.5 mb-2" data-testid="map-mode">
          {MAP_MODES.map((m) => <button key={m.id} onClick={() => rpg.setFarm({ mapMode: m.id })} className={`px-tab ${mode === m.id ? 'on' : ''}`} title={m.text} data-testid={`mode-${m.id}`}>{m.name}</button>)}
        </div>
        <div className="text-[11px] text-slate-500 mb-2">{MAP_MODES.find((m) => m.id === mode).text}{mode === 'pick' ? ' · แตะแผนที่เพื่อปักหมุด' : ` · ตอนนี้: ${maps.map((m) => m.name).join(', ')}`}</div>
        <HuntGoal rpg={rpg} fx={fx} /></>}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {MAPS.filter((m) => wide || allMaps || !shut.includes(m) || m === shut[0]).map((m) => {
            const u = mapUnlocked(m, { level: rpg.level, realmTier: rpg.realm.tier })
            const on = maps.includes(m), rate = Math.round(mapWinRate(m, rpg.power, fx) * 100), pe = Math.round(winChance(rpg.power, eliteOf(m), fx) * 100), pb = Math.round(winChance(rpg.power, bossOf(m), fx) * 100) // W18: normal average vs elite vs boss
            return (
              <button key={m.id} disabled={!u.ok} onClick={() => rpg.setFarm({ map: m.id, mapMode: 'pick' })} className={`px-inner p-2 text-left ${on ? 'ring-2 ring-emerald-500' : ''} ${u.ok ? '' : 'opacity-50'}`} data-testid={`map-${m.id}`}>
                <div className="text-sm font-semibold"><Emo e={m.emoji} size={16} /> {m.name}</div>
                <div className="text-[10px] text-slate-500">{u.ok ? <>ชนะเฉลี่ยมอนทั่วไป ~{rate}% · หัวหน้า {pe}% · บอส {pb}%<br />ล่าแล้ว {f.kills[m.id] || 0} (รวมโบนัสที่ใช้อยู่ตอนนี้)</> : <><Lock size={10} /> ปลดล็อก: {u.why}</>}</div>
              </button>
            )
          })}
          {(wide || allMaps || coreOpen(f) || shut.length < 2) && <CoreCard rpg={rpg} on={inCore} fx={fx} />}
        </div>
        {!wide && shut.length > 1 && <button type="button" className="px-btn w-full justify-center text-[13px] mt-2" onClick={() => setAllMaps(!allMaps)} data-testid="maps-all">{allMaps ? 'ซ่อนแผนที่ที่ยังล็อก' : `ดูแผนที่ที่ยังล็อกอีก ${shut.length - 1}`}</button>}
      </Card>
      <NightmareCard rpg={rpg} fx={fx} />
      <RaidLog rpg={rpg} />
    </div>
  )
}

/** monsters raid the town in the background (up to 5 times a day): one line per raid, tap a line for its drops */
const raidDay = (r) => new Date(r.at).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short' })
const raidTime = (r) => new Date(r.at).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' })
function RaidRow({ r, day = true }) {
  const [open, setOpen] = useState(false), n = Object.values(r.drops || {}).reduce((a, v) => a + v, 0)
  const tone = r.won === r.mons.length ? 'text-emerald-600' : r.won ? 'text-amber-600' : 'text-rose-500'
  return (
    <button type="button" onClick={() => setOpen(!open)} className="px-inner w-full text-left px-2 py-1.5 text-xs block" data-testid="raid-row" aria-expanded={open}>
      <div className="flex items-center gap-1.5">
        <span className="num text-slate-500 shrink-0">{day ? `${raidDay(r)} ` : ''}{raidTime(r)}</span>
        <Emo e={MAP_BY_ID[r.map]?.emoji} size={14} />
        <span className="flex -space-x-1 flex-1 min-w-0 overflow-hidden">{r.mons.map((m, i) => <Portrait key={i} sprite={`mon_${m}`} size={20} />)}</span>
        {n > 0 && <span className="text-[10px] text-slate-500 shrink-0 flex items-center gap-0.5"><Emo k="em_moneybag" size={12} />{n}</span>}
        <b className={`shrink-0 w-9 text-right ${tone}`}>{r.won}/{r.mons.length}</b>
      </div>
      {open && <div className="text-slate-600 mt-1">{n ? <>ได้: <DropList drops={r.drops} /></> : 'ไม่ได้ของ'}</div>}
    </button>
  )
}
function RaidLog({ rpg }) {
  const [all, setAll] = useState(false)
  const list = [...(rpg.farm.raids || [])].sort((a, b) => (a.at < b.at ? 1 : -1))
  const today = bkNow().toDateString(), td = list.filter((r) => bkNow(r.at).toDateString() === today)
  const tw = td.reduce((a, r) => a + r.won, 0), tm = td.reduce((a, r) => a + r.mons.length, 0)
  const days = []
  for (const r of list) { const k = raidDay(r), last = days[days.length - 1]; if (last?.k === k) last.list.push(r); else days.push({ k, list: [r] }) }
  return (
    <Card icon={Castle2} title="RAIDS · มอนสเตอร์บุกเมือง" testid="raid-log" right={<span className="text-[11px] text-slate-500" data-testid="raid-today">วันนี้ {td.length} ครั้ง{tm ? ` · ชนะ ${tw}/${tm}` : ''}</span>}>
      <Help className="mb-2">บุกเองวันละ 0–5 ครั้ง ไม่ใช้พลังกาย · ทหารยามใช้พลังทีม 70% (+10% ต่อระดับหอสังเกตการณ์) · แตะแถวเพื่อดูของที่ได้</Help>
      {list.length ? <div className="space-y-1">{list.slice(0, 3).map((r) => <RaidRow key={r.id} r={r} />)}</div> : <div className="text-sm text-slate-400">ยังไม่มีมอนสเตอร์มาบุก</div>}
      {list.length > 3 && <button className="px-btn w-full justify-center text-xs mt-2" onClick={() => setAll(true)} data-testid="raid-history">ดูย้อนหลัง 7 วัน ({list.length} ครั้ง)</button>}
      {all && <Sheet open onClose={() => setAll(false)} title="ประวัติมอนสเตอร์บุกเมือง">
        <div className="space-y-3" data-testid="raid-sheet">{days.map((d) => {
          const w = d.list.reduce((a, r) => a + r.won, 0), m = d.list.reduce((a, r) => a + r.mons.length, 0)
          return <div key={d.k}><div className="flex text-[11px] font-bold mb-1"><span className="flex-1">{d.k}</span><span className="text-slate-500 font-normal">{d.list.length} ครั้ง · ชนะ {w}/{m}</span></div><div className="space-y-1">{d.list.map((r) => <RaidRow key={r.id} r={r} day={false} />)}</div></div>
        })}</div>
      </Sheet>}
    </Card>
  )
}

const SORTS = [['type', 'ประเภท'], ['qty', 'Amount'], ['value', 'Value'], ['recent', 'Latest']]
const MON_ORDER = Object.fromEntries(MAPS.flatMap((m) => m.mons).map((x, i) => [x.id, i]))
const MAT_ORDER = Object.fromEntries(Object.keys(MATS).map((k, i) => [k, i]))
/** where a material comes from, read from the live drop tables */
function matSource(k) {
  if (k === 'star') return 'หีบวินัย (จากวินัยในชีวิตจริง)'
  if (k === 'shard') return 'มอนสเตอร์ทุกตัว ทุกแผนที่ (โอกาสเท่ากันทุกตัว)'
  if (k === 'mcrystal') return 'มอนสเตอร์ทุกตัว ทุกแผนที่ (บอสและหัวหน้าให้บ่อยกว่า)'
  const as = MAPS.filter((m) => m.mats.includes(k)).map((m) => m.name), rare = MAPS.filter((m) => rareOf(m).includes(k) && !m.mats.includes(k)).map((m) => m.name)
  return [as.length && `วัสดุจาก ${as.join(', ')}`, rare.length && `ของหายากจาก ${rare.join(', ')}`].filter(Boolean).join(' · ') || '—'
}
function useBagSort() {
  const [sort, setSort] = useState(() => { try { return localStorage.getItem('lq_bag_sort') || 'type' } catch { return 'type' } })
  const next = () => { const i = SORTS.findIndex((x) => x[0] === sort), v = SORTS[(i + 1) % SORTS.length][0]; setSort(v); try { localStorage.setItem('lq_bag_sort', v) } catch { /* */ } }
  return [sort, next]
}
function sortBag(list, sort, price) {
  const order = (k) => (k.startsWith('t:') ? MON_ORDER[k.slice(2)] ?? 999 : MAT_ORDER[k] ?? 999)
  const out = list.map(([k, n], i) => ({ k, n, i, name: itemName(k) }))
  if (sort === 'qty') out.sort((a, b) => b.n - a.n || order(a.k) - order(b.k))
  else if (sort === 'value') out.sort((a, b) => price(b.k) * b.n - price(a.k) * a.n || order(a.k) - order(b.k))
  else if (sort === 'recent') out.sort((a, b) => b.i - a.i)
  else out.sort((a, b) => order(a.k) - order(b.k))
  return out
}

/** worn relics (bag tab): tier badge on each slot; hover shows what it does, tap opens it to wear / take off */
function RelicTip({ r, t }) {
  return <span className="pointer-events-none absolute z-30 bottom-full left-1/2 -translate-x-1/2 mb-1 w-44 bg-slate-900 text-white text-[10px] leading-snug p-1.5 hidden group-hover:block">
    <b>{r.name} {'★'.repeat(t)}</b><br />{r.text(r.eff[t - 1])}</span>
}
export function RelicsCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm, worn = f.worn || [], made = RELICS.filter((r) => (f.relics || {})[r.id])
  const [sel, setSel] = useState(null)
  const tOf = (id) => (f.relics || {})[id] || 0
  const R = sel && RELIC_BY_ID[sel], t = sel ? tOf(sel) : 0, on = sel && worn.includes(sel)
  return (
    <Card icon={Sparkles} title="RELICS · ของติดตัว" testid="relic-slots" right={<span className="text-[11px]">สวม {worn.length}/{rpg.relicSlots} · ทำแล้ว {made.length}/{RELICS.length}</span>}>
      <EffectTags hunt /><Help className="mb-2">ชิ้นที่สวมทำงานเองตลอดตอนล่า · ช่องเพิ่มที่เลเวล 20 และ 40 · แตะเพื่อดูว่าช่วยอะไรและสวม/ถอด · ทำหรืออัปได้ที่ Town › NPCs (ให้ชาวเมืองประดิษฐ์)</Help>
      <div className="flex gap-1.5">{Array.from({ length: 5 }, (_, i) => {
        const id = worn[i], open = i < rpg.relicSlots, r = id && RELIC_BY_ID[id]
        return <button type="button" key={i} disabled={!id} onClick={() => id && setSel(id)} className={`group relative w-12 h-12 grid place-items-center border-2 ${open ? 'border-slate-700 bg-white' : 'border-dashed border-slate-300 bg-slate-50'}`} data-testid={`relic-slot-${i}`} aria-label={r ? `${r.name} ขั้น ${tOf(id)}` : open ? 'ช่องว่าง' : i === 3 ? 'ปลดที่เลเวล 20' : 'ปลดที่เลเวล 40'}>
          {r ? <><Emo k={id} size={34} /><span className="absolute -bottom-1 -right-1 text-[9px] font-bold bg-amber-400 text-slate-900 border border-slate-800 px-0.5 leading-tight">★{tOf(id)}</span><RelicTip r={r} t={tOf(id)} /></> : open ? <span className="text-[9px] text-slate-400">ว่าง</span> : <span className="text-[8px] text-slate-400 leading-tight text-center"><Lock size={12} /><br />Lv {i === 3 ? 20 : 40}</span>}
        </button>
      })}</div>
      {made.length > worn.length && <>
        <div className="text-[10px] font-bold text-slate-500 mt-2.5 mb-1">Not Equipped <span className="font-normal">ทำแล้วแต่ยังไม่ได้สวม</span></div>
        <div className="flex flex-wrap gap-1.5">{made.filter((r) => !worn.includes(r.id)).map((r) => <button type="button" key={r.id} onClick={() => setSel(r.id)} className="group relative w-10 h-10 grid place-items-center border-2 border-slate-300 bg-white" data-testid={`relic-own-${r.id}`}><Emo k={r.id} size={28} /><span className="absolute -bottom-1 -right-1 text-[9px] font-bold bg-slate-200 border border-slate-500 px-0.5 leading-tight">★{tOf(r.id)}</span><RelicTip r={r} t={tOf(r.id)} /></button>)}</div>
      </>}
      <div className="text-[10px] text-slate-500 mt-2">ยาฟื้นพลังที่มี <b>{f.potions || 0}</b> ขวด (ใช้เองตอนแพ้) · ชุดวัสดุก่อสร้าง <b>{f.kit || 0}</b></div>
      {R && <Sheet open onClose={() => setSel(null)} title={R.name}>
        <div className="space-y-2.5 text-sm" data-testid="relic-sheet">
          <div className="flex items-center gap-3"><Emo k={R.id} size={56} /><div><div className="font-bold">{R.name} <span className="text-amber-600">{'★'.repeat(t)}{'☆'.repeat(3 - t)}</span></div><div className="text-xs text-slate-500">ขั้น {t}/3 · ทำโดย{NPC_INFO[R.npc]?.name}</div></div></div>
          <div className="px-inner p-2.5"><div className="text-[10px] font-bold text-slate-500">ตอนนี้ช่วย</div>{R.text(R.eff[t - 1])}</div>
          {t < 3 && <div className="px-inner p-2.5 text-slate-500"><div className="text-[10px] font-bold">ขั้น {t + 1} จะได้</div>{R.text(R.eff[t])}</div>}
          <button className={`px-btn w-full justify-center ${on ? '' : 'ready'}`} onClick={() => { if (!rpg.wearRelic(R.id)) showToast('ช่องเต็มแล้ว ถอดชิ้นอื่นก่อน'); else setSel(null) }} data-testid="relic-toggle">{on ? 'ถอดออก' : 'สวม'}</button>
        </div>
      </Sheet>}
    </Card>
  )
}

export function Bag({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const [sort, nextSort] = useBagSort()
  const [sel, setSel] = useState(null)
  const bag = Object.entries(rpg.farm.bag || {}).filter(([, v]) => v > 0)
  const mk = 1 + sellPct(merchantLv(rpg.farm?.merchant?.xp)) / 100 // merchant skill
  const tm = (1 + (rpg.cardFx?.trophy || 0) / 100) * mk, sm = (1 + (rpg.cardFx?.sell || 0) / 100) * mk // card abilities raise sale prices
  const price = (k) => Math.round(itemPrice(k) * (k.startsWith('t:') ? tm : sm) * 100) / 100
  const trophies = sortBag(bag.filter(([k]) => k.startsWith('t:')), sort, price), mats = sortBag(bag.filter(([k]) => !k.startsWith('t:')), sort, price)
  const value = Math.round(trophies.reduce((s, it) => s + itemPrice(it.k) * it.n * tm, 0))
  const sell = (keys, qty) => { const g = rpg.sellItems(keys, qty); if (g) showToast(`ขายได้ ${g.toLocaleString()} FIAT`) }
  const icon = (k, size) => <ItemIcon k={k} size={size} />
  const tip = (it) => {
    const mon = it.k.startsWith('t:') ? MON_BY_ID[it.k.slice(2)] : null
    const uses = itemUsesOf(it.k, rpg).filter((u) => u.state === 'open'), need = uses.reduce((t, u) => t + u.n, 0)
    return <><div className="font-bold">{it.name} ×{it.n}</div><div className="text-slate-500">{mon ? `ดรอปจาก${mon.name} · ${MAP_BY_ID[mon.map].name}` : matSource(it.k)}</div><div>{itemPrice(it.k) ? `ขายชิ้นละ ${price(it.k).toLocaleString()} FIAT` : 'ขายไม่ได้'}</div>
      {uses.length > 0 && <div className="text-emerald-700 font-semibold" data-testid="bag-tip-uses">ใช้ส่งเควสต์/อัป NPC ได้ {uses.length} รายการ (รวม ×{need}){it.n <= need ? ' · อย่าเพิ่งขาย' : ''}</div>}</>
  }
  const SortBtn = () => <button className="px-btn !py-1 text-[11px]" onClick={nextSort} data-testid="bag-sort" title="กดเพื่อเปลี่ยนการจัดเรียง"><PxIcon name="ListFilter" size={14} /> {SORTS.find((x) => x[0] === sort)[1]}</button>
  const selIt = [...trophies, ...mats].find((x) => x.k === sel)
  const [sellAll, setSellAll] = useState(false)
  const Detail = ({ it }) => {
    if (!it) return null
    const mon = it.k.startsWith('t:') ? MON_BY_ID[it.k.slice(2)] : null, p = price(it.k)
    return (
      <div className="px-inner p-3 mt-2 space-y-2 text-xs" data-testid="bag-detail">
        <div className="flex items-center gap-2"><TierFrame k={it.k}><ItemIcon k={it.k} size={36} /></TierFrame><div className="flex-1 min-w-0"><div className="font-bold text-sm">{it.name} <span className="text-slate-500 font-normal">×{it.n}</span> <TierChip k={it.k} /></div><div className="text-slate-500">{mon ? `ของประจำตัว · ${p.toLocaleString()} FIAT/ชิ้น` : it.k === 'shard' ? 'ขายไม่ได้ · ใช้หลอม GOLD' : `วัสดุ · ${p.toLocaleString()} FIAT/ชิ้น`}</div></div>
          <button className="text-slate-400 px-1" onClick={() => setSel(null)} aria-label="ปิด">✕</button></div>
        <div className="leading-relaxed whitespace-pre-line" data-testid="bag-lore">{mon ? TROPHY_LORE[mon.id] : MAT_LORE[it.k]}</div>
        {mon ? <div className="flex items-center gap-2 text-slate-600"><Portrait sprite={`mon_${mon.id}`} size={28} /><span>ดรอปจาก <b>{mon.name}</b> ({KIND_TH[mon.kind]}) · {MAP_BY_ID[mon.map].name}</span></div>
          : <><div className="text-slate-600"><b>ได้จาก:</b> {matSource(it.k)}</div><div className="text-slate-600">{matUse(it.k)}</div></>}
        <ItemUses k={it.k} rpg={rpg} />
        <div className="flex gap-2">
          {it.k === 'shard'
            ? <button className="px-btn flex-1 justify-center text-xs" disabled={it.n < SHARDS_PER_GOLD} onClick={() => { const n = rpg.combineShards(); if (n) showToast(`หลอมได้ ${n} GOLD`) }} data-testid="combine-shards">หลอม {Math.floor(it.n / SHARDS_PER_GOLD)} GOLD</button>
            : itemPrice(it.k) > 0 && <>
              <button className="px-btn flex-1 justify-center text-xs" onClick={() => { sell([it.k], 1); if (it.n <= 1) setSel(null) }} data-testid="bag-sell1">ขาย 1 ชิ้น · {Math.round(p).toLocaleString()}</button>
              {it.n > 1 && <button className="px-btn flex-1 justify-center text-xs" onClick={() => { sell([it.k]); setSel(null) }} data-testid="bag-sellall">ขายทั้งหมด · {Math.round(p * it.n).toLocaleString()}</button>}
            </>}
        </div>
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <div className="px-card p-2 flex items-center gap-2" data-testid="bag-sell-bar">
        <PxIcon name="em_sell" size={22} /><span className="flex-1 text-[13px] font-semibold">Sell All <small className="font-normal">ขายของทั้งกระเป๋า</small></span>
        <button className="px-btn ready !py-1 text-[13px]" onClick={() => setSellAll(true)} data-testid="bag-sell-open">เลือกวิธีขาย</button>
      </div>
      {sellAll && <SellAllSheet rpg={rpg} items={[...trophies, ...mats]} price={price} onClose={() => setSellAll(false)} onSell={(plan) => { sell(plan); setSellAll(false); setSel(null) }} />}
      <Card icon={Backpack} title="TROPHIES · ของประจำตัวมอนสเตอร์" testid="farm-trophies" right={<div className="flex gap-1.5"><SortBtn />{trophies.length > 0 && <button className="px-btn !py-1 text-xs" onClick={() => { sell(trophies.map((x) => x.k)); setSel(null) }} data-testid="sell-trophies">ขายทั้งหมด {value.toLocaleString()}</button>}</div>}>
        <Help className="mb-2">ขายคืนร้านได้อย่างเดียว · ชี้หรือแตะช่องเพื่อดูรายละเอียด</Help>
        <BagGrid items={trophies} icon={icon} tip={tip} selected={sel} onSelect={setSel} testid="bag-trophies" />
        {selIt?.k.startsWith('t:') && <Detail it={selIt} />}
        {!trophies.length && <div className="text-xs text-slate-400 mt-2">ยังว่างเปล่า ไปล่ามอนสเตอร์กัน</div>}
      </Card>
      <Card icon={Hammer} title="MATERIALS · วัสดุ" testid="farm-mats" right={<SortBtn />}>
        <Help className="mb-2">ส่งให้ชาวเมืองทำของติดตัว หรือขายก็ได้</Help>
        <BagGrid items={mats} icon={icon} tip={tip} selected={sel} onSelect={setSel} minRows={2} testid="bag-mats" />
        {selIt && !selIt.k.startsWith('t:') && <Detail it={selIt} />}
        {!mats.length && <div className="text-xs text-slate-400 mt-2">ยังไม่มีวัสดุ</div>}
      </Card>
    </div>
  )
}

/** bag-wide selling (owner 14 Dec 2026): sell everything, only the surplus over what open quests / NPC upgrades /
 *  merchant requests still need, or only items nothing needs. Shows the plan before selling. */
const SELL_MODES = [['surplus', 'ขายส่วนเกิน', 'เก็บไว้เท่าที่เควสต์ NPC และคำขอพ่อค้ายังต้องใช้ แล้วขายส่วนที่เกิน · ไม่ขายของหายาก'], ['unused', 'ขายเฉพาะที่ไม่มีใครใช้', 'ของชนิดไหนยังมีเควสต์ต้องใช้ จะเก็บไว้ทั้งหมด · ไม่ขายของหายาก'], ['all', 'ขายทุกอย่าง', 'ขายทุกชิ้นที่ขายได้ ไม่เก็บอะไรไว้เลย']]
function SellAllSheet({ rpg, items, price, onClose, onSell }) {
  const [mode, setMode] = useState('surplus')
  const rows = items.filter((it) => itemPrice(it.k) > 0).map((it) => {
    const need = itemNeed(it.k, rpg), rare = !it.k.startsWith('t:') && MATS[it.k]?.rare, n = mode === 'all' ? it.n : rare ? 0 : mode === 'surplus' ? Math.max(0, it.n - need) : need ? 0 : it.n
    return { ...it, need, sellN: n, keep: it.n - n }
  })
  const plan = Object.fromEntries(rows.filter((r) => r.sellN > 0).map((r) => [r.k, r.sellN]))
  const total = Math.round(rows.reduce((t, r) => t + price(r.k) * r.sellN, 0)), kept = rows.filter((r) => r.keep > 0)
  return (
    <Sheet open onClose={onClose} title="Sell All · ขายของทั้งกระเป๋า">
      <div className="space-y-2 text-xs" data-testid="bag-sell-sheet">
        <div className="grid gap-1">{SELL_MODES.map(([k, t, d]) => <button key={k} onClick={() => setMode(k)} className={`px-inner p-2 text-left ${mode === k ? '!border-amber-500 bg-amber-50' : ''}`} data-testid={`sell-mode-${k}`}><b className="text-[13px]">{mode === k ? '● ' : '○ '}{t}</b><span className="block text-slate-600">{d}</span></button>)}</div>
        <div className="grid grid-cols-6 gap-1" data-testid="sell-preview">{rows.filter((r) => r.sellN > 0).map((r) => (
          <div key={r.k} className="relative px-inner p-0.5 grid place-items-center" title={`${r.name} ขาย ${r.sellN}${r.keep ? ` เก็บ ${r.keep}` : ''}`}><ItemIcon k={r.k} size={30} /><span className="absolute bottom-0 right-0.5 text-[11px] font-black num" style={{ textShadow: '1px 1px 0 #fff' }}>×{r.sellN}</span></div>))}</div>
        {kept.length > 0 && <div className="text-slate-600" data-testid="sell-kept">เก็บไว้: {kept.map((r) => `${r.name} ${r.keep}`).join(' · ')}</div>}
        <button className="px-btn ready w-full justify-center !py-2 text-[14px]" disabled={!total} onClick={() => onSell(plan)} data-testid="sell-confirm">{total ? `ขาย ${Object.keys(plan).length} อย่าง · ได้ ${total.toLocaleString()} FIAT` : 'ไม่มีอะไรให้ขายในโหมดนี้'}</button>
      </div>
    </Sheet>
  )
}

export function ChestsAndBoard({ rpg, part = 'all' }) {
  const showToast = useStore((s) => s.showToast)
  const bag = rpg.farm.bag || {}
  return (
    <div className="space-y-3">
      {part !== 'board' && <Card icon={Gift} title="DISCIPLINE CHEST · หีบวินัย" testid="discipline-chests">
        <Help className="mb-2">ได้จากวินัยที่ยากในชีวิตจริงเท่านั้น: ออกกำลังกาย 14 วันติด, ไม่กินแป้ง 7 วันติด, สมาธิ 21 วันติด, ไม่ใช้เงิน 7 วันติด, อ่านจบ 1 เล่ม, ชนะปีศาจนิสัยประจำเดือน, ออม 20% ทั้งเดือน, ทุกหมวดอยู่ในงบทั้งเดือน, ปิดเงินกู้ได้ 1 ก้อน</Help>
        {rpg.chests.length ? rpg.chests.map((c) => (
          <div key={c.key} className="px-inner p-2 flex items-center gap-2 mb-1.5"><PxIcon name="g_chest" size={30} /><div className="flex-1 text-sm"><b>{c.name}</b><div className="text-[10px] text-slate-500">{['', 'หีบเงิน', 'หีบทอง', 'หีบตำนาน'][c.tier]}</div></div>
            <button className="px-btn !py-1 text-xs" onClick={() => { const L = rpg.openDiscipline(c); if (L) showToast(`ได้ ${L.fiat} FIAT · แต้มสกิล +${L.points} · หน้าคัมภีร์ ${L.page}${L.star ? ' · ดาวแห่งวินัย 1' : ''}`) }}>OPEN</button></div>
        )) : <div className="text-sm text-slate-400">ยังไม่มีหีบรอเปิด</div>}
      </Card>}
      {part !== 'chests' && <QuestBoard rpg={rpg} bag={bag} showToast={showToast} />}
      {part !== 'chests' && <ContractCard rpg={rpg} showToast={showToast} />}
    </div>
  )
}

const QBoardIco = ({ size = 16 }) => <PxIcon name="qb_board" size={size + 4} />
const REWARD_PX = { fiat: 'em_fiat', gold: 'em_gold', pts: 'Star', potion: 'rl_flask' }
/** rewards as icons + numbers (owner 8 & 14 Dec 2026: less text); the full names stay in the tooltip */
export function RewardIcons({ r, size = 16, extra = null, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 flex-wrap ${className}`} title={rewardText(r)} data-testid="reward-icons">
      {Object.entries(r).map(([k, v]) => <span key={k} className="inline-flex items-center gap-0.5 num">{REWARD_PX[k] ? <PxIcon name={REWARD_PX[k]} size={size} /> : <ItemIcon k={k} size={size} />}{v}</span>)}
      {extra}
    </span>
  )
}
/** workshop quests: hand in monster trophies (elite and boss ones above all) for rare rewards; weekly ones renew every Monday */
function QuestBoard({ rpg, bag, showToast }) {
  const Q = rpg.npcQuests || { story: [], weekly: [] }
  const [tab, setTab] = useState('weekly'), [sel, setSel] = useState(null), [wheel, setWheel] = useState(null)
  const list = (tab === 'weekly' ? Q.weekly : Q.story).slice().sort((a, b) => (a.done ? 2 : a.ready ? 0 : 1) - (b.done ? 2 : b.ready ? 0 : 1))
  const ready = [...Q.weekly, ...Q.story].filter((q) => q.ready).length
  const q = sel && [...Q.weekly, ...Q.story].find((x) => x.id === sel)
  return (
    <Card icon={QBoardIco} title="QUEST BOARD · กระดานเควสต์" testid="quest-board" right={<span className="text-[11px]">ส่งได้ {ready}</span>}>
      <EffectTags hunt town note="ใช้ของจากมอนสเตอร์ (โดยเฉพาะหัวหน้าและบอส) แลกของหายาก" />
      <div className="flex gap-1.5 mb-2">{[['weekly', `ประจำสัปดาห์ ${Q.weekly.filter((x) => x.done).length}/${Q.weekly.length}`, 'qb_week'], ['story', `เนื้อเรื่อง ${Q.story.filter((x) => x.done).length}/${Q.story.length}`, 'qb_scroll']].map(([id, label, ic]) => (
        <button key={id} type="button" onClick={() => setTab(id)} className={`px-tab flex-1 justify-center !text-xs ${tab === id ? 'on' : ''}`} data-testid={`quest-tab-${id}`}><PxIcon name={ic} size={16} />{label}</button>))}</div>
      {tab === 'weekly' && <Help className="mb-1.5">เปลี่ยนชุดใหม่ทุกวันจันทร์ · แตะเควสต์เพื่อเลือกแผนที่เอง แผนที่ยากได้รางวัลมากกว่า · ส่งแล้วหมุนวงล้อนำโชค 1 ครั้ง</Help>}
      {tab === 'story' && !list.length && <div className="text-xs text-slate-400">ปลดแผนที่ก่อน แล้วชาวเมืองจะมีเรื่องขอให้ช่วย</div>}
      <div className="space-y-1.5">{list.map((x) => (
        <button key={x.id} type="button" onClick={() => setSel(x.id)} data-testid={`quest-${x.id}`} data-state={x.done ? 'done' : x.ready ? 'ready' : 'missing'}
          className={`w-full px-inner px-2 py-1.5 flex items-center gap-2 text-left ${x.ready ? 'ring-2 ring-emerald-400' : x.done ? 'bg-amber-50' : ''}`}>
          <Portrait sprite={x.giver} size={30} />
          <div className="flex-1 min-w-0 text-xs"><div className="font-semibold truncate">{x.name}</div>
            <div className="flex items-center gap-1 flex-wrap mt-0.5">{Object.entries(x.need).map(([k, v]) => <ItemLink key={k} k={k} className={`inline-flex items-center gap-0.5 text-[10px] !no-underline ${(bag[k] || 0) >= v ? 'text-emerald-700' : 'text-slate-500'}`}><ItemIcon k={k} size={16} />{Math.min(bag[k] || 0, v)}/{v}</ItemLink>)}</div>
            {x.slot && <div className="text-[10px] text-slate-500 truncate" data-testid="quest-map">{WQ_SLOT_NAME[x.slot]} · {MAP_BY_ID[x.map]?.name} · ขั้น {x.band}{x.win != null && !x.done ? <> · ชนะ <WinPct v={x.win} /></> : null}</div>}
            <RewardIcons r={x.reward} className="text-[11px] text-amber-800 mt-0.5" extra={x.slot ? <span className="inline-flex items-center gap-0.5"><Emo e="🎯" size={14} />+วงล้อ</span> : null} /></div>
          <span className={`text-[10px] font-bold px-1.5 py-0.5 shrink-0 ${x.done ? 'bg-amber-400 text-white' : x.ready ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'}`}>{x.done ? <><PxIcon name="qb_stamp" size={12} /> ส่งแล้ว</> : x.ready ? 'ส่งได้ ✓' : `ขาด ${missingN(x.need, bag)}`}</span>
        </button>))}</div>
      {q && <Sheet open onClose={() => setSel(null)} title={q.name}>
        <div className="space-y-2 text-xs" data-testid="quest-sheet">
          <div className="flex items-center gap-2"><Portrait sprite={q.giver} size={48} /><div><b>{QUEST_GIVERS[q.giver]}</b><div className="text-slate-500">{MAP_BY_ID[q.map]?.name}</div></div></div>
          {q.why && <div className="italic text-slate-600">“{q.why}”</div>}
          <div className="grid grid-cols-2 gap-1">{Object.entries(q.need).map(([k, v]) => { const have = bag[k] || 0; return (
            <ItemLink key={k} k={k} className={`!no-underline flex items-center gap-1 text-[11px] px-1 py-0.5 border ${have >= v ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200'}`}><ItemIcon k={k} size={20} /><span className="flex-1 truncate">{itemName(k)}</span><b className={have >= v ? 'text-emerald-700' : 'text-rose-600'}>{have}/{v}</b><span className="text-[9px] text-slate-400">ⓘ</span></ItemLink>) })}</div>
          <div className="text-[10px] text-slate-400">แตะไอเทมเพื่อดูว่าดรอปจากไหน</div>
          {q.slot && !q.done && <MapPick q={q} rpg={rpg} />}
          <div className="text-amber-800 font-semibold flex items-center gap-2">Reward <RewardIcons r={q.reward} size={20} /></div>
          {q.slot && <WheelOdds q={q} />}
          {q.slot && q.done?.spin && <div className="text-[11px] text-emerald-700" data-testid="quest-spun">วงล้อออก: {givesTextOf(q.done.spin.gives)}</div>}
          {q.done ? <div className="text-amber-700 font-bold">ส่งแล้ว ✓</div>
            : <button className={`px-btn w-full justify-center ${q.ready ? 'ready' : ''}`} disabled={!q.ready} data-testid="quest-go" onClick={() => { const r = rpg.turnInQuest(q); if (r) { if (r.spin) setWheel({ q, spin: r.spin }); else showToast(`ส่งเควสต์ “${q.name}” แล้ว · ${rewardText(q.reward)}`); setSel(null) } }}>{q.ready ? 'ส่งของ ✓' : `ขาดของอีก ${missingN(q.need, bag)} ชิ้น`}</button>}
        </div>
      </Sheet>}
      {wheel && <QuestWheel q={wheel.q} spin={wheel.spin} onClose={() => { showToast(`ส่งเควสต์ “${wheel.q.name}” แล้ว · วงล้อออก ${givesTextOf(wheel.spin.gives)}`); setWheel(null) }} />}
    </Card>
  )
}
const WinPct = ({ v }) => <b className={v >= 0.7 ? 'text-emerald-700' : v >= 0.5 ? 'text-amber-600' : 'text-rose-600'}>{Math.round(v * 100)}%</b>
/** weekly quest: choose which open map to hand this slot in at (win chance for this slot, reward band, FIAT) */
function MapPick({ q, rpg }) {
  const Q = rpg.npcQuests
  return (
    <div className="space-y-1" data-testid="quest-mappick">
      <div className="font-semibold text-[11px]">เลือกแผนที่ <span className="font-normal text-slate-500">· โอกาสชนะ{q.slot === 'a' ? 'มอนทั่วไป' : q.slot === 'b' ? 'หัวหน้า' : 'บอส'}ของปาร์ตี้ตอนนี้ · ถ้ายังไม่เลือก ระบบเลือกแผนที่ยากสุดที่ชนะได้ 70% ขึ้นไปให้</span></div>
      <div className="grid grid-cols-2 gap-1">{Q.maps.map((id) => { const m = MAP_BY_ID[id], on = id === q.map, w = Q.odds[id][q.slot]; return (
        <button key={id} type="button" onClick={() => rpg.setQuestMap(q.slot, id)} className={`text-left px-1.5 py-1 border text-[10px] leading-tight ${on ? 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-400' : 'border-slate-200 hover:bg-slate-50'}`} data-testid={`qmap-${id}`} data-on={on || undefined}>
          <div className="flex items-center gap-1"><Emo e={m.emoji} size={14} /><b className="flex-1 truncate">{m.name}</b>{id === q.auto && <span className="text-[9px] text-sky-600">แนะนำ</span>}</div>
          <div className="flex items-center gap-1 text-slate-500">ชนะ <WinPct v={w} /><span className="ml-auto">ขั้น {questBand(m.tier)} · {WQ_FIAT[q.slot] * m.tier} FIAT</span></div>
        </button>) })}</div>
    </div>
  )
}

/** villagers who make things: pick one at a time, each order is one compact row */
const missingOf = (need, bag) => Object.entries(need).reduce((t, [k, v]) => t + Math.max(0, v - (bag[k] || 0)), 0)
/** tap any required item to see where it drops (opens the item sheet over whatever is open) */
export const openItem = (k) => useStore.getState().setUi({ itemKey: k })
export function ItemLink({ k, children, className = '' }) {
  const go = (e) => { e.stopPropagation(); e.preventDefault(); openItem(k) }
  return <span role="button" tabIndex={0} onClick={go} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && go(e)} className={`cursor-pointer underline decoration-dotted underline-offset-2 ${className}`} title="แตะเพื่อดูว่าหาได้จากไหน" data-testid={`need-${k}`}>{children}</span>
}
/** "drops from": up to 3 monster faces + the map, tap opens the full item sheet (owner 14 Dec 2026: every need shows its source) */
export function DropHint({ k, className = '' }) {
  const { out, other } = itemSources(k)
  const first = out[0], mons = first ? first.rows.flatMap((r) => r.mons).slice(0, 3) : []
  const go = (e) => { e.stopPropagation(); openItem(k) }
  return (
    <button type="button" onClick={go} className={`inline-flex items-center gap-0.5 text-[11px] text-sky-800 underline decoration-dotted ${className}`} title="แตะเพื่อดูว่าดรอปจากไหน" data-testid={`drop-${k}`}>
      {mons.map((m) => <Portrait key={m.id} sprite={`mon_${m.id}`} size={20} />)}
      <span className="truncate">{first ? `${first.map.name}${out.length > 1 ? ` +${out.length - 1}` : ''}` : other[0] ? 'ดูที่มา' : 'ที่มา'}</span>
    </button>
  )
}
export function GlobalItemSheet({ rpg }) {
  const k = useStore((s) => s.ui.itemKey)
  return k ? <ItemSheet k={k} rpg={rpg} onClose={() => openItem(null)} /> : null
}
const Need = ({ need, bag }) => <div className="text-[10px] leading-tight">{Object.entries(need).map(([k, v]) => <ItemLink key={k} k={k} className={`mr-1.5 whitespace-nowrap ${(bag[k] || 0) >= v ? 'text-emerald-700' : 'text-rose-500'}`}>{itemName(k)} {bag[k] || 0}/{v}</ItemLink>)}</div>
function RecipeRow({ r, rpg, bag, showToast }) {
  const ok = Object.entries(r.need).every(([k, v]) => (bag[k] || 0) >= v), done = r.decor && rpg.town.decor.includes(r.id)
  return (
    <div className={`px-inner px-2 py-1.5 flex items-center gap-2 ${ok && !done ? 'ring-2 ring-emerald-500 bg-emerald-50' : ''}`} data-testid={`recipe-row-${r.id}`}>
      <span className="shrink-0">{r.art ? <img src={`./sprites/${r.art}.png`} alt="" width={28} height={28} style={{ imageRendering: 'pixelated' }} /> : <Emo k={hasPx(r.id) ? r.id : r.icon} size={28} />}</span>
      <div className="flex-1 min-w-0 text-xs"><div className="font-semibold truncate">{r.name}</div><div className="text-slate-500 text-[11px] leading-tight">{r.gives}</div>{!done && <Need need={r.need} bag={bag} />}</div>
      {!r.decor && <LoreButton category="recipes" id={r.id} title={r.name} icon />}
      {done ? <span className="text-[10px] font-bold text-amber-700 border-2 border-amber-500 px-1 shrink-0">มีแล้ว ✓</span>
        : <button className={`px-btn !py-1 !px-2 text-xs shrink-0 ${ok ? 'ready' : ''}`} disabled={!ok} data-state={ok ? 'ready' : 'missing'} onClick={() => showToast(rpg.craft(r.id) ? `ได้ “${r.name}” แล้ว` : 'วัสดุไม่พอ')}>{ok ? 'ส่งของ ✓' : `ขาด ${missingOf(r.need, bag)}`}</button>}
    </div>
  )
}
/** ชาวเมืองประดิษฐ์: materials → relics and decor (ตลาด tab) */
export function Workshop({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  return <NpcWorkshop rpg={rpg} bag={rpg.farm.bag || {}} showToast={showToast} />
}
function NpcWorkshop({ rpg, bag, showToast }) {
  const ids = Object.keys(NPC_INFO)
  const ready = (npc) => RELICS.some((r) => r.npc === npc && r.need[(rpg.farm.relics || {})[r.id] || 0] && Object.entries(r.need[(rpg.farm.relics || {})[r.id] || 0]).every(([k, v]) => (bag[k] || 0) >= v))
    || RECIPES.some((r) => r.npc === npc && !(r.decor && rpg.town.decor.includes(r.id)) && Object.entries(r.need).every(([k, v]) => (bag[k] || 0) >= v))
  const [npc, setNpc] = useState(() => ids.find(ready) || ids[0])
  const can = (need) => need && Object.entries(need).every(([k, v]) => (bag[k] || 0) >= v)
  const rank = (ready, done) => (ready ? 0 : done ? 2 : 1)
  const info = NPC_INFO[npc]
  const rel = RELICS.filter((r) => r.npc === npc).sort((a, b) => { const ta = (rpg.farm.relics || {})[a.id] || 0, tb = (rpg.farm.relics || {})[b.id] || 0; return rank(can(a.need[ta]), !a.need[ta]) - rank(can(b.need[tb]), !b.need[tb]) })
  const rec = RECIPES.filter((r) => r.npc === npc), isDone = (r) => r.decor && rpg.town.decor.includes(r.id)
  const deco = rec.filter((r) => r.decor).sort((a, b) => rank(!isDone(a) && can(a.need), isDone(a)) - rank(!isDone(b) && can(b.need), isDone(b)))
  const [pick, setPick] = useState(null)
  return (
    <section className="px-card p-3" data-testid="npc-workshop">
      <div className="grid gap-1.5 mb-2.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(84px, 1fr))' }}>
        {ids.map((id) => <button key={id} onClick={() => setNpc(id)} className={`px-inner p-1 text-center relative ${id === npc ? 'ring-2 ring-slate-900 bg-amber-50' : ''}`} data-testid={`npc-tab-${id}`} aria-pressed={id === npc}>
          <Portrait sprite={id} size={34} /><div className="text-[11px] leading-tight min-h-[2.4em] grid place-items-center">{NPC_INFO[id].name}</div>{ready(id) && <span className="absolute top-1 right-1 w-2 h-2 bg-rose-500" title="มีของที่ทำได้" />}</button>)}
      </div>
      <div className="flex items-start gap-2 mb-2" data-testid={`npc-${npc}`}>
        <div className="flex-1 min-w-0"><div className="font-bold text-sm">{info.name}</div><div className="text-[11px] text-slate-500 leading-snug">“{info.line}”</div></div>
        <LoreButton category="npcs" id={npc} title={info.name} art={<Portrait sprite={npc} size={64} />} icon />
      </div>
      <div className="space-y-1">
        {rel.map((r) => {
          const t = (rpg.farm.relics || {})[r.id] || 0, need = r.need[t], worn = (rpg.farm.worn || []).includes(r.id)
          const ok = need && Object.entries(need).every(([k, v]) => (bag[k] || 0) >= v)
          return (
            <div key={r.id} className={`px-inner px-2 py-1.5 flex items-center gap-2 ${worn ? 'ring-2 ring-amber-400' : ok ? 'ring-2 ring-emerald-500 bg-emerald-50' : ''}`} data-testid={`relic-${r.id}`}>
              <button disabled={!t} onClick={() => { if (!rpg.wearRelic(r.id)) showToast('ช่องเต็มแล้ว ถอดชิ้นอื่นก่อน') }} className={`shrink-0 ${t ? '' : 'opacity-40'}`} aria-label={worn ? `ถอด ${r.name}` : `สวม ${r.name}`}><Emo k={r.id} size={28} /></button>
              <div className="flex-1 min-w-0 text-xs">
                <div className="font-semibold truncate">{r.name} {t ? <span className="text-amber-600">{'★'.repeat(t)}</span> : null}{worn && <span className="text-[10px] text-amber-700"> · สวมอยู่</span>}</div>
                <div className="text-slate-700 text-[11px] leading-tight">{t ? r.text(r.eff[t - 1]) : <><span className="text-slate-400">ทำแล้วได้: </span>{r.text(r.eff[0])}</>}</div>
                {t > 0 && t < 3 && <div className="text-slate-400 text-[10px] leading-tight">ขั้น {t + 1}: {r.text(r.eff[t])}</div>}
                {need && <Need need={need} bag={bag} />}
              </div>
              <LoreButton category="relics" id={r.id} title={r.name} art={<Emo k={r.id} size={56} />} icon />
              {need ? <button className={`px-btn !py-1 !px-2 text-xs shrink-0 ${ok ? 'ready' : ''}`} disabled={!ok} data-state={ok ? 'ready' : 'missing'} onClick={() => showToast(rpg.makeRelic(r.id) ? (t ? `อัป ${r.name} เป็นระดับ ${t + 1}` : `ได้ ${r.name}`) : 'วัสดุไม่พอ')}>{ok ? (t ? 'อัปได้ ✓' : 'ส่งของ ✓') : `ขาด ${missingOf(need, bag)}`}</button> : <span className="text-[10px] font-bold text-amber-700 border-2 border-amber-500 px-1 shrink-0">MAX</span>}
            </div>
          )
        })}
        {rec.filter((r) => !r.decor).map((r) => <RecipeRow key={r.id} r={r} rpg={rpg} bag={bag} showToast={showToast} />)}
      </div>
      {deco.length > 0 && <>
        <div className="text-[11px] font-bold mt-3 mb-1.5 flex"><span className="flex-1">ของตกแต่งเมือง</span><span className="text-slate-500 font-normal" data-testid="decor-count">มีแล้ว {deco.filter(isDone).length}/{deco.length} · สร้างได้ {deco.filter((r) => !isDone(r) && can(r.need)).length}</span></div>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5" data-testid="decor-grid">{deco.map((r) => {
          const done = isDone(r), ok = !done && can(r.need), miss = done ? 0 : missingOf(r.need, bag)
          return <button key={r.id} onClick={() => setPick(r)} className={`px-inner p-1 text-center relative ${ok ? 'ring-2 ring-emerald-500 bg-emerald-50' : done ? 'bg-amber-50 ring-1 ring-amber-400' : 'bg-slate-50'}`} title={r.name} data-testid={`recipe-${r.id}`} data-state={done ? 'done' : ok ? 'ready' : 'missing'}>
            <div className="grid place-items-center h-8" style={{ filter: !ok && !done ? 'grayscale(1)' : undefined, opacity: !ok && !done ? 0.6 : 1 }}>{r.art ? <img src={`./sprites/${r.art}.png`} alt="" width={28} height={28} style={{ imageRendering: 'pixelated' }} /> : <Emo k={hasPx(r.id) ? r.id : r.icon} size={28} />}</div>
            <div className="text-[11px] leading-tight min-h-[2.4em] grid place-items-center">{r.name}</div>
            <div className={`text-[9px] font-bold mt-0.5 ${done ? 'bg-amber-400 text-white' : ok ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'}`}>{done ? 'มีแล้ว ✓' : ok ? 'สร้างได้' : `ขาด ${miss}`}</div>
          </button>
        })}</div>
      </>}
      {pick && <Sheet open onClose={() => setPick(null)} title={pick.name}>
        <div className="space-y-2" data-testid="decor-sheet"><RecipeRow r={pick} rpg={rpg} bag={bag} showToast={showToast} /><LoreBlock category="decor" id={pick.id} defaultOpen /></div>
      </Sheet>}
    </section>
  )
}

const ALL_MONS = MAPS.flatMap((m) => m.mons)
const DEX_MAPS = [...MAPS, CORE]
const KIND_SHORT = { normal: 'ทั่วไป', elite: 'หัวหน้า', boss: 'บอส' }
/** the everyday monsters that really drop this material, the best source first (each has its own list, dropFit.js) */
const matRows = (map, k, rare) => { const by = {}; for (const m of map.mons) if (m.kind === 'normal' && m.mats[k]) { const o = pct(LOOT.mat * m.mats[k]); (by[o] = by[o] || { kind: 'normal', w: m.mats[k], mons: [], odds: o + (rare ? ` + ${pct(RARE_ODDS.normal / 2)}` : '') }).mons.push(m) } else if (m.kind === 'normal' && rare && map.mats.includes(k)) (by.x = by.x || { kind: 'normal', w: 0, mons: [], odds: `${pct(RARE_ODDS.normal / 2)} (ของหายาก)` }).mons.push(m); return Object.values(by).sort((a, b) => b.w - a.w) }
/** where an item drops, read from the live drop tables (farm.js lootFor): [{ map, rows: [{ mons, odds }] }] plus other sources */
export function itemSources(k) {
  const out = [], other = []
  const byKind = (map, odds) => ['normal', 'elite', 'boss'].map((kind) => ({ kind, mons: map.mons.filter((x) => x.kind === kind), odds: odds(kind) })).filter((r) => r.mons.length && r.odds)
  if (k.startsWith('t:')) {
    const mon = MON_BY_ID[k.slice(2)]
    if (mon) out.push({ map: MAP_BY_ID[mon.map], rows: [{ kind: mon.kind, mons: [mon], odds: mon.kind === 'normal' && mon.map !== 'core' ? `${pct(LOOT.trophy)} (ตัวเรืองแสง 100%)` : 'ทุกครั้ง' }] })
    return { out, other }
  }
  for (const map of DEX_MAPS) {
    const n = map.mats.length, asMat = map.mats.includes(k), asRare = rareOf(map).includes(k)
    if (asMat || asRare) out.push({ map, rows: matRows(map, k, asRare).concat(byKind(map, (kind) => kind === 'normal' && asMat ? null : [asMat && `${pct(LOOT.mat / n)} ×${kind === 'boss' ? 4 : 2}`, asRare && `${pct(RARE_ODDS[kind] / 2)}${asMat ? '' : ' (ของหายาก)'}`].filter(Boolean).join(' + '))) })
  }
  if (k === 'mcrystal') other.push(`มอนสเตอร์ทุกตัวทุกแผนที่ · ทั่วไป ${pct(LOOT.mcrystal.normal)} · หัวหน้า ${pct(LOOT.mcrystal.elite)} · บอส ${pct(LOOT.mcrystal.boss)}`)
  if (k === 'shard') other.push(`มอนสเตอร์ทุกตัวทุกแผนที่ · โอกาส ${pct(LOOT.shard.normal)} เท่ากันทุกตัว`)
  if (k === 'page') other.push('หีบวินัย: ได้ทุกหีบ (หีบเงิน 2 · หีบทอง 3 · หีบตำนาน 4)')
  if (k === 'star') other.push('หีบวินัยระดับหีบทองขึ้นไป (จากวินัยในชีวิตจริงเท่านั้น)')
  if (['crystal', 'ink', 'iron', 'hide', 'cloth', 'dye', 'feather'].includes(k)) other.push('หีบวินัยสุ่มให้วัสดุนี้ได้')
  if (out.length) other.push('มอนสเตอร์ที่บุกเมืองดรอปของจากแผนที่บ้านเกิดเหมือนกัน')
  return { out, other }
}
/** every quest and NPC level that asks for this item: story quests (all maps), this week's quests, NPC upgrades 2→5 */
export function itemUsesOf(k, rpg) {
  const done = Object.fromEntries((rpg?.npcQuests?.story || []).map((q) => [q.id, q.done]))
  const open = new Set((rpg?.npcQuests?.story || []).map((q) => q.id))
  const rows = []
  for (const q of STORY_QUESTS) if (q.need[k]) rows.push({ id: q.id, kind: 'เควสต์เรื่องราว', name: q.name, by: QUEST_GIVERS[q.giver], n: q.need[k], state: done[q.id] ? 'done' : open.has(q.id) ? 'open' : 'locked' })
  for (const q of rpg?.npcQuests?.weekly || []) if (q.need[k]) rows.push({ id: q.id, kind: 'เควสต์สัปดาห์นี้', name: q.name, by: QUEST_GIVERS[q.giver], n: q.need[k], state: q.done ? 'done' : 'open' })
  for (const id of Object.keys(NPC_MAPS)) for (let to = 2; to <= NPC_TOP; to++) {
    const c = npcUpCost(id, to); if (!c?.need[k]) continue
    const hired = rpg?.town?.npcs?.includes(id), lv = hired ? (rpg.town.town?.npcLv?.[id] || 1) : 0
    rows.push({ id: `${id}${to}`, kind: 'อัปขั้น NPC', name: `${HIRE_NPC[id]?.name || id} ขั้น ${to}`, n: c.need[k], state: lv >= to ? 'done' : hired ? 'open' : 'locked' })
  }
  const reqDone = rpg?.farm?.requests || {}
  for (const rq of rpg?.weekly?.requests || []) if (rq.k === k) rows.push({ id: `rq-${rq.id}`, kind: 'คำขอพ่อค้า', name: `ส่ง ${itemName(k)} ×${rq.qty}`, n: rq.qty, state: reqDone[rq.id] ? 'done' : 'open' })
  return rows
}
/** how many of an item open quests, NPC upgrades and merchant requests still need (bag-wide selling keeps these) */
export const itemNeed = (k, rpg) => itemUsesOf(k, rpg).filter((u) => u.state === 'open').reduce((t, u) => t + u.n, 0)
function ItemUses({ k, rpg }) {
  const rows = itemUsesOf(k, rpg)
  if (!rows.length) return <div className="text-[11px] text-slate-500" data-testid="item-uses">ไม่มีเควสต์หรือ NPC ที่ใช้ชิ้นนี้</div>
  const have = rpg?.farm?.bag?.[k] || 0
  const st = { done: ['ส่งแล้ว ✓', 'text-amber-700'], open: ['', 'text-emerald-700'], locked: ['ยังไม่เปิด', 'text-slate-400'] }
  return (
    <div className="space-y-1" data-testid="item-uses">
      <div className="text-[11px] text-slate-500">ใช้ส่งเควสต์ / อัปขั้น NPC ({rows.filter((r) => r.state === 'open').length} รายการที่ทำได้ตอนนี้)</div>
      {rows.map((r) => (
        <div key={r.id} className={`flex items-center gap-1.5 text-[11px] ${r.state === 'locked' ? 'opacity-60' : ''}`} data-state={r.state}>
          <span className="px-1 border border-slate-300 text-[10px] shrink-0">{r.kind}</span>
          <span className="flex-1 min-w-0 truncate"><b>{r.name}</b>{r.by ? ` · ${r.by}` : ''}</span>
          <span className="num shrink-0">×{r.n}</span>
          <span className={`shrink-0 font-semibold ${st[r.state][1]}`}>{r.state === 'open' ? (have >= r.n ? 'พอแล้ว ✓' : `ขาด ${r.n - have}`) : st[r.state][0]}</span>
        </div>
      ))}
    </div>
  )
}
const itemKnown = (k, dex) => !k.startsWith('t:') || (dex[k.slice(2)] || 0) > 0

function ItemSheet({ k, rpg, onClose, onMon }) {
  if (!k) return null
  const dex = rpg.farm.dex || {}, known = itemKnown(k, dex), mon = k.startsWith('t:') ? MON_BY_ID[k.slice(2)] : null
  const { out, other } = itemSources(k), have = rpg.farm.bag?.[k] || 0
  return (
    <Sheet open onClose={onClose} title={known ? itemName(k) : '??? (ยังไม่เคยเจอ)'}>
      <div className="space-y-3 text-xs" data-testid="item-sheet">
        <div className="flex items-center gap-3">
          <TierFrame k={k}><span style={{ filter: known ? undefined : 'brightness(0)', opacity: known ? 1 : 0.5 }}><ItemIcon k={k} size={48} /></span></TierFrame>
          <div className="flex-1 min-w-0 space-y-0.5">
            <div className="text-sm font-bold">{known ? itemName(k) : '???'} <TierChip k={k} /></div>
            <div className="text-slate-500"><Dots>{mon ? 'ของประจำตัวมอนสเตอร์ · ขาย ใช้อัปขั้น NPC หรือส่งเควสต์ที่กระดานเควสต์' : k === 'shard' ? 'ขายไม่ได้ · ใช้หลอม GOLD' : 'วัสดุ'}{itemPrice(k) ? ` · ${itemPrice(k).toLocaleString()} FIAT/ชิ้น` : ''}</Dots></div>
            <div>มีในกระเป๋า <b>{have.toLocaleString()}</b> ชิ้น</div>
          </div>
        </div>
        <div className="px-inner p-3 text-sm leading-relaxed whitespace-pre-line">{known ? (mon ? TROPHY_LORE[mon.id] : MAT_LORE[k]) : `ล่า${mon?.kind === 'boss' ? 'บอส' : 'มอนสเตอร์'}ตัวนี้ให้ได้สักครั้งเพื่ออ่านเรื่องของมัน`}</div>
        {!mon && <div className="px-inner p-2">{matUse(k)}</div>}
        {known && <div className="px-inner p-2"><ItemUses k={k} rpg={rpg} /></div>}
        <div>
          <div className="text-[11px] text-slate-500 mb-1">ดรอปจาก (โอกาสต่อตัว ก่อนโบนัส)</div>
          <div className="space-y-1.5" data-testid="item-sources">
            {out.map(({ map, rows }) => (
              <div key={map.id} className="px-inner p-2">
                <div className="font-semibold mb-1 flex items-center gap-1"><Emo e={map.emoji} size={14} /> {map.name}</div>
                {rows.map((r) => (
                  <div key={r.kind} className="flex items-center gap-1.5 mt-0.5">
                    <span className="w-12 shrink-0 text-slate-500">{KIND_SHORT[r.kind]}</span>
                    <span className="flex flex-wrap gap-0.5 flex-1 min-w-0">{r.mons.map((x) => <button key={x.id} onClick={() => onMon && onMon(x)} title={dex[x.id] ? x.name : '???'} data-testid={`src-${x.id}`}><Portrait sprite={`mon_${x.id}`} size={26} dim={!dex[x.id]} /></button>)}</span>
                    <span className="shrink-0 text-right num">{r.odds}</span>
                  </div>
                ))}
              </div>
            ))}
            {other.map((t) => <div key={t} className="px-inner p-2 text-slate-600">{t}</div>)}
          </div>
        </div>
      </div>
    </Sheet>
  )
}

/** search box shared by the monster and item books */
function DexSearch({ q, setQ }) {
  return (
    <label className="px-inner flex items-center gap-2 px-2 py-1.5" data-testid="dex-search-box">
      <PxIcon name="Search" size={16} />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหามอนสเตอร์ ไอเทม หรือแผนที่" className="flex-1 min-w-0 bg-transparent outline-none text-sm" data-testid="dex-search" />
      {q && <button type="button" onClick={() => setQ('')} className="text-slate-400 px-1" aria-label="ล้างคำค้น">✕</button>}
    </label>
  )
}
const ItemTile = ({ k, n, known, onOpen }) => (
  <button onClick={() => onOpen(k)} className={`px-inner p-1 text-center relative ${known && !n ? 'bg-slate-50' : ''}`} title={known ? itemName(k) + (n ? '' : ' · ตอนนี้ไม่มีในกระเป๋า') : '???'} data-testid={`idex-${k}`} data-state={!known ? 'unknown' : n ? 'have' : 'none'}>
    <div className="grid place-items-center"><TierFrame k={k}><span style={{ filter: !known ? 'brightness(0)' : n ? undefined : 'grayscale(1)', opacity: !known ? 0.45 : n ? 1 : 0.5 }}><ItemIcon k={k} size={30} /></span></TierFrame></div>
    <div className="text-[9px] truncate mt-0.5">{known ? itemName(k) : '???'}</div>
    {n > 0 && <span className="absolute top-0 right-0.5 text-[9px] font-bold num text-slate-700">{n > 999 ? '999+' : n}</span>}
  </button>
)
const MonTile = ({ x, dex, gdex, onOpen }) => (
  <button onClick={() => onOpen(x)} className="px-inner p-1 text-center" title={dex[x.id] ? x.name : '???'} data-testid={`dex-${x.id}`}><div className="relative"><MonAnim id={x.id} size={44} dim={!dex[x.id]} />{gdex[x.id] > 0 && <span className="absolute -top-1 -right-1" title="เคยเจอตัวเรืองแสง"><Emo k="em_glow" size={14} /></span>}{masteryOf(x, dex[x.id] || 0).tier > 0 && <span className="absolute -bottom-1 -left-1"><MasteryBadge tier={masteryOf(x, dex[x.id] || 0).tier} /></span>}</div><div className="text-[9px] truncate">{dex[x.id] ? x.name : '???'}</div></button>
)

export function Dex({ rpg }) {
  const dex = rpg.farm.dex || {}, gdex = rpg.farm.glowDex || {}, bag = rpg.farm.bag || {}
  const glowAll = Object.values(gdex).filter((v) => v > 0).length
  const [open, setOpen] = useState(null), [face, setFace] = useState(false), [item, setItem] = useState(null)
  const [mode, setMode] = useState('mon'), [q, setQ] = useState(''), [mapSel, setMapSel] = useState(() => (MAP_BY_ID[rpg.farm.map] ? rpg.farm.map : null))
  const query = q.trim().toLowerCase()
  const hit = (t) => String(t || '').toLowerCase().includes(query)
  const openMon = (x) => { setItem(null); setOpen(x) }
  const nav = DEX_MAPS.flatMap((m) => m.mons)
  const monSheet = <MonSheet rpg={rpg} mon={open} seen={open ? dex[open.id] || 0 : 0} glow={open ? gdex[open.id] || 0 : 0} onClose={() => setOpen(null)} onItem={(k) => { setOpen(null); setItem(k) }}
    pos={open ? `${MAP_BY_ID[open.map].name} · ตัวที่ ${nav.indexOf(open) + 1}/${nav.length}` : ''}
    onNav={(d) => setOpen((o) => nav[(nav.indexOf(o) + d + nav.length) % nav.length])} />
  const itemSheet = <ItemSheet k={item} rpg={rpg} onClose={() => setItem(null)} onMon={openMon} />
  const mats = Object.keys(MATS)
  let results = null
  if (query) {
    const mons = nav.filter((x) => (dex[x.id] && hit(x.name)) || hit(MAP_BY_ID[x.map].name))
    const items = [...mats.filter((k) => hit(MATS[k].name)), ...nav.filter((x) => dex[x.id] && (hit(x.trophy) || hit(MAP_BY_ID[x.map].name))).map((x) => `t:${x.id}`)]
    results = (
      <div className="space-y-3" data-testid="dex-results">
        <Card icon={BookOpen} title={`MONSTERS · มอนสเตอร์ ${mons.length}`}>{mons.length ? <MoreGrid key={query + ':m'} list={mons} render={(x) => <MonTile key={x.id} x={x} dex={dex} gdex={gdex} onOpen={setOpen} />} /> : <div className="text-xs text-slate-400">ไม่พบ (มอนสเตอร์ที่ยังไม่เคยเจอจะค้นด้วยชื่อแผนที่ได้)</div>}</Card>
        <Card icon={Backpack} title={`ITEMS · ไอเทม ${items.length}`}>{items.length ? <MoreGrid key={query + ':i'} list={items} render={(k) => <ItemTile key={k} k={k} n={bag[k] || 0} known onOpen={setItem} />} /> : <div className="text-xs text-slate-400">ไม่พบ</div>}</Card>
      </div>
    )
  }
  const seenAll = nav.filter((x) => dex[x.id]).length
  return (
    <div className="space-y-3">
      <DexSearch q={q} setQ={setQ} />
      {!query && <div className="flex gap-1.5">
        <button className={`px-tab flex-1 justify-center ${mode === 'mon' ? 'on' : ''}`} onClick={() => setMode('mon')} data-testid="dex-mode-mon"><BookOpen size={14} /> Monsters {seenAll}/{nav.length}</button>
        <button className={`px-tab flex-1 justify-center ${mode === 'item' ? 'on' : ''}`} onClick={() => setMode('item')} data-testid="dex-mode-item"><Backpack size={14} /> Items</button>
      </div>}
      {monSheet}{itemSheet}
      {results}
      {!query && mode === 'mon' && <>
        <div className="px-inner p-3 text-[12px] text-indigo-100" style={{ background: '#1e1b4b' }} data-testid="glow-dex"><div className="flex items-center gap-1.5 font-semibold text-amber-200 mb-1"><Emo k="em_glowbook" size={18} /> Glowing Book {glowAll}/{MAPS.reduce((n, m) => n + m.mons.length, 0)}</div><Help label="อ่านตำนาน" testid="glow-legend"><div className="whitespace-pre-line mt-1">{MOON_LEGEND}</div></Help><div className="mt-1 text-indigo-300 flex items-center gap-1"><Emo k="em_nighthunt" size={14} /> ออก 19:00–05:00 โอกาส {pct(NIGHT.glow)} · <Emo k="em_fullmoon" size={14} /> คืนเพ็ญ {pct(NIGHT.glow * NIGHT.moonMult)}</div></div>
        <div className="flex gap-1 flex-wrap" data-testid="dex-maps">{DEX_MAPS.map((m) => { const s = m.mons.filter((x) => dex[x.id]).length
          return <button key={m.id} onClick={() => setMapSel(mapSel === m.id ? null : m.id)} className={`px-tab !text-[11px] ${mapSel === m.id ? 'on' : ''}`} data-testid={`dex-map-${m.id}`}><Emo e={m.emoji} size={14} /> {s}/{m.mons.length}</button> })}</div>
        {DEX_MAPS.filter((m) => !mapSel || m.id === mapSel).map((m) => {
          const seen = m.mons.filter((x) => dex[x.id]).length, glowN = m.mons.filter((x) => gdex[x.id]).length
          return (
            <Card key={m.id} icon={BookOpen} title={`${m.name}`} right={<span className="text-[11px] text-slate-500 flex items-center gap-1">{seen}/{m.mons.length}{seen === m.mons.length ? ' 🏅' : ''}{m.id !== 'core' && <> · <Emo k="em_glow" size={12} />{glowN}/{m.mons.length}</>}</span>}>
              <div className="grid grid-cols-5 gap-1.5">{m.mons.map((x) => <MonTile key={x.id} x={x} dex={dex} gdex={gdex} onOpen={setOpen} />)}</div>
            </Card>
          )
        })}
        {rpg.cheatOn && <button onClick={() => setFace(true)} className="px-btn w-full text-[12px]" data-testid="face-open">ตรวจทิศหน้ามอนสเตอร์ (แตะตัวที่หันผิด)</button>}
        {face && <FacingCheck onClose={() => setFace(false)} />}
      </>}
      {!query && mode === 'item' && <div className="space-y-3" data-testid="item-dex">
        <Card icon={Hammer} title={`MATERIALS · วัสดุ ${mats.length}`}>
          <Help className="mb-2">แตะไอเทมเพื่อดูว่าดรอปจากมอนสเตอร์ตัวไหน แผนที่ไหน และใช้ทำอะไร · สีปกติ = มีในกระเป๋า · สีเทา = ตอนนี้ไม่มี · เงาดำ = ยังไม่เคยพบ</Help>
          <div className="grid grid-cols-5 gap-1.5">{mats.map((k) => <ItemTile key={k} k={k} n={bag[k] || 0} known onOpen={setItem} />)}</div>
        </Card>
        <EquipBook rpg={rpg} />
        <div className="flex gap-1 flex-wrap">{DEX_MAPS.map((m) => <button key={m.id} onClick={() => setMapSel(mapSel === m.id ? null : m.id)} className={`px-tab !text-[11px] ${mapSel === m.id ? 'on' : ''}`} data-testid={`idex-map-${m.id}`}><Emo e={m.emoji} size={14} /> {m.mons.filter((x) => dex[x.id]).length}/{m.mons.length}</button>)}</div>
        {DEX_MAPS.filter((m) => !mapSel || m.id === mapSel).map((m) => (
          <Card key={m.id} icon={Backpack} title={`TROPHIES · ของประจำตัว ${m.name}`} right={<span className="text-[11px] text-slate-500">{m.mons.filter((x) => dex[x.id]).length}/{m.mons.length}</span>}>
            <div className="grid grid-cols-5 gap-1.5">{m.mons.map((x) => <ItemTile key={x.id} k={`t:${x.id}`} n={bag[`t:${x.id}`] || 0} known={!!dex[x.id]} onOpen={setItem} />)}</div>
          </Card>
        ))}
      </div>}
    </div>
  )
}

const pct = (x) => `${+(x * 100).toFixed(2)}%`

/** every monster form exactly as the hunt draws it; tap one to flip it (saved on this device and used in the hunt right away) */
function FacingCheck({ onClose }) {
  const [fix, setFix] = useState(faceFixes()), [copied, setCopied] = useState(false)
  const list = Object.keys(fix).sort().join(', ')
  const tile = (mon, glow) => {
    const flip = mirrorMon(mon.id, glow), k = glow ? mon.id + '*' : mon.id
    return (
      <button key={k} onClick={() => setFix({ ...toggleFaceFix(mon.id, glow) })} className="px-inner p-0.5 text-center relative" style={fix[k] ? { outline: '2px solid #f59e0b' } : undefined} data-testid={`face-${k}`}>
        <div style={{ width: 56, height: 56, margin: '0 auto', imageRendering: 'pixelated', transform: flip ? 'scaleX(-1)' : undefined, background: `url(./sprites/mon_${mon.id}${glow ? '_glow' : ''}_anim.png) -112px 0 / 448px 56px no-repeat` }} />
        <div className="text-[9px] text-slate-500 truncate">{mon.name}{glow ? ' ✦' : ''}</div>
        {fix[k] && <span className="absolute top-0 right-0.5 text-[9px] text-amber-600">แก้</span>}
      </button>
    )
  }
  return (
    <Sheet open wide onClose={onClose} title="Facing Check · ตรวจทิศหน้ามอนสเตอร์">
      <div className="text-[12px] text-slate-600 mb-2">ทีมของเราอยู่ทาง <b className="text-amber-600">ซ้าย ◀</b> มอนสเตอร์ทุกตัวต้องมองมาทางซ้าย แตะตัวที่หันผิดเพื่อกลับด้าน (กรอบส้ม = แก้แล้ว) ใช้ในหน้าล่าทันที แล้วกดคัดลอกรายการส่งให้ Claude เพื่อบันทึกถาวร</div>
      <div className="flex gap-2 mb-2">
        <button className="px-btn flex-1 text-[12px]" onClick={() => { try { navigator.clipboard.writeText(list || '(ไม่มี)'); setCopied(true) } catch { setCopied(false) } }}>{copied ? 'คัดลอกแล้ว' : `คัดลอกรายการ (${Object.keys(fix).length})`}</button>
        <button className="px-btn text-[12px]" onClick={() => { clearFaceFixes(); setFix({}) }}>ล้าง</button>
      </div>
      {list && <div className="px-inner p-2 text-[11px] text-amber-700 mb-2 break-words select-all" data-testid="face-list">{list}</div>}
      {MAPS.map((m) => (
        <div key={m.id} className="mb-2">
          <div className="text-[12px] font-semibold text-slate-700 mb-1">{m.name}</div>
          <div className="grid grid-cols-6 gap-1">{m.mons.flatMap((x) => [tile(x, false), tile(x, true)])}</div>
        </div>
      ))}
    </Sheet>
  )
}
const KIND_TH = { normal: 'มอนสเตอร์ทั่วไป', elite: 'หัวหน้า', boss: 'บอสประจำแผนที่' }
/** one monster: lore of its land and of itself, power, drops (shown even before you meet it, its name stays hidden) */
/** time of day on the hunt scene: what the night gives (ล่ายามราตรี) */
/** today's tarot card (drawn in ดวงชะตา) and what it does to the hunt */
function TarotStrip({ t }) {
  if (!t) return <div className="text-[10px] text-slate-500 flex items-center gap-1" data-testid="tarot-strip"><Emo k="tr_back" size={14} />ยังไม่ได้จั่วไพ่วันนี้ · จั่วที่เมนูดวงชะตา › ไพ่ยิปซี แล้วไพ่จะเพิ่มพลังให้การล่าทั้งวัน</div>
  return (
    <div className="flex items-center gap-2 text-[10px] px-inner p-1.5" data-testid="tarot-strip">
      <img src={cardArt(t.id)} alt="" className="w-6 h-9" style={{ imageRendering: 'pixelated', transform: t.rev ? 'rotate(180deg)' : undefined }} />
      <div className="flex-1"><b>ไพ่วันนี้: {CARD_BY_ID[t.id].en}{t.rev ? ' (กลับหัว)' : ''}</b> · {LUCK_TEXT[t.luck]}<div className="text-slate-500">{effectLines(t).map((l) => l.text).join(' · ')}</div></div>
    </div>
  )
}

function PhaseBadge() {
  const [, tick] = useState(0), [open, setOpen] = useState(false) // a short chip over the fight; a tap shows the numbers for a while
  useEffect(() => { if (!open) return; const t = setTimeout(() => setOpen(false), 5000); return () => clearTimeout(t) }, [open])
  useEffect(() => { const iv = setInterval(() => tick((x) => x + 1), 60000); return () => clearInterval(iv) }, [])
  const tod = todOf(), moon = tod.id === 'night' && isFullMoon()
  const icon = tod.id === 'night' ? (moon ? 'em_fullmoon' : 'em_nighthunt') : { morning: 'em_dawn', day: 'em_day', evening: 'em_dusk' }[tod.id]
  const text = tod.id === 'night'
    ? `${moon ? 'คืนเพ็ญ' : 'ล่ายามราตรี'} · ของหายาก ×${moon ? 1 + (NIGHT.rare - 1) * NIGHT.moonMult : NIGHT.rare} · ตัวเรืองแสง ${Math.round(NIGHT.glow * (moon ? NIGHT.moonMult : 1) * 100)}% · มอนแกร่ง +${Math.round((NIGHT.monPow - 1) * 100)}%`
    : `${tod.name} · โบนัสล่ายามราตรีเริ่ม 19:00`
  return <button type="button" onClick={() => setOpen(!open)} title={text} aria-expanded={open} className={`absolute left-2 top-7 z-[1] text-left text-[11px] px-1.5 py-0.5 flex items-center gap-1 ${tod.id === 'night' ? 'bg-indigo-950/85 text-amber-200' : 'bg-white/85'}`} data-testid="phase-badge"><Emo k={icon} size={14} />{open ? text : tod.id === 'night' ? `${moon ? 'คืนเพ็ญ' : 'กลางคืน'} ของหายาก ×${moon ? 1 + (NIGHT.rare - 1) * NIGHT.moonMult : NIGHT.rare}` : tod.name}</button>
}

/** the monster moving (8-frame PixelLab strip), facing the same way as in the hunt; silhouette when unknown */
function MonAnim({ id, glow, size, dim }) {
  const name = `mon_${id}${glow ? '_glow' : ''}`, moving = !dim && !!SHEETS[`${name}_anim`]
  return <div className={moving ? 'card-anim' : ''} data-testid="mon-anim" style={{ width: size, height: size, margin: '0 auto', backgroundImage: `url(./sprites/${name}${moving ? '_anim' : ''}.png)`, backgroundSize: moving ? '800% 100%' : '100% 100%', backgroundRepeat: 'no-repeat', imageRendering: 'pixelated', transform: mirrorMon(id, glow) ? 'scaleX(-1)' : undefined, filter: dim ? 'brightness(0)' : undefined, opacity: dim ? 0.55 : 1 }} />
}

/** hunting mastery of one monster: kills toward 100 / 500 / 1000 (less for elites and bosses), each tier = more power against it + a little EXP */
export const MasteryBadge = ({ tier, size = 14 }) => tier ? <PxIcon name={`ms_${tier}`} size={size} title={`ความเชี่ยวชาญขั้น${MASTERY_NAME[tier]}`} /> : null
function MasteryBox({ mon, kills }) {
  const m = masteryOf(mon, kills), T = MASTERY[mon.kind] || MASTERY.normal, prev = m.tier ? T[m.tier - 1] : 0
  return (
    <div className={`px-inner p-2 text-xs ${m.tier ? 'bg-amber-50' : ''}`} data-testid="mastery">
      <div className="flex items-center gap-1.5"><b className="flex-1">ความเชี่ยวชาญการล่า</b>{m.tier ? <><MasteryBadge tier={m.tier} size={18} /><span className="font-bold text-amber-700">ขั้น{MASTERY_NAME[m.tier]}</span></> : <span className="text-slate-400">ยังไม่มีขั้น</span>}</div>
      {m.tier > 0 && <div className="text-emerald-700 font-semibold">เจอตัวนี้: ทีมแรงขึ้น +{m.power}% · EXP +{m.xp}%</div>}
      {m.next ? <><div className="px-xp !h-2 mt-1"><div style={{ width: `${Math.min(1, (kills - prev) / (m.next - prev)) * 100}%`, background: '#f59e0b' }} /></div>
        <div className="text-[11px] text-slate-500 mt-0.5">ล่าแล้ว {kills.toLocaleString()}/{m.next.toLocaleString()} → ขั้น{MASTERY_NAME[m.tier + 1]}: แรงขึ้น +{MASTERY_FX[m.tier + 1].power}% · EXP +{MASTERY_FX[m.tier + 1].xp}%</div></>
        : <div className="text-[11px] text-amber-700">ขั้นสูงสุดแล้ว</div>}
      <div className="text-[10px] text-slate-400 mt-0.5">เกณฑ์{mon.kind === 'normal' ? '' : ` (${KIND_TH[mon.kind]}เจอน้อยกว่า)`}: {T.map((x) => x.toLocaleString()).join(' / ')} ตัว · ผลใช้เฉพาะตัวนี้</div>
    </div>
  )
}
function MonSheet({ rpg, mon, seen, glow = 0, onClose, onNav, pos, onItem }) {
  const [form, setForm] = useState('normal')
  useEffect(() => setForm('normal'), [mon?.id])
  if (!mon) return null
  const map = MAP_BY_ID[mon.map], known = seen > 0, g = form === 'glow', gKnown = glow > 0
  return (
    <Sheet open onClose={onClose} title={g ? (gKnown ? `${mon.name} (เรืองแสง)` : '??? (ร่างเรืองแสง)') : known ? mon.name : '??? (ยังไม่เคยเจอ)'}>
      <div className="space-y-3" data-testid="mon-sheet">
        {onNav && <div className="flex items-center gap-2">
          <button className="px-btn px-3 py-1 text-xs" onClick={() => onNav(-1)} aria-label="ตัวก่อนหน้า" data-testid="mon-prev">◀</button>
          <div className="flex-1 text-center text-[11px] text-slate-500">{pos}</div>
          <button className="px-btn px-3 py-1 text-xs" onClick={() => onNav(1)} aria-label="ตัวถัดไป" data-testid="mon-next">▶</button>
        </div>}
        <div className="flex gap-1 text-xs" data-testid="mon-form">
          <button onClick={() => setForm('normal')} className={`px-btn px-2 py-1 ${!g ? 'ring-2 ring-slate-900' : 'opacity-50'}`}>Normal</button>
          <button onClick={() => setForm('glow')} className={`px-btn px-2 py-1 flex items-center gap-1 ${g ? 'ring-2 ring-slate-900' : 'opacity-50'}`} data-testid="mon-form-glow"><Emo k="em_glow" size={14} /> Glowing Form</button>
        </div>
        <div className="flex gap-3 items-center flex-wrap">
          <div className="w-28 h-28 grid place-items-center border-2 border-slate-800 shrink-0" style={{ backgroundImage: `url(./sprites/map_${map.id}${g && NIGHT_BG.includes(map.id) ? '_night' : ''}.png)`, backgroundSize: 'cover', backgroundPosition: 'center bottom', imageRendering: 'pixelated' }}><MonAnim id={mon.id} glow={g} size={92} dim={g ? !gKnown : !known} /></div>
          <div className="text-sm space-y-0.5 flex-1 min-w-[140px]">
            <div><b>{KIND_TH[mon.kind]}</b> · <Emo e={map.emoji} size={16} /> {map.name}</div>
            <div>พลัง ~{g ? Math.round(monPower(mon) * NIGHT.monPow) : monPower(mon)}{g ? ' (กลางคืน +10%)' : ''}</div>
            {g ? <div>เจอตัวเรืองแสง <b>{glow}</b> ครั้ง</div> : <div>ล่าได้แล้ว <b>{seen}</b> ตัว</div>}
            {!g && glow > 0 && <div className="text-amber-600 flex items-center gap-1"><Emo k="em_glow" size={14} /> เจอตัวเรืองแสง <b>{glow}</b> ครั้ง</div>}
          </div>
          <MonRadar mon={mon} kills={(seen || 0) + (glow || 0)} glow={g} />
        </div>
        <MonAbility mon={mon} kills={(seen || 0) + (glow || 0)} />
        {!g && rpg && <ResearchBox mon={mon} rpg={rpg} />}
        {!g && mon.map !== 'core' && <MasteryBox mon={mon} kills={seen} />}
        {!g && rpg && <PityBar f={rpg.farm} mon={mon} testid="mon-pity" />}
        {g ? <>
          <div className="px-inner p-3 text-sm bg-indigo-50"><div className="text-[11px] text-slate-500 mb-0.5">ตำนานตัวเรืองแสง</div><div className="whitespace-pre-line">{gKnown ? MON_GLOW_LORE[mon.id] : 'ล่ามันในยามค่ำคืนให้เจอร่างเรืองแสงสักครั้งเพื่ออ่านตำนาน'}</div></div>
          <div className="px-inner p-3 text-sm"><div className="text-[11px] text-slate-500 mb-0.5">{map.name} ยามราตรี</div>{MAP_NIGHT[map.id]}</div>
          <div>
            {rpg && <PityBar f={rpg.farm} mon={mon} glow testid="mon-pity-glow" />}
            <Help className="mb-1 mt-2">ของที่ดรอปจากร่างเรืองแสง · ชี้หรือแตะไอเทมเพื่อดูรายละเอียด</Help>
            <DropGrid onItem={onItem} items={[
              { k: `t:${mon.id}`, icon: <ItemIcon k={`t:${mon.id}`} />, frame: `t:${mon.id}`, badge: `×${glowBoosted(`t:${mon.id}`) ? NIGHT.glowTrophy : 1}`, name: mon.trophy, tag: 'ดรอปทุกครั้ง', detail: `พบได้ 19:00–05:00 โอกาส ${pct(NIGHT.glow)} ต่อตัว (คืนเพ็ญ ${pct(NIGHT.glow * NIGHT.moonMult)}) · ${trophyPrice(mon) * (glowBoosted(`t:${mon.id}`) ? NIGHT.glowTrophy : 1)} FIAT`, glow: true },
              { k: null, id: 'glowmats', icon: <Emo k="em_glow" size={26} />, badge: `×${NIGHT.glowDrop}`, name: 'วัสดุระดับ Common/Uncommon', tag: 'ร่างเรืองแสงเพิ่มเฉพาะของระดับ Common และ Uncommon', detail: `วัสดุระดับ Common/Uncommon ×${NIGHT.glowDrop} · ของระดับ Rare ขึ้นไป (ของหายาก คริสตัลเวท เศษทอง การ์ด) ดรอปเท่าร่างปกติ · โอกาส ${pct(GLOW_CARD)} ได้การ์ดเรืองแสง · ล่าร่างเรืองแสงชนะครบ ${pityNeed(mon)} ตัวรับแน่นอน 1 ใบ`, glow: true },
            ]} />
          </div>
        </> : <>
        <div className="px-inner p-3 text-sm"><div className="text-[11px] text-slate-500 mb-0.5">ตำนานของมอนสเตอร์</div><div className="whitespace-pre-line">{known ? MON_LORE[mon.id] : 'ล่ามันให้ได้สักครั้งเพื่ออ่านตำนาน'}</div></div>
        <div className="px-inner p-3 text-sm"><div className="text-[11px] text-slate-500 mb-0.5">ดินแดน: {map.name}</div>{MAP_LORE[map.id]}</div>
        <div>
          <Help className="mb-1">ของที่ดรอป · ชี้หรือแตะไอเทมเพื่อดูรายละเอียด</Help>
          <DropGrid onItem={onItem} items={[
            { k: `t:${mon.id}`, icon: <ItemIcon k={`t:${mon.id}`} />, frame: `t:${mon.id}`, badge: mon.kind === 'normal' ? pct(LOOT.trophy) : '100%', name: mon.trophy, tag: 'ของประจำตัว (ขายร้านได้อย่างเดียว)',
              detail: <>{mon.kind === 'normal' ? `โอกาส ${pct(LOOT.trophy)}` : 'ดรอปทุกครั้ง'} · {trophyPrice(mon)} FIAT{known && <div className="mt-1 italic text-slate-600 whitespace-pre-line" data-testid="dex-trophy-lore">{TROPHY_LORE[mon.id]}</div>}</> },
            ...Object.entries(mon.mats).sort((a, b) => b[1] - a[1]).map(([k, w]) => ({ k, icon: <ItemIcon k={k} />, frame: k, badge: pct(LOOT.mat * w), name: MATS[k].name, tag: `วัสดุ${mon.kind === 'boss' ? ' ×4' : mon.kind === 'elite' ? ' ×2' : ''}`, detail: `โอกาส ${pct(LOOT.mat * w)}+ · ${matUse(k)}` })),
            ...rareOf(map).map((k) => ({ k, icon: <ItemIcon k={k} />, frame: k, badge: pct(RARE_ODDS[mon.kind] / 2), name: MATS[k].name, tag: 'ของหายาก', detail: `โอกาส ${pct(RARE_ODDS[mon.kind] / 2)} (กลางคืน ×${NIGHT.rare}, คืนเพ็ญ ×${1 + (NIGHT.rare - 1) * NIGHT.moonMult}) · ${matUse(k)}` })),
            { k: 'mcrystal', icon: <ItemIcon k="mcrystal" />, frame: 'mcrystal', badge: pct(LOOT.mcrystal[mon.kind]), name: MATS.mcrystal.name, tag: 'ใช้ตีบวก', detail: `โอกาส ${pct(LOOT.mcrystal[mon.kind])} · ${matUse('mcrystal')}` },
            { k: 'shard', icon: <ItemIcon k="shard" />, frame: 'shard', badge: pct(LOOT.shard[mon.kind]), name: MATS.shard.name, tag: 'หายากมาก', detail: `โอกาส ${pct(LOOT.shard[mon.kind])} · ${matUse('shard')}` },
            ...(!map.core ? [{ k: null, id: 'eq', icon: <EqIcon b={`eq_${map.id}_sword`} r={1} size={30} />, badge: pct(EQ_DROP[mon.kind]), name: `อุปกรณ์ประจำ${map.name}`, tag: '1 ใน 12 ชิ้น', testid: 'mon-eq-drop',
              detail: <>โอกาส {pct(EQ_DROP[mon.kind])} ต่อการชนะ · ระดับความหายาก {RARITY.slice(0, 4).map((R) => `${R.name} ${R.drop}%`).join(' · ')}<div className="flex gap-0.5 mt-1 flex-wrap">{EQ_ITEMS.filter((x) => x.map === map.id).map((x) => <span key={x.id} title={x.name}><EqIcon b={x.id} r={0} size={22} /></span>)}</div></> }] : []),
            { k: null, id: 'card', icon: <PxIcon name="em_card" size={30} />, badge: pct(CARD_DROP[mon.kind]), name: `การ์ด${mon.name}`, tag: `${abilityOf(mon)?.name || ''} +${cardPct(mon, 1)}% → +${cardPct(mon, 10)}%`, detail: `โอกาส ${pct(CARD_DROP[mon.kind])} · ล่าชนะครบ ${pityNeed(mon)} ตัวรับแน่นอน 1 ใบ (ครั้งเดียว) · ขั้น 1→10 · ดูใน Collection › Cards`, glow: true },
            { k: null, id: 'glow', icon: <ItemIcon k={`t:${mon.id}`} />, frame: `t:${mon.id}`, badge: pct(NIGHT.glow), name: 'ตัวเรืองแสง', tag: 'ออกเฉพาะกลางคืน (ดูแท็บ Glowing Form)', detail: `โอกาส ${pct(NIGHT.glow)} ต่อตัว (คืนเพ็ญ ${pct(NIGHT.glow * NIGHT.moonMult)}) · ดรอป${mon.trophy} 100% · วัสดุทั่วไปดรอปง่ายขึ้น`, glow: true },
          ]} />
        </div>
        </>}
      </div>
    </Sheet>
  )
}

/** the story of each map, told in three chapters that open as you hunt there */
/** story of เขตแกนผลึกเวท (its own text file: crystalLore.js) */
function CoreStoryBody({ f, rpg }) {
  const u = coreOpen(f), open = [u, u && (f.core?.wins || 0) >= 100, u && (f.core?.warden || 0) > 0, u && (f.core?.aranWins || 0) > 0]
  const today = dayKey(), triedToday = f.core?.aranDay === today
  const [msg, setMsg] = useState('')
  return (
    <section className="px-card overflow-hidden" data-testid="story-body-core">
      <div className="h-20 relative" style={{ backgroundImage: 'url(./sprites/map_core.png)', backgroundSize: 'cover', backgroundPosition: 'center 70%', imageRendering: 'pixelated', filter: u ? 'none' : 'grayscale(1) brightness(.6)' }}>
        <div className="absolute left-2 bottom-2 bg-slate-900/80 text-white px-2 py-1 text-sm font-bold"><Emo e={CORE.emoji} size={16} /> {CORE.name}</div>
        <div className="absolute right-2 bottom-2 bg-white/85 px-1.5 py-0.5 text-[10px]">บท {open.filter(Boolean).length}/{open.length}</div>
      </div>
      <div className="p-3 space-y-2.5">
        <div className="text-[12px] text-slate-600 italic whitespace-pre-line">{u ? CORE_LORE : 'ปลดล็อกหลังชนะเจ้าแห่งเงาในปราสาทเงา'}</div>
        {CORE_STORY.map((text, i) => (
          <div key={i} className={`px-inner p-2.5 ${open[i] ? '' : 'opacity-60'}`}>
            <div className="text-[11px] font-bold mb-1">บทที่ {i + 1} {open[i] ? '' : <>· <PxIcon name="Lock" size={11} /> {CORE_STEPS[i]}</>}</div>
            {open[i] ? <div className="text-sm whitespace-pre-line">{text}</div> : <div className="text-sm text-slate-400">…</div>}
            {CORE_CAST[i]?.length > 0 && <div className="flex flex-wrap gap-1 mt-1.5">{CORE_CAST[i].map((id) => <div key={id} title={MON_BY_ID[id].name}><Portrait sprite={`mon_${id}`} size={i >= 2 ? 48 : 30} dim={!open[i] || !f.dex?.[id]} /></div>)}</div>}
          </div>
        ))}
        {aranOpen(f) && (
          <div className="px-inner p-2.5" style={{ background: '#0f172a' }} data-testid="aran-fight">
            <div className="text-[11px] font-bold text-cyan-200 mb-1">เผชิญหน้าอารัน · พลัง {monPower(MON_BY_ID.aran).toLocaleString()} · ใช้พลังกาย {ARAN_COST} · วันละครั้ง</div>
            <div className="text-[10px] text-cyan-100/80 mb-1">อารันใช้แผ่นผลึกกันอุกกาบาต และลูน่าช่วยพลิกเกมได้แค่ครั้งเดียวต่อการสู้ (ยาฟื้นพลังใช้ไม่ได้) · ทีมยิ่งแกร่ง ยิ่งพลิกสำเร็จง่าย</div>
            <div className="text-[11px] text-slate-300 mb-2">ชนะแล้ว {f.core?.aranWins || 0} ครั้ง จากที่ลอง {f.core?.aranTries || 0} ครั้ง · โอกาสชนะตอนนี้ ~{Math.round(winChance(rpg.power, MON_BY_ID.aran, rpg.relicFx || {}) * 100)}%</div>
            <button className="px-btn text-xs" disabled={triedToday || rpg.staminaLeft < ARAN_COST} data-testid="aran-go"
              onClick={() => { const l = rpg.farmFight(1, null, { aran: true })[0]; setMsg(l ? (l.win ? 'ชนะอารัน! เปิดบทถัดไปแล้ว ดูผลการสู้ในฉากล่า' : 'อารันยังยืนอยู่… พรุ่งนี้ลองใหม่') : 'ยังสู้ไม่ได้') }}>
              {triedToday ? 'วันนี้ลองแล้ว' : rpg.staminaLeft < ARAN_COST ? `พลังกายไม่พอ (ต้องมี ${ARAN_COST})` : 'เผชิญหน้า'}
            </button>
            {msg && <div className="text-[11px] text-amber-200 mt-1" data-testid="aran-msg">{msg}</div>}
          </div>
        )}
      </div>
    </section>
  )
}

const storyOpen = (m, f, rpg) => {
  const u = mapUnlocked(m, { level: rpg.level, realmTier: rpg.realm.tier }).ok
  return [u, u && (f.kills?.[m.id] || 0) >= 15, u && (f.bossKills?.[m.id] || 0) > 0]
}
const coreStoryOpen = (f) => { const u = coreOpen(f); return [u, u && (f.core?.wins || 0) >= 100, u && (f.core?.warden || 0) > 0, u && (f.core?.aranWins || 0) > 0] }
function MapStoryBody({ m, f, rpg }) {
  const open = storyOpen(m, f, rpg), u = open[0]
  const nm = normalsOf(m), half = Math.ceil(nm.length / 2)
  const cast = (i) => (i === 0 ? nm.slice(0, half) : i === 1 ? [...nm.slice(half), eliteOf(m)] : [bossOf(m)])
  const gl = m.mons.filter((x) => f.glowDex?.[x.id]), on = gl.length > 0
  return (
    <div className="space-y-2.5" data-testid={`story-body-${m.id}`}>
      <div className="h-24 border-2 border-slate-800" style={{ backgroundImage: `url(./sprites/map_${m.id}.png)`, backgroundSize: 'cover', backgroundPosition: 'center 70%', imageRendering: 'pixelated', filter: u ? 'none' : 'grayscale(1) brightness(.6)' }} />
      <div className="text-[12px] text-slate-600 italic whitespace-pre-line">{MAP_LORE[m.id]}</div>
      {STORY[m.id].map((text, i) => (
        <div key={i} className={`px-inner p-2.5 ${open[i] ? '' : 'opacity-60'}`}>
          <div className="text-[11px] font-bold mb-1">บทที่ {i + 1} {open[i] ? '' : <>· <PxIcon name="Lock" size={11} /> {i === 0 ? 'ปลดล็อกแผนที่ก่อน' : STORY_STEPS[i]}</>}</div>
          {open[i] ? <div className="text-sm whitespace-pre-line">{text}</div> : <div className="text-sm text-slate-400">…</div>}
          <div className="flex flex-wrap gap-1 mt-1.5">{cast(i).map((x) => <div key={x.id} title={x.name}><Portrait sprite={`mon_${x.id}`} size={i === 2 ? 48 : 30} dim={!open[i] || !f.dex?.[x.id]} /></div>)}</div>
        </div>
      ))}
      <div style={{ background: '#1e1b4b' }} className={`px-inner p-2.5 text-indigo-100 ${on ? '' : 'opacity-80'}`} data-testid={`story-night-${m.id}`}>
        <div className="text-[11px] font-bold mb-1 flex items-center gap-1 text-amber-200"><Emo k="em_night" size={14} /> บทพิเศษ: ยามราตรี {on ? '' : <>· <PxIcon name="Lock" size={11} /> เจอตัวเรืองแสงในแผนที่นี้สักตัว</>}</div>
        {on ? <div className="text-sm whitespace-pre-line">{MAP_NIGHT[m.id]}</div> : <div className="text-sm text-indigo-300">…</div>}
        <div className="flex flex-wrap gap-1 mt-1.5">{gl.map((x) => <div key={x.id} title={`${x.name} (เรืองแสง)`}><Portrait sprite={`mon_${x.id}_glow`} size={30} /></div>)}</div>
      </div>
    </div>
  )
}
/** one row per land: backdrop strip, chapters opened, night chapter; tap to read */
function StoryRow({ id, name, emoji, open, night, extra, onOpen, locked }) {
  const n = open.filter(Boolean).length
  return (
    <button type="button" onClick={onOpen} className="px-card w-full text-left flex items-stretch overflow-hidden" data-testid={`story-${id}`}>
      <div className="w-20 shrink-0 border-r-2 border-slate-800" style={{ backgroundImage: `url(./sprites/map_${id}.png)`, backgroundSize: 'cover', backgroundPosition: 'center 70%', imageRendering: 'pixelated', filter: locked ? 'grayscale(1) brightness(.6)' : 'none' }} />
      <div className="flex-1 min-w-0 p-2">
        <div className="text-sm font-bold flex items-center gap-1"><Emo e={emoji} size={16} /> <span className="truncate">{name}</span></div>
        <div className="flex items-center gap-1 mt-1">
          {open.map((o, i) => <span key={i} className={`w-4 h-1.5 ${o ? 'bg-amber-500' : 'bg-slate-200'}`} />)}
          <span className="text-[10px] text-slate-500 ml-1">บท {n}/{open.length}</span>
          {night !== undefined && <span className={`text-[10px] ml-1 flex items-center gap-0.5 ${night ? 'text-indigo-700' : 'text-slate-300'}`}><Emo k="em_night" size={12} />{night ? 'ยามราตรี' : ''}</span>}
        </div>
        {extra && <div className="text-[10px] text-cyan-700 mt-0.5">{extra}</div>}
      </div>
      <div className="grid place-items-center pr-2 text-slate-400">{locked ? <PxIcon name="Lock" size={14} /> : <ChevronRight size={14} />}</div>
    </button>
  )
}
export function Story({ rpg }) {
  const f = rpg.farm
  const [sel, setSel] = useState(null)
  const m = sel && sel !== 'core' ? MAP_BY_ID[sel] : null
  const today = dayKey(), aranReady = aranOpen(f) && f.core?.aranDay !== today
  const total = MAPS.reduce((a, x) => a + storyOpen(x, f, rpg).filter(Boolean).length, 0) + coreStoryOpen(f).filter(Boolean).length
  return (
    <div className="space-y-1.5" data-testid="farm-story">
      <EffectTags look className="px-1" />
      <div className="text-[11px] text-slate-500 px-1">เปิดอ่านแล้ว {total}/{MAPS.length * 3 + 4} บท · แตะดินแดนเพื่ออ่านเรื่อง</div>
      {MAPS.map((x) => { const o = storyOpen(x, f, rpg); return <StoryRow key={x.id} id={x.id} name={x.name} emoji={x.emoji} open={o} locked={!o[0]} night={x.mons.some((y) => f.glowDex?.[y.id])} onOpen={() => setSel(x.id)} /> })}
      {(() => { const o = coreStoryOpen(f); return <StoryRow id="core" name={CORE.name} emoji={CORE.emoji} open={o} locked={!o[0]} extra={aranReady ? 'อารันรออยู่ · เผชิญหน้าได้วันนี้' : ''} onOpen={() => setSel('core')} /> })()}
      {sel && <Sheet open onClose={() => setSel(null)} title={sel === 'core' ? CORE.name : m.name}>
        {sel === 'core' ? <CoreStoryBody f={f} rpg={rpg} /> : <MapStoryBody m={m} f={f} rpg={rpg} />}
      </Sheet>}
    </div>
  )
}

/** skills by party member (tabs): two trained skills + one legendary skill from a real habit; plus a tab of special skills */
const MEMBER_TABS = [['knight', 'ฮีโร่'], ['healer', 'ลูน่า'], ['mage', 'ไพร์'], ['ranger', 'ฟิน'], ['special', 'พิเศษ']]
function SkillRow({ t, rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm, bag = f.bag || {}, r = f.skills?.[t.id] || 0, c = rankCost(r + 1)
  const pts = (rpg.memberPts?.[t.member] || 0) + rpg.freePts
  const short = [[c.pts, pts, 'แต้ม'], [c.page, bag.page || 0, 'คัมภีร์'], [c.ink, bag.ink || 0, 'หมึก'], [c.star, bag.star || 0, 'ดาว']].find(([need, have]) => need && have < need)
  const locked = t.member !== 'knight' && !rpg.party?.find((p) => p.id === t.member)?.joined
  const miss = locked ? 'ยังไม่เข้าทีม' : short ? `ขาด${short[2]} ${short[0] - short[1]}` : ''
  return (<>
    <div className={`px-inner px-2 py-1.5 flex items-center gap-2 ${r < 5 && !miss ? 'ring-2 ring-emerald-400' : ''}`} data-testid={`skill-${t.id}`}>
      <Emo k={t.icon} size={30} />
      <div className="flex-1 min-w-0 text-xs">
        <div className="font-semibold text-sm">{t.name} <span className="text-[10px] font-normal text-slate-500">{t.kind === 'chance' ? `สุ่มทำงาน · ใช้ ${t.mana} มานา` : 'ทำงานตลอด'}</span></div>
        <div className="text-slate-700 leading-tight">{r ? t.text(r) : <><span className="text-slate-400">ขั้น 1: </span>{t.text(1)}</>}</div>
        {r > 0 && r < 5 && <div className="text-[10px] text-slate-400 leading-tight">ขั้น {r + 1}: {t.text(r + 1)}</div>}
        <div className="flex items-center gap-0.5 mt-1"><span className="text-[10px] font-semibold mr-1" data-testid={`skill-rank-${t.id}`}>ขั้น {r}/5</span>{[1, 2, 3, 4, 5].map((n) => <span key={n} className={`w-4 h-1.5 ${n <= r ? 'bg-amber-400' : 'bg-slate-200'}`} />)}
</div>
        <div>{r < 5 && <span className="text-[11px] text-slate-500" data-testid={`skill-cost-${t.id}`}>ขั้น {r + 1} ใช้ <span className={pts >= c.pts ? 'text-emerald-700' : 'text-rose-500'}>{c.pts} แต้ม</span>{[['page', c.page], ['ink', c.ink], ['star', c.star]].filter(([, n]) => n).map(([k, n]) => <span key={k}> · <ItemLink k={k} className={(bag[k] || 0) >= n ? 'text-emerald-700' : 'text-rose-500'}>{itemName(k)} {bag[k] || 0}/{n}</ItemLink></span>)}</span>}</div>
        {r < 5 && <div className="text-[10px] text-slate-500 leading-tight" data-testid={`skill-pts-${t.id}`}>มีแต้มใช้ได้ {pts}{locked ? ' · ล็อก: สมาชิกยังไม่เข้าทีม' : ''}</div>}
      </div>
      <LoreButton category="skills" id={t.id} title={t.name} art={<Emo k={t.icon} size={56} />} description={r ? t.text(r) : `ขั้น 1: ${t.text(1)}`} icon />
      {r < 5 ? <button className={`px-btn !py-1 !px-2 text-[11px] shrink-0 leading-tight min-w-[64px] justify-center ${miss ? '' : 'ready'}`} disabled={!!miss} data-testid={`skill-up-${t.id}`}
        onClick={() => showToast(rpg.rankUp(t.id) ? `${t.name} ขั้น ${r + 1}` : 'แต้มหรือวัสดุไม่พอ')}>{miss ? miss : 'อัป ✓'}</button> : <span className="text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-400 px-1.5 py-0.5 shrink-0">MAX</span>}
    </div>
    {r >= 5 && <MasteryPanel t={t} rpg={rpg} />}
  </>)
}
function LegendCard({ L }) {
  const pct = L.next ? Math.min(1, L.total / L.next) : 1
  return (
    <div className={`px-inner p-2.5 ${L.tier ? (L.awake ? 'bg-amber-50 ring-2 ring-amber-400' : 'bg-slate-50') : ''}`} data-testid={`legend-${L.id}`}>
      <div className="text-[10px] font-bold text-amber-700 mb-1 flex items-center gap-1"><PxIcon name="Star" size={11} /> สกิลตำนาน · ปลดจากนิสัยจริง</div>
      <div className="flex items-start gap-2">
        <span style={{ filter: L.tier ? (L.awake ? undefined : 'grayscale(.7)') : 'grayscale(1)', opacity: L.tier ? 1 : 0.5 }}><PxIcon name={L.id} size={40} /></span>
        <div className="flex-1 min-w-0 text-xs">
          <div className="font-bold text-sm">{L.name} {L.tier > 0 && <span className="text-amber-600">{'★'.repeat(L.tier)}</span>}</div>
          <div className="text-slate-500">จาก: {L.from}</div>
          <div className="text-slate-800 mt-0.5">{L.desc}</div>
          {L.tier > 0 && <div className={`mt-1 text-[11px] font-semibold ${L.awake ? 'text-emerald-700' : 'text-slate-500'}`} data-testid={`legend-state-${L.id}`}>{L.awake ? `ตื่นอยู่ · ทำแล้ว ${L.week}/7 วันล่าสุด (แรงเต็ม)` : `กำลังหลับ · ทำแล้ว ${L.week}/7 วันล่าสุด ทำอีก ${AWAKE_NEED - L.week} วันจะตื่น (ตอนนี้แรงครึ่งเดียว)`}</div>}
          <div className="mt-1.5"><Bar pct={pct} color="#f59e0b" /><div className="text-[10px] text-slate-500 mt-0.5">{L.next ? `ทำมาแล้ว ${L.total} วัน · ขั้น ${L.tier + 1} ที่ ${L.next} วัน` : `ทำมาแล้ว ${L.total} วัน · ขั้นสูงสุดแล้ว`}</div></div>
        </div>
      </div>
    </div>
  )
}
export function SkillTree({ rpg }) {
  const [tab, setTab] = useState('knight')
  const m = rpg.party.find((p) => p.id === tab), L = (rpg.legends || []).find((x) => x.member === tab)
  return (
    <Card icon={Sparkles} title="SKILLS · สกิล" testid="skill-tree" right={<span className="text-[11px]">แต้มอิสระ <b data-testid="free-pts">{rpg.freePts}</b></span>}>
      <Help label="วัสดุขั้น 4–5 หาจากไหน" testid="skill-mat-sources" className="mb-2">ขั้น 4–5 ใช้วัสดุ: <b>หน้าคัมภีร์</b> จากเควสต์รายสัปดาห์ (ภารกิจบอส/ล่าหัวหน้า) หีบวินัย และของหายากตั้งแต่ถ้ำเหมืองร้าง · <b>หมึกเวท</b> จากของหายากทุกแผนที่และเควสต์รายสัปดาห์ · <b>ดาวแห่งวินัย</b> จากหีบวินัยระดับทองขึ้นไป · ดูว่าขาดเท่าไรได้ที่ปุ่มของแต่ละสกิล</Help>
      <div className="flex flex-wrap gap-1.5 mb-2" data-testid="skill-mats">{['page', 'ink', 'star'].map((k) => (
        <ItemLink key={k} k={k} className="!no-underline px-inner px-2 py-1 flex items-center gap-1 text-xs"><ItemIcon k={k} size={18} />{itemName(k)} <b className="num">{(rpg.farm.bag?.[k] || 0).toLocaleString()}</b></ItemLink>))}
</div>
      <EffectTags hunt />
      <div className="grid grid-cols-5 gap-1 mb-2.5">{MEMBER_TABS.map(([id, label]) => {
        const p = rpg.party.find((x) => x.id === id)
        return <button key={id} onClick={() => setTab(id)} className={`px-inner p-1 text-center relative ${tab === id ? 'ring-2 ring-slate-900 bg-amber-50' : ''} ${p && !p.joined ? 'opacity-50' : ''}`} data-testid={`skill-tab-${id}`} aria-pressed={tab === id}>
          <div className="grid place-items-center h-8">{p ? <Portrait sprite={p.sprite} size={30} /> : <PxIcon name="Sparkles" size={22} />}</div>
          <div className="text-[10px] font-semibold truncate">{label}</div>
          {p && (rpg.memberPts?.[id] || 0) > 0 && <span className="absolute top-0.5 right-0.5 text-[9px] font-bold bg-rose-500 text-white px-0.5 num">{rpg.memberPts[id]}</span>}
        </button>
      })}</div>
      {m && <div className="space-y-1.5" data-testid={`skill-page-${tab}`}>
        <div className="flex items-center gap-2 text-xs px-1"><b className="text-sm">{m.name}</b><span className="text-slate-500">Lv {m.lv} · แต้มของ{m.name} <b>{rpg.memberPts?.[tab] || 0}</b> · แต้มอิสระ {rpg.freePts}</span>{!m.joined && <span className="text-rose-500">ยังไม่เข้าทีม</span>}</div>
        {TREE.filter((t) => t.member === tab).map((t) => <SkillRow key={t.id} t={t} rpg={rpg} />)}
        {L && <LegendCard L={L} />}
        <Help label="แต้มสกิลมาจากไหน" testid="skill-pts-how" className="px-1">ได้ 1 แต้มทุกเลเวลของ{m.name} ใช้ได้เฉพาะสายนี้ · แต้มอิสระ (จากหีบวินัยและความสำเร็จในชีวิตจริง) ใช้สายไหนก็ได้ · ขั้น 4–5 ใช้หน้าคัมภีร์+หมึกเวท ขั้น 5 ใช้ดาวแห่งวินัย · สกิลแบบสุ่มใช้มานาจากวินัยวันนี้</Help>
      </div>}
      {tab === 'special' && <SpecialSkills rpg={rpg} />}
    </Card>
  )
}
function SpecialSkills({ rpg }) {
  const life = rpg.achievements.filter((a) => a.life && a.special)
  return (
    <div className="space-y-1.5" data-testid="skill-page-special">
      <Help className="px-1">ปลดได้จากความสำเร็จในชีวิตจริง ปลดแล้วมีผลเองตลอด</Help>
      {life.map((a) => {
        const x = SPECIALS[a.special], on = !!(a.unlockedAt || a.ready), [v, need] = a.prog || [0, a.need]
        return <div key={a.id} className={`px-inner px-2 py-1.5 flex items-center gap-2 text-xs ${on ? 'bg-emerald-50' : ''}`} data-testid={`special-${a.special}`}>
          <span style={{ filter: on ? undefined : 'grayscale(1)', opacity: on ? 1 : 0.5 }}><PxIcon name="Award" size={26} /></span>
          <div className="flex-1 min-w-0"><div className="font-semibold text-sm">{x.name} <span className="font-normal text-slate-600">· {x.text}</span></div>
            <div className="text-slate-500">{on ? `ปลดแล้วจาก “${a.name}”` : `ปลดเมื่อ: ${a.name} (${Math.min(v, need).toLocaleString()}/${need.toLocaleString()})`}</div></div>
          {on && <span className="text-emerald-700 font-bold">✓</span>}
        </div>
      })}
      {rpg.skills?.some((k) => k.unlocked) && <>
        <div className="text-[11px] font-bold px-1 pt-1">สกิลจากชีวิตจริง <span className="font-normal text-slate-500">(วันไหนทำจริง วันนั้นได้โบนัสการล่า)</span></div>
        <div className="flex flex-wrap gap-1.5" data-testid="real-skills">{rpg.skills.filter((k) => k.unlocked).map((k) => <div key={k.id} className="px-inner px-2 py-1 text-[11px] flex items-center gap-1.5">
          <Emo k={`sk_${k.id}`} e={k.icon} size={16} /><span><b>{k.name}</b><span className="text-slate-500"> · {k.how} → {k.does}</span></span>
          <LoreButton category="lifeSkills" id={k.id} title={k.name} description={`เมื่อคุณ ${k.how} → ${k.does}`} icon />
        </div>)}</div>
      </>}
    </div>
  )
}

/** the four language heroes as parallel selves (party tab) */
export function ParallelCard({ rpg }) {
  const par = rpg.parallel
  if (!par) return null
  return (
    <Card icon={Sparkles} title="PARALLEL SELVES · ตัวคุณจากโลกคู่ขนาน" testid="parallel-card" right={<span className="text-[11px]">มาช่วย {par.on.length}/4</span>}>
      <EffectTags hunt /><Help className="mb-2">ตัวคุณอีกสี่คนจากโลกของแต่ละภาษา มาช่วยล่าทันทีที่ได้ปริญญาตรีของภาษานั้น ไม่ต้องใช้ช่องทหารเงา · ในฉากล่าจะผลัดกันก้าวออกจากประตูมิติทีละคน · เก่งขึ้นเมื่อได้ปริญญาโท และเมื่อเป็นดุษฎีบัณฑิตครบสี่ภาษา</Help>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">{par.list.map((p) => (
        <div key={p.id} className={`px-inner p-2 flex items-center gap-2 text-xs ${p.tier ? 'bg-violet-50' : ''}`} data-testid={`parallel-${p.id}`}>
          <Portrait sprite={p.id} size={44} dim={!p.tier} />
          <div className="flex-1 min-w-0"><div className="font-semibold leading-tight">{p.name} {p.tier > 0 && <span className="text-amber-600">{'★'.repeat(p.tier)}</span>}</div>
            <div className="text-slate-500 text-[10px]">{p.world}</div>
            <div className="text-slate-800">{p.text(p.tier ? p.v : p.vals[0])}</div>
            <div className="text-[10px] text-slate-500">ตรี → โท → เอก <Info label="ผลแต่ละขั้น" testid={`parallel-path-${p.id}`}>{(p.vals || []).map((v) => p.text(v)).join(' → ')}</Info></div>
            <div className="text-[10px] text-slate-400">{p.next ? `${p.tier ? 'ขั้นต่อไป' : 'ปลดเมื่อ'}: ${p.next}` : 'ขั้นสูงสุดแล้ว'}</div></div>
        </div>
      ))}</div>
      <div className="px-inner p-2 mt-1.5 text-[11px] flex items-center gap-2" data-testid="parallel-unison"><img src="./sprites/fx_unison.png" alt="" width={28} height={28} style={{ imageRendering: 'pixelated' }} /><span className={par.on.length === 4 && par.fx.legendUnison ? 'text-slate-800' : 'text-slate-400'}>{UNISON.text}</span></div>
    </Card>
  )
}

/** +0 → +10 with magic crystals (in the Gear tab) */
export function EnhanceCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const [res, setRes] = useState(null)
  const bag = rpg.farm.bag || {}, enh = rpg.farm.enh || {}
  return (
    <Card icon={Gem} title="ENHANCE · ตีบวกอุปกรณ์" testid="enhance" right={<span className="text-[11px]">คริสตัลเวท <b>{bag.mcrystal || 0}</b></span>}>
      <Help className="mb-2">ระดับของตราชีวิตมาจากชีวิตจริง ส่วนตีบวกเป็นพลังเสริมที่ได้จากการล่า · พลาดแล้วของไม่หาย · ตั้งแต่ +5 ถ้าพลาดจะลด 1 ขั้น · +1% ต่อขั้นตามความถนัดของแต่ละชิ้น</Help>
      <div className="space-y-1.5">
        {rpg.gear.map((g) => {
          const n = enh[g.slot] || 0, st = enhStep(n)
          return (
            <div key={g.slot} className="px-inner p-2 flex items-center gap-2" data-testid={`enh-${g.slot}`}>
              <div className="relative"><PxIcon name={`gr_${g.slot}${g.tier}`} size={30} />{n >= 7 && <span className="absolute -inset-1 rounded-full animate-pulse" style={{ boxShadow: '0 0 10px 2px rgba(250,204,21,.7)' }} />}</div>
              <div className="flex-1 min-w-0 text-xs">
                <div className="font-semibold text-sm">{g.name} <span className="text-amber-600">+{n}</span></div>
                <div className="text-slate-600">{ENH_FX[g.slot]} +{n}%{st ? ` · ต่อไป +${n + 1}: โอกาส ${Math.round(st.p * 100)}% · คริสตัล ${st.c} · ${st.fiat} FIAT${st.down ? ' · พลาดลด 1 ขั้น' : ''}` : ' · สูงสุดแล้ว'}</div>
              </div>
              {st && <button className="px-btn !py-1 text-xs shrink-0" disabled={(bag.mcrystal || 0) < st.c || rpg.fiat < st.fiat} onClick={() => { const r = rpg.enhance(g.slot); if (r) { setRes({ ...r, slot: g.slot }); showToast(r.ok ? `✨ สำเร็จ! ${g.name} +${r.to}` : `💥 ไม่สำเร็จ${r.to < r.from ? ` ลดเหลือ +${r.to}` : ''}`) } }}>ตีบวก</button>}
            </div>
          )
        })}
      </div>
      {res && <div className={`mt-2 text-center text-sm font-bold ${res.ok ? 'text-amber-600' : 'text-rose-500'}`}>{res.ok ? `✨ +${res.from} → +${res.to}` : `💥 +${res.from} → +${res.to}`}</div>}
    </Card>
  )
}
const SLOT_KEY = { weapon: 'g_weapon', armor: 'g_armor', boots: 'g_boots', satchel: 'g_satchel', ring: 'g_ring' }

/** shadow soldiers (in the Party tab) */
export function ShadowCard({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const f = rpg.farm, worn = (f.shadowWorn || []).filter((id) => !SHADOW_BY_ID[id]?.deg), own = f.shadows || {}
  return (
    <Card icon={Ghost} title="SHADOW ARMY · ทหารเงา" testid="shadow-army" right={<span className="text-[11px]">ออกรบ {worn.length}/{rpg.shadowSlots}</span>}>
      <Help label="ทหารเงาคืออะไร" testid="shadow-how" className="mb-2">ทหารเงาคือร่างเงาของฮีโร่ที่ใช้ชุดและท่าจากบันทึกวิชาของกิลด์ บางแบบมาจากผู้เดินทาง บางแบบมาจากนิทานในห้องสมุด ช่วยเสริมพลังและโจมตีตอนล่า · ช่องเปิดที่เลเวล {SHADOW_SLOT_LV.join(' / ')} · ซื้อด้วย GOLD + FIAT</Help>
      <ItemGrid testid="shadow-grid" perPage={8} items={SHADOWS.filter((x) => !x.deg).map((x) => {
        const has = !!own[x.id], on = worn.includes(x.id)
        return { id: x.id, x, has, on, owned: has, testid: `shadow-${x.id}`, name: x.name,
          art: <div style={{ filter: has ? 'drop-shadow(0 0 3px rgba(124,58,237,.9))' : 'none' }}><Portrait sprite={x.id} size={40} dim={!has} /></div>,
          badge: has ? <span className="text-violet-700">{on ? 'ออกรบ' : 'มีแล้ว'}</span> : x.deg ? <span className="text-violet-700">ปริญญาตรี</span> : <span className="text-amber-700">{x.gold} GOLD + {x.fiat.toLocaleString()}</span> }
      })} detail={({ x, has, on }, close) => (
        <div className="space-y-2">
          <DetailHead art={<div style={{ filter: has ? 'drop-shadow(0 0 4px rgba(124,58,237,.9))' : 'none' }}><Portrait sprite={x.id} size={64} dim={!has} /></div>} lines={[
            <b key="t" className="text-sm">{x.text}</b>, has ? (on ? 'กำลังออกรบ' : 'อยู่ในทีม พักอยู่') : x.deg ? `ได้ฟรีเมื่อได้ปริญญาตรีภาษา${LANG_TH[x.deg]} (ไม่ขาย)` : `ราคา ${x.gold} GOLD + ${x.fiat.toLocaleString()} FIAT`,
          ]} />
          {has ? <button className="px-btn w-full justify-center" onClick={() => { if (!rpg.wearShadow(x.id)) showToast('ช่องเต็มแล้ว ถอดตัวอื่นก่อน'); else close() }}>{on ? 'ให้พัก' : 'ส่งออกรบ'}</button>
            : !x.deg && <button className="px-btn w-full justify-center" disabled={rpg.gold < x.gold || rpg.fiat < x.fiat} onClick={() => { showToast(rpg.buyShadow(x.id) ? `${x.name} เข้าร่วมทีม` : 'GOLD หรือ FIAT ไม่พอ'); close() }}>ซื้อ {x.gold} GOLD + {x.fiat.toLocaleString()} FIAT{(rpg.gold < x.gold || rpg.fiat < x.fiat) ? ` · ขาด ${[rpg.gold < x.gold && `${x.gold - rpg.gold} GOLD`, rpg.fiat < x.fiat && `${(x.fiat - rpg.fiat).toLocaleString()} FIAT`].filter(Boolean).join(' + ')}` : ''}</button>}
          {has && !x.deg && <ShadowTrainBox rpg={rpg} id={x.id} />}
          {has && !x.deg && <FrontBox rpg={rpg} id={x.id} />}
          <LoreBlock category="shadows" id={x.id} />
        </div>
      )} />
    </Card>
  )
}

/** สมุดอุปกรณ์: the 96 items by map; seen ones in their best rarity, the rest as silhouettes; tap for where they drop */
function EquipBook({ rpg }) {
  const [map, setMap] = useState(MAPS[0].id), [sel, setSel] = useState(null)
  const seen = rpg.eq?.seen || {}, n = Object.keys(seen).length
  const it = sel && EQ_BY_ID[sel], have = it ? (rpg.eq?.bag || []).filter((x) => x.b === sel).length : 0
  const owned = (id) => (rpg.eq?.bag || []).filter((x) => x.b === id).length + (rpg.eq?.museum?.[id] ? 1 : 0)
  return (
    <Card icon={Gem} title={`EQUIPMENT · อุปกรณ์ ${n}/${EQ_ITEMS.length}`} testid="equip-book">
      <Help className="mb-2">แตะช่องเพื่อดูเรื่องราว แหล่งดรอป และการใช้ · กรอบสี = ระดับสูงสุดที่เคยได้ · ตัวเลข = มีอยู่ตอนนี้ · เงาดำ = ยังไม่เคยพบ</Help>
      <div className="flex gap-1 mb-2 flex-wrap" data-testid="equip-book-maps">{MAPS.map((m) => <button key={m.id} onClick={() => setMap(m.id)} title={m.name} data-testid={`equip-book-map-${m.id}`} className={`px-tab !text-[11px] ${map === m.id ? 'on' : ''}`}><Emo e={m.emoji} size={14} /> {EQ_ITEMS.filter((x) => x.map === m.id && seen[x.id] != null).length}/12</button>)}</div>
      <div className="text-[11px] font-semibold mb-1">{MAP_BY_ID[map].name}</div>
      <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">{EQ_ITEMS.filter((x) => x.map === map).map((x) => {
        const known = seen[x.id] != null, c = owned(x.id)
        return (
          <button key={x.id} onClick={() => setSel(x.id)} className={`px-inner p-1 text-center relative ${known && !c ? 'bg-slate-50' : ''}`} title={known ? x.name : '???'} data-testid="equip-book-item" data-state={!known ? 'unknown' : c ? 'have' : 'none'}>
            <div className="grid place-items-center"><EqIcon b={x.id} r={Math.max(0, seen[x.id] ?? 0)} size={36} dark={!known} /></div>
            <div className="text-[9px] truncate mt-0.5">{known ? x.name : '???'}</div>
            {c > 0 && <span className="absolute top-0 right-0.5 text-[9px] font-bold num text-slate-700">{c}</span>}
          </button>
        )
      })}</div>
      {it && (
        <Sheet open onClose={() => setSel(null)} title={seen[sel] != null ? it.name : 'ยังไม่เคยพบ'}>
          <div className="space-y-2 text-sm" data-testid="equip-book-sheet">
            <div className="flex items-center gap-3"><EqIcon b={it.id} r={Math.max(0, seen[sel] ?? 0)} size={56} dark={seen[sel] == null} />
              <div><b>{seen[sel] != null ? it.name : '???'}</b> · {KIND_NAME[it.kind]}<div className="text-[11px] text-slate-500">พลัง Common +{powerOf({ b: it.id, r: 0 })} → Legendary +{powerOf({ b: it.id, r: 3 })} → Immortal +{powerOf({ b: it.id, r: 4 })}{seen[sel] != null ? ` · เคยพบสูงสุด ${RARITY[seen[sel]].name} · มีอยู่ ${have} ชิ้น` : ''}</div></div></div>
            <div className="px-inner p-2 text-[12px] text-slate-600" data-testid="equip-book-lore">{seen[sel] != null ? loreOf(it.id) : 'ยังไม่เคยพบชิ้นนี้ เรื่องราวของมันจะเปิดเมื่อได้ครอบครองครั้งแรก'}</div>
            <div className="px-inner p-2 text-[12px]">ดรอปจากมอนสเตอร์ทุกตัวใน{MAP_BY_ID[it.map].name}: ธรรมดา {pct(EQ_DROP.normal)} · หัวหน้า {pct(EQ_DROP.elite)} · บอส {pct(EQ_DROP.boss)} ต่อการชนะ (สุ่ม 1 ใน 12 ชิ้นของแผนที่)</div>
          </div>
        </Sheet>
      )}
    </Card>
  )
}

/** สัญญากิลด์: 3 offers a week, one active contract, progress from the kill book since it was accepted */
function ContractCard({ rpg, showToast }) {
  const f = rpg.farm, Q = rpg.npcQuests || {}
  const offers = contractOffers(Q.week || '', (Q.maps || []).map((id) => MAP_BY_ID[id]).filter(Boolean))
  const c = f.contract, got = contractProgress(c, f), taken = f.contractsTaken || {}
  const reward = (o) => [`${o.fiat} FIAT`, ...Object.entries(o.items || {}).map(([k, v]) => `${itemName(k)} ×${v}`)].join(' · ')
  return (
    <Card icon={QBoardIco} title="GUILD CONTRACT · สัญญากิลด์" testid="contract-card" right={<span className="text-[11px]">สำเร็จแล้ว {f.contractsDone || 0}</span>}>
      <Help className="mb-2">รับได้ทีละ 1 สัญญา ล่ามอนที่มีบุคลิกตามที่สัญญากำหนด จากแผนที่ไหนก็ได้ (ตัวเรืองแสงก็นับ) · รับแล้วไม่หมดอายุ มีสัญญาใหม่ทุกวันจันทร์ · บุคลิกของมอนดูได้ในสมุดภาพเมื่อล่าครบจำนวน</Help>
      {c ? (
        <div className="px-inner p-2 space-y-1.5" data-testid="contract-active">
          <div className="text-sm"><b>{c.name}</b>: ล่ามอนบุคลิก “{ARCH[c.arch]?.name}” {c.n} ตัว</div>
          <div className="h-2 bg-slate-200"><div className="h-2 bg-emerald-500" style={{ width: `${(got / c.n) * 100}%` }} /></div>
          <div className="text-[11px] text-slate-600 flex items-center gap-2 flex-wrap"><span>ได้แล้ว <b data-testid="contract-got">{got}</b>/{c.n}</span><RewardIcons r={{ fiat: c.fiat, ...(c.items || {}) }} /></div>
          <div className="flex items-center gap-0.5 flex-wrap" title={`มอนที่นับ: ${c.mons.map((id) => MON_BY_ID[id]?.name).filter(Boolean).join(', ')}`} data-testid="contract-mons">{c.mons.filter((id) => MON_BY_ID[id]).map((id) => <Portrait key={id} sprite={`mon_${id}`} size={24} />)}</div>
          <div className="flex gap-2">
            <button className={`px-btn flex-1 justify-center ${got >= c.n ? 'ready' : ''}`} disabled={got < c.n} onClick={() => { if (rpg.claimContract()) { showToast(`ส่งสัญญาแล้ว · ${reward(c)}`); rewardPop({ title: 'ส่งสัญญาสำเร็จ!', items: [{ e: '📜', v: '✓' }], sound: null }) } }} data-testid="contract-claim">{got >= c.n ? 'ส่งสัญญา ✓' : `อีก ${c.n - got} ตัว`}</button>
            <button className="px-btn px-2 text-xs" onClick={() => rpg.dropContract()} data-testid="contract-drop">ยกเลิก</button>
          </div>
        </div>
      ) : offers.length ? (
        <div className="space-y-1.5">
          {offers.map((o) => (
            <div key={o.id} className="px-inner p-2 flex items-center gap-2" data-testid={`contract-offer-${o.id.split('_').pop()}`}>
              <div className="flex-1 text-xs"><b>{o.name}</b> · ล่า “{ARCH[o.arch].name}” {o.n} ตัว<div className="flex items-center gap-1.5 flex-wrap mt-0.5"><RewardIcons r={{ fiat: o.fiat, ...(o.items || {}) }} className="text-[11px]" /><span className="inline-flex" title={`${o.mons.length} สายพันธุ์ในแผนที่ที่ไปได้`}>{o.mons.filter((id) => MON_BY_ID[id]).slice(0, 5).map((id) => <Portrait key={id} sprite={`mon_${id}`} size={18} />)}{o.mons.length > 5 && <span className="text-[10px] text-slate-500">+{o.mons.length - 5}</span>}</span></div></div>
              <button className="px-btn px-2 text-xs" disabled={!!taken[o.id]} onClick={() => rpg.acceptContract(o)}>{taken[o.id] ? 'รับแล้ว' : 'รับสัญญา'}</button>
            </div>
          ))}
        </div>
      ) : <div className="text-sm text-slate-400">ยังไม่มีสัญญาที่เหมาะกับแผนที่ที่ไปได้</div>}
    </Card>
  )
}

/** drops as bag-style slots: chance on each slot, details on hover (desktop) or tap (any screen) */
function DropGrid({ items, onItem }) {
  const [sel, setSel] = useState(0)
  const it = items[sel] || items[0]
  return (
    <div data-testid="drop-grid">
      <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(52px, 1fr))' }}>
        {items.map((x, i) => (
          <button key={x.k || x.id} type="button" onClick={() => setSel(i)} onMouseEnter={() => setSel(i)} title={`${x.name} · ${x.tag}`} aria-label={`${x.name} ${x.badge}`}
            className={`relative h-[52px] grid place-items-center border-2 ${i === sel ? 'border-slate-900 bg-amber-50' : x.glow ? 'border-slate-300 bg-indigo-50' : 'border-slate-300 bg-white'}`} data-testid={x.testid || `drop-${x.k || x.id}`}>
            {x.frame ? <TierFrame k={x.frame}>{x.icon}</TierFrame> : x.icon}
            <span className="absolute bottom-0 right-0 text-[9px] leading-none bg-slate-900/80 text-white px-0.5">{x.badge}</span>
          </button>
        ))}
      </div>
      {it && (
        <div className="px-inner p-2 mt-1.5 text-xs" data-testid="drop-detail">
          <div><b>{it.name}</b> · {it.tag}</div>
          <div className="text-slate-500 mt-0.5">{it.detail}</div>
          {onItem && it.k && <button className="underline text-[11px] mt-1" onClick={() => onItem(it.k)}>ดูว่าได้จากที่ไหนอีก</button>}
        </div>
      )}
    </div>
  )
}

/** search results: 40 at a time with a count and "show more" (W19) */
function MoreGrid({ list, render, step = 40 }) {
  const [n, setN] = useState(step)
  return (
    <div>
      <div className="grid grid-cols-5 gap-1.5">{list.slice(0, n).map(render)}</div>
      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1.5" data-testid="more-grid">
        <span>แสดง {Math.min(n, list.length)} จาก {list.length}</span>
        {n < list.length && <button className="px-btn px-2 py-0.5 text-[11px]" onClick={() => setN((x) => x + step)}>ดูเพิ่ม</button>}
      </div>
    </div>
  )
}
