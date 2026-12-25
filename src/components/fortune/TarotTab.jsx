import { useEffect, useRef, useState } from 'react'
import { sfx } from '../../lib/sfx'
import { rays, sparkle } from '../../lib/fx'
import { motionOn } from '../../lib/juice'
import { Sheet } from '../ui'
import { PxIcon } from '../px'
import { useFortune, saveFortune } from './FortuneKit'
import { TAROT_LORE_V2 } from '../../lib/fortune/tarotLoreV2'
import { CARDS, CARD_BY_ID, SUITS, suitOf, cardArt, drawCard, bkkDate, effectOf, effectLines, LUCK_TEXT, LUCK_COLOR } from '../../lib/fortune/tarot'
import TAROT_TOPICS from '../../lib/fortune/tarotTopics.json'
import { topicRows } from '../../lib/fortune/readingTopics'
import ReadingTopics from './ReadingTopics'
import PixelSummary from '../PixelSummary'
import Room, { Lay } from './Room'

const BACK = './sprites/tarot/back.png'
const thDay = (d) => { const [y, m, dd] = d.split('-'); return `${+dd}/${+m}/${(+y + 543) % 100}` }

/** a tarot card picture (reversed cards are shown upside down) */
export function TarotCard({ id, rev, w = 96, back = false, onClick, className = '', testid }) {
  return (
    <button onClick={onClick} disabled={!onClick} className={`tarot-card shrink-0 ${className}`} style={{ width: w, height: w * 1.5 }} data-testid={testid}>
      <img src={back ? BACK : cardArt(id)} alt={back ? 'หลังไพ่' : CARD_BY_ID[id]?.en} draggable={false}
        style={{ width: '100%', height: '100%', imageRendering: 'pixelated', transform: !back && rev ? 'rotate(180deg)' : undefined }} />
    </button>
  )
}

function Luck({ id, rev }) {
  const e = effectOf(id, rev)
  return <span className="inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold text-white" style={{ background: LUCK_COLOR[e.luck] }}>{LUCK_TEXT[e.luck]}</span>
}

function Effect({ id, rev }) {
  const lines = effectLines(effectOf(id, rev))
  return (
    <div className="px-inner p-3 text-xs space-y-1.5" data-testid="tarot-effect">
      <div className="font-semibold text-slate-700 flex items-center gap-1.5"><PxIcon name="Swords" size={16} /> พลังไพ่ในเกม (ถึงเที่ยงคืนของวันที่จั่ว)</div>
      {lines.map((l, i) => <div key={i} className="flex items-center gap-2"><PxIcon name={l.icon} size={18} /><span>{l.text}</span></div>)}
    </div>
  )
}

/** the reading of one card in one orientation */
function Reading({ id, rev }) {
  const c = CARD_BY_ID[id]
  const rows = topicRows(TAROT_TOPICS[id][rev ? 'reversed' : 'upright'])
  return (
    <div className="space-y-2 text-sm leading-relaxed" data-testid="tarot-reading">
      <ReadingTopics rows={rows} testid="tarot-topic-reading" />
      <details className="px-inner px-3 py-2">
        <PixelSummary className="text-xs font-semibold">ที่มาของคำอ่านและคำถามก่อนนอน</PixelSummary>
        <div className="space-y-2 pt-2">
          {rev ? <p>{c.rev}</p> : <>
            <p><b>{c.theme}</b> {c.light}</p>
            <p>{c.shadow} {c.action}</p>
          </>}
          <p><b>ก่อนนอนลองถามตัวเอง</b> {c.q}</p>
        </div>
      </details>
    </div>
  )
}

/** popup for any card: picture, what the picture shows, reading and game effect (both orientations from the deck list) */
export function CardSheet({ open, onClose, id, rev = false, both = false, day }) {
  const [r, setR] = useState(rev)
  const [cur, setCur] = useState(id)
  const [all, setAll] = useState(both)
  useEffect(() => { setCur(id); setAll(both); setR(rev) }, [id, both, rev])
  if (!open || !cur) return null
  const c = CARD_BY_ID[cur], s = suitOf(cur), showRev = all ? r : rev
  const k = CARDS.findIndex((x) => x.id === cur)
  const go = (d) => { setCur(CARDS[(k + d + CARDS.length) % CARDS.length].id); if (!all) { setAll(true); setR(false) } }
  const lore = TAROT_LORE_V2[cur][showRev ? 'reversed' : 'upright']
  return (
    <Sheet open onClose={onClose} title={`${c.en} · ${c.th}`}>
      <div className="space-y-3" data-testid="tarot-sheet">
        <div className="flex items-center gap-2">
          <button className="px-btn px-3 py-1 text-xs" onClick={() => go(-1)} aria-label="ไพ่ก่อนหน้า" data-testid="tarot-prev">◀</button>
          <div className="flex-1 text-center text-[11px] text-slate-500">ใบที่ {k + 1} / {CARDS.length}</div>
          <button className="px-btn px-3 py-1 text-xs" onClick={() => go(1)} aria-label="ไพ่ถัดไป" data-testid="tarot-next">▶</button>
        </div>
        <div className="flex gap-3 items-start">
          <TarotCard id={cur} rev={showRev} w={110} />
          <div className="flex-1 min-w-0 space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5"><PxIcon name={SUITS[s].icon} size={18} /> {SUITS[s].name}{SUITS[s].el ? ` · ธาตุ${SUITS[s].el}` : ''}</div>
            <div>{showRev ? 'กลับหัว' : 'ตั้งตรง'} · <Luck id={cur} rev={showRev} /></div>
            {day && cur === id && <div className="text-slate-500">จั่ววันที่ {thDay(day)}</div>}
            <div className="text-slate-500">ภาพบนไพ่: {c.img}</div>
          </div>
        </div>
        {all && <div className="flex gap-2">{[false, true].map((v) => <button key={String(v)} onClick={() => setR(v)} className={`px-btn flex-1 justify-center text-xs ${r === v ? '' : 'opacity-50'}`}>{v ? 'กลับหัว' : 'ตั้งตรง'}</button>)}</div>}
        <Reading id={cur} rev={showRev} />
        {lore && (
          <div className="space-y-2" data-testid="tarot-lore">
            <div className="px-inner p-2.5 text-xs leading-relaxed"><div className="flex items-center gap-1.5 font-bold mb-1"><PxIcon name="BookOpen" size={16} /> ภาพและสัญลักษณ์ในสำรับ RWS</div><div className="whitespace-pre-line" data-testid="tarot-rws-story">{lore.rws}</div></div>
            <div className="px-inner p-2.5 text-xs leading-relaxed"><div className="flex items-center gap-1.5 font-bold mb-1"><PxIcon name="Castle" size={16} /> ตำนานในโลก LifeQuest</div><div className="whitespace-pre-line" data-testid="tarot-lifequest-story">{lore.lifequest}</div></div>
          </div>
        )}
        <Effect id={cur} rev={showRev} />
      </div>
    </Sheet>
  )
}

const REVIEW = [['hit', 'ตรงเลย', '#4ade80'], ['part', 'บางส่วน', '#f59e0b'], ['miss', 'ไม่เกี่ยว', '#94a3b8']]

export default function TarotTab({ go, w = null }) {
  const { tarot = {} } = useFortune()
  const today = bkkDate()
  const d = tarot[today]
  const [phase, setPhase] = useState(d ? 'shown' : 'idle') // idle → (hold) shuffle → fan → flip → shown
  const [picked, setPicked] = useState(null), flipRef = useRef(null), timers = useRef([]), started = useRef(0)
  const [sheet, setSheet] = useState(null)
  const [suit, setSuit] = useState('maj')
  const [note, setNote] = useState(d?.review?.note || '')
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (f, ms) => timers.current.push(setTimeout(f, ms))
  const shuffle = () => { if (phase !== 'idle' || d) return; started.current = Date.now(); setPhase('shuffle'); sfx('whoosh'); timers.current.push(setInterval(() => sfx('whoosh'), 320)) }
  const release = () => { if (phase !== 'shuffle') return; const wait = Math.max(0, 700 - (Date.now() - started.current)); later(() => { timers.current.forEach(clearInterval); setPhase('fan'); sfx('place') }, wait) }
  // the card is drawn the moment you touch one: every card is still exactly 1 in 78, upright or reversed 50:50
  const take = (i) => {
    if (phase !== 'fan' || tarot[today]) return
    const c = drawCard(); setPicked({ i, ...c }); setPhase('flip'); sfx('magic')
    saveFortune((cur) => ({ tarot: { ...(cur.tarot || {}), [today]: { ...c, at: Date.now() } } }))
    later(() => { const el = flipRef.current; if (el && motionOn()) { rays(el, { color: '#fde68a' }); sparkle(el, { n: 18, spread: 90 }) } sfx('perfect') }, 760)
    later(() => setPhase('shown'), 1900)
  }
  const review = (v) => saveFortune((cur) => ({ tarot: { ...cur.tarot, [today]: { ...cur.tarot[today], review: { v, note } } } }))
  const plaque = d && phase === 'shown' ? <div className="tell"><span><small>ไพ่ของวันนี้ {thDay(today)} · {d.rev ? 'กลับหัว' : 'ตั้งตรง'}</small><h2>{CARD_BY_ID[d.id].th}</h2><p>{CARD_BY_ID[d.id].theme}</p><span className="flex flex-wrap items-center gap-2 mt-2"><Luck id={d.id} rev={d.rev} /><button className="px-more" onClick={() => setSheet({ id: d.id, rev: d.rev, day: today })}>ดูคำอธิบายเต็ม</button></span></span></div>
    : <div className="tell"><span><small>ไพ่ประจำวัน {thDay(today)}</small><h2>{phase === 'fan' ? 'เลือกใบที่รู้สึกถูกใจ' : phase === 'shuffle' ? 'ปล่อยเมื่อพร้อม' : phase === 'flip' ? 'ไพ่ของคุณคือ' : 'กดค้างที่ไพ่เพื่อสับ'}</h2><p>นึกถึงเรื่องที่อยากรู้วันนี้ วันละใบ ได้พลังช่วยล่ามอนถึงเที่ยงคืน</p></span></div>
  return (
    <div data-testid="tarot-tab"><Lay plaque={plaque} room={<Room view="tarot" w={w} go={go}>
      {(phase === 'idle' || phase === 'shuffle') && !d && <div className="ftn-shuffle" data-on={phase === 'shuffle' ? 1 : 0}>
        <button type="button" onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); shuffle() }} onPointerUp={release} onPointerCancel={release} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); shuffle() } }} onKeyUp={(e) => (e.key === 'Enter' || e.key === ' ') && release()} aria-label="กดค้างเพื่อสับไพ่" data-testid="tarot-draw">{[0, 1, 2, 3, 4].map((i) => <img key={i} src={BACK} alt="" draggable={false} style={{ '--i': i - 2 }} />)}</button></div>}
      {phase === 'fan' && <div className="ftn-fan" data-testid="tarot-fan"><div>{Array.from({ length: 9 }, (_, i) => <button key={i} type="button" onClick={() => take(i)} style={{ '--i': i - 4, animationDelay: `${i * 45}ms` }} aria-label={`เลือกไพ่ใบที่ ${i + 1}`} data-testid={`tarot-pick-${i}`}><img src={BACK} alt="" draggable={false} /></button>)}</div></div>}
      {phase === 'flip' && picked && <div className="ftn-flip" ref={flipRef} data-testid="tarot-flip"><div><img src={BACK} alt="" /><img src={cardArt(picked.id)} alt={CARD_BY_ID[picked.id].en} style={{ '--z': picked.rev ? '180deg' : '0deg' }} /></div></div>}
      {d && phase === 'shown' && <button type="button" className="ftn-held" onClick={() => setSheet({ id: d.id, rev: d.rev, day: today })} aria-label={`อ่านไพ่ ${CARD_BY_ID[d.id].th}`} data-testid="tarot-today"><img src={cardArt(d.id)} alt={CARD_BY_ID[d.id].en} draggable={false} style={{ transform: d.rev ? 'rotate(180deg)' : undefined }} /></button>}
    </Room>}>
      {d && phase === 'shown' && <section className="px-card p-4 space-y-3">
        <b className="ftn-h">ไพ่บอกอะไร</b>
        <Reading id={d.id} rev={d.rev} />
        <Effect id={d.id} rev={d.rev} />
        <div className="px-inner p-3 space-y-2" data-testid="tarot-review">
          <div className="text-[14px] font-semibold">วันนี้คำอ่านตรงกับเรื่องที่เจอแค่ไหน?</div>
          <textarea className="field w-full text-sm" rows={2} placeholder="อะไรเกี่ยวข้อง อะไรไม่เกี่ยว และฉันได้ลองทำอะไรบ้าง (ไม่บังคับ)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex gap-2">{REVIEW.map(([v, t, col]) => <button key={v} onClick={() => review(v)} className="px-tab flex-1 justify-center !text-[13.5px] min-h-11" aria-pressed={d.review?.v === v} style={d.review?.v === v ? { background: col, color: '#1c1009' } : undefined} data-testid={`review-${v}`}>{t}</button>)}</div>
        </div>
      </section>}

      <section className="px-card p-4" data-testid="tarot-deck">
        <div className="flex items-center gap-2 mb-2"><PxIcon name="BookOpen" size={20} /><b className="text-sm">ไพ่ทั้งสำรับ 78 ใบ</b></div>
        <div className="flex gap-1.5 mb-3 overflow-x-auto">{Object.entries(SUITS).map(([k, s]) => <button key={k} onClick={() => setSuit(k)} className={`px-tab !text-[13px] shrink-0 ${suit === k ? 'on' : ''}`} data-testid={`deck-${k}`}><PxIcon name={s.icon} size={16} /> {s.name}</button>)}</div>
        <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-5 gap-2">{CARDS.filter((c) => suitOf(c.id) === suit).map((c) => (
          <div key={c.id} className="text-center"><TarotCard id={c.id} w={64} className="mx-auto" onClick={() => setSheet({ id: c.id, rev: false, both: true })} testid={`card-${c.id}`} />
            <div className="text-[12px] leading-tight mt-1 text-slate-600">{c.th}</div></div>))}</div>
      </section>
      </Lay>

      <CardSheet open={!!sheet} onClose={() => setSheet(null)} {...(sheet || {})} key={sheet ? sheet.id + sheet.day + sheet.both : 'x'} />
    </div>
  )
}
