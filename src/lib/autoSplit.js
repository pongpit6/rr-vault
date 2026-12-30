/**
 * K PLUS incomes are split by the Financial Waterfall automatically (owner, 7 Dec 2026), the same way as an income typed in
 * with "แบ่งอัตโนมัติ". The email function cannot see balances, so it marks the income splitPending and the app splits it
 * on the next open. Only incomes landing in the main email wallet are split (a bank account mapped to its own wallet stays whole),
 * and not while the owner still has to check a possible duplicate (review).
 */
import { quietly } from './appSounds'
import { useEffect } from 'react'
import { computeBalances, summarize, computeReceivables, rebalanceReserve } from './ledger'
import { financeState, splitIncome } from './waterfall'
import { emailCfg } from './bankcheck'

export function planEmailSplits({ accounts, txns, settings, catById = {}, portfolioValue = 0 }) {
  const cfg = emailCfg(settings)
  const due = txns.filter((t) => t.kind === 'income' && t.src === 'email' && t.splitPending && !t.split && !t.review && t.account === cfg.account && t.amount > 0)
  if (!due.length) return []
  const accById = Object.fromEntries(accounts.map((a) => [a.id, a]))
  const out = []
  let done = txns
  for (const t of due.sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')))) {
    const others = done.filter((x) => x.id !== t.id)
    const recv = computeReceivables(others, accById)
    const bal = rebalanceReserve(accounts, computeBalances(accounts, others, settings), settings, recv).bal
    const summary = summarize(accounts, bal, recv)
    const fin = financeState({ accounts, balances: bal, summary, txns: others, catById, settings, portfolioValue })
    const r = splitIncome({ amount: t.amount, category: t.category, account: t.account, fin, summary, balances: bal, settings, accById, txns: others, excludeId: t.id })
    const next = { ...t, split: r.split, alloc: r.alloc, account: r.account }
    delete next.splitPending
    if (next.alloc.ammoCap === undefined) delete next.alloc.ammoCap
    out.push(next)
    done = [...others, next] // later incomes see this one already split
  }
  return out
}

/** runs in the app: splits pending K PLUS incomes once they arrive */
export function useAutoSplitEmail({ accounts, txns, settings, catById, portfolioValue, put }) {
  const key = txns.filter((t) => t.splitPending).map((t) => t.id).join(',')
  useEffect(() => {
    if (!key || !settings?.allocation) return
    quietly(() => { for (const t of planEmailSplits({ accounts, txns, settings, catById, portfolioValue })) put('txn', t) })
  }, [key]) // eslint-disable-line
}
