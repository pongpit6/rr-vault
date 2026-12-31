import { coinTo } from '../lib/lifeFx'
import { sfx } from '../lib/sfx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Trash2, Check, ShieldCheck, ArrowDown } from './px'
import { Sheet, Button, Segmented, Icon, IconBadge, Label, Money } from './ui'
import { deductionOf } from '../lib/tax'
import { useStore, selectList } from '../store'
import { budgetStatus } from '../lib/plan'
import { learnKey } from '../lib/notify'
import { monthKey, pmoney } from '../lib/format'
import { useVault } from '../lib/useVault'
import { evalAmount, todayISO, round2, money } from '../lib/format'
import { allocate, computeBalances, summarize, rebalance, rebalanceReserve, normPct } from '../lib/ledger'
import { isDebt } from '../lib/defaults'
import { waterfallSplit, investSplit, finSettings, monthsText, ammoCapOf, REGULAR_INCOME } from '../lib/waterfall'

const KINDS = [
  { value: 'expense', label: 'รายจ่าย', color: '#fb7185' },
  { value: 'income', label: 'รายรับ', color: '#34d399' },
  { value: 'transfer', label: 'โอน', color: '#38bdf8' },
  { value: 'payment', label: 'จ่ายหนี้', color: '#a78bfa' },
]
const BUCKETS = [
  { key: 'reserve', label: 'กันชำระหนี้', icon: 'shield', color: '#a78bfa', order: '1' },
  { key: 'cash', label: 'เงินใช้ได้', icon: 'wallet', color: '#10b981', order: '2' },
  { key: 'invest', label: 'ลงทุน', icon: 'trending', color: '#38bdf8', order: '3' },
]

const isTouch = () => typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || ((navigator.maxTouchPoints > 0 || 'ontouchstart' in window) && window.innerWidth < 900))

/** On-screen numpad for phones: digits, decimal, backspace and the four operators. */
function Numpad({ value, onChange, color }) {
  const press = (k) => {
    if (k === '⌫') return onChange(value.slice(0, -1))
    if (k === 'C') return onChange('')
    if (k === '00' && !value) return
    onChange(value + k)
  }
  const keys = [['7', '8', '9', '÷'], ['4', '5', '6', '×'], ['1', '2', '3', '-'], ['.', '0', '00', '+']]
  return (
    <div className="grid grid-cols-4 gap-1.5 mt-3 select-none" onContextMenu={(e) => e.preventDefault()}>
      {keys.flat().map((k) => (
        <button key={k} type="button" onPointerDown={(e) => { e.preventDefault(); press(k) }}
          className={`h-12 rounded-xl text-xl font-semibold active:scale-95 transition ${/[÷×+\-]/.test(k) ? 'bg-slate-100 text-slate-600' : 'bg-white border border-slate-200 shadow-sm'}`}>{k}</button>
      ))}
      <button type="button" onPointerDown={(e) => { e.preventDefault(); press('⌫') }} onContextMenu={(e) => { e.preventDefault(); press('C') }}
        className="col-span-4 h-11 rounded-xl bg-slate-100 text-slate-600 font-semibold active:scale-[.98]" style={{ color }}>⌫ ลบ (กดค้างเพื่อล้าง)</button>
    </div>
  )
}

export function AccountChips({ accounts, value, onChange, balances, filter }) {
  const list = accounts.filter((a) => !a.archived && (!filter || filter(a)))
  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 pb-1">
      {list.map((a) => (
        <button key={a.id} onClick={() => onChange(a.id)}
          className={`shrink-0 flex items-center gap-2 pl-2 pr-3 py-2 rounded-2xl border transition ${value === a.id ? 'bg-slate-900/[.06] border-slate-300' : 'bg-slate-900/[.025] border-slate-200/70 hover:bg-slate-900/[.04]'}`}>
          <IconBadge name={a.icon} color={a.color} size={30} icon={15} />
          <div className="text-left leading-tight">
            <div className="text-sm font-medium">{a.name}</div>
            <div className="text-[11px] text-slate-500"><Money value={balances[a.id] || 0} /></div>
          </div>
        </button>
      ))}
    </div>
  )
}

export default function TxnForm({ open, onClose, initial }) {
  const put = useStore((s) => s.put)
  const remove = useStore((s) => s.remove)
  const showToast = useStore((s) => s.showToast)
  const { accounts, txns, settings, categories, balances, rawBalances, accById, cycles, receivables, fin } = useVault()
  const items = useStore((s) => s.items)
  const people = useMemo(() => selectList(items, 'person'), [items])
  const editing = !!initial?.id

  const firstOf = (type) => accounts.find((a) => a.type === type && !a.archived)?.id
  const [f, setF] = useState(null)
  const [more, setMore] = useState(false)
  const [allCats, setAllCats] = useState(false)
  const amountRef = useRef(null)
  const touch = isTouch()
  const recentCats = useMemo(() => {
    const seen = []
    for (const t of txns) { if (t.category && !seen.includes(t.category)) seen.push(t.category); if (seen.length > 30) break }
    return seen
  }, [txns])

  useEffect(() => {
    if (!open) { setF(null); return }
    const kind = initial?.kind || 'expense'
    setF({
      kind,
      amountStr: initial?.amount || initial?.reimb?.amount ? String(round2((initial.amount || 0) + (initial.reimb?.amount || 0))) : '',
      reimbOn: !!initial?.reimb?.who,
      reimbWho: initial?.reimb?.who || '',
      reimbAll: initial?.reimb ? !initial.amount : true,
      reimbStr: initial?.reimb?.amount ? String(initial.reimb.amount) : '',
      category: initial?.category || (kind === 'income' ? 'cat-salary' : 'cat-food'),
      account: initial?.account || (kind === 'payment' ? settings.allocation.targets.reserve : settings.allocation.targets.cash || firstOf('cash')),
      to: initial?.to || (kind === 'payment' ? firstOf('credit') : firstOf('invest')),
      date: initial?.date || todayISO(),
      note: initial?.note || '',
      earmark: initial?.earmark !== false,
      autoSplit: kind === 'income' ? (initial?.id ? !!initial.split : true) : true,
      pct: normPct(initial?.alloc?.pct || settings.allocation.pct),
      cap: initial?.alloc ? initial.alloc.cap : settings.allocation.capReserveAtGap,
    })
    setMore(!!(initial?.id || initial?.note || (initial?.date && initial.date !== todayISO())))
    if (!isTouch()) setTimeout(() => amountRef.current?.focus(), 250)
  }, [open]) // eslint-disable-line

  // Summary without the transaction being edited, so the reserve gap is computed fairly.
  const baseSummary = useMemo(() => {
    const raw = editing ? computeBalances(accounts, txns.filter((t) => t.id !== initial.id), settings) : rawBalances
    return summarize(accounts, rebalanceReserve(accounts, raw, settings, receivables).bal, receivables)
  }, [open, editing, rawBalances]) // eslint-disable-line

  // budget of the chosen category, before and after this entry (expense in the current month only)
  const budgetLine = useMemo(() => {
    if (!f || f.kind !== 'expense' || !f.category || monthKey(f.date || todayISO()) !== monthKey(todayISO())) return null
    const b = selectList(items, 'budget').find((x) => x.category === f.category)
    if (!b) return null
    const [bs] = budgetStatus([b], txns.filter((t) => t.id !== initial?.id))
    const amt = Number(evalAmount(f.amountStr)) || 0
    return { name: categories.find((c) => c.id === f.category)?.name || '', left: bs.left, leftAfter: round2(bs.left - amt), after: b.limit > 0 ? (bs.spent + amt) / b.limit : 0 }
  }, [f?.kind, f?.category, f?.date, f?.amountStr, items]) // eslint-disable-line
  const taxHint = f && f.kind === 'expense' ? deductionOf(`${categories.find((c) => c.id === f.category)?.name || ''} ${f.note || ''}`) : null
  if (!open || !f) return <Sheet open={open} onClose={onClose} title="" />
  const set = (patch) => setF((s) => ({ ...s, ...patch }))
  const amount = evalAmount(f.amountStr)
  const valid = amount > 0
  const isExpr = /[+\-*/x×÷]/.test(f.amountStr.replace(/^-/, ''))
  const kindMeta = KINDS.find((k) => k.value === f.kind)
  const cats = categories.filter((c) => c.kind === (f.kind === 'income' ? 'income' : 'expense') && (c.id !== 'cat-uncat' || f.category === 'cat-uncat'))
  const orderedCats = cats.slice().sort((a, b) => { const ra = recentCats.indexOf(a.id), rb = recentCats.indexOf(b.id); return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb) })
  if (f.category && !orderedCats.slice(0, 10).some((c) => c.id === f.category) && !allCats) { const sel = orderedCats.find((c) => c.id === f.category); if (sel) orderedCats.unshift(sel) }
  const T = settings.allocation.targets
  const emAcc = T.emergency && accById[T.emergency] && !accById[T.emergency].archived ? T.emergency : fin.emergencyWallets[0]?.id
  const wfF = { ...fin, gap: baseSummary.gap }
  const wf0 = f.kind === 'income' && f.autoSplit && valid ? waterfallSplit(amount, wfF, (balances[T.cash] || 0)) : null
  // manual edits of emergency / invest; living absorbs the difference so the total always equals the income
  const wf = wf0 && f.wfEdit ? (() => { const room = round2(amount - wf0.reserve), em = Math.min(room, Math.max(0, f.wfEdit.emergency ?? wf0.emergency)), inv = Math.min(round2(room - em), Math.max(0, f.wfEdit.invest ?? wf0.invest)); return { ...wf0, emergency: emAcc ? em : 0, invest: inv, living: round2(room - (emAcc ? em : 0) - inv), edited: true } })() : wf0
  const split = wf ? { reserve: wf.reserve, cash: wf.living, invest: wf.invest, emergency: wf.emergency } : null
  // investment part → DCA wallet + ammo wallet (กระสุนรอจังหวะ), when an ammo wallet is set
  const ammoOn = !!(T.ammo && accById[T.ammo] && !accById[T.ammo].archived && T.ammo !== T.invest)
  // a side income keeps the ammo cap set by the latest salary (policy 7 Dec 2026); a salary sets a new one
  const regCap = f.category === REGULAR_INCOME ? null : ammoCapOf((txns || []).filter((t) => t.id !== initial?.id && t.category === REGULAR_INCOME)) || null
  const inv2 = wf ? investSplit(wf.invest, finSettings(settings), balances[T.ammo] || 0, ammoOn, regCap) : null
  const selAcc = accById[f.account]
  const debtTo = accById[f.to]
  // editing an income that was already split: keep that split (made with that day's phase) unless the amount changes or the owner asks again
  const keepSplit = !!(editing && initial.kind === 'income' && initial.split && f.kind === 'income' && f.autoSplit && !f.resplit && !f.wfEdit && valid && round2(amount) === round2(initial.amount))
  const overpay = f.kind === 'payment' && debtTo && valid && (balances[debtTo.id] || 0) < 0 && amount > -(balances[debtTo.id] || 0) + 0.005 ? round2(amount + (balances[debtTo.id] || 0)) : 0

  const changeKind = (kind) => {
    const patch = { kind }
    if (kind === 'payment') { patch.account = T.reserve; patch.to = firstOf('credit') || firstOf('loan') }
    else if (kind === 'transfer') { patch.account = T.cash; patch.to = T.invest }
    else { patch.account = T.cash }
    if (kind === 'income' && !cats.find((c) => c.kind === 'income' && c.id === f.category)) patch.category = 'cat-salary'
    if (kind === 'expense' && categories.find((c) => c.id === f.category)?.kind !== 'expense') patch.category = 'cat-food'
    set(patch)
  }

  const save = () => {
    if (!valid) return
    const keep = {}
    if (initial?.id) for (const k of ['subId', 'instOf', 'counterparty', 'fromInbox', 'inDir', 'raw', 'slipRef', 'fromSlip', 'src', 'ref', 'time', 'bankBal', 'bankLast4', 'fee', 'mailId', 'earmarkFrom', 'review']) if (initial[k] !== undefined) keep[k] = initial[k]
    if (!initial?.id && initial?.slipRef) Object.assign(keep, { slipRef: initial.slipRef, fromSlip: true, counterparty: initial.note || undefined })
    const base = { ...keep, id: initial?.id, kind: f.kind, amount, date: f.date, note: f.note.trim(), createdAt: initial?.createdAt || new Date().toISOString() }
    let t
    if (f.kind === 'expense') {
      t = { ...base, category: f.category, account: f.account, earmark: isDebt(selAcc) && selAcc.type === 'credit' ? f.earmark : undefined }
      // card spending remembers which wallet the set-aside came from, so changing the setting later never moves old money (ledger.js)
      if (selAcc?.type === 'credit' && f.earmark !== false && !t.earmarkFrom && settings.earmarkFrom) t.earmarkFrom = settings.earmarkFrom
      if (f.reimbOn && f.reimbWho) {
        const r = round2(Math.min(amount, f.reimbAll ? amount : Number(evalAmount(f.reimbStr)) || 0))
        if (r > 0) { t.amount = round2(amount - r); t.reimb = { who: f.reimbWho, amount: r } }
      }
    }
    else if (f.kind === 'income') {
      t = { ...base, category: f.category }
      if (f.autoSplit && wf) {
        // Financial Waterfall: ① debt gap ② living ③ emergency / investment by phase (waterfall.js); merge buckets that share an account
        const merged = {}, live = (k) => (k && accById[k] && !accById[k].archived ? k : null)
        const home = live(T.cash) || live(f.account) || f.account
        // a bucket whose wallet is missing or archived goes to spendable cash instead of vanishing
        ;[[T.reserve, wf.reserve], [T.cash, wf.living], [emAcc || T.cash, wf.emergency], [T.invest, inv2.dca], [T.ammo, inv2.ammo]].forEach(([k, v]) => { if (v) { const a = live(k) || home; merged[a] = round2((merged[a] || 0) + v) } })
        const off = round2(amount - Object.values(merged).reduce((x, v) => x + v, 0))
        if (off) merged[home] = round2((merged[home] || 0) + off) // rounding: the split always adds up to the income
        t.split = merged
        t.alloc = { wf: 1, phase: fin.phase, edited: wf.edited || undefined, ammoCap: ammoOn && inv2.cap ? inv2.cap : undefined }
        t.account = home
        if (keepSplit) { t.split = initial.split; t.alloc = initial.alloc; t.account = initial.account || home }
      } else t.account = f.account
    } else {
      if (!f.to || f.to === f.account) return
      t = { ...base, account: f.account, to: f.to, category: f.kind === 'payment' ? 'cat-payment' : 'cat-transfer' }
    }
    Object.keys(t).forEach((k) => t[k] === undefined && delete t[k])
    put('txn', t)
    if (initial?.id && initial.counterparty && initial.category === 'cat-uncat' && t.category && t.category !== 'cat-uncat') {
      const k = learnKey({ counterparty: initial.counterparty })
      const cur = useStore.getState().items.settings?.data || settings
      if (k) put('settings', { ...cur, merchantMap: { ...(cur.merchantMap || {}), [k]: { category: t.category, account: t.account } } })
    }
    if (initial?.inboxId) {
      remove(initial.inboxId, { undo: false })
      if (initial.learnKey && (t.kind === 'expense' || t.kind === 'income')) {
        const st = useStore.getState()
        const cur = st.items.settings?.data || settings
        put('settings', { ...cur, merchantMap: { ...(cur.merchantMap || {}), [initial.learnKey]: { category: t.category, account: t.account } } })
      }
    }
    let msg = editing ? 'แก้ไขรายการแล้ว' : `บันทึก${kindMeta.label} ${pmoney(amount)} แล้ว`
    if (t.kind === 'expense') {
      const st = useStore.getState()
      const b = selectList(st.items, 'budget').find((x) => x.category === t.category)
      if (b && monthKey(t.date) === monthKey(todayISO())) {
        const [bs] = budgetStatus([b], selectList(st.items, 'txn'))
        const cname = categories.find((c) => c.id === t.category)?.name
        if (bs.status === 'over') msg = `⚠️ หมวด${cname}เกินงบแล้ว ${pmoney(-bs.left, { decimals: false })}`
        else if (bs.status === 'warn') msg = `⚠️ หมวด${cname}ใช้ไป ${Math.round(bs.ratio * 100)}% ของงบ เหลือ ${pmoney(bs.left, { decimals: false })}`
      }
    }
    showToast(msg)
    sfx('save')
    if (!editing) coinTo(t.kind)
    onClose()
  }

  const del = () => { remove(initial.id); onClose() }

  return (
    <Sheet open={open} onClose={onClose} title={editing ? 'แก้ไขรายการ' : 'บันทึกรายการ'}
      footer={
        <div className="flex gap-2">
          {editing && <Button variant="danger" onClick={del} className="px-4"><Trash2 size={18} /> ลบ</Button>}
          <Button onClick={save} disabled={!valid} className="flex-1"><Check size={18} /> {editing ? 'บันทึกการแก้ไข' : 'บันทึก'}</Button>
        </div>
      }>
      {editing && initial.review && (() => {
        const twin = (initial.review.maybe || []).map((id) => txns.find((t) => t.id === id)).find(Boolean)
        const SRC = ['src', 'ref', 'time', 'bankBal', 'bankLast4', 'fee', 'mailId', 'counterparty']
        const same = () => { const extra = Object.fromEntries(SRC.filter((k) => initial[k] !== undefined).map((k) => [k, initial[k]])); put('txn', { ...twin, ...extra }); remove(initial.id, { label: 'รวมเป็นรายการเดียวแล้ว' }); onClose() }
        const diff = () => { const { review, ...rest } = initial; void review; put('txn', rest); onClose() }
        return (
          <div className="rounded-xl bg-amber-50 text-amber-900 text-xs px-3 py-2 mb-3 space-y-2" data-testid="review-banner">
            <div>อีเมลธนาคารรายการนี้ยอดเท่ากับรายการที่คุณพิมพ์เองในวันใกล้กัน{twin ? <> คือ “<b>{twin.note || 'ไม่มีชื่อ'}</b>” วันที่ {twin.date} ยอด {pmoney(twin.amount)}</> : ''} ระบบไม่รวมให้เอง เพราะชื่อผู้รับไม่ตรงกัน</div>
            <div className="flex gap-2">
              {twin && <Button variant="ghost" className="!py-1.5 !text-xs" onClick={same}>เป็นรายการเดียวกัน (รวม)</Button>}
              <Button variant="ghost" className="!py-1.5 !text-xs" onClick={diff}>คนละรายการ</Button>
            </div>
          </div>
        )
      })()}
      <Segmented options={KINDS} value={f.kind} onChange={changeKind} />

      {/* amount */}
      <div className="mt-5 text-center">
        <div className="flex items-baseline justify-center gap-1" style={{ color: kindMeta.color }}>
          <span className="text-2xl font-semibold opacity-70">฿</span>
          {touch ? (
            <div className={`num text-5xl font-bold text-center w-full max-w-[300px] min-h-[60px] break-all ${f.amountStr ? '' : 'text-slate-300'}`}>{f.amountStr || '0'}</div>
          ) : (
            <input
              ref={amountRef}
              value={f.amountStr}
              onChange={(e) => set({ amountStr: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && save()}
              inputMode="decimal"
              placeholder="0"
              className="num bg-transparent outline-none text-5xl font-bold text-center w-full max-w-[280px] placeholder:text-slate-300"
            />
          )}
        </div>
        <div className="h-5 text-xs text-slate-500 num">
          {isExpr && valid ? `= ${pmoney(amount)}` : touch ? '' : 'พิมพ์สูตรได้ เช่น 120+45'}
        </div>
        {touch && <Numpad value={f.amountStr} onChange={(v) => set({ amountStr: v })} color={kindMeta.color} />}
      </div>

      {/* category */}
      {(f.kind === 'expense' || f.kind === 'income') && (
        <div className="mt-4">
          <div className="flex items-center justify-between"><Label>หมวดหมู่</Label><button onClick={() => setAllCats(!allCats)} className="text-xs text-sky-600 mb-1.5">{allCats ? 'ย่อ' : 'ทั้งหมด'}</button></div>
          {!allCats && (
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-5 px-5 pb-1">
              {orderedCats.slice(0, 10).map((c) => (
                <button key={c.id} onClick={() => set({ category: c.id })}
                  className={`shrink-0 flex items-center gap-1.5 pl-1.5 pr-3 py-1.5 rounded-full border transition ${f.category === c.id ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200'}`}>
                  <IconBadge name={c.icon} color={f.category === c.id ? '#ffffff' : c.color} size={24} icon={13} /><span className="text-sm">{c.name}</span>
                </button>
              ))}
              <button onClick={() => setAllCats(true)} className="shrink-0 px-3 py-1.5 rounded-full border border-dashed border-slate-300 text-sm text-slate-500">อื่น ๆ…</button>
            </div>
          )}
          <div className={`grid grid-cols-4 sm:grid-cols-6 gap-2 ${allCats ? '' : 'hidden'}`}>
            {cats.map((c) => (
              <button key={c.id} onClick={() => set({ category: c.id })}
                className={`flex flex-col items-center gap-1.5 py-2.5 px-1 rounded-2xl border transition ${f.category === c.id ? 'bg-slate-900/[.06] border-slate-300' : 'border-transparent hover:bg-slate-900/[.04]'}`}>
                <IconBadge name={c.icon} color={c.color} size={36} icon={17} />
                <span className="text-[11px] leading-tight text-center line-clamp-2 text-slate-600">{c.name}</span>
              </button>
            ))}
          </div>
          {taxHint && (
            <div className="mt-2 flex items-center gap-2 text-xs rounded-xl px-3 py-2 bg-emerald-50 text-emerald-800" data-testid="tax-hint">
              <span>🧾</span><span className="flex-1">รายการนี้ <b>ลดหย่อนภาษีได้</b> ({taxHint.name}{taxHint.tip ? ` · ${taxHint.tip}` : ''}) แอปจะนับให้ในหน้าภาษี</span>
            </div>
          )}
          {budgetLine && (
            <div className={`mt-2 flex items-center gap-2 text-xs rounded-xl px-3 py-2 ${budgetLine.after >= 1 ? 'bg-rose-50 text-rose-700' : budgetLine.after >= 0.8 ? 'bg-amber-50 text-amber-700' : 'bg-slate-900/[.04] text-slate-600'}`} data-testid="budget-line">
              <div className="flex-1 min-w-0 truncate">งบ{budgetLine.name}เดือนนี้ เหลือ <b className="num">{pmoney(budgetLine.left, { decimals: false })}</b>{amount > 0 ? <> → หลังรายการนี้ <b className="num">{pmoney(budgetLine.leftAfter, { decimals: false })}</b></> : null}</div>
              <div className="w-16 h-1.5 rounded-full bg-black/10 overflow-hidden shrink-0"><div className="h-full rounded-full" style={{ width: `${Math.min(100, budgetLine.after * 100)}%`, background: budgetLine.after >= 1 ? '#e11d48' : budgetLine.after >= 0.8 ? '#f59e0b' : 'var(--ac-mid)' }} /></div>
            </div>
          )}
        </div>
      )}

      {/* accounts */}
      {f.kind === 'expense' && (
        <div className="mt-4">
          <Label>จ่ายจาก</Label>
          <AccountChips accounts={accounts} balances={balances} value={f.account} onChange={(v) => set({ account: v })} filter={(a) => a.type !== 'loan'} />
          {selAcc?.type === 'credit' && (
            <button onClick={() => set({ earmark: !f.earmark })}
              className={`mt-3 w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition ${f.earmark ? 'bg-violet-400/10 border-violet-400/30' : 'bg-slate-900/[.025] border-slate-200/70'}`}>
              <ShieldCheck size={20} className={f.earmark ? 'text-violet-600' : 'text-slate-500'} />
              <div className="flex-1 text-sm">
                <div className="font-medium">กันเงินไว้จ่ายบัตรอัตโนมัติ</div>
                <div className="text-xs text-slate-500">ย้ายยอดนี้จาก “{accById[settings.earmarkFrom]?.name || 'เงินใช้ได้'}” ไป “{accById[T.reserve]?.name}” ทันที</div>
              </div>
              <div className={`w-11 h-6 rounded-full p-0.5 transition ${f.earmark ? 'bg-violet-400' : 'bg-slate-900/10'}`}>
                <div className={`w-5 h-5 rounded-full bg-white transition ${f.earmark ? 'translate-x-5' : ''}`} />
              </div>
            </button>
          )}
          <ReimbToggle f={f} set={set} amount={amount} people={people} onNewPerson={(name) => { const id = `person-${name.trim().toLowerCase().replace(/\s+/g, '-')}-${Date.now().toString(36)}`; put('person', { id, name: name.trim() }); set({ reimbWho: id }) }} />
        </div>
      )}

      {f.kind === 'income' && (
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <Label className="!mb-0">แบ่งเงินเข้ากระเป๋า</Label>
            <Segmented className="w-56 text-xs" value={f.autoSplit ? 'auto' : 'one'} onChange={(v) => set({ autoSplit: v === 'auto' })}
              options={[{ value: 'auto', label: 'แบ่งอัตโนมัติ' }, { value: 'one', label: 'เข้าที่เดียว' }]} />
          </div>
          {keepSplit && (
            <div className="rounded-xl bg-sky-50 text-sky-800 text-xs px-3 py-2 mb-2 flex items-center justify-between gap-2" data-testid="keep-split">
              <span>ใช้การแบ่งเงินเดิมของรายการนี้ (แก้แค่ชื่อหรือวันที่ ยอดในกระเป๋าไม่เปลี่ยน)</span>
              <button className="underline shrink-0" onClick={() => set({ resplit: true })}>คำนวณใหม่</button>
            </div>
          )}
          {f.autoSplit && !keepSplit ? (
            <WaterfallBox fin={fin} wf={wf} inv2={ammoOn ? inv2 : null} gap={baseSummary.gap} hasEm={!!emAcc} onEdit={(k, v) => set({ wfEdit: { ...(f.wfEdit || {}), [k]: v } })} onReset={() => set({ wfEdit: null })} />
          ) : !f.autoSplit ? (
            <AccountChips accounts={accounts} balances={balances} value={f.account} onChange={(v) => set({ account: v })} filter={(a) => !isDebt(a)} />
          ) : null}
        </div>
      )}

      {(f.kind === 'transfer' || f.kind === 'payment') && (
        <div className="mt-4 space-y-2">
          <Label>จาก</Label>
          <AccountChips accounts={accounts} balances={balances} value={f.account} onChange={(v) => set({ account: v })} filter={(a) => f.kind === 'transfer' || !isDebt(a)} />
          <div className="flex justify-center text-slate-500"><ArrowDown size={18} /></div>
          <Label>{f.kind === 'payment' ? 'จ่ายให้' : 'ไปที่'}</Label>
          <AccountChips accounts={accounts} balances={balances} value={f.to} onChange={(v) => set({ to: v })}
            filter={(a) => a.id !== f.account && (f.kind === 'transfer' || isDebt(a))} />
          {overpay > 0 && <div className="text-xs text-amber-800 bg-amber-50 rounded-xl px-3 py-2" data-testid="overpay-warn">ยอดนี้มากกว่าหนี้ที่ค้างอยู่ {pmoney(overpay)} ส่วนเกินจะทำให้ “{debtTo.name}” มียอดเป็นบวก (เครดิตเกิน) ถ้าไม่ได้ตั้งใจ แตะ “จ่ายเต็ม”</div>}
          {f.kind === 'payment' && debtTo && (
            <div className="flex flex-wrap gap-2 pt-1">
              {cycles[debtTo.id]?.billDue > 0 && (
                <button onClick={() => set({ amountStr: String(cycles[debtTo.id].billDue) })} className="px-3 py-1.5 rounded-xl bg-violet-50 text-violet-700 font-semibold hover:bg-violet-100 text-xs">
                  ยอดบิลรอบนี้ {pmoney(cycles[debtTo.id].billDue)}
                </button>
              )}
              {(balances[debtTo.id] || 0) < 0 && (
                <button onClick={() => set({ amountStr: String(-balances[debtTo.id]) })} className="px-3 py-1.5 rounded-xl bg-slate-900/[.04] hover:bg-slate-900/[.06] text-xs">
                  จ่ายเต็ม {pmoney(-balances[debtTo.id])}
                </button>
              )}
              {debtTo.type === 'loan' && debtTo.installment > 0 && (
                <button onClick={() => set({ amountStr: String(debtTo.installment) })} className="px-3 py-1.5 rounded-xl bg-slate-900/[.04] hover:bg-slate-900/[.06] text-xs">
                  ค่างวด {pmoney(debtTo.installment)}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* date + note */}
      {!more && <button onClick={() => setMore(true)} className="mt-4 text-sm text-sky-600">+ วันที่ / บันทึกช่วยจำ{f.date !== todayISO() ? ` (${f.date})` : ''}</button>}
      <div className={`mt-4 grid grid-cols-[1fr_1.4fr] gap-2 ${more ? '' : 'hidden'}`}>
        <div>
          <Label>วันที่</Label>
          <div className="relative">
            <input type="date" className="field pr-2" value={f.date} onChange={(e) => set({ date: e.target.value || todayISO() })} />
          </div>
        </div>
        <div>
          <Label>บันทึกช่วยจำ</Label>
          <input className="field" placeholder="เช่น ข้าวมันไก่" value={f.note} onChange={(e) => set({ note: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && save()} />
        </div>
      </div>
    </Sheet>
  )
}

// the debt reserve is automatic (filled first, as much as it misses); presets only split what is left
export const ALLOC_PRESETS = [
  { id: 'default', name: 'ค่าเริ่มต้น', pct: { reserve: 0, cash: 70, invest: 30 } },
  { id: 'easy', name: 'ใช้จ่ายสบาย', pct: { reserve: 0, cash: 85, invest: 15 } },
  { id: 'balance', name: 'สมดุล', pct: { reserve: 0, cash: 60, invest: 40 } },
  { id: 'invest', name: 'เน้นลงทุน', pct: { reserve: 0, cash: 50, invest: 50 } },
  { id: 'saver', name: 'ออมหนัก', pct: { reserve: 0, cash: 40, invest: 60 } },
]
const SLIDERS = BUCKETS.filter((b) => b.key !== 'reserve')
const samePct = (a, b) => SLIDERS.every((x) => (a?.[x.key] ?? 0) === (b?.[x.key] ?? 0))

/**
 * Split editor. `confirm` (settings): edits stay a draft — type, +/-, drag or pick a style — until "ยืนยัน",
 * and values are independent (the sum must reach 100). Without it (one-off income, onboarding) changes apply
 * at once and the other buckets rebalance to keep 100%.
 */
export function AllocationEditor({ pct: pct0, onPct, split, gap, compact = false, confirm = false, suggestion = null }) {
  const pct = normPct(pct0)
  const [draft, setDraft] = useState(pct)
  const [saved, setSaved] = useState(false)
  useEffect(() => { if (confirm && suggestion) { setDraft(normPct(suggestion.pct)); setSaved(false) } }, [suggestion]) // eslint-disable-line
  useEffect(() => { if (!confirm) setDraft(pct) }, [JSON.stringify(pct), confirm]) // eslint-disable-line
  const cur = confirm ? draft : pct
  const sum = SLIDERS.reduce((s, b) => s + (cur[b.key] || 0), 0)
  const dirty = confirm && !samePct(pct, draft)
  const setOne = (key, value) => {
    const v = Math.max(0, Math.min(100, Math.round(Number(String(value).replace(/[^0-9.]/g, '')) || 0)))
    if (confirm) { setDraft({ ...draft, [key]: v }); setSaved(false) } else onPct(rebalance(pct, key, v))
  }
  const pick = (p) => { if (confirm) { setDraft({ ...p.pct }); setSaved(false) } else onPct({ ...p.pct }) }
  const apply = () => { if (sum === 100 && dirty) { onPct({ ...draft }); setSaved(true) } }
  return (
    <div className={`rounded-2xl bg-slate-900/[.025] border border-slate-200/70 ${compact ? 'p-3' : 'p-4'}`} data-testid="alloc-editor">
      {!compact && (
        <div className="mb-3">
          <div className="text-xs text-slate-500 mb-1.5">สไตล์สำเร็จรูป</div>
          <div className="flex flex-wrap gap-1.5">
            {ALLOC_PRESETS.map((p) => (
              <button key={p.id} onClick={() => pick(p)} className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${samePct(cur, p.pct) ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200'}`}>{p.name}</button>
            ))}
          </div>
        </div>
      )}
      {/* ① debt first, automatic */}
      <div className="flex items-start gap-2 mb-4 rounded-xl bg-violet-50/70 border border-violet-200/70 px-3 py-2.5" data-testid="alloc-debt-first">
        <span className="text-[10px] font-bold w-4 h-4 grid place-items-center rounded-full bg-slate-900/[.06] text-slate-600 shrink-0 mt-0.5">1</span>
        <Icon name="shield" size={15} className="opacity-90 shrink-0 mt-0.5" />
        <div className="flex-1 text-xs text-slate-600 leading-relaxed">
          <b className="text-violet-700">กันชำระหนี้ อัตโนมัติ · ได้ก่อนเสมอ</b><br />
          เงินที่เข้ามาจะกันไว้จ่ายหนี้ให้ครบก่อน{gap !== undefined && <> (ตอนนี้ขาด <span className="num text-slate-900">{pmoney(gap)}</span>)</>} ครบแล้วจะไม่หักอีก ถ้ารูดบัตรเพิ่ม ระบบจะย้ายเงินใช้ได้มากันไว้ให้ทันที ไม่ยุ่งกับเงินลงทุน
        </div>
        {split && <span className="text-sm font-semibold num shrink-0">{pmoney(split.reserve)}</span>}
      </div>
      <div className="text-xs text-slate-500 mb-2">ส่วนที่เหลือแบ่งเป็น</div>
      <div className="flex h-2.5 rounded-full overflow-hidden mb-4 bg-slate-200/60">
        {SLIDERS.map((b) => <div key={b.key} style={{ width: `${((cur[b.key] || 0) / Math.max(100, sum)) * 100}%`, background: b.color }} className="transition-all" />)}
      </div>
      <div className="space-y-4">
        {SLIDERS.map((b) => (
          <div key={b.key}>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[10px] font-bold w-4 h-4 grid place-items-center rounded-full bg-slate-900/[.06] text-slate-600">{b.order}</span>
              <Icon name={b.icon} size={15} className="opacity-90" />
              <label htmlFor={`alloc-${b.key}`} className="text-sm flex-1" style={{ color: b.color }}>{b.label}</label>
              {split && <span className="text-sm font-semibold num">{pmoney(split[b.key])}</span>}
              <button type="button" onClick={() => setOne(b.key, (cur[b.key] || 0) - 5)} aria-label={`ลด ${b.label} 5%`} className="w-7 h-7 rounded-lg border border-slate-200 bg-white text-slate-600 font-bold leading-none">−</button>
              <input id={`alloc-${b.key}`} inputMode="numeric" value={cur[b.key] ?? 0} onFocus={(e) => e.target.select()}
                onChange={(e) => setOne(b.key, e.target.value)} data-testid={`alloc-in-${b.key}`}
                className="w-12 h-7 rounded-lg border border-slate-200 bg-white text-center text-sm font-semibold num" />
              <span className="text-xs text-slate-500">%</span>
              <button type="button" onClick={() => setOne(b.key, (cur[b.key] || 0) + 5)} aria-label={`เพิ่ม ${b.label} 5%`} className="w-7 h-7 rounded-lg border border-slate-200 bg-white text-slate-600 font-bold leading-none">+</button>
            </div>
            <input type="range" min="0" max="100" value={cur[b.key] || 0} className="slider" style={{ '--thumb': b.color }} aria-label={b.label}
              onChange={(e) => setOne(b.key, e.target.value)} />
          </div>
        ))}
      </div>
      {confirm && (
        <div className="mt-4 space-y-2">
          <div className={`text-sm font-semibold px-3 py-2 rounded-xl border border-dashed ${sum === 100 ? 'border-emerald-300 text-emerald-700 bg-emerald-50/60' : 'border-rose-300 text-rose-700 bg-rose-50/60'}`} data-testid="alloc-sum">
            {sum === 100 ? 'รวม 100% พอดี' : sum < 100 ? `รวม ${sum}% — ขาดอีก ${100 - sum}%` : `รวม ${sum}% — เกิน ${sum - 100}%`}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { setDraft(pct); setSaved(false) }} disabled={!dirty} className="flex-1 h-11 rounded-xl border border-slate-200 bg-white font-semibold text-sm disabled:opacity-40">ยกเลิก</button>
            <button type="button" onClick={apply} disabled={!dirty || sum !== 100} data-testid="alloc-confirm"
              className={`flex-[2] h-11 rounded-xl font-bold text-sm text-white ${saved && !dirty ? 'bg-teal-700' : 'bg-ac disabled:bg-slate-300'}`}>{saved && !dirty ? 'บันทึกแล้ว ✓' : 'ยืนยัน'}</button>
          </div>
          <div className="text-[11px] text-slate-500">ลาก พิมพ์ หรือเลือกสไตล์ได้ ค่าที่เปลี่ยนยังไม่บันทึกจนกว่าจะกด “ยืนยัน”</div>
        </div>
      )}
    </div>
  )
}

/** the Financial Waterfall for one income: debt gap first, then living / emergency / investment by phase; emergency and investment can be changed */
const WF_ROWS = [
  ['reserve', '① กันชำระหนี้ (ได้ก่อนเสมอ)', 'shield', '#7c3aed'],
  ['living', '② ใช้ชีวิต', 'wallet', '#059669'],
  ['emergency', '③ สำรองฉุกเฉิน', 'vault', '#16a34a'],
  ['invest', '④ ลงทุน', 'trending', '#0284c7'],
]
export function WaterfallBox({ fin, wf, inv2 = null, gap, hasEm, onEdit, onReset }) {
  const P = fin.P
  return (
    <div className="rounded-2xl bg-slate-900/[.025] border border-slate-200/70 p-3 space-y-2" data-testid="waterfall-box">
      <div className="text-xs text-slate-600">ขั้นการเงิน {P.n} · <b>{P.name}</b> · เงินสำรอง {monthsText(fin)} เดือน → หลังกันเงินจ่ายหนี้แล้ว ส่วนที่เหลือแบ่ง ใช้ชีวิต {P.living}% · สำรอง {P.emergency}% · ลงทุน {P.invest}%</div>
      {WF_ROWS.map(([k, label, icon, color]) => (
        <div key={k} className="flex items-center gap-2 text-sm" data-testid={`wf-${k}`}>
          <span style={{ color }} className="shrink-0"><Icon name={icon} size={15} /></span>
          <span className="flex-1" style={{ color }}>{label}</span>
          {wf && (k === 'emergency' || k === 'invest') && (k !== 'emergency' || hasEm)
            ? <input inputMode="decimal" className="w-28 h-8 rounded-lg border border-slate-200 bg-white text-right px-2 text-sm font-semibold num" value={wf[k]} data-testid={`wf-in-${k}`}
                onChange={(e) => onEdit(k, Number(String(e.target.value).replace(/[^0-9.]/g, '')) || 0)} />
            : <span className="text-sm font-semibold num">{wf ? pmoney(wf[k]) : '—'}</span>}
        </div>
      ))}
      {inv2 && wf?.invest > 0 && <div className="text-[11px] text-sky-700 pl-6" data-testid="wf-invest-split">→ ลงทุน DCA <b className="num">{pmoney(inv2.dca)}</b> · กระสุนรอจังหวะ <b className="num">{pmoney(inv2.ammo)}</b>{inv2.overflow > 0 ? ` (กระสุนเต็มเพดาน ${pmoney(inv2.cap)} แล้ว ส่วนที่เกิน ${pmoney(inv2.overflow)} ไปเข้า DCA)` : ''}</div>}
      {gap > 0 && <div className="text-[11px] text-violet-700">ตอนนี้เงินกันชำระหนี้ยังขาด {pmoney(gap)} · เงินที่คนอื่นยังไม่คืน ไม่นับรวม</div>}
      {wf?.livingBoost && <div className="text-[11px] text-emerald-700">ครั้งนี้แบ่งไว้ใช้ชีวิตมากกว่า {P.living}% เพราะเงินสำหรับค่าใช้จ่ายจำเป็นเดือนนี้ยังไม่พอ</div>}
      {!hasEm && P.emergency > 0 && <div className="text-[11px] text-amber-700">ยังไม่มีกระเป๋าสำรองฉุกเฉิน ส่วนนี้จะอยู่ในเงินใช้ได้ไปก่อน · สร้างได้ที่หน้ากระเป๋า</div>}
      {wf?.payDebtFirst && <div className="text-[11px] text-rose-700 font-semibold" data-testid="wf-paydebt">มีหนี้ดอกเบี้ยสูง ({wf.payDebtFirst.name} {wf.payDebtFirst.apr}%/ปี) แนะนำให้เอาส่วนลงทุนไปจ่ายหนี้ก่อน · ใส่ 0 ในช่องลงทุน แล้วเก็บเงินนั้นไว้จ่ายหนี้</div>}
      {wf?.edited && <button type="button" className="text-[11px] underline text-slate-500" onClick={onReset}>กลับไปใช้ตัวเลขตามขั้นการเงิน</button>}
    </div>
  )
}

/** "มีคนจะจ่ายคืน": part or all of this spending is someone else's; it becomes money they owe you. */
function ReimbToggle({ f, set, amount, people, onNewPerson }) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const r = f.reimbAll ? amount : Math.min(amount, Number(evalAmount(f.reimbStr)) || 0)
  return (
    <div className={`mt-3 rounded-2xl border transition ${f.reimbOn ? 'bg-amber-400/10 border-amber-400/40' : 'bg-slate-900/[.025] border-slate-200/80'}`} data-testid="reimb">
      <button onClick={() => set({ reimbOn: !f.reimbOn, reimbWho: f.reimbWho || people[0]?.id || '' })} className="w-full flex items-center gap-3 p-3 text-left" data-testid="reimb-toggle">
        <span className="text-xl">🤝</span>
        <div className="flex-1 text-sm">
          <div className="font-medium">มีคนจะจ่ายคืน</div>
          <div className="text-xs text-slate-500">{f.reimbOn ? 'ส่วนนี้ไม่นับเป็นรายจ่ายของคุณ และจะขึ้นเป็น "รอรับคืน"' : 'จ่ายแทนคนอื่นไปก่อน เช่น ภรรยาจะโอนคืน'}</div>
        </div>
        <div className={`w-11 h-6 rounded-full p-0.5 transition ${f.reimbOn ? 'bg-amber-500' : 'bg-slate-900/10'}`}><div className={`w-5 h-5 rounded-full bg-white transition ${f.reimbOn ? 'translate-x-5' : ''}`} /></div>
      </button>
      {f.reimbOn && (
        <div className="px-3 pb-3 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {people.map((p) => <button key={p.id} onClick={() => set({ reimbWho: p.id })} className={`text-xs px-3 py-1.5 rounded-xl border ${f.reimbWho === p.id ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200'}`} data-testid="reimb-person">{p.name}</button>)}
            {adding ? (
              <span className="flex gap-1"><input autoFocus className="field !py-1 !w-28 text-xs" value={name} onChange={(e) => setName(e.target.value)} placeholder="ชื่อ เช่น ภรรยา" data-testid="reimb-name" />
                <button className="text-xs px-2 rounded-xl bg-amber-500 text-[#2b1a08]" disabled={!name.trim()} onClick={() => { onNewPerson(name); setName(''); setAdding(false) }} data-testid="reimb-add">เพิ่ม</button></span>
            ) : <button onClick={() => setAdding(true)} className="text-xs px-3 py-1.5 rounded-xl border border-dashed border-slate-300 text-slate-500">+ เพิ่มคน</button>}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button onClick={() => set({ reimbAll: true })} className={`px-3 py-1.5 rounded-xl border ${f.reimbAll ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200'}`}>ทั้งหมด</button>
            <button onClick={() => set({ reimbAll: false })} className={`px-3 py-1.5 rounded-xl border ${!f.reimbAll ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200'}`}>บางส่วน</button>
            {!f.reimbAll && <input className="field !py-1 !w-24 num text-xs" inputMode="decimal" value={f.reimbStr} onChange={(e) => set({ reimbStr: e.target.value })} placeholder="จำนวน" />}
          </div>
          {amount > 0 && f.reimbWho && <div className="text-[11px] text-slate-600">รอรับคืน <b className="num">{pmoney(r)}</b>{amount - r > 0 ? <> · ส่วนของคุณ <b className="num">{pmoney(amount - r)}</b></> : ' · ไม่นับเป็นรายจ่ายของคุณ'}</div>}
          {!f.reimbWho && <div className="text-[11px] text-amber-700">เลือกหรือเพิ่มคนที่จะจ่ายคืนก่อน</div>}
        </div>
      )}
    </div>
  )
}
