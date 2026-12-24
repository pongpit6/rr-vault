// The arcade games (owner 22 Dec 2026): real-time games with their own mechanics. Bots of several skills play every one:
// skill must matter, a good player must be able to do well, rounds stay 1–3 minutes, and a result can only add a small,
// capped bonus on top of today's rules. Skipping = exactly the old result.
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const { GAMES, GAME_OF } = await s.ssrLoadModule('/src/lib/arcade/index.js'), K = await s.ssrLoadModule('/src/lib/arcade/kit.js')
  const avg = (g, opt, skill, m = 24) => { let q = 0, t = 0, win = 0; for (let i = 0; i < m; i++) { const r = K.playBot(GAMES[g], `c${i}`, opt, skill); q += r.q; t += r.s.t; win += r.outcome === 'win' ? 1 : 0; ok(r.q >= 0 && r.q <= 1 && Number.isFinite(r.score) && r.lines.length > 0, `${g}: result is well formed`) } return { q: q / m, t: t / m, win: win / m } }
  const OPT = { siege: { hard: 2, lanes: [{ t: 'B', n: 4 }, { t: 'C', n: 4 }, { t: 'E', n: 1 }] }, duel: { bracket: 'master', k: 1 }, angler: { hard: 3 } }
  for (const g of Object.keys(GAMES)) {
    const opt = OPT[g] || {}, lo = avg(g, opt, 0), mid = avg(g, opt, 0.5), hi = avg(g, opt, 0.95)
    ok(lo.q < mid.q && mid.q < hi.q + (hi.q > 0.85 ? 0.05 : 0.02) /* both near the top */, `${g}: better play scores better (${lo.q.toFixed(2)} < ${mid.q.toFixed(2)} < ${hi.q.toFixed(2)})`)
    ok(hi.q >= 0.6 && lo.q <= 0.72, `${g}: a good player does well, careless play does not (${lo.q.toFixed(2)} / ${hi.q.toFixed(2)})`)
    ok((g === 'sky' || g === 'pinball') ? hi.t > lo.t * 0.9 : hi.t >= 13 && hi.t <= 180, `${g}: a round is short (${hi.t.toFixed(0)} s)`)
    const a = K.playBot(GAMES[g], 'same', opt, 0.6), b = K.playBot(GAMES[g], 'same', opt, 0.6); ok(a.score === b.score && a.q === b.q, `${g}: the same seed and play give the same round`)
    const st = GAMES[g].init('boost', opt); for (let i = 0; i < 600; i++) GAMES[g].step(st, K.NOINPUT, K.DT); GAMES[g].boost(st); ok(!Number.isNaN(GAMES[g].result(st).q), `${g}: a right word helps and breaks nothing`)
    ok(!/Math\.random|Date\.now|from 'react'/.test(src(`lib/arcade/${g}.js`)), `${g}: rules are pure (seeded, no clock, no React)`)
  }
  ok(K.gradeOf(1) === 'S' && K.gradeOf(0.8) === 'A' && K.gradeOf(0.6) === 'B' && K.gradeOf(0) === 'D', 'grades')
  ok(Object.values(GAME_OF).every((g) => GAMES[g]), 'every activity points to a real game')
  const w = ['beginner', 'challenger', 'master', 'grand'].map((b) => avg('duel', { bracket: b, k: 1 }, 0.35).win); ok(w[0] >= w[1] && w[1] >= w[2] && w[2] >= w[3] && w[3] < 0.25, `duel: each bracket is harder (${w.map((x) => Math.round(x * 100)).join(' / ')}% for a beginner)`)

  // the two free-play cabinets: endless, honour only, and the ball stays on the table
  const P = await s.ssrLoadModule('/src/lib/arcade/pinball.js'), S2 = await s.ssrLoadModule('/src/lib/arcade/sky.js')
  for (const map of Object.keys(P.TABLES)) for (let i = 0; i < 6; i++) { const t = P.init(`p${i}`, { map }), r = K.rng(`q${i}`); let esc = 0, quiet = 0, worst = 0; for (let k = 0; k < 60 * 150 && !t.over; k++) { P.step(t, { ...K.NOINPUT, ...P.bot(t, 0.7, r) }, K.DT); if (t.balls.some((b) => b.x < 1 || b.x > 99.5 || b.y < 1)) esc++; quiet = t.ev.length || t.balls.some((b) => b.lane) ? 0 : quiet + K.DT; worst = Math.max(worst, quiet); t.ev.length = 0 } ok(!esc, `pinball ${map} ${i}: the ball never leaves the table`); ok(worst < 12, `pinball ${map} ${i}: never stuck (${worst.toFixed(1)} s)`) }
  { const t = P.init('hold', {}); for (let k = 0; k < 60; k++) P.step(t, { ...K.NOINPUT, hold: { r: 1 } }, K.DT); ok(t.charge > 0.9, 'pinball: holding pulls the plunger'); P.step(t, K.NOINPUT, K.DT); ok(t.balls[0].vy < -200, 'letting go shoots'); for (let k = 0; k < 90; k++) P.step(t, K.NOINPUT, K.DT); ok(!t.balls[0].lane, 'the ball reaches the table') }
  { const t = P.init('two', {}); t.balls = [P.newBall({ x: 46, y: 90, lane: false })]; P.step(t, { ...K.NOINPUT, hold: { l: 1, r: 1 } }, K.DT); ok(t.flip[0].on && t.flip[1].on, 'both thumbs at once'); const o = P.init('one', { one: true }); o.balls = [P.newBall({ x: 46, y: 90, lane: false })]; P.step(o, { ...K.NOINPUT, hold: { l: 1 } }, K.DT); ok(o.flip[0].on && o.flip[1].on, 'one-finger mode moves both') }
  for (const map of Object.keys(S2.MAPS)) { const w = [0, 0.5].map((k) => { let x = 0; for (let i = 0; i < 5; i++) x += K.playBot(S2, `w${i}`, { map }, k).s.wave / 5; return x }); ok(w[0] >= 3 && w[1] >= 8 && w[1] > w[0], `sky ${map}: a dodging player gets further (${w.map((x) => x.toFixed(1)).join(' < ')})`) }
  // a flock of any size stands inside the screen: clear of the score line, above the rider, and never two on the same spot
  for (const f of ['row', 'vee', 'column', 'ring', 'snake']) for (let n = 6; n <= 14; n++) { const at = Array.from({ length: n }, (_, i) => S2.slot(f, i, n)); ok(at.every(([x, y]) => x >= 5 && x <= 95 && y >= S2.TOP && y <= S2.LOW), `sky ${f} ${n}: every place is inside the screen`); ok(at.every((a, i) => at.every((b, j) => i === j || Math.hypot(a[0] - b[0], a[1] - b[1]) > 7)), `sky ${f} ${n}: no two share a place`) }
  { let low = 0, hi = 0, all = 0; for (const map of Object.keys(S2.MAPS)) { const st = S2.init(`h${map}`, { map }), rnd = K.rng('h'); let c = 0; while (c++ < 60 * 150) { st.hearts = 5; S2.step(st, { ...K.NOINPUT, ...S2.bot(st, 0.6, rnd) }, K.DT); st.ev.length = 0; for (const q of st.foes) if (q.k !== 'boss' && q.t > 1.6 && !q.dive) { all++; if (q.y < 10 && !q.ret) hi++; if (q.y > S2.LOW + 1) low++ } } } ok(all > 1000 && !hi && !low, `sky: a settled monster can always be hit (${hi} too high, ${low} too low of ${all})`) }
  ok(S2.charms(S2.init('c', {})).length === 3 && !S2.charms(S2.init('c', {})).includes('heart'), 'sky: three charms, no heart while all are full')
  { const B = await s.ssrLoadModule('/src/lib/bench.js'); for (const game of ['sky', 'pinball', 'angler']) { const x = B.settle({}, { game, map: 'meadow', stage: true, q: 1, won: true, grade: 'S', mission: true }, { day: 'd', habits: 0 }); ok(Object.keys(x.gain).every((k) => ['it', 'pot', 'part', 'shards'].includes(k)) && !/fiat|gold|ticket/i.test(JSON.stringify(x.f)), `${game}: things only, never money or tickets`) } }

  // the dungeon can always be finished
  const D = await s.ssrLoadModule('/src/lib/arcade/dungeon.js')
  for (let i = 0; i < 60; i++) { const d = D.init(`d${i}`, { hard: i % 3 }), m = D.dist(d.g, 1, 1); ok(d.items.filter((x) => x.k === 'shard').length === 3 && [...d.items, d.exit].every((p) => m[Math.floor(p.y)][Math.floor(p.x)] > 0), `dungeon ${i}: every shard and the exit can be reached`) }

  // ---- what a result may change, and by how much ----
  const SV = await s.ssrLoadModule('/src/lib/activities/siege.js'), BV = await s.ssrLoadModule('/src/lib/activities/boss.js'), TV = await s.ssrLoadModule('/src/lib/activities/tourney.js'), GV = await s.ssrLoadModule('/src/lib/activities/garden.js'), XV = await s.ssrLoadModule('/src/lib/activities/trail.js'), GB = await s.ssrLoadModule('/src/lib/activities/board.js'), MV = await s.ssrLoadModule('/src/lib/activities/tycoon.js')
  ok(SV.saveOf(0) === 0 && SV.saveOf(0.7) === 1 && SV.saveOf(1) === 2, 'siege: at most 2 leaks a subwave')
  const place = { knight: 0, healer: 1, mage: 2, ranger: 3 }
  for (const wk of ['2026-W50', '2026-W51', '2026-W52', '2027-W01']) for (const diff of ['normal', 'hard', 'expert']) {
    const run = SV.newCampaign({ week: wk, diff }), a = SV.applyPlan(run, SV.startState(run), place, []), b = SV.applyPlan(run, SV.startState(run), place, [], 1), c = SV.applyPlan(run, SV.startState(run), place, [], 0)
    ok(JSON.stringify(a) === JSON.stringify(c), 'siege: skipping = the old result'); ok(b.subs[0].lost === Math.max(0, a.subs[0].lost - 2), `siege: a clean defence stops 2 leaks (${a.subs[0].lost} → ${b.subs[0].lost})`)
    const acts = [{ d: 0, a: 'plan', place, builds: [], q: 1 }]; ok(SV.state(run, acts, 0).town === b.town, 'siege: the replay keeps the result')
  }
  ok(BV.SKILL_BONUS <= 0.25, 'boss: skill adds at most 25% damage')
  const run = TV.newTourney({ week: '2026-W52', bracket: 'beginner', style: 'offensive' })
  const st = TV.state(run, [{ k: 0, rtx: 1 }, { k: 0, rt: { o: 'win', me: 0.4, npc: 0 } }], 0); ok(st.wins === 1 && st.matches[0].over && st.matches[0].how === 'ko' && st.matches[0].me.hp > 0, 'duel: a real-time win counts as the match')
  ok(TV.state(run, [{ k: 0, rtx: 1 }, { k: 0, m: 'H' }], 0).matches[0].hist.length === 1, 'duel: leaving the ring falls back to the turn-based match')
  ok(TV.state(run, [{ k: 0, rtx: 1 }, { k: 0, rt: { o: 'loss', me: 0, npc: 0.5 } }], 0).out, 'duel: a loss is a loss')
  ok(TV.worstTurn(run, [{ k: 0, rtx: 1 }, { k: 0, rt: { o: 'loss', me: 0, npc: 0.5 } }], 0) == null, 'duel: no turn review for a real-time match')
  ok(GV.handOf(1) === 2 && GV.handOf(0.5) === 1 && GV.handOf(0.4) === 0 && GV.HAND_MAX === 6, 'garden: +2 a day, +6 at most')
  const HF = await s.ssrLoadModule('/src/lib/herbFish.js'), p0 = GV.plant(HF.HERBS[0].id, Date.now(), 0, {}, 0) || {}; if (p0.herb) { const a = GV.quality(p0, true).score, b = GV.quality({ ...p0, hand: 99 }, true).score; ok(b - a <= 6 && b >= a, 'garden: the cap holds') }
  ok(XV.LAMP_MAX === 2, 'trail: at most two spare steps an expedition')
  const deal = MV.startDeal({ buyer: MV.BUYER_IDS[0], B: 10, qty: 3, demand: 1 }), good = MV.rushDeal(deal, 1)
  ok(MV.rushDeal(deal, 0) === deal && good.patience === deal.patience + 1 && good.willing <= Math.floor(deal.reference * 1.2) && good.maxAsk === deal.maxAsk, 'merchant: a rush only helps inside the old limits')
  ok(GB.DRIVE_SAFE <= 0.06, 'board: a good drive takes at most 6% off the risk')
} finally { await s.close() }
const A = src('components/arcade/Arcade.jsx'), P = src('components/arcade/Play.jsx')
ok(!/fiat|FIAT|gold|GOLD|ticket/i.test(A + P + Object.values({ a: src('lib/arcade/kit.js') }).join('')), 'arcade: the screen never pays anything')
ok(/\[seed\] = useState\(seedNow\)/.test(A), 'arcade: a re-render of the board never restarts the round')
ok(/lensGrade\(/.test(A) && /G\.boost\(/.test(A), 'arcade: words of the chosen language give the boost and count as reviews')
ok(/practice \? null|onDone\(null\)/.test(A) && /arc-skip/.test(A), 'arcade: every game can be skipped')
{ const b = src('components/activity/BoardV3.jsx'); ok(/testid="gb-send"/.test(b) && /data-testid="gb-ride"/.test(b) && /game="caravan"/.test(b), 'guild board: sending is one tap, the ride is a choice') }
for (const [f, g] of [['SiegeV3', 'siege'], ['BossV3', 'boss'], ['TourneyV3', 'duel'], ['TrailV3', 'dungeon'], ['CraftV3', 'forge'], ['GardenV3', 'garden'], ['MerchantV3', 'shop']]) ok(new RegExp(`<ArcadePlay rpg=\\{rpg\\} game="${g}"`).test(src(`components/activity/${f}.jsx`)) && new RegExp(`<PracticeBtn rpg=\\{rpg\\} game="${g}"`).test(src(`components/activity/${f}.jsx`)), `${f}: has the game and unlimited practice`)
console.log(`${n - fails}/${n} arcade checks passed`)
process.exit(fails ? 1 : 0)
