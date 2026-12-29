/**
 * Light (region 7, 29 Dec 2026). A beam runs along the cells until a wall, a mirror turns it, crystals let it through and
 * shine. A door is open while every crystal it belongs to is lit; an open door lets the light through as well. `st` = how
 * the mirrors stand. More open doors only ever make beams longer, so counting on from "all shut" ends in one answer.
 */
export const way = (m, st, i) => (st?.[i] ?? m.mirrors[i][2]) % 2
const turn = (n, [dx, dy]) => (n ? [dy, dx] : [-dy, -dx])
const memo = new WeakMap()
/** { segs: [[x0, y0, x1, y1]] in px, lit: Set of stars, open: Set of doors, cells } · more: crystals laid out for a deed [x, y] */
export function light(m, st, more = null) {
  const key = (m.mirrors || []).map((_, i) => way(m, st, i)).join('') + (more ? `|${more.join(';')}` : ''); let M = memo.get(m); if (!M) memo.set(m, (M = new Map())); if (M.has(key)) return M.get(key)
  const stars = [...(m.stars || []), ...(more || [])], doors = m.doors || [], open = new Set(); let out
  for (let again = true; again;) {
    const segs = [], lit = new Set(), cells = new Set(), hit = new Set()
    for (const r of m.rays || []) {
      let [x, y] = r.at, d = r.d, sx = x * 32 + 16, sy = y * 32 + 16; const seen = new Set()
      for (let n = 0; n < 400; n++) {
        x += d[0]; y += d[1]; const c = m.g[y]?.[x], k = `${x},${y},${d}`
        const shut = doors.findIndex((q, i) => !open.has(i) && x >= q.r[0] && x < q.r[0] + q.r[2] && y >= q.r[1] && y < q.r[1] + q.r[3])
        if (c === undefined || c === 'w' || shut >= 0 || seen.has(k)) { segs.push([sx, sy, x * 32 + 16 - d[0] * 14, y * 32 + 16 - d[1] * 14]); break }
        seen.add(k); cells.add(`${x},${y}`); const s = stars.findIndex((q) => q[0] === x && q[1] === y); if (s >= 0) lit.add(s)
        const g = (m.mirrors || []).findIndex((q) => q[0] === x && q[1] === y); if (g >= 0) { hit.add(g); segs.push([sx, sy, x * 32 + 16, y * 32 + 16]); sx = x * 32 + 16; sy = y * 32 + 16; d = turn(way(m, st, g), d) }
      }
    }
    out = { segs, lit, open: new Set(open), cells, hit }; again = false; doors.forEach((q, i) => { if (!open.has(i) && (q.by.every((s) => lit.has(s)) || lit.has(q.or))) { open.add(i); again = true } })
  }
  M.set(key, out); return out
}
/** the shut doors as closed places for feet */
export const doorGates = (m, st) => { const L = m.doors ? light(m, st) : null; return (m.doors || []).map((q, i) => ({ id: `door${i}`, door: i, x: q.r[0] + q.r[2] / 2, y: q.r[1] + q.r[3] / 2, w: q.r[2] + 0.5, h: q.r[3] * 2 + 0.4 })).filter((_, i) => !L.open.has(i)) }
/** does a beam pass over this place (px)? */
export const inLight = (L, x, y, r = 17) => L.segs.some(([a, b, c, d]) => { const k = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1))); return Math.hypot(a + (c - a) * k - x, b + (d - b) * k - y) < r })
