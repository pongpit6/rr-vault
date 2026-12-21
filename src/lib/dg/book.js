/**
 * Digital Gate collection book (owner 21 Dec 2026): every real device and every life raised on it, from the first
 * form to the last. Trees per model and version come from the private V42 atlas (catalog/atlas.json + entries.json,
 * Humulos-style); this file only reads them. Owned = reached in any life (manual now, device_verified later).
 */
export const STAGE_ORDER = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VI+', '+VI+', 'M', 'H', 'Armor']
export const STAGE_TH = { I: 'เบบี้ I', II: 'เบบี้ II', III: 'ไชลด์', IV: 'อดัลต์', V: 'เพอร์เฟกต์', VI: 'อัลติเมต', 'VI+': 'อัลติเมต+', '+VI+': 'อัลติเมต++', M: 'โหมดพิเศษ', H: 'ไฮบริด', Armor: 'อาร์เมอร์' }
export const END_TH = { died: 'จากไปแล้ว', finished: 'เลี้ยงจบ', gate: 'ส่งเข้า Gate', other: 'อื่น ๆ' }
export const SOURCE_TH = { manual: 'บันทึกเอง', device_verified: 'ยืนยันจากเครื่อง' }

/** ACom Wiki pages that are the same device as a book model (others are ACom-only devices) */
export const ACOM_TO_MODEL = { dmc: 'dmc', dmx: 'dmx', dm20: 'dm20', penc: 'penc', pengz: 'pengz', pen20: 'pen20', penz: 'penz', penori: 'pen' }

/** index the private data once: { groups, entries, art, byModel } */
export function indexBook(atlas, entries, assets) {
  const byKey = Object.fromEntries(entries.map((e) => [e.key, e]))
  const shaOf = Object.fromEntries(assets.map((a) => [a.asset_id, a.sha256]))
  const groups = Object.entries(atlas.groups).map(([id, g]) => ({ id, ...g }))
  const byModel = {}
  for (const g of groups) (byModel[g.model] ??= []).push(g)
  return { groups, byKey, byModel, art: (key) => { const e = byKey[key]; return e?.art?.length ? shaOf[e.art[0]] || null : null } }
}

/** columns for a group's tree: depth from the roots along its edges (forms without an edge sit by stage) */
export function layout(group, byKey) {
  const keys = group.keys.filter((k) => byKey[k])
  const inG = new Set(keys), into = {}, out = {}
  for (const [a, b] of group.edges || []) if (inG.has(a) && inG.has(b)) { (out[a] ??= []).push(b); (into[b] ??= []).push(a) }
  const depth = {}, roots = keys.filter((k) => !into[k]?.length)
  const q = roots.map((k) => [k, 0])
  while (q.length) { const [k, d] = q.shift(); if (depth[k] != null && depth[k] >= d) continue; depth[k] = d; for (const n of out[k] || []) if (d + 1 < 40) q.push([n, d + 1]) }
  for (const k of keys) if (depth[k] == null) { const s = STAGE_ORDER.indexOf(byKey[k].stage); depth[k] = s < 0 ? 0 : s }
  const cols = []
  for (const k of keys) (cols[depth[k]] ??= []).push(k)
  return { cols: cols.filter(Boolean), into, out }
}

/** every form key reached in any of my lives, with the first date and count */
export function ownedOf(lives) {
  const own = {}
  for (const l of lives) for (const e of l.events || []) {
    const k = e.kind === 'form' && e.data?.key; if (!k) continue
    const at = e.data.at || l.started_at
    const o = (own[k] ??= { first: at, n: 0, lives: new Set(), verified: false })
    if (at && (!o.first || at < o.first)) o.first = at
    o.lives.add(l.id); o.n = o.lives.size; if (e.source === 'device_verified') o.verified = true
  }
  return own
}

/** shortest route from one form to another inside a group (for planning), or null */
export function route(group, from, to) {
  if (from === to) return [from]
  const out = {}; for (const [a, b] of group.edges || []) (out[a] ??= []).push(b)
  const prev = { [from]: null }, q = [from]
  while (q.length) { const k = q.shift(); for (const n of out[k] || []) if (!(n in prev)) { prev[n] = k; if (n === to) { const p = [n]; let c = k; while (c) { p.unshift(c); c = prev[c] } return p } q.push(n) } }
  return null
}

/** a life's timeline: form events in date order */
export const timeline = (life) => (life.events || []).filter((e) => e.kind === 'form' && e.data?.key).sort((a, b) => String(a.data.at).localeCompare(String(b.data.at)) || a.id - b.id)

/** text of an entry's evolution conditions (V42 Thai thresholds) */
export const condText = (e) => (e?.conditions || []).map((c) => [c.scope && c.scope !== e.version ? c.scope : null, ...(c.thresholds || [])].filter(Boolean).join(' · ')).filter(Boolean)

/** how complete a group is for me */
export function progress(group, own) { const ks = group.keys; const got = ks.filter((k) => own[k]).length; return { got, all: ks.length } }

export const bangkokToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)
