/* "พลังมาจากไหน": party power and one fight's win chance, split by source (power.js, the central balance engine) */
import { useState } from 'react'
import { Sheet } from './ui'
import { winParts, nightPower, WIN_MIN, WIN_MAX } from '../lib/power'
import { MON_BY_ID } from '../lib/farmData'

const POWER_PCT = [
  ['card', 'การ์ดสะสมและไพ่ยิปซีวันนี้'],
  ['blade', 'สกิลคมดาบวินัย (ฮีโร่)'],
  ['arcane', 'สกิลพลังเวท (ไพร์)'],
  ['paid', 'วันนี้จ่ายหนี้แล้ว'],
  ['relic', 'ของติดตัว: ดาบล่าสัตว์'],
  ['enh', 'ตีบวกอาวุธ (ตราชีวิต)'],
  ['shadow', 'ทหารเงา สัตว์เลี้ยง ร่างคู่ขนาน และสถานะชีวิต'],
  ['eq', 'ชุดอุปกรณ์และพิพิธภัณฑ์'],
]
const WIN_PTS = [
  ['relic', 'ของติดตัว: โล่ไม้โอ๊ก'],
  ['enh', 'ตีบวกเกราะ (ตราชีวิต)'],
  ['shadow', 'ทหารเงา สัตว์เลี้ยง ร่างคู่ขนาน และสถานะชีวิต'],
  ['eq', 'ออปชันชุดอุปกรณ์'],
  ['boss', 'ทหารเงาสายปราบบอส (หัวหน้า/บอสเท่านั้น)'],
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
          <Row label="เลเวล (10 + 4 ต่อเลเวล)" v={parts.base.level} />
          <Row label="ตราชีวิต (10 ต่อระดับ)" v={parts.base.gear} />
          <Row label="สมาชิกที่เข้าร่วม (6 ต่อคน)" v={parts.base.members} />
          <Row label="พลังพื้นฐาน" v={parts.flat} strong />
          <div className="mt-2" />
          {POWER_PCT.map(([k, label]) => <Row key={k} label={label} v={`+${Math.round(parts.pctBy[k] * 10) / 10}`} unit="%" muted={!parts.pctBy[k]} />)}
          <Row label="โบนัสรวม" v={`+${Math.round(parts.pct * 10) / 10}`} unit="%" strong />
          <Row label={`พลังทีม = ${parts.flat} × ${(1 + parts.pct / 100).toFixed(2)}`} v={parts.power.toLocaleString()} strong />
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
          {WIN_PTS.map(([k, label]) => <Row key={k} label={label} v={`+${w.ptsBy[k]}`} unit=" แต้ม" muted={!w.ptsBy[k]} />)}
          <Row label="รวมก่อนจำกัด" v={pct(w.raw)} strong />
          <Row label="โอกาสชนะจริง" v={pct(w.chance)} strong />
          <div className="text-[11px] text-slate-500 mt-1">ยังไม่รวมสกิลพลิกเกม (ฟื้นคืนชีพ พร อุกกาบาต ยา) ซึ่งทำงานหลังแพ้หรือเจอหัวหน้า/บอส</div>
        </section>
      </div>
    </Sheet>
  )
}
