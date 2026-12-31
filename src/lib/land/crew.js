/**
 * The barracks (owner 31 Dec 2026: soldiers who are not fighting come to work, "เฉพาะตัวที่ไม่ได้สู้"). Every 45 seconds each of them does one thing, whether he looks on or not; what he missed is worked
 * out when he comes back, at most eight hours of it. They water, pick and sow again what grew there, feed and collect, clear his ground. They give no care, so his own hands bring the better harvest.
 * All of one shift is one receipt ('ld:z:first step'), so two devices that work out the same hours count them once (land/merge.js).
 * L.s = { soldier: { j: job, t } } · L.z = { t: worked until } · L.sb = { on: may buy seed }
 */
import { todayBkk } from '../bkkDate'
import { anewId, paid, settle } from '../walk/receipts'
import { HERB } from '../herbFish'
import * as LD from './land'
import { LOTS, ROUGH } from './things'
import { cropOf } from './crops'
import { BEAST, beastNow, giveOf, herdOf, pondNow } from './herd'
export const STEP = 45e3, AWAY = 8 * 36e5, ROOMS = [0, 3, 5, 8]
export const JOBS = { farm: { th: 'ทำแปลง', what: 'เก็บเกี่ยว รดน้ำ และหว่านซ้ำ' }, beast: { th: 'ดูแลสัตว์', what: 'ให้อาหาร เก็บไข่ นม ขนแกะ และดูแลบ่อปลา' }, wild: { th: 'ถางที่', what: 'ถางหญ้า ตอไม้ หิน และเก็บของที่ตกอยู่' } }
export const roomsOf = (L) => ROOMS[LD.lvOf(L)]
const stands = (L, k) => Object.values(L.b).some((b) => b.k === k && b.x != null)
/** who works now: [[soldier, job]]. idle(id) = owned, not in a hunting slot, not on a mission */
export const crewOf = (L, idle) => Object.entries(L.s).filter(([id, s]) => JOBS[s.j] && idle(id)).map(([id, s]) => [id, s.j]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, roomsOf(L))
/** when a shift was written: its last step, and a part of a millisecond that tells two different shifts of the same length apart */
const clock = (k, add, e) => k * STEP + Math.round(LD.roll(JSON.stringify([add, e])) * 990) / 1000
/** work until now. c = { idle, B: boons, purse, today }. → { f, did: [{ who, act, x, y, id, k, n, t }], fiat } or null when nothing changed */
export function shift(f0, now, c) {
  const L0 = LD.landOf(f0); if (!stands(L0, 'barracks') || !L0.z) return null; const crew = crewOf(L0, c.idle), k1 = Math.floor(now / STEP), k0 = Math.max(Math.floor(L0.z.t / STEP) + 1, k1 - Math.floor(AWAY / STEP) + 1); if (k0 > k1 || !Object.values(L0.s).some((s) => JOBS[s.j])) return null; if (!crew.length) return { f: { ...f0, land: { ...L0, z: { t: k1 * STEP } } }, did: [], fiat: 0 } // all of them are fighting: those hours are not worked
  const C = { ...L0.c }, A = { ...L0.a }, G = { ...L0.g }, N = { ...L0.n }, more = {}, did = [], first = { h: [], j: [], c: [], g: [] }, started = k0 * STEP; let W = L0.w, day = L0.day, fiat = 0
  const low = {}, dip = () => { for (const k in L0.g) { const d = (G[k] || 0) - L0.g[k]; if (d < (low[k] || 0)) low[k] = d } } // the least there was meanwhile: a seed used and won back was needed all the same
  const got = (o, k, n) => { o[k] = (o[k] || 0) + n; if (!o[k]) delete o[k]; if (n < 0) dip() }, near = (x, y) => { const o = {}; for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = LD.key(x + i, y + j); if (C[k]) o[k] = C[k] } return o }
  /** one square with its neighbours: the rules of land.js on a small piece, so a long day stays quick */
  const piece = (x, y) => ({ ...L0, c: near(x, y), a: A, g: G, n: N, day }), put = (n) => { for (const [k, v] of Object.entries(n.c)) C[k] = v; for (const o of [[G, n.g], [N, n.n]]) { for (const k of Object.keys(o[0])) if (!(k in o[1])) delete o[0][k]; Object.assign(o[0], o[1]) } dip() }
  const beds = Object.entries(C).filter(([, q]) => q.s).map(([k]) => { const [x, y] = LD.xy(k); return { k, x, y } }), ask = (b, t) => { const v = LD.look(piece(b.x, b.y), b.x, b.y, t, c.B); if (!v.soil) { b.ripe = b.dry = Infinity; b.bare = false; return v } b.bare = !v.crop; b.ripe = v.crop ? (v.ripe ? t : t + v.left) : Infinity; b.dry = !v.crop || v.ripe || LD.helped(L0, 'well', b.x, b.y) ? Infinity : v.dry ? t : Math.max(t + STEP, v.p.w || 0); return v }
  for (const b of beds) ask(b, started)
  const rough = crew.some(([, j]) => j === 'wild') ? Object.keys(LOTS).filter((l) => L0.lots[l]).flatMap((l) => { const [a, b, w, h] = LOTS[l].r, o = []; for (let y = b; y < b + h; y++) for (let x = a; x < a + w; x++) if (!C[LD.key(x, y)] && LD.wildAt(x, y)) o.push({ x, y }); return o }) : [], wild = crew.some(([, j]) => j === 'wild'); let gifts = [], today = null
  const at = Object.fromEntries(crew.map(([id]) => [id, { x: 20, y: 12 }])), taken = new Set(), pick = (id, l) => { const p = at[id]; let best = null, d = Infinity; for (const q of l) { if (taken.has(q.k || LD.key(q.x, q.y))) continue; const e = Math.abs(q.x - p.x) + Math.abs(q.y - p.y); if (e < d) { d = e; best = q } } if (best) { at[id] = { x: best.x, y: best.y }; taken.add(best.k || LD.key(best.x, best.y)) } return best }
  for (let k = k0; k <= k1; k++) { const t = k * STEP; taken.clear(); if (wild && todayBkk(t) !== today) { today = todayBkk(t); gifts = LD.gifts({ ...L0, c: C, day }, today) } // the finds of a day belong to its own hours
    for (const [id, job] of crew) {
      if (job === 'farm') {
        let b = pick(id, beds.filter((q) => q.ripe <= t)); if (b) { const v = ask(b, t); if (v.ripe) { const p = C[b.k].p, old = L0.c[b.k]?.p; if (old && old.id === p.id && (old.a || 0) === (p.a || 0)) first.h.push(`${b.k}:${p.id}:${p.a || 0}`); const n = LD.harvest(piece(b.x, b.y), b.x, b.y, t, c.B); put(n.L); if (n.herb) got(more, `herb.inv.${n.k}`, n.n); did.push({ who: id, act: 'pick', x: b.x, y: b.y, k: n.k, n: n.n, herb: n.herb, t }); ask(b, t); continue } }
        b = pick(id, beds.filter((q) => q.dry <= t)); if (b) { const n = LD.water(piece(b.x, b.y), b.x, b.y, t, c.B); if (n) { put(n); did.push({ who: id, act: 'water', x: b.x, y: b.y, t }) } ask(b, t); for (const q of beds) if (q !== b && Math.abs(q.x - b.x) + Math.abs(q.y - b.y) <= 2) ask(q, t); continue }
        b = pick(id, beds.filter((q) => q.bare && cropOf(C[q.k].l) && (G[`s:${C[q.k].l}`] > 0 || (L0.sb?.on && c.purse + fiat >= cropOf(C[q.k].l).seed)))); if (b) { const s = C[b.k].l, n = LD.plant(piece(b.x, b.y), b.x, b.y, s, t, false); if (n) { put(n.L); fiat -= n.fiat; did.push({ who: id, act: 'plant', x: b.x, y: b.y, k: s, t }) } ask(b, t) }
      } else if (job === 'beast') {
        const w = pondNow({ w: W }, f0.pond, t), herd = herdOf({ a: A }), ripe = herd.find(([, a]) => beastNow(a, t).ready), hungry = G.feed > 0 && herd.find(([, a]) => !a.f)
        if (ripe) { const [i, a] = ripe, K = BEAST[a.k], n = giveOf(a, LD.roll(`gv:${i}:${a.f}`)); if (L0.a[i]?.f === a.f) first.j.push(`${i}:${a.f}`); A[i] = { ...a, f: 0, t }; got(G, K.good, n); got(N, `a:${a.k}`, n); did.push({ who: id, act: 'gather', id: i, k: K.good, n, t }) }
        else if (hungry) { const [i, a] = hungry; A[i] = { ...a, f: t, t }; got(G, 'feed', -1); did.push({ who: id, act: 'feed', id: i, t }) }
        else if (stands(L0, 'pond') && w.ready) { if (L0.w?.f === W.f) first.j.push(`pond:${W.f}`); W = { f: 0, t }; got(G, 'fish', w.gives); did.push({ who: id, act: 'gather', id: 'pond', k: 'fish', n: w.gives, t }) }
        else if (stands(L0, 'pond') && w.n && w.hungry && (G.feed || 0) >= w.eats) { W = { f: t, n: w.gives, t }; got(G, 'feed', -w.eats); did.push({ who: id, act: 'feed', id: 'pond', t }) }
      } else {
        const g = gifts.shift(); if (g) { const n = LD.takeGift({ ...L0, c: C, g: G, n: N, day }, today, g.i); if (n) { day = n.L.day; first.g.push(`${today}:${g.i}`); if (n.seed) got(G, `s:${n.seed}`, 3); for (const [m, q] of Object.entries(n.bag)) got(more, `bag.${m}`, q); at[id] = { x: g.x, y: g.y }; did.push({ who: id, act: 'gift', x: g.x, y: g.y, t }); continue } }
        const q = pick(id, rough); if (q) { rough.splice(rough.indexOf(q), 1); const kind = LD.wildAt(q.x, q.y), kk = LD.key(q.x, q.y); C[kk] = { t }; first.c.push(kk); if (LD.roll(`cs:${q.x}:${q.y}`) < 0.12) got(G, 's:radish', 2); for (const [m, n] of Object.entries(ROUGH[kind].give)) got(more, `bag.${m}`, n); did.push({ who: id, act: 'clear', x: q.x, y: q.y, k: kind, t }) }
      }
    }
  }
  const z = { t: k1 * STEP }; if (!did.length) return { f: { ...f0, land: { ...L0, z: { ...z, ...(L0.z.r ? { r: L0.z.r } : {}) } } }, did, fiat: 0 }
  const add = { ...more }; for (const [r, a, b] of [['g', L0.g, G], ['n', L0.n, N]]) for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = (b[k] || 0) - (a[k] || 0); if (d) add[`land.${r}.${k}`] = d }
  const id = `ld:z:${k0}`, land = { ...L0, c: C, a: A, day, z, ...(W ? { w: W } : {}) }; if (paid(f0, id) && !f0.walk.rc[id].no) return { f: { ...f0, land: { ...L0, z: { t: Math.max(L0.z.t, (f0.walk.rc[id].e?.to || k0) * STEP) } } }, did: [], fiat: 0 }
  if (!Object.keys(add).length && !fiat) return { f: { ...f0, land }, did, fiat: 0 }
  const use = Object.fromEntries(Object.entries(low).map(([k, n]) => [`land.g.${k}`, -n])), e = { to: k1, ...(Object.keys(use).length ? { u: use } : {}), ...Object.fromEntries(Object.entries(first).filter(([, l]) => l.length).map(([k, l]) => [k, l.join()])) }, n0 = settle(f0, anewId(f0, id), { add, t: clock(k1, add, e), ...(fiat ? { fiat } : {}), e }); if (!n0) return { f: { ...f0, land: { ...L0, z } }, did: [], fiat: 0 }
  // while he only looks on, half an hour of steps is one receipt that grows (the longer of the same start counts when two devices meet); a deed of his own in between ends it (deeds.js), so what was picked first and used then stays in this order
  const old = L0.z.r && f0.walk.rc[L0.z.r], from = parseInt(L0.z.r?.slice(5)), join = old && !old.no && old.e && k1 - from < 40, nid = anewId(f0, id); let n = n0; z.r = join ? L0.z.r : nid
  if (join) { const { [nid]: one, ...rc } = n0.walk.rc, sum = { ...old.add }; for (const [p, v] of Object.entries(one.add)) { sum[p] = (sum[p] || 0) + v; if (!sum[p]) delete sum[p] } const cash = (old.fiat || 0) + fiat, both = { to: k1 }, u = { ...(old.e.u || {}) }; for (const [p, v] of Object.entries(e.u || {})) u[p] = Math.max(u[p] || 0, v - (old.add[p] || 0)); for (const p of Object.keys(u)) if (!(u[p] > 0)) delete u[p]; if (Object.keys(u).length) both.u = u; for (const w of ['h', 'j', 'c', 'g']) { const l = [old.e[w], e[w]].filter(Boolean).join(); if (l) both[w] = l } n = { ...n0, walk: { ...n0.walk, rc: { ...rc, [L0.z.r]: { t: clock(k1, sum, both), add: sum, ...(cash ? { fiat: cash } : {}), e: both } } } } }
  // the book knows the herbs they brought in
  const found = { ...(n.herb?.found || {}) }; for (const q of did) if (q.herb && HERB[q.k]) { const o = found[q.k] || { at: null, planted: 1, harvested: 0, best: 0 }; found[q.k] = { ...o, at: o.at || c.today, harvested: (o.harvested || 0) + 1, best: Math.max(o.best || 0, q.n) } }
  return { f: { ...n, ...(did.some((q) => q.herb) ? { herb: { ...n.herb, found } } : {}), land: { ...land, g: Object.fromEntries(Object.entries(n.land.g || {}).filter(([, q]) => q > 0)), n: n.land.n || {} } }, did, fiat }
}
/** what a shift brought, for the board: { pick: { carrot: 12 }, water: 40, … } */
export function sumUp(did) { const o = { goods: {}, water: 0, plant: 0, feed: 0, clear: 0, gift: 0 }; for (const d of did) { if (d.act === 'pick' || d.act === 'gather') o.goods[d.k] = (o.goods[d.k] || 0) + d.n; else o[d.act]++ } return o }
