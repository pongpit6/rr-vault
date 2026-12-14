// Card dragon HP split (owner, 14 Dec 2026): bill this cycle · new spending · corrections outside any bill. Fixtures only.
// Run: node tests/check-cardsplit.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const L = await s.ssrLoadModule('/src/lib/ledger.js')
  const card = { id: 'c1', type: 'credit', name: 'บัตรทดสอบ', statementDay: 20, dueDay: 5, opening: 0 }
  const cash = { id: 'a1', type: 'cash', name: 'เงินสด', opening: 0 }
  const accById = { c1: card, a1: cash }
  const tx = (o) => ({ id: Math.random().toString(36), createdAt: o.date, ...o })
  const txns = [
    tx({ kind: 'expense', account: 'c1', amount: 1000, date: '2026-11-10', category: 'cat-other' }),
    tx({ kind: 'adjust', account: 'c1', amount: -200, date: '2026-11-23', fix: true }),
    tx({ kind: 'expense', account: 'c1', amount: 300, date: '2026-11-25', category: 'cat-other' }),
  ]
  const c = L.cardCycle(card, txns, accById, {}, '2026-11-28')
  ok(c.billDue === 1000, `bill 1000 (${c.billDue})`)
  ok(c.newCycle === 300, `new spending 300 (${c.newCycle})`)
  ok(c.fixes === 200, `correction 200 (${c.fixes})`)
  ok(c.owed === 1500 && c.billDue + c.newCycle + c.fixes === c.owed, `parts add up to owed (${c.owed})`)
  // paying the bill leaves the other two parts
  const c2 = L.cardCycle(card, [...txns, tx({ kind: 'payment', account: 'a1', to: 'c1', amount: 1000, date: '2026-11-27' })], accById, {}, '2026-11-28')
  ok(c2.billDue === 0 && c2.newCycle === 300 && c2.fixes === 200, `after paying the bill: ${c2.billDue}/${c2.newCycle}/${c2.fixes}`)
  // a correction that lowers the debt shows as a negative part
  const c3 = L.cardCycle(card, [txns[0], tx({ kind: 'adjust', account: 'c1', amount: 50, date: '2026-11-23', fix: true })], accById, {}, '2026-11-28')
  ok(c3.fixes === -50 && c3.billDue + c3.newCycle + c3.fixes === c3.owed, `credit correction: ${c3.billDue}/${c3.newCycle}/${c3.fixes}/${c3.owed}`)
} finally { await s.close() }
console.log(`check-cardsplit: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
