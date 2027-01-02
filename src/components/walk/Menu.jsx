/**
 * The menu of the walk (owner 31 Dec 2026: "พวกกระเป๋าไอเทม หรือของสวมใส่หรืออัพสเตตัส คุณยังไม่ได้ออกแบบ UI UX QOL พวกนี้มา"): Bag, Gear, Growth, Battle in one place, without leaving the hunt.
 * Rules stay where they were: lib/walk (things, wounds), lib/equip.js (gear), the pages of the Party for points and skills. Nothing here can be opened in a fight.
 */
import { Suspense, useEffect, useMemo, useReducer, useState } from 'react'
import { ThingIcon, SkillIcon } from './bits'
import { Face, Life, TH, thingTh } from './face'
import * as FT from '../../lib/walk/fight'
import * as HU from '../../lib/walk/hurt'
import { killsToday, stepOf } from '../../lib/walk/field'
import { CRAFTS, FIELD_ITEMS, FIGHT_ITEMS, lasts } from '../../lib/walk/craft'
import { EQ_BY_ID, EQ_BAG_MAX, EQ_SLOTS, SLOT_NAME, RARITY, bestGear, canWear, powerOf, setOf, slotsFor, wornOf, optText } from '../../lib/equip'
import { MATS, MON_BY_ID, itemName, itemPrice, matUse } from '../../lib/farm'
import { STATS, PT_MAX, ptsOf } from '../../lib/combatStats'
import { weekKey } from '../../lib/town'
import { sfx } from '../../lib/sfx'
import { GameSkin } from '../ui'
import { lazyPage } from '../../lib/lazyPage'
import ItemIcon from '../ItemIcon'
import { tapMode, setTapMode, TAPS } from './beat'
const { clearInterval, setInterval } = globalThis

const EquipPage = lazyPage(() => import('../EquipKit').then((m) => ({ default: m.EquipPage })))
const StatPointsCard = lazyPage(() => import('../PowerKit').then((m) => ({ default: m.StatPointsCard })))
const SkillTree = lazyPage(() => import('../FarmKit').then((m) => ({ default: m.SkillTree })))
export const QUICK = 3
/** points nobody has used yet: of the battle stats, and of the skills, for each of the four */
export const pointsOf = (rpg) => Object.fromEntries((rpg.party || []).filter((p) => p.joined || p.id === 'knight').map((p) => [p.id, [Math.max(0, ptsOf(p.lv || 1) - STATS.reduce((u, k) => u + Math.min(PT_MAX, rpg.farm.statPts?.[p.id]?.[k] || 0), 0)), rpg.memberPts?.[p.id] || 0]]))
/** things that heal out here, those he has: [id, how many] */
export const healsOf = (farm) => Object.keys(HU.HEALS).filter((k) => k === 'potion' || FIELD_ITEMS.includes(k) || k === 'soup').map((k) => [k, k === 'potion' ? farm.potions || 0 : farm.walk?.kit?.[k] || 0]).filter(([, n]) => n > 0)

const TABS = [['bag', 'Bag', 'ของใช้'], ['gear', 'Gear', 'ของสวมใส่'], ['growth', 'Growth', 'แต้มและสกิล'], ['battle', 'Battle', 'การต่อสู้']]
export default function Menu({ pet, pickup, togglePickup, leftHand, switchHand, rpg, hp, wd, applyThing, level, onLevel, load, onLoad, team, quick, onQuick, tab0 = 'bag' }) {
  const [tab, setTab] = useState(tab0), [who, setWho] = useState(team[0]), pts = pointsOf(rpg), best = useMemo(() => bestGear(rpg.farm, team), [rpg.farm.eq, team.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  const dot = { gear: best.list.length > 0, growth: Object.values(pts).some(([a, b]) => a + b > 0) || rpg.freePts > 0 }
  return <div className="wk-menu" data-tab={tab}>
    <nav className="m-tabs" role="tablist">{TABS.map(([k, en, th]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { sfx('tap'); setTab(k) }} data-testid={k === 'battle' ? 'bag-battle' : `menu-${k}`}><b>{en}</b><small>{th}</small>{dot[k] && <i aria-label="มีอะไรให้ทำ" />}</button>)}</nav>
    {tab === 'bag' && <Things rpg={rpg} hp={hp} wd={wd} team={team} applyThing={applyThing} quick={quick} onQuick={onQuick} />}
    {tab === 'gear' && <Gear rpg={rpg} team={team} who={who} setWho={setWho} best={best} />}
    {tab === 'growth' && <Growth rpg={rpg} pts={pts} />}
    {tab === 'battle' && <button className="wk-go wide" type="button" aria-pressed={leftHand} onClick={switchHand} data-testid="walk-hand">Hand · {leftHand ? 'มือซ้าย' : 'มือขวา'} กดเพื่อสลับข้าง</button>}
    {tab === 'battle' && <button type="button" className={`wk-go wide wk-pickup${pickup ? '' : ' alt'}`} aria-pressed={pickup} data-testid="walk-pet-pickup" onClick={togglePickup}>
      {pet && <img alt="" width="48" height="48" src={`./sprites/${pet.id}${rpg.petStage > 1 ? '_' + rpg.petStage : ''}.png`} />}
      <span>Pet pickup<i>{!pet ? 'เลือกเพื่อนที่ Party › Pets' : pickup ? `${rpg.pet?.name || 'เพื่อน'} · เที่ยวละ ${pet.load} ชิ้น` : 'เดินไปด้วยกัน เราเก็บของเอง'}</i></span>
      <b>{pickup ? 'เปิด' : 'ปิด'}</b>
    </button>}
    {tab === 'battle' && <Battle rpg={rpg} team={team} level={level} onLevel={onLevel} load={load} onLoad={onLoad} />}
  </div>
}

/* ---------------- Bag ---------------- */
function Things({ rpg, hp, wd, team, applyThing, quick, onQuick }) {
  const [, tick] = useReducer((n) => n + 1, 0); useEffect(() => { const id = setInterval(tick, 15e3); return () => clearInterval(id) }, []) // minutes that run out while the bag is open
  const [part, setPart] = useState('use'), [pick, setPick] = useState(null), w = rpg.farm.walk || {}, kit = w.kit || {}, up = w.up || {}, idle = w.idle?.to > Date.now() ? w.idle : null, boost = up.stew > 0 ? 1.2 : 1
  const heals = healsOf(rpg.farm), has = (k) => kit[k] > 0, ready = FIELD_ITEMS.filter((k) => has(k) && !HU.HEALS[k]), fight = FIGHT_ITEMS.filter((k) => has(k) && !HU.HEALS[k]), days = Object.keys(CRAFTS).filter((k) => has(k) && CRAFTS[k].use === 'idle')
  const cure = pick && HU.HEALS[pick], one = cure?.[1] === 'one', to = (m) => HU.heal(hp, wd, m, cure[0] * boost), gone = cure && !heals.some(([k]) => k === pick)
  const on = Object.keys(up).filter((k) => CRAFTS[k] && up[k] && (!CRAFTS[k].mins || lasts(w, k))).map((k) => (CRAFTS[k].mins ? `${CRAFTS[k].th} อีก ${Math.ceil((up[k] - Date.now()) / 6e4)} นาที` : ['stew', 'whet', 'mantle'].includes(k) ? `${CRAFTS[k].th} อีก ${up[k]} ไฟต์` : CRAFTS[k].th))
  const row = (k, n, act) => <div key={k} className="wk-craft" data-on={pick === k ? 1 : undefined} data-testid={`bag-${k}`}><span className="wk-slot"><ThingIcon id={k} size={40} /><em>{n}</em></span><div className="min-w-0 flex-1"><b>{thingTh(k)}</b><small>{k === 'potion' ? 'ฟื้น HP 60% ให้ 1 คน ปลุกคนล้มในไฟต์ได้' : CRAFTS[k].txt}</small></div>{act}</div>
  return <>
    <div className="m-team" data-pick={cure && one ? 1 : undefined}>{team.map((m) => { const now = [hp[m] ?? 1, wd[m] || 0], next = cure && !gone ? to(m) : null, gets = next ? Math.round((next.hp - now[0]) * 100) : 0; return <button key={m} type="button" disabled={!cure || gone || !one || HU.whole(hp, wd, [m])} onClick={() => applyThing(pick, m)} data-testid={`heal-${m}`}><Face id={m} size={40} /><span><b>{TH[m]}</b><Life hp={next ? next.hp : now[0]} wd={next ? next.wd : now[1]} from={next ? now[0] : null} /><small>{Math.round(now[0] * 100)}%{gets > 0 ? <em> +{gets}</em> : now[1] > 0.004 ? ` แผล ${Math.round(now[1] * 100)}` : ''}</small></span></button> })}</div>
    <p className="wk-note" data-testid="bag-say">{cure && !gone ? (one ? `${thingTh(pick)}: แตะคนที่จะให้ใช้` : `${thingTh(pick)}: แถบสว่างคือที่จะฟื้น`) : on.length || idle ? <span data-testid="bag-ready">เตรียมไว้แล้ว: {[...on, ...(idle ? [`${CRAFTS[idle.id].th} อีก ${Math.ceil((idle.to - Date.now()) / 36e5)} ชั่วโมง`] : [])].join(' · ')}</span> : 'แถบแดงเข้มคือแผล ใช้อาหาร ยา หรือกองไฟ'}</p>
    <nav className="m-sub">{[['use', 'ของใช้'], ['mat', 'วัสดุและซาก']].map(([k, t]) => <button key={k} type="button" className={part === k ? 'on' : ''} onClick={() => { sfx('tap'); setPart(k); setPick(null) }} data-testid={`bag-part-${k}`}>{t}</button>)}</nav>
    {part === 'mat' ? <Mats rpg={rpg} /> : <>
      {heals.length > 0 && <><h3>รักษา <small>กดดาวเพื่อวางช่องลัดบนจอ ได้ {QUICK} ช่อง</small></h3>{heals.map(([k, n]) => row(k, n, <span className="m-acts"><button type="button" className="m-pin" aria-pressed={quick.includes(k)} aria-label="ช่องลัด" onClick={() => { sfx('tap'); onQuick(quick.includes(k) ? quick.filter((x) => x !== k) : [...quick, k].slice(-QUICK)) }} data-testid={`pin-${k}`}>{quick.includes(k) ? '★' : '☆'}</button>{pick === k && !(HU.HEALS[k][1] === 'one') ? <button type="button" className="wk-go" onClick={() => applyThing(k)} data-testid={`use-${k}`}>ยืนยัน</button> : <button type="button" className="wk-go" aria-pressed={pick === k} onClick={() => { sfx('tap'); setPick(pick === k ? null : k) }} data-testid={`use-${k}`}>{pick === k ? 'เลือกคน' : 'ใช้'}</button>}</span>))}</>}
      {ready.length > 0 && <><h3>เตรียมตัว</h3>{ready.map((k) => row(k, kit[k], <button type="button" className="wk-go" onClick={() => applyThing(k)} data-testid={`use-${k}`}>ใช้</button>))}</>}
      {days.length > 0 && <><h3>มีผลหลายวัน</h3>{days.map((k) => row(k, kit[k], <button type="button" className="wk-go" onClick={() => { if (rpg.walkIdle(k)) sfx('perfect') }} data-testid={`use-${k}`}>ใช้</button>))}</>}
      {fight.length > 0 && <><h3>ใช้ตอนสู้ <small>กด ITEM ในไฟต์</small></h3>{fight.map((k) => row(k, kit[k], null))}</>}
      {!heals.length && !ready.length && !days.length && !fight.length && <p className="wk-note">ยังไม่มีของ ให้ช่างในเมืองคราฟจากของที่ล่าได้ หรือหาจากหีบตามแมพ</p>}</>}
  </>
}
/** what he gathered, and what each thing is good for */
function Mats({ rpg }) {
  const [sel, setSel] = useState(null), bag = rpg.farm.bag || {}, rank = (k) => (k.startsWith('t:') ? { boss: 1, elite: 2 }[MON_BY_ID[k.slice(2)]?.kind] || 4 : MATS[k]?.rare ? 0 : 3), list = Object.entries(bag).filter(([k, n]) => n > 0 && (k.startsWith('t:') ? MON_BY_ID[k.slice(2)] : MATS[k])).sort((a, b) => rank(a[0]) - rank(b[0]) || b[1] - a[1])
  const makes = (k) => { const m = k.startsWith('t:') && MON_BY_ID[k.slice(2)], key = m ? `${m.map}:${{ normal: 'N', elite: 'E', boss: 'B' }[m.kind]}` : k; return Object.values(CRAFTS).filter((c) => c.need[key]).map((c) => c.th) }
  if (!list.length) return <p className="wk-note">ยังไม่มีวัสดุ เก็บตามทางหรือล่ามอน</p>
  return <><div className="m-mats">{list.map(([k, n]) => <button key={k} type="button" aria-pressed={sel === k} onClick={() => { sfx('tap'); setSel(sel === k ? null : k) }} title={itemName(k)} data-item={k} data-testid="mat"><ItemIcon k={k} size={34} /><em>{n > 999 ? '999+' : n}</em></button>)}</div>
    {sel && bag[sel] > 0 && <div className="wk-craft m-what" data-testid="mat-what"><span className="wk-slot"><ItemIcon k={sel} size={40} /></span><div><b>{itemName(sel)} ×{bag[sel]}</b>{!sel.startsWith('t:') && <small>{matUse(sel)}</small>}{sel.startsWith('t:') && <small>ขายได้ชิ้นละ {itemPrice(sel)} FIAT</small>}{makes(sel).length > 0 && <small>ช่างในเมืองใช้คราฟ: {makes(sel).join(' ')}</small>}{sel.startsWith('t:') && MON_BY_ID[sel.slice(2)].kind === 'normal' && <small>3 ชิ้นใช้จุดกองไฟในดินแดนที่มันอยู่</small>}</div></div>}</>
}

/* ---------------- Gear ---------------- */
function Gear({ rpg, team, who, setWho, best }) {
  const [slot, setSlot] = useState(null), [ask, setAsk] = useState(false), [more, setMore] = useState(false), f = rpg.farm, bag = f.eq?.bag || [], by = Object.fromEntries(bag.map((x) => [x.u, x])), worn = f.eq?.worn || {}, mine = worn[who] || {}, own = wornOf(f, who), set = setOf(own)
  const wearer = (u) => Object.entries(worn).find(([, s]) => Object.values(s || {}).includes(u))?.[0], name = (it) => EQ_BY_ID[it.b].name
  const cand = slot ? bag.filter((x) => slotsFor(EQ_BY_ID[x.b].kind).includes(slot) && canWear(who, EQ_BY_ID[x.b].kind) && x.u !== mine[slot]).sort((a, b) => !!wearer(a.u) - !!wearer(b.u) || powerOf(b) - powerOf(a)) : [], cur = slot && by[mine[slot]]
  const Pic = ({ it, size = 34 }) => <span className="m-eq" style={{ '--r': RARITY[it.r].color }}><img src={`./sprites/eq/${it.b}.png`} alt="" width={size} height={size} /></span>
  return <>
    <div className="m-team pick">{team.map((m) => <button key={m} type="button" aria-pressed={who === m} onClick={() => { sfx('tap'); setWho(m); setSlot(null) }} data-testid={`gear-who-${m}`}><Face id={m} size={40} /><span><b>{TH[m]}</b><small>พลัง {wornOf(f, m).reduce((a, it) => a + powerOf(it), 0)}</small></span>{best.list.some((x) => x.id === m) && <i className="m-up" aria-label="มีของดีกว่า">▲</i>}</button>)}</div>
    {best.list.length > 0 ? (ask ? <div className="wk-best" data-testid="gear-best"><b>เปลี่ยน {best.list.length} ชิ้น พลังทั้งทีม +{Math.round(best.gain)}</b>{best.list.map((x) => <p key={`${x.id}${x.slot}`}><Face id={x.id} size={26} /><span>{SLOT_NAME[x.slot]}: {by[x.old] ? name(by[x.old]) : 'ว่าง'} → <b>{name(by[x.u])} ({RARITY[by[x.u].r].name})</b></span></p>)}<small>นับจากพลังและโบนัสชุด ออปชันของชิ้นเดิมจะไม่มีผลถ้าถอด ชิ้นเดิมกลับเข้ากระเป๋า</small><span className="two"><button type="button" className="wk-go alt" onClick={() => setAsk(false)}>ยังไม่เปลี่ยน</button><button type="button" className="wk-go" onClick={() => { if (rpg.equipMany(best.list)) sfx('perfect'); setAsk(false); setSlot(null) }} data-testid="gear-best-ok">ใส่เลย</button></span></div>
      : <button type="button" className="wk-go wide" onClick={() => { sfx('open'); setAsk(true) }} data-testid="gear-best-open">ใส่ที่ดีที่สุดให้ทั้งทีม<i>เปลี่ยน {best.list.length} ชิ้น พลัง +{Math.round(best.gain)}</i></button>) : <p className="wk-note" data-testid="gear-top">ทั้งทีมใส่ชิ้นที่พลังดีที่สุดที่มีอยู่แล้ว</p>}
    <div className="m-slots">{EQ_SLOTS.map((k) => { const it = by[mine[k]], up = best.list.some((x) => x.id === who && x.slot === k); return <button key={k} type="button" aria-pressed={slot === k} onClick={() => { sfx('tap'); setSlot(slot === k ? null : k) }} data-testid={`gear-slot-${k}`}>{it ? <Pic it={it} /> : <span className="m-eq none">+</span>}<span><small>{SLOT_NAME[k]}</small><b>{it ? name(it) : 'ว่าง'}</b></span><em>{it ? powerOf(it) : ''}{up && <i className="m-up">▲</i>}</em></button> })}</div>
    {slot && <div className="m-cands" data-testid="gear-cands"><h3>{SLOT_NAME[slot]}ของ{TH[who]} {cur && <button type="button" className="wk-more" onClick={() => { rpg.unequip(cur.u); sfx('click') }} data-testid="gear-off">ถอด</button>}</h3>{cand.length ? cand.slice(0, 12).map((x) => { const d = powerOf(x) - (cur ? powerOf(cur) : 0), w = wearer(x.u); return <button key={x.u} type="button" className="wk-craft" onClick={() => { if (rpg.equip(who, x.u, slot) !== false) { sfx('perfect'); setSlot(null) } }} data-testid="gear-cand"><Pic it={x} size={36} /><span className="min-w-0 flex-1"><b>{name(x)}</b><small>{RARITY[x.r].name} {(x.o || []).map(optText).join(' · ')}{w ? ` · ${TH[w]}ใส่อยู่` : ''}</small></span><em className={d > 0 ? 'good' : d < 0 ? 'bad' : ''}>{d > 0 ? '+' : ''}{d}</em></button> }) : <p className="wk-note">ยังไม่มีชิ้นอื่นสำหรับช่องนี้ ล่ามอนเพื่อหาของ</p>}</div>}
    {set.count > 0 && !slot && <p className="wk-note">ชุดเดียวกัน {set.count} ชิ้น {set.bonus > 0 ? `พลังทั้งชุด +${Math.round(set.bonus * 100)}%` : 'ครบ 3 ชิ้นพลังเพิ่ม 10%'}</p>}
    <button type="button" className="wk-more" aria-expanded={more} onClick={() => setMore(!more)} data-testid="gear-more">{more ? 'ซ่อนกระเป๋าอุปกรณ์' : `กระเป๋าอุปกรณ์ ${bag.length}/${EQ_BAG_MAX}: ล็อก ย่อย ขาย ตีบวก`}</button>
    {more && <Skin><EquipPage rpg={rpg} part="bag" /></Skin>}
  </>
}
/** pages of the Party keep their own look inside the menu */
const Skin = ({ children }) => <GameSkin.Provider value><div className="lq wk-lq"><Suspense fallback={<p className="wk-note">กำลังเปิด</p>}>{children}</Suspense></div></GameSkin.Provider>

/* ---------------- Growth ---------------- */
function Growth({ rpg, pts }) {
  const a = Object.values(pts).reduce((n, x) => n + x[0], 0), b = Object.values(pts).reduce((n, x) => n + x[1], 0) + (rpg.freePts || 0), [part, setPart] = useState(b > a ? 'skill' : 'stat')
  return <><nav className="m-sub">{[['stat', 'ค่าสถานะ', a], ['skill', 'สกิล', b]].map(([k, t, n]) => <button key={k} type="button" className={part === k ? 'on' : ''} onClick={() => { sfx('tap'); setPart(k) }} data-testid={`growth-${k}`}>{t}{n > 0 && <em>{n} แต้ม</em>}</button>)}</nav>
    <Skin>{part === 'stat' ? <StatPointsCard rpg={rpg} setFarm={rpg.setFarm} weekKey={weekKey} /> : <SkillTree rpg={rpg} />}</Skin></>
}

/* ---------------- Battle ---------------- */
const LEFT = (m, on, lv) => FT.learned(m, lv).find((k) => !on.includes(k))
function Battle({ rpg, team, level, onLevel, load, onLoad }) {
  const [part, setPart] = useState('moves'), kills = killsToday(rpg.farm.walk || {}), step = stepOf(kills)
  return <><nav className="m-sub"><button type="button" className={part === 'moves' ? 'on' : ''} onClick={() => { sfx('tap'); setPart('moves') }} data-testid="bag-moves">ท่าที่พกไป</button><button type="button" className={part === 'level' ? 'on' : ''} onClick={() => { sfx('tap'); setPart('level') }} data-testid="bag-level">จังหวะและความยาก</button></nav>
    {part === 'moves' && team.map((m) => { const lv = rpg.party.find((q) => q.id === m)?.lv || 1, on = FT.carried(load, m, lv), room = FT.carryOf(lv); return <div key={m} className="wk-load"><Face id={m} size={34} /><div><b>{TH[m]}</b><small>เลือก {room} จาก {FT.learned(m, lv).length} ท่า ตอนนี้เลเวล {lv}{room < 5 ? ` พกได้ ${room + 1} ท่าที่เลเวล ${room === 3 ? 4 : 8}` : ''}</small><span>{FT.LEARN[m].map((k) => (FT.SKILLS[k].lv || 1) > lv ? <button key={k} type="button" className="lock" disabled title={FT.SKILLS[k].txt}><SkillIcon id={k} size={28} />{FT.SKILLS[k].th}<em>Lv {FT.SKILLS[k].lv}</em></button> : <button key={k} type="button" className={on.includes(k) ? 'on' : ''} title={FT.SKILLS[k].txt} onClick={() => { sfx('tap'); const l = on.includes(k) ? [...on.filter((q) => q !== k), LEFT(m, on, lv)] : [...on.slice(1), k]; onLoad({ ...load, [m]: l.filter(Boolean).slice(0, room) }) }} data-testid={`load-${k}`}><SkillIcon id={k} size={28} />{FT.SKILLS[k].th}<em>{FT.SKILLS[k].mp}</em></button>)}</span></div></div> })}
    {part === 'level' && <><h3>จังหวะกดในไฟต์</h3><div className="wk-taps">{Object.entries(TAPS).map(([k, [th, tx]]) => <button key={k} type="button" className={`wk-pickrow ${tapMode() === k ? 'on' : ''}`} onClick={() => { sfx('tap'); setTapMode(k); onLevel(level) }} data-testid={`tap-${k}`}><b>{th}</b><small>{tx}</small></button>)}</div><h3>ความยากของมอน</h3>{[['even', 'สมน้ำสมเนื้อ', 'ถ้าทีมแรงกว่ามอนมาก จะลดพลังลงให้สูสี ของดรอปเท่าเดิม ได้ EXP ×1.5'], ['full', 'เต็มกำลัง', 'ใช้พลังทีมจริง ถ้าแรงกว่า 3 เท่าและย่องหลังได้ ล้มในดาบเดียว']].map(([k, th, tx]) => <button key={k} type="button" className={`wk-pickrow ${level === k ? 'on' : ''}`} onClick={() => { sfx('tap'); onLevel(k) }} data-testid={`level-${k}`}><b>{th}</b><small>{tx}</small></button>)}<p className="wk-note">วันนี้ล่าเองไป {kills} ตัว ตอนนี้ได้ EXP {step * 100}% ของปกติ (ตัวที่ 1–60 ได้ 50% · 61–150 ได้ 25% · จากนั้น 10%) ของดรอปไม่ลด เศษทองคำได้จากล่าแบบ Idle เท่านั้น</p></>}</>
}
