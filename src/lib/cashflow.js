/**
 * "ใช้ได้วันละเท่าไหร่" and the 30-day line (formula approved by the owner, 23 Dec 2026). Reads only, writes nothing.
 *
 * Spend a day = (ใช้ได้เลย − what must be paid before the next payday and is not set aside yet) ÷ days to payday, today included; never below 0.
 *  - ใช้ได้เลย = the cash wallets, the same number as the home page (the debt reserve is already taken out by ledger.rebalanceReserve).
 *  - Must be paid = regular payments and card installments that will leave a cash wallet, plus the part of debt dues larger than the reserve.
 *    A regular payment on a card counts too: its amount moves from cash to the reserve the day it is charged (ledger.postingsOf).
 * 30-day line = yesterday − known payments of the day + salary on payday − usual spending a day (last 30 days, without the payments counted above).
 *  - Salary = the part of the latest recorded salary that landed in ใช้ได้เลย, so the line stays on the same scale as its starting point.
 *  - A loan's installment lowers ใช้ได้เลย on its due day: the reserve pays it, then fills up again for the next one.
 */
import { round2, todayISO } from './format'
import { postingsOf } from './ledger'
import { addCycle, thbOf } from './subs'
import { schedule } from './installments'
import { daysToPayday, finSettings, REGULAR_INCOME } from './waterfall'

const DAY = 864e5
export const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10)
const between = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY)
export const MIN_HISTORY = 7

/** how much one record takes out of the cash wallets */
const cashOut = (t, accById, settings) => round2(-postingsOf(t, accById, settings).reduce((s, p) => s + (accById[p.acc]?.type === 'cash' && !accById[p.acc].archived ? p.amt : 0), 0))

/** average spending a day over the last 30 finished days (fewer when the history is shorter), without regular payments and installments */
export function usualDaily(txns, accById, settings, today = todayISO()) {
  const first = txns.reduce((m, t) => (t.date && (!m || t.date < m) ? t.date : m), null)
  const days = first ? Math.min(30, between(first, today)) : 0
  if (days < MIN_HISTORY) return { perDay: 0, days, ready: false }
  const from = addDays(today, -days); let sum = 0
  for (const t of txns) if (t.kind === 'expense' && !t.subId && !t.instOf && t.category !== 'cat-sub' && t.date >= from && t.date < today) sum += Math.max(0, cashOut(t, accById, settings))
  return { perDay: round2(sum / days), days, ready: true }
}

/** known payments from today on: [{ date, name, amount, kind }], amount = what leaves ใช้ได้เลย */
export function knownPayments({ accounts, accById, balances, subs, cycles = {}, settings, fx, reserve = 0, days = 30, today = todayISO() }) {
  const end = addDays(today, days), out = [], add = (date, name, amount, kind, ref) => { if (amount > 0.005 && date <= end) out.push({ date: date < today ? today : date, name, amount: round2(amount), kind, ref }) }
  for (const s of subs) {
    if (!s.active || !s.nextDate || !s.amount) continue
    for (let d = s.nextDate, i = 0; d <= end && i < 60; d = addCycle(d, s.cycle), i++) add(d, s.name, cashOut({ kind: 'expense', amount: thbOf(s, fx), account: s.account }, accById, settings), 'sub', s)
  }
  for (const a of accounts) {
    if (a.archived || a.type !== 'loan' || !a.viaCard || !accById[a.viaCard]) continue
    for (const p of schedule(a, accById[a.viaCard])) if (p.date > today) add(p.date, `ค่างวด ${a.name}`, cashOut({ kind: 'transfer', amount: a.instPrincipal, account: a.viaCard, to: a.id, earmark: true }, accById, settings) + cashOut({ kind: 'expense', amount: a.instInterest, account: a.viaCard }, accById, settings), 'inst', a)
  }
  // debt dues: the reserve pays first, only what it cannot cover comes out of cash
  const dues = [], dueOn = (iso, day) => { const [y, m] = iso.split('-').map(Number); return `${iso.slice(0, 8)}${String(Math.min(day, new Date(y, m, 0).getDate())).padStart(2, '0')}` }
  for (const a of accounts) {
    const owed = -(balances[a.id] || 0), c = cycles[a.id]
    if (a.archived || !a.dueDay || a.viaCard || !(a.type === 'credit' || a.type === 'loan') || owed <= 0) continue
    if (c) { if (c.billDue > 0) dues.push({ date: c.dueDate, account: a, amount: c.billDue }); continue }
    let d = dueOn(today, a.dueDay); if (d < today) d = dueOn(addCycle(`${today.slice(0, 8)}01`, 'monthly'), a.dueDay)
    if (d <= end) dues.push({ date: d, account: a, amount: a.type === 'loan' && a.installment ? Math.min(owed, Number(a.installment)) : owed })
  }
  for (const a of accounts) { const c = cycles[a.id]; if (!a.archived && a.type === 'credit' && a.dueDay && c?.newCycle > 0 && c.nextDueDate <= end) dues.push({ date: c.nextDueDate, account: a, amount: c.newCycle }) }
  let left = Math.max(0, reserve)
  const covered = []
  for (const u of dues.sort((x, y) => x.date.localeCompare(y.date))) {
    const paid = Math.min(left, u.amount); left -= paid
    if (paid > 0.005) covered.push({ date: u.date < today ? today : u.date, name: u.account.name, amount: round2(paid) })
    add(u.date, `${u.account.name} (ส่วนที่ยังกันไม่ครบ)`, u.amount - paid, 'short', u.account)
    if (u.account.type === 'loan' && Number(u.account.installment) > 0) { // the reserve fills up again for the next installment
      const next = Math.min(Number(u.account.installment), Math.max(0, -(balances[u.account.id] || 0) - u.amount)); add(u.date, `กันงวดถัดไป ${u.account.name}`, next, 'refill', u.account)
    }
  }
  return { list: out.sort((x, y) => x.date.localeCompare(y.date)), covered }
}

/** the latest recorded salary and the part of it that reached ใช้ได้เลย (what filled the reserve goes back to cash once debts need no more) */
export function lastSalary(txns, accById, settings, gap = 0) {
  const t = txns.filter((x) => x.kind === 'income' && x.category === REGULAR_INCOME && x.amount > 0).sort((a, b) => b.date.localeCompare(a.date))[0]
  if (!t) return null
  const part = postingsOf(t, accById, settings).reduce((s, p) => s + (['cash', 'reserve'].includes(accById[p.acc]?.type) ? p.amt : 0), 0)
  return { date: t.date, full: round2(t.amount), toCash: round2(Math.max(0, part - Math.max(0, gap))) }
}

export function cashflow({ accounts, txns, accById, balances, summary, subs, cycles, settings, fx = 34, days = 30, today = todayISO() }) {
  const cash = round2(summary.byType.cash || 0), payday = finSettings(settings).payday, toPay = daysToPayday(payday, today), payDate = addDays(today, toPay)
  const { list, covered } = knownPayments({ accounts, accById, balances, subs, cycles, settings, fx, reserve: summary.reserve, days: Math.max(days, toPay), today })
  // money set aside for a loan's next installment is not due before payday, so it is only in the line
  const before = list.filter((x) => x.date < payDate && x.kind !== 'refill'), must = round2(before.reduce((s, x) => s + x.amount, 0))
  const free = round2(cash - must), perDay = Math.max(0, Math.floor(free / toPay))
  const usual = usualDaily(txns, accById, settings, today), salary = lastSalary(txns, accById, settings, summary.gap)
  // payday has just passed and the salary is not written down yet: expect it tomorrow
  const lastPay = (() => { const [y, m] = today.split('-').map(Number), at = `${today.slice(0, 8)}${String(Math.min(payday, new Date(y, m, 0).getDate())).padStart(2, '0')}`; return at })()
  const waiting = !!salary && lastPay <= today && between(lastPay, today) <= 5 && !txns.some((t) => t.kind === 'income' && t.category === REGULAR_INCOME && t.date >= lastPay)
  const line = []
  let v = cash
  for (let i = 0; i <= days; i++) {
    const date = addDays(today, i), pays = list.filter((x) => x.date === date), out = pays.reduce((s, x) => s + x.amount, 0)
    const inn = salary && (date === payDate || (waiting && i === 1)) ? salary.toCash : 0
    v = round2(v - out + inn - (i ? usual.perDay : 0)) // today's own spending is already out of the wallets
    line.push({ date, v, out: round2(out), inn, pays })
  }
  const low = line.reduce((a, b) => (b.v < a.v ? b : a))
  return { cash, must, before, covered, free, perDay, toPay, payDate, usual, salary, waiting, line, low, ready: usual.ready }
}
