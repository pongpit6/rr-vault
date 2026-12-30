/** Small shared parts of the walking hunt: icons of things and moves, one row of a need, one craft, one quest. The same parts on the ordinary page and with the people of the walking town. */
import { useState } from 'react'
import ItemIcon from '../ItemIcon'
import { Emo, PxIcon } from '../px'
import { itemName } from '../../lib/farm'
import { CRAFTS, chance, lossOf, landsOf, open, made } from '../../lib/walk/craft'
import { haveOf, needIcon, needName, isTrophy, canGive, SHORT } from '../../lib/walk/need'
import { SKILLS } from '../../lib/walk/fight'
import { QUESTS, stateOf, giftNeed, giftsOf, WORKS, GIFT_GET, worksStage } from '../../lib/questBook'
import { QUEST_GIVERS } from '../../lib/npcQuest'
import { contractProgress } from '../../lib/contracts'
import { ARCH } from '../../lib/combatStats'
import { MAPS, mapUnlocked } from '../../lib/farm'
import { MAP_BY_ID } from '../../lib/farmData'
import { weekKey } from '../../lib/town'
import { sfx } from '../../lib/sfx'
import { merchantRequests } from '../../lib/weekly'
import QuestRite from '../QuestRite'
import QuestWheel from '../QuestWheel'
import './walk.css'

const sheet = (src, cols, rows, i, s) => ({ width: s, height: s, backgroundImage: `url(./sprites/${src}.png)`, backgroundSize: `${s * cols}px ${s * rows}px`, backgroundPosition: `${-(i % cols) * s}px ${-Math.floor(i / cols) * s}px` })
export const ThingIcon = ({ id, size = 32 }) => (id === 'potion' ? <PxIcon name="rl_flask" size={size} /> : <i className="wk-ic" style={CRAFTS[id].e2 != null ? sheet('walk_items2', 4, 3, CRAFTS[id].e2, size) : sheet('walk_items', 5, 4, CRAFTS[id].e, size)} aria-hidden="true" />)
export const SKILL_ICON = { guard: 0, bash: 1, storm: 2, ripo: 3, slash: 4, mend: 6, haste: 7, revive: 8, bless: 9, ray: 10, ember: 12, frost: 13, bolt: 14, meteor: 15, spark: 16, mark: 18, snare: 19, pierce: 20, rain: 21, shot: 22, taunt: 24, twin: 25, heart: 26, stand: 27, defend: 28, wait: 29, dawn: 30, clean: 31, share: 32, still: 33, finish: 34, same: 35, ash: 36, wall: 37, leap: 38, seal: 39, bomb: 40, bark: 41, scout: 42, thorn: 43, cut: 44, last: 45, spore: 46, horn: 47 }
/** pictures of what clings to one of ours, of what a monster holds up, and of the elements */
export const AIL_ICON = { poison: 46, scald: 48, cold: 49, hushed: 50, weak: 51, curse: 52, blind: 53 }, HOLD_ICON = { air: 54, glass: 55, screen: 56, charged: 57, under: 58, next: 59, link: 62 }, PAS_ICON = { dodge: 64, 'rise:magic': 65, 'rise:fire': 65, split: 66, ember: 67, thick: 68, spore: 46 }, EL_ICON = { fire: 69, ice: 70, bolt: 71 }
export const SkillIcon = ({ id, size = 32 }) => { const n = typeof id === 'number' ? id : SKILL_ICON[id] ?? 4; return <i className="wk-ic" style={sheet(n < 24 ? 'walk_skills' : n < 48 ? 'walk_skills2' : 'walk_skills3', 6, 4, n % 24, size)} aria-hidden="true" /> }
export const skillName = (k) => SKILLS[k].th

/** what is asked for, with what he has */
export function Needs({ need, bag }) {
  return <span className="wk-needs">{Object.entries(need).map(([k, n]) => { const have = haveOf(k, bag); return <span key={k} data-ok={have >= n ? 1 : 0} title={needName(k)}><ItemIcon k={needIcon(k, bag)} size={20} /><b>{Math.min(have, 999)}/{n}</b>{isTrophy(k) && <small>{needName(k)}</small>}</span> })}</span>
}
const Gets = ({ get, heart = true }) => <span className="wk-gets">{get.shards > 0 && <span title="เศษอุปกรณ์"><PxIcon name="it_hammer" size={18} />เศษอุปกรณ์ {get.shards}</span>}{Object.entries(get.kit || {}).map(([k, n]) => <span key={k} title={CRAFTS[k].th}><ThingIcon id={k} size={20} />{n}</span>)}{heart && <span title="หัวใจของคนที่ขอ"><Emo e="💗" size={16} />1</span>}</span>

/** one maker's things. A press crafts one; with a chance below 100 the whole risk stands on the button */
export function MakerCrafts({ rpg, npc }) {
  const [last, setLast] = useState(null), w = rpg.farm.walk || {}, bag = rpg.farm.bag || {}, lv = rpg.heartLv(npc)
  return <div className="wk-crafts" data-testid={`crafts-${npc}`}>{Object.entries(CRAFTS).filter(([id, c]) => c.npc === npc && landsOf(id).every((l) => mapUnlocked(MAP_BY_ID[l], { level: rpg.level, realmTier: rpg.realm.tier }).ok)).map(([id, c]) => {
    const p = chance(w, id, lv), op = open(id, lv), own = w.kit?.[id] || 0, can = op && !made(w, id) && canGive(c.need, bag), loss = lossOf(id)
    return <div key={id} className="wk-craft" data-locked={op ? undefined : 1} data-testid={`craft-${id}`}>
      <span className="wk-slot"><ThingIcon id={id} size={40} />{own > 0 && <em>{own}</em>}</span>
      <div className="min-w-0 flex-1"><b>{c.th}</b><small>{c.txt}</small>{op ? <Needs need={c.need} bag={bag} /> : <small className="lock">เปิดเมื่อหัวใจถึง {c.lv} ดวง ช่วยงานเขาก่อน</small>}
        {op && p < 100 && !made(w, id) && <small className="risk">พลาดเสีย {Object.entries(loss).map(([k, n]) => `${itemName(k)} ${n}`).join(' ')} ซากมอนไม่หาย{w.miss?.[id] ? ` ครั้งก่อนพลาด ${w.miss[id]} ครั้ง` : ''}</small>}
        {last?.id === id && <small className={last.ok ? 'good' : 'bad'} data-testid="craft-result">{last.ok ? 'สำเร็จ!' : 'ไม่สำเร็จ โอกาสครั้งหน้าเพิ่มขึ้น 15%'}</small>}</div>
      {op && <button type="button" className="wk-go" disabled={!can} data-testid={`craft-go-${id}`} onClick={() => { const r = rpg.walkCraft(id); if (!r) return; setLast({ id, ok: r.ok }); sfx(r.ok ? 'perfect' : 'fail') }}>{made(w, id) ? 'ตั้งไว้แล้ว' : <>คราฟ<i>{p}%</i></>}</button>}
    </div> })}</div>
}

/**
 * The quest book: every quest of the game in one list. giver = only what this person asks (in the walking town). The old quests keep their own rules: rpg.turnInQuest, fulfillRequest, claimContract.
 * Handing in is the same here and there; the ceremony (QuestRite) too.
 */
export function questList(rpg, giver = null) {
  const f = rpg.farm, bag = f.bag || {}, week = weekKey(), out = [], w = f.walk || {}
  for (const q of QUESTS) { const s = stateOf(q, f, week); if (s.locked || (q.land && !s.done && !mapUnlocked(MAP_BY_ID[q.land], { level: rpg.level, realmTier: rpg.realm.tier }).ok)) continue; out.push({ id: q.id, npc: q.npc, name: q.name, why: q.why, tip: q.tip, rep: q.rep, need: q.need, get: q.get, p: s.p, goal: s.goal, ready: s.ready, done: s.done, kind: q.kind, start: q.start && !s.ready && !s.done ? q.start : null, on: q.key === 'escort' && !!w.escort, field: q.kind !== 'give' }) }
  for (const q of [...(rpg.npcQuests?.weekly || []), ...(rpg.npcQuests?.story || [])]) out.push({ id: q.id, npc: q.giver, name: q.name, why: q.why, rep: q.slot ? 'W' : 'S', bagNeed: q.need, reward: q.reward, wheel: !!q.slot, ready: q.ready, done: !!q.done, old: q })
  for (const r of merchantRequests(week, MAPS.filter((m) => mapUnlocked(m, { level: rpg.level, realmTier: rpg.realm.tier }).ok))) out.push({ id: r.id, npc: 'npc_merchant', name: `ขอซื้อ${itemName(r.k)}`, rep: 'W', bagNeed: { [r.k]: r.qty }, reward: { fiat: rpg.requestFiat(r.fiat), ...r.bonus }, ready: !f.requests?.[r.id] && (bag[r.k] || 0) >= r.qty, done: !!f.requests?.[r.id], req: r })
  if (f.contract) { const p = contractProgress(f.contract, f); out.push({ id: 'contract', npc: 'npc_guild', name: `${f.contract.name} ล่ามอนสาย${ARCH[f.contract.arch]?.name || ''}`, rep: 'S', p, goal: f.contract.n, reward: { fiat: f.contract.fiat, ...f.contract.items }, ready: p >= f.contract.n, done: false, contract: 1 }) }
  return out.filter((q) => !giver || q.npc === giver).sort((a, b) => (a.done ? 2 : a.ready ? 0 : 1) - (b.done ? 2 : b.ready ? 0 : 1))
}
const REP = { S: 'ครั้งเดียว', W: 'รายสัปดาห์', R: 'ส่งซ้ำได้' }, PX = { fiat: 'em_fiat', gold: 'em_gold', pts: 'Star', potion: 'rl_flask' }
export function QuestRows({ rpg, giver = null, onStart = null, only = null }) {
  const [rite, setRite] = useState(null), [wheel, setWheel] = useState(null), [all, setAll] = useState(false), bag = rpg.farm.bag || {}, full = questList(rpg, giver).filter((q) => !only || only(q)), l = full.filter((q) => all || !q.done), n = full.length - full.filter((q) => !q.done).length
  const hand = (q) => {
    if (q.old) { const r = rpg.turnInQuest(q.old); if (r) setRite({ giver: r.heart, title: q.name, items: q.old.need, reward: q.old.reward, before: r.before, spin: r.spin, q: q.old }) }
    else if (q.req) rpg.fulfillRequest(q.req.id)
    else if (q.contract) { const r = rpg.claimContract(); if (r) setRite({ giver: r.heart, title: q.name, art: 'qb_scroll', reward: null, before: r.before, items: null, artTx: 'ล่าครบตามสัญญา' }) }
    else { const r = rpg.questHand(q.id); if (r) setRite({ giver: r.heart, title: q.name, items: q.need ? Object.fromEntries(Object.entries(q.need).map(([k, v]) => [needIcon(k, bag), v])) : null, art: q.need ? null : r.heart, artTx: 'งานเรียบร้อย', reward: null, before: r.before, own: r.q }) }
  }
  return <div className="wk-quests" data-testid="quest-rows">
    {l.map((q) => <div key={q.id} className="wk-quest" data-state={q.done ? 'done' : q.ready ? 'ready' : 'open'} data-testid={`q-${q.id}`}>
      {!giver && <img src={`./sprites/${q.npc}.png`} alt="" className="who" />}
      <div className="min-w-0 flex-1"><div className="t"><b>{q.name}</b><small>{!giver && `${QUEST_GIVERS[q.npc] || 'พ่อค้า'} · `}{REP[q.rep]}</small></div>
        {giver && q.why && !q.done && <p>{q.why}</p>}
        {q.need && !q.done && <Needs need={q.need} bag={bag} />}
        {q.bagNeed && !q.done && <span className="wk-needs">{Object.entries(q.bagNeed).map(([k, n0]) => <span key={k} data-ok={(bag[k] || 0) >= n0 ? 1 : 0} title={itemName(k)}><ItemIcon k={k} size={20} /><b>{Math.min(bag[k] || 0, 999)}/{n0}</b></span>)}</span>}
        {q.goal > 0 && !q.need && !q.done && <span className="wk-bar"><i style={{ width: `${(q.p / q.goal) * 100}%` }} /><b>{q.p}/{q.goal}</b></span>}
        {q.tip && !q.done && !q.ready && <small className="tip">{q.on ? 'กำลังเดินไปด้วยกัน' : q.tip}</small>}
        {!q.done && (q.get ? <Gets get={q.get} /> : q.reward && <span className="wk-gets">{Object.entries(q.reward).map(([k, v]) => <span key={k}>{PX[k] ? <PxIcon name={PX[k]} size={18} /> : <ItemIcon k={k} size={18} />}{v}</span>)}{q.wheel && <span>+วงล้อ</span>}</span>)}</div>
      {q.done ? <em className="ok">DONE</em> : q.ready ? <button type="button" className="wk-go" onClick={() => hand(q)} data-testid={`q-go-${q.id}`}>ส่ง</button> : q.start && onStart && !q.on ? <button type="button" className="wk-go alt" onClick={() => onStart(q)} data-testid={`q-start-${q.id}`}>ไปด้วยกัน</button> : null}
    </div>)}
    {!l.length && <p className="none">ตอนนี้ไม่มีงานค้าง</p>}
    {n > 0 && <button type="button" className="wk-more" onClick={() => setAll(!all)}>{all ? 'ซ่อนงานที่ส่งแล้ว' : `ดูงานที่ส่งแล้ว ${n}`}</button>}
    {rite && <QuestRite rpg={rpg} giver={rite.giver} title={rite.title} items={rite.items} art={rite.art} artTx={rite.artTx} reward={rite.reward} before={rite.before} spin={!!rite.spin} quick={rite.own?.rep === 'R'} extra={rite.own && <>{rite.own.get.shards > 0 && <span><PxIcon name="it_hammer" size={26} /><b>{rite.own.get.shards}</b><small>เศษอุปกรณ์</small></span>}{Object.entries(rite.own.get.kit || {}).map(([k, n]) => <span key={k}><ThingIcon id={k} size={28} /><b>{n}</b><small>{CRAFTS[k].th}</small></span>)}{rite.own.after && <p className="wk-after">{rite.own.after}</p>}</>} onDone={() => { const r = rite; setRite(null); if (r.spin) setWheel({ q: r.q, spin: r.spin }) }} />}
    {wheel && <QuestWheel q={wheel.q} spin={wheel.spin} onClose={() => setWheel(null)} />}
  </div>
}
/** building the square of the town, stone by stone */
export function TownWorks({ rpg }) {
  const f = rpg.farm, bag = f.bag || {}, n = giftsOf(f), stage = worksStage(f), next = WORKS[stage], lands = MAPS.filter((m) => mapUnlocked(m, { level: rpg.level, realmTier: rpg.realm.tier }).ok), first = lands.find((m) => canGive(giftNeed(m.id), bag))?.id || lands.at(-1)?.id, [land, setLand] = useState(null), cur = land || first, [say, setSay] = useState(null), need = cur && giftNeed(cur), was = stage ? WORKS[stage - 1].at : 0
  return <section className="wk-works" data-testid="town-works">
    <div className="now"><img src={`./sprites/wk_${next ? next.prop : 'pillar'}.png`} alt="" data-todo={next ? 1 : 0} /><div className="flex-1 min-w-0"><b>{next ? `กำลังสร้าง ${next.th}` : 'ลานเมืองสร้างครบแล้ว'}</b>{next && <span className="wk-bar"><i style={{ width: `${((n - was) / (next.at - was)) * 100}%` }} /><b>{n - was}/{next.at - was}</b></span>}<small>ครบแล้วตั้งอยู่กลางลานในเมืองที่เดินได้ตลอดไป</small></div></div>
    {next && <><div className="lands">{lands.map((m) => <button key={m.id} type="button" className={cur === m.id ? 'on' : ''} data-ok={canGive(giftNeed(m.id), bag) ? 1 : 0} onClick={() => setLand(m.id)}>{SHORT[m.id]}</button>)}</div>
      <Needs need={need} bag={bag} /><div className="row"><Gets get={GIFT_GET} heart={false} /><button type="button" className="wk-go" disabled={!canGive(need, bag)} data-testid="works-give" onClick={() => { const r = rpg.questGift(cur); if (r) setSay(r.stage ? `${r.stage.th}เสร็จแล้ว!` : 'วางหินเพิ่มอีกก้อนแล้ว') }}>ช่วยสร้าง</button></div></>}
    {say && <small className="good" data-testid="works-say">{say}</small>}
  </section>
}
