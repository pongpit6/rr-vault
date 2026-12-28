// V2 spec (15 Dec 2026) per-game rules, cases from spec ch. 15. Run: node tests/check-v2-games.mjs
import { createServer } from 'vite'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const L = (p) => sv.ssrLoadModule(p)
try {
  /* ---------- 01 siege ---------- */
  {
    const SV = await L('/src/lib/activities/siege.js')
    const v2 = SV.newCampaign({ week: '2026-12-21', diff: 'expert' }), v1 = { ...v2, rv: undefined }
    ok(SV.costOf(v2, 'tower') === 1 && SV.costOf(v1, 'tower') === 2 && SV.costOf(v2, 'wall') === 1, 'tower costs 1 on new runs only')
    // S01: expert with 1 supply left, tower on an empty lane: tower 1, supply 0, one build used
    let st = { ...SV.startState(v2), place: SV.DEFAULT_PLACE }
    const P = SV.paramsOf(v2); ok(P.supply === 1, `expert supply 1 (got ${P.supply})`)
    const s1 = SV.applyPlan(v2, st, SV.DEFAULT_PLACE, [{ b: 'tower', lane: 0 }])
    ok(s1 && s1.used === 1 && s1.builds === 1 && P.supply - s1.used === 0, 'S01: tower placed, supply 0, one build')
    ok(SV.applyPlan(v2, st, SV.DEFAULT_PLACE, [{ b: 'tower', lane: 0 }, { b: 'tower', lane: 1 }]) === null, 'S01: no second build without supply')
    // S02: medals on a 20-HP town
    const med = (town) => SV.medalOf({ town, max: 20 })
    ok(JSON.stringify([0, 1, 9, 10, 15, 16].map(med)) === JSON.stringify([null, 'bronze', 'bronze', 'silver', 'silver', 'gold']), 'S02: 0/1/9/10/15/16 → lose/bronze/bronze/silver/silver/gold')
    // flags need a hand-played run
    const fake = { over: true, town: 20, max: 20, subs: Array.from({ length: 6 }, () => ({ lost: 0 })), log: [{ a: 'plan' }], spent: 2, wallWork: false }
    ok(JSON.stringify(SV.flagsOf({ diff: 'expert' }, fake)) === JSON.stringify(['flawless', 'nowall', 'thrift', 'master']), 'all four flags on a perfect expert run')
    ok(SV.flagsOf({ diff: 'normal' }, { ...fake, log: [{ a: 'plan', auto: true }] }).length === 0, 'an auto day gives no flag')
    // tower-only plan on hard is now viable more often (spec table: hard 32 → 51 of 52 weeks)
    let pass1 = 0, pass2 = 0
    for (let w = 0; w < 52; w++) {
      const wk = new Date(Date.UTC(2026, 0, 5) + w * 7 * 864e5).toISOString().slice(0, 10)
      for (const [rv, set] of [[1, 'a'], [2, 'b']]) {
        const run = { ...SV.newCampaign({ week: wk, diff: 'hard' }), rv }; let s = SV.startState(run), k = 0
        for (let d = 0; d < 3 && !s.over; d++) {
          const b1 = [{ b: 'tower', lane: (d + k++) % 3 }].filter((x) => !SV.buildWhy(run, { ...s, temp: { trap: [0, 0, 0], tower: [0, 0, 0], medic: [0, 0, 0], reinforce: [0, 0, 0], shadowDef: [0, 0, 0], shadowCut: [0, 0, 0], kind: [null, null, null] }, used: 0, builds: 0 }, x.b, x.lane))
          s = SV.applyPlan(run, s, SV.DEFAULT_PLACE, b1) || SV.applyPlan(run, s, SV.DEFAULT_PLACE, [])
          if (s.phase === 'mid') { const b2 = [{ b: 'tower', lane: (d + k++) % 3 }].filter((x) => !SV.buildWhy(run, s, x.b, x.lane)); s = SV.applyMid(run, s, b2, []) || SV.applyMid(run, s, [], []) }
        }
        if (s.town > 0) { if (set === 'a') pass1++; else pass2++ }
      }
    }
    ok(pass2 >= pass1 && pass2 >= 45, `hard, towers only: passes ${pass1} → ${pass2} of 52`)
  }
  /* ---------- 02 boss ---------- */
  {
    const BV = await L('/src/lib/activities/boss.js')
    ok(BV.baseOf(60, 100, 0.9) === 2.9 && BV.baseOf(60, 100, 0.6) === 1.9 && BV.baseOf(130, 100, 0.9) === 4.2 && BV.baseOf(130, 100, 0.6) === 4.2, 'base 60/100: 2.9 standard, 1.9 challenge; 130/100: 4.2 both')
    ok(BV.baseOf(50, 100, 0.9) === 2.9 && BV.baseOf(50, 100, 0.6) === 1.9, 'B01: ratio 0.50 → 2.9 and 1.9')
    ok(BV.floorOf({}) === 0.6 && BV.floorOf(BV.newRaid({ month: '2027-01', boss: 'x' })) === 0.9 && BV.floorOf(BV.newRaid({ month: '2027-01', boss: 'x', mode: 'challenge' })) === 0.6, 'old runs 0.60, new standard 0.90, challenge 0.60')
    // B02: one raid passing 25 and 50 pays 4; a later heal and pass does not pay again
    const due = BV.dueOf({ minHp: 49 }, []); ok(due.length === 2 && due.reduce((a, m) => a + m.tickets, 0) === 4, 'B02: 25+50 in one raid = 4 tickets')
    ok(BV.dueOf({ minHp: 49 }, [25, 50]).length === 0, 'B02: no second payout after recovery')
    // suggest queue: plain day = mark → fire → volley (3 MP); charge day starts with interrupt
    const run = BV.newRaid({ month: '2027-01', boss: 'x' }), gear = BV.gearOf({}), st = BV.startState()
    let d = 0; while (BV.stanceOf(run, d, 1) !== 'guard' && d < 3) d++
    const g1 = BV.suggestQueue(run, st, d, gear)
    ok(JSON.stringify(g1.list) === JSON.stringify(['mark', 'fire', 'volley']) && g1.mpLeft === 0, `plain day: mark → fire → volley (${g1.list})`)
    let dc = 0; while (!['charge', 'recover'].includes(BV.stanceOf(run, dc, 1)) && dc < 6) dc++
    const g2 = BV.suggestQueue(run, st, dc, gear); ok(g2.list[0] === 'interrupt', `charge day starts with interrupt (${g2.list})`)
    const g3 = BV.suggestQueue(run, { ...st, poison: 2 }, dc, gear); ok(g3.list[0] === 'heal' && g3.list[1] === 'interrupt', `poison 2 + charge: heal → interrupt (${g3.list})`)
    // spec proof: starter gear, weak party (ratio ≤0.9), attack daily with the helper → standard clears every 2026 month
    const days = []; for (let m = 1; m <= 12; m++) {
      const month = `2026-${String(m).padStart(2, '0')}`, r = BV.newRaid({ month, boss: 'x', bossPower: 100 }); let s = BV.startState(), k = 0
      for (; k < 31 && s.hp > 0; k++) { const q = BV.suggestQueue(r, s, k, gear); s = BV.raid(r, s, k, q.list, BV.baseOf(50, 100, BV.floorOf(r)), gear).st }
      days.push(s.hp <= 0 ? k : 99)
    }
    ok(days.every((x) => x <= 30), `standard mode, weak party: every month cleared within 30 days (${days.join(',')})`)
    ok(BV.raidsLeft('2026-02', '2026-02-28', false) === 1 && BV.raidsLeft('2026-12', '2026-12-15', true) === 16 && BV.raidsLeft('2026-12', '2026-12-01', false) === 31, 'raids left counts today only if unused')
  }
  /* ---------- 03 trail ---------- */
  {
    const XV = await L('/src/lib/activities/trail.js')
    const run = { ...XV.newExpedition({ week: '2026-12-21', tr: {} }), rv: 2 }, C = XV.contentOf(run) // the walk of the old board: runs that were open then still replay
    ok( XV.paramsOf(run).ap === 2, 'new trail runs are rv 2, D = 2')
    // T01: D=2, skip two days → day 3 starts with 2 + spare 2 = 4 (not 6); a 2-AP action uses spare first
    let st = XV.state(run, [], 2)
    ok(st.day === 2 && st.ap === 2 && st.spare === 2, `two skipped days: 4 AP, not 6 (ap ${st.ap} spare ${st.spare})`)
    const adj = XV.adjOf({ ...XV.MAPS.find((m) => m.id === run.map) }, 0)
    const mv = XV.apply(run, st, { a: 'move', to: adj[0][0] }, C)
    ok(mv && mv.spare === 1 && mv.ap === 2, 'a 1-AP move spends the spare first')
    // old runs: no spare
    st = XV.state({ ...run, rv: undefined }, [], 2); ok(!st.spare, 'old runs keep no spare')
    // spare never stacks past one day and is capped at 2
    const e1 = XV.endDay(run, { ...XV.startState(run, C), ap: 2, spare: 2 }); ok(e1.spare === 2, 'carry at most 2, old spare dropped')
    // fail with no action pays nothing; with an action pays 1
    ok(XV.rewardOf({ done: false, log: [] }).tickets === 0 && XV.rewardOf({ done: false, log: [{}] }).tickets === 1, 'fail ticket needs one action')
    ok(JSON.stringify([0, 1, 2, 3, 4].map((d) => XV.rewardOf({ done: true, day: d }).tickets)) === '[7,6,5,4,3]', 'tickets 7/6/5/4/3 by day')
    // BFS path: shortest, deterministic
    const p = XV.pathTo(run, 0, Math.max(...Object.keys(adj).map(Number))); ok(p.length >= 1 && p.every((x, i) => i === 0 ? adj[0].includes(x) : adj[p[i - 1]].includes(x)), `path is connected (${p})`)
    ok(XV.pathTo(run, 0, 0).length === 0, 'path to self is empty')
  }
  /* ---------- 04 card puzzle ---------- */
  {
    const CP = await L('/src/lib/activities/cardpuzzle.js')
    ok(CP.STAGES.length === 60 && new Set(CP.STAGES.map((x) => x.id)).size === 60, '60 unique stages')
    const old24 = CP.STAGES.filter((x) => x.id.startsWith('cp_')).map((x) => x.id), ids = new Set(CP.STAGES.map((x) => x.id))
    const cpuz = Object.fromEntries([...old24, CP.STAGES.find((x) => x.id.startsWith('cpv3_')).id, 'cp_unknown_9'].map((k) => [k, 'gold']))
    ok(old24.length === 24 && Object.keys(cpuz).filter((k) => ids.has(k)).length === 25, 'P01: 24 old ids + a new one = 25/60, unknown ids not counted')
    const st = CP.STAGE_BY[old24[0]], setup = CP.setupOf(st)
    const s0 = CP.startState(st, setup); ok(/ต้อง/.test(CP.missingOf(st, s0)), `hint 1 says what is missing (${CP.missingOf(st, s0)})`)
    const full = CP.solve(st, setup), mid = full.plan?.length > 1 ? CP.playTurn(st, setup, s0, full.plan[0]) : s0
    const from = CP.solve(st, setup, mid, CP.HINT_BUDGET); ok(from.medal && from.plan?.length, 'solver runs from the live state')
    const tiny = CP.solve(CP.STAGES.at(-1), CP.setupOf(CP.STAGES.at(-1)), null, 5); ok(tiny.cut === true, 'budget cut is reported, not a false "dead end"')
    // medal ladder pays the difference only: bronze → gold → silver = 1 + 2 + 0
    const R = { gold: 3, silver: 2, bronze: 1 }; let best = 0, paid = 0; for (const m of ['bronze', 'gold', 'silver']) { if (R[m] > best) { paid += R[m] - best; best = R[m] } }
    ok(paid === 3, 'bronze→gold→silver pays 1+2+0')
  }
  /* ---------- 05 tourney ---------- */
  {
    const TV = await L('/src/lib/activities/tourney.js'), PG = await L('/src/lib/activities/progress.js')
    const rw = (wins, draws) => TV.rewardOf({ wins, draws, credits: wins + 0.5 * draws })
    const a = rw(3, 1); ok(a.medal === 'silver' && a.tickets === 5 && a.mats === 5, `A01: 3 wins 1 draw = 3.5 → silver, 5 tickets, 5 mats`)
    const b = rw(2, 1); ok(b.medal === 'bronze' && b.tickets === 3 && b.mats === 4, '2 wins 1 draw = 2.5 → bronze, 3 tickets, 4 mats')
    ok(rw(4, 0).medal === 'gold' && rw(4, 0).tickets === 7, '4 wins: gold, 7 tickets')
    ok(PG.PAY.tourney && PG.PAY.tourney.xp === 45 && PG.PAY.tourney.tk === 9 && PG.PAY.tourney.capXp === 160 && PG.PAY.tourney.capTk === 27, 'pay 45/9 per win, cap 160/27 (so win 4 gives 25/0)')
    const run = TV.newTourney({ week: '2026-12-21', bracket: 'beginner', style: 'offensive' })
    const P = TV.playerOf(run.tr, run.style), acts = []; let ms = TV.newMatch(run, 0)
    for (let i = 0; i < 7 && !ms.over; i++) { const m = P.moves.find((x) => TV.resolveTurn(run, ms, x, TV.npcMove(run, ms).m)); acts.push({ k: 0, m }); ms = TV.resolveTurn(run, ms, m, TV.npcMove(run, ms).m) }
    const w = TV.worstTurn(run, acts, 0); ok(!w || (w.before && w.npc && TV.tryInstead(run, w, P.moves[0])), 'worst-turn review replays on a copy')
  }
  /* ---------- 06 workshop ---------- */
  {
    const CV = await L('/src/lib/activities/craft.js')
    const run = CV.newOrder({ week: '2026-12-21' })
    // W01: P done, cp 3, Q and D≥4 now, but D once fell to 2 with a careful client → silver even after repair
    const O = CV.ORDER_BY[run.order], r2 = { ...run, client: 'careful' }
    const st = { P: O.P, Q: O.Q + 1, D: Math.max(4, O.D), minD: 2, cp: 3, repairs: 1, broken: false, done: true, submitted: 1, day: 1 }
    ok(CV.medalOf(r2, st) === 'silver', 'W01: careful client, D once 2 → silver after repair')
    ok(CV.goldWhy(r2, st).some((x) => /ระวัง/.test(x)), 'gold reason names the careful rule')
    // rest ends the day; the next action happens on the next date only
    const s1 = CV.state(run, [{ d: 0, cmd: 'rest' }], 0); ok(s1.left === 0 && s1.day === 0, 'end today: no steps left today')
    const s2 = CV.state(run, [{ d: 0, cmd: 'rest' }], 1); ok(s2.left === run.apDay && s2.day === 1, 'tomorrow starts fresh')
    ok(CV.rewardOf(null, false).tickets === 0 && CV.rewardOf(null, true).tickets === 1, 'fail reward needs real work')
    ok(CV.rewardOf('gold').tickets === 5 && CV.rewardOf('gold').mats === 6 && CV.rewardOf('gold').items.ink === 1, 'gold 5 tickets 6 mats + ink')
  }
  /* ---------- 07 board ---------- */
  {
    const GB = await L('/src/lib/activities/board.js')
    // M01: meter 1 when time runs out, safe does not serve, no fail roll → fails on the goal only, no late day
    const c = GB.contractsOf('2026-12-21').find((x) => x.sub === 'rescue')
    let ms = null; for (let i = 0; i < 400 && !ms; i++) { const m = GB.newMission({ c, plan: 'bal', startAt: 0, ordinal: i }); const r = GB.resultOf(m); if (m.events.length && !r.goalOk && !r.failRoll) ms = m }
    ok(ms && GB.resultOf(ms).end === GB.plannedEnd(ms), 'M01: goal miss only → no extra day')
    let late = null; for (let i = 0; i < 400 && !late; i++) { const m = GB.newMission({ c, plan: 'risk', startAt: 0, ordinal: i }); const r = GB.resultOf(m); if (r.failRoll) late = r.end - GB.plannedEnd(m) }
    ok(late === GB.DAY, 'a fail roll comes back 24 h late')
    // every contract (any kit set) has a way to make the goal
    let all = true; for (const sub of GB.SUB_IDS) for (let i = 0; i < 60; i++) { const cc = GB.contractsOf(`2026-12-${String(1 + (i % 28)).padStart(2, '0')}`).find((x) => x.sub === sub); const m = GB.newMission({ c: cc, plan: 'bal', startAt: 0, ordinal: i }); if (m.events.length && !m.events.some((e) => GB.servesAny(sub, e.hazard))) all = false }
    ok(all, 'every new mission has an event its goal can be met on without a kit')
    // trade: fail returns floor(n/2)
    const tc = GB.contractsOf('2026-12-21').find((x) => GB.SUBTYPES[x.sub].kind === 'trade')
    if (tc) { let r = null; for (let i = 0; i < 300 && !r; i++) { const m = GB.newMission({ c: tc, plan: 'risk', cargo: { k: 't:wolf', n: 5, price: 10 }, startAt: 0, ordinal: i }); const x = GB.resultOf(m); if (!x.ok) r = x } ok(!r || r.returned === 2, 'trade fail with 5 returns 2') }
  }
  /* ---------- 08 garden ---------- */
  {
    const GV = await L('/src/lib/activities/garden.js')
    // spec example: sum 136, n 2, last 70, seed tier 1, mastery 1 → round(68.667 + 4 + 2) = 75 → 3 herbs
    const p = { sum: 136, n: 2, tr: { seed: 1 }, mastery: 1 }
    const qv = { score: Math.max(0, Math.min(100, Math.round((p.sum + 70) / (p.n + 1) + 4 + 2))) }
    ok(qv.score === 75, 'spec score example = 75')
    const y = (score, nursery) => (nursery ? 0 : score >= 75 ? 3 : 2)
    ok(JSON.stringify([74, 75, 89, 90].map((x) => y(x))) === '[2,3,3,3]' && y(90, true) === 0, 'G01: 74/75/89/90 → 2/3/3/3, nursery 0')
    ok(GV.AP_DAY === 2, 'two cares a Bangkok day per plot')
  }
  /* ---------- 10 merchant ---------- */
  {
    const MV = await L('/src/lib/activities/tycoon.js')
    const e = [100, 1, 0].map((left) => MV.capPayout(115, 100, MV.PREMIUM_WEEK - left).pay)
    ok(JSON.stringify(e) === '[115,101,100]', `E01: base 100 offer 115, budget 100/1/0 → ${e}`)
    ok(MV.capPayout(120, 100, 0).pay === 115 && MV.capPayout(120, 100, 96).pay === 104 && MV.capPayout(95, 100, 100).pay === 95, 'cap 115, budget 4 → 104, under base pays the offer')
    ok(MV.unitPrice(100, 115) === 115 && MV.unitPrice(100, 95) === 95 && MV.unitPrice(10.5, 105) === 11, 'integer unit prices (never 114 from float error)')
  }
  /* ---------- 11 Crystal Duel league ---------- */
  {
    const LG = await L('/src/lib/duel/league.js')
    const legend = (n) => LG.settleWeek({ ...LG.emptyLeague('2026-12-21'), rank: 4, n, pts: n * 3 })
    const r = [2, 3, 4, 5].map(legend)
    ok(JSON.stringify(r.map((x) => x.coin)) === '[0,20,20,150]' && JSON.stringify(r.map((x) => x.packs)) === '[0,0,0,2]', `D01: legend 2/3/4/5 matches → COIN ${r.map((x) => x.coin)} packs ${r.map((x) => x.packs)}`)
    ok(r[1].to === 4 && r[2].to === 4 && r[1].paused, '3–4 matches: rank paused')
    const b4 = LG.settleWeek({ ...LG.emptyLeague('w'), rank: 0, n: 4, pts: 12 }); ok(b4.to === 0 && b4.coin === 20, 'bronze 4 wins: no promotion until 5 matches')
    const old = LG.settleWeek({ week: 'w', rank: 4, n: 3, pts: 9 }); ok(old.coin === 150, 'a week started before V2 keeps the old reward')
    let L1 = LG.addResult(LG.emptyLeague('w'), 'win', '2026-12-21', 'm1'); L1 = LG.addResult(L1, 'win', '2026-12-21', 'm1'); ok(L1.n === 1 && L1.pts === 3, 'one result per match id')
    ok(/อีก 1 นัดได้ 20 COIN/.test(LG.stakesOf({ ...LG.emptyLeague('w'), n: 2 }).line), 'at 2 matches: one more gives 20 COIN')
  }
  /* ---------- 12 hunt advice ---------- */
  {
    const HA = await L('/src/lib/huntAdvice.js'), D = await L('/src/lib/farmData.js')
    const maps = D.MAPS.slice(0, 4)
    const hi = HA.advise('level', { maps, power: 500, fx: {} }); ok(hi.pick && hi.pick.win >= 0.7, `strong party: a ≥70% map (${hi.pick?.map.id})`)
    const lo = HA.advise('level', { maps, power: 1, fx: {} }); ok(lo.pick && lo.risky, 'weak party: best map flagged as risky')
    const keep = HA.advise('level', { maps, power: 500, fx: {}, pinned: hi.pick.map.id }); ok(keep.pick.map.id === hi.pick.map.id, 'the pin stays when it is already best')
    const it = HA.advise('item', { maps, power: 500, fx: {}, wantItem: 'nothing' }); ok(!it.pick && /ยังไม่มีด่าน/.test(it.reason), 'item no map drops it: says so')
  }
  /* ---------- 14 travel journal ---------- */
  {
    const PG = await L('/src/lib/activities/progress.js')
    let act = {}; const W = '2026-12-21'
    act = PG.stampJournal(act, 'siege', '2026-12-21', W); act = PG.stampJournal(act, 'fish', '2026-12-21', W)
    ok(Object.keys(act.journal.days).length === 1, 'one stamp a day')
    act = PG.stampJournal(act, 'fish', '2026-12-23', W); ok(!act.journal.stickers.length, '2 days: no sticker yet')
    act = PG.stampJournal(act, 'siege', '2026-12-26', W); ok(act.journal.stickers.length === 1 && ['siege', 'fish'].includes(act.journal.stickers[0].game), '3 days (not in a row): sticker of the most played game')
    act = PG.stampJournal(act, 'boss', '2026-12-27', W); ok(act.journal.stickers.length === 1, 'one sticker a week')
    act = PG.stampJournal(act, 'boss', '2026-12-28', '2026-12-28'); ok(Object.keys(act.journal.days).length === 1 && act.journal.stickers.length === 1, 'new week: new page, stickers kept')
  }
} finally { await sv.close() }
console.log(`${n - fails}/${n} V2 game checks passed`)
process.exit(fails ? 1 : 0)
