// สังเวียนมอน (owner 22 Dec 2026): raising and team battles. Rules, balance by bots, saving across devices, and no new income.
import { readFileSync, existsSync } from 'node:fs'
import { createServer } from 'vite'
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const R = await s.ssrLoadModule('/src/lib/ring.js'), G = await s.ssrLoadModule('/src/lib/arcade/ring.js'), K = await s.ssrLoadModule('/src/lib/arcade/kit.js'), M = await s.ssrLoadModule('/src/lib/gameMerge.js'), FD = await s.ssrLoadModule('/src/lib/farmData.js')
  ok(R.LIST.length === 122 && !R.LIST.some((m) => m.id === 'aran'), 'every monster but Aran can live here')
  const cnt = {}; for (const m of R.LIST) { const f = R.fighter(m.id, { lv: 10 }); cnt[f.el] = (cnt[f.el] || 0) + 1; ok(f.max > 0 && f.atk > 0 && f.gap > 0.8 && R.SKILL[f.ar], `${m.id} is a whole fighter`); ok(existsSync(`public/sprites/mon_${m.id}.png`), `${m.id} has art`) }
  ok(Object.values(cnt).every((x) => x >= 25), `the three elements are all common ${JSON.stringify(cnt)}`); for (const a of Object.keys(R.ELEM)) { ok(R.edge(a, R.ELEM[a].beats) > 1 && R.edge(R.ELEM[a].beats, a) < 1 && R.edge(a, a) === 1, `${a}: the circle works both ways`) }
  for (const f of FD.MAPS) for (const m of f.mons) ok(existsSync(`public/sprites/mon_${m.id}_glow.png`) || existsSync(`public/sprites/mon_${m.id}_glow_anim.png`), `${m.id} has a glowing form`)
  // growing
  ok(R.lvOf(0).lv === 1 && R.lvOf(R.xpFor(30)).lv === 30 && R.lvOf(R.xpFor(30) - 1).lv === 29 && R.lvOf(1e9).lv === R.MAX_LV, 'levels'); ok(!R.canGlow({ xp: R.xpFor(19) }, 'boar', { boar: 1 }) && R.canGlow({ xp: R.xpFor(20) }, 'boar', { boar: 1 }) && !R.canGlow({ xp: R.xpFor(20) }, 'boar') && R.canGlow({ xp: R.xpFor(30) }, 'boar'), 'the glowing form: 20 with a hunt win over a glowing one, else 30')
  ok(R.askState('boar', { boar: 9 }).ok === false && R.askState('boar', { boar: 10 }).ok && !R.askState('boar', { boar: 10 }, { boar: {} }).ok, 'inviting needs wins, once each'); ok(R.foodXp('slime_g', 'herb') > R.foodXp('slime_g', 'iron'), 'food of its own land tastes best')
  // places
  for (const m of FD.MAPS) for (let st = 0; st < R.STAGES; st++) { const t = R.arenaTeam(m.id, st); ok(t.length >= 3 && t.length <= 4 && t.every((f) => R.LIST.some((x) => x.id === f.id)) && new Set(t.map((f) => f.id)).size === t.length, `${m.id} ${st}: a proper team`); ok(JSON.stringify(t) === JSON.stringify(R.arenaTeam(m.id, st)), 'always the same one') }
  ok(R.arenaOpen({}, 'meadow', 0) && !R.arenaOpen({}, 'meadow', 1) && !R.arenaOpen({}, 'forest', 0) && R.arenaOpen({ arena: { meadow: { 2: 1 } } }, 'forest', 0), 'arenas open in order'); ok(R.starsOf({ win: true, lost: 0, time: 40 }) === 3 && R.starsOf({ win: true, lost: 1, time: 20 }) === 1 && R.starsOf({ win: false, lost: 0, time: 1 }) === 0, 'stars')
  for (let f = 1; f <= 60; f++) ok(R.towerTeam(f).length >= 3 && R.towerTeam(f)[0].lv >= R.towerTeam(Math.max(1, f - 1))[0].lv, `tower ${f}`); ok(R.ladderOf({ ladder: { mo: '2026-11', rank: 7, crowns: 2 } }, '2026-12').rank === 0 && R.ladderOf({ ladder: { mo: '2026-11', rank: 7, crowns: 2 } }, '2026-12').crowns === 2, 'a new month starts again, crowns stay')
  for (const x of R.RIVALS) ok(existsSync(`public/sprites/${x.id}.png`), `${x.th} has art`)
  // balance
  const rnd = K.rng('bal'), norm = R.LIST.filter((m) => m.kind === 'normal').map((m) => m.id), four = (lv) => { const l = [...norm], o = []; while (o.length < 4) o.push(l.splice(rnd.int(l.length), 1)[0]); return o.map((id) => R.fighter(id, { lv, pers: 'brave' })) }
  const rate = (a, b, sk, N = 40) => { let w = 0, t = 0; for (let i = 0; i < N; i++) { const r = K.playBot(G, `r${i}`, { me: four(a), foe: four(b) }, sk); w += r.win ? 1 : 0; t += r.time } return [w / N, t / N] }
  for (const lv of [8, 30]) { const lo = rate(lv, lv, 0), mid = rate(lv, lv, 0.45), hi = rate(lv, lv, 1); ok(lo[0] < 0.75 && mid[0] > 0.65 && hi[0] >= mid[0] - 0.05 && hi[0] > lo[0], `level ${lv}: playing well matters (${[lo, mid, hi].map((x) => Math.round(x[0] * 100)).join(' / ')}%)`); ok(mid[1] > 20 && mid[1] < 80, `a fight takes under a minute or so (${mid[1].toFixed(0)} s)`) }
  ok(rate(12, 20, 0.45)[0] < 0.45 && rate(26, 20, 0.2)[0] > 0.75, 'levels matter too, so raising is worth it')
  { let w = 0; for (let i = 0; i < 20; i++) w += K.playBot(G, `s${i}`, { me: R.STARTERS.map((id) => R.fighter(id)), foe: R.arenaTeam('meadow', 0) }, 0.3).win ? 1 : 0; ok(w >= 15, `a beginner wins the first arena (${w}/20)`) }
  // the fight's own rules
  { const t = G.init('x', { me: four(10), foe: four(10) }); const a = t.me[0], b = t.me[2]; ok(G.trade(t, a, 2) && a.lane === 2 && b.lane === 0, 'a drag trades places'); a.en = 100; ok(G.useSkill(t, a) && a.en === 0 && !G.useSkill(t, a), 'a skill needs a full bar'); t.me[1].hp = 0.01; t.me[1].down = false; t.foe[1].t = 0; for (let i = 0; i < 200 && !t.me[1].down; i++) G.step(t, K.NOINPUT, K.DT); ok(t.me[3].lane >= 0, 'the reserve steps in') }
  // saving on two devices
  const base = { farm: { ring: { own: { boar: { xp: 100, bond: 2 } }, team: ['boar'], arena: { meadow: { 0: 1 } }, tower: 3 } } }, A = structuredClone(base), B = structuredClone(base); A.farm.ring.own.boar.xp = 300; A.farm.ring.tower = 5; B.farm.ring.own.bee = { xp: 10, bond: 0 }; B.farm.ring.own.boar.xp = 180; B.farm.ring.arena.meadow[0] = 3
  const z = M.mergeGame3(base, { data: A, rev: 2 }, { data: B, rev: 1 }).data.farm.ring; ok(z.own.boar.xp === 300 && z.own.bee && z.tower === 5 && z.arena.meadow[0] === 3, 'both devices keep their progress')
  const src = readFileSync('src/lib/rpg.js', 'utf8'), body = src.slice(src.indexOf('const RG = (f)'), src.indexOf('/** personal best of an arcade game')); ok(body.length > 2000 && !/pay\(|\bgold\b|fiat/i.test(body), 'no FIAT or GOLD comes from the ring'); ok((body.match(/claimTickets/g) || []).length === 1, 'tickets only for the month champion, through the weekly cap')
} catch (e) { fails++; console.log('FAIL', e.stack) } finally { await s.close() }
console.log(`${n - fails}/${n} ring checks passed`); process.exit(fails ? 1 : 0)
