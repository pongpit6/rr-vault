// Activities V3 Phase 0: economy baseline of the activities as they run today (V1 engines), so V3 can be compared
// against it (spec §12.2 / §15). Imports the production engines. Writes docs/activities-v3/baseline.json.
// Policies: casual = random legal move, 5 of 7 days · strategic = uses everything the screen shows, every day.
// Run: node tests/sim-act-baseline.mjs [weeks=2000]
import { createServer } from 'vite'
import { writeFileSync, mkdirSync } from 'fs'
const W = +(process.argv[2] || 2000)
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
const out = { generated: '2026-12-14', weeks: W, note: 'V1 engines in main @ dca50e7; tickets before the 30/week cap', games: {} }
try {
  const C = await s.ssrLoadModule('/src/lib/campaigns.js'), M = await s.ssrLoadModule('/src/lib/minigames.js')
  const MS = await s.ssrLoadModule('/src/lib/missions.js'), D = await s.ssrLoadModule('/src/lib/farmData.js')
  const HF = await s.ssrLoadModule('/src/lib/herbFish.js'), MR = await s.ssrLoadModule('/src/lib/merchant.js')
  const core = await s.ssrLoadModule('/src/lib/activities/core.js')
  const maps = D.MAPS.slice(0, 4) // a mid player: 4 maps open
  const R = (seed, k) => core.U(seed, k)
  const stats = (xs) => { const a = xs.slice().sort((x, y) => x - y), q = (p) => a[Math.min(a.length - 1, Math.floor(p * a.length))]; return { mean: +(a.reduce((t, x) => t + x, 0) / a.length).toFixed(2), p10: q(0.1), p50: q(0.5), p90: q(0.9) } }
  const play = (seed, d) => R(seed, `play${d}`) < 5 / 7 // casual plays 5 days of 7
  const sum = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, stats(v)]))

  // ---- siege: strategic places by the shown monster counts (strength roll hidden), walls on the busiest lane
  const sg = { casual: { tk: [], mats: [], town: [] }, strategic: { tk: [], mats: [], town: [] } }
  for (let i = 0; i < W; i++) for (const pol of ['casual', 'strategic']) {
    const run = C.newRun('siege', `w${i}`, '2026-01-05', maps); const picks = []
    for (let d = 0; d < 3; d++) {
      if (pol === 'casual' && !play(run.id, d)) { picks.push(null); continue }
      const wave = C.siegeWave(run, d)
      if (pol === 'casual') { const place = {}; for (const m of ['knight', 'healer', 'mage', 'ranger']) place[m] = Math.floor(R(run.id, `${d}${m}`) * 3); picks.push({ place, wall: Math.floor(R(run.id, `${d}w`) * 3) }); continue }
      let best = null
      for (let k = 0; k < 81; k++) for (let wl = 0; wl < 3; wl++) {
        const place = { knight: k % 3, healer: Math.floor(k / 3) % 3, mage: Math.floor(k / 9) % 3, ranger: Math.floor(k / 27) % 3 }
        const tr = { ...run, picks: [...picks, { place, wall: wl }] }
        const exp = C.siegeState({ ...tr, picks: tr.picks }).town // uses the hidden roll: an upper bound for a reader of counts only
        if (!best || exp > best.v) best = { v: exp, p: { place, wall: wl } }
      }
      picks.push(best.p)
    }
    const st = C.siegeState({ ...run, picks }), rw = C.siegeReward(st.town)
    sg[pol].tk.push(rw.tickets); sg[pol].mats.push(rw.mats); sg[pol].town.push(st.town)
  }
  out.games.siege = { casual: sum(sg.casual), strategic_upper: sum(sg.strategic), note: 'strategic sees the hidden roll (upper bound)' }

  // ---- trail: strategic opens the clue that splits the suspects best, guesses when one is left
  const tr = { casual: { tk: [], day: [] }, strategic: { tk: [], day: [] } }
  for (let i = 0; i < W; i++) for (const pol of ['casual', 'strategic']) {
    const cs = M.huntCase(`w${i}`, maps), clue = (id) => Object.fromEntries(M.huntClues(id).map((c) => [c.k, c.text]))
    const T = clue(cs.target); let cand = cs.suspects.slice(), opened = [], solved = null
    for (let d = 0; d < 5 && solved == null; d++) {
      if (pol === 'casual') {
        if (!play(cs.id, d)) continue
        if (R(cs.id, `g${d}`) < 0.4) { const g = cand[Math.floor(R(cs.id, `pick${d}`) * cand.length)]; if (g === cs.target) solved = d; else cand = cand.filter((x) => x !== g) }
        else { const ks = Object.keys(T).filter((k) => !opened.includes(k)); const k = ks[Math.floor(R(cs.id, `c${d}`) * ks.length)]; opened.push(k); cand = cand.filter((x) => clue(x)[k] === T[k]) }
        continue
      }
      if (cand.length === 1) { solved = d; break }
      const ks = Object.keys(T).filter((k) => !opened.includes(k))
      const score = (k) => { const g = {}; for (const x of cand) g[clue(x)[k]] = (g[clue(x)[k]] || 0) + 1; return Math.max(...Object.values(g)) }
      const k = ks.sort((a, b) => score(a) - score(b))[0]; opened.push(k); cand = cand.filter((x) => clue(x)[k] === T[k])
    }
    const st = { solved: solved != null, solvedDay: solved }, rw = C.trailReward(st)
    tr[pol].tk.push(rw.tickets); tr[pol].day.push(solved ?? 9)
  }
  out.games.trail = { casual: sum(tr.casual), strategic: sum(tr.strategic) }

  // ---- craft: strategic = shape until progress is safe, then polish on good grades (sees today's grade only)
  const cr = { casual: { tk: [] }, strategic: { tk: [] } }
  for (let i = 0; i < W; i++) for (const pol of ['casual', 'strategic']) {
    const run = C.newRun('craft', `w${i}`, '2026-01-05', maps), D0 = C.runDays(run), picks = []
    for (let d = 0; d < D0; d++) {
      if (pol === 'casual') { picks.push(play(run.id, d) ? [0, 1].map((j) => ['shape', 'polish', 'fine'][Math.floor(R(run.id, `${d}${j}`) * 3)]) : null); continue }
      const st = C.craftState({ ...run, picks }), need = st.prog - st.curProg, left = (D0 - d) * 2, g = C.craftGrade(run, d)
      const shapesNeeded = Math.ceil(need / 3)
      picks.push([0, 1].map((j) => (shapesNeeded - j > 0 && shapesNeeded - j >= left - j - 1 ? 'shape' : g >= 2 ? 'polish' : shapesNeeded - j > 0 ? 'shape' : 'polish')))
    }
    cr[pol].tk.push(C.craftReward(C.craftState({ ...run, picks })).tickets)
  }
  out.games.craft = { casual: sum(cr.casual), strategic: sum(cr.strategic) }

  // ---- tourney: strategic counters the rival's most likely move (style shown), casual random
  const tn = { casual: { tk: [], wins: [] }, strategic: { tk: [], wins: [] } }
  const COUNTER = { atk: 'def', def: 'foc', foc: 'atk' }
  for (let i = 0; i < W; i++) for (const pol of ['casual', 'strategic']) {
    const run = C.newRun('tourney', `w${i}`, '2026-01-05', maps), picks = []
    for (let d = 0; d < 4; d++) {
      if (pol === 'casual' && !play(run.id, d)) { picks.push(null); break }
      const R0 = C.tourneyRivals(run)[d], fav = ['atk', 'def', 'foc'][R0.style.indexOf(Math.max(...R0.style))]
      picks.push([0, 1, 2].map((j) => (pol === 'casual' ? ['atk', 'def', 'foc'][Math.floor(R(run.id, `${d}${j}`) * 3)] : COUNTER[fav])))
      if (!C.tourneyState({ ...run, picks }).days.at(-1)?.won) break
    }
    const st = C.tourneyState({ ...run, picks }); tn[pol].tk.push(C.tourneyReward(st).tickets); tn[pol].wins.push(st.wins)
  }
  out.games.tourney = { casual: sum(tn.casual), strategic: sum(tn.strategic) }

  // ---- boss: tickets per month from milestones; strategic follows the tell (70% true), casual random tactic
  const bo = { casual: { tk: [], pct: [] }, strategic: { tk: [], pct: [] } }
  const BEST = { rage: 'weak', guard: 'weak', charge: 'heavy' }
  for (let i = 0; i < Math.min(W, 1000); i++) for (const pol of ['casual', 'strategic']) {
    const run = { ...C.newRun('boss', `2026-${String(1 + (i % 12)).padStart(2, '0')}`, '2026-01-01', maps, 100, () => 100), startDay: '2026-01-01' }, picks = []
    for (let d = 0; d < 31; d++) {
      if (pol === 'casual' && !play(run.id, d)) { picks.push(null); continue }
      const tell = C.bossDay(run, d).tell
      picks.push({ t: pol === 'casual' ? ['heavy', 'weak', 'brace'][Math.floor(R(run.id, `t${d}`) * 3)] : BEST[tell], b: C.bossBase(100, 100) })
    }
    const st = C.bossState({ ...run, picks }); bo[pol].tk.push(st.reached.reduce((t, m) => t + m.tickets, 0)); bo[pol].pct.push(st.pct)
  }
  out.games.boss = { per: 'month', casual: sum(bo.casual), strategic: sum(bo.strategic) }

  // ---- mission board: 3 slots kept busy, balanced plan, expected tickets/mats per week
  const mb = { tk: [], mats: [] }
  for (let i = 0; i < W; i++) {
    let tk = 0, mats = 0, t = 0
    for (let slot = 0; slot < 3; slot++) { let at = 0; while (at < 7) { const ms = { id: `forage_${i}_${slot}_${at}`, kind: 'forage', plan: 'bal', startAt: 0, fit: false, answers: {} }; ms.days = MS.startDays('forage', 'bal', ms.id, false); const r = MS.resultOf(ms); at += ms.days + (r.late ? 1 : 0); if (at <= 7) { tk += r.tickets; mats += Object.entries(r.items).filter(([k]) => MS.COMMON.includes(k)).reduce((a, [, v]) => a + v, 0) } } }
    mb.tk.push(tk); mb.mats.push(mats); t++
  }
  out.games.board = { per: 'week', balancedForage3Slots: sum(mb) }

  // ---- garden / fish / merchant: fixed weekly ceilings today
  out.games.garden = { buyerCapFiatWeek: HF.HERB_SELL_WEEK, yield: [HF.HERB_YIELD, HF.HERB_YIELD_CARED], buffsPerDay: HF.HERB_USE_DAY }
  out.games.fish = { castsPerDay: HF.POND_CASTS, buyerCapFiatWeek: HF.FISH_SELL_WEEK, cookPerDay: HF.COOK_DAY }
  out.games.merchant = { shopPct: MR.SHOP_PCT, shopMax: MR.SHOP_MAX, note: 'Lv10 shop has no weekly cap today; V3 caps the premium at 100 FIAT/week (owner chose ก)' }
  out.games.cp = { storyStages: 24, triesPerDay: 3, ticketsByMedal: { gold: 3, silver: 2, bronze: 1 }, note: 'paid once per better medal per stage' }
  const tw = (g, pol) => out.games[g][pol]?.tk?.mean || 0
  out.summary = { weeklyTicketsStrategic: +(tw('siege', 'strategic_upper') + tw('trail', 'strategic') + tw('craft', 'strategic') + tw('tourney', 'strategic') + (out.games.boss.strategic.tk.mean / 4.35) + out.games.board.balancedForage3Slots.tk.mean).toFixed(1), cap: MS.TICKET_WEEK }
  mkdirSync('docs/activities-v3', { recursive: true })
  writeFileSync('docs/activities-v3/baseline.json', JSON.stringify(out, null, 1))
  console.log(JSON.stringify(out.summary), Object.fromEntries(Object.entries(out.games).map(([k, v]) => [k, v.strategic?.tk?.mean ?? v.strategic_upper?.tk?.mean ?? v.balancedForage3Slots?.tk?.mean ?? '-'])))
} finally { await s.close() }
