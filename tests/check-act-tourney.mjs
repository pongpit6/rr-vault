// Arena Duel V3 checks: V2 fixtures (§6.4), all action pairs, tie-breaks, NPC commits from history only, truthful tells,
// passives by bracket, replay/forfeit, rewards, and a tournament simulator (random / tell-based / skilled players).
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const T = await s.ssrLoadModule('/src/lib/activities/tourney.js')
  const run = (o = {}) => ({ ...T.newTourney({ week: '2026-12-14' }), roster: ['guard', 'smith', 'bard', 'banker'], ...o })
  const ms0 = (r, o = {}) => ({ ...T.newMatch(r, 0), ...o })
  { const r = run(), m = ms0(r)
    const a = T.resolveTurn(r, { ...m, me: { ...m.me, flags: { offUsed: 1, styleOff: 1 } } }, 'H', 'G'); ok(a.npc.hp === 19 && a.me.st === 4 && a.npc.st === 5, `H vs G → defender −1, ST 4/5 (${a.npc.hp}, ${a.me.st}, ${a.npc.st})`)
    const b = T.resolveTurn(r, { ...m, me: { ...m.me, flags: { offUsed: 1, styleOff: 1 } } }, 'H', 'C'); ok(b.me.hp === 16 && b.npc.hp === 17, `H vs C → attacker −4, defender −3 (${b.me.hp}, ${b.npc.hp})`)
    const c = T.resolveTurn(r, { ...m, me: { ...m.me, flags: { offUsed: 1, styleOff: 1 } } }, 'Q', 'F'); ok(c.npc.f === 0 && c.npc.st === 5, 'Q vs F → no focus gain, ST restored')
    const d = T.resolveTurn(r, { ...m, me: { ...m.me, f: 3 } }, 'U', 'E'); ok(d.npc.hp === 20, 'U vs evade → 0')
    const e = T.resolveTurn(r, { ...m, me: { ...m.me, hp: 2, flags: { offUsed: 1, styleOff: 1 } }, npc: { ...m.npc, hp: 2 } }, 'Q', 'Q'); ok(e.sd || e.over, 'both KO → tie-break / sudden death')
    ok(e.sd ? e.me.hp === 1 && e.npc.hp === 1 && e.me.st >= 2 : true, 'sudden death sets HP 1 and ST ≥2')
    // all pairs never crash, never go negative
    let bad = 0; for (const x of T.BASIC) for (const y of T.BASIC) { const st = { ...m, me: { ...m.me, f: 3 }, npc: { ...m.npc, f: 3 } }; const z = T.resolveTurn(r, st, x, y); if (!z || z.me.hp < 0 || z.npc.hp < 0 || z.me.st < 0 || z.npc.st < 0 || z.me.st > z.me.maxSt) bad++ }
    ok(bad === 0, `49 action pairs resolve within bounds (${bad} bad)`)
    ok(T.resolveTurn(r, { ...m, me: { ...m.me, st: 1 } }, 'H', 'G') === null, 'unaffordable move rejected')
    ok(T.resolveTurn(r, m, 'feint', 'G') === null, 'locked extra move rejected') }
  // NPC commits from history only: same history → same move whatever the player does next
  { const r = run({ bracket: 'master' }); let m = ms0(r); const seq = ['Q', 'G', 'F', 'H', 'E']; let same = true
    for (const x of seq) { const pre = T.npcMove(r, m).m; const alt = T.npcMove(r, { ...m }).m; if (pre !== alt) same = false; m = T.resolveTurn(r, m, T.affordable(m.me, x) ? x : 'G', pre) }
    ok(same, 'NPC move is fixed before the player picks') }
  { const r = run({ bracket: 'beginner' }), m = ms0(r), t = T.tellOf(r, m), mv = T.npcMove(r, m).m; ok(t.kind === 'exact' && t.m === mv, 'beginner shows the exact move')
    const r2 = run({ bracket: 'challenger' }), t2 = T.tellOf(r2, m); ok(t2.kind === 'group' && t2.grp === T.MOVES[T.npcMove(r2, m).m].grp && !('m' in t2), 'challenger shows the true group only')
    const r3 = run({ bracket: 'grand' }), t3 = T.tellOf(r3, m); ok(t3.kind === 'prob' && Math.abs(Object.values(t3.prob).reduce((a, b) => a + b, 0) - 1) < 1e-9 && t3.prob[t3.grp] > 0, 'grandmaster probabilities are honest and include the real group') }
  // passives by bracket
  { const mk = (b, id) => ({ ...run({ bracket: b, roster: [id, 'smith', 'bard', 'banker'] }) })
    const pr = mk('beginner', 'priest'), m = { ...T.newMatch(pr, 0), npc: { ...T.newMatch(pr, 0).npc, hp: 10 } }
    ok(T.resolveTurn(pr, m, 'G', 'F').npc.hp === 10, 'beginner: no NPC passive')
    const pm = mk('master', 'priest'); ok(T.resolveTurn(pm, { ...T.newMatch(pm, 0), npc: { ...T.newMatch(pm, 0).npc, hp: 10 } }, 'G', 'F').npc.hp === 12, 'master: priest focus heals 2')
    const dk = mk('master', 'darkknight'), dm = T.newMatch(dk, 0), z = T.resolveTurn(dk, { ...dm, me: { ...dm.me, flags: { offUsed: 1, styleOff: 1 } }, npc: { ...dm.npc, hp: 9 } }, 'Q', 'H'); ok(z.me.hp === 20 - 6, `dark knight heavy +1 at HP ≤10 (${z.me.hp})`) }
  // tracks
  { const P = T.playerOf({ offensive: 5, defensive: 5, counter: 5, technical: 5 }); ok(P.maxHp === 28 && P.maxSt === 7 && P.maxF === 4 && P.offBonus === 2 && P.ctrBonus === 2 && P.moves.length === 12, 'rank 5 values + 5 extra moves') }
  // player passives (slot 1 at Lv10, slot 2 at Lv20)
  { ok(T.passiveSlots(9) === 0 && T.passiveSlots(10) === 1 && T.passiveSlots(20) === 2, 'passive slots by mastery level')
    ok(T.newTourney({ week: 'x', passives: ['ironskin', 'ironskin', 'keenedge', 'steady', 'nope'] }).passives.join() === 'ironskin,keenedge', 'passives: unique, known, at most 2')
    const r = run({ passives: ['focusflow'] }); ok(T.newMatch(r, 0).me.f === 1, 'focus flow starts with 1 focus')
    const r2 = run({ passives: ['ironskin'] }), m2 = T.newMatch(r2, 0); const a2 = T.resolveTurn(r2, { ...m2, me: { ...m2.me, flags: { offUsed: 1, styleOff: 1 } } }, 'F', 'H'); ok(a2.me.hp === 20 - 3, `iron skin −2 on the first hit (${a2.me.hp})`)
    const b2 = T.resolveTurn(r2, a2, 'F', 'H'); ok(b2.me.hp === a2.me.hp - 5, 'iron skin only once')
    const r3 = run({ passives: ['secondwind'] }), m3 = T.newMatch(r3, 0); const c3 = T.resolveTurn(r3, { ...m3, me: { ...m3.me, hp: 9 } }, 'F', 'H'); ok(c3.me.hp === 9 - 5 + 3, `second wind heals 3 at HP ≤6 (${c3.me.hp})`)
    const r4 = run({ passives: ['keenedge'] }), m4 = T.newMatch(r4, 0); ok(T.resolveTurn(r4, { ...m4, me: { ...m4.me, flags: { offUsed: 1, styleOff: 1 } } }, 'Q', 'F').npc.hp === 20 - 3, 'keen edge Q +1') }
  // replay, forfeit, rewards
  { const r = run(); const st = T.state(r, [], 2); ok(st.out && st.matches[0].how === 'forfeit', 'a missed match is a forfeit')
    const acts = [{ k: 0, m: 'G' }]; const s1 = T.state(r, acts, 1); ok(s1.matches[0].over && s1.matches[0].hist.length >= 7, 'a started match auto-guards at rollover')
    ok(JSON.stringify(T.state(r, acts, 1)) === JSON.stringify(s1), 'replay deterministic') }
  ok(T.rewardOf({ wins: 4, draws: 0, credits: 4 }).medal === 'gold' && T.rewardOf({ wins: 3, draws: 1, credits: 3.5 }).medal === 'silver' && T.rewardOf({ wins: 3, draws: 1, credits: 3.5 }).tickets === 5 && T.rewardOf({ wins: 1, draws: 0, credits: 1 }).medal === null, 'rewards by credits')

  /* ---- tournament simulator ---- */
  const BEST = { Q: 'C', H: 'E', U: 'E', G: 'F', E: 'F', C: 'F', F: 'Q' }
  function pick(policy, r, m, rng) {
    const P = T.playerOf(r.tr, r.style), legal = T.legalMoves(m.me, P.moves)
    if (policy === 'random') return legal[Math.floor(rng() * legal.length)]
    const t = T.tellOf(r, m)
    if (policy === 'tell') {
      let want = t.kind === 'exact' ? BEST[t.m] : { atk: t.glow ? 'E' : 'G', def: 'F', evade: 'F', focus: 'Q' }[t.kind === 'prob' ? Object.entries(t.prob).sort((a, b) => b[1] - a[1])[0][0] : t.grp]
      if (m.me.f >= 3 && (t.grp === 'focus' || t.grp === 'evade' && false)) want = 'U'
      return legal.includes(want) ? want : legal.includes('G') ? 'G' : legal[0]
    }
    // skilled: expected value over what is shown (exact move, or the honest policy restricted to the shown group)
    const pol = T.npcPolicy(r, m)
    let cands = t.kind === 'exact' ? [{ m: t.m, w: 1 }] : pol.filter((p) => t.kind === 'prob' || T.MOVES[p.m].grp === t.grp)
    if (!cands.length) cands = [{ m: T.npcMove(r, m).m, w: 1 }]
    let best = null, bv = -1e9
    for (const a of legal) { let v = 0, W = 0
      for (const c of cands) { if (!T.affordable(m.npc, c.m)) continue; const z = T.resolveTurn(r, m, a, c.m); if (!z) continue
        const sc = z.over ? (z.result === 'win' ? 100 : z.result === 'loss' ? -100 : 0) : (m.npc.hp - z.npc.hp) - (m.me.hp - z.me.hp) * 1.1 + 0.35 * (z.me.st - m.me.st) + 0.9 * (z.me.f - m.me.f) - 0.6 * (z.npc.f - m.npc.f)
        v += sc * c.w; W += c.w }
      if (W) { v /= W; if (v > bv) { bv = v; best = a } } }
    return best || legal[0]
  }
  const rng0 = (k) => { let x = (k * 2654435761) >>> 0; return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296 }
  function tourneyP(policy, bracket, w, passives) { return tourney(policy, bracket, w, {}, 'offensive', passives) }
  function tourney(policy, bracket, w, tr = {}, style = 'offensive', passives = []) {
    const r = T.newTourney({ week: `sim-${w}`, bracket, style, tr, passives }), rng = rng0(w + 1), acts = []
    for (let k = 0; k < 4; k++) { for (let i = 0; i < 9; i++) { const st = T.state(r, acts, k), m = st.matches[k]; if (!m || m.over) break; acts.push({ k, m: pick(policy, r, m, rng) }) }
      const st = T.state(r, acts, k); if (st.out) break }
    return T.state(r, acts, 3)
  }
  const N = process.env.FULL ? 10000 : 600, t0 = Date.now(), summary = {}, perNpc = {}, perNpcX = {}
  for (const bracket of Object.keys(T.BRACKETS)) for (const pol of ['random', 'tell', 'skilled']) { // novice = random, skilled = tell-based + stamina-aware, expert (skilled key) = one-ply expected value
    let clear = 0, credits = 0
    for (let w = 0; w < N; w++) { const st = tourney(pol, bracket, w); if (st.wins === 4) clear++; credits += st.credits
      if (pol !== 'random' && bracket === 'master') { const map = pol === 'tell' ? perNpc : perNpcX; for (const m of st.matches) { const e = map[m.npcId] || (map[m.npcId] = { w: 0, n: 0 }); e.n++; if (m.result === 'win') e.w++ } } }
    summary[`${bracket}:${pol}`] = { clear: +(clear / N).toFixed(3), avgCredits: +(credits / N).toFixed(2) }
  }
  { let cp = 0, cm = 0; const fullP = (pol, br, w) => { const r = T.newTourney({ week: `sim-${w}`, bracket: br, style: 'offensive', tr: {}, passives: ['ironskin', 'secondwind'] }); return r }
    for (let w = 0; w < N; w++) { const st = tourneyP('tell', 'challenger', w, ['ironskin', 'secondwind']); if (st.wins === 4) cp++; const st2 = tourneyP('tell', 'master', w, ['ironskin', 'secondwind']); if (st2.wins === 4) cm++ }
    summary['challenger:tell:passives'] = { clear: +(cp / N).toFixed(3) }; summary['master:tell:passives'] = { clear: +(cm / N).toFixed(3) }; void fullP }
  const g5 = { offensive: 5, defensive: 5, counter: 5, technical: 5 }; let c5 = 0; for (let w = 0; w < N; w++) if (tourney('skilled', 'challenger', w, g5).wins === 4) c5++
  summary['challenger:skilled:fullTracks'] = { clear: +(c5 / N).toFixed(3) }
  console.log('sim', JSON.stringify(summary), JSON.stringify(Object.fromEntries(Object.entries(perNpc).map(([k, v]) => [k, +(v.w / v.n).toFixed(2)]))), `${((Date.now() - t0) / 1000).toFixed(0)}s`)
  ok(summary['challenger:random'].clear <= 0.25, `novice (random) rarely clears Challenger (${summary['challenger:random'].clear})`)
  ok(summary['challenger:tell'].clear >= 0.35 && summary['challenger:tell'].clear <= 0.7, `skilled (tell-based) Challenger clear 35–70% (${summary['challenger:tell'].clear})`)
  ok(summary['beginner:tell'].clear > summary['master:tell'].clear && summary['beginner:skilled'].clear > summary['grand:skilled'].clear, 'higher brackets are harder')
  ok(Object.values(perNpc).every((v) => v.w / v.n < 1), `Master: no guaranteed win for a tell-based player (${JSON.stringify(perNpc)})`)
  ok(Object.values(perNpcX).every((v) => v.w / v.n > 0.5), `Master: every NPC is beatable by strong play (${JSON.stringify(perNpcX)})`)
  ok(summary['master:skilled'].clear < 1 && summary['grand:skilled'].clear < 1, 'even expert play is not guaranteed on Master/Grandmaster')
  ok(summary['challenger:skilled:fullTracks'].clear >= summary['challenger:skilled'].clear, 'upgrades help')
  ok(summary['challenger:tell:passives'].clear >= summary['challenger:tell'].clear && summary['master:tell:passives'].clear < 0.6, `passives help without trivialising Master (${summary['challenger:tell:passives'].clear} / ${summary['master:tell:passives'].clear})`)
  if (!process.env.NOWRITE) writeFileSync('docs/activities-v3/sim-tourney.json', JSON.stringify({ method: `${N} seeded tournaments per bracket × policy; random = novice (uniform legal), tell = skilled (best reply to the shown tell, stamina-aware), skilled = expert upper bound (one-ply expected value over what the bracket shows)`, summary, perNpcMasterTell: perNpc, perNpcMasterExpert: perNpcX }, null, 1))
} finally { await s.close() }
console.log(`check-act-tourney: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
