// Fishing V3 engine (spec V3 §12, V2 §10). Imports the production engine; fixtures only.
// Also a policy simulation: rule-based controller (natural), assisted 4-tick steps, random input, at rank 0 and rank 5.
// Run: node tests/check-act-fish.mjs
import { createServer } from 'vite'
import { writeFileSync } from 'fs'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const F = await s.ssrLoadModule('/src/lib/activities/fish.js'), HF = await s.ssrLoadModule('/src/lib/herbFish.js')
  // manifest: every species has a behaviour, every behaviour has a species, legendary only on epic
  const used = new Set(Object.values(F.FISH_BEHAVIOR))
  ok(Object.keys(F.FISH_BEHAVIOR).length === 50, '50 species mapped')
  for (const b of Object.keys(F.BEHAVIOR)) ok(used.has(b), `behaviour ${b} has a species`)
  for (const [sp, b] of Object.entries(F.FISH_BEHAVIOR)) if (b === 'legendary') ok(HF.FISH_SP[sp].rarity === 'epic', `legendary ${sp} is epic`)
  // species selection is the old pondCast (odds unchanged): same fish for the same day/cast/water
  const pond = { dex: {}, pity: {} }, c1 = HF.pondCast(pond, '2026-12-14', 0, 'z0'), c2 = HF.pondCast(pond, '2026-12-14', 0, 'z0')
  ok(c1.sp === c2.sp && c1.at === c2.at, 'pondCast deterministic')
  const enc0 = (cast, extra = {}) => F.encounter({ cast, day: '2026-12-14', n: 0, zid: 'z0', ...extra })
  // bands stay within [10,90] at every rank and bait
  for (const f of HF.FISHES) for (const bait of Object.keys(F.BAIT)) for (const r of [0, 5]) {
    const e = F.encounter({ cast: { sp: f.id, at: 0.5, zone: HF.FISH_LINE[f.rarity].zone, speed: 1 }, day: 'd', n: 0, zid: 'z0', bait, tr: { rod: r, hook: r, line: r, reel: r }, masteryN: r ? 10 : 0 })
    ok(e.band[0] >= 10 && e.band[1] <= 90 && e.band[0] < e.band[1], `band ${f.id} ${bait} r${r} ${e.band}`)
  }
  // hook thresholds inclusive
  const e = enc0({ sp: c1.sp, at: 0.5, zone: 0.2, speed: 1 })
  ok(F.judgeHook(e, 0.55) === 'perfect' && F.judgeHook(e, 0.6) === 'good' && F.judgeHook(e, 0.61) === 'miss' && F.judgeHook(e, null) === 'miss', 'hook perfect ≤w/4, good ≤w/2 (inclusive)')
  ok(F.hookPos(e, 0) === 0 && Math.abs(F.hookPos(e, 1000) - 1) < 1e-9 && Math.abs(F.hookPos(e, 500) - 0.5) < 1e-9, 'marker ping-pong')
  ok(F.ASSIST_SPOTS[F.assistRight({ hookAt: 0.7 })] === 0.75 && F.ASSIST_SPOTS[F.assistRight({ hookAt: 0.375 })] === 0.25, 'assisted nearest spot, ties lower')
  // first tick: T = 50 ± 6 + pull; P +5 in band when pulling, +2 relaxing
  const p0 = F.pullAt(e, 0), r1 = F.reel(e, 'good', [1]), r0 = F.reel(e, 'good', [0])
  ok(r1.T === 56 + p0 && r0.T === 44 + p0, `tension step (pull ${p0})`)
  const inb = (T) => T >= e.band[0] && T <= e.band[1]
  ok(r1.P === 5 + (inb(r1.T) ? 5 : 1) * (F.BEHAVIOR[e.behavior].prog || 1), 'progress when pulling in band')
  // holding forever snaps after `tol` ticks at ≥95; releasing forever goes slack
  const snapR = F.reel(e, 'good', Array(48).fill(1)), slackR = F.reel(e, 'good', Array(48).fill(0))
  ok(snapR.end === 'snap' || snapR.end === 'caught', `always pull ends ${snapR.end}`)
  ok(slackR.end === 'slack', `always relax ends slack (${slackR.end})`)
  // replay determinism and prefix property (resume from checkpoint)
  const ins = Array.from({ length: 30 }, (_, i) => (i % 3 ? 1 : 0))
  ok(JSON.stringify(F.reel(e, 'perfect', ins)) === JSON.stringify(F.reel(e, 'perfect', ins)), 'reel deterministic')
  ok(F.reel(e, 'perfect', ins.slice(0, 12)).log.every((x, i) => JSON.stringify(x) === JSON.stringify(F.reel(e, 'perfect', ins).log[i])), 'prefix replays the same ticks')
  // line upgrade raises tolerance, clutch saves once
  const eMax = enc0({ sp: c1.sp, at: 0.5, zone: 0.2, speed: 1 }, { tr: { line: 5, clutch: 5 } })
  ok(eMax.tol === 5 && eMax.clutch, 'line r5 tolerance 5, clutch on')
  const sm = F.reel(eMax, 'good', Array(48).fill(0))
  ok(sm.clutchUsed && sm.end === 'slack', 'clutch saves the first slack, the second ends it')
  // outcome grades
  ok(F.outcome(e, 'miss', null).why === 'hook', 'missed hook')
  ok(F.outcome(e, 'perfect', { end: 'caught', ratio: 0.8 }).grade === 'perfect' && F.outcome(e, 'perfect', { end: 'caught', ratio: 0.79 }).grade === 'good' && F.outcome(e, 'good', { end: 'caught', ratio: 1 }).grade === 'good', 'perfect needs perfect hook and ≥80% safe')
  const trophy = enc0({ sp: c1.sp, at: 0.5, zone: 0.2, speed: 1 }, { bait: 'trophy' })
  ok(F.outcome(trophy, 'perfect', { end: 'caught', ratio: 1 }).weightG === Math.floor(trophy.weightBase * 1.1), 'trophy bait weight ×1.10 on a perfect catch')

  // round three (26 Dec 2026): the rod against the run is a help and never a trap; the old inputs play as before
  { let q = 0, same = 0, more = 0, sides = new Set(); for (let i = 0; i < 60; i++) { const en = F.encounter({ cast: HF.pondCast({ dex: {}, pity: {} }, `2026-3-${1 + (i % 28)}`, i % 5, `z${i % 5}`), day: `s${i}`, n: i % 5, zid: `z${i % 5}` }), one = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0], two = one.map((x) => (x ? 2 : 0)), a = F.reel(en, 'good', one), b = F.reel(en, 'good', two); for (let j = 0; j < 48; j++) sides.add(F.sideAt(en, j)); q++; if (JSON.stringify(F.reel(en, 'good', one.map(Boolean))) === JSON.stringify({ ...a })) same++; if (b.P >= a.P && b.T <= a.T) more++ } ok(same === q && more === q && sides.size === 3, `lean: never worse than a plain pull (${more}/${q})`); ok(F.inputOf(2) === 2 && F.inputOf(true) === 1 && F.inputOf(0) === 0, 'lean: inputs are read') }
  // ---- policy simulation (fixed seeds) ----
  const ctrl = (enc, hook) => { // rule-based: pull if the projected tension after pulling stays inside the band
    const ins = []
    for (let j = 0; j < 48; j++) { const r = F.reel(enc, hook, ins); if (r.end) break; const mid = (enc.band[0] + enc.band[1]) / 2; const tp = r.T + 6 + F.pullAt(enc, j); ins.push(tp <= mid + 8 ? 1 : 0) }
    return F.reel(enc, hook, ins)
  }
  const assisted = (enc, hook) => { const ins = []; for (let k = 0; k < 12; k++) { const r = F.reel(enc, hook, ins); if (r.end) break; const pv = F.assistPreview(enc, hook, ins); const mid = (enc.band[0] + enc.band[1]) / 2; const best = Object.entries(pv).filter(([, v]) => v.end !== 'snap' && v.end !== 'slack').sort((a, b) => (b[1].end === 'caught') - (a[1].end === 'caught') || Math.abs(a[1].T - mid) - Math.abs(b[1].T - mid))[0]; ins.push(...F.ASSIST[best ? best[0] : 'alt']) } return F.reel(enc, hook, ins) }
  const novice = (enc, hook) => { const ins = []; let last = 50; for (let j = 0; j < 48; j++) { const r = F.reel(enc, hook, ins); if (r.end) break; const mid = (enc.band[0] + enc.band[1]) / 2; ins.push(last < mid ? 1 : 0); last = r.T } return F.reel(enc, hook, ins) } // sees only the tension shown, one tick late
  const rnd = (enc, hook, seed) => F.reel(enc, hook, Array.from({ length: 48 }, (_, j) => ((j * 7 + seed) % 5 < 3 ? 1 : 0)))
  const sim = {}
  for (const [tag, tr] of [['r0', {}], ['r5', { rod: 5, line: 5, hook: 5, reel: 5, float: 5, clutch: 5 }]]) {
    const by = {}
    for (let i = 0; i < 2000; i++) {
      const zid = `z${i % 5}`, cast = HF.pondCast({ dex: {}, pity: {} }, `2026-${1 + (i % 12)}-${1 + (i % 28)}`, i % 5, zid)
      const en = F.encounter({ cast, day: `d${i}`, n: i % 5, zid, tr })
      const rar = en.rarity; by[rar] ||= { n: 0, ctrl: 0, assisted: 0, random: 0, perfect: 0, novice: 0 }
      const B = by[rar]; B.n++
      const rc = ctrl(en, 'good'); if (rc.end === 'caught') B.ctrl++
      if (F.reel(en, 'perfect', []) && ctrl(en, 'perfect').end === 'caught' && ctrl(en, 'perfect').ratio >= 0.8) B.perfect++
      if (assisted(en, 'good').end === 'caught') B.assisted++
      if (rnd(en, 'good', i).end === 'caught') B.random++
      if (novice(en, 'good').end === 'caught') B.novice++
    }
    sim[tag] = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, { n: v.n, skilled: +(v.ctrl / v.n).toFixed(3), assisted: +(v.assisted / v.n).toFixed(3), random: +(v.random / v.n).toFixed(3), novice: +(v.novice / v.n).toFixed(3), perfectReel: +(v.perfect / v.n).toFixed(3) }]))
  }
  writeFileSync('docs/activities-v3/sim-fish.json', JSON.stringify({ seeds: 2000, policies: ['skilled rule-based (hold if projected ≤ band mid+8)', 'assisted 4-tick best preview', 'random 3/5 hold', 'novice: reacts to the shown tension one tick late'], ...sim }, null, 1))
  console.log(JSON.stringify(sim))
  for (const tag of ['r0', 'r5']) for (const rar of ['common', 'uncommon']) ok(sim[tag][rar].skilled >= 0.9, `${tag} ${rar} skilled ≥90% (${sim[tag][rar].skilled})`)
  for (const tag of ['r0', 'r5']) for (const rar of ['rare', 'epic']) ok(sim[tag][rar].skilled >= 0.7, `${tag} ${rar} skilled ≥70% (${sim[tag][rar].skilled})`)
  for (const rar of ['common', 'uncommon', 'rare', 'epic']) ok(sim.r5[rar].skilled >= sim.r0[rar].skilled && sim.r5[rar].random >= sim.r0[rar].random, `${rar} upgrades never make it harder`)
  { const tot = ['common', 'uncommon', 'rare', 'epic'].reduce((t, r) => t + sim.r0[r].novice * sim.r0[r].n, 0) / ['common', 'uncommon', 'rare', 'epic'].reduce((t, r) => t + sim.r0[r].n, 0); ok(tot >= 0.5, `novice overall ≥50% (${tot.toFixed(3)})`) }
  for (const rar of ['common', 'uncommon', 'rare', 'epic']) ok(sim.r5[rar].novice >= sim.r0[rar].novice, `${rar} novice better with upgrades`)
  for (const rar of ['common', 'uncommon', 'rare', 'epic']) ok(sim.r0[rar].assisted >= 0.9, `assisted ${rar} ≥90% (${sim.r0[rar].assisted})`)
  // a press on a phone (owner 23 Dec 2026: "ผมกดโดนจังหวะพอดี แต่มันดีเลย์"): the needle seen in the middle, the event read up to 90 ms later
  { const T = await s.ssrLoadModule('/src/lib/arcade/touch.js'); let now = 0, wild = 0, all = 0
    for (let k = 0; k < 40; k++) for (const lag of [0, 30, 60, 90]) {
      const en = { hookAt: 0.35 + (k % 7) * 0.06, hookW: 0.2, speed: 0.9 + (k % 5) * 0.2 }, at = (en.hookAt / en.speed) * 1000, ms = at + lag, best = (m) => F.hookPos(en, T.bestMoment(m, (t) => Math.abs(F.hookPos(en, t) - en.hookAt)))
      all++; now += Math.abs(best(ms) - en.hookAt) <= en.hookW / 4 ? 1 : 0; wild += Math.abs(best(at + 260) - en.hookAt) <= en.hookW / 4 ? 1 : 0
    }
    ok(now === all, `a press on the spot counts whatever the delay (${now}/${all})`); ok(wild === 0, `a press a quarter second late is still late (${wild})`)
    ok(T.ageOf({ timeStamp: performance.now() - 60 }) >= 60 && T.ageOf({ timeStamp: 1 }) === 0 && T.ageOf() === 0, 'the age of a touch, never a wild one') }
} finally { await s.close() }
console.log(`check-act-fish: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
