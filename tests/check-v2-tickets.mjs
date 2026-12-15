// V2 spec ch. 13 ticket receipts: one-time rewards over the weekly cap stay pending and pay in a later week. Run: node tests/check-v2-tickets.mjs
import { createServer } from 'vite'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const M = await sv.ssrLoadModule('/src/lib/missions.js'), W1 = '2026-12-14', W2 = '2026-12-21'
  const at = (got, bal = 12) => ({ week: W1, got, bal })
  let r = M.claimTickets(at(27), 3, W1, 'cp:a:gold', true); ok(r.added === 3 && r.pending === 0, '27+3 pays 3')
  r = M.claimTickets(at(29), 3, W1, 'cp:a:gold', true); ok(r.added === 1 && r.pending === 2 && r.tickets.bal === 13 && M.ticketsPending(r.tickets) === 2, '29+3 pays 1, 2 pending')
  const r2 = M.claimTickets(r.tickets, 3, W1, 'cp:a:gold', true); ok(r2.dup && r2.added === 0 && M.ticketsPending(r2.tickets) === 2, 'same receipt never pays twice')
  r = M.claimTickets(at(30), 3, W1, 'boss:x:75', true); ok(r.added === 0 && r.pending === 3, '30+3 all pending')
  // spec example: week 29, bag 12, gold 3 → pay 1 (13), pending 2; exchange 10 → bag 3; Monday → bag 5, 2/30, pending 0
  r = M.claimTickets(at(29, 12), 3, W1, 'cp:s:gold', true); let t = { ...r.tickets, bal: r.tickets.bal - 10 }
  ok(t.bal === 3 && M.ticketsLeftWeek(t, W1) === 0, 'exchange does not give quota back')
  t = M.settleTickets(t, W2); ok(t.bal === 5 && t.got === 2 && M.ticketsPending(t) === 0, 'Monday: 5 held, 2/30, nothing pending')
  ok(M.settleTickets(t, W2) === t, 'settle is idempotent within a week')
  // repeatable sources: capped, nothing kept
  r = M.addTickets(at(29), 3, W1); ok(r.added === 1 && r.over === 2 && !M.ticketsPending(r.tickets), 'repeatable 29+3: 1 paid, 2 capped')
  // copper → silver → gold steps never exceed 3 in total
  let tt = at(0, 0); for (const [k, v] of [['bronze', 1], ['silver', 1], ['gold', 1]]) tt = M.claimTickets(tt, v, W1, `cp:q:${k}`, true).tickets
  ok(tt.got === 3, 'bronze→silver→gold pays 3 in all')
  // pending larger than a week's room rolls on
  t = M.settleTickets({ week: W1, got: 30, bal: 0, pend: [{ key: 'a', n: 25, at: 1 }, { key: 'b', n: 10, at: 2 }] }, W2)
  ok(t.got === 30 && t.bal === 30 && M.ticketsPending(t) === 5 && t.pend[0].key === 'b', 'oldest first, rest rolls on')
} finally { await sv.close() }
console.log(`${n - fails}/${n} V2 ticket checks passed`)
process.exit(fails ? 1 : 0)
