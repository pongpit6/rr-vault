/**
 * Everything the walking hunt pays or takes is one receipt: { t: when, add: { path in farm: number }, no?: 1 (undone) … }, see settle().
 * A receipt is applied once, by its id (a pack that came back has a new number), so two devices that hunted apart keep both, and the same pack is paid once.
 * mergeWalk() puts both devices together: what the receipts explain is added up from the shared copy, the rest follows the old rules of gameMerge.js.
 * A craft or a gift that the things of both devices together cannot pay is undone as a whole.
 */
import { addCard } from '../cards'
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x), num = (x) => (typeof x === 'number' ? x : 0)
export const KEEP = 260, limit = { keep: KEEP, quests: 400, weekly: 120, gifts: 50, land: 220, sales: 200, finds: 60, shifts: 240, deep: 200 }
/** 'bag.t:wolf' → its value; ids may hold dots nowhere, so a plain split is enough */
export const at = (f, path) => path.split('.').reduce((o, k) => (isObj(o) ? o[k] : undefined), f)
/** a copy of farm with a number put at a path */
export function put(f, path, v) { const [k, ...r] = path.split('.'); return { ...f, [k]: r.length ? put(isObj(f?.[k]) ? f[k] : {}, r.join('.'), v) : v } }
const addTo = (f, path, n) => { const v = num(at(f, path)) + n; return put(f, path, Math.round(v * 1000) / 1000) }
export const paid = (f, id) => !!f.walk?.rc?.[id]
/** the last try of a receipt was undone when two devices met (each new try carries one x more: anewId) */
export const refused = (rc, id) => { let no = false; for (; rc[id]; id += 'x') { if (!rc[id].no) return false; no = true } return no }
export const anewId = (f, id) => { while (f.walk?.rc?.[id]?.no) id += 'x'; return id }
/** the oldest are forgotten: of hand-ins and gifts far later than of hunts (there are few, and they pay more); sales under a weekly ceiling outlast their week (never more than 170 fit into one); what is done once in a life ('q:sm1:0', the 96 costumes) never. Of weekly ones ('q:gu7:2026-12-28') the last 120: three months of all of them on a device that is away */
const last = (l, n) => (l.length <= n ? l : l.sort((a, b) => b[1].t - a[1].t).slice(0, n))
export const trim = (rc) => { const l = Object.entries(rc); if (l.length <= limit.keep) return rc; const ever = [], week = [], quest = [], hunt = [], land = [], sale = [], shift = [], find = [], deep = []; for (const e of l) (e[1].q ? sale : e[0].startsWith('ld:z:') ? shift : /^ld:[gyv]:/.test(e[0]) ? find : /^(q:[^:]+:0x*|cos:.+|ld:[fiq]:.+|fs:.+)$/.test(e[0]) ? ever : /^(qr|ru):/.test(e[0]) ? deep : e[0].startsWith('ld:') ? land : /^q:[^:]+:\d{4}-/.test(e[0]) ? week : /^(q|gift):/.test(e[0]) ? quest : hunt).push(e); return Object.fromEntries([...ever, ...last(week, limit.weekly), ...last(quest, limit.quests), ...last(hunt, limit.keep), ...last(land, limit.land), ...last(sale, limit.sales), ...last(find, limit.finds), ...last(deep, limit.deep), ...last(shift, limit.shifts)]) }
/** EXP by hand gets less the longer the day (owner 30 Dec 2026): kills of the day so far → share */
export const STEPS = [[60, 0.5], [150, 0.25], [Infinity, 0.1]]
export const stepOf = (n) => STEPS.find(([to]) => n < to)[1]
/**
 * EXP and kills of the day of some receipts, one after the other in the order of the clock. st = { d, n: kills that day, raw: the rest below 1 };
 * x = EXP of every monster before the step, w = who gets it; rest = { day: kills whose receipts are no longer kept } (the oldest of that day)
 */
export function count(st, list, rest = {}) {
  let d = st.d || '', n = num(st.n) + num(rest[st.d]), raw = num(st.raw); const by = {}, day = {}; let sum = 0
  for (const r of list) {
    if (!r.x) continue; if (r.day > d) { d = r.day; n = num(rest[d]) } let k = r.day === d ? n : r.n0 || 0, v = 0
    for (const e of r.x) v += e * stepOf(k++); if (r.day === d) n = k; raw += v; sum += v; day[r.day] = num(day[r.day]) + v; for (const id of r.w || []) by[id] = num(by[id]) + v
  }
  return { d, n, raw, sum, by, day }
}
const rnd4 = (v) => Math.max(0, Math.round(v * 1e4) / 1e4)
const stOf = (f) => ({ d: f.walk?.day?.d || '', n: num(f.walk?.day?.n), raw: num(f.walk?.xr) })
/** something that works for days: the same again makes it longer, another one takes its place */
export const lengthen = (cur, i, t) => ({ id: i.id, to: (cur?.id === i.id && cur.to > t ? cur.to : t) + i.days * 864e5 })
/**
 * apply a receipt: → new farm, or null when it was paid before or would take what is not there.
 * m = size of a batch of the workshop, u = the receipt this one hangs on: if that does not count, neither does this (land/merge.js)
 * add = numbers by path · x, w, day = EXP of every monster, who gets it, the day · eq = the pieces of equipment that came · fiat = paid at once for pieces sold (lib/rpg.js pays it) · i = something that works for days · q = [what is sold, week, FIAT] for the weekly ceilings · y = [number, fish] that left the box, z = number of a fish that went back into it · e = what a shift of the soldiers used up first (land/crew.js, land/merge.js) · c = cards ('n:wolf', glowing 'g:wolf', for the hundredth win 'pn:', 'pg:')
 */
export function settle(f, id, { add = {}, eq = null, day = null, x = null, w = null, fiat = 0, i = null, c = null, q = null, y = null, z = null, e = null, m = null, u = null, t = Date.now() }) {
  if (paid(f, id)) return null; let out = f
  for (const [p, n] of Object.entries(add)) { if (n < 0 && num(at(out, p)) + n < 0) return null; out = addTo(out, p, n) }
  const st = stOf(f), rec = { t, add, ...(eq?.length ? { eq } : {}), ...(x ? { x, w, day, n0: st.d === day ? st.n : 0 } : {}), ...(fiat ? { fiat } : {}), ...(i ? { i } : {}), ...(c?.length ? { c } : {}), ...(q ? { q } : {}), ...(y ? { y } : {}), ...(z ? { z } : {}), ...(e ? { e } : {}), ...(m ? { m } : {}), ...(u ? { u } : {}) }
  if (x) {
    const c = count(st, [rec]), h = out.huntXp, xp = Math.floor(c.raw + 1e-6); out = put(put(out, 'walk.day', { d: c.d, n: c.n }), 'walk.xr', rnd4(c.raw - xp)); if (xp) for (const k of w || []) out = addTo(out, `mxp.${k}`, xp)
    out = { ...out, huntXp: { date: day, day: (h?.date === day ? num(h.day) : 0) + xp, total: num(h?.total) + xp } }
  }
  if (i) out = put(out, 'walk.idle', lengthen(out.walk?.idle, i, t))
  return { ...out, walk: { ...out.walk, rc: trim({ ...(out.walk?.rc || {}), [id]: rec }) } }
}
/** what changed between two farms in the places a win touches, as receipt lines */
export function diff(a, b, roots = ['bag', 'dex', 'glowDex', 'kills', 'bossKills', 'eq.shards']) {
  const out = {}; for (const r of roots) { const x = at(a, r), y = at(b, r); if (typeof y === 'number') { if (y !== num(x)) out[r] = y - num(x) } else for (const k of Object.keys(y || {})) if (typeof y[k] === 'number' && y[k] !== num(x?.[k])) out[`${r}.${k}`] = y[k] - num(x?.[k]) } return out
}
const e3 = (v) => (Math.abs(v) < 1.5e-3 ? 0 : v)
const STOCK = /^(bag\.|walk\.kit\.|eq\.shards$|herb\.inv\.|land\.g\.|bench\.it\.)/ // things that are used up
const stock = (l, r) => (Math.sign(l) === Math.sign(r) ? (Math.abs(l) > Math.abs(r) ? l : r) : l + r)
/** has a copy the piece still, in the bag or on the stall? */
const holds = (f, u) => !!(f.eq?.bag?.some((y) => y.u === u) || f.eq?.stall?.some((y) => y.item?.u === u))
/** a pack of the field: 'w:f1:a:3' → its place and which time it stood there */
export const packId = (k) => { const m = /^w:(.+):(\d+)$/.exec(k); return m && [m[1], +m[2]] }
const stem = (k) => k.replace(/x+$/, '')
/** receipts are kept for a while only; the lasting numbers of a copy tell whether something was paid all the same */
const paidLong = (k, f, B) => {
  const w = f.walk || {}, p = packId(k) || /^g:(.+):(\d+)$/.exec(k)?.slice(1); if (p) return num((k[0] === 'w' ? w.sp : w.gt)?.[p[0]]?.g) > +p[1]
  const g = /^gift:(\d+)x*$/.exec(k); if (g) return num(w.q?.gifts) > +g[1]; if (k === 'escort') return !!w.q?.escort; if (k.startsWith('c:')) return !!w.open?.[k.slice(2)]; if (k.startsWith('cos:')) return !!f.cos?.own?.[stem(k).slice(4).replace(':', '_')]
  // his land: a square that was cleared, a plant that no longer stands there, a wish that was granted, a gift of a day that is over
  // (only what the shared copy still had can be gone on the other device because it was used there)
  if (k.startsWith('ld:')) { const [, t, a, b, i] = k.split(':'), l = f.land || {}, c = l.c?.[`${a}:${b}`], c0 = B.land?.c?.[`${a}:${b}`]; return t === 'c' ? !!c : t === 'h' ? c0?.p?.id === +i && !!c && c.t > c0.t && c.p?.id !== +i : t === 'l' ? c0?.m === +i && !!c && c.m !== +i : t === 'o' ? num(l.o?.[a]?.n) > +b : t === 'f' ? (a[0] === 'h' ? num(l.lv) >= +a[1] : !!l.lots?.[a]) : t === 'b' ? !!(l.b?.[a] || l.b?.[stem(a)]) : t === 'g' ? l.day?.d === a && !!(b[0] === 'p' ? l.day.p?.[b[1]] : l.day.i?.[b]) : t === 'x' ? [k.slice(5), stem(k.slice(5))].some((u) => B.pond?.fish?.[u] && !f.pond?.fish?.[u]) : t === 'i' ? !!l.t : t === 'a' ? !!l.a?.[a] : t === 'q' ? !!l.q?.[`${a}${b}`] : t === 'j' ? num((a === 'pond' ? l.w : l.a?.[a])?.r) > +stem(b) : t === 'e' ? ((q) => num(q?.r) > +stem(b) || (num(q?.r) === +stem(b) && !!q?.f))(a === 'pond' ? l.w : l.a?.[a]) : false }
  const p2 = /^(qr|ru|fs):([^:]+):([^:]+)/.exec(k); if (p2) { const [, t, a, b] = p2; return t === 'fs' ? num(w.bd?.[a]) > +stem(b) : t === 'ru' ? String(w.ru?.[a] || '') === stem(b) : String(w.qr?.[a] || '') === `${stem(b)}:4` } // only of that very day: another day says nothing
  const q = /^q:([^:]+):(.+?)x*$/.exec(k); return !!q && (!!w.q?.[`d:${q[1]}`] || !!w.q?.[`d:${q[1]}@${q[2]}`] || num(w.q?.[`n:${q[1]}`]) > +q[2])
}
/** First contact has no common save to subtract. Only unmatched hunts and gathers
 * can establish new rewards. A later generation also proves an old receipt was paid. */
export function firstWalk(main, other) {
  if (!main || !other?.walk?.rc || main === other) return main
  const apart = (a, b) => Object.fromEntries(Object.entries(a.walk?.rc || {}).filter(([id, r]) =>
    /^(w|g|qr):/.test(id) && !r.no && !b.walk?.rc?.[id] && !paidLong(id, b, {})))
  const right = apart(other, main)
  if (!Object.keys(right).length) return main
  const left = apart(main, other), walk = { ...main.walk }, out = { ...main, walk }
  for (const key of ['sp', 'gt', 'seen', 'qr']) {
    if (!other.walk[key]) continue
    const map = walk[key] = { ...walk[key] }
    for (const [id, v] of Object.entries(other.walk[key])) {
      const prev = map[id]
      if (!prev || (key === 'qr' ? v > prev : v.g > prev.g || (v.g === prev.g && v.t > prev.t))) map[id] = v
    }
  }
  if (Object.values(right).some((r) => r.eq?.length) && !out.eq?.bag) out.eq = { ...out.eq, bag: [] }
  // Only card pages named in incoming wins belong to this repair.
  for (const code of new Set(Object.values(right).flatMap((r) => r.c || []))) {
    const [kind, id] = code.split(':'), keys = kind.endsWith('g') ? ['glowCards', 'glowSpare', 'glowPity'] : ['cards', 'cardSpare', 'cardPity']
    for (const key of keys) if (num(other[key]?.[id]) > num(out[key]?.[id])) {
      if (out[key] === main[key]) out[key] = { ...main[key] }
      out[key][id] = other[key][id]
    }
  }
  const side = (f, rc) => ({ farm: { ...f, walk: { ...f.walk, rc } } })
  const { farm } = mergeWalk({}, side(main, left), side(other, right), { farm: out })
  farm.walk = { ...farm.walk, rc: trim({ ...main.walk?.rc, ...farm.walk.rc }) }
  return farm
}
/** receipts of the shared copy that one device has undone or settled differently since */
export const movedOf = (rb, ...rcs) => Object.keys(rb).filter((k) => !rb[k].no && rcs.some((rc) => rc[k] && (rc[k].no || rc[k].t !== rb[k].t)))
/** rules = what the land has to say (land/merge.js): no(id, receipt) → true when it cannot count, lost(id) tells it of every one that does not */
export function mergeWalk(base, local, remote, out, rules = null) {
  const B = base?.farm || {}, L = local?.farm || {}, R = remote?.farm || {}; let rb = B.walk?.rc || {}, l0 = L.walk?.rc || {}, r0 = R.walk?.rc || {}
  if (!out?.farm || (!L.walk && !R.walk)) return out
  // undone in the shared copy, forgotten by one device and done anew under the same number: the old mark says nothing any more
  const anew = Object.keys(rb).filter((k) => rb[k].no && [l0[k], r0[k]].some((x) => x && !x.no)), less = (rc, same) => Object.fromEntries(Object.entries(rc).filter(([k, x]) => !(anew.includes(k) && (same || (x.no && x.t === rb[k].t)))))
  if (anew.length) { [l0, r0] = [less(l0), less(r0)]; rb = less(rb, true) }
  // receipts all copies shared, that one device has undone or settled differently since: taken out of the shared copy and counted like new ones
  const moved = movedOf(rb, l0, r0), old = Object.fromEntries(moved.map((k) => [k, rb[k]])), rl = { ...old, ...l0 }, rr = { ...old, ...r0 }, isNew = (k) => !rb[k] || !!old[k]
  const fresh = (rc) => Object.keys(rc).filter((k) => isNew(k) && !rc[k].no), fl = fresh(rl), fr = fresh(rr), all0 = [...new Set([...fl, ...fr])]
  // of the same pack the earlier result counts, but a piece of equipment he kept goes before one that was sold at once
  const one = (k) => { const a = rl[k], b = rr[k]; if (!a || !b) return a || b; if (a.e || b.e) return rules?.version?.(k) || a; if (a.m && b.m && a.m !== b.m && k.startsWith('ld:j:')) { const e = one(k.replace('ld:j', 'ld:e').replace(/x+$/, '')); if (e?.m) return e.m === b.m ? b : a } /* what was taken out goes with what was filled in */ if (!!a.eq !== !!b.eq && a.x) return a.eq ? a : b; return a.t <= b.t ? a : b }
  // what the other device has long paid (its receipt is no longer kept) is not paid again
  const stems = [rl, rr].map((rc) => new Set(Object.keys(rc).filter((k) => !rc[k].no).map(stem))), closed = (k) => !rules?.told?.(k) && [[rl, L, 0], [rr, R, 1]].some(([rc, d, i]) => !rc[k] && !stems[i].has(stem(k)) && paidLong(k, d, B))
  const shut = new Set(all0.filter(closed)), undone = (k) => (rules?.version && k.startsWith('ld:z:') ? !rules.version(k) && (rl[k]?.no || rr[k]?.no) : rl[k]?.no || rr[k]?.no), ids = all0.filter((k) => !undone(k) && !shut.has(k)), byTime = (a, b) => a[1].t - b[1].t || (a[0] < b[0] ? -1 : 1), first = rules?.server ? new Set(fr) : null, all = ids.map((k) => [k, one(k)]).sort(first ? (a, b) => first.has(b[0]) - first.has(a[0]) || byTime(a, b) : byTime); /* with shifts of the soldiers on the server, all it has taken goes first */ let f = { ...out.farm }
  const recs = [...moved.map((k) => rb[k]), ...fl.map((k) => rl[k]), ...fr.map((k) => rr[k])], paths = new Set(recs.flatMap((x) => [...Object.keys(x.add), ...Object.keys(x.e?.u || {})])), sum = (l, rc, p) => l.reduce((a, k) => a + num(rc[k].add[p]), 0), run = {}, off = [], e6 = (v) => (Math.abs(v) < 1e-6 ? 0 : v)
  for (const p of paths) { const b = num(at(B, p)) - sum(moved, rb, p), dl = e6(num(at(L, p)) - b - sum(fl, rl, p)), dr = e6(num(at(R, p)) - b - sum(fr, rr, p)); run[p] = b + (STOCK.test(p) ? stock(dl, dr) : Math.max(dl, dr)) }
  // one hand-in is one hand-in, whatever number its second try got ('q:gu7:W1' here, 'q:gu7:W1x' there): the earlier one counts.
  // A quest for something counted that he handed in stays his, even if the win that filled it turns out to be the later result of a pack both devices beat: he did win it, and nothing honest is ever taken back.
  const had = new Map(Object.keys(rb).filter((k) => /^(q|gift|cos):/.test(k) && !rb[k].no && !old[k] && !rl[k]?.no && !rr[k]?.no).map((k) => [stem(k), k])), once = (k) => { if (!/^(q|gift|cos):/.test(k)) return false; const s = stem(k), h = had.get(s); if (h && h !== k) return true; had.set(s, k); return false }
  // a shift of the soldiers that the things of both devices cannot pay is taken out as a whole, and what it had stood in the way of is looked at again (land/merge.js gives its hours back)
  const run0 = { ...run }, had0 = new Map(had); for (;;) {
    rules?.start?.(); off.length = 0; for (const p of Object.keys(run)) delete run[p]; Object.assign(run, run0); had.clear(); for (const [k, v] of had0) had.set(k, v); let ban = null
    for (const [k, x] of all) { const short = Object.entries(x.add).some(([p, n]) => n < 0 && run[p] + n < 0) || Object.entries(x.e?.u || {}).some(([p, n]) => run[p] < n); const z = k.startsWith('ld:z:') && rules?.ban && !rules.no(k, x); if (z && !rules.server && (short || rules.sick(x))) { ban = k; break } if ((short && !z) || (x.add['walk.q.gifts'] && run['walk.q.gifts'] >= limit.gifts) || once(k) || rules?.no(k, x)) { off.push(k); rules?.lost(k, x); continue } for (const [p, n] of Object.entries(x.add)) run[p] += n }
    if (!ban) break; rules.ban(ban)
  }
  for (const p of paths) f = put(f, p, Math.max(0, Math.round(run[p] * 1000) / 1000))
  const rc = { ...rb, ...r0, ...l0 }; for (const k of shut) delete rc[k]; for (const [k, x] of all) rc[k] = x
  for (const k of new Set([...off, ...Object.keys(rc).filter((q) => undone(q))])) rc[k] = { t: (one(k) || rc[k]).t, add: {}, no: 1 }
  // pieces of equipment: those that one device found stay, whichever bag was taken; those of a result that does not count go
  const kept = new Set(all.flatMap(([, x]) => (x.eq || []).map((e) => e.u))), gone = new Set(ids.flatMap((k) => [rl[k], rr[k]]).flatMap((x) => (x?.eq || []).map((e) => e.u)).filter((u) => !kept.has(u))), bag = f.eq?.bag
  // of a pack paid long ago the copy that was paid says whether the piece is still there
  for (const k of shut) { const [x, d] = rl[k] ? [rl[k], R] : [rr[k], L]; for (const e of x.eq || []) if (!holds(d, e.u)) gone.add(e.u) }
  if (Array.isArray(bag)) {
    const has = new Set([...bag.map((x) => x.u), ...(f.eq.stall || []).map((x) => x.item?.u)]), had = (r, k, e) => r[k]?.eq?.some((y) => y.u === e.u), more = all.flatMap(([k, x]) => (x.eq || []).filter((e) => !has.has(e.u) && isNew(k) && !old[k] && [[rl, L], [rr, R]].every(([r, d]) => !had(r, k, e) || holds(d, e.u))))
    if (more.length || [...gone].some((u) => has.has(u))) f = { ...f, eq: { ...f.eq, ...(f.eq.stall ? { stall: f.eq.stall.filter((x) => !gone.has(x.item?.u)) } : {}), bag: [...bag.filter((x) => !gone.has(x.u)), ...more], worn: Object.fromEntries(Object.entries(f.eq.worn || {}).map(([m, l]) => [m, Object.fromEntries(Object.entries(l || {}).filter(([, u]) => !gone.has(u)))])) } }
  }
  // what follows is counted for receipts that are new to the shared copy only
  const news = (l) => l.filter((k) => !old[k]), nl = news(fl), nr = news(fr), na = all.filter(([k]) => !old[k])
  // money for pieces sold at once: taken out of what gameMerge.js added up, and put back once for every pack
  // (one of the shared copy that was undone since is taken out of that too, and counted anew like the things of the bag)
  const cash = (l, r) => l.reduce((a, k) => a + num(r[k].fiat), 0), mb = cash(moved, rb), ml = cash(fl, rl), mr = cash(fr, rr), add2 = (a, b) => (a === b ? a : a + b), dfl = num(local?.fiat) - num(base?.fiat), dfr = num(remote?.fiat) - num(base?.fiat), fiat = [[moved, rb], [fl, rl], [fr, rr]].some(([l, r]) => l.some((k) => r[k].fiat)) ? num(out.fiat) - add2(dfl, dfr) - mb + add2(dfl + mb - ml, dfr + mb - mr) + all.reduce((a, [k, x]) => a + (off.includes(k) ? 0 : num(x.fiat)), 0) : out.fiat
  // cards: gameMerge.js keeps the larger number of the two; the ones the other device found in packs of its own are added. The card for so many wins comes once in all
  const cardsOf = (l, r, o) => { const n = {}; for (const k of l) if (!shut.has(k) && !(o[k] && !o[k].no)) for (const c of r[k].c || []) n[c] = num(n[c]) + 1; return n }, cl = cardsOf(nl, rl, rr), cr = cardsOf(nr, rr, rl)
  for (const key of new Set([...Object.keys(cl), ...Object.keys(cr)].map((c) => c.replace(/^p/, '')))) { const [a, b] = [cl, cr].map((c) => num(c[key])), [p, q] = [cl, cr].map((c) => num(c[`p${key}`])), more = a + b + Math.max(p, q) - Math.max(a + p, b + q); for (let i = 0; i < more; i++) addCard(f, key.slice(2), key[0] === 'g') }
  // EXP and kills of the day: counted again in the order of the clock, so two devices do not both get the high step. What no receipt explains (idle, receipts no longer kept) stays, the larger of the two
  const xs = (l, r) => l.filter((k) => r[k].x).map((k) => [k, r[k]]).sort(byTime).map(([, x]) => x), xl = xs(nl, rl), xr = xs(nr, rr)
  if (xl.length || xr.length) {
    const st = stOf(B), days2 = [L, R].map((d) => d.walk?.day || {}), d = [st.d, ...days2.map((q) => q.d || '')].sort().at(-1), kills = (l) => l.reduce((a, x) => a + (x.day === d ? x.x.length : 0), 0), first0 = (l, q) => { const x = l.find((y) => y.day === q); return x ? num(x.n0) - (st.d === q ? st.n : 0) : 0 }, rest = { ...Object.fromEntries([...new Set([...xl, ...xr].map((x) => x.day))].map((q) => [q, Math.max(0, first0(xl, q), first0(xr, q))])), [d]: Math.max(0, ...[xl, xr].map((l, i) => (days2[i].d === d ? num(days2[i].n) - (st.d === d ? st.n : 0) - kills(l) : 0))) }
    // what each device gave itself, by the kills it knew of
    const own = (l) => { const o = { by: {}, day: {}, sum: 0 }; for (const x of l) { const v = x.x.reduce((a, e, i) => a + e * stepOf(num(x.n0) + i), 0); o.sum += v; o.day[x.day] = num(o.day[x.day]) + v; for (const id of x.w || []) o.by[id] = num(o.by[id]) + v } return o }
    const ol = own(xl), or = own(xr), c = count(st, na.map(([, x]) => x), rest), xb = num(B.walk?.xr), left = (p, a, b) => Math.max(0, e3(num(at(L, p)) + num(L.walk?.xr) - num(at(B, p)) - xb - a), e3(num(at(R, p)) + num(R.walk?.xr) - num(at(B, p)) - xb - b)), real = (p, a, b, v) => num(at(B, p)) + xb + left(p, a, b) + v
    const who = Object.keys(c.by), first = who.length ? real(`mxp.${who[0]}`, num(ol.by[who[0]]), num(or.by[who[0]]), c.by[who[0]]) : xb, part = rnd4(first - Math.floor(first + 1e-3))
    for (const id of new Set([...Object.keys(ol.by), ...Object.keys(or.by), ...who])) f = put(f, `mxp.${id}`, Math.max(num(at(B, `mxp.${id}`)), Math.round(real(`mxp.${id}`, num(ol.by[id]), num(or.by[id]), num(c.by[id])) - part)))
    const hl = L.huntXp, hr = R.huntXp, h = !hl ? hr : !hr ? hl : hl.date >= hr.date ? hl : hr
    if (h) { const b0 = B.huntXp?.date === h.date ? num(B.huntXp.day) : 0, over = (x, o) => (x?.date === h.date ? Math.max(0, e3(num(x.day) - b0 - num(o.day[h.date]))) : 0); f = { ...f, huntXp: { date: h.date, day: Math.round(b0 + Math.max(over(hl, ol), over(hr, or)) + num(c.day[h.date]) - 0.25), total: Math.round(real('huntXp.total', ol.sum, or.sum, c.sum) - part) } } }
    f = { ...f, walk: { ...f.walk, day: c.d === d ? { d, n: c.n } : { d, n: rest[d] }, xr: part } }
  }
  const days = na.filter(([k, x]) => x.i && !off.includes(k)); if (days.length) f = { ...f, walk: { ...f.walk, idle: days.reduce((cur, [, x]) => lengthen(cur, x.i, x.t), B.walk?.idle) } }
  // the elite counts the wins after its fall: those the other device had before it are not among them. One that fell before the two parted keeps its count
  for (const [k, e] of Object.entries(f.walk?.sp || {})) if (e.l && k.endsWith(':elite')) { const mine = L.walk?.sp?.[k]?.t === e.t ? [L, l0] : [R, r0], own = num(mine[0].kills?.[e.l]) - num(mine[0].walk?.sp?.[k]?.k), other = all.reduce((a, [id, x]) => a + (!mine[1][id] && x.t > e.t && !off.includes(id) ? num(x.add[`kills.${e.l}`]) : 0), 0), b0 = B.walk?.sp?.[k], n = b0?.t === e.t ? num(b0.k) : Math.max(0, num(f.kills?.[e.l]) - own - other); if (n !== e.k) f = put(f, 'walk.sp', { ...f.walk.sp, [k]: { ...e, k: n } }) }
  return { ...out, ...(fiat !== out.fiat ? { fiat } : {}), farm: { ...f, walk: { ...f.walk, rc: rules ? rc : trim(rc) } } } // with the land to come, it forgets the oldest only after it has read them
}
