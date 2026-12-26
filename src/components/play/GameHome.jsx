/**
 * กิจกรรม: one page, one card a game. What waits for him today stands on top, then the games; the weekly and daily jobs live on the
 * page of the game they are played with. Boards and pages open on top of this one and come back to where he was.
 */
import { En } from '../EnTitle'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { Emo } from '../px'
import { ActBoard } from '../ActivitiesUI'
import { DigitalGateTile, useDgOwner } from '../DigitalGateTile'
import { CARDS, runCards } from './cards'
import { MORE } from './GameHall'
import { useMotionPref } from '../activity/motion'
import { GAME_CARDS, ACT_INFO, HOT, openOf } from '../../lib/gameMap'
import { getActivityView } from '../../lib/activities/view'
import { benchOf, claimsOf, runsLeft, runsMax, starsIn, ITEMS, GIVES } from '../../lib/bench'
import { chaseOf, beaten, GAME_TH } from '../../lib/chase'
import { plotState, POND_CASTS } from '../../lib/herbFish'
import { TICKET_WEEK, ticketsLeftWeek, ticketsPending } from '../../lib/missions'
import { todayBkk } from '../../lib/bkkDate'
import { weekKey } from '../../lib/town'
import { goGameTab } from '../GameHub'
import { sfx } from '../../lib/sfx'
import { ACT_LINE, recKey } from '../../lib/gameNames'

const GameHall = lazy(() => import('./GameHall'))
const ART = Object.fromEntries([...CARDS, ...MORE].map((x) => [x[0], x]))
/** where an activity stands, for a row or a card: { id, phase, tx, hot } */
export function actState(f, id) {
  const now = Date.now(), ctx = { loaded: !!f, today: todayBkk(), week: weekKey(), now }
  if (id === 'garden') { const pl = Object.values(f?.herb?.plots || {}).filter(Boolean), st = pl.map((p) => plotState(p, now)), r = st.filter((x) => x.ready).length, c = st.filter((x) => x.care?.state === 'open').length; return { id, phase: r ? 'claim' : c ? 'play' : pl.length ? 'wait' : 'ready', tx: r ? `เก็บได้ ${r} แปลง` : c ? `ดูแลได้ ${c} แปลง` : pl.length ? `กำลังโต ${pl.length} แปลง` : 'แปลงว่าง ปลูกได้' } }
  if (id === 'fish') { const d = f?.pond?.day, n = Math.max(0, POND_CASTS - (d?.d === ctx.today ? d.n : 0)); return { id, phase: n ? (n < POND_CASTS ? 'play' : 'ready') : 'wait', tx: n ? `วันนี้ตกได้อีก ${n} ครั้ง` : 'วันนี้ตกครบแล้ว' } }
  if (id === 'ring') { const n = f?.ring?.team?.length || 0; return { id, phase: 'ready', tx: n ? `ทีม ${n} ตัวพร้อมสู้` : 'เริ่มเลี้ยงมอนได้เลย' } }
  const v = getActivityView(id, f, ctx); return { id, phase: v.phase, tx: v.phase === 'ready' ? 'พร้อมเริ่ม' : [v.label?.replace(' • ', ' · '), v.detail].filter(Boolean).join(' · ') }
}
export const isHot = (s) => s.phase in HOT

export default function GameHome({ rpg }) {
  const f = rpg.farm || {}, [on, setOn] = useState(null), box = useRef(null), [pref] = useMotionPref(), calm = pref.speed === 0 || pref.reduced, gate = useDgOwner()
  const askOpen = useStore((s) => s.ui.actOpen)
  useEffect(() => { if (askOpen) { setOn(openOf(askOpen)); useStore.getState().setUi({ actOpen: null }) } }, [askOpen])
  // owner 15 Dec 2026: play only the new boards — old-rule runs are closed once (nothing paid is taken back)
  const hasLegacy = ['siege', 'trail', 'craft', 'tourney', 'boss'].some((id) => f.camps?.[id]) || !!f.cpFight
  useEffect(() => { if (hasLegacy && rpg.retireLegacy) rpg.retireLegacy() }, [hasLegacy]) // eslint-disable-line react-hooks/exhaustive-deps
  const covered = !!on; useEffect(() => (covered ? undefined : runCards(box.current, CARDS, calm)), [covered, calm])
  const ctx = rpg.benchCtx?.() || {}, b = benchOf(f), left = runsLeft(f, ctx.day, ctx.habits), claims = claimsOf(f, rpg.benchClaims?.() || {}).length, chase = chaseOf(f.act, weekKey()), t = f.tickets || {}, got = TICKET_WEEK - ticketsLeftWeek(t, weekKey()), late = ticketsPending(t)
  const j = f.act?.journal, days = j?.wk === weekKey() ? Object.keys(j.days || {}).length : 0
  const S = Object.fromEntries(['siege', 'boss', 'trail', 'tourney', 'craft', 'board', 'garden', 'fish', 'ring'].map((id) => [id, actState(f, id)])), hot = Object.values(S).filter(isHot).sort((x, y) => HOT[x.phase] - HOT[y.phase])
  const retired = f.legacyRetired && Date.now() - f.legacyRetired.at < 3 * 86400000 && !f.legacyRetiredSeen
  const open = (o) => { sfx('open'); setOn(o) }
  return <div className="gmh" data-testid="game-home">
    <div className="gh-strip" data-testid="gh-strip">
      <button type="button" onClick={() => open({ bench: 'items' })} data-testid="gh-bench"><Emo e="it_hammer" size={28} /><span><b>Workshop{claims > 0 && <i>{claims}</i>}</b><small>เก็บของได้อีก {left}/{runsMax(ctx.habits)} รอบ เศษอุปกรณ์ไม่จำกัด</small></span></button>
      <button type="button" onClick={() => open({ act: 'shop' })} data-testid="ticket-bar"><Emo e="🎟️" size={28} /><span><b>{t.bal || 0} Tickets</b><small>สัปดาห์นี้ได้แล้ว {got}/{TICKET_WEEK}{late > 0 ? ` · อีก ${late} ใบเข้าสัปดาห์หน้า` : ' · แตะเพื่อแลกของ'}</small></span></button>
      <div data-testid="chase" data-done={chase.done ? 1 : 0}><Emo e="🏆" size={28} /><span><b>Weekly Record {chase.rows.filter(beaten).length}/3</b><small>{chase.done ? 'ครบแล้ว รับรางวัลที่ Workshop' : chase.rows.filter((r) => !beaten(r)).map((r) => GAME_TH[r.g]).join(' · ')}</small></span></div>
      <div data-testid="journal"><Emo e="📖" size={28} /><span><b>Travel Log {Math.min(3, days)}/3</b><small>{days >= 3 ? 'ได้สติกเกอร์สัปดาห์นี้แล้ว' : 'เล่นกิจกรรมครบ 3 วัน ได้สติกเกอร์'}</small></span></div>
    </div>
    {retired && <div className="px-inner p-2 text-[13px] flex items-start gap-2" data-testid="legacy-retired"><span className="flex-1"><b>เปลี่ยนเป็นกิจกรรมแบบใหม่ทั้งหมดแล้ว</b> รอบแบบเดิมที่ค้างอยู่ถูกปิด รางวัลที่ได้ไปแล้วไม่หาย และเริ่มรอบใหม่ได้เลยสัปดาห์นี้</span><button type="button" className="px-tab min-h-[40px]" onClick={() => rpg.setFarm?.({ legacyRetiredSeen: true })} data-testid="legacy-ok">รับทราบ</button></div>}
    {hot.length > 0 && <section data-testid="continue-list"><h2><En t="WAITING FOR YOU" th="รออยู่วันนี้" /></h2><div className="gh-hot">{hot.slice(0, 6).map((s) => <button key={s.id} type="button" data-ph={s.phase} onClick={() => open({ act: s.id })} data-testid={`continue-${s.id}`}><Emo e={ACT_INFO[s.id].e} size={30} /><span><b>{ACT_INFO[s.id].th}</b><small>{ACT_LINE[s.id]}</small><small>{s.tx}</small></span><em>{s.phase === 'event' ? 'DECIDE' : s.phase === 'claim' ? 'CLAIM' : 'PLAY'}</em></button>)}</div></section>}
    <section><h2><En t="ALL GAMES" th="เลือกเกมที่อยากเล่น" /></h2><div className="hall gh-cards" ref={box} data-testid="hall">
      {GAME_CARDS.map((c) => { const [, name, line, unit, art] = ART[c.g], pic = typeof art === 'string' ? art : null, n = starsIn(f, c.g), rec = f.act?.arcade?.[recKey(c.g)], g = GIVES[c.g][0], acts = [...(c.acts || []), ...(c.full ? [c.full] : [])].map((id) => S[id]), r = chase.rows.find((x) => x.g === c.g), a = acts.find(isHot) || acts[0]
        return <button key={c.g} type="button" onClick={() => open(c.full ? { act: c.full } : { game: c.g })} data-testid={`hall-${c.g}`} data-hot={acts.some(isHot) ? 1 : 0} style={pic ? { backgroundImage: `url(./sprites/${pic}.png)`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
          {!pic && <canvas data-card={c.g} aria-hidden />}<em><Emo e="⭐" size={14} />{n}/24{r && <> · <Emo e="🏆" size={14} /><span className="lg">{beaten(r) ? 'Cleared' : 'Weekly'}</span></>}</em><em className="r" title={g === 'potion' ? 'ยาที่มี' : `${ITEMS[g].th}ที่มี`}><Emo e={ITEMS[g]?.e || 'rl_flask'} size={18} />{g === 'potion' ? Object.values(b.pot).reduce((x, y) => x + y, 0) : b.it[g] || 0}</em>
          <span><b>{c.th || name}</b><small className="line">{c.line || line}</small><small>{a ? <i data-ph={a.phase}>{c.full ? '' : `${ACT_INFO[a.id].th}: `}{a.tx}</i> : rec?.best ? <i>สถิติ {rec.best.toLocaleString()} {unit}</i> : null}</small></span></button> })}
      <button type="button" onClick={() => open({ act: 'duel' })} data-testid="game-tile-duel" style={{ backgroundImage: 'url(./sprites/st_cards.png)', backgroundSize: 'cover', backgroundPosition: 'center' }}><em><Emo e="🎴" size={14} />Cards</em><span><b>Crystal Duel</b><small>เกมการ์ด 3 เลน มี Card Puzzle ข้างใน</small></span></button>
    </div></section>
    {gate && <DigitalGateTile onOpen={() => open({ act: 'gate' })} />}
    <p className="gh-foot">Merchant และ Ticket Shop อยู่ที่ <button type="button" onClick={() => goGameTab('market', 'stall')} data-testid="gh-stall">Town › Market Stall</button></p>
    {on?.act && <ActBoard rpg={rpg} id={on.act} onClose={() => setOn(on.from ? { game: on.from } : null)} />}
    {(on?.game || on?.bench) && <Suspense fallback={null}><GameHall rpg={rpg} start={on.game || null} tab={on.bench || null} states={S} onAct={(id) => open({ act: id, from: on.game })} onClose={() => setOn(null)} /></Suspense>}
  </div>
}
