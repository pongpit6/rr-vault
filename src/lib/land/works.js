/**
 * The workshop on his land (owner 31 Dec 2026: "พัฒนาได้อีกไหม"): five machines that turn what he grows into something finer, each on its own, one batch after the other.
 * A machine is kept like an animal (land.a[id] = { k: 'work', f: started, n: batches, r: round, t }): filled once, emptied once, on whichever device (merge.js).
 * What comes out goes into dishes, to the neighbours and to the fair. None of it is sold for FIAT.
 */
const M = 6e4
export const RECIPES = [
  { id: 'wflour', th: 'โม่แป้ง', need: { corn: 2 }, out: 'flour', gives: 2, ms: 10 * M },
  { id: 'wsmoke', th: 'เตารมควัน', need: { fish: 2 }, out: 'smoked', gives: 2, ms: 15 * M },
  { id: 'woil', th: 'เครื่องหีบน้ำมัน', need: { herb: 3 }, out: 'oil', gives: 1, ms: 20 * M },
  { id: 'wyarn', th: 'กี่ทอ', need: { wool: 1 }, out: 'yarn', gives: 2, ms: 20 * M },
  { id: 'wcheese', th: 'ถังบ่มชีส', need: { milk: 2 }, out: 'cheesew', gives: 1, ms: 30 * M },
]
export const RECIPE = Object.fromEntries(RECIPES.map((r) => [r.id, r])), BATCH = 5
/** more batches take longer, but less than one by one */
export const timeOf = (r, n) => Math.round(r.ms * (1 + (n - 1) * 0.5))
export function workNow(L, id, now) { const r = RECIPE[id], a = L.a[id], n = a?.f ? Math.max(1, Math.min(BATCH, a.n || 1)) : 0, all = n ? timeOf(r, n) : 0, left = n ? Math.max(0, a.f + all - now) : 0; return { r, n, busy: n > 0, ready: n > 0 && !left, left, pct: n ? 1 - left / all : 0, gives: n * r.gives } }
export const worksReady = (L, now) => RECIPES.filter((r) => workNow(L, r.id, now).ready).length
