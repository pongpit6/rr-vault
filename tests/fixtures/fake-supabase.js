// In-memory stand-in for the vault_items table, shared by every simulated device through globalThis (tests only).
const db = (globalThis.__fakeVault ||= { rows: new Map(), ts: 0 })
const stamp = (row) => ({ ...row, server_ts: String(++db.ts).padStart(12, '0') })
function query() {
  const f = { gt: null, eq: {} }
  const run = () => {
    let rows = [...db.rows.values()].sort((a, b) => a.server_ts.localeCompare(b.server_ts))
    if (f.gt) rows = rows.filter((r) => r.server_ts > f.gt)
    for (const [c, v] of Object.entries(f.eq)) rows = rows.filter((r) => r[c] === v)
    return { data: structuredClone(rows), error: null }
  }
  const q = { order: () => q, limit: () => q, gt: (_c, v) => { f.gt = v; return q }, eq: (c, v) => { f.eq[c] = v; return q }, then: (res, rej) => Promise.resolve(run()).then(res, rej) }
  return q
}
export const supabase = {
  auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => {} },
  from: () => ({
    select: () => query(),
    upsert: async (payload) => { for (const p of payload) db.rows.set(p.id, stamp(structuredClone(p))); return { error: null } },
    update: (patch) => {
      const eq = {}
      const b = { eq: (c, v) => { eq[c] = v; return b }, select: async () => {
        if (db.beforeUpdate) { const f = db.beforeUpdate; db.beforeUpdate = null; f(db, stamp) }
        const row = db.rows.get(eq.id)
        if (!row || (eq.rev !== undefined && Number(row.rev) !== Number(eq.rev))) return { data: [], error: null }
        const next = stamp({ ...row, ...structuredClone(patch) }); db.rows.set(eq.id, next); return { data: [{ rev: next.rev }], error: null }
      } }
      return b
    },
  }),
}
