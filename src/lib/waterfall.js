/**
 * Financial Waterfall + Dynamic Allocation (the owner's spec, Dec 2026).
 * Every baht has one job: Debt (the reserve), Living (spendable), Emergency (its own wallet), Investment.
 * Income first fills what the debt reserve still misses; the rest is split by the security phase:
 *   phase 1  emergency < 1 month            living 50 · emergency 40 · invest 10
 *   phase 2  1 to under 3 months            50 · 30 · 20
 *   phase 3  3 months to under the target   50 · 20 · 30
 *   phase 4  target reached                 50 · 0 · 50
 * Security and investing grow together from phase 1: the safer life gets, the bigger the investing share, without cutting living.
 * Living takes more than 50% when this month's essential spending is not covered yet.
 * Emergency months = emergency wallets ÷ (essential spending + loan installments) per month, without counting anything twice.
 * Money other people owe you is not cash and never counts toward the debt reserve.
 * Nothing here writes data; it only reads balances and history.
 */
import { round2, monthKey, shiftMonth, todayISO } from './format'

export const FIN_DEFAULTS = { emergencyMonths: 6, aprHigh: 15, fiMult: 25, payday: 28, dcaPct: 50, ammoCapMonths: 12 }
export const EMERGENCY_STEPS = [1, 3, 6, 9, 12]
export const INVEST_MILESTONES = [100000, 500000, 1000000]
export const PHASES = [
  null,
  { n: 1, name: 'ตั้งหลัก', living: 50, emergency: 40, invest: 10, when: 'เงินสำรองต่ำกว่า 1 เดือน' },
  { n: 2, name: 'สร้างเกราะ', living: 50, emergency: 30, invest: 20, when: 'เงินสำรอง 1 ถึงไม่ถึง 3 เดือน' },
  { n: 3, name: 'มั่นคง', living: 50, emergency: 20, invest: 30, when: 'เงินสำรอง 3 เดือนขึ้นไป แต่ยังไม่ถึงเป้า' },
  { n: 4, name: 'สร้างอิสรภาพ', living: 50, emergency: 0, invest: 50, when: 'เงินสำรองครบเป้าแล้ว' },
]
/** categories that are essential unless the owner changes them (category.essential overrides); uncategorized counts as essential to stay on the safe side */
export const DEFAULT_ESSENTIAL = new Set(['cat-food', 'cat-travel', 'cat-fuel', 'cat-grocery', 'cat-bills', 'cat-phone', 'cat-home', 'cat-health', 'cat-edu', 'cat-fee', 'cat-uncat'])
export const isEssential = (c) => (c ? (typeof c.essential === 'boolean' ? c.essential : DEFAULT_ESSENTIAL.has(c.id)) : false)
/** payday comes from Settings → วันเงินเดือนออก (one place for the whole app) */
export const finSettings = (settings) => ({ ...FIN_DEFAULTS, ...(settings?.finance || {}), payday: settings?.payday?.day || settings?.finance?.payday || FIN_DEFAULTS.payday })

/** average monthly spending (all, essential) over the last 3 finished months that have spending; falls back to this month's pace */
export function spendingPace(txns, catById, today = todayISO()) {
  const cur = monthKey(today), keys = [1, 2, 3].map((i) => shiftMonth(cur, -i))
  const by = Object.fromEntries([cur, ...keys].map((k) => [k, { all: 0, ess: 0 }]))
  for (const t of txns) {
    if (t.kind !== 'expense') continue
    const r = by[monthKey(t.date)]; if (!r) continue
    r.all += t.amount; if (isEssential(catById[t.category])) r.ess += t.amount
  }
  const done = keys.filter((k) => by[k].all > 0)
  if (done.length) return { all: round2(done.reduce((s, k) => s + by[k].all, 0) / done.length), ess: round2(done.reduce((s, k) => s + by[k].ess, 0) / done.length), months: done.length, thisMonthEss: round2(by[cur].ess) }
  const day = Number(today.slice(8, 10)) || 1, dim = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0).getDate()
  const k = dim / Math.max(1, day)
  return { all: round2(by[cur].all * k), ess: round2(by[cur].ess * k), months: 0, thisMonthEss: round2(by[cur].ess) }
}

/** the whole picture: phase, months of safety, debt readiness, investment, freedom */
export function financeState({ accounts, balances, summary, txns, catById, settings, portfolioValue = 0, today = todayISO() }) {
  const S = finSettings(settings)
  const live = accounts.filter((a) => !a.archived)
  const sumType = (type) => round2(live.filter((a) => a.type === type).reduce((s, a) => s + (balances[a.id] || 0), 0))
  const pace = spendingPace(txns, catById, today)
  // loan installments are added once; card spending is already in the expenses (no double count)
  const loans = live.filter((a) => a.type === 'loan' && (balances[a.id] || 0) < 0)
  const debtMonthly = round2(loans.reduce((s, a) => s + (a.viaCard ? Number(a.instPrincipal) || 0 : Number(a.installment) || 0), 0))
  const monthly = round2(pace.ess + debtMonthly)
  const emergency = sumType('emergency'), emergencyWallets = live.filter((a) => a.type === 'emergency')
  // no spending history yet: months are unknown (not 'forever'), so the phase stays 1 until a month of spending is known
  const unknown = !(monthly > 0)
  const months = unknown ? 0 : emergency / monthly
  const target = S.emergencyMonths, targetAmt = round2(monthly * target)
  const phase = months < 1 ? 1 : months < 3 ? 2 : months < target ? 3 : 4
  const nextStep = EMERGENCY_STEPS.find((m) => m > months && m <= Math.max(target, 12)) || null
  const cash = sumType('cash'), investCash = sumType('invest'), invest = round2(investCash + portfolioValue)
  const fiTarget = round2(pace.all * 12 * S.fiMult)
  // high-interest debt comes before investing: loans at or above the APR line (cards are covered in full by the reserve first)
  const highDebt = loans.filter((a) => (Number(a.apr) || 0) >= S.aprHigh).map((a) => ({ id: a.id, name: a.name, apr: Number(a.apr), owed: round2(-(balances[a.id] || 0)) }))
  return {
    S, phase, P: PHASES[phase], months: round2(months), unknown, monthly, essMonthly: pace.ess, debtMonthly, spendMonthly: pace.all, paceMonths: pace.months, thisMonthEss: pace.thisMonthEss,
    emergency, emergencyWallets, target, targetAmt, emergencyPct: targetAmt > 0 ? Math.min(1, emergency / targetAmt) : emergency > 0 ? 1 : 0, nextStep,
    cash, invest, investCash, fiTarget, fiPct: fiTarget > 0 ? Math.min(1, invest / fiTarget) : 0, nextInvest: INVEST_MILESTONES.find((x) => x > invest) || null,
    debts: summary.debts, debtReady: summary.coverage, reserve: summary.reserve, debtTarget: summary.target, gap: summary.gap,
    net: summary.net, receivable: summary.receivable || 0, highDebt,
    /** months you could live with no income: everything you can spend without selling investments */
    runway: monthly > 0 ? round2((emergency + Math.max(0, cash)) / monthly) : 0,
  }
}

/**
 * split one income: ① debt gap ② living (≥ 50%, more if this month's essentials are not covered by spendable cash)
 * ③ emergency / investment by phase; with high-interest debt the investment part is flagged as "pay that debt first".
 */
export function waterfallSplit(amount, F, cashNow = F.cash) {
  const amt = round2(amount)
  const reserve = round2(Math.min(amt, Math.max(0, F.gap || 0)))
  const rest = round2(amt - reserve)
  const short = Math.max(0, F.essMonthly - Math.max(0, cashNow)) // essentials of a month not yet covered by spendable money
  const living = round2(Math.min(rest, Math.max(rest * F.P.living / 100, short)))
  const left = round2(rest - living), w = F.P.emergency + F.P.invest
  const emShare = w > 0 ? round2(left * F.P.emergency / w) : 0
  const invest = round2(left - emShare)
  const emergency = F.emergencyWallets.length ? emShare : 0 // no emergency wallet yet: that share stays spendable until one exists
  const livingFinal = round2(amt - reserve - emergency - invest)
  return { reserve, living: livingFinal, emergency, invest, payDebtFirst: invest > 0 && F.highDebt.length ? F.highDebt[0] : null, livingBoost: living > rest * F.P.living / 100 + 0.005 }
}

/**
 * The investment part splits again: DCA (buy on schedule) and กระสุนรอจังหวะ (cash kept for a deep dip, "ไม้สอง").
 * The ammo wallet stops filling at ammoCapMonths × the DCA part of this income (≈ that many months of DCA when pay comes monthly);
 * past the cap the money flows to DCA so it never sits idle. Off when no ammo wallet is set.
 */
export function investSplit(invest, S, ammoBal = 0, on = true, fixedCap = null) {
  const amt = round2(invest || 0)
  if (!on || !(amt > 0)) return { dca: amt, ammo: 0, overflow: 0, cap: null }
  const dca0 = round2(amt * (S.dcaPct ?? 50) / 100), ammo0 = round2(amt - dca0)
  // a side income uses the cap set by the regular income (fixedCap), so a small extra payment never shrinks the cap
  const cap = S.ammoCapMonths > 0 ? (fixedCap > 0 ? fixedCap : dca0 > 0 ? round2(S.ammoCapMonths * dca0) : null) : null
  const room = cap == null ? ammo0 : Math.max(0, round2(cap - Math.max(0, ammoBal)))
  const ammo = round2(Math.min(ammo0, room))
  return { dca: round2(amt - ammo), ammo, overflow: round2(ammo0 - ammo), cap }
}
/** the ammo cap as set by the latest regular income (salary) that was split; any split income when there is no salary yet */
export const ammoCapOf = (txns) => { const all = txns.filter((x) => x.kind === 'income' && x.alloc?.ammoCap > 0).sort((a, b) => b.date.localeCompare(a.date)), t = all.find((x) => x.category === REGULAR_INCOME) || all[0]; return t ? t.alloc.ammoCap : 0 }
export const REGULAR_INCOME = 'cat-salary'
/** emergency months as text: unknown until there is spending history */
export const monthsText = (F, full = 'เต็ม') => (F.unknown ? 'ยังไม่ทราบ' : F.months >= 99 ? full : F.months.toFixed(1))
/** the payday cycles (start dates, newest first) going back n cycles from today */
export function paydayCycles(payday = 28, n = 14, today = todayISO()) {
  const [y, m, d] = today.split('-').map(Number)
  const at = (yy, mm) => { const x = new Date(Date.UTC(yy, mm - 1, Math.min(payday, new Date(yy, mm, 0).getDate()))); return x.toISOString().slice(0, 10) }
  let yy = y, mm = m
  if (today < at(y, m)) { mm -= 1; if (mm < 1) { mm = 12; yy -= 1 } }
  const out = []
  for (let i = 0; i < n; i++) { out.push(at(yy, mm)); mm -= 1; if (mm < 1) { mm = 12; yy -= 1 } }
  void d
  return out
}
/**
 * DCA status: was something bought from the DCA wallet in this payday cycle, and how many cycles in a row (the current cycle
 * only counts once done, so an unfinished current cycle never breaks the streak).
 */
export function dcaStatus(txns, dcaAcc, payday = 28, today = todayISO()) {
  const cy = paydayCycles(payday, 25, today)
  const buys = txns.filter((t) => t.kind === 'trade' && t.side === 'buy' && t.account === dcaAcc && !t.backfill).map((t) => t.date)
  const hit = (i) => buys.some((d) => d >= cy[i] && (i === 0 ? d <= today : d < cy[i - 1]))
  const doneNow = hit(0)
  let streak = doneNow ? 1 : 0
  for (let i = 1; i < cy.length; i++) { if (hit(i)) streak++; else break }
  return { cycleStart: cy[0], doneNow, streak }
}

/** days from today until the next payday (day of month, clamped to month end) */
export function daysToPayday(payday = 28, today = todayISO()) {
  const [y, m, d] = today.split('-').map(Number)
  const at = (yy, mm) => new Date(yy, mm - 1, Math.min(payday, new Date(yy, mm, 0).getDate()))
  const now = new Date(y, m - 1, d), next = d < Math.min(payday, new Date(y, m, 0).getDate()) ? at(y, m) : at(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1)
  return Math.max(1, Math.round((next - now) / 86400000))
}
/**
 * One-time re-sort of money already in the living wallet so it matches the current phase (no income, no expense: only transfers).
 * Living keeps max(50%, essential spending until the next payday); the rest goes emergency : investment by the phase ratio.
 * Debt reserve and existing investment are never touched.
 */
export function rebalancePlan(F, cash, today = todayISO()) {
  const days = daysToPayday(F.S.payday, today)
  const floor = round2(F.essMonthly * days / 30)
  const pool = Math.max(0, round2(cash))
  const living = round2(Math.min(pool, Math.max(pool * F.P.living / 100, floor)))
  const left = round2(pool - living), w = F.P.emergency + F.P.invest
  const emergency = w > 0 ? round2(left * F.P.emergency / w) : 0
  return { days, floor, pool, living, emergency, invest: round2(left - emergency), floorWins: floor > pool * F.P.living / 100 }
}

/**
 * The Waterfall split of one income, as TxnForm does it without manual edits: ① debt gap ② living ③ emergency / investment by phase,
 * investment into DCA + ammo. Buckets that share a wallet are merged; a missing or archived wallet sends its part to spendable cash;
 * the parts always add up to the income. Used for K PLUS incomes, which are split automatically (owner, 7 Dec 2026).
 * fin: financeState; summary: summarize() of the balances WITHOUT this income; balances: same.
 */
export function splitIncome({ amount, category, account, fin, summary, balances, settings, accById, txns = [], excludeId = null }) {
  const T = settings.allocation?.targets || {}
  const live = (k) => (k && accById[k] && !accById[k].archived ? k : null)
  const emAcc = live(T.emergency) || fin.emergencyWallets?.[0]?.id
  const wf = waterfallSplit(amount, { ...fin, gap: summary.gap }, balances[T.cash] || 0)
  const ammoOn = !!(live(T.ammo) && T.ammo !== T.invest)
  const regCap = category === REGULAR_INCOME ? null : ammoCapOf(txns.filter((t) => t.id !== excludeId && t.category === REGULAR_INCOME)) || null
  const inv2 = investSplit(wf.invest, finSettings(settings), balances[T.ammo] || 0, ammoOn, regCap)
  const home = live(T.cash) || live(account) || account
  const merged = {}
  ;[[T.reserve, wf.reserve], [T.cash, wf.living], [emAcc || T.cash, wf.emergency], [T.invest, inv2.dca], [T.ammo, inv2.ammo]].forEach(([k, v]) => { if (v) { const a = live(k) || home; merged[a] = round2((merged[a] || 0) + v) } })
  const off = round2(amount - Object.values(merged).reduce((x, v) => x + v, 0))
  if (off) merged[home] = round2((merged[home] || 0) + off)
  return { split: merged, alloc: { wf: 1, phase: fin.phase, ammoCap: ammoOn && inv2.cap ? inv2.cap : undefined, auto: 'email' }, account: home }
}
