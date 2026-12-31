/**
 * His land on two devices that changed it apart. Every deed that moves goods or money is one receipt (land/deeds.js, walk/receipts.js), so mergeWalk() counts the whole of
 * it once or not at all: what it takes, what it gives, the FIAT. The land adds its own say there (landRules) and afterwards takes back what a receipt that does not count
 * had put on the ground (mergeLand). Squares, things and orders themselves belong to the hand that touched them last.
 */
import { key, landOf } from './land'
import { THING } from './things'
import { FISH_SELL_WEEK, HERB_SELL_WEEK } from '../herbFish'
import { paid, refused, trim } from '../walk/receipts'
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x)
/** paths of the save that belong to it: a whole record by its time */
export const WHOLE = /^farm\.land\.(c|b|o|a|s|d)\.[^.]+$|^farm\.land\.(w|z|sb)$|^farm\.land\.day$/
export const newer = (path, l, r) => (path === 'farm.land.day' ? (l.d === r.d ? { d: l.d, i: { ...r.i, ...l.i }, ...(l.p || r.p ? { p: { ...r.p, ...l.p } } : {}) } : l.d > r.d ? l : r) : path.startsWith('farm.land.o.') && (l.n || 0) !== (r.n || 0) ? ((l.n || 0) > (r.n || 0) ? l : r) : (l.t || 0) >= (r.t || 0) ? l : r)
const CAP = { herb: HERB_SELL_WEEK, pond: FISH_SELL_WEEK }, rcOf = (d) => d?.farm?.walk?.rc || {}
/**
 * what the land says to receipts that are new to the shared copy, one after the other in the order of the clock:
 * a sale beyond the week's ceiling does not count (both sold apart: the goods come back, the FIAT goes); a seed whose square the other device sowed later comes back;
 * what grew from a seed that was not there is not picked
 */
export function landRules(b, l, r, out) {
  const rb = rcOf(b), docs = [l, r], C = landOf(out?.farm).c, own0 = docs.map(rcOf), sold = {}, bad = new Set(), sour = new Set(), lost = new Set()
  // a receipt of the shared copy that one device has undone since counts like a new one (as in mergeWalk)
  const moved = Object.fromEntries(Object.entries(rb).filter(([k, x]) => !x.no && own0.some((rc) => rc[k] && (rc[k].no || rc[k].t !== x.t)))), rcs = own0.map((rc) => ({ ...moved, ...rc })), fresh = (rc) => Object.entries(rc).filter(([k, x]) => (!rb[k] || moved[k]) && !x.no), qOf = (list, cat, wk) => list.reduce((a, [, x]) => a + (x.q?.[0] === cat && x.q[1] === wk ? x.q[2] : 0), 0)
  const start = (cat, wk) => { const own = (d) => { const s = d?.farm?.[cat]?.sold; return s?.wk === wk ? s.fiat || 0 : 0 }, b0 = own(b) - qOf(Object.entries(moved), cat, wk); return b0 + Math.max(0, ...docs.map((d, i) => own(d) - b0 - qOf(fresh(rcs[i]), cat, wk))) }
  const picked = (k, id) => rcs.some((rc) => Object.keys(rc).some((q) => !rc[q].no && q.startsWith(`ld:h:${k}:${id}:`)))
  // the shifts of the soldiers: of the same hours the longer one counts, one that begins inside another, or names a plant or an egg that one before it had collected, does not. What a shift has used up (plants, eggs, stumps, gifts) is not collected by hand as well
  const all = {}; for (const [k, x] of rcs.flatMap(fresh)) if (k.startsWith('ld:z:') && x.e && (all[k]?.e.to || 0) < x.e.to) all[k] = x
  const named = { h: new Set(), j: new Set(), c: new Set(), g: new Set() }; for (const [, x] of rcs.flatMap((rc) => Object.entries(rc))) if (x.e) for (const s of Object.keys(named)) if (x.e[s]) for (const v of x.e[s].split(',')) named[s].add(v)
  const good = new Set(), spent = { h: new Set(), j: new Set(), c: new Set(), g: new Set() }; const from = (k) => parseInt(k.slice(5)), held = Object.entries(rb).filter(([k, x]) => k.startsWith('ld:z:') && x.e && !x.no && !moved[k]).map(([k, x]) => [from(k), x.e.to]), old = held.length > 80 ? Math.min(...held.map(([a]) => a)) : 0
  for (const [k, x] of Object.entries(all).sort((p, q) => from(p[0]) - from(q[0]))) if (from(k) >= old && !held.some(([a, z]) => a <= x.e.to && z >= from(k)) && !Object.keys(spent).some((s) => x.e[s]?.split(',').some((v) => spent[s].has(v)))) { good.add(k); held.push([from(k), x.e.to]); for (const s of Object.keys(spent)) if (x.e[s]) for (const v of x.e[s].split(',')) spent[s].add(v) }
  /** collected by hand here, by a soldier there: his deed is undone, not merely forgotten. told = some shift names it, also one that does not count */
  const byHand = (id, l) => { const m = /^ld:([hjcg]):(.+?)x*$/.exec(id); return !!m && l[m[1]].has(m[2]) }, taken = (id) => byHand(id, spent), told = (id) => byHand(id, named)
  const no = (id, x) => {
    if (id.startsWith('ld:z:')) return !good.has(id)
    if (taken(id)) return true
    if (id.startsWith('ld:x:') && x.y && lost.has(x.y[0])) return true // sold or filleted, but it had never gone back into the box
    if (x.q) { const [cat, wk, got] = x.q, k = `${cat}|${wk}`; if (sold[k] + got > CAP[cat]) return true; sold[k] += got; return false }
    const m = /^ld:([phml]):(\d+:\d+):([\d.]+)/.exec(id); if (!m) return false; const [, t, k, i] = m, c = C[k]
    if (t === 'p' && c?.p?.id !== +i && !picked(k, i)) return true
    if (t === 'l') return sour.has(`${k}:${i}`) || rcs.some((rc) => rc[`ld:m:${k}:${i}`]?.no) // the sack was never there
    if (t === 'h' && (bad.has(`${k}:${i}`) || rcs.some((rc) => rc[`ld:p:${k}:${i}`]?.no))) return true
    return t === 'm' && !!c?.m && c.m !== +i && !rb[`ld:m:${k}:${c.m}`] && rcs.some((rc) => rc[`ld:m:${k}:${c.m}`])
  }
  for (const [, x] of rcs.flatMap(fresh)) if (x.q) sold[`${x.q[0]}|${x.q[1]}`] ??= start(x.q[0], x.q[1])
  return { no, told, sold, spent, lost: (id, x) => { const p = /^ld:([pm]):(\d+:\d+:[\d.]+)/.exec(id); if (p) (p[1] === 'p' ? bad : sour).add(p[2]); if (x?.z) lost.add(x.z) } }
}
export function mergeLand(b, l, r, out, rules) {
  if (!isObj(out?.farm)) return out; let F = out.farm; const rc = F.walk?.rc || {}, off = (id) => refused(rc, id), docs = [l, r]
  // the weekly ceilings: the sum of the sales that count
  for (const [k, n] of Object.entries(rules?.sold || {})) { const [cat, wk] = k.split('|'), s = F[cat]?.sold; if (s && s.wk === wk && s.fiat !== n) F = { ...F, [cat]: { ...F[cat], sold: { ...s, fiat: n } } } }
  // a fish whose sale does not count is back in the box
  for (const [id, x] of docs.flatMap((d) => Object.entries(rcOf(d)))) if (x.y && off(id) && !F.pond?.fish?.[x.y[0]]) F = { ...F, pond: { ...F.pond, fish: { ...(F.pond?.fish || {}), [x.y[0]]: x.y[1] } } }
  // and one that had not been paid with fresh fish is not
  for (const [id, x] of docs.flatMap((d) => Object.entries(rcOf(d)))) if (x.z && off(id) && F.pond?.fish?.[x.z]) { const { [x.z]: _, ...fish } = F.pond.fish; F = { ...F, pond: { ...F.pond, fish } } }
  const done = (f) => { const all = f.walk?.rc, k = all && trim(all); if (all && k !== all) f = { ...f, walk: { ...f.walk, rc: k } }; return f === out.farm ? out : { ...out, farm: f } }; if (!F.land) return done(F)
  let L = landOf(F); const lands = docs.map((d) => landOf(d?.farm)), base = landOf(b?.farm), c = { ...L.c }
  for (const k of Object.keys(c)) { const q = c[k], p = q.p
    // picked here, only watered there: picked it is
    if (p && (rules?.spent.h.has(`${k}:${p.id}:${p.a || 0}`) || (paid(F, `ld:h:${k}:${p.id}:${p.a || 0}`) && !off(`ld:h:${k}:${p.id}:${p.a || 0}`)))) { const o = lands.map((x) => x.c[k]).find((x) => x && !(x.p && x.p.id === p.id && (x.p.a || 0) === (p.a || 0))); c[k] = o || { t: q.t, s: 1 } }
    // sown with a seed that both had used up
    else if (p && off(`ld:p:${k}:${p.id}`)) { const { p: _, ...bed } = q; c[k] = bed }
    if (c[k].m > 1 && off(`ld:m:${k}:${c[k].m}`)) { const { m: _, ...bare } = c[k]; c[k] = bare }
  }
  L = { ...L, c }
  // an animal, a meal that could not be paid; an egg that was collected here while the hen was only stroked there
  const a2 = {}; for (const [id, a] of Object.entries(L.a)) { if (off(`ld:a:${id}`)) continue; a2[id] = a.f && (off(`ld:e:${id}:${a.f}`) || (paid(F, `ld:j:${id}:${a.f}`) && !off(`ld:j:${id}:${a.f}`)) || rules?.spent.j.has(`${id}:${a.f}`)) ? { ...a, f: 0 } : a } L = { ...L, a: a2 }
  if (L.w?.f && (off(`ld:e:pond:${L.w.f}`) || (paid(F, `ld:j:pond:${L.w.f}`) && !off(`ld:j:pond:${L.w.f}`)) || rules?.spent.j.has(`pond:${L.w.f}`))) L = { ...L, w: { ...L.w, f: 0 } }
  // things, floors, pieces of land and wishes whose price could not be paid any more
  const gone = Object.keys(L.b).filter((id) => off(`ld:b:${id}`)); if (gone.length) L = { ...L, b: Object.fromEntries(Object.entries(L.b).filter(([id]) => !gone.includes(id))) }
  let lv = L.lv || 1; while (lv > 1 && off(`ld:f:h${lv}`)) lv--; if (lv !== (L.lv || 1)) L = { ...L, lv }
  const lots = Object.keys(L.lots).filter((k) => off(`ld:f:${k}`)); if (lots.length) L = { ...L, lots: Object.fromEntries(Object.entries(L.lots).filter(([k]) => !lots.includes(k))) }
  for (const [npc, o] of Object.entries(L.o)) for (let n = o.n - 1; n >= 0 && rc[`ld:o:${npc}:${n}`]; n--) if (off(`ld:o:${npc}:${n}`)) L = { ...L, o: { ...L.o, [npc]: { ...(base.o[npc] || {}), n, t: o.t } } }
  // two things on one spot: the older one stays, the other goes to the shed
  const seen = {}, all = Object.entries(L.b).filter(([, x]) => x.x != null).sort((p, q) => (THING[q[1].k]?.given || 0) - (THING[p[1].k]?.given || 0) || p[1].t - q[1].t || (p[0] < q[0] ? -1 : 1)), bx = { ...L.b }
  for (const [id, x] of all) { const T = THING[x.k]; if (!T) continue; const sq = []; for (let j = 0; j < T.h; j++) for (let i = 0; i < T.w; i++) sq.push(key(x.x + i, x.y - j)); if (!T.given && sq.some((k) => seen[k] || L.c[k]?.s)) bx[id] = { k: x.k, t: x.t }; else { for (const k of sq) seen[k] = 1; if (T.given) for (const k of sq) if (L.c[k]?.s && !L.c[k].p) L = { ...L, c: { ...L.c, [k]: { t: L.c[k].t } } } } }
  L = { ...L, b: bx, g: Object.fromEntries(Object.entries(L.g).filter(([, n]) => n > 0)), n: Object.fromEntries(Object.entries(L.n).filter(([, n]) => n > 0)) }
  return done(JSON.stringify(L) === JSON.stringify(F.land) ? F : { ...F, land: L })
}
