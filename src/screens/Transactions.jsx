import { useEffect, useMemo, useState } from 'react'
import { Search, ChevronLeft, ChevronRight, X, ScanLine, ListFilter } from '../components/px'
import { useStore } from '../store'
import { Money, Empty, Sheet, Button } from '../components/ui'
import TxnRow, { txnVisual } from '../components/TxnRow'
import { useVault } from '../lib/useVault'
import Uncategorized from './Uncategorized'
import { dateLabel, monthKey, monthLabel, shiftMonth, todayISO, round2 } from '../lib/format'

export default function Transactions({ onEdit, onAdd, onTrade, go, opt, initialAccount }) {
  const { txns, catById, accById, accounts } = useVault()
  const uncatCount = useMemo(() => txns.filter((t) => t.category === 'cat-uncat').length, [txns])
  const [view, setView] = useState(opt && opt !== 'inbox' ? opt : 'all')
  useEffect(() => { if (opt) setView(opt === 'inbox' ? 'all' : opt) }, [opt])
  const [month, setMonth] = useState(monthKey(todayISO()))
  const [kind, setKind] = useState('all')
  const [q, setQ] = useState('')
  const [acc, setAcc] = useState(initialAccount || 'all')
  const [filter, setFilter] = useState(false)

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return txns.filter((t) => {
      if (!s && monthKey(t.date) !== month) return false
      if (kind !== 'all' && t.kind !== kind) return false
      if (acc !== 'all' && t.account !== acc && t.to !== acc && !(t.split && t.split[acc])) return false
      if (s) {
        const v = txnVisual(t, catById, accById)
        const hay = `${t.note} ${v.title} ${v.sub} ${t.amount}`.toLowerCase()
        if (!hay.includes(s)) return false
      }
      return true
    })
  }, [txns, month, kind, q, acc, catById, accById])

  const groups = useMemo(() => {
    const g = []
    for (const t of list) {
      let last = g[g.length - 1]
      if (!last || last.date !== t.date) { last = { date: t.date, items: [], net: 0 }; g.push(last) }
      last.items.push(t)
      if (t.kind === 'income') last.net += t.amount
      if (t.kind === 'expense') last.net -= t.amount
    }
    return g
  }, [list])

  const totals = useMemo(() => {
    let inc = 0, exp = 0
    list.forEach((t) => { if (t.kind === 'income') inc += t.amount; if (t.kind === 'expense') exp += t.amount })
    return { inc: round2(inc), exp: round2(exp) }
  }, [list])

  const KINDS = [['all', 'ทั้งหมด'], ['expense', 'รายจ่าย'], ['income', 'รายรับ'], ['transfer', 'โอน'], ['payment', 'จ่ายหนี้'], ['trade', 'ลงทุน']], active = (kind !== 'all') + (acc !== 'all')
  return (
    <div className="space-y-3 max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between pt-2">
        <h1 className="text-2xl font-bold">{view === 'uncat' ? 'ใส่หมวด' : 'รายการ'}</h1>
        <button onClick={() => useStore.getState().setUi({ slipOpen: true })} className="flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100"><ScanLine size={17} /> นำเข้าสลิป</button>
      </div>
      {view === 'uncat' ? <button type="button" onClick={() => setView('all')} className="tx-back" data-testid="tx-back"><ChevronLeft size={16} /> กลับไปดูรายการทั้งหมด</button>
        : uncatCount > 0 && <button type="button" onClick={() => setView('uncat')} className="tx-uncat" data-testid="tx-uncat"><b>{uncatCount} รายการยังไม่มีหมวด</b><span>ใส่ให้ครบ</span><ChevronRight size={16} /></button>}
      {view === 'uncat' && <Uncategorized onEdit={onEdit} />}
      {view === 'all' && <>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="field !pl-10" placeholder="ค้นหาทุกเดือน: บันทึก, หมวด, จำนวน" value={q} onChange={(e) => setQ(e.target.value)} />
          {q && <button onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"><X size={16} /></button>}
        </div>
        <button type="button" onClick={() => setFilter(true)} className="tx-filter" data-on={active ? 1 : 0} data-testid="tx-filter"><ListFilter size={18} /> กรอง{active ? ` ${active}` : ''}</button>
      </div>
      {active > 0 && <div className="flex flex-wrap gap-2" data-testid="tx-chips">{kind !== 'all' && <button type="button" className="tx-chip" onClick={() => setKind('all')}>{KINDS.find((k) => k[0] === kind)[1]} <X size={13} /></button>}{acc !== 'all' && <button type="button" className="tx-chip" onClick={() => setAcc('all')}>{accById[acc]?.name || 'กระเป๋า'} <X size={13} /></button>}</div>}
      <Sheet open={filter} onClose={() => setFilter(false)} title="กรองรายการ" footer={<Button className="w-full" onClick={() => setFilter(false)}>ดูรายการ</Button>}>
        <div className="space-y-4 pb-2"><div><div className="text-sm font-semibold mb-2">ประเภท</div><div className="tx-opts">{KINDS.map(([v, l]) => <button key={v} type="button" aria-pressed={kind === v} onClick={() => setKind(v)}>{l}</button>)}</div></div>
        <div><div className="text-sm font-semibold mb-2">กระเป๋า</div><div className="tx-opts">{[{ id: 'all', name: 'ทุกกระเป๋า' }, ...accounts].map((a) => <button key={a.id} type="button" aria-pressed={acc === a.id} onClick={() => setAcc(a.id)}>{a.name}</button>)}</div></div></div>
      </Sheet>

      {!q && (
        <div className="card flex items-center justify-between p-2">
          <button onClick={() => setMonth(shiftMonth(month, -1))} className="p-2 rounded-xl hover:bg-slate-900/[.04]"><ChevronLeft size={20} /></button>
          <div className="text-center">
            <div className="font-semibold">{monthLabel(month)}</div>
            <div className="text-xs flex gap-3 justify-center">
              <span className="text-emerald-600"><Money value={totals.inc} sign /></span>
              <span className="text-rose"><Money value={-totals.exp} /></span>
            </div>
          </div>
          <button onClick={() => setMonth(shiftMonth(month, 1))} className="p-2 rounded-xl hover:bg-slate-900/[.04]"><ChevronRight size={20} /></button>
        </div>
      )}

      {groups.length === 0 ? (
        <Empty icon="receipt" title="ไม่มีรายการ" text={q ? 'ลองค้นหาด้วยคำอื่น' : 'เดือนนี้ยังไม่มีรายการที่ตรงกับตัวกรอง'} />
      ) : (
        <section className="card tx-list" data-testid="tx-list">
          {groups.map((g) => (
            <div key={g.date}>
              <div className="tx-day"><span>{dateLabel(g.date)}</span>{g.net !== 0 && <Money value={g.net} sign />}</div>
              {g.items.map((t) => <TxnRow key={t.id} t={t} catById={catById} accById={accById} onClick={() => onEdit(t)} />)}
            </div>
          ))}
        </section>
      )}
      </>}
    </div>
  )
}
