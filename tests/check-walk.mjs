/** The walking hunt (lib/walk, lib/questBook.js): every place can be reached, fights end and reward thinking, a win pays the drops of the idle hunt without gold shards,
 *  EXP goes down in steps, crafts have a sure fourth try and bring no money, quests pay once, several devices keep every hunt once. node tests/check-walk.mjs [stories] */
import { existsSync } from 'node:fs'
import { createServer } from 'vite'
import { bots } from './walk-bots.mjs'
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' }), X = (f) => v.ssrLoadModule(`/src/lib/${f}`)
const L = await X('walk/lands.js'), G = await X('walk/grid.js'), FT = await X('walk/fight.js'), FI = await X('walk/field.js'), C = await X('walk/craft.js'), R = await X('walk/receipts.js'), N = await X('walk/need.js'), M = await X('walk/mons.js'), Q = await X('questBook.js'), F = await X('farm.js'), D = await X('farmData.js'), GM = await X('gameMerge.js'), P = await X('power.js'), S = await X('services.js')
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log('✗', t) } }
const real = Math.random; let sd = 7; const seeded = (k = 7) => { sd = k; Math.random = () => (sd = (sd * 48271) % 2147483647) / 2147483647 }; seeded()

/* ---------- places ---------- */
const pic = (f) => existsSync(`public/sprites/${f}.png`)
for (const [k, p] of Object.entries(L.PROP)) ok(!p.img || (pic(p.img) && p.w > 0), `picture of ${k}`)
for (const w of Q.WORKS) ok(L.PROP[w.prop], `works ${w.prop}`); for (const k of ['arch', 'seedbed', 'heap', 'thorn', 'fire0', 'fire1', 'seed']) ok(L.PROP[k], `prop ${k}`)
for (const id of L.CHAIN) {
  const m = L.build(id), all = Object.fromEntries((m.gates || []).map((g) => [g.id, 1])), from = id === 'town' ? [18 * 32, 14.4 * 32] : [(m.exits.find((e) => e.side === 'S').at + 1) * 32, m.py - 40]
  const T = [...(m.packs || []).map((p) => [`pack ${p[0]}`, p[1], p[2]]), ...(m.camps || []).map((p) => [`camp ${p[0]}`, p[1], p[2] + 0.9]), ...(m.gather || []).map((p) => [`plant ${p[0]}`, p[2], p[3] + 0.3]), ...(m.chests || []).map((p) => [`chest ${p[0]}`, p[1], p[2] + 0.7]), ...(m.seeds || []).map((p) => [`seed ${p[0]}`, p[1], p[2] + 0.3]), ...(m.sights || []).map((p) => [p[0], p[1], p[2] + 0.6]), ...(m.elite?.[1] || []).map((p) => ['elite', ...p]), ...(m.boss ? [['boss', m.boss[1], m.boss[2] + 1]] : []), ...m.exits.map((e) => [`way to ${e.to}`, e.at + 1, e.side === 'N' ? 1 : m.h - 0.6]), ...(id === 'town' ? Object.entries(L.FOLK).map(([k, f]) => [k, f.x, f.y + 0.5]) : [])]
  for (const [what, x, y] of T) { const p = G.findPath(m, from, [x * 32, y * 32], L.shutOf(id, all)), e = p?.at(-1); ok(e && Math.hypot(e[0] - x * 32, e[1] - y * 32) < 27, `${id}: ${what} cannot be reached`) }
  for (const e of m.exits) { ok(L.MAPS[e.to].exits.some((q) => q.to === id), `${id} → ${e.to} has a way back`); ok(G.walkable(L.build(e.to), e.x * 32, e.y * 32), `${id} → ${e.to} lands on free ground`) }
  for (const p of m.packs || []) for (let g = 0; g < 30; g++) ok(L.packOf(id, p[0], g).every((q) => D.MON_BY_ID[q]?.map === m.land && D.MON_BY_ID[q].kind === 'normal'), `${id}:${p[0]} holds only everyday monsters of its land`)
}
{ const f1 = L.build('f1'), at = [23 * 32, 25 * 32], over = [23 * 32, 13 * 32], far = (s) => (G.findPath(f1, at, over, s) || []).length; ok(far(L.shutOf('f1', {})) > far([]) + 6, 'the broken bridge is a detour, the repaired one a short way') }
for (const id of ['f1', 'f2', 'f3']) { const m = L.build(id), s = m.exits.find((e) => e.side === 'S'), k = m.exits.find((e) => e.side === 'N'); if (k) ok(G.findPath(m, [(s.at + 1) * 32, m.py - 40], [(k.at + 1) * 32, 40], L.shutOf(id, {})), `${id} can be crossed with every gate shut`) }
for (const m of D.MAP_BY_ID.forest.mons) ok(M.MOVES[m.id]?.length >= 2 && M.MOVES[m.id].every((x) => x.say && x.k), `moves of ${m.id}`)

/* ---------- fights ---------- */
const B = bots(FT), land = P.monPower(D.normalsOf(D.MAP_BY_ID.forest)[0]), team = ['knight', 'healer', 'mage', 'ranger'].map((id) => ({ id, lv: 20, pts: 60, hp: 1 }))
const run = (foes, mult, bot, times, timing = 0) => { let w = 0, a = 0, h = 0, most = 0; for (let i = 0; i < times; i++) { const s = FT.begin({ power: land * mult, party: team, foes, seed: i * 7919 + 3 }), r = B.play(s, B[bot], timing); w += r.win; a += r.acts; most = Math.max(most, r.n); h += r.S.units.filter((u) => u.side === 'us').reduce((x, u) => x + Math.max(0, u.hp) / u.max, 0) / 4; ok(r.S.end, `a fight with ${foes} ends`) } return { win: w / times, acts: a / times, hp: h / times, most } }
for (const foes of [['deer'], ['bat', 'monkey'], ['wolf', 'wolf', 'wolf']]) { const r = run(foes, FI.EVEN.pack, 'greedy', 60); ok(r.win >= 0.95, `an everyday pack is no wall: ${foes} ${r.win}`); ok(r.acts >= 4 && r.acts <= 26, `and no wait: ${foes} ${r.acts}`) }
{ const boss = D.bossOf(D.MAP_BY_ID.forest).id, dull = run([boss], FI.EVEN.boss, 'basic', 60), smart = run([boss], FI.EVEN.boss, 'careful', 60), keen = run([boss], FI.EVEN.boss, 'careful', 60, 0.7); ok(dull.win < 0.5 && smart.win > dull.win + 0.3, `the boss asks for thinking: strikes only ${dull.win}, care ${smart.win}`); ok(keen.hp >= smart.hp, `good timing helps: ${keen.hp} ${smart.hp}`); ok(smart.acts < 75, `boss turns ${smart.acts}`) }
{ const s = FT.begin({ power: land, party: team, foes: ['wolf', 'wolf'], seed: 5, notes: true }); let same = 0, seen = 0; for (let i = 0; i < 40 && !s.end; i++) { const was = Object.fromEntries(FT.alive(s, 'foe').map((u) => [u.id, u.after])); if (s.relay) { FT.pass(s, FT.alive(s, 'us').find((u) => u.id !== s.relay.from).id); continue } const u = FT.unit(s, s.turn); if (u.side === 'foe') { FT.foeTurn(s); if (u.hp > 0 && u.plan && !u.halt) { seen++; same += u.plan.i === was[u.id] } } else FT.act(s, ...B.greedy(s)) } ok(seen > 2 && same / seen > 0.7, `the notebook tells the truth: ${same}/${seen}`) }

/* ---------- what a win pays ---------- */
const emptyF = () => ({ ...F.emptyFarm(), bag: {} }), ctx = { power: land * 3, skills: {}, joined: ['healer', 'mage'], hard: 0, traces: {}, mana: 0, fx: {}, today: '2026-12-30' }, t0 = Date.parse('2026-12-30T05:00:00Z'), W = '2026-W53'
{ const f = emptyF(), l = FI.standing(f, 'f1', t0), e = l.find((x) => x.mons.length === 2), r = FI.win(f, e, e.mons.map((id) => ({ id })), ctx, { now: t0 }); ok(r && r.farm.kills.forest === 2, 'every monster of a pack is a kill'); ok(FI.win(r.farm, e, [{ id: 'wolf' }], ctx, { now: t0 }) === null, 'the same pack pays once')
  ok(!FI.standing(r.farm, 'f1', t0 + 20 * 6e4).some((x) => x.key === e.key) && FI.standing(r.farm, 'f1', t0 + 36 * 6e4).some((x) => x.key === e.key && x.id !== e.id), 'it comes back after 25 to 35 minutes with a new number') }
{ const tally = (hand) => { seeded(11); const f = emptyF(), out = {}; f.kills = { forest: 0 }; for (let i = 0; i < 30000; i++) { const l = F.handWin(f, D.MON_BY_ID[i % 3 ? 'wolf' : 'deer'], { ...ctx, ...(hand ? {} : {}) }, {}); for (const [k, q] of Object.entries(l.drops || {})) out[k] = (out[k] || 0) + q } return out }, a = tally(true), keys = Object.keys(a); ok(!keys.some((k) => /shard|gold/i.test(k)) && !a.gshard, `no gold shards by hand: ${keys}`); ok(a.wood > 0 || a.herb > 0, 'the ordinary things of the land') }
{ ok(FI.stepOf(0) === 0.5 && FI.stepOf(59) === 0.5 && FI.stepOf(60) === 0.25 && FI.stepOf(149) === 0.25 && FI.stepOf(150) === 0.1 && FI.stepOf(9999) === 0.1, 'EXP steps 50, 25, 10%')
  let f = emptyF(), xp = [], now = t0; for (let i = 0; i < 260; i++) { const r = FI.win(f, { key: 'f1:a', id: `x${i}` }, [{ id: 'wolf' }], ctx, { now }); f = r.farm; xp.push(r.xp) } const s = (a, b) => xp.slice(a, b).reduce((x, y) => x + y, 0) / (b - a), full = F.huntXpOf(D.MON_BY_ID.wolf); ok(Math.abs(s(0, 60) / full - 0.5) < 0.05 && Math.abs(s(60, 150) / full - 0.25) < 0.04 && Math.abs(s(150, 260) / full - 0.1) < 0.04, `EXP by hand ${s(0, 60) / full} ${s(60, 150) / full} ${s(150, 260) / full}`); ok(f.walk.day.n === 260, 'kills of the day are counted'); ok(Object.keys(f.walk.rc).length <= R.KEEP, 'the receipts stay few') }

/* ---------- crafts ---------- */
const rich = () => { const b = {}; for (const m of Object.keys(D.MATS)) b[m] = 400; for (const l of ['meadow', 'forest', 'mine']) for (const m of D.MAP_BY_ID[l].mons) b[`t:${m.id}`] = 200; return { ...emptyF(), bag: b } }
for (const [id, c] of Object.entries(C.CRAFTS)) {
  ok(C.MAKERS.includes(c.npc) && L.FOLK[c.npc] && !L.FOLK[c.npc].hired, `${id}: its maker always lives in the town`); ok(Object.keys(c.need).every((k) => /:/.test(k) ? ['N', 'E', 'B'].includes(k.split(':')[1]) : D.MATS[k]), `${id}: known things`)
  const lost = C.lossOf(id); ok(Object.keys(lost).every((k) => N.COMMON(k) && lost[k] <= Math.ceil(c.need[k] / 2)), `${id}: a miss eats at most half, common things only`)
  let f = rich(), tries = 0; while (tries < 9) { tries++; const r = C.craft(f, id, `t${tries}`, 5, () => 0.9999); ok(r, `${id} can be tried`); f = r.farm; if (r.ok) break } ok(tries <= 4 && f.walk.kit[id] === 1, `${id}: made at the latest with the fourth try (${tries})`); ok((f.fiat || 0) === 0 && !Object.keys(f.bag).some((k) => k === id), `${id} is no thing of the bag that could be sold`)
}
ok(C.craft(rich(), 'plate', 'a', 0) === null && C.craft(emptyF(), 'mist', 'a', 5) === null, 'a closed recipe or an empty bag makes nothing')
{ const p = C.chance({}, 'arch', 0); ok(p === 60 && C.chance({ miss: { arch: 1 } }, 'arch', 0) === 75 && C.chance({}, 'arch', 5) === 70, 'chance: +15 after a miss, +2 a heart') }
{ const f = C.useIdle({ ...rich(), walk: { kit: { banner: 2 } } }, 'banner', 'u1', t0), g = C.useIdle(f, 'banner', 'u2', t0); ok(g.walk.idle.to === t0 + 6 * 864e5 && g.walk.kit.banner === 0, 'a second banner makes it longer, not stronger'); ok(C.walkRaw(g, t0 + 5 * 864e5).power === 3 && !C.walkRaw(g, t0 + 7 * 864e5).power, 'and it ends'); ok((S.econFx({ ...g }).econPower || 0) <= S.econFx({ ...g, walk: { idle: { id: 'banner', to: Date.now() + 9e9 } } }).econPower, 'it goes through the one ceiling of the economy') }

/* ---------- quests ---------- */
for (const q of Q.QUESTS) { ok(L.FOLK[q.npc] && !L.FOLK[q.npc].hired, `${q.id}: giver lives in the town`); ok(!('fiat' in q.get) && !('gold' in q.get) && q.get.shards <= 8, `${q.id}: no money`); ok(Object.keys(q.get.kit || {}).every((k) => C.CRAFTS[k]), `${q.id}: known gifts`); ok(!q.need1 || Q.Q_BY_ID[q.need1], `${q.id}: known way`) }
{ const fd = L.CHAIN.flatMap((k) => [...(L.MAPS[k].seeds || []).map((s) => s[0]), ...(L.MAPS[k].sights || []).map((s) => s[0])]); for (const q of Q.QUESTS) for (const k of q.keys || []) ok(fd.includes(k), `${q.id}: ${k} lies somewhere`); for (const k of L.CHAIN) for (const c of L.MAPS[k].chests || []) ok(FI.CHESTS[c[0]], `chest ${c[0]}`) }
{ const f = rich(), h = Q.hand(f, 'sm1', W); ok(h.walk.open.g_bridge && h.hearts.npc_smith === 1 && h.eq.shards === (f.eq?.shards || 0) + 3 && h.bag.wood === 388, 'the bridge is repaired and paid'); ok(Q.hand(h, 'sm1', W) === null, 'once'); const r1 = Q.hand(f, 'ta1', W), r2 = Q.hand(r1, 'ta1', W); ok(r2 && r2.bag.hide === 388, 'repeatable ones repeat'); ok(Q.hand(emptyF(), 'ta1', W) === null, 'not without the things') }
{ let f = rich(), k = 0; for (const m of Object.keys(f.bag)) f.bag[m] = 9999; while (k < 80) { const g = Q.gift(f, k % 2 ? 'forest' : 'mine'); if (!g) break; f = g; k++ } ok(k === Q.WORKS.at(-1).at && Q.worksStage(f) === Q.WORKS.length, `the works end after ${k}`) }
{ const q = Q.tidy({ 'patrol@2026-W52': 3, 'patrol@2026-W53': 2, 'd:sm1': 1 }, W); ok(!q['patrol@2026-W52'] && q['patrol@2026-W53'] === 2 && q['d:sm1'], 'old weeks go, lasting things stay') }

/* ---------- three devices and a server ---------- */
const STORIES = +(process.argv[2] || 250), wrong = {}
seeded(31); const rn = () => Math.random(), cnt = (d) => { const f = d.farm; return JSON.stringify([f.bag, f.kills, f.bossKills, f.mxp, f.eq?.shards, f.walk?.kit, f.walk?.q, f.walk?.day, f.hearts, f.walk?.open, Object.entries(f.walk?.sp || {}).map(([k, x]) => [k, x.g]).sort()].map((o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o).filter(([, x]) => x).sort() : o))) }
for (let i = 0; i < STORIES; i++) {
  const b0 = { fiat: 0, farm: { ...rich(), walk: { kit: { mist: 2 } } } }; for (const k of ['wood', 'herb', 'fruit']) b0.farm.bag[k] = Math.floor(rn() * 40)
  let srv = { doc: b0, rev: 1 }, rev = 1, now = t0, u = 0; const dev = [0, 1, 2].map(() => ({ base: b0, loc: b0, rev: 1 })), c = (q, x) => { (wrong[q] ??= []).push([i, x]) }
  const step = (d) => { const f = d.farm, r = rn(); let g = null; if (r < 0.5) { const l = FI.standing(f, ['f1', 'f2', 'f3'][Math.floor(rn() * 3)], now), e = l[Math.floor(rn() * l.length)]; g = e && FI.win(f, e, e.mons.map((id) => ({ id })), ctx, { now, marks: (l2) => Q.marksOf(W, { won: l2 }) })?.farm } else if (r < 0.62) g = FI.gather(f, 'f1', Math.floor(rn() * 4), now)?.farm; else if (r < 0.75) g = C.craft(f, ['mist', 'frame', 'bread'][Math.floor(rn() * 3)], `c${i}-${++u}`, 1, rn, now)?.farm; else if (r < 0.87) g = FI.useKit(f, 'mist', `u${i}-${++u}`, now); else g = Q.hand(f, ['sm1', 'sm2', 'fa1', 'gu1'][Math.floor(rn() * 4)], W, now); return g ? { ...d, farm: g } : d }
  const sync = (q) => { const a = GM.mergeGame3(q.base, { data: q.loc, rev: q.rev }, { data: srv.doc, rev: srv.rev }).data, b = GM.mergeGame3(q.base, { data: srv.doc, rev: srv.rev }, { data: q.loc, rev: q.rev }).data; if (cnt(a) !== cnt(b)) c('order', [cnt(a), cnt(b)]); if (JSON.stringify(a) !== JSON.stringify(srv.doc)) srv = { doc: a, rev: ++rev }; q.base = q.loc = srv.doc; q.rev = srv.rev }
  for (let k = 0; k < 24; k++) { now += rn() < 0.1 ? 40 * 6e4 : 6e4; const q = dev[Math.floor(rn() * 3)]; if (rn() < 0.72) { const d = step(q.loc); if (d !== q.loc) { q.loc = d; q.rev = ++rev } } else sync(q) }
  for (const q of [...dev, ...dev]) sync(q)
  const f = srv.doc.farm, rc = Object.entries(f.walk.rc || {}).filter(([, x]) => !x.no), sum = (p) => rc.reduce((a, [, x]) => a + (x.add[p] || 0), 0)
  for (const k of ['wood', 'herb', 'fruit']) if ((f.bag[k] || 0) !== b0.farm.bag[k] + sum(`bag.${k}`)) c('goods', [k, f.bag[k], b0.farm.bag[k], sum(`bag.${k}`)])
  if ((f.walk.kit?.mist || 0) !== 2 + sum('walk.kit.mist')) c('kit', f.walk.kit); if ((f.kills.forest || 0) !== sum('kills.forest')) c('kills', [f.kills, sum('kills.forest')]); if ((f.eq?.shards || 0) !== (b0.farm.eq?.shards || 0) + sum('eq.shards')) c('shards', f.eq?.shards)
  for (const [p, x] of Object.entries(f.bag)) if (x < 0) c('below zero', [p, x]); if (dev.some((q) => cnt(q.loc) !== cnt(srv.doc))) c('agree', 0)
}
for (const k of ['order', 'goods', 'kit', 'kills', 'shards', 'below zero', 'agree']) { ok(!wrong[k], `devices: ${k} ${wrong[k]?.length} times`); if (wrong[k]) console.log(JSON.stringify(wrong[k][0]).slice(0, 1500)) }
Math.random = real; console.log(bad ? `FAIL ${bad} of ${n}` : `ok: ${n} checks of the walking hunt, ${STORIES} stories of three devices`); await v.close(); process.exit(bad ? 1 : 0)
