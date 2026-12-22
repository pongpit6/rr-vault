import { SOUVENIRS, SOUV_MAX, souvOn, souvOwned, souvGold, souvToggle } from '../lib/souvenir'
import { thTitle } from '../lib/thTitle'
import ServicesKit from './ServicesKit'
import { routePatch } from '../lib/gameRoutes'
import EffectTags from './EffectTags'
import ItemGrid, { DetailHead } from './ItemGrid'
import { LoreBlock, LoreText } from './Lore'
import { Emo, EmoText, PxIcon } from './px'
import { Chip, Chips, Info, Help, effectPart } from './IconChips'
import { useState, useEffect , useRef} from 'react'
import TownFull from './TownFull'
import ExchangeCard from './ExchangeCard'
import { useActiveTheme } from '../lib/theme'
import { Hammer, Users, Smile, Coins, ArrowUpCircle, Trash2, Sparkles, Repeat, TrendingUp } from './px'
import TownScene from './TownScene'
import { Portrait } from './RpgBits'
import { Sheet } from './ui'
import { useStore } from '../store'
import { weatherTH } from '../lib/world'
import { loadCycle, shareWithTown } from '../lib/btcCycle'
import { visitorFor, decorOnSale, nextDoubleDay, EVENT_DECOR } from '../lib/festivals'
import { EVENTS } from '../lib/world'
import { traceList } from './TownTraces'
import { townLines, storyOf, APPRENTICE } from '../lib/townTalk'
import { townChats, speakers } from '../lib/townChat'
import { happyBonusChance } from '../lib/farm'
import { PROSPER_TIERS, PROSPER_STEP, PROSPER_MAX_PCT } from '../lib/prosperity'
import { MessageCircle, BookOpen } from './px'
import { LEVEL_REQ, BUILDINGS, HALL, NPCS, DECOR, LAND, LAND_MAX, priceOf, EXCHANGE_WEEKLY, RESIDENTS, xauPrice, NPC_MAX_LV, npcAt, NPC_BY_ID } from '../lib/town'
import { npcUpCost, haveAll, missingN } from '../lib/npcQuest'
import { NPC_SERVICE, npcService } from '../lib/services'
import ItemIcon from './ItemIcon'
import { ItemLink, useWide } from './FarmKit'
import { itemName } from '../lib/farm'
import { GuideBtn } from './GameGuide'
import { rewardPop } from '../lib/juice'

const Art = ({ name, size = 30, fallback }) => { const [ok, setOk] = useState(true); return ok ? <img src={`./sprites/${name}.png`} alt="" width={size} height={size} onError={() => setOk(false)} style={{ imageRendering: 'pixelated' }} className="mx-auto" /> : <span className="text-2xl">{fallback}</span> }
/** the living-world props every town scene gets */
export const sceneWorld = (rpg) => ({ sale: rpg.world.sale?.label || null, cycle: useStore.getState().ui.btcCycle?.zone || null, weather: rpg.world.weather, event: rpg.world.event?.id || null, mood: rpg.world.mood.id, btc: rpg.world.btc, aurora: rpg.world.aurora, tree: rpg.world.tree, rank: rpg.rank.id, holiday: rpg.world.holiday })

const DECOR_ART = { tree: 'dc_tree', bench: 'dc_bench', lamp: 'dc_lamp', flowers: 'dc_flowers', banner: 'dc_banner', well: 'dc_well', fountain: 'dc_fountain', statue: 'dc_statue' }
const TRACE_PX = { read: 'hb_read', exercise: 'hb_exercise', meditate: 'hb_meditate', vocab: 'hb_vocab', nocarb: 'hb_nocarb', nospend: 'hb_nospend', sleep: 'hb_sleep', saved: 'PiggyBank', paid: 'sk_slash', logged: 'ScrollText', rest: 'hb_rest' }
/** "ร่องรอยวันนี้": one quiet row of what you did today */
export function TodayTraces({ rpg, className = '', compact = false }) {
  const list = traceList(rpg.traces)
  const form = { tired: '😪 นอนน้อย ฮีโร่ง่วงหน่อย', sharp: '✨ ฮีโร่สดชื่นเต็มที่', rest: '☕ วันพัก ฮีโร่จิบชาสบาย ๆ' }[rpg.traces?.form]
  return (
    <div className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px] ${className}`} data-testid="today-traces">
      <span className="shrink-0 text-slate-500">วันนี้</span>
      {list.length ? list.map((t) => compact ? <span key={t.id} title={t.text} className="shrink-0 text-base leading-none"><Emo k={TRACE_PX[t.id]} e={t.emoji} size={18} /></span> : <span key={t.id} className="shrink-0 px-inner px-1.5 py-0.5"><Emo k={TRACE_PX[t.id]} e={t.emoji} size={14} /> {t.text}</span>) : <span className="text-slate-400 shrink-0">ยังไม่มีร่องรอย ทำอะไรสักอย่างแล้วเมืองจะเปลี่ยน</span>}
      {form && <span className="shrink-0 text-slate-500 ml-1">{form}</span>}
      {rpg.condition && rpg.condition.id !== 'rest' && <span className="shrink-0 text-slate-500 ml-1">· 7 วัน <Emo k={rpg.condition.id === 'rest' ? 'hb_rest' : `cd_${rpg.condition.id}`} e={rpg.condition.emoji} size={16} /> {rpg.condition.name}</span>}
    </div>
  )
}

/** villagers who live in town but aren't hired (the apprentice arrives with the reading story) */
export const sceneExtra = (rpg) => [...(storyOf(rpg.habits).arrived ? [APPRENTICE.sprite] : []), ...(visitorFor(rpg.world) ? [visitorFor(rpg.world).sprite] : [])]

/** town chat: villagers, the party and you talk back and forth, line by line, built from your real day; tap to move on */
export function TownTalk({ rpg, className = '' }) {
  const setUi = useStore((s) => s.setUi)
  const R = useRef(rpg); R.current = rpg
  const [st, setSt] = useState({ order: null, c: 0, l: 0 })
  const chats = townChats(rpg)
  const S = speakers(rpg)
  // a shuffled order, conversations from your real day first
  const order = st.order && st.order.length === chats.length ? st.order : chats.map((x, i) => [i, x.w + Math.random() * 1.5]).sort((a, b) => b[1] - a[1]).map(([i]) => i)
  const cur = chats[order[st.c % Math.max(1, order.length)]]
  const step = () => setSt((s0) => {
    const o = s0.order && s0.order.length === chats.length ? s0.order : order
    const c = chats[o[s0.c % o.length]]
    return c && s0.l + 1 < c.lines.length ? { order: o, c: s0.c, l: s0.l + 1 } : { order: o, c: s0.c + 1, l: 0 }
  })
  useEffect(() => { const done = cur && st.l + 1 >= cur.lines.length; const id = setTimeout(step, done ? 6000 : 2800); return () => clearTimeout(id) }, [st.c, st.l, chats.length]) // eslint-disable-line
  const line = cur?.lines[Math.min(st.l, cur.lines.length - 1)]
  useEffect(() => { if (line) setUi({ townTalk: { who: line[0], text: line[1], at: Date.now() } }) }, [line?.[1]]) // eslint-disable-line
  useEffect(() => () => setUi({ townTalk: null }), []) // eslint-disable-line
  if (!cur) return null
  const shown = cur.lines.slice(0, st.l + 1)
  return (
    <button onClick={step} className={`w-full text-left space-y-1 ${className}`} data-testid="town-talk">
      {shown.slice(-3).map(([who, text], i, arr) => {
        const sp = S[who] || S.hero, hero = who === 'hero', last = i === arr.length - 1
        return (
          <div key={`${st.c}:${shown.length - arr.length + i}`} className={`flex items-end gap-2 ${hero ? 'flex-row-reverse' : ''} ${last ? 'anim-pop' : 'opacity-60'}`}>
            <Portrait sprite={sp.sprite} size={28} />
            <div className={`max-w-[80%] px-2 py-1 text-[12px] leading-snug border-2 border-slate-800 ${hero ? 'bg-emerald-50' : 'bg-white'}`}><b className="text-[10px] text-teal-700 block">{sp.name}</b><EmoText text={text} size={13} /></div>
          </div>
        )
      })}
      <div className="flex justify-end text-slate-400" title="แตะเพื่อคุยต่อ" aria-label="แตะเพื่อคุยต่อ"><MessageCircle size={13} /></div>
    </button>
  )
}

/** the apprentice's story, one chapter per reading milestone */
function TownStory({ rpg }) {
  const st = storyOf(rpg.habits)
  const seen = rpg.econData.storySeen || 0
  const last = st.chapters.at(-1)?.id || 0
  const [open, setOpen] = useState(false)
  useEffect(() => { if (open && last > seen) rpg.markStorySeen(last) }, [open, last]) // eslint-disable-line
  return (
    <Section icon={BookOpen} title="STORY · เรื่องเล่าในเมือง" right={last > seen ? <span className="px-font text-[8px] bg-rose-500 text-white px-1.5 py-0.5">NEW</span> : null}>
      <div className="flex items-center gap-3">
        <Portrait sprite={APPRENTICE.sprite} size={48} dim={!st.arrived} />
        <div className="flex-1 min-w-0 text-sm">
          <b>{st.arrived ? APPRENTICE.name : 'ยังไม่มีใครมาเยือน…'}</b>
          <div className="flex items-center gap-1 flex-wrap"><Chips size={12} items={[st.arrived ? { e: '📖', v: `${st.chapters.length}/6`, tip: `${st.chapters.length}/6 บท` } : null, st.next ? { e: '🔒', v: 'บทถัดไป', tip: `บทถัดไปเปิดเมื่อ: ${st.next.need}` } : { e: '🏆', v: 'ครบ', tip: 'ครบทุกบทแล้ว', tone: 'gain' }]} />{st.next && <Info label="บทถัดไปเปิดเมื่อ">{`บทถัดไปเปิดเมื่อ: ${st.next.need}`}</Info>}</div>
        </div>
        {st.arrived && <button className={`${btn} bg-white`} onClick={() => setOpen(!open)} data-testid="story-toggle">{open ? 'ปิด' : 'อ่าน'}</button>}
      </div>
      {st.arrived && <LoreBlock category="npcs" id="apprentice" title="รู้จักปิ่น" />}
      {open && (
        <div className="mt-3 space-y-2.5" data-testid="story-chapters">
          {st.chapters.map((c) => (
            <div key={c.id} className="px-inner p-3">
              <div className="px-font text-[9px] text-amber-600">บทที่ {c.id}</div>
              <div className="font-semibold text-sm">{c.title}</div>
              <div className="text-[13px] text-slate-600 mt-1 leading-relaxed whitespace-pre-line">{c.text}</div>
            </div>
          ))}
          {st.next && <div className="px-inner p-3 text-xs text-slate-500"><PxIcon name="Lock" size={12} /> บทที่ {st.next.id} “{st.next.title}” · {st.next.need}</div>}
        </div>
      )}
    </Section>
  )
}

/* ---------- money chips ---------- */
export function FiatChip({ v, className = '' }) { return <span className={`px-chip text-emerald-700 ${className}`} title="FIAT — หาง่าย แต่เฟ้อ"><PxIcon name="em_fiat" size={15} /> <b className="num">{Math.round(v).toLocaleString()}</b></span> }
export function GoldChip({ v, className = '' }) { return <span className={`px-chip text-amber-600 ${className}`} title="GOLD — หายาก ไม่เฟ้อ"><PxIcon name="em_gold" size={15} /> <b className="num">{Math.round(v).toLocaleString()}</b></span> }
export function Wallet({ rpg }) { return <><FiatChip v={rpg.fiat} /><GoldChip v={rpg.gold} /></> }

/** "💵 120 · 🪙 2", red when you can't afford that part. */
/** can this hired NPC go up a level right now (items in the bag + FIAT) */
const npcUpReady = (rpg, id) => { const lv = rpg.town.npcLv(id); if (lv >= NPC_MAX_LV) return false; const c = npcUpCost(id, lv + 1); return haveAll(c.need, rpg.farm.bag || {}) && rpg.afford(priceOf([c.fiat, 0], rpg.econData)) }
/** the next level of a hired NPC: what it gives, what it costs (have/need per item), one green or grey button */
function NpcUpgrade({ rpg, id, ok }) {
  const lv = rpg.town.npcLv(id), SV = NPC_SERVICE[id]
  const svc = SV && <div className="text-[11px] text-teal-700" data-testid="npc-service">บริการ: {SV.what} {SV.boost ? 'ดีขึ้น' : 'ถูกลง'} {SV.pct[0]}% ที่ขั้น 3 · {SV.pct[1]}% ที่ขั้น 5{npcService(id, rpg.town) ? ` (ตอนนี้ ${npcService(id, rpg.town)}%)` : ''}</div>
  if (lv >= NPC_MAX_LV) return <><div className="px-inner p-2 text-amber-700 font-semibold" data-testid="npc-up-max">ขั้นสูงสุดแล้ว ({NPC_MAX_LV}/{NPC_MAX_LV})</div>{svc}</>
  const c = npcUpCost(id, lv + 1), p = priceOf([c.fiat, 0], rpg.econData), bag = rpg.farm.bag || {}, next = npcAt(id, lv + 1)
  const can = haveAll(c.need, bag) && rpg.afford(p), short = missingN(c.need, bag)
  return (
    <div className={`px-inner p-2 space-y-1.5 ${can ? 'ring-2 ring-emerald-400' : ''}`} data-testid="npc-up">
      <div><b>อัปเป็นขั้น {lv + 1}</b> → <span className="text-teal-700 font-semibold">{next.perkText}</span> <span className="text-slate-500">· ค่าจ้าง {next.wage}/วัน</span></div>
      {svc}
      <div className="flex items-center gap-1"><Chip e="🗺" v={c.map.name} tip={`ใช้ของจาก${c.map.name} (ล่าที่แผนที่นี้เพื่อหาของ)`} /><Info label="วิธีหาของ">{`ใช้ของจาก${c.map.name} (ล่าที่แผนที่นี้เพื่อหาของ) · แตะไอเทมเพื่อดูว่าดรอปจากมอนตัวไหน`}</Info></div>
      <div className="grid grid-cols-2 gap-1">{Object.entries(c.need).map(([k, v]) => { const have = bag[k] || 0; return (
        <ItemLink key={k} k={k} className={`!no-underline flex items-center gap-1 text-[11px] px-1 py-0.5 border ${have >= v ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200'}`}><ItemIcon k={k} size={20} /><span className="flex-1 truncate">{itemName(k)}</span><b className={have >= v ? 'text-emerald-700' : 'text-rose-600'}>{have}/{v}</b><span className="text-[9px] text-slate-400">ⓘ</span></ItemLink>) })}</div>
      <button className={`px-btn w-full justify-center ${can ? 'ready' : ''}`} disabled={!can} data-testid="npc-up-go" onClick={() => ok(rpg.upgradeNpc(id), `${NPC_BY_ID[id].name}ขึ้นขั้น ${lv + 1}!`)}>
        {can ? <><PxIcon name="npc_up" size={14} /> อัปขั้น ✓ · <Price p={p} rpg={rpg} /></> : short ? `ขาดของอีก ${short} ชิ้น` : <>FIAT ไม่พอ · <Price p={p} rpg={rpg} /></>}</button>
    </div>
  )
}

export function Price({ p, rpg }) {
  if (!p) return null
  return (
    <span className="inline-flex items-center gap-1.5 num text-xs font-semibold">
      {p.fiat > 0 && <span className={rpg.fiat >= p.fiat ? 'text-emerald-700' : 'text-rose'}><PxIcon name="em_fiat" size={13} className="mr-0.5" />{p.fiat.toLocaleString()}</span>}
      {p.gold > 0 && <span className={rpg.gold >= p.gold ? 'text-amber-600' : 'text-rose'}><PxIcon name="em_gold" size={13} className="mr-0.5" />{p.gold}</span>}
      {!p.fiat && !p.gold && <span className="text-slate-500">ฟรี</span>}
    </span>
  )
}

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
const btn = 'px-3 py-1.5 text-xs font-semibold border-2 border-slate-800 disabled:bg-slate-200 disabled:text-slate-400 disabled:border-slate-300'

const DECOR_GROUPS = [
  { key: 'basic', tab: 'ทั่วไป', note: 'ซื้อได้ตลอด', list: DECOR.filter((d) => !d.craft && !d.event) },
  { key: 'craft', tab: 'จากวัสดุมอนสเตอร์', note: 'สร้างที่ ตลาดและเมือง → ชาวเมืองประดิษฐ์ ไม่มีขายในร้าน', list: DECOR.filter((d) => d.craft) },
  { key: 'event', tab: 'เทศกาล', note: 'วางขายเฉพาะช่วงเทศกาลนั้น ซื้อแล้วเก็บไว้ตลอดไป', list: DECOR.filter((d) => d.event) },
]

/** town income + the town story: under the hero on wide screens (VaultRpg left column), in the street tab on phones */
export function TownSide({ rpg }) {
  const T = rpg.town
  const [res, setRes] = useState(null)
  return (
    <>
      <section className="px-card p-3.5 flex items-center gap-3" data-testid="town-collect">
        <PxIcon name="em_basket" size={36} />
        <div className="flex-1 min-w-0 text-sm">
          {res ? <div className="anim-pop font-semibold text-emerald-700">เก็บได้ +{res.fiat} FIAT ({res.days} วัน){res.interest ? ` · ดอกเบี้ย ${res.interest}` : ''}{res.wage ? ` · หักค่าจ้าง NPC ${res.wage}` : ''}</div>
            : rpg.collectReady ? <div className="flex items-center gap-1.5 flex-wrap"><Chips size={14} items={[{ e: '💵', v: `+${rpg.collectAmount}`, tip: `รายได้เมืองสะสม ${rpg.collectDays} วัน`, tone: 'gain' }, { e: '📅', v: `${rpg.collectDays} วัน`, tip: 'วันที่สะสม (เก็บไว้ได้สูงสุด 7 วัน)' }, T.wages ? { e: '👥', v: `−${T.wages * rpg.collectDays}`, tip: 'ค่าจ้าง NPC', tone: 'cost' } : null]} /><Info label="รายได้เมือง">{`ฟาร์ม ตลาด NPC${T.bankRate ? ' + ดอกเบี้ยธนาคาร' : ''} · เก็บไว้ได้สูงสุด 7 วัน ไม่หายไปไหน`}</Info></div>
            : <div className="text-slate-500">{T.dailyFiat || T.bankRate ? 'เก็บครบแล้ว รายได้จะสะสมทุกวันที่คุณทำอะไรสักอย่าง' : 'สร้างฟาร์ม ตลาด หรือจ้าง NPC เพื่อมีรายได้รายวัน'}</div>}
        </div>
        <button className={`${btn} bg-emerald-500 text-white`} disabled={!rpg.collectReady} onClick={() => { const r = rpg.collect(); setRes(r); if (r) rewardPop({ title: 'เก็บรายได้เมือง!', items: [{ k: 'em_fiat', v: `+${r.fiat}` }], sound: 'win' }) }}>เก็บ</button>
      </section>
      {T.incomeParts && T.dailyFiat > 0 && (() => { const P = T.incomeParts, pct = (v) => (v ? ` ${v > 0 ? '+' : ''}${v}%` : '')
        return <div className="px-inner px-3 py-2 text-[11px] text-slate-600 -mt-2 flex items-center gap-1 flex-wrap" data-testid="town-income-parts" title="รายได้ต่อวัน"><Emo e="📅" size={14} /><Chips size={13} items={[{ e: '💵', v: P.base, tip: 'ฐานรายได้ต่อวัน' }, { e: '😊', v: `×${P.happyMult.toFixed(2)}`, tip: 'ตัวคูณความสุข' }, P.landPct ? { e: '🏘', v: pct(P.landPct).trim(), tip: 'ระดับเมือง' } : null, P.prosperPct ? { e: '✨', v: pct(P.prosperPct).trim(), tip: 'ความรุ่งเรือง' } : null, P.skinPct ? { e: '👕', v: pct(P.skinPct).trim(), tip: 'ชุดสะสม' } : null, P.lifePct ? { e: '🌱', v: pct(P.lifePct).trim(), tip: 'ทักษะชีวิต' } : null, P.policyPct ? { e: '📜', v: pct(P.policyPct).trim(), tip: 'นโยบายเมือง' } : null]} />=<Chip e="💵" v={T.dailyFiat} tip="รายได้ต่อวัน" tone="gain" />{T.wages ? <><Chip e="👥" v={`−${T.wages}`} tip="ค่าจ้าง NPC ต่อวัน" tone="cost" />=<Chip e="💰" v={T.dailyFiat - T.wages} tip="สุทธิต่อวัน" tone="gain" /></> : null}</div> })()}

      <TownStory rpg={rpg} />
    </>
  )
}

/** jump to a game tab (and sub-tab) */
export const goGame = (tab, sub) => { const st = useStore.getState(); st.setUi(routePatch(tab, sub, st.ui.rpgSub || {})) } // gameRoutes.js: always a real tab + sub
/** แลกเงิน FIAT → GOLD, shown in the ตลาด tab */
export function ExchangeBox({ rpg }) {
  const showToast = useStore((s) => s.showToast)
  const ok = (done, msg) => { if (done) showToast(msg); else showToast('FIAT/GOLD ไม่พอ หรือทำไม่ได้ตอนนี้') }
  return <ExchangeCard rpg={rpg} ok={ok} btn={btn} />
}
export default function TownTab({ rpg, view }) {
  useEffect(() => { loadCycle().then(shareWithTown).catch(() => {}) }, [])
  const T = rpg.town
  const [decTab, setDecTab] = useState('basic')
  const showToast = useStore((s) => s.showToast)
  const theme = useActiveTheme()
  const [sel, setSel] = useState(null) // plot index | 'hall' | null
  const [full, setFull] = useState(false)
  const wide = useWide()
  const sub = view || 'over' // game route town.<sub>: over (street, prosperity, festivals) · buildings (land level + plots) · npcs · decor · econ (shown under ตลาดและเมือง → เศรษฐกิจ)
  const party = rpg.party.filter((p) => p.joined && p.id !== 'knight').map((p) => p.id)
  const ok = (done, msg) => { if (done) showToast(msg); else showToast('FIAT/GOLD ไม่พอ หรือทำไม่ได้ตอนนี้') }

  return (
    <div className="space-y-4">
      {sub !== 'econ' && <section className="px-card overflow-hidden">
        <div className="p-3 flex items-center gap-2 flex-wrap">
          <div className="flex-1 min-w-0">
            <div className="font-bold">เมืองของฉัน <span className="px-font text-[9px] text-teal-600">LAND {T.landLv}</span> <span className="text-xs font-semibold text-slate-600">{T.land.name}</span></div>
            <Help>ถนนในเมือง เพื่อน ๆ และชาวเมืองเดินเล่นอยู่ · อาคาร NPC และของแต่งอยู่ในแท็บย่อย “อาคาร” “NPC และบริการ” “ตกแต่ง”</Help>
          </div>
        </div>
        <div className="relative">
          <TownScene fill town={T} party={party} pet={rpg.pet.sprite} pets={rpg.idlePets} hue={rpg.skin?.hue || 0} dark={theme === 'pixel-night'} world={sceneWorld(rpg)} traces={rpg.traces} extra={sceneExtra(rpg)} growth={rpg.growth} />
          <button onClick={() => setFull(true)} className="absolute right-2 top-2 px-2 py-1 text-xs font-bold bg-slate-900/80 text-white" data-testid="town-full-open">⛶ ดูเต็มจอ</button>
        </div>
        {full && <TownFull onClose={() => setFull(false)} town={T} party={party} pet={rpg.pet.sprite} pets={rpg.idlePets} hue={rpg.skin?.hue || 0} dark={theme === 'pixel-night'} world={sceneWorld(rpg)} traces={rpg.traces} extra={sceneExtra(rpg)} growth={rpg.growth} />}
        <TodayTraces rpg={rpg} className="px-3 py-2 border-t-2 border-slate-800" />
        <TownTalk rpg={rpg} className="px-3 py-2 border-t-2 border-slate-800/10" />
        <div className="grid grid-cols-4 text-center text-[11px] border-t-2 border-slate-800">
          <WorldStrip world={rpg.world} rank={rpg.rank} bdayReady={rpg.bdayReady} />
          <Stat icon={<Users size={13} />} label="ประชากร" v={T.pop} />
          <Stat icon={<Smile size={13} />} label="ความสุข" v={`${T.happiness}%`} />
          <Stat icon={<Coins size={13} />} label="FIAT/วัน" v={`+${T.dailyFiat}`} />
          <Stat icon={<Sparkles size={13} />} label="ร่องรอยวันนี้" v={rpg.traces?.count || 0} />
        </div>
      </section>}


      {sub === 'over' && <>
      {!wide && <TownSide rpg={rpg} />}
      {wide && <Help className="px-1">เก็บรายได้เมืองและเรื่องเล่าอยู่ใต้หีบรายวันฝั่งซ้าย · อาคาร ของแต่ง เศรษฐกิจ และเทศกาลอยู่ในแท็บย่อยของหมวดเมือง</Help>}
      </>}

      {sub === 'econ' && <>
      <button type="button" className="px-inner w-full p-2 text-[12px] text-left" onClick={() => goGame('market', 'exchange')} data-testid="town-exchange-link">แลกเงิน FIAT ↔ GOLD ย้ายไปอยู่ที่แท็บ “ตลาดและเมือง → แลกเงิน” แตะเพื่อไป</button>
      <Section icon={Smile} title="HAPPINESS · ความสุขของเมือง" right={<span className="flex items-center gap-1.5"><b className="num text-sm" data-testid="happy-now">{T.happiness}%</b><GuideBtn to="town.happy" /></span>}>
        <EffectTags hunt town />
        <div className="space-y-1 text-xs">
          {T.happyParts.map(([k, v]) => <div key={k} className="flex justify-between"><span>{k}</span><span className={`num font-semibold ${v < 0 ? 'text-rose' : 'text-emerald-700'}`}>{v > 0 ? '+' : ''}{v}</span></div>)}
          <div className="flex justify-between border-t-2 border-slate-800/10 pt-1 font-bold"><span>รวม</span><span className="num">{T.happyRaw} → นับเป็นความสุข {T.happiness}% (เต็มที่ 100)</span></div>
          <div className="px-inner p-2 mt-1 space-y-0.5" data-testid="happy-effects">
            <div className="text-[10px] font-bold text-slate-500">ความสุข {T.happiness}% ทำให้</div>
            <div>• รายได้เมืองรายวัน ×{T.happyMult.toFixed(2)} <span className="text-slate-400">(0% = ×0.60 · 100% = ×1.00)</span></div>
            <div>• ทุกชั่วโมงมีโอกาส {Math.round(happyBonusChance(T.happiness) * 100)}% ได้พลังกายโบนัส +1 <span className="text-slate-400">(100% = 50%)</span></div>
          </div>
          <Chips size={12} items={[{ e: '🏠', v: '−3/หลังที่เกิน', tip: 'บ้านมากกว่าอาคารอื่นจะแออัด −3 ความสุขต่อหลังที่เกิน', tone: 'warn' }]} />
        </div>
      </Section>
      <ProsperityCard rpg={rpg} T={T} />
      </>}

      {sub === 'over' && <FestivalCalendar T={T} rpgEvent={rpg.world.event?.id || null} />}

      {sub === 'buildings' && <LandCard rpg={rpg} T={T} ok={ok} />}
      {sub === 'buildings' && <>
      <Section icon={Hammer} title={`BUILDINGS · อาคาร ${T.built.length}/${T.plotCount} แปลง`} right={<GuideBtn to="town.buildings" />}>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          <button onClick={() => setSel('hall')} className="px-inner p-2 text-center hover:bg-teal-50" data-testid="plot-hall">
            <Art name={`bld_hall_${T.town.hall}`} size={34} fallback={HALL.emoji} /><div className="text-[11px] font-semibold">{HALL.name}</div><div className="px-font text-[8px] text-amber-600">{'★'.repeat(T.town.hall)}</div>
          </button>
          {T.plots.map((b, i) => (
            <button key={i} onClick={() => setSel(i)} className={`px-inner p-2 text-center hover:bg-teal-50 ${sel === i ? 'ring-2 ring-amber-400' : ''}`} data-testid={`plot-${i}`}>
              {b ? <Art name={`bld_${b.type}_${b.lv}`} size={34} fallback={BUILDINGS[b.type].emoji} /> : <Art name="pr_plot" size={34} fallback="➕" />}
              <div className="text-[11px] font-semibold truncate">{b ? BUILDINGS[b.type].name : `แปลง ${i + 1}`}</div>
              <div className="px-font text-[8px] text-amber-600 h-3">{b ? '★'.repeat(b.lv) : <span className="text-slate-400">ว่าง</span>}</div>
            </button>
          ))}
        </div>
        <Help className="mt-2" label="แปลงเพิ่มได้อย่างไร">เมืองตั้งอยู่ในหุบเขาตอนใต้ ทางเกวียนตะวันออกออกสู่ทุ่ง · แปลงเพิ่มเมื่อขยายศาลากลางและเมื่อระดับดินแดนสูงขึ้นตามมูลค่าสุทธิ</Help>
      </Section>

      </>}
      {sub === 'npcs' && <ServicesKit rpg={rpg} />}
      {sub === 'npcs' && <>
      <Section icon={Users} title={`NPC · ชาวเมือง (${T.npcs.length}/${T.npcSlots})`} right={<GuideBtn to="town.npc" />}>
        {!T.npcSlots && <div className="text-xs text-slate-500 mb-2">สร้าง <PxIcon name="Beer" size={13} /> โรงเตี๊ยมก่อน เพื่อมีที่พักให้ NPC ที่จ้างมา</div>}
        <ItemGrid testid="npc-grid" perPage={8} items={[
          ...RESIDENTS.map((n) => ({ id: n.id, n, res: true, owned: true, name: n.name, art: <Portrait sprite={n.sprite} size={36} />, badge: <span className="text-slate-500">ชาวบ้าน</span> })),
          ...NPCS.map((n) => { const hired = T.npcs.includes(n.id); return { id: n.id, n, hired, owned: hired, testid: `npc-${n.id}`, dim: !hired && !T.npcSlots, name: n.name, art: <Portrait sprite={n.sprite} size={36} dim={!hired && !T.npcSlots} />, badge: hired ? <span className="text-teal-700">ทำงานอยู่ · ขั้น {T.npcLv(n.id)}</span> : <Price p={priceOf(n.cost, rpg.econData)} rpg={rpg} />,
            ...(hired && T.npcLv(n.id) < NPC_MAX_LV && npcUpReady(rpg, n.id) ? { tone: 'ready', foot: 'อัปขั้นได้ ✓' } : hired && T.npcLv(n.id) >= NPC_MAX_LV ? { tone: 'done', foot: 'ขั้นสูงสุด' } : {}) } }),
        ]} detail={({ n, res, hired }, close) => {
          const p = !res && priceOf(n.cost, rpg.econData)
          return (
            <div className="space-y-2 text-xs">
              {(() => { const a = !res && npcAt(n.id, T.npcLv(n.id)); return <DetailHead art={<Portrait sprite={n.sprite} size={64} />} lines={res ? ['ชาวบ้านดั้งเดิมของเมือง'] : [<span key="p" className="text-teal-700 font-semibold">{a.perkText}</span>, `ค่าจ้าง ${a.wage} FIAT/วัน (ถ้าเงินไม่พอก็ยังทำงาน)`, <span key="l" className="font-semibold">ขั้น {a.lv}/{NPC_MAX_LV}</span>]} /> })()}
              {hired && <NpcUpgrade rpg={rpg} id={n.id} ok={ok} />}
              {(res || hired) && <div className="italic text-slate-600">“{townLines(rpg).find((l) => l.id === n.id)?.text || n.line || ''}”</div>}
              {!res && !hired && <button className={`${btn} w-full bg-violet-500 text-white flex items-center justify-center gap-1 [&_span]:!text-white`} disabled={T.npcs.length >= T.npcSlots || !rpg.afford(p)} onClick={() => { ok(rpg.hire(n.id), `${n.name}ย้ายเข้าเมืองแล้ว!`); close() }} data-testid="npc-hire">จ้าง <Price p={p} rpg={rpg} /></button>}
              {!res && !hired && T.npcs.length >= T.npcSlots && <div className="text-slate-500">{T.npcSlots ? 'ที่พักเต็มแล้ว ขยายโรงเตี๊ยมเพื่อเพิ่มที่' : 'ต้องสร้างโรงเตี๊ยมก่อน'}</div>}
              <LoreBlock category="npcs" id={n.id} />
            </div>
          )
        }} />
      </Section>

      </>}
      {sub === 'decor' && <>
      <Section icon={Sparkles} title="ของที่ระลึกจากบอส">
        <div className="text-[13px] text-slate-600 mb-2" data-testid="souv-note">บอสแผนที่ที่ปราบแล้วตั้งเป็นรูปปั้นหน้าเมืองได้ {SOUV_MAX} ตัว · ฝันร้ายครบ 5 ดาวเป็นสีทอง · ภาพเท่านั้น</div>
        <div className="grid grid-cols-4 gap-2" data-testid="souv">{SOUVENIRS.map((s) => { const ok2 = souvOwned(rpg.farm, s), on = souvOn(rpg.farm).some((x) => x.id === s.id); return <button key={s.id} type="button" disabled={!ok2} aria-pressed={on} onClick={() => rpg.setFarm({ souv: souvToggle(rpg.farm, s.id) })} className={`px-tab !flex-col !gap-1 !py-2 ${on ? 'on' : ''}`} title={ok2 ? s.name : 'ปราบบอสของแผนที่นี้ก่อน'} data-testid={`souv-${s.id}`}><span style={{ filter: !ok2 ? 'brightness(0)' : souvGold(rpg.farm, s) ? 'grayscale(1) contrast(.8) brightness(1.3) sepia(1) saturate(4)' : 'grayscale(1) contrast(.72) brightness(1.55)' }}><Portrait sprite={`mon_${s.id}`} size={44} /></span><span className="text-[12px]">{ok2 ? (on ? 'ตั้งอยู่' : 'ตั้ง') : '🔒'}</span></button> })}</div>
      </Section>
      <Section icon={Sparkles} title="DECOR · ตกแต่งเมือง">
        <Chips className="mb-2" size={13} items={[{ e: '😊', v: '+ ≤100%', tip: 'ของแต่งทุกชิ้นเพิ่มความสุขเมือง (สูงสุด 100%)', tone: 'gain' }, { e: '🌷', v: `${T.decor.length} ชิ้น`, tip: `ติดตั้งแล้ว ${T.decor.length} ชิ้น` }]} />
        <div className="flex gap-1.5 mb-2 flex-wrap" data-testid="decor-tabs">
          {DECOR_GROUPS.map((g) => { const n = g.list.filter((d) => T.decor.includes(d.id)).length; return <button key={g.key} onClick={() => setDecTab(g.key)} className={`px-tab ${decTab === g.key ? 'on' : ''}`} data-testid={`decor-tab-${g.key}`}>{g.tab} <span className="opacity-70">{n}/{g.list.length}</span></button> })}
        </div>
        {DECOR_GROUPS.filter((g) => g.key === decTab).map((grp) => (
          <div key={grp.key} className="mb-3" data-testid={`decor-${grp.key}`}>
            {grp.note && <Help className="mb-1.5" label="เกี่ยวกับกลุ่มนี้">{grp.note}</Help>}
            <ItemGrid testid={`decor-grid-${grp.key}`} items={grp.list.map((d) => {
              const own = T.decor.includes(d.id), onSale = !d.event || decorOnSale(d, rpg.world)
              const pr = rpg.decorPrice ? rpg.decorPrice(d) : priceOf(d.cost, rpg.econData), can = !own && !d.craft && onSale && rpg.afford(pr)
              const short = [pr.fiat > rpg.fiat && `${(pr.fiat - rpg.fiat).toLocaleString()} FIAT`, pr.gold > rpg.gold && `${pr.gold - rpg.gold} GOLD`].filter(Boolean).join(' ')
              const cost = [pr.fiat > 0 && pr.fiat.toLocaleString(), pr.gold > 0 && `${pr.gold} GOLD`].filter(Boolean).join(' + ') || 'ฟรี'
              const tone = own ? 'done' : can ? 'ready' : 'missing'
              const foot = own ? 'ติดตั้งแล้ว ✓' : d.craft ? 'ทำที่ชาวเมือง' : !onSale ? 'รอเทศกาล' : can ? `ซื้อ ${cost}` : `ขาด ${short}`
              return { id: d.id, d, own, onSale, tone, foot, dim: !own && !can, name: d.name, art: <Art name={DECOR_ART[d.id] || d.id} size={32} fallback={d.emoji} />,
                badge: d.looks ? <span className="text-slate-600">ภาพ</span> : <span className="text-teal-700">+{d.happy}</span> }
            }).sort((a, b) => ({ ready: 0, missing: 1, done: 2 }[a.tone] - { ready: 0, missing: 1, done: 2 }[b.tone]))} detail={({ d, own, onSale }, close) => {
              const p = rpg.decorPrice ? rpg.decorPrice(d) : priceOf(d.cost, rpg.econData)
              return (
                <div className="space-y-2">
                  <DetailHead art={<Art name={DECOR_ART[d.id] || d.id} size={64} fallback={d.emoji} />} lines={[
                    d.looks ? <span key="h" className="text-slate-600 font-semibold">ของตกแต่งภาพเท่านั้น (ไม่มีบัฟ · ซื้อครั้งเดียว · ขายคืนไม่ได้)</span> : <span key="h" className="text-teal-700 font-semibold">ความสุข +{d.happy}</span>, d.scene,
                    d.event && <span key="e" className={onSale ? 'text-rose-600 font-semibold' : 'text-slate-500'}>{onSale ? 'ขายอยู่ตอนนี้ · ' : ''}ของเทศกาล{d.event === 'sale' ? 'วันเลขเบิ้ล' : EVENTS[d.event]?.name || ''}</span>,
                  ]} />
                  {own ? <div className="text-sm text-teal-700 font-semibold">ติดตั้งแล้ว ✓</div>
                    : d.craft ? <div className="text-xs text-slate-600">สร้างจากวัสดุมอนสเตอร์ที่ ตลาดและเมือง → ชาวเมืองประดิษฐ์ ไม่มีขายในร้าน</div>
                    : !onSale ? <div className="text-xs text-slate-600">รอเทศกาลรอบหน้า</div>
                    : <button className={`${btn} w-full bg-white`} disabled={!rpg.afford(p)} onClick={() => { ok(rpg.buyDecor(d.id), `ติดตั้ง${d.name}แล้ว`); close() }} data-testid="decor-buy">ซื้อและติดตั้ง <Price p={p} rpg={rpg} /></button>}
                  <LoreBlock category="decor" id={d.id} />
                </div>
              )
            }} />
          </div>
        ))}
      </Section>

      </>}

      <PlotSheet rpg={rpg} sel={sel} onClose={() => setSel(null)} ok={ok} />
    </div>
  )
}

/** ระดับเมือง (Land L1–L5): the street backdrop grows from a forest village to a crystal city, with a small buff */
function LandCard({ rpg, T, ok }) {
  const lv = T.landLv, next = LAND[lv + 1], p = rpg.landPrice(), can = p && rpg.afford(p)
  const buff = (L) => [L.townPct && `รายได้เมือง +${L.townPct}%`, L.stamina && `พลังกาย +${L.stamina}/วัน`].filter(Boolean).join(' · ') || 'ยังไม่มีบัฟ'
  return (
    <Section icon={Hammer} title={`TOWN LEVEL · ระดับเมือง ${lv}/${LAND_MAX}`} right={<GuideBtn to="town.land" />}>
      <div className="grid grid-cols-5 gap-1 mb-2" data-testid="land-ladder">
        {LAND.slice(1).map((L) => (
          <div key={L.lv} className={`px-inner p-0.5 text-center ${L.lv === lv ? 'ring-2 ring-amber-400' : L.lv < lv ? '' : 'opacity-50 grayscale'}`} data-testid={`land-step-${L.lv}`}>
            <img src={`./sprites/land${L.lv}_day.png`} alt="" className="w-full" style={{ imageRendering: 'pixelated', aspectRatio: '5 / 2', objectFit: 'cover' }} />
            <div className="px-font text-[8px] mt-0.5">L{L.lv}</div>
          </div>
        ))}
      </div>
      <div className="px-inner p-2 text-xs space-y-0.5" data-testid="land-now">
        <div><b>{T.land.name}</b> <span className="text-slate-500">· {T.land.note}</span></div>
        <div className="text-teal-700 font-semibold">{buff(T.land)}</div>
      </div>
      {next ? (
        <div className={`px-inner p-2 mt-2 text-xs space-y-1.5 ${can ? 'ring-2 ring-emerald-400' : ''}`} data-testid="land-next">
          <div className="flex gap-2 items-center">
            <img src={`./sprites/land${next.lv}_day.png`} alt="" className="w-28 shrink-0" style={{ imageRendering: 'pixelated' }} />
            <div className="min-w-0">
              <div className="font-bold">ขั้นต่อไป L{next.lv} · {next.name}</div>
              <div className="text-slate-500">{next.note}</div>
              <div className="text-teal-700 font-semibold">{buff(next)} <span className="text-slate-400 font-normal">(แทนของเดิม)</span></div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <Price p={p} rpg={rpg} />
            <button className={`px-btn ${can ? 'ready' : ''}`} disabled={!can} onClick={() => ok(rpg.upgradeLand(), `เมืองขยายเป็น ${next.name}!`)} data-testid="land-up"><ArrowUpCircle size={13} className="inline -mt-0.5" /> ขยายเมือง</button>
          </div>
        </div>
      ) : <div className="px-inner p-2 mt-2 text-amber-700 font-semibold text-xs" data-testid="land-max">ระดับเมืองสูงสุดแล้ว</div>}
      <Help className="mt-2">ฉากถนนด้านบนเปลี่ยนตามระดับเมือง · บัฟรายได้คูณรวมกับความสุขและความรุ่งเรือง · พลังกายนับรวมในพลังกายรายวัน</Help>
    </Section>
  )
}

/** ความรุ่งเรือง: happiness above 100 keeps counting (prosperity.js) */
function ProsperityCard({ rpg, T }) {
  const showToast = useStore((s) => s.showToast)
  const p = T.prosperity, next = PROSPER_TIERS.find((t) => p < t.at), cv = rpg.caravan
  return (
    <Section icon={TrendingUp} title="PROSPERITY · ความรุ่งเรือง" right={<span className="flex items-center gap-1.5"><b className="num text-sm" data-testid="prosper-now">{p}</b><GuideBtn to="town.prosper" /></span>}>
      <EffectTags hunt town />
      <Help className="mb-2" label="ความสุขเกิน 100">ความสุขที่เกิน 100 ไม่หายไปไหน แต่สะสมเป็นความรุ่งเรือง ของตกแต่ง NPC และวัดทุกชิ้นจึงยังมีความหมายแม้ความสุขเต็มแล้ว</Help>
      <div className="px-inner p-2 text-xs mb-2" data-testid="prosper-income">ทุก {PROSPER_STEP} แต้ม รายได้เมือง +1% · ตอนนี้ <b className="text-emerald-700">+{T.prosperPct}%</b> <span className="text-slate-400">(สูงสุด +{PROSPER_MAX_PCT}%)</span></div>
      <div className="space-y-1.5">{PROSPER_TIERS.map((t, i) => {
        const on = T.prosperTier > i
        return <div key={t.at} className={`px-inner p-2 flex items-center gap-2 text-xs ${on ? 'bg-amber-50 ring-2 ring-amber-400' : ''}`} data-testid={`prosper-tier-${i + 1}`}>
          <span style={{ filter: on ? undefined : 'grayscale(1)', opacity: on ? 1 : 0.5 }}><PxIcon name={t.icon} size={30} /></span>
          <div className="flex-1 min-w-0"><div className="font-bold">ขั้น {i + 1} · {t.name} <span className="font-normal text-slate-500">({t.at} แต้ม)</span></div><div className="text-slate-600">{t.text}</div></div>
          {on ? <span className="text-emerald-700 font-bold shrink-0">✓</span> : <span className="text-slate-400 shrink-0 num">อีก {t.at - p}</span>}
        </div>
      })}</div>
      {!next && <div className="text-[11px] text-amber-700 mt-2">ปลดครบทุกขั้นแล้ว · แต้มที่เกินยังเพิ่มรายได้ได้จนถึง +{PROSPER_MAX_PCT}%</div>}
      {cv && <div className="mt-3" data-testid="caravan">
        <div className="flex items-center gap-2 mb-1.5"><PxIcon name="pr_cart" size={26} /><b className="text-sm flex-1">คาราวานนักเดินทาง</b><Chip e="📅" v="จันทร์" tip="ของเปลี่ยนทุกวันจันทร์" /></div>
        <div className="grid grid-cols-3 gap-1.5">{cv.items.map((o) => <div key={o.id} className="px-inner p-1.5 text-center text-[11px]">
          <div className="grid place-items-center"><PxIcon name={`mat_${o.k}`} size={30} /></div>
          <div className="font-semibold truncate">{o.name} ×{o.n}</div>
          <button className="px-btn w-full justify-center !py-0.5 !px-1 text-[10px] mt-1" disabled={o.sold || rpg.fiat < o.price} data-testid={`caravan-buy-${o.k}`}
            onClick={() => showToast(rpg.buyCaravan(o.id) ? `ได้${o.name} ×${o.n}` : 'FIAT ไม่พอ')}>{o.sold ? 'ซื้อแล้ว' : `${o.price.toLocaleString()} FIAT`}</button>
        </div>)}</div>
      </div>}
    </Section>
  )
}

const Stat = ({ icon, label, v }) => <div className="py-2 border-r-2 last:border-r-0 border-slate-800/10"><div className="flex items-center justify-center gap-1 text-slate-500">{icon}{label}</div><div className="font-bold num text-sm">{v}</div></div>

function PlotSheet({ rpg, sel, onClose, ok }) {
  const T = rpg.town
  const [confirm, setConfirm] = useState(false)
  if (sel == null) return null
  const close = () => { setConfirm(false); onClose() }
  if (sel === 'hall') {
    const p = rpg.hallPrice(), lv = T.town.hall
    return (
      <Sheet open onClose={close} title={`${HALL.name} ระดับ ${lv}`}>
        <div className="text-sm">ศูนย์กลางของเมือง ยิ่งระดับสูง ยิ่งมีที่ดินให้สร้างมากขึ้น</div>
        <div className="mt-3 px-inner p-3 text-sm">ตอนนี้: ที่ดิน {HALL.plots[lv - 1]} แปลง (+ โบนัสจากดินแดน {T.plotCount - HALL.plots[lv - 1]})</div>
        {p ? (
          <div className="mt-3 px-inner p-3">
            <div className="text-sm font-semibold">อัปเกรดเป็นระดับ {lv + 1}: ที่ดิน {HALL.plots[lv]} แปลง</div>
            <div className="mt-2 flex items-center justify-between"><Price p={p} rpg={rpg} /><button className={`${btn} bg-teal-500 text-white`} disabled={!rpg.afford(p)} onClick={() => { ok(rpg.upgradeHall(), 'ขยายศาลากลางแล้ว!'); close() }}><ArrowUpCircle size={13} className="inline -mt-0.5" /> อัปเกรด</button></div>
          </div>
        ) : <div className="mt-3 text-sm text-teal-700 font-semibold">ระดับสูงสุดแล้ว 👑</div>}
        <LoreBlock category="buildings" id="hall" />
      </Sheet>
    )
  }
  const b = T.plots[sel]
  if (!b) {
    return (
      <Sheet open onClose={close} title={`แปลงที่ ${sel + 1} · เลือกสิ่งที่จะสร้าง`}>
        <div className="space-y-2">
          {Object.entries(BUILDINGS).map(([type, B]) => {
            const p = rpg.buildPrice(type, 1), full = T.count(type) >= B.max
            const locked = B.req && !B.req(rpg.habits)
            return (
              <div key={type} className="px-inner p-2.5 flex items-center gap-3" data-testid={`build-${type}`}>
                <span className="w-8 text-center"><Art name={`bld_${type}_1`} size={32} fallback={B.emoji} /></span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold">{B.name} <span className={`text-[10px] font-normal ${T.count(type) ? 'text-teal-700' : 'text-slate-400'}`}>{B.max === 1 ? (T.count(type) ? 'มีแล้ว' : 'สร้างได้ 1 หลัง') : T.count(type) ? `มีแล้ว ${T.count(type)} · สร้างเพิ่มได้อีก ${Math.max(0, B.max - T.count(type))} (สูงสุด ${B.max})` : `สร้างได้สูงสุด ${B.max} หลัง`}</span></div>
                  <div className="text-[11px] text-slate-600 flex items-start gap-1"><span className="flex-1">{effectPart(B.desc)}</span><Info label="รายละเอียดอาคาร">{B.desc}{B.max > 1 && T.count(type) > 0 && T.count(type) < B.max ? ' · แต่ละหลังให้ผลแยกกัน รายได้รวมกัน หรืออัปเกรดหลังเดิมได้ที่แปลงนั้น' : ''}</Info></div>
                  <div className="text-[11px] text-teal-700">{B.perkText(B.perk[0])}</div>
                  {locked && <div className="text-[11px] text-amber-700"><PxIcon name="Lock" size={12} /> ต้อง: {B.reqText}</div>}
                  <LoreBlock category="buildings" id={type} />
                </div>
                <div className="flex flex-col items-end gap-1"><Price p={p} rpg={rpg} />
                  <button className={`${btn} bg-teal-500 text-white`} disabled={full || locked || !rpg.afford(p)} onClick={() => { ok(rpg.build(sel, type), `สร้าง${B.name}แล้ว!`); close() }}>{full ? 'ครบแล้ว' : 'สร้าง'}</button>
                </div>
              </div>
            )
          })}
        </div>
      </Sheet>
    )
  }
  const B = BUILDINGS[b.type], next = b.lv < 3 ? rpg.buildPrice(b.type, b.lv + 1) : null
  return (
    <Sheet open onClose={close} title={`${B.name} · แปลงที่ ${sel + 1}`}>
      <div className="text-sm text-slate-600">{B.desc}</div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {B.perk.map((v, k) => (
          <div key={k} className={`px-inner p-2 ${k + 1 === b.lv ? 'ring-2 ring-teal-500' : k + 1 < b.lv ? 'bg-teal-50' : ''}`}>
            <div className="px-font text-[9px] text-amber-600">{'★'.repeat(k + 1)}</div>
            <div className="text-[11px] mt-1">{B.perkText(v)}</div>
          </div>
        ))}
      </div>
      {next ? (
        <div className="mt-3 px-inner p-3 flex items-center justify-between gap-2">
          <div className="text-sm">อัปเกรดเป็น {'★'.repeat(b.lv + 1)}<div><Price p={next} rpg={rpg} /></div>{LEVEL_REQ[b.type]?.[b.lv + 1] && !LEVEL_REQ[b.type][b.lv + 1].req(rpg.habits) && <div className="text-[11px] text-amber-700">🔒 ต้อง: {LEVEL_REQ[b.type][b.lv + 1].text}</div>}</div>
          <button className={`${btn} bg-teal-500 text-white`} disabled={!rpg.afford(next) || (LEVEL_REQ[b.type]?.[b.lv + 1] && !LEVEL_REQ[b.type][b.lv + 1].req(rpg.habits))} onClick={() => { ok(rpg.upgrade(sel), `อัปเกรด${B.name}แล้ว!`); close() }} data-testid="upgrade-btn"><ArrowUpCircle size={13} className="inline -mt-0.5" /> อัปเกรด</button>
        </div>
      ) : <div className="mt-3 text-sm text-teal-700 font-semibold">ระดับสูงสุดแล้ว ✨</div>}
      <button className="mt-4 text-xs text-rose flex items-center gap-1" onClick={() => { if (!confirm) return setConfirm(true); ok(rpg.demolish(sel), `รื้อ${B.name}แล้ว`); close() }}>
        <Trash2 size={13} /> {confirm ? 'แตะอีกครั้งเพื่อยืนยันการรื้อ (ได้คืน 30% ของค่าสร้างระดับ 1)' : 'รื้อถอน'}
      </button>
      <LoreBlock category="buildings" id={b.type} />
    </Sheet>
  )
}

/** One quiet line about the living world: real weather, festival, mood. Rendered only when there is something to say. */
function WorldStrip({ world, rank, bdayReady }) {
  const W = { storm: '⛈️', rain: '🌧️', fog: '🌫️', cloud: '☁️', sun: '☀️', leaves: '🍂' }
  const parts = []
  if (world.wx) parts.push(`${W[world.weather] || '☀️'} ${weatherTH(world.weather)}${world.temp != null ? ` ${Math.round(world.temp)}°` : ''}`)
  if (world.aurora) parts.push('🌌 แสงเหนือ (ไม่ใช้เงิน 7 วัน)')
  if (world.mood.line) parts.push(`${world.mood.id === 'bloom' ? '🌸' : world.mood.id === 'gloom' ? '🌫️' : '🌥️'} ${world.mood.line}`)
  if (world.btc !== 'flat') parts.push(world.btc === 'crash' ? `📉 BTC ร่วง ${world.btcPct}% ป้ายตลาดกะพริบ` : `🎆 BTC พุ่ง +${world.btcPct}%`)
  if (world.holiday && !world.event) parts.push('🏖️ วันหยุด ชาวเมืองพักงาน')
  return (
    <div className="col-span-full space-y-1.5" data-testid="world-strip">
      {world.event && (
        <div className="px-inner px-3 py-2 flex items-center gap-2 text-xs" style={{ background: 'linear-gradient(90deg, rgba(251,191,36,.18), rgba(244,114,182,.12))' }} data-testid="event-banner">
          <span className="text-lg"><Emo e={world.event.emoji} size={16} /></span>
          <div className="flex-1 min-w-0"><b>{world.event.name}</b> <Info label="เรื่องของเทศกาล">{world.event.line}</Info><div className="text-[11px] text-slate-700"><EmoText text={`🎁 ${world.event.bonus}`} size={12} /></div></div>
        </div>
      )}
      {world.sale && (
        <div className="px-inner px-3 py-2 flex items-center gap-2 text-xs" style={{ background: 'linear-gradient(90deg, rgba(239,68,68,.16), rgba(251,191,36,.14))' }} data-testid="sale-banner">
          <span className="text-lg">🛍️</span>
          <div className="flex-1 min-w-0"><b>วันเลขเบิ้ล {world.sale.label} · {world.sale.name}</b> <Chips size={12} items={[{ e: '🏪', v: `−${world.sale.pct}%`, tip: `ร้านในเมืองลด ${world.sale.pct}%`, tone: 'gain' }, { e: '🐷', v: '+1 GOLD', tip: 'วันนี้ไม่ใช้เงินเลย กด “วันนี้ไม่ใช้เงิน” รับ +1 GOLD', tone: 'gain' }]} /> <Info label="วันเลขเบิ้ล">ข้างนอกเขาลดราคาล่อใจ ถ้าวันนี้ไม่ใช้เงินเลย กด “วันนี้ไม่ใช้เงิน” รับ +1 GOLD</Info></div>
        </div>
      )}
      {world.birthday?.week && (
        <div className="px-inner px-3 py-2 flex items-center gap-2 text-xs" style={{ background: 'linear-gradient(90deg, rgba(244,114,182,.18), rgba(167,139,250,.16))' }} data-testid="bday-banner">
          <span className="text-lg">🎂</span>
          <div className="flex-1 min-w-0"><b>{world.birthday.isToday ? `สุขสันต์วันเกิดอายุ ${world.birthday.age}!` : `สัปดาห์วันเกิดอายุ ${world.birthday.age}`}</b> <Chips size={12} items={[bdayReady ? { e: '👕', v: '+1', tip: 'ชุดวันเกิดประจำปี (รับได้ที่ ปาร์ตี้ → ตัวตนของฉัน)', tone: 'gain' } : null, bdayReady ? { e: '🪙', v: '+1', tip: '1 GOLD (รับได้ที่ ปาร์ตี้ → ตัวตนของฉัน)', tone: 'gain' } : { e: '🎁', v: '✓', tip: 'รับของขวัญปีนี้แล้ว' }]} /><Info label="ของขวัญวันเกิด">{bdayReady ? 'ชาวเมืองจัดงานฉลองให้ · รับชุดวันเกิดประจำปี + 1 GOLD ได้ที่ ปาร์ตี้ → ตัวตนของฉัน' : 'ชาวเมืองจัดงานฉลองให้ · รับของขวัญปีนี้แล้ว'}</Info></div>
        </div>
      )}
      {parts.length > 0 && <div className="text-[11px] text-slate-500 px-1 flex flex-wrap gap-x-3 gap-y-0.5">{parts.map((p, i) => <span key={i}><EmoText text={p} size={13} /></span>)}</div>}
      {!world.sale && (() => { const n = nextDoubleDay(); return <div className="px-1"><Chips size={12} items={[{ e: '🛍', v: `${n.label} −${n.pct}%`, tip: `วันเลขเบิ้ลถัดไป ${n.label} · ร้านลด ${n.pct}%` }]} /></div> })()}
    </div>
  )
}

/** Home-page version: the living town, wallet and the daily collect, one card. */
export function TownHomeCard({ rpg, onOpen }) {
  const T = rpg.town
  const theme = useActiveTheme()
  const showToast = useStore((s) => s.showToast)
  const party = rpg.party.filter((p) => p.joined && p.id !== 'knight').map((p) => p.id)
  const world = sceneWorld(rpg)
  const W = { storm: '⛈️', rain: '🌧️', fog: '🌫️', cloud: '☁️', sun: '☀️', leaves: '🍂' }
  return (
    <section className="px-card overflow-hidden" data-testid="home-town">
      <div className="px-3 pt-3 pb-2 flex items-center gap-2">
        <button onClick={onOpen} className="flex-1 min-w-0 text-left">
          <div className="font-bold text-sm">เมืองของฉัน <span className="px-font text-[9px] text-teal-600">LAND {T.landLv}</span> <span className="text-[11px] font-semibold text-slate-600">{T.land.name}</span></div>
          <div className="text-[11px] text-slate-500 truncate"><EmoText size={12} text={(rpg.world.event ? `${rpg.world.event.emoji} ${rpg.world.event.name} · ` : '') + (rpg.world.wx ? `${W[rpg.world.weather] || ''} ${weatherTH(rpg.world.weather)}${rpg.world.temp != null ? ` ${Math.round(rpg.world.temp)}°` : ''} · ` : '')} /><Emo e={rpg.rank.emoji} size={16} /> {rpg.rank.name}</div>
        </button>
        <Wallet rpg={rpg} />
      </div>
      <div onClick={onOpen} className="cursor-pointer">
        <TownScene town={T} party={party} pet={rpg.pet.sprite} pets={rpg.idlePets} hue={rpg.skin?.hue || 0} dark={theme === 'pixel-night'} fill world={world} traces={rpg.traces} extra={sceneExtra(rpg)} growth={rpg.growth} />
      </div>
      <TodayTraces rpg={rpg} compact className="px-3 py-1.5 border-t-2 border-slate-800" />
      <TownTalk rpg={rpg} className="px-3 py-1.5 border-t-2 border-slate-800/10" />
      <div className="px-3 py-2.5 flex items-center gap-2 border-t-2 border-slate-800 text-xs">
        <span className="flex-1 min-w-0 truncate text-slate-600"><EmoText size={13} text={rpg.collectReady ? `🧺 รายได้เมืองสะสม ${rpg.collectDays} วัน (+${rpg.collectAmount} FIAT)` : '🧺 รายได้เมืองสะสมทุกวันที่คุณทำอะไรสักอย่าง'} /></span>
        <button className={`${btn} bg-emerald-500 text-white`} disabled={!rpg.collectReady} onClick={() => { const r = rpg.collect(); if (r) { showToast(`🧺 +${r.fiat} FIAT`); rewardPop({ title: 'เก็บรายได้เมือง!', items: [{ k: 'em_fiat', v: `+${r.fiat}` }], sound: 'win' }) } }} data-testid="home-collect">เก็บ</button>
        <button className={`${btn} bg-white`} onClick={onOpen}>ไปเมือง</button>
      </div>
    </section>
  )
}

/** what each festival brings, and which limited pieces you already own */
function FestivalCalendar({ T, rpgEvent = null }) {
  const rows = [['newyear', '29 ธ.ค.–3 ม.ค.'], ['cny', 'ช่วงตรุษจีน'], ['songkran', '12–16 เม.ย.'], ['phansa', '30 วันแรกของพรรษา'], ['loy', 'ช่วงลอยกระทง'], ['xmas', '18–28 ธ.ค.'], ['payday', 'วันเงินเดือนออก']]
  const [fest, setFest] = useState(null)
  const piece = (ev) => EVENT_DECOR.find((d) => d.event === ev)
  return (
    <Section icon={Sparkles} title="FESTIVALS · ปฏิทินเทศกาล">
      <div className="space-y-1 text-xs" data-testid="festival-calendar">
        <EffectTags town />
        <div className="grid grid-cols-4 gap-1.5">
        {[...rows.map(([id, when]) => { const e = EVENTS[id], d = piece(id); return { id, when, name: e.name, icon: <Emo e={e.emoji} size={20} />, bonus: e.bonus, decor: d ? <><EmoText size={12} text={`${d.emoji} ${d.name}`} />{T.decor.includes(d.id) ? ' ✓ มีแล้ว' : ''}</> : null } }),
          { id: 'sale', when: '1.1 ถึง 12.12', name: 'วันเลขเบิ้ล', icon: <PxIcon name="ShoppingBag" size={20} />, bonus: 'ร้านในเมืองลด 10–30% (11.11 ลดมากสุด) · ไม่ใช้เงินในวันนั้นรับ +1 GOLD', decor: <><PxIcon name="em_sign" size={12} /> ป้าย “ไม่ช้อปก็รวยได้”</> }].map((x) => (
          <button type="button" key={x.id} onClick={() => setFest(x)} className={`px-inner p-1.5 text-center flex flex-col items-center gap-0.5 ${rpgEvent === x.id ? 'ring-2 ring-amber-400 bg-amber-50' : ''}`} data-testid={`festival-${x.id}`}>
            <span className="shrink-0">{x.icon}</span>
            <b className="text-[11px] leading-tight">{x.name}</b>
            <span className="text-slate-500 text-[9px] leading-tight">{x.when}</span>
          </button>
        ))}
        </div>
      </div>
      {fest && <Sheet open onClose={() => setFest(null)} title={fest.name}>
        <div className="space-y-2.5 text-sm" data-testid="festival-sheet">
          <div className="flex items-center gap-2 text-xs text-slate-500">{fest.icon}<span>{fest.when}</span></div>
          <div className="px-inner p-2.5 text-xs"><div className="text-[10px] font-bold text-slate-500">โบนัส</div>{fest.bonus}</div>
          {fest.decor && <div className="px-inner p-2.5 text-xs"><div className="text-[10px] font-bold text-slate-500">ของเฉพาะเทศกาล</div>{fest.decor}</div>}
          <LoreText category="festivals" id={fest.id} />
        </div>
      </Sheet>}
    </Section>
  )
}

export { PlotSheet, FestivalCalendar }
