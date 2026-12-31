/**
 * His land on two devices that changed it apart. Every deed that moves goods or money is one receipt (land/deeds.js, walk/receipts.js), so mergeWalk() counts the whole of
 * it once or not at all: what it takes, what it gives, the FIAT. The land adds its own say there (landRules) and afterwards takes back what a receipt that does not count
 * had put on the ground (mergeLand). Squares, things and orders themselves belong to the hand that touched them last.
 */
import { key, landOf } from './land'
import { yardOf } from './herd'
import { THING } from './things'
import { FISH_SELL_WEEK, HERB_SELL_WEEK } from '../herbFish'
import { movedOf, paid, refused, trim } from '../walk/receipts'
const STEP = 45e3 // crew.js, also the quarter in void1 (MARK)
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x)
/** paths of the save that belong to it: a whole record by its time */
export const WHOLE = /^farm\.land\.(c|b|o|a|s|d|v)\.[^.]+$|^farm\.land\.(w|z|sb|sd)$|^farm\.land\.day$/
/** the best of the fair: of the later day, of the same day the higher; the best ever stays */
const show = (l, r) => { const [a, b] = (l.d || '') === (r.d || '') ? [{ ...l, s: Math.max(l.s || 0, r.s || 0), p: Math.max(l.p || 0, r.p || 0) }, r] : (l.d || '') > (r.d || '') ? [l, r] : [r, l]; return { ...a, m: Math.max(a.m || 0, b.m || 0) } }
export const newer = (path, l, r) => (path.startsWith('farm.land.v.') ? show(l, r) : path === 'farm.land.day' ? (l.d === r.d ? { d: l.d, i: { ...r.i, ...l.i }, ...(l.p || r.p ? { p: { ...r.p, ...l.p } } : {}) } : l.d > r.d ? l : r) : path.startsWith('farm.land.o.') && (l.n || 0) !== (r.n || 0) ? ((l.n || 0) > (r.n || 0) ? l : r) : path.startsWith('farm.land.d.') ? { ...((l.t || 0) >= (r.t || 0) ? l : r), ...(l.d || r.d ? { d: [l.d || '', r.d || ''].sort()[1] } : {}) } : (l.t || 0) >= (r.t || 0) ? l : r)
const CAP = { herb: HERB_SELL_WEEK, pond: FISH_SELL_WEEK }, rcOf = (d) => d?.farm?.walk?.rc || {}
/**
 * what the land says to receipts that are new to the shared copy, one after the other in the order of the clock:
 * a sale beyond the week's ceiling does not count (both sold apart: the goods come back, the FIAT goes); a seed whose square the other device sowed later comes back;
 * what grew from a seed that was not there is not picked
 */
export function landRules(b, l, r, out) {
  const rb = rcOf(b), docs = [l, r], own0 = docs.map(rcOf), sold = {}, bad = new Set(), sour = new Set(), lost = new Set()
  // a receipt of the shared copy that one device has undone since counts like a new one (as in mergeWalk)
  const moved = Object.fromEntries(movedOf(rb, ...own0).map((k) => [k, rb[k]])), rcs = own0.map((rc) => ({ ...moved, ...rc })), fresh = (rc) => Object.entries(rc).filter(([k, x]) => (!rb[k] || rb[k].no || moved[k]) && !x.no), qOf = (list, cat, wk) => list.reduce((a, [, x]) => a + (x.q?.[0] === cat && x.q[1] === wk ? x.q[2] : 0), 0)
  const start = (cat, wk) => { const own = (d) => { const s = d?.farm?.[cat]?.sold; return s?.wk === wk ? s.fiat || 0 : 0 }, b0 = own(b) - qOf(Object.entries(moved), cat, wk); return b0 + Math.max(0, ...docs.map((d, i) => own(d) - b0 - qOf(fresh(rcs[i]), cat, wk))) }
  // ---- the shifts of the soldiers (crew.js). What the server has taken stays: when it has shifts this device does not know, those count, and before anything done here (receipts.js puts them first); the ones worked out here fall away,
  // goods and marks on the ground alike. Else the ones of this device count, up to the first that the goods of both cannot pay (ban) or that lived on something refused (sick). What a shift that counts had used up is not collected by hand as well
  const isZ = ([k, x]) => k.startsWith('ld:z:') && x.e, from = (k) => parseInt(k.slice(5)), lists = () => ({ h: new Set(), j: new Set(), c: new Set(), g: new Set(), f: new Set() }), fill = (o, x) => { for (const s of Object.keys(o)) if (x.e?.[s]) for (const v of x.e[s].split(',')) o[s].add(v) }
  const zs = [...rcs.map((rc) => fresh(rc).filter(isZ)), Object.entries(moved).filter(isZ)] // of both devices, and those of the shared copy that are counted anew
  const lands = docs.map((d) => landOf(d?.farm)), base = landOf(b?.farm), out0 = landOf(out?.farm), win = zs[1].length ? 1 : 0
  const named = lists(); for (const [, x] of rcs.flatMap((rc) => Object.entries(rc))) if (x.e) fill(named, x)
  const mine = zs[win].sort((p, q) => from(p[0]) - from(q[0])), banned = new Set(), R = { sold, server: win === 1, version: (k) => rcs[win][k]?.no ? null : rcs[win][k] }
  let good, spent, C
  const counts = ([k, x]) => good.get(k) === x.t
  /** was this written by a shift that does not count? d = which device (2: the shared copy), s = a time on the ground */
  const void1 = (d, s) => { const n = (s - 0.25) / STEP; if (!s || n % 1) return false; const z = zs[d].find(([k, x]) => n >= from(k) && n <= x.e.to); return z ? !counts(z) : d < 2 && d !== win && s > (base.z?.t || 0) }
  const choose = () => {
    const cut = Math.min(Infinity, ...[...banned].map(from)); good = new Map(mine.filter(([k]) => from(k) < cut).map(([k, x]) => [k, x.t])); spent = lists(); for (const [k, x] of mine) if (good.has(k)) fill(spent, x)
    // the ground without the marks of those that do not count: the other device's square, else the one both had
    const clean = (m, m0, sick, bare) => { const o = { ...m }; for (const k of Object.keys(m)) { const q = lands.map((L, d) => [m0(L)[k], d]), ill = q.map(([x, d]) => !!x && sick(x, d, k)); if (!ill.some(Boolean)) continue; const b0 = m0(base)[k], v = q.filter(([x], d) => x && !ill[d]).map(([x]) => x)[0] || (b0 && !sick(b0, 2, k) ? b0 : null) || bare(q.find((_, d) => ill[d])[0]); if (v) o[k] = v; else delete o[k] } return o }
    if (zs.some((z) => z.length)) {
      C = clean(out0.c, (L) => L.c, (x, d) => void1(d, x.t) || void1(d, x.p?.id), (x) => (x.s ? { t: x.t, s: 1, ...(x.m ? { m: x.m } : {}) } : null))
      // what a counting soldier has sown stands, whatever the other device did to the empty bed meanwhile: a seed sown there by hand comes back, compost spread there stays
      for (const [k, x] of Object.entries(lands[win].c)) if (x.p && x.p.id % 1 && x.p.id > (base.z?.t || 0) && zs[win].some((z) => counts(z) && (x.p.id - 0.25) / STEP >= from(z[0]) && (x.p.id - 0.25) / STEP <= z[1].e.to)) { const o = lands[1 - win].c[k]?.m, m = x.m || (o && o !== base.c[k]?.m ? o : 0); C = { ...C, [k]: { ...x, t: Math.max(x.t, C[k]?.t || 0), ...(m ? { m } : {}) } } }
    } else C = out0.c
    R.c = C; R.spent = spent; const mineLost = zs[0].filter((z) => !counts(z)), Z = lands.map((L) => L.z?.t || 0), one = mineLost.length === 1 && mineLost[0][1].e.to * STEP === Z[0] // one long shift that falls away is worked again; of several the hours are gone, for in between he may have sent the soldiers to fight
    const zt = Math.max(Z[1], one ? (from(mineLost[0][0]) - 1) * STEP : Z[0]); R.z = zt ? { t: zt } : out0.z; R.free = lists(); for (const z of zs.flat()) if (!counts(z)) fill(R.free, z[1]) // what only those had taken
  }
  const picked = (k, id) => [...spent.h].some((q) => q.startsWith(`${k}:${id}:`)) || rcs.some((rc) => Object.keys(rc).some((q) => !rc[q].no && q.startsWith(`ld:h:${k}:${id}:`)))
  /** collected by hand here, by a soldier there: his deed is undone, not merely forgotten. told = some shift names it, also one that does not count */
  const byHand = (id, l) => { const m = /^ld:([hjcg]):(.+?)x*$/.exec(id), e = /^ld:e:(.+?)x*$/.exec(id); return e ? l.f.has(e[1]) : !!m && l[m[1]].has(m[2]) }, taken = (id) => byHand(id, spent), told = (id) => byHand(id, named)
  /** it lives on something that a shift which does not count had sown */
  const orphan = (id, t) => { const l = rcs.map((rc, d) => rc[id] && void1(d, +t)); return l.some((x) => x === true) && !l.some((x) => x === false) }
  /** the rounds of the animals and the pond ('hen:3'): each is fed once and collected once, whoever does it. meals, eggs = by hand, counted so far; had = in the shared copy */
  const batch = new Map(), fell = new Set(), prized = new Set(), had3 = Object.entries(rb).filter(([k, x]) => !x.no && !moved[k] && k.startsWith('ld:v:')).map(([k]) => k.split(':').slice(2, 5).join(':')), madeOf = (v) => (batch.has(v) ? batch.get(v) : Object.entries(rb).find(([k, x]) => !x.no && !moved[k] && k.replace(/x+$/, '') === `ld:e:${v}`)?.[1].m) // how much was filled in, by the filling that counts
  const meals = new Set(), eggs = new Set(), had = lists(); for (const [k, x] of Object.entries(rb)) if (!x.no && !moved[k]) { const m = /^ld:([ej]):(.+?)x*$/.exec(k); if (m) had[m[1] === 'e' ? 'f' : 'j'].add(m[2]); if (x.e) fill(had, x) }
  const baseFed = (v) => { const [id, n] = v.split(':'), x = id === 'pond' ? base.w : base.a[id]; return !!x?.f && (x.r || 0) === +n && !void1(2, x.f) && !Object.keys(moved).some((k) => k.replace(/x+$/, '') === `ld:e:${v}`) /* undone since: then only the filling that is counted anew says so */ }, isFed = (v) => meals.has(v) || spent.f.has(v) || had.f.has(v) || baseFed(v), isDone = (v) => eggs.has(v) || spent.j.has(v) || had.j.has(v), may = (v) => { const [id, n] = v.split(':'), x = id === 'pond' ? base.w : base.a[id]; return !+n || isDone(`${id}:${n - 1}`) || (x && (x.r || 0) >= +n && !void1(2, x.t)) } // the round before must have been collected
  /** when a round was fed, told by the receipts that count: no record of the ground is left that says so */
  const fedAt = (id, v, q) => Math.min(...q.map(([x]) => (x.f && (x.r || 0) === +v.split(':')[1] ? x.f : Infinity)), ...rcs.flatMap((rc) => Object.entries(rc).filter(([k, x]) => !x.no && (k.replace(/x+$/, '') === `ld:e:${v}` || (x.e?.f || '').split(',').includes(v))).map(([, x]) => x.t)))
  /** an animal as the deeds that count have left it: the record that has come furthest among those they explain */
  const settled = (id, of, m) => { const q = [...lands.map((L, d) => [of(L), d]), [of(base), 2]].filter(([x]) => x), right = ([x, d]) => (x.k !== 'work' || ((!(x.r > (of(base)?.r || 0)) || isDone(`${id}:${x.r - 1}`)) && (!x.f || madeOf(`${id}:${x.r || 0}`) == null || madeOf(`${id}:${x.r || 0}`) === x.n))) && !void1(d, x.t) && !void1(d, x.f) && (!x.f || isFed(`${id}:${x.r || 0}`)) && !(R.free.j.has(`${id}:${(x.r || 0) - 1}`) && !isDone(`${id}:${(x.r || 0) - 1}`)), l = q.filter(right).map(([x]) => x).sort((a, b) => (b.r || 0) - (a.r || 0) || !!b.f - !!a.f || (a.f || 0) - (b.f || 0)), top = (k) => Math.max(0, ...q.map(([x]) => x[k] || 0))
    let x = l[0] || { ...(of(base) || (m.k === 'work' ? { ...m, r: 0 } : m)), f: 0 }; if (x.f && isDone(`${id}:${x.r || 0}`)) x = { ...x, f: 0, r: (x.r || 0) + 1 }; const v = `${id}:${x.r || 0}`; if (!x.f && isFed(v)) { const f = fedAt(id, v, q); if (isDone(v)) x = { ...x, r: (x.r || 0) + 1 }; else if (f < Infinity) x = { ...x, f, ...(m.k === 'work' ? { n: madeOf(v) || x.n || 1 } : {}) } } return { ...m, r: x.r || 0, f: x.f || 0, ...(x.n ? { n: x.n } : {}), ...(m.b != null || m.p != null ? { b: top('b'), p: top('p') } : {}) } }
  R.beasts = () => Object.fromEntries(Object.entries(out0.a).map(([id, a]) => [id, settled(id, (L) => L.a[id], a)])); R.pond = () => (out0.w ? settled('pond', (L) => L.w, out0.w) : out0.w)
  const no = (id, x) => {
    if (x.u && fell.has(x.u)) return true // a prize of the fair without its entry
    const pz = /^ld:v:([^:]+:[^:]+:\d)/.exec(id); if (pz) { if (prized.has(pz[1])) return true; prized.add(pz[1]); return false } // every medal once a day, whoever won it first
    if (id.startsWith('ld:z:')) return good.get(id) !== x.t
    if (taken(id)) return true; const f = /^ld:([ej]):(.+?)x*$/.exec(id); if (f?.[1] === 'e') { if (!may(f[2])) return true; meals.add(f[2]); if (x.m) batch.set(f[2], x.m); return false } if (f) { if (!isFed(f[2]) || (x.m && madeOf(f[2]) != null && madeOf(f[2]) !== x.m)) return true; eggs.add(f[2]); return false }
    if (id.startsWith('ld:x:') && x.y && lost.has(x.y[0])) return true // sold or filleted, but it had never gone back into the box
    if (x.q) { const [cat, wk, got] = x.q, k = `${cat}|${wk}`; if (sold[k] + got > CAP[cat]) return true; sold[k] += got; return false }
    const m = /^ld:([phml]):(\d+:\d+):([\d.]+)/.exec(id); if (!m) return false; const [, t, k, i] = m, c = C[k]
    if (t === 'p' && c?.p?.id !== +i && !picked(k, i)) return true
    if (t === 'l') return c?.m === +i || sour.has(`${k}:${i}`) || rcs.some((rc) => rc[`ld:m:${k}:${i}`]?.no) // the sack was never there
    if (t === 'h' && (bad.has(`${k}:${i}`) || orphan(id, i) || rcs.some((rc) => rc[`ld:p:${k}:${i}`]?.no))) return true
    return t === 'm' && !!c?.m && c.m !== +i && !rb[`ld:m:${k}:${c.m}`] && rcs.some((rc) => rc[`ld:m:${k}:${c.m}`])
  }
  const begin = () => { for (const l of [bad, sour, lost, meals, eggs, batch, fell, prized]) l.clear(); for (const k of had3) prized.add(k); choose(); for (const [, x] of rcs.flatMap(fresh)) if (x.q) sold[`${x.q[0]}|${x.q[1]}`] = start(x.q[0], x.q[1]) }; choose()
  /** a shift that picked what grew from a seed nobody had, or an egg of a hen that was never fed */
  const sick = (x) => !!x.e?.h?.split(',').some((v) => { const p = v.split(':').slice(0, 3).join(':'); return bad.has(p) || rcs.some((rc) => rc[`ld:p:${p}`]?.no) }) || !!x.e?.j?.split(',').some((v) => !isFed(v)) || !!x.e?.f?.split(',').some((v) => !may(v))
  return Object.assign(R, { no, told, sick, start: begin, ban: (k) => banned.add(k), lost: (id, x) => { fell.add(id); const p = /^ld:([pm]):(\d+:\d+:[\d.]+)/.exec(id); if (p) (p[1] === 'p' ? bad : sour).add(p[2]); if (x?.z) lost.add(x.z) } })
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
  let L = landOf(F); if (rules?.c) L = { ...L, c: rules.c, a: rules.beasts(), w: rules.pond(), ...(rules.z ? { z: rules.z } : {}) }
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
  // an animal that could not be paid
  L = { ...L, a: Object.fromEntries(Object.entries(L.a).filter(([id]) => !off(`ld:a:${id}`))) }
  // the pond of the save holds what is shown: tank fish and those above the ceiling are in the box
  if (F.pond?.yard) { const y = yardOf(F.pond); if (y.length !== Object.keys(F.pond.yard).length) F = { ...F, pond: { ...F.pond, yard: Object.fromEntries(y.map((u) => [u, 1])) } } }
  // a place at the fair whose prize does not count, and the stand for four of them
  if (L.v) { const at = (t, k, d) => Object.entries(rc).filter(([id, x]) => !x.no && id.startsWith(`ld:${t}:${k}:${d}`)); L = { ...L, v: Object.fromEntries(Object.entries(L.v).map(([k, q]) => {
    const w = base.v?.[k], day = w?.d === q.d ? w : null, top = at('v', k, `${q.d}:`).reduce((a, [id]) => Math.max(a, +id.split(':')[4] || 0), 0), s = Math.max(day?.s || 0, ...at('u', k, `${q.d}:`).map(([, x]) => x.m || 0)), m = Math.max(w?.m || 0, s, ...at('u', k, '').map(([, x]) => x.m || 0)); return [k, { ...q, p: Math.max(top, day?.p || 0), s, m }]
  })) } }
  if (L.b.st_fair && !['veg', 'fish', 'dish', 'beast'].every((k) => L.n[`fair:${k}`] > 0)) { const { st_fair: _, ...bs } = L.b, { fair0: _q, ...qs } = L.q || {}; L = { ...L, b: bs, q: qs } }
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
