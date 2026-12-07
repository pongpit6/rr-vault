/* "พลังมาจากไหน": party power and one fight's win chance, split by source (power.js, the central balance engine) */
import { useState } from 'react'
import { Sheet } from './ui'
import { winParts, nightPower, WIN_MIN, WIN_MAX, SOFT_FULL, SOFT_REST } from '../lib/power'
import { MON_BY_ID } from '../lib/farmData'
import { ARCH, MON_ARCH, MON_ABILITY, MON_STATS, MON_COUNTER, STANCE_BY_ID, STANCES, RESEARCH_KILLS, STANCE_RIGHT, STANCE_WRONG, STATS, STAT_TH, GROWTH, PT_MAX, PT_VALUE, ptsOf, memberStats } from '../lib/combatStats'

const POWER_PCT = [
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
  const w = winParts(night ? nightPower(rpg.power) : rpg.power, mon, rpg.relicFx || {})
  return (
    <Sheet open={open} onClose={onClose} title="พลังมาจากไหน">
      <div className="space-y-4" data-testid="power-sheet">
        <section>
          <div className="text-sm font-bold mb-1">พลังทีม {rpg.power.toLocaleString()}</div>
          <div className="text-[11px] text-slate-500 mb-1">พลังพื้นฐาน × (1 + โบนัส % รวม)</div>
          <Row label="เลเวลทีม" v={Math.round(parts.base.level)} />
          <Row label="ตราชีวิต (10 ต่อระดับ)" v={parts.base.gear} />
          <Row label="สมาชิกที่เข้าร่วม (6 ต่อคน)" v={parts.base.members} />
          <Row label="พลังพื้นฐาน" v={Math.round(parts.flat)} strong />
          <div className="mt-2" />
          {POWER_PCT.map(([k, label]) => <Row key={k} label={label} v={`${parts.pctBy[k] < 0 ? '' : '+'}${Math.round((parts.pctBy[k] || 0) * 10) / 10}`} unit="%" muted={!parts.pctBy[k]} />)}
          <Row label="โบนัสรวม" v={`+${Math.round((parts.pctRaw ?? parts.pct) * 10) / 10}`} unit="%" strong />
          {parts.pctRaw > parts.pct && <Row label={`หลังเพดาน (เต็มถึง ${SOFT_FULL}% ส่วนเกินได้ ${SOFT_REST * 100}%)`} v={`+${Math.round(parts.pct * 10) / 10}`} unit="%" strong />}
          <Row label={`พลังทีม = ${Math.round(parts.flat)} × ${(1 + parts.pct / 100).toFixed(2)}`} v={parts.power.toLocaleString()} strong />
        </section>
        <section>
          <div className="flex items-center justify-between mb-1">
            <div className="text-sm font-bold">โอกาสชนะ {mon.name}</div>
            <button className={`text-[11px] px-2 py-0.5 border ${night ? 'bg-slate-900 text-white' : ''}`} onClick={() => setNight((x) => !x)} data-testid="power-night">กลางคืน</button>
          </div>
          <div className="text-[11px] text-slate-500 mb-1">50% + (พลังเรา − พลังมอน) ÷ (2 × พลังมอน) + แต้มโอกาสชนะ · ต่ำสุด {pct(WIN_MIN)} สูงสุด {pct(WIN_MAX)}</div>
          <Row label={`พลังเรา${night ? ' (กลางคืน ÷1.1)' : ''}${w.mastery ? ` (ความชำนาญ +${w.mastery}%)` : ''}`} v={Math.round(w.power).toLocaleString()} />
          <Row label={`พลังมอน${w.weaken ? ` (การ์ดทำให้อ่อนลง −${w.weaken}%)` : ''}`} v={Math.round(w.mp).toLocaleString()} />
          <Row label="จากส่วนต่างพลัง" v={`${w.gap >= 0 ? '+' : ''}${Math.round(w.gap * 1000) / 10}`} unit=" แต้ม" />
          {WIN_PTS.map(([k, label]) => <Row key={k} label={label} v={`${w.ptsBy[k] < 0 ? '' : '+'}${w.ptsBy[k] ?? 0}`} unit=" แต้ม" muted={!w.ptsBy[k]} />)}
          <Row label="รวมก่อนจำกัด" v={pct(w.raw)} strong />
          <Row label="โอกาสชนะจริง" v={pct(w.chance)} strong />
          <div className="text-[11px] text-slate-500 mt-1">ยังไม่รวมสกิลพลิกเกม (ฟื้นคืนชีพ พร อุกกาบาต ยา) ซึ่งทำงานหลังแพ้หรือเจอหัวหน้า/บอส</div>
        </section>
      </div>
    </Sheet>
  )
}

const MS_TH = { atk: 'โจมตี', def: 'เกราะ', mag: 'เวท', res: 'ต้านเวท', spd: 'เร็ว', ten: 'อึด' }
/** a monster's personality in the monster book: six bars (1–5) and the boss/elite ability */
export function MonStatsRow({ mon, kills = 0 }) {
  const a = ARCH[MON_ARCH[mon.id]]
  if (!a) return null
  const need = RESEARCH_KILLS[mon.kind] || 10, counter = MON_COUNTER[mon.id]
  // monster research: the personality is recorded after enough kills of this monster
  if (kills < need) return (
    <div className="border border-dashed border-slate-300 px-2 py-1.5 text-[11px] text-slate-500" data-testid="mon-stats-locked">
      บันทึกวิจัย {kills}/{need}: ล่าอีก {need - kills} ตัวเพื่อรู้บุคลิกการต่อสู้{mon.kind !== 'normal' ? ' ความสามารถ และท่าทีที่ใช้รับมือ' : ''}
    </div>
  )
  return (
    <div className="border border-slate-300 bg-white/60 px-2 py-1.5 text-[11px]" data-testid="mon-stats">
      <div className="flex justify-between mb-1"><b>บุคลิกการต่อสู้: {a.name}</b></div>
      <div className="grid grid-cols-6 gap-1 text-center">
        {MON_STATS.map((k, i) => (
          <div key={k}>
            <div className="h-8 flex items-end justify-center"><div className="w-3 bg-slate-700" style={{ height: `${a.v[i] * 20}%` }} /></div>
            <div className="text-slate-500">{MS_TH[k]}</div>
          </div>
        ))}
      </div>
      {MON_ABILITY[mon.id] && <div className="mt-1 text-rose-700">ความสามารถ: {MON_ABILITY[mon.id]}</div>}
      {counter && <div className="text-emerald-700">รับมือด้วยท่าที “{STANCE_BY_ID[counter].name}” โอกาสชนะ +{STANCE_RIGHT} แต้ม (ท่าทีอื่นที่ไม่ใช่สมดุล {STANCE_WRONG})</div>}
    </div>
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
      <div className="text-sm font-bold">ค่าสถานะต่อสู้</div>
      <div className="text-[11px] text-slate-500 mb-2">โตตามบทบาททุกเลเวล และได้แต้มลงเอง 1 แต้มทุก 2 เลเวล (แต้มละ +{PT_VALUE} ค่าละไม่เกิน {PT_MAX} แต้ม) แยกจากแต้มสกิล · ทีมที่ค่าตรงจุดอ่อนมอนได้เปรียบ (ดูได้ที่ “พลังทีม” ในฉากล่า)</div>
      <div className="flex gap-1 mb-2 flex-wrap">
        {members.map((x) => <button key={x.id} onClick={() => setWho(x.id)} className={`px-btn px-2 py-1 text-xs ${x.id === m.id ? 'ring-2 ring-slate-900' : 'opacity-60'}`} data-testid={`stat-who-${x.id}`}>{MEMBER_TH[x.id]} Lv{x.lv || 1}</button>)}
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
      {party && <div className="text-[11px] text-slate-500 mt-2">รวมทั้งทีม: {STATS.map((k) => `${STAT_TH[k]} ${Math.round(party[k])}`).join(' · ')}</div>}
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
