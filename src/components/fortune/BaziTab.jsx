import { useMemo, useState } from 'react'
import { Sheet } from '../ui'
import { PxIcon } from '../px'
import {
  natal, STEMS, BRANCHES, STEM_TH, STEM_PIN, BRANCH_PIN, ZODIAC, ZODIAC_ICON, EL, EL_ICON, EL_COLOR, stemEl, BRANCH_EL, GOD, GOD_TH, RATE, rate, hoursOf,
  luckPillars, yearPillar, lichun, dayIdx, pillarName, pillarsAt, branchRel, stemRel, godOf,
} from '../../lib/fortune/bazi'
import { DM_TEXT, GOD_TEXT, PALACE, EL_ADVICE, STRENGTH_TEXT, STRUCT_TEXT } from '../../lib/fortune/baziText'
import { thDT } from './TaksaTab'
import { natalReactions, eventsOf, upcomingEvents, TONE_COLOR } from '../../lib/fortune/baziReact'
import { Guide, T } from './FortuneKit'
import { BlockChart, Legend } from './FortuneChart'
import { FortuneStatus } from './FortuneStatus'
import PixelSummary from '../PixelSummary'
import ReadingTopics from './ReadingTopics'
import { baziTopics } from '../../lib/fortune/baziTopics'

const TONE_BG = { good: '#dcfce7', bad: '#fee2e2', info: '#e0e7ff' }
const TH_D = (y, m, d) => `${d} ${['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][m - 1]}`
/** one event (a day / hour / year bringing a reaction) as a coloured alert */
function EventBox({ e, small }) {
  return (
    <div className={`flex gap-2 items-start rounded-lg border-2 ${small ? 'p-1.5 text-[11px]' : 'p-2 text-xs'}`} style={{ background: TONE_BG[e.tone], borderColor: TONE_COLOR[e.tone] }} data-testid="event-box">
      <PxIcon name={e.icon} size={small ? 18 : 24} /><div><b style={{ color: TONE_COLOR[e.tone] }}>{e.title}</b><div className="text-slate-700">{e.text}</div></div>
    </div>
  )
}
const STATUS = { missing: ['ขาด', '#94a3b8'], closed: ['ปิดอยู่', '#a16207'], open: ['เปิดแล้ว', '#16a34a'], partial: ['ยังไม่ครบ', '#f59e0b'], full: ['ครบ', '#16a34a'], have: ['มี', '#16a34a'], pair: ['', ''] }
/** one reaction card: what you have (solid), what is missing (dashed ?) and when it comes */
function ReactionCard({ c, nextDay, nextYear }) {
  const st = STATUS[c.status]
  const wantB = c.kind === 'vault' ? (c.status === 'closed' ? [c.opener] : c.status === 'missing' ? [c.open] : []) : c.kind === 'star' && c.status === 'missing' ? c.slots.map((x) => x.b) : (c.missing || [])
  return (
    <div className="px-inner p-3 space-y-2" data-testid={`react-${c.kind}`}>
      <div className="flex items-center gap-2"><PxIcon name={c.icon} size={26} /><b className="text-xs flex-1">{c.title}</b>{st[0] && <span className="text-[10px] font-bold text-white rounded-full px-2 py-0.5" style={{ background: st[1] }}>{st[0]}</span>}</div>
      {c.slots.length > 0 && <div className="flex gap-1.5 flex-wrap">{c.slots.map((x, i) => (
        <div key={i} className={`rounded-md px-1.5 py-1 text-center min-w-[52px] border-2 ${x.on ? '' : 'border-dashed'}`} style={{ borderColor: x.on ? EL_COLOR[BRANCH_EL[x.b]] : '#cbd5e1', background: x.on ? EL_COLOR[BRANCH_EL[x.b]] + '1a' : '#f8fafc', opacity: x.on ? 1 : 0.75 }}>
          <div className="flex items-center justify-center gap-0.5"><Branch b={x.b} size={16} /><PxIcon name={ZODIAC_ICON[x.b]} size={16} />{!x.on && <b className="text-slate-400 text-xs">?</b>}</div>
          <div className="text-[9px] text-slate-500">{x.label}</div></div>))}</div>}
      <div className="text-xs text-slate-700">{c.text}</div>
      {wantB.length > 0 && <div className="text-[11px] text-violet-700">กิ่งนี้พบอีก: {wantB.map((b) => { const d = nextDay(b); return `${ZODIAC[b]} → วันที่ ${TH_D(d.y, d.m, d.d)} · ปี ${nextYear(b) + 543}` }).join(' | ')}</div>}
    </div>
  )
}
const GROUPS = [['vault', 'คลัง', ['vault']], ['triad', 'ประสาน', ['triad', 'season']], ['pair', 'ชง/รวม/ลงโทษ', ['punish', 'clash', 'harmony', 'harm']], ['star', 'ดาวเสริม', ['star', 'void']]]

const TZ = 7 * 3600e3
const nowParts = () => { const d = new Date(Date.now() + TZ); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours() } }
const TH_MONTH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']
const Chip = ({ lvl, small }) => <FortuneStatus level={RATE[lvl]} small={small} />
const ElChip = ({ e }) => <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white" style={{ background: EL_COLOR[e] }}><PxIcon name={EL_ICON[e]} size={14} />{EL[e]}</span>
const Stem = ({ s, size = 28 }) => <span className="font-bold leading-none" style={{ color: EL_COLOR[stemEl(s)], fontSize: size }}>{STEMS[s]}</span>
const Branch = ({ b, size = 28 }) => <span className="font-bold leading-none" style={{ color: EL_COLOR[BRANCH_EL[b]], fontSize: size }}>{BRANCHES[b]}</span>

/** why a day / hour / year scores the way it does */
function Why({ r }) {
  return (
    <ul className="space-y-1 text-xs">{r.why.map((w, i) => (
      <li key={i} className="flex gap-1.5"><span className="font-bold w-4 text-center" style={{ color: w.w > 0 ? '#16a34a' : w.w < 0 ? '#dc2626' : '#94a3b8' }}>{w.w > 0 ? '+' : w.w < 0 ? '−' : '·'}</span><span>{w.t}</span></li>))}</ul>
  )
}

/** one pillar (natal or any) against the chart */
function PillarSheet({ N, p, onClose }) {
  if (!p) return null
  const isDay = p.key === 'day', rels = N.rels.filter((r) => r.a === p.key || r.b === p.key)
  return (
    <Sheet open onClose={onClose} title={`${PALACE[p.key].th} ${p.name}`}>
      <div className="space-y-3 text-sm" data-testid="pillar-sheet">
        <div className="text-xs text-slate-500">{PALACE[p.key].text}</div>
        <div className="grid grid-cols-2 gap-2">
          <div className="px-inner p-3 text-center"><Stem s={p.s} size={40} /><div className="text-xs mt-1">{STEM_PIN[p.s]} · {STEM_TH[p.s]}</div><div className="text-[11px] text-slate-500">{isDay ? 'ดิถี (ตัวคุณ)' : `${GOD[p.god]} ${GOD_TH[p.god]}`}</div></div>
          <div className="px-inner p-3 text-center"><div className="flex justify-center items-center gap-1"><Branch b={p.b} size={40} /><PxIcon name={ZODIAC_ICON[p.b]} size={32} /></div><div className="text-xs mt-1">{BRANCH_PIN[p.b]} · ปี{ZODIAC[p.b]} · ธาตุ{EL[BRANCH_EL[p.b]]}</div></div>
        </div>
        {isDay ? <div className="px-inner p-3 text-xs">{DM_TEXT[p.s]}</div> : <div className="px-inner p-3 text-xs"><b>{GOD_TH[p.god]} ({GOD[p.god]})</b> เกี่ยวกับ{GOD_TEXT[p.god].chart} {PALACE[p.key].text}</div>}
        <div className="text-xs space-y-1">
          <div><b>ธาตุแฝงในกิ่ง:</b> {p.hidden.map((h, i) => <span key={i} className="mr-2"><Stem s={h.s} size={14} /> {GOD[h.god]}{i === 0 ? ' (หลัก)' : ''}</span>)}</div>
          <div><b>น่าอิน:</b> {p.nayin.zh} ({p.nayin.th})</div>
          <div><b>ดิถีที่กิ่งนี้:</b> {p.stage.zh} · {p.stage.th}</div>
          {p.stars.length > 0 && <div><b>ดาวเสริม:</b> {p.stars.map((s) => `${s.th} (${s.zh})`).join(' · ')}</div>}
          {p.void && <div><b>ว่าง (空亡):</b> กิ่งนี้เข้าเกณฑ์ว่างเมื่อเทียบกับเสาวัน ถ้าเรื่องของเสานี้ยังรอข้อมูลหรือคำตอบ ให้เผื่อเวลาไว้</div>}
          {rels.length > 0 && <div><b>ความสัมพันธ์:</b> {rels.map((r) => `${r.lv}${r.txt}`).join(' · ')}</div>}
        </div>
      </div>
    </Sheet>
  )
}

function chartReading(N, r, c, period) {
  const rows = baziTopics(N, r, c, eventsOf(N, c, period), period)
  const lead = rows.find(row => row.headline.startsWith('ระวัง') && row.reason?.startsWith('จุดที่เห็นในผัง'))
    ?? rows.find(row => row.reason?.startsWith('จุดที่เห็นในผัง'))
    ?? rows[0]
  return `${lead.label} — ${lead.headline} ${lead.advice}`
}

function PeriodReading({ N, r, c, period, title, testid }) {
  return <div className="px-inner space-y-2 p-3" data-testid={testid}>
    <div className="flex flex-wrap items-center gap-2 text-xs"><b className="flex-1">{title}</b><Chip lvl={r.lvl} /></div>
    <ReadingTopics rows={baziTopics(N, r, c, eventsOf(N, c, period), period)} />
  </div>
}

function PeriodEvidence({ events, r, small }) {
  return <details className="px-inner p-2">
    <PixelSummary className="text-xs font-semibold">ปฏิกิริยาและเหตุผลของคะแนน</PixelSummary>
    <div className="space-y-2 pt-2">
      {events.map((e, i) => <EventBox key={i} e={e} small={small} />)}
      <Why r={r} />
    </div>
  </details>
}

/** a day: rating, reasons and its 12 hours */
function DaySheet({ N, ymd, onClose }) {
  if (!ymd) return null
  const [y, m, d] = ymd, c = dayIdx(y, m, d), r = rate(N, c, { label: 'วัน' }), hrs = hoursOf(N, y, m, d), np = nowParts()
  const isToday = np.y === y && np.m === m && np.d === d, curH = np.h === 23 ? 12 : Math.floor((np.h + 1) / 2)
  return (
    <Sheet open onClose={onClose} title={`${d} ${TH_MONTH[m - 1]} ${y + 543}`}>
      <div className="space-y-3 text-sm" data-testid="day-sheet">
        <div className="flex items-center gap-3"><Stem s={c % 10} size={34} /><Branch b={c % 12} size={34} /><PxIcon name={ZODIAC_ICON[c % 12]} size={32} />
          <div className="flex-1 text-xs text-slate-500">วัน{EL[stemEl(c % 10)]}{STEM_TH[c % 10].slice(-4)} · {ZODIAC[c % 12]}</div></div>
        <PeriodReading N={N} r={r} c={c} period="วัน" title="คำอ่านรายวัน" testid="bazi-day-reading" />
        <PeriodEvidence events={eventsOf(N, c, 'วัน')} r={r} />
        <div className="font-semibold text-xs pt-1">ยามทั้ง 24 ชั่วโมง (ยามละ 2 ชั่วโมง · แตะเพื่อดูเหตุผล)</div>
        <div className="space-y-1">{hrs.map((h) => (
          <details key={h.h} className={`px-inner px-2 py-1.5 ${isToday && h.h === curH ? 'ring-2 ring-violet-500' : ''}`} data-testid={`hour-${h.h}`}>
            <PixelSummary className="text-xs"><span className="flex flex-wrap items-center gap-1.5">
              <span className="shrink-0 num">{h.label}</span><Stem s={h.c % 10} size={16} /><Branch b={h.c % 12} size={16} /><PxIcon name={ZODIAC_ICON[h.c % 12]} size={18} />
              <span className="flex-1 truncate text-slate-500">{GOD_TH[h.god]}</span>{eventsOf(N, h.c, 'ยาม').slice(0, 2).map((e, i) => <PxIcon key={i} name={e.icon} size={16} />)}{isToday && h.h === curH && <b className="text-violet-600 text-[10px]">ตอนนี้</b>}<Chip lvl={h.lvl} small />
            </span></PixelSummary>
            <div className="pt-1.5 space-y-2">
              <PeriodReading N={N} r={h} c={h.c} period="ยาม" title={h.label} testid="bazi-hour-reading" />
              <PeriodEvidence events={eventsOf(N, h.c, 'ยาม')} r={h} small />
              {h.late && <div className="text-[10px] text-slate-500 mt-1">หลัง 23:00 นับเป็นยามชวดของวันถัดไป (กฎวันเปลี่ยน 23:00)</div>}
            </div>
          </details>))}</div>
      </div>
    </Sheet>
  )
}

function RateSheet({ N, item, onClose }) {
  if (!item) return null
  const period = item.what || 'ปี'
  return (
    <Sheet open onClose={onClose} title={item.title}>
      <div className="space-y-3 text-sm">
        <div className="flex items-center gap-3"><Stem s={item.c % 10} size={34} /><Branch b={item.c % 12} size={34} /><PxIcon name={ZODIAC_ICON[item.c % 12]} size={32} /><div className="flex-1 text-xs text-slate-500">{item.sub}</div></div>
        <PeriodReading N={N} r={item.r} c={item.c} period={period} title={period === 'เสาโชค' ? 'คำอ่านเสาโชค' : `คำอ่านราย${period}`} testid="bazi-period-reading" />
        <PeriodEvidence events={eventsOf(N, item.c, period)} r={item.r} />
      </div>
    </Sheet>
  )
}


/* ---------- ดวงสี่เสาตอนนี้ (流): the year, month, day and hour pillars right now, each read against your natal pillars ---------- */
const NOW_KEYS = [['hour', 'เสายามนี้', 'ยาม'], ['day', 'เสาวันนี้', 'วัน'], ['month', 'เสาเดือนนี้', 'เดือน'], ['year', 'เสาปีนี้', 'ปี']]
const AREA = { year: 'ครอบครัว ผู้ใหญ่ และสังคมรอบตัว', month: 'งาน รายได้ และสภาพแวดล้อมรอบตัว', day: 'ตัวคุณเองและคนใกล้ชิด/คู่ครอง', hour: 'แผนระยะยาว ผลงาน และคนรุ่นถัดไป' }
const REL_HINT = {
  '沖': 'มีแรงขยับหรือเปลี่ยนแปลง ควรคุยให้ชัดและไม่ตัดสินใจเร็วเกินไป',
  '六合': 'ประสานกันดี ตกลงและร่วมมือได้ง่ายขึ้น',
  '半合': 'มีแรงหนุนบางส่วน ทำเรื่องที่เริ่มไว้ให้คืบได้',
  '會': 'ธาตุเดียวกันมารวมตัว เรื่องนี้จะเด่นขึ้น',
  '害': 'ระวังความเข้าใจผิดเล็ก ๆ หรือคำพูดที่ถูกตีความผิด',
  '破': 'แผนเดิมอาจต้องปรับบางส่วน เช็กรายละเอียดอีกรอบ',
  '刑': 'ระวังแรงกดดันหรือข้อผูกมัดที่รับไว้เร็วเกินไป',
  '自刑': 'ระวังคิดวนหรือกดดันตัวเองเกินจำเป็น',
  '合': 'ดึงความสนใจเข้าหากัน เหมาะกับการร่วมมือ',
}
function NowSheet({ N, cur, onClose }) {
  if (!cur) return null
  const s = cur.c % 10, b = cur.c % 12, god = godOf(N.dm, s), r = rate(N, cur.c, { label: cur.what })
  const se = stemEl(s), be = BRANCH_EL[b]
  const word = (e) => (N.fav.includes(e) ? 'ธาตุที่ช่วยคุณ' : N.unfav.includes(e) ? 'ธาตุที่ควรอ่านอย่างระวัง' : 'ธาตุกลาง ๆ สำหรับผังคุณ')
  const hits = N.pillars.map((p) => ({ p, rels: [...branchRel(b, p.b).map((x) => ({ ...x, on: 'กิ่ง', a: BRANCHES[b], z: BRANCHES[p.b] })), ...stemRel(s, p.s).map((x) => ({ ...x, on: 'ก้าน', a: STEMS[s], z: STEMS[p.s] }))] }))
  const ev = eventsOf(N, cur.c, cur.what)
  return (
    <Sheet open onClose={onClose} title={`${cur.label} ${pillarName(cur.c)}`}>
      <div className="space-y-3 text-sm" data-testid="now-sheet">
        <div className="flex items-center gap-2 text-xs"><span className="flex-1 text-slate-500">ปี{ZODIAC[b]} · {cur.sub}</span><Chip lvl={r.lvl} /></div>
        <div className="grid grid-cols-2 gap-2">
          <div className="px-inner p-2.5 text-center"><Stem s={s} size={36} /><div className="text-[11px] mt-1">{STEM_TH[s]} · {word(se)}</div><div className="text-[11px] text-slate-500">ต่อคุณคือ {GOD_TH[god]} ({GOD[god]})</div></div>
          <div className="px-inner p-2.5 text-center"><div className="flex justify-center items-center gap-1"><Branch b={b} size={36} /><PxIcon name={ZODIAC_ICON[b]} size={28} /></div><div className="text-[11px] mt-1">ธาตุ{EL[be]} · {word(be)}</div></div>
        </div>
        <div className="px-inner p-3 text-xs leading-relaxed"><b>{GOD_TH[god]} ({GOD[god]}) เข้ามาในช่วง{cur.what}นี้:</b> {GOD_TEXT[god].period}</div>
        <div>
          <div className="text-[11px] font-bold text-slate-500 mb-1">เสานี้ส่งผลกับเสาไหนของคุณ</div>
          <div className="space-y-1.5" data-testid="now-hits">{hits.map(({ p, rels }) => (
            <div key={p.key} className={`px-inner p-2 text-xs ${rels.some((x) => x.w < 0) ? 'border-l-4 !border-l-orange-400' : rels.length ? 'border-l-4 !border-l-emerald-500' : ''}`} data-testid={`now-hit-${p.key}`}>
              <div className="flex items-center gap-1.5"><b>{PALACE[p.key].th}เกิด {p.name}</b><span className="text-slate-500">· เรื่อง{AREA[p.key]}</span></div>
              {rels.length ? rels.map((x, i) => <div key={i} className="mt-0.5"><span className="font-semibold" style={{ color: x.w < 0 ? '#ea580c' : '#16a34a' }}>{x.on} {x.a} {x.t} {x.z}</span> — {REL_HINT[x.zh] || ''}</div>)
                : <div className="text-slate-400 mt-0.5">ไม่มีปฏิกิริยาโดยตรงกับเสานี้</div>}
            </div>
          ))}</div>
        </div>
        {ev.length > 0 && <div className="space-y-1.5"><div className="text-[11px] font-bold text-slate-500">เกณฑ์พิเศษที่เข้าในช่วงนี้</div>{ev.map((e, i) => <EventBox key={i} e={e} small />)}</div>}
      </div>
    </Sheet>
  )
}
function NowPillars({ N }) {
  const [sel, setSel] = useState(null)
  const P = pillarsAt(Date.now(), true)
  const list = NOW_KEYS.map(([k, label, what]) => ({ k, label, what, c: P[k], sub: { hour: 'เปลี่ยนทุก 2 ชั่วโมง', day: 'เปลี่ยนตอน 23:00', month: 'เปลี่ยนที่สารท (節)', year: 'เปลี่ยนที่ลิบชุน' }[k] }))
  return (
    <section className="px-card p-4" data-testid="bazi-now">
      <div className="flex items-center gap-2 mb-1"><PxIcon name="CalendarClock" size={22} /><b className="text-sm">ดวงสี่เสาตอนนี้ (流)</b><span className="ml-auto text-[11px] text-slate-500">แตะเสาเพื่อดูผลกับผังเกิด</span></div>
      <div className="text-[11px] text-slate-500 mb-2">ปี เดือน วัน และยามที่กำลังเดินอยู่ เทียบกับดวงสี่เสาของคุณด้านบน</div>
      <div className="grid grid-cols-4 gap-2">{list.map((x) => {
        const s = x.c % 10, b = x.c % 12, r = rate(N, x.c, { label: x.what }), hit = N.pillars.some((p) => branchRel(b, p.b).length || stemRel(s, p.s).length)
        return (
          <button key={x.k} onClick={() => setSel(x)} className="px-inner p-2 text-center relative" data-testid={`now-${x.k}`}>
            <div className="text-[10px] text-slate-500">{x.label}</div>
            <div className="text-[10px] h-4 truncate">{GOD[godOf(N.dm, s)]}</div>
            <Stem s={s} size={30} /><div className="flex justify-center"><PxIcon name={EL_ICON[stemEl(s)]} size={16} /></div>
            <Branch b={b} size={30} /><div className="flex justify-center"><PxIcon name={ZODIAC_ICON[b]} size={22} /></div>
            <div className="mt-1 flex justify-center"><Chip lvl={r.lvl} small /></div>
            {hit && <span className="absolute top-1 right-1 w-2 h-2 bg-amber-500" title="มีปฏิกิริยากับผังเกิด" />}
          </button>
        )
      })}</div>
      <NowSheet N={N} cur={sel} onClose={() => setSel(null)} />
    </section>
  )
}

/** BaZi page sections: the overview stays on top, the rest is split so the page stays short */
const BAZI_SECS = [['today', 'วันนี้', 'Sun'], ['chart', 'ผังดวง', 'ft_yinyang'], ['cal', 'ปฏิทิน', 'CalendarDays'], ['long', 'ระยะยาว', 'History']]
export default function BaziTab({ birth, onEdit }) {
  const N = useMemo(() => natal(birth), [birth])
  const np = nowParts()
  const [ym, setYm] = useState([np.y, np.m])
  const [focus, setFocus] = useState('day')
  const [sec, setSec] = useState('today'), [allUp, setAllUp] = useState(false)
  const [pil, setPil] = useState(null), [day, setDay] = useState(null), [item, setItem] = useState(null), [showEv, setShowEv] = useState(false)
  const luck = useMemo(() => luckPillars(N, birth.sex), [N, birth.sex])
  const todayC = dayIdx(np.y, np.m, np.d), todayR = rate(N, todayC, { label: 'วัน' })
  const hrsToday = useMemo(() => hoursOf(N, np.y, np.m, np.d), [N, np.y, np.m, np.d])
  const curH = np.h === 23 ? 12 : Math.floor((np.h + 1) / 2), hourNow = hrsToday[curH]
  const cal = useMemo(() => {
    const [y, m] = ym, first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), n = new Date(Date.UTC(y, m, 0)).getUTCDate()
    return { first, days: Array.from({ length: n }, (_, i) => { const c = dayIdx(y, m, i + 1); return { d: i + 1, c, r: rate(N, c), ev: eventsOf(N, c, 'วัน').find((e) => e.rank >= 5) } }) }
  }, [N, ym])
  const lichunNow = Date.now() >= lichun(np.y) ? np.y : np.y - 1
  const years = [lichunNow, lichunNow + 1].map((y) => ({ y, c: yearPillar(y), r: rate(N, yearPillar(y), { label: 'ปี' }), from: lichun(y), to: lichun(y + 1) }))
  const yearItem = (x) => ({ title: `ปี ${pillarName(x.c)} (${x.y + 543})`, c: x.c, r: x.r, what: 'ปี', sub: `${thDT(x.from)} – ${thDT(x.to)}` })
  const hourItem = (h) => ({ title: `${h.label} · ยาม${ZODIAC[h.c % 12]}`, c: h.c, r: h, what: 'ยาม', sub: `เสายาม ${pillarName(h.c)}${h.late ? ' · นับเป็นวันถัดไป' : ''}` })
  const currentYear = years[0]
  const monthC = pillarsAt(Date.now(), true).month, monthR = rate(N, monthC, { label: 'เดือน' })
  const monthItem = { title: `เดือน ${pillarName(monthC)} · ${TH_MONTH[np.m - 1]}`, c: monthC, r: monthR, what: 'เดือน', sub: 'เดือนปาจื้อเปลี่ยนที่สารท (節) ราววันที่ 4–8 ของเดือนสากล' }
  const overview = {
    day: { c: todayC, r: todayR, period: 'วัน', title: `วันนี้ · ${TH_D(np.y, np.m, np.d)}`, open: () => setDay([np.y, np.m, np.d]), more: 'ดูปฏิกิริยาและยามของวันนี้' },
    year: { c: currentYear.c, r: currentYear.r, period: 'ปี', title: `ปีนี้ · พ.ศ. ${currentYear.y + 543}`, open: () => setItem(yearItem(currentYear)), more: 'ดูปฏิกิริยาและช่วงวันที่ของปีนี้' },
    month: { c: monthC, r: monthR, period: 'เดือน', title: `เดือนนี้ · ${pillarName(monthC)}`, open: () => setItem(monthItem), more: 'ดูปฏิกิริยาของเดือนนี้' },
    hour: { c: hourNow.c, r: hourNow, period: 'ยาม', title: `ยามนี้ · ${hourNow.label}`, open: () => setItem(hourItem(hourNow)), more: 'ดูปฏิกิริยาของยามนี้' },
  }[focus]
  const curLuck = luck?.list.find((l) => l.from <= Date.now() && Date.now() < l.to)
  const reacts = useMemo(() => natalReactions(N), [N])
  const [grp, setGrp] = useState('vault')
  const todayEv = eventsOf(N, todayC, 'วัน')
  const upcoming = useMemo(() => upcomingEvents(N, dayIdx, Date.now(), 30), [N])
  const nextDay = (b) => { const k = ((b - (todayC % 12)) % 12 + 12) % 12, d = new Date(Date.UTC(np.y, np.m - 1, np.d + k)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() } }
  const nextYear = (b) => lichunNow + ((b - (yearPillar(lichunNow) % 12)) % 12 + 12) % 12
  const yearBars = Array.from({ length: 12 }, (_, i) => { const y = lichunNow + i, c = yearPillar(y), r = rate(N, c, { label: 'ปี' }); return { y, c, r, from: lichun(y), to: lichun(y + 1) } })
  const shiftM = (k) => setYm(([y, m]) => { const t = (y * 12 + m - 1) + k; return [Math.floor(t / 12), (t % 12) + 1] })
  const order = ['hour', 'day', 'month', 'year'] // traditional right-to-left reading: year on the right
  return (
    <div className="space-y-4" data-testid="bazi-tab">
      <section className="px-card p-3 space-y-2" data-testid="bazi-overview">
        <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="ช่วงคำอ่านปาจื้อ">
          {[['hour', 'ยามนี้', hourNow], ['day', 'วันนี้', todayR], ['month', 'เดือนนี้', monthR], ['year', 'ปีนี้', currentYear.r]].map(([id, label, r]) => (
            <button key={id} type="button" onClick={() => setFocus(id)} aria-pressed={id === focus} data-testid={`bazi-focus-${id}`} className={`px-tab !px-1 justify-center flex-col !gap-0.5 ${id === focus ? 'on' : ''}`}>
              <span className="text-xs">{label}</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold" data-testid={`bazi-focus-lvl-${id}`}><span className="w-2.5 h-2.5 shrink-0" style={{ background: RATE[r.lvl].color, boxShadow: '0 0 0 1px #fff' }} />{RATE[r.lvl].th}</span>
            </button>
          ))}
        </div>
        <PeriodReading N={N} {...overview} testid="bazi-overview-reading" />
        <button type="button" className="px-more" onClick={overview.open}>{overview.more}</button>
      </section>
      <div className="grid grid-cols-4 gap-1" role="tablist" data-testid="bazi-sections">{BAZI_SECS.map(([id, label, ic]) => (
        <button key={id} type="button" role="tab" aria-selected={sec === id} onClick={() => setSec(id)} className={`px-tab !px-1 justify-center flex-col !gap-0.5 text-[11px] ${sec === id ? 'on' : ''}`} data-testid={`bazi-sec-${id}`}><PxIcon name={ic} size={18} />{label}</button>
      ))}</div>
      {sec === 'today' && <>
      <section className="px-card p-3 space-y-2" data-testid="bazi-alert">
        <div className="flex items-center gap-2"><PxIcon name="ev_alert" size={22} /><b className="text-sm flex-1">แจ้งเตือนวันนี้</b><Guide which="bazi" /></div>
        {todayEv.length ? todayEv.map((e, i) => <EventBox key={i} e={e} />) : <div className="text-xs text-slate-500">วันนี้ไม่พบปฏิกิริยาพิเศษในผัง ดูคำอ่านวันนี้ด้านบนเพื่อดูว่าควรโฟกัสเรื่องไหน</div>}
      </section>
      </>}
      {sec === 'chart' && <>
      <section className="px-card p-4" data-testid="bazi-chart">
        <div className="flex items-center gap-2 mb-3"><PxIcon name="ft_yinyang" size={22} /><b className="text-sm">ดวงสี่เสา</b><span className="ml-auto text-[11px] text-slate-500">แตะเสาเพื่อดูคำอธิบาย</span></div>
        <div className="grid grid-cols-4 gap-2">{order.map((k) => { const p = N.pillars.find((x) => x.key === k); return p ? (
          <button key={k} onClick={() => setPil(p)} className={`px-inner p-2 text-center ${k === 'day' ? 'ring-2 ring-amber-400' : ''}`} data-testid={`pillar-${k}`}>
            <div className="text-[10px] text-slate-500">{PALACE[k].th}</div>
            <div className="text-[10px] h-4 truncate">{k === 'day' ? 'ดิถี' : GOD[p.god]}</div>
            <Stem s={p.s} size={30} /><div className="flex justify-center"><PxIcon name={EL_ICON[stemEl(p.s)]} size={16} /></div>
            <Branch b={p.b} size={30} /><div className="flex justify-center"><PxIcon name={ZODIAC_ICON[p.b]} size={22} /></div>
            <div className="text-[9px] text-slate-500 leading-tight mt-1">{p.hidden.map((h) => STEMS[h.s]).join(' ')}</div>
          </button>) : <div key={k} className="px-inner p-2 text-center text-[10px] text-slate-400 grid place-items-center">ไม่ทราบเวลาเกิด<button className="px-more" onClick={onEdit}>ใส่เวลา</button></div> })}</div>
        <div className="text-[11px] text-slate-500 mt-2">เกิด {thDT(N.ms, N.known)} · ปีเปลี่ยนที่ลิบชุน เดือนเปลี่ยนที่สารท 節 วันเปลี่ยน 23:00 ตามเวลาไทย</div>
      </section>

      <NowPillars N={N} />
      <section className="px-card p-4 space-y-3" data-testid="bazi-read">
        <div className="flex items-center gap-2"><Stem s={N.dm} size={30} /><b className="text-sm">ดิถีของคุณ: {STEMS[N.dm]} {STEM_TH[N.dm]}</b></div>
        <div className="text-sm leading-relaxed whitespace-pre-line">{DM_TEXT[N.dm]} ดิถีคือธาตุที่ปาจื้อใช้แทนคุณในผัง</div>
        <div className="px-inner p-3 text-xs space-y-1">
          <div className="flex items-center gap-2"><b>กำลัง<T k="ดิถี" />:</b> {N.strength === 'strong' ? 'แข็ง' : N.strength === 'weak' ? 'อ่อน' : 'ค่อนข้างกลาง'} <span className="text-slate-400">(คะแนนตามสูตร {N.score})</span><button className="px-more ml-auto" onClick={() => setShowEv(!showEv)}>{showEv ? 'ซ่อนเหตุผล' : 'ดูเหตุผล'}</button></div>
          <div>{STRENGTH_TEXT[N.strength]}</div>
          {showEv && <ul className="list-disc pl-4 text-slate-600">{N.ev.map((e, i) => <li key={i}>{e}</li>)}</ul>}
        </div>
        <div className="space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5"><b><T k="ธาตุที่ช่วย">ธาตุที่ช่วยคุณ</T>:</b>{N.fav.map((e) => <ElChip key={e} e={e} />)}</div>
          <div className="flex flex-wrap items-center gap-1.5"><b>ธาตุที่ควรอ่านอย่างระวัง:</b>{N.unfav.map((e) => <ElChip key={e} e={e} />)}</div>
          {N.cold && <div className="text-slate-500">เกิดช่วงฤดูหนาว สูตรจึงนับไฟเป็นธาตุช่วยปรับสมดุล</div>}{N.hot && <div className="text-slate-500">เกิดช่วงฤดูร้อน สูตรจึงนับน้ำเป็นธาตุช่วยปรับสมดุล</div>}
        </div>
        <div className="grid gap-1.5">{N.fav.map((e) => (
          <div key={e} className="px-inner p-2 text-[11px] flex gap-2"><PxIcon name={EL_ICON[e]} size={20} /><div><b>เสริมธาตุ{EL[e]}:</b> สี{EL_ADVICE[e].color} · ทิศ{EL_ADVICE[e].dir} · งาน{EL_ADVICE[e].work}<div className="text-slate-500">{EL_ADVICE[e].act}</div></div></div>))}</div>
        <div className="text-xs"><b>โครงสร้างดวง:</b> {STRUCT_TEXT[N.structure]}</div>
        <div className="flex gap-1 items-end h-16">{N.count.map((v, e) => (
          <div key={e} className="flex-1 flex flex-col items-center gap-0.5"><div className="w-full rounded-t" style={{ height: `${Math.max(4, v * 9)}px`, background: EL_COLOR[e] }} /><PxIcon name={EL_ICON[e]} size={16} /><span className="text-[9px] text-slate-500">{EL[e]} {v}</span></div>))}</div>
        {(N.rels.length > 0 || N.groups.length > 0) && <div className="text-xs"><b>ความสัมพันธ์ในดวง:</b> {[...N.groups, ...N.rels.map((r) => `${r.lv}${r.txt}`)].join(' · ')}</div>}
      </section>

      <section className="px-card p-4 space-y-3" data-testid="bazi-react">
        <div className="flex items-center gap-2"><PxIcon name="ev_triad" size={22} /><b className="text-sm">ปฏิกิริยาในดวง</b><span className="ml-auto text-[11px] text-slate-500">ช่องประ = ยังไม่พบในผัง</span></div>
        <div className="text-[11px] text-slate-600"><T k="คลัง" /> · <T k="สามประสาน" /> · <T k="รวมทิศ" /> · <T k="ชง" /> · <T k="ลงโทษ" /> · <T k="หกประสาน" /> · <T k="ว่าง" /> (แตะคำเพื่อดูความหมาย)</div>
        <div className="flex gap-1 overflow-x-auto">{GROUPS.map(([k, t, kinds]) => { const n = reacts.filter((c) => kinds.includes(c.kind)).length; return <button key={k} onClick={() => setGrp(k)} className={`px-btn text-xs shrink-0 ${grp === k ? '' : 'opacity-50'}`} data-testid={`react-tab-${k}`}>{t} {n}</button> })}</div>
        <div className="space-y-2">{reacts.filter((c) => GROUPS.find((g) => g[0] === grp)[2].includes(c.kind)).map((c, i) => <ReactionCard key={i} c={c} nextDay={nextDay} nextYear={nextYear} />)}
          {!reacts.some((c) => GROUPS.find((g) => g[0] === grp)[2].includes(c.kind)) && <div className="text-xs text-slate-500">ไม่มีในดวงเดิม</div>}</div>
      </section>

      </>}
      {sec === 'today' && <>
      <section className="px-card p-4 space-y-2" data-testid="bazi-upcoming">
        <div className="flex items-center gap-2"><PxIcon name="ev_alert" size={20} /><b className="text-sm">เหตุการณ์ 30 วันข้างหน้า</b></div>
        {upcoming.length ? upcoming.slice(0, allUp ? 30 : 7).map((u) => (
          <button key={u.i} onClick={() => setDay([u.y, u.m, u.d])} className="w-full text-left flex gap-2 items-start border-b border-slate-100 pb-1.5">
            <div className="w-14 shrink-0 text-xs font-bold">{u.i === 0 ? 'วันนี้' : u.i === 1 ? 'พรุ่งนี้' : TH_D(u.y, u.m, u.d)}</div>
            <div className="flex-1 flex flex-wrap gap-1">{u.ev.map((e, j) => <span key={j} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: TONE_BG[e.tone], color: TONE_COLOR[e.tone] }}><PxIcon name={e.icon} size={14} />{e.title}</span>)}</div>
          </button>)) : <div className="text-xs text-slate-500">ช่วงนี้ไม่มีเหตุการณ์ใหญ่</div>}
        {upcoming.length > 7 && !allUp && <button type="button" className="px-more" onClick={() => setAllUp(true)} data-testid="bazi-upcoming-all">ดูทั้ง 30 วัน ({upcoming.length} วันที่มีเหตุการณ์)</button>}
      </section>

      </>}
      {sec === 'long' && <>
      <section className="px-card p-4 space-y-2" data-testid="bazi-chart-years">
        <div className="flex items-center gap-2"><PxIcon name="ev_chart" size={20} /><b className="text-sm">กราฟดวงรายปี 12 ปีข้างหน้า</b></div>
        <BlockChart testid="bazi-c12" levels={RATE} items={yearBars.map((x, i) => ({ v: x.r.score, lvl: x.r.lvl, title: `ปี ${pillarName(x.c)} (${x.y + 543})`, sub: `ปี${ZODIAC[x.c % 12]} · ${thDT(lichun(x.y), false)} – ${thDT(lichun(x.y + 1), false)}`, text: chartReading(N, x.r, x.c, 'ปี'), icon: ZODIAC_ICON[x.c % 12], bottom: String(x.y + 543), now: i === 0, onOpen: () => setItem(yearItem(x)) }))} />
        <Legend levels={RATE.map((r) => ({ ...r }))} />
      </section>

      </>}
      {sec === 'today' && <>
      <section className="px-card p-4 space-y-2" data-testid="bazi-today">
        <div className="flex items-center gap-2"><PxIcon name="Sun" size={20} /><b className="text-sm">กราฟยามวันนี้</b></div>
        <div className="text-[11px] text-slate-500">ยามทั้งวัน (แตะหรือลากนิ้วเพื่อดูแต่ละยาม)</div>
        <BlockChart compact testid="bazi-chours" levels={RATE} items={hrsToday.map((h) => ({ v: h.score, lvl: h.lvl, title: `${h.label} · ยาม${ZODIAC[h.c % 12]}`, sub: `เสายาม ${pillarName(h.c)}${h.late ? ' (นับเป็นวันถัดไป)' : ''}`, text: chartReading(N, h, h.c, 'ยาม'), icon: ZODIAC_ICON[h.c % 12], bottom: h.late ? '23' : h.label.slice(0, 2), now: h.h === curH, onOpen: () => setItem(hourItem(h)) }))} />
      </section>

      </>}
      {sec === 'cal' && <>
      <section className="px-card p-4" data-testid="bazi-cal">
        <div className="flex items-center gap-2 mb-2"><PxIcon name="CalendarDays" size={20} />
          <button className="px-btn px-2 text-xs" onClick={() => shiftM(-1)}>◀</button><b className="text-sm flex-1 text-center">{TH_MONTH[ym[1] - 1]} {ym[0] + 543}</b><button className="px-btn px-2 text-xs" onClick={() => shiftM(1)}>▶</button></div>
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-500 mb-1">{['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map((w) => <div key={w}>{w}</div>)}</div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: cal.first }, (_, i) => <div key={'e' + i} />)}
          {cal.days.map((x) => { const today = ym[0] === np.y && ym[1] === np.m && x.d === np.d; return (
            <button key={x.d} onClick={() => setDay([ym[0], ym[1], x.d])} className="relative rounded-md p-0.5 text-center border-2" style={{ background: RATE[x.r.lvl].color + '26', borderColor: today ? '#0f172a' : RATE[x.r.lvl].color + '66' }} data-testid={`cal-${x.d}`}>
              <div className="text-[10px] font-bold leading-tight">{x.d}</div>
              <div className="flex justify-center items-center gap-px leading-none"><Stem s={x.c % 10} size={11} /><Branch b={x.c % 12} size={11} /></div>
              <div className="flex justify-center"><PxIcon name={ZODIAC_ICON[x.c % 12]} size={16} /></div>
              {x.ev && <div className="absolute -top-1.5 -right-1.5"><PxIcon name={x.ev.icon} size={16} /></div>}
            </button>) })}
        </div>
        <div className="flex flex-wrap gap-2 mt-2 text-[10px]">{RATE.map((r, i) => <span key={i} className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm" style={{ background: r.color }} />{r.th}</span>)}<span className="flex items-center gap-1"><PxIcon name="ev_triad" size={12} />ไอคอนมุม = เหตุการณ์พิเศษ</span><span className="text-slate-500">· แตะวันเพื่อดูเหตุผลและยามทั้ง 24 ชม.</span></div>
      </section>

      </>}
      {sec === 'long' && <>
      <section className="px-card p-4 space-y-2" data-testid="bazi-years">
        <div className="flex items-center gap-2"><PxIcon name="Star" size={20} /><b className="text-sm">ปีนี้และปีหน้า (เปลี่ยนปีที่ลิบชุน)</b></div>
        {years.map((x) => (
          <button key={x.y} onClick={() => setItem(yearItem(x))} className="w-full px-inner p-2 flex items-center gap-2 text-left text-xs">
            <Stem s={x.c % 10} size={22} /><Branch b={x.c % 12} size={22} /><PxIcon name={ZODIAC_ICON[x.c % 12]} size={24} /><span className="flex-1">พ.ศ. {x.y + 543} ปี{ZODIAC[x.c % 12]} · {GOD_TH[x.r.god]}<div className="text-slate-500">เริ่ม {thDT(x.from)}</div></span><Chip lvl={x.r.lvl} />
          </button>))}
      </section>

      <section className="px-card p-4 space-y-2" data-testid="bazi-luck">
        <div className="flex items-center gap-2"><PxIcon name="History" size={20} /><b className="text-sm"><T k="เสาโชค">เสาโชค 10 ปี (大運)</T></b></div>
        {!luck ? <div className="text-xs text-slate-500">{!N.known ? 'ต้องทราบเวลาเกิดจึงคำนวณอายุเริ่มเสาโชคได้' : 'ใส่เพศในข้อมูลเกิดเพื่อหาทิศเดินเสาโชค (ตามสูตรดั้งเดิม)'} <button className="px-more" onClick={onEdit}>แก้ข้อมูลเกิด</button></div> : <>
          <div className="text-[11px] text-slate-500">เดิน{luck.fwd ? 'หน้า' : 'ถอยหลัง'} · เริ่มเสาแรกอายุ {luck.start.y} ปี {luck.start.m} เดือน {luck.start.d} วัน ({thDT(luck.start.ms, false)})</div>
          <BlockChart testid="bazi-cluck" levels={RATE} items={luck.list.map((l) => ({ v: l.score, lvl: l.lvl, title: `เสาโชค ${pillarName(l.c)} อายุ ${l.age}–${l.age + 10}`, sub: `${thDT(l.from, false)} – ${thDT(l.to, false)}`, text: chartReading(N, l, l.c, 'เสาโชค'), icon: ZODIAC_ICON[l.c % 12], bottom: `อายุ ${l.age}`, now: l === curLuck, onOpen: () => setItem({ title: `เสาโชค ${pillarName(l.c)} อายุ ${l.age}–${l.age + 10}`, c: l.c, r: l, what: 'เสาโชค', sub: `${thDT(l.from, false)} – ${thDT(l.to, false)}` }) }))} />
          <div className="flex gap-1.5 overflow-x-auto pb-1" data-testid="bazi-luck-cards">{luck.list.map((l) => (
            <button key={l.k} onClick={() => setItem({ title: `เสาโชค ${pillarName(l.c)} อายุ ${l.age}–${l.age + 10}`, c: l.c, r: l, what: 'เสาโชค', sub: `${thDT(l.from, false)} – ${thDT(l.to, false)}` })} className={`px-inner p-1.5 text-center shrink-0 w-14 ${l === curLuck ? 'ring-2 ring-violet-500' : ''}`}>
              <div className="text-[9px] text-slate-500">{l.age}+</div><Stem s={l.c % 10} size={20} /><br /><Branch b={l.c % 12} size={20} /><div className="mt-0.5"><Chip lvl={l.lvl} small /></div>
            </button>))}</div>
        </>}
      </section>

      </>}
      <PillarSheet N={N} p={pil} onClose={() => setPil(null)} />
      <DaySheet N={N} ymd={day} onClose={() => setDay(null)} />
      <RateSheet N={N} item={item} onClose={() => setItem(null)} />
    </div>
  )
}
