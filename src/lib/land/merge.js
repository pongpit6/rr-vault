/**
 * His land on two devices that changed it apart. Every deed that moves goods or money is one receipt (land/deeds.js, walk/receipts.js), so mergeWalk() counts the whole of
 * it once or not at all: what it takes, what it gives, the FIAT. The land adds its own say there (landRules) and afterwards takes back what a receipt that does not count
 * had put on the ground (mergeLand). Squares, things and orders themselves belong to the hand that touched them last.
 */
import { key, landOf } from './land'
import { THING } from './things'
import { FISH_SELL_WEEK, HERB_SELL_WEEK } from '../herbFish'
import { movedOf, paid, refused, trim } from '../walk/receipts'
const STEP = 45e3 // crew.js
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x)
/** paths of the save that belong to it: a whole record by its time */
export const WHOLE = /^farm\.land\.(c|b|o|a|s|d)\.[^.]+$|^farm\.land\.(w|z|sb)$|^farm\.land\.day$/
export const newer = (path, l, r) => (path === 'farm.land.day' ? (l.d === r.d ? { d: l.d, i: { ...r.i, ...l.i }, ...(l.p || r.p ? { p: { ...r.p, ...l.p } } : {}) } : l.d > r.d ? l : r) : path.startsWith('farm.land.o.') && (l.n || 0) !== (r.n || 0) ? ((l.n || 0) > (r.n || 0) ? l : r) : path.startsWith('farm.land.d.') ? { ...((l.t || 0) >= (r.t || 0) ? l : r), ...(l.d || r.d ? { d: [l.d || '', r.d || ''].sort()[1] } : {}) } : (l.t || 0) >= (r.t || 0) ? l : r)
const CAP = { herb: HERB_SELL_WEEK, pond: FISH_SELL_WEEK }, rcOf = (d) => d?.farm?.walk?.rc || {}
/**
 * what the land says to receipts that are new to the shared copy, one after the other in the order of the clock:
 * a sale beyond the week's ceiling does not count (both sold apart: the goods come back, the FIAT goes); a seed whose square the other device sowed later comes back;
 * what grew from a seed that was not there is not picked
 */
export function landRules(b, l, r, out) {
  const rb = rcOf(b), docs = [l, r], own0 = docs.map(rcOf), sold = {}, bad = new Set(), sour = new Set(), lost = new Set(), dry = new Set()
  // a receipt of the shared copy that one device has undone since counts like a new one (as in mergeWalk)
  const moved = Object.fromEntries(movedOf(rb, ...own0).map((k) => [k, rb[k]])), rcs = own0.map((rc) => ({ ...moved, ...rc })), fresh = (rc) => Object.entries(rc).filter(([k, x]) => (!rb[k] || moved[k]) && !x.no), qOf = (list, cat, wk) => list.reduce((a, [, x]) => a + (x.q?.[0] === cat && x.q[1] === wk ? x.q[2] : 0), 0)
  const start = (cat, wk) => { const own = (d) => { const s = d?.farm?.[cat]?.sold; return s?.wk === wk ? s.fiat || 0 : 0 }, b0 = own(b) - qOf(Object.entries(moved), cat, wk); return b0 + Math.max(0, ...docs.map((d, i) => own(d) - b0 - qOf(fresh(rcs[i]), cat, wk))) }
  // ---- the shifts of the soldiers (crew.js): of the same hours the longer one counts; one that begins inside another, or names a plant or an egg that one before it had collected, does not, nor one that the
  // goods of both devices cannot pay (ban). What a shift that counts has used up is not collected by hand as well; of one that does not count nothing stays on the ground, and its hours are worked again
  const from = (k) => parseInt(k.slice(5)), lists = () => ({ h: new Set(), j: new Set(), c: new Set(), g: new Set() }), fill = (o, x) => { for (const s of Object.keys(o)) if (x.e?.[s]) for (const v of x.e[s].split(',')) o[s].add(v) }, gone = (k) => own0.some((rc) => rc[k]?.no), zs = [...rcs.map((rc) => fresh(rc).filter(([k, x]) => k.startsWith('ld:z:') && x.e)), Object.entries(moved).filter(([k, x]) => k.startsWith('ld:z:') && x.e)] // of both devices, and those of the shared copy that are counted anew
  const all = {}; for (const [k, x] of zs.flat()) if (gone(k)) all[k] ??= x; else if (!all[k] || x.e.to > all[k].e.to || (x.e.to === all[k].e.to && x.t > all[k].t)) all[k] = x
  const named = lists(); for (const [, x] of rcs.flatMap((rc) => Object.entries(rc))) if (x.e) fill(named, x)
  const kept = Object.entries(rb).filter(([k, x]) => k.startsWith('ld:z:') && x.e && !x.no && !moved[k]).map(([k, x]) => [from(k), x.e.to]), old = kept.length > 110 ? Math.min(...kept.map(([a]) => a)) : 0, banned = new Set(), lands = docs.map((d) => landOf(d?.farm)), base = landOf(b?.farm), out0 = landOf(out?.farm), R = { sold }
  let good, spent, C
  /** was this written by a shift that does not count? d = which device, s = a time on the ground */
  const void1 = (d, s) => { const n = s / STEP; if (!s || n % 1) return false; const z = zs[d].find(([k, x]) => n >= from(k) && n <= x.e.to); return !!z && !(good.has(z[0]) && all[z[0]].t === z[1].t) }
  const choose = () => {
    good = new Set(); spent = lists(); const held = [...kept]
    for (const [k, x] of Object.entries(all).sort((p, q) => from(p[0]) - from(q[0]))) if (!banned.has(k) && !gone(k) && from(k) >= old && !held.some(([a, z]) => a <= x.e.to && z >= from(k)) && !Object.keys(spent).some((s) => x.e[s]?.split(',').some((v) => spent[s].has(v)))) { good.add(k); held.push([from(k), x.e.to]); fill(spent, x) }
    // the ground without the marks of those that do not count: the other device's square, else the one both had
    const clean = (m, m0, sick, bare) => { if (!zs.some((z) => z.length)) return m; const o = { ...m }; for (const k of Object.keys(m)) { const q = lands.map((L, d) => [m0(L)[k], d]), ill = q.map(([x, d]) => !!x && sick(x, d)); if (!ill.some(Boolean)) continue; const b0 = m0(base)[k], left = q.filter(([x], d) => x && !ill[d]).map(([x]) => x)[0] || (b0 && !sick(b0, 2) ? b0 : null), v = left || bare(q.find((_, d) => ill[d])[0]); if (v) o[k] = v; else delete o[k] } return o }
    C = clean(out0.c, (L) => L.c, (x, d) => void1(d, x.t) || void1(d, x.p?.id), (x) => (x.s ? { t: x.t, s: 1, ...(x.m ? { m: x.m } : {}) } : null))
    R.c = C; R.a = clean(out0.a, (L) => L.a, (x, d) => void1(d, x.t) || void1(d, x.f), (x) => ({ ...x, f: 0 })); R.w = clean({ w: out0.w }, (L) => ({ w: L.w }), (x, d) => void1(d, x.t) || void1(d, x.f), () => ({ f: 0, t: 0 })).w; R.spent = spent
    const bad2 = Object.keys(all).filter((k) => !good.has(k)); R.z = bad2.length ? Math.max(base.z?.t || 0, ...[...good].map((k) => all[k].e.to * STEP)) || (Math.min(...bad2.map(from)) - 1) * STEP : 0
    R.free = lists(); for (const k of bad2) for (const z of zs.flat()) if (z[0] === k) fill(R.free, z[1])
  }
  const picked = (k, id) => [...spent.h].some((q) => q.startsWith(`${k}:${id}:`)) || rcs.some((rc) => Object.keys(rc).some((q) => !rc[q].no && q.startsWith(`ld:h:${k}:${id}:`)))
  /** collected by hand here, by a soldier there: his deed is undone, not merely forgotten. told = some shift names it, also one that does not count */
  const byHand = (id, l) => { const m = /^ld:([hjcg]):(.+?)x*$/.exec(id); return !!m && l[m[1]].has(m[2]) }, taken = (id) => byHand(id, spent), told = (id) => byHand(id, named)
  /** it lives on something that a shift which does not count had sown or fed */
  const orphan = (id, t) => { const l = rcs.map((rc, d) => rc[id] && void1(d, +t)); return l.some((x) => x === true) && !l.some((x) => x === false) }
  const no = (id, x) => {
    if (id.startsWith('ld:z:')) return !good.has(id)
    if (taken(id)) return true; const jm = /^ld:j:([^:]+):([\d.]+)x*$/.exec(id); if (jm) return dry.has(`${jm[1]}:${jm[2]}`) || orphan(id, jm[2])
    if (id.startsWith('ld:x:') && x.y && lost.has(x.y[0])) return true // sold or filleted, but it had never gone back into the box
    if (x.q) { const [cat, wk, got] = x.q, k = `${cat}|${wk}`; if (sold[k] + got > CAP[cat]) return true; sold[k] += got; return false }
    const m = /^ld:([phml]):(\d+:\d+):([\d.]+)/.exec(id); if (!m) return false; const [, t, k, i] = m, c = C[k]
    if (t === 'p' && c?.p?.id !== +i && !picked(k, i)) return true
    if (t === 'l') return sour.has(`${k}:${i}`) || rcs.some((rc) => rc[`ld:m:${k}:${i}`]?.no) // the sack was never there
    if (t === 'h' && (bad.has(`${k}:${i}`) || orphan(id, i) || rcs.some((rc) => rc[`ld:p:${k}:${i}`]?.no))) return true
    return t === 'm' && !!c?.m && c.m !== +i && !rb[`ld:m:${k}:${c.m}`] && rcs.some((rc) => rc[`ld:m:${k}:${c.m}`])
  }
  const begin = () => { choose(); for (const l of [bad, sour, lost, dry]) l.clear(); for (const [, x] of rcs.flatMap(fresh)) if (x.q) sold[`${x.q[0]}|${x.q[1]}`] = start(x.q[0], x.q[1]) }; choose()
  /** a shift that picked what grew from a seed nobody had, or an egg of a hen that was never fed */
  const sick = (x) => !!x.e?.h?.split(',').some((v) => bad.has(v.split(':').slice(0, 3).join(':'))) || !!x.e?.j?.split(',').some((v) => dry.has(v))
  return Object.assign(R, { no, told, sick, start: begin, ban: (k) => banned.add(k), lost: (id, x) => { const p = /^ld:([pm]):(\d+:\d+:[\d.]+)/.exec(id), e = /^ld:e:([^:]+:[\d.]+)/.exec(id); if (p) (p[1] === 'p' ? bad : sour).add(p[2]); if (e) dry.add(e[1]); if (x?.z) lost.add(x.z) } })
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
  let L = landOf(F); if (rules?.c) L = { ...L, c: rules.c, a: rules.a, w: rules.w, ...(rules.z ? { z: { t: rules.z } } : {}) }
  const lands = docs.map((d) => landOf(d?.farm)), base = landOf(b?.farm), c = { ...L.c }
  for (const k of Object.keys(c)) { const q = c[k], p = q.p
    // picked here, only watered there: picked it is
    if (p && (rules?.spent.h.has(`${k}:${p.id}:${p.a || 0}`) || (paid(F, `ld:h:${k}:${p.id}:${p.a || 0}`) && !off(`ld:h:${k}:${p.id}:${p.a || 0}`)))) { const o = lands.map((x) => x.c[k]).find((x) => x && !(x.p && x.p.id === p.id && (x.p.a || 0) === (p.a || 0))); c[k] = o || { t: q.t, s: 1 } }
    // sown with a seed that both had used up
    else if (p && off(`ld:p:${k}:${p.id}`)) { const { p: _, ...bed } = q; c[k] = bed }
    if (c[k].m > 1 && off(`ld:m:${k}:${c[k].m}`)) { const { m: _, ...bare } = c[k]; c[k] = bare }
  }
  L = { ...L, c }
  // the finds of a day that only a shift which does not count had taken lie there again
  if (L.day?.i && rules?.free?.g.size) { const i2 = Object.fromEntries(Object.entries(L.day.i).filter(([i]) => { const id = `${L.day.d}:${i}`; return !rules.free.g.has(id) || rules.spent.g.has(id) || (base.day?.d === L.day.d && base.day.i?.[i]) || (paid(F, `ld:g:${id}`) && !off(`ld:g:${id}`)) })); L = { ...L, day: { ...L.day, i: i2 } } }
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
