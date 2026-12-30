/** The doors to the walking hunt on the ordinary pages, and the same quests and crafts for him who would rather press than walk. */
import { Suspense, useEffect, useState } from 'react'
import { lazyPage } from '../../lib/lazyPage'
import { onWalk, openWalk } from '../../lib/walk/open'
import { useStore } from '../../store'
import { MAP_BY_ID, mapUnlocked } from '../../lib/farm'
import { LANDS_OPEN, MAPS } from '../../lib/walk/lands'
import { killsToday, stepOf, walkOf } from '../../lib/walk/field'
import { MAKERS } from '../../lib/walk/craft'
import { QUEST_GIVERS } from '../../lib/npcQuest'
import { MakerCrafts, QuestRows, TownWorks, questList } from './bits'
import { sfx } from '../../lib/sfx'
import { EnTitle } from '../EnTitle'
import { ScrollText, Hammer } from '../px'
import './walk.css'

function Card({ icon: I, title, right, children, testid }) { return <section className="px-card p-3" data-testid={testid}><div className="flex items-center gap-2 mb-2"><I size={18} /><h3 className="lq-h2 flex-1"><EnTitle t={title} /></h3>{right}</div>{children}</section> }
const WalkHunt = lazyPage(() => import('./WalkHunt'))
export function WalkRoot({ rpg }) {
  const [at, setAt] = useState(null), setUi = useStore((s) => s.setUi)
  useEffect(() => onWalk((x) => { sfx('open'); setAt(x) }), []); useEffect(() => { setUi({ walkOpen: !!at }) }, [!!at]) // eslint-disable-line react-hooks/exhaustive-deps
  return at ? <Suspense fallback={<div className="wk wk-load">กำลังเปิดแผนที่</div>}><WalkHunt rpg={rpg} start={at.start} onClose={() => setAt(null)} /></Suspense> : null
}
/** the card on the hunt page */
export function WalkDoor({ rpg }) {
  const w = walkOf(rpg.farm), n = killsToday(w), last = w.at?.map && MAPS[w.at.map], open = LANDS_OPEN.filter((id) => mapUnlocked(MAP_BY_ID[id], { level: rpg.level, realmTier: rpg.realm.tier }).ok), camping = rpg.farm.camp?.on
  return <section className="wk-door" data-testid="walk-door">
    <div className="pic" aria-hidden="true"><img src="./sprites/wk_heart.png" alt="" /><img src="./sprites/wk_den.png" alt="" /></div>
    <div className="tx"><h3>Field Hunt<small>ออกล่าเอง</small></h3><p>เดินในแมพจริง สู้ทีละเทิร์น ไม่ใช้พลังกาย ของดรอปเหมือนล่าแบบ Idle ยกเว้นเศษทองคำ ส่วนทีมที่ล่า Idle อยู่ก็ล่าต่อไป</p>{n > 0 && <p className="sm">วันนี้ล่าเองแล้ว {n} ตัว · EXP {stepOf(n) * 100}%</p>}
      <div>{open.length ? <button type="button" className="wk-go" onClick={() => openWalk(last?.land ? null : open[0])} disabled={camping} data-testid="walk-go">{last?.land ? `กลับไป${last.th}` : 'เข้าป่าลึก'}</button> : <span className="sm">ป่าลึกเปิดเมื่อถึงเลเวล {MAP_BY_ID.forest.unlock.level}</span>}<button type="button" className="wk-go alt" onClick={() => openWalk('town')} disabled={camping} data-testid="walk-town">เดินในเมือง</button></div>
      {camping && <p className="sm">ทีมตั้งแคมป์อยู่ เก็บแคมป์ก่อนถึงจะออกเดินได้</p>}</div>
  </section>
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
