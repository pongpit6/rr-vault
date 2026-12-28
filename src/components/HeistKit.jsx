/** Moonlight Heist: the card on the games page, the choice of a den, the game itself and the thanks of the owner. Rules: lib/play/sneak.js, gains: lib/heist.js. */
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Portrait } from './RpgBits'
import { Emo } from './px'
import { En } from './EnTitle'
import QuestRite from './QuestRite'
import { sneakCard } from './play/viewSneak'
import { runCards } from './play/cards'
import { LAWS, sneakOpt, sizeFor } from '../lib/play/sneak'
import { heistOf, heartOpen, nextDen, ownerOf } from '../lib/heist'
import { LANDS, kitOf } from '../lib/bench'
import { MAP_BY_ID } from '../lib/farmData'
import { QUEST_GIVERS } from '../lib/npcQuest'
import { todayBkk } from '../lib/bkkDate'
import { sfx } from '../lib/sfx'

const PlayGame = lazy(() => import('./play/PlayGame'))
export const HEIST_CARD = sneakCard
/** the page before a run: eight dens, whose chest it is, and what a win gives */
export function HeistPage({ rpg, onClose }) {
  const f = rpg.farm || {}, open = rpg.openLands || ['meadow'], [map, setMap] = useState(() => nextDen(f, open)), [run, setRun] = useState(null), [rite, setRite] = useState(null), res = useRef(null), box = useRef(null), h = heistOf(f), day = todayBkk(), own = ownerOf(map), M = MAP_BY_ID[map], boss = M.mons.find((m) => m.kind === 'boss'), heart = heartOpen(f, day), hr = (rpg.hearts || []).find((x) => x.npc === own)
  useEffect(() => { const o = document.body.style.overflow, k = (e) => { if (e.key === 'Escape' && !document.querySelector('.pl-app, .rite')) onClose() }; document.body.style.overflow = 'hidden'; window.addEventListener('keydown', k); return () => { document.body.style.overflow = o; window.removeEventListener('keydown', k) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => (run ? undefined : runCards(box.current, [sneakCard], false)), [!!run]) // eslint-disable-line react-hooks/exhaustive-deps
  const done = () => { const x = res.current; res.current = null; setRun(null); if (x?.heart) setRite(x) }
  return createPortal(<div className="hall-page heist" data-testid="heist-page">
    <header><button type="button" className="hall-back" onClick={() => { sfx('click'); onClose() }} aria-label="กลับ" data-testid="heist-back">‹</button><b>Moonlight Heist</b></header>
    <div className="heist-in" ref={box}>
      <div className="heist-pic"><canvas data-card="sneak" aria-hidden /><p>มอนขนของชาวเมืองไปไว้ในรัง ย่องเข้าไปเอาคืนมาโดยไม่ให้ถูกเห็น</p></div>
      <section className="heist-den" style={{ backgroundImage: `linear-gradient(#0b1220aa,#0b1220f2 80%),url(./sprites/map_${map}.png)` }}>
        <h2>{M.name}{h.best[map] && <em>เกรดดีที่สุด {h.best[map]}</em>}</h2><p>{LAWS[map][0]}</p>
        <div className="who"><Portrait sprite={own} size={46} /><span><b>หีบของ{QUEST_GIVERS[own]}</b><small>{heart ? `เอาคืนได้ หัวใจของ${QUEST_GIVERS[own]} +1 (วันละครั้ง)` : 'วันนี้ได้หัวใจแล้ว พรุ่งนี้ได้อีก'}</small></span><Portrait sprite={`mon_${boss.id}`} size={46} /></div>
        {hr && <div className="rite-hearts sm" data-testid="heist-hearts">{[0, 1, 2, 3, 4].map((i) => <Emo key={i} e="💗" size={20} className={i < hr.n ? '' : 'off'} />)}<small>{hr.next ? `อีก ${hr.next} ครั้งได้ดวงต่อไป` : 'เต็มแล้ว'}</small></div>}
        <button type="button" className="heist-go" onClick={() => { sfx('open'); setRun({ map, key: Date.now() }) }} data-testid="heist-go">SNEAK IN</button>
        <small className="gain">ชนะแล้วมีโอกาสได้เศษอุปกรณ์ เล่นได้ไม่จำกัด</small>
      </section>
      <div className="heist-maps">{LANDS.map((m) => { const no = !open.includes(m); return <button key={m} type="button" disabled={no} aria-pressed={m === map} onClick={() => { sfx('tap'); setMap(m) }} title={no ? 'เปิดแผนที่นี้ตอนล่าก่อน' : MAP_BY_ID[m].name} data-testid={`heist-${m}`}><Emo e={no ? '🔒' : MAP_BY_ID[m].emoji} size={26} /><span>{MAP_BY_ID[m].name.replace(/^(ทุ่งหญ้า|ป่าลึก|ถ้ำเหมือง|หนองน้ำ|ทะเลทราย|ภูเขาหิมะ|ภูเขาไฟ|ปราสาท)/, '$1|').split('|').map((w) => <span key={w} className="inline-block whitespace-nowrap">{w}</span>)}</span><i>{h.best[m] || '–'}</i></button> })}</div>
      <section className="heist-how"><h3><En t="HOW TO PLAY" th="วิธีเล่น" /></h3><ul><li><Emo e="gr_boots2" size={22} />ลากเบา = ย่อง ลากสุด = วิ่งแต่มีเสียง</li><li><Emo e="gv/g_basket" size={22} />ปล่อยนิ้ว = ซ่อนใต้ตะกร้า</li><li><Emo e="🪙" size={22} />แตะพื้น = โยนเหรียญล่อยาม</li><li><Emo e="hb_sleep" size={22} />เข้าข้างหลังยาม = น็อกให้หลับ</li></ul></section>
    </div>
    {run && <Suspense fallback={null}><PlayGame key={run.key} game="sneak" opt={() => sneakOpt(run.map, kitOf(rpg.farm, 'sneak'), sizeFor(window.innerWidth, window.innerHeight))} look={{ map: run.map }} goal={{ tx: 'เอาหีบออกมาให้ครบ 4 ชั้น ชั้นสุดท้ายเป็นรังบอส', again: true, quit: 'EXIT', back: 'EXIT', gain: LAWS[run.map][0] }}
      settle={(s, r) => { const x = rpg.heistRun({ map: run.map, won: !!s.won, grade: r.grade }); if (x.heart) res.current = x; return { shards: x.shards, total: x.total, won: !!s.won, only: true } }} onRoll={() => rpg.benchDo('useItem', ['glass', 1], { sound: null })} onDone={done} /></Suspense>}
    {rite && <QuestRite rpg={rpg} giver={rite.heart} title="หีบที่หายไป" art="gv/d_safe" before={rite.before} onDone={() => setRite(null)} />}
  </div>, document.body)
}
