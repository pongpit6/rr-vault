/** The doors to the walking hunt on the ordinary pages, and the same quests and crafts for him who would rather press than walk. */
import { Suspense, useEffect, useState } from 'react'
import { lazyPage } from '../../lib/lazyPage'
import { onWalk, openLand, openWalk } from '../../lib/walk/open'
import { landOf, look, propOf, xy } from '../../lib/land/land'
import { span } from '../../lib/land/crops'
import { useStore } from '../../store'
import { MAP_BY_ID, mapUnlocked, keepsBoss, BOSS_KEEP } from '../../lib/farm'
import { walking } from '../../lib/walk/lease'
import { LANDS_OPEN, MAPS } from '../../lib/walk/lands'
import { killsToday, stepOf, walkOf } from '../../lib/walk/field'
import { MAKERS } from '../../lib/walk/craft'
import { QUEST_GIVERS } from '../../lib/npcQuest'
import { MakerCrafts, QuestRows, TownWorks, questList } from './bits'
import { sfx } from '../../lib/sfx'
import { EnTitle } from '../EnTitle'
import { ScrollText, Hammer, Emo } from '../px'
import './walk.css'

function Card({ icon: I, title, right, children, testid }) { return <section className="px-card p-3" data-testid={testid}><div className="flex items-center gap-2 mb-2"><I size={18} /><h3 className="lq-h2 flex-1"><EnTitle t={title} /></h3>{right}</div>{children}</section> }
const WalkHunt = lazyPage(() => import('./WalkHunt')), LandPlay = lazyPage(() => import('../land/LandPlay'))
export function WalkRoot({ rpg }) {
  const [at, setAt] = useState(null), setUi = useStore((s) => s.setUi)
  useEffect(() => onWalk((x) => { sfx('open'); setAt(x) }), []); useEffect(() => { setUi({ walkOpen: !!at }) }, [!!at]) // eslint-disable-line react-hooks/exhaustive-deps
  const shut = () => setAt((x) => (x === at ? null : x)) // one page may open the other while it closes
  return at ? <Suspense fallback={<div className="wk wk-load">กำลังเปิดแผนที่</div>}>{at.land ? <LandPlay key="land" rpg={rpg} spot={at.spot} onClose={shut} /> : <WalkHunt key="walk" rpg={rpg} start={at.start} at={at.at} onClose={shut} />}</Suspense> : null
}
/** the card on the hunt page */
export function WalkDoor({ rpg }) {
  const w = walkOf(rpg.farm), n = killsToday(w), last = w.at?.map && MAPS[w.at.map], open = LANDS_OPEN.filter((id) => mapUnlocked(MAP_BY_ID[id], { level: rpg.level, realmTier: rpg.realm.tier }).ok), camping = !!rpg.farm.camp?.on
  return <section className="wk-door" data-testid="walk-door">
    <div className="pic" aria-hidden="true"><img src="./sprites/wk_heart.png" alt="" /><img src="./sprites/wk_den.png" alt="" /></div>
    <div className="tx"><h3>Field Hunt<small>ออกล่าเอง</small></h3><p>เดินในแมพจริง สู้ทีละเทิร์น ไม่ใช้พลังกาย ของดรอปเหมือนล่าแบบ Idle ยกเว้นเศษทองคำ ระหว่างที่คุณเดินอยู่ การล่า Idle และแคมป์หยุดรอ พลังกายไม่ลด</p>{n > 0 && <p className="sm">วันนี้ล่าเองแล้ว {n} ตัว · EXP {stepOf(n) * 100}%</p>}
      <div>{open.length ? <button type="button" className="wk-go" onClick={() => openWalk(last?.land ? null : open[0])} data-testid="walk-go">{last?.land ? `กลับไป${last.th}` : `เข้า${MAP_BY_ID[open[0]].name}`}</button> : <span className="sm">ยังไม่มีดินแดนที่เปิด</span>}<button type="button" className="wk-go alt" onClick={() => openWalk('town')} data-testid="walk-town">เดินในเมือง</button></div>
      {camping && <p className="sm">แคมป์ยังตั้งอยู่ กลับจากเดินแล้วทีมพักต่อเอง</p>}</div>
  </section>
}
/** the way to his own land (components/land), on the hunt page and in the town */
export function LandDoor({ rpg }) {
  const L = landOf(rpg.farm), now = Date.now(), beds = Object.entries(L.c).filter(([, c]) => c.p).map(([k]) => look(L, ...xy(k), now)).filter((v) => v.crop), ripe = beds.filter((v) => v.ripe).length, dry = beds.filter((v) => v.dry).length, next = beds.filter((v) => !v.ripe).sort((a, b) => a.left - b.left)[0]
  return <section className="wk-door ld-door" data-testid="land-door-card"><div className="pic" aria-hidden="true"><img src={`./sprites/${propOf(L, 'house')}.png`} alt="" /><img src="./sprites/ld_apple.png" alt="" /></div>
    <div className="tx"><h3>Homestead<small>ที่ดินของเรา</small></h3><p>ปลูกผักและสมุนไพร เลี้ยงสัตว์ เลี้ยงปลา ให้ทหารเงาที่ว่างมาช่วย ทำอาหารไว้รักษาแผลตอนล่า ระหว่างนั้นทีมยังล่า Idle ต่อ</p><p className="sm" data-testid="land-now">{!L.t ? 'ผืนแรกได้ฟรี ปลา ตู้ปลา และสมุดเดิมอยู่ครบ' : ripe ? `เก็บได้ ${ripe} แปลง` : dry ? `ดินแห้ง ${dry} แปลง` : next ? `${next.crop.th}โตในอีก ${span(next.left)}` : 'แปลงว่างอยู่'}</p>
      <div><button type="button" className="wk-go" onClick={() => openLand()} data-testid="land-door">ไปที่ดินของเรา</button><button type="button" className="wk-go alt" onClick={() => openLand('fish')} data-testid="land-door-fish">ตกปลา</button></div></div></section>
}
/** what the party does while he is away: one switch, never a surprise (owner 30 Dec 2026: "พอปลดตั้งแคมป์ Idle มันก็ออกล่าทันที") */
export function HuntMode({ rpg }) {
  const say = useStore((s) => s.showToast), camp = !!rpg.farm.camp?.on, keep = keepsBoss(rpg.farm), out = walking(rpg.farm)
  const set = (on) => { if (on === camp) return; if (rpg.campToggle() != null) say(on ? 'ตั้งแคมป์แล้ว ทีมหยุดล่าและพัก' : 'ทีมออกล่า Idle แล้ว') }
  return <section className="px-card p-3 space-y-2" data-testid="hunt-mode"><h3 className="lq-h2"><EnTitle t="TEAM ORDER · ตอนคุณไม่อยู่ ทีมทำอะไร" /></h3>
    <div className="grid grid-cols-2 gap-2">{[[false, '⚔️', 'ล่า Idle', 'ใช้พลังกายล่าให้อัตโนมัติ'], [true, '⛺', 'ตั้งแคมป์', 'หยุดล่า พัก และเก็บพลังกาย']].map(([on, e, th, tx]) => <button key={th} type="button" aria-pressed={camp === on} className={`px-inner p-2 text-left min-h-[56px] ${camp === on ? 'on' : ''}`} style={camp === on ? { outline: '3px solid #fbbf24' } : undefined} onClick={() => set(on)} disabled={out} data-testid={on ? 'mode-camp' : 'mode-idle'}><b className="flex items-center gap-1 text-[14px]"><Emo e={e} size={18} />{th}</b><span className="text-[12px] text-slate-500">{tx}</span></button>)}</div>
    <button type="button" role="switch" aria-checked={keep} className="w-full flex items-center gap-2 text-left text-[13px] min-h-[44px]" onClick={() => rpg.keepBoss(!keep)} data-testid="keep-boss"><Emo e="👑" size={18} /><span className="flex-1"><b>เก็บบอสไว้ให้ผม</b><span className="block text-[12px] text-slate-500">ล่า Idle จะไม่แตะบอสที่ตื่นแล้ว เก็บรอไว้ได้ดินแดนละ {BOSS_KEEP} ตัว</span></span><span className={`px-chip ${keep ? 'text-emerald-700' : 'text-slate-500'}`}>{keep ? 'เปิด' : 'ปิด'}</span></button>
    {out && <p className="text-[12px]" data-testid="mode-out">คุณกำลังเดินล่าเองอยู่ ทีมหยุดรอจนกว่าจะกลับ</p>}</section>
}
/** the quests of the townsfolk on the quest page: the very same list as in the town one can walk through */
export function QuestBookCard({ rpg }) {
  const n = questList(rpg).filter((q) => q.ready && !q.old).length
  return <Card icon={ScrollText} title="QUEST BOOK · สมุดเควสต์ชาวเมือง" testid="quest-book" right={<span className="text-[11px]">ส่งได้ {n}</span>}><p className="wk-note">ส่งจากหน้านี้หรือเดินไปส่งกับตัวในเมืองก็ได้ เป็นเควสต์เดียวกัน รางวัลเท่ากัน</p><QuestRows rpg={rpg} only={(q) => !q.old} /></Card>
}
/** the makers on the market page */
export function MakersCard({ rpg }) {
  const [npc, setNpc] = useState('npc_smith')
  return <Card icon={Hammer} title="FIELD CRAFT · ของใช้ออกล่า" testid="makers"><div className="wk-makers">{MAKERS.map((m) => <button key={m} type="button" className={npc === m ? 'on' : ''} onClick={() => { sfx('tap'); setNpc(m) }} data-testid={`maker-${m}`}><img src={`./sprites/${m}.png`} alt="" />{QUEST_GIVERS[m]}</button>)}</div><MakerCrafts rpg={rpg} npc={npc} key={npc} /></Card>
}
export const WorksCard = ({ rpg }) => <Card icon={Hammer} title="TOWN WORKS · งานสร้างลานเมือง" testid="works-card"><TownWorks rpg={rpg} /></Card>
