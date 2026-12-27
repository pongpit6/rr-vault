import { En } from './EnTitle'
import { Help } from './IconChips'
/* "พลังมาจากไหน": party power and one fight's win chance, split by source (power.js, the central balance engine) */
import { useState } from 'react'
import { Sheet } from './ui'
import { winParts, nightPower, WIN_MIN, WIN_MAX, SOFT_FULL, SOFT_REST, SHADOW_CAP, PTS_FULL, PTS_REST } from '../lib/power'
import { MON_BY_ID, MAP_BY_ID, monPower } from '../lib/farmData'
import { nmStar, nmChance, nmLaw } from '../lib/nightmare'
import { NIGHT } from '../lib/timeOfDay'
import { ARCH, MON_ARCH, MON_ABILITY, MON_STATS, MON_COUNTER, STANCE_BY_ID, STANCES, RESEARCH_KILLS, STANCE_RIGHT, STANCE_WRONG, STATS, STAT_TH, GROWTH, PT_MAX, PT_VALUE, ptsOf, memberStats } from '../lib/combatStats'

export const POWER_PCT = [
  ['econ', 'ระบบเสริม: โรงฝึก สกิลขั้นสูง Academy รูน ฝึกเงา ฝึกสัตว์เลี้ยง · รวมไม่เกิน +15%'],
  ['card', 'การ์ดสะสมและไพ่ยิปซีวันนี้'],
  ['blade', 'สกิลคมดาบวินัย (ฮีโร่)'],
  ['arcane', 'สกิลพลังเวท (ไพร์)'],
  ['paid', 'วันนี้จ่ายหนี้แล้ว'],
  ['relic', 'ของติดตัว: ดาบล่าสัตว์'],
  ['enh', 'ตีบวกอาวุธ (ตราชีวิต)'],
  ['shadow', 'ทหารเงา สัตว์เลี้ยง ร่างคู่ขนาน และสถานะชีวิต'],
  ['eq', 'ชุดอุปกรณ์และพิพิธภัณฑ์'],
  ['stance', 'ท่าทีทีม'],
]
const WIN_PTS = [
  ['econ', 'ระบบเสริม: โรงฝึก สกิลขั้นสูง Academy วิจัย รูน ฝึกเงา ฝึกสัตว์เลี้ยง · กับมอนทุกตัวไม่เกิน +5 เฉพาะประเภทไม่เกิน +5'],
  ['relic', 'ของติดตัว: โล่ไม้โอ๊ก'],
  ['enh', 'ตีบวกเกราะ (ตราชีวิต)'],
  ['shadow', 'ทหารเงา สัตว์เลี้ยง ร่างคู่ขนาน และสถานะชีวิต'],
  ['eq', 'ออปชันชุดอุปกรณ์'],
  ['boss', 'ทหารเงาสายปราบบอส (หัวหน้า/บอสเท่านั้น)'],
  ['match', 'ค่าสถานะต่อสู้ของทีม แก้ทางมอนตัวนี้'],
  ['stance', 'ท่าทีทีม (รับมือความสามารถหัวหน้า/บอส)'],
]
const pct = (x) => `${Math.round(x * 1000) / 10}%`
const Row = ({ label, v, unit = '', strong = false, muted = false }) => (
  <div className={`flex justify-between gap-3 text-xs py-0.5 ${muted ? 'text-slate-400' : ''} ${strong ? 'font-bold border-t border-slate-200 mt-1 pt-1' : ''}`}>
    <span>{label}</span><span className="num shrink-0">{v}{unit}</span>
  </div>
)

export function PowerSheet({ rpg, mon: mon0, open, onClose }) {
  const parts = rpg.powerInfo
  const [night, setNight] = useState(false)
  const mon = mon0 || MON_BY_ID.slime_g
  const nightmare = nmStar(rpg.farm, MAP_BY_ID[rpg.farm.map], rpg.level)
  const w = winParts(night ? nightPower(rpg.power) : rpg.power, mon, rpg.relicFx || {})
  return (
    <Sheet open={open} onClose={onClose} title="Power Breakdown · พลังมาจากไหน">
      <div className="space-y-4" data-testid="power-sheet">
        <section>
          <div className="text-sm font-bold mb-1">Team Power {rpg.power.toLocaleString()}</div>
          <div className="text-[11px] text-slate-500 mb-1">พลังพื้นฐาน × (1 + โบนัส % รวม)</div>
          <Row label="เลเวลทีม" v={Math.round(parts.base.level)} />
          <Row label="ตราชีวิต (10 ต่อระดับ)" v={parts.base.gear} />
          <Row label="สมาชิกที่เข้าร่วม (6 ต่อคน)" v={parts.base.members} />
          <Row label="พลังพื้นฐาน" v={Math.round(parts.flat)} strong />
          <div className="mt-2" />
          {POWER_PCT.map(([k, label]) => <Row key={k} label={label} v={`${parts.pctBy[k] < 0 ? '' : '+'}${Math.round((parts.pctBy[k] || 0) * 10) / 10}`} unit="%" muted={!parts.pctBy[k]} />)}
          <Row label="โบนัสรวม" v={`+${Math.round((parts.pctRaw ?? parts.pct) * 10) / 10}`} unit="%" strong />
          {parts.pctRaw > parts.pct && <Row label={`ใช้จริงหลังคิดเพดาน (ถึง ${SOFT_FULL}% นับเต็ม ส่วนที่เกินนับ ${SOFT_REST * 100}% · ทหารเงาและสัตว์เลี้ยงบวกแยก สูงสุด ${SHADOW_CAP}%)`} v={`+${Math.round(parts.pct * 10) / 10}`} unit="%" strong />}
          <Row label={`พลังทีม = ${Math.round(parts.flat)} × ${(1 + parts.pct / 100).toFixed(2)}`} v={parts.power.toLocaleString()} strong />
        </section>
        <section>
          <div className="flex items-center justify-between mb-1">
            <div className="text-sm font-bold">Win Chance <small className="font-semibold">{mon.name}</small></div>
            <button className={`text-[11px] px-2 py-0.5 border ${night ? 'bg-slate-900 text-white' : ''}`} onClick={() => setNight((x) => !x)} data-testid="power-night">กลางคืน</button>
          </div>
          <div className="text-[11px] text-slate-500 mb-1">50% + (พลังเรา − พลังมอน) ÷ (2 × พลังมอน) + แต้มโอกาสชนะ · ต่ำสุด {pct(WIN_MIN)} สูงสุด {pct(WIN_MAX)}</div>
          <Row label={`พลังเรา${night ? ' (กลางคืน ÷1.1)' : ''}${w.mastery ? ` (ความชำนาญ +${w.mastery}%)` : ''}`} v={Math.round(w.power).toLocaleString()} />
          <Row label={`พลังมอน${w.weaken ? ` (การ์ดทำให้อ่อนลง −${w.weaken}%)` : ''}`} v={Math.round(w.mp).toLocaleString()} />
          <Row label="จากส่วนต่างพลัง" v={`${w.gap >= 0 ? '+' : ''}${Math.round(w.gap * 1000) / 10}`} unit=" แต้ม" />
          {WIN_PTS.map(([k, label]) => <Row key={k} label={label} v={`${w.ptsBy[k] < 0 ? '' : '+'}${w.ptsBy[k] ?? 0}`} unit=" แต้ม" muted={!w.ptsBy[k]} />)}
          {w.ptsRaw > PTS_FULL && <Row label={`แต้มรวม ${w.ptsRaw} → ใช้จริง (${PTS_FULL} แต้มแรกนับเต็ม ส่วนที่เกินนับ ${PTS_REST * 100}%)`} v={`+${Math.round(w.pts * 10) / 10}`} unit=" แต้ม" />}
          {nightmare && <div className="text-[12px] text-violet-700 font-bold" data-testid="power-nm">นี่คือแผนที่ปกติ · ในฝันร้าย {nightmare}★ ตัวนี้เหลือ {pct(nmChance(night ? nightPower(rpg.power) : rpg.power, mon, rpg.relicFx || {}, nightmare, MAP_BY_ID[rpg.farm.map]?.tier, nmLaw(nightmare, MAP_BY_ID[rpg.farm.map])))}</div>}
          <Row label="รวมก่อนจำกัด" v={pct(w.raw)} strong />
          <Row label="โอกาสชนะจริง" v={pct(w.chance)} strong />
          <div className="text-[11px] text-slate-500 mt-1">ยังไม่รวมสกิลที่ช่วยพลิกผล (ฟื้นคืนชีพ พร อุกกาบาต ยา) ซึ่งทำงานตอนกำลังจะแพ้หรือเจอหัวหน้า/บอส</div>
        </section>
      </div>
    </Sheet>
  )
}

const STAT_HELP = { str: 'ตีแรง · ได้เปรียบมอนเกราะบาง', vit: 'อึด · กันมอนที่ตีแรง', int: 'เวท · ได้เปรียบมอนต้านเวทต่ำ', dex: 'คล่อง · ตามทันมอนที่เร็ว', luk: 'โชค (ยังไม่มีผลกับการแก้ทาง)', wis: 'จิตใจ · กันมอนสายเวท' }
const MEMBER_TH = { knight: 'ฮีโร่', healer: 'ลูน่า', mage: 'ไพร์', ranger: 'ฟิน' }
/** สมาชิก → ค่าสถานะต่อสู้: role growth + manual points (1 per 2 levels, max 10 per stat), free reset once a week */
export function StatPointsCard({ rpg, setFarm, weekKey }) {
  const [who, setWho] = useState('knight')
  const members = (rpg.party || []).filter((p) => p.joined || p.id === 'knight')
  const m = members.find((x) => x.id === who) || members[0]
  if (!m) return null
  const all = rpg.farm.statPts || {}, mine = all[m.id] || {}
  const lv = m.lv || 1, total = ptsOf(lv), used = STATS.reduce((t, k) => t + Math.min(PT_MAX, mine[k] || 0), 0), left = Math.max(0, total - used)
  const st = memberStats(m.id, lv, mine), roleOnly = memberStats(m.id, lv)
  const wk = weekKey(), canReset = rpg.farm.statReset !== wk
  const put = (pts) => setFarm({ statPts: { ...all, [m.id]: pts } })
  const add = (k) => { if (left > 0 && (mine[k] || 0) < PT_MAX) put({ ...mine, [k]: (mine[k] || 0) + 1 }) }
  const auto = () => { const g = GROWTH[m.id], order = [...STATS].sort((a, b) => g[b] - g[a]); const p = { ...mine }; let l = left; for (const k of order) { const room = PT_MAX - (p[k] || 0), n = Math.min(room, l); if (n > 0) { p[k] = (p[k] || 0) + n; l -= n } } put(p) }
  const reset = () => { if (!canReset || !used) return; setFarm({ statPts: { ...all, [m.id]: {} }, statReset: wk }) }
  const party = rpg.relicFx?.pstats
  return (
    <section className="px-card p-3" data-testid="stat-card">
      <div className="text-sm font-bold"><En t="Battle Stats" th="ค่าสถานะต่อสู้" /></div>
      <Help className="mb-2" label="ค่าสถานะคืออะไร" testid="stat-how"><div className="text-[11px] text-slate-500 mt-1">โตตามบทบาททุกเลเวล และได้แต้มลงเอง 1 แต้มทุก 2 เลเวล (แต้มละ +{PT_VALUE} ค่าละไม่เกิน {PT_MAX} แต้ม) แยกจากแต้มสกิล · ทีมที่ค่าตรงจุดอ่อนมอนได้เปรียบ (ดูได้ที่ “พลังทีม” ในฉากล่า)</div></Help>
      <div className="flex gap-1 mb-2 flex-wrap">
        {members.map((x) => <button key={x.id} onClick={() => setWho(x.id)} className={`px-btn px-2 py-1 text-xs ${x.id === m.id ? 'ring-2 ring-slate-900' : 'opacity-60'}`} data-testid={`stat-who-${x.id}`}>{MEMBER_TH[x.id]} Lv{x.lv || 1}</button>)}
      </div>
      <div className="flex justify-center mb-1">
        <RadarChart labels={STATS.map((k) => k.toUpperCase())} values={STATS.map((k) => st[k])} sub={STATS.map((k) => Math.round(st[k]))} info={STATS.map((k) => `${STAT_TH[k]} · บทบาท ${Math.round(roleOnly[k])}${st[k] > roleOnly[k] ? ` + ลงเอง ${Math.round(st[k] - roleOnly[k])}` : ''} · ${STAT_HELP[k]}`)} max={Math.max(10, Math.ceil(Math.max(...STATS.map((k) => st[k])) / 10) * 10)} size={190} testid="member-radar" />
      </div>
      <div className="text-xs mb-1">แต้มคงเหลือ <b data-testid="stat-left">{left}</b> / {total}</div>
      <div className="space-y-1">
        {STATS.map((k) => (
          <div key={k} className="flex items-center gap-2 text-xs">
            <span className="w-20 shrink-0">{STAT_TH[k]}</span>
            <span className="num w-12 text-right">{Math.round(st[k])}</span>
            <span className="text-[10px] text-slate-400 w-14">{st[k] > roleOnly[k] ? `+${Math.round((st[k] - roleOnly[k]) * 10) / 10} ลงเอง` : ''}</span>
            <span className="flex-1 text-[10px] text-slate-500 truncate">{STAT_HELP[k]}</span>
            <button className="px-btn px-2 py-0.5 disabled:opacity-30" disabled={!left || (mine[k] || 0) >= PT_MAX} onClick={() => add(k)} data-testid={`stat-add-${k}`}>+</button>
          </div>
        ))}
      </div>
      <div className="flex gap-2 mt-2">
        <button className="px-btn px-2 py-1 text-xs disabled:opacity-30" disabled={!left} onClick={auto} data-testid="stat-auto">ลงแต้มอัตโนมัติตามบทบาท</button>
        <button className="px-btn px-2 py-1 text-xs disabled:opacity-30" disabled={!canReset || !used} onClick={reset} data-testid="stat-reset">{canReset ? 'รีเซ็ตแต้มคนนี้ (ฟรีสัปดาห์ละครั้ง)' : 'รีเซ็ตแล้วสัปดาห์นี้'}</button>
      </div>
      {party && <div className="flex flex-wrap items-center gap-1 text-[11px] mt-2" data-testid="party-stat-total"><span className="opacity-70">ทั้งทีม</span>{STATS.map((k) => <span key={k} className="lq-chip">{STAT_TH[k]} <b className="num">{Math.round(party[k])}</b></span>)}</div>}
    </section>
  )
}

/** ท่าทีทีม: one tap to change how the idle party fights */
export function StanceBar({ rpg }) {
  const cur = rpg.farm.stance || 'balanced'
  return (
    <div className="mb-2" data-testid="stance-bar">
      <div className="text-[11px] font-bold mb-1">ท่าทีทีม</div>
      <div className="flex flex-wrap gap-1.5">
        {STANCES.map((s) => <button key={s.id} onClick={() => rpg.setFarm({ stance: s.id })} className={`px-tab ${cur === s.id ? 'on' : ''}`} title={s.text} data-testid={`stance-${s.id}`}>{s.name}</button>)}
      </div>
      <div className="text-[11px] text-slate-500 mt-1">{STANCE_BY_ID[cur].text} · หัวหน้าและบอสแต่ละตัวแพ้ทางท่าทีต่างกัน ดูในสมุดภาพเมื่อวิจัยครบ</div>
    </div>
  )
}

/** one colour for every radar chart in the game (owner, 7 Dec 2026: all spider charts blue) */
export const RADAR_BLUE = '#2563eb'
/**
 * Ragnarok-style radar (spider) chart: six axes, rings and a filled shape. Drawn in SVG (a chart, not art).
 * values: numbers; max: the outer ring; labels: short names around the edge; sub: the number under each label;
 * info: one detail line per axis, shown when the axis is hovered, tapped or focused with the keyboard.
 */
export function RadarChart({ labels, values, max, size = 150, color = RADAR_BLUE, testid, sub, info, tipAlign = 'center' }) {
  const [hi, setHi] = useState(null)
  const n = labels.length, c = size / 2, r = size / 2 - (sub ? 30 : 22)
  const pt = (i, f) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [c + Math.cos(a) * r * f, c + Math.sin(a) * r * f] }
  const ring = (f) => labels.map((_, i) => pt(i, f).join(',')).join(' ')
  const at = (v) => Math.max(0.04, Math.min(1, v / max))
  const shape = values.map((v, i) => pt(i, at(v)).join(',')).join(' ')
  return (
    <div className="relative inline-block shrink-0" onMouseLeave={() => setHi(null)}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={labels.map((l, i) => `${l} ${sub ? sub[i] : values[i]}`).join(', ')} data-testid={testid}>
        {[0.25, 0.5, 0.75, 1].map((f) => <polygon key={f} points={ring(f)} fill={f === 1 ? '#f8fafc' : 'none'} stroke="#94a3b8" strokeWidth={f === 1 ? 1.2 : 0.6} strokeDasharray={f === 1 ? '' : '2 2'} />)}
        {labels.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke={hi === i ? color : '#cbd5e1'} strokeWidth={hi === i ? 1.2 : 0.6} /> })}
        <polygon points={shape} fill={color} fillOpacity="0.3" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
        {values.map((v, i) => { const [x, y] = pt(i, at(v)); return <circle key={i} cx={x} cy={y} r={hi === i ? 3.5 : 2} fill={color} /> })}
        {labels.map((l, i) => { const [x, y] = pt(i, 1.2); return <text key={l} x={x} y={y + 3} textAnchor="middle" fontSize="9" fontWeight="700" fill={hi === i ? color : '#334155'}>{l}{sub ? <tspan x={x} dy="9" fontSize="8" fontWeight="700" fill={hi === i ? color : '#475569'}>{sub[i]}</tspan> : null}</text> })}
        {info && labels.map((l, i) => { const [x, y] = pt(i, 1.05); return (
          <circle key={'h' + l} cx={x} cy={y + 2} r={Math.max(14, size / 9)} fill="transparent" style={{ cursor: 'help', outline: 'none' }} tabIndex={0} role="button" aria-label={`${l}: ${info[i]}`}
            onMouseEnter={() => setHi(i)} onFocus={() => setHi(i)} onBlur={() => setHi(null)} onClick={() => setHi(i)} data-testid={testid ? `${testid}-axis-${i}` : undefined} />
        ) })}
      </svg>
      {info && hi != null && (
        <div className={`absolute ${tipAlign === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2'} top-full -mt-1 z-30 w-60 max-w-[80vw] bg-slate-900 text-white text-[11px] leading-snug p-2 shadow-lg text-left pointer-events-none`} role="tooltip" data-testid={testid ? `${testid}-tip` : undefined}>
          <b style={{ color: '#93c5fd' }}>{labels[hi]}{sub ? ` ${sub[hi]}` : ''}</b> · {info[hi]}
        </div>
      )}
    </div>
  )
}
const MS_SHORT = { atk: 'ATK', def: 'DEF', mag: 'MAG', res: 'RES', spd: 'SPD', ten: 'TEN' }
const MS_TH = { atk: 'โจมตีกายภาพ', def: 'เกราะ', mag: 'พลังเวท', res: 'ต้านเวท', spd: 'ความเร็ว', ten: 'ความทนทาน' }
/** what each monster value means for the party (matches PAIRS in combatStats.matchup) */
const MS_HELP = {
  atk: (v) => v >= 4 ? 'ตีแรง: ทีมที่ VIT (อึด) สูงได้เปรียบ' : 'ตีเบา ไม่ต้องห่วงเรื่องรับดาเมจ',
  def: (v) => v <= 2 ? 'เกราะบาง: ทีมที่ STR (พลังกาย) สูงได้เปรียบ' : 'เกราะแน่น ตีกายภาพเข้ายาก',
  mag: (v) => v >= 4 ? 'เวทแรง: ทีมที่ WIS (จิตใจ) สูงได้เปรียบ' : 'เวทอ่อน ไม่ต้องห่วงเรื่องเวท',
  res: (v) => v <= 2 ? 'ต้านเวทต่ำ: ทีมที่ INT (ปัญญา) สูงได้เปรียบ' : 'ต้านเวทดี เวทเข้ายาก',
  spd: (v) => v >= 4 ? 'เร็ว: ทีมที่ DEX (คล่องแคล่ว) สูงตามทัน' : 'ช้า ไม่ต้องไล่ตาม',
  ten: () => 'ความอึดของมอน ยังไม่มีค่าของทีมที่แก้ทางโดยตรง',
}
/** the monster's power split across its six values by personality (values 1–5 always add up to 18, so the six numbers add up to its power) */
export const monStatNumbers = (power, v) => v.map((x) => Math.round((power * x) / 18))
/** a monster's personality as a radar (right side of the monster book header); locked until researched. glow: night power (+10%) */
export function MonRadar({ mon, kills = 0, glow = false }) {
  const a = ARCH[MON_ARCH[mon.id]]
  if (!a) return null
  const need = RESEARCH_KILLS[mon.kind] || 10
  if (kills < need) return (
    <div className="w-[120px] h-[120px] shrink-0 border border-dashed border-slate-300 grid place-items-center text-center text-[10px] text-slate-500 px-1" data-testid="mon-stats-locked">
      บันทึกวิจัย {kills}/{need}<br />ล่าอีก {need - kills} ตัว<br />เพื่อรู้บุคลิก
    </div>
  )
  const power = glow ? Math.round(monPower(mon) * NIGHT.monPow) : monPower(mon), nums = monStatNumbers(power, a.v)
  const info = MON_STATS.map((k, i) => `${MS_TH[k]} ${nums[i]} (ระดับ ${a.v[i]}/5) · ${MS_HELP[k](a.v[i])}`)
  return (
    <div className="shrink-0 text-center" data-testid="mon-stats">
      <RadarChart labels={MON_STATS.map((k) => MS_SHORT[k])} values={a.v} max={5} sub={nums} info={info} size={150} tipAlign="right" testid="mon-radar" />
      <div className="text-[10px] font-bold -mt-1" data-testid="mon-arch">{a.name}</div>
    </div>
  )
}
/** ability and counter stance of an elite/boss, under the header once researched */
export function MonAbility({ mon, kills = 0 }) {
  const need = RESEARCH_KILLS[mon.kind] || 10, counter = MON_COUNTER[mon.id]
  if (kills < need || !MON_ABILITY[mon.id]) return null
  return (
    <div className="px-inner p-2 text-[11px]" data-testid="mon-ability">
      <div className="text-rose-700">ความสามารถ: {MON_ABILITY[mon.id]}</div>
      {counter && <div className="text-emerald-700">รับมือด้วยท่าที “{STANCE_BY_ID[counter].name}” โอกาสชนะ +{STANCE_RIGHT} แต้ม (ท่าทีอื่นที่ไม่ใช่สมดุล {STANCE_WRONG})</div>}
    </div>
  )
}
