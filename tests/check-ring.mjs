// สังเวียนมอน (owner 22 Dec 2026): raising and team battles. Rules, balance by bots, saving across devices, and no new income.
import { readFileSync, existsSync } from 'node:fs'
import { createServer } from 'vite'
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const R = await s.ssrLoadModule('/src/lib/ring.js'), G = await s.ssrLoadModule('/src/lib/play/fling.js'), PK = await s.ssrLoadModule('/src/lib/play/kit.js'), K = await s.ssrLoadModule('/src/lib/arcade/kit.js'), M = await s.ssrLoadModule('/src/lib/gameMerge.js'), FD = await s.ssrLoadModule('/src/lib/farmData.js')
  ok(R.LIST.length === 122 && !R.LIST.some((m) => m.id === 'aran'), 'every monster but Aran can live here')
  const cnt = {}; for (const m of R.LIST) { const f = R.fighter(m.id, { lv: 10 }); cnt[f.el] = (cnt[f.el] || 0) + 1; ok(f.max > 0 && f.atk > 0 && f.gap > 0.8 && R.SKILL[f.ar], `${m.id} is a whole fighter`); ok(existsSync(`public/sprites/mon_${m.id}.png`), `${m.id} has art`) }
  ok(Object.values(cnt).every((x) => x >= 25), `the three elements are all common ${JSON.stringify(cnt)}`); for (const a of Object.keys(R.ELEM)) { ok(R.edge(a, R.ELEM[a].beats) > 1 && R.edge(R.ELEM[a].beats, a) < 1 && R.edge(a, a) === 1, `${a}: the circle works both ways`) }
  for (const f of FD.MAPS) for (const m of f.mons) ok(existsSync(`public/sprites/mon_${m.id}_glow.png`) || existsSync(`public/sprites/mon_${m.id}_glow_anim.png`), `${m.id} has a glowing form`)
  // growing
  ok(R.lvOf(0).lv === 1 && R.lvOf(R.xpFor(30)).lv === 30 && R.lvOf(R.xpFor(30) - 1).lv === 29 && R.lvOf(1e9).lv === R.MAX_LV, 'levels'); ok(!R.canGlow({ xp: R.xpFor(19) }, 'boar', { boar: 1 }) && R.canGlow({ xp: R.xpFor(20) }, 'boar', { boar: 1 }) && !R.canGlow({ xp: R.xpFor(20) }, 'boar') && R.canGlow({ xp: R.xpFor(30) }, 'boar'), 'the glowing form: 20 with a hunt win over a glowing one, else 30')
  ok(R.askState('boar', { boar: 9 }).ok === false && R.askState('boar', { boar: 10 }).ok && !R.askState('boar', { boar: 10 }, { boar: {} }).ok, 'inviting needs wins, once each'); ok(R.foodXp('slime_g', 'herb') > R.foodXp('slime_g', 'iron'), 'food of its own land tastes best')
  // places
  for (const m of FD.MAPS) for (let st = 0; st < R.STAGES; st++) { const t = R.arenaTeam(m.id, st); ok(t.length >= 3 && t.length <= 4 && t.every((f) => R.LIST.some((x) => x.id === f.id)) && new Set(t.map((f) => f.id)).size === t.length, `${m.id} ${st}: a proper team`); ok(JSON.stringify(t) === JSON.stringify(R.arenaTeam(m.id, st)), 'always the same one') }
  ok(R.arenaOpen({}, 'meadow', 0) && !R.arenaOpen({}, 'meadow', 1) && !R.arenaOpen({}, 'forest', 0) && R.arenaOpen({ arena: { meadow: { 2: 1 } } }, 'forest', 0), 'arenas open in order'); ok(R.starsOf({ win: true, hp: 0.8, shots: R.SHOTS3 }) === 3 && R.starsOf({ win: true, hp: 0.8, shots: 30 }) === 2 && R.starsOf({ win: true, hp: 0.2, shots: 4 }) === 1 && R.starsOf({ win: false, hp: 1, shots: 1 }) === 0, 'stars')
  for (let f = 1; f <= 60; f++) ok(R.towerTeam(f).length >= 3 && R.towerTeam(f)[0].lv >= R.towerTeam(Math.max(1, f - 1))[0].lv, `tower ${f}`); ok(R.ladderOf({ ladder: { mo: '2026-11', rank: 7, crowns: 2 } }, '2026-12').rank === 0 && R.ladderOf({ ladder: { mo: '2026-11', rank: 7, crowns: 2 } }, '2026-12').crowns === 2, 'a new month starts again, crowns stay')
  for (const x of R.RIVALS) ok(existsSync(`public/sprites/${x.id}.png`), `${x.th} has art`)
  // balance
  const rnd = K.rng('bal'), norm = R.LIST.filter((m) => m.kind === 'normal').map((m) => m.id), four = (lv) => { const l = [...norm], o = []; while (o.length < 4) o.push(l.splice(rnd.int(l.length), 1)[0]); return o.map((id) => R.fighter(id, { lv, pers: 'brave' })) }
  // a thrower who weighs `tries` directions before each throw: 1 = blind, 3 = an ordinary eye, 8 = a good one
  const fight = (me, foe, tries, seed) => { const t = G.init(seed, { team: me, foes: foe }); let g = 0; while (!t.over && g++ < 400000) { t.ev.length = 0; if (t.phase === 'aim') { let b = null; for (let i = 0; i < tries; i++) { const a = -Math.PI * rnd(), c = PK.copy(t); if (tries > 1) { G.launch(c, a, 1); let k = 0; while (c.phase === 'fly' && k++ < 700) G.step(c) } const v = -c.foes.reduce((x, f) => x + Math.max(0, f.hp), 0); if (!b || v > b[0]) b = [v, a] } if (t.team[t.turn].ch >= t.team[t.turn].need) t.rage = true; G.launch(t, b[1], 1) } else if (t.phase === 'pick') G.choose(t, rnd.int(t.offer.length)); G.step(t) } return t }
  const rate = (a, b, tries, N = 12) => { let w = 0, t = 0; for (let i = 0; i < N; i++) { const r = fight(four(a), four(b), tries, `r${i}`); w += r.won ? 1 : 0; t += r.t } return [w / N, t / N] }
  for (const lv of [8, 30]) { const lo = rate(lv, lv, 1), hi = rate(lv, lv, 3); ok(lo[0] < 0.95 && hi[0] > 0.7 && hi[0] >= lo[0], `level ${lv}: aiming matters (${Math.round(lo[0] * 100)} / ${Math.round(hi[0] * 100)}%)`); ok(hi[1] > 35 && hi[1] < 140, `a fight takes one to two minutes (${hi[1].toFixed(0)} s)`) }
  ok(rate(10, 22, 1)[0] < 0.4 && rate(28, 20, 1)[0] > 0.7, 'levels matter too, so raising is worth it')
  { let w = 0; for (let i = 0; i < 10; i++) w += fight(R.STARTERS.map((id) => R.fighter(id)), R.arenaTeam('meadow', 0), 3, `s${i}`).won ? 1 : 0; ok(w >= 8, `a beginner wins the first arena (${w}/10)`) }
  ok(Object.keys(R.SKILL).every((k) => G.STYLE[k] && G.FRIEND[G.STYLE[k][1]]), 'every fighting type flies and helps in its own way')
  { const t = G.init('x', { team: four(10), foes: four(10) }); ok(t.team.length === 4 && t.maxHp > 800 && t.real && t.foes.every((f) => f.mon && f.el), 'the raised team and its foes carry their own numbers'); const u = G.init('y', { team: R.ringLook({ team: ['boar'], own: { boar: { xp: 1e6, bond: 0 } } }) }); ok(u.maxHp === 100 && u.team[0].atk === 11, 'in the free game every team is equally strong') }
  // saving on two devices
  const base = { farm: { ring: { own: { boar: { xp: 100, bond: 2 } }, team: ['boar'], arena: { meadow: { 0: 1 } }, tower: 3 } } }, A = structuredClone(base), B = structuredClone(base); A.farm.ring.own.boar.xp = 300; A.farm.ring.tower = 5; B.farm.ring.own.bee = { xp: 10, bond: 0 }; B.farm.ring.own.boar.xp = 180; B.farm.ring.arena.meadow[0] = 3
  const z = M.mergeGame3(base, { data: A, rev: 2 }, { data: B, rev: 1 }).data.farm.ring; ok(z.own.boar.xp === 300 && z.own.bee && z.tower === 5 && z.arena.meadow[0] === 3, 'both devices keep their progress')
  const src = readFileSync('src/lib/rpg.js', 'utf8'), body = src.slice(src.indexOf('const RG = (f)'), src.indexOf('/** personal best of an arcade game')); ok(body.length > 2000 && !/pay\(|\bgold\b|fiat/i.test(body), 'no FIAT or GOLD comes from the ring'); ok((body.match(/claimTickets/g) || []).length === 1, 'tickets only for the month champion, through the weekly cap')
} catch (e) { fails++; console.log('FAIL', e.stack) } finally { await s.close() }
console.log(`${n - fails}/${n} ring checks passed`); process.exit(fails ? 1 : 0)
