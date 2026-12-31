/** Ground of the walking hunt: cells of 32 px, feet on squares of 16 px, a way around things. Pure geometry. */
export const CELL = 32
/** can a foot stand at x, y? shut = closed places [{ x, y, w, h } in cells, the middle] */
export function walkable(m, x, y, shut = []) {
  if (x < 8 || y < 14 || x > m.px - 8 || y > m.py - 2) return false
  for (const [dx, dy] of [[-9, -1], [9, -1], [-9, -9], [9, -9]]) if (m.block[Math.floor((y + dy) / 16)]?.[Math.floor((x + dx) / 16)] !== 0) return false
  return !shut.some((g) => Math.abs(x - g.x * CELL) < (g.w * CELL) / 2 && Math.abs(y - 4 - g.y * CELL) < (g.h * CELL) / 2)
}
/** the nearest place to stand around a point */
export function near(m, x, y, shut = [], far = 120) { if (walkable(m, x, y, shut)) return [x, y]; for (let d = 8; d <= far; d += 8) for (let i = 0; i < 16; i++) { const a = x + Math.cos(i / 2.55) * d, b = y + Math.sin(i / 2.55) * d; if (walkable(m, a, b, shut)) return [a, b] } return null }
/** a way on the 16 px squares (A* with a heap), as points; null when there is none */
export function findPath(m, from, to, shut = [], max = Math.max(6000, m.w * m.h * 4)) {
  const S = 16, W = m.w * 2, H = m.h * 2, c = (v) => Math.floor(v / S), ok = (x, y) => walkable(m, x * S + 8, y * S + 12, shut), id = (x, y) => y * W + x
  const s = [c(from[0]), c(from[1] - 4)]; let t = [c(to[0]), c(to[1] - 4)]
  if (!ok(...t)) { let b = null; for (let d = 1; d < 7 && !b; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (ok(t[0] + i, t[1] + j) && (!b || Math.hypot(i, j) < b[2])) b = [t[0] + i, t[1] + j, Math.hypot(i, j)]; if (!b) return null; t = b }
  const h = (x, y) => Math.hypot(x - t[0], y - t[1]), G = new Map([[id(...s), 0]]), prev = new Map(), heap = [], done = new Set()
  const push = (e) => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p } }
  const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { const a = i * 2 + 1, b = a + 1; let k = i; if (a < heap.length && heap[a][0] < heap[k][0]) k = a; if (b < heap.length && heap[b][0] < heap[k][0]) k = b; if (k === i) break; [heap[k], heap[i]] = [heap[i], heap[k]]; i = k } } return r }
  push([h(...s), ...s])
  for (let n = 0; heap.length && n < max; n++) {
    const [, x, y] = pop(), me = id(x, y); if (done.has(me)) { n--; continue } done.add(me)
    if (x === t[0] && y === t[1]) { const out = [[x * S + 8, y * S + 12]]; let k = me; while (prev.has(k)) { k = prev.get(k); out.unshift([(k % W) * S + 8, Math.floor(k / W) * S + 12]) } return out.slice(1) }
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= W || b >= H || !ok(a, b) || (i && j && (!ok(a, y) || !ok(x, b)))) continue
      const g = G.get(me) + (i && j ? 1.41 : 1), k = id(a, b); if (g < (G.get(k) ?? 1e9)) { G.set(k, g); prev.set(k, me); push([g + h(a, b), a, b]) }
    }
  }
  return null
}
/** which corner tile: index NW8 NE4 SW2 SE1 */
export const tile = (v, x, y) => v[y][x] * 8 + v[y][x + 1] * 4 + v[y + 1][x] * 2 + v[y + 1][x + 1]
