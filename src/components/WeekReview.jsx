/** สรุปสัปดาห์: the page (lib/weekReview.js has the sums). Shown by itself on Sunday and Monday, one tap away on other days. */
import { useMemo, useState } from 'react'
import { Sheet, Money } from './ui'
import { Emo } from './px'
import { useStore } from '../store'
import { useVault } from '../lib/useVault'
import { useHabits } from '../lib/habits'
import { todayISO, shortDate } from '../lib/format'
import { reviewOf, reviewDay, reviewMonday } from '../lib/weekReview'
import { upcoming } from '../lib/subs'

const NONE = {}
const DOW = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา']
function Body({ rpg, subs }) {
  const { txns, catById, accounts, balances, cycles } = useVault(), hb = useHabits(), privacy = useStore((s) => s.ui.privacy), noSpend = useStore((s) => s.items.rpg?.data?.noSpend) || NONE, today = todayISO()
  const r = useMemo(() => reviewOf({ txns, days: hb.days, noSpend, log: rpg.log, today }), [txns, hb.days, noSpend, rpg.log, today])
  const soon = useMemo(() => { try { return upcoming(subs, accounts, balances, 7, cycles).length } catch { return 0 } }, [subs, accounts, balances, cycles])
  const M = r.money, max = Math.max(1, ...M.days.map((d) => d.out)), less = M.diff != null && M.diff < 0, up = r.habits.total - r.habits.was
  return (
    <div className="wkr" data-testid="week-review">
      <p className="wkr-when">{shortDate(r.mon)} ถึง {shortDate(r.end)}</p>
      <section><h3><Emo e="💰" size={22} /> เงิน</h3>
        <b className="wkr-big">ใช้ไป <Money value={M.out} decimals={false} /></b>
        <p className={less ? 'good' : ''}>{M.diff == null ? 'ยังไม่มีสัปดาห์ก่อนให้เทียบ' : Math.abs(M.diff) < 0.03 ? 'พอ ๆ กับสัปดาห์ก่อน' : `${less ? 'น้อยลง' : 'มากขึ้น'} ${Math.round(Math.abs(M.diff) * 100)}% จากสัปดาห์ก่อน`}{M.inc > 0 && <> · รับเข้า <Money value={M.inc} decimals={false} /></>}</p>
        <div className="wkr-bars" role="img" aria-label="ยอดใช้จ่ายแต่ละวัน">{M.days.map((d, i) => <span key={d.d} data-top={d.out === max && d.out > 0 ? 1 : 0} title={privacy ? '' : d.out.toLocaleString()}><i style={{ height: `${Math.max(d.out ? 6 : 2, (100 * d.out) / max)}%` }} /><small>{DOW[i]}</small></span>)}</div>
        {M.top.length > 0 && <div className="wkr-cats">{M.top.map((c) => <span key={c.id}><b>{catById[c.id]?.name || 'ไม่มีหมวด'}</b><i><u style={{ width: `${(100 * c.v) / Math.max(1, M.top[0].v)}%`, background: catById[c.id]?.color || '#94a3b8' }} /></i><Money value={c.v} decimals={false} /></span>)}</div>}
      </section>
      <section><h3><Emo e="💪" size={22} /> นิสัย</h3>
        <b className="wkr-big">{r.habits.total ? `ทำได้ ${r.habits.total} ครั้ง` : 'ยังไม่มีบันทึก'}</b><p className={up > 0 ? 'good' : ''}>{!r.habits.total && !r.habits.was ? 'กดบันทึกนิสัยวันละครั้งก็พอ เริ่มจากอย่างเดียว' : up > 0 ? `มากกว่าสัปดาห์ก่อน ${up} ครั้ง` : up < 0 ? `สัปดาห์ก่อนทำได้ ${r.habits.was} ครั้ง` : 'เท่ากับสัปดาห์ก่อน'}{r.habits.best && ` · เก่งสุด ${r.habits.best.short} ${r.habits.best.n} วัน`}</p>
        <div className="wkr-grid"><span /><>{DOW.map((d) => <small key={d}>{d}</small>)}</>{r.habits.rows.map((h) => <Row key={h.id} h={h} />)}</div>
      </section>
      <section><h3><Emo e="⚔️" size={22} /> การผจญภัย</h3>
        <div className="wkr-chips"><span><b>{r.game.xp.toLocaleString()}</b>EXP</span><span><b>{r.game.fiat.toLocaleString()}</b>FIAT ที่ได้</span><span><b>Lv {rpg.level}</b>ตอนนี้</span></div>
      </section>
      <section className="wkr-next"><h3><Emo e="🧭" size={22} /> สัปดาห์หน้า</h3>
        {r.next && <p>ลอง{r.next.name}เพิ่มอีกหนึ่งวัน (สัปดาห์นี้ทำ {r.next.n} วัน)</p>}<p>{soon ? `มีรายการที่ต้องจ่ายใน 7 วันนี้ ${soon} รายการ` : 'ไม่มีรายการที่ต้องจ่ายใน 7 วันนี้'}</p>
      </section>
    </div>
  )
}
const Row = ({ h }) => <><b title={h.name}><Emo e={h.emoji} size={16} /> {h.short}</b>{h.marks.map((m, i) => <i key={i} data-on={m ? 1 : m === null ? 'x' : 0} style={m ? { background: h.color } : undefined} />)}</>

export default function WeekReviewCard({ rpg, subs }) {
  const [open, setOpen] = useState(false), seen = useStore((s) => s.ui.weekSeen), setUi = useStore((s) => s.setUi), today = todayISO(), mon = reviewMonday(today), fresh = reviewDay(today) && seen !== mon
  const show = () => { setOpen(true); setUi({ weekSeen: mon }) }
  return <>
    <button type="button" onClick={show} className={`wkr-card card ${fresh ? 'new' : ''}`} data-testid="week-card"><Emo e="📅" size={fresh ? 34 : 24} /><span><b>{fresh ? 'สรุปสัปดาห์พร้อมแล้ว' : 'สรุปสัปดาห์'}</b><small>{fresh ? 'เงิน นิสัย และเกม อ่านจบในหนึ่งนาที' : `${shortDate(mon)} เป็นต้นมา`}</small></span><i aria-hidden="true">›</i></button>
    {open && <Sheet open wide onClose={() => setOpen(false)} title="สรุปสัปดาห์"><Body rpg={rpg} subs={subs} /></Sheet>}
  </>
}
