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
    ok(lo.q < mid.q && mid.q < hi.q + 0.02, `${g}: better play scores better (${lo.q.toFixed(2)} < ${mid.q.toFixed(2)} < ${hi.q.toFixed(2)})`)
    ok(hi.q >= 0.6 && lo.q <= 0.72, `${g}: a good player does well, careless play does not (${lo.q.toFixed(2)} / ${hi.q.toFixed(2)})`)
    ok(hi.t >= 13 && hi.t <= 180, `${g}: a round is short (${hi.t.toFixed(0)} s)`)
    const a = K.playBot(GAMES[g], 'same', opt, 0.6), b = K.playBot(GAMES[g], 'same', opt, 0.6); ok(a.score === b.score && a.q === b.q, `${g}: the same seed and play give the same round`)
    const st = GAMES[g].init('boost', opt); for (let i = 0; i < 600; i++) GAMES[g].step(st, K.NOINPUT, K.DT); GAMES[g].boost(st); ok(!Number.isNaN(GAMES[g].result(st).q), `${g}: a right word helps and breaks nothing`)
    ok(!/Math\.random|Date\.now|from 'react'/.test(src(`lib/arcade/${g}.js`)), `${g}: rules are pure (seeded, no clock, no React)`)
  }
  ok(K.gradeOf(1) === 'S' && K.gradeOf(0.8) === 'A' && K.gradeOf(0.6) === 'B' && K.gradeOf(0) === 'D', 'grades')
  ok(Object.values(GAME_OF).every((g) => GAMES[g]), 'every activity points to a real game')
  const w = ['beginner', 'challenger', 'master', 'grand'].map((b) => avg('duel', { bracket: b, k: 1 }, 0.35).win); ok(w[0] >= w[1] && w[1] >= w[2] && w[2] >= w[3] && w[3] < 0.25, `duel: each bracket is harder (${w.map((x) => Math.round(x * 100)).join(' / ')}% for a beginner)`)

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
for (const [f, g] of [['SiegeV3', 'siege'], ['BossV3', 'boss'], ['TourneyV3', 'duel'], ['TrailV3', 'dungeon'], ['CraftV3', 'forge'], ['GardenV3', 'garden'], ['BoardV3', 'caravan'], ['MerchantV3', 'shop']]) ok(new RegExp(`<ArcadePlay rpg=\\{rpg\\} game="${g}"`).test(src(`components/activity/${f}.jsx`)) && new RegExp(`<PracticeBtn rpg=\\{rpg\\} game="${g}"`).test(src(`components/activity/${f}.jsx`)), `${f}: has the game and unlimited practice`)
console.log(`${n - fails}/${n} arcade checks passed`)
process.exit(fails ? 1 : 0)
