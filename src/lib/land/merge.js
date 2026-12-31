/**
 * His land on two devices that changed it apart. gameMerge.js has already taken every square and every thing as a whole from the device that touched it last, and the rest is
 * settled here: what both gained and spent adds up (land.g, land.n); a plant picked on both devices counts once; a seed that lost its square to the other device comes back;
 * of two things on one spot: the older one stays, the other goes to the shed.
 */
import { key, landOf } from './land'
import { THING } from './things'
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x)
/** paths of the save that belong to it: a whole record by its time */
export const WHOLE = /^farm\.land\.(c|b|o)\.[^.]+$|^farm\.land\.day$/
export const newer = (path, l, r) => (path === 'farm.land.day' ? (l.d === r.d ? { d: l.d, i: { ...r.i, ...l.i } } : l.d > r.d ? l : r) : path.startsWith('farm.land.o.') && (l.n || 0) !== (r.n || 0) ? ((l.n || 0) > (r.n || 0) ? l : r) : (l.t || 0) >= (r.t || 0) ? l : r)
export function mergeLand(b, l, r, out) {
  const O = out?.farm?.land; if (!O || !l?.farm?.land || !r?.farm?.land) return out
  const B = landOf(b?.farm), Lx = landOf(l.farm), R = landOf(r.farm); let L = landOf(out.farm)
  // both moved in before they met: the days of the start are one, not two. Else what each gained and spent counts
  const met = !!b?.farm?.land; for (const q of ['g', 'n']) { const o = {}; for (const k of new Set([...Object.keys(Lx[q]), ...Object.keys(R[q])])) { const v = met ? (Lx[q][k] || 0) + (R[q][k] || 0) - (B[q][k] || 0) : Math.max(Lx[q][k] || 0, R[q][k] || 0); if (v) o[k] = v } L = { ...L, [q]: o } }
  if (met) for (const [id, a] of Object.entries(Lx.rc)) { const c = R.rc[id]; if (!c || B.rc[id]) continue; const o = a[0] <= c[0] ? c : a; for (const [k, v] of Object.entries(o[1] || {})) L.g[k] = (L.g[k] || 0) - v; if (o[2]) L.n[o[2]] -= o[3] }
  const again = {}; for (const k of new Set([...Object.keys(Lx.c), ...Object.keys(R.c)])) {
    // picked here, only watered there: picked it is
    const p = L.c[k]?.p; if (p && L.rc[`${k}:${p.id}:${p.a || 0}`]) { const o = [Lx.c[k], R.c[k]].find((x) => x && !(x.p && x.p.id === p.id && (x.p.a || 0) === (p.a || 0))); L = { ...L, c: { ...L.c, [k]: o || { t: L.c[k].t, s: 1 } } } }
    // sown apart on one square: one stays, the seed of the other comes back, unless it was picked meanwhile
    if (met && Lx.c[k]?.t !== B.c[k]?.t && R.c[k]?.t !== B.c[k]?.t) for (const d of [Lx, R]) { const q = d.c[k]?.p; if (q && q.id !== B.c[k]?.p?.id && q.id !== L.c[k]?.p?.id && !q.n && !Object.keys(L.rc).some((id) => id.startsWith(`${k}:${q.id}:`))) again[`s:${q.k}`] = (again[`s:${q.k}`] || 0) + 1 }
  }
  for (const [k, v] of Object.entries(again)) L.g[k] = (L.g[k] || 0) + v
  for (const q of ['g', 'n']) for (const k of Object.keys(L[q])) if (!(L[q][k] > 0)) delete L[q][k]
  const seen = {}, all = Object.entries(L.b).filter(([, x]) => x.x != null).sort((p, q) => (THING[q[1].k]?.given || 0) - (THING[p[1].k]?.given || 0) || p[1].t - q[1].t || (p[0] < q[0] ? -1 : 1)), bx = { ...L.b }
  for (const [id, x] of all) { const T = THING[x.k]; if (!T) continue; const sq = []; for (let j = 0; j < T.h; j++) for (let i = 0; i < T.w; i++) sq.push(key(x.x + i, x.y - j)); if (!T.given && sq.some((k) => seen[k] || L.c[k]?.s)) bx[id] = { k: x.k, t: x.t }; else { for (const k of sq) seen[k] = 1; if (T.given) for (const k of sq) if (L.c[k]?.s && !L.c[k].p) L = { ...L, c: { ...L.c, [k]: { t: L.c[k].t } } } } }
  L = { ...L, b: bx }
  return JSON.stringify(L) === JSON.stringify(O) || !isObj(out.farm) ? out : { ...out, farm: { ...out.farm, land: L } }
}
