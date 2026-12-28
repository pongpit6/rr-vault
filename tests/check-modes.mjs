/** One game, one door (docs/activities-v3/ONE_GAME_PLAN.md): the five jobs that are modes of their games, and the hunt's new show. node tests/check-modes.mjs */
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m) } }
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
try {
  const L = (f) => v.ssrLoadModule(`/src/${f}`), MD = await L('lib/activities/modes.js'), SV = await L('lib/activities/siege.js'), BV = await L('lib/activities/boss.js'), TV = await L('lib/activities/tourney.js'), XV = await L('lib/activities/trail.js'), CV = await L('lib/activities/craft.js'), PL = await L('lib/play/index.js')
  const wk = '2026-12-28', day = (d) => new Date(Date.parse(`${wk}T00:00:00Z`) + d * 864e5).toISOString().slice(0, 10), GAMES = PL.PLAY || PL.GAMES || {}
  const NEW = { siege: (o = {}) => SV.newCampaign({ week: wk, ...o }), boss: () => BV.newRaid({ month: '2026-12', boss: 'red_dragon', bossPower: 900 }), tourney: (o = {}) => TV.newTourney({ week: wk, bracket: 'beginner', style: 'offensive', ...o }), trail: (o = {}) => XV.newExpedition({ week: wk, tr: {}, ...o }), craft: (o = {}) => CV.newOrder({ week: wk, ...o }) }
  const R = (id, o) => ({ id: `${id}_1`, v: 3, run: NEW[id](o), actions: [], startDay: wk, week: wk, month: '2026-12', paid: [] }), F = (id, r) => ({ act: { runs: { [id]: r } } }), at = (id, r, d) => MD.modeOf(F(id, r), id, { today: day(d), week: wk })
  const fact = { siege: (q) => ({ won: q > 0.3, q, lost: q > 0.8 ? 0 : 5, x: { ward: 3, built: 5 } }), boss: (q) => ({ won: q > 0.5, q }), tourney: (q) => ({ won: q > 0.5, q, me: q, npc: q > 0.5 ? 0 : 0.5 }), trail: (q) => ({ won: q > 0.4, q }), craft: (q) => ({ won: true, q, sharp: 99, want: 60, life: 9, cracks: 0, strikes: 7, grade: 'S' }) }
  for (const id of MD.MODE_IDS) {
    // one action a day, whatever comes in
    let r = R(id); const m0 = id === 'boss' ? MD.modeOf(F(id, { ...r, month: '2026-12' }), id, { today: '2026-12-28', week: wk }) : at(id, r, 0); ok(m0.phase === 'play', `${id}: a fresh run is open today (${m0.phase})`)
    ok(MD.modeOf({}, id, { today: day(0), week: wk }).phase === 'new' && (id === 'boss' || MD.modeOf({ campLast: { [id]: wk } }, id, { today: day(0), week: wk }).phase === 'done'), `${id}: no run = new, a paid week = done`)
    const go = MD.launch(id, r, m0.d, { landOf: () => 'meadow' }); ok(go.opt && go.tx, `${id}: it knows what the game plays (${go.tx})`)
    const ctx = { base: 100, tr: {}, mr: 0 }, a = MD.actionOf(id, r, m0.d, fact[id](0.9), ctx), r1 = MD.commit(id, r, a); ok(r1?.actions.length === 1 && r1.actions[0].u, `${id}: the day is written down once`)
    ok(id === 'craft' || MD.commit(id, r1, MD.actionOf(id, r1, m0.d, fact[id](0.2), ctx)) === null, `${id}: the same day cannot be written twice`)
    ok(JSON.stringify(MD.stateOf(id, r1, m0.d)) === JSON.stringify(MD.stateOf(id, structuredClone(r1), m0.d)), `${id}: a replay gives the same state`)
    // the team can always go, and never does better than a good run of his own
    const t = MD.actionOf(id, r, m0.d, null, ctx); ok(t.team === 1 || t.rt?.team === 1, `${id}: the team's day is marked`)
    ok(MD.isGone({ settled: { [r.id]: 1 } }, r.id) && MD.runOf({ act: { runs: { [id]: r }, settled: { [r.id]: 1 } } }, id) === null, `${id}: a paid run never comes back`)
  }
  { // siege: a lost night costs a fixed share, the team less than a lost one, a perfect night nothing
    const r = R('siege'), st = SV.state(r.run, [], 0), L0 = (x) => SV.nightLoss(st, x); ok(L0({ won: true, lost: 0 }) === 0 && L0({ won: false }) === Math.ceil(SV.NIGHT.cap * st.max) && L0({ won: true, lost: 999 }) === L0({ won: false }) && L0({ team: true }) < L0({ won: false }) && L0({ team: true }) > 0, 'siege: the price of a night is capped')
    let q = r; for (let d = 0; d < 3; d++) q = MD.commit('siege', q, MD.actionOf('siege', q, d, fact.siege(0.95))); ok(at('siege', q, 2).phase === 'claim' && SV.medalOf(MD.stateOf('siege', q, 2)) === 'gold', 'siege: three good nights = gold'); const idle = SV.state(r.run, [], 9); ok(idle.over && idle.town > 0 && SV.medalOf(idle) !== 'gold', 'siege: nobody played = the team held it, no gold')
    ok(Object.keys(SV.ARMY_LAW).length >= SV.CAMPAIGNS.length && SV.CAMPAIGNS.every((c) => SV.ARMY_LAW[c.id]?.say), 'siege: every army has a law and says it')
  }
  { // boss: more for a better fight, the milestones are due once
    const r = R('boss'), dmg = (q) => { const x = MD.commit('boss', r, MD.actionOf('boss', r, 27, fact.boss(q), { base: 2.5, tr: {}, mr: 0 })); const a = BV.state(r.run, [], 27).hp - BV.state(r.run, x.actions, 27).hp; return a }; ok(dmg(1) > dmg(0.6) && dmg(0.6) > dmg(0.2) && dmg(0.2) > 0, 'boss: every fight counts, a better one counts more'); ok(dmg(1) / dmg(0.01) < 3.2, 'boss: skill is worth less than three times')
    ok(BV.PROFILES.every((p) => BV.NATURE[p.id]?.say || BV.natureOf({ ...r.run, profile: p.id }, BV.state(r.run, [], 0)).say), 'boss: every nature is told before the fight')
  }
  { // tourney: a loss is the end; the team's odds fall with the class
    let q = R('tourney'); q = MD.commit('tourney', q, MD.actionOf('tourney', q, 0, fact.tourney(0.9))); ok(at('tourney', q, 0).phase === 'wait' && at('tourney', q, 1).phase === 'play', 'tourney: one match a day'); q = MD.commit('tourney', q, MD.actionOf('tourney', q, 1, fact.tourney(0.2))); ok(at('tourney', q, 1).phase === 'claim' && MD.stateOf('tourney', q, 1).wins === 1, 'tourney: a loss ends it')
    const o = Object.values(TV.TEAM_ODDS); ok(o.every((x, i) => !i || x < o[i - 1]), 'tourney: the team wins less in a higher class'); for (const [k, p] of Object.entries(TV.TEAM_ODDS)) { let w = 0; for (let i = 0; i < 400; i++) if (TV.teamMatch({ bracket: k, seed: `s${i}` }, i % 4).o === 'win') w++; ok(Math.abs(w / 400 - p) < 0.09, `tourney: team ${k} ${(w / 4).toFixed(0)}% of ${p * 100}%`) }
  }
  { // trail: no door without a clue, a lost door tells nothing, the right one ends it
    for (let i = 0; i < 12; i++) { const r = { ...R('trail'), run: { ...NEW.trail(), seed: `trail:${i}` } }, right = XV.doorsOf(r.run).right ?? 0, s0 = MD.stateOf('trail', r, 0); ok(!XV.mayOpen(s0), 'trail: a door needs a clue'); const a = MD.commit('trail', r, MD.actionOf('trail', r, 0, fact.trail(0.95))), s1 = MD.stateOf('trail', a, 0); ok(s1.clues >= 1 && s1.used && XV.cluesOf(r.run, s1).length === s1.clues, `trail ${i}: a dive gives clues`)
      const open = XV.openDoors(r.run, s1); ok(open.includes(right), `trail ${i}: a clue never crosses out the right door`); const lost = MD.commit('trail', a, MD.actionOf('trail', a, 1, fact.trail(0.1), { door: right })); ok(!MD.stateOf('trail', lost, 1).done, `trail ${i}: beaten at the door = not opened`)
      const win = MD.commit('trail', a, MD.actionOf('trail', a, 1, fact.trail(0.9), { door: right })); ok(MD.stateOf('trail', win, 1).done && XV.rewardOf(MD.stateOf('trail', win, 1)).tickets === XV.DOOR_TICKETS[1], `trail ${i}: the right door on day two`) }
  }
  { // craft: three blades, the customer decides; an order of the old board keeps what was made
    let r = R('craft'); const per = CV.perDay(r.run); for (let d = 0; d < 4 && !MD.stateOf('craft', r, d).over; d++) for (let i = 0; i < per; i++) r = MD.commit('craft', r, MD.actionOf('craft', r, d, fact.craft(0.98))) || r; const st = MD.stateOf('craft', r, 3); ok(st.over && st.l.length === CV.PIECES && st.good >= 2, `craft: ${st.l.length} blades, ${st.good} please`)
    ok(Object.values(CV.WISH).every((w) => w.th && typeof w.ok === 'function') && Object.keys(CV.CLIENTS).every((c) => CV.WISH[c]), 'craft: every customer has a wish in words'); ok(!CV.pleases(r.run, { won: true, team: 1, q: 1, life: 9, cracks: 0, strikes: 1, sharp: 99, want: 1, d: 0 }), 'craft: a blade of the team never pleases')
    const old = { ...R('craft'), actions: [{ d: 0, cmd: 'heat' }, { d: 0, cmd: 'hammer' }] }, s = MD.stateOf('craft', old, 0); ok(!s.over && s.l.length <= 2, 'craft: an old order goes on')
  }
  { // two devices on one day: one action stays, days of both are kept, receipts are never lost
    const G = await L('lib/gameMerge.js'), base = { farm: { act: { runs: { siege: R('siege') } } } }, put = (d, q, u) => { const x = structuredClone(base); x.farm.act.runs.siege = MD.commit('siege', x.farm.act.runs.siege, { ...MD.actionOf('siege', x.farm.act.runs.siege, d, fact.siege(q)) }); if (u) x.farm.act.settled = { siege_1: 1 }; return x }
    const m = G.mergeGame3(base, { data: put(0, 0.9), rev: 1 }, { data: put(0, 0.4), rev: 2 }).data.farm.act.runs.siege.actions; ok(m.length === 1 && m[0].q === 0.4, `merge: one action a day, the newer device's (${m.length})`)
    const two = structuredClone(base); two.farm.act.runs.siege = MD.commit('siege', MD.commit('siege', two.farm.act.runs.siege, MD.actionOf('siege', two.farm.act.runs.siege, 0, fact.siege(0.9))), MD.actionOf('siege', two.farm.act.runs.siege, 1, fact.siege(0.9))); const m2 = G.mergeGame3(base, { data: put(0, 0.4), rev: 2 }, { data: two, rev: 1 }).data.farm.act.runs.siege.actions; ok(m2.length === 2 && new Set(m2.map((x) => x.d)).size === 2, 'merge: the other day is kept')
    const m3 = G.mergeGame3(base, { data: put(0, 0.9, true), rev: 1 }, { data: put(0, 0.9), rev: 2 }).data.farm.act; ok(MD.isGone(m3, 'siege_1'), 'merge: a receipt of one device holds for both')
  }
  { // the store: paid once, bound to the day it was started on
    const t = src('lib/rpg.js'), b = (f) => { const i = t.indexOf(`const ${f} = `); return t.slice(i, t.indexOf('\n  }', i)) }; ok(/isGone/.test(b('modeClaim')) && ['craftV3Claim', 'siegeV3Claim', 'tourneyV3Claim', 'trailV3Claim'].every((x) => /settled\(/.test(b(x))), 'claim: a paid run is refused, every claim writes a receipt'); ok(/TRIES/.test(b('modeLaunch')), 'launch: tries are counted'); ok(/dayOf|\.d !== d|d !== /.test(b('modeEnd')), 'end: a result belongs to the day it was started on'); ok(!/pay\(|gold\s*\+|gold:/.test(['modeEnd', 'craftV3Claim', 'siegeV3Claim', 'tourneyV3Claim', 'trailV3Claim'].map(b).join('')), 'no FIAT and no GOLD in it')
  }
  { // the hunt: the show decides nothing and gives nothing
    const H = await L('lib/huntReel.js'), D = await L('lib/farmData.js'), RD = src('components/huntRoad.js'), HP = src('components/huntPlay.js'), FS = src('components/FarmScene.jsx')
    ok(!/saveFarm|rpg\.|useStore|setFarm|bag\b/.test(RD + HP), 'hunt: the road and the hand control touch no game data'); ok(!/lib\/farm'|huntReel/.test(RD + HP), 'hunt: they do not know the odds'); ok(!/components\//.test(src('lib/farm.js')), 'hunt: the rules do not know the show'); ok(/roadShow\(/.test(FS) && /JM\.full && roadShow|JM\.full/.test(FS), 'hunt: calm mode stands still')
    const logs = [{ mon: 'wolf', win: true, drops: {} }, { mon: 'wolf', win: true, drops: { hide: 1 }, skills: ['storm'] }, { mon: 'ent', win: true, drops: {} }, { mon: 'boar', win: false, drops: {} }, { mon: 'bat', win: true, glow: true, drops: {} }, { mon: 'bee', win: true, drops: {}, card: { id: 'bee', res: 'new' } }, { mon: 'crow', win: true, drops: {} }], b = H.bestOf(logs); ok(b.length === 4 && b.some((x) => x.why === 'BOSS DOWN') && b.some((x) => x.why === 'NEW CARD') && new Set(b.map((x) => x.mon)).size === 4, `reel: the best four (${b.map((x) => x.why)})`); ok(JSON.stringify(b).length < 900, 'reel: small enough to keep in the save'); ok(H.reelOf({}).length === 0 && H.bestOf([]).length === 0, 'reel: nothing to show is fine')
    const P = RD.match(/export const PLACES = \{([\s\S]*?)\n\}/)[1]; for (const m of D.MAPS) { ok(new RegExp(`${m.id}: \\['[^']+', '[^']+', '[^']+'\\]`).test(P), `road: ${m.id} has three places`); for (const k of 'bd') { const f = readFileSync(new URL(`../public/sprites/big/way_${m.id}_${k}.png`, import.meta.url)); ok(f.readUInt32BE(16) === 200 && f.readUInt32BE(20) === 120, `road: the picture ${m.id} ${k}`) } const boss = m.mons.find((x) => x.kind === 'boss').id; ok(new RegExp(`${boss}: \\{ th: '`).test(RD), `boss: ${boss} has a blow of its own`); const f = readFileSync(new URL(`../public/sprites/big/${boss}.png`, import.meta.url)); ok(f.readUInt32BE(16) === 640, `boss: ${boss} has five poses`) }
    const folk = H.roadFolk({ town: { npcs: [] } }); ok(folk.length > 0 && folk.every((x) => x.sprite && x.say), 'road: only people of the town are met')
  }
  { // leading the hero: every threat has an answer that works, and the hand never touches the result
    const C = { document: globalThis.document }; void C; const T = src('components/huntPlay.js'); ok((T.match(/sign: '(GUARD|JUMP)'/g) || []).length === 3, 'hand: three threats, each says its answer'); ok(!/\.win\b/.test(T), 'hand: it never reads or writes who wins')
  }
  { // things that turn: a solid has no holes, a sword stays thin, a tower is as deep as it is wide
    const T3 = await L('lib/turn3d.js'), w = 19, h = 19, a = new Uint8Array(361).fill(0); for (let y = 1; y < 18; y++) for (let x = 1; x < 18; x++) a[y * 19 + x] = 255; for (const k of Object.keys(T3.KINDS)) { const d = T3.depths(a, w, h, k); ok(d.every((v, i) => (a[i] ? v > 0 : v === 0)), `solid ${k}: every pixel has a body, the empty ones none`) } const mid = (k) => T3.depths(a, w, h, k)[180]; ok(mid('thin') < mid('soft') && mid('round') > mid('thin') && Math.abs(mid('coin') - T3.KINDS.coin.max) < 0.01, `solid: thin ${mid('thin')} < soft ${mid('soft')}`)
  }
} catch (e) { bad++; console.log('FAIL', e) } finally { await v.close() }
console.log(`${n - bad}/${n} mode, hunt and 3D checks passed`); process.exit(bad ? 1 : 0)
