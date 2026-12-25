import { usePageIn } from '../lib/pageFx'
import { thTitle } from '../lib/thTitle'
import { StatPointsCard } from '../components/PowerKit'
import { previewSfx, sfxOn } from '../lib/sfx'
import { pushTheme, musicOn } from '../lib/music'
import { Help, Chips, Info } from '../components/IconChips'
import { weekKey } from '../lib/town'
import { todayBkk } from '../lib/bkkDate'
import EffectTags from '../components/EffectTags'
import { GAME_SUBS, SUB_GROUPS, TAB_LABEL, TOWN_SUBS, resolveGameRoute, routePatch } from '../lib/gameRoutes'
import { BUILDINGS } from '../lib/town'
import { GameRail, GameBottomBar, GAME_ICON, useMq, rememberScroll, restoreScroll } from '../components/GameNav'
import { STATS, PT_MAX, ptsOf } from '../lib/combatStats'
import { contractProgress } from '../lib/contracts'
import { coreOpen, mapUnlocked } from '../lib/farm'
import { MAP_BY_ID, MAPS } from '../lib/farmData'
import { Emo, EmoText, PxIcon } from '../components/px'
import { LoreBlock, LoreButton } from '../components/Lore'
import IslandAtlas from '../components/IslandAtlas'
import { useEffect, useRef, useState } from 'react'
import { Flame, Swords, Check, Lock, Trophy, ScrollText, Sparkles, MapPin, Backpack, Users, Shield, Store, Map as MapIcon, BookOpen, Eye, Castle, Gem, Gift, ChevronUp, ChevronDown } from '../components/px'
import { ItemSprite, AssetIcon } from '../components/Logos'
import { assetLabel, amcName, fundKind, FUND_KIND_TH, ASSET_TYPES } from '../lib/portfolio'
import BattleScene from '../components/BattleScene'
import { useBattleEvents, SpriteImg, XpBar, ChestCard, sceneProps, Portrait } from '../components/RpgBits'
import { Avatar, Icon, Money, Sheet, GameSkin } from '../components/ui'
import { useProfile, useStore } from '../store'
import { useRpg, REALMS, SPECIALS } from '../lib/rpg'

/** special skills unlocked by real-life milestones */
const LIFE_SPECIALS = (rpg) => rpg.achievements.filter((a) => a.life && a.special && (a.unlockedAt || a.ready)).map((a) => SPECIALS[a.special])
import { PetTrainBox } from '../components/DrillKit'
import PetYard from '../components/PetYard'
import Forge from '../components/Forge'
import { smithBonus } from '../lib/camp'
import GameHome from '../components/play/GameHome'
import TradeDoors from '../components/play/TradeDoors'
import { powerOf as powerOfEq, POWER_PER_PT } from '../lib/equip'
import { PolicyCard, RequestsCard, RouteStrip, QuestHistory } from '../components/WeeklyKit'
import { ProjectsCard, GoldCollectCard, LegacyCard, BuildsCard } from '../components/LegacyKit'
import { SHOP, GEAR_TIERS, PET_PERK, PET_DEFAULT, petPerkOf } from '../lib/party'
import { money, compact, todayISO, shortDate, pmoney, privacyOn } from '../lib/format'
import TownTab, { Wallet, Price, TownSide, ExchangeBox, goGame } from '../components/TownTab'
import DebtDue from '../components/DebtDue'
import { LifeStatsCard } from '../components/GrowthKit'
import { MonthBossCard, MonthRecapCard, MonthEndSheet } from '../components/MonthKit'
import { HeroCard, AlbumCard, BirthdayCard, ActCard } from '../components/HeroKit'
import { getActivityView, PHASE_STYLE, PHASE_ICON } from '../lib/activities/view'
import { freeSkin } from '../lib/hero'
import ItemGrid, { DetailHead } from '../components/ItemGrid'
import { BuffsCard } from '../components/BuffsKit'
import { GameBackdrop, GameHeader, TodayHub } from '../components/GameHub'
import { SkillTree, ShadowCard, ParallelCard, HuntBattleCard, useWide, GlobalItemSheet, ItemLink, Hunt, CampSub, Bag, Workshop, ChestsAndBoard, Dex, Story, RelicsCard } from '../components/FarmKit'
import CardAlbum from '../components/CardAlbum'
import EconHistory from '../components/EconHistory'
import { AcademyCard } from '../components/ProgressionKit'
import { enhStep, enhLuck, ENH_FX } from '../lib/farm'
import { useGuide } from '../components/guideStore'
import { WorkGrid } from '../components/CampKit'
import { EquipPage, Museum, Market } from '../components/EquipKit'
import { bkNow } from '../lib/bkkDate'
import { rewardPop, motionOn } from '../lib/juice'
import { LensChip } from '../components/LangLens'

function Section({ icon: I, title, right, children }) {
  return (
    <section className="px-card p-4">
      <div className="flex items-center gap-2 mb-3">
        <I size={16} className="text-teal-600" />
        <h2 className="lq-h2 flex-1">{thTitle(title)}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}
const Bar = ({ pct, color = '#14b8a6' }) => <div className="px-xp !h-2"><div style={{ width: `${Math.max(0, Math.min(1, pct)) * 100}%`, background: color }} /></div>

const REALM_INFO = [
  "ภาพเมืองในหมอกใช้แทนช่วงที่มูลค่าสุทธิติดลบ ลานพักกับไฟประตูยังเป็นจุดเริ่มตั้งหลักของผู้เดินทาง",
  "บ้านหลังเล็กในหุบเขาเป็นภาพเมืองช่วงเริ่มต้น ถนนจากตลาดออกไปยังทุ่งทางตะวันออก",
  "ร้านค้าและกันสาดสีสันแสดงเมืองที่รองรับผู้คนได้มากขึ้น เป็นการเติบโตของเมืองเดิม",
  "กำแพงกับหอคอยเป็นภาพเมืองที่ขยายตัวและพร้อมดูแลชุมชน โดยมีฉากเปลี่ยนตามเวลา",
  "พระราชวังและยอดอาคารสีทองเป็นภาพระดับการเติบโตสูงสุดของเมือง ส่วนนักเดินทางยังออกสำรวจถิ่นต่าง ๆ บนทวีป",
]

/* gear icons: PixelLab art per slot and tier (gr_<slot><0-4> in the icon atlas) */
function GearIcon({ slot, tier = 0, size = 40 }) {
  return <PxIcon name={`gr_${slot}${Math.max(0, Math.min(4, tier))}`} size={size} />
}

const SUBS = GAME_SUBS, GAME_TAB_IDS = Object.keys(GAME_SUBS)
/** shorter tab names on phones, so every row of tabs fits on one line */
const SHORT_SUB = { 'adv.map': 'แผนที่', 'adv.log': 'บันทึก', 'market.town': 'ภาพรวม', 'market.npcs': 'NPC', 'play.weekly': 'ศึก', 'play.games': 'เกม', 'play.jobs': 'งาน', 'bag.equip': 'อุปกรณ์' }
const subCols = (n) => (n > 5 ? 3 : n)

/** phones: the debt boss as one slim bar on the quest tabs (the full scene is on เนื้อเรื่อง) */
function SlimBoss({ rpg, hit, onGo }) {
  const b = rpg.bosses.find((x) => x.active) || rpg.bosses[0]
  if (!b) return null
  const pct = Math.max(0, Math.min(1, b.hp / Math.max(1, b.maxHp)))
  return (
    <button type="button" className={`lq-slimboss ${hit ? 'hit' : ''}`} onClick={onGo} data-testid="slim-boss">
      <Portrait sprite={b.sprite} size={44} />
      <span><b>{b.name} <small>{b.accName}</small></b><i><u style={{ width: `${pct * 100}%` }} /></i><small>{hit ? 'เพิ่งโดนโจมตี! แตะดูฉากบอส' : <>เหลือ <Money value={b.hp} decimals={false} /></>}</small></span><em aria-hidden="true">›</em>
    </button>
  )
}

/** the card dragon's HP split (owner, 14 Dec 2026): this cycle's bill · new spending (next bill) · corrections outside any bill */
function BossSplit({ c }) {
  const parts = [['บิลรอบนี้', c.billDue, 'bg-rose-500'], ['รูดหลังตัดรอบ', c.newCycle, 'bg-amber-400'], ['ปรับยอดนอกบิล', c.fixes || 0, 'bg-slate-400']].filter((x) => x[1] > 0)
  const total = parts.reduce((s, x) => s + x[1], 0) || 1, minus = Math.min(0, c.fixes || 0)
  return (
    <div className="mt-1" data-testid="boss-split">
      <div className="flex h-1.5 overflow-hidden rounded-sm">{parts.map(([k, v, cl]) => <div key={k} className={cl} style={{ width: `${(v / total) * 100}%` }} />)}</div>
      <div className="flex flex-wrap gap-x-2 text-[11px] text-slate-600 mt-0.5">{parts.map(([k, v, cl]) => <span key={k} className="inline-flex items-center gap-1"><i className={`inline-block w-2 h-2 ${cl}`} />{k} <Money value={v} /></span>)}{minus < 0 && <span>ปรับยอดลด <Money value={minus} /></span>}</div>
    </div>
  )
}

/** V2: which building level stood on which day (days are always paid before a level changes) */
function TownHistory({ rpg }) {
  const log = rpg.econData?.town?.log || []
  if (!log.length) return null
  return (
    <details className="px-inner p-2 text-[12px]" data-testid="town-history">
      <summary className="font-semibold cursor-pointer">ประวัติอาคารรายวัน ({log.length})</summary>
      <Help className="my-1">รายได้ของวันที่ผ่านมาจ่ายตามระดับอาคารของวันนั้นเสมอ: ก่อนสร้าง อัปเกรด หรือรื้อ ระบบเก็บรายได้ค้างให้ก่อนอัตโนมัติ</Help>
      <ul className="space-y-0.5">{log.slice().reverse().slice(0, 20).map((e, k) => <li key={k} className="flex gap-2"><span className="num text-slate-500 w-[84px] shrink-0">{e.d}</span><span>แปลง {e.i + 1} · {BUILDINGS[e.type]?.name || e.type} {e.lv ? `ระดับ ${e.lv}` : 'รื้อแล้ว'}</span></li>)}</ul>
    </details>
  )
}

/** 🔊 sound switch in the game header (the same setting as Settings → เสียงเอฟเฟกต์) */
function MusicChip() {
  const on = useStore((s) => musicOn(s.ui)), setUi = useStore((s) => s.setUi)
  return <button type="button" onClick={() => setUi({ music: !on })} className={`px-chip ${on ? 'text-emerald-700' : 'text-slate-500'}`} title={on ? 'ปิดเพลง' : 'เปิดเพลงประกอบ'} aria-pressed={!!on} data-testid="game-music"><span className="relative inline-flex"><PxIcon name="Music" size={16} />{!on && <span className="absolute left-[-1px] right-[-1px] top-1/2 h-[2px] bg-rose-600 rotate-[-35deg]" />}</span><span className="lq-tname md:hidden">เพลง</span></button>
}
function SoundChip() {
  const on = useStore((s) => sfxOn(s.ui)), setUi = useStore((s) => s.setUi)
  return <button type="button" onClick={() => { setUi({ sfx: !on }); if (!on) previewSfx('coin') }} className={`px-chip ${on ? 'text-emerald-700' : 'text-slate-500'}`} title={on ? 'ปิดเสียง' : 'เปิดเสียงเกม'} aria-pressed={!!on} data-testid="game-sound"><span className="relative inline-flex"><PxIcon name="Volume2" size={16} />{!on && <span className="absolute left-[-1px] right-[-1px] top-1/2 h-[2px] bg-rose-600 rotate-[-35deg]" />}</span><span className="lq-tname md:hidden">เสียง</span></button>
}

export default function VaultRpg({ onAdd, go }) {
  const rpg = useRpg()
  const profile = useProfile()
  const privacy = useStore((s) => s.ui.privacy)
  const rawTab = useStore((s) => s.ui.rpgTab)
  const rpgSub = useStore((s) => s.ui.rpgSub) || {}
  const setUi = useStore((s) => s.setUi)
  const { tab, sub } = resolveGameRoute(rawTab, rpgSub) // gameRoutes.js: old ids and saved sub-tabs keep working; a new player starts at ภาพรวม
  const setSub = (k) => nav(routePatch(tab, k, rpgSub))
  const { events, consume } = useBattleEvents(rpg)
  const [preview, setPreview] = useState(null)
  // V2 ch.14: category changes go into the browser history (back walks back through them) and keep each category's scroll
  const nav = (patch) => {
    const st = useStore.getState().ui, cur = resolveGameRoute(st.rpgTab, st.rpgSub || {}), next = resolveGameRoute(patch.rpgTab, patch.rpgSub)
    if (cur.tab === next.tab && cur.sub === next.sub) return
    rememberScroll(cur.tab); setUi(patch)
    try { history.pushState({ game: next }, '', location.hash || '#vault') } catch { /* ignore */ }
    if (cur.tab !== next.tab) restoreScroll(next.tab)
  }
  const setTab = (t) => nav(routePatch(t, null, rpgSub))
  useEffect(() => {
    const onPop = (e) => { const g = e.state?.game; if (!g || !GAME_SUBS[g.tab]) return; const st = useStore.getState().ui; rememberScroll(resolveGameRoute(st.rpgTab, st.rpgSub || {}).tab); setUi({ rpgTab: g.tab, rpgSub: { ...(st.rpgSub || {}), [g.tab]: g.sub } }); restoreScroll(g.tab) }
    window.addEventListener('popstate', onPop); return () => window.removeEventListener('popstate', onPop)
  }, []) // eslint-disable-line
  // the current history entry always remembers the route on screen (also once the saved route has loaded)
  useEffect(() => { try { const g = history.state?.game; if (!g || g.tab !== tab || g.sub !== sub) history.replaceState({ ...(history.state || {}), game: { tab, sub } }, '', location.hash || '#vault') } catch { /* ignore */ } }, [tab, sub])
  // background music for the game screen (boards push their own on top)
  useEffect(() => pushTheme(tab === 'market' ? 'town' : 'field'), [tab])
  const md = useMq('(min-width: 768px)'), xl = useMq('(min-width: 1200px)')
  const dots = { market: SHOP.some((i) => !rpg.owned[i.id] && rpg.afford(rpg.shopPrice(i))) || rpg.collectReady, quests: rpg.quests.some((q) => q.claimable) || rpg.chests.length > 0, adv: !!rpg.farm.away }
  const subDots = { 'quests.daily': rpg.chests.length > 0, 'market.shop': dots.market, 'adv.hunt': !!rpg.farm.away, 'market.town': rpg.collectReady }
  const townView = tab === 'market' && TOWN_SUBS.includes(sub) ? (sub === 'town' ? 'over' : sub) : null
  const wide = useWide()
  const showGuide = useGuide((g) => g.show)
  // two columns only where the scene is what he looks at; every other page gets the whole width (owner 25 Dec 2026: PC first-class)
  const quiet = !preview && ((tab === 'quests' && sub !== 'story') || (tab === 'adv' && sub !== 'hunt' && sub !== 'camp'))
  const side = preview != null || (tab === 'quests' && sub === 'story') || (tab === 'adv' && (sub === 'hunt' || sub === 'camp')) || (townView === 'over' && wide)

  // theme ก: on every tab / sub-tab switch the visible panels deal in one after another (motion setting decides)
  const stage = useRef(null)
  usePageIn(stage, `${tab}.${sub}`, GAME_TAB_IDS.indexOf(tab) * 100 + (SUBS[tab] || []).findIndex(([k]) => k === sub), ':scope > :not(nav)')
  useEffect(() => {
    const el = stage.current, m = motionOn(); if (!el || !m.full || !el.animate) return
    const all = [...el.querySelectorAll('section, .px-card, .lq-panel, .lq-tile, .lq-stage, .lq-subs, [data-testid=game-where]')]
    const top = all.filter((x) => !x.closest('nav, .ui-nav') && !all.some((y) => y !== x && y.contains(x)) && x.getBoundingClientRect().top < innerHeight).slice(0, 12)
    top.forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateY(18px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 320 / m.speed, delay: (i * 45) / m.speed, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'backwards' }))
  }, [tab, sub])

  // phone and tablet: the page title and its tabs come first on every page, the scene under them, so nothing jumps between tabs
  const head = <>
    <div className="lq-where" data-testid="game-where">{(() => { const I = GAME_ICON[tab]; return <I size={22} /> })()} {TAB_LABEL[tab]}</div>
    {SUBS[tab]?.length > 1 && (
      <div className="lq-subs" role="tablist" data-testid={`rpg-subs-${tab}`} data-n={SUBS[tab].length}>
        {(SUB_GROUPS[tab] || [[null, SUBS[tab].map(([k]) => k)]]).map(([g, ks]) => <div key={g || 'all'} className="lq-subrow" style={{ '--n': subCols(ks.length) }}>{g && <span className="lq-subname">{g}</span>}{SUBS[tab].filter(([k]) => ks.includes(k)).map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={sub === k} onClick={() => setSub(k)} className={`px-tab ${sub === k ? 'on' : ''}`} data-testid={`rpg-sub-${tab}-${k}`} aria-label={label}>{md ? label : SHORT_SUB[`${tab}.${k}`] || label}{subDots[`${tab}.${k}`] && <span className="dot" />}</button>)}</div>)}
      </div>)}
  </>

  return (
    <GameSkin.Provider value={true}><div className="space-y-4 game-read lq" data-tab={tab}>
      <GameBackdrop />
      <GameHeader rpg={rpg} tools={<>
        {rpg.cheatOn && <span className="px-chip text-rose-600" title="เปิดสูตรโกงไว้ในตั้งค่า → เกม" data-testid="cheat-badge">ใช้สูตรอยู่</span>}
        <button type="button" onClick={() => showGuide()} className="px-chip" title="ตำราเกม: วิธีเล่นและค่าต่าง ๆ" data-testid="guide-btn"><PxIcon name="BookOpen" size={16} /> <span className="lq-tname">ตำรา</span></button>
        <LensChip /><SoundChip /><MusicChip />
        {rpg.streak > 0 && <div className="px-chip text-orange-600" title="วันติดต่อกัน"><Flame size={14} /> {rpg.streak}</div>}
      </>} />

      {!md && <GameBottomBar tab={tab} onTab={setTab} dots={dots} go={go} />}
      <div ref={stage} className="md:flex gap-4 items-start" data-testid="game-stage">
      {md && <GameRail tab={tab} onTab={setTab} dots={dots} wide={xl} />}
      {tab === 'status' ? <div className="flex-1 min-w-0 space-y-4"><MonthEndSheet rpg={rpg} /><GlobalItemSheet rpg={rpg} /><TodayHub rpg={rpg} onAdd={onAdd} buffs={<BuffsCard rpg={rpg} />} /></div> : (
      <div className={`grid gap-4 items-start flex-1 min-w-0 ${side ? (townView && wide ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : 'lg:grid-cols-[1.25fr_1fr]') : 'grid-cols-[minmax(0,1fr)]'}`}>
        <div className="space-y-3 min-w-0 lg:col-span-full">{head}{quiet && tab === 'quests' && <SlimBoss rpg={rpg} hit={events.length > 0} onGo={() => setSub('story')} />}</div>
        {side && (
        <div className={`space-y-4 min-w-0 ${townView && wide ? 'lg:order-last' : tab === 'adv' && wide ? '' : 'lg:sticky lg:top-4'}`}>
          {/* theme ก: the left column only where it adds something (hunt, camp, quests' boss, town, a realm preview); profile and chest live in the header and on วันนี้ */}
          {preview != null || tab === 'quests' ? (
            <section className="px-card overflow-hidden" data-testid="boss-scene">
              <BattleScene big {...sceneProps(rpg)} events={events} onConsumed={consume}
                previewTier={preview} previewName={preview != null ? REALMS[preview].name : ''}
                onChest={() => setTab('status')} />
              {preview != null && (
                <button onClick={() => setPreview(null)} className="w-full py-2 text-sm font-semibold bg-amber-100 text-amber-800 flex items-center justify-center gap-1.5"><Eye size={15} /> กำลังดูตัวอย่าง “{REALMS[preview].name}” · แตะเพื่อกลับดินแดนจริง</button>
              )}
            </section>
          ) : tab === 'adv' && sub === 'hunt' ? (wide ? <HuntBattleCard rpg={rpg} /> : null) : wide && !townView ? <HuntBattleCard rpg={rpg} sceneOnly /> : null}
          {tab === 'adv' && sub === 'camp' && wide && preview == null && <WorkGrid rpg={rpg} />}
          {events.length > 0 && tab !== 'quests' && preview == null && (
            <button onClick={() => setUi(routePatch('quests', 'story', rpgSub))} className="w-full px-inner py-1.5 text-xs font-semibold text-rose-700 flex items-center justify-center gap-1.5 hover:bg-rose-50" data-testid="boss-hit-go"><Swords size={14} /> บอสหนี้โดนโจมตีจากการจ่ายหนี้จริง · แตะเพื่อไปดู</button>
          )}
          {townView && wide && <><TownSide rpg={rpg} /><PolicyCard rpg={rpg} /></>}
        </div>
        )}

        <div className="space-y-4 min-w-0">
          {/* V2 ch.14: the category menu is the rail (PC/tablet) or the bottom bar (phone); this heading says where you are */}
          <MonthEndSheet rpg={rpg} />
          <GlobalItemSheet rpg={rpg} />
          {townView && <div className={townView === 'over' ? 'space-y-4' : 'lq-cols space-y-4'}><TownTab rpg={rpg} view={townView} />
          {townView === 'buildings' && <ProjectsCard rpg={rpg} />}
          {townView === 'buildings' && <TownHistory rpg={rpg} />}
          {townView === 'over' && !wide && <PolicyCard rpg={rpg} />}</div>}
          {tab === 'adv' && <div className="space-y-3" data-testid="farm-tab">
            {sub === 'hunt' && <Hunt rpg={rpg} route={<RouteStrip rpg={rpg} />} />}
            {sub === 'camp' && <CampSub rpg={rpg} />}
            {sub === 'map' && <MapTab rpg={rpg} privacy={privacy} onPreview={(t) => { setPreview(t === rpg.realm.tier ? null : t); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />}
            {sub === 'log' && <AdventureLog rpg={rpg} />}
          </div>}
          {tab === 'play' && <GameHome rpg={rpg} />}
          {tab === 'bag' && <>
            {sub === 'items' && <div className="space-y-3"><RequestsCard rpg={rpg} /><Bag rpg={rpg} /></div>}
          </>}
          {tab === 'party' && <>
            {sub === 'members' && <div className="lq-cols"><PartyTab rpg={rpg} /></div>}
            {sub === 'identity' && <div className="lq-cols"><StatusTab rpg={rpg} go={go} view="identity" /></div>}
            {sub === 'skills' && <div className="lq-cols"><SkillsTab rpg={rpg} /></div>}
            {sub === 'gear' && <GearTab rpg={rpg} />}
            {sub === 'shadows' && <ShadowCard rpg={rpg} />}
            {sub === 'pets' && <div className="space-y-3">{rpg.growth?.pet && <PetCard rpg={rpg} />}<ShopTab rpg={rpg} only="pet" ownedOnly /><button type="button" className="px-inner w-full p-3 text-sm text-left" onClick={() => goGame('market', 'shop')} data-testid="pets-shop-link">อยากได้ตัวใหม่ ซื้อที่ <b>เมือง › ร้านค้า</b></button></div>}
          </>}
          {tab === 'market' && <>
            {sub === 'shop' && <ShopTab rpg={rpg} />}
            {sub === 'craft' && <><TradeDoors rpg={rpg} ids={['bench', 'craft']} /><Workshop rpg={rpg} /></>}
            {sub === 'stall' && <><TradeDoors rpg={rpg} ids={['merchant', 'shop']} /><Market rpg={rpg} /></>}
            {sub === 'exchange' && <ExchangeBox rpg={rpg} />}
            {sub === 'economy' && <StatusTab rpg={rpg} go={go} view="economy" />}
          </>}
          {tab === 'quests' && <>
            {sub === 'daily' && <div className="lq-cols space-y-4"><ChestsAndBoard rpg={rpg} part="chests" /><QuestsTab rpg={rpg} onAdd={onAdd} view="daily" /></div>}
            {sub === 'weekly' && <div className="lq-cols space-y-4"><QuestsTab rpg={rpg} onAdd={onAdd} view="weekly" /><ChestsAndBoard rpg={rpg} part="board" /><QuestHistory rpg={rpg} /></div>}
            {sub === 'monthly' && <div className="lq-cols"><QuestsTab rpg={rpg} onAdd={onAdd} view="monthly" /></div>}
            {sub === 'story' && <QuestsTab rpg={rpg} onAdd={onAdd} view="story" />}
          </>}
          {tab === 'collection' && <>
            {sub === 'dex' && <Dex rpg={rpg} />}
            {sub === 'cards' && <CardAlbum rpg={rpg} />}
            {sub === 'museum' && <Museum rpg={rpg} />}
            {sub === 'appearance' && <ShopTab rpg={rpg} only="skin" ownedOnly />}
            {sub === 'achievements' && <div className="space-y-3"><StatusTab rpg={rpg} go={go} view="achievements" /><GoldCollectCard rpg={rpg} /></div>}
            {sub === 'story' && <div className="space-y-4"><Story rpg={rpg} /><AlbumCard rpg={rpg} /></div>}
          </>}
        </div>
      </div>
      )}
      </div>
    </div></GameSkin.Provider>
  )
}

/* ---------------- adventure log ---------------- */
const WHO_SPRITE = { knight: 'hero', healer: 'healer', mage: 'mage', ranger: 'ranger', boss: 'dragon' }
function dayTitle(d) {
  const t = todayISO()
  const y = bkNow(); y.setDate(y.getDate() - 1)
  const ys = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`
  return d === t ? 'วันนี้' : d === ys ? 'เมื่อวาน' : shortDate(d)
}
function AdventureLog({ rpg }) {
  return <div className="lq-cols space-y-4"><MonthRecapCard rpg={rpg} /><DayLog rpg={rpg} /></div>
}
/** totals of FIAT and XP written in the log lines of one day */
function dayTotals(items) {
  let fiat = 0, xp = 0
  for (const e of items) for (const m of String(e.amount || '').matchAll(/([+\-−]?)\s*([\d,]+)\s*(FIAT|XP)/g)) {
    const v = +m[2].replace(/,/g, '') * (m[1] === '-' || m[1] === '−' ? -1 : 1)
    if (m[3] === 'FIAT') fiat += v; else xp += v
  }
  return { fiat, xp }
}
function LogLine({ e, rpg }) {
  return (
    <div className="flex gap-2 items-start">
      <div className={`w-7 h-7 grid place-items-center shrink-0 border-2 border-slate-800 ${e.tone === 'bad' ? 'bg-rose-50' : e.tone === 'gold' ? 'bg-amber-50' : 'bg-teal-50'}`}>
        {e.who === 'pet' ? <Portrait sprite={rpg.pet.sprite} size={22} /> : WHO_SPRITE[e.who] === 'dragon' ? <Emo e={e.icon} size={18} /> : <Portrait sprite={WHO_SPRITE[e.who]} size={24} hue={e.who === 'knight' ? rpg.skin?.hue : 0} />}
      </div>
      <div className="flex-1 min-w-0 text-[13px] leading-snug pt-0.5"><span className="mr-1"><Emo e={e.icon} size={14} /></span>{e.text}</div>
      {e.amount && <span className={`text-[11px] font-semibold num shrink-0 pt-1 ${e.tone === 'bad' ? 'text-rose-600' : e.tone === 'gold' ? 'text-amber-600' : 'text-emerald-700'}`}>{e.amount}</span>}
    </div>
  )
}
/** one day: a single summary line; tap it to read every line of that day */
function DayCard({ d, rpg, first }) {
  const [open, setOpen] = useState(false), [more, setMore] = useState(false)
  const { fiat, xp } = dayTotals(d.items), icons = [...new Set(d.items.map((e) => e.icon))].slice(0, 7)
  const shown = open ? (more ? d.items : d.items.slice(0, 8)) : first ? d.items.slice(0, 3) : []
  return (
    <section className="px-card p-3" data-testid="log-day">
      <button type="button" onClick={() => setOpen(!open)} className="w-full text-left" aria-expanded={open} data-testid="log-day-head">
        <div className="flex items-baseline gap-2">
          <h3 className="font-bold">{dayTitle(d.day)}</h3>
          <span className="text-xs text-slate-400 flex-1">{shortDate(d.day)}</span>
          {(d.out > 0 || d.inc > 0) && <span className="text-[11px] text-slate-500">{d.out > 0 && <>จ่าย <Money value={d.out} decimals={false} /></>}{d.inc > 0 && <> · รับ <Money value={d.inc} decimals={false} className="text-emerald-600" /></>}</span>}
        </div>
        <div className="flex items-center gap-1.5 mt-1 text-[11px]">
          <span className="flex gap-0.5 flex-1 min-w-0 overflow-hidden">{icons.map((ic) => <Emo key={ic} e={ic} size={16} />)}</span>
          <span className="text-slate-500 shrink-0">{d.items.length} เหตุการณ์</span>
          {fiat !== 0 && <b className={`num shrink-0 ${fiat < 0 ? 'text-rose-600' : 'text-amber-600'}`}>{fiat > 0 ? '+' : ''}{fiat.toLocaleString()} FIAT</b>}
          {xp > 0 && <b className="num shrink-0 text-emerald-700">+{xp.toLocaleString()} XP</b>}
          <span className="shrink-0 text-slate-400" aria-hidden="true">{open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
        </div>
      </button>
      {shown.length > 0 && <div className="space-y-1.5 mt-2.5 pt-2 border-t border-slate-200">{shown.map((e, i) => <LogLine key={i} e={e} rpg={rpg} />)}</div>}
      {!open && first && d.items.length > 3 && <button className="text-[11px] text-slate-500 mt-1.5" onClick={() => setOpen(true)}>แตะเพื่อดูอีก {d.items.length - 3} รายการ</button>}
      {open && !more && d.items.length > 8 && <button className="px-btn w-full justify-center text-[11px] mt-2" onClick={() => setMore(true)}>ดูทั้งหมด {d.items.length} รายการ</button>}
    </section>
  )
}
function DayLog({ rpg }) {
  const [n, setN] = useState(7)
  if (!rpg.log.length) return <Section icon={BookOpen} title="ADVENTURE LOG"><div className="text-sm text-slate-500">ยังไม่มีเรื่องราว — นำเข้าสลิปหรือบันทึกรายการแรก แล้วปาร์ตี้จะเริ่มออกผจญภัย</div></Section>
  return (
    <div className="space-y-2" data-testid="adventure-log">
      {rpg.log.slice(0, n).map((d, i) => <DayCard key={d.day} d={d} rpg={rpg} first={i === 0} />)}
      {rpg.log.length > n && <button onClick={() => setN(n + 7)} className="px-btn w-full justify-center text-sm">ย้อนดูวันก่อนหน้า</button>}
      <Help className="px-1">ทุกบรรทัดมาจากรายการเงินจริงของคุณ: ชำระหนี้ = ฟันบอส · รูดบัตร = มังกรดอกเบี้ยฟื้นเลือดทันที · บิลเลยกำหนด = มังกรคลั่ง · กันเงินจ่ายหนี้ = โล่ · ส่งเงินลงทุน = เวทไฟ · บันทึกรายการ = ลาดตระเวน</Help>
    </div>
  )
}

/* ---------------- party ---------------- */
function PartyTab({ rpg }) {
  return (
    <div className="space-y-3">
      <PartyGrid rpg={rpg} />
      <StatPointsCard rpg={rpg} setFarm={rpg.setFarm} weekKey={weekKey} />
      <ParallelCard rpg={rpg} />
      <Help className="px-1">สมาชิกที่เข้าร่วมแล้วจะยืนอยู่ในฉากและช่วยกันสู้ แตะตัวละครในฉากเพื่อให้พูดได้</Help>
    </div>
  )
}

/** pet: perk up front; tap a stage to read that stage's story in place; one button for the pet's own story */
function PetCard({ rpg }) {
  const st = rpg.growth.pet.stage
  const [v, setV] = useState(st)
  return (
    <section className="px-card p-3.5" data-testid="growth-pet">
      <div className="flex items-start gap-3">
        <div className="w-14 h-14 grid place-items-center border-2 border-slate-800 bg-amber-50 shrink-0"><Portrait sprite={rpg.pet.sprite} size={[30, 38, 48][st - 1]} /></div>
        <div className="flex-1 min-w-0 text-sm">
          <div className="flex items-center gap-1.5"><b>{rpg.pet.name}</b> <span className="px-font text-[8px] text-amber-600">{'★'.repeat(st)}{'☆'.repeat(3 - st)}</span>
            <span className="ml-auto"><LoreButton category="pets" id={rpg.pet.id} title={rpg.pet.name} art={<Portrait sprite={rpg.pet.sprite} size={56} />} icon /></span></div>
          <EffectTags hunt look className="!mb-1 mt-1" />
          {rpg.petPerk?.text && <div className="text-[11px] font-semibold text-emerald-700" data-testid="pet-perk"><PxIcon name="Swords" size={11} /> ช่วยล่า ({['ร่าง 1', 'ร่าง 2 ×1.5', 'ร่าง 3 ×2'][st - 1]}): {rpg.petPerk.text}</div>}
          <div className="text-[11px] text-slate-500">โตตามความสม่ำเสมอ: ทำนิสัยมาแล้ว {rpg.growth.pet.days} วัน{rpg.growth.pet.nextAt ? ` · โตขั้นถัดไปที่ ${rpg.growth.pet.nextAt} วัน` : ' · โตเต็มวัยแล้ว'}</div>
        </div>
      </div>
      <PetYard rpg={rpg} />
      <div className="flex gap-1.5 mt-2" role="tablist" aria-label="ร่างของสัตว์เลี้ยง">{[1, 2, 3].map((n) => (
        <button key={n} type="button" role="tab" aria-selected={v === n} onClick={() => setV(n)} data-testid={`pet-stage-${n}`}
          className={`px-inner p-1 flex-1 flex items-center gap-1 justify-center text-[10px] ${v === n ? 'ring-2 ring-amber-400 bg-amber-50 font-bold' : ''}`}>
          <Portrait sprite={`${rpg.pet.sprite}_${n}`} size={28} dim={n > st} />{n > st ? <Lock size={10} /> : n === st ? 'ตอนนี้' : `ร่าง ${n}`}</button>))}</div>
      <div className="text-[11px] mt-1.5" data-testid="pet-stage-perk">ร่าง {v}: <b className={v > st ? 'text-slate-500' : 'text-emerald-700'}>{petPerkOf(rpg.pet.id, v).text}</b>{v > st && <span className="text-slate-400"> · ยังไม่ถึง</span>}</div>
      <PetTrainBox rpg={rpg} />
      <PetTable rpg={rpg} />
      <LoreBlock key={v} category="petStages" id={`${rpg.pet.id}:${v}`} title={v === st ? 'เรื่องของร่างปัจจุบัน' : `เรื่องของร่าง ${v}${v > st ? ' (ยังไม่ถึง)' : ''}`} />
    </section>
  )
}

/** every pet × stage, so the choice is visible without the shop */
function PetTable({ rpg }) {
  const [open, setOpen] = useState(false)
  const pets = [PET_DEFAULT, ...SHOP.filter((x) => x.type === 'pet')]
  return <>
    <button type="button" className="px-more mt-1.5" onClick={() => setOpen(true)} data-testid="pet-table-open">ดูความสามารถสัตว์ทุกตัว</button>
    {open && <Sheet open onClose={() => setOpen(false)} title="สัตว์เลี้ยงช่วยล่า">
      <Help className="mb-2">พาได้ทีละตัว · โตตามจำนวนวันที่ทำนิสัยอะไรก็ได้: ร่าง 2 ที่ 30 วัน ร่าง 3 ที่ 100 วัน (ร่างนับรวมทุกตัว เปลี่ยนตัวแล้วไม่ต้องเริ่มใหม่)</Help>
      <table className="w-full text-[11px]" data-testid="pet-table"><thead><tr className="text-left text-slate-500"><th className="py-1">สัตว์</th><th>ร่าง 1</th><th>ร่าง 2</th><th>ร่าง 3</th></tr></thead>
        <tbody>{pets.map((p) => { const on = p.id === rpg.pet.id, has = p.id === 'pet_fox' || rpg.owned?.[p.id]; return (
          <tr key={p.id} className={`border-t border-slate-200 ${on ? 'bg-amber-50 font-semibold' : ''}`}>
            <td className="py-1 pr-1"><span className="inline-flex items-center gap-1"><Portrait sprite={p.sprite} size={22} dim={!has} />{p.name}{on && ' ✓'}</span></td>
            {[1, 2, 3].map((n) => <td key={n} className={n === rpg.growth.pet.stage && on ? 'text-emerald-700' : ''}>{PET_PERK[p.id].what(petPerkOf(p.id, n).value)}</td>)}
          </tr>) })}</tbody></table>
    </Sheet>}
  </>
}

/** party members as compact tiles; tap one for the full card (skills, next level) */
function PartyGrid({ rpg }) {
  const [sel, setSel] = useState(null)
  const m = sel && rpg.party.find((x) => x.id === sel)
  return (
    <section className="px-card p-3" data-testid="party-grid">
      <div className="grid grid-cols-2 gap-2">
        {rpg.party.map((x) => (
          <button key={x.id} onClick={() => setSel(x.id)} className={`px-inner p-2 flex items-center gap-2 text-left ${x.joined ? '' : 'opacity-60'}`} data-testid={`party-${x.id}`}>
            <div className="w-12 h-12 grid place-items-center shrink-0 border-2 border-slate-800" style={{ background: x.joined ? `${x.color}18` : '#f1f5f9' }}><Portrait sprite={x.sprite} size={44} dim={!x.joined} hue={x.id === 'knight' ? rpg.skin?.hue : 0} /></div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1"><b className="text-sm truncate">{x.name}</b>{x.joined ? <span className="ml-auto px-font text-[8px] px-1 py-0.5 bg-slate-900 text-white shrink-0">LV.{x.lv}</span> : <Lock size={12} className="ml-auto shrink-0" />}</div>
              <div className="text-[10px] text-slate-500 truncate">{x.role}</div>
              {x.joined ? <div className="mt-1"><Bar pct={x.pct} color={x.color} /><div className="text-[9px] text-slate-500 truncate" data-testid={`party-exp-${x.id}`}>{x.need ? `EXP ${Math.round(x.into).toLocaleString()}/${Math.round(x.need).toLocaleString()}` : x.nextText}</div></div> : <div className="text-[10px] text-amber-700 truncate">ยังไม่เข้าร่วม</div>}
            </div>
          </button>
        ))}
      </div>
      {m && (
        <Sheet open onClose={() => setSel(null)} title={`${m.name} · ${m.role}`}>
          <div className="space-y-2 text-xs" data-testid="party-sheet">
            <DetailHead art={<Portrait sprite={m.sprite} size={72} dim={!m.joined} hue={m.id === 'knight' ? rpg.skin?.hue : 0} />} lines={[<span key="a">ดูแลเรื่อง: <b>{m.area}</b></span>, m.joined && <span key="l">เลเวล {m.lv}</span>]} />
            {m.joined ? <><Bar pct={m.pct} color={m.color} /><div className="text-slate-600">เลเวลถัดไป: {m.nextText}</div><MemberBreakdown rpg={rpg} m={m} /></>
              : <div className="text-amber-700 bg-amber-50 px-2 py-1.5 flex items-start gap-1.5"><Lock size={13} className="shrink-0 mt-0.5" /> จะเข้าร่วมเมื่อ: {m.join}</div>}
            <div className="flex flex-wrap gap-1.5">
              {rpg.skills.filter((k) => k.member === m.id).map((k) => <span key={k.id} className={`text-[11px] px-2 py-1 border ${k.unlocked ? 'border-slate-800 bg-white' : 'border-slate-200 text-slate-400'}`}><Emo k={`sk_${k.id}`} e={k.icon} size={16} /> {k.name}{!k.unlocked && ` · ${k.lockText}`}</span>)}
            </div>
            <LoreBlock category="party" id={m.id} />
          </div>
        </Sheet>
      )}
    </section>
  )
}


/** W16: where a member's growth and power share come from (life vs combat kept apart) */
function MemberBreakdown({ rpg, m }) {
  const bag = Object.fromEntries((rpg.eq?.bag || []).map((x) => [x.u, x]))
  const eqPts = Object.values(rpg.eq?.worn?.[m.id] || {}).reduce((t, u) => t + (bag[u] ? powerOfEq(bag[u]) : 0), 0)
  const pts = rpg.farm?.statPts?.[m.id] || {}, spent = Object.values(pts).reduce((t, v) => t + v, 0)
  return (
    <div className="px-inner p-2 space-y-0.5 text-[11px]" data-testid="member-breakdown">
      <div><b>เติบโตจาก:</b> {m.id === 'knight' ? 'ชีวิตจริงสำหรับเลเวลทีม (บันทึกเงิน นิสัย อ่านหนังสือ ภาษา ฯลฯ) และ EXP จากการล่าสำหรับเลเวลต่อสู้ของฮีโร่' : 'EXP จากการล่า: ทุกชัยชนะที่ทีมได้ สมาชิกที่ร่วมทีมได้ EXP เต็มจำนวน'}</div>
      <div><b>ช่วยพลังทีม (ต่อสู้):</b> สมาชิก +6 แต้มพื้นฐาน · อุปกรณ์ที่สวม {eqPts} แต้ม (≈ พลัง +{(eqPts * POWER_PER_PT).toFixed(2)}%) · แต้มค่าสถานะที่ลงเอง {spent}</div>
      <div className="text-slate-500">ดูพลังทั้งหมดแยกตามแหล่งได้ที่ปุ่ม “พลังทีม” ในหน้าออกล่า</div>
    </div>
  )
}

/* ---------------- gear ---------------- */
function GearTab({ rpg }) {
  const [sub, setSub] = useState('equip')
  return (
    <div className="space-y-3">
      <div className="flex gap-1 flex-wrap">{[['equip', 'ชุดอุปกรณ์'], ['life', 'ตราชีวิต & ตีบวก'], ['relic', 'ของติดตัว']].map(([k, l]) => <button key={k} onClick={() => setSub(k)} className={`px-tab !text-[11px] ${sub === k ? 'on' : ''}`} data-testid={`gear-sub-${k}`}>{l}</button>)}</div>
      {sub === 'equip' && <EquipPage rpg={rpg} />}
      {sub === 'life' && <>
      <HeroCard rpg={rpg} />
      <GearList rpg={rpg} />
      <Help className="px-1">ชุดของคุณขึ้นตามยศ ส่วนตราชีวิตแต่ละชิ้นขึ้นตามชีวิตจริง</Help>
      </>}
      {sub === 'relic' && <RelicsCard rpg={rpg} />}
    </div>
  )
}

/** the 5 gear pieces in one card: tier from real life + enhance level; tap a row for progress and enhancing */
function GearList({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const [sel, setSel] = useState(null)
  const bag = rpg.farm.bag || {}, enh = rpg.farm.enh || {}
  const g = sel && rpg.gear.find((x) => x.slot === sel)
  const n = g ? enh[g.slot] || 0 : 0, luck = g ? enhLuck(rpg.farm, g.slot) : 0, st = g && enhStep(n, luck), smith = smithBonus(rpg.farm.life), [forge, setForge] = useState(false)
  return (
    <Section icon={Gem} title="LIFE GEAR · ตราชีวิตและตีบวก" right={<ItemLink k="mcrystal" className="text-[11px]">คริสตัลเวท <b>{bag.mcrystal || 0}</b></ItemLink>}>
      <Help className="mb-2">ขั้นมาจากชีวิตจริง: อาวุธ = จ่ายหนี้ · เสื้อคลุม = เงินสำรอง · รองเท้า = ออกกำลังกาย · กระเป๋า = ความรู้ · แหวน = เงินที่ส่งเข้าลงทุน · +ตีบวก มาจากการล่า · แตะเพื่อดูรายละเอียดและตีบวก</Help>
      <div className="space-y-1.5" data-testid="enhance">
        {rpg.gear.map((x) => {
          const e = enh[x.slot] || 0
          return (
            <button key={x.slot} onClick={() => setSel(x.slot)} className="w-full px-inner p-2 flex items-center gap-2 text-left" data-testid={`enh-${x.slot}`}>
              <div className="relative shrink-0"><GearIcon slot={x.slot} tier={x.tier} size={32} />{e >= 7 && <span className="absolute -inset-1 rounded-full animate-pulse" style={{ boxShadow: '0 0 10px 2px rgba(250,204,21,.7)' }} />}</div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold truncate">{x.name} <span className="text-amber-600">+{e}</span> <span className="text-[10px] font-normal" style={{ color: x.color }}>· {x.tierName}</span></div>
                <div className="flex gap-0.5 mt-1">{GEAR_TIERS.map((t, i) => <div key={i} className="flex-1 h-1.5" style={{ background: i <= x.tier ? t.color : i === x.tier + 1 ? `linear-gradient(90deg, ${t.color} ${Math.round((x.pct || 0) * 100)}%, #e2e8f0 0)` : '#e2e8f0' }} />)}</div>
              </div>
            </button>
          )
        })}
      </div>
      {g && (
        <Sheet open onClose={() => setSel(null)} title={`${g.name} +${n}`}>
          <div className="space-y-2.5 text-xs" data-testid="gear-sheet">
            <DetailHead art={<GearIcon slot={g.slot} tier={g.tier} size={64} />} lines={[`${g.label} · ขั้น ${g.tierName}`, <span key="v">{g.how}: <b>{g.valueText}</b></span>]} />
            <div className="flex gap-1">{GEAR_TIERS.map((t, i) => <div key={i} className="flex-1 h-2" style={{ background: i <= g.tier ? t.color : '#e2e8f0' }} title={t.name} />)}</div>
            {g.nextName ? <><Bar pct={g.pct} color={GEAR_TIERS[g.tier + 1].color} /><div className="text-slate-600">ขั้นถัดไป “{g.nextName}”: {g.toNext}</div></> : <div className="text-amber-700">ขั้นสูงสุดแล้ว!</div>}
            <div className="px-inner p-2 space-y-1">
              <b>ตีบวก +{n}</b> · {ENH_FX[g.slot]} +{n}%
              <div className="text-slate-600">{st ? `ต่อไป +${n + 1}: โอกาส ${Math.round(Math.min(1, st.p + smith) * 100)}%${luck ? ` (แรงสะสม +${luck * 5}%)` : ''} · คริสตัล ${st.c} · ${st.fiat} FIAT${st.down ? ' · พลาดลด 1 ขั้น' : ''}` : 'ตีบวกสูงสุดแล้ว'}</div>
              <Chips size={11} items={[{ e: '🛡', v: 'ไม่แตก', tip: 'ตีบวกพลาดไม่มีแตก', tone: 'gain' }, { e: '⚠', v: '+5↓1', tip: 'ตั้งแต่ +5 ถ้าพลาดจะลด 1 ขั้น', tone: 'warn' }]} />
              {st && <button className={`px-btn w-full justify-center ${(bag.mcrystal || 0) >= st.c && rpg.fiat >= st.fiat ? 'ready' : ''}`} disabled={(bag.mcrystal || 0) < st.c || rpg.fiat < st.fiat} onClick={() => setForge(true)} data-testid="enh-go">{(bag.mcrystal || 0) < st.c ? `คริสตัลไม่พอ (มี ${bag.mcrystal || 0}/${st.c})` : rpg.fiat < st.fiat ? `FIAT ไม่พอ (ขาด ${st.fiat - rpg.fiat})` : `ตีบวกเป็น +${n + 1} ✓`}</button>}
            </div>
            {forge && st && <Forge key={g.slot} art={<GearIcon slot={g.slot} tier={g.tier} size={96} />} title={`ตีบวก ${g.name}`} goal={<>+{n} → <b>+{n + 1}</b> · {ENH_FX[g.slot]} +{n + 1}%</>} p={st.p + smith} luck={luck} cost={`คริสตัล ${st.c} + ${st.fiat} FIAT`} can={(bag.mcrystal || 0) >= st.c && rpg.fiat >= st.fiat} onClose={() => setForge(false)}
              onTry={(pts) => { const r = rpg.enhance(g.slot, pts); return r && { ok: r.ok, more: r.to < 10, text: r.ok ? `${g.name} เป็น +${r.to} แล้ว` : r.to < r.from ? `ลดเหลือ +${r.to}` : 'ของยังอยู่ครบ' } }} />}
            <GearTiers g={g} />
          </div>
        </Sheet>
      )}
    </Section>
  )
}

/** the 5 tiers of one gear piece as pictures; tap one to see how it is earned and its story, all in one place */
function GearTiers({ g }) {
  const [v, setV] = useState(g.tier)
  const th = g.th[v], fmtTh = g.unit === 'money' ? pmoney(th, { decimals: false }) : g.unit === 'months' ? `${th} เดือน` : g.unit === 'days' ? `${th} วัน` : `${th} คะแนน`
  return (
    <div className="space-y-1.5" data-testid="gear-tiers">
      <div className="text-[11px] font-bold">ทุกขั้นของ{g.label} · แตะรูปเพื่อดู</div>
      <div className="grid grid-cols-5 gap-1">{GEAR_TIERS.map((t, i) => (
        <button key={i} type="button" onClick={() => setV(i)} aria-pressed={v === i} data-testid={`gear-tier-${i}`}
          className={`px-inner p-1 grid place-items-center relative ${v === i ? 'ring-2 ring-amber-400' : ''} ${i <= g.tier ? '' : 'bg-slate-50'}`} title={g.names[i]}>
          <span style={{ filter: i > g.tier ? 'grayscale(1)' : undefined, opacity: i > g.tier ? 0.5 : 1 }}><GearIcon slot={g.slot} tier={i} size={30} /></span>
          <span className="text-[8px] font-bold mt-0.5" style={{ color: i <= g.tier ? t.color : '#94a3b8' }}>{i === g.tier ? 'ตอนนี้' : i < g.tier ? '✓' : t.name}</span>
        </button>))}</div>
      <div className="px-inner p-2">
        <div className="text-xs font-bold">{g.names[v]} <span className="font-normal text-[10px]" style={{ color: GEAR_TIERS[v].color }}>· ขั้น{GEAR_TIERS[v].name}</span></div>
        <div className="text-[11px] text-slate-600" data-testid="gear-tier-how">{v <= g.tier ? (v === g.tier ? 'ขั้นที่ใช้อยู่ตอนนี้' : 'ผ่านขั้นนี้มาแล้ว') : v === g.tier + 1 ? `ได้เมื่อ: ${g.toNext}` : `ได้เมื่อ${g.how}ถึง ${fmtTh}`}</div>
        <LoreBlock key={v} category="gear" id={`${g.slot}:${v}`} />
      </div>
    </div>
  )
}

/* ---------------- skills ---------------- */
function SkillsTab({ rpg }) {
  return <div className="space-y-3"><SkillTree rpg={rpg} /><AcademyCard rpg={rpg} /><BuildsCard rpg={rpg} /><LegacyCard rpg={rpg} /></div>
}

/* ---------------- shop ---------------- */
function ShopTab({ rpg, only, ownedOnly = false }) {
  const showToast = useStore((s) => s.showToast)
  const types = [['pet', 'สัตว์เลี้ยง'], ['skin', 'ชุดฮีโร่']].filter(([t]) => !only || t === only)
  return (
    <div className="space-y-3">
      {!ownedOnly && <section className="px-card p-3.5 flex items-center gap-3">
        <Portrait sprite="npc_merchant" size={48} />
        <div className="flex-1 text-sm line-clamp-2" title="ของจากคาราวานขายเป็น FIAT · ราคาขึ้นตามเงินเฟ้อของเมือง"><b>พ่อค้าประจำหมู่บ้าน:</b> “ของจากคาราวานขายเป็น FIAT นะ ราคาเพิ่มตามเงินเฟ้อของเมืองจนถึงเพดาน ดูของที่ใช้กับแผนเดินทางก่อนเลือกได้เลย”{rpg.town.shopDiscount ? ` · ตลาดนัดลดให้ ${rpg.town.shopDiscount}%` : ''}</div>
        <div className="flex flex-col gap-1 shrink-0"><Wallet rpg={rpg} /></div>
      </section>}
      {!only && <button type="button" className="px-inner w-full p-2 text-[12px] text-left" onClick={() => goGame('party', 'shadows')} data-testid="shop-shadow-link">ทหารเงา (ซื้อด้วย GOLD + FIAT) อยู่ที่ ปาร์ตี้ → ทหารเงา แตะเพื่อไป</button>}
      {types.map(([type, label]) => (
        <Section key={type} icon={Store} title={label.toUpperCase()} right={type === 'skin' ? <span className="text-[10px] text-slate-500">ซื้อแล้วโบนัสติดตัวถาวร ใส่ชุดไหนก็ได้</span> : type === 'pet' ? <span className="text-[10px] text-slate-500">โตได้ 3 ร่างตามความสม่ำเสมอ</span> : null}>
          {type === 'skin' && rpg.town.skinPerk && Object.keys(rpg.town.skinPerk).length > 0 && <div className="text-[11px] text-emerald-700 bg-emerald-50 px-2 py-1.5 mb-2" data-testid="skin-perks">โบนัสจากชุดที่มี: {Object.entries(rpg.town.skinPerk).map(([k, v]) => `${{ townPct: 'รายได้เมือง', habitPct: 'FIAT นิสัย', chestPct: 'หีบรายวัน', nospendPct: 'วันไม่ใช้เงิน', questPct: 'เควสต์', xpPct: 'XP', shopPct: 'ส่วนลดร้าน' }[k]} +${v}%`).join(' · ')}</div>}
          <ItemGrid testid={`shop-${type}`} items={[
            ...(type === 'pet' ? [{ id: 'pet_fox', name: 'จิ้งจอกมิ้นต์', desc: 'สัตว์เลี้ยงตัวแรก', big: <Portrait sprite="pet_fox" size={56} />, art: <Portrait sprite="pet_fox" size={36} />, owned: true, on: rpg.pet.id === 'pet_fox', use: () => rpg.setEquip({ pet: null }) }] : []),
            ...(type === 'skin' ? [{ id: 'rank', name: `ชุดตามยศ: ${rpg.outfit.name}`, desc: 'เปลี่ยนเองเมื่อเลื่อนยศ', big: <Portrait sprite={`hero${rpg.outfit.stage}`} size={64} />, art: <Portrait sprite={`hero${rpg.outfit.stage}`} size={40} />, owned: true, on: !rpg.skin, use: () => rpg.setEquip({ skin: null }) },
              ...Object.keys(rpg.owned).map(freeSkin).filter(Boolean).map((i) => ({ id: i.id, name: i.name, desc: i.desc, big: <Portrait sprite={i.sheet} size={64} />, art: <Portrait sprite={i.sheet} size={40} />, owned: true, on: rpg.skin?.id === i.id, use: () => rpg.setEquip({ skin: rpg.skin?.id === i.id ? null : i.id }) }))] : []),
            ...SHOP.filter((i) => i.type === type).map((i) => {
              const owned = !!rpg.owned[i.id], on = type === 'pet' ? rpg.pet.id === i.id : rpg.skin?.id === i.id
              const sp = i.type === 'pet' ? i.sprite : i.art ? i.sheet || i.id : 'hero'
              return { id: i.id, name: i.name, desc: i.desc, owned, on, dim: !owned && !rpg.afford(rpg.shopPrice(i)), big: <Portrait sprite={sp} size={64} hue={i.hue} />, art: <Portrait sprite={sp} size={type === 'pet' ? 36 : 40} hue={i.hue} />,
                badge: owned ? null : <Price p={rpg.shopPrice(i)} rpg={rpg} />, price: rpg.shopPrice(i),
                buy: () => { if (rpg.buy(i)) showToast(`ซื้อ “${i.name}” แล้ว!`) }, use: () => rpg.setEquip({ [type]: on ? null : i.id }) }
            }),
          ].filter((x) => !ownedOnly || x.owned !== false).map((x) => ({ ...x, badge: x.badge ?? <span className="text-teal-700">{x.on ? 'ใช้อยู่' : 'มีแล้ว'}</span> }))} detail={(x, close) => (
            <div className="space-y-2">
              <DetailHead art={x.big} lines={[x.desc]} />
              {x.owned ? <button className={`w-full py-2 text-sm font-semibold border-2 border-slate-800 ${x.on ? 'bg-teal-500 text-white' : 'bg-white'}`} onClick={() => { x.use(); close() }}>{x.on ? (x.id === 'rank' || x.id === 'pet_fox' ? 'ใช้อยู่ ✓' : 'ใช้อยู่ ✓ · แตะเพื่อถอด') : 'ใช้'}</button>
                : <button onClick={() => { x.buy(); close() }} disabled={!rpg.afford(x.price)} className="w-full py-2 text-sm font-semibold border-2 border-slate-800 bg-violet-500 text-white disabled:bg-slate-200 disabled:border-slate-300 flex items-center justify-center gap-1 [&_span]:!text-white disabled:[&_span]:!text-slate-500">ซื้อ <Price p={x.price} rpg={rpg} /></button>}
              <LoreBlock category={type === 'pet' ? 'pets' : x.id === 'rank' ? 'outfits' : 'skins'} id={x.id === 'rank' ? rpg.outfit.lv : x.id} />
            </div>
          )} />
        </Section>
      ))}
    </div>
  )
}
/* ---------------- world map ---------------- */
function MapTab({ rpg, onPreview, privacy }) {
  const net = rpg.realmNet ?? rpg.vault.summary.net
  const [sel, setSel] = useState(null)
  const cur = rpg.realm.tier, next = REALMS[cur + 1]
  const prev = REALMS[cur]
  const base = Math.max(prev.min, 0), pct = !next ? 1 : next.min > base ? Math.max(0, Math.min(1, (net - base) / (next.min - base))) : 0
  const left = (r) => privacy ? '฿•••' : pmoney(r.min - net, { decimals: false })
  const need = (r) => Number.isFinite(r.min) ? `${pmoney(r.min, { decimals: false })}+` : 'ติดลบ'
  const R = sel != null && REALMS[sel]
  return (
    <div className="lq-cols space-y-3" data-testid="realm-tab">
      <IslandAtlas open={(id) => id === 'town' || (id === 'core' ? coreOpen(rpg.farm) : !!MAP_BY_ID[id] && mapUnlocked(MAP_BY_ID[id], { level: rpg.level, realmTier: rpg.realm.tier }).ok)} />
      <section className="px-card p-3 space-y-2.5" data-testid="realm-ladder">
        <div className="flex items-center gap-2"><Castle size={16} /><b className="text-sm flex-1">ระดับดินแดน</b><span className="text-[10px] text-slate-500">ตามมูลค่าสุทธิสูงสุด · ไม่ถอยกลับ</span></div>
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${REALMS.length}, minmax(0,1fr))` }}>{REALMS.map((r) => {
          const here = r.tier === cur, done = r.tier < cur
          return <button key={r.tier} type="button" onClick={() => setSel(r.tier)} data-testid={`realm-step-${r.tier}`}
            className={`px-inner p-1 text-center min-w-0 ${here ? 'ring-2 ring-teal-500 bg-teal-50' : done ? 'bg-teal-50/40' : 'bg-slate-50'}`}>
            <div className={`w-6 h-6 mx-auto grid place-items-center border-2 border-slate-800 ${here ? 'bg-teal-500 text-white' : done ? 'bg-teal-100' : 'bg-slate-200 text-slate-500'}`}>{here ? <MapPin size={12} /> : done ? <Check size={12} /> : <Lock size={11} />}</div>
            <div className={`text-[9px] leading-tight mt-0.5 truncate ${here ? 'font-bold' : 'text-slate-500'}`}>{r.name}</div>
          </button>
        })}</div>
        <div className="px-inner p-2.5" data-testid="realm-current">
          <div className="flex items-center gap-2"><b>{REALMS[cur].name}</b><span className="px-font text-[8px] text-slate-400">{REALMS[cur].en.toUpperCase()}</span><span className="ml-auto text-[10px] bg-teal-500 text-white px-1.5">คุณอยู่ที่นี่</span></div>
          <div className="text-xs text-slate-600 mt-1">{REALM_INFO[cur]}</div>
          {next ? <div className="mt-2"><Bar pct={pct} /><div className="text-[11px] text-slate-500 mt-1">อีก {left(next)} จะถึง “{next.name}”</div></div> : <div className="text-[11px] text-amber-700 mt-1">ถึงดินแดนสูงสุดแล้ว</div>}
          <LoreBlock category="realms" id={cur} />
        </div>
        <div className="space-y-1">{[...REALMS].reverse().filter((r) => r.tier !== cur).map((r) => (
          <button key={r.tier} type="button" onClick={() => setSel(r.tier)} className="w-full px-inner px-2 py-1.5 flex items-center gap-2 text-left text-xs" data-testid={`realm-row-${r.tier}`}>
            {r.tier < cur ? <Check size={13} className="text-teal-600 shrink-0" /> : <Lock size={12} className="text-slate-400 shrink-0" />}
            <b className={`flex-1 truncate ${r.tier > cur ? 'text-slate-500' : ''}`}>{r.name}</b>
            <span className="text-[10px] text-slate-500 shrink-0">{r.tier > cur ? `อีก ${left(r)}` : `ผ่านแล้ว · ${need(r)}`}</span>
            <span className="text-slate-400 shrink-0 font-bold" aria-hidden>›</span>
          </button>))}</div>
        <Help>ฉากเมืองเปลี่ยนตามดินแดนและตามเวลาจริง เช้า กลางวัน เย็น และกลางคืน · แตะดินแดนเพื่อดูรายละเอียดและตัวอย่างฉาก</Help>
      </section>
      {R && <Sheet open onClose={() => setSel(null)} title={R.name}>
        <div className="space-y-2 text-xs" data-testid="realm-sheet">
          <div className="text-slate-500">มูลค่าสุทธิ {Number.isFinite(R.min) ? `${pmoney(R.min, { decimals: false })} ขึ้นไป` : 'ติดลบ'}{R.tier === cur ? ' · คุณอยู่ที่นี่' : R.tier > cur ? ` · อีก ${left(R)}` : ' · ผ่านแล้ว'}</div>
          <div className="text-slate-700">{REALM_INFO[R.tier]}</div>
          <LoreBlock category="realms" id={R.tier} defaultOpen />
          {R.tier !== cur && <button onClick={() => { setSel(null); onPreview(R.tier) }} className="px-btn w-full justify-center" data-testid="realm-preview"><Eye size={13} /> ดูตัวอย่างฉากดินแดนนี้</button>}
        </div>
      </Sheet>}
    </div>
  )
}

/* ---------------- bosses + quests ---------------- */
/** เควสต์ → one of รายวัน / รายสัปดาห์ / รายเดือน / เนื้อเรื่อง (view); the quest list shows that period only */
const QUEST_TIER = { daily: 'รายวัน', weekly: 'รายสัปดาห์', monthly: 'รายเดือน', story: 'เควสต์หลัก' }
function QuestsTab({ rpg, onAdd, view = 'story' }) {
  const qTabNow = QUEST_TIER[view] || 'เควสต์หลัก'
  return (
    <div className="space-y-4">
      {view === 'story' && <DebtDue bosses={rpg.bosses} onAdd={onAdd} />}
      {view === 'story' && <ActCard rpg={rpg} />}
      {view === 'monthly' && <MonthBossCard rpg={rpg} />}
      {view === 'monthly' && <RankCard rpg={rpg} />}
      {view === 'story' && <Section icon={Swords} title="BOSS · หนี้และเป้าหมาย">
        {rpg.bosses.length === 0 ? (
          <div className="text-sm text-slate-500 py-2">ยังไม่มีบอส <Info label="บอสมาจากไหน" testid="boss-how">ยังไม่มีบอส ตั้งเป้าหมายการออมในหน้าแผน บอสเงินกู้มาจากยอดเงินกู้ในหน้า “เงิน” ส่วนบอสบัตรจะโผล่เฉพาะเมื่อบิลบัตรเลยกำหนดชำระ</Info></div>
        ) : (
          <div className="space-y-3">
            {rpg.bosses.map((b) => (
              <div key={b.id} className={`px-inner p-3 flex items-center gap-3 ${b.defeated ? 'opacity-70' : ''}`}>
                <div className="w-16 h-16 grid place-items-center bg-sky-50 shrink-0 relative overflow-hidden">
                  <SpriteImg name={b.sprite} size={54} className={b.defeated ? 'grayscale' : ''} />
                  {b.defeated && <span className="px-stamp">DEFEATED</span>}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2"><span className="font-semibold text-sm truncate">{b.name}</span><span className="px-font text-[8px] text-rose-600">LV.{b.level}</span></div>
                  <div className="text-xs text-slate-500 truncate">{b.accName}</div>
                  <div className="px-hp mt-1.5"><div style={{ width: `${(b.hp / b.maxHp) * 100}%` }} /></div>
                  <div className="flex justify-between text-[11px] text-slate-500 mt-1"><span>HP <Money value={b.hp} decimals={false} /></span><span>{b.inst ? 'ตัดงวดแล้ว' : 'ดาเมจรวม'} <Money value={b.damage} decimals={false} /></span></div>
                  {b.cycle && b.hp > 0 && <BossSplit c={b.cycle} />}
                  {b.inst && <div className="text-[11px] text-sky-700 mt-0.5" data-testid="boss-inst">ตัดงวดอัตโนมัติผ่าน{b.inst.card} · งวด {b.inst.done}/{b.inst.count}{b.inst.next ? ` · งวดหน้า ${shortDate(b.inst.next.date)} ฿${b.inst.next.amount.toLocaleString()}` : ''}</div>}
                </div>
                {b.active && !b.inst && <button onClick={() => onAdd(b.isGoal ? { kind: 'transfer', to: b.goal.account } : { kind: 'payment', to: b.id })} className="px-btn shrink-0" title={b.isGoal ? 'โอนเงินเข้าเป้าหมาย' : 'บันทึกชำระหนี้'}><Swords size={15} /><span className="hidden sm:inline">โจมตี</span></button>}
              </div>
            ))}
          </div>
        )}
      </Section>}
      <Section icon={ScrollText} title={`QUESTS · เควสต์${qTabNow === 'เควสต์หลัก' ? 'หลัก' : qTabNow}`}>
        <div className="hidden" data-testid="quest-tabs">
          {[qTabNow].map((gname) => { const qs = rpg.quests.filter((q) => q.tier === gname), d = qs.filter((q) => q.done).length, c = qs.some((q) => q.claimable)
            return <button key={gname} className={`px-tab ${qTabNow === gname ? 'on' : ''}`}>{gname} <span className="opacity-70">{d}/{qs.length}</span>{c && <span className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-rose-500 align-middle" />}</button> })}
        </div>
        <div className="space-y-4">
          {[qTabNow].map((gname) => (
            <div key={gname}>
              <div className="space-y-1.5">
                {rpg.quests.filter((q) => q.tier === gname).map((q) => (
                  <div key={q.name} className={`px-inner p-2 flex items-center gap-2.5 ${q.done ? 'bg-emerald-50' : ''}`}>
                    <div className={`w-6 h-6 grid place-items-center shrink-0 ${q.done ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400'}`}>{q.done ? <Check size={14} strokeWidth={3} /> : <span className="w-1.5 h-1.5 bg-current" />}</div>
                    <div className="flex-1 min-w-0">
                      <div className={`text-sm ${q.done ? 'text-emerald-700' : ''}`}><EmoText text={q.name} size={14} /></div>
                      {q.hint && <div className="text-[10px] text-slate-400">{q.hint}</div>}
                      {q.review && <button type="button" onClick={() => rpg.reviewToday?.()} className="px-tab mt-0.5 min-h-[32px] !text-[11px]" data-testid="review-today">📝 ทบทวนวันนี้</button>}
                      <div className="flex items-center gap-2 mt-1">
                        <div className="px-xp flex-1 !h-1.5"><div style={{ width: `${Math.min(100, (q.progress / q.goal) * 100)}%` }} /></div>
                        <span className="text-[10px] text-slate-500 num shrink-0">{q.money ? (privacyOn() ? '••/••' : `${compact(q.progress)}/${compact(q.goal)}`) : `${q.progress}${q.unit || ''}/${q.goal}${q.unit || ''}`}</span>
                      </div>
                    </div>
                    {q.claimable ? (
                      <button onClick={(ev) => { const at = ev.currentTarget; if (rpg.claim(q)) rewardPop({ title: 'เควสต์สำเร็จ!', items: [q.gold ? { k: 'em_gold', v: `+${q.gold}` } : { k: 'em_fiat', v: `+${q.fiat}` }], at, sound: null }) }} className="px-btn shrink-0 !py-1 !px-2 text-[11px] anim-pop" data-testid="claim-btn">รับ {q.gold ? <><PxIcon name="em_gold" size={12} />{q.gold}</> : <><PxIcon name="em_fiat" size={12} />{q.fiat}</>}</button>
                    ) : (
                      <span className={`text-[11px] font-semibold shrink-0 num ${q.claimedAt ? 'text-slate-400 line-through' : q.gold ? 'text-amber-600' : 'text-emerald-700'}`}>{q.gold ? <><PxIcon name="em_gold" size={12} />{q.gold}</> : <><PxIcon name="em_fiat" size={12} />{q.fiat}</>}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}

/* ---------------- achievements: grouped grid, tap for how / when / progress ---------------- */
const ACH_GROUPS = [['habit', 'นิสัย'], ['money', 'การเงิน'], ['game', 'เกม'], ['fortune', 'ดวงชะตา'], ['degree', 'ปริญญา']]
const achGroup = (a) => a.group || (a.habit ? 'habit' : 'money')
const thDateTime = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('th-TH', { dateStyle: 'long', timeStyle: 'short' }) }
function AchIcon({ a, on, size = 18 }) {
  if (!on) return <Lock size={size - 3} />
  // equipment and camp trophies use their own PixelLab sprites (not in the icon atlas)
  if (a.px && /^(eq_|camp_)/.test(a.px)) return <img src={`./sprites/${a.px.startsWith('eq_') ? 'eq/' : ''}${a.px}.png`} alt="" width={size + 6} height={size + 6} style={{ imageRendering: 'pixelated' }} />
  return a.px ? <PxIcon name={a.px} size={size + 6} /> : <Icon name={a.icon} size={size} />
}
function Achievements({ list }) {
  const [g, setG] = useState('game')
  const [sel, setSel] = useState(null)
  const [pg, setPg] = useState(0)
  const all = list.filter((a) => achGroup(a) === g), PER = 12, pages = Math.ceil(all.length / PER), page = Math.min(pg, pages - 1)
  const items = all.slice(page * PER, page * PER + PER)
  return (
    <div className="space-y-3">
      <div className="flex gap-1.5 overflow-x-auto">{ACH_GROUPS.map(([k, t]) => { const all = list.filter((a) => achGroup(a) === k), n = all.filter((a) => a.unlockedAt || a.ready).length; return <button key={k} onClick={() => { setG(k); setPg(0) }} className={`px-btn !py-1 text-xs shrink-0 ${g === k ? '' : 'opacity-50'}`} data-testid={`ach-tab-${k}`}>{t} {n}/{all.length}</button> })}</div>
      <div className="grid grid-cols-4 gap-1.5">
        {items.map((a) => {
          const on = a.unlockedAt || a.ready
          return (
            <button key={a.id} onClick={() => setSel(a)} className={`px-inner p-1.5 text-center min-w-0 ${on ? '' : 'opacity-60'}`} data-testid={`ach-${a.id}`}>
              <div className={`mx-auto w-8 h-8 grid place-items-center ${on ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-400'}`}><AchIcon a={a} on={on} /></div>
              <div className="text-[10px] font-semibold mt-1 leading-tight line-clamp-2">{a.name}</div>
              {!on && a.prog ? <div className="px-xp !h-1.5 mt-1"><div style={{ width: `${Math.min(1, a.prog[0] / a.prog[1]) * 100}%`, background: '#14b8a6' }} /></div>
                : on && a.unlockedAt ? <div className="text-[9px] text-slate-500 leading-tight mt-0.5">{new Date(a.unlockedAt).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: '2-digit' })}</div> : null}
            </button>
          )
        })}
      </div>
      {pages > 1 && <div className="flex items-center justify-center gap-3 text-xs"><button className="px-btn !py-0.5 !px-2.5" disabled={page === 0} onClick={() => setPg(page - 1)} aria-label="หน้าก่อน">◀</button><span className="num text-slate-600">{page + 1}/{pages}</span><button className="px-btn !py-0.5 !px-2.5" disabled={page >= pages - 1} onClick={() => setPg(page + 1)} aria-label="หน้าถัดไป">▶</button></div>}
      {sel && (
        <Sheet open onClose={() => setSel(null)} title={sel.name}>
          <div className="space-y-3 text-sm" data-testid="ach-sheet">
            <div className="flex items-center gap-3">
              <div className={`w-14 h-14 grid place-items-center shrink-0 ${sel.unlockedAt || sel.ready ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-400'}`}><AchIcon a={sel} on={sel.unlockedAt || sel.ready} size={26} /></div>
              <div><div className="text-[11px] text-slate-500">{ACH_GROUPS.find(([k]) => k === achGroup(sel))[1]}</div><div className="font-semibold">{sel.desc}</div></div>
            </div>
            <div className="px-inner p-3">
              {sel.unlockedAt ? <><div className="text-[11px] text-slate-500">ได้รับเมื่อ</div><div className="font-semibold" data-testid="ach-date">{thDateTime(sel.unlockedAt)}</div></>
                : sel.ready ? <div className="font-semibold">เพิ่งทำได้ กำลังบันทึกวันที่</div>
                : <div className="text-slate-500">ยังไม่ได้รับ</div>}
              {sel.prog && <div className="mt-2"><div className="flex justify-between text-[11px] text-slate-500"><span>ความคืบหน้า</span><span className="num">{Math.min(sel.prog[0], sel.prog[1]).toLocaleString()}/{sel.prog[1].toLocaleString()}</span></div><div className="px-xp !h-2 mt-1"><div style={{ width: `${Math.min(1, sel.prog[0] / sel.prog[1]) * 100}%`, background: '#14b8a6' }} /></div></div>}
            </div>
            <div className="text-[11px] text-slate-500">{sel.group && sel.group !== 'degree' ? 'ถ้วยฝั่งเกมและดวงชะตาเป็นเกียรติยศอย่างเดียว ไม่ได้ GOLD และ FIAT' : sel.life ? `รางวัล: ${sel.fiat.toLocaleString()} FIAT + แต้มสกิลอิสระ 1${sel.special ? ` + สกิลพิเศษ “${SPECIALS[sel.special].name}” (${SPECIALS[sel.special].text})` : ''}` : 'รางวัล: +3 GOLD และ +100 FIAT เมื่อได้รับ'}</div>
          </div>
        </Sheet>
      )}
    </div>
  )
}

/* ---------------- status: stats, inventory, achievements, xp ---------------- */
/** ภาพรวม: วันนี้ (today) · ตัวตนของฉัน (identity) · เศรษฐกิจ (economy); ความสำเร็จ is shown under คลังสะสม */
/**
 * V2 (spec ch. 14 "เหตุผลที่กลับมาเล่น"): at most two things to do now, from the shared activity status reader:
 * a waiting decision first, then a result to collect, then a run to continue. Nothing is shown when nothing waits.
 */
const TODAY_GAMES = [['siege', 'ล้อมเมือง'], ['boss', 'บอสประจำเดือน'], ['trail', 'ตามรอยขุมทรัพย์'], ['tourney', 'ทัวร์นาเมนต์'], ['craft', 'งานสั่งทำโรงช่าง'], ['board', 'กระดานภารกิจ']]
function TodayNext({ rpg, go }) {
  const RANK = { event: 0, claim: 1, play: 2 }, f = rpg.farm, ctx = { loaded: !!f, today: todayBkk(), week: weekKey(), now: Date.now() }
  const list = TODAY_GAMES.map(([id, th]) => ({ id, th, v: getActivityView(id, f, ctx) })).filter((x) => x.v.phase in RANK).sort((a, b) => RANK[a.v.phase] - RANK[b.v.phase]).slice(0, 2)
  if (!list.length) return null
  return <section className="px-card p-3 space-y-1.5" data-testid="today-next"><b className="text-sm">ทำได้ทันที</b>{list.map((x) => <button key={x.id} type="button" onClick={() => { const st = useStore.getState(); st.setUi({ ...routePatch('play', 'all', st.ui.rpgSub || {}), actOpen: x.id }) }} data-testid={`today-next-${x.id}`} className="w-full px-inner px-2.5 py-2 flex items-center gap-2 text-left min-h-[48px]" data-testid={`today-next-${x.id}`}><span className={`text-[11px] font-bold px-1 border border-slate-900 ${PHASE_STYLE[x.v.phase]}`}>{PHASE_ICON[x.v.phase]}</span><span className="flex-1 text-[13px]"><b>{x.th}</b> · {x.v.label}</span><span className="text-[12px] font-semibold text-amber-800">{x.v.primary} ›</span></button>)}</section>
}
function StatusTab({ rpg, go, view = 'today' }) {
  const unlocked = rpg.achievements.filter((a) => a.unlockedAt || a.ready).length
  const show = (k) => (view === 'identity' ? ['life', 'me', 'inv'].includes(k) : view === 'achievements' ? k === 'ach' : false)
  if (view === 'today') return <div className="space-y-3"><TodayNext rpg={rpg} go={go} /><TodayCard rpg={rpg} /></div>
  if (view === 'economy') return <div className="space-y-4" data-testid="status-economy"><TownTab rpg={rpg} view="econ" /><EconHistory rpg={rpg} /></div>
  return (
    <div className="space-y-4" data-testid={`status-${view}`}>
      {view === 'identity' && <RankCard rpg={rpg} />}
      {show('me') && <BirthdayCard rpg={rpg} />}
      {show('life') && <LifeStatsCard rpg={rpg} />}
      {show('inv') && <Section icon={Backpack} title="INVENTORY · คลังสมบัติ" right={<span className="px-font text-[9px] text-slate-500">{rpg.inventory.length} ITEMS</span>}>
        <EffectTags look note="พอร์ตลงทุนจริงของคุณ · แหวนขึ้นขั้นจากเงินที่ส่งลงทุนสะสม ไม่ใช่ราคาตลาด" />
        <div className="grid grid-cols-4 gap-2">
          <div className="px-inner p-1.5 text-center" title="เงินสดรอลงทุน">
            <div className="h-11 grid place-items-center"><ItemSprite name="cash" size={36} /></div>
            <div className="text-[10px] font-semibold truncate">เงินสด</div>
            <div className="text-[9px] text-slate-500 num truncate"><Money value={rpg.vault.summary.byType.invest || 0} decimals={false} /></div>
          </div>
          {rpg.inventory.map((h) => (
            <button key={h.asset.id} onClick={() => go?.('portfolio')} className={`px-inner p-1.5 text-center relative ${h.pnl > 0 ? 'px-glow' : ''}`} title={h.asset.name}>
              <div className="h-11 grid place-items-center relative">
                <AssetIcon asset={h.asset} size={34} />
              </div>
              <div className="text-[10px] font-semibold truncate">{assetLabel(h.asset)}</div>
              <div className="text-[8px] text-slate-500 truncate leading-tight">{h.asset.type === 'fund' ? amcName(h.asset.code || '') || FUND_KIND_TH[fundKind(h.asset)] : ASSET_TYPES[h.asset.type]?.label.split(' /')[0]}</div>
              <div className={`px-font text-[8px] ${h.pnlPct >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{h.pnlPct >= 0 ? '+' : ''}{(h.pnlPct * 100).toFixed(1)}%</div>
            </button>
          ))}
        </div>
      </Section>}
      {show('ach') && <Section icon={Trophy} title="ACHIEVEMENTS" right={<span className="px-font text-[9px] text-slate-500">{unlocked}/{rpg.achievements.length}</span>}>
        <EffectTags town note="ถ้วยนิสัย/เงิน/ปริญญาให้ XP, FIAT, GOLD · ถ้วยชีวิตจริงให้ FIAT + แต้มสกิล · ถ้วยเกมเป็นเกียรติยศ" />
        <Achievements list={rpg.achievements} />
      </Section>}
      {show('me') && <Section icon={Sparkles} title="LEVELS · เลเวลตัวละคร">
        <div className="space-y-1.5" data-testid="member-levels">
          {rpg.party.map((p) => (
            <div key={p.id} className={`flex items-center gap-2 text-xs ${p.joined ? '' : 'opacity-50'}`}>
              <span className="w-20 truncate font-semibold">{p.name}</span><span className="px-font text-[9px] w-10">Lv.{p.lv}</span>
              <div className="flex-1"><XpBar into={p.into} need={p.need} /></div>
              <span className="text-[10px] text-slate-500 w-24 text-right num">{p.into.toLocaleString()}/{p.need.toLocaleString()}</span>
            </div>
          ))}
        </div>
        {LIFE_SPECIALS(rpg).length > 0 && <div className="mt-2 text-xs"><b>สกิลพิเศษจากชีวิตจริง:</b> {LIFE_SPECIALS(rpg).map((x) => `${x.name} (${x.text})`).join(' · ')}</div>}
        <Help className="mt-2">EXP ได้จากการล่า: ทุกคนที่อยู่ในทีมได้ XP ของทุกตัวที่ชนะ · ใครเลเวลอัปได้แต้มสกิล 1 แต้มของสายตัวเอง · เลเวลฮีโร่ใช้เปิดแผนที่ ช่องของติดตัว และช่องทหารเงา · วินัยในชีวิตจริงให้พลังกายสำหรับออกล่า และให้รางวัลผ่าน Achievement (FIAT แต้มสกิลอิสระ และสกิลพิเศษ)</Help>
      </Section>}
    </div>
  )
}

/** Saver rank: share of this month's income that went to saving/investing/reserve. Shown as the flag on the town hall too. */
function RankCard({ rpg }) {
  const r = rpg.rank
  const pct = (x) => x == null ? '—' : `${Math.round(x * 100)}%`
  return (
    <div className="px-inner p-3 flex items-center gap-3" data-testid="rank-card">
      <div className="w-12 h-12 grid place-items-center text-2xl bg-amber-50 shrink-0"><Emo e={r.emoji} size={16} /></div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2"><span className="font-semibold text-sm">{r.name}</span><span className="text-[11px] text-slate-500">ยศนักออม</span></div>
        <div className="text-xs text-slate-500">ออม ลงทุน และกันหนี้ เดือนนี้ <b className="num text-slate-700">{pct(r.thisMonth)}</b> ของรายรับ{r.lastMonth != null ? <> · เดือนก่อน {pct(r.lastMonth)}</> : null}</div>
        <div className="px-hp mt-1.5"><div style={{ width: `${Math.min(100, (r.ratio / 0.3) * 100)}%`, background: '#f59e0b' }} /></div>
        <div className="text-[11px] text-slate-500 mt-1">{r.next ? `ถึง ${Math.round(r.next * 100)}% เพื่อเลื่อนยศ` : 'ยศสูงสุดแล้ว ธงทองปักบนศาลากลาง'}</div>
      </div>
    </div>
  )
}

// Presentation panels are also used by the isolated UI checks.
export { PartyTab, PetCard, GearList, SkillsTab, ShopTab, MapTab }

/** ภาพรวม → วันนี้: the team's state and only the things that can be done now, each a link to its screen */
function TodayCard({ rpg }) {
  const go = (tab, sub) => useStore.getState().setUi(routePatch(tab, sub, useStore.getState().ui.rpgSub || {}))
  const statLeft = rpg.party.filter((p) => p.joined || p.id === 'knight').reduce((t, p) => t + Math.max(0, ptsOf(p.lv || 1) - STATS.reduce((u, k) => u + Math.min(PT_MAX, rpg.farm.statPts?.[p.id]?.[k] || 0), 0)), 0)
  const c = rpg.farm.contract, cDone = c && contractProgress(c, rpg.farm) >= c.n
  const ready = [
    rpg.chests.length > 0 && ['หีบวินัยรอเปิด', rpg.chests.length, 'quests', 'daily'],
    rpg.quests.some((q) => q.claimable) && ['เควสต์รับรางวัลได้', rpg.quests.filter((q) => q.claimable).length, 'quests', rpg.quests.find((q) => q.claimable)?.tier === 'รายวัน' ? 'daily' : rpg.quests.find((q) => q.claimable)?.tier === 'รายสัปดาห์' ? 'weekly' : rpg.quests.find((q) => q.claimable)?.tier === 'รายเดือน' ? 'monthly' : 'story'],
    rpg.collectReady && ['รายได้เมืองรอเก็บ', '', 'market', 'town'],
    (rpg.npcQuests?.weekly || []).some((q) => q.ready) && ['ส่งเควสรายสัปดาห์ได้', (rpg.npcQuests.weekly || []).filter((q) => q.ready).length, 'quests', 'weekly'],
    cDone && ['สัญญากิลด์ส่งได้', '', 'quests', 'weekly'],
    statLeft > 0 && ['แต้มค่าสถานะยังไม่ได้ลง', statLeft, 'party', 'members'],
    rpg.skillPts > 0 && ['แต้มสกิลยังไม่ได้ใช้', rpg.skillPts, 'party', 'skills'],
    !!rpg.farm.away && ['สรุปการล่าตอนไม่อยู่', '', 'adv', 'hunt'],
  ].filter(Boolean)
  const next = MAPS.find((m) => m.unlock.level && m.unlock.level > rpg.level)
  return (
    <div className="space-y-3" data-testid="status-today">
      <Section icon={Swords} title="TEAM · ทีมวันนี้">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <button className="px-inner p-2 text-left" onClick={() => go('adv', 'hunt')}><div className="text-slate-500">พลังทีม</div><b className="num text-base">{rpg.power.toLocaleString()}</b></button>
          <button className="px-inner p-2 text-left" onClick={() => go('adv', 'hunt')}><div className="text-slate-500">พลังกายวันนี้</div><b className="num text-base">{rpg.staminaDaily}</b> <span className="text-slate-500">· คลังชั่วโมง {rpg.staminaBank}{rpg.camp?.sup ? ` · เสบียง ${rpg.camp.sup}` : ''}</span></button>
          <div className="px-inner p-2"><div className="text-slate-500">มานาวันนี้</div><b className="num text-base">{rpg.manaLeft}</b></div>
          <button className="px-inner p-2 text-left" onClick={() => go('adv', 'camp')}><div className="text-slate-500">แคมป์</div><b>{rpg.camp?.on ? 'ตั้งแคมป์อยู่' : 'ออกล่าอยู่'}</b></button>
        </div>
      </Section>
      <BuffsCard rpg={rpg} />
      <Section icon={Gift} title="READY · พร้อมทำตอนนี้">
        {ready.length ? <div className="space-y-1.5">{ready.map(([label, n, t, s]) => (
          <button key={label} className="px-inner w-full p-2 flex items-center justify-between text-sm text-left" onClick={() => go(t, s)} data-testid="today-ready">
            <span>{label}{n !== '' ? <b className="ml-1 num">{n}</b> : null}</span><span className="text-[11px] text-slate-500">{TAB_LABEL[t]} →</span>
          </button>
        ))}</div> : <div className="text-sm text-slate-500">ตอนนี้ไม่มีอะไรรอ ทีมล่าเองอยู่ ทำกิจวัตรและบันทึกบัญชีเพื่อเติมพลังกาย</div>}
      </Section>
      {next && <Section icon={MapPin} title="NEXT · เป้าถัดไป">
        <div className="text-sm">เปิดแผนที่ <b>{next.name}</b> ที่เลเวล {next.unlock.level} (ตอนนี้ {rpg.level})</div>
        <div className="px-xp mt-1.5"><div style={{ width: `${Math.min(100, (rpg.level / next.unlock.level) * 100)}%` }} /></div>
      </Section>}
    </div>
  )
}
