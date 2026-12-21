// The activities' own play styles (owner 21 Dec 2026), one block per game: each one keeps the engine's rules and
// rewards; the play decides an existing choice or result, and the old way stays as a skip.
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  // merchant: read the buyer
  const H = await s.ssrLoadModule('/src/components/activity/HaggleRead.jsx')
  ok(H.moodOf(90, 100) === 'glad' && H.moodOf(100, 100) === 'ok' && H.moodOf(104, 100) === 'think' && H.moodOf(120, 100) === 'angry', 'merchant: the face follows price ÷ what the buyer would pay')
  for (let w = 10; w <= 400; w += 13) ok(H.moodOf(w, w) === 'ok' && H.moodOf(w + Math.ceil(w * 0.06), w) === 'angry', `merchant: an offer at the buyer's price smiles, 6% over frowns (${w})`)
  ok(H.sweep(0, 1000) === 0 && Math.abs(H.sweep(500, 1000) - 0.5) < 1e-9 && H.sweep(1000, 1000) === 1 && H.sweep(2000, 1000) === 0, 'merchant: the needle sweeps both ways')
  // garden: tend by hand
  const G = await s.ssrLoadModule('/src/components/activity/GardenTend.jsx')
  const ps = G.bugPaths('h_mentha:1:2:0:pest')
  ok(ps.length === G.BUGS && JSON.stringify(ps) === JSON.stringify(G.bugPaths('h_mentha:1:2:0:pest')), 'garden: the bugs are seeded per plot and action')
  ok(ps.every((b) => b.x0 >= 8 && b.x1 <= 92 && b.y0 >= 10 && b.y1 <= 80 && b.delay + 2000 <= G.BUG_MS), 'garden: every bug stays on the plot and can be caught before time is up')
  ok(ps.every((b) => G.bugAt(b, b.delay - 1) === null && G.bugAt(b, b.delay + b.ms) !== null), 'garden: a bug appears after its delay')
  ok(G.POUR_BAND[0] < G.POUR_BAND[1] && G.POUR_BAND[1] < 1, 'garden: the pour band is inside the can')
  // arena duel: strike the opening
  const T = await s.ssrLoadModule('/src/components/activity/TourneyStrike.jsx'), TV = await s.ssrLoadModule('/src/lib/activities/tourney.js')
  const w = T.wheelOf('t1:2:3'); ok(JSON.stringify(w) === JSON.stringify(T.wheelOf('t1:2:3')) && Math.abs(w.dps) >= 150 && Math.abs(w.dps) <= 260, 'duel: the guard wheel is seeded and turns at a fair speed')
  ok(Math.abs(T.wheelOf('t1:2:3', 1.6).dps) < Math.abs(w.dps), 'duel: the word wheel is slower')
  ok(T.judgeOpening(0, 34) === 'perfect' && T.judgeOpening(17, 34) === 'perfect' && T.judgeOpening(343, 34) === 'perfect' && T.judgeOpening(18, 34) === null && T.judgeOpening(180, 34) === null, 'duel: only the gap under the glint is an opening')
  for (let t = 0; t < 4000; t += 97) { const g = T.gapAt(w, t); ok(g >= 0 && g < 360, 'duel: gap angle stays 0..360') }
  const run = TV.newTourney({ week: '2026-W52', bracket: 'beginner', style: 'offensive' }), m0 = TV.newMatch(run, 0)
  const a = TV.resolveTurn(run, m0, 'H', 'Q'), b = TV.resolveTurn(run, m0, 'H', 'Q', 'perfect'), c = TV.resolveTurn(run, m0, 'G', 'Q', 'perfect')
  ok(a && b && m0.npc.hp - b.npc.hp === m0.npc.hp - a.npc.hp + TV.OPENING_BONUS, 'duel: a clean opening adds +1 to an attack that lands')
  ok(JSON.stringify(c.npc) === JSON.stringify(TV.resolveTurn(run, m0, 'G', 'Q').npc), 'duel: a guard gets nothing from the opening')
  const acts = [{ k: 0, m: 'H' }, { k: 0, m: 'Q' }]
  ok(JSON.stringify(TV.state(run, acts, 0)) === JSON.stringify(TV.state(run, acts.map((x) => ({ ...x, sk: null })), 0)), 'duel: old saves (no sk) replay the same')
  {
  // kingdom defense: archers' volley
  const V = await s.ssrLoadModule('/src/components/activity/SiegeVolley.jsx'), SV = await s.ssrLoadModule('/src/lib/activities/siege.js')
  const ch = V.chargeOf('sg:1:0', 6); ok(ch.length === 6 && JSON.stringify(ch) === JSON.stringify(V.chargeOf('sg:1:0', 6)), 'siege: the charge is seeded')
  ok(V.chargeOf('x', 1).length === 4 && V.chargeOf('x', 30).length === 10, 'siege: 4–10 attackers')
  ok(ch.every((e) => e.x >= 12 && e.x <= 88 && e.ms >= 4000), 'siege: every attacker is on the field and gives time to shoot')
  ok(V.cleanOf(4, 5) && !V.cleanOf(3, 5) && !V.cleanOf(0, 0), 'siege: 80% hits = clean')
  const run = SV.newCampaign({ week: '2026-W52', diff: 'normal' }), place = { knight: 0, healer: 1, mage: 2, ranger: 3 }
  const st1 = SV.applyPlan(run, SV.startState(run), place, []), a = SV.applyMid(run, st1, [], []), b = SV.applyMid(run, st1, [], [], true)
  const lane = SV.volleyLane(run, st1), lostA = a.subs.at(-1).lost, lostB = b.subs.at(-1).lost
  ok(lostB === Math.max(0, lostA - (a.subs.at(-1).lanes[lane].leak > 0 ? SV.VOLLEY_SAVE : 0)), `siege: a clean volley stops ${SV.VOLLEY_SAVE} leak on the threatened lane (${lostA} → ${lostB})`)
  ok(b.subs.at(-1).lanes.every((x, l) => l === lane || x.leak === a.subs.at(-1).lanes[l].leak), 'siege: other lanes are untouched')
  const acts = [{ d: 0, a: 'plan', place, builds: [] }, { d: 0, a: 'mid', builds: [], em: [] }]
  ok(SV.state(run, acts, 0).town === a.town && SV.state(run, [acts[0], { ...acts[1], volley: true }], 0).town === b.town, 'siege: replays use the saved volley; old saves stay the same')
  }
  {
    // treasure trail: search by lantern
    const S = await s.ssrLoadModule('/src/components/activity/TrailSearch.jsx')
    for (const seed of ['t:0:3:2', 't:1:5:4', 'x:9']) { const m1 = S.marksOf(seed, 1), m3 = S.marksOf(seed, 3)
      ok(JSON.stringify(m1) === JSON.stringify(S.marksOf(seed, 1)) && m3.length === 3, `trail: marks are seeded (${seed})`)
      ok(m3.every((m) => m.x >= 10 && m.x <= 90 && m.y >= 14 && m.y <= 84), `trail: marks stay in the scene (${seed})`) }
    ok(S.lit({ x: 50, y: 50 }, { x: 55, y: 55 }) && !S.lit({ x: 50, y: 50 }, { x: 80, y: 80 }) && !S.lit({ x: 50, y: 50 }, null), 'trail: only the lantern shows a mark')
  }
  {
    // guild board: draw the caravan route
    const R = await s.ssrLoadModule('/src/components/activity/RouteDraw.jsx')
    for (const seed of ['2026-12-21:trade:safe:', '2026-12-21:escort:bold:hero', 'x']) { const r = R.routeOf(seed)
      ok(JSON.stringify(r) === JSON.stringify(R.routeOf(seed)) && r.length === 4, `board: route is seeded (${seed})`)
      ok(r.every((w) => w.x >= 10 && w.x <= 90 && w.y >= 14 && w.y <= 86), `board: waypoints stay on the map (${seed})`)
      ok(r.every((w, i) => r.slice(i + 1).every((v) => Math.hypot(w.x - v.x, w.y - v.y) > R.HIT)), `board: waypoints never overlap (${seed})`) }
    ok(R.near({ x: 50, y: 50 }, { x: 54, y: 53 }) && !R.near({ x: 50, y: 50 }, { x: 60, y: 60 }), 'board: a waypoint is reached only near it')
  }
} finally { await s.close() }
const mb = src('components/activity/MerchantV3.jsx'), hr = src('components/activity/HaggleRead.jsx')
ok(/if \(a === 'offer' && !read\) \{ setHaggle\(true\); return \}/.test(mb) && /doAct\('offer', p, true\)/.test(mb), 'merchant: an offer opens the haggle and sends the locked price')
ok(/onClose=\{\(\) => \{ setHaggle\(false\); doAct\('offer', askNow, true\) \}\}/.test(mb), 'merchant: "ใช้ราคาที่ตั้งไว้" = the old slider offer')
ok(!/merchV3Act|capPayout\(|rpg\./.test(hr), 'merchant: the haggle never pays by itself (prices and the weekly premium cap stay in tycoon.js)')
ok(/lensGrade\(/.test(hr), 'merchant: the buyer chats in the lens language (a real review)')
const gb = src('components/activity/GardenV3.jsx'), gt = src('components/activity/GardenTend.jsx')
ok(/if \(\(k === 'pest' \|\| k === 'water'\) && !handsOn && !L\[k\]\) \{ setTend\(k\); return \}/.test(gb) && /doCare\(k, true\)/.test(gb), 'garden: pest and water open the hands-on step, then the same care action')
ok(/onClick=\{\(\) => onDone\(\)\}/.test(gt) && !/gardenV3|rpg\./.test(gt), 'garden: skipping still cares; the hands-on step never changes garden.js results')
const tb = src('components/activity/TourneyV3.jsx')
ok(/if \(\(TV\.MOVES\[sel\]\?\.dmg \|\| 0\) > 0\) \{ sfx\('open'\); setStrike/.test(tb) && /rpg\.tourneyV3Move\(sel, sk\)/.test(tb), 'duel: attacks open the strike, the result goes with the move')
ok(/sk0 === 'perfect' \? 'perfect' : null/.test(src('lib/rpg.js')), 'duel: the store accepts only perfect or nothing')
ok(/const \[volley, setVolley\] = useState\(null\)/.test(src('components/activity/SiegeV3.jsx')) && /rpg\.siegeV3Mid\(builds, \[\.\.\.reposFirst, \.\.\.rest\], vol\)/.test(src('components/activity/SiegeV3.jsx')), 'siege: the evening subwave opens the volley and sends its result')
const tv = src('components/activity/TrailV3.jsx'), ts = src('components/activity/TrailSearch.jsx')
ok(/if \(x\.a === 'inspect' && !searched\) \{ setAsk\(null\); setSearch\(x\); return \}/.test(tv) && /act\(x, true\)/.test(tv), 'trail: inspecting opens the lantern search, then the same engine inspect')
ok(/onDone\(false\)/.test(ts) && !/trailV3|rpg\.|C\.answer|answer:/.test(ts), 'trail: the search never touches the answer or the engine (the clue is the same either way)')
const bv = src('components/activity/BoardV3.jsx'), rd = src('components/activity/RouteDraw.jsx')
ok(/if \(!drawn\) \{ setRoute\(true\); return \}/.test(bv) && /onDone=\{\(\) => send\(true\)\}/.test(bv) && /onClick=\{\(\) => send\(\)\}/.test(bv), 'board: sending opens the route, then the same mission start whether drawn or skipped')
ok(!/boardV3|rpg\.|odds|reward/.test(rd), 'board: the route never changes the mission (board.js decides everything)')
console.log(`${n - fails}/${n} activity play checks passed`)
process.exit(fails ? 1 : 0)
