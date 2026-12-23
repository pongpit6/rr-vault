/** ดวงชะตา › วันนี้: the whole day in pictures. The crystal ball shows the day's weather, four tiles say what to do, a dial shows the good hours. */
import { useMemo, useState } from 'react'
import { PxIcon } from '../px'
import { Sheet } from '../ui'
import { useFortune } from './FortuneKit'
import { daily, WEATHER, signOf, spanText, hourSpan, nextStretch, leadOf, hourRows, tarotRows } from '../../lib/fortune/daily'
import { PLANET } from '../../lib/fortune/taksa'
import { CARD_BY_ID, cardArt, bkkDate } from '../../lib/fortune/tarot'
import TAROT_TOPICS from '../../lib/fortune/tarotTopics.json'
import { Sign, TOPIC_ICON, TOPIC_COLOR } from './ReadingTopics'
import { DaySheet, HourSheet } from './BaziTab'

const WD = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'], MO = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']

function Ball({ w, children }) {
  return <div className="ftn-ball" data-w={w?.id || 'none'} style={{ '--c': w?.color || '#a78bfa' }}><div className="glass">{w && <PxIcon name={w.icon} size={72} className="wx" />}{!w && <PxIcon name="ft_ball" size={72} className="wx" />}{(w?.id === 'rain' || w?.id === 'storm') && <span className="drops" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ left: `${14 + i * 14}%`, animationDelay: `${-i * 0.23}s` }} />)}</span>}</div><div className="foot" />{children}</div>
}

/** 24 hours as a dial: midnight on top, noon at the bottom */
export function HourDial({ D, onOpen }) {
  const [sel, setSel] = useState(D.nowH), S = 260, C = S / 2, R = 104, r = 70
  const pt = (h, k) => { const a = (h / 24) * 2 * Math.PI; return [C + Math.sin(a) * k, C - Math.cos(a) * k] }
  const arc = ([a, b]) => { const g = 0.05, p = [pt(a + g, R), pt(b - g, R), pt(b - g, r), pt(a + g, r)]; return `M${p[0]}A${R},${R} 0 0 1 ${p[1]}L${p[2]}A${r},${r} 0 0 0 ${p[3]}Z` }
  const h = D.hours[sel], w = WEATHER[h.lvl], lead = leadOf(hourRows(D.N, h)), hand = pt(D.p.h, r - 6), good = nextStretch(D.good, D.p.h), care = nextStretch(D.care, D.p.h)
  return <section className="px-card p-4" data-testid="fortune-hours">
    <b className="ftn-h">ช่วงเวลาของวันนี้</b>
    <div className="ftn-dial">
      <svg viewBox={`0 0 ${S} ${S}`} role="group" aria-label="นาฬิกายามของวันนี้">
        {D.hours.map((x) => { const mid = (hourSpan(x.h)[0] + hourSpan(x.h)[1]) / 2, past = hourSpan(x.h)[1] <= D.p.h, q = pt(mid, (R + r) / 2); return <g key={x.h} onClick={() => setSel(x.h)} role="button" tabIndex="0" onKeyDown={(e) => e.key === 'Enter' && setSel(x.h)} aria-label={`${spanText(hourSpan(x.h))} ${WEATHER[x.lvl].th}`} style={{ cursor: 'pointer' }} data-testid={`dial-${x.h}`}><path d={arc(hourSpan(x.h))} fill={WEATHER[x.lvl].color} opacity={past && x.h !== sel ? 0.35 : 1} stroke={x.h === sel ? '#fff' : 'none'} strokeWidth="3" />{hourSpan(x.h)[1] - hourSpan(x.h)[0] > 1 && <text x={q[0]} y={q[1] + 5} textAnchor="middle" fontSize="14" fontWeight="900" fill="#1c1009" pointerEvents="none">{x.lvl >= 3 ? '▲' : x.lvl <= 1 ? '!' : ''}</text>}</g> })}
        {[0, 3, 6, 9, 12, 15, 18, 21].map((t) => { const q = pt(t, R + 13); return <text key={t} x={q[0]} y={q[1] + 4} textAnchor="middle" fontSize="12.5" fill="#d8cbea" fontWeight="700">{t}</text> })}
        <line x1={C} y1={C} x2={hand[0]} y2={hand[1]} stroke="#fff" strokeWidth="4" strokeLinecap="round" /><circle cx={C} cy={C} r="6" fill="#fff" />
      </svg>
      <div className="say">
        <button type="button" className="pick" onClick={() => onOpen(h)} style={{ '--c': w.color }} data-testid="dial-read"><PxIcon name={w.icon} size={34} /><span><small>{sel === D.nowH ? 'ตอนนี้' : 'ช่วงที่เลือก'} {spanText(hourSpan(h.h))}</small><b>{w.th}</b><em>{lead.label}: {lead.headline}</em></span></button>
        <p className="g"><i>▲</i>{good ? <span>เวลาดี{good.from <= D.p.h ? ' ตอนนี้ถึง' : 'ถัดไป'} <b>{good.from <= D.p.h ? `${good.to % 24}:00 น.` : `${spanText([good.from, good.to])} น.`}</b></span> : <span>วันนี้ไม่มีช่วงดีเหลือแล้ว พักได้เลย</span>}</p>
        <p className="r"><i>!</i>{care ? <span>เผื่อใจ{care.from <= D.p.h ? ' ตอนนี้ถึง' : 'ช่วง'} <b>{care.from <= D.p.h ? `${care.to % 24}:00 น.` : `${spanText([care.from, care.to])} น.`}</b></span> : <span>ไม่มีช่วงที่ต้องระวังเหลือแล้ว</span>}</p>
      </div>
    </div>
  </section>
}

export default function TodayTab({ birth, go, onEdit }) {
  const { tarot = {} } = useFortune(), draw = tarot[bkkDate()], hour = Math.floor(Date.now() / 6e5)
  const D = useMemo(() => (birth?.date ? daily(birth) : null), [birth, hour]) // eslint-disable-line
  const [topic, setTopic] = useState(null), [day, setDay] = useState(null), [hr, setHr] = useState(null)
  const w = D && WEATHER[D.lvl], card = draw && CARD_BY_ID[draw.id], cardRows = card && tarotRows(TAROT_TOPICS, draw.id, draw.rev), star = D?.star, sw = star && WEATHER[star.lvl]
  const main = D?.rows || cardRows, T = main?.find((x) => x.id === topic)
  const sources = topic ? [D && ['ปาจื้อ วันนี้', 'ft_yinyang', D.rows, w], star && [`ดาวช่วงนี้ (${PLANET[star.at.sub.planet].name})`, PLANET[star.at.sub.planet].icon, star.rows, sw], cardRows && [`ไพ่ ${card.th}`, 'tr_back', cardRows, null]].filter(Boolean) : []
  return <div className="space-y-4" data-testid="today-tab">
    <section className="ftn-stage" data-testid="fortune-ball" style={{ backgroundImage: 'linear-gradient(180deg, rgba(20,13,32,.3), rgba(20,13,32,.6) 45%, #140d20 86%), url(./sprites/st_fortune.png)' }}>
      <Ball w={w} />
      <div className="tell">{D ? <><small>วันนี้ {D.p.d} {MO[D.p.m - 1]}</small><h2 style={{ color: w.color }}>{w.th}</h2><p>{w.line}</p></> : <><small>ห้องหมอดู</small><h2>ลูกแก้วยังมืดอยู่</h2><p>ใส่วันเกิดครั้งเดียว แล้วจะเห็นอากาศของวัน ช่วงเวลาดี และเส้นทางชีวิต</p><button type="button" className="px-btn mt-2" onClick={onEdit} data-testid="today-birth">ใส่วันเกิด</button></>}</div>
      <div className="orbs">
        {D && <button type="button" onClick={() => setDay([D.p.y, D.p.m, D.p.d])} data-testid="orb-bazi"><PxIcon name={w.icon} size={30} /><span><small>ปาจื้อวันนี้</small><b>{w.th}</b></span></button>}
        {star && <button type="button" onClick={() => go('taksa')} data-testid="orb-star"><PxIcon name={PLANET[star.at.sub.planet].icon} size={30} /><span><small>ดาวช่วงนี้</small><b>{sw.th}</b></span></button>}
        <button type="button" onClick={() => go('tarot')} data-testid="orb-card">{card ? <img src={cardArt(draw.id)} alt="" style={{ transform: draw.rev ? 'rotate(180deg)' : undefined }} /> : <PxIcon name="tr_back" size={30} />}<span><small>ไพ่วันนี้</small><b>{card ? card.th : 'ยังไม่จั่ว'}</b></span></button>
      </div>
    </section>

    {main && <section data-testid="fortune-topics"><b className="ftn-h px-1">4 เรื่องวันนี้</b>
      <div className="ftn-tiles">{main.map((x) => <button key={x.id} type="button" onClick={() => setTopic(x.id)} style={{ '--t': TOPIC_COLOR[x.id] }} data-testid={`topic-${x.id}`}><span className="top"><PxIcon name={TOPIC_ICON[x.id]} size={42} /><Sign s={signOf(x.headline)} /></span><small>{x.label}</small><b>{x.headline}</b></button>)}</div>
      <p className="ftn-src">{D ? 'อ่านจากปาจื้อของวันนี้ แตะแต่ละเรื่องเพื่อเทียบกับดาวและไพ่' : 'อ่านจากไพ่ของวันนี้'}</p></section>}

    {D && <HourDial D={D} onOpen={setHr} />}

    {D && <section className="px-card p-4" data-testid="fortune-week"><b className="ftn-h">พยากรณ์ 7 วัน</b>
      <div className="ftn-week">{D.week.map((x) => <button key={x.i} type="button" onClick={() => setDay([x.y, x.m, x.d])} data-now={x.i === 0 ? 1 : 0} aria-label={`${x.d} ${MO[x.m - 1]} ${WEATHER[x.lvl].th}`} data-testid={`week-${x.i}`}><small>{x.i === 0 ? 'วันนี้' : WD[x.wd]}</small><PxIcon name={WEATHER[x.lvl].icon} size={30} /><b>{x.d}</b><i style={{ height: `${10 + x.lvl * 9}px`, background: WEATHER[x.lvl].color }} />{x.ev && <PxIcon name={x.ev.icon} size={16} className="ev" />}</button>)}</div>
      <p className="ftn-src">แท่งสูง = วันที่ผังหนุน ไอคอนมุม = วันพิเศษ แตะวันเพื่ออ่าน</p></section>}

    {!card && <button type="button" className="ftn-invite" onClick={() => go('tarot')} data-testid="today-draw"><span className="fan" aria-hidden="true">{[-1, 0, 1].map((i) => <img key={i} src="./sprites/tarot/back.png" alt="" style={{ rotate: `${i * 14}deg` }} />)}</span><span><b>จั่วไพ่ของวันนี้</b><small>วันละใบ ได้พลังช่วยล่ามอนถึงเที่ยงคืน</small></span></button>}

    <p className="ftn-src text-center">อากาศคือภาพแทนระดับที่สูตรดั้งเดิมคำนวณได้ แต่ละศาสตร์อาจบอกต่างกัน อ่านเพื่อคิดทบทวน ไม่ใช่คำตัดสิน</p>

    {T && <Sheet open onClose={() => setTopic(null)} title={`เรื่อง${T.label}วันนี้`}><div className="space-y-3 pb-2" data-testid="topic-sheet">{sources.map(([name, icon, rows, ww]) => { const x = rows.find((q) => q.id === topic); return <div key={name} className="px-inner p-3"><div className="flex items-center gap-2 mb-1.5"><PxIcon name={icon} size={24} /><small className="flex-1 text-slate-600">{name}{ww ? ` · ${ww.th}` : ''}</small><Sign s={signOf(x.headline)} /></div><b className="text-[17px] leading-snug block">{x.headline}</b><p className="text-sm leading-relaxed mt-1">{x.advice}</p></div> })}</div></Sheet>}
    {day && <DaySheet N={D.N} ymd={day} onClose={() => setDay(null)} />}
    {hr && <HourSheet N={D.N} h={hr} onClose={() => setHr(null)} />}
  </div>
}
